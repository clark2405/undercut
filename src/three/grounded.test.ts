import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { circuitSlug } from '../engine/circuit'
import { Course } from '../engine/course'
import { loadFromDisk } from '../engine/testing'
import { carDimensions } from './cars'
import { beside, type Section, sections } from './env-road'

/** Height of the road as it is drawn, between two of its lines, at a place near a point of the lap. */
function drawn(all: Section[], lap: number, x: number, z: number): number | null {
  const n = all.length
  const first = Math.floor((((lap % 1) + 1) % 1) * n)
  const past = ({ pose }: Section) => (x - pose.x) * pose.dx + (z - pose.z) * pose.dz
  let best: { off: number; y: number } | null = null
  for (let k = -5; k < 5; k++) {
    const [a, b] = [all[(first + k + n) % n], all[(first + k + 1 + n) % n]]
    const [p, q] = [past(a), past(b)]
    if (p < 0 || q >= 0) continue
    const off = (x - a.pose.x) * -a.pose.dz + (z - a.pose.z) * a.pose.dx
    const f = p / (p - q)
    if (!best || Math.abs(off) < Math.abs(best.off)) best = { off, y: beside(a, off)[1] * (1 - f) + beside(b, off)[1] * f }
  }
  return best && best.y
}

// One race for each circuit.
const races = [...new Map(readdirSync('public/data').filter((f) => /^20\d\d-.*\.race$/.test(f)).map((f) => [f.slice(5, -5), f.slice(0, -5)])).values()]

describe('cars stand on the road', () => {
  it.each(races)('%s', async (race) => {
    const replay = await loadFromDisk(race)
    const course = new Course(replay, JSON.parse(readFileSync(`public/data/circuits/${circuitSlug(replay.meta.circuit)}.json`, 'utf8')))
    const all = sections(course)
    const { hubs } = carDimensions(+race.slice(0, 4))
    const wrong: number[] = []
    const from = replay.duration * 0.4
    for (let k = 0; k < 150; k++) {
      const t = from + k * 0.7
      course.poses(t).forEach((car, i) => {
        if (replay.meta.drivers[i].pits.some(([a, b]) => t > a - 1 && t < b + 1) || (replay.meta.drivers[i].finish ?? Infinity) < t) return
        const { slope, tilt = 0 } = car
        for (const { x, z } of hubs) {
          const y = drawn(all, car.lap!, car.x + car.dx * z + car.dz * x, car.z + car.dz * z - car.dx * x)
          if (y !== null) wrong.push(Math.abs(y - (car.y + slope * z - tilt * x)))
        }
      })
    }
    wrong.sort((a, b) => a - b)
    expect(wrong.length).toBeGreaterThan(2000)
    expect(wrong[Math.floor(wrong.length * 0.99)], 'nearly always').toBeLessThan(0.05)
    expect(wrong[wrong.length - 1], 'at worst').toBeLessThan(0.12)
  }, 60000)
})
