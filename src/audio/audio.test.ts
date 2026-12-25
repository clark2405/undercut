import { beforeAll, describe, expect, it } from 'vitest'
import { pitStopsOf } from '../engine/pitstops'
import type { Replay } from '../engine/replay'
import { loadFromDisk } from '../engine/testing'
import { Director, type Moment } from './director'
import { Drive, IDLE, RATIO, seasonOf } from './drive'
import { bends, crewSounds, doppler, dull, fade, neighbours } from './hear'
import { BASE_RPM, crackleShot, crowdLoop, dropShot, engineLoop, FIRING, gunShot, noiseLoop, rotorLoop } from './wave'

const RATE = 48000

/** How strong one frequency is in a sound. */
function strength(x: Float32Array, hz: number) {
  let [re, im] = [0, 0]
  for (let i = 0; i < x.length; i++) {
    re += x[i] * Math.cos((2 * Math.PI * hz * i) / RATE)
    im += x[i] * Math.sin((2 * Math.PI * hz * i) / RATE)
  }
  return Math.hypot(re, im) / x.length
}

describe('engine sound', () => {
  it('fires six times in two turns of the crank, 90 and then 150 degrees apart', () => {
    const gaps = FIRING.map((a, i) => (FIRING[i + 1] ?? 720) - a)
    expect(gaps).toEqual([90, 150, 90, 150, 90, 150])
  })

  it('is strongest at the firing frequency and at the uneven beat below it', () => {
    const loop = engineLoop(RATE, true)
    const turn = BASE_RPM / 60
    const fire = strength(loop, turn * 3)
    expect(turn * 3).toBeCloseTo(550)
    for (const order of [0.5, 1, 2, 2.5, 3.5]) expect(strength(loop, turn * order)).toBeLessThan(fire * 0.35)
    expect(strength(loop, turn * 1.5)).toBeGreaterThan(fire * 0.3)
  })

  it('joins up at the ends of every loop and starts and ends every one-off in silence', () => {
    for (const x of [engineLoop(RATE, true), engineLoop(RATE, false), noiseLoop(RATE, 1, 0.9, 1), crowdLoop(RATE), rotorLoop(RATE)]) {
      let most = 0
      for (let i = 1; i < x.length; i++) most = Math.max(most, Math.abs(x[i] - x[i - 1]))
      expect(Math.abs(x[0] - x[x.length - 1])).toBeLessThanOrEqual(most)
    }
    for (const x of [gunShot(RATE, true), gunShot(RATE, false), dropShot(RATE), crackleShot(RATE, 5)]) {
      expect(Math.abs(x[0])).toBeLessThan(0.05)
      expect(Math.abs(x[x.length - 1])).toBeLessThan(0.05)
      expect(x.every(Number.isFinite)).toBe(true)
    }
  })
})

describe('gearbox', () => {
  const drive = (year: number) => new Drive(seasonOf(year))

  it('changes up on revs, one gear at a time, however late the feed says so', () => {
    const d = drive(2025)
    const ups: number[] = []
    for (let v = 80; v < 330; v += 1.2) {
      const before = d.gear
      d.step(0.05, v, 100, false, 2)
      expect(d.gear - before).toBeLessThanOrEqual(before === 1 ? 7 : 1)
      if (d.shift) ups.push(Math.round(d.rpm))
      expect(d.rpm).toBeLessThan(12000)
    }
    expect(d.gear).toBe(8)
    expect(ups).toHaveLength(6)
    for (const rpm of ups) expect(rpm).toBeGreaterThan(8800)
  })

  it('goes down through the gears under braking without revving too high', () => {
    const d = drive(2025)
    for (let v = 330; v > 75; v -= 7) {
      d.step(0.05, v, 0, true, 8)
      expect(d.rpm).toBeLessThan(12000)
    }
    expect(d.gear).toBe(2)
  })

  it('keeps the revs up in slow corners from 2026', () => {
    const corner = (year: number) => {
      const d = drive(year)
      for (let v = 300; v > 76; v -= 6) d.step(0.05, v, 0, true, v < 120 ? 2 : 8)
      for (let i = 0; i < 20; i++) d.step(0.05, 76, 0, false, 2)
      return d.rpm
    }
    expect(corner(2025)).toBeCloseTo(76 * RATIO[2], -1)
    expect(corner(2026)).toBeCloseTo(76 * RATIO[1], -1)
  })

  it('idles when the car stands and holds revs for a start', () => {
    const d = drive(2025)
    d.step(0.05, 0, 0, false, 1)
    expect(d.rpm).toBe(IDLE)
    d.step(0.05, 0, 0, false, 1, true)
    expect(d.rpm).toBeGreaterThan(9000)
  })

  it('has a turbo that falls away faster without the motor on it', () => {
    const left = (year: number) => {
      const d = drive(year)
      for (let i = 0; i < 60; i++) d.step(0.05, 280, 100, false, 8)
      for (let i = 0; i < 16; i++) d.step(0.05, 270, 0, false, 8)
      return d.turbo
    }
    expect(left(2026)).toBeLessThan(left(2025) - 0.15)
  })
})

