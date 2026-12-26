import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import { Builder } from '../mesh'
import type { Site } from './own'
import { SPIELBERG } from './spielberg'

describe('Spielberg', () => {
  let course: Course
  /** Middles of the strips of the fields, which are wide and green, and of the long halls, by their eaves of 67 m. */
  const fields: number[][] = []
  const halls: number[][] = []

  beforeAll(async () => {
    course = new Course(await loadFromDisk('2025-austrian'), JSON.parse(readFileSync('public/data/circuits/spielberg.json', 'utf8')))
    course.dunes = SPIELBERG.dunes
    const out = new Builder()
    const level = (x: number, z: number) => course.survey(x, z).y
    SPIELBERG.build!({ course, out, lamps: new Builder(), seats: new Builder(), bright: 1, night: false, level, free: () => true, marks: [] } as unknown as Site)
    const built = out.build()!
    const [p, c] = [built.getAttribute('position').array, built.getAttribute('color').array]
    for (let i = 0; i < p.length; i += 12) {
      const [w, d] = [Math.hypot(p[i + 3] - p[i], p[i + 5] - p[i + 2]), Math.hypot(p[i + 6] - p[i + 3], p[i + 8] - p[i + 5])]
      const middle = [(p[i] + p[i + 6]) / 2, (p[i + 2] + p[i + 8]) / 2]
      if (w > 35 && w < 60 && d > 35 && d < 60 && c[i + 1] > c[i] && c[i + 1] > c[i + 2] * 2) fields.push(middle)
    }
    for (let i = 0; i + 5 < p.length; i += 3) {
      if (Math.abs(Math.hypot(p[i + 3] - p[i], p[i + 5] - p[i + 2]) - 67) > 0.1 || Math.abs(p[i + 4] - p[i + 1]) > 0.01) continue
      const [x, z] = [(p[i] + p[i + 3]) / 2, (p[i + 2] + p[i + 5]) / 2]
      if (!halls.some(([u, v]) => Math.hypot(x - u, z - v) < 25)) halls.push([x, z])
    }
  })

  it('has fields on the valley floor, well away from the road', () => {
    expect(fields.length).toBeGreaterThan(300)
    for (const [x, z] of fields) expect(course.survey(x, z).away).toBeGreaterThan(120)
  })

  it('has ten long white halls, none of them on a field', () => {
    expect(halls.length).toBe(10)
    expect(halls.filter(([x, z]) => fields.some(([u, v]) => Math.hypot(x - u, z - v) < 30))).toEqual([])
  })

  it('has no tree in a field', () => {
    expect(SPIELBERG.trees!(course).filter(([x, z]) => fields.some(([u, v]) => Math.hypot(x - u, z - v) < 15))).toEqual([])
  })
})
