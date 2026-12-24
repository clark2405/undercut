import type { Replay } from './replay'

/** Metres kept between the middle of a car and the edge of the road. A car is 2 m wide. */
export const MARGIN = 1.3
/** Metres between the middles of two cars side by side, enough for a gap between the tyres. */
export const ABREAST = 2.55
/** Cars closer than this along the road must be side by side. A car is 5.6 m long. */
const TOUCHING = 7
/** From here on, a car has no reason to move over for the one ahead. */
const CLEAR = 12
/** Seconds before two cars meet that they start to move apart, and after it that they are back in line. */
export const EARLY = 2.5
/** Seconds either side of meeting that they are fully apart. */
const FULL = 0.6
/** Nose to tail, the least distance between the middles of two cars. */
const NOSE_TO_TAIL = 6.2
/** Closer across the road than this, the tyres of two cars touch. */
const SQUEEZED = 2.2
/** Furthest a car is moved along the road when there is no room beside it. Lap one is measured no better than this. */
const GIVE = 9
/** Rounds of moving cars apart at each moment. */
const TURNS = 40

export interface Road {
  /** Metres round the lap. */
  length: number
  /** Metres of road to the left and right of the centre. */
  edges(progress: number): { left: number; right: number }
  /** The racing line, in metres to the right of the centre. */
  line(progress: number): number
  /** Turn rate of the way cars drive, in 1/metres. Positive bends right. */
  swing(progress: number): number
  /** Metres of that way for each metre of the centre line. */
  pace(progress: number): number
  /** Metres further on that a car is drawn when it is `aside` metres to the right of that line. */
  slack(progress: number, aside: number): number
}

/**
 * The quickest way round, as metres to the right of the centre at each point: wide on the way
 * in, close to the inside of the bend, wide on the way out. It is the line that bends least
 * inside the road. Points are [x, height, z, left, right], evenly spaced round the lap.
 */
export function racingLine(points: number[][]): Float64Array {
  const n = points.length
  const wrap = (i: number) => (i + n) % n
  const normals = points.map((_, i) => {
    const [a, b] = [points[wrap(i - 1)], points[wrap(i + 1)]]
    const [dx, dz] = [b[0] - a[0], b[2] - a[2]]
    const len = Math.hypot(dx, dz) || 1
    return [-dz / len, dx / len]
  })
  const off = new Float64Array(n)
  // Long bends settle quickly on a coarse line, and the fine one then only rounds off the details.
  for (const gap of [8, 4, 2, 1]) {
    const at = Array.from({ length: Math.ceil(n / gap) }, (_, i) => i * gap)
    const m = at.length
    const x = at.map((i) => points[i][0] + normals[i][0] * off[i])
    const z = at.map((i) => points[i][2] + normals[i][1] * off[i])
    for (let turn = 0; turn < 160; turn++) {
      for (let k = 0; k < m; k++) {
        const [a, b, c, d] = [(k + m - 2) % m, (k + m - 1) % m, (k + 1) % m, (k + 2) % m]
        const i = at[k]
        const [nx, nz] = normals[i]
        const pull = nx * (x[a] - 4 * x[b] + 6 * x[k] - 4 * x[c] + x[d]) + nz * (z[a] - 4 * z[b] + 6 * z[k] - 4 * z[c] + z[d])
        const [, , , left, right] = points[i]
        const to = Math.max(Math.min(0, MARGIN - left), Math.min(Math.max(0, right - MARGIN), off[i] - pull / 6))
        x[k] += nx * (to - off[i])
        z[k] += nz * (to - off[i])
        off[i] = to
      }
    }
    if (gap === 1) break
    for (let k = 0; k < m; k++) {
      const [i, j] = [at[k], k + 1 < m ? at[k + 1] : n]
      for (let s = i + 1; s < j; s++) off[s] = off[i] + ((off[j % n] - off[i]) * (s - i)) / (j - i)
    }
  }
  return off
}

