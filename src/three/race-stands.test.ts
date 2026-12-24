import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { circuitSlug } from '../engine/circuit'
import { Course } from '../engine/course'
import { loadFromDisk } from '../engine/testing'
import { raceStands } from './race-stands'

describe('grandstands put up for the race', () => {
  it.each(['2026-azerbaijan', '2026-las-vegas', '2026-spanish', '2026-australian', '2026-canadian', '2026-singapore', '2026-japanese', '2026-dutch', '2026-monaco'])('stay off the road in %s', async (id) => {
    const replay = await loadFromDisk(id)
    const slug = circuitSlug(replay.meta.circuit)
    const course = new Course(replay, JSON.parse(readFileSync(`public/data/circuits/${slug}.json`, 'utf8')))
    const stands = raceStands(slug, course, () => false)
    expect(stands.length).toBeGreaterThan(8)
    for (const { block, plan } of stands) {
      expect(block.pts.every((p) => Number.isFinite(p.x + p.y))).toBe(true)
      for (const { near, far } of plan.runs[0]) {
        for (const f of [0, 0.25, 0.5, 0.75, 1]) {
          const p = near.clone().lerp(far, f)
          const s = course.survey(p.x, p.y)
          const e = course.edges(s.progress)
          expect(s.away).toBeGreaterThan(Math.min(e.left, e.right) + 2)
        }
      }
    }
  })

  it('leave out what is taken', async () => {
    const replay = await loadFromDisk('2026-dutch')
    const course = new Course(replay, JSON.parse(readFileSync('public/data/circuits/zandvoort.json', 'utf8')))
    expect(raceStands('zandvoort', course, () => true)).toHaveLength(0)
  })
})
