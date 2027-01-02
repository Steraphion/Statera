import { parseColor } from './dynamicPalette'

/** Tema scelto: automatico (come il sistema), chiaro o scuro. Logica pura, testata. */
export type ThemePref = 'auto' | 'light' | 'dark'
export type Theme = 'light' | 'dark'

export const THEME_KEY = 'statera.tema'

export function parseThemePref(v: string | null | undefined): ThemePref {
  return v === 'light' || v === 'dark' ? v : 'auto'
}

export function resolveTheme(pref: ThemePref, systemDark: boolean): Theme {
  return pref === 'auto' ? (systemDark ? 'dark' : 'light') : pref
}

/** Palette di colori (Altro → Aspetto → Colori). Ognuna ha valori chiari e scuri in tokens.css. */
export const PALETTES = [
  { id: 'indaco', name: 'Indaco morbido' },
  { id: 'zafferano', name: 'Blu, oliva e zafferano' },
  { id: 'petrolio', name: 'Petrolio' },
  { id: 'ciclamino', name: 'Ciclamino' },
  { id: 'ottone', name: 'Ardesia e ottone' },
  { id: 'lime', name: 'Notte e lime' },
] as const

/** Palette nata dalle scelte di «Personalizza» (src/lib/dynamicPalette.ts): non ha valori in tokens.css. */
export const CUSTOM_PALETTE = 'personale'
/** Le scelte di «Personalizza» (CustomColors). */
export const CUSTOM_KEY = 'statera.coloriPersonali'
/** L'ultimo colore letto dal sistema: serve dove il browser non lo ripete (es. Statera aperta in una scheda). */
export const SEED_KEY = 'statera.coloreDispositivo'
/** Valori già calcolati ({ light, dark }): public/tema.js li applica prima che la pagina compaia. */
export const CUSTOM_TOKENS_KEY = 'statera.coloriCalcolati'

/**
 * Il colore del sistema letto con la parola CSS `AccentColor`. Chrome ed Edge lo danno solo all'app installata
 * (su PC dalla versione 150; su Android non ancora) e altrimenti rispondono con un blu fisso, che non conta.
 */
export function systemAccent(read: string | null): string | null {
  const c = parseColor(read)
  return c === '#0075ff' ? null : c
}

export type PaletteId = (typeof PALETTES)[number]['id'] | typeof CUSTOM_PALETTE
export const DEFAULT_PALETTE: PaletteId = 'indaco'
export const PALETTE_KEY = 'statera.colori'

export function parsePalette(v: string | null | undefined): PaletteId {
  return v === CUSTOM_PALETTE || PALETTES.some((p) => p.id === v) ? (v as PaletteId) : DEFAULT_PALETTE
}
