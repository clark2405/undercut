import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import { Builder } from '../mesh'
import { MONTREAL } from './montreal'
import type { Site } from './own'

describe('the circuit on the island in Montreal', () => {
  let course: Course

  beforeAll(async () => {
    const circuit = JSON.parse(readFileSync('public/data/circuits/montreal.json', 'utf8'))
    course = new Course(await loadFromDisk('2025-canadian'), circuit)
  })

  it('has every stand look at the road, clear of it', () => {
    for (const { plan } of MONTREAL.stands!(course, [])) {
      const run = plan.runs[0]
      const mean = (key: 'near' | 'far') => run.reduce((sum, s) => sum + course.survey(s[key].x, s[key].y).away, 0) / run.length
      expect(mean('near')).toBeLessThan(mean('far') + 1)
      for (const { near, far } of run) for (const p of [near, far, near.clone().lerp(far, 0.5)]) {
        const { away, progress } = course.survey(p.x, p.y)
        const { left, right } = course.edges(progress)
        expect(away).toBeGreaterThan(Math.max(left, right) + 2)
      }
    }
  })

  it('takes the usual wall away only where a straight one stands or grass joins two roads', () => {
    for (const [lap, side] of [[61, -1], [46, -1], [7.5, 1], [60, 1]] as const) expect(MONTREAL.wall!(lap, side)).toBeNaN()
    expect(MONTREAL.wall!(7.6, -1)).toBe(28)
    for (const side of [-1, 1] as const) for (const lap of [0, 20, 40, 75, 91]) expect(MONTREAL.wall!(lap, side)).toBeUndefined()
  })

  it('keeps people and walls off the road', () => {
    const [out, seats] = [new Builder(), new Builder()]
    const spans = MONTREAL.build!({ course, out, lamps: new Builder(), seats, bright: 0.6, night: false, level: (x: number, z: number) => course.survey(x, z).y, free: () => true, marks: [] } as unknown as Site)
    for (const builder of [out, seats]) {
      const p = builder.build().getAttribute('position').array
      for (let i = 0; i < p.length; i += 3) {
        const s = course.survey(p[i], p[i + 2])
        const { left, right } = course.edges(s.progress)
        // The chequered line lies on the road, and bridges pass over it.
        if (p[i + 1] > s.y + 0.15 && p[i + 1] < s.y + 5) expect(s.away).toBeGreaterThan(Math.min(left, right) + 0.5)
      }
    }
    for (const { low, a, b } of spans) {
      const m = a.clone().lerp(b, 0.5)
      const s = course.survey(m.x, m.y)
      if (s.away < 4) expect(low).toBeGreaterThan(s.y + 5)
    }
  })
})
