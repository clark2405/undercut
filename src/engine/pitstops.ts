import type { Replay } from './replay'
import type { Lap, Tyre } from './types'

/** Metres from one position to the next that no car can cover. */
const JUMP = 60

/** Slowest speed that still counts as moving, in km/h. The feed steps by 2 and creeps near zero. */
const STILL = 4
/** A car that stands again within this many seconds never left. Moving up to the box takes longer. */
const WOBBLE = 1.5
/** No team changes four tyres in less time than this, in seconds. */
const SHORTEST = 1.5
/** Metres between the points that make up the lane. */
const STEP = 4
/** The smallest radius a car turns on in the pit lane, in metres. */
const TIGHTEST = 14
/** How far a car may stand from its team's box and still be in it, in metres. */
const IN_BOX = 7
/** Pit visits longer than this are red flags, repairs or retirements, not normal stops. */
const ORDINARY = 60

/**
 * One stretch with the car standing still, from the first standing sample to the last.
 * Speed arrives twice a second, so the car really stood for up to a second longer.
 */
export interface Stand {
  from: number
  to: number
  /** Metres along the lane, or null where the race has no usable GPS there. */
  at: number | null
}

/**
 * - `stop`: the car stood in the lane
 * - `through`: it never stood: a drive-through, or the whole field led through the pits
 * - `start`: it began the race from the pit lane
 * - `retired`: it went in and never came out
 * - `unknown`: the race has no speed data here and the tyres do not say either
 */
export type StopKind = 'stop' | 'through' | 'start' | 'retired' | 'unknown'

export interface PitStop {
  car: number
  enter: number
  /** Null for a car that never came out. */
  exit: number | null
  kind: StopKind
  /** The race was red-flagged for part of it, so the car may be parked in a queue. */
  red: boolean
  /** Every standstill in order. A car held behind its team-mate has more than one. */
  stands: Stand[]
  /** The standstill in the team's own box. Null when none was measured there. */
  box: Stand | null
  from: Pick<Lap, 'tyre' | 'age'>
  to: Pick<Lap, 'tyre' | 'age'>
  /** Whether the tyres were changed, or null when the feed does not say. */
  changed: boolean | null
}

/** Seconds a car stood in its box, or null where the speed samples missed most of the stop. */
export function stood({ box }: Pick<PitStop, 'box'>): number | null {
  const time = box ? box.to - box.from : 0
  return time >= SHORTEST ? time : null
}

export interface PitStatus {
  phase: 'entering' | 'waiting' | 'stopped' | 'leaving' | 'through'
  /**
   * Seconds stood in the box so far, good to about half a second. Null where it was not
   * measured. It stays at the final figure while the car drives out.
   */
  stationary: number | null
  from: Tyre
  /** The tyre being fitted, or null when no change is known. */
  to: Tyre | null
}

export interface Box {
  team: string
  /** Metres along the lane. */
  at: number
  /** False when no car of the team was measured standing, so the spot fills a gap in the row. */
  measured: boolean
}

export interface LanePoint {
  x: number
  z: number
  dx: number
  dz: number
}

/** The line cars follow through the pits, in the metres that three.js uses: x east, z south. */
export class LanePath {
  readonly length: number

  constructor(private readonly pts: [number, number][]) {
    this.length = (pts.length - 1) * STEP
  }

  /** A point `u` metres along the lane and `v` metres to the right of it. */
  at(u: number, v = 0): LanePoint {
    const { pts } = this
    const last = pts.length - 1
    const f = Math.max(0, Math.min(u / STEP, last))
    const i = Math.min(Math.floor(f), last - 1)
    const w = f - i
    // A smooth curve through the four points round it, so that cars do not turn in jerks.
    const [p, q, r, z] = [pts[Math.max(i - 1, 0)], pts[i], pts[i + 1], pts[Math.min(i + 2, last)]]
    const curve = (k: 0 | 1) => {
      const [m, n] = [(r[k] - p[k]) / 2, (z[k] - q[k]) / 2]
      const [c2, c3] = [3 * (r[k] - q[k]) - 2 * m - n, 2 * (q[k] - r[k]) + m + n]
      return [q[k] + w * (m + w * (c2 + w * c3)), m + w * (2 * c2 + w * 3 * c3)]
    }
    const [[x, tx], [y, tz]] = [curve(0), curve(1)]
    const len = Math.hypot(tx, tz) || 1
    const [dx, dz] = [tx / len, tz / len]
    // Carry on straight past either end.
    const over = u < 0 ? u : u > this.length ? u - this.length : 0
    return {
      x: x - dz * v + dx * over,
      z: y + dx * v + dz * over,
      dx, dz,
    }
  }

