/** Every sound starts here, as numbers worked out when sound is switched on. Nothing is recorded. */

/** The engine speed the engine loops are written at. They play faster or slower from there. */
export const BASE_RPM = 11000
/** Engine cycles in a loop. A cycle is two turns of the crank, in which all six cylinders fire once. */
const CYCLES = 96
/**
 * Degrees of the crank at which the cylinders fire. The rules ask for a 90 degree V6 with three
 * crank pins, and two cylinders that share a pin fire 90 and then 150 degrees apart. That uneven
 * beat is why these engines growl an octave below what six even pulses would give.
 */
export const FIRING = [0, 90, 240, 330, 480, 570]
/** No two cylinders are equally loud: the banks have different pipes, and each cylinder its own. */
const STRENGTH = [1, 0.8, 0.93, 0.86, 1.06, 0.77]

/** A steady stream of random numbers from 0 to 1, the same on every device. */
export function dice(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Takes out the offset and brings the average loudness to `level`. */
function level(out: Float32Array<ArrayBuffer>, target: number) {
  let mean = 0
  for (const v of out) mean += v
  mean /= out.length
  let power = 0
  for (let i = 0; i < out.length; i++) {
    out[i] -= mean
    power += out[i] ** 2
  }
  const by = target / (Math.sqrt(power / out.length) || 1)
  for (let i = 0; i < out.length; i++) out[i] *= by
  return out
}

/**
 * A loop of exhaust pulses. Under load each is a sharp crack with hot gas rushing after it. With
 * the throttle shut they are soft, uneven and mostly breath.
 */
export function engineLoop(rate: number, pulling: boolean): Float32Array<ArrayBuffer> {
  const cycle = (120 / BASE_RPM) * rate
  const out = new Float32Array(Math.round(cycle * CYCLES))
  const roll = dice(pulling ? 11 : 23)
  const [rise, fall, breath, uneven] = pulling ? [0.00005, 0.00042, 0.34, 0.09] : [0.00016, 0.00085, 0.75, 0.42]
  const long = Math.ceil(fall * 9 * rate)
  for (let c = 0; c < CYCLES; c++) {
    FIRING.forEach((degrees, k) => {
      const jitter = (roll() - 0.5) * (pulling ? 2.4 : 6)
      const at = (c + (degrees + jitter) / 720) * cycle
      const strong = STRENGTH[k] * (1 + (roll() - 0.5) * 2 * uneven)
      const start = Math.ceil(at)
      for (let i = 0; i < long; i++) {
        const s = (start + i - at) / rate
        const body = (1 - Math.exp(-s / rise)) * Math.exp(-s / fall)
        out[(start + i + out.length) % out.length] += strong * body * (1 + breath * (roll() * 2 - 1))
      }
    })
  }
  return level(out, 0.25)
}

/** A loop of noise. `tilt` 0 is hiss, 1 is a low rumble. The ends are blended so that it repeats unnoticed. */
export function noiseLoop(rate: number, seconds: number, tilt: number, seed: number): Float32Array<ArrayBuffer> {
  const n = Math.round(rate * seconds)
  const fade = Math.round(rate * 0.1)
  const raw = new Float32Array(n + fade)
  const roll = dice(seed)
  let low = 0
  const keep = tilt * 0.985
  for (let i = 0; i < raw.length; i++) {
    low = low * keep + (roll() * 2 - 1) * (1 - keep)
    raw[i] = low
  }
  const out = raw.slice(0, n)
  for (let i = 0; i < fade; i++) {
    const f = (i / fade) * (Math.PI / 2)
    out[i] = raw[i] * Math.sin(f) + raw[n + i] * Math.cos(f)
  }
  return level(out, 0.2)
}

/** Thousands of voices: hiss that swells and dips at the pace of speech, with no word to pick out. */
export function crowdLoop(rate: number): Float32Array<ArrayBuffer> {
  const out = noiseLoop(rate, 4, 0.55, 41)
  const roll = dice(43)
  // Whole numbers of swells to a loop, so that it joins up.
  const swells = Array.from({ length: 14 }, () => [3 + Math.floor(roll() * 24), roll() * Math.PI * 2] as const)
  let s = 0
  for (let i = 0; i < out.length; i++) {
    // They change so slowly that one look every few samples will do.
    if (i % 64 === 0) {
      const f = (i / out.length) * Math.PI * 2
      s = 0
      for (const [n, phase] of swells) s += Math.sin(f * n + phase)
    }
    out[i] *= 1 + s * 0.09
  }
  return level(out, 0.2)
}

/** Helicopter blades, about 20 a second: a thump of pushed air each time. One second, which repeats. */
export function rotorLoop(rate: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(rate)
  const roll = dice(51)
  const blades = 20
  let low = 0
  for (let i = 0; i < out.length; i++) {
    const f = ((i / rate) * blades) % 1
    low = low * 0.96 + (roll() * 2 - 1) * 0.04
    const thump = Math.exp(-f * 9) * (1 - Math.exp(-f * 60))
    out[i] = thump * (Math.sin(f * Math.PI * 7) + low * 5) + low * 0.5
  }
  return level(out, 0.2)
}

/** One wheel gun on one nut: an air motor winding up, then hammering when the nut stops. */
export function gunShot(rate: number, tighten: boolean): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.round(rate * (tighten ? 0.55 : 0.42)))
  const roll = dice(tighten ? 61 : 62)
  let turn = 0
  let beat = 0
  for (let i = 0; i < out.length; i++) {
    const s = i / rate
    const f = i / out.length
    const spin = tighten ? 1 - 0.45 * Math.max(0, (f - 0.35) / 0.65) : 0.55 + 0.45 * Math.min(1, f / 0.5)
    turn += (780 * spin) / rate
    beat += (tighten ? 58 : 46) / rate
    const whine = Math.sin(turn * Math.PI * 2) * 0.5 + Math.sin(turn * Math.PI * 4 + 1) * 0.3 + Math.sin(turn * Math.PI * 6) * 0.2
    const hammer = Math.exp(-(beat % 1) * 7) * (tighten ? Math.min(1, f * 2.2) : Math.max(0, 1 - f * 1.6))
    const edge = Math.min(1, s / 0.004) * Math.min(1, (1 - f) / 0.14)
    out[i] = edge * (whine * 0.35 + (roll() * 2 - 1) * (0.22 + hammer * 0.9) + hammer * Math.sin(s * 2 * Math.PI * 2350) * 0.7)
  }
  return level(out, 0.2)
}

