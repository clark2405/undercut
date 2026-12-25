import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { circuitSlug } from '../../engine/circuit'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import { Builder } from '../mesh'
import { looseCover, ownOf } from './own'

/** Circuits rebuilt from pictures: a race on each, and how many stands it has at least. */
const RACES: [id: string, stands: number][] = [['2025-austrian', 9], ['2024-hungarian', 9], ['2025-hungarian', 9], ['2025-dutch', 9]]

describe('rebuilt circuits', () => {
  it.each(RACES)('keep the road of %s clear', async (id, least) => {
    const replay = await loadFromDisk(id)
    const slug = circuitSlug(replay.meta.circuit)
    const map = JSON.parse(readFileSync(`public/data/circuits/${slug}.json`, 'utf8'))
    const course = new Course(replay, map)
    const own = ownOf(slug)!
    const stands = own.stands!(course, map)
    expect(stands.length).toBeGreaterThanOrEqual(least)
    for (const { plan, block } of stands) {
      const [out, crowd] = [new Builder(), new Builder()]
      plan.own!(out, crowd, 1)
      expect(out.empty || crowd.empty).toBe(false)
      expect(block.h).toBeGreaterThan(plan.tall * 0.5)
      for (const { near, far } of plan.runs[0]) for (const f of [0, 0.5, 1]) {
        const p = near.clone().lerp(far, f)
        const s = course.survey(p.x, p.y)
        const e = course.edges(s.progress)
        expect(s.away, `${slug} ${p.x.toFixed()} ${p.y.toFixed()}`).toBeGreaterThan(Math.min(e.left, e.right) + 4)
      }
    }
    for (const b of own.solids?.(course) ?? []) for (const p of b.pts) expect(course.survey(p.x, p.y).away).toBeGreaterThan(9)
    for (const [x, z] of own.trees?.(course) ?? []) expect(course.survey(x, z).away).toBeGreaterThan(9)
    for (const { rows } of [...(own.gravel ?? []), ...(own.tarmac ?? [])]) {
      rows.forEach(([lap, a, b], i) => {
        expect(b).toBeGreaterThan(a)
        if (i) expect(lap).toBeGreaterThan(rows[i - 1][0])
      })
    }
  })
})

describe('loose patches', () => {
  const square = [0, 0, 40, 0, 40, 40, 0, 40]
  it('cover their middle, fray at the edge and leave the rest alone', () => {
    expect(looseCover(square, 5, 20, 20)).toBe(1)
    expect(looseCover(square, 5, -20, 20)).toBe(0)
    const edge = Array.from({ length: 80 }, (_, i) => looseCover(square, 5, 0, i / 2))
    expect(Math.min(...edge)).toBeLessThan(0.3)
    expect(Math.max(...edge)).toBeGreaterThan(0.6)
  })
})

describe('sheets', () => {
  it('share their corners between faces', () => {
    const out = new Builder()
    const white = new THREE.Color('#fff')
    out.sheet([0, 1, 2].map((z) => [0, 1, 2, 3].map((x): [number, number, number] => [x, 0, z])), () => white)
    const g = out.build()
    expect(g.getAttribute('position').count).toBe(12)
    expect(out.triangles).toBe(12)
    expect(Math.abs(g.getAttribute('normal').getY(5))).toBeCloseTo(1)
  })
})
