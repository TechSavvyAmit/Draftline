import rough from 'roughjs';
import { drawElement } from '../canvas/renderScene';
import {
  AnchorSide,
  ArrowheadType,
  ConnectorBinding,
  ContainerStyle,
  DiagramElement,
  ERColumn,
  Point,
  RichParagraph,
  RichSpan,
  RenderMode,
  ShapeKind,
  TextStyle,
} from '../types/diagram';
import { createDefaultContainerStyle, createDefaultTextStyle } from './elementFactory';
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
    app: 'Drafltine',
    version: 1,
    boardName,
    exportedAt: new Date().toISOString(),
    elements,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const safeName = boardName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'diagram';
  triggerDownload(blob, `${safeName}.drafltine.json`);
}

export function parseImportedJson(raw: string): { boardName?: string; elements: DiagramElement[] } {
  const parsed = JSON.parse(raw);
  const rawElements: unknown = Array.isArray(parsed) ? parsed : parsed?.elements;
  if (!Array.isArray(rawElements)) throw new Error('Invalid Drafltine JSON scene file.');

  const validKinds: ShapeKind[] = [
    'rectangle', 'diamond', 'ellipse', 'frame', 'sticky', 'text', 'image', 'pen', 'connector',
    'terminator', 'database', 'document', 'parallelogram', 'hexagon', 'subprocess', 'server',
    'cloud', 'load_balancer', 'api_gateway', 'message_queue', 'cache', 'microservice', 'browser',
    'mobile', 'actor', 'er_table', 'mindmap_node',
  ];
  const validSides: AnchorSide[] = ['top', 'right', 'bottom', 'left', 'center'];
  const validArrowheads: ArrowheadType[] = ['none', 'arrow', 'triangle', 'dot', 'diamond'];
  const validFillStyles = ['solid', 'tinted', 'hachure', 'none'] as const;
  const validStrokeDashes = ['solid', 'dashed', 'dotted'] as const;
  const validRenderModes = ['inherit', 'vector', 'sketchy'] as const;
  const validFontFamilies = ['sans', 'mono', 'hand'] as const;
  const validTextAlignments = ['left', 'center', 'right'] as const;
  const validVerticalAlignments = ['top', 'middle', 'bottom'] as const;
  const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);
  const isFiniteNumber = (value: unknown): value is number =>
    typeof value === 'number' && Number.isFinite(value);
  const parseBinding = (value: unknown): ConnectorBinding | null => {
    if (value == null) return null;
    if (
      !isRecord(value) ||
      typeof value.elementId !== 'string' ||
      !validSides.includes(value.side as AnchorSide)
    ) {
      throw new Error('Invalid connector binding in Drafltine JSON scene file.');
    }
    return {
      elementId: value.elementId,
      side: value.side as AnchorSide,
      ...(isFiniteNumber(value.position)
        ? { position: Math.max(0, Math.min(1, value.position)) }
        : {}),
    };
  };

  const ids = new Set<string>();
  const elements = rawElements.map((value, index): DiagramElement => {
    if (
      !isRecord(value) ||
      typeof value.id !== 'string' ||
      !value.id.trim() ||
      typeof value.name !== 'string' ||
      !validKinds.includes(value.kind as ShapeKind) ||
      !isFiniteNumber(value.x) ||
      !isFiniteNumber(value.y) ||
      !isFiniteNumber(value.width) ||
      !isFiniteNumber(value.height) ||
      value.width < 0 ||
      value.height < 0
    ) {
      throw new Error(`Invalid element at index ${index} in Drafltine JSON scene file.`);
    }
    if (ids.has(value.id)) {
      throw new Error(`Duplicate element ID "${value.id}" in Drafltine JSON scene file.`);
    }
    ids.add(value.id);

    const rawContainer = isRecord(value.containerStyle) ? value.containerStyle : {};
    const rawText = isRecord(value.textStyle) ? value.textStyle : {};
    const validParagraphs = (input: unknown): input is RichParagraph[] =>
      Array.isArray(input) &&
      input.every(
        (paragraph) =>
          isRecord(paragraph) &&
          Array.isArray(paragraph.spans) &&
          paragraph.spans.every((span) => isRecord(span) && typeof span.text === 'string')
      );
    const rawParagraphs = value.paragraphs === undefined ? [] : value.paragraphs;
    if (!validParagraphs(rawParagraphs)) {
      throw new Error(`Invalid text content on element "${value.id}".`);
    }
    const paragraphs: RichParagraph[] = rawParagraphs.map((paragraph) => ({
      listType:
        paragraph.listType === 'bullet' || paragraph.listType === 'number'
          ? paragraph.listType
          : 'none',
      spans: paragraph.spans.map((span): RichSpan => ({
        text: span.text,
        ...(typeof span.bold === 'boolean' ? { bold: span.bold } : {}),
        ...(typeof span.italic === 'boolean' ? { italic: span.italic } : {}),
        ...(typeof span.underline === 'boolean' ? { underline: span.underline } : {}),
        ...(typeof span.strikethrough === 'boolean' ? { strikethrough: span.strikethrough } : {}),
        ...(typeof span.code === 'boolean' ? { code: span.code } : {}),
        ...(typeof span.color === 'string' ? { color: span.color } : {}),
        ...(typeof span.highlight === 'string' ? { highlight: span.highlight } : {}),
      })),
    }));
    if (
      value.points !== undefined &&
      (!Array.isArray(value.points) ||
        !value.points.every(
          (point) =>
            isRecord(point) &&
            isFiniteNumber(point.x) &&
            isFiniteNumber(point.y) &&
            (point.pressure === undefined || isFiniteNumber(point.pressure))
        ))
    ) {
      throw new Error(`Invalid points on element "${value.id}".`);
    }
    if (value.kind === 'connector' && (!Array.isArray(value.points) || value.points.length < 2)) {
      throw new Error(`Connector "${value.id}" must have at least two points.`);
    }
    if (
      value.columns !== undefined &&
      (!Array.isArray(value.columns) ||
        !value.columns.every(
          (column) =>
            isRecord(column) &&
            typeof column.id === 'string' &&
            typeof column.name === 'string' &&
            typeof column.type === 'string'
        ))
    ) {
      throw new Error(`Invalid table columns on element "${value.id}".`);
    }
    if (value.imageDataUrl !== undefined && typeof value.imageDataUrl !== 'string') {
      throw new Error(`Invalid image data on element "${value.id}".`);
    }

    const startBinding = parseBinding(value.startBinding);
    const endBinding = parseBinding(value.endBinding);
    const containerStyle: ContainerStyle = { ...createDefaultContainerStyle() };
    if (typeof rawContainer.fillColor === 'string') containerStyle.fillColor = rawContainer.fillColor;
    if (typeof rawContainer.strokeColor === 'string') containerStyle.strokeColor = rawContainer.strokeColor;
    if (validFillStyles.includes(rawContainer.fillStyle as (typeof validFillStyles)[number])) {
      containerStyle.fillStyle = rawContainer.fillStyle as ContainerStyle['fillStyle'];
    }
    if (isFiniteNumber(rawContainer.strokeWidth) && rawContainer.strokeWidth >= 0) {
      containerStyle.strokeWidth = rawContainer.strokeWidth;
    }
    if (validStrokeDashes.includes(rawContainer.strokeDash as (typeof validStrokeDashes)[number])) {
      containerStyle.strokeDash = rawContainer.strokeDash as ContainerStyle['strokeDash'];
    }
    if (isFiniteNumber(rawContainer.cornerRadius) && rawContainer.cornerRadius >= 0) {
      containerStyle.cornerRadius = rawContainer.cornerRadius;
    }
    if (typeof rawContainer.shadow === 'boolean') containerStyle.shadow = rawContainer.shadow;
    if (isFiniteNumber(rawContainer.opacity)) {
      containerStyle.opacity = Math.max(0, Math.min(1, rawContainer.opacity));
    }
    if (validRenderModes.includes(rawContainer.renderMode as (typeof validRenderModes)[number])) {
      containerStyle.renderMode = rawContainer.renderMode as ContainerStyle['renderMode'];
    }
    if (typeof rawContainer.headerAccent === 'boolean') {
      containerStyle.headerAccent = rawContainer.headerAccent;
    }

    const textStyle: TextStyle = { ...createDefaultTextStyle() };
    if (validFontFamilies.includes(rawText.fontFamily as (typeof validFontFamilies)[number])) {
      textStyle.fontFamily = rawText.fontFamily as TextStyle['fontFamily'];
    }
    if (isFiniteNumber(rawText.fontSize) && rawText.fontSize > 0) {
      textStyle.fontSize = Math.max(6, Math.min(200, rawText.fontSize));
    }
    if (typeof rawText.textColor === 'string') textStyle.textColor = rawText.textColor;
    if (typeof rawText.highlightColor === 'string') textStyle.highlightColor = rawText.highlightColor;
    if (typeof rawText.bold === 'boolean') textStyle.bold = rawText.bold;
    if (typeof rawText.italic === 'boolean') textStyle.italic = rawText.italic;
    if (typeof rawText.underline === 'boolean') textStyle.underline = rawText.underline;
    if (typeof rawText.strikethrough === 'boolean') textStyle.strikethrough = rawText.strikethrough;
    if (validTextAlignments.includes(rawText.align as (typeof validTextAlignments)[number])) {
      textStyle.align = rawText.align as TextStyle['align'];
    }
    if (validVerticalAlignments.includes(rawText.verticalAlign as (typeof validVerticalAlignments)[number])) {
      textStyle.verticalAlign = rawText.verticalAlign as TextStyle['verticalAlign'];
    }
    if (typeof rawText.autoGrow === 'boolean') textStyle.autoGrow = rawText.autoGrow;

    return {
      ...value,
      kind: value.kind as ShapeKind,
      rotation: isFiniteNumber(value.rotation) ? value.rotation : 0,
      seed: isFiniteNumber(value.seed) ? value.seed : 1,
      locked: value.locked === true,
      hidden: value.hidden === true,
      containerStyle,
      textStyle,
      paragraphs,
      points: Array.isArray(value.points)
        ? value.points.map((point) => {
            const validPoint = point as Record<string, number>;
            return {
              x: validPoint.x,
              y: validPoint.y,
              ...(validPoint.pressure !== undefined ? { pressure: validPoint.pressure } : {}),
            };
          })
        : undefined,
      columns: Array.isArray(value.columns)
        ? value.columns.map((column) => {
            const validColumn = column as Record<string, unknown>;
            return {
              id: validColumn.id as string,
              name: validColumn.name as string,
              type: validColumn.type as string,
              ...(validColumn.key === 'PK' || validColumn.key === 'FK' || validColumn.key === ''
                ? { key: validColumn.key as ERColumn['key'] }
                : {}),
              ...(typeof validColumn.constraint === 'string'
                ? { constraint: validColumn.constraint }
                : {}),
            };
          })
        : undefined,
      startBinding,
      endBinding,
      routing:
        value.routing === 'straight' || value.routing === 'curved' || value.routing === 'orthogonal'
          ? value.routing
          : 'curved',
      startArrow: validArrowheads.includes(value.startArrow as ArrowheadType)
        ? (value.startArrow as ArrowheadType)
        : 'none',
      endArrow: validArrowheads.includes(value.endArrow as ArrowheadType)
        ? (value.endArrow as ArrowheadType)
        : 'arrow',
    } as DiagramElement;
  });

  const validIds = new Set(elements.map((element) => element.id));
  const cleanElements = elements.map((element) => {
    if (element.kind !== 'connector') return element;
    return {
      ...element,
      startBinding:
        element.startBinding && validIds.has(element.startBinding.elementId)
          ? element.startBinding
          : null,
      endBinding:
        element.endBinding && validIds.has(element.endBinding.elementId)
          ? element.endBinding
          : null,
    };
  });
  const boardName =
    isRecord(parsed) && typeof parsed.boardName === 'string' && parsed.boardName.trim()
      ? parsed.boardName.trim()
      : undefined;
  return { boardName, elements: cleanElements };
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

