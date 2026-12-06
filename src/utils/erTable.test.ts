import test from 'node:test';
import assert from 'node:assert/strict';
import { createShapeElement } from './elementFactory';
import {
  addERColumnToElement,
  computeERTableSize,
  cycleKeyBadge,
  deleteERColumnFromElement,
  ER_FOOTER_PAD,
  ER_HEADER_HEIGHT,
  ER_ROW_HEIGHT,
  hitTestERTableRegion,
  moveERColumnInElement,
  updateERColumnInElement,
} from './erTable';

test('computeERTableSize calculates height from row count and expands width for long fields', () => {
  const cols = [
    { id: 'c1', name: 'id', type: 'uuid', key: 'PK' as const },
    { id: 'c2', name: 'customer_account_reference_identifier', type: 'varchar(255)', key: 'FK' as const, constraint: 'NOT NULL' },
  ];
  const size = computeERTableSize(215, cols, 'orders');
  assert.equal(size.height, ER_HEADER_HEIGHT + 2 * ER_ROW_HEIGHT + ER_FOOTER_PAD);
  assert.ok(size.width > 215);
});

test('hitTestERTableRegion detects header, key, name, constraint, and type cells including rotation', () => {
  const table = createShapeElement('er_table', 100, 100, {
    width: 240,
    height: 156,
    tableTitle: 'orders',
    columns: [
      { id: 'c1', name: 'id', type: 'uuid', key: 'PK' },
      { id: 'c2', name: 'status', type: 'varchar', key: '', constraint: 'NOT NULL' },
    ],
  });

  assert.deepEqual(hitTestERTableRegion(table, { x: 180, y: 115 }), { kind: 'header' });
  assert.deepEqual(hitTestERTableRegion(table, { x: 118, y: 148 }), {
    kind: 'row',
    rowIndex: 0,
    cell: 'key',
  });
  assert.deepEqual(hitTestERTableRegion(table, { x: 170, y: 148 }), {
    kind: 'row',
    rowIndex: 0,
    cell: 'name',
  });
  assert.deepEqual(hitTestERTableRegion(table, { x: 240, y: 176 }), {
    kind: 'row',
    rowIndex: 1,
    cell: 'constraint',
  });
  assert.deepEqual(hitTestERTableRegion(table, { x: 320, y: 176 }), {
    kind: 'row',
    rowIndex: 1,
    cell: 'type',
  });
  assert.equal(hitTestERTableRegion(table, { x: 20, y: 20 }), null);

  // Rotated 90 deg around center (220, 178): local top-center (220, 115) rotates to (283, 178)
  const rotated = { ...table, rotation: 90 };
  assert.deepEqual(hitTestERTableRegion(rotated, { x: 283, y: 178 }), { kind: 'header' });
});

test('ER column CRUD and reordering auto-adjust height and preserve data', () => {
  let table = createShapeElement('er_table', 0, 0, {
    width: 220,
    height: 128,
    tableTitle: 'orders',
    columns: [
      { id: '1', name: 'id', type: 'uuid', key: 'PK' },
      { id: '2', name: 'user_id', type: 'uuid', key: 'FK' },
    ],
  });

  assert.equal(cycleKeyBadge(''), 'PK');
  assert.equal(cycleKeyBadge('PK'), 'FK');
  assert.equal(cycleKeyBadge('FK'), '');

  const added = addERColumnToElement(table, { name: 'total_cents', type: 'int4', constraint: 'NOT NULL' });
  table = added.element;
  assert.equal(added.newIndex, 2);
  assert.equal(table.columns?.length, 3);
  assert.equal(table.height, ER_HEADER_HEIGHT + 3 * ER_ROW_HEIGHT + ER_FOOTER_PAD);

  table = updateERColumnInElement(table, 1, { key: '', name: 'buyer_id', constraint: 'UNIQUE' });
  assert.equal(table.columns?.[1].name, 'buyer_id');
  assert.equal(table.columns?.[1].key, '');
  assert.equal(table.columns?.[1].constraint, 'UNIQUE');

  table = moveERColumnInElement(table, 2, -1);
  assert.equal(table.columns?.[1].name, 'total_cents');
  assert.equal(table.columns?.[2].name, 'buyer_id');

  table = deleteERColumnFromElement(table, 0);
  assert.equal(table.columns?.length, 2);
  assert.equal(table.height, ER_HEADER_HEIGHT + 2 * ER_ROW_HEIGHT + ER_FOOTER_PAD);
});
