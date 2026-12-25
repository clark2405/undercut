import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { circuitSlug } from '../../engine/circuit'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import { Builder } from '../mesh'
import { ownOf, type Site } from './own'

const RACES = ['2026-australian']

const load = async (id: string) => {
  const replay = await loadFromDisk(id)
  const slug = circuitSlug(replay.meta.circuit)
  return { own: ownOf(slug)!, course: new Course(replay, JSON.parse(readFileSync(`public/data/circuits/${slug}.json`, 'utf8'))) }
}

describe('circuits built from race-week parts', () => {
  it.each(RACES)('keep the road clear in %s', async (id) => {
    const { own, course } = await load(id)
    const stands = own.stands!(course, [])
    expect(stands.length).toBeGreaterThan(3)
    for (const b of [...stands.map((s) => s.block), ...own.solids!(course)]) {
      expect(b.pts.every((p) => Number.isFinite(p.x + p.y))).toBe(true)
      b.pts.forEach((p, i) => {
        const q = b.pts[(i + 1) % b.pts.length]
        for (const f of [0, 0.25, 0.5, 0.75]) {
          const s = course.survey(p.x + (q.x - p.x) * f, p.y + (q.y - p.y) * f)
          const e = course.edges(s.progress)
          expect(s.away, `${Math.round(p.x)}, ${Math.round(p.y)} at ${(s.progress * 100).toFixed(1)}`).toBeGreaterThan(Math.min(e.left, e.right) + 2)
        }
      })
    }
    for (const [x, z, size] of own.trees?.(course) ?? []) expect(Number.isFinite(x + z) && size > 0.2 && size < 2.2).toBe(true)
  })

  it.each(RACES)('hang nothing low over the road in %s', async (id) => {
    const { own, course } = await load(id)
    const site: Site = { course, out: new Builder(), lamps: new Builder(), seats: new Builder(), bright: 0.6, night: false, level: (x, z) => course.survey(x, z).y, free: () => true }
    for (const { a, b, low, high } of own.build!(site)) {
      expect(high).toBeGreaterThan(low)
      const s = course.survey((a.x + b.x) / 2, (a.y + b.y) / 2)
      if (s.away < 8) expect(low - s.y).toBeGreaterThan(4.6)
    }
  })
})
