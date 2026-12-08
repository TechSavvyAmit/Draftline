import React, { useState } from 'react';
import {
  AlignCenter,
  AlignHorizontalDistributeCenter,
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignHorizontalJustifyStart,
  AlignLeft,
  AlignRight,
  AlignVerticalDistributeCenter,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  ArrowDown,
  ArrowUp,
  Bold,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Group,
  Italic,
  Layers,
  LayoutGrid,
  Lock,
  Palette,
  Play,
  Plus,
  Strikethrough,
  Trash2,
  Underline,
  Ungroup,
  Unlock,
} from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import {
  ArrowheadType,
  ConnectorRouting,
  ElementRenderMode,
  ERColumn,
  FillStyle,
  FontFamilyChoice,
  StrokeDash,
} from '../types/diagram';
import {
  addERColumnToElement,
  applyERColumnsUpdate,
  deleteERColumnFromElement,
  moveERColumnInElement,
  updateERColumnInElement,
} from '../utils/erTable';
import {
  QUICK_COLOR_SWATCHES,
  STROKE_COLOR_SWATCHES,
  STUDIO_PALETTES,
} from '../utils/palettes';

export const RightInspector: React.FC = () => {
  const {
    activeBoard,
    selectedIds,
    setSelectedIds,
    inspectorOpen,
    setInspectorOpen,
    updateSelectedContainerStyle,
    updateSelectedTextStyle,
    updateElementById,
    deleteSelected,
    duplicateSelected,
    groupSelected,
    ungroupSelected,
    zOrderSelected,
    reorderElement,
    alignSelected,
    distributeSelected,
    tidySelected,
    commitElements,
  } = useStudio();

  const [tab, setTab] = useState<'design' | 'layers'>('design');
  const [dragLayerIdx, setDragLayerIdx] = useState<number | null>(null);

  const selectedElements = activeBoard.elements.filter((e) => selectedIds.has(e.id));
  const primary = selectedElements[0] || null;
  const hasConnectors = selectedElements.some((e) => e.kind === 'connector');
  const isSingleER = selectedElements.length === 1 && primary?.kind === 'er_table';
  const isMulti = selectedElements.length > 1;

  if (!inspectorOpen) {
    return (
      <button
        type="button"
        onClick={() => setInspectorOpen(true)}
        aria-label="Open Studio Inspector"
        className="pointer-events-auto absolute top-16 right-3 z-20 flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/92 px-3 py-2 text-xs font-medium text-slate-700 shadow-sm backdrop-blur-md hover:border-teal-600/50 hover:text-teal-800 dark:border-slate-800 dark:bg-[#131722]/92 dark:text-slate-200"
      >
        <ChevronLeft className="h-3.5 w-3.5" />
        <span>Inspector</span>
      </button>
    );
  }

  return (
    <aside
      aria-label="Studio Inspector"
      className="pointer-events-auto absolute top-15 right-3 bottom-16 z-20 flex w-76 flex-col rounded-xl border border-slate-200 bg-white/94 shadow-md backdrop-blur-md dark:border-slate-800 dark:bg-[#131722]/95"
    >
      {/* Header Tabs */}
      <div className="flex items-center justify-between border-b border-slate-200 px-2.5 py-2 dark:border-slate-800">
        <div role="tablist" className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-900">
          <button
            role="tab"
            type="button"
            aria-selected={tab === 'design'}
            onClick={() => setTab('design')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors ${
              tab === 'design'
                ? 'bg-white text-teal-800 shadow-xs dark:bg-slate-800 dark:text-teal-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Palette className="h-3.5 w-3.5" />
            <span>Design</span>
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={tab === 'layers'}
            onClick={() => setTab('layers')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors ${
              tab === 'layers'
                ? 'bg-white text-teal-800 shadow-xs dark:bg-slate-800 dark:text-teal-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Layers ({activeBoard.elements.length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setInspectorOpen(false)}
          aria-label="Collapse inspector"
          className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Tab Content */}
      <div className="studio-scroll flex-1 overflow-y-auto p-3.5">
        {tab === 'design' ? (
          !primary ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/60">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  No Selection Active
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  Click any element to style its Container or Text independently. Double-click a shape for inline rich text formatting.
                </p>
              </div>

              <div>
                <h3 className="mb-2 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  Curated Studio Palettes
                </h3>
                <div className="space-y-2">
                  {STUDIO_PALETTES.map((pal) => (
                    <div
                      key={pal.id}
                      className="rounded-lg border border-slate-200/80 p-2 dark:border-slate-800"
                    >
                      <div className="mb-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300">
                        {pal.name}
                      </div>
                      <div className="flex gap-1.5">
                        {pal.swatches.map((sw) => (
                          <span
                            key={sw.label}
                            title={sw.label}
                            className="h-5 flex-1 rounded border"
                            style={{ backgroundColor: sw.fill, borderColor: sw.stroke }}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Selection Header & Quick Actions */}
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5 dark:border-slate-800">
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {isMulti ? `${selectedElements.length} Elements Selected` : primary.name}
                  </div>
                  <div className="font-mono-tech text-[10px] text-slate-500 dark:text-slate-400">
                    {Math.round(primary.x)}, {Math.round(primary.y)} · {Math.round(primary.width)}×{Math.round(primary.height)}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      commitElements((prev) =>
                        prev.map((e) => (selectedIds.has(e.id) ? { ...e, locked: !primary.locked } : e))
                      )
                    }
                    aria-label={primary.locked ? 'Unlock element' : 'Lock element'}
                    title={primary.locked ? 'Unlock' : 'Lock'}
                    className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    {primary.locked ? <Lock className="h-3.5 w-3.5 text-amber-600" /> : <Unlock className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={duplicateSelected}
                    aria-label="Duplicate selection"
                    title="Duplicate (⌘D)"
                    className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={deleteSelected}
                    aria-label="Delete selection"
                    title="Delete"
                    className="rounded-md p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Multi-Select Alignment & Tidy */}
              {isMulti && (
                <section aria-label="Align and distribute" className="space-y-2 border-b border-slate-200 pb-4 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Align & Tidy
                    </h3>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={groupSelected}
                        title="Group (⌘G)"
                        className="flex items-center gap-1 rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <Group className="h-3 w-3" /> Group
                      </button>
                      <button
                        type="button"
                        onClick={ungroupSelected}
                        title="Ungroup (⌘⇧G)"
                        className="flex items-center gap-1 rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <Ungroup className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-6 gap-1">
                    <button type="button" onClick={() => alignSelected('left')} aria-label="Align Left" title="Align Left" className="flex h-7 items-center justify-center rounded border border-slate-200 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">
                      <AlignHorizontalJustifyStart className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => alignSelected('center')} aria-label="Align Center" title="Align Center" className="flex h-7 items-center justify-center rounded border border-slate-200 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">
                      <AlignHorizontalJustifyCenter className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => alignSelected('right')} aria-label="Align Right" title="Align Right" className="flex h-7 items-center justify-center rounded border border-slate-200 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">
                      <AlignHorizontalJustifyEnd className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => alignSelected('top')} aria-label="Align Top" title="Align Top" className="flex h-7 items-center justify-center rounded border border-slate-200 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">
                      <AlignVerticalJustifyStart className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => alignSelected('middle')} aria-label="Align Middle" title="Align Middle" className="flex h-7 items-center justify-center rounded border border-slate-200 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">
                      <AlignVerticalJustifyCenter className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => alignSelected('bottom')} aria-label="Align Bottom" title="Align Bottom" className="flex h-7 items-center justify-center rounded border border-slate-200 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">
                      <AlignVerticalJustifyEnd className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    <button type="button" onClick={() => distributeSelected('horizontal')} className="flex items-center justify-center gap-1 rounded border border-slate-200 py-1 text-[11px] font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">
                      <AlignHorizontalDistributeCenter className="h-3 w-3" /> Dist H
                    </button>
                    <button type="button" onClick={() => distributeSelected('vertical')} className="flex items-center justify-center gap-1 rounded border border-slate-200 py-1 text-[11px] font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">
                      <AlignVerticalDistributeCenter className="h-3 w-3" /> Dist V
                    </button>
                    <button type="button" onClick={tidySelected} className="flex items-center justify-center gap-1 rounded border border-teal-600/30 bg-teal-50/70 py-1 text-[11px] font-medium text-teal-800 hover:bg-teal-100 dark:border-teal-500/30 dark:bg-teal-950/40 dark:text-teal-300">
                      <LayoutGrid className="h-3 w-3" /> Tidy
                    </button>
                  </div>
                </section>
              )}

              {/* SECTION 1: CONTAINER STYLE */}
              <section aria-label="Container Style" className="space-y-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Container Style
                  </h3>
                  <select
                    aria-label="Apply theme palette swatch"
                    defaultValue=""
                    onChange={(e) => {
                      const [palId, idxStr] = e.target.value.split(':');
                      const pal = STUDIO_PALETTES.find((p) => p.id === palId);
                      const sw = pal?.swatches[Number(idxStr)];
                      if (sw) {
                        updateSelectedContainerStyle({ fillColor: sw.fill, strokeColor: sw.stroke });
                        updateSelectedTextStyle({ textColor: sw.text });
                      }
                      e.target.value = '';
                    }}
                    className="rounded border border-slate-200 bg-transparent px-1.5 py-0.5 text-[10px] text-slate-600 outline-none dark:border-slate-700 dark:text-slate-300"
                  >
                    <option value="">Apply Swatch...</option>
                    {STUDIO_PALETTES.map((pal) => (
                      <optgroup key={pal.id} label={pal.name}>
                        {pal.swatches.map((sw, idx) => (
                          <option key={sw.label} value={`${pal.id}:${idx}`}>
                            {sw.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                {/* Fill Color */}
                {primary.kind !== 'connector' && primary.kind !== 'pen' && (
                  <>
                    <div>
                      <label className="mb-1.5 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Fill Color
                      </label>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {QUICK_COLOR_SWATCHES.map((c) => {
                          const active = primary.containerStyle.fillColor === c;
                          return (
                            <button
                              key={c}
                              type="button"
                              aria-label={`Fill ${c}`}
                              onClick={() =>
                                updateSelectedContainerStyle({
                                  fillColor: c,
                                  fillStyle: c === 'transparent' ? 'none' : primary.containerStyle.fillStyle === 'none' ? 'solid' : primary.containerStyle.fillStyle,
                                })
                              }
                              className={`h-5 w-5 rounded border transition-transform ${
                                active ? 'scale-110 ring-2 ring-teal-600' : 'border-slate-300 dark:border-slate-600'
                              }`}
                              style={{
                                backgroundColor: c === 'transparent' ? undefined : c,
                                backgroundImage:
                                  c === 'transparent'
                                    ? 'linear-gradient(45deg, #cbd5e1 25%, transparent 25%, transparent 75%, #cbd5e1 75%), linear-gradient(45deg, #cbd5e1 25%, transparent 25%, transparent 75%, #cbd5e1 75%)'
                                    : undefined,
                                backgroundSize: '8px 8px',
                                backgroundPosition: '0 0, 4px 4px',
                              }}
                            />
                          );
                        })}
                        <input
                          type="color"
                          aria-label="Custom fill color"
                          value={
                            primary.containerStyle.fillColor.startsWith('#')
                              ? primary.containerStyle.fillColor
                              : '#ffffff'
                          }
                          onChange={(e) =>
                            updateSelectedContainerStyle({ fillColor: e.target.value, fillStyle: 'solid' })
                          }
                          className="h-5 w-6 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
                        />
                      </div>
                    </div>

                    {/* Fill Style */}
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Fill Style
                      </label>
                      <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-900">
                        {(['solid', 'tinted', 'hachure', 'none'] as FillStyle[]).map((fs) => (
                          <button
                            key={fs}
                            type="button"
                            onClick={() => updateSelectedContainerStyle({ fillStyle: fs })}
                            className={`rounded-md py-1 text-[11px] font-medium capitalize ${
                              primary.containerStyle.fillStyle === fs
                                ? 'bg-white text-teal-800 shadow-xs dark:bg-slate-800 dark:text-teal-300'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {fs}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {/* Border / Stroke Color */}
                <div>
                  <label className="mb-1.5 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Border / Stroke Color
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {STROKE_COLOR_SWATCHES.map((c) => {
                      const active = primary.containerStyle.strokeColor === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          aria-label={`Stroke ${c}`}
                          onClick={() => updateSelectedContainerStyle({ strokeColor: c })}
                          className={`h-5 w-5 rounded-full border transition-transform ${
                            active ? 'scale-110 ring-2 ring-teal-600' : 'border-slate-300 dark:border-slate-600'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      );
                    })}
                    <input
                      type="color"
                      aria-label="Custom stroke color"
                      value={
                        primary.containerStyle.strokeColor.startsWith('#')
                          ? primary.containerStyle.strokeColor
                          : '#334155'
                      }
                      onChange={(e) => updateSelectedContainerStyle({ strokeColor: e.target.value })}
                      className="h-5 w-6 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
                    />
                  </div>
                </div>

                {/* Stroke Width & Dash */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Width ({primary.containerStyle.strokeWidth}px)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={8}
                      step={0.5}
                      value={primary.containerStyle.strokeWidth}
                      onChange={(e) =>
                        updateSelectedContainerStyle({ strokeWidth: Number(e.target.value) })
                      }
                      className="w-full accent-teal-700"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Dash
                    </label>
                    <select
                      aria-label="Stroke dash style"
                      value={primary.containerStyle.strokeDash}
                      onChange={(e) =>
                        updateSelectedContainerStyle({ strokeDash: e.target.value as StrokeDash })
                      }
                      className="w-full rounded-md border border-slate-200 bg-transparent px-2 py-1 text-xs text-slate-800 dark:border-slate-700 dark:text-slate-200"
                    >
                      <option value="solid">Solid</option>
                      <option value="dashed">Dashed</option>
                      <option value="dotted">Dotted</option>
                    </select>
                  </div>
                </div>

                {/* Corner Radius, Opacity, Shadow, Render Mode */}
                {primary.kind !== 'connector' && primary.kind !== 'pen' && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Radius ({primary.containerStyle.cornerRadius}px)
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={32}
                        step={2}
                        value={primary.containerStyle.cornerRadius}
                        onChange={(e) =>
                          updateSelectedContainerStyle({ cornerRadius: Number(e.target.value) })
                        }
                        className="w-full accent-teal-700"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Opacity ({Math.round(primary.containerStyle.opacity * 100)}%)
                      </label>
                      <input
                        type="range"
                        min={0.15}
                        max={1}
                        step={0.05}
                        value={primary.containerStyle.opacity}
                        onChange={(e) =>
                          updateSelectedContainerStyle({ opacity: Number(e.target.value) })
                        }
                        className="w-full accent-teal-700"
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={primary.containerStyle.shadow}
                      onChange={(e) => updateSelectedContainerStyle({ shadow: e.target.checked })}
                      className="rounded accent-teal-700"
                    />
                    <span>Soft Shadow</span>
                  </label>

                  <select
                    aria-label="Element render mode"
                    value={primary.containerStyle.renderMode}
                    onChange={(e) =>
                      updateSelectedContainerStyle({
                        renderMode: e.target.value as ElementRenderMode,
                      })
                    }
                    className="rounded-md border border-slate-200 bg-transparent px-2 py-1 text-[11px] text-slate-700 dark:border-slate-700 dark:text-slate-300"
                  >
                    <option value="inherit">Render: Global</option>
                    <option value="vector">Render: Clean Vector</option>
                    <option value="sketchy">Render: Sketchy</option>
                  </select>
                </div>
              </section>

              {/* CONNECTOR PROPERTIES */}
              {hasConnectors && (
                <section aria-label="Connector Properties" className="space-y-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Connector Routing & Flow
                  </h3>
                  <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    Select a connector, then drag either endpoint handle onto a shape anchor to link or reconnect it.
                  </p>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-900">
                    {(['straight', 'curved', 'orthogonal'] as ConnectorRouting[]).map((rt) => (
                      <button
                        key={rt}
                        type="button"
                        onClick={() =>
                          commitElements((prev) =>
                            prev.map((el) =>
                              selectedIds.has(el.id) && el.kind === 'connector'
                                ? { ...el, routing: rt }
                                : el
                            )
                          )
                        }
                        className={`rounded-md py-1 text-[11px] font-medium capitalize ${
                          (primary.routing || 'curved') === rt
                            ? 'bg-white text-teal-800 shadow-xs dark:bg-slate-800 dark:text-teal-300'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {rt}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-500">Start Head</label>
                      <select
                        aria-label="Start arrowhead"
                        value={primary.startArrow || 'none'}
                        onChange={(e) =>
                          commitElements((prev) =>
                            prev.map((el) =>
                              selectedIds.has(el.id) && el.kind === 'connector'
                                ? { ...el, startArrow: e.target.value as ArrowheadType }
                                : el
                            )
                          )
                        }
                        className="w-full rounded border border-slate-200 bg-transparent px-1.5 py-1 text-xs dark:border-slate-700"
                      >
                        <option value="none">None</option>
                        <option value="arrow">Arrow</option>
                        <option value="triangle">Triangle</option>
                        <option value="dot">Dot</option>
                        <option value="diamond">Diamond</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-500">End Head</label>
                      <select
                        aria-label="End arrowhead"
                        value={primary.endArrow || 'arrow'}
                        onChange={(e) =>
                          commitElements((prev) =>
                            prev.map((el) =>
                              selectedIds.has(el.id) && el.kind === 'connector'
                                ? { ...el, endArrow: e.target.value as ArrowheadType }
                                : el
                            )
                          )
                        }
                        className="w-full rounded border border-slate-200 bg-transparent px-1.5 py-1 text-xs dark:border-slate-700"
                      >
                        <option value="none">None</option>
                        <option value="arrow">Arrow</option>
                        <option value="triangle">Triangle</option>
                        <option value="dot">Dot</option>
                        <option value="diamond">Diamond</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      commitElements((prev) =>
                        prev.map((el) =>
                          selectedIds.has(el.id) && el.kind === 'connector'
                            ? { ...el, animateFlow: !el.animateFlow }
                            : el
                        )
                      )
                    }
                    className={`flex w-full items-center justify-center gap-1.5 rounded-lg border py-1.5 text-xs font-medium transition-colors ${
                      primary.animateFlow
                        ? 'border-teal-600 bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{primary.animateFlow ? 'Flow Animation: On' : 'Animate Data Flow'}</span>
                  </button>
                </section>
              )}

              {/* ER TABLE SCHEMA EDITOR */}
              {isSingleER && (
                <section aria-label="Schema Columns" className="space-y-2.5 border-b border-slate-200 pb-4 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Schema Table
                    </h3>
                    <button
                      type="button"
                      aria-label="Add field"
                      onClick={() =>
                        updateElementById(primary.id, (el) => addERColumnToElement(el).element)
                      }
                      className="flex items-center gap-1 rounded bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-800 hover:bg-teal-100 dark:bg-teal-950 dark:text-teal-300"
                    >
                      <Plus className="h-3 w-3" /> Add Field
                    </button>
                  </div>
                  <input
                    type="text"
                    aria-label="Table name"
                    value={primary.tableTitle || ''}
                    onChange={(e) => {
                      const nextTitle = e.target.value;
                      updateElementById(primary.id, (el) =>
                        applyERColumnsUpdate(el, el.columns || [], nextTitle)
                      );
                    }}
                    className="font-mono-tech w-full rounded-md border border-slate-200 bg-transparent px-2 py-1 text-xs font-semibold dark:border-slate-700"
                  />
                  <div className="space-y-2">
                    {(primary.columns || []).map((col, idx) => {
                      const colCount = (primary.columns || []).length;
                      return (
                        <div
                          key={col.id}
                          className="space-y-1 rounded-lg border border-slate-200/80 bg-slate-50/60 p-1.5 dark:border-slate-800 dark:bg-slate-900/40"
                        >
                          <div className="flex items-center gap-1">
                            <select
                              aria-label={`Key badge for ${col.name}`}
                              value={col.key || ''}
                              onChange={(e) => {
                                const val = e.target.value as ERColumn['key'];
                                updateElementById(primary.id, (el) =>
                                  updateERColumnInElement(el, idx, { key: val })
                                );
                              }}
                              className="font-mono-tech w-15 shrink-0 rounded border border-slate-200 bg-white px-1 py-1 text-[10px] font-semibold dark:border-slate-700 dark:bg-slate-900"
                            >
                              <option value="">None</option>
                              <option value="PK">PK</option>
                              <option value="FK">FK</option>
                            </select>
                            <input
                              type="text"
                              value={col.name}
                              aria-label={`Field name ${idx + 1}`}
                              placeholder="field_name"
                              onChange={(e) => {
                                const val = e.target.value;
                                updateElementById(primary.id, (el) =>
                                  updateERColumnInElement(el, idx, { name: val })
                                );
                              }}
                              className="font-mono-tech min-w-0 flex-1 rounded border border-slate-200 bg-white px-1.5 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                            />
                            <input
                              type="text"
                              value={col.type}
                              aria-label={`Data type ${idx + 1}`}
                              placeholder="type"
                              onChange={(e) => {
                                const val = e.target.value;
                                updateElementById(primary.id, (el) =>
                                  updateERColumnInElement(el, idx, { type: val })
                                );
                              }}
                              className="font-mono-tech w-16 rounded border border-slate-200 bg-white px-1.5 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                            />
                          </div>
                          <div className="flex items-center justify-between gap-1">
                            <input
                              type="text"
                              value={col.constraint || ''}
                              aria-label={`Constraint ${idx + 1}`}
                              placeholder="Constraint (e.g. NOT NULL)"
                              onChange={(e) => {
                                const val = e.target.value;
                                updateElementById(primary.id, (el) =>
                                  updateERColumnInElement(el, idx, { constraint: val })
                                );
                              }}
                              className="font-mono-tech min-w-0 flex-1 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                            />
                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                disabled={idx === 0}
                                aria-label={`Move column ${col.name} up`}
                                title="Move Up"
                                onClick={() =>
                                  updateElementById(primary.id, (el) =>
                                    moveERColumnInElement(el, idx, -1)
                                  )
                                }
                                className="rounded p-1 text-slate-500 hover:bg-slate-200/70 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === colCount - 1}
                                aria-label={`Move column ${col.name} down`}
                                title="Move Down"
                                onClick={() =>
                                  updateElementById(primary.id, (el) =>
                                    moveERColumnInElement(el, idx, 1)
                                  )
                                }
                                className="rounded p-1 text-slate-500 hover:bg-slate-200/70 disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Remove column ${col.name}`}
                                title="Delete Field"
                                onClick={() =>
                                  updateElementById(primary.id, (el) =>
                                    deleteERColumnFromElement(el, idx)
                                  )
                                }
                                className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* SECTION 2: STRICTLY ISOLATED TEXT STYLE */}
              <section aria-label="Text Style" className="space-y-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Text Style
                  </h3>
                  <span className="text-[10px] text-slate-400">
                    {isMulti ? 'Selected Shapes' : 'Focused Shape Only'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="Font family"
                    value={primary.textStyle.fontFamily}
                    onChange={(e) =>
                      updateSelectedTextStyle({ fontFamily: e.target.value as FontFamilyChoice })
                    }
                    className="rounded-md border border-slate-200 bg-transparent px-2 py-1 text-xs text-slate-800 dark:border-slate-700 dark:text-slate-200"
                  >
                    <option value="sans">Jakarta Sans</option>
                    <option value="mono">JetBrains Mono</option>
                    <option value="hand">Handwritten</option>
                  </select>

                  <div className="flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 dark:border-slate-700">
                    <span className="text-[11px] text-slate-500">Size</span>
                    <input
                      type="number"
                      aria-label="Font size"
                      min={6}
                      max={120}
                      step={0.5}
                      value={primary.textStyle.fontSize}
                      onChange={(e) =>
                        updateSelectedTextStyle({ fontSize: Math.max(6, Number(e.target.value)) })
                      }
                      className="font-mono-tech w-full bg-transparent text-right text-xs outline-none"
                    />
                  </div>
                </div>

                {/* Formatting toggles */}
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-900">
                    <button
                      type="button"
                      aria-label="Bold"
                      onClick={() => updateSelectedTextStyle({ bold: !primary.textStyle.bold })}
                      className={`rounded p-1.5 ${primary.textStyle.bold ? 'bg-white text-teal-800 shadow-xs dark:bg-slate-800 dark:text-teal-300' : 'text-slate-600 dark:text-slate-400'}`}
                    >
                      <Bold className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Italic"
                      onClick={() => updateSelectedTextStyle({ italic: !primary.textStyle.italic })}
                      className={`rounded p-1.5 ${primary.textStyle.italic ? 'bg-white text-teal-800 shadow-xs dark:bg-slate-800 dark:text-teal-300' : 'text-slate-600 dark:text-slate-400'}`}
                    >
                      <Italic className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Underline"
                      onClick={() => updateSelectedTextStyle({ underline: !primary.textStyle.underline })}
                      className={`rounded p-1.5 ${primary.textStyle.underline ? 'bg-white text-teal-800 shadow-xs dark:bg-slate-800 dark:text-teal-300' : 'text-slate-600 dark:text-slate-400'}`}
                    >
                      <Underline className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Strikethrough"
                      onClick={() => updateSelectedTextStyle({ strikethrough: !primary.textStyle.strikethrough })}
                      className={`rounded p-1.5 ${primary.textStyle.strikethrough ? 'bg-white text-teal-800 shadow-xs dark:bg-slate-800 dark:text-teal-300' : 'text-slate-600 dark:text-slate-400'}`}
                    >
                      <Strikethrough className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-900">
                    {(['left', 'center', 'right'] as const).map((al) => (
                      <button
                        key={al}
                        type="button"
                        aria-label={`Align ${al}`}
                        onClick={() => updateSelectedTextStyle({ align: al })}
                        className={`rounded p-1.5 ${primary.textStyle.align === al ? 'bg-white text-teal-800 shadow-xs dark:bg-slate-800 dark:text-teal-300' : 'text-slate-600 dark:text-slate-400'}`}
                      >
                        {al === 'left' ? <AlignLeft className="h-3.5 w-3.5" /> : al === 'center' ? <AlignCenter className="h-3.5 w-3.5" /> : <AlignRight className="h-3.5 w-3.5" />}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Vertical align & text/highlight colors */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-900">
                    {(['top', 'middle', 'bottom'] as const).map((va) => (
                      <button
                        key={va}
                        type="button"
                        onClick={() => updateSelectedTextStyle({ verticalAlign: va })}
                        className={`rounded px-2 py-1 text-[10px] font-medium capitalize ${
                          primary.textStyle.verticalAlign === va
                            ? 'bg-white text-teal-800 shadow-xs dark:bg-slate-800 dark:text-teal-300'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {va}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1 text-[10px] text-slate-500">
                      <span>Ink</span>
                      <input
                        type="color"
                        aria-label="Text color"
                        value={primary.textStyle.textColor.startsWith('#') ? primary.textStyle.textColor : '#0F172A'}
                        onChange={(e) => updateSelectedTextStyle({ textColor: e.target.value })}
                        className="h-5 w-5 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
                      />
                    </label>
                    <label className="flex items-center gap-1 text-[10px] text-slate-500">
                      <span>Mark</span>
                      <input
                        type="color"
                        aria-label="Text highlight color"
                        value={primary.textStyle.highlightColor.startsWith('#') ? primary.textStyle.highlightColor : '#FEF3C7'}
                        onChange={(e) => updateSelectedTextStyle({ highlightColor: e.target.value })}
                        className="h-5 w-5 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
                      />
                    </label>
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={primary.textStyle.autoGrow}
                    onChange={(e) => updateSelectedTextStyle({ autoGrow: e.target.checked })}
                    className="rounded accent-teal-700"
                  />
                  <span>Auto-grow shape height to fit text</span>
                </label>
              </section>

              {/* Layering Z-Order */}
              <section aria-label="Layer Order" className="space-y-2">
                <h3 className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  Layer Order
                </h3>
                <div className="grid grid-cols-4 gap-1">
                  <button type="button" onClick={() => zOrderSelected('front')} className="rounded border border-slate-200 py-1 text-[11px] font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">
                    Front
                  </button>
                  <button type="button" onClick={() => zOrderSelected('forward')} className="rounded border border-slate-200 py-1 text-[11px] font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">
                    Forward
                  </button>
                  <button type="button" onClick={() => zOrderSelected('backward')} className="rounded border border-slate-200 py-1 text-[11px] font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">
                    Backward
                  </button>
                  <button type="button" onClick={() => zOrderSelected('back')} className="rounded border border-slate-200 py-1 text-[11px] font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">
                    Back
                  </button>
                </div>
              </section>
            </div>
          )
        ) : (
          /* LAYERS TAB */
          <div className="space-y-1">
            {activeBoard.elements.length === 0 && (
              <p className="py-8 text-center text-xs text-slate-500">
                Canvas is empty. Add shapes from the left rail.
              </p>
            )}
            {[...activeBoard.elements].reverse().map((el, revIdx) => {
              const actualIdx = activeBoard.elements.length - 1 - revIdx;
              const isSelected = selectedIds.has(el.id);
              const label =
                el.tableTitle ||
                el.paragraphs.map((p) => p.spans.map((s) => s.text).join('')).join(' ').trim() ||
                el.name;

              return (
                <div
                  key={el.id}
                  draggable
                  onDragStart={() => setDragLayerIdx(actualIdx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragLayerIdx !== null && dragLayerIdx !== actualIdx) {
                      reorderElement(dragLayerIdx, actualIdx);
                    }
                    setDragLayerIdx(null);
                  }}
                  className={`flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 text-xs transition-colors ${
                    isSelected
                      ? 'border-teal-600/50 bg-teal-50/70 text-teal-900 dark:border-teal-500/50 dark:bg-teal-950/50 dark:text-teal-200'
                      : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      if (e.shiftKey) {
                        const next = new Set(selectedIds);
                        if (next.has(el.id)) next.delete(el.id);
                        else next.add(el.id);
                        setSelectedIds(next);
                      } else {
                        setSelectedIds([el.id]);
                      }
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <span className="font-mono-tech shrink-0 text-[10px] uppercase text-slate-400">
                      {el.kind.slice(0, 4)}
                    </span>
                    <span className="truncate font-medium">{label}</span>
                  </button>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      aria-label={`Move ${label} forward`}
                      disabled={actualIdx >= activeBoard.elements.length - 1}
                      onClick={() => reorderElement(actualIdx, actualIdx + 1)}
                      className="rounded p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 dark:hover:text-slate-200"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${label} backward`}
                      disabled={actualIdx <= 0}
                      onClick={() => reorderElement(actualIdx, actualIdx - 1)}
                      className="rounded p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 dark:hover:text-slate-200"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={el.locked ? `Unlock ${label}` : `Lock ${label}`}
                      onClick={() => updateElementById(el.id, (item) => ({ ...item, locked: !item.locked }))}
                      className="rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      {el.locked ? <Lock className="h-3 w-3 text-amber-600" /> : <Unlock className="h-3 w-3" />}
                    </button>
                    <button
                      type="button"
                      aria-label={el.hidden ? `Show ${label}` : `Hide ${label}`}
                      onClick={() => updateElementById(el.id, (item) => ({ ...item, hidden: !item.hidden }))}
                      className="rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      {el.hidden ? <EyeOff className="h-3 w-3 text-rose-500" /> : <Eye className="h-3 w-3" />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
};
