import React, { useCallback, useEffect, useRef, useState } from 'react';
import { renderStudioCanvas } from '../canvas/renderScene';
import { useStudio } from '../store/useStudioStore';
import {
  AlignmentGuide,
  AnchorSide,
  DiagramElement,
  Point,
  ShapeKind,
  SpacingIndicator,
} from '../types/diagram';
import {
  cloneElements,
  createDefaultContainerStyle,
  createDefaultTextStyle,
  createShapeElement,
  generateId,
} from '../utils/elementFactory';
import { hitTestERTableRegion } from '../utils/erTable';
import {
  clampViewportToBounds,
  computeSmartGuidesAndSnap,
  findNearestAnchor,
  getCombinedBounds,
  getConnectorEndpoints,
  hitTestElement,
  pickElementAtPoint,
  rotatePoint,
  snapValue,
} from '../utils/geometry';
import { layoutRichParagraphs } from '../utils/richText';
import { BottomHud } from './BottomHud';
import { ContextualFloatingBar } from './ContextualFloatingBar';
import { ERTableOverlay } from './ERTableOverlay';
import { InlineRichTextEditor } from './InlineRichTextEditor';
import { QuickCreateHandles } from './QuickCreateHandles';

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

type InteractionState =
  | { type: 'none' }
  | { type: 'pan'; startScreen: Point; startPan: Point }
  | {
      type: 'move';
      startWorld: Point;
      initialPositions: Map<string, { x: number; y: number; points?: Point[] }>;
      hasMoved: boolean;
    }
  | {
      type: 'resize';
      handle: ResizeHandle;
      elementId: string;
      initialBox: { x: number; y: number; width: number; height: number };
      initialFontSize: number;
      initialKind: ShapeKind;
      startWorld: Point;
    }
  | {
      type: 'rotate';
      elementId: string;
      center: Point;
      startAngle: number;
      initialRotation: number;
    }
  | {
      type: 'marquee';
      startWorld: Point;
      currentWorld: Point;
    }
  | {
      type: 'create_shape';
      elementId: string;
      startWorld: Point;
      kind: ShapeKind;
    }
  | {
      type: 'create_connector';
      elementId: string;
    }
  | {
      type: 'drag_connector_end';
      elementId: string;
      end: 'start' | 'end';
    }
  | {
      type: 'pen';
      elementId: string;
      rawPoints: Point[];
    }
  | {
      type: 'erase';
      erasedIds: Set<string>;
    };