  /**
   * Where a point falls: metres along the lane, and metres to the right of it. `near` is a
   * rough answer already known, which saves looking along the whole lane.
   */
  project(x: number, z: number, near?: number): { u: number; v: number } {
    const { pts } = this
    let best = Infinity
    let out = { u: 0, v: 0 }
    const [lo, hi] = near === undefined ? [0, pts.length - 1] : [near / STEP - 12, near / STEP + 12]
    for (let i = Math.max(0, Math.floor(lo)); i + 1 < pts.length && i < hi; i++) {
      const [ax, az] = pts[i]
      const [bx, bz] = [pts[i + 1][0] - ax, pts[i + 1][1] - az]
      const len2 = bx * bx + bz * bz || 1
      const f = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / len2))
      const [px, pz] = [x - ax - bx * f, z - az - bz * f]
      const d = px * px + pz * pz
      if (d >= best) continue
      best = d
      out = { u: (i + f) * STEP, v: (pz * bx - px * bz) / Math.sqrt(len2) }
    }
    return out
  }
}

/**
 * Rounds off corners tighter than a car can take. Cars are up to 30 m apart in the samples, so
 * the way in and out of the pits comes out as a few straight lines with corners between them.
 */
/** Without a first or last few metres that point back the way the lane came. */
function unhooked(line: [number, number][]): [number, number][] {
  const back = (pts: [number, number][]) => {
    const [a, b, c, d] = [0, 1, 5, 15].map((i) => pts[Math.min(i, pts.length - 1)])
    return (b[0] - a[0]) * (d[0] - c[0]) + (b[1] - a[1]) * (d[1] - c[1]) < 0
  }
  const cut = (pts: [number, number][]) => {
    let n = 0
    while (n < 10 && back(pts.slice(n))) n++
    // Many bad points in a row are a real hairpin.
    return n < 10 ? pts.slice(n) : pts
  }
  return cut(cut(line).reverse()).reverse()
}

function eased(line: [number, number][]): [number, number][] {
  let now = line
  const sharp = (i: number) => {
    const [a, b, c] = [now[i - 1], now[i], now[i + 1]]
    if (!a || !c) return false
    const [ux, uz, vx, vz] = [b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]]
    return Math.abs(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz)) > STEP / TIGHTEST
  }
  for (let pass = 0; pass < 200; pass++) {
    const tight = now.map((_, i) => sharp(i))
    if (!tight.includes(true)) break
    now = now.map((p, i) => {
      if (!i || i === now.length - 1 || !(tight[i - 1] || tight[i] || tight[i + 1])) return p
      const [a, c] = [now[i - 1], now[i + 1]]
      return [(a[0] + 2 * p[0] + c[0]) / 4, (a[1] + 2 * p[1] + c[1]) / 4]
    })
  }
  return now
}

const quantile = (v: number[], f: number) => {
  const s = [...v].sort((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor(s.length * f))]
}
const median = (v: number[]) => quantile(v, 0.5)
const longest = (v: Stand[]): Stand | null => [...v].sort((a, b) => b.to - b.from - (a.to - a.from))[0] ?? null

/** Everything the data says about pit stops in one race. */
export class PitStops {
  /** By car, in the order they happened. */
  readonly stops: PitStop[][]
  /** Null when no GPS trace through the pits is good enough to say where the lane runs. */
  readonly lane: LanePath | null
  /** One per team in order along the lane. Empty without a lane. */
  readonly boxes: Box[]
  /** Metres between neighbouring boxes. */
  readonly pitch: number
  /** Share of pit visits whose speed looks like a pit lane at all. */
  private readonly speedOk: boolean

  constructor(private readonly replay: Replay) {
    this.speedOk = this.hasSpeed()
    this.stops = replay.meta.drivers.map((_, car) => this.read(car))
    this.lane = this.trace()
    const { lane } = this
    if (lane) for (const stop of this.stops.flat()) for (const s of stop.stands) s.at = this.place(lane, stop.car, s)
    const { boxes, pitch } = this.layBoxes()
    this.boxes = boxes
    this.pitch = pitch
    for (const stop of this.stops.flat()) stop.box = this.inBox(stop)
  }

