import {
  AlignmentGuide,
  AnchorSide,
  ConnectorRouting,
  DiagramElement,
  Point,
  SpacingIndicator,
  ViewportState,
} from '../types/diagram';

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function getElementBounds(el: DiagramElement): Bounds {
  if ((el.kind === 'connector' || el.kind === 'pen') && el.points && el.points.length > 0) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const offsetX = el.kind === 'pen' ? el.x : 0;
    const offsetY = el.kind === 'pen' ? el.y : 0;
    for (const p of el.points) {
      const px = p.x + offsetX;
      const py = p.y + offsetY;
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
    }
    return {
      x: minX,
      y: minY,
      width: Math.max(4, maxX - minX),
      height: Math.max(4, maxY - minY),
    };
  }
  return {
    x: el.x,
    y: el.y,
    width: el.width,
    height: el.height,
  };
}

export function getCombinedBounds(elements: DiagramElement[]): Bounds | null {
  const visible = elements.filter((e) => !e.hidden);
  if (visible.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of visible) {
    const b = getElementBounds(el);
    if (b.x < minX) minX = b.x;
    if (b.y < minY) minY = b.y;
    if (b.x + b.width > maxX) maxX = b.x + b.width;
    if (b.y + b.height > maxY) maxY = b.y + b.height;
  }
  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

export function rotatePoint(px: number, py: number, cx: number, cy: number, angleDeg: number): Point {
  if (!angleDeg) return { x: px, y: py };
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = px - cx;
  const dy = py - cy;
  return {
    x: cx + dx * cos - dy * sin,
    y: cy + dx * sin + dy * cos,
  };
}

export function getAnchorPoint(el: DiagramElement, side: AnchorSide, position = 0.5): Point {
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  const along = Math.max(0, Math.min(1, position));
  let px = cx;
  let py = cy;
  if (side === 'top') {
    px = el.x + el.width * along;
    py = el.y;
  } else if (side === 'bottom') {
    px = el.x + el.width * along;
    py = el.y + el.height;
  } else if (side === 'left') {
    px = el.x;
    py = el.y + el.height * along;
  } else if (side === 'right') {
    px = el.x + el.width;
    py = el.y + el.height * along;
  }
  return rotatePoint(px, py, cx, cy, el.rotation);
}

export function findNearestAnchor(
  point: Point,
  elements: DiagramElement[],
  excludeIds: Set<string>,
  maxDistance = 26
): { elementId: string; side: AnchorSide; position: number; point: Point } | null {
  const sides: AnchorSide[] = ['top', 'right', 'bottom', 'left'];
  let best: {
    elementId: string;
    side: AnchorSide;
    position: number;
    point: Point;
    dist: number;
  } | null = null;

  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (el.hidden || el.kind === 'connector' || el.kind === 'pen' || excludeIds.has(el.id)) {
      continue;
    }
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    const localPoint = rotatePoint(point.x, point.y, cx, cy, -el.rotation);
    for (const side of sides) {
      const position =
        side === 'top' || side === 'bottom'
          ? el.width > 0
            ? Math.max(0, Math.min(1, (localPoint.x - el.x) / el.width))
            : 0.5
          : el.height > 0
            ? Math.max(0, Math.min(1, (localPoint.y - el.y) / el.height))
            : 0.5;
      const anchor = getAnchorPoint(el, side, position);
      const dist = Math.hypot(point.x - anchor.x, point.y - anchor.y);
      if (dist <= maxDistance && (!best || dist < best.dist)) {
        best = { elementId: el.id, side, position, point: anchor, dist };
      }
    }
  }
  if (!best) return null;
  return {
    elementId: best.elementId,
    side: best.side,
    position: best.position,
    point: best.point,
  };
}