const ease = (v: number) => {
  const u = Math.max(0, Math.min(1, v))
  return u * u * (3 - 2 * u)
}

export interface Lanes {
  /** Metres to the right of where the car would be alone, at each sample. */
  aside: Float32Array[]
  /** Metres further on than the feed says. */
  ahead: Float32Array[]
}

/**
 * Where across the road every car is, at each sample of the race, so that no two overlap.
 * The feed knows only how far round the lap a car is. Cars follow the racing line, and move apart
 * shortly before they draw level. It is all worked out once, so any moment can be shown at any time.
 *
 * `progress` is how many laps each car has done at each sample.
 * `base` is where a car would be if it were alone. `busy` is true while a car is on the track.
 */
export function lanes(replay: Replay, road: Road, progress: Float64Array[], base: (car: number, k: number) => number, busy: (car: number, t: number) => boolean): Lanes {
  const { samples: n, dt } = replay.meta
  const count = replay.cars.length
  const aside = replay.cars.map(() => new Float32Array(n))
  const on = replay.cars.map((_, c) => Uint8Array.from({ length: n }, (_, k) => Number(busy(c, k * dt))))
  const reach = Math.round(EARLY / dt)
  const soon = Array.from({ length: reach + 1 }, (_, j) => 1 - ease((j * dt - FULL) / (EARLY + dt - FULL)))

  // First, when each pair has to be side by side: 0 for not at all, 1 for fully.
  const pairs: { a: number; b: number; need: Float32Array; side: Int8Array; from: number; to: number }[] = []
  const raw = new Float32Array(n)
  for (let a = 0; a < count; a++) {
    for (let b = a + 1; b < count; b++) {
      const [pa, pb] = [progress[a], progress[b]]
      let [from, to] = [n, -1]
      let last = 0
      for (let k = 0; k < n; k++) {
        raw[k] = 0
        if (!on[a][k] || !on[b][k]) {
          last = 0
          continue
        }
        let gap = pa[k] - pb[k]
        gap = (gap - Math.round(gap)) * road.length
        // One went past the other since the last sample, so they met in between.
        const met = last !== 0 && last * gap < 0 && Math.abs(last - gap) < 80
        last = gap
        const near = met ? 0 : Math.abs(gap)
        if (near >= CLEAR) continue
        raw[k] = near <= TOUCHING ? 1 : 1 - ease((near - TOUCHING) / (CLEAR - TOUCHING))
        if (k < from) from = k
        to = k
      }
      if (to < 0) continue
      from = Math.max(0, from - reach)
      to = Math.min(n - 1, to + reach)
      const need = new Float32Array(to - from + 1)
      for (let k = from; k <= to; k++) {
        if (!raw[k]) continue
        for (let j = Math.max(from, k - reach); j <= Math.min(to, k + reach); j++) {
          const v = raw[k] * soon[Math.abs(j - k)]
          if (v > need[j - from]) need[j - from] = v
        }
      }
      pairs.push({ a, b, need, side: new Int8Array(need.length), from, to })
    }
  }

  // Then go through the race and move apart whoever has to be, twice: smoothing the first answer
  // makes cars start to move early, and the second time puts right what the smoothing undid.
  pairs.sort((p, q) => p.from - q.from)
  const y = new Float64Array(count)
  const x = new Float64Array(count)
  const alone = new Float64Array(count)
  const low = new Float64Array(count)
  const high = new Float64Array(count)
  const ahead = replay.cars.map(() => new Float32Array(n))
  for (const second of [false, true]) {
    let next = 0
    let live: typeof pairs = []
    for (let k = 0; k < n; k++) {
      while (next < pairs.length && pairs[next].from <= k) live.push(pairs[next++])
      if (live.some((p) => p.to < k)) live = live.filter((p) => p.to >= k)
      if (!live.length) continue
      for (let c = 0; c < count; c++) {
        if (!on[c][k]) continue
        alone[c] = base(c, k)
        const { left, right } = road.edges(progress[c][k])
        low[c] = Math.min(0, MARGIN - left)
        high[c] = Math.max(0, right - MARGIN)
        // Start from where the car was a moment ago, on its way back to its own line.
        const before = second ? k : k - 1
        y[c] = alone[c] + (before < 0 ? 0 : aside[c][before] * (second ? 1 : 0.82))
        x[c] = before < 0 ? 0 : ahead[c][before] * (second ? 1 : 0.85)
      }
      for (let turn = 0; turn < TURNS; turn++) {
        let moved = false
        for (const { a, b, need, side: sides, from } of live) {
          if (!on[a][k] || !on[b][k]) continue
          const want = need[k - from] * ABREAST
          if (want <= 0.01) continue
          const d = y[b] - y[a]
          // Whoever is further left when they meet stays left until they part, or they would cross over.
          // When they are in line, the one with more room moves over.
          const side = (sides[k - from] ||= sides[k - from - 1] || (Math.abs(d) > 0.05 ? Math.sign(d) : high[b] - y[b] > y[b] - low[b] ? 1 : -1))
          const push = (want - d * side) / 2
          if (push <= 0.01) continue
          moved = true
          y[a] = Math.max(low[a], Math.min(high[a], y[a] - side * push))
          y[b] = Math.max(low[b], Math.min(high[b], y[b] + side * push))
          // No room across the road: one drops back a little and the other goes on.
          if (turn < 4 || Math.abs(y[b] - y[a]) > SQUEEZED) continue
          let gap = progress[a][k] - progress[b][k]
          gap = (gap - Math.round(gap)) * road.length
          const apart = gap + x[a] - x[b]
          const short = NOSE_TO_TAIL - Math.abs(apart)
          if (short <= 0) continue
          const way = (gap || a - b) > 0 ? 1 : -1
          x[a] = Math.max(-GIVE, Math.min(GIVE, x[a] + way * short * 0.25))
          x[b] = Math.max(-GIVE, Math.min(GIVE, x[b] - way * short * 0.25))
        }
        if (!moved) break
      }
      for (let c = 0; c < count; c++) {
        if (!on[c][k]) continue
        aside[c][k] = y[c] - alone[c]
        ahead[c][k] = x[c]
      }
    }
    // Along the road a quick move shows as a car that surges and brakes, so those are spread out more.
    for (const track of aside) soften(track, second ? [2, 1] : [3, 2, 1])
    for (const track of ahead) soften(track, [5, 4, 3, 2, 1])
  }
  return { aside, ahead }
}

