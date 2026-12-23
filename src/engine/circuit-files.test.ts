import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { raceIndex } from './testing'

/** Lap length in metres (bacinger/f1-circuits) and height difference (formula1.com). */
const PUBLISHED: Record<string, { length: number; climb?: number }> = {
  'Spa-Francorchamps': { length: 7004, climb: 102 },
  Spielberg: { length: 4318, climb: 63.5 },
  Suzuka: { length: 5807, climb: 40.4 },
  Austin: { length: 5514, climb: 30.9 },
  Melbourne: { length: 5278, climb: 2.6 },
  Silverstone: { length: 5891 },
  Monza: { length: 5793 },
  'Monte Carlo': { length: 3337 },
}

const circuits = [...new Set(raceIndex().map((r) => r.circuit))]
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-')

describe.each(circuits)('%s', (name) => {
  const path = `public/data/circuits/${slug(name)}.json`

  it('has a sound circuit file', () => {
    expect(existsSync(path)).toBe(true)
    const { track, z, left, right, scenery } = JSON.parse(readFileSync(path, 'utf8'))
    expect([z.length, left.length, right.length]).toEqual([track.length, track.length, track.length])

    const next = (i: number) => (i + 1) % track.length
    const steps = track.map(([x, y]: number[], i: number) => Math.hypot(track[next(i)][0] - x, track[next(i)][1] - y) / 10)
    expect(Math.min(...steps)).toBeGreaterThan(2)
    expect(Math.max(...steps)).toBeLessThan(12)
    // Raidillon, the steepest part of the calendar, climbs at about 18%.
    expect(Math.max(...steps.map((s: number, i: number) => Math.abs(z[next(i)] - z[i]) / s))).toBeLessThan(0.2)
    track.forEach((_: unknown, i: number) => {
      expect(left[i] + right[i]).toBeGreaterThan(7)
      expect(left[i] + right[i]).toBeLessThan(30)
    })

    const length = steps.reduce((a: number, b: number) => a + b, 0)
    const known = PUBLISHED[name]
    // GPS rounds off tight street corners, so an unsurveyed circuit comes out a little short.
    if (known) expect(Math.abs(length - known.length) / known.length).toBeLessThan(0.025)
    if (known?.climb) expect(Math.abs(Math.max(...z) - known.climb)).toBeLessThan(1.5)

    const rings = [...scenery.stands, ...scenery.buildings].map((b) => b.p).concat(scenery.water, scenery.woods, scenery.sand, scenery.paved)
    expect(rings.every((r: number[]) => r.length >= 6 && r.length % 2 === 0 && r.every(Number.isFinite))).toBe(true)
  })
})
