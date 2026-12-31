import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import type { Circuit } from '../../engine/circuit'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import { Builder } from '../mesh'
import { layPits } from '../pit-layout'
import { bandRing, ownOf, type Site } from './own'

const circuit: Circuit = JSON.parse(readFileSync('public/data/circuits/baku.json', 'utf8'))
const own = ownOf('baku')!

describe('what only Baku has', async () => {
  const replay = await loadFromDisk('2026-azerbaijan')
  const course = new Course(replay, circuit)
  const pits = layPits(course, replay, circuit)!.layout
  /** Metres from a place to the edge of the road, less than zero on it. */
  const clear = (x: number, z: number) => {
    const s = course.survey(x, z)
    const e = course.edges(s.progress)
    return s.away - Math.min(e.left, e.right)
  }

  it('paints the park and the run-off beside the road', () => {
    const bands = own.paint!.flatMap((p) => ('band' in p ? [p.band] : []))
    expect(bands.length).toBeGreaterThan(100)
    for (const band of bands) for (const p of bandRing(course, band)) expect(Number.isFinite(p.x + p.y)).toBe(true)
  })

  it('has a stand on the square, clear of the road', () => {
    const [stand] = own.stands!(course, [])
    for (const { near, far } of stand.plan.runs[0]) for (const p of [near, far]) expect(clear(p.x, p.y)).toBeGreaterThan(4)
  })

  it('builds nothing low over the road or the pit lane', () => {
    const [out, seats] = [new Builder(), new Builder()]
    const site: Site = { course, out, lamps: new Builder(), seats, bright: 0.66, night: false, level: (x, z) => course.survey(x, z).y, free: () => true }
    // Two bridges of open steel and a covered one, and the big screen that a camera has to look past.
    expect(own.build!(site)).toHaveLength(4)
    const box = course.bounds()
    let low = 0
    for (const built of [out.build(), seats.build()]) {
      const at = built.getAttribute('position')
      for (let i = 0; i < at.count; i++) {
        const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)]
        if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) continue
        const s = course.survey(x, z)
        if (y - s.y > 5 || y - s.y < 0.3) continue
        const { u, out: off } = pits.locate(x, z)
        if ((u > pits.from && u < pits.to && off > pits.wall + 1 && off < pits.front - 1) || clear(x, z) < 0) low++
      }
    }
    expect(low).toBe(0)
  })

  it('puts lamps and kerbs beside the houses, and none inside them', () => {
    const count = (clear: Site['clear']) => {
      const [out, seats] = [new Builder(), new Builder()]
      own.build!({ course, out, lamps: new Builder(), seats, bright: 0.66, night: false, level: () => 0, free: () => false, clear })
      return out.build().getAttribute('position').count + seats.build().getAttribute('position').count
    }
    // Most of the old town is too near a house for anything big.
    expect(count(() => true)).toBeGreaterThan(count(() => false) + 1000)
    expect(count(undefined)).toBe(count(() => false))
  })

  it('plants its trees beside the road and not in the sea', () => {
    const trees = own.trees!(course)
    expect(trees.length).toBeGreaterThan(1000)
    for (const [x, z, size] of trees) {
      expect(clear(x, z)).toBeGreaterThan(3)
      expect(size).toBeGreaterThan(0.2)
      expect(Number.isFinite(new THREE.Vector2(x, z).length())).toBe(true)
    }
  })
})