  /** Races without car data have speeds worked out from lap times, which know nothing of the pits. */
  private hasSpeed(): boolean {
    const { drivers, dt, borrowed } = this.replay.meta
    if (borrowed) return false
    let slow = 0
    let all = 0
    drivers.forEach((d, car) => {
      for (const [a, b] of d.pits) {
        if (a === 0 || b - a > ORDINARY) continue
        const v = Array.from(this.replay.cars[car].speed.slice(Math.ceil(a / dt), Math.floor(b / dt) + 1))
        all++
        if (v.length && median(v) <= 90) slow++
      }
    })
    return all === 0 || slow / all > 0.5
  }

  private read(car: number): PitStop[] {
    const { replay } = this
    const { dt, neutral, drivers } = replay.meta
    const { pits, laps, lastTyre } = drivers[car]
    const { speed } = replay.cars[car]
    return pits.map(([enter, end], n) => {
      // An entry with no exit runs to the end of the data.
      const out = end >= replay.duration - 1
      const stands: Stand[] = []
      if (this.speedOk) {
        let open: Stand | null = null
        for (let i = Math.ceil(enter / dt); i * dt <= end && i < speed.length; i++) {
          if (speed[i] > STILL) open = null
          else if (open) open.to = i * dt
          else {
            // On the jacks the wheels can turn for a moment. That is still the same stop.
            const before = stands[stands.length - 1]
            if (before && i * dt - before.to <= WOBBLE) (open = before).to = i * dt
            else stands.push((open = { from: i * dt, to: i * dt, at: null }))
          }
        }
      }

      // The line can sit at the pit entry, so a lap that ended moments ago is still the lap in.
      const inLap = laps.findIndex((l) => l.end > enter - 5)
      const outLap = out ? -1 : laps.findIndex((l) => l.end > end + 5)
      const from = inLap < 0 ? lastTyre : laps[inLap]
      let to: PitStop['to'] = outLap < 0 ? lastTyre : laps[outLap]
      const ran = (outLap < 0 ? laps.length : outLap) - (inLap < 0 ? laps.length : inLap)
      let changed: boolean | null = null
      // The feed starts a new stint on every visit, so only the tyre itself says what happened.
      if (from.tyre !== '?' && to.tyre !== '?') changed = from.tyre !== to.tyre || to.age !== from.age + ran
      else if (from.tyre !== to.tyre) changed = true
      if (enter > 0 && !out && changed !== true && outLap >= 0) {
        // Now and then the feed notices the new tyres a few laps late.
        const next = pits[n + 1]?.[0] ?? Infinity
        const late = laps.findIndex((l, i) => i > outLap && l.stint !== laps[i - 1].stint && laps[i - 1].end < next - 5)
        const wasRed = neutral.some((r) => r.kind === 'red' && r.to > end)
        if (late > 0 && stands.length && !wasRed) {
          changed = true
          to = laps[late]
        }
      }

      const slowest = Math.min(...speed.slice(Math.ceil(enter / dt), Math.floor(end / dt) + 1))
      let kind: StopKind
      if (enter === 0) kind = 'start'
      else if (out) kind = 'retired'
      else if (stands.length) kind = 'stop'
      else if (!this.speedOk) kind = changed ? 'stop' : 'unknown'
      // A stand can slip between two samples, but the speed still dips close to zero.
      else kind = slowest <= 12 && changed ? 'stop' : 'through'
      if (kind === 'through' || kind === 'retired') changed = false
      const same = changed === false
      return {
        car, enter, exit: out ? null : end, kind, stands, box: null, changed,
        red: neutral.some((r) => r.kind === 'red' && r.from < end && r.to > enter),
        from: { tyre: from.tyre, age: from.age },
        to: same ? { tyre: from.tyre, age: from.age } : { tyre: to.tyre, age: to.age },
      }
    })
  }

  private ordinary() {
    return this.stops.flat().filter((s) => s.enter > 0 && s.exit !== null && !s.red && s.exit - s.enter < ORDINARY)
  }

