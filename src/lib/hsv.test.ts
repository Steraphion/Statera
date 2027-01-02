import { describe, expect, it } from 'vitest'
import { hexToHsv, hsToPoint, hsvToHex, parseCode, pointToHs } from './hsv'

describe('ruota dei colori', () => {
  it('andata e ritorno senza perdere il colore', () => {
    const lv = ['00', '01', '33', '80', 'c7', 'ff']
    for (const r of lv) for (const g of lv) for (const b of lv) {
      const x = `#${r}${g}${b}`
      expect(hsvToHex(hexToHsv(x))).toBe(x)
    }
    expect(hsvToHex({ h: 360, s: 1, v: 1 })).toBe('#ff0000')
  })
  it('grigio e nero conservano la tinta di prima', () => {
    expect(hexToHsv('#808080', { h: 200, s: 1, v: 1 })).toMatchObject({ h: 200, s: 0 })
    expect(hexToHsv('#000000', { h: 200, s: 0.7, v: 1 })).toEqual({ h: 200, s: 0.7, v: 0 })
  })
  it('punto sulla ruota', () => {
    expect(pointToHs(0, -1)).toEqual({ h: 0, s: 1 })
    expect(pointToHs(3, 0)).toEqual({ h: 90, s: 1 })
    const p = hsToPoint(210, 0.5)
    expect(pointToHs(p.x, p.y).h).toBeCloseTo(210)
    expect(pointToHs(p.x, p.y).s).toBeCloseTo(0.5)
  })
  it('codice scritto a mano', () => {
    expect(parseCode(' 1A73E8 ')).toBe('#1a73e8')
    expect(parseCode('#fa0')).toBe('#ffaa00')
    for (const t of ['', '#12', '12345g', 'rosso']) expect(parseCode(t)).toBeNull()
  })
})