export function getConnectorEndpoints(
  conn: DiagramElement,
  elementsMap: Map<string, DiagramElement>
): { start: Point; end: Point; startSide?: AnchorSide; endSide?: AnchorSide } {
  const pts = conn.points && conn.points.length >= 2 ? conn.points : [{ x: conn.x, y: conn.y }, { x: conn.x + conn.width, y: conn.y + conn.height }];
  let start = { ...pts[0] };
  let end = { ...pts[pts.length - 1] };
  let startSide: AnchorSide | undefined;
  let endSide: AnchorSide | undefined;

  if (conn.startBinding) {
    const target = elementsMap.get(conn.startBinding.elementId);
    if (target) {
      start = getAnchorPoint(target, conn.startBinding.side, conn.startBinding.position);
      startSide = conn.startBinding.side;
    }
  }
  if (conn.endBinding) {
    const target = elementsMap.get(conn.endBinding.elementId);
    if (target) {
      end = getAnchorPoint(target, conn.endBinding.side, conn.endBinding.position);
      endSide = conn.endBinding.side;
    }
  }

  return { start, end, startSide, endSide };
}

export function computeOrthogonalPoints(
  start: Point,
  end: Point,
  startSide?: AnchorSide,
  endSide?: AnchorSide
): Point[] {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const offset = 24;

  const isHorizontalStart = startSide === 'left' || startSide === 'right' || (!startSide && Math.abs(dx) >= Math.abs(dy));
  const isHorizontalEnd = endSide === 'left' || endSide === 'right' || (!endSide && Math.abs(dx) >= Math.abs(dy));

  if (isHorizontalStart && isHorizontalEnd) {
    const midX = start.x + dx / 2;
    if ((startSide === 'right' && end.x < start.x + offset) || (startSide === 'left' && end.x > start.x - offset)) {
      const sOut = start.x + (startSide === 'right' ? offset : -offset);
      const eOut = end.x + (endSide === 'right' ? offset : -offset);
      const midY = start.y + dy / 2;
      return [start, { x: sOut, y: start.y }, { x: sOut, y: midY }, { x: eOut, y: midY }, { x: eOut, y: end.y }, end];
    }
    return [start, { x: midX, y: start.y }, { x: midX, y: end.y }, end];
  }

  if (!isHorizontalStart && !isHorizontalEnd) {
    const midY = start.y + dy / 2;
    if ((startSide === 'bottom' && end.y < start.y + offset) || (startSide === 'top' && end.y > start.y - offset)) {
      const sOut = start.y + (startSide === 'bottom' ? offset : -offset);
      const eOut = end.y + (endSide === 'bottom' ? offset : -offset);
      const midX = start.x + dx / 2;
      return [start, { x: start.x, y: sOut }, { x: midX, y: sOut }, { x: midX, y: eOut }, { x: end.x, y: eOut }, end];
    }
    return [start, { x: start.x, y: midY }, { x: end.x, y: midY }, end];
  }

  if (isHorizontalStart) {
    return [start, { x: end.x, y: start.y }, end];
  }
  return [start, { x: start.x, y: end.y }, end];
}

export function getConnectorControlPoints(
  start: Point,
  end: Point,
  startSide?: AnchorSide,
  endSide?: AnchorSide
): { cp1: Point; cp2: Point } {
  const dist = Math.hypot(end.x - start.x, end.y - start.y);
  const tension = Math.max(40, Math.min(160, dist * 0.45));

  const dirVec = (side?: AnchorSide, fallbackDx = 0, fallbackDy = 0): Point => {
    if (side === 'top') return { x: 0, y: -1 };
    if (side === 'bottom') return { x: 0, y: 1 };
    if (side === 'left') return { x: -1, y: 0 };
    if (side === 'right') return { x: 1, y: 0 };
    if (Math.abs(fallbackDx) >= Math.abs(fallbackDy)) {
      return { x: fallbackDx >= 0 ? 1 : -1, y: 0 };
    }
    return { x: 0, y: fallbackDy >= 0 ? 1 : -1 };
  };

  const d1 = dirVec(startSide, end.x - start.x, end.y - start.y);
  const d2 = dirVec(endSide, start.x - end.x, start.y - end.y);

  return {
    cp1: { x: start.x + d1.x * tension, y: start.y + d1.y * tension },
    cp2: { x: end.x + d2.x * tension, y: end.y + d2.y * tension },
  };
}

