import { cornerPositions } from './engine/compare'
import type { Replay } from './engine/replay'
import type { RaceMeta } from './engine/types'

/** Where someone is on the site: choosing a race, waiting for the lights, or watching. */
export type Phase = 'paddock' | 'lights' | 'race'

export type StartKind = 'lights' | 'safety-car' | 'pit-lane'

/** Not every race began with five red lights. Heavy rain has sent the field off behind the safety car or from the pits. */
export function startKind({ neutral, drivers }: Pick<RaceMeta, 'neutral' | 'drivers'>): StartKind {
  if (neutral.some((n) => n.kind === 'sc' && n.from <= 0)) return 'safety-car'
  return drivers.filter((d) => d.pits[0]?.[0] === 0).length > drivers.length / 2 ? 'pit-lane' : 'lights'
}

export const LIGHTS = 5
/** Seconds to look at the grid before the first light. */
export const SETTLE = 1.8
/** How long the message stays when there are no lights. */
const MESSAGE = 3.6
/** The five lights stay on for a time that nobody knows, within these seconds. */
const [SHORTEST, LONGEST] = [0.3, 2.5]

/** The five lights: one a second, a wait, and then all out. It holds no timer, so whoever draws it keeps the time. */
export class Countdown {
  /** Lights on now. */
  lit = 0
  done = false
  skipped = false
  elapsed = 0
  /** When the lights go out. */
  readonly length: number
  private readonly listeners = new Set<() => void>()

  constructor(readonly kind: StartKind, chance = Math.random()) {
    this.length = kind === 'lights' ? SETTLE + LIGHTS - 1 + SHORTEST + chance * (LONGEST - SHORTEST) : MESSAGE
  }

  /** Moves on by some seconds. A tab that was in the background comes back with one long step, which is cut short. */
  step(seconds: number) {
    if (this.done) return
    this.elapsed += Math.min(Math.max(seconds, 0), 0.1)
    this.done = this.elapsed >= this.length
    this.lit = this.kind !== 'lights' || this.done ? 0 : Math.max(0, Math.min(LIGHTS, Math.floor(this.elapsed - SETTLE) + 1))
    this.tell()
  }

  skip() {
    if (this.done) return
    this.done = this.skipped = true
    this.lit = 0
    this.tell()
  }

  onStep = (fn: () => void) => {
    this.listeners.add(fn)
    return () => void this.listeners.delete(fn)
  }

  /** One value for all that shows on screen. */
  getLit = () => (this.done ? -1 : this.lit)

  private tell() {
    this.listeners.forEach((fn) => fn())
  }
}

/** Two pieces of the first lap to show again. Times are race seconds. */
export interface StartFilm {
  /** When it begins to show. */
  at: number
  shots: { from: number; to: number }[]
  /** Lap fraction where the second piece is filmed: turn one, or how far the leader got if that is a long way. */
  bend: number
}

/** The replay runs a little slower than it happened. */
const SLOW = 0.8
const EARLIEST = 12
/** Speed above which nobody has time for a replay. */
const FASTEST = 2

/** Lap fraction of turn one: the first corner the first car on the grid brakes for, not a kink in the straight. */
export function turnOne(replay: Replay): number {
  const { meta } = replay
  const corners = cornerPositions(meta).map((c) => c.at).filter((at) => at * meta.lapLength > 120).sort((a, b) => a - b)
  const first = replay.standings(0)[0].car
  const near = 90 / meta.lapLength
  for (let t = 2; t < 30; t += 0.25) {
    if (!replay.telemetry(first, t).brake) continue
    const at = replay.progress(first, t)
    const next = corners.find((c) => c > at - near / 3 && c < at + near * 2)
    if (next !== undefined) return next
    // Some circuits have no list of corners. The bend is about this far beyond where the brakes go on.
    if (!corners.length) return at + near
  }
  return corners[0] ?? 1
}

/** What to show again of the start, or null when lap one did not go as planned. */
export function filmOf(replay: Replay): StartFilm | null {
  const { meta } = replay
  if (startKind(meta) !== 'lights') return null
  // Someone who starts from the pits stands further round the lap than the grid.
  const grid = meta.drivers.flatMap((d, car) => (d.pits[0]?.[0] === 0 ? [] : [car]))
  const front = (t: number) => Math.max(...grid.map((car) => replay.progress(car, t)))
  const first = turnOne(replay)
  let there = 3
  while (there < 14 && front(there) < first) there += 0.25
  const shots = [{ from: 0, to: 3.8 }, { from: Math.max(3, there - 2.2), to: there + 2 }]
  const at = Math.max(EARLIEST, there + 7)
  const end = at + shots.reduce((sum, s) => sum + (s.to - s.from) / SLOW, 0)
  if (meta.neutral.some((n) => n.from < end)) return null
  return { at, shots, bend: Math.min(first, front(there)) }
}

/** Decides from the race time alone when the replay of the start shows, and which moment of it. */
export class Rerun {
  /** Seconds it has been on screen. */
  private shown = 0
  private last = 0
  private over = false

  constructor(readonly film: StartFilm) {}

  close() {
    this.over = true
  }

  /** Call with every new race time. A jump, or playing faster than 2x, ends it for good. */
  step(t: number, speed: number): { t: number; shot: number } | null {
    const gone = t - this.last
    this.last = t
    // The clock never moves more than a tenth of a second for each unit of speed.
    if (gone < 0 || gone > 0.1 * FASTEST + 0.01 || (t > this.film.at && speed > FASTEST)) this.over = true
    if (this.over || t < this.film.at) return null
    this.shown += gone / speed
    let left = this.shown * SLOW
    for (const [shot, { from, to }] of this.film.shots.entries()) {
      if (left < to - from) return { t: from + left, shot }
      left -= to - from
    }
    this.over = true
    return null
  }
}
