import {
  CUSTOM_KEY,
  CUSTOM_PALETTE,
  CUSTOM_TOKENS_KEY,
  DEFAULT_PALETTE,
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
import { CUSTOM_TOKENS, DEFAULT_CUSTOM, paletteFrom, parseColor, parseCustom, type CustomColors } from './dynamicPalette'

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

function readCustom(): CustomColors {
  try {
    return parseCustom(localStorage.getItem(CUSTOM_KEY))
  } catch {
    return DEFAULT_CUSTOM
  }
}

/** Il colore principale di Statera (Indaco morbido), se non se ne conosce un altro. */
const STATERA_COLOR = '#535aa6'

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
  /** Scelte di «Personalizza». */
  custom = $state<CustomColors>(readCustom())
  /** Ultimo colore principale comunicato dal dispositivo (null = mai). */
  seed = $state<string | null>(readSeed())
  /** Colore principale quando non è scelto a mano. */
  readonly autoPrimary = $derived(this.seed ?? STATERA_COLOR)
  /** I colori della palette «Personalizzata», chiari e scuri. */
  readonly computed = $derived(paletteFrom(this.custom, this.autoPrimary))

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
    if (!accent || accent === this.seed) return false
    this.seed = accent
    try {
      localStorage.setItem(SEED_KEY, accent)
    } catch {
      // Archiviazione non disponibile: vale fino alla chiusura
    }
    return true
  }

  /** Cambia una o più scelte di «Personalizza»: si vedono subito. */
  customize(change: Partial<CustomColors>) {
    this.custom = { ...this.custom, ...change }
    try {
      localStorage.setItem(CUSTOM_KEY, JSON.stringify(this.custom))
    } catch {
      // Archiviazione non disponibile: la scelta vale fino alla chiusura
    }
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
  private applyCustom(root: HTMLElement) {
    const on = this.palette === CUSTOM_PALETTE
    const values = this.computed[this.current]
    for (const name of CUSTOM_TOKENS) {
      if (on && values[name]) root.style.setProperty(name, values[name])
      else root.style.removeProperty(name)
    }
    try {
      if (on) localStorage.setItem(CUSTOM_TOKENS_KEY, JSON.stringify(this.computed))
      else localStorage.removeItem(CUSTOM_TOKENS_KEY)
    } catch {
      // Archiviazione non disponibile
    }
  }

  private apply() {
    this.current = resolveTheme(this.pref, media?.matches ?? false)
    const root = document.documentElement
    root.dataset.theme = this.palette === CUSTOM_PALETTE ? this.computed.scheme[this.current] : this.current
    root.dataset.palette = this.palette
    this.applyCustom(root)
    // Colore della barra di sistema uguale allo sfondo del tema scelto
    const bg = getComputedStyle(root).getPropertyValue('--color-bg').trim()
    if (bg) for (const m of document.querySelectorAll('meta[name="theme-color"]')) m.setAttribute('content', bg)
  }
}

export const theme = new ThemeState()