function appendSvgArrowhead(
  parts: string[],
  point: Point,
  angle: number,
  type: ArrowheadType,
  color: string,
  strokeWidth: number,
  background: string
) {
  if (type === 'none') return;
  const size = Math.max(9, strokeWidth * 4.2);
  const transform = `translate(${point.x} ${point.y}) rotate(${(angle * 180) / Math.PI})`;
  const stroke = `stroke="${color}" stroke-width="${Math.max(1.5, strokeWidth)}" stroke-linecap="round" stroke-linejoin="round"`;

  if (type === 'arrow') {
    parts.push(
      `<path d="M ${-size} ${-size * 0.48} L 0 0 L ${-size} ${size * 0.48}" fill="none" ${stroke} transform="${transform}" />`
    );
  } else if (type === 'triangle') {
    parts.push(
      `<path d="M 0 0 L ${-size} ${-size * 0.48} L ${-size} ${size * 0.48} Z" fill="${color}" ${stroke} transform="${transform}" />`
    );
  } else if (type === 'dot') {
    parts.push(
      `<circle cx="${-size * 0.3}" cy="0" r="${size * 0.32}" fill="${color}" transform="${transform}" />`
    );
  } else if (type === 'diamond') {
    parts.push(
      `<path d="M 0 0 L ${-size * 0.65} ${-size * 0.38} L ${-size * 1.3} 0 L ${-size * 0.65} ${size * 0.38} Z" fill="${background}" ${stroke} transform="${transform}" />`
    );
  }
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
      let startAngle = Math.atan2(end.y - start.y, end.x - start.x);
      let endAngle = startAngle;
      let d = `M ${start.x} ${start.y} L ${end.x} ${end.y}`;
      if (routing === 'orthogonal') {
        const pts = computeOrthogonalPoints(start, end, startSide, endSide);
        d = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
        startAngle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
        endAngle = Math.atan2(
          pts[pts.length - 1].y - pts[pts.length - 2].y,
          pts[pts.length - 1].x - pts[pts.length - 2].x
        );
      } else if (routing === 'curved') {
        const { cp1, cp2 } = getConnectorControlPoints(start, end, startSide, endSide);
        d = `M ${start.x} ${start.y} C ${cp1.x} ${cp1.y}, ${cp2.x} ${cp2.y}, ${end.x} ${end.y}`;
        startAngle = Math.atan2(cp1.y - start.y, cp1.x - start.x);
        endAngle = Math.atan2(end.y - cp2.y, end.x - cp2.x);
      }
      const connectorStroke = stroke === 'transparent' ? '#0F766E' : stroke;
      parts.push(
        `<path d="${d}" fill="none" stroke="${connectorStroke}" stroke-width="${sw}" ${dash} stroke-linecap="round" stroke-linejoin="round" />`
      );
      const arrowBackground = isDark ? '#0E1116' : '#FAF9F6';
      appendSvgArrowhead(parts, end, endAngle, el.endArrow ?? 'arrow', connectorStroke, sw, arrowBackground);
      appendSvgArrowhead(parts, start, startAngle + Math.PI, el.startArrow ?? 'none', connectorStroke, sw, arrowBackground);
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
