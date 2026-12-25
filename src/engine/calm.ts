import type { Replay } from './replay'
import { type Lanes, MARGIN, type Road, spline } from './traffic'

/** A car's length and width with a little air, in metres. Cars nearer than `LONG` have to be side by side. */
const [LONG, WIDE] = [6.8, 2.4]
/** In a tight bend the corners of two cars stick out further. */
const corners = (turn: number) => Math.min(0.8, 2.8 * Math.abs(turn))
/** Each stretch between two samples is looked at this often, as cars can pass each other within one. */
const FINER = 3
/** Cars this many samples apart in two meetings with each other keep to their sides in between. */
const AGAIN = 12
/** What going sideways and being away from the racing line cost, against 1 for every change of direction. */
const [SLIDE, AWAY] = [0.03, 0.00012]
const ROUNDS = 120
/** A car that drives elsewhere can come level with others, so who needs room is worked out again this often. */
const PASSES = 2
/** How hard cars that are too close push each other apart: gently while they look for a way, and then for good. */
const GENTLE = [0.001, 0.004]
const PUSHES = [0.02, 0.1, 0.5, 2.5]

interface Room {
  a: number
  b: number
  k: number
  /** 1 if `b` is to the right. */
  side: number
  /** Metres. */
  room: number
}

/** Solves for `x` where each unknown is tied to the two on either side of it, by Cholesky. `d`, `e` and `f` are the diagonals. */
function solver(d: Float64Array, e: Float64Array, f: Float64Array) {
  const n = d.length
  const [D, E, F] = [new Float64Array(n), new Float64Array(n), new Float64Array(n)]
  for (let i = 0; i < n; i++) {
    D[i] = d[i] - (i > 0 ? E[i - 1] ** 2 * D[i - 1] : 0) - (i > 1 ? F[i - 2] ** 2 * D[i - 2] : 0)
    E[i] = (e[i] - (i > 0 ? E[i - 1] * F[i - 1] * D[i - 1] : 0)) / D[i]
    F[i] = f[i] / D[i]
  }
  return (b: Float64Array) => {
    for (let i = 1; i < n; i++) b[i] -= E[i - 1] * b[i - 1] + (i > 1 ? F[i - 2] * b[i - 2] : 0)
    for (let i = 0; i < n; i++) b[i] /= D[i]
    for (let i = n - 2; i >= 0; i--) b[i] -= E[i] * b[i + 1] + (i < n - 2 ? F[i] * b[i + 2] : 0)
  }
}

/**
 * Making room as drivers do it. `lanes` and `untangle` find a way for all cars to fit, but each car then
 * swerves out and back for every other one it meets. This takes who is on which side from them, and finds
 * the calmest way to drive the whole race that still leaves everyone room: over early, there until the
 * fight is done, and slowly back. Nobody gets less room than before.
 */
