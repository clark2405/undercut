import type { Circuit } from '../engine/circuit'
import { pitStopsOf } from '../engine/pitstops'
import type { Replay } from '../engine/replay'
import type { View } from '../three/cameras'
import { Drive, seasonOf } from './drive'
import { bends, calm, crewSounds, crowds, DETAIL, doppler, dull, fade, type Knock, type Near, neighbours, PLACES } from './hear'
import { type Engine, OTHERS, type Scene, scene } from './mixer'

/**
 * Metres from the camera to each car and its place on screen from -1 to 1, two numbers a car,
 * as the 3D view sees them. A distance below zero means the car is not there.
 */
export type Ears = ArrayLike<number>

export interface Moment {
  t: number
  car: number
  view: View
  /** Replay speed. */
  speed: number
  /** Where the 3D camera is, if there is one. */
  ears: Ears | null
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

/** Turns a moment of the race into what it should sound like. Knows nothing of Web Audio. */
export class Director {
  readonly scene: Scene = scene()
  /** False when gear changes and other details should be left out. */
  sharp = true
  private readonly own: Drive
  private readonly rest: { car: number; drive: Drive; far: number; moving: number }[]
  private readonly near: Near[] = Array.from({ length: OTHERS + 1 }, () => ({ car: -1, ahead: 0 }))
  private readonly bend: Float32Array
  private crowd: Float32Array
  private readonly whistle: number
  private last = NaN
  private car = -1
  private view: View = 'map'
  private speed = 0
  private far = 0
  private moving = 0

  constructor(private readonly replay: Replay) {
    const season = seasonOf(Number(replay.meta.date.slice(0, 4)))
    this.whistle = season.whistle
    this.own = new Drive(season)
    this.rest = Array.from({ length: OTHERS }, () => ({ car: -1, drive: new Drive(season), far: 0, moving: 0 }))
    this.bend = bends(replay.meta.track)
    this.crowd = crowds(null, replay.meta.track.length)
  }

  /** Tells it where the grandstands are. Until then the crowd is the same all round. */
  place(circuit: Circuit | null) {
    this.crowd = crowds(circuit, this.replay.meta.track.length)
  }

  /** True if this moment does not follow on from the last one, so the sound should dip to hide it. */
  jumps(m: Moment): boolean {
    const gone = m.t - this.last
    return !(gone >= 0 && gone < 0.4 + m.speed * 0.3) || m.car !== this.car || m.view !== this.view
  }

  hear(m: Moment) {
    const { replay, scene: s, own } = this
    const { t, car } = m
    const jumped = this.jumps(m)
    const dt = jumped ? 0.05 : t - this.last
    const place = PLACES[m.view]
    const soft = calm(m.speed)
    this.sharp = m.speed <= DETAIL
    if (jumped) {
      own.reset()
      this.moving = 0
    }

    const now = replay.telemetry(car, t)
    const status = replay.status(car, t)
    const there = status === 'running' || status === 'pit'
    // Engines are held ready for the lights and for the signal to leave the box.
    const ready = now.speed < 3 && (t < 12 || (status === 'pit' && replay.telemetry(car, t + 0.8).speed > 3))
    own.step(dt, now.speed, now.throttle, now.brake, now.gear, ready)
    const e = s.own
    e.rpm = this.sharp ? own.rpm : 10300 + (own.rpm - 10300) * 0.35
    e.load = ready ? 0.35 : own.load
    e.turbo = own.turbo
    e.shift = own.shift
    e.lift = own.lift
    e.pitch = 1
    e.pan = 0
    e.gain = there ? place.engine * soft : 0
    e.tone = this.sharp ? place.tone : Math.min(place.tone, 1900)
    const trackside = m.view === 'tv'
    if (trackside) {
      const far = m.ears && m.ears[car * 2] >= 0 ? m.ears[car * 2] : 60
      if (!jumped) this.moving = pace(this.moving, this.far, far, dt)
      this.far = far
      this.heard(e, far, m.ears ? m.ears[car * 2 + 1] : 0, this.moving, m.speed)
    }
    s.whistle = this.sharp ? this.whistle * (m.view === 'onboard' ? 1.5 : 1) : 0

    this.nearby(m, jumped, dt, place.others * soft)

    const lap = replay.progress(car, t)
    const at = Math.floor((lap - Math.floor(lap)) * this.bend.length) % this.bend.length
    const ms = now.speed / 3.6
    const side = (ms * ms * this.bend[at]) / 9.81
    const slowing = jumped || dt <= 0 ? 0 : (this.speed - now.speed) / 3.6 / dt / 9.81
    const fast = now.speed / 320
    const by = trackside ? fade(this.far, 14) : 1
    const detail = this.sharp && there ? soft * by : 0
    s.speed = now.speed
    s.wind = place.wind * fast * fast * 0.85 * detail
    s.road = place.road * fast * 0.5 * detail
    s.squeal = m.view === 'map' ? 0 : clamp(Math.max((side - 3.4) / 2.6, now.brake ? (slowing - 3.6) / 2.4 : 0), 0, 1) * 0.5 * detail * (1 - replay.wetness(t))
    const outside = m.view === 'map' ? 0 : soft
    s.rain = replay.isRaining(t) ? Math.max(replay.wetness(t), 0.2) * 0.22 * outside : 0
    // Everyone is on their feet for the start.
    s.crowd = place.crowd * outside * this.crowd[at] * (0.13 + 0.3 * Math.exp(-Math.max(t - 6, 0) / 9))
    s.rotor = place.rotor * 0.32 * soft

    this.last = t
    this.car = car
    this.view = m.view
    this.speed = now.speed
  }

