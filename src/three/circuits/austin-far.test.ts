import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import { belts } from './austin-far'

it('plants belts of trees all round the land, clear of the map and the road', async () => {
  const course = new Course(await loadFromDisk('2025-united-states'), JSON.parse(readFileSync('public/data/circuits/austin.json', 'utf8')))
  const trees = belts(course)
  expect(trees.length).toBeGreaterThan(900)
  expect(trees.length).toBeLessThan(2600)
  const { x0, x1, z0, z1 } = course.bounds()
  const sides = new Set<number>()
  for (const [x, z, size] of trees) {
    expect(Number.isFinite(x + z + size)).toBe(true)
    const clear = Math.max(x0 - x, x - x1, z0 - z, z - z1)
    expect(clear).toBeGreaterThan(20)
    sides.add(Math.floor(((Math.atan2(z - (z0 + z1) / 2, x - (x0 + x1) / 2) + Math.PI) / (2 * Math.PI)) * 11.999))
  }
  expect(sides.size).toBe(12)
})
