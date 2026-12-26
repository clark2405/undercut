import { startKind } from '../start'
import type { Lanes } from './traffic'
import type { CarSamples, Driver, Lap, Neutral, RaceMeta } from './types'

export type Status = 'running' | 'pit' | 'finished' | 'retired'

export interface Standing {
  car: number
  driver: Driver
  position: number
  progress: number
  status: Status
  /** Seconds behind, or null when it cannot be measured yet. */
  gap: number | null
  interval: number | null
  /** Whole laps behind the leader. */
  lapsDown: number
  tyre: Pick<Lap, 'tyre' | 'age' | 'stint'>
}

export interface Telemetry {
  speed: number
  throttle: number
  gear: number
  brake: boolean
}

/** No car gains more speed than this off the line, in km/h per second. */
const LAUNCH = 45

/** Answers "what did the race look like at time t?". Holds no clock and no UI state. */
export class Replay {
  /** Where the cars are across the road, for the 3D view. It may arrive after the race itself. */
  lanes?: Lanes
  /** Settles once `lanes` is there, or is known to be missing. */
  lanesLoaded?: Promise<void>
  readonly duration: number
  private readonly standing: boolean

  constructor(
    readonly meta: RaceMeta,
    readonly cars: CarSamples[],
  ) {
    this.duration = (meta.samples - 1) * meta.dt
    this.standing = startKind(meta) === 'lights'
  }

  private locate(t: number) {
    const f = Math.min(Math.max(t / this.meta.dt, 0), this.meta.samples - 1)
    const i = Math.min(Math.floor(f), this.meta.samples - 2)
    return { i, f: f - i }
  }

  /** Position on track, smoothed so cars follow corners instead of cutting them. */
  position(car: number, t: number): [number, number] {
    const { x, y } = this.cars[car]
    const { i, f } = this.locate(t)
    return [catmullRom(x, i, f), catmullRom(y, i, f)]
  }

  progress(car: number, t: number): number {
    const d = this.meta.drivers[car]
    if (d.finish !== null && t >= d.finish) return d.laps.length
    const p = this.cars[car].progress
    const { i, f } = this.locate(t)
    return p[i] + (p[i + 1] - p[i]) * f
  }

  telemetry(car: number, t: number): Telemetry {
    const c = this.cars[car]
    const { i, f } = this.locate(t)
    const flags = c.flags[f < 0.5 ? i : i + 1]
    const speed = c.speed[i] + (c.speed[i + 1] - c.speed[i]) * f
    return {
      // In some races the feed is up to a second ahead at the start, and has cars moving under red lights.
      speed: this.standing && t < 10 ? Math.min(speed, LAUNCH * Math.max(0, t)) : speed,
      throttle: c.throttle[i] + (c.throttle[i + 1] - c.throttle[i]) * f,
      gear: flags & 15,
      brake: (flags & 16) !== 0,
    }
  }

  status(car: number, t: number): Status {
    const d = this.meta.drivers[car]
    if (d.retired !== null && t >= d.retired) return 'retired'
    if (d.finish !== null && t >= d.finish) return 'finished'
    return d.pits.some(([a, b]) => t >= a && t < b) ? 'pit' : 'running'
  }