  /** Distance, direction and movement for a car seen from beside the road. */
  private heard(e: Engine, far: number, pan: number, moving: number, speed: number) {
    e.gain *= fade(far, 14)
    e.tone = dull(e.tone, far)
    e.pan = clamp(pan, -1, 1) * 0.75
    // Played fast, a car goes by faster than it ever could. It should still sound like the real one.
    e.pitch = speed <= 1 ? doppler(moving) : 1
  }

  private nearby(m: Moment, jumped: boolean, dt: number, loud: number) {
    const { replay, near, rest } = this
    const { t } = m
    const count = this.sharp && loud > 0 ? neighbours(replay, m.car, t, near) : 0
    const wanted = (car: number) => {
      for (let i = 0; i < count; i++) if (near[i].car === car) return near[i]
      return null
    }
    for (let i = 0; i < rest.length; i++) {
      const r = rest[i]
      const e = this.scene.others[i]
      let n = r.car >= 0 ? wanted(r.car) : null
      if (!n) {
        // Fade the old car out first. The next step brings in a new one.
        const free = e.gain === 0
        e.gain = 0
        e.shift = 0
        r.car = -1
        if (!free && !jumped) continue
        for (let k = 0; k < count && !n; k++) {
          const { car } = near[k]
          if (!rest.some((o) => o.car === car)) n = near[k]
        }
        if (!n) continue
        r.car = n.car
        r.drive.reset()
        r.moving = 0
        r.far = NaN
      }
      const now = replay.telemetry(r.car, t)
      r.drive.step(dt, now.speed, now.throttle, now.brake, now.gear)
      e.rpm = r.drive.rpm
      e.load = r.drive.load
      e.shift = r.drive.shift
      e.gain = loud * 0.8
      e.tone = PLACES[m.view].tone
      let far: number
      if (m.view === 'tv') {
        far = m.ears ? m.ears[r.car * 2] : -1
        if (far < 0) {
          e.gain = 0
          r.far = NaN
          continue
        }
        r.moving = jumped || Number.isNaN(r.far) ? 0 : pace(r.moving, r.far, far, dt)
        this.heard(e, far, m.ears![r.car * 2 + 1], r.moving, m.speed)
      } else {
        // Beside the car being followed, a little to one side and that far up or down the road.
        const side = r.car % 2 ? 1 : -1
        far = Math.hypot(n.ahead, 4) + (m.view === 'heli' ? 40 : 0)
        const own = replay.telemetry(m.car, t).speed
        r.moving = ((now.speed - own) / 3.6) * (n.ahead / far)
        this.heard(e, far, (side * 4) / far, r.moving, m.speed)
      }
      r.far = far
    }
  }

  /** Calls back for everything the crew did between two moments while the followed car is in its box. */
  crew(m: Moment, from: number, each: (what: Knock, late: number, loud: number, pan: number) => void) {
    const { replay } = this
    const loud = PLACES[m.view].pit * calm(m.speed)
    if (m.speed > DETAIL || !loud || replay.status(m.car, m.t) !== 'pit') return
    for (const stop of pitStopsOf(replay).stops[m.car]) {
      if (m.t < stop.enter || (stop.exit !== null && m.t > stop.exit + 1)) continue
      for (const k of crewSounds(stop)) if (k.t > from && k.t <= m.t) each(k.what, (k.t - from) / m.speed, k.loud * loud * (k.what === 'drop' ? 0.9 : 0.5), k.pan)
    }
  }
}

/** Metres a second that something moves away, smoothed. A cut to another camera does not count. */
function pace(before: number, from: number, to: number, dt: number): number {
  // A clock that stood still says nothing about how fast anything goes.
  if (dt <= 0) return before
  const v = (to - from) / dt
  return Math.abs(v) > 130 ? 0 : before + (v - before) * Math.min(1, dt / 0.12)
}
