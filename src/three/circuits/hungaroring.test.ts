import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import { Builder, inside, outline } from '../mesh'
import { HUNGARORING } from './hungaroring'
import type { Site } from './own'

describe('the Hungaroring', () => {
  let course: Course
  let sand: ReturnType<typeof outline>[]

  beforeAll(async () => {
    const circuit = JSON.parse(readFileSync('public/data/circuits/hungaroring.json', 'utf8'))
    course = new Course(await loadFromDisk('2025-hungarian'), circuit)
    course.dunes = HUNGARORING.dunes
    sand = circuit.scenery.sand.map(outline)
  })

  it('has its banks full of people, and nobody on the sand', () => {
    const people = new Builder()
    const level = (x: number, z: number) => course.survey(x, z).y
    HUNGARORING.build!({ course, out: new Builder(), lamps: new Builder(), seats: people, bright: 0.6, night: false, level, free: () => true, marks: [] } as unknown as Site)
    const p = people.build().getAttribute('position').array
    let trapped = 0
    for (let i = 0; i < p.length; i += 12) if (sand.some((s) => inside(s, p[i], p[i + 2]))) trapped++
    expect(p.length / 12).toBeGreaterThan(4000)
    expect(trapped).toBe(0)
  })

  it('keeps the walls clear of the painted run-off of the first corner', () => {
    for (let lap = 13.9; lap < 17; lap += 0.1) expect(HUNGARORING.wall!(lap, -1)).toBeGreaterThanOrEqual(25)
    expect(HUNGARORING.wall!(15, 1)).toBeUndefined()
  })

  it('takes the usual wall away only where the straight one stands', () => {
    expect(HUNGARORING.wall!(55, -1)).toBeNaN()
    expect(HUNGARORING.wall!(55, 1)).toBeUndefined()
    expect(HUNGARORING.wall!(53.4, -1)).toBe(17)
  })
})
