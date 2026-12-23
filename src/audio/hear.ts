import type { Circuit } from '../engine/circuit'
import type { PitStop } from '../engine/pitstops'
import type { Replay } from '../engine/replay'
import type { View } from '../three/cameras'

/** Metres a second. */
const SOUND = 343
/** Cars further along the road than this are left out. */
export const REACH = 260

/** How each camera hears the race. Levels are loudness, tones are where the treble stops in Hz. */
export interface Place {
  engine: number
  tone: number
  others: number
  wind: number
  road: number
  rotor: number
  crowd: number
  pit: number
}

export const PLACES: Record<View, Place> = {
  // On the map the car you follow hums along quietly. Silence there would look like a broken button.
  map: { engine: 0.3, tone: 2600, others: 0, wind: 0, road: 0, rotor: 0, crowd: 0, pit: 0 },
  // `engine` and `tone` count for a car right by the camera. Distance is worked out as it moves.
  tv: { engine: 1, tone: 15000, others: 1, wind: 0, road: 0.25, rotor: 0, crowd: 1, pit: 0.9 },
  chase: { engine: 0.85, tone: 11000, others: 0.8, wind: 0.5, road: 0.5, rotor: 0, crowd: 0.6, pit: 0.8 },
  // Through a helmet and ear plugs: the treble goes and the air round the car takes over.
  onboard: { engine: 0.8, tone: 3200, others: 0.45, wind: 1, road: 0.9, rotor: 0, crowd: 0.2, pit: 0.6 },
  heli: { engine: 0.34, tone: 4200, others: 0.3, wind: 0.15, road: 0, rotor: 1, crowd: 0.35, pit: 0.3 },
}

/** How loud something is at a distance, against how loud it is within `near` metres. */
export const fade = (far: number, near: number) => (near / Math.max(far, near)) ** 0.85

/** Air swallows treble first, so far cars sound dull. */
export const dull = (tone: number, far: number) => tone / (1 + far / 110)

/** Pitch of something moving away at `away` metres a second. Never past what one car doing 350 km/h would give. */
export const doppler = (away: number) => SOUND / (SOUND + Math.max(-97, Math.min(97, away)))

/** Fast replays stay at the true pitch but get softer, because everything happens at once. */
export const calm = (speed: number) => (speed <= 1 ? 1 : speed <= 2 ? 0.85 : speed <= 5 ? 0.6 : 0.32)
/** Above this, gear changes, tyres, crews and other cars are left out. */
export const DETAIL = 5

export interface Near {
  car: number
  /** Metres ahead of the followed car along the road, less than zero behind. */
  ahead: number
}

/**
 * The cars nearest to `car` along the road, written into `out` with the nearest first. Uses the
 * same array every time, so that it leaves nothing behind to clean up. Returns how many there are.
 */
export function neighbours(replay: Replay, car: number, t: number, out: Near[]): number {
  const { drivers, lapLength } = replay.meta
  const own = replay.progress(car, t)
  let n = 0
  for (let other = 0; other < drivers.length; other++) {
    if (other === car) continue
    const d = drivers[other]
    if ((d.finish !== null && t > d.finish) || (d.retired !== null && t >= d.retired)) continue
    const laps = replay.progress(other, t) - own
    const ahead = (laps - Math.round(laps)) * lapLength
    if (Math.abs(ahead) > REACH) continue
    let i = n
    if (n < out.length) n++
    else if (Math.abs(ahead) < Math.abs(out[n - 1].ahead)) i = n - 1
    else continue
    while (i > 0 && Math.abs(out[i - 1].ahead) > Math.abs(ahead)) {
      out[i].car = out[i - 1].car
      out[i].ahead = out[i - 1].ahead
      i--
    }
    out[i].car = other
    out[i].ahead = ahead
  }
  for (let i = n; i < out.length; i++) out[i].car = -1
  return n
}

/** How hard the road turns at each track point, in 1/metres. */
export function bends(track: [number, number][]): Float32Array {
  const n = track.length
  const reach = Math.max(1, Math.round(n / 200))
  return Float32Array.from(track, (_, i) => {
    const [a, b, c] = [track[(i + n - reach) % n], track[i], track[(i + reach) % n]]
    const [ax, ay, bx, by] = [b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]]
    const turn = Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by))
    return turn / ((Math.hypot(ax, ay) + Math.hypot(bx, by)) / 20 || 1)
  })
}

/** How much of the crowd is heard at each track point, from 0 to 1, by how near the closest grandstand is. */
export function crowds(circuit: Circuit | null, points: number): Float32Array {
  const out = new Float32Array(points)
  if (!circuit) return out.fill(0.25)
  const { track, scenery } = circuit
  for (let i = 0; i < points; i++) {
    const [x, y] = track[Math.floor((i / points) * track.length)]
    let best = Infinity
    for (const { p } of scenery.stands) for (let k = 0; k < p.length; k += 2) best = Math.min(best, (p[k] - x) ** 2 + (p[k + 1] - y) ** 2)
    out[i] = 0.12 + 0.88 * Math.exp(-Math.max(0, Math.sqrt(best) / 10 - 25) / 70)
  }
  return out
}

export type Knock = 'loosen' | 'tighten' | 'drop'

/**
 * What the crew does during a stop and when, in race time. The moments are shares of the stop, the
 * same as for the crew drawn in 3D (`carDuring` and the gunners in pit-service.ts).
 */
export function crewSounds(stop: PitStop): { t: number; what: Knock; pan: number; loud: number }[] {
  const still = stop.box ?? stop.stands[stop.stands.length - 1]
  if (!still || !stop.changed) return []
  const [a, b] = [still.from - 0.1, still.to + 0.2]
  // In a long stop the wheels are changed at the end.
  const from = b - a > 4.2 ? b - 3.2 : a
  const long = b - from
  const wheels = [0, 0.022, 0.012, 0.03].map((late, wheel) => ({ late, pan: wheel % 2 ? 0.5 : -0.5, loud: wheel < 2 ? 1 : 0.8 }))
  return [
    ...wheels.map(({ late, ...w }) => ({ t: from + late * long, what: 'loosen' as const, ...w })),
    ...wheels.map(({ late, ...w }) => ({ t: from + (0.55 + late) * long, what: 'tighten' as const, ...w })),
    { t: from + 0.84 * long, what: 'drop' as const, pan: 0, loud: 1 },
  ].sort((x, y) => x.t - y.t)
}
