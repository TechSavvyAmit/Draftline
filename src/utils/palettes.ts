import { PaletteTheme } from '../types/diagram';

export const STUDIO_PALETTES: PaletteTheme[] = [
  {
    id: 'architectural-teal',
    name: 'Architectural Teal',
    swatches: [
      { label: 'Deep Teal', fill: '#CCFBF1', stroke: '#0F766E', text: '#134E4A' },
      { label: 'Seafoam', fill: '#ECFDF5', stroke: '#059669', text: '#064E3B' },
      { label: 'Warm Amber', fill: '#FEF3C7', stroke: '#D97706', text: '#78350F' },
      { label: 'Slate Ink', fill: '#F1F5F9', stroke: '#334155', text: '#0F172A' },
      { label: 'Ivory Paper', fill: '#FFFFFF', stroke: '#475569', text: '#0F172A' },
    ],
  },
  {
    id: 'warm-paper',
    name: 'Warm Paper',
    swatches: [
      { label: 'Parchment', fill: '#FEF9C3', stroke: '#CA8A04', text: '#713F12' },
      { label: 'Ochre', fill: '#FFEDD5', stroke: '#EA580C', text: '#7C2D12' },
      { label: 'Stone', fill: '#F5F5F4', stroke: '#57534E', text: '#1C1917' },
      { label: 'Sage', fill: '#DCFCE7', stroke: '#15803D', text: '#14532D' },
      { label: 'Charcoal', fill: '#E7E5E4', stroke: '#292524', text: '#1C1917' },
    ],
  },
  {
    id: 'blueprint-blue',
    name: 'Blueprint Blue',
    swatches: [
      { label: 'Cobalt', fill: '#DBEAFE', stroke: '#1D4ED8', text: '#1E3A8A' },
      { label: 'Sky Draft', fill: '#E0F2FE', stroke: '#0284C7', text: '#0C4A6E' },
      { label: 'Cyan Grid', fill: '#CFFAFE', stroke: '#0E7490', text: '#164E63' },
      { label: 'Steel', fill: '#F1F5F9', stroke: '#475569', text: '#0F172A' },
      { label: 'Draft White', fill: '#FFFFFF', stroke: '#1E40AF', text: '#1E3A8A' },
    ],
  },
  {
    id: 'sunset-coral',
    name: 'Sunset Coral',
    swatches: [
      { label: 'Coral', fill: '#FFE4E6', stroke: '#E11D48', text: '#881337' },
      { label: 'Apricot', fill: '#FFEDD5', stroke: '#F97316', text: '#7C2D12' },
      { label: 'Gold', fill: '#FEF3C7', stroke: '#D97706', text: '#78350F' },
      { label: 'Plum Slate', fill: '#F3E8FF', stroke: '#7E22CE', text: '#581C87' },
      { label: 'Sand', fill: '#FAF5FF', stroke: '#475569', text: '#1E293B' },
    ],
  },
  {
    id: 'slate-monochrome',
    name: 'Slate Monochrome',
    swatches: [
      { label: 'Paper', fill: '#FFFFFF', stroke: '#1E293B', text: '#0F172A' },
      { label: 'Mist', fill: '#F8FAFC', stroke: '#475569', text: '#0F172A' },
      { label: 'Silver', fill: '#E2E8F0', stroke: '#334155', text: '#0F172A' },
      { label: 'Graphite', fill: '#334155', stroke: '#0F172A', text: '#F8FAFC' },
      { label: 'Obsidian', fill: '#0F172A', stroke: '#64748B', text: '#F8FAFC' },
    ],
  },
];

export const QUICK_COLOR_SWATCHES = [
  '#FFFFFF',
  '#FAF9F6',
  '#F1F5F9',
  '#CCFBF1',
  '#DBEAFE',
  '#FEF3C7',
  '#FFE4E6',
  '#DCFCE7',
  '#0F766E',
  '#0284C7',
  '#D97706',
  '#E11D48',
  '#334155',
  '#0F172A',
  'transparent',
];

export const STROKE_COLOR_SWATCHES = [
  '#0F172A',
  '#334155',
  '#64748B',
  '#0F766E',
  '#059669',
  '#1D4ED8',
  '#0284C7',
  '#D97706',
  '#EA580C',
  '#E11D48',
  '#F8FAFC',
];

