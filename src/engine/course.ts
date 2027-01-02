import { type Circuit, circuitSlug, type Surroundings } from './circuit'
import { calm } from './calm'
import type { Replay } from './replay'
import { EARLY, type Lanes, lanes, MARGIN, onward, racingLine, spline, untangle } from './traffic'

/** Metres between one grid place and the next. */
export const GRID_GAP = 8
/** Half the width of the road in metres, where it has not been measured. */
export const ROAD = 6
/** Metres between the points used to measure distances and heights. */
const FINE = 5
/** The land follows the track up to this many metres from it, and the real hills from the second number on. */
const [NEAR, FAR] = [35, 170]
/** Seconds over which a car's own speed is trusted more than the timing. */
const TRUST = 3
/** Metres per second a car may at most be faster or slower than its own speed says, to get back to where the timing has it. */
const CATCH = 12
/** But never further from there than this many metres, or the order on the road would be wrong. */
const STRAY = 40
/** Metres between the points of the path that cars drive. */
const PATH = 2
/** Points taken together when they are far away, to save time. */
const GROUP = 6

/**
 * Banked corners: where on the lap in percent the banking begins, is steepest from and to, and ends,
 * and how many degrees the right side of the road stands above the left.
 */
const BANKED: Record<string, readonly (readonly [from: number, a: number, b: number, to: number, degrees: number])[]> = {
  zandvoort: [[17.8, 19, 20.7, 22.2, 17], [84.6, 86.6, 90, 92.4, -18]],
}
/** The road is banked out to this many metres from its middle. */
const HALF = 7.5

export interface Pose {
  x: number
  y: number
  z: number
  /** Unit vector the car points along, seen from above. */
  dx: number
  dz: number
  /** Metres climbed per metre driven. */
  slope: number
  /** Metres the road climbs per metre to its right, in a banked corner. */
  tilt?: number
  /** For a car: how many laps round it is, and metres right of the centre line, by the survey. */
  lap?: number
  across?: number
}

export interface Survey {
  /** Height of the land here, worked out from the track around it. */
  y: number
  /** Metres to the nearest part of the centre line, and where on the lap that is. */
  away: number
  progress: number
}

/**
 * The circuit as a smooth loop in metres, and where each car sits on it.
 * X is east and Z is south, the axes three.js uses with Y pointing up.
 *
 * Cars are placed by their timing, not their GPS. GPS arrives twice a second and is
 * often ten metres out along the lap, which the map hides but a chase camera does not.
 */
export class Course {
  readonly length: number
  /** Laps each car has done at each sample. */
  private readonly moved: Float64Array[]
  /** One entry per track point: x, height, z, and the road to the left and right. */
  private readonly points: number[][]
  private readonly fine: { x: Float64Array; y: Float64Array; z: Float64Array }
  /** The most metres that lie between two of those. */
  private stride = 0
  /** The middle point of every group of those: x, z and y, one after the other. */
  private readonly some: Float64Array

  private sides?: number[]
  private from?: number[]
  /** Metres to the right of the centre at each track point, for the quickest way round. */
  private readonly ideal: Float64Array
  /** The same way round as a smooth path, for each `PATH` metres of the lap: x, z, the direction, how far it has turned, how far on average round there, and its metres for each metre of the centre line. */
  private path?: Float64Array[]
  /** Radians that the path turns in one lap. */
  private circle = 0
  /** How far each car is from that line at each sample, to keep clear of the others. */
  private lanes?: Lanes

  /** The real land further out, where it is known. */
  private readonly relief?: Surroundings
  private readonly banked: (typeof BANKED)[string]
  /** Metres the land rises above that, where the map leaves out hillocks. */
  dunes?: (x: number, z: number, away: number, height: number) => number

