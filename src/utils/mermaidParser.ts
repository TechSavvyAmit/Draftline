import { ArrowheadType, ConnectorBinding, DiagramElement, ShapeKind, StrokeDash } from '../types/diagram';
import { createDefaultContainerStyle, createDefaultTextStyle, createShapeElement, generateId } from './elementFactory';
import { getAnchorPoint } from './geometry';

export interface ParsedMermaidNode {
  id: string;
  label: string;
  kind: ShapeKind;
}

export interface ParsedMermaidEdge {
  from: string;
  to: string;
  label: string;
  dashed: boolean;
  thick: boolean;
}

export interface ParsedMermaidResult {
  direction: 'TD' | 'LR';
  nodes: ParsedMermaidNode[];
  edges: ParsedMermaidEdge[];
}

function parseNodeToken(rawToken: string): { id: string; label?: string; kind?: ShapeKind } {
  const token = rawToken.trim();
  // Match id + shape bracket syntax
  // [(db)] cylinder
  let m = token.match(/^([A-Za-z0-9_-]+)\s*\[\((.+)\)\]$/);
  if (m) return { id: m[1], label: stripQuotes(m[2]), kind: 'database' };

  // [[sub]] subprocess
  m = token.match(/^([A-Za-z0-9_-]+)\s*\[\[(.+)\]\]$/);
  if (m) return { id: m[1], label: stripQuotes(m[2]), kind: 'subprocess' };

  // ((circle)) ellipse
  m = token.match(/^([A-Za-z0-9_-]+)\s*\(\((.+)\)\)$/);
  if (m) return { id: m[1], label: stripQuotes(m[2]), kind: 'ellipse' };

  // ([pill]) terminator
  m = token.match(/^([A-Za-z0-9_-]+)\s*\(\[(.+)\]\)$/);
  if (m) return { id: m[1], label: stripQuotes(m[2]), kind: 'terminator' };

  // {{hex}} hexagon
  m = token.match(/^([A-Za-z0-9_-]+)\s*\{\{(.+)\}\}$/);
  if (m) return { id: m[1], label: stripQuotes(m[2]), kind: 'hexagon' };

  // {diamond}
  m = token.match(/^([A-Za-z0-9_-]+)\s*\{(.+)\}$/);
  if (m) return { id: m[1], label: stripQuotes(m[2]), kind: 'diamond' };

  // (rounded)
  m = token.match(/^([A-Za-z0-9_-]+)\s*\((.+)\)$/);
  if (m) return { id: m[1], label: stripQuotes(m[2]), kind: 'terminator' };

  // [/io/] parallelogram
  m = token.match(/^([A-Za-z0-9_-]+)\s*\[\/(.+)\/\]$/);
  if (m) return { id: m[1], label: stripQuotes(m[2]), kind: 'parallelogram' };

  // [rect]
  m = token.match(/^([A-Za-z0-9_-]+)\s*\[(.+)\]$/);
  if (m) return { id: m[1], label: stripQuotes(m[2]), kind: 'rectangle' };

  const idOnly = token.match(/^([A-Za-z0-9_-]+)$/);
  if (idOnly) return { id: idOnly[1] };

  return { id: token.replace(/[^A-Za-z0-9_-]/g, '_') || 'node', label: token, kind: 'rectangle' };
}

function stripQuotes(str: string): string {
  const s = str.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  return s;
}

