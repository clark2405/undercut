import { describe, expect, it } from 'vitest'
import { hourAt, MINUTES } from './evening'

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
})
