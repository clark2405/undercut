import { describe, expect, it } from 'vitest'
import { hourAt, lit, MINUTES, nextSky, SKIES } from './evening'

describe('a race into the night', () => {
  const all = Array.from({ length: 1201 }, (_, i) => hourAt(i / 10))

  it('sees the sun set half an hour after the start', () => {
    expect(hourAt(0).sun).toBeGreaterThan(5)
    expect(hourAt(28).sun).toBeGreaterThan(0)
    expect(hourAt(34).sun).toBeLessThan(0)
  })

  it('never has the sun and the floodlights at once, since one lamp stands for both', () => {
    for (const h of all) expect(h.key * h.flood).toBe(0)
    expect(all.filter((h) => h.sun < 0).every((h) => h.key === 0)).toBe(true)
  })

  it('changes without a jump, and only gets darker', () => {
    all.slice(1).forEach((h, i) => {
      const before = all[i]
      expect(h.dark).toBeGreaterThanOrEqual(before.dark)
      for (const k of ['key', 'flood', 'ambient', 'lamps', 'keep'] as const) expect(Math.abs(h[k] - before[k])).toBeLessThan(0.05 * Math.max(1, before.lamps))
      expect(h.low.r).toBeGreaterThan(0)
    })
  })

  it('keeps the first light before the start and the last one for a race that takes longer', () => {
    expect(hourAt(-5).key).toBe(hourAt(0).key)
    expect(hourAt(200)).toMatchObject({ dark: 1, flood: hourAt(MINUTES[MINUTES.length - 1]).flood })
  })

  it('has a minute for each of its reflected skies', () => {
    const whole = MINUTES.map((m) => hourAt(m).sky).filter((sky) => sky % 1 === 0)
    expect([...new Set(whole)]).toEqual(Array.from({ length: SKIES }, (_, i) => i))
  })

  it('makes one sky at the start, and the next ones when they are due or nothing moves', () => {
    expect(nextSky(0, [], false)).toBe(0)
    expect(nextSky(0, [0], false)).toBeNull()
    expect(nextSky(0.05, [0], false)).toBeNull()
    expect(nextSky(0.11, [0], false)).toBe(1)
    expect(nextSky(1.05, [0, 1], false)).toBeNull()
    expect(nextSky(0, [0], true)).toBe(1)
    expect(nextSky(0, [0, 1], true)).toBe(2)
    expect(nextSky(2, [0, 1, 2], true)).toBeNull()
  })

  it('makes the nearer sky first after a jump', () => {
    expect(nextSky(1.7, [0], false)).toBe(2)
    expect(nextSky(1.7, [0, 2], false)).toBe(1)
    expect(nextSky(2, [0], false)).toBe(2)
  })

  it('lights the coloured lamps after sunset, and fully by the middle of the race', () => {
    expect(lit(hourAt(28).dark)).toBe(0)
    expect(lit(hourAt(40).dark)).toBeGreaterThan(0.4)
    expect(lit(hourAt(46).dark)).toBeCloseTo(1)
  })
})
