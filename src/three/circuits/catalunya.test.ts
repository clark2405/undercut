import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import { CATALUNYA } from './catalunya'

describe('Barcelona-Catalunya', async () => {
  const course = new Course(await loadFromDisk('2025-spanish'), JSON.parse(readFileSync('public/data/circuits/catalunya.json', 'utf8')))
  const dunes = CATALUNYA.dunes!

  it('raises the banks that people sit on, and not the road', () => {
    expect(dunes(-414, 205, 80, 0)).toBeCloseTo(9, 1)
    expect(dunes(-214, -125, 80, 0)).toBeCloseTo(5, 1)
    for (let i = 0; i < 400; i++) {
      const p = course.at(i / 400)
      for (const off of [-8, 0, 8]) {
        const [x, z] = [p.x - p.dz * off, p.z + p.dx * off]
        expect(dunes(x, z, course.survey(x, z).away, 0)).toBe(0)
      }
    }
  })

  it('has the blue mountains in the north east and wooded hills in the south east', () => {
    const { list, share } = CATALUNYA.mountains!
    for (let bearing = 0; bearing < 360; bearing += 5) for (let k = 0; k < list.length; k++) {
      expect(share(bearing, k)).toBeGreaterThanOrEqual(0)
      expect(share(bearing, k)).toBeLessThanOrEqual(1)
    }
    expect(share(32, 1)).toBeGreaterThan(share(200, 1) * 2)
    expect(share(158, 0)).toBeGreaterThan(share(70, 0) * 2)
  })

  it('keeps its white walls free of names along the back straight', () => {
    for (let lap = 66; lap < 72; lap++) for (const side of [-1, 1] as const) expect(CATALUNYA.board!(lap, side)).toBeNull()
    expect(CATALUNYA.board!(2, 1)).toBe(1)
  })
})
