import type { Replay } from './replay'
import type { RaceMeta } from './types'

/** Points along the lap. The telemetry has about 180 samples per lap, so more would add nothing. */
export const POINTS = 400

/** Seconds the replay may differ from the official lap time before a lap is left out. */
const TOLERANCE = 0.5

export interface LapOption {
  /** Lap number, counting from 1. */
  lap: number
  time: number
}

/** One lap measured at evenly spaced points around the track, the finish line included. */
export interface LapTrace {
  elapsed: number[]
  speed: number[]
}

/**
 * Laps that can be laid over each other. Lap 1 starts from the grid, laps with no
 * official time have nothing to be tied to, and a red flag cuts a piece out of a lap.
 */
export function comparableLaps(replay: Replay, car: number): LapOption[] {
  const { laps } = replay.meta.drivers[car]
  return laps.flatMap(({ time, end }, i) => {
    if (i === 0 || time === null) return []
    const official = end - laps[i - 1].end
    const replayed = replay.timeAt(car, i + 1) - replay.timeAt(car, i)
    const sound = Math.abs(official - time) < TOLERANCE && Math.abs(replayed - time) < TOLERANCE
    return sound ? [{ lap: i + 1, time }] : []
  })
}

export const fastest = (laps: LapOption[]): LapOption =>
  laps.reduce((best, l) => (l.time < best.time ? l : best))

export function traceLap(replay: Replay, car: number, { lap, time }: LapOption): LapTrace {
  const start = replay.timeAt(car, lap - 1)
  // Samples are half a second apart, so stretch by a hair to end on the official lap time.
  const scale = time / (replay.timeAt(car, lap) - start)
  const elapsed: number[] = []
  const speed: number[] = []
  for (let i = 0; i <= POINTS; i++) {
    const t = replay.timeAt(car, lap - 1 + i / POINTS)
    elapsed.push((t - start) * scale)
    speed.push(replay.telemetry(car, t).speed)
  }
  return { elapsed, speed }
}

/** Seconds the second lap is behind the first at each point. Negative when it is ahead. */
export const timeBehind = (first: LapTrace, second: LapTrace): number[] =>
  first.elapsed.map((t, i) => second.elapsed[i] - t)

/** Where each corner is, as a fraction of the lap. The track outline is evenly spaced. */
export function cornerPositions({ track, corners }: RaceMeta): { n: number; at: number }[] {
  return corners
    .map(({ n, x, y }) => {
      const away = track.map(([tx, ty]) => Math.hypot(tx - x, ty - y))
      return { n, at: away.indexOf(Math.min(...away)) / track.length }
    })
    .sort((a, b) => a.at - b.at)
}