export function getConnectorMidpoint(
  conn: DiagramElement,
  elementsMap: Map<string, DiagramElement>
): Point {
  const { start, end, startSide, endSide } = getConnectorEndpoints(conn, elementsMap);
  const routing: ConnectorRouting = conn.routing || 'curved';
  if (routing === 'straight') {
    return { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  }
  if (routing === 'orthogonal') {
    const pts = computeOrthogonalPoints(start, end, startSide, endSide);
    // Midpoint along polyline length
    let total = 0;
    const segs: number[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
      segs.push(l);
      total += l;
    }
    let half = total / 2;
    for (let i = 0; i < segs.length; i++) {
      if (half <= segs[i] || i === segs.length - 1) {
        const t = segs[i] === 0 ? 0.5 : half / segs[i];
        return {
          x: pts[i].x + (pts[i + 1].x - pts[i].x) * t,
          y: pts[i].y + (pts[i + 1].y - pts[i].y) * t,
        };
      }
      half -= segs[i];
    }
  }
  const { cp1, cp2 } = getConnectorControlPoints(start, end, startSide, endSide);
  const t = 0.5;
  const mt = 1 - t;
  return {
    x: mt * mt * mt * start.x + 3 * mt * mt * t * cp1.x + 3 * mt * t * t * cp2.x + t * t * t * end.x,
    y: mt * mt * mt * start.y + 3 * mt * mt * t * cp1.y + 3 * mt * t * t * cp2.y + t * t * t * end.y,
  };
}

export function pointToSegmentDistance(p: Point, a: Point, b: Point): number {
  const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  if (l2 === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * (b.x - a.x)), p.y - (a.y + t * (b.y - a.y)));
}

export function hitTestElement(
  el: DiagramElement,
  worldPt: Point,
  elementsMap: Map<string, DiagramElement>,
  tolerance = 8
): boolean {
  if (el.hidden) return false;
  if (el.kind === 'connector') {
    const { start, end, startSide, endSide } = getConnectorEndpoints(el, elementsMap);
    const routing = el.routing || 'curved';
    if (routing === 'straight') {
      return pointToSegmentDistance(worldPt, start, end) <= tolerance;
    }
    if (routing === 'orthogonal') {
      const pts = computeOrthogonalPoints(start, end, startSide, endSide);
      for (let i = 0; i < pts.length - 1; i++) {
        if (pointToSegmentDistance(worldPt, pts[i], pts[i + 1]) <= tolerance) return true;
      }
      return false;
    }
    // Sample cubic bezier
    const { cp1, cp2 } = getConnectorControlPoints(start, end, startSide, endSide);
    let prev = start;
    const steps = 16;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const mt = 1 - t;
      const cur = {
        x: mt * mt * mt * start.x + 3 * mt * mt * t * cp1.x + 3 * mt * t * t * cp2.x + t * t * t * end.x,
        y: mt * mt * mt * start.y + 3 * mt * mt * t * cp1.y + 3 * mt * t * t * cp2.y + t * t * t * end.y,
      };
      if (pointToSegmentDistance(worldPt, prev, cur) <= tolerance) return true;
      prev = cur;
    }
    return false;
  }

  if (el.kind === 'pen' && el.points && el.points.length > 0) {
    for (let i = 0; i < el.points.length - 1; i++) {
      const a = { x: el.x + el.points[i].x, y: el.y + el.points[i].y };
      const b = { x: el.x + el.points[i + 1].x, y: el.y + el.points[i + 1].y };
      if (pointToSegmentDistance(worldPt, a, b) <= Math.max(tolerance, el.containerStyle.strokeWidth + 4)) {
        return true;
      }
    }
    return false;
  }

  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  const local = rotatePoint(worldPt.x, worldPt.y, cx, cy, -el.rotation);

  if (el.kind === 'frame') {
    // Frame is hit on its header strip or border, or inside if empty? Better: header + border + interior
    return (
      local.x >= el.x - 4 &&
      local.x <= el.x + el.width + 4 &&
      local.y >= el.y - 4 &&
      local.y <= el.y + el.height + 4
    );
  }

  if (el.kind === 'ellipse') {
    const rx = el.width / 2;
    const ry = el.height / 2;
    if (rx <= 0 || ry <= 0) return false;
    const norm = ((local.x - cx) / rx) ** 2 + ((local.y - cy) / ry) ** 2;
    return norm <= 1.05;
  }

  if (el.kind === 'diamond') {
    const rx = el.width / 2;
    const ry = el.height / 2;
    if (rx <= 0 || ry <= 0) return false;
    const norm = Math.abs(local.x - cx) / rx + Math.abs(local.y - cy) / ry;
    return norm <= 1.05;
  }

  return (
    local.x >= el.x - 2 &&
    local.x <= el.x + el.width + 2 &&
    local.y >= el.y - 2 &&
    local.y <= el.y + el.height + 2
  );
}

