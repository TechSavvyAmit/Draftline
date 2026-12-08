import test from 'node:test';
import assert from 'node:assert/strict';
import { createShapeElement } from './elementFactory';
import { parseImportedJson } from './exporters';

test('parseImportedJson opens saved scene data and drops dangling connector bindings', () => {
  const shape = createShapeElement('rectangle', 80, 60);
  const connector = createShapeElement('connector', 200, 80);
  connector.points = [{ x: 250, y: 100 }, { x: 320, y: 100 }];
  connector.startBinding = { elementId: shape.id, side: 'right', position: 0.3 };
  connector.endBinding = { elementId: 'missing-shape', side: 'left' };

  const result = parseImportedJson(
    JSON.stringify({ app: 'Drafltine', version: 1, boardName: 'Saved flow', elements: [shape, connector] })
  );
  assert.equal(result.boardName, 'Saved flow');
  assert.equal(result.elements.length, 2);
  assert.equal(result.elements[1].startBinding?.elementId, shape.id);
  assert.equal(result.elements[1].startBinding?.position, 0.3);
  assert.equal(result.elements[1].endBinding, null);
});

test('parseImportedJson rejects malformed and duplicate-id scenes', () => {
  assert.throws(() => parseImportedJson('{"elements":[{"id":"bad"}]}'), /Invalid element/);

  const shape = createShapeElement('rectangle', 0, 0);
  assert.throws(
    () => parseImportedJson(JSON.stringify([shape, { ...shape }])),
    /Duplicate element ID/
  );
});

test('parseImportedJson accepts element arrays and normalizes invalid optional styles', () => {
  const shape = createShapeElement('rectangle', 0, 0);
  const legacyScene = JSON.stringify([
    {
      ...shape,
      containerStyle: { fillColor: 42, strokeWidth: 'wide' },
      textStyle: { fontSize: -5 },
      paragraphs: [{ listType: 'invalid', spans: [{ text: 'Label', bold: 'yes' }] }],
    },
  ]);
  const result = parseImportedJson(legacyScene);

  assert.equal(result.elements[0].containerStyle.fillColor, '#FFFFFF');
  assert.equal(result.elements[0].containerStyle.strokeWidth, 2);
  assert.equal(result.elements[0].textStyle.fontSize, 14);
  assert.equal(result.elements[0].paragraphs[0].listType, 'none');
  assert.equal(result.elements[0].paragraphs[0].spans[0].bold, undefined);
});
