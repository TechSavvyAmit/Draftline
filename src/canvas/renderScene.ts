import rough from 'roughjs';
import type { Drawable } from 'roughjs/bin/core';
import type { RoughCanvas } from 'roughjs/bin/canvas';
import {
  AlignmentGuide,
  AnchorSide,
  ArrowheadType,
  DiagramElement,
  Point,
  RenderMode,
  SpacingIndicator,
  ViewportState,
} from '../types/diagram';
import {
  computeOrthogonalPoints,
  getAnchorPoint,
  getCombinedBounds,
  getConnectorControlPoints,
  getConnectorEndpoints,
  getConnectorMidpoint,
} from '../utils/geometry';
import {
  hexWithAlpha,
  resolveAdaptiveFill,
  resolveAdaptiveStroke,
  resolveAdaptiveTextColor,
} from '../utils/palettes';
import { ER_HEADER_HEIGHT, ER_ROW_HEIGHT } from '../utils/erTable';
import { fitRichParagraphsToBox, getCanvasFontString } from '../utils/richText';

// Cache Rough.js drawables so sketchy shapes render at 60fps without jitter
const roughCache = new Map<string, { key: string; drawables: Drawable[] }>();
const roughGenerator = rough.generator();
const imageCache = new Map<string, HTMLImageElement>();

function getRoughCacheKey(
  el: DiagramElement,
  effectiveFill: string,
  effectiveStroke: string
): string {
  return [
    el.kind,
    Math.round(el.width * 10),
    Math.round(el.height * 10),
    el.seed,
    effectiveFill,
    el.containerStyle.fillStyle,
    effectiveStroke,
    el.containerStyle.strokeWidth,
    el.containerStyle.strokeDash,
    el.containerStyle.cornerRadius,
  ].join('|');
}

function getStrokeDashArray(dash: string, width: number): number[] {
  if (dash === 'dashed') return [Math.max(6, width * 3.5), Math.max(4, width * 2.5)];
  if (dash === 'dotted') return [Math.max(2, width), Math.max(4, width * 2)];
  return [];
}