/** What a car needs for itself, in metres: a little more than it is long and wide. */
const [LONG, WIDE] = [6, 2.3]
/** How much shorter the way between two cars is on the inside of a bend, `a` and `b` metres right of the line. */
const shorter = (bend: number, a: number, b: number) => Math.max(0.4, 1 - (bend * (a + b)) / 2)
/** In a tight bend the corners of two cars stick out further. `turn` is the angle between them. */
const corners = (turn: number) => Math.min(0.8, 2.8 * Math.abs(turn))
/** Looks at each sample this many times, as one car can pass another between two samples. */
const FINER = 3
const ROUNDS = 600
/** Metres a car may be moved along the road when driving, and when queueing almost at a standstill. */
const [SHIFT, QUEUE] = [12, 45]

/**
 * Puts right what is left where many cars are together, mostly just after the start. `lanes` goes
 * through time and never looks back, so in a full pack it runs out of room. This takes the whole scene
 * at once: again and again it pushes apart whoever is too close at any moment, and spreads each push
 * over the seconds before and after, until all have room and all move smoothly. Each later `pass`
 * takes in more of what goes on around a scene. Returns how many scenes there were to put right.
 */
export function untangle(replay: Replay, road: Road, progress: Float64Array[], base: (car: number, progress: number) => number, busy: (car: number, t: number) => boolean, { aside, ahead }: Lanes, pass = 0): number {
  const { samples: n, dt } = replay.meta
  const { length } = road
  const count = replay.cars.length
  const wrap = (gap: number) => gap - Math.round(gap / length) * length
  const where = (c: number, at: number) => spline(progress[c], at) * length

  const around = 16 + pass * 4

  // Find the scenes: moments when two cars are in the same place, and some time either side.
  const scenes: [number, number][] = []
  const spot = Array.from({ length: count }, () => ({ along: 0, across: 0, on: false }))
  for (let i = 0; i <= (n - 1) * FINER; i++) {
    const at = i / FINER
    const k = Math.floor(at)
    const last = scenes[scenes.length - 1]
    // Inside a scene that goes on for a while, there is nothing new to find.
    if (last && k < last[1] - around) continue
    spot.forEach((s, c) => {
      s.on = busy(c, at * dt)
      if (s.on) s.along = where(c, at) + spline(ahead[c], at)
    })
    const order = spot.filter((s) => s.on)
    let bad = false
    for (let i = 0; i < order.length && !bad; i++) {
      for (let j = i + 1; j < order.length && !bad; j++) {
        const gap = Math.abs(wrap(order[i].along - order[j].along))
        if (gap > LONG * 2) continue
        const across = (s: typeof spot[number]) => base(spot.indexOf(s), s.along / length) + spline(aside[spot.indexOf(s)], at)
        const [a, b] = [across(order[i]), across(order[j])]
        const [p, q] = [order[i].along / length, order[j].along / length]
        const [da, db] = [a - road.line(p), b - road.line(q)]
        const bend = road.swing(p)
        const real = Math.abs(wrap(order[i].along + road.slack(p, da) - order[j].along - road.slack(q, db))) * road.pace(p) * shorter(bend, da, db)
        bad = real < LONG - 0.2 && Math.abs(a - b) < WIDE - 0.2 + corners(real * bend)
      }
    }
    if (!bad) continue
    if (last && k - around <= last[1]) last[1] = Math.min(n - 1, k + around)
    else scenes.push([Math.max(0, k - around), Math.min(n - 1, k + around)])
  }

  for (const [from, to] of scenes) {
    const span = to - from + 1
    const steps = (span - 1) * FINER + 1
    const cars = replay.cars.map((_, c) => c).filter((c) => {
      for (let k = from; k <= to; k++) if (busy(c, k * dt)) return true
      return false
    })
    const on = cars.map((c) => Uint8Array.from({ length: steps }, (_, i) => Number(busy(c, (from + i / FINER) * dt))))
    const along = cars.map((c) => Float64Array.from({ length: steps }, (_, i) => where(c, from + i / FINER)))
    const slow = along.map((v) => Uint8Array.from({ length: span }, (_, k) => {
      const [i, j] = [Math.max(0, k - 2) * FINER, Math.min(span - 1, k + 2) * FINER]
      return Number(v[j] - v[i] < (((j - i) / FINER) * dt * 20) / 3.6)
    }))
    const fresh = () => cars.map(() => new Float64Array(steps))
    const [alone, low, high, bend, line, pace, more, x, y] = [fresh(), fresh(), fresh(), fresh(), fresh(), fresh(), fresh(), fresh(), fresh()]
    // What is changed: how far each car is moved along and across, on top of what `lanes` found.
    const [px, py] = [cars.map(() => new Float64Array(span)), cars.map(() => new Float64Array(span))]
    const [gx, gy, many] = [new Float64Array(span), new Float64Array(span), new Float64Array(span)]
    const [ox, oy, hits] = [fresh(), fresh(), fresh()]

    const see = () => cars.forEach((c, m) => {
      for (let i = 0; i < steps; i++) {
        if (!on[m][i]) continue
        const p = (along[m][i] + x[m][i]) / length
        const { left, right } = road.edges(p)
        low[m][i] = Math.min(0, MARGIN - left)
        high[m][i] = Math.max(0, right - MARGIN)
        alone[m][i] = base(c, p)
        bend[m][i] = road.swing(p)
        line[m][i] = road.line(p)
        pace[m][i] = road.pace(p)
        more[m][i] = road.slack(p, y[m][i] - line[m][i])
      }
    })
    const place = () => cars.forEach((c, m) => {
      for (let i = 0; i < steps; i++) {
        const at = i / FINER
        x[m][i] = spline(ahead[c], from + at) + spline(px[m], at)
        y[m][i] = Math.max(low[m][i], Math.min(high[m][i], alone[m][i] + spline(aside[c], from + at) + spline(py[m], at)))
      }
    })
    /** Metres along the road between two cars. On the inside of a bend, it is shorter. */
    const between = (a: number, b: number, i: number) =>
      wrap(along[a][i] + x[a][i] + more[a][i] - along[b][i] - x[b][i] - more[b][i]) * pace[a][i] * shorter(bend[a][i], y[a][i] - line[a][i], y[b][i] - line[b][i])

    place()
    see()
    place()
    see()
    // Each time two cars are close is one meeting. One stays on the left all through it.
    const meetings: { a: number; b: number; i0: number; i1: number; side: number; pass: boolean }[] = []
    for (let a = 0; a < cars.length; a++) {
      for (let b = a + 1; b < cars.length; b++) {
        let meeting: (typeof meetings)[number] | null = null
        let [sum, least, most] = [0, 0, 0]
        for (let i = 0; i <= steps; i++) {
          const gap = i < steps && on[a][i] && on[b][i] ? between(a, b, i) : Infinity
          if (Math.abs(gap) < LONG + 3) {
            if (!meeting) {
              meeting = { a, b, i0: i, i1: i, side: 1, pass: false }
              ;[sum, least, most] = [0, gap, gap]
            }
            meeting.i1 = i
            sum += (y[b][i] - y[a][i]) / (1 + Math.abs(gap))
            least = Math.min(least, gap)
            most = Math.max(most, gap)
          } else if (meeting) {
            meeting.side = sum < 0 ? -1 : 1
            meeting.pass = least < -1.5 && most > 1.5
            meetings.push(meeting)
            meeting = null
          }
        }
      }
    }

    for (let round = 0; round < ROUNDS; round++) {
      const done = round / ROUNDS
      if (round % 15 === 14) see()
      place()
      for (const v of [...ox, ...oy, ...hits]) v.fill(0)
      let worst = 0
      for (const { a, b, i0, i1, side, pass } of meetings) {
        for (let i = i0; i <= i1; i++) {
          const gap = between(a, b, i)
          const short = LONG - Math.abs(gap)
          if (short <= 0) continue
          const close = WIDE + corners(gap * bend[a][i]) - (y[b][i] - y[a][i]) * side
          if (close <= 0) continue
          worst = Math.max(worst, Math.min(short, close))
          // Nearly clear of each other lengthways, it is enough to make that so.
          const lengthways = short < close * 0.5 || (done > 0.3 && (!pass || slow[a][Math.floor(i / FINER)] > 0))
          if (lengthways) {
            const way = gap < 0 ? -1 : 1
            ox[a][i] += way * short * 0.5
            ox[b][i] -= way * short * 0.5
          }
          if (short > 0.6) {
            // Whoever stands at the edge of the road cannot give way, so the other does.
            const roomA = side > 0 ? y[a][i] - low[a][i] : high[a][i] - y[a][i]
            const roomB = side > 0 ? high[b][i] - y[b][i] : y[b][i] - low[b][i]
            const half = Math.max(0, Math.min(close, roomB, Math.max(close / 2, close - roomA)))
            oy[a][i] -= side * (close - half)
            oy[b][i] += side * half
          }
          hits[a][i]++
          hits[b][i]++
        }
      }
      if (worst < 0.03) break
      const calm = 0.24 * (1 - done) ** 1.5 + 0.012
      // The same along the road, where a car must never seem to surge or brake for no reason.
      const even = 0.24 * (1 - done) ** 1.5 + 0.2
      cars.forEach((_, m) => {
        for (const [move, wish, sideways] of [[px[m], ox[m], false], [py[m], oy[m], true]] as const) {
          gx.fill(0)
          many.fill(0)
          for (let i = 0; i < steps; i++) {
            const h = hits[m][i]
            if (!h) continue
            const k = Math.floor(i / FINER)
            const u = i / FINER - k
            const push = wish[i] / Math.max(1, h * 0.7)
            gx[k] += push * (1 - u)
            many[k] += 1 - u
            if (u) {
              gx[k + 1] += push * u
              many[k + 1] += u
            }
          }
          for (let k = 0; k < span; k++) if (many[k]) move[k] += (gx[k] / many[k]) * 0.8
          for (let k = 0; k < span; k++) gy[k] = move[k]
          // Nothing moves at the ends of the scene, so it joins the rest without a jump.
          for (let k = 0; k < span; k++) {
            const [p, q] = [gy[Math.max(k - 1, 0)], gy[Math.min(k + 1, span - 1)]]
            const most = sideways ? 9 : slow[m][k] ? QUEUE : SHIFT
            move[k] = Math.max(-most, Math.min(most, gy[k] + (sideways ? calm : even) * (p + q - 2 * gy[k])))
          }
          if (!sideways && round % 5 === 4) forwards(move, (k) => along[m][k * FINER] + ahead[cars[m]][from + k])
          if (from > 0) move[0] = move[1] = 0
          if (to < n - 1) move[span - 1] = move[span - 2] = 0
        }
      })
    }
    cars.forEach((c, m) => {
      for (let k = 0; k < span; k++) {
        ahead[c][from + k] += px[m][k]
        aside[c][from + k] += py[m][k]
      }
    })
  }
  return scenes.length
}

