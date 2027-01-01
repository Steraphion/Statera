/**
 * Palette ricavata da un colore primario (Altro → Aspetto → «Dal dispositivo»). Logica pura, testata.
 * Dal colore si prendono tinta e intensità; la luminosità di ogni token si sposta finché i contrasti sono quelli
 * delle altre palette (WCAG AA), così qualsiasi colore resta leggibile, in chiaro e in scuro.
 */

export type Tokens = Record<`--${string}`, string>
export interface DynamicPalette {
  light: Tokens
  dark: Tokens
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

/** Intensità (chroma) e tinta (radianti) in OKLCH: uno spazio in cui la stessa luminosità appare uguale a occhio. */
function chromaHue(hex: string): { c: number; h: number } {
  const [r, g, b] = linear(hex)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return { c: Math.hypot(x, y), h: Math.atan2(y, x) }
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

export function paletteFrom(seed: string): DynamicPalette {
  const { c, h } = chromaHue(seed)
  // Un grigio resta grigio: anche i fondi perdono la sfumatura
  const k = Math.min(1, c / 0.1)
  const tint = (light: number, chroma: number) => oklch(light, chroma * k, h)
  /** Sposta la luminosità da `light` finché il colore contrasta almeno 4,5:1 con tutti gli altri. */
  const readable = (light: number, step: number, chroma: number, against: string[]) => {
    let l = light
    let out = oklch(l, chroma, h)
    while (against.some((a) => contrast(out, a) < 4.5) && l > 0 && l < 1) out = oklch((l += step), chroma, h)
    return out
  }

  const bg = tint(0.972, 0.008)
  const text = tint(0.22, 0.03)
  const soft = tint(0.94, 0.035)
  const primary = readable(0.54, -0.01, c, ['#ffffff', bg, soft])
  const dBg = tint(0.17, 0.014)
  const dSurface = tint(0.215, 0.018)
  const dSoft = tint(0.33, 0.07)
  const dText = tint(0.955, 0.008)
  const dPrimary = readable(0.78, 0.01, Math.min(c, 0.14), [dBg, dSurface, dSoft])

  const light: Tokens = {
    '--color-bg': bg,
    '--color-surface': '#ffffff',
    '--color-surface-2': tint(0.935, 0.014),
    '--color-border': tint(0.905, 0.016),
    '--color-text': text,
    '--color-text-muted': readable(0.5, -0.01, 0.03 * k, ['#ffffff', bg]),
    '--color-primary': primary,
    '--color-on-primary': '#ffffff',
    '--color-accent': primary,
    '--color-accent-soft': soft,
    '--color-income': '#037e52',
    '--color-fab': primary,
    '--color-on-fab': '#ffffff',
    '--toast-bg': text,
    '--toast-text': '#ffffff',
    '--toast-action': readable(0.78, 0.01, Math.min(c, 0.14), [text]),
  }
  const dark: Tokens = {
    '--color-bg': dBg,
    '--color-surface': dSurface,
    '--color-surface-2': tint(0.265, 0.02),
    '--color-border': tint(0.31, 0.022),
    '--color-text': dText,
    '--color-text-muted': readable(0.74, 0.01, 0.025 * k, [dBg, dSurface]),
    '--color-primary': dPrimary,
    '--color-on-primary': dBg,
    '--color-accent': dPrimary,
    '--color-accent-soft': dSoft,
    '--color-income': '#31d78c',
    '--color-fab': dPrimary,
    '--color-on-fab': dBg,
    '--toast-bg': dText,
    '--toast-text': dBg,
    '--toast-action': readable(0.54, -0.01, c, [dText]),
  }
  return { light, dark }
}
