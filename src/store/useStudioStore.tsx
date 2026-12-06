import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AnchorSide,
  Board,
  ContainerStyle,
  DiagramElement,
  EREditTarget,
  RenderMode,
  ShapeKind,
  TextStyle,
  ToolType,
  ViewportState,
} from '../types/diagram';
import {
  cloneElement,
  createDefaultContainerStyle,
  createDefaultTextStyle,
  createShapeElement,
  generateId,
} from '../utils/elementFactory';
import {
  alignElements,
  distributeElements,
  fitBoundsToViewport,
  getAnchorPoint,
  getCombinedBounds,
  tidyGridElements,
} from '../utils/geometry';
import { createStarterSystemArchitecture } from '../utils/templates';

const STORAGE_KEY = 'draftline_studio_state_v1';

interface PersistedState {
  boards: Board[];
  activeBoardId: string;
  renderMode: RenderMode;
  isDark: boolean;
  snapToGrid: boolean;
  showGrid: boolean;
}

function createInitialBoards(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedState;
      if (parsed && Array.isArray(parsed.boards) && parsed.boards.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to starter
  }

  const starterId = generateId('board');
  return {
    boards: [
      {
        id: starterId,
        name: 'System Architecture',
        elements: createStarterSystemArchitecture(),
        viewport: { panX: 110, panY: 70, zoom: 0.92 },
        boundedMode: true,
        updatedAt: Date.now(),
      },
    ],
    activeBoardId: starterId,
    renderMode: 'vector',
    isDark: false,
    snapToGrid: false,
    showGrid: true,
  };
}

interface StudioContextValue {
  boards: Board[];
  activeBoard: Board;
  activeBoardId: string;
  tool: ToolType;
  setTool: (tool: ToolType) => void;
  renderMode: RenderMode;
  setRenderMode: (mode: RenderMode) => void;
  isDark: boolean;
  toggleDark: () => void;
  snapToGrid: boolean;
  toggleSnapToGrid: () => void;
  showGrid: boolean;
  toggleShowGrid: () => void;
  selectedIds: Set<string>;
  setSelectedIds: (ids: string[] | Set<string>) => void;
  editingId: string | null;
  setEditingId: (id: string | null) => void;
  erEditTarget: EREditTarget | null;
  setEREditTarget: (target: EREditTarget | null) => void;
  // History
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  // Board mutations
  switchBoard: (id: string) => void;
  createBoard: (name?: string, elements?: DiagramElement[]) => string;
  renameBoard: (id: string, name: string) => void;
  deleteBoard: (id: string) => void;
  clearActiveBoard: () => void;
  loadElementsIntoActiveBoard: (elements: DiagramElement[], replace?: boolean) => void;
  // Element mutations (strictly isolated!)
  commitElements: (updater: (prev: DiagramElement[]) => DiagramElement[], recordHistory?: boolean) => void;
  updateSelectedContainerStyle: (patch: Partial<ContainerStyle>) => void;
  updateSelectedTextStyle: (patch: Partial<TextStyle>) => void;
  updateElementById: (id: string, updater: (el: DiagramElement) => DiagramElement, recordHistory?: boolean) => void;
  deleteSelected: () => void;
  duplicateSelected: () => void;
  copySelected: () => void;
  pasteClipboard: () => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  zOrderSelected: (action: 'front' | 'back' | 'forward' | 'backward') => void;
  reorderElement: (fromIdx: number, toIdx: number) => void;
  alignSelected: (mode: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void;
  distributeSelected: (axis: 'horizontal' | 'vertical') => void;
  tidySelected: () => void;
  spawnConnectedShape: (sourceId: string, side: AnchorSide, kind?: ShapeKind) => DiagramElement | null;
  // Viewport
  setViewport: (vp: ViewportState | ((prev: ViewportState) => ViewportState)) => void;
  toggleBoundedMode: () => void;
  fitToContent: (canvasW: number, canvasH: number) => void;
  fitToSelection: (canvasW: number, canvasH: number) => void;
  // Modals / Drawers
  shapeDrawerOpen: boolean;
  setShapeDrawerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  inspectorOpen: boolean;
  setInspectorOpen: React.Dispatch<React.SetStateAction<boolean>>;
  minimapOpen: boolean;
  setMinimapOpen: React.Dispatch<React.SetStateAction<boolean>>;
  templatesOpen: boolean;
  setTemplatesOpen: React.Dispatch<React.SetStateAction<boolean>>;
  mermaidOpen: boolean;
  setMermaidOpen: React.Dispatch<React.SetStateAction<boolean>>;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: React.Dispatch<React.SetStateAction<boolean>>;
  exportOpen: boolean;
  setExportOpen: React.Dispatch<React.SetStateAction<boolean>>;
  presentMode: boolean;
  setPresentMode: React.Dispatch<React.SetStateAction<boolean>>;
}

const StudioContext = createContext<StudioContextValue | null>(null);

export const StudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = useMemo(() => createInitialBoards(), []);

