import {
  DEFAULT_PALETTE,
  DEVICE_PALETTE,
  DEVICE_TOKENS_KEY,
  PALETTE_KEY,
  parsePalette,
  parseThemePref,
  resolveTheme,
  SEED_KEY,
  systemAccent,
  THEME_KEY,
  type PaletteId,
  type Theme,
  type ThemePref,
} from './theme'
import { paletteFrom, parseColor } from './dynamicPalette'

/*
 * Tema e palette dell'app. Le scelte valgono per il dispositivo (tutti i profili) e stanno in
 * localStorage, così public/tema.js le applica prima che la pagina compaia. Sono negli attributi
 * data-theme e data-palette di <html>: tokens.css cambia i colori con :root[data-theme='dark'] e
 * [data-palette='…'].
 */
function read(): ThemePref {
  try {
    return parseThemePref(localStorage.getItem(THEME_KEY))
  } catch {
    return 'auto'
  }
}

function readPalette(): PaletteId {
  try {
    return parsePalette(localStorage.getItem(PALETTE_KEY))
  } catch {
    return DEFAULT_PALETTE
  }
}

function readSeed(): string | null {
  try {
    return parseColor(localStorage.getItem(SEED_KEY))
  } catch {
    return null
  }
}

/** Il colore del sistema adesso, o null se il browser non lo comunica. */
function readAccent(): string | null {
  if (typeof document === 'undefined' || !CSS.supports('color', 'AccentColor')) return null
  // Solo l'app installata lo riceve: in una scheda la risposta è sempre quella fissa
  if (!matchMedia('(display-mode: standalone)').matches) return null
  const el = document.createElement('span')
  el.style.color = 'AccentColor'
  document.documentElement.append(el)
  const c = getComputedStyle(el).color
  el.remove()
  return systemAccent(c)
}

const media = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null

class ThemeState {
  pref = $state<ThemePref>(read())
  current = $state<Theme>('light')
  palette = $state<PaletteId>(readPalette())
  /** Colore primario da cui nasce la palette «Dal dispositivo» (null = non ancora indicato). */
  seed = $state<string | null>(readSeed())
  /** Il browser comunica il colore del sistema: la palette lo segue da sola. */
  follows = $state(false)
  readonly device = $derived(paletteFrom(this.seed ?? '#535aa6'))

  start() {
    this.syncAccent()
    this.apply()
    media?.addEventListener('change', () => this.apply())
    // Il colore del sistema può cambiare mentre l'app è in secondo piano (sfondo nuovo, impostazioni)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.syncAccent()) this.apply()
    })
  }

  /** Rilegge il colore del sistema; true se è cambiato. */
  private syncAccent(): boolean {
    const accent = readAccent()
    this.follows = accent !== null
    if (!accent || accent === this.seed) return false
    this.saveSeed(accent)
    return true
  }

  private saveSeed(color: string) {
    this.seed = color
    try {
      localStorage.setItem(SEED_KEY, color)
    } catch {
      // Archiviazione non disponibile: la scelta vale fino alla chiusura
    }
  }

  /** Colore primario indicato a mano (dove il browser non comunica quello del sistema). */
  setSeed(color: string) {
    const c = parseColor(color)
    if (!c) return
    this.saveSeed(c)
    this.apply()
  }

  set(pref: ThemePref) {
    this.pref = pref
    try {
      if (pref === 'auto') localStorage.removeItem(THEME_KEY)
      else localStorage.setItem(THEME_KEY, pref)
    } catch {
      // Archiviazione non disponibile: la scelta vale fino alla chiusura
    }
    this.apply()
  }

  setPalette(id: PaletteId) {
    this.palette = id
    try {
      if (id === DEFAULT_PALETTE) localStorage.removeItem(PALETTE_KEY)
      else localStorage.setItem(PALETTE_KEY, id)
    } catch {
      // Archiviazione non disponibile: la scelta vale fino alla chiusura
    }
    this.apply()
  }

  /** I colori calcolati vanno sullo stile di <html>, sopra quelli di tokens.css; con le altre palette si tolgono. */
  private applyDevice(root: HTMLElement) {
    const on = this.palette === DEVICE_PALETTE
    for (const [name, value] of Object.entries(this.device[this.current])) {
      if (on) root.style.setProperty(name, value)
      else root.style.removeProperty(name)
    }
    try {
      if (on) localStorage.setItem(DEVICE_TOKENS_KEY, JSON.stringify(this.device))
      else localStorage.removeItem(DEVICE_TOKENS_KEY)
    } catch {
      // Archiviazione non disponibile
    }
  }

  private apply() {
    this.current = resolveTheme(this.pref, media?.matches ?? false)
    const root = document.documentElement
    root.dataset.theme = this.current
    root.dataset.palette = this.palette
    this.applyDevice(root)
    // Colore della barra di sistema uguale allo sfondo del tema scelto
    const bg = getComputedStyle(root).getPropertyValue('--color-bg').trim()
    if (bg) for (const m of document.querySelectorAll('meta[name="theme-color"]')) m.setAttribute('content', bg)
  }
}

export const theme = new ThemeState()
