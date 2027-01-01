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

/** Palette ricavata dal colore primario del dispositivo (src/lib/dynamicPalette.ts): non ha valori in tokens.css. */
export const DEVICE_PALETTE = 'dispositivo'
/** Colore primario: l'ultimo letto dal sistema, o quello indicato a mano dove il browser non lo comunica. */
export const SEED_KEY = 'statera.colorePrimario'
/** Valori già calcolati ({ light, dark }): public/tema.js li applica prima che la pagina compaia. */
export const DEVICE_TOKENS_KEY = 'statera.coloriDispositivo'

/**
 * Il colore del sistema letto con la parola CSS `AccentColor`. Chrome ed Edge lo danno solo all'app installata
 * (su PC dalla versione 150; su Android non ancora) e altrimenti rispondono con un blu fisso, che non conta.
 */
export function systemAccent(read: string | null): string | null {
  const c = parseColor(read)
  return c === '#0075ff' ? null : c
}

export type PaletteId = (typeof PALETTES)[number]['id'] | typeof DEVICE_PALETTE
export const DEFAULT_PALETTE: PaletteId = 'indaco'
export const PALETTE_KEY = 'statera.colori'

export function parsePalette(v: string | null | undefined): PaletteId {
  return v === DEVICE_PALETTE || PALETTES.some((p) => p.id === v) ? (v as PaletteId) : DEFAULT_PALETTE
}