export function parseMermaidSyntax(source: string): ParsedMermaidResult {
  const rawLines = source
    .replace(/\\n/g, '\n')
    .split(/\r?\n|;/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('%%'));

  let direction: 'TD' | 'LR' = 'TD';
  const nodeMap = new Map<string, ParsedMermaidNode>();
  const edges: ParsedMermaidEdge[] = [];

  const ensureNode = (parsed: { id: string; label?: string; kind?: ShapeKind }) => {
    const existing = nodeMap.get(parsed.id);
    if (!existing) {
      nodeMap.set(parsed.id, {
        id: parsed.id,
        label: parsed.label ?? parsed.id,
        kind: parsed.kind ?? 'rectangle',
      });
    } else {
      if (parsed.label !== undefined) existing.label = parsed.label;
      if (parsed.kind !== undefined) existing.kind = parsed.kind;
    }
  };

  for (const line of rawLines) {
    const headerMatch = line.match(/^(?:graph|flowchart)\s+(TD|TB|LR|RL|BT)/i);
    if (headerMatch) {
      const dir = headerMatch[1].toUpperCase();
      direction = dir === 'LR' || dir === 'RL' ? 'LR' : 'TD';
      continue;
    }
    if (/^(subgraph|end|classDef|class|style|linkStyle)\b/i.test(line)) {
      continue;
    }

    // Parse chained edges like A --> B --> C or A -->|Yes| B
    // Split carefully around arrow operators
    const edgeRegex = /^(.+?)\s*(-->|-.->|==>|--\s+[^-]+\s+-->|---|\-\.\-)\s*(?:\|([^|]*)\|)?\s*(.+)$/;
    const match = line.match(edgeRegex);
    if (match) {
      const leftStr = match[1].trim();
      const arrowOp = match[2].trim();
      let label = (match[3] || '').trim();
      const rightStr = match[4].trim();

      if (arrowOp.startsWith('-- ') && arrowOp.endsWith(' -->')) {
        label = arrowOp.slice(3, -4).trim();
      }

      const leftNode = parseNodeToken(leftStr);
      const rightNode = parseNodeToken(rightStr);
      ensureNode(leftNode);
      ensureNode(rightNode);

      edges.push({
        from: leftNode.id,
        to: rightNode.id,
        label: stripQuotes(label),
        dashed: arrowOp.includes('-.'),
        thick: arrowOp.includes('=='),
      });
    } else {
      const single = parseNodeToken(line);
      if (single.id) {
        ensureNode(single);
      }
    }
  }

  return {
    direction,
    nodes: Array.from(nodeMap.values()),
    edges,
  };
}

