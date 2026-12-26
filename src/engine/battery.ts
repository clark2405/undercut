import type { Replay } from './replay'

/**
 * How full the battery of a 2026 car is, and what its electric motor does.
 *
 * Teams keep this to themselves and the timing feed does not have it, so it is worked out from what
 * the feed does have. Speed and its change give the power that reached the road. What the engine
 * cannot have given came from the battery, and what is missing at full throttle went into it.
 * How much a car loses to drag and tyres is not known either, so it is set to make the battery half full on average.
 */

/** Kilojoules between a full and an empty battery, as the rules allow. */
export const STORE = 4000
/** The most the motor gives or takes, in kilowatts. */
export const MOTOR = 350
/** What the engine gives, in kilowatts, and the share of it that reaches the road. */
export const ENGINE = 400
const REACHES = 0.96
/** How much of its power the engine gives for a throttle pedal from 0 to 100. */
const burn = (pedal: number) => Math.min(1, Math.max(0, (pedal - 5) / 45))
/** At full throttle the motor took less than this until the rules changed for Miami. */
const CLIP = 250
const CLIP_RAISED = '2026-05-01'
/** Kilograms of car and driver, and of fuel at the start. */
const CAR = 772
const FUEL = 70
/** Kilojoules a car may charge on one lap, and how many more on a lap with overtake mode. */
const LAP = 8500
const EXTRA = 500
/** Below this speed in km/h the motor may not drive the car, so that nobody is launched by it. */
const LAUNCH = 50
/** Share of what is taken that can be used again. */
const KEPT = 0.95
/** Seconds to the car ahead that allow overtake mode for the next lap. */
const CLOSE = 1

export type Mode = 'overtake' | 'deploy' | 'recharge' | 'idle'

export interface Charge {
  /** From 0, empty, to 1, full. */
  level: number
  /** Kilowatts, positive when the motor drives the car and negative when it charges the battery. */
  power: number
  mode: Mode
  /** Kilowatts from the engine, some of which may go into the battery. */
  engine: number
  /** Kilojoules charged since the lap began, and the most the rules allow on it. */
  lap: number
  limit: number
  /** True on laps on which the car may use overtake mode. */
  armed: boolean
}

/** What the motor may give at a speed in km/h. It fades at high speed, and later for a car close behind another. */
export function allowed(speed: number, overtake = false): number {
  const most = overtake ? 7100 - 20 * speed : speed < 340 ? 1800 - 5 * speed : 6900 - 20 * speed
  return Math.min(MOTOR, Math.max(0, most))
}

/** Drag in kilowatts at a speed in m/s. The wings lie flat on the straights, which are where cars are fast. */
const drag = (v: number) => {
  const flat = Math.min(1, Math.max(0, (v - 55) / 20))
  return 0.0006 * (1.5 - 0.4 * flat) * v ** 3 + 0.1 * v
}

interface Track {
  level: Float32Array
  power: Float32Array
  /** Kilojoules charged on the lap so far. */
  taken: Float32Array
  /** The laps with overtake mode, and the part of them without a safety car or a red flag. */
  armed: Uint8Array
  free: Uint8Array
}

/** What each sample asks of the motor, in kilowatts, all worked out before the drag of the car is known. */
interface Demand {
  /** What the road got beyond what the engine can have given, without drag. */
  want: Float32Array
  drag: Float32Array
  /** The least and the most the motor does. */
  least: Float32Array
  most: Float32Array
  /** 1 while the car is moving in the race. */
  busy: Uint8Array
}

export class Batteries {
  private readonly tracks: (Track | undefined)[] = []

  private constructor(private readonly replay: Replay) {}

  /** Whether a car has been worked out. The first question about it takes a few milliseconds. */
  ready(car: number): boolean {
    return !!this.tracks[car]
  }

  /** Null for seasons before 2026, and where the speeds are not those of the race itself. */
  static of(replay: Replay): Batteries | null {
    return replay.meta.date >= '2026' && !replay.meta.borrowed ? new Batteries(replay) : null
  }

  at(car: number, t: number): Charge {
    const { level, power, taken, armed, free } = (this.tracks[car] ??= this.follow(car))
    const { dt } = this.replay.meta
    const f = Math.min(Math.max(t / dt, 0), level.length - 1)
    const i = Math.min(Math.floor(f), level.length - 2)
    const mix = (list: Float32Array) => list[i] + (list[i + 1] - list[i]) * (f - i)
    const { speed, throttle, brake } = this.replay.telemetry(car, t)
    const now = mix(power)
    const may = free[i] === 1
    const over = may && now > allowed(speed) + 30
    return {
      level: mix(level), power: now, mode: now < -25 ? 'recharge' : over ? 'overtake' : now > 25 ? 'deploy' : 'idle',
      engine: brake ? 0 : ENGINE * burn(throttle), lap: taken[i], limit: LAP + armed[i] * EXTRA, armed: may,
    }
  }