export function pickElementAtPoint(
  elements: DiagramElement[],
  worldPt: Point,
  elementsMap: Map<string, DiagramElement>
): DiagramElement | null {
  // Non-frame elements checked top-to-bottom first, then frames
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (el.kind === 'frame') continue;
    if (hitTestElement(el, worldPt, elementsMap)) return el;
  }
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (el.kind !== 'frame') continue;
    if (hitTestElement(el, worldPt, elementsMap)) return el;
  }
  return null;
}

export function snapValue(val: number, gridSize = 20): number {
  return Math.round(val / gridSize) * gridSize;
}

export function computeSmartGuidesAndSnap(
  movingBounds: Bounds,
  otherElements: DiagramElement[],
  threshold = 6
): {
  dx: number;
  dy: number;
  guides: AlignmentGuide[];
  spacings: SpacingIndicator[];
} {
  let bestDx = 0;
  let bestDistX = threshold + 1;
  let bestDy = 0;
  let bestDistY = threshold + 1;

  const mLeft = movingBounds.x;
  const mCenterX = movingBounds.x + movingBounds.width / 2;
  const mRight = movingBounds.x + movingBounds.width;
  const mTop = movingBounds.y;
  const mCenterY = movingBounds.y + movingBounds.height / 2;
  const mBottom = movingBounds.y + movingBounds.height;

  const candidates = otherElements.filter((e) => !e.hidden && e.kind !== 'connector' && e.kind !== 'pen');

  for (const el of candidates) {
    const b = getElementBounds(el);
    const xRefs = [b.x, b.x + b.width / 2, b.x + b.width];
    const mXs = [mLeft, mCenterX, mRight];
    for (const mx of mXs) {
      for (const tx of xRefs) {
        const d = tx - mx;
        if (Math.abs(d) < Math.abs(bestDistX)) {
          bestDistX = d;
          bestDx = d;
        }
      }
    }

    const yRefs = [b.y, b.y + b.height / 2, b.y + b.height];
    const mYs = [mTop, mCenterY, mBottom];
    for (const my of mYs) {
      for (const ty of yRefs) {
        const d = ty - my;
        if (Math.abs(d) < Math.abs(bestDistY)) {
          bestDistY = d;
          bestDy = d;
        }
      }
    }
  }

  const finalDx = Math.abs(bestDistX) <= threshold ? bestDx : 0;
  const finalDy = Math.abs(bestDistY) <= threshold ? bestDy : 0;

  const snapped: Bounds = {
    x: movingBounds.x + finalDx,
    y: movingBounds.y + finalDy,
    width: movingBounds.width,
    height: movingBounds.height,
  };

  const guides: AlignmentGuide[] = [];
  const sXs = [snapped.x, snapped.x + snapped.width / 2, snapped.x + snapped.width];
  const sYs = [snapped.y, snapped.y + snapped.height / 2, snapped.y + snapped.height];

  for (const el of candidates) {
    const b = getElementBounds(el);
    const xRefs = [b.x, b.x + b.width / 2, b.x + b.width];
    for (const sx of sXs) {
      for (const tx of xRefs) {
        if (Math.abs(sx - tx) < 0.5) {
          guides.push({
            orientation: 'vertical',
            position: tx,
            start: Math.min(snapped.y, b.y) - 16,
            end: Math.max(snapped.y + snapped.height, b.y + b.height) + 16,
          });
        }
      }
    }
    const yRefs = [b.y, b.y + b.height / 2, b.y + b.height];
    for (const sy of sYs) {
      for (const ty of yRefs) {
        if (Math.abs(sy - ty) < 0.5) {
          guides.push({
            orientation: 'horizontal',
            position: ty,
            start: Math.min(snapped.x, b.x) - 16,
            end: Math.max(snapped.x + snapped.width, b.x + b.width) + 16,
          });
        }
      }
    }
  }

  // Detect horizontal & vertical gap indicators with nearest neighbors
  const spacings: SpacingIndicator[] = [];
  const rowNeighbors = candidates
    .filter((el) => {
      const b = getElementBounds(el);
      return !(b.y + b.height < snapped.y || b.y > snapped.y + snapped.height);
    })
    .map((el) => getElementBounds(el));

  const leftNeighbor = rowNeighbors
    .filter((b) => b.x + b.width <= snapped.x)
    .sort((a, b) => b.x + b.width - (a.x + a.width))[0];
  const rightNeighbor = rowNeighbors
    .filter((b) => b.x >= snapped.x + snapped.width)
    .sort((a, b) => a.x - b.x)[0];

  if (leftNeighbor) {
    const dist = Math.round(snapped.x - (leftNeighbor.x + leftNeighbor.width));
    if (dist > 4 && dist < 400) {
      spacings.push({
        orientation: 'horizontal',
        from: leftNeighbor.x + leftNeighbor.width,
        to: snapped.x,
        crossPos: snapped.y + snapped.height / 2,
        distance: dist,
      });
    }
  }
  if (rightNeighbor) {
    const dist = Math.round(rightNeighbor.x - (snapped.x + snapped.width));
    if (dist > 4 && dist < 400) {
      spacings.push({
        orientation: 'horizontal',
        from: snapped.x + snapped.width,
        to: rightNeighbor.x,
        crossPos: snapped.y + snapped.height / 2,
        distance: dist,
      });
    }
  }

  return { dx: finalDx, dy: finalDy, guides, spacings };
}

