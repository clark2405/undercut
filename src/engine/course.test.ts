import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { type Circuit, circuitSlug } from './circuit'
import { Course, ROAD } from './course'
import { loadFromDisk } from './testing'

let course: Course
const fromDisk = (slug: string): Circuit => JSON.parse(readFileSync(`public/data/circuits/${slug}.json`, 'utf8'))

beforeAll(async () => {
  course = new Course(await loadFromDisk('2024-british'))
})

describe('course', () => {
  it('is as long as the real lap', () => {
    // Silverstone is 5.891 km. The outline cuts corners very slightly.
    expect(Math.abs(course.length - 5891) / 5891).toBeLessThan(0.02)
  })

  it('joins up at the start line', () => {
    const [a, b] = [course.at(0.999999), course.at(0)]
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.1)
  })

  it('offsets to the right of the direction of travel', () => {
    const [mid, right] = [course.at(0.3), course.at(0.3, 5)]
    expect(Math.hypot(right.x - mid.x, right.z - mid.z)).toBeCloseTo(5, 5)
    expect(mid.dx * (right.z - mid.z) - mid.dz * (right.x - mid.x)).toBeCloseTo(5, 5)
  })

  it('agrees with the replay about where cars are', () => {
    for (let t = 100; t < 5000; t += 50) {
      const away = Math.abs(course.progress(0, t) - course.replay.progress(0, t)) * course.length
      if (course.replay.status(0, t) === 'running') expect(away).toBeLessThan(5)
    }
  })

  it('moves cars smoothly and keeps them on the road', () => {
    const { replay } = course
    const step = 1 / 60
    let before = course.poses(1500)
    for (let t = 1500 + step; t < 1530; t += step) {
      const now = course.poses(t)
      now.forEach((p, car) => {
        if (replay.status(car, t) !== 'running' || replay.status(car, t - step) !== 'running') return
        const speed = (Math.hypot(p.x - before[car].x, p.z - before[car].z) / step) * 3.6
        expect(speed).toBeLessThan(420)
        // To the road where the car is. On its own line it can be a little further on than the timing says.
        expect(course.survey(p.x, p.z).away).toBeLessThan(ROAD - 1)
      })
      before = now
    }
  })

  it('never draws two running cars inside each other', () => {
    const { replay } = course
    // Where cars go across the road was worked out for the real one, which is wider than the stand-in.
    const real = new Course(replay, fromDisk(circuitSlug(replay.meta.circuit)))
    let least = Infinity
    for (let t = 5; t < 900; t += 0.4) {
      const poses = real.poses(t).filter((_, car) => replay.status(car, t) === 'running')
      poses.forEach((a, i) => poses.forEach((b, j) => {
        if (j > i) least = Math.min(least, Math.hypot(a.x - b.x, a.z - b.z))
      }))
    }
    expect(least).toBeGreaterThan(1.2)
  })
})

describe('course with a circuit file', () => {
  const hilly = (): Circuit => {
    const { track } = course.replay.meta
    return {
      track,
      z: track.map((_, i) => 20 + 15 * Math.sin((i / track.length) * Math.PI * 4)),
      left: track.map(() => 5),
      right: track.map(() => 8),
      widths: 'measured',
      sectors: [30, 60], corners: [],
      scenery: { stands: [], buildings: [], water: [], woods: [], sand: [], paved: [], trees: [] },
    }
  }

  it('takes height and width from the file', () => {
    const hills = new Course(course.replay, hilly())
    expect(hills.at(0).y).toBeCloseTo(20, 0)
    expect(hills.at(1 / 8).y).toBeCloseTo(35, 0)
    expect(hills.edges(0.4)).toEqual({ left: 5, right: 8 })
  })

  it('meets the road at the height of the road', () => {
    const hills = new Course(course.replay, hilly())
    for (let p = 0; p < 1; p += 0.05) {
      const road = hills.at(p, 8)
      expect(Math.abs(hills.survey(road.x, road.z).y - road.y)).toBeLessThan(0.6)
    }
  })

  it('knows how far the road is', () => {
    const p = course.at(0.25, 30)
    expect(course.survey(p.x, p.z).away).toBeCloseTo(30, 0)
  })

  it('finds the bridge at Suzuka, where the track crosses itself', async () => {
    const suzuka = new Course(await loadFromDisk('2024-japanese'), fromDisk('suzuka'))
    const steps = Array.from({ length: 1000 }, (_, i) => i / 1000)
    const bridge = steps.filter((p) => suzuka.isBridge(p))
    expect(bridge.length).toBeGreaterThan(0)
    // One crossing, so one short stretch of road.
    expect((bridge[bridge.length - 1] - bridge[0]) * suzuka.length).toBeLessThan(80)
  })

  it('climbs Eau Rouge', async () => {
    const spa = new Course(await loadFromDisk('2024-belgian'), fromDisk('spa-francorchamps'))
    const { low, high } = spa.bounds()
    expect(high - low).toBeGreaterThan(90)
    const steepest = Math.max(...Array.from({ length: 700 }, (_, i) => spa.at(i / 700).slope))
    expect(steepest).toBeGreaterThan(0.1)
    expect(steepest).toBeLessThan(0.25)
  })

  it('names the file after the circuit', () => {
    expect(circuitSlug('Monte Carlo')).toBe('monte-carlo')
    expect(circuitSlug('Spa-Francorchamps')).toBe('spa-francorchamps')
  })

  it('puts the start line where the cars stand, not at the timing line', async () => {
    const start = async (race: string, slug: string) => new Course(await loadFromDisk(race), fromDisk(slug)).startLine()
    expect(await start('2024-italian', 'monza')).toBeGreaterThan(270)
    expect(await start('2024-bahrain', 'sakhir')).toBeGreaterThan(210)
    expect(Math.abs(await start('2024-canadian', 'montreal'))).toBeLessThan(45)
  })
})
