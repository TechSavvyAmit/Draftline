import React from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import {
  addERColumnToElement,
  cycleKeyBadge,
  deleteERColumnFromElement,
  ER_HEADER_HEIGHT,
  ER_ROW_HEIGHT,
  moveERColumnInElement,
  updateERColumnInElement,
} from '../utils/erTable';

interface ERTableOverlayProps {
  hoveredId: string | null;
  hoveredERRow: { elementId: string; rowIndex: number } | null;
}

export const ERTableOverlay: React.FC<ERTableOverlayProps> = ({ hoveredId, hoveredERRow }) => {
  const {
    activeBoard,
    selectedIds,
    editingId,
    setEditingId,
    setEREditTarget,
    setSelectedIds,
    updateElementById,
    tool,
  } = useStudio();

  if (editingId || (tool !== 'select' && tool !== 'hand')) return null;

  const targetId =
    selectedIds.size === 1
      ? Array.from(selectedIds)[0]
      : hoveredId;
  if (!targetId) return null;

  const el = activeBoard.elements.find((item) => item.id === targetId);
  if (!el || el.hidden || el.locked || el.kind !== 'er_table') return null;

  const vp = activeBoard.viewport;
  const screenX = el.x * vp.zoom + vp.panX;
  const screenY = el.y * vp.zoom + vp.panY;
  const screenW = el.width * vp.zoom;
  const screenH = el.height * vp.zoom;

  const cols = el.columns || [];
  const activeRowIndex =
    hoveredERRow && hoveredERRow.elementId === el.id ? hoveredERRow.rowIndex : null;

  const handleAddField = (e: React.MouseEvent) => {
    e.stopPropagation();
    let createdIdx = cols.length;
    updateElementById(el.id, (item) => {
      const res = addERColumnToElement(item);
      createdIdx = res.newIndex;
      return res.element;
    });
    setSelectedIds([el.id]);
    setEREditTarget({ kind: 'row', rowIndex: createdIdx, cell: 'name' });
    setEditingId(el.id);
  };

  return (
    <div
      aria-label="ER table card controls"
      style={{
        left: `${screenX}px`,
        top: `${screenY}px`,
        width: `${screenW}px`,
        height: `${screenH}px`,
      }}
      className="group pointer-events-none absolute z-20"
    >
      {/* Quick header edit button on hover/selection */}
      <button
        type="button"
        aria-label={`Edit table title ${el.tableTitle || el.name}`}
        title="Double-click header or click to rename table"
        onClick={(e) => {
          e.stopPropagation();
          setSelectedIds([el.id]);
          setEREditTarget({ kind: 'header' });
          setEditingId(el.id);
        }}
        style={{ height: `${Math.max(22, ER_HEADER_HEIGHT * vp.zoom)}px` }}
        className="pointer-events-auto absolute top-0 right-1 flex items-center gap-1 rounded px-1.5 text-[10px] font-medium text-white/85 opacity-80 transition-opacity hover:bg-black/25 hover:text-white hover:opacity-100 focus:opacity-100"
      >
        <Pencil className="h-3 w-3" />
      </button>

      {/* Active row floating controls */}
      {activeRowIndex !== null && cols[activeRowIndex] && (
        <div
          style={{
            top: `${(ER_HEADER_HEIGHT + activeRowIndex * ER_ROW_HEIGHT) * vp.zoom}px`,
            height: `${Math.max(24, ER_ROW_HEIGHT * vp.zoom)}px`,
          }}
          className="pointer-events-auto absolute right-1 flex items-center gap-0.5 rounded-md border border-slate-200 bg-white/95 px-1 shadow-sm backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/95"
        >
          <button
            type="button"
            aria-label={`Cycle key badge for ${cols[activeRowIndex].name}`}
            title="Toggle PK / FK / None"
            onClick={(e) => {
              e.stopPropagation();
              const current = cols[activeRowIndex];
              updateElementById(el.id, (item) =>
                updateERColumnInElement(item, activeRowIndex, {
                  key: cycleKeyBadge(current.key),
                })
              );
            }}
            className="font-mono-tech rounded px-1 py-0.5 text-[10px] font-bold text-amber-600 hover:bg-slate-100 dark:text-amber-400 dark:hover:bg-slate-800"
          >
            {cols[activeRowIndex].key || 'KEY'}
          </button>
          <button
            type="button"
            aria-label={`Edit field ${cols[activeRowIndex].name}`}
            title="Edit row"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedIds([el.id]);
              setEREditTarget({ kind: 'row', rowIndex: activeRowIndex, cell: 'name' });
              setEditingId(el.id);
            }}
            className="rounded p-0.5 text-slate-600 hover:bg-slate-100 hover:text-teal-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Pencil className="h-3 w-3" />
          </button>
          <button
            type="button"
            disabled={activeRowIndex === 0}
            aria-label={`Move field ${cols[activeRowIndex].name} up`}
            title="Move Up"
            onClick={(e) => {
              e.stopPropagation();
              updateElementById(el.id, (item) => moveERColumnInElement(item, activeRowIndex, -1));
            }}
            className="rounded p-0.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ArrowUp className="h-3 w-3" />
          </button>
          <button
            type="button"
            disabled={activeRowIndex === cols.length - 1}
            aria-label={`Move field ${cols[activeRowIndex].name} down`}
            title="Move Down"
            onClick={(e) => {
              e.stopPropagation();
              updateElementById(el.id, (item) => moveERColumnInElement(item, activeRowIndex, 1));
            }}
            className="rounded p-0.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ArrowDown className="h-3 w-3" />
          </button>
          <button
            type="button"
            aria-label={`Delete field ${cols[activeRowIndex].name}`}
            title="Delete Field"
            onClick={(e) => {
              e.stopPropagation();
              updateElementById(el.id, (item) => deleteERColumnFromElement(item, activeRowIndex));
            }}
            className="rounded p-0.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Bottom-left + Add Field pill (offset from center QuickCreate + handle) */}
      <button
        type="button"
        aria-label="Add field to table"
        onClick={handleAddField}
        style={{ left: '4px', top: `${screenH + 8}px` }}
        className="pointer-events-auto absolute flex items-center gap-1 rounded-full border border-teal-600/40 bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 shadow-xs backdrop-blur-xs transition-colors hover:bg-teal-700 hover:text-white dark:border-teal-400/40 dark:bg-slate-900/95 dark:text-teal-300 dark:hover:bg-teal-600"
      >
        <Plus className="h-3 w-3" />
        <span>Add Field</span>
      </button>
    </div>
  );
};
