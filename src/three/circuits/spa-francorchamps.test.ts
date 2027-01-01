import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import { Builder } from '../mesh'
import type { Site } from './own'
import { outside, SPA } from './spa-francorchamps'

it('leaves the run-off of Spa empty: yards, crowds and buildings stay behind the barriers', async () => {
  const circuit = JSON.parse(readFileSync('public/data/circuits/spa-francorchamps.json', 'utf8'))
  const course = new Course(await loadFromDisk('2026-belgian'), circuit)
  const [out, seats] = [new Builder(), new Builder()]
  const site: Site = { course, out, lamps: new Builder(), seats, bright: 0.66, night: false, level: (x, z) => course.survey(x, z).y, free: () => true }
  SPA.build!(site)
  const wrong = new Set<string>()
  for (const part of [out, seats]) {
    const at = part.build().getAttribute('position')
    for (let i = 0; i < at.count; i++) {
      const [x, z] = [at.getX(i), at.getZ(i)]
      const s = course.survey(x, z)
      const lap = s.progress * 100
      // Round the start and the pits the barriers are not given by hand, and gantries stand close to the road.
      if (s.away > 70 || lap > 96 || lap < 4.2 || at.getY(i) - s.y > 5 || s.away < 14) continue
      if (!outside(course, x, z, -1.5)) wrong.add(`${lap.toFixed(1)}: ${Math.round(x)}, ${Math.round(z)}`)
    }
  }
  expect([...wrong].slice(0, 12)).toEqual([])
})

it('puts up no barrier inside La Source, where it would fold into the way out of the pits', () => {
  expect(SPA.wall!(5.3, 1)).toBeNaN()
  expect(SPA.wall!(5.3, -1)).toBeGreaterThan(40)
  expect(SPA.wall!(20, 1)).toBeGreaterThan(20)
})
