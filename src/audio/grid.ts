import type { View } from '../three/cameras'
import { IDLE } from './drive'
import { PLACES } from './hear'
import type { Scene } from './mixer'
import { dice } from './wave'

/** Revs held for the start, the same as `Drive` holds once the race runs, so nothing jumps at lights out. */
const HELD = 10200

const smooth = (f: number) => {
  const x = Math.max(0, Math.min(1, f))
  return x * x * (3 - 2 * x)
}

/**
 * The grid while the lights come on. Engines idle, blip once or twice, and go up and stay there
 * as the last lights come. `since` is the seconds since the first light, below 0 before it.
 */
export function gridScene(s: Scene, view: View, since: number, rain: number) {
  const map = view === 'map'
  const rev = (late: number) => {
    const at = since - late
    const blip = Math.exp(-(((at - 0.6) / 0.22) ** 2)) * 2600 + Math.exp(-(((at - 1.5) / 0.2) ** 2)) * 3300
    // The limiter lets the engine hunt a little round the revs it holds.
    const hunt = Math.sin(at * 37) * 110 * smooth(at - 3)
    return IDLE + blip + (HELD - IDLE) * smooth((at - 2) / 1.6) + hunt
  }
  const fill = (e: Scene['own'], late: number, gain: number, pan: number) => {
    e.rpm = rev(late)
    e.load = 0.1 + 0.3 * smooth((since - late - 2) / 1.5)
    e.turbo = 0.1
    e.shift = 0
    e.lift = false
    e.gain = gain
    e.tone = map ? PLACES.map.tone : 7000
    e.pitch = 1
    e.pan = pan
  }
  fill(s.own, 0, map ? PLACES.map.engine : 0.5, map ? 0 : -0.12)
  const beside = [[0.35, 0.36, 0.4], [-0.3, 0.26, -0.5], [0.7, 0.2, 0.15]]
  s.others.forEach((e, i) => fill(e, beside[i][0], map ? 0 : beside[i][1], beside[i][2]))
  s.whistle = s.wind = s.road = s.squeal = s.rotor = s.speed = 0
  s.rain = map ? 0 : rain
  s.crowd = map ? 0 : 0.1 + 0.32 * smooth((since + 1) / 6)
}

export type Cue = 'light' | 'out'

/** The tone for each light, and a longer, fuller and higher one when they all go out. */
export function cueShot(rate: number, cue: Cue): Float32Array<ArrayBuffer> {
  const [note, long] = cue === 'light' ? [523, 0.26] : [1046, 0.95]
  const out = new Float32Array(Math.round(rate * long))
  const roll = dice(91)
  for (let i = 0; i < out.length; i++) {
    const s = i / rate
    const edge = Math.min(1, s / 0.004) * Math.min(1, (long - s) / 0.05)
    const w = Math.PI * 2 * note * s
    const fall = cue === 'light' ? 1 : Math.exp(-s * 2.2)
    // A little of the notes above it, so a small speaker still carries it.
    out[i] = edge * fall * 0.3 * (Math.sin(w) + 0.35 * Math.sin(w * 2) + 0.16 * Math.sin(w * 3) + (cue === 'out' ? 0.4 * Math.sin(w / 2) : 0) + (roll() - 0.5) * 0.02)
  }
  return out
}
