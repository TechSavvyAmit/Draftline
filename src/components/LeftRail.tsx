import React, { useRef } from 'react';
import {
  ArrowUpRight,
  Circle,
  Diamond,
  Eraser,
  Frame,
  Hand,
  ImagePlus,
  LayoutGrid,
  Minus,
  MousePointer2,
  Pencil,
  Square,
  StickyNote,
  Type,
} from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { ToolType } from '../types/diagram';
import { createShapeElement } from '../utils/elementFactory';

interface ToolItem {
  id: ToolType;
  label: string;
  shortcut: string;
  icon: React.ReactNode;
}

const TOOL_GROUPS: ToolItem[][] = [
  [
    { id: 'select', label: 'Select & Marquee', shortcut: 'V', icon: <MousePointer2 className="h-4 w-4" /> },
    { id: 'hand', label: 'Hand / Pan', shortcut: 'H', icon: <Hand className="h-4 w-4" /> },
  ],
  [
    { id: 'rectangle', label: 'Rectangle', shortcut: 'R', icon: <Square className="h-4 w-4" /> },
    { id: 'diamond', label: 'Diamond', shortcut: 'D', icon: <Diamond className="h-4 w-4" /> },
    { id: 'ellipse', label: 'Ellipse', shortcut: 'O', icon: <Circle className="h-4 w-4" /> },
  ],
  [
    { id: 'arrow', label: 'Magnetic Arrow', shortcut: 'A', icon: <ArrowUpRight className="h-4 w-4" /> },
    { id: 'line', label: 'Line', shortcut: 'L', icon: <Minus className="h-4 w-4" /> },
    { id: 'pen', label: 'Freehand Pen', shortcut: 'P', icon: <Pencil className="h-4 w-4" /> },
  ],
  [
    { id: 'text', label: 'Text', shortcut: 'T', icon: <Type className="h-4 w-4" /> },
    { id: 'frame', label: 'Section Frame', shortcut: 'F', icon: <Frame className="h-4 w-4" /> },
    { id: 'sticky', label: 'Sticky Note', shortcut: 'S', icon: <StickyNote className="h-4 w-4" /> },
  ],
  [
    { id: 'eraser', label: 'Eraser', shortcut: 'E', icon: <Eraser className="h-4 w-4" /> },
  ],
];

export const LeftRail: React.FC = () => {
  const {
    tool,
    setTool,
    shapeDrawerOpen,
    setShapeDrawerOpen,
    activeBoard,
    commitElements,
    setSelectedIds,
  } = useStudio();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const maxSide = 320;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(80, Math.round(img.width * scale));
        const h = Math.max(80, Math.round(img.height * scale));
        const cx = (-activeBoard.viewport.panX + window.innerWidth / 2) / activeBoard.viewport.zoom - w / 2;
        const cy = (-activeBoard.viewport.panY + window.innerHeight / 2) / activeBoard.viewport.zoom - h / 2;

        const el = createShapeElement('image', cx, cy, {
          width: w,
          height: h,
          label: '',
          name: file.name,
          containerStyle: { fillColor: '#FFFFFF', strokeColor: '#CBD5E1', strokeWidth: 1 },
        });
        el.imageDataUrl = dataUrl;
        commitElements((prev) => [...prev, el]);
        setSelectedIds([el.id]);
        setTool('select');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <aside
      aria-label="Creation tools"
      className="pointer-events-auto absolute top-1/2 left-3 z-20 flex -translate-y-1/2 flex-col items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 p-1.5 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-[#131722]/92"
    >
      {TOOL_GROUPS.map((group, gIdx) => (
        <React.Fragment key={gIdx}>
          {gIdx > 0 && <div className="my-0.5 h-px w-6 bg-slate-200 dark:bg-slate-800" />}
          <div className="flex flex-col gap-0.5">
            {group.map((item) => {
              const active = tool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTool(item.id)}
                  aria-label={`${item.label} (${item.shortcut})`}
                  aria-pressed={active}
                  title={`${item.label} (${item.shortcut})`}
                  className={`group relative flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                    active
                      ? 'bg-teal-700 text-white shadow-xs dark:bg-teal-600'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                  }`}
                >
                  <span className="-translate-x-0.5 -translate-y-0.5">{item.icon}</span>
                  <span
                    className={`font-mono-tech pointer-events-none absolute right-1 bottom-0.5 text-[8px] leading-none opacity-80 ${
                      active ? 'text-teal-100' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {item.shortcut}
                  </span>
                </button>
              );
            })}
          </div>
        </React.Fragment>
      ))}

      {/* Image Upload */}
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        aria-label="Insert image"
        title="Insert Image (or Ctrl+V paste)"
        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
      >
        <ImagePlus className="h-4 w-4" />
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        className="hidden"
      />

      <div className="my-0.5 h-px w-6 bg-slate-200 dark:bg-slate-800" />

      {/* Shape Library Drawer Toggle */}
      <button
        type="button"
        onClick={() => setShapeDrawerOpen((o) => !o)}
        aria-label="Toggle Shape Library"
        aria-expanded={shapeDrawerOpen}
        title="Shape & Diagram Library"
        className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
          shapeDrawerOpen
            ? 'bg-amber-600 text-white'
            : 'text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/50'
        }`}
      >
        <LayoutGrid className="h-4 w-4" />
      </button>
    </aside>
  );
};