describe('distance', () => {
  it('gets softer, duller and lower as a car goes away', () => {
    expect(fade(5, 14)).toBe(1)
    expect(fade(100, 14)).toBeLessThan(fade(50, 14))
    expect(dull(10000, 200)).toBeLessThan(dull(10000, 20))
    expect(doppler(80)).toBeCloseTo(343 / 423)
    expect(doppler(-80)).toBeCloseTo(343 / 263)
    expect(doppler(-1e6)).toBeLessThan(1.4)
  })

  it('measures how tight a bend is', () => {
    const circle = Array.from({ length: 400 }, (_, i) => [Math.cos((i / 400) * 2 * Math.PI) * 1000, Math.sin((i / 400) * 2 * Math.PI) * 1000] as [number, number])
    for (const b of bends(circle)) expect(b).toBeCloseTo(1 / 100, 3)
  })
})

describe('in a race', () => {
  let replay: Replay
  beforeAll(async () => {
    replay = await loadFromDisk('2025-british')
  })
  const at = (over: Partial<Moment>): Moment => ({ t: 1000, car: 0, view: 'chase', speed: 1, ears: null, ...over })

  it('finds the nearest cars in order', () => {
    const out = Array.from({ length: 4 }, () => ({ car: -1, ahead: 0 }))
    for (let t = 5; t < 3000; t += 97) {
      const n = neighbours(replay, 3, t, out)
      const all = replay.meta.drivers
        .map((d, car) => ({ d, car, laps: replay.progress(car, t) - replay.progress(3, t) }))
        .filter(({ d, car }) => car !== 3 && !(d.finish !== null && t > d.finish) && !(d.retired !== null && t >= d.retired))
        .map(({ laps }) => Math.abs(laps - Math.round(laps)) * replay.meta.lapLength)
        .filter((m) => m <= 260).sort((a, b) => a - b).slice(0, 4)
      expect(out.slice(0, n).map((o) => Math.round(Math.abs(o.ahead)))).toEqual(all.map(Math.round))
    }
  })

  it('works the guns on and off four wheels, then drops the car, all while it stands', () => {
    const stop = pitStopsOf(replay).stops.flat().find((s) => s.box && s.changed)!
    const sounds = crewSounds(stop)
    expect(sounds.map((s) => s.what)).toEqual([...Array(4).fill('loosen'), ...Array(4).fill('tighten'), 'drop'])
    expect(sounds[0].t).toBeGreaterThanOrEqual(stop.box!.from - 0.2)
    expect(sounds[8].t).toBeLessThan(stop.box!.to + 0.2)
  })

  it('plays each of the crew sounds once', () => {
    const stop = pitStopsOf(replay).stops.flat().find((s) => s.box && s.changed)!
    const d = new Director(replay)
    const heard: string[] = []
    for (let t = stop.enter + 0.1; t < stop.exit!; t += 0.05) d.crew(at({ t, car: stop.car }), t - 0.05, (what) => heard.push(what))
    expect(heard).toHaveLength(9)
  })

  it('knows a jump from the race moving on', () => {
    const d = new Director(replay)
    d.hear(at({}))
    expect(d.jumps(at({ t: 1000.05 }))).toBe(false)
    expect(d.jumps(at({ t: 1010 }))).toBe(true)
    expect(d.jumps(at({ t: 999 }))).toBe(true)
    expect(d.jumps(at({ t: 1000.05, car: 2 }))).toBe(true)
    expect(d.jumps(at({ t: 1003, speed: 60 }))).toBe(false)
  })

  it('copes with a clock that stands still between two moments', () => {
    const d = new Director(replay)
    const ears = new Float32Array(replay.meta.drivers.length * 2).fill(20)
    for (const t of [1000, 1000, 1000, 1000.05, 1000.1]) d.hear(at({ t, view: 'tv', ears }))
    for (const e of [d.scene.own, ...d.scene.others]) expect(Number.isFinite(e.pitch) && Number.isFinite(e.gain)).toBe(true)
  })

  it('keeps every value in range, in every view and at every speed', () => {
    for (const view of ['map', 'tv', 'chase', 'onboard', 'heli'] as const) {
      for (const speed of [1, 5, 20]) {
        const d = new Director(replay)
        const ears = new Float32Array(replay.meta.drivers.length * 2).map((_, i) => (i % 2 ? 0.4 : 20 + i))
        for (let t = 1200; t < 1330; t += 0.05 * speed) {
          d.hear(at({ t, view, speed, ears: view === 'tv' ? ears : null }))
          const { own, others, ...beds } = d.scene
          for (const e of [own, ...others]) {
            expect(e.gain).toBeGreaterThanOrEqual(0)
            expect(e.gain).toBeLessThanOrEqual(1)
            expect(e.rpm * e.pitch).toBeGreaterThan(3000)
            expect(e.rpm * e.pitch).toBeLessThan(18000)
            expect(Math.abs(e.pan)).toBeLessThanOrEqual(1)
          }
          for (const v of Object.values(beds)) expect(Number.isFinite(v) && v >= 0).toBe(true)
        }
        expect(d.sharp).toBe(speed <= 5)
      }
    }
  })
})