  /** When a car first reached a given progress. */
  timeAt(car: number, progress: number): number {
    const d = this.meta.drivers[car]
    if (d.finish !== null && progress >= d.laps.length) return d.finish
    const p = this.cars[car].progress
    let lo = 0
    let hi = p.length - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (p[mid] < progress) lo = mid + 1
      else hi = mid
    }
    if (lo === 0) return 0
    const step = p[lo] - p[lo - 1]
    const f = step > 0 ? (progress - p[lo - 1]) / step : 0
    return (lo - 1 + f) * this.meta.dt
  }

  currentTyre(car: number, t: number): Pick<Lap, 'tyre' | 'age' | 'stint'> {
    const { laps, lastTyre } = this.meta.drivers[car]
    return laps.find((l) => l.end > t) ?? lastTyre
  }

  /** The lap the leader is on, which is the lap the race is on. */
  raceLap(t: number): number {
    const lap = Math.floor(this.standings(t)[0].progress) + 1
    return Math.min(Math.max(lap, 1), this.meta.totalLaps)
  }

  /** Time gap from `ahead` to `behind`: how long ago `ahead` was where `behind` is now. */
  private gapBetween(ahead: number, behind: number, progress: number, t: number): number | null {
    if (progress <= this.cars[ahead].progress[0]) return null // still inside the starting grid
    const now = Math.min(t, this.meta.drivers[behind].finish ?? t)
    return Math.max(0, now - this.timeAt(ahead, progress))
  }

  /** For each car that starts from the pit lane, when the last of the field has gone past it. */
  private behind?: Map<Driver, number>

  /** Whether a car that starts from the pit lane still has to let the field past. When most of the field starts there, none has to. */
  private held(driver: Driver, t: number): boolean {
    if (!this.behind) {
      const { drivers } = this.meta
      const waiting = drivers.filter((d) => d.pits[0]?.[0] === 0)
      const grid = drivers.flatMap((d, car) => (waiting.includes(d) ? [] : [car]))
      this.behind = new Map(waiting.length < drivers.length / 2 ? waiting.map((d) => [d, this.passedBy(d, grid)]) : [])
    }
    return t < (this.behind.get(driver) ?? 0)
  }

  private passedBy(driver: Driver, grid: number[]): number {
    const car = this.meta.drivers.indexOf(driver)
    const out = driver.pits[0][1]
    // In a few races the feed has the car jump into the middle of the field on the way out, and drop back within the minute.
    for (let t = out + 60; t > out; t -= 0.5) {
      const own = this.progress(car, t)
      if (grid.filter((other) => this.status(other, t) === 'running' && this.progress(other, t) < own).length > 3) return t
    }
    return out
  }

  standings(t: number): Standing[] {
    const rows = this.meta.drivers.map((driver, car) => ({
      car,
      driver,
      progress: this.progress(car, t),
      status: this.status(car, t),
      tyre: this.currentTyre(car, t),
      held: this.held(driver, t),
    }))
    const level = (progress: number) => Math.round(progress * this.meta.progressScale)
    const crossed = (r: { driver: Driver; progress: number }) => r.driver.laps[Math.round(r.progress) - 1]?.end ?? 0
    rows.sort((a, b) => {
      const out = Number(a.status === 'retired') - Number(b.status === 'retired')
      if (out) return out
      // The pit lane runs beside the grid, and often past it. Whoever waits there is behind all the others.
      if (a.held !== b.held) return Number(a.held) - Number(b.held)
      // Cars can be level after the flag, or queued on the line. Whoever crossed it first is ahead.
      return level(b.progress) - level(a.progress) || crossed(a) - crossed(b)
    })
    const leader = rows[0]
    return rows.map(({ held, ...r }, i) => {
      const measurable = i > 0 && r.status !== 'retired' && !held
      return {
        ...r,
        position: i + 1,
        gap: measurable ? this.gapBetween(leader.car, r.car, r.progress, t) : null,
        interval: measurable ? this.gapBetween(rows[i - 1].car, r.car, r.progress, t) : null,
        lapsDown: Math.max(0, Math.floor(leader.progress - r.progress)),
      }
    })
  }

  neutral(t: number): Neutral | null {
    return this.meta.neutral.find((n) => t >= n.from && t < n.to)?.kind ?? null
  }

  isRaining(t: number): boolean {
    return this.meta.rain.some(([a, b]) => t >= a && t <= b)
  }

  /** 0 is dry, 1 is wet. Ramps over a minute so the map can fade between the two. */
  wetness(t: number): number {
    let wet = 0
    for (const [a, b] of this.meta.rain) {
      wet = Math.max(wet, Math.min((t - a) / 60, 1 - (t - b) / 60, 1))
    }
    return wet
  }

  /** Consecutive stretches of the race with the same leader. */
  leaderStints(): { from: number; to: number; driver: Driver }[] {
    const byCode = new Map(this.meta.drivers.map((d) => [d.code, d]))
    const first = this.standings(0)[0].driver
    const out = [{ from: 0, to: this.duration, driver: first }]
    for (const e of this.meta.events) {
      if (e.kind !== 'lead') continue
      out[out.length - 1].to = e.t
      out.push({ from: e.t, to: this.duration, driver: byCode.get(e.code!)! })
    }
    return out
  }
}

function catmullRom(v: Float32Array, i: number, f: number): number {
  const p1 = v[i]
  const p2 = v[i + 1]
  const p0 = i > 0 ? v[i - 1] : p1
  const p3 = i + 2 < v.length ? v[i + 2] : p2
  return (
    p1 +
    0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)))
  )
}