  const [boards, setBoards] = useState<Board[]>(initial.boards);
  const [activeBoardId, setActiveBoardId] = useState<string>(initial.activeBoardId);
  const [renderMode, setRenderMode] = useState<RenderMode>(initial.renderMode);
  const [isDark, setIsDark] = useState<boolean>(initial.isDark);
  const [snapToGrid, setSnapToGrid] = useState<boolean>(initial.snapToGrid);
  const [showGrid, setShowGrid] = useState<boolean>(initial.showGrid);

  const [tool, setTool] = useState<ToolType>('select');
  const [selectedIds, setSelectedIdsState] = useState<Set<string>>(new Set());
  const [editingId, setEditingIdState] = useState<string | null>(null);
  const [erEditTarget, setEREditTarget] = useState<EREditTarget | null>(null);

  const setEditingId = useCallback((id: string | null) => {
    setEditingIdState(id);
    if (!id) setEREditTarget(null);
  }, []);

  const [shapeDrawerOpen, setShapeDrawerOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [minimapOpen, setMinimapOpen] = useState(true);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [mermaidOpen, setMermaidOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [presentMode, setPresentMode] = useState(false);

  const historyRef = useRef<Map<string, { past: DiagramElement[][]; future: DiagramElement[][] }>>(
    new Map()
  );
  const [, forceHistoryTick] = useState(0);
  const clipboardRef = useRef<DiagramElement[]>([]);

  const activeBoard = useMemo(
    () => boards.find((b) => b.id === activeBoardId) || boards[0],
    [boards, activeBoardId]
  );

  // Sync dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [isDark]);

  // Persist to localStorage
  useEffect(() => {
    try {
      const payload: PersistedState = {
        boards,
        activeBoardId,
        renderMode,
        isDark,
        snapToGrid,
        showGrid,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota issues
    }
  }, [boards, activeBoardId, renderMode, isDark, snapToGrid, showGrid]);

  const setSelectedIds = useCallback((ids: string[] | Set<string>) => {
    setSelectedIdsState(ids instanceof Set ? new Set(ids) : new Set(ids));
  }, []);

  const getBoardHistory = (boardId: string) => {
    let entry = historyRef.current.get(boardId);
    if (!entry) {
      entry = { past: [], future: [] };
      historyRef.current.set(boardId, entry);
    }
    return entry;
  };

  const commitElements = useCallback(
    (updater: (prev: DiagramElement[]) => DiagramElement[], recordHistory = true) => {
      setBoards((prevBoards) =>
        prevBoards.map((b) => {
          if (b.id !== activeBoard.id) return b;
          const nextElements = updater(b.elements);
          if (recordHistory) {
            const hist = getBoardHistory(b.id);
            hist.past.push(b.elements);
            if (hist.past.length > 80) hist.past.shift();
            hist.future = [];
            forceHistoryTick((t) => t + 1);
          }
          return { ...b, elements: nextElements, updatedAt: Date.now() };
        })
      );
    },
    [activeBoard.id]
  );

  const undo = useCallback(() => {
    const hist = getBoardHistory(activeBoard.id);
    if (hist.past.length === 0) return;
    const prevSnapshot = hist.past.pop()!;
    hist.future.push(activeBoard.elements);
    setBoards((prev) =>
      prev.map((b) => (b.id === activeBoard.id ? { ...b, elements: prevSnapshot, updatedAt: Date.now() } : b))
    );
    setEditingId(null);
    forceHistoryTick((t) => t + 1);
  }, [activeBoard.id, activeBoard.elements]);

  const redo = useCallback(() => {
    const hist = getBoardHistory(activeBoard.id);
    if (hist.future.length === 0) return;
    const nextSnapshot = hist.future.pop()!;
    hist.past.push(activeBoard.elements);
    setBoards((prev) =>
      prev.map((b) => (b.id === activeBoard.id ? { ...b, elements: nextSnapshot, updatedAt: Date.now() } : b))
    );
    setEditingId(null);
    forceHistoryTick((t) => t + 1);
  }, [activeBoard.id, activeBoard.elements]);

  const activeHist = getBoardHistory(activeBoard.id);
  const canUndo = activeHist.past.length > 0;
  const canRedo = activeHist.future.length > 0;

  const updateElementById = useCallback(
    (id: string, updater: (el: DiagramElement) => DiagramElement, recordHistory = true) => {
      commitElements(
        (prev) => prev.map((el) => (el.id === id ? updater(el) : el)),
        recordHistory
      );
    },
    [commitElements]
  );

  const updateSelectedContainerStyle = useCallback(
    (patch: Partial<ContainerStyle>) => {
      if (selectedIds.size === 0) return;
      commitElements((prev) =>
        prev.map((el) =>
          selectedIds.has(el.id)
            ? {
                ...el,
                containerStyle: { ...el.containerStyle, ...patch },
              }
            : el
        )
      );
    },
    [commitElements, selectedIds]
  );

  const updateSelectedTextStyle = useCallback(
    (patch: Partial<TextStyle>) => {
      if (selectedIds.size === 0) return;
      commitElements((prev) =>
        prev.map((el) => {
          if (!selectedIds.has(el.id)) return el;
          const nextTextStyle = { ...el.textStyle, ...patch };
          // Also update span-level overrides ONLY for the explicitly targeted attributes on THIS element
          const nextParagraphs = el.paragraphs.map((p) => ({
            ...p,
            spans: p.spans.map((s) => {
              const nextSpan = { ...s };
              if (patch.textColor !== undefined) delete nextSpan.color;
              if (patch.highlightColor !== undefined) delete nextSpan.highlight;
              if (patch.bold !== undefined) nextSpan.bold = patch.bold;
              if (patch.italic !== undefined) nextSpan.italic = patch.italic;
              if (patch.underline !== undefined) nextSpan.underline = patch.underline;
              if (patch.strikethrough !== undefined) nextSpan.strikethrough = patch.strikethrough;
              return nextSpan;
            }),
          }));
          return {
            ...el,
            textStyle: nextTextStyle,
            paragraphs: nextParagraphs,
          };
        })
      );
    },
    [commitElements, selectedIds]
  );

  const deleteSelected = useCallback(() => {
    if (selectedIds.size === 0) return;
    commitElements((prev) =>
      prev
        .filter((el) => !selectedIds.has(el.id))
        .map((el) => {
          if (el.kind !== 'connector') return el;
          const next = { ...el };
          if (next.startBinding && selectedIds.has(next.startBinding.elementId)) {
            next.startBinding = null;
          }
          if (next.endBinding && selectedIds.has(next.endBinding.elementId)) {
            next.endBinding = null;
          }
          return next;
        })
    );
    setSelectedIds(new Set());
    setEditingId(null);
  }, [commitElements, selectedIds, setSelectedIds]);

  const duplicateSelected = useCallback(() => {
    if (selectedIds.size === 0) return;
    const copies: DiagramElement[] = [];
    const idMap = new Map<string, string>();
    const selected = activeBoard.elements.filter((e) => selectedIds.has(e.id));
    for (const el of selected) {
      const c = cloneElement(el, 28, 28);
      idMap.set(el.id, c.id);
      copies.push(c);
    }
    // Remap internal connector bindings among duplicated nodes
    for (const c of copies) {
      if (c.kind === 'connector') {
        if (c.startBinding && idMap.has(c.startBinding.elementId)) {
          c.startBinding = { ...c.startBinding, elementId: idMap.get(c.startBinding.elementId)! };
        }
        if (c.endBinding && idMap.has(c.endBinding.elementId)) {
          c.endBinding = { ...c.endBinding, elementId: idMap.get(c.endBinding.elementId)! };
        }
        if (c.points) {
          c.points = c.points.map((pt) => ({ x: pt.x + 28, y: pt.y + 28 }));
        }
      }
    }
    commitElements((prev) => [...prev, ...copies]);
    setSelectedIds(copies.map((c) => c.id));
  }, [activeBoard.elements, commitElements, selectedIds, setSelectedIds]);

  const copySelected = useCallback(() => {
    if (selectedIds.size === 0) return;
    clipboardRef.current = activeBoard.elements
      .filter((e) => selectedIds.has(e.id))
      .map((e) => cloneElement(e, 0, 0));
  }, [activeBoard.elements, selectedIds]);

  const pasteClipboard = useCallback(() => {
    if (clipboardRef.current.length === 0) return;
    const pasted = clipboardRef.current.map((e) => cloneElement(e, 32, 32));
    commitElements((prev) => [...prev, ...pasted]);
    setSelectedIds(pasted.map((p) => p.id));
  }, [commitElements, setSelectedIds]);

  const groupSelected = useCallback(() => {
    if (selectedIds.size < 2) return;
    const gid = generateId('grp');
    commitElements((prev) =>
      prev.map((el) => (selectedIds.has(el.id) ? { ...el, groupId: gid } : el))
    );
  }, [commitElements, selectedIds]);

  const ungroupSelected = useCallback(() => {
    if (selectedIds.size === 0) return;
    commitElements((prev) =>
      prev.map((el) => (selectedIds.has(el.id) ? { ...el, groupId: undefined } : el))
    );
  }, [commitElements, selectedIds]);

  const zOrderSelected = useCallback(
    (action: 'front' | 'back' | 'forward' | 'backward') => {
      if (selectedIds.size === 0) return;
      commitElements((prev) => {
        const list = [...prev];
        if (action === 'front') {
          const rest = list.filter((e) => !selectedIds.has(e.id));
          const sel = list.filter((e) => selectedIds.has(e.id));
          return [...rest, ...sel];
        }
        if (action === 'back') {
          const sel = list.filter((e) => selectedIds.has(e.id));
          const rest = list.filter((e) => !selectedIds.has(e.id));
          return [...sel, ...rest];
        }
        if (action === 'forward') {
          for (let i = list.length - 2; i >= 0; i--) {
            if (selectedIds.has(list[i].id) && !selectedIds.has(list[i + 1].id)) {
              [list[i], list[i + 1]] = [list[i + 1], list[i]];
            }
          }
          return list;
        }
        for (let i = 1; i < list.length; i++) {
          if (selectedIds.has(list[i].id) && !selectedIds.has(list[i - 1].id)) {
            [list[i], list[i - 1]] = [list[i - 1], list[i]];
          }
        }
        return list;
      });
    },
    [commitElements, selectedIds]
  );

  const reorderElement = useCallback(
    (fromIdx: number, toIdx: number) => {
      commitElements((prev) => {
        if (fromIdx < 0 || toIdx < 0 || fromIdx >= prev.length || toIdx >= prev.length) return prev;
        const copy = [...prev];
        const [moved] = copy.splice(fromIdx, 1);
        copy.splice(toIdx, 0, moved);
        return copy;
      });
    },
    [commitElements]
  );

  const alignSelected = useCallback(
    (mode: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => {
      commitElements((prev) => {
        const subset = prev.filter((e) => selectedIds.has(e.id));
        const aligned = alignElements(subset, mode);
        const map = new Map(aligned.map((e) => [e.id, e]));
        return prev.map((e) => map.get(e.id) || e);
      });
    },
    [commitElements, selectedIds]
  );

  const distributeSelected = useCallback(
    (axis: 'horizontal' | 'vertical') => {
      commitElements((prev) => {
        const subset = prev.filter((e) => selectedIds.has(e.id));
        const dist = distributeElements(subset, axis);
        const map = new Map(dist.map((e) => [e.id, e]));
        return prev.map((e) => map.get(e.id) || e);
      });
    },
    [commitElements, selectedIds]
  );

  const tidySelected = useCallback(() => {
    commitElements((prev) => {
      const subset = prev.filter((e) => selectedIds.has(e.id));
      const tidied = tidyGridElements(subset);
      const map = new Map(tidied.map((e) => [e.id, e]));
      return prev.map((e) => map.get(e.id) || e);
    });
  }, [commitElements, selectedIds]);

  const spawnConnectedShape = useCallback(
    (sourceId: string, side: AnchorSide, kindOverride?: ShapeKind): DiagramElement | null => {
      const source = activeBoard.elements.find((e) => e.id === sourceId);
      if (!source) return null;

      const targetKind: ShapeKind =
        kindOverride ||
        (source.kind === 'frame' || source.kind === 'sticky' ? 'rectangle' : source.kind);

      const gap = 96;
      let nx = source.x;
      let ny = source.y;
      let oppositeSide: AnchorSide = 'left';

      if (side === 'right') {
        nx = source.x + source.width + gap;
        ny = source.y + (source.height - 84) / 2;
        oppositeSide = 'left';
      } else if (side === 'left') {
        nx = source.x - 170 - gap;
        ny = source.y + (source.height - 84) / 2;
        oppositeSide = 'right';
      } else if (side === 'bottom') {
        nx = source.x + (source.width - 170) / 2;
        ny = source.y + source.height + gap;
        oppositeSide = 'top';
      } else {
        nx = source.x + (source.width - 170) / 2;
        ny = source.y - 84 - gap;
        oppositeSide = 'bottom';
      }

      const newShape = createShapeElement(targetKind, nx, ny, {
        label: targetKind === 'diamond' ? 'Condition?' : 'Next Step',
        containerStyle: {
          fillColor: source.containerStyle.fillColor,
          strokeColor: source.containerStyle.strokeColor,
          fillStyle: source.containerStyle.fillStyle,
          shadow: source.containerStyle.shadow,
        },
        textStyle: {
          textColor: source.textStyle.textColor,
        },
      });

      const p1 = getAnchorPoint(source, side);
      const p2 = getAnchorPoint(newShape, oppositeSide);
      const conn: DiagramElement = {
        id: generateId('conn'),
        kind: 'connector',
        name: 'Connector',
        x: Math.min(p1.x, p2.x),
        y: Math.min(p1.y, p2.y),
        width: Math.max(10, Math.abs(p2.x - p1.x)),
        height: Math.max(10, Math.abs(p2.y - p1.y)),
        rotation: 0,
        seed: Math.floor(Math.random() * 100000),
        locked: false,
        hidden: false,
        containerStyle: createDefaultContainerStyle({
          fillColor: 'transparent',
          fillStyle: 'none',
          strokeColor: '#0F766E',
          strokeWidth: 2,
        }),
        textStyle: createDefaultTextStyle({ fontSize: 11, bold: true }),
        paragraphs: [{ listType: 'none', spans: [{ text: '' }] }],
        points: [p1, p2],
        routing: 'curved',
        startArrow: 'none',
        endArrow: 'arrow',
        startBinding: { elementId: source.id, side },
        endBinding: { elementId: newShape.id, side: oppositeSide },
        animateFlow: false,
      };

      commitElements((prev) => [...prev, newShape, conn]);
      setSelectedIds([newShape.id]);
      return newShape;
    },
    [activeBoard.elements, commitElements, setSelectedIds]
  );

  const switchBoard = useCallback((id: string) => {
    setActiveBoardId(id);
    setSelectedIdsState(new Set());
    setEditingId(null);
  }, []);

  const createBoard = useCallback((name?: string, elements: DiagramElement[] = []): string => {
    const id = generateId('board');
    const newBoard: Board = {
      id,
      name: name || `Board ${boards.length + 1}`,
      elements,
      viewport: { panX: 120, panY: 80, zoom: 1 },
      boundedMode: true,
      updatedAt: Date.now(),
    };
    setBoards((prev) => [...prev, newBoard]);
    setActiveBoardId(id);
    setSelectedIdsState(new Set());
    setEditingId(null);
    return id;
  }, [boards.length]);

  const renameBoard = useCallback((id: string, name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setBoards((prev) => prev.map((b) => (b.id === id ? { ...b, name: clean, updatedAt: Date.now() } : b)));
  }, []);

  const deleteBoard = useCallback(
    (id: string) => {
      if (boards.length <= 1) return;
      const idx = boards.findIndex((b) => b.id === id);
      const nextBoards = boards.filter((b) => b.id !== id);
      setBoards(nextBoards);
      if (activeBoardId === id) {
        const nextIdx = Math.max(0, idx - 1);
        setActiveBoardId(nextBoards[nextIdx].id);
        setSelectedIdsState(new Set());
        setEditingId(null);
      }
    },
    [activeBoardId, boards]
  );

  const clearActiveBoard = useCallback(() => {
    commitElements(() => []);
    setSelectedIdsState(new Set());
    setEditingId(null);
  }, [commitElements]);

  const loadElementsIntoActiveBoard = useCallback(
    (elements: DiagramElement[], replace = false) => {
      if (replace) {
        commitElements(() => elements);
      } else {
        commitElements((prev) => [...prev, ...elements]);
      }
      setSelectedIds(elements.map((e) => e.id));
    },
    [commitElements, setSelectedIds]
  );

  const setViewport = useCallback(
    (vp: ViewportState | ((prev: ViewportState) => ViewportState)) => {
      setBoards((prev) =>
        prev.map((b) => {
          if (b.id !== activeBoard.id) return b;
          const next = typeof vp === 'function' ? vp(b.viewport) : vp;
          return { ...b, viewport: next };
        })
      );
    },
    [activeBoard.id]
  );

  const toggleBoundedMode = useCallback(() => {
    setBoards((prev) =>
      prev.map((b) => (b.id === activeBoard.id ? { ...b, boundedMode: !b.boundedMode } : b))
    );
  }, [activeBoard.id]);

  const fitToContent = useCallback(
    (canvasW: number, canvasH: number) => {
      const b = getCombinedBounds(activeBoard.elements);
      if (!b) {
        setViewport({ panX: 0, panY: 0, zoom: 1 });
        return;
      }
      setViewport(fitBoundsToViewport(b, canvasW, canvasH, 96));
    },
    [activeBoard.elements, setViewport]
  );

  const fitToSelection = useCallback(
    (canvasW: number, canvasH: number) => {
      const sel = activeBoard.elements.filter((e) => selectedIds.has(e.id));
      const b = getCombinedBounds(sel.length > 0 ? sel : activeBoard.elements);
      if (!b) return;
      setViewport(fitBoundsToViewport(b, canvasW, canvasH, 110));
    },
    [activeBoard.elements, selectedIds, setViewport]
  );

  const value: StudioContextValue = {
    boards,
    activeBoard,
    activeBoardId: activeBoard.id,
    tool,
    setTool,
    renderMode,
    setRenderMode,
    isDark,
    toggleDark: () => setIsDark((d) => !d),
    snapToGrid,
    toggleSnapToGrid: () => setSnapToGrid((s) => !s),
    showGrid,
    toggleShowGrid: () => setShowGrid((g) => !g),
    selectedIds,
    setSelectedIds,
    editingId,
    setEditingId,
    erEditTarget,
    setEREditTarget,
    canUndo,
    canRedo,
    undo,
    redo,
    switchBoard,
    createBoard,
    renameBoard,
    deleteBoard,
    clearActiveBoard,
    loadElementsIntoActiveBoard,
    commitElements,
    updateSelectedContainerStyle,
    updateSelectedTextStyle,
    updateElementById,
    deleteSelected,
    duplicateSelected,
    copySelected,
    pasteClipboard,
    groupSelected,
    ungroupSelected,
    zOrderSelected,
    reorderElement,
    alignSelected,
    distributeSelected,
    tidySelected,
    spawnConnectedShape,
    setViewport,
    toggleBoundedMode,
    fitToContent,
    fitToSelection,
    shapeDrawerOpen,
    setShapeDrawerOpen,
    inspectorOpen,
    setInspectorOpen,
    minimapOpen,
    setMinimapOpen,
    templatesOpen,
    setTemplatesOpen,
    mermaidOpen,
    setMermaidOpen,
    commandPaletteOpen,
    setCommandPaletteOpen,
    exportOpen,
    setExportOpen,
    presentMode,
    setPresentMode,
  };

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
};

export function useStudio(): StudioContextValue {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used inside StudioProvider');
  return ctx;
}