/**
 * Making room never rolls a car backwards. One that would have to stops a little sooner instead, and
 * waits a little longer: halfway between only the one and only the other.
 */
export function onward({ ahead }: Pick<Lanes, 'ahead'>, progress: Float64Array[], length: number) {
  ahead.forEach((move, car) => forwards(move, (k) => progress[car][k] * length))
}

/** Changes `move` so that `way` with it added never goes down. */
function forwards(move: Float32Array | Float64Array, way: (k: number) => number) {
  const n = move.length
  const at = Float64Array.from(move, (m, k) => m + way(k))
  let first = 1
  while (first < n && at[first] >= at[first - 1]) first++
  if (first === n) return
  const [waits, sooner] = [Float64Array.from(at), Float64Array.from(at)]
  for (let k = 1; k < n; k++) waits[k] = Math.max(waits[k], waits[k - 1])
  for (let k = n - 2; k >= 0; k--) sooner[k] = Math.min(sooner[k], sooner[k + 1])
  for (let k = 0; k < n; k++) if (waits[k] !== sooner[k]) move[k] = (waits[k] + sooner[k]) / 2 - way(k)
}

/** Averages each value with its neighbours, `weights` counting outwards from the middle. */
function soften(v: Float32Array, weights: number[]) {
  const from = Float32Array.from(v)
  const last = v.length - 1
  const sum = weights.reduce((s, w, i) => s + (i ? 2 * w : w), 0)
  for (let k = 0; k <= last; k++) {
    let total = from[k] * weights[0]
    for (let i = 1; i < weights.length; i++) total += weights[i] * (from[Math.max(0, k - i)] + from[Math.min(last, k + i)])
    v[k] = total / sum
  }
}

/** Uniform cubic B-spline through evenly spaced samples. */
export function spline(v: Float32Array | Float64Array, at: number): number {
  const last = v.length - 1
  const f = Math.max(0, Math.min(at, last))
  const i = Math.min(Math.floor(f), last)
  const u = f - i
  const get = (k: number) => v[Math.max(0, Math.min(k, last))]
  const w = 1 - u
  return (
    (w * w * w * get(i - 1) +
      (3 * u * u * u - 6 * u * u + 4) * get(i) +
      (-3 * u * u * u + 3 * u * u + 3 * u + 1) * get(i + 1) +
      u * u * u * get(i + 2)) / 6
  )
}
