import { FontFamilyChoice, RichParagraph, RichSpan, TextStyle } from '../types/diagram';

export function paragraphsToPlainText(paragraphs: RichParagraph[]): string {
  return paragraphs
    .map((p) => p.spans.map((s) => s.text).join(''))
    .join('\n');
}

export function plainTextToParagraphs(text: string): RichParagraph[] {
  const lines = text.split('\n');
  return lines.map((line) => {
    if (line.startsWith('- ') || line.startsWith('• ')) {
      return {
        listType: 'bullet',
        spans: [{ text: line.slice(2) }],
      };
    }
    const numMatch = line.match(/^\d+\.\s+(.*)$/);
    if (numMatch) {
      return {
        listType: 'number',
        spans: [{ text: numMatch[1] }],
      };
    }
    return {
      listType: 'none',
      spans: [{ text: line }],
    };
  });
}

export function getCanvasFontString(
  fontFamily: FontFamilyChoice,
  fontSize: number,
  bold?: boolean,
  italic?: boolean,
  code?: boolean
): string {
  const weight = bold ? '700' : '400';
  const style = italic ? 'italic' : 'normal';
  const size = code ? Math.max(10, Math.round(fontSize * 0.88)) : fontSize;
  const family = code
    ? '"JetBrains Mono", monospace'
    : fontFamily === 'mono'
      ? '"JetBrains Mono", monospace'
      : fontFamily === 'hand'
        ? '"Caveat", cursive'
        : '"Plus Jakarta Sans", sans-serif';
  return `${style} ${weight} ${size}px ${family}`;
}

export interface WrappedRun {
  text: string;
  width: number;
  span: RichSpan;
}

export interface WrappedLine {
  runs: WrappedRun[];
  totalWidth: number;
  lineHeight: number;
  prefix?: string;
  prefixWidth: number;
}

export type TextMeasureFn = (text: string, font: string) => number;

const fallbackMeasure: TextMeasureFn = (text, font) => {
  const sizeMatch = font.match(/(\d+)px/);
  const px = sizeMatch ? Number(sizeMatch[1]) : 14;
  return text.length * px * 0.56;
};