  constructor(readonly replay: Replay, circuit: Circuit | null = null) {
    this.relief = circuit?.far
    this.banked = BANKED[circuitSlug(replay.meta.circuit)] ?? []
    const { track } = replay.meta
    this.points = circuit ? surveyed(circuit) : track.map(([x, y]) => [x / 10, 0, -y / 10, ROAD, ROAD])
    this.length = this.points.reduce((sum, [x, , z], i) => {
      const [nx, , nz] = this.points[(i + 1) % this.points.length]
      return sum + Math.hypot(nx - x, nz - z)
    }, 0)

    this.moved = replay.cars.map((_, car) => this.steady(car))
    // An outline made from GPS has a small step where the lap closes, so there cars keep to the middle.
    this.ideal = circuit ? racingLine(this.points) : new Float64Array(this.points.length)
    const n = Math.round(this.length / FINE)
    this.fine = { x: new Float64Array(n), y: new Float64Array(n), z: new Float64Array(n) }
    for (let i = 0; i < n; i++) {
      const p = this.at(i / n)
      this.fine.x[i] = p.x
      // The land lies as high as the low side of a banked road.
      this.fine.y[i] = p.y - Math.abs(p.tilt ?? 0) * HALF
      this.fine.z[i] = p.z
      if (i) this.stride = Math.max(this.stride, Math.hypot(p.x - this.fine.x[i - 1], p.z - this.fine.z[i - 1]))
    }
    this.some = new Float64Array(Math.ceil(n / GROUP) * 3)
    for (let g = 0; g * GROUP < n; g++) {
      const m = Math.min(g * GROUP + GROUP / 2, n - 1)
      this.some.set([this.fine.x[m], this.fine.z[m], this.fine.y[m]], g * 3)
    }
  }

  private span(progress: number) {
    const n = this.points.length
    const f = (progress - Math.floor(progress)) * n
    const i = Math.min(Math.floor(f), n - 1)
    return { u: f - i, p: [n - 1, 0, 1, 2].map((k) => this.points[(i + k) % n]) }
  }