  /** The middle of every car's GPS trace through the pits, from a little before to a little after. */
  private trace(): LanePath | null {
    const { dt, samples } = this.replay.meta
    const trace = (trim: boolean) => this.ordinary().map(({ car, enter, exit }) => {
      const { x, y } = this.replay.cars[car]
      const [first, last] = [Math.ceil(enter / dt), Math.floor(exit! / dt)]
      const pts: [number, number][] = []
      for (let i = Math.max(first - 12, 0); i <= Math.min(last + 12, samples - 1); i++) {
        const p: [number, number] = [x[i] / 10, -y[i] / 10]
        const q = pts[pts.length - 1]
        // Standing cars jitter on the spot, which is not a path.
        const step = q ? Math.hypot(p[0] - q[0], p[1] - q[1]) : Infinity
        if (trim && q && step > JUMP) {
          // Where the timing jumps on the road outside, only the piece through the lane counts.
          if (i > (first + last) / 2) break
          pts.length = 0
        }
        if (step > 3) pts.push(p)
      }
      return pts
    })
    // Without car positions the points sit on the track line and jump, or never move at all.
    const long = (t: [number, number][]) => t.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - t[i][0], p[1] - t[i][1]), 0)
    const whole = (t: [number, number][]) => t.length > 12 && t.slice(1).every((p, i) => Math.hypot(p[0] - t[i][0], p[1] - t[i][1]) < JUMP)
    let good = trace(false).filter(whole)
    const known = KNOWN(this.replay.meta.circuit)
    if (good.length < 4 && !known) good = trace(true).filter(whole)
    if (good.length < 4 || this.replay.meta.estimated > 0.5) return known
    const middle = median(good.map(long))
    let line = even([...good].sort((a, b) => Math.abs(long(a) - middle) - Math.abs(long(b) - middle))[0])
    for (let pass = 0; pass < 3; pass++) {
      const path = new LanePath(line)
      const sides: number[][] = line.map(() => [])
      for (const t of good) {
        // Read between the samples too, or fast parts of the lane would have gaps.
        let near: number | undefined
        for (const [x, z] of even(t)) {
          const { u, v } = path.project(x, z, near)
          near = u
          if (Math.abs(v) < 25) sides[Math.round(u / STEP)].push(v)
        }
      }
      const off = sides.map((v) => (v.length ? median(v) : 0))
      line = even(soft(line.map((_, i) => {
        const p = path.at(i * STEP, off[i])
        return [p.x, p.z]
      }), 2))
    }
    return new LanePath(unhooked(even(eased(line))))
  }

  /** Where along the lane a car stood. */
  private place(lane: LanePath, car: number, s: Stand): number | null {
    const { dt, estimated } = this.replay.meta
    if (estimated > 0.5) return null
    const { x, y } = this.replay.cars[car]
    const at: { u: number; v: number }[] = []
    for (let i = Math.round(s.from / dt); i <= Math.round(s.to / dt); i++) at.push(lane.project(x[i] / 10, -y[i] / 10))
    // GPS trails behind, so the end of the stand is the better half.
    const late = at.slice(Math.floor(at.length / 2))
    return median(late.map((p) => Math.abs(p.v))) < 12 ? median(late.map((p) => p.u)) : null
  }

  /**
   * Teams stand in a row of equal plots, so the measured spots are drawn towards an even
   * spacing. That takes out a metre or two of GPS wander. A wider gap, as at Madrid where
   * the row is split in two, is kept.
   */
  private layBoxes(): { boxes: Box[]; pitch: number } {
    const { lane } = this
    const { drivers, date, circuit } = this.replay.meta
    if (!lane) return { boxes: [], pitch: 0 }
    const order = seasonOrder(date.slice(0, 4), [...new Set(drivers.map((d) => d.team))])
    const spots = new Map<string, number[]>()
    for (const s of this.ordinary()) {
      const at = longest(s.stands)?.at
      if (at == null) continue
      const { team } = drivers[s.car]
      spots.set(team, [...(spots.get(team) ?? []), at])
    }
    const known = [...spots].map(([team, v]) => ({ team, at: median(v) })).sort((a, b) => a.at - b.at)
    if (known.length < 3) return spare(lane, order, circuit)

    const place = (slots: { slot: number; at: number }[], guess: number) => {
      // The middle slope and the middle height, so one bad spot cannot tilt the row.
      const slopes = slots.flatMap((p, i) => slots.slice(i + 1).filter((q) => q.slot !== p.slot).map((q) => (q.at - p.at) / (q.slot - p.slot)))
      const pitch = slopes.length ? median(slopes) : guess
      const start = median(slots.map((p) => p.at - p.slot * pitch))
      return { pitch, at: (slot: number) => start + slot * pitch }
    }

    // With few teams seen, their order tells which plots they are on. It runs either way.
    if (known.length < 8) {
      const rising = known.slice(1).filter((k, i) => order.indexOf(k.team) > order.indexOf(known[i].team)).length
      const row = rising * 2 >= known.length - 1 ? order : [...order].reverse()
      const { pitch, at } = place(known.map((k) => ({ slot: row.indexOf(k.team), at: k.at })), 22)
      return { boxes: row.map((team, i) => ({ team, at: at(i), measured: spots.has(team) })), pitch }
    }

    const gaps = known.slice(1).map((b, i) => b.at - known[i].at)
    const guess = median(gaps.filter((g) => g > 12))
    const runs: { slot: number; team: string; at: number }[][] = []
    known.forEach((k, i) => {
      const slots = i ? Math.max(1, Math.round(gaps[i - 1] / guess)) : 0
      const run = runs[runs.length - 1]
      // A gap that is no whole number of plots starts a new stretch.
      if (!run || slots > 3 || gaps[i - 1] - slots * guess > guess * 0.35) runs.push([{ slot: 0, ...k }])
      else run.push({ slot: run[run.length - 1].slot + slots, ...k })
    })
    const boxes: Box[] = []
    const free: number[] = []
    for (const run of runs) {
      const { at } = place(run, guess)
      for (const { slot, team } of run) boxes.push({ team, at: at(slot), measured: true })
      for (let slot = 1; slot < run[run.length - 1].slot; slot++) if (!run.some((r) => r.slot === slot)) free.push(at(slot))
    }
    for (const team of order) {
      if (boxes.some((b) => b.team === team)) continue
      const end = Math.max(...boxes.map((b) => b.at)) + guess
      boxes.push({ team, at: free.shift() ?? end, measured: false })
    }
    boxes.sort((a, b) => a.at - b.at)
    return { boxes, pitch: median(boxes.slice(1).map((b, i) => b.at - boxes[i].at)) }
  }

  private inBox(stop: PitStop): Stand | null {
    const box = this.boxOf(stop.car)
    const near = stop.stands.filter((s) => s.at !== null && box && Math.abs(s.at - box.at) < IN_BOX)
    // Where nothing says otherwise, an ordinary stop was made in the box.
    if (near.length) return longest(near)
    return !stop.red && stop.kind === 'stop' ? longest(stop.stands) : null
  }

  boxOf(car: number): Box | null {
    const { team } = this.replay.meta.drivers[car]
    return this.boxes.find((b) => b.team === team) ?? null
  }

  /** The pit visit a car is on at time t. */
  during(car: number, t: number): PitStop | null {
    return this.stops[car].find((s) => t >= s.enter && (s.exit === null || t < s.exit)) ?? null
  }

  /** What to say about a car in the pits at time t, or null when it is not in them. */
  status(car: number, t: number): PitStatus | null {
    const stop = this.during(car, t)
    if (!stop) return null
    const { box, stands, kind, from, to, changed } = stop
    const tyres = { from: from.tyre, to: changed ? to.tyre : null }
    if (kind === 'through') return { phase: 'through', stationary: null, ...tyres }
    if (box && t >= box.from) {
      if (t > box.to) return { phase: 'leaving', stationary: stood(stop), ...tyres }
      return { phase: 'stopped', stationary: t - box.from, ...tyres }
    }
    const waiting = stands.some((s) => t >= s.from && t <= s.to)
    const gone = !box && stands.length > 0 && t > stands[stands.length - 1].to
    return { phase: waiting ? 'waiting' : gone ? 'leaving' : 'entering', stationary: null, ...tyres }
  }

  /**
   * The compound on a car. The laps switch tyre at the line, which can be on either side of
   * the box, so for the lap in and the lap out this follows the stop itself.
   */
  tyre(car: number, t: number): Tyre {
    const { drivers } = this.replay.meta
    const listed = this.replay.currentTyre(car, t).tyre
    for (const s of this.stops[car]) {
      if (s.exit === null || !s.changed) continue
      const swap = this.swapAt(s)
      const next = drivers[car].laps.find((l) => l.end > s.exit! + 5)?.end ?? s.exit
      if (t >= s.enter - 5 && t < swap) return s.from.tyre
      if (t >= swap && t < next) return s.to.tyre
    }
    return listed
  }

  /** Roughly when the new tyres went on: the middle of the longest stand, or of the visit. */
  private swapAt(s: PitStop): number {
    const stand = s.box ?? longest(s.stands)
    return stand ? (stand.from + stand.to) / 2 : (s.enter + (s.exit ?? s.enter)) / 2
  }
}

