import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Circuit } from '../../engine/circuit'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import { Builder } from '../mesh'
import { layPits } from '../pit-layout'
import { bandRing, ownOf, type Site } from './own'
import { kitAt } from './parts'
import { behind, reach, screen } from './pieces'

/** Circuits built by hand from photographs: slug, a race there, and the fewest stands and trees they have. */
const BUILT = [['miami', '2026-miami', 8, 2000], ['yas-marina-circuit', '2026-abu-dhabi', 5, 300]] as const

describe.each(BUILT)('what only %s has, in %s', async (slug, id, fewest, wood) => {
  const circuit: Circuit = JSON.parse(readFileSync(`public/data/circuits/${slug}.json`, 'utf8'))
  const own = ownOf(slug)!
  const replay = await loadFromDisk(id)
  const course = new Course(replay, circuit)
  const pits = layPits(course, replay, circuit)!.layout
  /** Metres from a place to the edge of the road, less than zero on it. */
  const clear = (x: number, z: number) => {
    const s = course.survey(x, z)
    const e = course.edges(s.progress)
    return s.away - Math.min(e.left, e.right)
  }

  it('lays its own ground beside the road and not on it', () => {
    for (const b of [...(own.gravel ?? []), ...(own.tarmac ?? []), ...(own.bare ?? [])]) for (const p of bandRing(course, b)) expect(clear(p.x, p.y)).toBeGreaterThan(-1.2)
  })

  it('keeps its stands clear of the road and the pit lane', () => {
    const stands = own.stands!(course, [])
    expect(stands.length).toBeGreaterThanOrEqual(fewest)
    for (const { plan } of stands) for (const run of plan.runs) for (const { near, far } of run) for (const f of [0, 0.5, 1]) {
      const p = near.clone().lerp(far, f)
      expect(clear(p.x, p.y)).toBeGreaterThan(2)
      const { u, out } = pits.locate(p.x, p.y)
      expect(u > pits.from && u < pits.to && out > pits.wall - 1 && out < pits.back).toBe(false)
    }
  })

  it('builds nothing low over the road or the pit lane', () => {
    const out = new Builder()
    const site: Site = { course, out, lamps: new Builder(), seats: new Builder(), bright: 0.66, night: false, level: (x, z) => course.survey(x, z).y, free: () => true }
    for (const s of own.build!(site)) expect(s.high).toBeGreaterThan(s.low)
    const all = out.build().getAttribute('position')
    const box = course.bounds()
    const low: string[] = []
    for (let i = 0; i < all.count; i++) {
      const [x, y, z] = [all.getX(i), all.getY(i), all.getZ(i)]
      expect(Number.isFinite(x + y + z)).toBe(true)
      if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) continue
      const s = course.survey(x, z)
      if (y - s.y > 5 || y - s.y < 0.3) continue
      const { u, out: off } = pits.locate(x, z)
      const lane = u > pits.from && u < pits.to && off > pits.wall + 1 && off < pits.front - 1
      if (lane || clear(x, z) < 0) low.push(`${x.toFixed()},${z.toFixed()} lap ${(s.progress * 100).toFixed(1)}`)
    }
    expect([...new Set(low)]).toEqual([])
  })

  it('plants no tree on the road', () => {
    const trees = own.trees!(course)
    expect(trees.length).toBeGreaterThan(wood)
    for (const [x, z] of trees) expect(clear(x, z)).toBeGreaterThan(3)
  })

  it('keeps its solid things off the road', () => {
    const near = own.solids!(course).flatMap((b) => {
      const least = Math.min(...b.pts.map((p) => clear(p.x, p.y)))
      return least < 3 ? [`${b.box.getCenter(b.pts[0].clone()).toArray().map(Math.round)}: ${least.toFixed(1)}`] : []
    })
    expect(near).toEqual([])
  })
})

describe('what flies over a circuit', async () => {
  const course = new Course(await loadFromDisk('2026-miami'), JSON.parse(readFileSync('public/data/circuits/miami.json', 'utf8')))
  const own = ownOf('miami')!
  it('knows how high every tall thing in Miami is', () => {
    const out = new Builder()
    own.build!({ course, out, lamps: new Builder(), seats: new Builder(), bright: 0.66, night: false, level: (x, z) => course.survey(x, z).y, free: () => false })
    const blocks = [...own.solids!(course), ...own.stands!(course, []).map((s) => s.block)]
    const all = out.build().getAttribute('position')
    const box = course.bounds()
    const loose = new Set<string>()
    for (let i = 0; i < all.count; i++) {
      const [x, y, z] = [all.getX(i), all.getY(i), all.getZ(i)]
      if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) continue
      // Goal posts are the tallest thing that no camera has to know of.
      const tall = y - course.survey(x, z).y - 14
      const inStadium = Math.hypot(x - 150, z - 187) < 190
      if (tall > 0 && !inStadium && !blocks.some((b) => b.h > tall && b.box.distanceToPoint(b.pts[0].clone().set(x, z)) < 9)) loose.add(`${x.toFixed()},${z.toFixed()}: ${tall.toFixed(1)}`)
    }
    expect([...loose]).toEqual([])
  })
})

describe('walls behind beds', () => {
  it('reads metres between two rows, and nothing past them', () => {
    expect(reach([[2, 10], [4, 20]], 3)).toBe(15)
    expect(reach([[2, 10], [4, 20]], 5)).toBeUndefined()
  })
  it('stands behind the widest bed on its own side', () => {
    const wall = behind([{ side: 1, rows: [[1, 5, 10], [3, 5, 10]] }, { side: 1, rows: [[1, 5, 14], [3, 5, 14]] }], 1)
    expect(wall(2, 1)).toBe(15)
    expect(wall(2, -1)).toBeUndefined()
  })
})

describe('a big screen', () => {
  it('tells what it hides, from the ground to its top', () => {
    const site = { out: new Builder(), lamps: new Builder(), bright: 1, night: false, level: () => 2 } as unknown as Site
    const { a, b, low, high } = screen(kitAt(site, 10, 20, 0, 1), 12, 6, 5)
    expect(a.distanceTo(b)).toBeCloseTo(12.6)
    expect(a.clone().lerp(b, 0.5).toArray()).toEqual([10, 20])
    expect([low, high]).toEqual([2, 13.6])
  })
})
