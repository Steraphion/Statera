/**
 * Palette «Personalizzata» (Altro → Aspetto → Personalizza). Logica pura, testata.
 * Da pochi colori scelti nascono tutti i token, in chiaro e in scuro: dei colori si tengono tinta e intensità e si
 * sposta la luminosità solo quanto serve a leggere (WCAG: 4,5:1, oppure 7:1 con «Contrasto alto»).
 */

export type Tokens = Record<`--${string}`, string>
export type ThemeName = 'light' | 'dark'
export interface DynamicPalette {
  light: Tokens
  dark: Tokens
  /** Chiaro o scuro secondo gli sfondi scelti: con uno sfondo scuro anche il tema chiaro usa ombre e icone dello scuro. */
  scheme: Record<ThemeName, ThemeName>
}

type Rgb = [number, number, number]

/** '#rrggbb', '#rgb' o 'rgb(r, g, b)' → '#rrggbb' minuscolo; null se non è un colore pieno. */
export function parseColor(v: string | null | undefined): string | null {
  const s = (v ?? '').trim().toLowerCase()
  if (/^#[0-9a-f]{6}$/.test(s)) return s
  if (/^#[0-9a-f]{3}$/.test(s)) return '#' + [...s.slice(1)].map((c) => c + c).join('')
  const m = /^rgb\((\d{1,3}), ?(\d{1,3}), ?(\d{1,3})\)$/.exec(s)
  return m ? toHex(m.slice(1).map((n) => Math.min(255, Number(n)) / 255) as Rgb) : null
}

function toHex(rgb: Rgb): string {
  return '#' + rgb.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')).join('')
}

const toLinear = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
const fromLinear = (x: number) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)

function linear(hex: string): Rgb {
  return [1, 3, 5].map((i) => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255)) as Rgb
}

/** Contrasto WCAG tra due colori '#rrggbb' (1–21). */
export function contrast(a: string, b: string): number {
  const lum = (h: string) => {
    const [r, g, bl] = linear(h)
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Luminosità, intensità (chroma) e tinta (radianti) in OKLCH: uno spazio in cui la stessa luminosità appare uguale a occhio. */
function parts(hex: string): { l: number; c: number; h: number } {
  const [r, g, b] = linear(hex)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(x, y), h: Math.atan2(y, x) }
}

/** OKLCH → '#rrggbb'; se lo schermo non può mostrarlo si abbassa l'intensità, mai la tinta. */
function oklch(light: number, chroma: number, h: number): string {
  for (let c = chroma; ; c = Math.max(0, c - 0.004)) {
    const x = c * Math.cos(h)
    const y = c * Math.sin(h)
    const l = (light + 0.3963377774 * x + 0.2158037573 * y) ** 3
    const m = (light - 0.1055613458 * x - 0.0638541728 * y) ** 3
    const s = (light - 0.0894841775 * x - 1.291485548 * y) ** 3
    const rgb: Rgb = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ]
    if (c === 0 || rgb.every((v) => v >= -0.0005 && v <= 1.0005)) return toHex(rgb.map((v) => fromLinear(Math.max(0, v))) as Rgb)
  }
}

/** I token come attributo `style`, per le anteprime. */
export function tokensStyle(t: Tokens): string {
  return Object.entries(t).map(([k, v]) => `${k}:${v}`).join(';')
}

/** Colori che ogni tema ha per conto suo. Un colore null è automatico. */
export interface GroundColors {
  /** Sfondo della schermata. */
  bg: string | null
  /** Riquadri (schede, righe, campi). */
  surface: string | null
  /** Riquadro dell'importo principale (saldo del mese, patrimonio). */
  balance: string | null
  text: string | null
}

/** Scelte di «Personalizza». */
export interface CustomColors {
  /** Da cui nasce tutto il resto; null = quello del dispositivo, se si conosce, altrimenti quello di Statera. */
  primary: string | null
  /** Pulsante +; null = come il principale. */
  fab: string | null
  /** Icone, link e simboli attivi; null = come il principale. */
  accent: string | null
  income: string | null
  expense: string | null
  light: GroundColors
  dark: GroundColors
  contrast: 'normale' | 'alto'
}

const AUTO: GroundColors = { bg: null, surface: null, balance: null, text: null }
export const DEFAULT_CUSTOM: CustomColors = {
  primary: null,
  fab: null,
  accent: null,
  income: null,
  expense: null,
  light: AUTO,
  dark: AUTO,
  contrast: 'normale',
}

