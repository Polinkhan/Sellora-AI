import { z } from 'zod';

/** One accent per palette on neutral surfaces. White text on `accent` must stay readable (tested). */
export const PALETTES = {
  bottle: { name: 'Bottle green', accent: '#0b5d4b', dark: '#08463a', tint: '#eef5f2' },
  navy: { name: 'Navy', accent: '#1d3461', dark: '#14213d', tint: '#eef1f7' },
  cobalt: { name: 'Cobalt', accent: '#2450a8', dark: '#1a3c80', tint: '#eef3fb' },
  plum: { name: 'Plum', accent: '#6d2348', dark: '#501733', tint: '#f7eff3' },
  brick: { name: 'Brick', accent: '#9a3324', dark: '#752518', tint: '#faf0ee' },
  graphite: { name: 'Graphite', accent: '#27272a', dark: '#111113', tint: '#f3f3f4' },
} as const;

/** Every font pair covers both Latin and Bangla. The storefront loads the files. */
export const FONTS = {
  modern: 'Modern',
  elegant: 'Elegant',
  friendly: 'Friendly',
} as const;

export const CORNERS = {
  square: { name: 'Square', button: '2px', xl: '2px', xxl: '3px' },
  soft: { name: 'Soft', button: '0.875rem', xl: '0.875rem', xxl: '1.25rem' },
  round: { name: 'Round', button: '99px', xl: '1.125rem', xxl: '2rem' },
} as const;

export type PaletteId = keyof typeof PALETTES;
export type FontId = keyof typeof FONTS;
export type CornerId = keyof typeof CORNERS;

const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

export const themeSchema = z.object({
  palette: z.enum(keys(PALETTES)),
  font: z.enum(keys(FONTS)),
  corners: z.enum(keys(CORNERS)),
});
export type Theme = z.infer<typeof themeSchema>;

export const DEFAULT_THEME: Theme = { palette: 'bottle', font: 'modern', corners: 'soft' };

/** CSS variables that restyle everything inside the element they are set on. */
export function themeVars(theme: Theme): Record<string, string> {
  const p = PALETTES[theme.palette];
  const c = CORNERS[theme.corners];
  return {
    '--color-brand': p.accent,
    '--color-brand-dark': p.dark,
    '--color-brand-tint': p.tint,
    '--radius-button': c.button,
    '--radius-xl': c.xl,
    '--radius-2xl': c.xxl,
  };
}
