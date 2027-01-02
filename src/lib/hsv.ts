/** Ruota dei colori (ColorWheel): tinta 0–360, saturazione e luminosità 0–1. Logica pura, testata. */
export interface Hsv {
  h: number
  s: number
  v: number
}

const clamp = (x: number) => Math.min(1, Math.max(0, x))

export function hsvToHex({ h, s, v }: Hsv): string {
  const part = (n: number) => {
    const k = (n + h / 60) % 6
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255)
  }
  return '#' + [part(5), part(3), part(1)].map((x) => x.toString(16).padStart(2, '0')).join('')
}

/** Di un grigio la tinta non esiste (e del nero nemmeno la saturazione): restano quelle di `keep`, così il segno non salta. */
export function hexToHsv(hex: string, keep: Hsv = { h: 0, s: 0, v: 0 }): Hsv {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const v = Math.max(r, g, b)
  const d = v - Math.min(r, g, b)
  if (v === 0) return { ...keep, v: 0 }
  if (d === 0) return { h: keep.h, s: 0, v }
  const h = v === r ? (g - b) / d : v === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: (h * 60 + 360) % 360, s: d / v, v }
}

/** Punto toccato, misurato dal centro in raggi (x a destra, y in basso); fuori dal cerchio vale il bordo. Rosso in alto. */
export function pointToHs(x: number, y: number): { h: number; s: number } {
  return { h: ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360, s: clamp(Math.hypot(x, y)) }
}

export function hsToPoint(h: number, s: number): { x: number; y: number } {
  const a = (h * Math.PI) / 180
  return { x: Math.sin(a) * s, y: -Math.cos(a) * s }
}

/** Codice scritto a mano: con o senza #, 3 o 6 cifre. */
export function parseCode(text: string): string | null {
  const t = text.trim().replace(/^#/, '').toLowerCase()
  if (/^[0-9a-f]{6}$/.test(t)) return '#' + t
  if (/^[0-9a-f]{3}$/.test(t)) return '#' + [...t].map((c) => c + c).join('')
  return null
}
