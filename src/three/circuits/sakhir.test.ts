import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import { ownOf } from './own'

it('raises the ground inside turns 9 to 13 and the old quarry, and leaves the road alone', async () => {
  const course = new Course(await loadFromDisk('2025-bahrain'), JSON.parse(readFileSync('public/data/circuits/sakhir.json', 'utf8')))
  const own = ownOf('sakhir')!
  const up = (x: number, z: number) => own.dunes!(x, z, course.survey(x, z).away, 0)
  expect(up(290, -100)).toBeGreaterThan(3)
  expect(up(760, 320)).toBeGreaterThan(8)
  for (let lap = 0; lap < 100; lap += 0.5) for (const off of [-12, 0, 12]) {
    const p = course.at(lap / 100, off)
    expect(up(p.x, p.z)).toBe(0)
  }
})

it('sets its palms clear of the road', async () => {
  const course = new Course(await loadFromDisk('2025-bahrain'), JSON.parse(readFileSync('public/data/circuits/sakhir.json', 'utf8')))
  const trees = ownOf('sakhir')!.trees!(course)
  expect(trees.length).toBeGreaterThan(250)
  for (const [x, z, size] of trees) {
    expect(size).toBeGreaterThan(0)
    expect(course.survey(x, z).away).toBeGreaterThan(12)
  }
})