export function clampViewportToBounds(
  viewport: ViewportState,
  contentBounds: Bounds | null,
  canvasWidth: number,
  canvasHeight: number,
  padding = 480
): ViewportState {
  if (!contentBounds || canvasWidth <= 0 || canvasHeight <= 0) {
    return viewport;
  }
  const zoom = viewport.zoom;
  const worldLeft = contentBounds.x - padding;
  const worldTop = contentBounds.y - padding;
  const worldRight = contentBounds.x + contentBounds.width + padding;
  const worldBottom = contentBounds.y + contentBounds.height + padding;

  // Screen = world * zoom + pan
  // Ensure viewport [0, canvasWidth] overlaps [worldLeft, worldRight] cleanly
  const minPanX = canvasWidth - worldRight * zoom;
  const maxPanX = -worldLeft * zoom;
  const minPanY = canvasHeight - worldBottom * zoom;
  const maxPanY = -worldTop * zoom;

  let panX = viewport.panX;
  let panY = viewport.panY;

  if (minPanX > maxPanX) {
    // Bounded area smaller than viewport: center loosely within bounds
    const center = (minPanX + maxPanX) / 2;
    const slack = (minPanX - maxPanX) / 2 + 120;
    panX = Math.max(center - slack, Math.min(center + slack, panX));
  } else {
    panX = Math.max(minPanX, Math.min(maxPanX, panX));
  }

  if (minPanY > maxPanY) {
    const center = (minPanY + maxPanY) / 2;
    const slack = (minPanY - maxPanY) / 2 + 120;
    panY = Math.max(center - slack, Math.min(center + slack, panY));
  } else {
    panY = Math.max(minPanY, Math.min(maxPanY, panY));
  }

  return { panX, panY, zoom };
}

export function isContentVisible(
  contentBounds: Bounds | null,
  viewport: ViewportState,
  canvasWidth: number,
  canvasHeight: number
): boolean {
  if (!contentBounds) return true;
  const sx1 = contentBounds.x * viewport.zoom + viewport.panX;
  const sy1 = contentBounds.y * viewport.zoom + viewport.panY;
  const sx2 = (contentBounds.x + contentBounds.width) * viewport.zoom + viewport.panX;
  const sy2 = (contentBounds.y + contentBounds.height) * viewport.zoom + viewport.panY;
  return sx2 >= 20 && sx1 <= canvasWidth - 20 && sy2 >= 20 && sy1 <= canvasHeight - 20;
}

