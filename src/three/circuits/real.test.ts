import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { circuitSlug } from '../../engine/circuit'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import { Builder } from '../mesh'
import { ownOf } from './own'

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
