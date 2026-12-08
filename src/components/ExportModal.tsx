import React, { useRef, useState } from 'react';
import { Download, FileCode, FileJson, Image as ImageIcon, Upload, X } from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { exportAsJson, exportAsPng, exportAsSvg, parseImportedJson } from '../utils/exporters';

export const ExportModal: React.FC = () => {
  const {
    exportOpen,
    setExportOpen,
    activeBoard,
    selectedIds,
    renderMode,
    isDark,
    loadElementsIntoActiveBoard,
    fitToContent,
  } = useStudio();

  const [scope, setScope] = useState<'all' | 'selection'>('all');
  const [scale, setScale] = useState<1 | 2 | 3>(2);
  const [transparent, setTransparent] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!exportOpen) return null;

  const selectedElements = activeBoard.elements.filter((e) => selectedIds.has(e.id));
  const targetElements =
    scope === 'selection' && selectedElements.length > 0
      ? selectedElements
      : activeBoard.elements;

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseImportedJson(String(reader.result || ''));
        loadElementsIntoActiveBoard(parsed.elements, true, parsed.boardName);
        setImportError(null);
        setExportOpen(false);
        setTimeout(() => fitToContent(window.innerWidth, window.innerHeight), 40);
      } catch (err) {
        setImportError(err instanceof Error ? err.message : 'Failed to parse JSON file.');
      }
    };
    reader.onerror = () => setImportError('Could not read the selected JSON file.');
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Export and Import Scene"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs"
      onClick={() => setExportOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#131722]"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Download className="h-4 w-4 text-teal-700 dark:text-teal-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Export & Scene Persistence
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setExportOpen(false)}
            aria-label="Close export modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Scope & Options */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-900/50">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Scope</span>
              <div className="flex items-center gap-1 rounded-lg bg-white p-0.5 shadow-2xs dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                    scope === 'all' ? 'bg-teal-700 text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Full Diagram
                </button>
                <button
                  type="button"
                  disabled={selectedElements.length === 0}
                  onClick={() => setScope('selection')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium disabled:opacity-40 ${
                    scope === 'selection'
                      ? 'bg-teal-700 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Selection ({selectedElements.length})
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">PNG Resolution</span>
              <div className="flex items-center gap-1 rounded-lg bg-white p-0.5 shadow-2xs dark:bg-slate-800">
                {([1, 2, 3] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setScale(s)}
                    className={`font-mono-tech rounded-md px-2.5 py-1 text-xs font-medium ${
                      scale === s ? 'bg-teal-700 text-white' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
              <span>Transparent Background</span>
              <input
                type="checkbox"
                checked={transparent}
                onChange={(e) => setTransparent(e.target.checked)}
                className="rounded accent-teal-700"
              />
            </label>
          </div>

          {/* Export Buttons */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={targetElements.length === 0}
              onClick={() =>
                exportAsPng(activeBoard.name, activeBoard.elements, targetElements, renderMode, isDark, {
                  scale,
                  transparent,
                })
              }
              className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 p-3 text-xs font-semibold text-slate-800 transition-colors hover:border-teal-600 hover:bg-teal-50/40 disabled:opacity-40 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-teal-950/30"
            >
              <ImageIcon className="h-5 w-5 text-teal-700 dark:text-teal-400" />
              <span>Export PNG</span>
            </button>

            <button
              type="button"
              disabled={targetElements.length === 0}
              onClick={() =>
                exportAsSvg(activeBoard.name, activeBoard.elements, targetElements, isDark, transparent)
              }
              className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 p-3 text-xs font-semibold text-slate-800 transition-colors hover:border-teal-600 hover:bg-teal-50/40 disabled:opacity-40 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-teal-950/30"
            >
              <FileCode className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              <span>Export SVG</span>
            </button>

            <button
              type="button"
              onClick={() => exportAsJson(activeBoard.name, activeBoard.elements)}
              className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 p-3 text-xs font-semibold text-slate-800 transition-colors hover:border-teal-600 hover:bg-teal-50/40 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-teal-950/30"
            >
              <FileJson className="h-5 w-5 text-slate-600 dark:text-slate-300" />
              <span>Save JSON</span>
            </button>
          </div>

          {/* Import JSON */}
          <div className="border-t border-slate-200 pt-3.5 dark:border-slate-800">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:border-teal-600 hover:text-teal-800 dark:border-slate-700 dark:text-slate-300 dark:hover:text-teal-300"
            >
              <Upload className="h-4 w-4" />
              <span>Import .json Scene File</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportJson}
              className="hidden"
            />
            {importError && (
              <p className="mt-2 text-center text-xs text-rose-600 dark:text-rose-400">
                {importError}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
