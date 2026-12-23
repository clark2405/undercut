import { beforeAll, describe, expect, it } from 'vitest'
import { comparableLaps, cornerPositions, fastest, POINTS, timeBehind, traceLap } from './compare'
import type { Replay } from './replay'
import { loadFromDisk } from './testing'

let race: Replay
const car = (r: Replay, code: string) => r.meta.drivers.findIndex((d) => d.code === code)

beforeAll(async () => {
  race = await loadFromDisk('2024-british')
})

describe('lap comparison', () => {
  it('finds the fastest lap of the race', () => {
    // Sainz set it on the last lap: 1:28.293.
    const best = race.meta.drivers
      .map((d, i) => ({ code: d.code, laps: comparableLaps(race, i) }))
      .filter((d) => d.laps.length > 0)
      .map((d) => ({ code: d.code, ...fastest(d.laps) }))
      .sort((a, b) => a.time - b.time)[0]
    expect(best).toEqual({ code: 'SAI', lap: 52, time: 88.293 })
  })

  it('ends on the difference between the official lap times', () => {
    const [ham, ver] = ['HAM', 'VER'].map((code) => {
      const best = fastest(comparableLaps(race, car(race, code)))
      return { best, trace: traceLap(race, car(race, code), best) }
    })
    const behind = timeBehind(ham.trace, ver.trace)
    expect(behind).toHaveLength(POINTS + 1)
    expect(behind[0]).toBe(0)
    expect(behind[POINTS]).toBeCloseTo(ver.best.time - ham.best.time, 6)
  })

  it('shows no difference between a lap and itself', () => {
    const lap = traceLap(race, 0, fastest(comparableLaps(race, 0)))
    expect(timeBehind(lap, lap).every((v) => v === 0)).toBe(true)
  })

  it('leaves out lap 1 and laps cut by a red flag', async () => {
    const saoPaulo = await loadFromDisk('2024-sao-paulo')
    const laps = comparableLaps(saoPaulo, car(saoPaulo, 'LEC')).map((l) => l.lap)
    expect(laps).not.toContain(1)
    expect(laps).not.toContain(33)
    expect(laps).toContain(20)
  })

  it('puts the corners in order round the lap', () => {
    expect(cornerPositions(race.meta).map((c) => c.n)).toEqual(race.meta.corners.map((c) => c.n))
  })
})