export const CanvasWorkspace: React.FC = () => {
  const {
    activeBoard,
    tool,
    setTool,
    renderMode,
    isDark,
    snapToGrid,
    showGrid,
    selectedIds,
    setSelectedIds,
    editingId,
    setEditingId,
    setEREditTarget,
    commitElements,
    setViewport,
    templatesOpen,
    mermaidOpen,
    commandPaletteOpen,
    exportOpen,
    presentMode,
  } = useStudio();

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [canvasSize, setCanvasSize] = useState({ width: window.innerWidth, height: window.innerHeight });
  const [cursorWorld, setCursorWorld] = useState<Point>({ x: 0, y: 0 });
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hoveredERRow, setHoveredERRow] = useState<{ elementId: string; rowIndex: number } | null>(null);
  const [spacePressed, setSpacePressed] = useState(false);

  const interactionRef = useRef<InteractionState>({ type: 'none' });
  const marqueeRectRef = useRef<{ x: number; y: number; width: number; height: number } | null>(null);
  const snapAnchorRef = useRef<{ elementId: string; side: AnchorSide; point: Point } | null>(null);
  const guidesRef = useRef<AlignmentGuide[]>([]);
  const spacingsRef = useRef<SpacingIndicator[]>([]);
  const flowPhaseRef = useRef(0);
  const dirtyRef = useRef(true);

  // Sync canvas size via ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.floor(entry.contentRect.width);
        const h = Math.floor(entry.contentRect.height);
        if (w > 0 && h > 0) {
          setCanvasSize({ width: w, height: h });
          dirtyRef.current = true;
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Track Spacebar for temporary hand pan
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !editingId && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        setSpacePressed(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [editingId]);

  // Mark canvas dirty whenever studio state changes
  useEffect(() => {
    dirtyRef.current = true;
  }, [activeBoard, renderMode, isDark, showGrid, selectedIds, hoveredId, editingId, canvasSize]);

  const rafActiveRef = useRef(false);
  const drawNowRef = useRef<() => void>(() => {});

  const scheduleRender = useCallback(() => {
    dirtyRef.current = true;
    if (!rafActiveRef.current) {
      rafActiveRef.current = true;
      requestAnimationFrame(() => {
        rafActiveRef.current = false;
        drawNowRef.current();
      });
    }
  }, []);

  // Render loop (on-demand + throttled 20fps flow animation only when active)
  useEffect(() => {
    let rafId = 0;
    const hasAnimatedFlow = activeBoard.elements.some(
      (e) => !e.hidden && e.kind === 'connector' && e.animateFlow
    );

    const drawNow = () => {
      if (!canvasRef.current) return;
      const canvas = canvasRef.current;
      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.floor(canvasSize.width * dpr);
      const targetH = Math.floor(canvasSize.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.scale(dpr, dpr);
        renderStudioCanvas(
          ctx,
          canvasSize.width,
          canvasSize.height,
          activeBoard.elements,
          activeBoard.viewport,
          renderMode,
          isDark,
          {
            selectedIds,
            hoveredId,
            editingElementId: editingId,
            marqueeRect: marqueeRectRef.current,
            snapAnchor: snapAnchorRef.current,
            guides: guidesRef.current,
            spacings: spacingsRef.current,
            flowPhase: flowPhaseRef.current,
            showGrid,
          },
          scheduleRender
        );
        ctx.restore();
      }
      dirtyRef.current = false;
    };

    drawNowRef.current = drawNow;
    drawNow();

    let timeoutId = 0;
    let cancelled = false;
    const isModalOpen = templatesOpen || mermaidOpen || commandPaletteOpen || exportOpen || presentMode;

    if (hasAnimatedFlow && !isModalOpen) {
      const scheduleNextTick = () => {
        if (cancelled) return;
        timeoutId = window.setTimeout(() => {
          if (cancelled) return;
          if (!document.hidden) {
            flowPhaseRef.current = (flowPhaseRef.current + 2.4) % 28;
            rafId = requestAnimationFrame(() => {
              drawNow();
              scheduleNextTick();
            });
          } else {
            scheduleNextTick();
          }
        }, 120);
      };
      scheduleNextTick();
    }

    return () => {
      cancelled = true;
      if (timeoutId) window.clearTimeout(timeoutId);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [
    activeBoard,
    canvasSize,
    commandPaletteOpen,
    editingId,
    exportOpen,
    hoveredId,
    isDark,
    mermaidOpen,
    presentMode,
    renderMode,
    scheduleRender,
    selectedIds,
    showGrid,
    templatesOpen,
  ]);

  const screenToWorld = useCallback(
    (clientX: number, clientY: number): Point => {
      const rect = canvasRef.current?.getBoundingClientRect();
      const sx = clientX - (rect?.left || 0);
      const sy = clientY - (rect?.top || 0);
      const vp = activeBoard.viewport;
      return {
        x: (sx - vp.panX) / vp.zoom,
        y: (sy - vp.panY) / vp.zoom,
      };
    },
    [activeBoard.viewport]
  );

  const applyViewportClamped = useCallback(
    (nextVp: { panX: number; panY: number; zoom: number }) => {
      if (!activeBoard.boundedMode) {
        setViewport(nextVp);
        return;
      }
      const contentBounds = getCombinedBounds(activeBoard.elements);
      setViewport(clampViewportToBounds(nextVp, contentBounds, canvasSize.width, canvasSize.height, 480));
    },
    [activeBoard.boundedMode, activeBoard.elements, canvasSize.height, canvasSize.width, setViewport]
  );

  const hitTestResizeHandle = (el: DiagramElement, worldPt: Point): ResizeHandle | 'rot' | null => {
    if (el.locked || el.kind === 'connector' || el.kind === 'pen') return null;
    const tol = 10 / activeBoard.viewport.zoom;
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    const local = rotatePoint(worldPt.x, worldPt.y, cx, cy, -el.rotation);

    const rotY = el.y - 24 / activeBoard.viewport.zoom;
    if (Math.hypot(local.x - cx, local.y - rotY) <= tol) return 'rot';

    const handles: { id: ResizeHandle; x: number; y: number }[] = [
      { id: 'nw', x: el.x, y: el.y },
      { id: 'n', x: cx, y: el.y },
      { id: 'ne', x: el.x + el.width, y: el.y },
      { id: 'e', x: el.x + el.width, y: cy },
      { id: 'se', x: el.x + el.width, y: el.y + el.height },
      { id: 's', x: cx, y: el.y + el.height },
      { id: 'sw', x: el.x, y: el.y + el.height },
      { id: 'w', x: el.x, y: cy },
    ];
    for (const h of handles) {
      if (Math.abs(local.x - h.x) <= tol && Math.abs(local.y - h.y) <= tol) return h.id;
    }
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (editingId) return;
    canvasRef.current?.setPointerCapture(e.pointerId);
    const worldPt = screenToWorld(e.clientX, e.clientY);
    const elementsMap = new Map(activeBoard.elements.map((el) => [el.id, el]));

    // Hand / Pan or Middle-click or Spacebar
    if (tool === 'hand' || spacePressed || e.button === 1) {
      interactionRef.current = {
        type: 'pan',
        startScreen: { x: e.clientX, y: e.clientY },
        startPan: { x: activeBoard.viewport.panX, y: activeBoard.viewport.panY },
      };
      return;
    }

    // Eraser
    if (tool === 'eraser') {
      const hit = pickElementAtPoint(activeBoard.elements, worldPt, elementsMap);
      const erased = new Set<string>();
      if (hit && !hit.locked) {
        erased.add(hit.id);
        commitElements((prev) => prev.filter((item) => item.id !== hit.id));
      }
      interactionRef.current = { type: 'erase', erasedIds: erased };
      return;
    }

    // Freehand Pen
    if (tool === 'pen') {
      const id = generateId('pen');
      const newPen: DiagramElement = {
        id,
        kind: 'pen',
        name: 'Freehand Sketch',
        x: worldPt.x,
        y: worldPt.y,
        width: 4,
        height: 4,
        rotation: 0,
        seed: Math.floor(Math.random() * 100000),
        locked: false,
        hidden: false,
        containerStyle: createDefaultContainerStyle({
          fillColor: 'transparent',
          fillStyle: 'none',
          strokeColor: '#0F766E',
          strokeWidth: 2.5,
        }),
        textStyle: createDefaultTextStyle(),
        paragraphs: [],
        points: [{ x: 0, y: 0, pressure: e.pressure || 1 }],
      };
      commitElements((prev) => [...prev, newPen], true);
      setSelectedIds([id]);
      interactionRef.current = { type: 'pen', elementId: id, rawPoints: [{ x: 0, y: 0, pressure: e.pressure || 1 }] };
      return;
    }

    // Connector tools (Arrow / Line)
    if (tool === 'arrow' || tool === 'line') {
      const snap = findNearestAnchor(
        worldPt,
        activeBoard.elements,
        new Set(),
        26 / activeBoard.viewport.zoom
      );
      const startPt = snap ? snap.point : worldPt;
      const id = generateId('conn');
      const conn: DiagramElement = {
        id,
        kind: 'connector',
        name: tool === 'arrow' ? 'Arrow' : 'Line',
        x: startPt.x,
        y: startPt.y,
        width: 4,
        height: 4,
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
        points: [startPt, startPt],
        routing: 'curved',
        startArrow: 'none',
        endArrow: tool === 'arrow' ? 'arrow' : 'none',
        startBinding: snap
          ? { elementId: snap.elementId, side: snap.side, position: snap.position }
          : null,
        endBinding: null,
        animateFlow: false,
      };
      commitElements((prev) => [...prev, conn], true);
      setSelectedIds([id]);
      interactionRef.current = { type: 'create_connector', elementId: id };
      return;
    }

    // Shape creation tools
    if (
      tool === 'rectangle' ||
      tool === 'diamond' ||
      tool === 'ellipse' ||
      tool === 'frame' ||
      tool === 'sticky' ||
      tool === 'text'
    ) {
      const kind = tool as ShapeKind;
      const startX = snapToGrid ? snapValue(worldPt.x, 20) : worldPt.x;
      const startY = snapToGrid ? snapValue(worldPt.y, 20) : worldPt.y;
      const el = createShapeElement(kind, startX, startY, { width: 4, height: 4 });
      commitElements((prev) => [...prev, el], true);
      setSelectedIds([el.id]);
      interactionRef.current = {
        type: 'create_shape',
        elementId: el.id,
        startWorld: { x: startX, y: startY },
        kind,
      };
      return;
    }

    // Select tool
    if (selectedIds.size === 1) {
      const single = activeBoard.elements.find((el) => selectedIds.has(el.id));
      if (single) {
        if (single.kind === 'connector' && !single.locked) {
          const { start, end } = getConnectorEndpoints(single, elementsMap);
          const tol = 12 / activeBoard.viewport.zoom;
          if (Math.hypot(worldPt.x - start.x, worldPt.y - start.y) <= tol) {
            interactionRef.current = { type: 'drag_connector_end', elementId: single.id, end: 'start' };
            return;
          }
          if (Math.hypot(worldPt.x - end.x, worldPt.y - end.y) <= tol) {
            interactionRef.current = { type: 'drag_connector_end', elementId: single.id, end: 'end' };
            return;
          }
        }
        const handle = hitTestResizeHandle(single, worldPt);
        if (handle === 'rot') {
          const center = { x: single.x + single.width / 2, y: single.y + single.height / 2 };
          interactionRef.current = {
            type: 'rotate',
            elementId: single.id,
            center,
            startAngle: Math.atan2(worldPt.y - center.y, worldPt.x - center.x),
            initialRotation: single.rotation,
          };
          return;
        }
        if (handle) {
          interactionRef.current = {
            type: 'resize',
            handle,
            elementId: single.id,
            initialBox: { x: single.x, y: single.y, width: single.width, height: single.height },
            initialFontSize: single.textStyle.fontSize,
            initialKind: single.kind,
            startWorld: worldPt,
          };
          return;
        }
      }
    }

    const hit = pickElementAtPoint(activeBoard.elements, worldPt, elementsMap);
    if (hit) {
      let nextSelected = new Set(selectedIds);
      if (e.shiftKey) {
        if (nextSelected.has(hit.id)) nextSelected.delete(hit.id);
        else nextSelected.add(hit.id);
      } else if (!nextSelected.has(hit.id)) {
        nextSelected = new Set([hit.id]);
      }

      // Expand to group members
      if (hit.groupId) {
        for (const el of activeBoard.elements) {
          if (el.groupId === hit.groupId) nextSelected.add(el.id);
        }
      }

      // Alt+Drag duplicate
      if (e.altKey) {
        const copies = cloneElements(
          activeBoard.elements.filter((el) => nextSelected.has(el.id) && !el.locked)
        );
        if (copies.length > 0) {
          commitElements((prev) => [...prev, ...copies], true);
          nextSelected = new Set(copies.map((c) => c.id));
          setSelectedIds(nextSelected);
          const posMap = new Map<string, { x: number; y: number; points?: Point[] }>();
          for (const c of copies) {
            posMap.set(c.id, { x: c.x, y: c.y, points: c.points?.map((p) => ({ ...p })) });
          }
          interactionRef.current = {
            type: 'move',
            startWorld: worldPt,
            initialPositions: posMap,
            hasMoved: true,
          };
          return;
        }
      }

      setSelectedIds(nextSelected);
      const posMap = new Map<string, { x: number; y: number; points?: Point[] }>();
      for (const el of activeBoard.elements) {
        if (nextSelected.has(el.id) && !el.locked) {
          posMap.set(el.id, { x: el.x, y: el.y, points: el.points?.map((p) => ({ ...p })) });
        }
      }
      if (posMap.size > 0) {
        interactionRef.current = {
          type: 'move',
          startWorld: worldPt,
          initialPositions: posMap,
          hasMoved: false,
        };
      }
      return;
    }

    // Empty canvas -> Marquee select
    if (!e.shiftKey) setSelectedIds(new Set());
    marqueeRectRef.current = { x: worldPt.x, y: worldPt.y, width: 0, height: 0 };
    interactionRef.current = {
      type: 'marquee',
      startWorld: worldPt,
      currentWorld: worldPt,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const worldPt = screenToWorld(e.clientX, e.clientY);
    setCursorWorld(worldPt);

    const state = interactionRef.current;
    if (state.type === 'none') {
      const elementsMap = new Map(activeBoard.elements.map((el) => [el.id, el]));
      if (tool === 'arrow' || tool === 'line') {
        snapAnchorRef.current = findNearestAnchor(
          worldPt,
          activeBoard.elements,
          new Set(),
          26 / activeBoard.viewport.zoom
        );
      } else {
        snapAnchorRef.current = null;
      }
      const hit = pickElementAtPoint(activeBoard.elements, worldPt, elementsMap);
      setHoveredId(hit ? hit.id : null);
      if (hit && hit.kind === 'er_table') {
        const erHit = hitTestERTableRegion(hit, worldPt);
        if (erHit?.kind === 'row') {
          setHoveredERRow({ elementId: hit.id, rowIndex: erHit.rowIndex });
        } else {
          setHoveredERRow(null);
        }
      } else {
        setHoveredERRow(null);
      }
      scheduleRender();
      return;
    }

    if (state.type === 'pan') {
      const dx = e.clientX - state.startScreen.x;
      const dy = e.clientY - state.startScreen.y;
      applyViewportClamped({
        ...activeBoard.viewport,
        panX: state.startPan.x + dx,
        panY: state.startPan.y + dy,
      });
      return;
    }

    if (state.type === 'erase') {
      const elementsMap = new Map(activeBoard.elements.map((el) => [el.id, el]));
      const hit = pickElementAtPoint(activeBoard.elements, worldPt, elementsMap);
      if (hit && !hit.locked && !state.erasedIds.has(hit.id)) {
        state.erasedIds.add(hit.id);
        commitElements((prev) => prev.filter((item) => item.id !== hit.id), false);
      }
      return;
    }

    if (state.type === 'pen') {
      const el = activeBoard.elements.find((item) => item.id === state.elementId);
      if (!el) return;
      const localPt: Point = {
        x: worldPt.x - el.x,
        y: worldPt.y - el.y,
        pressure: e.pressure || 1,
      };
      const last = state.rawPoints[state.rawPoints.length - 1];
      if (Math.hypot(localPt.x - last.x, localPt.y - last.y) >= 2.5) {
        state.rawPoints.push(localPt);
        commitElements(
          (prev) =>
            prev.map((item) =>
              item.id === state.elementId
                ? { ...item, points: [...state.rawPoints] }
                : item
            ),
          false
        );
      }
      return;
    }

    if (state.type === 'create_connector' || state.type === 'drag_connector_end') {
      const snap = findNearestAnchor(
        worldPt,
        activeBoard.elements,
        new Set([state.elementId]),
        26 / activeBoard.viewport.zoom
      );
      snapAnchorRef.current = snap;
      const pt = snap ? snap.point : worldPt;
      const endTarget = state.type === 'create_connector' ? 'end' : state.end;
      commitElements(
        (prev) =>
          prev.map((item) => {
            if (item.id !== state.elementId) return item;
            const pts = item.points ? [...item.points] : [pt, pt];
            if (endTarget === 'start') {
              pts[0] = pt;
              return {
                ...item,
                points: pts,
                startBinding: snap
                  ? { elementId: snap.elementId, side: snap.side, position: snap.position }
                  : null,
              };
            }
            pts[pts.length - 1] = pt;
            return {
              ...item,
              points: pts,
              endBinding: snap
                ? { elementId: snap.elementId, side: snap.side, position: snap.position }
                : null,
            };
          }),
        false
      );
      scheduleRender();
      return;
    }

    if (state.type === 'create_shape') {
      const curX = snapToGrid ? snapValue(worldPt.x, 20) : worldPt.x;
      const curY = snapToGrid ? snapValue(worldPt.y, 20) : worldPt.y;
      const nx = Math.min(state.startWorld.x, curX);
      const ny = Math.min(state.startWorld.y, curY);
      const nw = Math.max(8, Math.abs(curX - state.startWorld.x));
      const nh = Math.max(8, Math.abs(curY - state.startWorld.y));
      commitElements(
        (prev) =>
          prev.map((item) =>
            item.id === state.elementId ? { ...item, x: nx, y: ny, width: nw, height: nh } : item
          ),
        false
      );
      return;
    }

    if (state.type === 'move') {
      let dx = worldPt.x - state.startWorld.x;
      let dy = worldPt.y - state.startWorld.y;

      if (!state.hasMoved && Math.hypot(dx, dy) > 2) {
        // Record undo snapshot right before first actual move delta
        state.hasMoved = true;
        commitElements((prev) => prev, true);
      }

      if (snapToGrid) {
        dx = snapValue(dx, 20);
        dy = snapValue(dy, 20);
      }

      // Compute smart guides from first moving box
      const movingIds = new Set(state.initialPositions.keys());
      const movingBoxes = activeBoard.elements
        .filter((el) => movingIds.has(el.id) && el.kind !== 'connector')
        .map((el) => {
          const init = state.initialPositions.get(el.id)!;
          return { ...el, x: init.x + dx, y: init.y + dy };
        });

      const movingBounds = getCombinedBounds(movingBoxes);
      if (movingBounds && !snapToGrid) {
        const others = activeBoard.elements.filter((el) => !movingIds.has(el.id));
        const smart = computeSmartGuidesAndSnap(movingBounds, others, 6);
        dx += smart.dx;
        dy += smart.dy;
        guidesRef.current = smart.guides;
        spacingsRef.current = smart.spacings;
      } else {
        guidesRef.current = [];
        spacingsRef.current = [];
      }

      commitElements(
        (prev) =>
          prev.map((el) => {
            const init = state.initialPositions.get(el.id);
            if (!init) return el;
            if (el.kind === 'connector' && init.points) {
              return {
                ...el,
                x: init.x + dx,
                y: init.y + dy,
                points: init.points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
              };
            }
            return { ...el, x: init.x + dx, y: init.y + dy };
          }),
        false
      );
      scheduleRender();
      return;
    }

    if (state.type === 'resize') {
      const box = state.initialBox;
      let dx = worldPt.x - state.startWorld.x;
      let dy = worldPt.y - state.startWorld.y;
      if (snapToGrid) {
        dx = snapValue(dx, 20);
        dy = snapValue(dy, 20);
      }
      const isER = state.initialKind === 'er_table';
      const isText = state.initialKind === 'text';
      const isCorner = state.handle.length === 2;
      const minW = isER ? 140 : 16;
      const minH = isER ? 68 : 14;

      let nx = box.x;
      let ny = box.y;
      let nw = box.width;
      let nh = box.height;

      if (state.handle.includes('e')) nw = Math.max(minW, box.width + dx);
      if (state.handle.includes('s')) nh = Math.max(minH, box.height + dy);
      if (state.handle.includes('w')) {
        nw = Math.max(minW, box.width - dx);
        nx = box.x + (box.width - nw);
      }
      if (state.handle.includes('n')) {
        nh = Math.max(minH, box.height - dy);
        ny = box.y + (box.height - nh);
      }

      let nextFontSize: number | null = null;
      const lockRatio = (isText && isCorner) || e.shiftKey;
      if (lockRatio && box.width > 0 && box.height > 0) {
        const scaleX = nw / box.width;
        const scaleY = nh / box.height;
        const minScale = Math.max(minW / box.width, minH / box.height);
        const rawScale =
          Math.abs(scaleX - 1) >= Math.abs(scaleY - 1) ? scaleX : scaleY;
        const scale = Math.max(minScale, rawScale);
        nw = Math.max(minW, box.width * scale);
        nh = Math.max(minH, box.height * scale);
        nx = state.handle.includes('w') ? box.x + (box.width - nw) : box.x;
        ny = state.handle.includes('n') ? box.y + (box.height - nh) : box.y;

        if (isText && isCorner) {
          nextFontSize = Math.max(
            6,
            Math.min(120, Math.round(state.initialFontSize * scale * 10) / 10)
          );
        }
      }

      const measureCtx = canvasRef.current?.getContext('2d');
      const measureFn = measureCtx
        ? (text: string, font: string) => {
            measureCtx.font = font;
            return measureCtx.measureText(text).width;
          }
        : undefined;

      commitElements(
        (prev) =>
          prev.map((el) => {
            if (el.id !== state.elementId) return el;
            if (nextFontSize !== null) {
              return {
                ...el,
                x: nx,
                y: ny,
                width: nw,
                height: nh,
                textStyle: { ...el.textStyle, fontSize: nextFontSize },
              };
            }
            // Side-handle horizontal resize on standalone Text reflows word-wrapping height cleanly
            if (isText && (state.handle === 'e' || state.handle === 'w')) {
              const wrapped = layoutRichParagraphs(
                el.paragraphs,
                el.textStyle,
                Math.max(10, nw - 8),
                measureFn
              );
              const reflowH = Math.max(minH, wrapped.totalHeight + 6);
              return { ...el, x: nx, y: ny, width: nw, height: reflowH };
            }
            return { ...el, x: nx, y: ny, width: nw, height: nh };
          }),
        false
      );
      return;
    }

    if (state.type === 'rotate') {
      const curAngle = Math.atan2(worldPt.y - state.center.y, worldPt.x - state.center.x);
      let deg = state.initialRotation + ((curAngle - state.startAngle) * 180) / Math.PI;
      if (e.shiftKey) deg = Math.round(deg / 15) * 15;
      commitElements(
        (prev) =>
          prev.map((el) => (el.id === state.elementId ? { ...el, rotation: deg } : el)),
        false
      );
      return;
    }

    if (state.type === 'marquee') {
      state.currentWorld = worldPt;
      const mx = Math.min(state.startWorld.x, worldPt.x);
      const my = Math.min(state.startWorld.y, worldPt.y);
      const mw = Math.abs(worldPt.x - state.startWorld.x);
      const mh = Math.abs(worldPt.y - state.startWorld.y);
      marqueeRectRef.current = { x: mx, y: my, width: mw, height: mh };
      scheduleRender();
    }
  };

  const handlePointerUp = () => {
    const state = interactionRef.current;

    if (state.type === 'create_shape') {
      const el = activeBoard.elements.find((item) => item.id === state.elementId);
      if (el && el.width < 20 && el.height < 20) {
        // Click-to-insert default size
        const fallback = createShapeElement(state.kind, state.startWorld.x, state.startWorld.y);
        commitElements(
          (prev) =>
            prev.map((item) =>
              item.id === state.elementId
                ? { ...item, width: fallback.width, height: fallback.height }
                : item
            ),
          false
        );
      }
      if (state.kind === 'text') {
        setEditingId(state.elementId);
      }
      setTool('select');
    } else if (state.type === 'create_connector') {
      setTool('select');
    } else if (state.type === 'marquee' && marqueeRectRef.current) {
      const r = marqueeRectRef.current;
      if (r.width > 4 || r.height > 4) {
        const picked = activeBoard.elements
          .filter((el) => {
            if (el.hidden) return false;
            return (
              el.x + el.width >= r.x &&
              el.x <= r.x + r.width &&
              el.y + el.height >= r.y &&
              el.y <= r.y + r.height
            );
          })
          .map((e) => e.id);
        setSelectedIds(picked);
      }
    } else if (state.type === 'resize' || state.type === 'rotate' || state.type === 'drag_connector_end') {
      commitElements((prev) => prev, true);
    }

    interactionRef.current = { type: 'none' };
    marqueeRectRef.current = null;
    snapAnchorRef.current = null;
    guidesRef.current = [];
    spacingsRef.current = [];
    scheduleRender();
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const worldPt = screenToWorld(e.clientX, e.clientY);
    const elementsMap = new Map(activeBoard.elements.map((el) => [el.id, el]));
    const hit = pickElementAtPoint(activeBoard.elements, worldPt, elementsMap);
    if (hit && !hit.locked && hit.kind !== 'pen' && hit.kind !== 'image') {
      setSelectedIds([hit.id]);
      if (hit.kind === 'er_table') {
        const region = hitTestERTableRegion(hit, worldPt) || { kind: 'header' };
        setEREditTarget(region);
      } else {
        setEREditTarget(null);
      }
      setEditingId(hit.id);
      return;
    }
    if (!hit) {
      // Double-click empty canvas creates quick text annotation
      const txt = createShapeElement('text', worldPt.x, worldPt.y, { label: '' });
      commitElements((prev) => [...prev, txt]);
      setSelectedIds([txt.id]);
      setEREditTarget(null);
      setEditingId(txt.id);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const vp = activeBoard.viewport;
    if (e.ctrlKey || e.metaKey) {
      // Pinch-to-zoom around pointer
      const rect = canvasRef.current?.getBoundingClientRect();
      const sx = e.clientX - (rect?.left || 0);
      const sy = e.clientY - (rect?.top || 0);
      const factor = Math.exp(-e.deltaY * 0.005);
      const nextZoom = Math.max(0.15, Math.min(3.5, vp.zoom * factor));
      const worldX = (sx - vp.panX) / vp.zoom;
      const worldY = (sy - vp.panY) / vp.zoom;
      applyViewportClamped({
        zoom: nextZoom,
        panX: sx - worldX * nextZoom,
        panY: sy - worldY * nextZoom,
      });
    } else {
      applyViewportClamped({
        ...vp,
        panX: vp.panX - e.deltaX,
        panY: vp.panY - e.deltaY,
      });
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const kind = e.dataTransfer.getData('application/draftline-shape') as ShapeKind;
    if (!kind) return;
    const worldPt = screenToWorld(e.clientX, e.clientY);
    const el = createShapeElement(kind, worldPt.x - 80, worldPt.y - 40);
    commitElements((prev) => [...prev, el]);
    setSelectedIds([el.id]);
    setTool('select');
  };

  const cursorStyle =
    tool === 'hand' || spacePressed
      ? 'grab'
      : tool === 'eraser'
        ? 'cell'
        : tool !== 'select'
          ? 'crosshair'
          : hoveredId
            ? 'move'
            : 'default';

  return (
    <div
      ref={containerRef}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      className="relative h-full w-full flex-1 overflow-hidden select-none"
    >
      <canvas
        ref={canvasRef}
        data-testid="studio-canvas"
        aria-label="Drafltine diagram canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onWheel={handleWheel}
        style={{ cursor: cursorStyle, touchAction: 'none' }}
        className="block h-full w-full"
      />

      <QuickCreateHandles hoveredId={hoveredId} />
      <ERTableOverlay hoveredId={hoveredId} hoveredERRow={hoveredERRow} />
      <ContextualFloatingBar />
      <InlineRichTextEditor />
      <BottomHud cursorWorld={cursorWorld} canvasSize={canvasSize} />
    </div>
  );
};
