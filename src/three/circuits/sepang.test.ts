import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import { ownOf } from './own'

it('has jungle on every side, clear of the map, and no tree by the road', async () => {
  const course = new Course(await loadFromDisk('2026-malaysian'), JSON.parse(readFileSync('public/data/circuits/sepang.json', 'utf8')))
  const trees = ownOf('sepang')!.trees!(course)
  const { x0, x1, z0, z1 } = course.bounds()
  const sides = new Set<number>()
  for (const [x, z, size] of trees) {
    expect(Number.isFinite(x + z + size)).toBe(true)
    const out = Math.max(x0 - x, x - x1, z0 - z, z - z1)
    if (out > 150) sides.add(Math.floor(((Math.atan2(z - (z0 + z1) / 2, x - (x0 + x1) / 2) + Math.PI) / (2 * Math.PI)) * 11.999))
    else expect(course.survey(x, z).away).toBeGreaterThan(12)
  }
  expect(sides.size).toBe(12)
  expect(trees.length).toBeLessThan(6800)
})
