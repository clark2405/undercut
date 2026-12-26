import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { Course } from '../engine/course'
import { loadFromDisk } from '../engine/testing'
import { buildRoad, sections, Strip } from './env-road'

it('shades flat ground beside the road alike as far as its outer edge', async () => {
  const course = new Course(await loadFromDisk('2025-british'), JSON.parse(readFileSync('public/data/circuits/silverstone.json', 'utf8')))
  const { verge } = buildRoad(course, new Strip(course, sections(course)), [], '#333333')
  const normal = verge.getAttribute('normal')
  let steep = 0
  for (let i = 0; i < normal.count; i++) {
    expect(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i))).toBeCloseTo(1, 3)
    if (normal.getY(i) < 0.98) steep++
  }
  // An airfield is level: with the drop counted in, three in ten would lean over.
  expect(steep / normal.count).toBeLessThan(0.02)
}, 60000)
