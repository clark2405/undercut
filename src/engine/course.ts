import type { Circuit } from './circuit'
import type { Replay } from './replay'

/** Metres between one grid place and the next. */
export const GRID_GAP = 8
/** Half the width of the road in metres, where it has not been measured. */
export const ROAD = 6
/** Cars closer than this along the track are drawn side by side. */
const ALONGSIDE = 13
/** Metres between the points used to measure distances and heights. */
const FINE = 5
/** Points taken together when they are far away, to save time. */
const GROUP = 6

export interface Pose {
  x: number
  y: number
  z: number
  /** Unit vector the car points along, seen from above. */
  dx: number
  dz: number
  /** Metres climbed per metre driven. */
  slope: number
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
  /** One entry per track point: x, height, z, and the road to the left and right. */
  private readonly points: number[][]
  private readonly fine: { x: Float64Array; y: Float64Array; z: Float64Array }

  private sides?: number[]

  constructor(readonly replay: Replay, circuit: Circuit | null = null) {
    const { track } = replay.meta
    this.points = circuit ? surveyed(circuit) : track.map(([x, y]) => [x / 10, 0, -y / 10, ROAD, ROAD])
    this.length = this.points.reduce((sum, [x, , z], i) => {
      const [nx, , nz] = this.points[(i + 1) % this.points.length]
      return sum + Math.hypot(nx - x, nz - z)
    }, 0)

    const n = Math.round(this.length / FINE)
    this.fine = { x: new Float64Array(n), y: new Float64Array(n), z: new Float64Array(n) }
    for (let i = 0; i < n; i++) {
      const p = this.at(i / n)
      this.fine.x[i] = p.x
      this.fine.y[i] = p.y
      this.fine.z[i] = p.z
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
    return { x: value(0) - dz * offset, y: value(1), z: value(2) + dx * offset, dx, dz, slope: sy / len }
  }

  /** Metres of road to the left and right of the centre line. */
  edges(progress: number): { left: number; right: number } {
    const { u, p: [, b, c] } = this.span(progress)
    return { left: b[3] + (c[3] - b[3]) * u, right: b[4] + (c[4] - b[4]) * u }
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
    const add = (i: number, d2: number, count: number) => {
      const w = count / (d2 + 4) ** 2
      sum += y[i] * w
      weight += w
      if (d2 < best) {
        best = d2
        at = i
      }
    }
    for (let i = 0; i < x.length; i += GROUP) {
      const m = Math.min(i + GROUP / 2, x.length - 1)
      const d2 = (x[m] - px) ** 2 + (z[m] - pz) ** 2
      // One point stands in for its neighbours when they are all far away.
      if (d2 > 120 ** 2) add(m, d2, GROUP)
      else for (let k = i; k < Math.min(i + GROUP, x.length); k++) add(k, (x[k] - px) ** 2 + (z[k] - pz) ** 2, 1)
    }
    return { y: sum / weight, away: Math.sqrt(best), progress: at / x.length }
  }

  /** The lowest road within `radius` metres. Land follows it where one road passes under another. */
  lowestNear(px: number, pz: number, radius: number): number {
    const { x, y, z } = this.fine
    let low = Infinity
    for (let i = 0; i < x.length; i++) {
      if (Math.abs(x[i] - px) < radius && y[i] < low && (x[i] - px) ** 2 + (z[i] - pz) ** 2 < radius * radius) low = y[i]
    }
    return low
  }

  /** Metres to the nearest road that is not far above `height`, so a bridge overhead does not count. */
  awayBelow(px: number, pz: number, height: number): number {
    const { x, y, z } = this.fine
    let best = Infinity
    for (let i = 0; i < x.length; i++) {
      // A road 60 m off cannot matter, and skipping it early is much quicker.
      if (Math.abs(x[i] - px) > 60 || y[i] >= height + 4) continue
      best = Math.min(best, (x[i] - px) ** 2 + (z[i] - pz) ** 2)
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
    return spline(this.replay.cars[car].progress, t / this.replay.meta.dt)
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

  /** Every car at time t. */
  poses(t: number): Pose[] {
    const { drivers } = this.replay.meta
    const times = drivers.map((_, car) => Math.min(t, this.lastSeen(car)))
    const progress = drivers.map((_, car) => this.progress(car, times[car]))
    const gone = drivers.map((_, car) => this.isGone(car, t))
    return drivers.map((_, car) => {
      let offset = 0
      for (let other = 0; other < drivers.length; other++) {
        if (other === car || gone[other]) continue
        const laps = progress[other] - progress[car]
        const metres = Math.abs(laps - Math.round(laps)) * this.length
        if (metres < ALONGSIDE) offset += (other < car ? 1 : -1) * 1.5 * (1 - (metres / ALONGSIDE) ** 2) ** 2
      }
      const { left, right } = this.edges(progress[car])
      // Cars leave from their grid places, then drift to the middle of the road.
      this.sides ??= this.gridSides()
      const driven = (progress[car] - this.progress(car, 0)) * this.length
      const hold = Math.max(0, 1 - driven / 250) ** 2 * (this.sides[car] ? 1 : 0)
      offset = offset * (1 - hold) + this.sides[car] * Math.min(left, right) * 0.45 * hold
      const road = this.at(progress[car], Math.max(1.3 - left, Math.min(right - 1.3, offset)))
      return this.inPit(car, times[car], road)
    })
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
  const [height, l, r] = [smooth(smooth(z)), smooth(left), smooth(right)]
  return track.map(([x, y], i) => [x / 10, height[i], -y / 10, l[i], r[i]])
}

/** Uniform cubic B-spline through evenly spaced samples. */
function spline(v: Float32Array | Float64Array, at: number): number {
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
