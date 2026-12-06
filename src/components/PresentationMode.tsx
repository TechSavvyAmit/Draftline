import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { renderStudioCanvas } from '../canvas/renderScene';
import { useStudio } from '../store/useStudioStore';
import { fitBoundsToViewport, getCombinedBounds } from '../utils/geometry';

export const PresentationMode: React.FC = () => {
  const { activeBoard, presentMode, setPresentMode, renderMode, isDark } = useStudio();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [slideIndex, setSlideIndex] = useState(0);

  const slides = useMemo(() => {
    const frames = activeBoard.elements
      .filter((e) => !e.hidden && e.kind === 'frame')
      .sort((a, b) => (Math.abs(a.y - b.y) < 120 ? a.x - b.x : a.y - b.y));
    if (frames.length > 0) {
      return frames.map((f) => ({
        title:
          f.paragraphs.map((p) => p.spans.map((s) => s.text).join('')).join(' ').trim() ||
          f.name,
        bounds: { x: f.x, y: f.y, width: f.width, height: f.height },
      }));
    }
    const all = getCombinedBounds(activeBoard.elements) || {
      x: 0,
      y: 0,
      width: 900,
      height: 600,
    };
    return [{ title: activeBoard.name, bounds: all }];
  }, [activeBoard.elements, activeBoard.name]);

  useEffect(() => {
    if (!presentMode) return;
    setSlideIndex(0);
  }, [presentMode]);

  useEffect(() => {
    if (!presentMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPresentMode(false);
      if (e.key === 'ArrowRight' || e.key === ' ') {
        setSlideIndex((i) => Math.min(slides.length - 1, i + 1));
      }
      if (e.key === 'ArrowLeft') {
        setSlideIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [presentMode, setPresentMode, slides.length]);

  useEffect(() => {
    if (!presentMode || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const current = slides[Math.min(slideIndex, slides.length - 1)];
    const vp = fitBoundsToViewport(current.bounds, w, h, 88);

    ctx.save();
    ctx.scale(dpr, dpr);
    renderStudioCanvas(
      ctx,
      w,
      h,
      activeBoard.elements,
      vp,
      renderMode,
      isDark,
      {
        selectedIds: new Set(),
        hoveredId: null,
        editingElementId: null,
        marqueeRect: null,
        snapAnchor: null,
        guides: [],
        spacings: [],
        flowPhase: 0,
        showGrid: false,
      }
    );
    ctx.restore();
  }, [activeBoard.elements, isDark, presentMode, renderMode, slideIndex, slides]);

  if (!presentMode) return null;

  const currentSlide = slides[Math.min(slideIndex, slides.length - 1)];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Frame Presentation Mode"
      className="fixed inset-0 z-50 bg-[#FAF9F6] dark:bg-[#0E1116]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      {/* Top Slide Bar */}
      <div className="fixed top-4 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-full border border-slate-200 bg-white/92 px-4 py-1.5 shadow-md backdrop-blur-md dark:border-slate-700 dark:bg-[#131722]/92">
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
          {currentSlide.title}
        </span>
        <span className="font-mono-tech text-xs text-slate-400">
          {slideIndex + 1} / {slides.length}
        </span>
      </div>

      {/* Exit Button */}
      <button
        type="button"
        onClick={() => setPresentMode(false)}
        aria-label="Exit presentation mode"
        className="fixed top-4 right-4 flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/92 px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-md backdrop-blur-md hover:bg-slate-50 dark:border-slate-700 dark:bg-[#131722]/92 dark:text-slate-200"
      >
        <X className="h-3.5 w-3.5" />
        <span>Exit (Esc)</span>
      </button>

      {/* Bottom Slide Controls */}
      <div className="fixed bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border border-slate-200 bg-white/94 px-3 py-1.5 shadow-lg backdrop-blur-md dark:border-slate-700 dark:bg-[#131722]/94">
        <button
          type="button"
          onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
          disabled={slideIndex === 0}
          aria-label="Previous slide"
          className="rounded-full p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-1.5 px-2">
          {slides.map((s, idx) => (
            <button
              key={idx}
              type="button"
              aria-label={`Go to slide ${idx + 1}: ${s.title}`}
              onClick={() => setSlideIndex(idx)}
              className={`h-2 rounded-full transition-all ${
                idx === slideIndex
                  ? 'w-6 bg-teal-700 dark:bg-teal-400'
                  : 'w-2 bg-slate-300 hover:bg-slate-400 dark:bg-slate-600'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => setSlideIndex((i) => Math.min(slides.length - 1, i + 1))}
          disabled={slideIndex >= slides.length - 1}
          aria-label="Next slide"
          className="rounded-full p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
