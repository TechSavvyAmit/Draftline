import React from 'react';
import { LayoutTemplate, Plus, X } from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { STUDIO_TEMPLATES } from '../utils/templates';

function TemplatePreviewSvg({ id }: { id: string }) {
  if (id === 'system-architecture') {
    return (
      <svg viewBox="0 0 240 120" className="h-28 w-full rounded-lg bg-[#FAF9F6] p-2 dark:bg-[#0E1116]">
        <rect x="8" y="8" width="224" height="104" rx="8" fill="none" stroke="#94A3B8" strokeDasharray="4 3" />
        <rect x="18" y="34" width="44" height="30" rx="4" fill="#FFFFFF" stroke="#334155" strokeWidth="1.5" />
        <rect x="84" y="34" width="48" height="30" rx="4" fill="#CCFBF1" stroke="#0F766E" strokeWidth="1.5" />
        <rect x="154" y="20" width="56" height="26" rx="4" fill="#DBEAFE" stroke="#1D4ED8" strokeWidth="1.5" />
        <rect x="154" y="62" width="56" height="26" rx="4" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.5" />
        <path d="M62 49 H84 M132 49 C143 49 143 33 154 33 M132 49 C143 49 143 75 154 75" stroke="#0F766E" strokeWidth="1.5" fill="none" />
      </svg>
    );
  }
  if (id === 'decision-flowchart') {
    return (
      <svg viewBox="0 0 240 120" className="h-28 w-full rounded-lg bg-[#FAF9F6] p-2 dark:bg-[#0E1116]">
        <rect x="16" y="36" width="48" height="24" rx="12" fill="#CCFBF1" stroke="#0F766E" strokeWidth="1.5" />
        <polygon points="116,24 146,48 116,72 86,48" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.5" />
        <rect x="172" y="34" width="52" height="28" rx="4" fill="#FFFFFF" stroke="#334155" strokeWidth="1.5" />
        <rect x="92" y="88" width="48" height="22" rx="11" fill="#FFE4E6" stroke="#E11D48" strokeWidth="1.5" />
        <path d="M64 48 H86 M146 48 H172 M116 72 V88" stroke="#0F766E" strokeWidth="1.5" fill="none" />
      </svg>
    );
  }
  if (id === 'sequence-diagram') {
    return (
      <svg viewBox="0 0 240 120" className="h-28 w-full rounded-lg bg-[#FAF9F6] p-2 dark:bg-[#0E1116]">
        <rect x="20" y="12" width="44" height="18" rx="3" fill="#F1F5F9" stroke="#334155" />
        <rect x="98" y="12" width="44" height="18" rx="3" fill="#CCFBF1" stroke="#0F766E" />
        <rect x="176" y="12" width="44" height="18" rx="3" fill="#DBEAFE" stroke="#1D4ED8" />
        <line x1="42" y1="30" x2="42" y2="108" stroke="#94A3B8" strokeDasharray="3 3" />
        <line x1="120" y1="30" x2="120" y2="108" stroke="#94A3B8" strokeDasharray="3 3" />
        <line x1="198" y1="30" x2="198" y2="108" stroke="#94A3B8" strokeDasharray="3 3" />
        <path d="M42 48 H120 M120 68 H198 M198 88 H120" stroke="#0F766E" strokeWidth="1.5" />
      </svg>
    );
  }
  if (id === 'mind-map') {
    return (
      <svg viewBox="0 0 240 120" className="h-28 w-full rounded-lg bg-[#FAF9F6] p-2 dark:bg-[#0E1116]">
        <rect x="86" y="46" width="68" height="28" rx="14" fill="#0F766E" />
        <rect x="14" y="20" width="48" height="20" rx="10" fill="#CCFBF1" stroke="#0F766E" />
        <rect x="14" y="80" width="48" height="20" rx="10" fill="#DBEAFE" stroke="#1D4ED8" />
        <rect x="178" y="20" width="48" height="20" rx="10" fill="#FEF3C7" stroke="#D97706" />
        <rect x="178" y="80" width="48" height="20" rx="10" fill="#FFE4E6" stroke="#E11D48" />
        <path d="M86 60 C72 60 72 30 62 30 M86 60 C72 60 72 90 62 90 M154 60 C168 60 168 30 178 30 M154 60 C168 60 168 90 178 90" stroke="#64748B" strokeWidth="1.4" fill="none" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 240 120" className="h-28 w-full rounded-lg bg-[#FAF9F6] p-2 dark:bg-[#0E1116]">
      <rect x="12" y="12" width="66" height="96" rx="6" fill="none" stroke="#94A3B8" strokeDasharray="3 2" />
      <rect x="87" y="12" width="66" height="96" rx="6" fill="none" stroke="#94A3B8" strokeDasharray="3 2" />
      <rect x="162" y="12" width="66" height="96" rx="6" fill="none" stroke="#94A3B8" strokeDasharray="3 2" />
      <rect x="20" y="28" width="50" height="26" rx="3" fill="#FEF3C7" stroke="#D97706" />
      <rect x="20" y="62" width="50" height="26" rx="3" fill="#F1F5F9" stroke="#475569" />
      <rect x="95" y="28" width="50" height="26" rx="3" fill="#DBEAFE" stroke="#1D4ED8" />
      <rect x="170" y="28" width="50" height="26" rx="3" fill="#DCFCE7" stroke="#15803D" />
    </svg>
  );
}

export const TemplatesModal: React.FC = () => {
  const {
    templatesOpen,
    setTemplatesOpen,
    loadElementsIntoActiveBoard,
    createBoard,
    fitToContent,
  } = useStudio();

  if (!templatesOpen) return null;

  const handleLoadCurrent = (tplId: string) => {
    const tpl = STUDIO_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    loadElementsIntoActiveBoard(tpl.build(), true);
    setTemplatesOpen(false);
    setTimeout(() => fitToContent(window.innerWidth, window.innerHeight), 40);
  };

  const handleLoadNewBoard = (tplId: string) => {
    const tpl = STUDIO_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    createBoard(tpl.title, tpl.build());
    setTemplatesOpen(false);
    setTimeout(() => fitToContent(window.innerWidth, window.innerHeight), 40);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Templates Gallery"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs"
      onClick={() => setTemplatesOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#131722]"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <LayoutTemplate className="h-4 w-4 text-teal-700 dark:text-teal-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Studio Templates Gallery
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setTemplatesOpen(false)}
            aria-label="Close templates gallery"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="studio-scroll grid grid-cols-1 gap-4 overflow-y-auto p-5 sm:grid-cols-2 lg:grid-cols-3">
          {STUDIO_TEMPLATES.map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-900/50"
            >
              <div>
                <TemplatePreviewSvg id={tpl.id} />
                <div className="mt-3 flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {tpl.title}
                  </h3>
                  <span className="text-[11px] font-medium text-teal-700 dark:text-teal-400">
                    {tpl.category}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  {tpl.subtitle}
                </p>
              </div>

              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleLoadCurrent(tpl.id)}
                  className="flex-1 rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
                >
                  Load Here
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadNewBoard(tpl.id)}
                  title="Open in a new board tab"
                  className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New Tab</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