/** Points every STEP metres along a line. */
function even(pts: [number, number][]): [number, number][] {
  const out: [number, number][] = [pts[0]]
  let carry = 0
  for (let i = 0; i + 1 < pts.length; i++) {
    const [[ax, az], [bx, bz]] = [pts[i], pts[i + 1]]
    const len = Math.hypot(bx - ax, bz - az)
    let d = STEP - carry
    for (; d <= len; d += STEP) out.push([ax + ((bx - ax) * d) / len, az + ((bz - az) * d) / len])
    carry = len - (d - STEP)
  }
  return out
}

/** Averages each point with its neighbours. The ends stay put. */
function soft(pts: [number, number][], times: number): [number, number][] {
  let v = pts
  for (let k = 0; k < times; k++) {
    v = v.map((p, i) => (i && i + 1 < v.length ? [0, 1].map((c) => (v[i - 1][c] + 2 * p[c] + v[i + 1][c]) / 4) as [number, number] : p))
  }
  return v
}

/** Boxes for a race that does not show where cars stood: the season's order, evenly spaced. */
function spare(lane: LanePath, order: string[], circuit: string): { boxes: Box[]; pitch: number } {
  const [first, last] = SURVEYED[circuit]?.boxes ?? [lane.length * 0.4, lane.length * 0.7]
  const pitch = (last - first) / Math.max(order.length - 1, 1)
  return { boxes: order.map((team, i) => ({ team, at: first + i * pitch, measured: false })), pitch }
}

