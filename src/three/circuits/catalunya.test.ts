import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import { type Crests, mountains } from '../mountains'
import { CATALUNYA } from './catalunya'

describe('Barcelona-Catalunya', async () => {
  const course = new Course(await loadFromDisk('2025-spanish'), JSON.parse(readFileSync('public/data/circuits/catalunya.json', 'utf8')))
  const dunes = CATALUNYA.dunes!

  it('raises the banks that people sit on, and not the road', () => {
    expect(dunes(-414, 205, 80, 0)).toBeCloseTo(9, 1)
    expect(dunes(-214, -125, 80, 0)).toBeGreaterThan(4.9)
    expect(dunes(-157, -106, 50, 0)).toBeCloseTo(5.5, 1)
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
    for (const crest of share as Crests) {
      expect([crest[0][0], crest.at(-1)![0]]).toEqual([0, 360])
      expect(crest.at(-1)![1]).toBe(crest[0][1])
      for (let i = 1; i < crest.length; i++) expect(crest[i][0]).toBeGreaterThan(crest[i - 1][0])
    }
    const points = mountains(list, share, 0, 1).geometry.getAttribute('position')
    /** How many degrees the skyline stands over the horizon at a bearing. */
    const crest = (bearing: number) => {
      let high = 0
      for (let i = 0; i < points.count; i++) {
        const [x, z] = [points.getX(i), points.getZ(i)]
        if (Math.abs(((Math.atan2(x, -z) * 180) / Math.PI + 360) % 360 - bearing) < 1) high = Math.max(high, (Math.atan2(points.getY(i), Math.hypot(x, z)) * 180) / Math.PI)
      }
      return high
    }
    // Its peak is right of the middle of the main straight and falls off to both sides.
    expect(Math.abs(crest(33) - 3.2)).toBeLessThan(0.4)
    expect(crest(33)).toBeGreaterThan(crest(28) + 0.5)
    expect(crest(33)).toBeGreaterThan(crest(60) + 1)
    // In the south a long ridge stands three degrees high, as the land does, and leaves the sky free in long lenses.
    for (const bearing of [162, 170]) expect(Math.abs(crest(bearing) - 3)).toBeLessThan(0.8)
    for (let bearing = 70; bearing < 344; bearing += 2) expect(crest(bearing)).toBeLessThan(4)
    // Cameras see 6 km far, and some stand 700 m from the middle.
    for (const [out, , high] of list) expect(out + high * 0.15 + 700).toBeLessThan(6000)
  })

  it('keeps its white walls free of names along the back straight', () => {
    for (let lap = 66; lap < 72; lap++) for (const side of [-1, 1] as const) expect(CATALUNYA.board!(lap, side)).toBeNull()
    expect(CATALUNYA.board!(2, 1)).toBe(1)
  })
})
