import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fitRichParagraphsToBox,
  layoutRichParagraphs,
  paragraphsToHtml,
  paragraphsToPlainText,
  plainTextToParagraphs,
} from './richText';
import { createDefaultTextStyle, createShapeElement } from './elementFactory';
import { normalizeColorHex, resolveAdaptiveFill, resolveAdaptiveTextColor } from './palettes';

test('plainTextToParagraphs parses bullet and numbered lists', () => {
  const paras = plainTextToParagraphs('Heading\n- First item\n1. Ordered step');
  assert.equal(paras.length, 3);
  assert.equal(paras[0].listType, 'none');
  assert.equal(paras[1].listType, 'bullet');
  assert.equal(paras[1].spans[0].text, 'First item');
  assert.equal(paras[2].listType, 'number');
  assert.equal(paras[2].spans[0].text, 'Ordered step');
  assert.equal(paragraphsToPlainText(paras), 'Heading\nFirst item\nOrdered step');
});

test('layoutRichParagraphs wraps long text within container width', () => {
  const paras = [
    {
      listType: 'none' as const,
      spans: [
        { text: 'Primary ', bold: true, color: '#0F766E' },
        { text: 'distributed architecture overview node with long subtitle text' },
      ],
    },
  ];
  const style = createDefaultTextStyle({ fontSize: 14 });
  const layout = layoutRichParagraphs(paras, style, 130);
  assert.ok(layout.lines.length >= 2);
  for (const line of layout.lines) {
    assert.ok(line.totalWidth <= 145);
  }
});

test('fitRichParagraphsToBox preserves fontSize in roomy boxes and scales down in shrunk boxes', () => {
  const paras = plainTextToParagraphs('Core Order Service');
  const style = createDefaultTextStyle({ fontSize: 16 });

  const roomy = fitRichParagraphsToBox(paras, style, 220, 90);
  assert.equal(roomy.fittedFontSize, 16);
  assert.ok(roomy.totalHeight <= 90.5);

  const shrunk = fitRichParagraphsToBox(paras, style, 56, 30);
  assert.ok(shrunk.fittedFontSize < 16);
  assert.ok(shrunk.fittedFontSize >= 5.5);
  assert.ok(shrunk.totalHeight <= 30.5);
  for (const line of shrunk.lines) {
    assert.ok(line.totalWidth <= 57);
  }
});

test('paragraphsToHtml serializes mixed bold, color, code, and lists', () => {
  const html = paragraphsToHtml([
    {
      listType: 'none',
      spans: [
        { text: 'Title', bold: true, color: '#0F766E' },
        { text: ' ' },
        { text: 'v2', code: true },
      ],
    },
    { listType: 'bullet', spans: [{ text: 'Item A' }] },
  ]);
  assert.match(html, /<strong>Title<\/strong>/);
  assert.match(html, /<code>v2<\/code>/);
  assert.match(html, /<ul><li>Item A<\/li><\/ul>/);
});

test('elementFactory ensures text styles are strictly isolated per shape', () => {
  const boxA = createShapeElement('rectangle', 0, 0, { label: 'Box A' });
  const boxB = createShapeElement('rectangle', 200, 0, { label: 'Box B' });
  boxA.textStyle.textColor = '#E11D48';
  boxA.paragraphs[0].spans[0].bold = true;
  assert.equal(boxB.textStyle.textColor, '#0F172A');
  assert.equal(boxB.paragraphs[0].spans[0].bold, undefined);
});

test('resolveAdaptiveTextColor maintains high contrast for rgb() and dark mode fills', () => {
  const darkAdaptedTealFill = resolveAdaptiveFill('#CCFBF1', 'solid', true);
  assert.equal(darkAdaptedTealFill, 'rgb(51, 63, 70)');
  // Previously rgb(19, 78, 74) fell back to luminance 0.5 and failed to adapt to #F8FAFC
  assert.equal(resolveAdaptiveTextColor('rgb(19, 78, 74)', darkAdaptedTealFill, true), '#F8FAFC');
  assert.equal(resolveAdaptiveTextColor('#134E4A', darkAdaptedTealFill, true), '#F8FAFC');
  assert.equal(normalizeColorHex('rgb(19, 78, 74)'), '#134e4a');
});