  /** The centre line at a lap fraction, moved sideways by `offset` metres to the right. */
  at(progress: number, offset = 0): Pose {
    const { u, p: [a, b, c, d] } = this.span(progress)
    const value = (k: number) =>
      b[k] + 0.5 * u * (c[k] - a[k] + u * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + u * (3 * (b[k] - c[k]) + d[k] - a[k])))
    const rate = (k: number) =>
      0.5 * (c[k] - a[k] + 2 * u * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) + 3 * u * u * (3 * (b[k] - c[k]) + d[k] - a[k]))
    const [sx, sy, sz] = [rate(0), rate(1), rate(2)]
    const len = Math.hypot(sx, sz) || 1
    const [dx, dz] = [sx / len, sz / len]
    const flat = { x: value(0) - dz * offset, y: value(1), z: value(2) + dx * offset, dx, dz, slope: sy / len }
    const tilt = this.banked.length ? this.tilt(progress) : 0
    return tilt ? { ...flat, y: flat.y + Math.abs(tilt) * HALF + tilt * Math.max(-HALF, Math.min(HALF, offset)), tilt } : flat
  }

  /** Metres the road climbs per metre to its right. */
  private tilt(progress: number): number {
    const lap = (progress - Math.floor(progress)) * 100
    const corner = this.banked.find(([from, , , to]) => lap > from && lap < to)
    if (!corner) return 0
    const [from, a, b, to, degrees] = corner
    const f = Math.min(1, (lap - from) / (a - from), (to - lap) / (to - b))
    return Math.tan((degrees * Math.PI) / 180) * f * f * (3 - 2 * f)
  }

  /**
   * The quickest way round as cars drive it. The surveyed centre line wavers a little in tight corners.
   * Beside it that grows, and a car would surge and brake several times in one bend. So the path is made
   * smooth, and its points are spread so that a car covers it as evenly as its timing says.
   */
  private smoothPath(): Float64Array[] {
    const n = Math.round(this.length / PATH)
    const step = this.length / n
    const blur = (v: ArrayLike<number>, metres: number) => {
      const reach = Math.ceil((metres * 3) / step)
      const w = Array.from({ length: reach * 2 + 1 }, (_, i) => Math.exp(-0.5 * (((i - reach) * step) / metres) ** 2))
      const sum = w.reduce((a, b) => a + b, 0)
      return Float64Array.from({ length: n }, (_, i) => w.reduce((a, b, k) => a + b * v[(((i + k - reach) % n) + n) % n], 0) / sum)
    }
    const raw = Array.from({ length: n }, (_, i) => this.at(i / n, this.line(i / n)))
    const [x, z] = (['x', 'z'] as const).map((k) => {
      const v = raw.map((p) => p[k])
      const soft = blur(v, 6)
      // Smoothing cuts corners, so what it took away is smoothed too and put back.
      const lost = blur(v.map((a, i) => a - soft[i]), 6)
      return soft.map((a, i) => a + lost[i])
    })

    // How far the path has run ahead of the centre line, less what builds up slowly over a longer way.
    const far = new Float64Array(n)
    for (let i = 1; i < n; i++) far[i] = far[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1])
    const whole = far[n - 1] + Math.hypot(x[0] - x[n - 1], z[0] - z[n - 1])
    const lead = far.map((d, i) => d * (this.length / whole) - i * step)
    const slow = blur(lead, 60)
    const shift = lead.map((d, i) => d - slow[i])
    const at = Array.from({ length: n }, (_, i) => {
      let f = i
      for (let k = 0; k < 12; k++) f += (i - f - between(shift, f) / step) * 0.7
      return f
    })
    const [px, pz] = [x, z].map((v) => Float64Array.from(at, (f) => between(v, f)))
    const [tx, tz] = [px, pz].map((v) => blur(v.map((_, i) => v[(i + 1) % n] - v[(i + n - 1) % n]), 4))
    const long = tx.map((a, i) => Math.hypot(a, tz[i]) || 1)
    const ways = [tx.map((a, i) => a / long[i]), tz.map((a, i) => a / long[i])]
    // Radians turned since point 0, without the full circle that every lap makes.
    const turned = new Float64Array(n + 1)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      turned[i + 1] = turned[i] + Math.asin(Math.max(-1, Math.min(1, ways[0][i] * ways[1][j] - ways[1][i] * ways[0][j])))
    }
    this.circle = turned[n]
    const bends = Float64Array.from({ length: n }, (_, i) => turned[i] - (this.circle * i) / n)
    const pace = px.map((x, i) => Math.hypot(px[(i + 1) % n] - x, pz[(i + 1) % n] - pz[i]) / step)
    return [px, pz, ...ways, bends, blur(bends, 45), pace]
  }

  /**
   * Metres to move a car along the path that drives `aside` metres to the right of it. Outside a tight
   * bend the way is longer, and a car would rush round there to stay level. So it keeps its own speed
   * instead, and what it loses or gains is spread over the road before and after.
   */
  slack(lap: number, aside: number): number {
    this.path ??= this.smoothPath()
    const [, , , , bends, mean] = this.path
    const read = (v: Float64Array, at: number) => between(v, at * v.length)
    const goal = aside * read(mean, lap)
    // The distance along its own line only ever grows, so the place that fits is found by halving.
    let [low, high] = [-Math.abs(aside) * 3, Math.abs(aside) * 3]
    for (let k = 0; k < 14; k++) {
      const m = (low + high) / 2
      if (m - aside * (read(bends, lap + m / this.length) + (this.circle * m) / this.length) < -goal) low = m
      else high = m
    }
    return (low + high) / 2
  }

  /** Metres of that path for each metre of the centre line. Less than 1 where it cuts a corner. */
  pace(lap: number): number {
    this.path ??= this.smoothPath()
    return between(this.path[6], lap * this.path[6].length)
  }

  /** Turn rate of that path in 1/metres. Positive bends right. */
  swing(lap: number): number {
    this.path ??= this.smoothPath()
    const bends = this.path[4]
    const step = 3 / this.length
    return (between(bends, (lap + step) * bends.length) - between(bends, (lap - step) * bends.length)) / 6 + this.circle / this.length
  }

  /** A place on that path, moved sideways by `aside` metres to the right. */
  private drive(lap: number, aside: number, grid = 0): Pose {
    this.path ??= this.smoothPath()
    if (aside) lap += this.slack(lap, aside) / this.length
    const n = this.path[0].length
    const f = (lap - Math.floor(lap)) * n
    const i = Math.floor(f)
    const u = f - i
    const [x, z, tx, tz] = this.path.slice(0, 4).map((v) => {
      const [a, b, c, d] = [n - 1, 0, 1, 2].map((k) => v[(i + k) % n])
      return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))
    })
    const len = Math.hypot(tx, tz) || 1
    const [dx, dz] = [tx / len, tz / len]
    const road = this.at(lap, grid && this.line(lap) + aside)
    // On the grid cars stand exactly in their boxes.
    const mix = (a: number, b: number) => a + (b - a) * grid
    const [px, pz] = [mix(x - dz * aside, road.x), mix(z + dx * aside, road.z)]
    const y = road.y + (road.tilt ?? 0) * ((px - road.x) * -road.dz + (pz - road.z) * road.dx)
    return { x: px, y, z: pz, dx: mix(dx, road.dx), dz: mix(dz, road.dz), slope: road.slope, tilt: road.tilt }
  }

  /** From the surveyed place `across` metres right of the centre to where a car is drawn there: x and z. */
  drift(lap: number, across: number): [x: number, z: number] {
    const [p, q] = [this.drive(lap, across - this.line(lap)), this.at(lap, across)]
    return [p.x - q.x, p.z - q.z]
  }

  /** Metres of road to the left and right of the centre line. */
  edges(progress: number): { left: number; right: number } {
    const { u, p: [, b, c] } = this.span(progress)
    return { left: b[3] + (c[3] - b[3]) * u, right: b[4] + (c[4] - b[4]) * u }
  }

  /** The racing line: metres to the right of the centre. */
  line(progress: number): number {
    const n = this.ideal.length
    const f = (progress - Math.floor(progress)) * n
    const i = Math.min(Math.floor(f), n - 1)
    const u = f - i
    const [a, b, c, d] = [n - 1, 0, 1, 2].map((k) => this.ideal[(i + k) % n])
    return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))
  }

  /** Turn rate in 1/metres. Positive bends right. */
  bend(progress: number): number {
    const step = 8 / this.length
    const [p, q] = [this.at(progress - step), this.at(progress + step)]
    return Math.asin(Math.max(-1, Math.min(1, p.dx * q.dz - p.dz * q.dx))) / 16
  }

  /** The land at any point: level with the track beside it, a blend of the track further out. */
  survey(px: number, pz: number): Survey {
    const { x, y, z } = this.fine
    let sum = 0
    let weight = 0
    let best = Infinity
    let at = 0
    const n = x.length
    const { some } = this
    let next = 0
    // Worlds ask for tens of thousands of places, so this does without anything that takes time.
    for (let i = 0; i < n; i += GROUP) {
      const ox = some[next] - px
      const oz = some[next + 1] - pz
      const far = ox * ox + oz * oz
      next += 3
      // One point stands in for its neighbours when they are all far away.
      if (far > 14400) {
        const w = GROUP / ((far + 4) * (far + 4))
        sum += some[next - 1] * w
        weight += w
        if (far < best) {
          best = far
          at = Math.min(i + GROUP / 2, n - 1)
        }
        continue
      }
      const end = Math.min(i + GROUP, n)
      for (let k = i; k < end; k++) {
        const dx = x[k] - px
        const dz = z[k] - pz
        const d2 = dx * dx + dz * dz
        const w = 1 / ((d2 + 4) * (d2 + 4))
        sum += y[k] * w
        weight += w
        if (d2 < best) {
          best = d2
          at = k
        }
      }
    }
    const away = Math.sqrt(best)
    let height = sum / weight
    if (this.relief && away > NEAR) {
      const u = Math.min(1, (away - NEAR) / (FAR - NEAR))
      height += (this.land(this.relief, px, pz) - height) * u * u * (3 - 2 * u)
    }
    return { y: height + (this.dunes?.(px, pz, away, height) ?? 0), away, progress: at / x.length }
  }

  private land({ middle, half, grid, heights }: Surroundings, px: number, pz: number): number {
    // Asked for nearly every place in the world, so without any lists or functions of its own.
    const scale = (grid - 1) / (2 * half)
    const most = grid - 1.001
    const u = Math.max(0, Math.min(most, (px - middle[0] / 10 + half) * scale))
    const v = Math.max(0, Math.min(most, (pz + middle[1] / 10 + half) * scale))
    const i = Math.floor(u)
    const j = Math.floor(v)
    const k = j * grid + i
    const top = heights[k] + (heights[k + 1] - heights[k]) * (u - i)
    const low = heights[k + grid] + (heights[k + grid + 1] - heights[k + grid]) * (u - i)
    return (top + (low - top) * (v - j)) / 10
  }

  /** The lowest road within `radius` metres. Land follows it where one road passes under another. */
  lowestNear(px: number, pz: number, radius: number): number {
    const { x, y, z } = this.fine
    let low = Infinity
    for (let i = 0; i < x.length; i++) {
      const gap = Math.max(Math.abs(x[i] - px), Math.abs(z[i] - pz)) - radius
      if (gap < 0) {
        if (y[i] < low && (x[i] - px) ** 2 + (z[i] - pz) ** 2 < radius * radius) low = y[i]
      } else {
        // The road cannot come near before it has covered the way.
        i += Math.floor(gap / this.stride)
      }
    }
    return low
  }

  /** Metres to the nearest road that is not far above `height`, so a bridge overhead does not count. */
  awayBelow(px: number, pz: number, height: number): number {
    const { x, y, z } = this.fine
    let best = Infinity
    for (let i = 0, g = 0; i < x.length; i += GROUP, g += 3) {
      // A road 60 m off cannot matter, and skipping it a few points at a time is much quicker.
      if (Math.abs(this.some[g] - px) > 90 || Math.abs(this.some[g + 1] - pz) > 90) continue
      for (let k = Math.min(i + GROUP, x.length) - 1; k >= i; k--) if (y[k] < height + 4) best = Math.min(best, (x[k] - px) ** 2 + (z[k] - pz) ** 2)
    }
    return Math.sqrt(best)
  }

  /** True where the road passes over another part of the track. */
  isBridge(progress: number): boolean {
    const p = this.at(progress)
    return p.y - this.lowestNear(p.x, p.z, 16) > 4
  }

  bounds() {
    const { x, y, z } = this.fine
    return {
      x0: Math.min(...x), x1: Math.max(...x), z0: Math.min(...z), z1: Math.max(...z), low: Math.min(...y), high: Math.max(...y),
    }
  }

  /** Progress smoothed with a B-spline, so speed changes gently instead of twice a second. */
  progress(car: number, t: number): number {
    return spline(this.moved[car], t / this.replay.meta.dt)
  }

  /**
   * How far each car is at each sample. The timing says where a car is, but between its marks it can be
   * metres out, and a car that follows it surges and brakes for no reason. The car's own speed is right
   * from moment to moment and only drifts away slowly. So this takes the quick changes from the speed
   * and the slow ones from the timing. A few times a race the timing jumps by tens of metres. A car then
   * takes its time to get there.
   */
  private steady(car: number): Float64Array {
    const { progress, speed } = this.replay.cars[car]
    const { dt, drivers } = this.replay.meta
    const out = Float64Array.from(progress)
    const last = Math.min(out.length - 1, Math.floor(this.lastSeen(car) / dt))
    const driven = new Float64Array(last + 1)
    for (let k = 1; k <= last; k++) driven[k] = driven[k - 1] + (((speed[k] + speed[k - 1]) / 7.2) * dt) / this.length
    const off = driven.map((d, k) => progress[k] - d)
    // Turned over at both ends, so a car starts and finishes exactly where the timing has it.
    const at = (k: number) => (k < 0 ? 2 * off[0] - off[Math.min(-k, last)] : k > last ? 2 * off[last] - off[Math.max(2 * last - k, 0)] : off[k])
    const reach = Math.ceil((TRUST * 3) / dt)
    const weights = Array.from({ length: reach * 2 + 1 }, (_, i) => Math.exp(-0.5 * (((i - reach) * dt) / TRUST) ** 2))
    const sum = weights.reduce((a, b) => a + b, 0)
    const mean = Float64Array.from(off, (_, k) => weights.reduce((all, w, i) => all + w * at(k + i - reach), 0) / sum)
    const [low, high] = [Float64Array.from(mean), Float64Array.from(mean)]
    // The nearest lines below and above it that nowhere change quicker than that. Between them is the fairest way.
    // On the grid and at both ends of the pit lane a car is where the timing says, so each stretch stands alone.
    const most = (CATCH * dt) / this.length
    const ends = [0, ...drivers[car].pits.flat().map((t) => Math.round(t / dt)).filter((k) => k > 0 && k < last), last]
    for (let e = 1; e < ends.length; e++) {
      const [a, b] = [ends[e - 1], ends[e]]
      for (let k = a + 1; k <= b; k++) {
        low[k] = Math.min(low[k], low[k - 1] + most)
        high[k] = Math.max(high[k], high[k - 1] - most)
      }
      for (let k = b - 1; k >= a; k--) {
        low[k] = Math.min(low[k], low[k + 1] + most)
        high[k] = Math.max(high[k], high[k + 1] - most)
      }
      for (let k = a; k <= b; k++) {
        const near = Math.min(STRAY / this.length, most * (k - a), most * (b - k))
        out[k] = driven[k] + Math.max(mean[k] - near, Math.min(mean[k] + near, (low[k] + high[k]) / 2))
      }
    }
    for (let k = 1; k <= last; k++) out[k] = Math.max(out[k], out[k - 1])
    // From then on it is not moved again.
    return out.fill(out[last], last + 1)
  }

  /**
   * Metres from the timing line, which is point 0, to the start line. They are far apart at many
   * circuits. Fitted to where the cars stand on the grid, 8 m apart, ignoring any that are elsewhere.
   */
  startLine(): number {
    const stand = this.replay.cars.map((_, car) => this.progress(car, 0) * this.length).sort((a, b) => b - a)
    const front = stand.map((m, i) => m + i * GRID_GAP).sort((a, b) => a - b)[Math.floor(stand.length / 2)]
    return front + 4
  }

  /** Which side of the road a car lines up on: the left (-1) for first place, then in turn. 0 if it is not on the grid. */
  private gridSides(): number[] {
    const stand = this.replay.cars.map((_, car) => this.progress(car, 0) * this.length)
    const start = this.startLine()
    const order = stand.map((_, car) => car).sort((a, b) => stand[b] - stand[a])
    return stand.map((m, car) => {
      const place = order.indexOf(car)
      return Math.abs(start - 4 - place * GRID_GAP - m) > 25 ? 0 : place % 2 ? 1 : -1
    })
  }

  /** The last moment a car is on show. After that it holds still. */
  lastSeen(car: number): number {
    const d = this.replay.meta.drivers[car]
    return d.finish ?? d.retired ?? this.replay.duration
  }

  /** A car that finished stays for a second, so it crosses the line before it goes. */
  isGone(car: number, t: number): boolean {
    const d = this.replay.meta.drivers[car]
    return d.finish !== null ? t > d.finish + 1 : d.retired !== null && t >= d.retired
  }

  /** Works out where all cars are across the road. Slow: normally it comes with the race, see lanes-file.ts. */
  traffic(): Lanes {
    const { drivers } = this.replay.meta
    const busy = (car: number, at: number) => at <= this.lastSeen(car) && !drivers[car].pits.some(([a, b]) => at > a + 1.5 && at < b - EARLY)
    const found = lanes(this.replay, this, this.moved, (car, k) => this.alone(car, this.moved[car][k]), busy)
    // Moving cars in one scene can bring them close to others just after it, so look again.
    onward(found, this.moved, this.length)
    for (let i = 0; i < 7 && untangle(this.replay, this, this.moved, (car, p) => this.alone(car, p), busy, found, i); i++) {
      onward(found, this.moved, this.length)
    }
    // Now all fit, but they swerve for each other all the time. A calmer way leaves next to nothing to put right.
    const alone = (car: number, p: number) => this.alone(car, p)
    calm(this.replay, this, this.moved, alone, busy, found)
    untangle(this.replay, this, this.moved, alone, busy, found)
    onward(found, this.moved, this.length)
    return found
  }

  /** Every car at time t. */
  poses(t: number): Pose[] {
    const { drivers } = this.replay.meta
    const times = drivers.map((_, car) => Math.min(t, this.lastSeen(car)))
    this.lanes ??= this.replay.lanes ?? this.traffic()
    const place = (car: number, when: number) => {
      const k = when / this.replay.meta.dt
      const p = this.progress(car, when) + spline(this.lanes!.ahead[car], k) / this.length
      const { left, right } = this.edges(p)
      const across = this.alone(car, p) + spline(this.lanes!.aside[car], k)
      // Metres from the usual way round, but never off the road.
      const line = this.line(p)
      const at = Math.max(Math.min(0, MARGIN - left), Math.min(Math.max(0, right - MARGIN), across))
      return { along: p * this.length, across: at, aside: at - line }
    }
    return drivers.map((_, car) => {
      const at = times[car]
      const { along, across, aside } = place(car, at)
      const lap = along / this.length
      const road = this.drive(lap, aside, this.hold(car, lap))
      // Turn the car the way it moves, which is not quite the way the road goes.
      const [a, b] = [place(car, at - 0.15), place(car, at + 0.15)]
      const turn = Math.max(-0.25, Math.min(0.25, (b.aside - a.aside) / Math.max(b.along - a.along, 4)))
      const len = Math.hypot(1, turn)
      const [dx, dz] = [(road.dx - road.dz * turn) / len, (road.dz + road.dx * turn) / len]
      return { ...this.inPit(car, at, this.stand({ ...road, dx, dz }, lap)), lap, across }
    })
  }

  /**
   * Puts a car on the road just where it is. In a tight bend its line runs beside another part of the centre line than its
   * place on the lap says, and on a steep one that part lies higher or lower.
   */
  private stand(car: Pose, lap: number): Pose {
    let foot = lap
    let [road, off, turn] = [this.at(foot), 0, 1]
    for (let k = 0; k < 4; k++) {
      const [x, z] = [car.x - road.x, car.z - road.z]
      off = x * -road.dz + z * road.dx
      // Metres across the road for each metre along its middle: fewer inside a bend.
      turn = Math.max(0.35, 1 - this.bend(foot) * off)
      const on = (x * road.dx + z * road.dz) / turn
      foot += Math.max(-8, Math.min(8, on)) / this.length
      road = this.at(foot)
      if (Math.abs(on) < 0.02) break
    }
    const side = road.tilt ?? 0
    // Measured where the car is, as a bank that begins or ends lifts one side more than the other.
    const rise = (this.at(foot + 1 / this.length, off).y - this.at(foot - 1 / this.length, off).y) / 2 / turn
    const [ahead, askew] = [car.dx * road.dx + car.dz * road.dz, car.dz * road.dx - car.dx * road.dz]
    return { ...car, y: this.at(foot, off).y, slope: rise * ahead + side * askew, tilt: side * ahead - rise * askew }
  }

  /** 1 for a car still on its place on the grid, down to 0 once it has driven 250 m. */
  private hold(car: number, progress: number): number {
    this.from ??= this.replay.cars.map((_, c) => this.progress(c, 0))
    return Math.min(1, Math.max(0, 1 - ((progress - this.from[car]) * this.length) / 250)) ** 2
  }

  /** Where across the road a car would be with nobody near: its grid place at first, then the racing line. */
  private alone(car: number, progress: number): number {
    this.sides ??= this.gridSides()
    const side = this.sides[car]
    const hold = this.hold(car, progress)
    if (!side || !hold) return this.line(progress)
    const { left, right } = this.edges(progress)
    return this.line(progress) * (1 - hold) + side * Math.min(left, right) * 0.45 * hold
  }

  /** In the pits a car leaves the centre line, so there GPS is the better guide. */
  private inPit(car: number, t: number, road: Pose): Pose {
    const { drivers, dt } = this.replay.meta
    const stop = drivers[car].pits.find(([a, b]) => t > a && t < b)
    if (!stop) return road
    const ease = Math.min((t - stop[0]) / 2, (stop[1] - t) / 2, 1)
    const w = ease * ease * (3 - 2 * ease)
    const { x, y } = this.replay.cars[car]
    const gps = (s: number) => [spline(x, s / dt) / 10, -spline(y, s / dt) / 10]
    const [px, pz] = gps(t)
    const [[ax, az], [bx, bz]] = [gps(t - 0.5), gps(t + 0.5)]
    // The road direction takes over as the car stops and GPS stops saying where it points.
    const [hx, hz] = [road.dx * 2 + (bx - ax) * w, road.dz * 2 + (bz - az) * w]
    const len = Math.hypot(hx, hz) || 1
    const [cx, cz] = [road.x + (px - road.x) * w, road.z + (pz - road.z) * w]
    const land = this.survey(cx, cz).y + 0.1
    return { x: cx, y: road.y + (land - road.y) * w, z: cz, dx: hx / len, dz: hz / len, slope: road.slope }
  }
}

