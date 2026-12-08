import React, { useEffect } from 'react';
import { CanvasWorkspace } from './components/CanvasWorkspace';
import { CommandPalette } from './components/CommandPalette';
import { ExportModal } from './components/ExportModal';
import { LeftRail } from './components/LeftRail';
import { MermaidModal } from './components/MermaidModal';
import { PresentationMode } from './components/PresentationMode';
import { RightInspector } from './components/RightInspector';
import { ShapeLibraryDrawer } from './components/ShapeLibraryDrawer';
import { TemplatesModal } from './components/TemplatesModal';
import { TopHeader } from './components/TopHeader';
import { StudioProvider, useStudio } from './store/useStudioStore';
import { ToolType } from './types/diagram';
import { createShapeElement } from './utils/elementFactory';

const KEY_TO_TOOL: Record<string, ToolType> = {
  v: 'select',
  h: 'hand',
  r: 'rectangle',
  d: 'diamond',
  o: 'ellipse',
  a: 'arrow',
  l: 'line',
  p: 'pen',
  t: 'text',
  f: 'frame',
  s: 'sticky',
  e: 'eraser',
};

const StudioShell: React.FC = () => {
  const {
    activeBoard,
    editingId,
    setTool,
    undo,
    redo,
    deleteSelected,
    duplicateSelected,
    copySelected,
    pasteClipboard,
    groupSelected,
    ungroupSelected,
    setCommandPaletteOpen,
    setMermaidOpen,
    fitToContent,
    fitToSelection,
    commitElements,
    setSelectedIds,
    presentMode,
  } = useStudio();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (presentMode) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        !!editingId ||
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((o) => !o);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setMermaidOpen((o) => !o);
        return;
      }

      if (isTyping) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplicateSelected();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        copySelected();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        if (e.shiftKey) ungroupSelected();
        else groupSelected();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setSelectedIds(activeBoard.elements.filter((el) => !el.hidden).map((el) => el.id));
        return;
      }

      if (e.shiftKey && e.key === '!') {
        e.preventDefault();
        fitToContent(window.innerWidth, window.innerHeight);
        return;
      }
      if (e.shiftKey && e.key === '@') {
        e.preventDefault();
        fitToSelection(window.innerWidth, window.innerHeight);
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteSelected();
        return;
      }

      if (!e.metaKey && !e.ctrlKey && !e.altKey) {
        const mapped = KEY_TO_TOOL[e.key.toLowerCase()];
        if (mapped) {
          setTool(mapped);
        }
      }
    };

    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        editingId ||
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable
      ) return;
      const items = e.clipboardData?.items;
      const imageItem = items && Array.from(items).find((item) => item.type.startsWith('image/'));
      const file = imageItem?.getAsFile();
      e.preventDefault();
      if (!file) {
        pasteClipboard();
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, 320 / Math.max(img.width, img.height));
          const w = Math.max(80, Math.round(img.width * scale));
          const h = Math.max(80, Math.round(img.height * scale));
          const vp = activeBoard.viewport;
          const canvasRect = document.querySelector('canvas')?.getBoundingClientRect();
          const canvasX = canvasRect ? canvasRect.width / 2 : window.innerWidth / 2;
          const canvasY = canvasRect ? canvasRect.height / 2 : window.innerHeight / 2;
          const cx = (canvasX - vp.panX) / vp.zoom - w / 2;
          const cy = (canvasY - vp.panY) / vp.zoom - h / 2;
          const el = createShapeElement('image', cx, cy, {
            width: w,
            height: h,
            label: '',
            name: 'Pasted Image',
          });
          el.imageDataUrl = dataUrl;
          commitElements((prev) => [...prev, el]);
          setSelectedIds([el.id]);
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('paste', onPaste);
    };
  }, [
    activeBoard.elements,
    activeBoard.viewport,
    commitElements,
    copySelected,
    deleteSelected,
    duplicateSelected,
    editingId,
    fitToContent,
    fitToSelection,
    groupSelected,
    pasteClipboard,
    presentMode,
    redo,
    setCommandPaletteOpen,
    setMermaidOpen,
    setSelectedIds,
    setTool,
    undo,
    ungroupSelected,
  ]);

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#FAF9F6] text-slate-900 dark:bg-[#0E1116] dark:text-slate-100">
      <TopHeader />
      <main className="relative flex min-h-0 flex-1 overflow-hidden">
        <LeftRail />
        <ShapeLibraryDrawer />
        <CanvasWorkspace />
        <RightInspector />
      </main>
      <TemplatesModal />
      <MermaidModal />
      <CommandPalette />
      <ExportModal />
      <PresentationMode />
    </div>
  );
};

export default function App() {
  return (
    <StudioProvider>
      <StudioShell />
    </StudioProvider>
  );
}
