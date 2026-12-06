import { DiagramElement, ERColumn, EREditTarget, Point } from '../types/diagram';
import { generateId } from './elementFactory';
import { rotatePoint } from './geometry';

export const ER_HEADER_HEIGHT = 34;
export const ER_ROW_HEIGHT = 28;
export const ER_FOOTER_PAD = 10;

export type ERMeasureFn = (text: string, font: string) => number;

const fallbackMeasure: ERMeasureFn = (text, font) => {
  const m = font.match(/([\d.]+)px/);
  const px = m ? Number(m[1]) : 12;
  return text.length * px * 0.62;
};

/**
 * Computes auto-fitted dimensions for an ER Table card so rows, types,
 * constraints, and table titles fit cleanly without text clipping.
 */
export function computeERTableSize(
  currentWidth: number,
  columns: ERColumn[],
  tableTitle: string,
  measureText: ERMeasureFn = fallbackMeasure,
  allowWidthShrink = false
): { width: number; height: number } {
  const height = Math.max(84, ER_HEADER_HEIGHT + columns.length * ER_ROW_HEIGHT + ER_FOOTER_PAD);
  const titleW = measureText(tableTitle || 'table', '700 13px "JetBrains Mono", monospace') + 36;

  let widestRow = 180;
  for (const col of columns) {
    const keyW = col.key ? 34 : 14;
    const nameW = measureText(col.name || '', '500 12px "JetBrains Mono", monospace');
    const typeW = measureText(col.type || '', '400 11px "JetBrains Mono", monospace');
    const constraintW = col.constraint?.trim()
      ? measureText(col.constraint.trim(), '600 10px "JetBrains Mono", monospace') + 18
      : 0;
    const rowW = 14 + keyW + nameW + 18 + constraintW + typeW + 14;
    if (rowW > widestRow) widestRow = rowW;
  }

  const neededWidth = Math.ceil(Math.max(190, titleW, widestRow));
  const width = allowWidthShrink ? neededWidth : Math.max(currentWidth, neededWidth);
  return { width, height };
}

/**
 * Hit-tests a world point against an ER Table card to identify whether the user
 * double-clicked/hovered the header or a specific row & cell.
 */
export function hitTestERTableRegion(
  el: DiagramElement,
  worldPt: Point
): EREditTarget | null {
  if (el.kind !== 'er_table') return null;
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  const local = rotatePoint(worldPt.x, worldPt.y, cx, cy, -el.rotation);

  const dx = local.x - el.x;
  const dy = local.y - el.y;
  if (dx < -4 || dx > el.width + 4 || dy < -4 || dy > el.height + 4) {
    return null;
  }

  if (dy <= ER_HEADER_HEIGHT) {
    return { kind: 'header' };
  }

  const cols = el.columns || [];
  if (cols.length === 0) {
    return { kind: 'header' };
  }

  const rawIdx = Math.floor((dy - ER_HEADER_HEIGHT) / ER_ROW_HEIGHT);
  const rowIndex = Math.max(0, Math.min(cols.length - 1, rawIdx));

  if (dx <= 42) {
    return { kind: 'row', rowIndex, cell: 'key' };
  }
  const hasConstraint = Boolean(cols[rowIndex]?.constraint?.trim());
  if (dx >= el.width - 78) {
    return { kind: 'row', rowIndex, cell: 'type' };
  }
  if (hasConstraint && dx >= el.width - 140) {
    return { kind: 'row', rowIndex, cell: 'constraint' };
  }
  return { kind: 'row', rowIndex, cell: 'name' };
}

export function cycleKeyBadge(current?: 'PK' | 'FK' | ''): 'PK' | 'FK' | '' {
  if (!current) return 'PK';
  if (current === 'PK') return 'FK';
  return '';
}

export function applyERColumnsUpdate(
  el: DiagramElement,
  nextColumns: ERColumn[],
  nextTitle?: string,
  measureText?: ERMeasureFn
): DiagramElement {
  const title = nextTitle !== undefined ? nextTitle : el.tableTitle || el.name || 'table';
  const size = computeERTableSize(el.width, nextColumns, title, measureText);
  return {
    ...el,
    tableTitle: title,
    name: title.trim() || 'table',
    columns: nextColumns,
    width: size.width,
    height: size.height,
  };
}

export function addERColumnToElement(
  el: DiagramElement,
  partial: Partial<ERColumn> = {},
  measureText?: ERMeasureFn
): { element: DiagramElement; newIndex: number } {
  const existing = el.columns || [];
  const nextCol: ERColumn = {
    id: generateId('col'),
    name: partial.name ?? `field_${existing.length + 1}`,
    type: partial.type ?? 'varchar',
    key: partial.key ?? '',
    constraint: partial.constraint ?? '',
  };
  const nextColumns = [...existing, nextCol];
  return {
    element: applyERColumnsUpdate(el, nextColumns, undefined, measureText),
    newIndex: nextColumns.length - 1,
  };
}

export function updateERColumnInElement(
  el: DiagramElement,
  rowIndex: number,
  patch: Partial<ERColumn>,
  measureText?: ERMeasureFn
): DiagramElement {
  const existing = el.columns || [];
  if (rowIndex < 0 || rowIndex >= existing.length) return el;
  const nextColumns = existing.map((col, idx) => (idx === rowIndex ? { ...col, ...patch } : col));
  return applyERColumnsUpdate(el, nextColumns, undefined, measureText);
}

export function deleteERColumnFromElement(
  el: DiagramElement,
  rowIndex: number,
  measureText?: ERMeasureFn
): DiagramElement {
  const existing = el.columns || [];
  const nextColumns = existing.filter((_, idx) => idx !== rowIndex);
  return applyERColumnsUpdate(el, nextColumns, undefined, measureText);
}

export function moveERColumnInElement(
  el: DiagramElement,
  rowIndex: number,
  direction: -1 | 1
): DiagramElement {
  const existing = el.columns || [];
  const target = rowIndex + direction;
  if (rowIndex < 0 || rowIndex >= existing.length || target < 0 || target >= existing.length) {
    return el;
  }
  const nextColumns = [...existing];
  const [moved] = nextColumns.splice(rowIndex, 1);
  nextColumns.splice(target, 0, moved);
  return { ...el, columns: nextColumns };
}