/** Legge le scelte salvate: un valore mancante o non valido torna a quello iniziale. */
export function parseCustom(json: string | null): CustomColors {
  const object = (x: unknown) => (x && typeof x === 'object' ? (x as Record<string, unknown>) : {})
  const color = (x: unknown) => (typeof x === 'string' ? parseColor(x) : null)
  const ground = (x: unknown): GroundColors => {
    const g = object(x)
    return { bg: color(g.bg), surface: color(g.surface), balance: color(g.balance), text: color(g.text) }
  }
  let v: Record<string, unknown> = {}
  try {
    v = object(JSON.parse(json ?? '{}'))
  } catch {
    // Testo rovinato: si riparte dalle scelte iniziali
  }
  return {
    primary: color(v.primary),
    fab: color(v.fab),
    accent: color(v.accent),
    income: color(v.income),
    expense: color(v.expense),
    light: ground(v.light),
    dark: ground(v.dark),
    contrast: v.contrast === 'alto' ? 'alto' : 'normale',
  }
}

/** Verde delle entrate, se non se ne sceglie un altro (come nella palette Indaco morbido). */
export const INCOME = { light: '#037e52', dark: '#31d78c' }

/** Colori pronti proposti in «Personalizza»: [nome, tinta in gradi, luminosità, intensità]. */
const READY: [string, number, number, number][] = [
  ['Rosso', 25, 0.58, 0.2],
  ['Arancio', 50, 0.68, 0.18],
  ['Ambra', 80, 0.78, 0.16],
  ['Lime', 125, 0.74, 0.18],
  ['Verde', 150, 0.6, 0.15],
  ['Acqua', 195, 0.64, 0.11],
  ['Azzurro', 235, 0.66, 0.14],
  ['Blu', 260, 0.55, 0.2],
  ['Viola', 300, 0.55, 0.2],
  ['Magenta', 340, 0.6, 0.21],
  ['Grigio', 260, 0.55, 0.02],
]
export const READY_COLORS = READY.map(([name, deg, l, c]) => ({ name, color: oklch(l, c, (deg * Math.PI) / 180) }))

/** Tutti i token che la palette può scrivere su <html> (e che vanno tolti tornando a un'altra). */
export const CUSTOM_TOKENS = [
  '--color-bg',
  '--color-surface',
  '--color-surface-2',
  '--color-border',
  '--color-text',
  '--color-text-muted',
  '--color-primary',
  '--color-on-primary',
  '--color-accent',
  '--color-accent-soft',
  '--color-income',
  '--color-fab',
  '--color-on-fab',
  '--color-balance',
  '--color-on-balance',
  '--toast-bg',
  '--toast-text',
  '--toast-action',
  '--color-danger',
  '--color-on-danger',
  '--status-warning',
  // Solo se si sceglie un colore per entrate o uscite
  '--color-expense',
  '--color-expense-icon',
  '--chart-income',
  '--chart-expense',
] as const

/** Errori e avvisi: gli stessi di tokens.css, spostati solo se con gli sfondi scelti si leggerebbero male. */
const ALERTS = { light: { danger: '#b33736', warning: '#a86a00' }, dark: { danger: '#f58b84', warning: '#f2b13c' } }

/** `seed`: il colore principale quando non è scelto a mano. */
export function paletteFrom(o: CustomColors, seed: string): DynamicPalette {
  const light = themeTokens(o, seed, 'light')
  const dark = themeTokens(o, seed, 'dark')
  return { light: light.tokens, dark: dark.tokens, scheme: { light: light.scheme, dark: dark.scheme } }
}

