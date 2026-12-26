import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import { Builder, inside, outline } from '../mesh'
import type { Site } from './own'
import { ZANDVOORT } from './zandvoort'

describe('the dunes at Zandvoort', () => {
  let course: Course
  let sand: ReturnType<typeof outline>[]
  let seats: ArrayLike<number>

  beforeAll(async () => {
    const circuit = JSON.parse(readFileSync('public/data/circuits/zandvoort.json', 'utf8'))
    course = new Course(await loadFromDisk('2025-dutch'), circuit)
    course.dunes = ZANDVOORT.dunes
    sand = circuit.scenery.sand.map(outline)
    const people = new Builder()
    const level = (x: number, z: number) => course.survey(x, z).y
    ZANDVOORT.build!({ course, out: new Builder(), lamps: new Builder(), seats: people, bright: 0.6, night: false, level, free: () => true, marks: [] } as unknown as Site)
    seats = people.build()!.getAttribute('position').array
  })

  it('are full of people, who keep out of the gravel', () => {
    const rows = seats.length / 12
    let trapped = 0
    for (let i = 0; i < seats.length; i += 12) if (sand.some((s) => inside(s, seats[i], seats[i + 2]))) trapped++
    expect(rows).toBeGreaterThan(4000)
    expect(trapped / rows).toBeLessThan(0.005)
  })

  it('paint nothing within reach of the road', () => {
    const { at } = ZANDVOORT.mosaic!
    const drawn = (away: number) => {
      let some = false
      for (let i = 0; i < 400; i++) {
        const out: [number, number, number, number] = [-1, -1, -1, -1]
        at(-300 + i * 3.7, -100 + i * 1.9, away, out)
        some ||= out.some((v) => v !== -1)
      }
      return some
    }
    expect(drawn(20)).toBe(false)
    expect(drawn(80)).toBe(true)
  })
})