/** The surveyed road: its real centre line, height and width. Point i is lap fraction i / n. */
function surveyed({ track, z, left, right }: Circuit): number[][] {
  const smooth = (v: number[]) => v.map((_, i) => (v[(i + v.length - 1) % v.length] + 2 * v[i] + v[(i + 1) % v.length]) / 4)
  const often = (v: number[], times: number) => Array.from({ length: times }).reduce<number[]>(smooth, v)
  const height = smooth(smooth(z))
  const [l, r] = [smooth(left), smooth(right)]
  // White lines run dead straight along a straight. The survey wavers by some decimetres, which a long lens
  // shows as a zigzag, so there the lines themselves are drawn out over a long way. The centre stays put.
  const n = track.length
  const [xs, zs] = [track.map(([x]) => x / 10), track.map(([, y]) => -y / 10)]
  const way = xs.map((_, i) => {
    const [a, b] = [(i + n - 2) % n, (i + 2) % n]
    const long = Math.hypot(xs[b] - xs[a], zs[b] - zs[a]) || 1
    return [(xs[b] - xs[a]) / long, (zs[b] - zs[a]) / long]
  })
  const wide = [often(xs, 40), often(zs, 40)]
  const bend = xs.map((_, i) => {
    const [[ax, az], [bx, bz], [cx, cz]] = [i + n - 6, i, i + 6].map((k) => [wide[0][k % n], wide[1][k % n]])
    const [p, q] = [Math.hypot(bx - ax, bz - az) || 1, Math.hypot(cx - bx, cz - bz) || 1]
    return Math.abs((bx - ax) * (cz - bz) - (bz - az) * (cx - bx)) / (p * q * ((p + q) / 2))
  })
  const straight = often(bend.map((k) => Math.min(1, Math.max(0, (1 / 450 - k) / (1 / 450 - 1 / 1400)))), 6)
  for (const [side, off] of [[-1, l], [1, r]] as const) {
    const line = [xs.map((x, i) => x - way[i][1] * side * off[i]), zs.map((v, i) => v + way[i][0] * side * off[i])].map((v) => often(v, 60))
    off.forEach((d, i) => {
      const drawn = side * ((line[0][i] - xs[i]) * -way[i][1] + (line[1][i] - zs[i]) * way[i][0])
      off[i] = d + (drawn - d) * straight[i]
    })
  }
  return track.map(([x, y], i) => [x / 10, height[i], -y / 10, l[i], r[i]])
}

/** Reads a closed loop of values between two of its points. */
function between(v: Float64Array, at: number): number {
  const n = v.length
  const i = Math.floor(at)
  const a = v[((i % n) + n) % n]
  return a + (v[(((i + 1) % n) + n) % n] - a) * (at - i)
}
