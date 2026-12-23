import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { decodeSamples } from './decode'
import { Replay } from './replay'
import type { RaceMeta } from './types'

const file = (ext: string) => readFileSync(`public/data/silverstone-2024.${ext}`)
let race: Replay
const car = (code: string) => race.meta.drivers.findIndex((d) => d.code === code)
const order = (t: number) => race.standings(t).map((s) => s.driver.code)

beforeAll(async () => {
  const meta = JSON.parse(file('json').toString()) as RaceMeta
  race = new Replay(meta, await decodeSamples(meta, new Uint8Array(file('race')).buffer))
})

describe('against the official result', () => {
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

  it('agrees with the timing feed on every position of every lap', () => {
    const wrong: string[] = []
    let checked = 0
    race.meta.drivers.forEach((d, i) => {
      d.laps.forEach((lap, n) => {
        if (d.retired !== null && n === d.laps.length - 1) return
        checked++
        // The feed still ranks a car on the lap it retires; the replay drops it at once.
        const parked = race.meta.drivers.filter(
          (o) => o.retired !== null && o.retired <= lap.end && o.laps[n]?.pos < lap.pos,
        ).length
        const got = race.standings(lap.end).find((s) => s.car === i)!.position
        if (got !== lap.pos - parked) wrong.push(`${d.code} L${n + 1}: ${got} vs ${lap.pos}`)
      })
    })
    expect(checked).toBeGreaterThan(900)
    expect(wrong).toEqual([])
  })
})

describe('replay', () => {
  it('never moves a car backwards', () => {
    for (const c of race.cars) {
      for (let i = 1; i < c.progress.length; i++) {
        if (c.progress[i] < c.progress[i - 1]) throw new Error(`went backwards at ${i}`)
      }
    }
  })

  it('timeAt is the inverse of progress', () => {
    for (const t of [300, 1500, 2800, 4700]) {
      expect(race.timeAt(car('NOR'), race.progress(car('NOR'), t))).toBeCloseTo(t, 1)
    }
  })

  it('knows who is in the pits and on what tyre', () => {
    const [enter, exit] = race.meta.drivers[car('HAM')].pits[0]
    expect(race.status(car('HAM'), enter - 1)).toBe('running')
    expect(race.status(car('HAM'), (enter + exit) / 2)).toBe('pit')
    expect(race.currentLap(car('HAM'), enter - 1).tyre).toBe('M')
    expect(race.currentLap(car('HAM'), exit + 1).tyre).toBe('I')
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

describe('decodeSamples', () => {
  it('rejects a truncated file', async () => {
    await expect(decodeSamples(race.meta, new ArrayBuffer(10))).rejects.toThrow(/expected/)
  })
})
