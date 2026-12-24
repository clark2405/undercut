import { describe, expect, it } from 'vitest'
import { PitStops, stood } from './pitstops'
import { loadFromDisk, raceIndex } from './testing'

describe.each(raceIndex().map((r) => r.id))('pit stops of %s', async (id) => {
  const replay = await loadFromDisk(id)
  const pits = new PitStops(replay)
  const { drivers, laps } = { ...replay.meta, laps: replay.meta.drivers.map((d) => d.laps) }

  it('has one stop for every visit in the timing, in order', () => {
    pits.stops.forEach((stops, car) => {
      expect(stops.length).toBeLessThanOrEqual(drivers[car].pits.length)
      stops.forEach((s, i) => {
        if (s.exit !== null) expect(s.exit).toBeGreaterThan(s.enter)
        if (i) expect(s.enter).toBeGreaterThanOrEqual(stops[i - 1].exit ?? Infinity)
      })
    })
  })

  it('only counts standing time inside the visit', () => {
    for (const s of pits.stops.flat()) {
      for (const { from, to } of s.stands) {
        expect(to).toBeGreaterThanOrEqual(from)
        expect(from).toBeGreaterThanOrEqual(s.enter - 0.5)
        if (s.exit !== null) expect(to).toBeLessThanOrEqual(s.exit + 0.5)
      }
      if (s.box) expect(s.stands).toContain(s.box)
      if (s.kind === 'through') expect(s.box).toBeNull()
    }
  })

  it('fits tyres the car really used on its laps', () => {
    pits.stops.forEach((stops, car) => {
      const used = new Set([...laps[car].map((l) => l.tyre), drivers[car].lastTyre])
      for (const s of stops) if (s.changed && s.to) expect([...used]).toContain(s.to.tyre)
    })
  })

  it('gives every team its own box along the lane', () => {
    if (!pits.lane) return
    const at = pits.boxes.map((b) => b.at).sort((a, b) => a - b)
    expect(new Set(pits.boxes.map((b) => b.team))).toEqual(new Set(drivers.map((d) => d.team)))
    at.forEach((u, i) => {
      expect(u).toBeGreaterThan(0)
      expect(u).toBeLessThan(pits.lane!.length)
      if (i) expect(u - at[i - 1]).toBeGreaterThan(8)
    })
  })

  it('says what a car is doing only while it is in the pits', () => {
    pits.stops.forEach((stops, car) => {
      const s = stops.find((stop) => stop.kind === 'stop' && stop.box && stop.exit !== null)
      if (!s) return
      expect(pits.status(car, s.enter - 30)?.phase).not.toBe('stopped')
      const { from, to } = s.box!
      const during = pits.status(car, (from + to) / 2)
      expect(during?.phase).toBe('stopped')
      expect(during!.stationary).toBeCloseTo((to - from) / 2, 5)
      expect(pits.status(car, s.exit! - 0.1)?.phase).toBe('leaving')
    })
  })
})

describe('stops known from the race reports', () => {
  it('sees Hamilton go from mediums to intermediates to softs at Silverstone in 2024', async () => {
    const replay = await loadFromDisk('2024-british')
    const car = replay.meta.drivers.findIndex((d) => d.code === 'HAM')
    const stops = new PitStops(replay).stops[car]
    expect(stops.map((s) => [s.from.tyre, s.to?.tyre])).toEqual([['M', 'I'], ['I', 'S']])
  })

  it('gives the laps before a stop to the old tyres in Miami in 2025, where the feed was late', async () => {
    const { drivers } = (await loadFromDisk('2025-miami')).meta
    const count = (code: string, tyre: string) => drivers.find((d) => d.code === code)!.laps.filter((l) => l.tyre === tyre).length
    expect([count('VER', 'M'), count('VER', 'H')]).toEqual([26, 31])
    expect([count('PIA', 'M'), count('PIA', 'H')]).toEqual([29, 28])
  })

  it('counts a stop in which the wheels turned for a moment as one', async () => {
    const replay = await loadFromDisk('2024-azerbaijan')
    const stop = new PitStops(replay).stops[replay.meta.drivers.findIndex((d) => d.code === 'VER')][0]
    expect(stop.stands).toHaveLength(1)
    expect(stood(stop)).toBeCloseTo(2.5, 5)
  })

  it('gives no time for a stop that was too short to be true', () => {
    expect(stood({ box: { from: 10, to: 10.5, at: null } })).toBeNull()
    expect(stood({ box: null })).toBeNull()
  })

  it('leaves standing time out where it was never measured', async () => {
    const pits = new PitStops(await loadFromDisk('2026-hungarian'))
    for (const s of pits.stops.flat()) expect(s.stands).toEqual([])
    const car = pits.stops.findIndex((v) => v.some((s) => s.kind === 'stop'))
    const s = pits.stops[car].find((v) => v.kind === 'stop')!
    expect(pits.status(car, (s.enter + s.exit!) / 2)?.stationary).toBeNull()
  })
})