export function parseCssColor(color: string): { r: number; g: number; b: number; a: number } | null {
  if (!color || color === 'transparent') return null;
  const trimmed = color.trim();
  if (trimmed.startsWith('#')) {
    const clean = trimmed.slice(1);
    if (clean.length === 3) {
      const r = parseInt(clean[0] + clean[0], 16);
      const g = parseInt(clean[1] + clean[1], 16);
      const b = parseInt(clean[2] + clean[2], 16);
      if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
      return { r, g, b, a: 1 };
    }
    if (clean.length === 6 || clean.length === 8) {
      const r = parseInt(clean.slice(0, 2), 16);
      const g = parseInt(clean.slice(2, 4), 16);
      const b = parseInt(clean.slice(4, 6), 16);
      const a = clean.length === 8 ? parseInt(clean.slice(6, 8), 16) / 255 : 1;
      if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b) || Number.isNaN(a)) return null;
      return { r, g, b, a };
    }
    return null;
  }
  if (trimmed.startsWith('rgb')) {
    const m = trimmed.match(/[\d.]+/g);
    if (m && m.length >= 3) {
      const r = Math.min(255, Math.max(0, Number(m[0])));
      const g = Math.min(255, Math.max(0, Number(m[1])));
      const b = Math.min(255, Math.max(0, Number(m[2])));
      const a = m[3] !== undefined ? Math.min(1, Math.max(0, Number(m[3]))) : 1;
      if ([r, g, b, a].some((n) => Number.isNaN(n))) return null;
      return { r, g, b, a };
    }
  }
  return null;
}

export function normalizeColorHex(color: string): string {
  const parsed = parseCssColor(color);
  if (!parsed) return color.trim().toLowerCase();
  const toHex = (n: number) => Math.round(n).toString(16).padStart(2, '0');
  return `#${toHex(parsed.r)}${toHex(parsed.g)}${toHex(parsed.b)}`.toLowerCase();
}

export function getLuminance(color: string): number {
  const rgb = parseCssColor(color);
  if (!rgb) return 0.5;
  const [r, g, b] = [rgb.r, rgb.g, rgb.b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function hexWithAlpha(color: string, alpha: number): string {
  if (!color || color === 'transparent') return 'transparent';
  const rgb = parseCssColor(color);
  if (!rgb) return color;
  return `rgba(${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)}, ${alpha})`;
}

/**
 * Adapts stroke and text colors cleanly between Light (#FAF9F6) and Dark (#0E1116) mode
 * without mutating user-defined dark fills into unreadable contrast.
 */
export function resolveAdaptiveStroke(strokeColor: string, isDark: boolean): string {
  if (!strokeColor || strokeColor === 'transparent') return 'transparent';
  const lum = getLuminance(strokeColor);
  if (isDark && lum < 0.08) {
    return '#CBD5E1';
  }
  if (!isDark && lum > 0.85) {
    return '#334155';
  }
  return strokeColor;
}

export function resolveAdaptiveFill(
  fillColor: string,
  fillStyle: string,
  isDark: boolean
): string {
  if (!fillColor || fillColor === 'transparent' || fillStyle === 'none') {
    return 'transparent';
  }
  if (fillStyle === 'tinted') {
    if (isDark && getLuminance(fillColor) > 0.65) {
      return 'rgba(30, 41, 59, 0.35)';
    }
    return hexWithAlpha(fillColor, isDark ? 0.2 : 0.65);
  }
  if (isDark) {
    const lum = getLuminance(fillColor);
    // In dark mode, soften blinding pure white/pastel fills slightly into rich dark-tinted surfaces
    // while keeping explicit dark fills intact
    if (lum > 0.78) {
      const rgb = parseCssColor(fillColor);
      if (rgb) {
        // Blend toward deep obsidian slate (#161B26)
        const r = Math.round(rgb.r * 0.16 + 22 * 0.84);
        const g = Math.round(rgb.g * 0.16 + 27 * 0.84);
        const b = Math.round(rgb.b * 0.16 + 38 * 0.84);
        return `rgb(${r}, ${g}, ${b})`;
      }
    }
  }
  return fillColor;
}

export function resolveAdaptiveTextColor(
  textColor: string,
  effectiveFill: string,
  isDark: boolean
): string {
  if (!effectiveFill || effectiveFill === 'transparent') {
    const lum = getLuminance(textColor);
    if (isDark && lum < 0.22) return '#F1F5F9';
    if (!isDark && lum > 0.78) return '#0F172A';
    return textColor;
  }

  let fillLum = getLuminance(effectiveFill);
  const parsedFill = parseCssColor(effectiveFill);
  if (parsedFill && parsedFill.a < 0.4) {
    fillLum = isDark ? 0.05 : 0.92;
  }

  const textLum = getLuminance(textColor);
  const contrast =
    (Math.max(fillLum, textLum) + 0.05) / (Math.min(fillLum, textLum) + 0.05);
  if (contrast < 3.2) {
    return fillLum < 0.35 ? '#F8FAFC' : '#0F172A';
  }
  return textColor;
}
