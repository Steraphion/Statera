import { describe, expect, it } from 'vitest'
import { contrast, paletteFrom, parseColor, type Tokens } from './dynamicPalette'

describe('palette dal colore primario', () => {
  it('legge i colori nei formati del browser', () => {
    expect(parseColor('rgb(0, 117, 255)')).toBe('#0075ff')
    expect(parseColor('#ABC')).toBe('#aabbcc')
    expect(parseColor('#12AB34')).toBe('#12ab34')
    for (const v of [null, '', 'AccentColor', 'rgba(0, 0, 0, 0)']) expect(parseColor(v)).toBeNull()
  })

  it('contrasti a norma per qualsiasi colore, chiaro e scuro', () => {
    const pairs: [string, string][] = [
      ['text', 'bg'], ['text', 'surface'], ['text-muted', 'bg'], ['text-muted', 'surface'], ['on-primary', 'primary'],
      ['accent', 'surface'], ['accent', 'accent-soft'], ['income', 'surface'], ['on-fab', 'fab'], ['primary', 'bg'],
    ]
    const low: string[] = []
    const levels = ['00', '55', 'aa', 'ff']
    for (const r of levels) for (const g of levels) for (const b of levels) {
      const p = paletteFrom(`#${r}${g}${b}`)
      for (const [name, t] of Object.entries(p) as [string, Tokens][]) {
        expect(Object.values(t).every((v) => /^#[0-9a-f]{6}$/.test(v))).toBe(true)
        for (const [x, y] of pairs) {
          const v = contrast(t[`--color-${x}`], t[`--color-${y}`])
          if (v < 4.5) low.push(`${r}${g}${b} ${name} ${x}/${y} ${v.toFixed(2)}`)
        }
        if (contrast(t['--toast-action'], t['--toast-bg']) < 4.5) low.push(`${r}${g}${b} ${name} toast`)
      }
    }
    expect(low).toEqual([])
  })

  it('conserva la tinta; un grigio resta grigio', () => {
    const red = paletteFrom('#d02020').light['--color-primary']
    const ch = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
    expect(ch(red)[0]).toBeGreaterThan(ch(red)[2] + 80)
    const grey = ch(paletteFrom('#808080').dark['--color-primary'])
    expect(Math.max(...grey) - Math.min(...grey)).toBeLessThanOrEqual(2)
  })

  it('stessi token delle altre palette', async () => {
    const { readFileSync } = await import('node:fs')
    const css = readFileSync(new URL('../styles/tokens.css', import.meta.url), 'utf8')
    const block = css.slice(css.indexOf("[data-palette='petrolio'] {")).split('}')[0]
    const names = [...block.matchAll(/(--[a-z0-9-]+):/g)].map((m) => m[1]).sort()
    const p = paletteFrom('#3366cc')
    expect(Object.keys(p.light).sort()).toEqual(names)
    expect(Object.keys(p.dark).sort()).toEqual(names)
  })
})