/**
 * Garages run in the order of the previous season's championship. These are the orders
 * measured in the races. Melbourne, Suzuka and Montreal run the other way each year.
 */
const ORDER: Record<string, string[]> = {
  2024: ['Red Bull Racing', 'Mercedes', 'Ferrari', 'McLaren', 'Aston Martin', 'Alpine', 'Williams', 'RB', 'Kick Sauber', 'Haas F1 Team'],
  2025: ['McLaren', 'Ferrari', 'Red Bull Racing', 'Mercedes', 'Aston Martin', 'Alpine', 'Haas F1 Team', 'Racing Bulls', 'Williams', 'Kick Sauber'],
  2026: ['McLaren', 'Mercedes', 'Red Bull Racing', 'Ferrari', 'Williams', 'Racing Bulls', 'Aston Martin', 'Haas F1 Team', 'Audi', 'Alpine', 'Cadillac'],
}
const seasonOrder = (season: string, teams: string[]) => {
  const row = ORDER[season] ?? []
  const rank = (team: string) => (row.includes(team) ? row.indexOf(team) : row.length)
  return [...teams].sort((a, b) => rank(a) - rank(b))
}

/**
 * Lanes measured in the 2025 race at circuits where a 2026 race has no usable GPS in the
 * pits. Metres, a point every 20 m, with the first and last box along the lane.
 */
