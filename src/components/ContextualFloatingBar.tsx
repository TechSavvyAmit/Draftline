import React from 'react';
import {
  AlignCenter,
  AlignHorizontalDistributeCenter,
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyStart,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  BringToFront,
  Copy,
  Group,
  LayoutGrid,
  Play,
  Trash2,
} from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { getCombinedBounds } from '../utils/geometry';
import { QUICK_COLOR_SWATCHES } from '../utils/palettes';

export const ContextualFloatingBar: React.FC = () => {
  const {
    activeBoard,
    selectedIds,
    editingId,
    updateSelectedContainerStyle,
    updateSelectedTextStyle,
    alignSelected,
    distributeSelected,
    tidySelected,
    groupSelected,
    zOrderSelected,
    duplicateSelected,
    deleteSelected,
    commitElements,
  } = useStudio();

  if (selectedIds.size === 0 || editingId) return null;

  const selected = activeBoard.elements.filter((e) => selectedIds.has(e.id) && !e.hidden);
  if (selected.length === 0) return null;

  const bounds = getCombinedBounds(selected);
  if (!bounds) return null;

  const vp = activeBoard.viewport;
  const screenX = (bounds.x + bounds.width / 2) * vp.zoom + vp.panX;
  const screenY = bounds.y * vp.zoom + vp.panY - 52;

  const clampedX = Math.max(200, Math.min(window.innerWidth - 360, screenX));
  const clampedY = Math.max(12, Math.min(window.innerHeight - 140, screenY));
  const primary = selected[0];
  const isMulti = selected.length > 1;

  return (
    <div
      role="toolbar"
      aria-label="Selection quick actions"
      style={{ left: `${clampedX}px`, top: `${clampedY}px` }}
      className="pointer-events-auto absolute z-20 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-slate-200 bg-white/94 px-2 py-1 shadow-md backdrop-blur-md dark:border-slate-700 dark:bg-[#161B26]/95"
    >
      {/* Quick Fill Swatches */}
      {primary.kind !== 'connector' && primary.kind !== 'pen' && (
        <div className="flex items-center gap-1 pr-1">
          {QUICK_COLOR_SWATCHES.slice(0, 6).map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Quick fill ${c}`}
              onClick={() => updateSelectedContainerStyle({ fillColor: c, fillStyle: 'solid' })}
              className={`h-4 w-4 rounded-full border ${
                primary.containerStyle.fillColor === c
                  ? 'ring-2 ring-teal-600'
                  : 'border-slate-300 dark:border-slate-600'
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      )}

      {primary.kind === 'connector' && (
        <button
          type="button"
          onClick={() =>
            commitElements((prev) =>
              prev.map((e) =>
                selectedIds.has(e.id) && e.kind === 'connector'
                  ? { ...e, animateFlow: !e.animateFlow }
                  : e
              )
            )
          }
          className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium ${
            primary.animateFlow
              ? 'bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <Play className="h-3 w-3" /> Flow
        </button>
      )}

      <div className="h-4 w-px bg-slate-200 dark:bg-slate-700" />

      {isMulti ? (
        <>
          <button type="button" onClick={() => alignSelected('left')} title="Align Left" aria-label="Align Left" className="rounded p-1 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
            <AlignHorizontalJustifyStart className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => alignSelected('center')} title="Align Center" aria-label="Align Center" className="rounded p-1 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
            <AlignHorizontalJustifyCenter className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => alignSelected('middle')} title="Align Middle" aria-label="Align Middle" className="rounded p-1 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
            <AlignVerticalJustifyCenter className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => distributeSelected('horizontal')} title="Distribute Horizontally" aria-label="Distribute Horizontally" className="rounded p-1 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
            <AlignHorizontalDistributeCenter className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={tidySelected} title="Tidy Grid" aria-label="Tidy Grid" className="rounded p-1 text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-950/50">
            <LayoutGrid className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={groupSelected} title="Group (⌘G)" aria-label="Group" className="rounded p-1 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
            <Group className="h-3.5 w-3.5" />
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            onClick={() => updateSelectedTextStyle({ align: 'left' })}
            aria-label="Text align left"
            className="rounded p-1 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <AlignLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => updateSelectedTextStyle({ align: 'center' })}
            aria-label="Text align center"
            className="rounded p-1 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <AlignCenter className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => updateSelectedTextStyle({ align: 'right' })}
            aria-label="Text align right"
            className="rounded p-1 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <AlignRight className="h-3.5 w-3.5" />
          </button>
        </>
      )}

      <div className="h-4 w-px bg-slate-200 dark:bg-slate-700" />

      <button
        type="button"
        onClick={() => zOrderSelected('front')}
        aria-label="Bring to front"
        title="Bring to Front"
        className="rounded p-1 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        <BringToFront className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={duplicateSelected}
        aria-label="Duplicate"
        title="Duplicate (⌘D)"
        className="rounded p-1 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        <Copy className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={deleteSelected}
        aria-label="Delete"
        title="Delete"
        className="rounded p-1 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
