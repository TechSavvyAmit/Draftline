import React, { useEffect, useRef, useState } from 'react';
import {
  Bold,
  Check,
  Code2,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Strikethrough,
  Trash2,
  Underline,
} from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import {
  applyERColumnsUpdate,
  cycleKeyBadge,
  deleteERColumnFromElement,
  ER_HEADER_HEIGHT,
  ER_ROW_HEIGHT,
  updateERColumnInElement,
} from '../utils/erTable';
import { getConnectorMidpoint } from '../utils/geometry';
import { normalizeColorHex, resolveAdaptiveFill, resolveAdaptiveTextColor } from '../utils/palettes';
import {
  htmlToParagraphs,
  layoutRichParagraphs,
  paragraphsToHtml,
  paragraphsToPlainText,
} from '../utils/richText';

export const InlineRichTextEditor: React.FC = () => {
  const { activeBoard, editingId, setEditingId, erEditTarget, updateElementById, isDark } = useStudio();
  const editorRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const typeInputRef = useRef<HTMLInputElement>(null);
  const constraintInputRef = useRef<HTMLInputElement>(null);
  const [connectorDraft, setConnectorDraft] = useState('');
  const [tableTitleDraft, setTableTitleDraft] = useState('');
  const [rowKeyDraft, setRowKeyDraft] = useState<'PK' | 'FK' | ''>('');
  const [rowNameDraft, setRowNameDraft] = useState('');
  const [rowTypeDraft, setRowTypeDraft] = useState('');
  const [rowConstraintDraft, setRowConstraintDraft] = useState('');

  const el = activeBoard.elements.find((e) => e.id === editingId) || null;
  const elementsMap = new Map(activeBoard.elements.map((e) => [e.id, e]));

  useEffect(() => {
    if (!el) return;
    if (el.kind === 'connector') {
      setConnectorDraft(paragraphsToPlainText(el.paragraphs));
    } else if (el.kind === 'er_table') {
      if (erEditTarget?.kind === 'row') {
        const col = (el.columns || [])[erEditTarget.rowIndex];
        if (col) {
          setRowKeyDraft(col.key || '');
          setRowNameDraft(col.name || '');
          setRowTypeDraft(col.type || '');
          setRowConstraintDraft(col.constraint || '');
          setTimeout(() => {
            if (erEditTarget.cell === 'type') {
              typeInputRef.current?.focus();
              typeInputRef.current?.select();
            } else if (erEditTarget.cell === 'constraint') {
              constraintInputRef.current?.focus();
              constraintInputRef.current?.select();
            } else {
              nameInputRef.current?.focus();
              nameInputRef.current?.select();
            }
          }, 10);
        }
      } else {
        setTableTitleDraft(el.tableTitle || el.name);
      }
    } else if (editorRef.current) {
      editorRef.current.innerHTML = paragraphsToHtml(el.paragraphs);
      editorRef.current.focus();
      // Place caret at end
      const sel = window.getSelection();
      if (sel) {
        const range = document.createRange();
        range.selectNodeContents(editorRef.current);
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }
  }, [editingId, erEditTarget]);

  if (!el) return null;

  const vp = activeBoard.viewport;

  // Connector inline pill editor
  if (el.kind === 'connector') {
    const mid = getConnectorMidpoint(el, elementsMap);
    const sx = mid.x * vp.zoom + vp.panX;
    const sy = mid.y * vp.zoom + vp.panY;

    const commitConnector = () => {
      updateElementById(el.id, (item) => ({
        ...item,
        name: connectorDraft.trim() || 'Connector',
        paragraphs: [{ listType: 'none', spans: [{ text: connectorDraft.trim(), bold: true }] }],
      }));
      setEditingId(null);
    };

    return (
      <div
        style={{ left: `${sx}px`, top: `${sy}px` }}
        className="absolute z-30 -translate-x-1/2 -translate-y-1/2"
      >
        <input
          autoFocus
          aria-label="Connector label"
          placeholder="Label (e.g. HTTPS, Yes)..."
          value={connectorDraft}
          onChange={(e) => setConnectorDraft(e.target.value)}
          onBlur={commitConnector}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitConnector();
            if (e.key === 'Escape') setEditingId(null);
          }}
          className="w-44 rounded-full border-2 border-teal-600 bg-white px-3 py-1 text-center text-xs font-semibold text-slate-900 shadow-md outline-none dark:bg-[#161B26] dark:text-slate-100"
        />
      </div>
    );
  }

  // ER Table inline editing (Header title OR specific Row/Cell)
  if (el.kind === 'er_table') {
    const sx = el.x * vp.zoom + vp.panX;
    const sy = el.y * vp.zoom + vp.panY;

    if (erEditTarget?.kind === 'row') {
      const rowIdx = erEditTarget.rowIndex;
      const rowY = sy + (ER_HEADER_HEIGHT + rowIdx * ER_ROW_HEIGHT) * vp.zoom;
      const commitRow = (closeAfter = true) => {
        updateElementById(el.id, (item) =>
          updateERColumnInElement(item, rowIdx, {
            key: rowKeyDraft,
            name: rowNameDraft.trim() || 'field',
            type: rowTypeDraft.trim() || 'text',
            constraint: rowConstraintDraft.trim(),
          })
        );
        if (closeAfter) setEditingId(null);
      };

      const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commitRow(true);
        } else if (e.key === 'Escape') {
          e.stopPropagation();
          setEditingId(null);
        }
      };

      return (
        <div
          data-er-row-editor="true"
          onMouseDown={(e) => e.stopPropagation()}
          onBlur={(e) => {
            const next = e.relatedTarget as HTMLElement | null;
            if (next && next.closest('[data-er-row-editor="true"]')) return;
            commitRow(true);
          }}
          style={{
            left: `${sx}px`,
            top: `${rowY - 4}px`,
            minWidth: `${Math.max(330, el.width * vp.zoom)}px`,
          }}
          className="absolute z-40 flex items-center gap-1 rounded-lg border-2 border-teal-600 bg-white px-1.5 py-1 shadow-lg dark:bg-[#161B26]"
        >
          <button
            type="button"
            aria-label="Toggle row key badge"
            title="Cycle Key Badge (None / PK / FK)"
            onClick={() => setRowKeyDraft((k) => cycleKeyBadge(k))}
            className={`font-mono-tech w-10 shrink-0 rounded px-1.5 py-1 text-[10px] font-bold transition-colors ${
              rowKeyDraft === 'PK'
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                : rowKeyDraft === 'FK'
                  ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
            }`}
          >
            {rowKeyDraft || 'None'}
          </button>
          <input
            ref={nameInputRef}
            type="text"
            aria-label="Inline field name"
            placeholder="field_name"
            value={rowNameDraft}
            onChange={(e) => setRowNameDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            className="font-mono-tech min-w-0 flex-1 rounded border border-slate-200 bg-transparent px-1.5 py-0.5 text-xs font-medium text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:text-slate-100"
          />
          <input
            ref={typeInputRef}
            type="text"
            aria-label="Inline field type"
            placeholder="type"
            value={rowTypeDraft}
            onChange={(e) => setRowTypeDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            className="font-mono-tech w-20 rounded border border-slate-200 bg-transparent px-1.5 py-0.5 text-xs text-slate-700 outline-none focus:border-teal-600 dark:border-slate-700 dark:text-slate-300"
          />
          <input
            ref={constraintInputRef}
            type="text"
            aria-label="Inline field constraint"
            placeholder="constraint"
            value={rowConstraintDraft}
            onChange={(e) => setRowConstraintDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            className="font-mono-tech w-22 rounded border border-slate-200 bg-transparent px-1.5 py-0.5 text-[11px] text-slate-600 outline-none focus:border-teal-600 dark:border-slate-700 dark:text-slate-300"
          />
          <button
            type="button"
            aria-label="Delete inline field"
            title="Delete row"
            onClick={() => {
              updateElementById(el.id, (item) => deleteERColumnFromElement(item, rowIdx));
              setEditingId(null);
            }}
            className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Save row changes"
            onClick={() => commitRow(true)}
            className="rounded bg-teal-700 p-1 text-white hover:bg-teal-800"
          >
            <Check className="h-3.5 w-3.5" />
          </button>
        </div>
      );
    }

    const commitTitle = () => {
      updateElementById(el.id, (item) =>
        applyERColumnsUpdate(item, item.columns || [], tableTitleDraft.trim() || 'table')
      );
      setEditingId(null);
    };
    return (
      <div
        style={{
          left: `${sx}px`,
          top: `${sy}px`,
          width: `${Math.max(190, el.width * vp.zoom)}px`,
        }}
        className="absolute z-30"
      >
        <input
          autoFocus
          aria-label="ER Table title"
          value={tableTitleDraft}
          onChange={(e) => setTableTitleDraft(e.target.value)}
          onBlur={commitTitle}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitTitle();
            if (e.key === 'Escape') setEditingId(null);
          }}
          className="font-mono-tech h-9 w-full rounded-t-lg border-2 border-amber-500 bg-teal-800 px-3 text-xs font-bold text-white shadow-md outline-none"
        />
      </div>
    );
  }

  // Rich Text Shape Editor (strictly isolated to `el.id`)
  const screenX = el.x * vp.zoom + vp.panX;
  const screenY = el.y * vp.zoom + vp.panY;
  const screenW = el.width * vp.zoom;
  const screenH = el.height * vp.zoom;

  const effectiveFill = resolveAdaptiveFill(
    el.containerStyle.fillColor,
    el.containerStyle.fillStyle,
    isDark
  );
  const textColor = resolveAdaptiveTextColor(el.textStyle.textColor, effectiveFill, isDark);

  const commitRichText = (closeAfter: boolean) => {
    if (!editorRef.current) return;
    const html = editorRef.current.innerHTML;
    const baseHex = normalizeColorHex(textColor);
    const rawParagraphs = htmlToParagraphs(html);
    const paragraphs = rawParagraphs.map((p) => ({
      ...p,
      spans: p.spans.map((s) => {
        if (!s.color) return s;
        const normalized = normalizeColorHex(s.color);
        if (normalized === baseHex) {
          const { color: _omit, ...rest } = s;
          return rest;
        }
        return { ...s, color: normalized };
      }),
    }));

    updateElementById(
      el.id,
      (item) => {
        let nextHeight = item.height;
        if (item.textStyle.autoGrow && item.kind !== 'frame') {
          const { totalHeight } = layoutRichParagraphs(
            paragraphs,
            item.textStyle,
            Math.max(24, item.width - 28)
          );
          const needed = totalHeight + 28;
          if (needed > item.height) {
            nextHeight = Math.ceil(needed);
          }
        }
        return {
          ...item,
          paragraphs,
          height: nextHeight,
        };
      },
      closeAfter
    );

    if (closeAfter) {
      setEditingId(null);
    }
  };

  const execFormat = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    commitRichText(false);
  };

  const toggleInlineCode = () => {
    editorRef.current?.focus();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    const parentCode =
      range.commonAncestorContainer.nodeType === 1
        ? (range.commonAncestorContainer as HTMLElement).closest('code')
        : range.commonAncestorContainer.parentElement?.closest('code');
    if (parentCode) {
      const textNode = document.createTextNode(parentCode.textContent || '');
      parentCode.replaceWith(textNode);
    } else if (!range.collapsed) {
      const code = document.createElement('code');
      code.style.fontFamily = '"JetBrains Mono", monospace';
      code.style.backgroundColor = isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.08)';
      code.style.padding = '1px 4px';
      code.style.borderRadius = '4px';
      code.appendChild(range.extractContents());
      range.insertNode(code);
    }
    commitRichText(false);
  };

  const fontClass =
    el.textStyle.fontFamily === 'mono'
      ? 'font-mono-tech'
      : el.textStyle.fontFamily === 'hand'
        ? 'font-hand'
        : '';

  return (
    <>
      {/* Floating Rich-Text Formatting Bar right above focused shape */}
      <div
        role="toolbar"
        aria-label="Rich text formatting"
        onMouseDown={(e) => e.preventDefault()}
        style={{
          left: `${Math.max(220, Math.min(window.innerWidth - 360, screenX + screenW / 2))}px`,
          top: `${Math.max(10, screenY - 46)}px`,
        }}
        className="absolute z-40 flex -translate-x-1/2 items-center gap-0.5 rounded-xl border border-slate-200 bg-white/96 px-2 py-1 shadow-lg backdrop-blur-md dark:border-slate-700 dark:bg-[#161B26]/96"
      >
        <button type="button" onClick={() => execFormat('bold')} aria-label="Format Bold" title="Bold" className="rounded p-1.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800">
          <Bold className="h-3.5 w-3.5" />
        </button>
        <button type="button" onClick={() => execFormat('italic')} aria-label="Format Italic" title="Italic" className="rounded p-1.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800">
          <Italic className="h-3.5 w-3.5" />
        </button>
        <button type="button" onClick={() => execFormat('underline')} aria-label="Format Underline" title="Underline" className="rounded p-1.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800">
          <Underline className="h-3.5 w-3.5" />
        </button>
        <button type="button" onClick={() => execFormat('strikeThrough')} aria-label="Format Strikethrough" title="Strikethrough" className="rounded p-1.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800">
          <Strikethrough className="h-3.5 w-3.5" />
        </button>
        <button type="button" onClick={toggleInlineCode} aria-label="Format Inline Code" title="Inline Code" className="rounded p-1.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800">
          <Code2 className="h-3.5 w-3.5" />
        </button>

        <div className="mx-1 h-4 w-px bg-slate-200 dark:bg-slate-700" />

        <button type="button" onClick={() => execFormat('insertUnorderedList')} aria-label="Bullet List" title="Bullet List" className="rounded p-1.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800">
          <List className="h-3.5 w-3.5" />
        </button>
        <button type="button" onClick={() => execFormat('insertOrderedList')} aria-label="Numbered List" title="Numbered List" className="rounded p-1.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800">
          <ListOrdered className="h-3.5 w-3.5" />
        </button>

        <div className="mx-1 h-4 w-px bg-slate-200 dark:bg-slate-700" />

        {['#0F766E', '#D97706', '#E11D48', '#1D4ED8', '#0F172A'].map((color) => (
          <button
            key={color}
            type="button"
            aria-label={`Selection text color ${color}`}
            onClick={() => execFormat('foreColor', color)}
            className="h-4 w-4 rounded-full border border-slate-300 dark:border-slate-600"
            style={{ backgroundColor: color }}
          />
        ))}

        <button
          type="button"
          onClick={() => execFormat('hiliteColor', '#FEF08A')}
          aria-label="Highlight selection yellow"
          title="Highlight Selection"
          className="ml-0.5 rounded p-1.5 text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/40"
        >
          <Highlighter className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => commitRichText(true)}
          className="ml-1 rounded-md bg-teal-700 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-teal-800"
        >
          Done
        </button>
      </div>

      {/* Inline contentEditable overlay directly on the focused shape */}
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        aria-label={`Edit text inside ${el.name}`}
        onBlur={(e) => {
          // Don't close if clicking toolbar
          const next = e.relatedTarget as HTMLElement | null;
          if (next && next.closest('[aria-label="Rich text formatting"]')) return;
          commitRichText(true);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            commitRichText(true);
          } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            commitRichText(true);
          }
        }}
        style={{
          left: `${screenX}px`,
          top: `${el.kind === 'frame' ? screenY - 14 : screenY}px`,
          width: `${Math.max(120, screenW)}px`,
          minHeight: `${el.kind === 'frame' ? 28 : Math.max(24, screenH)}px`,
          fontSize: `${Math.max(6, el.textStyle.fontSize * vp.zoom)}px`,
          color: textColor,
          textAlign: el.textStyle.align,
          transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
        }}
        className={`absolute z-30 flex flex-col justify-center rounded-lg border-2 border-teal-600 bg-white/30 px-3 py-2 outline-none backdrop-blur-[1px] dark:bg-slate-950/35 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 ${fontClass}`}
      />
    </>
  );
};