function themeTokens(o: CustomColors, seed: string, theme: ThemeName): { tokens: Tokens; scheme: ThemeName } {
  const own = o[theme]
  const high = o.contrast === 'alto'
  const min = high ? 7 : 4.5
  const main = o.primary ?? seed
  // Si scrive chiaro su scuro o scuro su chiaro? Lo decide lo sfondo scelto, altrimenti il tema
  const anchor = own.bg ?? own.surface
  const up = anchor ? contrast('#ffffff', anchor) > contrast('#000000', anchor) : theme === 'dark'
  const scheme: ThemeName = up ? 'dark' : 'light'
  const pole = up ? '#ffffff' : '#000000'

  const { c, h } = parts(main)
  // Un grigio resta grigio: anche i fondi perdono la sfumatura
  const k = Math.min(1, c / 0.1)
  const tint = (light: number, chroma: number) => oklch(light, chroma * k, h)
  /** Sposta la luminosità finché vale `ok`; un colore che va già bene resta identico. */
  const move = (color: string, step: number, ok: (x: string) => boolean) => {
    const p = parts(color)
    let l = p.l
    let out = color
    while (!ok(out) && (step > 0 ? l < 1 : l > 0)) out = oklch((l += step), p.c, p.h)
    return out
  }
  /** Il colore, reso più chiaro (o più scuro) quanto basta per leggersi su tutti i fondi dati. */
  const readable = (color: string, against: string[], lighter = up) =>
    move(color, lighter ? 0.01 : -0.01, (x) => against.every((a) => contrast(x, a) >= min))
  /** Un fondo su cui si possa scrivere, con un margine per le scritte non bianche o nere. */
  const ground = (color: string) => move(color, up ? -0.01 : 0.01, (x) => contrast(pole, x) >= min * 1.15)
  /** Stesso colore, più chiaro o più scuro. */
  const shift = (color: string, by: number, chroma = 1) => {
    const p = parts(color)
    return oklch(Math.min(1, Math.max(0, p.l + by)), p.c * chroma, p.h)
  }

  let bg = own.bg
  let surface = own.surface
  if (!bg && !surface) {
    bg = up ? tint(0.17, 0.014) : tint(0.972, 0.008)
    surface = up ? tint(0.215, 0.018) : '#ffffff'
  } else if (!surface) surface = shift(bg!, up || parts(bg!).l < 0.97 ? 0.045 : -0.03, 0.8)
  else if (!bg) bg = shift(surface, up && parts(surface).l < 0.08 ? 0.1 : -0.035)
  bg = ground(bg!)
  surface = ground(surface)
  const surface2 = ground(shift(surface, up ? 0.05 : -0.065))
  const border = shift(surface2, (up ? 0.045 : -0.03) * (high ? 5 : 1))
  const grounds = [bg, surface]
  const on = up ? bg : '#ffffff'

  const text = readable(own.text ?? (up ? tint(high ? 0.985 : 0.955, 0.006) : tint(high ? 0.15 : 0.22, 0.02)), [...grounds, surface2])
  const muted = readable(own.text ? shift(text, up ? -0.2 : 0.25) : up ? tint(0.74, 0.02) : tint(0.5, 0.025), [...grounds, surface2])
  // Nel tema scuro un principale automatico parte già schiarito, come nelle altre palette
  const primary = readable(up && !o.primary ? oklch(0.78, Math.min(c, 0.14), h) : main, [...grounds, on])
  const accentFrom = o.accent ?? primary
  const a = parts(accentFrom)
  const level = parts(surface).l
  const soft = ground(oklch(up ? Math.max(0.31, level + 0.08) : Math.min(0.94, level - 0.05), Math.min(a.c, up ? 0.07 : 0.035), a.h))
  const accent = readable(accentFrom, [...grounds, soft])
  // Su questi il colore resta esattamente quello scelto: si adatta ciò che c'è scritto sopra
  const over = (x: string) => (contrast('#ffffff', x) >= 4.5 ? '#ffffff' : '#000000')
  const fab = o.fab ?? primary
  const balance = own.balance ?? (up ? soft : primary)
  const income = readable(o.income ?? INCOME[scheme], grounds)
  const danger = readable(ALERTS[scheme].danger, grounds)

  const tokens: Tokens = {
    '--color-bg': bg,
    '--color-surface': surface,
    '--color-surface-2': surface2,
    '--color-border': border,
    '--color-text': text,
    '--color-text-muted': muted,
    '--color-primary': primary,
    '--color-on-primary': on,
    '--color-accent': accent,
    '--color-accent-soft': soft,
    '--color-income': income,
    '--color-fab': fab,
    '--color-on-fab': o.fab ? over(fab) : on,
    '--color-balance': balance,
    '--color-on-balance': own.balance ? over(balance) : up ? readable(text, [soft]) : on,
    '--toast-bg': text,
    '--toast-text': over(text),
    '--toast-action': readable(main, [text], over(text) === '#ffffff'),
    '--color-danger': danger,
    '--color-on-danger': over(danger),
    '--status-warning': readable(ALERTS[scheme].warning, grounds),
  }
  if (o.income) tokens['--chart-income'] = income
  if (o.expense) {
    const e = readable(o.expense, grounds)
    tokens['--color-expense'] = e
    tokens['--color-expense-icon'] = e
    tokens['--chart-expense'] = e
  }
  return { tokens, scheme }
}
