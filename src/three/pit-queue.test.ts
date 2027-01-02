import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { circuitSlug } from '../engine/circuit'
import { Course, type Pose } from '../engine/course'
import { loadFromDisk } from '../engine/testing'
import type { CarState } from './cars'
import { layPits } from './pit-layout'
import { PitLane } from './pits'

const [WIDE, LONG] = [2, 5.6]
/** Metres two cars overlap by, or less than nothing when they are apart. */
function overlap(a: Pose, b: Pose) {
  const axes = [[a.dx, a.dz], [-a.dz, a.dx], [b.dx, b.dz], [-b.dz, b.dx]]
  const half = (p: Pose, x: number, z: number) => (Math.abs(p.dx * x + p.dz * z) * LONG + Math.abs(p.dx * z - p.dz * x) * WIDE) / 2
  return Math.min(...axes.map(([x, z]) => half(a, x, z) + half(b, x, z) - Math.abs((b.x - a.x) * x + (b.z - a.z) * z)))
}

// Two cars nose to tail, both cars of a team that retire, a whole field that waits where nobody measured
// it, and one that waits where the measured places are less than a car apart.
describe.each([
  ['2024-spanish', 1215, 1275], ['2024-canadian', 4880, 5100], ['2026-monaco', 5625, 5800], ['2026-monaco', 6225, 6250], ['2026-mexico-city', 3900, 3990],
])('cars in the pits of %s from %i to %i s', async (id, from, to) => {
  const replay = await loadFromDisk(id)
  const file = `public/data/circuits/${circuitSlug(replay.meta.circuit)}.json`
  const circuit = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null
  const course = new Course(replay, circuit)
  const lane = new PitLane(course, replay, circuit)
  const inside = replay.meta.drivers.map((d) => (t: number) => d.pits.some(([a, b]) => a > 0 && t > a + 1 && (b === null || t < b - 1)))
  const states = (t: number) => {
    const made = course.poses(t).map((p, i): CarState => ({ ...p, visible: !course.isGone(i, t), ...replay.telemetry(i, t) }))
    lane.adjust(made, t)
    return made
  }

  it('do not stand or drive inside each other', () => {
    let deep = 0
    for (let t = from; t < to; t += 0.5) {
      const made = states(t)
      made.forEach((a, i) => made.forEach((b, j) => {
        if (j > i && inside[i](t) && inside[j](t) && a.visible && b.visible && overlap(a, b) > 0.5) deep += 0.5
      }))
    }
    // Some do pass each other. Without any order this is as long as the whole stretch or much longer.
    expect(deep).toBeLessThan((to - from) * 0.25)
  })

  it('do not jump', () => {
    const step = 0.1
    let [before, now] = [states(from), states(from + step)]
    for (let t = from + 2 * step; t < Math.min(to, from + 80); t += step) {
      const next = states(t)
      next.forEach((c, i) => {
        if (!inside[i](t) || !c.visible || !before[i].visible) return
        const change = Math.hypot(c.x - 2 * now[i].x + before[i].x, c.z - 2 * now[i].z + before[i].z)
        // No more than a hard stop or a turn into the box at the pit speed.
        expect(change, `${replay.meta.drivers[i].code} at ${t.toFixed(2)}`).toBeLessThan(0.7)
      })
      ;[before, now] = [now, next]
    }
  })
}, 60000)

// Where cars rolled back to let others in, and one whose timing takes it 90 m back after its stop.
it.each([['2026-dutch', 285, 330], ['2026-mexico-city', 4010, 4030], ['2024-sao-paulo', 3095, 3112]])('cars in the pits of %s do not roll back from %i to %i s', async (id, from, to) => {
  const replay = await loadFromDisk(id)
  const circuit = JSON.parse(readFileSync(`public/data/circuits/${circuitSlug(replay.meta.circuit)}.json`, 'utf8'))
  const course = new Course(replay, circuit)
  const pits = layPits(course, replay, circuit)!
  const at = (t: number) => course.poses(t).map((p, car) => pits.place(car, t, p)?.pose)
  const back = replay.meta.drivers.map(() => 0)
  for (let [t, was] = [from + 0.25, at(from)]; t < to; t += 0.25) {
    const now = at(t)
    now.forEach((p, car) => {
      const o = was[car]
      if (p && o) back[car] += Math.max(0, (o.x - p.x) * o.dx + (o.z - p.z) * o.dz)
    })
    was = now
  }
  // In all. A tenth of a metre at a time nobody sees.
  expect(Math.max(...back)).toBeLessThan(1.5)
}, 60000)
