import { existsSync, readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { type Circuit, circuitSlug } from './circuit'
import { Course, type Pose } from './course'
import { packLanes, stampOf, unpackLanes } from './lanes-file'
import { loadFromDisk, raceIndex } from './testing'
import { MARGIN, racingLine, onward } from './traffic'

const [WIDE, LONG] = [2, 5.6]

/** Metres two cars overlap by, or less than nothing when they are apart. */
function overlap(a: Pose, b: Pose) {
  const axes = [[a.dx, a.dz], [-a.dz, a.dx], [b.dx, b.dz], [-b.dz, b.dx]]
  const half = (p: Pose, x: number, z: number) => (Math.abs(p.dx * x + p.dz * z) * LONG + Math.abs(p.dx * z - p.dz * x) * WIDE) / 2
  return Math.min(...axes.map(([x, z]) => half(a, x, z) + half(b, x, z) - Math.abs((b.x - a.x) * x + (b.z - a.z) * z)))
}

describe('the racing line', () => {
  // A lap with two straights and two half circles, on a road 12 m wide.
  const bend = (cx: number, from: number) => Array.from({ length: 20 }, (_, i) => {
    const a = from + (i / 20) * Math.PI
    return [cx + 60 * Math.cos(a), 0, 60 * Math.sin(a), 6, 6]
  })
  const straight = (x0: number, x1: number, z: number) => Array.from({ length: 30 }, (_, i) => [x0 + ((x1 - x0) * i) / 30, 0, z, 6, 6])
  const lap = [...straight(-150, 150, -60), ...bend(150, -Math.PI / 2), ...straight(150, -150, 60), ...bend(-150, Math.PI / 2)]
  const line = racingLine(lap)

  it('stays on the road', () => {
    for (const off of line) expect(Math.abs(off)).toBeLessThanOrEqual(6 - MARGIN + 1e-9)
  })

  it('goes wide before a bend and close to the inside in the middle of it', () => {
    // Both bends turn right, so the inside is to the right.
    expect(line[40]).toBeGreaterThan(3)
    expect(Math.min(...line.slice(15, 34))).toBeLessThan(-2)
  })
})

// A narrow street circuit, a race with a poor feed, one with a very busy first lap, and one where the
// whole field squeezes through the inside of tight bends.
describe.each(['2025-monaco', '2026-chinese', '2025-canadian', '2026-united-states'])('traffic in %s', (id) => {
  let course: Course
  let circuit: Circuit | null
  beforeAll(async () => {
    const replay = await loadFromDisk(id)
    const file = `public/data/circuits/${circuitSlug(replay.meta.circuit)}.json`
    circuit = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null
    course = new Course(replay, circuit)
  })
  const racing = (car: number, t: number) => [t - 1, t, t + 1].every((at) => course.replay.status(car, at) === 'running')

  it('hardly ever has cars inside each other', () => {
    const share = (from: number, to: number, step: number) => {
      let [seen, deep] = [0, 0]
      for (let t = from; t < to; t += step) {
        const poses = course.poses(t)
        seen++
        if (poses.some((a, i) => racing(i, t) && poses.some((b, j) => j > i && racing(j, t) && overlap(a, b) > 0.4))) deep++
      }
      return deep / seen
    }
    expect(share(0, 60, 0.25)).toBeLessThan(0.02)
    expect(share(60, 1500, 1)).toBeLessThan(0.01)
  })

  it('moves cars at the speed they really had, without jumps', () => {
    const step = 1 / 60
    const off: number[] = []
    for (const from of [4, 700]) {
      let before = course.poses(from)
      for (let t = from + step; t < from + 40; t += step) {
        const now = course.poses(t)
        now.forEach((p, car) => {
          if (!racing(car, t)) return
          const drawn = (Math.hypot(p.x - before[car].x, p.z - before[car].z) / step) * 3.6
          off.push(Math.abs(drawn - course.replay.telemetry(car, t).speed))
        })
        before = now
      }
    }
    off.sort((a, b) => a - b)
    expect(off[Math.floor(off.length * 0.95)]).toBeLessThan(35)
    expect(off[off.length - 1]).toBeLessThan(220)
  })

  it('never has them surge and brake again for no reason', () => {
    // How far a car's speed is from halfway between a moment before and after, in metres per second.
    const [step, apart] = [0.1, 4]
    let [seen, jerks, back] = [0, 0, 0]
    for (const from of [0, 1200]) {
      const speeds = course.replay.cars.map(() => [] as number[])
      let before = course.poses(from)
      for (let t = from + step; t < from + 60; t += step) {
        const now = course.poses(t)
        now.forEach((p, car) => {
          const d = before[car]
          speeds[car].push(racing(car, t) ? ((p.x - d.x) * p.dx + (p.z - d.z) * p.dz) / step : NaN)
        })
        before = now
      }
      for (const v of speeds) {
        for (let i = apart; i < v.length - apart; i++) {
          const off = Math.abs(v[i] - (v[i - apart] + v[i + apart]) / 2)
          if (Number.isNaN(off)) continue
          seen++
          if (off > 3) jerks++
          if (v[i] < -0.3) back++
        }
      }
    }
    expect(jerks / seen).toBeLessThan(0.02)
    expect(back).toBe(0)
  })

  it('has them turn almost as calmly as if each were alone', () => {
    // How far a car's rate of turn is from halfway between half a second before and after, in degrees per second.
    const [step, apart] = [0.1, 5]
    const twitch = (shown: Course, from: number, to: number) => {
      const turns = shown.replay.cars.map(() => [] as number[])
      let before = shown.poses(from)
      for (let t = from + step; t < to; t += step) {
        const now = shown.poses(t)
        now.forEach((p, car) => {
          const d = before[car]
          turns[car].push(racing(car, t) ? (Math.asin(Math.max(-1, Math.min(1, d.dx * p.dz - d.dz * p.dx))) / step) * (180 / Math.PI) : NaN)
        })
        before = now
      }
      const off = turns.flatMap((v) => v.map((x, i) => x - (v[i - apart] + v[i + apart]) / 2)).filter((x) => !Number.isNaN(x))
      return Math.sqrt(off.reduce((sum, x) => sum + x * x, 0) / off.length)
    }
    const { replay } = course
    const alone = Object.assign(Object.create(replay) as typeof replay, { lanes: { aside: replay.lanes!.aside.map((v) => new Float32Array(v.length)), ahead: replay.lanes!.ahead } })
    const free = new Course(alone, circuit)
    expect(twitch(course, 8, 48) - twitch(free, 8, 48)).toBeLessThan(2)
    expect(twitch(course, 900, 930) - twitch(free, 900, 930)).toBeLessThan(0.5)
  })
})

describe('making room', () => {
  it('has a car stop sooner and wait instead of rolling back', () => {
    // It drives 5 m, stands, and goes on, while it should give way by 6 m.
    const way = Float64Array.from([0, 5, 5, 5, 10, 20].map((m) => m / 1000))
    const ahead = [Float32Array.from([0, 0, -3, -6, -6, -2])]
    onward({ ahead }, [way], 1000)
    const at = [...ahead[0]].map((m, k) => m + way[k] * 1000)
    at.forEach((m, k) => k && expect(m).toBeGreaterThanOrEqual(at[k - 1] - 1e-4))
    expect(at[5]).toBeCloseTo(18)
  })
})

describe('the files with where cars are', () => {
  it('hold what went in, to the centimetre', async () => {
    const wave = (k: number) => Float32Array.from({ length: 500 }, (_, i) => k * Math.sin(i / 9))
    const lanes = { aside: [wave(3), wave(-5)], ahead: [wave(11), wave(0)] }
    const back = await unpackLanes(packLanes(lanes, '0123abcd').buffer, 2, 500)
    expect(back!.stamp).toBe('0123abcd')
    lanes.ahead[0].forEach((v, i) => expect(Math.abs(back!.lanes.ahead[0][i] - v)).toBeLessThan(0.0051))
    expect(await unpackLanes(packLanes(lanes, '0123abcd').buffer, 3, 500)).toBeNull()
  })

  it.each(raceIndex().map((r) => r.id))('are up to date for %s', async (id) => {
    const read = (name: string) => (existsSync(name) ? new Uint8Array(readFileSync(name)) : new Uint8Array())
    const meta = JSON.parse(readFileSync(`public/data/${id}.json`, 'utf8'))
    const file = await unpackLanes(read(`public/data/${id}.lanes`).buffer as ArrayBuffer, meta.drivers.length, meta.samples)
    // If this fails, run: node scripts/build_traffic.mjs
    expect(file?.stamp).toBe(stampOf(read(`public/data/${id}.race`), read(`public/data/circuits/${circuitSlug(meta.circuit)}.json`)))
  })
})