  private follow(car: number): Track {
    const { meta } = this.replay
    const armed = this.arm(car)
    const free = armed.slice()
    for (const { from, to } of meta.neutral) free.fill(0, Math.floor(from / meta.dt), Math.ceil(to / meta.dt))
    const asked = this.demand(car, free)
    const ends = meta.drivers[car].laps.map((l) => Math.ceil(l.end / meta.dt))
    let [low, high] = [0.6, 6]
    let track = this.run(asked, (low + high) / 2, armed, ends)
    for (let k = 0; k < 11; k++) {
      // More drag means that more came from the battery.
      if (track.mean > 0.5) low = (low + high) / 2
      else high = (low + high) / 2
      track = this.run(asked, (low + high) / 2, armed, ends)
    }
    return { ...track, free }
  }

  private demand(car: number, free: Uint8Array): Demand {
    const { meta, cars } = this.replay
    const { speed, throttle, flags } = cars[car]
    const { dt, samples: n } = meta
    const d = meta.drivers[car]
    const end = d.retired ?? d.finish ?? Infinity
    const clip = meta.date < CLIP_RAISED ? CLIP : MOTOR
    const [want, drags, least, most] = Array.from({ length: 4 }, () => new Float32Array(n))
    const busy = new Uint8Array(n)
    const smooth = (i: number) => (speed[Math.max(0, i - 1)] + 2 * speed[i] + speed[Math.min(n - 1, i + 1)]) / 4
    for (let i = 1; i < n - 1; i++) {
      const t = i * dt
      const kmh = smooth(i)
      if (t > end) break
      if (kmh < 18) continue
      busy[i] = 1
      const v = kmh / 3.6
      const pedal = throttle[i]
      if (flags[i] & 16) {
        // Slowly rolling wheels give less and less.
        least[i] = most[i] = -MOTOR * Math.min(1, kmh / 120) * (pedal > 30 ? 0.5 : 1)
        continue
      }
      const mass = CAR + FUEL * (1 - Math.min(1, t / (d.finish ?? n * dt)))
      const push = (mass * v * (smooth(i + 1) - smooth(i - 1))) / 3.6 / (2 * dt) / 1000
      want[i] = push - ENGINE * REACHES * burn(pedal)
      drags[i] = drag(v)
      // The grip of the tyres holds a car back out of slow corners, not its motor.
      least[i] = -(pedal >= 98 ? clip * Math.min(1, Math.max(0, (kmh - 200) / 40)) : MOTOR * Math.min(1, Math.max(0, (kmh - 80) / 80)))
      most[i] = kmh < LAUNCH ? 0 : allowed(kmh, free[i] === 1)
    }
    return { want, drag: drags, least, most, busy }
  }

  private run({ want, drag, least, most, busy }: Demand, thick: number, armed: Uint8Array, ends: number[]): Omit<Track, 'free'> & { mean: number } {
    const { dt } = this.replay.meta
    const n = want.length
    const level = new Float32Array(n)
    const power = new Float32Array(n)
    const takes = new Float32Array(n)
    // Cars line up with a battery that is nearly full.
    let store = STORE * 0.9
    let p = 0
    let lap = 0
    let taken = 0
    let sum = 0
    let count = 0
    for (let i = 0; i < n; i++) {
      if (i === ends[lap]) {
        lap++
        taken = 0
      }
      // One sample alone is rough.
      const asked = want[i] + drag[i] * thick
      p += ((asked < least[i] ? least[i] : asked > most[i] ? most[i] : asked) - p) * 0.6
      if (p > 0) {
        // What the rules allow at this speed holds at once.
        if (p > most[i]) p = Math.max(0, most[i])
        if (p * dt > store) p = store / dt
        store -= p * dt
      } else {
        const room = Math.min((STORE - store) / KEPT, LAP + armed[i] * EXTRA - taken) / dt
        if (-p > room) p = -room
        taken -= p * dt
        store -= p * KEPT * dt
      }
      level[i] = store / STORE
      power[i] = p
      takes[i] = taken
      sum += level[i] * busy[i]
      count += busy[i]
    }
    return { level, power, taken: takes, armed, mean: sum / (count || 1) }
  }

  /** The laps on which a car may use overtake mode: it was close behind another at the end of the lap before. */
  private arm(car: number): Uint8Array {
    const { replay } = this
    const { meta } = replay
    const armed = new Uint8Array(meta.samples)
    const { laps } = meta.drivers[car]
    laps.forEach((lap, i) => {
      const next = laps[i + 1]?.end ?? meta.drivers[car].retired
      if (!next) return
      const ahead = replay.standings(lap.end).find((s) => s.car === car)
      if (!ahead || ahead.interval === null || ahead.interval > CLOSE) return
      if (meta.neutral.some((s) => s.from < lap.end && s.to > lap.end)) return
      armed.fill(1, Math.ceil(lap.end / meta.dt), Math.ceil(next / meta.dt))
    })
    return armed
  }
}

const made = new WeakMap<Replay, { batteries: Batteries | null }>()

/** The batteries of a race, shared by the panels and the 3D view. Null where nothing can be said about them. */
export function batteriesOf(replay: Replay): Batteries | null {
  if (!made.has(replay)) made.set(replay, { batteries: Batteries.of(replay) })
  return made.get(replay)!.batteries
}
