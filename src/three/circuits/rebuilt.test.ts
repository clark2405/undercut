import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import type { Circuit } from '../../engine/circuit'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import type { Block } from '../env-buildings'
import { Builder, outline } from '../mesh'
import { layPits } from '../pit-layout'
import { bandRing, ownOf, type Site } from './own'

interface Rebuilt {
  slug: string
  races: string[]
  /** Stands that have to be there: map metres, and how far off their middle may be. */
  stands: [x: number, z: number, within: number][]
  least: { stands: number; trees: number; spans: number }
}

const LIST: Rebuilt[] = [
  { slug: 'austin', races: ['2024-united-states', '2025-united-states', '2026-united-states'], stands: [[-50, 137, 30], [470, -461, 25], [276, -211, 25], [350, 492, 20], [660, -40, 30]], least: { stands: 9, trees: 1500, spans: 14 } },
  { slug: 'catalunya', races: ['2024-spanish', '2025-spanish', '2026-barcelona'], stands: [[117, 114, 20], [-135, -335, 25], [-365, 200, 25], [172, -180, 20], [-580, 583, 20]], least: { stands: 18, trees: 300, spans: 10 } },
  { slug: 'montreal', races: ['2024-canadian', '2025-canadian', '2026-canadian'], stands: [[390, 232, 25], [303, -154, 20], [-20, -1660, 25], [-82, -1772, 20], [47, -1456, 30]], least: { stands: 17, trees: 900, spans: 8 } },
  { slug: 'sakhir', races: ['2024-bahrain', '2025-bahrain'], stands: [[-62, -306, 20], [109, -357, 20], [-51, -749, 20], [127, -874, 20], [178, 321, 20], [35, 397, 20]], least: { stands: 8, trees: 250, spans: 50 } },
  { slug: 'sepang', races: ['2026-malaysian'], stands: [[100, 122, 30], [110, 184, 30], [638, 30, 25], [-580, 85, 30], [435, 111, 20]], least: { stands: 5, trees: 2500, spans: 12 } },
  { slug: 'silverstone', races: ['2024-british', '2025-british', '2026-british'], stands: [[-208, -145, 20], [225, 475, 45], [-276, 50, 40], [840, -517, 20]], least: { stands: 26, trees: 1500, spans: 4 } },
  { slug: 'singapore', races: ['2024-singapore', '2025-singapore', '2026-singapore'], stands: [[108, -88, 20], [-900, -170, 40], [-1265, 90, 40], [-1010, 130, 40]], least: { stands: 8, trees: 700, spans: 40 } },
  { slug: 'suzuka', races: ['2024-japanese', '2025-japanese', '2026-japanese'], stands: [[256, 112, 40], [570, 775, 40], [80, 390, 60], [-458, 148, 30]], least: { stands: 22, trees: 900, spans: 5 } },
  { slug: 'spa-francorchamps', races: ['2024-belgian', '2025-belgian', '2026-belgian'], stands: [[-96, -148, 20], [105, -320, 25], [455, 80, 25], [-270, -515, 25], [0, -390, 30]], least: { stands: 14, trees: 9000, spans: 7 } },
  { slug: 'imola', races: ['2024-emilia-romagna', '2025-emilia-romagna'], stands: [[-385, 214, 20], [-537, 180, 20], [-1483, 1071, 20], [-747, 487, 20], [200, 243, 20]], least: { stands: 10, trees: 2000, spans: 8 } },
  { slug: 'monza', races: ['2024-italian', '2025-italian', '2026-italian'], stands: [[-163, -51, 20], [-151, -212, 20], [-85, -911, 25], [-181, 227, 20], [123, 300, 20]], least: { stands: 30, trees: 2000, spans: 5 } },
]

describe.each(LIST.flatMap((c) => c.races.map((race) => ({ ...c, race }))))('$slug as rebuilt, in $race', async ({ slug, race, stands, least }) => {
  const circuit: Circuit = JSON.parse(readFileSync(`public/data/circuits/${slug}.json`, 'utf8'))
  const own = ownOf(slug)!
  const replay = await loadFromDisk(race)
  const course = new Course(replay, circuit)
  const pits = layPits(course, replay, circuit)!.layout
  /** Metres from a place to the edge of the road, less than zero on it. */
  const clear = (x: number, z: number) => {
    const s = course.survey(x, z)
    const e = course.edges(s.progress)
    return s.away - Math.min(e.left, e.right)
  }
  const inLane = (x: number, z: number) => {
    const { u, out } = pits.locate(x, z)
    return u > pits.from && u < pits.to && out > pits.wall + 1 && out < pits.front - 1.5
  }
  const map: Block[] = circuit.scenery!.stands.map((s) => {
    const pts = outline(s.p)
    const near = pts.map((p) => course.survey(p.x, p.y))
    return { pts, h: 5, base: Math.min(...near.map((n) => n.y)), away: near.map((n) => n.away), box: new THREE.Box2().setFromPoints(pts) }
  })

  it('lays tarmac and gravel beside the road and not on it', () => {
    for (const band of [...(own.gravel ?? []), ...(own.tarmac ?? [])]) for (const p of bandRing(course, band)) expect(clear(p.x, p.y)).toBeGreaterThan(-0.8)
  })

  it('has its stands in their places, clear of the road and the pits', () => {
    const built = own.stands!(course, map)
    expect(built.length).toBeGreaterThanOrEqual(least.stands)
    for (const { plan } of built) for (const run of plan.runs) for (const { near, far } of run) for (const f of [0, 0.5, 1]) {
      const p = near.clone().lerp(far, f)
      expect(clear(p.x, p.y)).toBeGreaterThan(2)
      expect(inLane(p.x, p.y)).toBe(false)
    }
    const middles = built.map(({ block }) => block.box.getCenter(new THREE.Vector2()))
    for (const [x, z, within] of stands) expect(Math.min(...middles.map((m) => Math.hypot(m.x - x, m.y - z)))).toBeLessThan(within)
  })

  it('builds nothing low over the road or the pit lane', () => {
    const out = new Builder()
    const seats = new Builder()
    const site: Site = { course, out, lamps: new Builder(), seats, bright: 0.66, night: false, level: (x, z) => course.survey(x, z).y, free: () => true }
    for (const { plan } of own.stands!(course, map)) plan.own?.(out, seats, 0.66)
    expect(own.build!(site).length).toBeGreaterThanOrEqual(least.spans)
    for (const part of [out, seats]) {
      const at = part.build().getAttribute('position')
      const box = course.bounds()
      const low: string[] = []
      for (let i = 0; i < at.count; i++) {
        const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)]
        if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) continue
        const s = course.survey(x, z)
        if (y - s.y > 5 || y - s.y < 0.3) continue
        if (inLane(x, z) || clear(x, z) < 0) low.push(`${x.toFixed()},${z.toFixed()} up ${(y - s.y).toFixed(1)} lap ${(s.progress * 100).toFixed(1)}`)
      }
      expect(low.slice(0, 5)).toEqual([])
    }
  })

  it('plants no tree on the road', () => {
    const trees = own.trees!(course)
    expect(trees.length).toBeGreaterThan(least.trees)
    for (const [x, z] of trees) expect(clear(x, z)).toBeGreaterThan(6)
  })
})
