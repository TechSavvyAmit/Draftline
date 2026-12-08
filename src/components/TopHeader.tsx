import React, { useRef, useState } from 'react';
import {
  Command,
  Download,
  FileCode2,
  FileUp,
  LayoutTemplate,
  Moon,
  Plus,
  Presentation,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { getCombinedBounds, fitBoundsToViewport } from '../utils/geometry';
import { parseImportedJson } from '../utils/exporters';

export const TopHeader: React.FC = () => {
  const {
    boards,
    activeBoardId,
    switchBoard,
    createBoard,
    renameBoard,
    deleteBoard,
    clearActiveBoard,
    renderMode,
    setRenderMode,
    isDark,
    toggleDark,
    setTemplatesOpen,
    setMermaidOpen,
    setCommandPaletteOpen,
    setExportOpen,
    setPresentMode,
  } = useStudio();

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [openError, setOpenError] = useState<string | null>(null);
  const openFileRef = useRef<HTMLInputElement>(null);

  const handleOpenFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setOpenError(null);
    const reader = new FileReader();
    reader.onerror = () => setOpenError('Could not read the selected file.');
    reader.onload = () => {
      try {
        const parsed = parseImportedJson(String(reader.result || ''));
        const fallbackName =
          file.name.replace(/(?:\.(?:draftline|drafltine))?\.json$/i, '').trim() || 'Imported Diagram';
        const bounds = getCombinedBounds(parsed.elements);
        const viewport = bounds
          ? fitBoundsToViewport(bounds, window.innerWidth, window.innerHeight, 96)
          : undefined;
        createBoard(parsed.boardName || fallbackName, parsed.elements, viewport);
      } catch (error) {
        setOpenError(error instanceof Error ? error.message : 'Failed to open diagram file.');
      }
    };
    reader.readAsText(file);
  };

  const startRename = (id: string, currentName: string) => {
    setRenamingId(id);
    setRenameDraft(currentName);
  };

  const commitRename = () => {
    if (renamingId && renameDraft.trim()) {
      renameBoard(renamingId, renameDraft.trim());
    }
    setRenamingId(null);
  };

  return (
    <header className="relative z-30 flex h-12 w-full items-center justify-between gap-3 border-b border-slate-200 bg-white/88 px-3 backdrop-blur-md dark:border-slate-800 dark:bg-[#131722]/90">
      {/* Left: Brand + Multi-Board Tabs */}
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="flex shrink-0 items-center gap-2 pr-2">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="2" y="2" width="9" height="9" rx="2" stroke="#0F766E" strokeWidth="2" />
            <rect x="13" y="13" width="9" height="9" rx="2" fill="#0D9488" fillOpacity="0.2" stroke="#0D9488" strokeWidth="2" />
            <path d="M11 6.5H16.5C17.3 6.5 18 7.2 18 8V13" stroke="#D97706" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <span className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap dark:text-slate-100">
            Drafltine
          </span>
        </div>

        <div className="h-5 w-px shrink-0 bg-slate-200 dark:bg-slate-800" />

        {/* Board Tabs */}
        <nav
          aria-label="Workspace boards"
          className="studio-scroll flex min-w-0 items-center gap-1 overflow-x-auto py-1"
        >
          {boards.map((board) => {
            const active = board.id === activeBoardId;
            return (
              <div
                key={board.id}
                className={`group flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'border-teal-600/40 bg-teal-50/80 text-teal-900 dark:border-teal-500/40 dark:bg-teal-950/60 dark:text-teal-200'
                    : 'border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-200'
                }`}
              >
                {renamingId === board.id ? (
                  <input
                    autoFocus
                    aria-label="Rename board"
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onBlur={commitRename}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitRename();
                      if (e.key === 'Escape') setRenamingId(null);
                    }}
                    className="w-28 bg-transparent text-xs outline-none"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => switchBoard(board.id)}
                    onDoubleClick={() => startRename(board.id, board.name)}
                    title="Click to switch, double-click to rename"
                    className="max-w-[140px] truncate whitespace-nowrap"
                  >
                    {board.name}
                  </button>
                )}

                {boards.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Delete board ${board.name}`}
                    onClick={() => deleteBoard(board.id)}
                    className="ml-0.5 rounded p-0.5 text-slate-400 opacity-60 transition-opacity hover:bg-slate-200/70 hover:text-slate-700 group-hover:opacity-100 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => createBoard(`Board ${boards.length + 1}`, [])}
            aria-label="New blank board"
            title="New Blank Board"
            className="flex shrink-0 items-center gap-1 rounded-md border border-dashed border-slate-300 px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-teal-600 hover:text-teal-700 whitespace-nowrap dark:border-slate-700 dark:text-slate-400 dark:hover:border-teal-500 dark:hover:text-teal-300"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">New Board</span>
          </button>

          <button
            type="button"
            onClick={clearActiveBoard}
            aria-label="Clear canvas"
            title="Clear current canvas"
            className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700 whitespace-nowrap dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden 2xl:inline">Clear</span>
          </button>
        </nav>
      </div>

      {/* Center: Clean Vector / Hand-Drawn Sketchy Toggle */}
      <div
        role="group"
        aria-label="Rendering mode"
        className="hidden shrink-0 items-center rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 lg:flex dark:border-slate-800 dark:bg-slate-900"
      >
        <button
          type="button"
          onClick={() => setRenderMode('vector')}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            renderMode === 'vector'
              ? 'bg-white text-teal-800 shadow-xs dark:bg-slate-800 dark:text-teal-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          Clean Vector
        </button>
        <button
          type="button"
          onClick={() => setRenderMode('sketchy')}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            renderMode === 'sketchy'
              ? 'bg-white text-amber-800 shadow-xs dark:bg-slate-800 dark:text-amber-300'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          Hand-Drawn Sketchy
        </button>
      </div>

      {/* Right: Studio Actions */}
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={() => openFileRef.current?.click()}
          className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-teal-600/50 hover:text-teal-800 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-500/50 dark:hover:text-teal-300"
          title="Open a saved Drafltine JSON diagram as a new board"
        >
          <FileUp className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
          <span>Open</span>
        </button>
        <input
          ref={openFileRef}
          type="file"
          accept=".json,application/json"
          onChange={handleOpenFile}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => setTemplatesOpen(true)}
          className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-teal-600/50 hover:text-teal-800 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-500/50 dark:hover:text-teal-300"
        >
          <LayoutTemplate className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
          <span>Templates</span>
        </button>

        <button
          type="button"
          onClick={() => setMermaidOpen(true)}
          className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-teal-600/50 hover:text-teal-800 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-500/50 dark:hover:text-teal-300"
        >
          <FileCode2 className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
          <span>Mermaid</span>
          <kbd className="font-mono-tech hidden text-[10px] text-slate-400 md:inline">⌘M</kbd>
        </button>

        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-teal-600/50 hover:text-teal-800 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-500/50 dark:hover:text-teal-300"
        >
          <Command className="h-3.5 w-3.5 text-slate-500" />
          <span className="hidden sm:inline">Commands</span>
          <kbd className="font-mono-tech hidden text-[10px] text-slate-400 md:inline">⌘K</kbd>
        </button>

        <button
          type="button"
          onClick={() => setPresentMode(true)}
          className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-teal-600/50 hover:text-teal-800 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-500/50 dark:hover:text-teal-300"
        >
          <Presentation className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
          <span className="hidden sm:inline">Present</span>
        </button>

        <button
          type="button"
          onClick={toggleDark}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          title={isDark ? 'Light Drafting Paper' : 'Dark Obsidian Studio'}
          className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {isDark ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-slate-600" />}
          <span className="hidden xl:inline">{isDark ? 'Light' : 'Dark'}</span>
        </button>

        <button
          type="button"
          onClick={() => setExportOpen(true)}
          className="flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0 dark:bg-teal-600 dark:hover:bg-teal-500"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export</span>
        </button>
      </div>
      {openError && (
        <p
          role="alert"
          className="absolute top-full right-4 z-50 mt-1 max-w-sm rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs text-rose-700 shadow-lg dark:border-rose-900 dark:bg-slate-900 dark:text-rose-300"
        >
          {openError}
        </p>
      )}
    </header>
  );
};
