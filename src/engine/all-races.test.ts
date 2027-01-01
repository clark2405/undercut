import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { startKind } from '../start'
import { circuitSlug } from './circuit'
import { Course } from './course'
import type { Replay } from './replay'
import { loadFromDisk, raceIndex } from './testing'

/**
 * Compares the replay with the timing feed for every car at the end of every lap.
 * Cars that stop during a lap are left out of both sides: the feed drops them when
 * the lap ends, the replay when they stop.
 */
function compareWithFeed(race: Replay) {
  const { drivers } = race.meta
  const wrong: string[] = []
  let checked = 0
  drivers.forEach((d, car) => {
    d.laps.forEach((lap, n) => {
      if (d.retired !== null && lap.end >= d.retired - 0.1) return
      checked++
      const counts = (i: number) => {
        const o = drivers[i]
        return i !== car && o.laps.length > n && (o.retired === null || o.retired > lap.end + 0.1)
      }
      const rows = race.standings(lap.end)
      const got = rows.slice(0, rows.findIndex((s) => s.car === car)).filter((s) => counts(s.car)).length + 1
      const feed = drivers.filter((o, i) => counts(i) && o.laps[n].pos < lap.pos).length + 1
      if (got !== feed) wrong.push(`${d.code} lap ${n + 1}: ${got}, feed says ${feed}`)
    })
  })
  return { checked, wrong }
}

describe.each(raceIndex())('$season $race', ({ id }) => {
  it('is a sound race that agrees with the timing feed', async () => {
    const race = await loadFromDisk(id)
    const { meta, cars } = race

    for (const c of cars) {
      expect(c.progress.every((p, i) => i === 0 || p >= c.progress[i - 1])).toBe(true)
      expect(c.x.every(Number.isFinite) && c.y.every(Number.isFinite)).toBe(true)
    }
    expect(meta.drivers.every((d) => (d.finish === null) !== (d.retired === null))).toBe(true)

    // Nobody moves while the lights are on.
    if (startKind(meta) === 'lights') expect(cars.map((_, car) => race.telemetry(car, 0).speed).every((v) => v === 0)).toBe(true)

    // Every set of tyres gets one lap older each lap.
    for (const { code, laps } of meta.drivers) {
      laps.forEach((l, i) => {
        if (i && l.stint === laps[i - 1].stint) expect([code, i + 1, l.tyre, l.age]).toEqual([code, i + 1, laps[i - 1].tyre, laps[i - 1].age + 1])
      })
    }

    const { checked, wrong } = compareWithFeed(race)
    if (process.env.REPORT) console.log(id, checked, wrong.length, wrong.slice(0, 6))
    expect(checked).toBeGreaterThan(600)
    expect(wrong.length / checked).toBeLessThan(0.01)
  }, 30_000)

  it('has its cars on the surveyed road', async () => {
    const race = await loadFromDisk(id)
    const file = `public/data/circuits/${circuitSlug(race.meta.circuit)}.json`
    if (!existsSync(file)) return
    const course = new Course(race, JSON.parse(readFileSync(file, 'utf8')))
    const away: number[] = []
    race.meta.drivers.forEach((d, car) => {
      for (let t = 300 + car; t < course.lastSeen(car) - 60; t += 97) {
        if (d.pits.some(([a, b]) => t > a - 20 && t < (b ?? Infinity) + 20)) continue
        const [x, y] = race.position(car, t)
        away.push(course.survey(x / 10, -y / 10).away)
      }
    })
    expect(away.sort((a, b) => a - b)[away.length >> 1]).toBeLessThan(5)
  }, 30_000)
})
