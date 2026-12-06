import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { AnchorSide, ShapeKind } from '../types/diagram';
import { getAnchorPoint } from '../utils/geometry';

const QUICK_SWAP_KINDS: { kind: ShapeKind; label: string }[] = [
  { kind: 'rectangle', label: 'Process' },
  { kind: 'diamond', label: 'Decision' },
  { kind: 'ellipse', label: 'Ellipse' },
  { kind: 'database', label: 'Database' },
  { kind: 'api_gateway', label: 'Gateway' },
  { kind: 'sticky', label: 'Sticky' },
];

interface QuickCreateHandlesProps {
  hoveredId: string | null;
}

export const QuickCreateHandles: React.FC<QuickCreateHandlesProps> = ({ hoveredId }) => {
  const {
    activeBoard,
    selectedIds,
    editingId,
    tool,
    spawnConnectedShape,
    updateElementById,
  } = useStudio();

  const [swapTargetId, setSwapTargetId] = useState<string | null>(null);

  if (editingId || (tool !== 'select' && tool !== 'hand')) return null;

  const targetId =
    selectedIds.size === 1 ? Array.from(selectedIds)[0] : hoveredId;
  if (!targetId) return null;

  const el = activeBoard.elements.find((e) => e.id === targetId);
  if (!el || el.hidden || el.locked || el.kind === 'connector' || el.kind === 'pen' || el.kind === 'frame') {
    return null;
  }

  const vp = activeBoard.viewport;
  const sides: { side: AnchorSide; dx: number; dy: number }[] = [
    { side: 'top', dx: 0, dy: -20 },
    { side: 'right', dx: 20, dy: 0 },
    { side: 'bottom', dx: 0, dy: 20 },
    { side: 'left', dx: -20, dy: 0 },
  ];

  const handleSpawn = (side: AnchorSide) => {
    const created = spawnConnectedShape(el.id, side);
    if (created) {
      setSwapTargetId(created.id);
    }
  };

  const swappedEl = swapTargetId
    ? activeBoard.elements.find((e) => e.id === swapTargetId && selectedIds.has(e.id))
    : null;

  return (
    <>
      {sides.map(({ side, dx, dy }) => {
        const pt = getAnchorPoint(el, side);
        const sx = pt.x * vp.zoom + vp.panX + dx;
        const sy = pt.y * vp.zoom + vp.panY + dy;
        return (
          <button
            key={side}
            type="button"
            aria-label={`Quick create connected shape on ${side}`}
            title={`Add connected shape (${side})`}
            onClick={(e) => {
              e.stopPropagation();
              handleSpawn(side);
            }}
            style={{ left: `${sx}px`, top: `${sy}px` }}
            className="pointer-events-auto absolute z-20 flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-teal-600/50 bg-white text-teal-700 shadow-xs transition-transform hover:scale-115 hover:bg-teal-700 hover:text-white dark:border-teal-400/50 dark:bg-slate-900 dark:text-teal-300 dark:hover:bg-teal-600"
          >
            <Plus className="h-3 w-3" />
          </button>
        );
      })}

      {swappedEl && (
        <div
          style={{
            left: `${(swappedEl.x + swappedEl.width / 2) * vp.zoom + vp.panX}px`,
            top: `${(swappedEl.y + swappedEl.height) * vp.zoom + vp.panY + 14}px`,
          }}
          className="pointer-events-auto absolute z-30 flex -translate-x-1/2 items-center gap-1 rounded-lg border border-slate-200 bg-white/95 px-2 py-1 shadow-md backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95"
        >
          <span className="pr-1 text-[10px] font-medium text-slate-400">Swap:</span>
          {QUICK_SWAP_KINDS.map((opt) => (
            <button
              key={opt.kind}
              type="button"
              onClick={() => {
                updateElementById(swappedEl.id, (item) => ({ ...item, kind: opt.kind }));
                setSwapTargetId(null);
              }}
              className={`rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                swappedEl.kind === opt.kind
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </>
  );
};
