import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { ShapeKind } from '../types/diagram';
import { createShapeElement } from '../utils/elementFactory';
import { SHAPE_CATALOG } from '../utils/templates';

function ShapeMiniGlyph({ kind }: { kind: ShapeKind }) {
  return (
    <svg width="28" height="22" viewBox="0 0 28 22" fill="none" className="shrink-0 text-teal-700 dark:text-teal-400">
      {kind === 'diamond' && <polygon points="14,2 26,11 14,20 2,11" stroke="currentColor" strokeWidth="1.6" />}
      {kind === 'terminator' && <rect x="2" y="5" width="24" height="12" rx="6" stroke="currentColor" strokeWidth="1.6" />}
      {kind === 'database' && (
        <>
          <ellipse cx="14" cy="5.5" rx="9" ry="3" stroke="currentColor" strokeWidth="1.5" />
          <path d="M5 5.5V16.5C5 18.2 9 19.5 14 19.5C19 19.5 23 18.2 23 16.5V5.5" stroke="currentColor" strokeWidth="1.5" />
        </>
      )}
      {kind === 'document' && (
        <path d="M4 3H24V16C19 13 13 20 4 17V3Z" stroke="currentColor" strokeWidth="1.5" />
      )}
      {kind === 'parallelogram' && (
        <polygon points="7,4 26,4 21,18 2,18" stroke="currentColor" strokeWidth="1.5" />
      )}
      {kind === 'hexagon' && (
        <polygon points="8,3 20,3 26,11 20,19 8,19 2,11" stroke="currentColor" strokeWidth="1.5" />
      )}
      {kind === 'subprocess' && (
        <>
          <rect x="3" y="4" width="22" height="14" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
          <line x1="7" y1="4" x2="7" y2="18" stroke="currentColor" strokeWidth="1.5" />
          <line x1="21" y1="4" x2="21" y2="18" stroke="currentColor" strokeWidth="1.5" />
        </>
      )}
      {kind === 'cloud' && (
        <path d="M8 17H21C23.2 17 25 15.2 25 13C25 11 23.5 9.4 21.6 9.1C20.8 6.2 18.2 4 15 4C11.4 4 8.5 6.8 8.3 10.3C6.4 10.7 5 12.3 5 14.2C5 15.8 6.3 17 8 17Z" stroke="currentColor" strokeWidth="1.5" />
      )}
      {kind === 'er_table' && (
        <>
          <rect x="3" y="3" width="22" height="16" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <line x1="3" y1="8" x2="25" y2="8" stroke="currentColor" strokeWidth="1.5" />
          <line x1="3" y1="13" x2="25" y2="13" stroke="currentColor" strokeWidth="1" />
        </>
      )}
      {kind === 'mindmap_node' && <rect x="2" y="5" width="24" height="12" rx="6" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.6" />}
      {kind === 'browser' && (
        <>
          <rect x="3" y="3" width="22" height="16" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <line x1="3" y1="8" x2="25" y2="8" stroke="currentColor" strokeWidth="1.2" />
        </>
      )}
      {kind === 'mobile' && <rect x="8" y="2" width="12" height="18" rx="2.5" stroke="currentColor" strokeWidth="1.5" />}
      {kind === 'actor' && (
        <>
          <circle cx="14" cy="6" r="3" stroke="currentColor" strokeWidth="1.5" />
          <path d="M14 9V15M9 12H19M14 15L10 20M14 15L18 20" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
      {kind === 'server' && (
        <>
          <rect x="4" y="3" width="20" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
          <rect x="4" y="12" width="20" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="8" cy="6.5" r="1" fill="currentColor" />
          <circle cx="8" cy="15.5" r="1" fill="currentColor" />
        </>
      )}
      {kind === 'load_balancer' && (
        <>
          <rect x="3" y="4" width="22" height="14" rx="3" stroke="currentColor" strokeWidth="1.5" />
          <path d="M7 11H14M14 11L20 7M14 11L20 15" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
      {kind === 'api_gateway' && (
        <>
          <rect x="3" y="3" width="22" height="16" rx="3" stroke="currentColor" strokeWidth="1.5" />
          <path d="M3 7H25" stroke="currentColor" strokeWidth="2" />
          <path d="M10 11L14 14L10 17M16 11V17" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </>
      )}
      {kind === 'message_queue' && (
        <>
          <rect x="3" y="5" width="22" height="12" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <line x1="9" y1="7" x2="9" y2="15" stroke="currentColor" strokeWidth="1.5" />
          <line x1="14" y1="7" x2="14" y2="15" stroke="currentColor" strokeWidth="1.5" />
          <line x1="19" y1="7" x2="19" y2="15" stroke="currentColor" strokeWidth="1.5" />
        </>
      )}
      {kind === 'cache' && (
        <>
          <rect x="3" y="4" width="22" height="14" rx="3" stroke="currentColor" strokeWidth="1.5" />
          <path d="M15 6L11 11.5H15L13 16L17 10.5H13L15 6Z" fill="currentColor" />
        </>
      )}
      {kind === 'microservice' && (
        <>
          <rect x="3" y="4" width="22" height="14" rx="3" stroke="currentColor" strokeWidth="1.5" />
          <rect x="7" y="8" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.2" />
          <rect x="15" y="8" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.2" />
        </>
      )}
      {![
        'diamond',
        'terminator',
        'database',
        'document',
        'parallelogram',
        'hexagon',
        'subprocess',
        'cloud',
        'er_table',
        'mindmap_node',
        'browser',
        'mobile',
        'actor',
        'server',
        'load_balancer',
        'api_gateway',
        'message_queue',
        'cache',
        'microservice',
      ].includes(kind) && <rect x="3" y="4" width="22" height="14" rx="3" stroke="currentColor" strokeWidth="1.6" />}
    </svg>
  );
}

export const ShapeLibraryDrawer: React.FC = () => {
  const {
    shapeDrawerOpen,
    setShapeDrawerOpen,
    activeBoard,
    commitElements,
    setSelectedIds,
    setTool,
  } = useStudio();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SHAPE_CATALOG;
    return SHAPE_CATALOG.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
    );
  }, [query]);

  const categories: Array<'Flowchart' | 'System Architecture' | 'Structured Cards'> = [
    'Flowchart',
    'System Architecture',
    'Structured Cards',
  ];

  if (!shapeDrawerOpen) return null;

  const insertShapeAtCenter = (kind: ShapeKind) => {
    const vp = activeBoard.viewport;
    const cx = (-vp.panX + window.innerWidth / 2) / vp.zoom - 85;
    const cy = (-vp.panY + window.innerHeight / 2) / vp.zoom - 45;
    const el = createShapeElement(kind, cx, cy);
    commitElements((prev) => [...prev, el]);
    setSelectedIds([el.id]);
    setTool('select');
  };

  return (
    <aside
      aria-label="Shape and Diagram Library"
      className="pointer-events-auto absolute top-15 bottom-16 left-18 z-20 flex w-72 flex-col rounded-xl border border-slate-200 bg-white/94 shadow-md backdrop-blur-md dark:border-slate-800 dark:bg-[#131722]/95"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
        <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">Shape Library</h2>
        <button
          type="button"
          onClick={() => setShapeDrawerOpen(false)}
          aria-label="Close shape library"
          className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="border-b border-slate-200 px-3 py-2 dark:border-slate-800">
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900">
          <Search className="h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search shapes, DB, ER table..."
            aria-label="Search shapes"
            className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400 dark:text-slate-100"
          />
        </div>
      </div>

      <div className="studio-scroll flex-1 space-y-4 overflow-y-auto p-3">
        {categories.map((cat) => {
          const items = filtered.filter((i) => i.category === cat);
          if (items.length === 0) return null;
          return (
            <div key={cat}>
              <h3 className="mb-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {cat}
              </h3>
              <div className="grid grid-cols-2 gap-1.5">
                {items.map((item) => (
                  <button
                    key={item.kind}
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/draftline-shape', item.kind);
                    }}
                    onClick={() => insertShapeAtCenter(item.kind)}
                    title={`${item.description} (Click or drag onto canvas)`}
                    className="flex flex-col items-start gap-1.5 rounded-lg border border-slate-200/80 bg-white p-2 text-left transition-colors hover:border-teal-600/50 hover:bg-teal-50/40 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-teal-500/50 dark:hover:bg-teal-950/30"
                  >
                    <ShapeMiniGlyph kind={item.kind} />
                    <span className="w-full truncate text-[11px] font-medium text-slate-800 dark:text-slate-200">
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <p className="py-6 text-center text-xs text-slate-500">No matching shapes found.</p>
        )}
      </div>
    </aside>
  );
};