export function layoutRichParagraphs(
  paragraphs: RichParagraph[],
  textStyle: TextStyle,
  maxWidth: number,
  measureText: TextMeasureFn = fallbackMeasure
): { lines: WrappedLine[]; totalHeight: number } {
  const safeWidth = Math.max(24, maxWidth);
  const lineHeight = Math.round(textStyle.fontSize * 1.38);
  const lines: WrappedLine[] = [];
  let numberCounter = 0;

  for (const para of paragraphs) {
    if (para.listType === 'number') {
      numberCounter += 1;
    } else {
      numberCounter = 0;
    }

    const prefix =
      para.listType === 'bullet'
        ? '• '
        : para.listType === 'number'
          ? `${numberCounter}. `
          : '';
    const prefixFont = getCanvasFontString(
      textStyle.fontFamily,
      textStyle.fontSize,
      textStyle.bold,
      false,
      false
    );
    const prefixWidth = prefix ? measureText(prefix, prefixFont) : 0;

    // Flatten spans into word/whitespace tokens so wrapping preserves inline formatting
    const tokens: { text: string; span: RichSpan }[] = [];
    for (const span of para.spans) {
      if (!span.text) continue;
      const parts = span.text.split(/(\s+)/);
      for (const part of parts) {
        if (part.length > 0) {
          tokens.push({ text: part, span });
        }
      }
    }

    if (tokens.length === 0) {
      lines.push({
        runs: [],
        totalWidth: prefixWidth,
        lineHeight,
        prefix: prefix || undefined,
        prefixWidth,
      });
      continue;
    }

    let currentRuns: WrappedRun[] = [];
    let currentWidth = prefixWidth;
    let isFirstLineOfPara = true;

    const pushLine = () => {
      lines.push({
        runs: currentRuns,
        totalWidth: currentWidth,
        lineHeight,
        prefix: isFirstLineOfPara && prefix ? prefix : undefined,
        prefixWidth: isFirstLineOfPara ? prefixWidth : 0,
      });
      isFirstLineOfPara = false;
      currentRuns = [];
      currentWidth = isFirstLineOfPara ? prefixWidth : prefix ? prefixWidth : 0;
    };

    for (const token of tokens) {
      const effectiveBold = token.span.bold ?? textStyle.bold;
      const effectiveItalic = token.span.italic ?? textStyle.italic;
      const font = getCanvasFontString(
        textStyle.fontFamily,
        textStyle.fontSize,
        effectiveBold,
        effectiveItalic,
        token.span.code
      );
      const tokenWidth = measureText(token.text, font) + (token.span.code ? 8 : 0);

      // Avoid leading whitespace at start of wrapped line
      if (currentRuns.length === 0 && !isFirstLineOfPara && /^\s+$/.test(token.text)) {
        continue;
      }

      if (currentRuns.length > 0 && currentWidth + tokenWidth > safeWidth) {
        pushLine();
        if (/^\s+$/.test(token.text)) {
          continue;
        }
      }

      // If single word exceeds safeWidth, split character by character
      if (currentRuns.length === 0 && tokenWidth > safeWidth && !/^\s+$/.test(token.text)) {
        let chunk = '';
        for (const ch of token.text) {
          const next = chunk + ch;
          const w = measureText(next, font);
          if (chunk && currentWidth + w > safeWidth) {
            const cw = measureText(chunk, font);
            currentRuns.push({ text: chunk, width: cw, span: token.span });
            currentWidth += cw;
            pushLine();
            chunk = ch;
          } else {
            chunk = next;
          }
        }
        if (chunk) {
          const cw = measureText(chunk, font) + (token.span.code ? 8 : 0);
          currentRuns.push({ text: chunk, width: cw, span: token.span });
          currentWidth += cw;
        }
        continue;
      }

      currentRuns.push({ text: token.text, width: tokenWidth, span: token.span });
      currentWidth += tokenWidth;
    }

    if (currentRuns.length > 0 || isFirstLineOfPara) {
      pushLine();
    }
  }

  return {
    lines,
    totalHeight: Math.max(lineHeight, lines.length * lineHeight),
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function paragraphsToHtml(paragraphs: RichParagraph[]): string {
  if (paragraphs.length === 0) return '<div><br></div>';
  const out: string[] = [];
  let i = 0;

  while (i < paragraphs.length) {
    const p = paragraphs[i];
    if (p.listType === 'bullet' || p.listType === 'number') {
      const tag = p.listType === 'bullet' ? 'ul' : 'ol';
      const items: string[] = [];
      while (i < paragraphs.length && paragraphs[i].listType === p.listType) {
        items.push(`<li>${spansToHtml(paragraphs[i].spans) || '<br>'}</li>`);
        i++;
      }
      out.push(`<${tag}>${items.join('')}</${tag}>`);
    } else {
      out.push(`<div>${spansToHtml(p.spans) || '<br>'}</div>`);
      i++;
    }
  }
  return out.join('');
}

function spansToHtml(spans: RichSpan[]): string {
  return spans
    .map((s) => {
      let html = escapeHtml(s.text);
      if (!html) return '';
      if (s.code) {
        html = `<code>${html}</code>`;
      }
      if (s.bold) html = `<strong>${html}</strong>`;
      if (s.italic) html = `<em>${html}</em>`;
      if (s.underline) html = `<u>${html}</u>`;
      if (s.strikethrough) html = `<s>${html}</s>`;
      const styles: string[] = [];
      if (s.color) styles.push(`color:${s.color}`);
      if (s.highlight && s.highlight !== 'transparent') styles.push(`background-color:${s.highlight}`);
      if (styles.length > 0) {
        html = `<span style="${styles.join(';')}">${html}</span>`;
      }
      return html;
    })
    .join('');
}

/**
 * Parses sanitized DOM from contentEditable back into RichParagraph[].
 * Runs in browser DOM; falls back gracefully if DOMParser isn't available.
 */
export function htmlToParagraphs(html: string): RichParagraph[] {
  if (typeof DOMParser === 'undefined') {
    const stripped = html.replace(/<[^>]+>/g, '');
    return plainTextToParagraphs(stripped);
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${html}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return [{ listType: 'none', spans: [{ text: '' }] }];

  const paragraphs: RichParagraph[] = [];

  const extractSpans = (node: Node, inherited: Partial<RichSpan>): RichSpan[] => {
    if (node.nodeType === 3) {
      const text = node.textContent || '';
      if (!text) return [];
      return [{ text, ...inherited }];
    }
    if (node.nodeType !== 1) return [];
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    if (tag === 'br') return [];

    const next: Partial<RichSpan> = { ...inherited };
    if (tag === 'b' || tag === 'strong') next.bold = true;
    if (tag === 'i' || tag === 'em') next.italic = true;
    if (tag === 'u') next.underline = true;
    if (tag === 's' || tag === 'strike' || tag === 'del') next.strikethrough = true;
    if (tag === 'code') next.code = true;

    const styleAttr = el.getAttribute('style') || '';
    if (el.style?.fontWeight === 'bold' || Number(el.style?.fontWeight) >= 600) next.bold = true;
    if (el.style?.fontStyle === 'italic') next.italic = true;
    if (el.style?.textDecoration?.includes('underline')) next.underline = true;
    if (el.style?.textDecoration?.includes('line-through')) next.strikethrough = true;
    if (el.style?.color) next.color = el.style.color;
    else {
      const colorMatch = styleAttr.match(/(?:^|;)\s*color\s*:\s*([^;]+)/i);
      if (colorMatch) next.color = colorMatch[1].trim();
    }
    if (el.style?.backgroundColor) next.highlight = el.style.backgroundColor;
    else {
      const bgMatch = styleAttr.match(/background-color\s*:\s*([^;]+)/i);
      if (bgMatch) next.highlight = bgMatch[1].trim();
    }
    if (tag === 'font' && el.getAttribute('color')) {
      next.color = el.getAttribute('color') || undefined;
    }

    const result: RichSpan[] = [];
    for (const child of Array.from(el.childNodes)) {
      result.push(...extractSpans(child, next));
    }
    return result;
  };

  const mergeAdjacentSpans = (spans: RichSpan[]): RichSpan[] => {
    const merged: RichSpan[] = [];
    for (const s of spans) {
      if (!s.text) continue;
      const prev = merged[merged.length - 1];
      if (
        prev &&
        !!prev.bold === !!s.bold &&
        !!prev.italic === !!s.italic &&
        !!prev.underline === !!s.underline &&
        !!prev.strikethrough === !!s.strikethrough &&
        !!prev.code === !!s.code &&
        prev.color === s.color &&
        prev.highlight === s.highlight
      ) {
        prev.text += s.text;
      } else {
        merged.push({ ...s });
      }
    }
    return merged.length > 0 ? merged : [{ text: '' }];
  };

  let inlineBuf: RichSpan[] = [];
  const flushInline = () => {
    if (inlineBuf.length > 0) {
      paragraphs.push({ listType: 'none', spans: mergeAdjacentSpans(inlineBuf) });
      inlineBuf = [];
    }
  };

  for (const child of Array.from(root.childNodes)) {
    if (child.nodeType === 3) {
      const text = child.textContent || '';
      if (text) inlineBuf.push({ text });
      continue;
    }
    if (child.nodeType !== 1) continue;
    const el = child as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === 'ul' || tag === 'ol') {
      flushInline();
      const listType = tag === 'ul' ? 'bullet' : 'number';
      for (const li of Array.from(el.children)) {
        if (li.tagName.toLowerCase() === 'li') {
          paragraphs.push({ listType, spans: mergeAdjacentSpans(extractSpans(li, {})) });
        }
      }
    } else if (tag === 'div' || tag === 'p' || tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'li') {
      flushInline();
      paragraphs.push({ listType: 'none', spans: mergeAdjacentSpans(extractSpans(el, {})) });
    } else if (tag === 'br') {
      flushInline();
      paragraphs.push({ listType: 'none', spans: [{ text: '' }] });
    } else {
      inlineBuf.push(...extractSpans(el, {}));
    }
  }
  flushInline();

  return paragraphs.length > 0 ? paragraphs : [{ listType: 'none', spans: [{ text: '' }] }];
}
