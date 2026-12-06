import rough from 'roughjs';
import { drawElement } from '../canvas/renderScene';
import { DiagramElement, RenderMode } from '../types/diagram';
import {
  computeOrthogonalPoints,
  getCombinedBounds,
  getConnectorControlPoints,
  getConnectorEndpoints,
  getConnectorMidpoint,
} from './geometry';
import {
  resolveAdaptiveFill,
  resolveAdaptiveStroke,
  resolveAdaptiveTextColor,
} from './palettes';
import { ER_HEADER_HEIGHT, ER_ROW_HEIGHT } from './erTable';
import { fitRichParagraphsToBox } from './richText';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportAsJson(boardName: string, elements: DiagramElement[]) {
  const payload = {
    app: 'Draftline Studio',
    version: 1,
    boardName,
    exportedAt: new Date().toISOString(),
    elements,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const safeName = boardName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'diagram';
  triggerDownload(blob, `${safeName}.draftline.json`);
}

export function parseImportedJson(raw: string): { boardName?: string; elements: DiagramElement[] } {
  const parsed = JSON.parse(raw);
  if (Array.isArray(parsed)) {
    return { elements: parsed };
  }
  if (parsed && Array.isArray(parsed.elements)) {
    return { boardName: parsed.boardName, elements: parsed.elements };
  }
  throw new Error('Invalid Draftline JSON scene file.');
}

export function exportAsPng(
  boardName: string,
  allElements: DiagramElement[],
  targetElements: DiagramElement[],
  renderMode: RenderMode,
  isDark: boolean,
  options: { scale: number; transparent: boolean }
) {
  const bounds = getCombinedBounds(targetElements);
  if (!bounds) return;

  const pad = 48;
  const w = Math.ceil(bounds.width + pad * 2);
  const h = Math.ceil(bounds.height + pad * 2);

  const canvas = document.createElement('canvas');
  canvas.width = w * options.scale;
  canvas.height = h * options.scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(options.scale, options.scale);
  if (!options.transparent) {
    ctx.fillStyle = isDark ? '#0E1116' : '#FAF9F6';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.translate(-bounds.x + pad, -bounds.y + pad);

  const elementsMap = new Map<string, DiagramElement>();
  for (const el of allElements) elementsMap.set(el.id, el);
  const rc = rough.canvas(canvas);

  const frames = targetElements.filter((e) => !e.hidden && e.kind === 'frame');
  const shapes = targetElements.filter((e) => !e.hidden && e.kind !== 'frame' && e.kind !== 'connector');
  const conns = targetElements.filter((e) => !e.hidden && e.kind === 'connector');

  for (const el of [...frames, ...shapes, ...conns]) {
    drawElement(ctx, rc, el, elementsMap, renderMode, isDark, false, 0);
  }

  canvas.toBlob((blob) => {
    if (!blob) return;
    const safeName = boardName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'diagram';
    triggerDownload(blob, `${safeName}.png`);
  }, 'image/png');
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportAsSvg(
  boardName: string,
  allElements: DiagramElement[],
  targetElements: DiagramElement[],
  isDark: boolean,
  transparent: boolean
) {
  const bounds = getCombinedBounds(targetElements);
  if (!bounds) return;

  const pad = 48;
  const minX = bounds.x - pad;
  const minY = bounds.y - pad;
  const w = Math.ceil(bounds.width + pad * 2);
  const h = Math.ceil(bounds.height + pad * 2);

  const elementsMap = new Map<string, DiagramElement>();
  for (const el of allElements) elementsMap.set(el.id, el);

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${minX} ${minY} ${w} ${h}">`
  );
  if (!transparent) {
    parts.push(`<rect x="${minX}" y="${minY}" width="${w}" height="${h}" fill="${isDark ? '#0E1116' : '#FAF9F6'}" />`);
  }

  const ordered = [
    ...targetElements.filter((e) => !e.hidden && e.kind === 'frame'),
    ...targetElements.filter((e) => !e.hidden && e.kind !== 'frame' && e.kind !== 'connector'),
    ...targetElements.filter((e) => !e.hidden && e.kind === 'connector'),
  ];

  for (const el of ordered) {
    const fill = resolveAdaptiveFill(el.containerStyle.fillColor, el.containerStyle.fillStyle, isDark);
    const stroke = resolveAdaptiveStroke(el.containerStyle.strokeColor, isDark);
    const sw = el.containerStyle.strokeWidth;
    const dash =
      el.containerStyle.strokeDash === 'dashed'
        ? 'stroke-dasharray="7 5"'
        : el.containerStyle.strokeDash === 'dotted'
          ? 'stroke-dasharray="2 5"'
          : '';

    if (el.kind === 'connector') {
      const { start, end, startSide, endSide } = getConnectorEndpoints(el, elementsMap);
      const routing = el.routing || 'curved';
      let d = `M ${start.x} ${start.y} L ${end.x} ${end.y}`;
      if (routing === 'orthogonal') {
        const pts = computeOrthogonalPoints(start, end, startSide, endSide);
        d = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
      } else if (routing === 'curved') {
        const { cp1, cp2 } = getConnectorControlPoints(start, end, startSide, endSide);
        d = `M ${start.x} ${start.y} C ${cp1.x} ${cp1.y}, ${cp2.x} ${cp2.y}, ${end.x} ${end.y}`;
      }
      parts.push(
        `<path d="${d}" fill="none" stroke="${stroke === 'transparent' ? '#0F766E' : stroke}" stroke-width="${sw}" ${dash} stroke-linecap="round" />`
      );
      if (el.endArrow && el.endArrow !== 'none') {
        const angle = Math.atan2(end.y - start.y, end.x - start.x);
        const s = 10;
        const ax1 = end.x - s * Math.cos(angle - Math.PI / 6);
        const ay1 = end.y - s * Math.sin(angle - Math.PI / 6);
        const ax2 = end.x - s * Math.cos(angle + Math.PI / 6);
        const ay2 = end.y - s * Math.sin(angle + Math.PI / 6);
        parts.push(
          `<path d="M ${ax1} ${ay1} L ${end.x} ${end.y} L ${ax2} ${ay2}" fill="none" stroke="${stroke === 'transparent' ? '#0F766E' : stroke}" stroke-width="${sw}" stroke-linecap="round" />`
        );
      }
      const label = el.paragraphs.map((p) => p.spans.map((s) => s.text).join('')).join(' ').trim();
      if (label) {
        const mid = getConnectorMidpoint(el, elementsMap);
        parts.push(
          `<rect x="${mid.x - label.length * 4 - 8}" y="${mid.y - 11}" width="${label.length * 8 + 16}" height="22" rx="11" fill="${isDark ? '#161B26' : '#FFFFFF'}" stroke="${stroke}" stroke-opacity="0.35" />`
        );
        parts.push(
          `<text x="${mid.x}" y="${mid.y + 4}" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="11" font-weight="600" fill="${isDark ? '#E2E8F0' : '#0F172A'}">${escapeXml(label)}</text>`
        );
      }
      continue;
    }

    if (el.kind === 'pen' && el.points && el.points.length > 1) {
      const d = el.points
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${el.x + p.x} ${el.y + p.y}`)
        .join(' ');
      parts.push(
        `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" />`
      );
      continue;
    }

    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    const tf = el.rotation ? `transform="rotate(${el.rotation} ${cx} ${cy})"` : '';
    parts.push(`<g ${tf} opacity="${el.containerStyle.opacity}">`);

    if (el.kind === 'ellipse') {
      parts.push(
        `<ellipse cx="${cx}" cy="${cy}" rx="${el.width / 2}" ry="${el.height / 2}" fill="${fill === 'transparent' ? 'none' : fill}" stroke="${stroke}" stroke-width="${sw}" ${dash} />`
      );
    } else if (el.kind === 'diamond') {
      const pts = `${cx},${el.y} ${el.x + el.width},${cy} ${cx},${el.y + el.height} ${el.x},${cy}`;
      parts.push(
        `<polygon points="${pts}" fill="${fill === 'transparent' ? 'none' : fill}" stroke="${stroke}" stroke-width="${sw}" ${dash} />`
      );
    } else if (el.kind !== 'text') {
      const r = el.kind === 'terminator' || el.kind === 'mindmap_node' ? Math.min(el.width, el.height) / 2 : el.containerStyle.cornerRadius;
      parts.push(
        `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${r}" fill="${fill === 'transparent' ? 'none' : fill}" stroke="${stroke}" stroke-width="${sw}" ${dash} />`
      );
    }

    if (el.kind === 'er_table') {
      const headerColor = stroke === 'transparent' ? '#0F766E' : stroke;
      const headerTextColor = resolveAdaptiveTextColor('#FFFFFF', headerColor, isDark);
      parts.push(
        `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${ER_HEADER_HEIGHT}" rx="6" fill="${headerColor}" />`
      );
      parts.push(
        `<text x="${el.x + 12}" y="${el.y + 21}" font-family="JetBrains Mono, monospace" font-size="13" font-weight="700" fill="${headerTextColor}">${escapeXml(el.tableTitle || el.name)}</text>`
      );
      (el.columns || []).forEach((col, i) => {
        const ry = el.y + ER_HEADER_HEIGHT + i * ER_ROW_HEIGHT + 18;
        const rightTag = [col.constraint?.trim(), col.type].filter(Boolean).join(' · ');
        parts.push(
          `<text x="${el.x + 12}" y="${ry}" font-family="JetBrains Mono, monospace" font-size="12" fill="${isDark ? '#E2E8F0' : '#0F172A'}">${col.key ? `[${col.key}] ` : ''}${escapeXml(col.name)}</text>`
        );
        parts.push(
          `<text x="${el.x + el.width - 12}" y="${ry}" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="11" fill="${isDark ? '#94A3B8' : '#64748B'}">${escapeXml(rightTag)}</text>`
        );
      });
    } else {
      const padX = el.kind === 'text' ? 4 : Math.min(14, Math.max(4, el.width * 0.1));
      const padY = el.kind === 'text' ? 2 : Math.min(10, Math.max(3, el.height * 0.1));
      const { lines, totalHeight, fittedFontSize } = fitRichParagraphsToBox(
        el.paragraphs,
        el.textStyle,
        Math.max(10, el.width - padX * 2),
        Math.max(8, el.height - padY * 2)
      );
      const baseColor = resolveAdaptiveTextColor(el.textStyle.textColor, fill, isDark);
      let ty = el.y + (el.height - totalHeight) / 2 + fittedFontSize;
      if (el.kind === 'frame') ty = el.y - 6;

      for (const line of lines) {
        const lineStr = (line.prefix || '') + line.runs.map((r) => r.text).join('');
        if (lineStr.trim()) {
          const anchor =
            el.textStyle.align === 'center' ? 'middle' : el.textStyle.align === 'right' ? 'end' : 'start';
          const tx =
            el.textStyle.align === 'center'
              ? cx
              : el.textStyle.align === 'right'
                ? el.x + el.width - padX
                : el.x + padX;
          parts.push(
            `<text x="${tx}" y="${ty}" text-anchor="${anchor}" font-family="Plus Jakarta Sans, sans-serif" font-size="${fittedFontSize}" font-weight="${el.textStyle.bold ? 700 : 400}" fill="${baseColor}">${escapeXml(lineStr)}</text>`
          );
        }
        ty += line.lineHeight;
      }
    }

    parts.push('</g>');
  }

  parts.push('</svg>');
  const blob = new Blob([parts.join('\n')], { type: 'image/svg+xml;charset=utf-8' });
  const safeName = boardName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'diagram';
  triggerDownload(blob, `${safeName}.svg`);
}
