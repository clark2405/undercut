import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import { Builder } from '../mesh'
import { seated } from '../onlookers'
import type { Site } from './own'
import { type Hill, hillside, shades, villages } from './parts'

const replay = await loadFromDisk('2025-austrian')
const course = new Course(replay, JSON.parse(readFileSync('public/data/circuits/spielberg.json', 'utf8')))
const site = (): Site => ({ course, out: new Builder(), lamps: new Builder(), seats: new Builder(), bright: 1, night: false, level: (x, z) => course.survey(x, z).y, free: () => true })
const HILL: Hill[] = [[35, 40, -1, 18, 46, 1]]

it('covers a slope with people who stay behind the fence and out of what is kept clear', () => {
  const s = site()
  const { x: half } = course.at(0.375)
  hillside(s, HILL, 5, ['#ff6a13'], (x) => x < half)
  const people = seated(s.seats.build()!)
  expect(people.length).toBeGreaterThan(100)
  for (const p of people) {
    expect(course.survey(p.x, p.z).away).toBeGreaterThan(14)
    expect(p.x).toBeLessThan(half + 3)
  }
})

it('keeps people out of gravel traps', () => {
  const { x: half } = course.at(0.375)
  const s: Site = { ...site(), gravel: (x) => x > half }
  hillside(s, HILL, 5, ['#ff6a13'])
  const people = seated(s.seats.build()!)
  expect(people.length).toBeGreaterThan(100)
  for (const p of people) expect(p.x).toBeLessThan(half + 3)
})

it('leaves room on a slope that is half full', () => {
  const [full, half] = [1, 0.3].map((share) => {
    const s = site()
    hillside(s, [[35, 40, -1, 18, 46, share]], 5, ['#ff6a13'])
    return s.seats.triangles
  })
  expect(half).toBeLessThan(full * 0.8)
})

it('gives every sunshade and flag its own place, and keeps villages away from the road', () => {
  const s = site()
  shades(s, [{ x: -700, z: -500, fx: 0, fz: 1 }, { x: -690, z: -500, fx: 0, fz: 1 }], 3, ['#ffffff', '#c9202a'])
  expect(s.out.triangles).toBeGreaterThan(20)
  let n = 0
  const empty = villages(s, [[820, 640, 300, 4]], () => ((n = (n * 16807 + 11) % 2147483647) / 2147483647), ['#ffffff'], ['#803020'])
  expect(empty(820, 5000, 100)).toBe(true)
  expect(empty(820, 5000, 100)).toBe(false)
})