function getOrLoadImage(dataUrl: string, onLoad?: () => void): HTMLImageElement | null {
  if (!dataUrl) return null;
  let img = imageCache.get(dataUrl);
  if (!img) {
    img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      onLoad?.();
    };
    img.src = dataUrl;
    imageCache.set(dataUrl, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export interface RenderOverlayState {
  selectedIds: Set<string>;
  hoveredId: string | null;
  editingElementId: string | null;
  marqueeRect: { x: number; y: number; width: number; height: number } | null;
  snapAnchor: { elementId: string; side: AnchorSide; point: Point } | null;
  guides: AlignmentGuide[];
  spacings: SpacingIndicator[];
  flowPhase: number;
  showGrid: boolean;
}

export function renderStudioCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  elements: DiagramElement[],
  viewport: ViewportState,
  globalRenderMode: RenderMode,
  isDark: boolean,
  overlay: RenderOverlayState,
  onAsyncImageLoad?: () => void
) {
  // 1. Background
  ctx.save();
  ctx.fillStyle = isDark ? '#0E1116' : '#FAF9F6';
  ctx.fillRect(0, 0, width, height);

  // 2. Micro-dot grid
  if (overlay.showGrid) {
    drawMicroDotGrid(ctx, width, height, viewport, isDark);
  }

  // Apply world transform
  ctx.translate(viewport.panX, viewport.panY);
  ctx.scale(viewport.zoom, viewport.zoom);

  const elementsMap = new Map<string, DiagramElement>();
  for (const el of elements) {
    elementsMap.set(el.id, el);
  }

  const rc = rough.canvas(ctx.canvas);

  // Draw frames first, then non-connectors, then connectors on top
  const frames = elements.filter((e) => !e.hidden && e.kind === 'frame');
  const shapes = elements.filter((e) => !e.hidden && e.kind !== 'frame' && e.kind !== 'connector');
  const connectors = elements.filter((e) => !e.hidden && e.kind === 'connector');

  for (const el of frames) {
    drawElement(ctx, rc, el, elementsMap, globalRenderMode, isDark, overlay.editingElementId === el.id, overlay.flowPhase, onAsyncImageLoad);
  }
  for (const el of shapes) {
    drawElement(ctx, rc, el, elementsMap, globalRenderMode, isDark, overlay.editingElementId === el.id, overlay.flowPhase, onAsyncImageLoad);
  }
  for (const el of connectors) {
    drawElement(ctx, rc, el, elementsMap, globalRenderMode, isDark, overlay.editingElementId === el.id, overlay.flowPhase, onAsyncImageLoad);
  }

  // 3. Snap anchor feedback when drawing/dragging connectors
  if (overlay.snapAnchor) {
    const target = elementsMap.get(overlay.snapAnchor.elementId);
    if (target) {
      const sides: AnchorSide[] = ['top', 'right', 'bottom', 'left'];
      for (const s of sides) {
        for (const position of [0.2, 0.4, 0.6, 0.8]) {
          const pt = getAnchorPoint(target, s, position);
          ctx.save();
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 4.5 / viewport.zoom, 0, Math.PI * 2);
          ctx.fillStyle = isDark ? '#1E293B' : '#FFFFFF';
          ctx.fill();
          ctx.lineWidth = 1.5 / viewport.zoom;
          ctx.strokeStyle = '#0D9488';
          ctx.stroke();
          ctx.restore();
        }
      }
      {
        const pt = overlay.snapAnchor.point;
        ctx.save();
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 7 / viewport.zoom, 0, Math.PI * 2);
        ctx.fillStyle = '#0D9488';
        ctx.fill();
        ctx.lineWidth = 2 / viewport.zoom;
        ctx.strokeStyle = isDark ? '#CCFBF1' : '#FFFFFF';
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // 4. Smart alignment guides & spacing indicators
  drawGuidesAndSpacings(ctx, overlay.guides, overlay.spacings, viewport.zoom, isDark);

  // 5. Hover highlight
  if (overlay.hoveredId && !overlay.selectedIds.has(overlay.hoveredId)) {
    const hovered = elementsMap.get(overlay.hoveredId);
    if (hovered && !hovered.hidden && hovered.kind !== 'connector') {
      ctx.save();
      const cx = hovered.x + hovered.width / 2;
      const cy = hovered.y + hovered.height / 2;
      ctx.translate(cx, cy);
      ctx.rotate((hovered.rotation * Math.PI) / 180);
      ctx.strokeStyle = hexWithAlpha('#0D9488', 0.45);
      ctx.lineWidth = 1.5 / viewport.zoom;
      ctx.strokeRect(-hovered.width / 2 - 3, -hovered.height / 2 - 3, hovered.width + 6, hovered.height + 6);
      ctx.restore();
    }
  }

  // 6. Selection outline, resize handles & rotation handle
  const selectedElements = elements.filter((e) => overlay.selectedIds.has(e.id) && !e.hidden);
  if (selectedElements.length === 1) {
    drawSingleSelectionHandles(ctx, selectedElements[0], elementsMap, viewport.zoom, isDark);
  } else if (selectedElements.length > 1) {
    drawMultiSelectionBox(ctx, selectedElements, viewport.zoom, isDark);
  }

  // 7. Marquee selection box
  if (overlay.marqueeRect) {
    ctx.save();
    ctx.fillStyle = hexWithAlpha('#0D9488', 0.08);
    ctx.strokeStyle = '#0D9488';
    ctx.lineWidth = 1.25 / viewport.zoom;
    ctx.setLineDash([5 / viewport.zoom, 4 / viewport.zoom]);
    ctx.fillRect(
      overlay.marqueeRect.x,
      overlay.marqueeRect.y,
      overlay.marqueeRect.width,
      overlay.marqueeRect.height
    );
    ctx.strokeRect(
      overlay.marqueeRect.x,
      overlay.marqueeRect.y,
      overlay.marqueeRect.width,
      overlay.marqueeRect.height
    );
    ctx.restore();
  }

  ctx.restore();
}

function drawMicroDotGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  viewport: ViewportState,
  isDark: boolean
) {
  const baseStep = 24;
  let step = baseStep * viewport.zoom;
  while (step < 14) step *= 2;
  while (step > 64) step /= 2;

  const startX = ((viewport.panX % step) + step) % step;
  const startY = ((viewport.panY % step) + step) % step;
  ctx.fillStyle = isDark ? '#1F2438' : '#E4E2DC';
  const dotSize = Math.max(1.5, Math.min(2.4, viewport.zoom * 1.8));

  for (let x = startX; x < width; x += step) {
    for (let y = startY; y < height; y += step) {
      ctx.fillRect(x - dotSize / 2, y - dotSize / 2, dotSize, dotSize);
    }
  }
}

export function drawElement(
  ctx: CanvasRenderingContext2D,
  rc: RoughCanvas,
  el: DiagramElement,
  elementsMap: Map<string, DiagramElement>,
  globalRenderMode: RenderMode,
  isDark: boolean,
  isEditingThisElement: boolean,
  flowPhase: number,
  onAsyncImageLoad?: () => void
) {
  const mode: RenderMode =
    el.containerStyle.renderMode === 'inherit' ? globalRenderMode : el.containerStyle.renderMode;

  const effectiveFill = resolveAdaptiveFill(
    el.containerStyle.fillColor,
    el.containerStyle.fillStyle,
    isDark
  );
  const effectiveStroke = resolveAdaptiveStroke(el.containerStyle.strokeColor, isDark);

  ctx.save();
  ctx.globalAlpha = el.containerStyle.opacity;

  if (el.kind === 'connector') {
    drawConnector(ctx, rc, el, elementsMap, mode, effectiveStroke, isDark, isEditingThisElement, flowPhase);
    ctx.restore();
    return;
  }

  if (el.kind === 'pen') {
    drawFreehandPen(ctx, el, effectiveStroke);
    ctx.restore();
    return;
  }

  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  ctx.translate(cx, cy);
  if (el.rotation) {
    ctx.rotate((el.rotation * Math.PI) / 180);
  }
  ctx.translate(-el.width / 2, -el.height / 2);

  if (el.containerStyle.shadow && el.kind !== 'text' && el.kind !== 'frame') {
    ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.45)' : 'rgba(15, 23, 42, 0.12)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 6;
  }

  if (el.kind === 'image') {
    drawImageElement(ctx, el, effectiveFill, effectiveStroke, onAsyncImageLoad);
    ctx.restore();
    return;
  }

  if (el.kind === 'frame') {
    drawFrameElement(ctx, rc, el, mode, effectiveFill, effectiveStroke, isDark, isEditingThisElement);
    ctx.restore();
    return;
  }

  if (el.kind === 'er_table') {
    drawERTableElement(ctx, el, effectiveFill, effectiveStroke, isDark);
    ctx.restore();
    return;
  }

  if (el.kind !== 'text') {
    if (mode === 'sketchy') {
      drawSketchyShape(ctx, rc, el, effectiveFill, effectiveStroke);
    } else {
      drawVectorShape(ctx, el, effectiveFill, effectiveStroke, isDark);
    }
    // Clear shadow before drawing text & icons
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    drawSystemIconAccent(ctx, el, effectiveStroke, isDark);
  }

  if (!isEditingThisElement) {
    drawShapeRichText(ctx, el, effectiveFill, isDark);
  }

  ctx.restore();
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawVectorShape(
  ctx: CanvasRenderingContext2D,
  el: DiagramElement,
  fill: string,
  stroke: string,
  isDark: boolean
) {
  const w = el.width;
  const h = el.height;
  const sw = el.containerStyle.strokeWidth;
  const dash = getStrokeDashArray(el.containerStyle.strokeDash, sw);

  const strokeAndFill = () => {
    if (el.containerStyle.fillStyle === 'hachure' && fill !== 'transparent') {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.03)';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = hexWithAlpha(stroke === 'transparent' ? '#64748B' : stroke, 0.28);
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = -h; i < w + h; i += 8) {
        ctx.moveTo(i, 0);
        ctx.lineTo(i - h, h);
      }
      ctx.stroke();
      ctx.restore();
    } else if (fill !== 'transparent') {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (sw > 0 && stroke !== 'transparent') {
      ctx.save();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = stroke;
      ctx.lineWidth = sw;
      ctx.setLineDash(dash);
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
    }
  };

  switch (el.kind) {
    case 'ellipse': {
      ctx.beginPath();
      ctx.ellipse(w / 2, h / 2, Math.max(2, w / 2), Math.max(2, h / 2), 0, 0, Math.PI * 2);
      strokeAndFill();
      break;
    }
    case 'diamond': {
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w, h / 2);
      ctx.lineTo(w / 2, h);
      ctx.lineTo(0, h / 2);
      ctx.closePath();
      strokeAndFill();
      break;
    }
    case 'terminator':
    case 'mindmap_node': {
      drawRoundedRectPath(ctx, 0, 0, w, h, Math.min(w, h) / 2);
      strokeAndFill();
      break;
    }
    case 'parallelogram': {
      const skew = Math.min(24, w * 0.16);
      ctx.beginPath();
      ctx.moveTo(skew, 0);
      ctx.lineTo(w, 0);
      ctx.lineTo(w - skew, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      strokeAndFill();
      break;
    }
    case 'hexagon': {
      const inset = Math.min(26, w * 0.18);
      ctx.beginPath();
      ctx.moveTo(inset, 0);
      ctx.lineTo(w - inset, 0);
      ctx.lineTo(w, h / 2);
      ctx.lineTo(w - inset, h);
      ctx.lineTo(inset, h);
      ctx.lineTo(0, h / 2);
      ctx.closePath();
      strokeAndFill();
      break;
    }
    case 'database': {
      const ry = Math.min(16, h * 0.16);
      ctx.beginPath();
      ctx.moveTo(0, ry);
      ctx.bezierCurveTo(0, 0, w, 0, w, ry);
      ctx.lineTo(w, h - ry);
      ctx.bezierCurveTo(w, h + ry * 0.25, 0, h + ry * 0.25, 0, h - ry);
      ctx.closePath();
      strokeAndFill();
      // Top inner lid arc
      if (sw > 0 && stroke !== 'transparent') {
        ctx.save();
        ctx.shadowColor = 'transparent';
        ctx.beginPath();
        ctx.ellipse(w / 2, ry, w / 2, ry * 0.78, 0, 0, Math.PI * 2);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = Math.max(1.2, sw * 0.85);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }
    case 'document': {
      const wave = Math.min(16, h * 0.16);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, 0);
      ctx.lineTo(w, h - wave);
      ctx.bezierCurveTo(w * 0.72, h - wave * 2.2, w * 0.3, h + wave * 0.9, 0, h - wave * 0.7);
      ctx.closePath();
      strokeAndFill();
      break;
    }
    case 'cloud': {
      ctx.beginPath();
      ctx.moveTo(w * 0.25, h * 0.82);
      ctx.bezierCurveTo(w * 0.04, h * 0.82, w * 0.02, h * 0.5, w * 0.18, h * 0.44);
      ctx.bezierCurveTo(w * 0.16, h * 0.18, w * 0.42, h * 0.1, w * 0.54, h * 0.22);
      ctx.bezierCurveTo(w * 0.68, h * 0.06, w * 0.92, h * 0.22, w * 0.86, h * 0.46);
      ctx.bezierCurveTo(w * 1.02, h * 0.52, w * 0.96, h * 0.82, w * 0.76, h * 0.82);
      ctx.closePath();
      strokeAndFill();
      break;
    }
    case 'subprocess': {
      drawRoundedRectPath(ctx, 0, 0, w, h, 4);
      strokeAndFill();
      if (sw > 0 && stroke !== 'transparent') {
        const bar = Math.min(14, w * 0.1);
        ctx.save();
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = stroke;
        ctx.lineWidth = sw;
        ctx.beginPath();
        ctx.moveTo(bar, 0);
        ctx.lineTo(bar, h);
        ctx.moveTo(w - bar, 0);
        ctx.lineTo(w - bar, h);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }
    case 'sticky': {
      drawRoundedRectPath(ctx, 0, 0, w, h, 4);
      strokeAndFill();
      // Subtle folded corner accent
      ctx.save();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)';
      ctx.beginPath();
      ctx.moveTo(w - 18, h);
      ctx.lineTo(w, h - 18);
      ctx.lineTo(w - 18, h - 18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    }
    default: {
      drawRoundedRectPath(ctx, 0, 0, w, h, el.containerStyle.cornerRadius);
      strokeAndFill();
      break;
    }
  }
}

function drawSystemIconAccent(
  ctx: CanvasRenderingContext2D,
  el: DiagramElement,
  stroke: string,
  isDark: boolean
) {
  if (el.width < 56 || el.height < 44) return;
  const accent = stroke === 'transparent' ? (isDark ? '#CBD5E1' : '#334155') : stroke;
  ctx.save();
  ctx.strokeStyle = hexWithAlpha(accent, 0.7);
  ctx.fillStyle = hexWithAlpha(accent, 0.7);
  ctx.lineWidth = 1.5;

  if (el.kind === 'browser') {
    const barH = 22;
    ctx.beginPath();
    ctx.moveTo(0, barH);
    ctx.lineTo(el.width, barH);
    ctx.stroke();
    [12, 22, 32].forEach((x) => {
      ctx.beginPath();
      ctx.arc(x, barH / 2, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (el.kind === 'mobile') {
    ctx.beginPath();
    ctx.roundRect?.(el.width / 2 - 14, 7, 28, 4, 2);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect?.(el.width / 2 - 18, el.height - 10, 36, 3, 1.5);
    ctx.fill();
  } else if (el.kind === 'server') {
    for (let i = 0; i < 2; i++) {
      const ry = 10 + i * 11;
      ctx.beginPath();
      ctx.arc(14, ry, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(22, ry);
      ctx.lineTo(44, ry);
      ctx.stroke();
    }
  } else if (el.kind === 'actor') {
    const cx = el.width / 2;
    ctx.beginPath();
    ctx.arc(cx, 24, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, 33);
    ctx.lineTo(cx, 54);
    ctx.moveTo(cx - 14, 42);
    ctx.lineTo(cx + 14, 42);
    ctx.moveTo(cx, 54);
    ctx.lineTo(cx - 10, 68);
    ctx.moveTo(cx, 54);
    ctx.lineTo(cx + 10, 68);
    ctx.stroke();
  } else if (el.kind === 'message_queue') {
    const startX = 12;
    for (let i = 0; i < 3; i++) {
      ctx.strokeRect(startX + i * 7, 10, 4, 14);
    }
  } else if (el.kind === 'api_gateway' || el.kind === 'load_balancer') {
    ctx.fillStyle = hexWithAlpha(accent, 0.14);
    ctx.fillRect(0, 0, el.width, 6);
  }
  ctx.restore();
}

function drawSketchyShape(
  ctx: CanvasRenderingContext2D,
  rc: RoughCanvas,
  el: DiagramElement,
  fill: string,
  stroke: string
) {
  const key = getRoughCacheKey(el, fill, stroke);
  let cached = roughCache.get(el.id);

  if (!cached || cached.key !== key) {
    const w = el.width;
    const h = el.height;
    const opts = {
      seed: el.seed,
      roughness: 1.4,
      bowing: 1.1,
      stroke: stroke === 'transparent' ? 'none' : stroke,
      strokeWidth: Math.max(0.5, el.containerStyle.strokeWidth),
      fill: fill === 'transparent' ? undefined : fill,
      fillStyle: el.containerStyle.fillStyle === 'hachure' ? 'hachure' : 'solid',
      fillWeight: 1.3,
      hachureGap: 6,
      strokeLineDash: getStrokeDashArray(el.containerStyle.strokeDash, el.containerStyle.strokeWidth),
    };

    const drawables: Drawable[] = [];
    if (el.kind === 'ellipse') {
      drawables.push(roughGenerator.ellipse(w / 2, h / 2, w, h, opts));
    } else if (el.kind === 'diamond') {
      drawables.push(
        roughGenerator.polygon(
          [
            [w / 2, 0],
            [w, h / 2],
            [w / 2, h],
            [0, h / 2],
          ],
          opts
        )
      );
    } else if (el.kind === 'parallelogram') {
      const skew = Math.min(24, w * 0.16);
      drawables.push(
        roughGenerator.polygon(
          [
            [skew, 0],
            [w, 0],
            [w - skew, h],
            [0, h],
          ],
          opts
        )
      );
    } else if (el.kind === 'hexagon') {
      const inset = Math.min(26, w * 0.18);
      drawables.push(
        roughGenerator.polygon(
          [
            [inset, 0],
            [w - inset, 0],
            [w, h / 2],
            [w - inset, h],
            [inset, h],
            [0, h / 2],
          ],
          opts
        )
      );
    } else if (el.kind === 'terminator' || el.kind === 'mindmap_node') {
      const r = Math.min(w, h) / 2;
      drawables.push(
        roughGenerator.path(
          `M ${r} 0 L ${w - r} 0 A ${r} ${r} 0 0 1 ${w - r} ${h} L ${r} ${h} A ${r} ${r} 0 0 1 ${r} 0 Z`,
          opts
        )
      );
    } else if (el.kind === 'database') {
      const ry = Math.min(15, h * 0.15);
      drawables.push(
        roughGenerator.path(
          `M 0 ${ry} C 0 0, ${w} 0, ${w} ${ry} L ${w} ${h - ry} C ${w} ${h + ry * 0.3}, 0 ${h + ry * 0.3}, 0 ${h - ry} Z`,
          opts
        )
      );
      drawables.push(roughGenerator.ellipse(w / 2, ry, w, ry * 1.6, { ...opts, fill: undefined }));
    } else {
      drawables.push(roughGenerator.rectangle(0, 0, w, h, opts));
    }

    cached = { key, drawables };
    roughCache.set(el.id, cached);
  }

  for (const d of cached.drawables) {
    rc.draw(d);
  }
}

function drawFrameElement(
  ctx: CanvasRenderingContext2D,
  rc: RoughCanvas,
  el: DiagramElement,
  mode: RenderMode,
  fill: string,
  stroke: string,
  isDark: boolean,
  isEditing: boolean
) {
  const w = el.width;
  const h = el.height;
  if (mode === 'sketchy') {
    drawSketchyShape(ctx, rc, el, fill, stroke);
  } else {
    drawRoundedRectPath(ctx, 0, 0, w, h, el.containerStyle.cornerRadius);
    if (fill !== 'transparent') {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.strokeStyle = stroke === 'transparent' ? (isDark ? '#334155' : '#CBD5E1') : stroke;
    ctx.lineWidth = Math.max(1, el.containerStyle.strokeWidth);
    ctx.setLineDash(getStrokeDashArray(el.containerStyle.strokeDash, el.containerStyle.strokeWidth));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (!isEditing) {
    const title = el.paragraphs.map((p) => p.spans.map((s) => s.text).join('')).join(' ').trim() || el.name;
    ctx.save();
    ctx.font = `600 12px "Plus Jakarta Sans", sans-serif`;
    const pillW = Math.min(w - 20, ctx.measureText(title).width + 20);
    ctx.fillStyle = isDark ? '#1E293B' : '#FFFFFF';
    drawRoundedRectPath(ctx, 12, -12, Math.max(60, pillW), 24, 6);
    ctx.fill();
    ctx.strokeStyle = stroke === 'transparent' ? (isDark ? '#334155' : '#CBD5E1') : stroke;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = isDark ? '#E2E8F0' : '#0F172A';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 22, 0, Math.max(40, pillW - 18));
    ctx.restore();
  }
}

function drawERTableElement(
  ctx: CanvasRenderingContext2D,
  el: DiagramElement,
  fill: string,
  stroke: string,
  isDark: boolean
) {
  const w = el.width;
  const h = el.height;
  const headerH = ER_HEADER_HEIGHT;
  const rowH = ER_ROW_HEIGHT;
  const radius = Math.min(10, el.containerStyle.cornerRadius || 8);
  const effectiveFill = fill === 'transparent' ? (isDark ? '#161B26' : '#FFFFFF') : fill;
  const headerColor = stroke === 'transparent' ? '#0F766E' : stroke;
  const headerTextColor = resolveAdaptiveTextColor('#FFFFFF', headerColor, isDark);

  drawRoundedRectPath(ctx, 0, 0, w, h, radius);
  ctx.fillStyle = effectiveFill;
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = headerColor;
  ctx.fillRect(0, 0, w, headerH);

  ctx.shadowColor = 'transparent';
  ctx.fillStyle = headerTextColor;
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';
  const title = el.tableTitle || el.name || 'table';
  ctx.fillText(title, 12, headerH / 2, Math.max(40, w - 24));

  const cols = el.columns || [];
  cols.forEach((col, idx) => {
    const y = headerH + idx * rowH;
    if (y + 10 > h) return;
    if (idx > 0) {
      ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    let textX = 12;
    if (col.key) {
      const badgeBg =
        col.key === 'PK'
          ? isDark
            ? 'rgba(217,119,6,0.2)'
            : 'rgba(217,119,6,0.14)'
          : isDark
            ? 'rgba(13,148,136,0.22)'
            : 'rgba(13,148,136,0.14)';
      ctx.fillStyle = badgeBg;
      drawRoundedRectPath(ctx, textX - 2, y + 6, 22, 16, 4);
      ctx.fill();

      ctx.fillStyle = col.key === 'PK' ? '#D97706' : '#0D9488';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillText(col.key, textX + 2, y + rowH / 2 + 0.5);
      textX += 26;
    }

    // Measure right-side type + optional constraint badge so field name never collides
    ctx.font = '400 11px "JetBrains Mono", monospace';
    const typeText = col.type || '';
    const typeW = typeText ? Math.min(76, ctx.measureText(typeText).width) : 0;
    const constraintText = col.constraint?.trim() || '';
    let constraintW = 0;
    if (constraintText) {
      ctx.font = '600 9.5px "JetBrains Mono", monospace';
      constraintW = Math.min(72, ctx.measureText(constraintText).width + 10);
    }

    const rightReserve = (typeW ? typeW + 14 : 12) + (constraintW ? constraintW + 8 : 0);
    const maxNameW = Math.max(32, w - textX - rightReserve);

    ctx.fillStyle = isDark ? '#E2E8F0' : '#0F172A';
    ctx.font = '500 12px "JetBrains Mono", monospace';
    ctx.fillText(col.name || '', textX, y + rowH / 2, maxNameW);

    if (constraintText && w - textX - typeW > 70) {
      const cx = w - 12 - (typeW ? typeW + 8 : 0) - constraintW;
      ctx.fillStyle = isDark ? 'rgba(148,163,184,0.15)' : 'rgba(15,23,42,0.06)';
      drawRoundedRectPath(ctx, cx, y + 6, constraintW, 16, 4);
      ctx.fill();
      ctx.fillStyle = isDark ? '#CBD5E1' : '#475569';
      ctx.font = '600 9.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(constraintText, cx + constraintW / 2, y + rowH / 2 + 0.5, constraintW - 6);
      ctx.textAlign = 'left';
    }

    if (typeText) {
      ctx.fillStyle = isDark ? '#94A3B8' : '#64748B';
      ctx.font = '400 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(typeText, w - 12, y + rowH / 2, 76);
      ctx.textAlign = 'left';
    }
  });
  ctx.restore();

  drawRoundedRectPath(ctx, 0, 0, w, h, radius);
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = headerColor;
  ctx.lineWidth = Math.max(1.5, el.containerStyle.strokeWidth);
  ctx.stroke();
}

function drawImageElement(
  ctx: CanvasRenderingContext2D,
  el: DiagramElement,
  fill: string,
  stroke: string,
  onAsyncImageLoad?: () => void
) {
  drawRoundedRectPath(ctx, 0, 0, el.width, el.height, el.containerStyle.cornerRadius);
  ctx.fillStyle = fill === 'transparent' ? '#F1F5F9' : fill;
  ctx.fill();

  const img = el.imageDataUrl ? getOrLoadImage(el.imageDataUrl, onAsyncImageLoad) : null;
  if (img) {
    ctx.save();
    drawRoundedRectPath(ctx, 0, 0, el.width, el.height, el.containerStyle.cornerRadius);
    ctx.clip();
    ctx.drawImage(img, 0, 0, el.width, el.height);
    ctx.restore();
  }
  if (el.containerStyle.strokeWidth > 0 && stroke !== 'transparent') {
    drawRoundedRectPath(ctx, 0, 0, el.width, el.height, el.containerStyle.cornerRadius);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = el.containerStyle.strokeWidth;
    ctx.stroke();
  }
}

function drawFreehandPen(
  ctx: CanvasRenderingContext2D,
  el: DiagramElement,
  stroke: string
) {
  const pts = el.points;
  if (!pts || pts.length === 0) return;
  ctx.save();
  ctx.translate(el.x, el.y);
  ctx.strokeStyle = stroke === 'transparent' ? '#0F766E' : stroke;
  ctx.fillStyle = stroke === 'transparent' ? '#0F766E' : stroke;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, el.containerStyle.strokeWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Smooth quadratic Bezier segments with pressure-like width variation
  const baseWidth = Math.max(1.5, el.containerStyle.strokeWidth);
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const prevMid = i === 0 ? p0 : { x: (pts[i - 1].x + p0.x) / 2, y: (pts[i - 1].y + p0.y) / 2 };
    const nextMid = i === pts.length - 2 ? p1 : { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
    const speed = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    const pressure = p0.pressure ?? Math.max(0.65, Math.min(1.3, 1.2 - speed * 0.015));

    ctx.beginPath();
    ctx.moveTo(prevMid.x, prevMid.y);
    ctx.quadraticCurveTo(p0.x, p0.y, nextMid.x, nextMid.y);
    ctx.lineWidth = baseWidth * pressure;
    ctx.stroke();
  }
  ctx.restore();
}

function drawConnector(
  ctx: CanvasRenderingContext2D,
  rc: RoughCanvas,
  el: DiagramElement,
  elementsMap: Map<string, DiagramElement>,
  mode: RenderMode,
  stroke: string,
  isDark: boolean,
  isEditing: boolean,
  flowPhase: number
) {
  const { start, end, startSide, endSide } = getConnectorEndpoints(el, elementsMap);
  const routing = el.routing || 'curved';
  const color = stroke === 'transparent' ? (isDark ? '#94A3B8' : '#334155') : stroke;
  const sw = Math.max(1.5, el.containerStyle.strokeWidth);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = sw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (el.animateFlow) {
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -flowPhase;
  } else {
    ctx.setLineDash(getStrokeDashArray(el.containerStyle.strokeDash, sw));
  }

  let startAngle = Math.atan2(end.y - start.y, end.x - start.x);
  let endAngle = Math.atan2(end.y - start.y, end.x - start.x);

  if (routing === 'straight') {
    if (mode === 'sketchy' && !el.animateFlow) {
      rc.line(start.x, start.y, end.x, end.y, {
        seed: el.seed,
        stroke: color,
        strokeWidth: sw,
        roughness: 1.1,
      });
    } else {
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
    }
  } else if (routing === 'orthogonal') {
    const pts = computeOrthogonalPoints(start, end, startSide, endSide);
    if (pts.length >= 2) {
      startAngle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
      endAngle = Math.atan2(
        pts[pts.length - 1].y - pts[pts.length - 2].y,
        pts[pts.length - 1].x - pts[pts.length - 2].x
      );
    }
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const prev = pts[i - 1];
      const cur = pts[i];
      const nxt = pts[i + 1];
      const r = Math.min(
        10,
        Math.hypot(cur.x - prev.x, cur.y - prev.y) / 2,
        Math.hypot(nxt.x - cur.x, nxt.y - cur.y) / 2
      );
      ctx.arcTo(cur.x, cur.y, nxt.x, nxt.y, r);
    }
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    ctx.stroke();
  } else {
    const { cp1, cp2 } = getConnectorControlPoints(start, end, startSide, endSide);
    startAngle = Math.atan2(cp1.y - start.y, cp1.x - start.x);
    endAngle = Math.atan2(end.y - cp2.y, end.x - cp2.x);
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.bezierCurveTo(cp1.x, cp1.y, cp2.x, cp2.y, end.x, end.y);
    ctx.stroke();
  }

  ctx.setLineDash([]);
  drawArrowhead(ctx, end, endAngle, el.endArrow ?? 'arrow', sw, color, isDark);
  drawArrowhead(ctx, start, startAngle + Math.PI, el.startArrow ?? 'none', sw, color, isDark);

  // Connector inline pill label
  const labelText = el.paragraphs.map((p) => p.spans.map((s) => s.text).join('')).join(' ').trim();
  if (labelText && !isEditing) {
    const mid = getConnectorMidpoint(el, elementsMap);
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    const textW = ctx.measureText(labelText).width;
    const pillW = textW + 18;
    const pillH = 22;

    ctx.fillStyle = isDark ? '#161B26' : '#FFFFFF';
    drawRoundedRectPath(ctx, mid.x - pillW / 2, mid.y - pillH / 2, pillW, pillH, 11);
    ctx.fill();
    ctx.strokeStyle = hexWithAlpha(color, 0.35);
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = isDark ? '#E2E8F0' : '#0F172A';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, mid.x, mid.y + 0.5);
  }

  ctx.restore();
}

function drawArrowhead(
  ctx: CanvasRenderingContext2D,
  tip: Point,
  angle: number,
  type: ArrowheadType,
  strokeWidth: number,
  color: string,
  isDark: boolean
) {
  if (type === 'none') return;
  const size = Math.max(9, strokeWidth * 4.2);
  ctx.save();
  ctx.translate(tip.x, tip.y);
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.5, strokeWidth);

  if (type === 'arrow') {
    ctx.beginPath();
    ctx.moveTo(-size, -size * 0.48);
    ctx.lineTo(0, 0);
    ctx.lineTo(-size, size * 0.48);
    ctx.stroke();
  } else if (type === 'triangle') {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-size, -size * 0.48);
    ctx.lineTo(-size, size * 0.48);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'dot') {
    ctx.beginPath();
    ctx.arc(-size * 0.3, 0, size * 0.32, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'diamond') {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-size * 0.65, -size * 0.38);
    ctx.lineTo(-size * 1.3, 0);
    ctx.lineTo(-size * 0.65, size * 0.38);
    ctx.closePath();
    ctx.fillStyle = isDark ? '#0E1116' : '#FAF9F6';
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawShapeRichText(
  ctx: CanvasRenderingContext2D,
  el: DiagramElement,
  effectiveFill: string,
  isDark: boolean
) {
  if (!el.paragraphs || el.paragraphs.length === 0) return;
  const hasAnyText = el.paragraphs.some((p) => p.spans.some((s) => s.text.length > 0));
  if (!hasAnyText) return;

  const basePadX = el.kind === 'text' ? 4 : Math.min(14, Math.max(4, el.width * 0.1));
  const padX = el.kind === 'diamond' ? Math.max(6, el.width * 0.18) : basePadX;
  const basePadY = el.kind === 'text' ? 2 : Math.min(10, Math.max(3, el.height * 0.1));
  const padTop =
    el.kind === 'browser' && el.height >= 48
      ? 26
      : el.kind === 'actor' && el.height >= 90
        ? 72
        : el.kind === 'database' && el.height >= 48
          ? Math.min(22, el.height * 0.22)
          : basePadY;
  const padBottom = el.kind === 'document' && el.height >= 48 ? Math.min(16, el.height * 0.18) : basePadY;

  const contentW = Math.max(10, el.width - padX * 2);
  const contentH = Math.max(8, el.height - padTop - padBottom);

  const measureText = (text: string, font: string) => {
    ctx.font = font;
    return ctx.measureText(text).width;
  };

  const { lines, totalHeight, fittedFontSize } = fitRichParagraphsToBox(
    el.paragraphs,
    el.textStyle,
    contentW,
    contentH,
    measureText,
    5.5
  );
  const baseTextColor = resolveAdaptiveTextColor(el.textStyle.textColor, effectiveFill, isDark);

  let startY = padTop;
  if (el.textStyle.verticalAlign === 'middle') {
    startY = padTop + Math.max(0, (contentH - totalHeight) / 2);
  } else if (el.textStyle.verticalAlign === 'bottom') {
    startY = padTop + Math.max(0, contentH - totalHeight);
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(2, 2, Math.max(0, el.width - 4), Math.max(0, el.height - 4));
  ctx.clip();
  ctx.textBaseline = 'middle';

  let cursorY = startY;
  for (const line of lines) {
    const lineCenterY = cursorY + line.lineHeight / 2;
    let cursorX = padX;
    if (el.textStyle.align === 'center') {
      cursorX = padX + Math.max(0, (contentW - line.totalWidth) / 2);
    } else if (el.textStyle.align === 'right') {
      cursorX = padX + Math.max(0, contentW - line.totalWidth);
    }

    if (line.prefix) {
      ctx.font = getCanvasFontString(el.textStyle.fontFamily, fittedFontSize, el.textStyle.bold);
      ctx.fillStyle = baseTextColor;
      ctx.fillText(line.prefix, cursorX, lineCenterY);
      cursorX += line.prefixWidth;
    }

    for (const run of line.runs) {
      const span = run.span;
      const bold = span.bold ?? el.textStyle.bold;
      const italic = span.italic ?? el.textStyle.italic;
      const underline = span.underline ?? el.textStyle.underline;
      const strike = span.strikethrough ?? el.textStyle.strikethrough;
      const font = getCanvasFontString(
        el.textStyle.fontFamily,
        fittedFontSize,
        bold,
        italic,
        span.code
      );
      ctx.font = font;

      const bg = span.highlight && span.highlight !== 'transparent'
        ? span.highlight
        : el.textStyle.highlightColor && el.textStyle.highlightColor !== 'transparent'
          ? el.textStyle.highlightColor
          : span.code
            ? isDark
              ? 'rgba(148,163,184,0.18)'
              : 'rgba(15,23,42,0.08)'
            : null;

      if (bg) {
        ctx.fillStyle = bg;
        drawRoundedRectPath(
          ctx,
          cursorX,
          lineCenterY - fittedFontSize * 0.62,
          run.width,
          fittedFontSize * 1.24,
          span.code ? 4 : 2
        );
        ctx.fill();
      }

      const spanColor = span.color
        ? resolveAdaptiveTextColor(span.color, bg || effectiveFill, isDark)
        : baseTextColor;
      ctx.fillStyle = spanColor;
      const textOffset = span.code ? 3 : 0;
      ctx.fillText(run.text, cursorX + textOffset, lineCenterY);

      if (underline) {
        ctx.strokeStyle = spanColor;
        ctx.lineWidth = Math.max(0.8, fittedFontSize * 0.07);
        ctx.beginPath();
        ctx.moveTo(cursorX, lineCenterY + fittedFontSize * 0.45);
        ctx.lineTo(cursorX + run.width, lineCenterY + fittedFontSize * 0.45);
        ctx.stroke();
      }
      if (strike) {
        ctx.strokeStyle = spanColor;
        ctx.lineWidth = Math.max(0.8, fittedFontSize * 0.07);
        ctx.beginPath();
        ctx.moveTo(cursorX, lineCenterY);
        ctx.lineTo(cursorX + run.width, lineCenterY);
        ctx.stroke();
      }

      cursorX += run.width;
    }

    cursorY += line.lineHeight;
  }

  ctx.restore();
}

function drawSingleSelectionHandles(
  ctx: CanvasRenderingContext2D,
  el: DiagramElement,
  elementsMap: Map<string, DiagramElement>,
  zoom: number,
  isDark: boolean
) {
  ctx.save();
  const inv = 1 / zoom;

  if (el.kind === 'connector') {
    const { start, end } = getConnectorEndpoints(el, elementsMap);
    [start, end].forEach((pt) => {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 5.5 * inv, 0, Math.PI * 2);
      ctx.fillStyle = isDark ? '#0E1116' : '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 2 * inv;
      ctx.strokeStyle = '#0D9488';
      ctx.stroke();
    });
    ctx.restore();
    return;
  }

  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  ctx.translate(cx, cy);
  ctx.rotate((el.rotation * Math.PI) / 180);
  ctx.translate(-el.width / 2, -el.height / 2);

  ctx.strokeStyle = '#0D9488';
  ctx.lineWidth = 1.5 * inv;
  ctx.strokeRect(0, 0, el.width, el.height);

  if (!el.locked) {
    const hs = 8 * inv;
    const handles: Point[] = [
      { x: 0, y: 0 },
      { x: el.width / 2, y: 0 },
      { x: el.width, y: 0 },
      { x: el.width, y: el.height / 2 },
      { x: el.width, y: el.height },
      { x: el.width / 2, y: el.height },
      { x: 0, y: el.height },
      { x: 0, y: el.height / 2 },
    ];
    for (const h of handles) {
      ctx.fillStyle = isDark ? '#0E1116' : '#FFFFFF';
      ctx.strokeStyle = '#0D9488';
      ctx.lineWidth = 1.5 * inv;
      ctx.fillRect(h.x - hs / 2, h.y - hs / 2, hs, hs);
      ctx.strokeRect(h.x - hs / 2, h.y - hs / 2, hs, hs);
    }

    // Rotation stem + handle
    const rotY = -24 * inv;
    ctx.beginPath();
    ctx.moveTo(el.width / 2, 0);
    ctx.lineTo(el.width / 2, rotY);
    ctx.strokeStyle = '#0D9488';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(el.width / 2, rotY, 5 * inv, 0, Math.PI * 2);
    ctx.fillStyle = isDark ? '#0E1116' : '#FFFFFF';
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawMultiSelectionBox(
  ctx: CanvasRenderingContext2D,
  elements: DiagramElement[],
  zoom: number,
  _isDark: boolean
) {
  const b = getCombinedBounds(elements);
  if (!b) return;
  const inv = 1 / zoom;
  ctx.save();
  ctx.strokeStyle = '#0D9488';
  ctx.lineWidth = 1.5 * inv;
  ctx.setLineDash([5 * inv, 4 * inv]);
  ctx.strokeRect(b.x - 4, b.y - 4, b.width + 8, b.height + 8);
  ctx.restore();
}

function drawGuidesAndSpacings(
  ctx: CanvasRenderingContext2D,
  guides: AlignmentGuide[],
  spacings: SpacingIndicator[],
  zoom: number,
  isDark: boolean
) {
  const inv = 1 / zoom;
  ctx.save();
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 1 * inv;
  ctx.setLineDash([4 * inv, 3 * inv]);

  for (const g of guides) {
    ctx.beginPath();
    if (g.orientation === 'vertical') {
      ctx.moveTo(g.position, g.start);
      ctx.lineTo(g.position, g.end);
    } else {
      ctx.moveTo(g.start, g.position);
      ctx.lineTo(g.end, g.position);
    }
    ctx.stroke();
  }

  ctx.setLineDash([]);
  for (const sp of spacings) {
    ctx.strokeStyle = '#0D9488';
    ctx.lineWidth = 1.2 * inv;
    ctx.beginPath();
    if (sp.orientation === 'horizontal') {
      ctx.moveTo(sp.from, sp.crossPos);
      ctx.lineTo(sp.to, sp.crossPos);
    } else {
      ctx.moveTo(sp.crossPos, sp.from);
      ctx.lineTo(sp.crossPos, sp.to);
    }
    ctx.stroke();

    const midX = sp.orientation === 'horizontal' ? (sp.from + sp.to) / 2 : sp.crossPos;
    const midY = sp.orientation === 'horizontal' ? sp.crossPos : (sp.from + sp.to) / 2;
    const label = `${sp.distance}px`;
    ctx.font = `600 ${Math.round(10 * inv)}px "JetBrains Mono", monospace`;
    const tw = ctx.measureText(label).width + 8 * inv;
    const th = 16 * inv;
    ctx.fillStyle = isDark ? '#0F766E' : '#0D9488';
    drawRoundedRectPath(ctx, midX - tw / 2, midY - th / 2, tw, th, 4 * inv);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, midX, midY);
  }
  ctx.restore();
}
