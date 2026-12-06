import React, { useMemo, useState } from 'react';
import { FileCode2, Sparkles, X } from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { mermaidToDiagramElements, parseMermaidSyntax } from '../utils/mermaidParser';

const MERMAID_EXAMPLES = [
  {
    name: 'Auth Pipeline',
    code: `graph LR
  Client([Web Client]) -->|HTTPS| Gateway[API Gateway]
  Gateway -->|Verify| Auth{Valid JWT?}
  Auth -->|Yes| API[[Core Service]]
  Auth -->|No| Reject([401 Error])
  API --> DB[(PostgreSQL)]`,
  },
  {
    name: 'Event Stream',
    code: `flowchart TD
  Ingest[Webhook Ingest] --> Validate{Schema Valid?}
  Validate -->|Pass| Queue[Kafka Topic]
  Validate -->|Fail| DLQ[(Dead Letter DB)]
  Queue -.->|Async| Worker[Billing Worker]`,
  },
];

export const MermaidModal: React.FC = () => {
  const {
    mermaidOpen,
    setMermaidOpen,
    loadElementsIntoActiveBoard,
    fitToContent,
  } = useStudio();

  const [source, setSource] = useState(MERMAID_EXAMPLES[0].code);
  const [replaceBoard, setReplaceBoard] = useState(false);

  const preview = useMemo(() => parseMermaidSyntax(source), [source]);

  if (!mermaidOpen) return null;

  const handleImport = () => {
    const { elements } = mermaidToDiagramElements(source, 140, 120);
    if (elements.length === 0) return;
    loadElementsIntoActiveBoard(elements, replaceBoard);
    setMermaidOpen(false);
    setTimeout(() => fitToContent(window.innerWidth, window.innerHeight), 40);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mermaid Flowchart Import"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs"
      onClick={() => setMermaidOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#131722]"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <FileCode2 className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Quick Mermaid Flowchart Import
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setMermaidOpen(false)}
            aria-label="Close Mermaid modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-500 dark:text-slate-400">Examples:</span>
              {MERMAID_EXAMPLES.map((ex) => (
                <button
                  key={ex.name}
                  type="button"
                  onClick={() => setSource(ex.code)}
                  className="rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:border-teal-600/50 hover:text-teal-800 dark:border-slate-700 dark:text-slate-300 dark:hover:text-teal-300"
                >
                  {ex.name}
                </button>
              ))}
            </div>
            <span className="font-mono-tech text-xs text-teal-700 dark:text-teal-400">
              {preview.direction} · {preview.nodes.length} nodes · {preview.edges.length} edges
            </span>
          </div>

          <textarea
            aria-label="Mermaid flowchart syntax"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            rows={9}
            spellCheck={false}
            placeholder="graph TD&#10;  A[Start] -->|Query| B{Decision}&#10;  B -->|Yes| C[(Database)]"
            className="font-mono-tech w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-900 outline-none focus:border-teal-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />

          <div className="flex items-center justify-between pt-1">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={replaceBoard}
                onChange={(e) => setReplaceBoard(e.target.checked)}
                className="rounded accent-teal-700"
              />
              <span>Replace current board contents</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMermaidOpen(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={preview.nodes.length === 0}
                onClick={handleImport}
                className="flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-40 dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Generate Diagram</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
