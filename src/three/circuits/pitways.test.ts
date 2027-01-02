import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Circuit } from '../../engine/circuit'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import type { CarState } from '../cars'
import { Builder, inside } from '../mesh'
import { layPits } from '../pit-layout'
import { PitLane } from '../pits'
import { ownOf, type Site } from './own'

const RACES: [slug: string, races: string[]][] = [
  ['austin', ['2024-united-states', '2026-united-states']],
  ['baku', ['2024-azerbaijan', '2026-azerbaijan']],
  ['catalunya', ['2024-spanish', '2026-barcelona']],
  ['hungaroring', ['2024-hungarian', '2026-hungarian']],
  ['imola', ['2024-emilia-romagna', '2025-emilia-romagna']],
  ['melbourne', ['2024-australian', '2026-australian']],
  ['miami', ['2024-miami', '2026-miami']],
  ['monte-carlo', ['2024-monaco', '2025-monaco', '2026-monaco']],
  ['montreal', ['2024-canadian', '2026-canadian']],
  ['monza', ['2024-italian', '2026-italian']],
  ['sakhir', ['2024-bahrain', '2025-bahrain']],
  ['sepang', ['2026-malaysian']],
  ['shanghai', ['2024-chinese', '2026-chinese']],
  ['silverstone', ['2024-british', '2026-british']],
  ['singapore', ['2024-singapore', '2026-singapore']],
  ['spa-francorchamps', ['2024-belgian', '2026-belgian']],
  ['spielberg', ['2024-austrian', '2026-austrian']],
  ['suzuka', ['2024-japanese', '2026-japanese']],
  ['yas-marina-circuit', ['2024-abu-dhabi', '2026-abu-dhabi']],
  ['zandvoort', ['2024-dutch', '2026-dutch']],
]
/** Half a car, and a little more. */
const HALF = 1.1

describe.each(RACES)('the ways in and out of the pits at %s', (slug, races) => {
  it.each(races)('have no building in them: %s', async (race) => {
    const replay = await loadFromDisk(race)
    const circuit: Circuit = JSON.parse(readFileSync(`public/data/circuits/${slug}.json`, 'utf8'))
    const own = ownOf(slug)!
    const course = new Course(replay, circuit)
    course.dunes = own.dunes
    const lane = new PitLane(course, replay, circuit)
    const { layout } = layPits(course, replay, circuit)!
    const way: [x: number, y: number, z: number][] = []
    // The first stops of the race, and a later one. In front of the garages other rules hold.
    const stops = replay.meta.drivers.flatMap((d, car) => d.pits.filter(([a, b]) => a > 0 && b !== null && b - a < 90).map(([a, b]) => ({ car, a, b: b! })))
    const spot = (car: number, t: number) => {
      const made = course.poses(t).map((p, i): CarState => ({ ...p, visible: !course.isGone(i, t), ...replay.telemetry(i, t) }))
      lane.adjust(made, t)
      return made[car]
    }
    for (const { car, a, b } of [...stops.slice(0, 4), ...stops.slice(-2)]) for (const [since, till] of [[a - 5, a + 7], [b - 7, b + 11]]) {
      let p = spot(car, since)
      for (let t = since + 0.3; t < till; t += 0.3) {
        const q = spot(car, t)
        for (const f of [0, 0.25, 0.5, 0.75]) {
          const [x, y, z] = [p.x + (q.x - p.x) * f, p.y + (q.y - p.y) * f, p.z + (q.z - p.z) * f]
          const { u } = layout.locate(x, z)
          if (u < layout.from - 8 || u > layout.to + 8) way.push([x, y, z])
        }
        p = q
      }
    }
    expect(way.length).toBeGreaterThan(300)

    const cell = (x: number, z: number) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`
    const near = new Map<string, [number, number, number][]>()
    for (const p of way) for (const i of [-1, 0, 1]) for (const k of [-1, 0, 1]) {
      const key = cell(p[0] + i * 4, p[2] + k * 4)
      near.set(key, [...(near.get(key) ?? []), p])
    }
    const hit = new Set<string>()
    const tell = (what: string, x: number, z: number) => hit.add(`${what} at ${x.toFixed()},${z.toFixed()}, ${(course.survey(x, z).progress * 100).toFixed(1)} % of the lap`)
    const stands = own.stands?.(course, []) ?? []
    for (const b of [...(own.solids?.(course) ?? []), ...stands.map((s) => s.block)]) {
      if (b.from !== undefined) continue
      for (const [x, , z] of way) if (inside(b.pts, x, z)) tell('a building', x, z)
    }
    const [out, seats] = [new Builder(), new Builder()]
    const site: Site = { course, out, lamps: new Builder(), seats, marks: [], beads: [], shell: new Builder(), glows: [], bright: 0.66, night: false, level: (x, z) => course.survey(x, z).y, free: () => true }
    for (const { plan } of stands) plan.own?.(out, seats, 0.66)
    own.build?.(site)
    for (const part of [out, seats]) {
      const at = part.build().getAttribute('position')
      for (let i = 0; i < at.count; i++) {
        const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)]
        if (near.get(cell(x, z))?.some((p) => y > p[1] + 0.3 && y < p[1] + 1.3 && Math.hypot(p[0] - x, p[2] - z) < HALF)) tell('a part', x, z)
      }
    }
    expect([...hit].slice(0, 6)).toEqual([])
  }, 120000)
})