export function mermaidToDiagramElements(
  source: string,
  originX = 120,
  originY = 120
): { elements: DiagramElement[]; parsed: ParsedMermaidResult } {
  const parsed = parseMermaidSyntax(source);
  if (parsed.nodes.length === 0) {
    return { elements: [], parsed };
  }

  // Topological level assignment (longest-path layering)
  const levelMap = new Map<string, number>();
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();

  for (const n of parsed.nodes) {
    levelMap.set(n.id, 0);
    inDegree.set(n.id, 0);
    adj.set(n.id, []);
  }
  for (const e of parsed.edges) {
    adj.get(e.from)?.push(e.to);
    inDegree.set(e.to, (inDegree.get(e.to) || 0) + 1);
  }

  const queue: string[] = [];
  for (const n of parsed.nodes) {
    if ((inDegree.get(n.id) || 0) === 0) queue.push(n.id);
  }
  if (queue.length === 0) queue.push(parsed.nodes[0].id);

  const visited = new Set<string>();
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (visited.has(cur)) continue;
    visited.add(cur);
    const curLevel = levelMap.get(cur) || 0;
    for (const nxt of adj.get(cur) || []) {
      const nextLevel = Math.max(levelMap.get(nxt) || 0, curLevel + 1);
      levelMap.set(nxt, nextLevel);
      if (!visited.has(nxt)) queue.push(nxt);
    }
  }

  const layers = new Map<number, ParsedMermaidNode[]>();
  for (const n of parsed.nodes) {
    const lvl = levelMap.get(n.id) || 0;
    if (!layers.has(lvl)) layers.set(lvl, []);
    layers.get(lvl)!.push(n);
  }

  const nodeElementMap = new Map<string, DiagramElement>();
  const elements: DiagramElement[] = [];

  const sortedLevels = Array.from(layers.keys()).sort((a, b) => a - b);
  const colSpacing = parsed.direction === 'LR' ? 260 : 220;
  const rowSpacing = parsed.direction === 'LR' ? 140 : 165;

  const maxLayerCount = Math.max(...sortedLevels.map((l) => layers.get(l)!.length), 1);

  for (const lvl of sortedLevels) {
    const group = layers.get(lvl)!;
    const offset = ((maxLayerCount - group.length) * (parsed.direction === 'LR' ? rowSpacing : colSpacing)) / 2;

    group.forEach((node, idx) => {
      const x =
        parsed.direction === 'LR'
          ? originX + lvl * colSpacing
          : originX + idx * colSpacing + offset;
      const y =
        parsed.direction === 'LR'
          ? originY + idx * rowSpacing + offset
          : originY + lvl * rowSpacing;

      const styleByKind =
        node.kind === 'diamond'
          ? { fillColor: '#FEF3C7', strokeColor: '#D97706', textColor: '#78350F' }
          : node.kind === 'database'
            ? { fillColor: '#DBEAFE', strokeColor: '#1D4ED8', textColor: '#1E3A8A' }
            : node.kind === 'terminator'
              ? { fillColor: '#CCFBF1', strokeColor: '#0F766E', textColor: '#134E4A' }
              : { fillColor: '#FFFFFF', strokeColor: '#334155', textColor: '#0F172A' };

      const el = createShapeElement(node.kind, x, y, {
        label: node.label,
        containerStyle: {
          fillColor: styleByKind.fillColor,
          strokeColor: styleByKind.strokeColor,
        },
        textStyle: {
          textColor: styleByKind.textColor,
          bold: node.kind === 'terminator',
        },
      });
      nodeElementMap.set(node.id, el);
      elements.push(el);
    });
  }

  // Create magnetic connectors
  for (const edge of parsed.edges) {
    const fromEl = nodeElementMap.get(edge.from);
    const toEl = nodeElementMap.get(edge.to);
    if (!fromEl || !toEl) continue;

    const startSide = parsed.direction === 'LR' ? 'right' : 'bottom';
    const endSide = parsed.direction === 'LR' ? 'left' : 'top';
    const p1 = getAnchorPoint(fromEl, startSide);
    const p2 = getAnchorPoint(toEl, endSide);

    const startBinding: ConnectorBinding = { elementId: fromEl.id, side: startSide };
    const endBinding: ConnectorBinding = { elementId: toEl.id, side: endSide };
    const strokeDash: StrokeDash = edge.dashed ? 'dashed' : 'solid';
    const endArrow: ArrowheadType = 'arrow';

    const conn: DiagramElement = {
      id: generateId('conn'),
      kind: 'connector',
      name: edge.label || 'Connector',
      x: Math.min(p1.x, p2.x),
      y: Math.min(p1.y, p2.y),
      width: Math.max(10, Math.abs(p2.x - p1.x)),
      height: Math.max(10, Math.abs(p2.y - p1.y)),
      rotation: 0,
      seed: Math.floor(Math.random() * 100000),
      locked: false,
      hidden: false,
      containerStyle: createDefaultContainerStyle({
        fillColor: 'transparent',
        fillStyle: 'none',
        strokeColor: '#0F766E',
        strokeWidth: edge.thick ? 3 : 2,
        strokeDash,
      }),
      textStyle: createDefaultTextStyle({
        fontSize: 12,
        bold: true,
        textColor: '#0F172A',
      }),
      paragraphs: edge.label
        ? [{ listType: 'none', spans: [{ text: edge.label, bold: true }] }]
        : [{ listType: 'none', spans: [{ text: '' }] }],
      points: [p1, p2],
      routing: 'curved',
      startArrow: 'none',
      endArrow,
      startBinding,
      endBinding,
      animateFlow: false,
    };
    elements.push(conn);
  }

  return { elements, parsed };
}
