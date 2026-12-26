import { describe, expect, it } from 'vitest'
import { allowed, batteriesOf, type Charge, MOTOR } from './battery'
import { loadFromDisk, raceIndex } from './testing'

const races = raceIndex().filter((r) => r.season === 2026)
const known = races.filter((r) => r.id !== '2026-hungarian')

describe('the power the motor may give', () => {
  it('fades above 290 km/h, and later in overtake mode', () => {
    expect(allowed(100)).toBe(MOTOR)
    expect(allowed(290)).toBe(MOTOR)
    expect(allowed(320)).toBe(200)
    expect(allowed(345)).toBe(0)
    expect(allowed(337, true)).toBe(MOTOR)
    expect(allowed(355, true)).toBe(0)
  })
})

it('says nothing about earlier seasons, or a race whose speeds are borrowed', async () => {
  expect(batteriesOf(await loadFromDisk('2025-italian'))).toBeNull()
  expect(batteriesOf(await loadFromDisk('2026-hungarian'))).toBeNull()
})

describe.each(known.map((r) => r.id))('the batteries of %s', async (id) => {
  const replay = await loadFromDisk(id)
  const { meta } = replay
  const batteries = batteriesOf(replay)!
  const cars = meta.drivers.flatMap((d, car) => (d.finish !== null ? [car] : [])).slice(0, 6)
  const each = (visit: (c: Charge, car: number, t: number) => void) => {
    for (const car of cars) for (let t = 0; t < meta.drivers[car].finish!; t += meta.dt) visit(batteries.at(car, t), car, t)
  }

  it('stay between empty and full, and within what the rules allow', () => {
    let wrong = 0
    each((c, car, t) => {
      const { speed } = replay.telemetry(car, t)
      const fine = c.level >= 0 && c.level <= 1.0001 && c.power <= MOTOR + 0.1 && c.power >= -MOTOR - 0.1 && c.lap <= c.limit + 1
      // The feed has a few single samples that are wrong, so the car has to be slow for two of them.
      if (!fine || (speed < 40 && replay.telemetry(car, t + meta.dt).speed < 40 && c.power > 180)) wrong++
    })
    expect(wrong).toBe(0)
  })

  it('are half full on average', () => {
    for (const car of cars) {
      const { finish } = meta.drivers[car]
      let [sum, n] = [0, 0]
      for (let t = 0; t < finish!; t += meta.dt) if (replay.telemetry(car, t).speed > 20) [sum, n] = [sum + batteries.at(car, t).level, n + 1]
      expect(sum / n).toBeGreaterThan(0.4)
      expect(sum / n).toBeLessThan(0.65)
    }
  })

  it('leave overtake mode off behind the safety car and on lap 1', () => {
    let wrong = 0
    each((c, car, t) => {
      if (c.armed && (replay.neutral(t) || t < meta.drivers[car].laps[0].end - meta.dt)) wrong++
    })
    expect(wrong).toBe(0)
  })

  it('charge under braking, and as much on a lap as real cars do', () => {
    let [braking, charging, energy, laps] = [0, 0, 0, 0]
    each((c, car, t) => {
      const { brake, speed } = replay.telemetry(car, t)
      if (brake && speed > 150 && c.level < 0.97) {
        braking++
        if (c.mode === 'recharge') charging++
      }
      if (c.power < 0) energy -= (c.power * meta.dt) / 1000
    })
    for (const car of cars) laps += meta.drivers[car].laps.length
    expect(charging / braking).toBeGreaterThan(0.8)
    // The rules allow 8.5 megajoules. Monza gives the least.
    expect(energy / laps).toBeGreaterThan(5)
    expect(energy / laps).toBeLessThan(9)
  })
})
