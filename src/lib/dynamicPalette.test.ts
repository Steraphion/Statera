import { describe, expect, it } from 'vitest'
import { contrast, CUSTOM_TOKENS, DEFAULT_CUSTOM, paletteFrom, parseColor, parseCustom, READY_COLORS, type CustomColors } from './dynamicPalette'

const with_ = (o: Partial<CustomColors>, seed = '#535aa6') => paletteFrom({ ...DEFAULT_CUSTOM, ...o }, seed)
const ch = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))

describe('palette personalizzata', () => {
  it('legge i colori nei formati del browser', () => {
    expect(parseColor('rgb(0, 117, 255)')).toBe('#0075ff')
    expect(parseColor('#ABC')).toBe('#aabbcc')
    expect(parseColor('#12AB34')).toBe('#12ab34')
    for (const v of [null, '', 'AccentColor', 'rgba(0, 0, 0, 0)']) expect(parseColor(v)).toBeNull()
  })

  it('si legge sempre, qualunque combinazione di colori si scelga', () => {
    const pairs = [
      'text/bg', 'text/surface', 'text/surface-2', 'text-muted/bg', 'text-muted/surface', 'on-primary/primary', 'primary/bg', 'primary/surface',
      'accent/surface', 'accent/bg', 'accent/accent-soft', 'income/surface', 'income/bg', 'danger/surface', 'danger/bg',
    ].map((p) => p.split('/'))
    const low: string[] = []
    // Combinazioni sempre uguali a ogni prova (generatore con seme fisso), con molti grigi medi, bianchi e neri
    let n = 7
    const next = (m: number) => (n = (n * 48271) % 2147483647) % m
    const levels = ['00', '40', '77', '80', 'aa', 'ff']
    const any = () => (next(4) === 0 ? null : next(3) === 0 ? '#' + levels[next(6)].repeat(3) : '#' + levels[next(6)] + levels[next(6)] + levels[next(6)])
    const ground = () => ({ bg: any(), surface: any(), balance: any(), text: any() })
    for (let i = 0; i < 800; i++) {
      const o: CustomColors = {
        primary: any(), fab: any(), accent: any(), income: any(), expense: '#' + levels[next(6)].repeat(3),
        light: ground(), dark: ground(), contrast: i % 2 ? 'alto' : 'normale',
      }
      const p = paletteFrom(o, any() ?? '#535aa6')
      const min = i % 2 ? 7 : 4.5
      for (const t of [p.light, p.dark]) {
        const need = (a: string, b2: string, m: number) => {
          const v = contrast(t[a as `--${string}`], t[b2 as `--${string}`])
          if (!(v >= m)) low.push(`${JSON.stringify(o)} ${a}/${b2} ${v}`)
        }
        for (const [a, b2] of [...pairs, ['expense', 'surface'], ['expense', 'bg']]) need(`--color-${a}`, `--color-${b2}`, min)
        need('--toast-action', '--toast-bg', 4.5)
        need('--toast-text', '--toast-bg', 4.5)
        need('--color-on-fab', '--color-fab', 4.5)
        need('--color-on-balance', '--color-balance', 4.5)
        need('--color-on-danger', '--color-danger', 4.5)
      }
    }
    expect(low.slice(0, 5)).toEqual([])
  })

  it('il colore scelto cambia solo se serve a leggerlo', () => {
    expect(with_({ primary: '#8a1c1c' }).light['--color-primary']).toBe('#8a1c1c')
    const yellow = with_({ primary: '#ffe14d', fab: '#ffe14d' }).light
    expect(yellow['--color-primary']).not.toBe('#ffe14d')
    expect(yellow['--color-fab']).toBe('#ffe14d')
    const mine = { bg: '#fdf1dc', surface: '#fffaf0', balance: '#ffcc00', text: '#3b2a1a' }
    expect(with_({ light: mine }).light).toMatchObject({
      '--color-bg': mine.bg, '--color-surface': mine.surface, '--color-balance': mine.balance, '--color-text': mine.text, '--color-on-balance': '#000000',
    })
  })

  it('ogni tema ha i suoi sfondi; uno sfondo scuro nel tema chiaro usa le ombre dello scuro', () => {
    const p = with_({ light: { ...DEFAULT_CUSTOM.light, bg: '#101830' } })
    expect(p.dark).toEqual(with_({}).dark)
    expect(p.scheme).toEqual({ light: 'dark', dark: 'dark' })
    expect(with_({}).scheme).toEqual({ light: 'light', dark: 'dark' })
  })

  it('le voci automatiche seguono il principale', () => {
    const base = with_({}, '#107c10')
    expect(base.light['--color-fab']).toBe(base.light['--color-primary'])
    expect(base.light['--color-balance']).toBe(base.light['--color-primary'])
    expect(base.light['--color-expense']).toBeUndefined()
    expect(with_({ primary: '#aa2200' }, '#107c10').light['--color-primary']).toBe('#aa2200')
  })

  it('le scelte salvate rovinate tornano a quelle iniziali', () => {
    for (const v of [null, '', '{', 'null', '[]', '{"primary":"url(x)","light":{"bg":"boh"},"dark":3}']) expect(parseCustom(v)).toEqual(DEFAULT_CUSTOM)
    const mine: CustomColors = { ...DEFAULT_CUSTOM, primary: '#112233', dark: { bg: '#000000', surface: null, balance: null, text: '#ffffff' }, contrast: 'alto' }
    expect(parseCustom(JSON.stringify(mine))).toEqual(mine)
  })

  it('colori pronti tutti diversi', () => {
    expect(new Set(READY_COLORS.map((r) => r.color)).size).toBe(READY_COLORS.length)
  })

  it('scrive tutti i token delle altre palette, e solo quelli che poi toglie', async () => {
    const { readFileSync } = await import('node:fs')
    const css = readFileSync(new URL('../styles/tokens.css', import.meta.url), 'utf8')
    const block = css.slice(css.indexOf("[data-palette='petrolio'] {")).split('}')[0]
    const names = [...block.matchAll(/(--[a-z0-9-]+):/g)].map((m) => m[1]).sort()
    const p = with_({})
    expect(names.length).toBeGreaterThan(10)
    for (const t of [p.light, p.dark]) expect(Object.keys(t)).toEqual(expect.arrayContaining(names))
    expect(Object.keys(with_({ income: '#ff0000', expense: '#0000ff' }).dark).sort()).toEqual([...CUSTOM_TOKENS].sort())
  })
})