/** The car dropping off its jacks: a low knock and a rattle of metal. */
export function dropShot(rate: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.round(rate * 0.5))
  const roll = dice(71)
  for (let i = 0; i < out.length; i++) {
    const s = i / rate
    const edge = Math.min(1, s / 0.002) * Math.min(1, (0.5 - s) / 0.05)
    out[i] = edge * (
      Math.sin(2 * Math.PI * (74 * s - 40 * s * s)) * Math.exp(-s * 13) +
      (roll() * 2 - 1) * Math.exp(-s * 38) * 0.6 +
      (Math.sin(2 * Math.PI * 1130 * s) + Math.sin(2 * Math.PI * 1740 * s + 1)) * Math.exp(-s * 22) * 0.12
    )
  }
  return level(out, 0.16)
}

/** Fuel burning in the hot exhaust when the throttle shuts: a few loose pops. */
export function crackleShot(rate: number, seed: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.round(rate * 0.32))
  const roll = dice(seed)
  for (let k = 0; k < 6; k++) {
    const start = Math.floor(roll() ** 1.4 * 0.24 * rate)
    const strong = 0.35 + roll() * 0.65
    const tone = 170 + roll() * 160
    for (let i = 0; start + i < out.length && i < rate * 0.05; i++) {
      const s = i / rate
      const edge = Math.min(1, s / 0.0006) * Math.min(1, (out.length - start - i) / (rate * 0.01))
      out[start + i] += edge * strong * Math.exp(-s * 110) * ((roll() * 2 - 1) * 0.8 + Math.sin(2 * Math.PI * tone * s))
    }
  }
  return level(out, 0.12)
}
