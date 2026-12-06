import React, { useMemo, useRef } from 'react';
import {
  Compass,
  Grid3X3,
  Magnet,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Redo2,
  ScanSearch,
  Undo2,
} from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { getCombinedBounds, getElementBounds, isContentVisible } from '../utils/geometry';

interface BottomHudProps {
  cursorWorld: { x: number; y: number };
  canvasSize: { width: number; height: number };
}

export const BottomHud: React.FC<BottomHudProps> = ({ cursorWorld, canvasSize }) => {
  const {
    activeBoard,
    canUndo,
    canRedo,
    undo,
    redo,
    setViewport,
    fitToContent,
    fitToSelection,
    snapToGrid,
    toggleSnapToGrid,
    showGrid,
    toggleShowGrid,
    minimapOpen,
    setMinimapOpen,
    inspectorOpen,
    toggleBoundedMode,
    selectedIds,
    isDark,
  } = useStudio();

  const minimapRef = useRef<HTMLDivElement>(null);
  const vp = activeBoard.viewport;
  const zoomPct = Math.round(vp.zoom * 100);

  const contentBounds = useMemo(
    () => getCombinedBounds(activeBoard.elements),
    [activeBoard.elements]
  );

  const contentVisible = useMemo(
    () => isContentVisible(contentBounds, vp, canvasSize.width, canvasSize.height),
    [contentBounds, vp, canvasSize.width, canvasSize.height]
  );

  const adjustZoom = (nextZoom: number) => {
    const clamped = Math.max(0.15, Math.min(3.5, nextZoom));
    const cx = canvasSize.width / 2;
    const cy = canvasSize.height / 2;
    const worldX = (cx - vp.panX) / vp.zoom;
    const worldY = (cy - vp.panY) / vp.zoom;
    setViewport({
      zoom: clamped,
      panX: cx - worldX * clamped,
      panY: cy - worldY * clamped,
    });
  };

  // Minimap coordinate mapping
  const mapW = 196;
  const mapH = 120;
  const worldBox = useMemo(() => {
    const base = contentBounds || { x: 0, y: 0, width: 900, height: 600 };
    const pad = 220;
    return {
      x: base.x - pad,
      y: base.y - pad,
      width: Math.max(800, base.width + pad * 2),
      height: Math.max(500, base.height + pad * 2),
    };
  }, [contentBounds]);

  const mapScale = Math.min(mapW / worldBox.width, mapH / worldBox.height);

  const jumpToMinimapPoint = (clientX: number, clientY: number) => {
    if (!minimapRef.current) return;
    const rect = minimapRef.current.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const worldX = worldBox.x + mx / mapScale;
    const worldY = worldBox.y + my / mapScale;
    setViewport((prev) => ({
      ...prev,
      panX: canvasSize.width / 2 - worldX * prev.zoom,
      panY: canvasSize.height / 2 - worldY * prev.zoom,
    }));
  };

  return (
    <>
      {/* Floating Jump Back to Content pill when all elements move outside viewport */}
      {!contentVisible && contentBounds && (
        <button
          type="button"
          onClick={() => fitToContent(canvasSize.width, canvasSize.height)}
          className="pointer-events-auto fixed bottom-16 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-lg transition-transform hover:scale-105 hover:bg-amber-700"
        >
          <Compass className="h-4 w-4" />
          <span>Jump Back to Content</span>
        </button>
      )}

      {/* Bottom-Left Telemetry & Navigation HUD */}
      <div
        role="region"
        aria-label="Canvas navigation and telemetry"
        className="pointer-events-auto fixed bottom-3 left-3 z-20 flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/92 px-2 py-1 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-[#131722]/92"
      >
        <button
          type="button"
          onClick={undo}
          disabled={!canUndo}
          aria-label="Undo"
          title="Undo (⌘Z)"
          className="rounded-lg p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-35 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={!canRedo}
          aria-label="Redo"
          title="Redo (⌘⇧Z)"
          className="rounded-lg p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-35 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Redo2 className="h-3.5 w-3.5" />
        </button>

        <div className="mx-0.5 h-4 w-px bg-slate-200 dark:bg-slate-800" />

        <button
          type="button"
          onClick={() => adjustZoom(vp.zoom - 0.15)}
          aria-label="Zoom out"
          className="rounded-lg p-1.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>

        <select
          aria-label="Zoom percentage"
          value={zoomPct}
          onChange={(e) => adjustZoom(Number(e.target.value) / 100)}
          className="font-mono-tech cursor-pointer rounded-md bg-transparent px-1 py-0.5 text-xs font-medium text-slate-800 outline-none dark:text-slate-200"
        >
          {[25, 50, 75, 100, 125, 150, 200].map((p) => (
            <option key={p} value={p} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
              {p}%
            </option>
          ))}
          {![25, 50, 75, 100, 125, 150, 200].includes(zoomPct) && (
            <option value={zoomPct} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
              {zoomPct}%
            </option>
          )}
        </select>

        <button
          type="button"
          onClick={() => adjustZoom(vp.zoom + 0.15)}
          aria-label="Zoom in"
          className="rounded-lg p-1.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>

        <div className="mx-0.5 h-4 w-px bg-slate-200 dark:bg-slate-800" />

        <button
          type="button"
          onClick={() => fitToContent(canvasSize.width, canvasSize.height)}
          aria-label="Fit diagram to screen"
          title="Fit to Content (Shift+1)"
          className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Maximize2 className="h-3 w-3" />
          <span>Fit</span>
        </button>

        <button
          type="button"
          onClick={() => fitToSelection(canvasSize.width, canvasSize.height)}
          disabled={selectedIds.size === 0}
          aria-label="Zoom to selection"
          title="Zoom to Selection (Shift+2)"
          className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-35 whitespace-nowrap dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ScanSearch className="h-3 w-3" />
          <span className="hidden sm:inline">Selection</span>
        </button>

        <div className="mx-0.5 h-4 w-px bg-slate-200 dark:bg-slate-800" />

        <button
          type="button"
          onClick={toggleSnapToGrid}
          aria-label="Toggle Snap to Grid"
          aria-pressed={snapToGrid}
          title="Snap to Grid"
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
            snapToGrid
              ? 'bg-teal-700 text-white'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <Magnet className="h-3 w-3" />
          <span className="hidden md:inline">Snap</span>
        </button>

        <button
          type="button"
          onClick={toggleShowGrid}
          aria-label="Toggle Grid Dots"
          aria-pressed={showGrid}
          title="Toggle Dot Grid"
          className={`rounded-lg p-1.5 transition-colors ${
            showGrid
              ? 'text-teal-700 hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-950/40'
              : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Grid3X3 className="h-3.5 w-3.5" />
        </button>

        <div className="mx-0.5 h-4 w-px bg-slate-200 dark:bg-slate-800" />

        <span
          aria-label="Cursor coordinates"
          className="font-mono-tech hidden px-1.5 text-[11px] text-slate-500 sm:inline dark:text-slate-400"
        >
          X:{Math.round(cursorWorld.x)} Y:{Math.round(cursorWorld.y)}
        </span>
      </div>

      {/* Bottom-Right Collapsible Minimap + Bounded/Infinite Mode Pill */}
      <div
        className={`pointer-events-auto fixed bottom-3 z-20 flex flex-col items-end gap-1.5 transition-all ${
          inspectorOpen ? 'right-[20.25rem]' : 'right-3'
        }`}
      >
        {minimapOpen && (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white/94 shadow-md backdrop-blur-md dark:border-slate-800 dark:bg-[#131722]/95">
            <div className="flex items-center justify-between border-b border-slate-200 px-2.5 py-1.5 dark:border-slate-800">
              <button
                type="button"
                onClick={toggleBoundedMode}
                title="Toggle Bounded Content vs Infinite Canvas panning"
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                  activeBoard.boundedMode
                    ? 'bg-teal-700 text-white'
                    : 'bg-amber-600 text-white'
                }`}
              >
                {activeBoard.boundedMode ? 'Bounded Canvas' : 'Infinite Canvas'}
              </button>
              <button
                type="button"
                onClick={() => setMinimapOpen(false)}
                aria-label="Collapse minimap"
                className="rounded p-0.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Minimize2 className="h-3 w-3" />
              </button>
            </div>

            <div
              ref={minimapRef}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                jumpToMinimapPoint(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (e.buttons === 1) jumpToMinimapPoint(e.clientX, e.clientY);
              }}
              style={{ width: `${mapW}px`, height: `${mapH}px` }}
              className="relative cursor-crosshair bg-[#FAF9F6] dark:bg-[#0E1116]"
            >
              <svg width={mapW} height={mapH} className="block">
                {activeBoard.elements
                  .filter((e) => !e.hidden)
                  .map((el) => {
                    const b = getElementBounds(el);
                    const rx = (b.x - worldBox.x) * mapScale;
                    const ry = (b.y - worldBox.y) * mapScale;
                    const rw = Math.max(3, b.width * mapScale);
                    const rh = Math.max(2, b.height * mapScale);
                    return (
                      <rect
                        key={el.id}
                        x={rx}
                        y={ry}
                        width={rw}
                        height={rh}
                        rx={1}
                        fill={
                          selectedIds.has(el.id)
                            ? '#0D9488'
                            : el.kind === 'frame'
                              ? 'transparent'
                              : isDark
                                ? '#334155'
                                : '#CBD5E1'
                        }
                        stroke={el.kind === 'frame' ? '#94A3B8' : 'none'}
                        strokeWidth={0.75}
                      />
                    );
                  })}

                {/* Live Viewport Rectangle */}
                {(() => {
                  const vx = (-vp.panX / vp.zoom - worldBox.x) * mapScale;
                  const vy = (-vp.panY / vp.zoom - worldBox.y) * mapScale;
                  const vw = (canvasSize.width / vp.zoom) * mapScale;
                  const vh = (canvasSize.height / vp.zoom) * mapScale;
                  return (
                    <rect
                      x={vx}
                      y={vy}
                      width={Math.max(8, vw)}
                      height={Math.max(8, vh)}
                      fill="rgba(13, 148, 136, 0.12)"
                      stroke="#0D9488"
                      strokeWidth={1.25}
                    />
                  );
                })()}
              </svg>
            </div>
          </div>
        )}

        {!minimapOpen && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleBoundedMode}
              className={`rounded-full px-2.5 py-1.5 text-[11px] font-semibold shadow-sm ${
                activeBoard.boundedMode
                  ? 'bg-teal-700 text-white'
                  : 'bg-amber-600 text-white'
              }`}
            >
              {activeBoard.boundedMode ? 'Bounded' : 'Infinite'}
            </button>
            <button
              type="button"
              onClick={() => setMinimapOpen(true)}
              aria-label="Open minimap"
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/92 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm backdrop-blur-md hover:border-teal-600/50 dark:border-slate-800 dark:bg-[#131722]/92 dark:text-slate-200"
            >
              <MapIcon className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
              <span>Minimap</span>
            </button>
          </div>
        )}
      </div>
    </>
  );
};
