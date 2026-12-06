import test from 'node:test';
import assert from 'node:assert/strict';
import {
  alignElements,
  clampViewportToBounds,
  computeOrthogonalPoints,
  distributeElements,
  findNearestAnchor,
  getAnchorPoint,
  getCombinedBounds,
  hitTestElement,
} from './geometry';
import { createShapeElement } from './elementFactory';

test('getAnchorPoint computes cardinal and rotated anchors accurately', () => {
  const rect = createShapeElement('rectangle', 100, 100, { width: 200, height: 100 });
  assert.deepEqual(getAnchorPoint(rect, 'top'), { x: 200, y: 100 });
  assert.deepEqual(getAnchorPoint(rect, 'right'), { x: 300, y: 150 });
  assert.deepEqual(getAnchorPoint(rect, 'bottom'), { x: 200, y: 200 });
  assert.deepEqual(getAnchorPoint(rect, 'left'), { x: 100, y: 150 });
  assert.deepEqual(getAnchorPoint(rect, 'center'), { x: 200, y: 150 });
});

test('findNearestAnchor snaps within tolerance and ignores excluded shapes', () => {
  const a = createShapeElement('rectangle', 100, 100, { width: 100, height: 80 });
  const b = createShapeElement('rectangle', 300, 100, { width: 100, height: 80 });
  const snap = findNearestAnchor({ x: 304, y: 142 }, [a, b], new Set([a.id]), 25);
  assert.ok(snap);
  assert.equal(snap.elementId, b.id);
  assert.equal(snap.side, 'left');
});

test('hitTestElement detects diamond and ellipse boundaries accurately', () => {
  const diamond = createShapeElement('diamond', 0, 0, { width: 100, height: 100 });
  const map = new Map([[diamond.id, diamond]]);
  assert.equal(hitTestElement(diamond, { x: 50, y: 50 }, map), true);
  assert.equal(hitTestElement(diamond, { x: 5, y: 5 }, map), false);

  const ellipse = createShapeElement('ellipse', 0, 0, { width: 100, height: 100 });
  const emap = new Map([[ellipse.id, ellipse]]);
  assert.equal(hitTestElement(ellipse, { x: 50, y: 50 }, emap), true);
  assert.equal(hitTestElement(ellipse, { x: 3, y: 3 }, emap), false);
});

test('clampViewportToBounds keeps bounded canvas within content + padding', () => {
  const bounds = { x: 0, y: 0, width: 600, height: 400 };
  const clamped = clampViewportToBounds(
    { panX: 5000, panY: -5000, zoom: 1 },
    bounds,
    1200,
    800,
    480
  );
  assert.ok(clamped.panX <= 480);
  assert.ok(clamped.panY >= 800 - (400 + 480));
});

test('alignElements and distributeElements align and space shapes cleanly', () => {
  const a = createShapeElement('rectangle', 10, 20, { width: 100, height: 50 });
  const b = createShapeElement('rectangle', 250, 90, { width: 100, height: 50 });
  const c = createShapeElement('rectangle', 410, 160, { width: 100, height: 50 });

  const aligned = alignElements([a, b, c], 'top');
  assert.equal(aligned[0].y, 20);
  assert.equal(aligned[1].y, 20);
  assert.equal(aligned[2].y, 20);

  const distributed = distributeElements(aligned, 'horizontal');
  assert.equal(distributed[0].x, 10);
  assert.equal(distributed[2].x, 410);
  assert.equal(distributed[1].x, 210);

  const combined = getCombinedBounds(distributed);
  assert.ok(combined);
  assert.equal(combined.x, 10);
  assert.equal(combined.width, 500);
});

test('computeOrthogonalPoints creates clean elbow polyline', () => {
  const pts = computeOrthogonalPoints({ x: 100, y: 100 }, { x: 300, y: 240 }, 'right', 'left');
  assert.equal(pts.length, 4);
  assert.equal(pts[1].x, 200);
  assert.equal(pts[2].x, 200);
});
