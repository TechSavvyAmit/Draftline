import React, { useMemo, useState } from 'react';
import { Command, Search } from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { createShapeElement } from '../utils/elementFactory';
import { exportAsJson, exportAsPng, exportAsSvg } from '../utils/exporters';
import { SHAPE_CATALOG, STUDIO_TEMPLATES } from '../utils/templates';

interface CommandAction {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  run: () => void;
}

export const CommandPalette: React.FC = () => {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    activeBoard,
    renderMode,
    setRenderMode,
    isDark,
    toggleDark,
    toggleShowGrid,
    toggleSnapToGrid,
    toggleBoundedMode,
    setTemplatesOpen,
    setMermaidOpen,
    setExportOpen,
    setPresentMode,
    commitElements,
    setSelectedIds,
    fitToContent,
    loadElementsIntoActiveBoard,
  } = useStudio();

  const [query, setQuery] = useState('');

  const actions = useMemo<CommandAction[]>(() => {
    const vp = activeBoard.viewport;
    const cx = (-vp.panX + window.innerWidth / 2) / vp.zoom - 85;
    const cy = (-vp.panY + window.innerHeight / 2) / vp.zoom - 45;

    const list: CommandAction[] = [
      {
        id: 'mode-vector',
        label: 'Switch to Clean Vector Rendering',
        category: 'Style',
        run: () => setRenderMode('vector'),
      },
      {
        id: 'mode-sketchy',
        label: 'Switch to Hand-Drawn Sketchy Rendering',
        category: 'Style',
        run: () => setRenderMode('sketchy'),
      },
      {
        id: 'toggle-theme',
        label: isDark ? 'Switch to Light Drafting Paper' : 'Switch to Dark Obsidian Studio',
        category: 'View',
        run: toggleDark,
      },
      {
        id: 'toggle-grid',
        label: 'Toggle Dot Grid',
        category: 'View',
        run: toggleShowGrid,
      },
      {
        id: 'toggle-snap',
        label: 'Toggle Snap to Grid',
        category: 'View',
        run: toggleSnapToGrid,
      },
      {
        id: 'toggle-bounded',
        label: activeBoard.boundedMode ? 'Switch to Infinite Canvas' : 'Switch to Bounded Canvas',
        category: 'View',
        run: toggleBoundedMode,
      },
      {
        id: 'fit-content',
        label: 'Fit Diagram to Screen',
        category: 'Navigation',
        shortcut: 'Shift+1',
        run: () => fitToContent(window.innerWidth, window.innerHeight),
      },
      {
        id: 'open-templates',
        label: 'Open Templates Gallery',
        category: 'Templates',
        run: () => setTemplatesOpen(true),
      },
      {
        id: 'open-mermaid',
        label: 'Import Mermaid Flowchart',
        category: 'Import',
        shortcut: '⌘M',
        run: () => setMermaidOpen(true),
      },
      {
        id: 'start-present',
        label: 'Start Frame Presentation Mode',
        category: 'Present',
        run: () => setPresentMode(true),
      },
      {
        id: 'export-png',
        label: 'Export High-DPI PNG (2x)',
        category: 'Export',
        run: () =>
          exportAsPng(activeBoard.name, activeBoard.elements, activeBoard.elements, renderMode, isDark, {
            scale: 2,
            transparent: false,
          }),
      },
      {
        id: 'export-svg',
        label: 'Export Crisp SVG',
        category: 'Export',
        run: () => exportAsSvg(activeBoard.name, activeBoard.elements, activeBoard.elements, isDark, false),
      },
      {
        id: 'export-json',
        label: 'Export Scene JSON',
        category: 'Export',
        run: () => exportAsJson(activeBoard.name, activeBoard.elements),
      },
      {
        id: 'open-export-modal',
        label: 'Open Export & Import Options...',
        category: 'Export',
        run: () => setExportOpen(true),
      },
    ];

    for (const tpl of STUDIO_TEMPLATES) {
      list.push({
        id: `tpl-${tpl.id}`,
        label: `Load Template: ${tpl.title}`,
        category: 'Templates',
        run: () => {
          loadElementsIntoActiveBoard(tpl.build(), true);
          setTimeout(() => fitToContent(window.innerWidth, window.innerHeight), 40);
        },
      });
    }

    for (const shape of SHAPE_CATALOG) {
      list.push({
        id: `shape-${shape.kind}`,
        label: `Insert ${shape.label}`,
        category: shape.category,
        run: () => {
          const el = createShapeElement(shape.kind, cx, cy);
          commitElements((prev) => [...prev, el]);
          setSelectedIds([el.id]);
        },
      });
    }

    return list;
  }, [
    activeBoard.boundedMode,
    activeBoard.elements,
    activeBoard.name,
    activeBoard.viewport,
    commitElements,
    fitToContent,
    isDark,
    loadElementsIntoActiveBoard,
    renderMode,
    setExportOpen,
    setMermaidOpen,
    setPresentMode,
    setRenderMode,
    setSelectedIds,
    setTemplatesOpen,
    toggleBoundedMode,
    toggleDark,
    toggleShowGrid,
    toggleSnapToGrid,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions.slice(0, 14);
    return actions
      .filter(
        (a) =>
          a.label.toLowerCase().includes(q) || a.category.toLowerCase().includes(q)
      )
      .slice(0, 16);
  }, [actions, query]);

  if (!commandPaletteOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/45 pt-20 p-4 backdrop-blur-xs"
      onClick={() => setCommandPaletteOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#131722]"
      >
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <Search className="h-4 w-4 text-teal-700 dark:text-teal-400" />
          <input
            autoFocus
            type="text"
            aria-label="Search commands"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setCommandPaletteOpen(false);
              if (e.key === 'Enter' && filtered[0]) {
                filtered[0].run();
                setCommandPaletteOpen(false);
              }
            }}
            placeholder="Insert shape, load template, toggle mode, export..."
            className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100"
          />
          <kbd className="font-mono-tech rounded border border-slate-200 px-1.5 py-0.5 text-[10px] text-slate-400 dark:border-slate-700">
            ESC
          </kbd>
        </div>

        <div className="studio-scroll max-h-80 overflow-y-auto p-2">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                item.run();
                setCommandPaletteOpen(false);
              }}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors hover:bg-teal-50/70 dark:hover:bg-teal-950/40"
            >
              <div className="flex items-center gap-2.5">
                <Command className="h-3.5 w-3.5 text-slate-400" />
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {item.label}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-400">{item.category}</span>
                {item.shortcut && (
                  <kbd className="font-mono-tech rounded border border-slate-200 px-1.5 py-0.5 text-[10px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    {item.shortcut}
                  </kbd>
                )}
              </div>
            </button>
          ))}
          {filtered.length === 0 && (
            <p className="py-6 text-center text-xs text-slate-500">No matching commands.</p>
          )}
        </div>
      </div>
    </div>
  );
};