export function calm(replay: Replay, road: Road, progress: Float64Array[], base: (car: number, progress: number) => number, busy: (car: number, t: number) => boolean, { aside, ahead }: Lanes) {
  const { samples: n, dt } = replay.meta
  const { length } = road
  const cars = replay.cars.map((_, c) => c)
  const wrap = (gap: number) => gap - Math.round(gap / length) * length
  const fine = (n - 1) * FINER + 1
  const lap = cars.map((c) => Float64Array.from({ length: fine }, (_, i) => spline(progress[c], i / FINER) + spline(ahead[c], i / FINER) / length))
  const on = cars.map((c) => Uint8Array.from({ length: fine }, (_, i) => Number(busy(c, (i / FINER) * dt))))
  const read = (f: (c: number, i: number) => number) => cars.map((c) => Float64Array.from({ length: n }, (_, k) => f(c, k * FINER)))
  // From here on places are metres right of the racing line. `home` is where a car would be if it were alone.
  const line = read((c, i) => road.line(lap[c][i]))
  const home = read((c, i) => (on[c][i] ? base(c, lap[c][i]) - line[c][i / FINER] : 0))
  const [low, high] = [-1, 1].map((side) => read((c, i) => {
    const { left, right } = road.edges(lap[c][i])
    return (side < 0 ? Math.min(0, MARGIN - left) : Math.max(0, right - MARGIN)) - line[c][i / FINER]
  }))
  const before = cars.map((c) => home[c].map((h, k) => Math.max(low[c][k], Math.min(high[c][k], h + aside[c][k]))))
  let from: Float64Array[] = before
  // First only a hint of a push. Whoever is on the left then can stay there with the least effort.
  for (const push of GENTLE) from = smooth(meetings(from), [push])
  for (let pass = 0; pass < PASSES; pass++) from = smooth(meetings(from), PUSHES)
  for (const c of cars) for (let k = 0; k < n; k++) aside[c][k] = from[c][k] - home[c][k]

  /** How much room two cars need between them at each sample, 0 where they are not level. */
  function level(a: number, b: number, at: Float64Array[], need: Float64Array) {
    need.fill(0)
    let any = false
    for (let i = 0; i < fine; i++) {
      if (!on[a][i] || !on[b][i]) continue
      const rough = wrap((lap[a][i] - lap[b][i]) * length)
      if (Math.abs(rough) > LONG * 2.5) continue
      const [p, q, pa, pb] = [lap[a][i], lap[b][i], spline(at[a], i / FINER), spline(at[b], i / FINER)]
      const bend = road.swing(p)
      const gap = Math.abs(rough + road.slack(p, pa) - road.slack(q, pb)) * road.pace(p) * Math.max(0.4, 1 - (bend * (pa + pb)) / 2)
      if (gap >= LONG) continue
      any = true
      const wide = WIDE + corners(gap * bend)
      for (const k of [Math.floor(i / FINER), Math.ceil(i / FINER)]) need[k] = Math.max(need[k], wide)
    }
    return any
  }

  /** Who has to leave how much room for whom, and when, if everyone drives `now`. */
  function meetings(now: Float64Array[]): Room[] {
    const rooms: Room[] = []
    const [first, need] = [new Float64Array(n), new Float64Array(n)]
    for (const a of cars) for (let b = a + 1; b < cars.length; b++) {
      const was = level(a, b, before, first)
      if (!(now === before ? was : level(a, b, now, need) || was)) continue
      if (now === before) need.set(first)
      // The cars can be at different places in a bend, so this counts from the middle of the road.
      const apart = (k: number, at = now) => at[b][k] + line[b][k] - at[a][k] - line[a][k]
      for (let k = 0; k < n; k++) {
        if (!need[k] && !first[k]) continue
        // One meeting, in which each keeps to a side of the other.
        let [end, sum] = [k, 0]
        for (let j = k; j < n && j - end <= AGAIN; j++) {
          if (!need[j] && !first[j]) continue
          end = j
          sum += apart(j)
        }
        const side = sum < 0 ? -1 : 1
        for (; k <= end; k++) {
          const full = Math.max(need[k], first[k])
          // Some were one behind the other here because there was no more room.
          const room = first[k] ? Math.min(full, Math.abs(apart(k, before))) : full
          if (full && room > 0) rooms.push({ a, b, k, side, room: room - (line[b][k] - line[a][k]) * side })
        }
      }
    }
    return rooms
  }

  function smooth(rooms: Room[], pushes: number[]): Float64Array[] {
    // Everyone looks for the calmest way alone, then all who are too close are moved apart, and so on until both agree.
    const count = cars.map(() => new Float64Array(n).fill(1))
    for (const { a, b, k } of rooms) {
      count[a][k]++
      count[b][k]++
    }
    const firm = cars.map((c) => {
      // On the grid, and wherever a car hardly moves, it cannot go sideways.
      const speed = Float64Array.from({ length: n }, (_, k) => {
        const [i, j] = [Math.max(0, k - 1), Math.min(n - 1, k + 1)]
        return Math.max(1.5, ((progress[c][j] - progress[c][i]) * length) / ((j - i) * dt))
      })
      return {
        turn: speed.map((v) => Math.min(9, Math.max(1, 45 / v))),
        slide: speed.map((v) => SLIDE * (30 / v) ** 2),
        away: speed.map((_, k) => (progress[c][k] - progress[c][0]) * length < 1.5 ? 10 : AWAY),
      }
    })
    const solvers = (push: number) => cars.map((c) => {
      const [d, e, f] = [new Float64Array(n), new Float64Array(n), new Float64Array(n)]
      const { turn, slide, away } = firm[c]
      for (let k = 0; k < n; k++) {
        d[k] += away[k] + push * count[c][k]
        if (k + 1 < n) {
          d[k] += slide[k]
          d[k + 1] += slide[k]
          e[k] -= slide[k]
        }
        if (k > 0 && k + 1 < n) {
          const w = turn[k]
          d[k - 1] += w
          d[k] += 4 * w
          d[k + 1] += w
          e[k - 1] -= 2 * w
          e[k] -= 2 * w
          f[k - 1] += w
        }
      }
      return solver(d, e, f)
    })
    const x = before.map((v) => Float64Array.from(v))
    // What each limit wants, and how much it has been overruled so far.
    const edge = cars.map(() => new Float64Array(n))
    const owed = new Float64Array(rooms.length * 2)
    const sum = cars.map(() => new Float64Array(n))
    for (const [stage, push] of pushes.entries()) {
      const solve = solvers(push)
      // What was owed is counted in pushes, and those are stronger now.
      if (stage) for (const v of [...edge, owed]) for (let k = 0; k < v.length; k++) v[k] *= pushes[stage - 1] / push
      for (let round = 0; round < ROUNDS; round++) {
        for (const c of cars) {
          const [s, v, o] = [sum[c], x[c], edge[c]]
          const { away } = firm[c]
          for (let k = 0; k < n; k++) {
            const wish = v[k] + o[k]
            const fits = Math.max(low[c][k], Math.min(high[c][k], wish))
            o[k] = wish - fits
            s[k] = away[k] * home[c][k] + push * (fits - o[k])
          }
        }
        for (let i = 0; i < rooms.length; i++) {
          const { a, b, k, side, room } = rooms[i]
          const [p, q] = [x[a][k] + owed[i * 2], x[b][k] + owed[i * 2 + 1]]
          const give = Math.max(0, (room - (q - p) * side) / 2) * side
          owed[i * 2] = give
          owed[i * 2 + 1] = -give
          sum[a][k] += push * (p - give * 2)
          sum[b][k] += push * (q + give * 2)
        }
        for (const c of cars) {
          solve[c](sum[c])
          x[c].set(sum[c])
        }
      }
    }
    return x
  }
}