const SURVEYED: Record<string, { line: number[]; boxes: [number, number] }> = {
  Shanghai: {
    line: [
      274.2, 42.9, 260.9, 28.2, 241.6, 27.4, 223.2, 35.4, 205.2, 44, 187.4, 53.1, 169.9, 62.7, 152.4, 72.5,
      134.9, 82.2, 117.5, 92, 100.1, 101.9, 82.7, 111.7, 65.2, 121.4, 46.8, 129.2, 27.7, 135.3, 8.4, 140.3,
      -11.2, 144.6, -30.7, 148.8, -50.3, 152.9, -69.8, 157.2, -89.4, 161.4, -108.9, 165.6, -128.5, 169.8, -148, 174,
      -167.6, 178.2, -187.1, 182.4, -206.7, 186.6, -226.3, 190.8, -245.8, 195, -265.4, 199.2, -284.9, 203.7, -304.3, 208.2,
      -323.8, 212.7, -343, 218.2, -361.6, 225.6, -380, 233.4, -398.3, 241.5, -416.9, 249, -436, 254.6, -456, 255.3,
      -475.9, 253.4, -495.4, 249, -513.6, 240.9, -530, 229.5, -543.8, 215, -550, 204.8,
    ],
    boxes: [350, 575],
  },
  'Monte Carlo': {
    line: [
      -617.3, 927.8, -600.7, 938.8, -594, 956.8, -605.5, 972.1, -624.9, 976.4, -643.7, 973.3, -645.6, 953.5, -648.1, 933.7,
      -658.9, 917.1, -670.9, 901.1, -681.1, 883.9, -689.4, 865.7, -696.8, 847.1, -703.2, 828.2, -708.9, 809, -714.2, 789.7,
      -719.5, 770.4, -723.9, 750.9, -729.9, 731.9, -738.8, 714, -746.8, 695.7, -752.9, 676.6, -759.8, 657.9, -763, 638.2,
      -764, 618.2, -763.3, 598.2, -761.5, 578.3, -758.6, 558.5, -754.1, 539, -747.7, 520.1, -739.6, 501.8, -730.1, 484.2,
      -719.9, 472,
    ],
    boxes: [192, 342],
  },
  Hungaroring: {
    line: [
      89, 111.8, 75.2, 126.1, 57, 134.1, 37.1, 134, 18.8, 126.2, 2.6, 114.4, -13, 102, -28.6, 89.5,
      -44.2, 76.9, -59.7, 64.3, -75.2, 51.7, -90.7, 39, -106.1, 26.3, -121.6, 13.6, -137.1, 1, -152.6, -11.7,
      -168, -24.4, -183.5, -37, -199, -49.7, -214.5, -62.4, -229.9, -75.1, -245.4, -87.7, -260.9, -100.4, -276.3, -113.1,
      -291.8, -125.8, -307.3, -138.5, -322.8, -151.1, -338.2, -163.8, -353.7, -176.5, -369.1, -189.2, -384.8, -201.7, -401.2, -213.1,
      -418.5, -223.1, -436, -232.7, -453.3, -242.7, -470.1, -253.5, -486.5, -265.1, -502.5, -277.1, -518.5, -289.1, -534.5, -301.1,
      -550.3, -313.3, -565.8, -326, -580.5, -339.5, -591.4, -351.2,
    ],
    boxes: [345, 565],
  },
  Spielberg: {
    line: [
      414.8, -52, 418.7, -32.5, 419.1, -12.5, 415.9, 7.1, 404.3, 23.3, 388.3, 35.1, 370.8, 31.1, 359.6, 17.7,
      341.6, 26.2, 324.4, 36.2, 306.9, 46, 289, 54.9, 270.3, 62, 251.1, 67.5, 231.8, 72.7, 212.5, 77.8,
      193.1, 82.7, 173.7, 87.5, 154.3, 92.5, 134.9, 97.5, 115.6, 102.6, 96.3, 107.8, 76.9, 113, 57.6, 118.1,
      38.3, 123.3, 19, 128.5, -0.3, 133.7, -19.6, 138.9, -38.9, 144.1, -58.3, 149.2, -77.6, 154.4, -96.9, 159.6,
      -116, 165.4, -135.2, 171.1, -154.4, 176.6, -173.6, 182.2, -192.9, 187.6, -212.2, 192.9, -231.4, 198.3, -250.7, 203.6,
      -270, 208.8, -289.8, 211.6, -307.7, 203.7,
    ],
    boxes: [438, 627],
  },
}

function KNOWN(circuit: string): LanePath | null {
  const known = SURVEYED[circuit]
  if (!known) return null
  const pts: [number, number][] = []
  for (let i = 0; i + 1 < known.line.length; i += 2) pts.push([known.line[i], known.line[i + 1]])
  return new LanePath(even(soft(even(pts), 3)))
}

const made = new WeakMap<Replay, PitStops>()

/** The pit stops of a race, worked out once and shared by the panels and the 3D view. */
export function pitStopsOf(replay: Replay): PitStops {
  if (!made.has(replay)) made.set(replay, new PitStops(replay))
  return made.get(replay)!
}
