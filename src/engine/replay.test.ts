import { beforeAll, describe, expect, it } from 'vitest'
import { decodeSamples } from './decode'
import type { Replay } from './replay'
import { loadFromDisk } from './testing'

let race: Replay
const car = (code: string) => race.meta.drivers.findIndex((d) => d.code === code)
const order = (t: number) => race.standings(t).map((s) => s.driver.code)

beforeAll(async () => {
  race = await loadFromDisk('2024-british')
})

describe('2024 British Grand Prix against the official result', () => {
  it('starts in the right order at the front', () => {
    expect(order(0).slice(0, 5)).toEqual(['RUS', 'HAM', 'NOR', 'VER', 'PIA'])
  })

  it('finishes in the classified order', () => {
    expect(order(race.duration)).toEqual(
      'HAM VER NOR PIA SAI HUL STR ALO ALB TSU SAR MAG RIC LEC BOT OCO PER ZHO RUS'.split(' '),
    )
  })

  it('matches the published winning margins', () => {
    const [, ver, nor] = race.standings(race.duration)
    expect(ver.gap).toBeCloseTo(1.465, 2)
    expect(nor.gap).toBeCloseTo(7.547, 2)
  })
})

describe('replay', () => {
  it('timeAt is the inverse of progress', () => {
    for (const t of [300, 1500, 2800, 4700]) {
      expect(race.timeAt(car('NOR'), race.progress(car('NOR'), t))).toBeCloseTo(t, 1)
    }
  })

  it('knows who is in the pits and on what tyre', () => {
    const [enter, exit] = race.meta.drivers[car('HAM')].pits[0]
    expect(race.status(car('HAM'), enter - 1)).toBe('running')
    expect(race.status(car('HAM'), (enter + exit) / 2)).toBe('pit')
    expect(race.currentTyre(car('HAM'), enter - 1).tyre).toBe('M')
    expect(race.currentTyre(car('HAM'), exit + 1).tyre).toBe('I')
  })

  it('drops a retired car to the bottom', () => {
    const t = race.meta.drivers[car('RUS')].retired!
    expect(order(t - 60).indexOf('RUS')).toBeLessThan(6)
    expect(order(t + 1).at(-1)).toBe('RUS')
  })

  it('clamps times outside the race', () => {
    expect(race.position(0, -50)).toEqual(race.position(0, 0))
    expect(race.position(0, 1e9)).toEqual(race.position(0, race.duration))
  })
})

describe('starts from the pit lane', () => {
  it.each(['2025-las-vegas', '2024-azerbaijan', '2025-british', '2026-singapore'])('puts them behind the grid until they are out (%s)', async (id) => {
    const replay = await loadFromDisk(id)
    const waiting = replay.meta.drivers.filter((d) => d.pits[0]?.[0] === 0)
    const place = (code: string, t: number) => replay.standings(t).findIndex((s) => s.driver.code === code)
    expect(waiting.length).toBeGreaterThan(0)
    for (const d of waiting) {
      expect(place(d.code, 0), d.code).toBeGreaterThanOrEqual(replay.meta.drivers.length - waiting.length)
      expect(replay.standings(0).find((s) => s.driver === d)!.gap).toBeNull()
    }
  })

  it.each([['2024-las-vegas', 'COL'], ['2026-hungarian', 'PER']])('does not let them jump ahead on the way out (%s)', async (id, code) => {
    const replay = await loadFromDisk(id)
    const out = replay.meta.drivers.find((d) => d.code === code)!.pits[0][1]
    for (let t = 0; t < out + 70; t++) {
      expect(replay.standings(t).findIndex((s) => s.driver.code === code), `${t} s`).toBeGreaterThanOrEqual(replay.meta.drivers.length - 4)
    }
  })

  it('holds nobody back when the whole field starts there (Belgium 2025)', async () => {
    const replay = await loadFromDisk('2025-belgian')
    expect(replay.standings(0).slice(0, 4).map((s) => s.driver.code)).toEqual(['PIA', 'NOR', 'LEC', 'VER'])
  })
})

describe('red flags', () => {
  it('skips the stoppage but keeps the result (Monaco 2024)', async () => {
    const monaco = await loadFromDisk('2024-monaco')
    expect(monaco.meta.neutral.some((n) => n.kind === 'red')).toBe(true)
    expect(monaco.duration).toBeLessThan(2 * 3600)
    expect(monaco.leaderStints().map((s) => s.driver.code)).toEqual(['LEC'])
    expect(monaco.standings(monaco.duration).slice(0, 3).map((s) => s.driver.code)).toEqual(['LEC', 'PIA', 'SAI'])
  })
})

describe('decodeSamples', () => {
  it('rejects a truncated file', async () => {
    await expect(decodeSamples(race.meta, new ArrayBuffer(10))).rejects.toThrow(/expected/)
  })
})