export function fitBoundsToViewport(
  bounds: Bounds,
  canvasWidth: number,
  canvasHeight: number,
  padding = 90
): ViewportState {
  const usableW = Math.max(200, canvasWidth - padding * 2);
  const usableH = Math.max(200, canvasHeight - padding * 2);
  const scaleX = usableW / Math.max(40, bounds.width);
  const scaleY = usableH / Math.max(40, bounds.height);
  const zoom = Math.max(0.15, Math.min(1.6, Math.min(scaleX, scaleY)));
  const panX = canvasWidth / 2 - (bounds.x + bounds.width / 2) * zoom;
  const panY = canvasHeight / 2 - (bounds.y + bounds.height / 2) * zoom;
  return { panX, panY, zoom };
}

export function alignElements(
  elements: DiagramElement[],
  mode: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom'
): DiagramElement[] {
  const movable = elements.filter((e) => !e.locked && e.kind !== 'connector');
  if (movable.length < 2) return elements;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const el of movable) {
    minX = Math.min(minX, el.x);
    maxX = Math.max(maxX, el.x + el.width);
    minY = Math.min(minY, el.y);
    maxY = Math.max(maxY, el.y + el.height);
  }
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;

  return elements.map((el) => {
    if (el.locked || el.kind === 'connector') return el;
    switch (mode) {
      case 'left':
        return { ...el, x: minX };
      case 'center':
        return { ...el, x: midX - el.width / 2 };
      case 'right':
        return { ...el, x: maxX - el.width };
      case 'top':
        return { ...el, y: minY };
      case 'middle':
        return { ...el, y: midY - el.height / 2 };
      case 'bottom':
        return { ...el, y: maxY - el.height };
    }
  });
}

export function distributeElements(
  elements: DiagramElement[],
  axis: 'horizontal' | 'vertical'
): DiagramElement[] {
  const movable = elements.filter((e) => !e.locked && e.kind !== 'connector');
  if (movable.length < 3) return elements;

  const sorted = [...movable].sort((a, b) => (axis === 'horizontal' ? a.x - b.x : a.y - b.y));
  const first = sorted[0];
  const last = sorted[sorted.length - 1];

  const totalSpan =
    axis === 'horizontal'
      ? last.x + last.width - first.x
      : last.y + last.height - first.y;
  const sumSizes = sorted.reduce((acc, el) => acc + (axis === 'horizontal' ? el.width : el.height), 0);
  const gap = (totalSpan - sumSizes) / (sorted.length - 1);

  const posMap = new Map<string, number>();
  let cursor = axis === 'horizontal' ? first.x : first.y;
  for (const el of sorted) {
    posMap.set(el.id, cursor);
    cursor += (axis === 'horizontal' ? el.width : el.height) + gap;
  }

  return elements.map((el) => {
    const p = posMap.get(el.id);
    if (p === undefined) return el;
    return axis === 'horizontal' ? { ...el, x: p } : { ...el, y: p };
  });
}

export function tidyGridElements(elements: DiagramElement[]): DiagramElement[] {
  const movable = elements.filter((e) => !e.locked && e.kind !== 'connector');
  if (movable.length < 2) return elements;

  const minX = Math.min(...movable.map((e) => e.x));
  const minY = Math.min(...movable.map((e) => e.y));
  const maxW = Math.max(...movable.map((e) => e.width));
  const maxH = Math.max(...movable.map((e) => e.height));
  const cols = Math.ceil(Math.sqrt(movable.length));
  const gapX = 48;
  const gapY = 48;

  const sorted = [...movable].sort((a, b) => (Math.abs(a.y - b.y) < 40 ? a.x - b.x : a.y - b.y));
  const posMap = new Map<string, { x: number; y: number }>();
  sorted.forEach((el, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    posMap.set(el.id, {
      x: minX + col * (maxW + gapX) + (maxW - el.width) / 2,
      y: minY + row * (maxH + gapY) + (maxH - el.height) / 2,
    });
  });

  return elements.map((el) => {
    const p = posMap.get(el.id);
    return p ? { ...el, x: p.x, y: p.y } : el;
  });
}
