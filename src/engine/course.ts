import type { Circuit, Surroundings } from './circuit'
import type { Replay } from './replay'
import { EARLY, type Lanes, lanes, MARGIN, racingLine, spline, untangle } from './traffic'

/** Metres between one grid place and the next. */
export const GRID_GAP = 8
/** Half the width of the road in metres, where it has not been measured. */
export const ROAD = 6
/** Metres between the points used to measure distances and heights. */
const FINE = 5
/** The land follows the track up to this many metres from it, and the real hills from the second number on. */
const [NEAR, FAR] = [35, 170]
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
  private from?: number[]
  /** Metres to the right of the centre at each track point, for the quickest way round. */
  private readonly ideal: Float64Array
  /** How far each car is from that line at each sample, to keep clear of the others. */
  private lanes?: Lanes

  /** The real land further out, where it is known. */
  private readonly relief?: Surroundings

  constructor(readonly replay: Replay, circuit: Circuit | null = null) {
    this.relief = circuit?.far
    const { track } = replay.meta
    this.points = circuit ? surveyed(circuit) : track.map(([x, y]) => [x / 10, 0, -y / 10, ROAD, ROAD])
    this.length = this.points.reduce((sum, [x, , z], i) => {
      const [nx, , nz] = this.points[(i + 1) % this.points.length]
      return sum + Math.hypot(nx - x, nz - z)
    }, 0)

    // An outline made from GPS has a small step where the lap closes, so there cars keep to the middle.
    this.ideal = circuit ? racingLine(this.points) : new Float64Array(this.points.length)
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
    const away = Math.sqrt(best)
    let height = sum / weight
    if (this.relief && away > NEAR) {
      const u = Math.min(1, (away - NEAR) / (FAR - NEAR))
      height += (this.land(this.relief, px, pz) - height) * u * u * (3 - 2 * u)
    }
    return { y: height, away, progress: at / x.length }
  }

  private land({ middle, half, grid, heights }: Surroundings, px: number, pz: number): number {
    const f = (v: number) => Math.max(0, Math.min(grid - 1.001, ((v + half) / (2 * half)) * (grid - 1)))
    const [u, v] = [f(px - middle[0] / 10), f(pz + middle[1] / 10)]
    const [i, j] = [Math.floor(u), Math.floor(v)]
    const at = (a: number, b: number) => heights[(j + b) * grid + i + a] / 10
    const top = at(0, 0) + (at(1, 0) - at(0, 0)) * (u - i)
    return top + (at(0, 1) + (at(1, 1) - at(0, 1)) * (u - i) - top) * (v - j)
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

  /** Works out where all cars are across the road. Slow: normally it comes with the race, see lanes-file.ts. */
  traffic(): Lanes {
    const { drivers } = this.replay.meta
    const busy = (car: number, at: number) => at <= this.lastSeen(car) && !drivers[car].pits.some(([a, b]) => at > a + 1.5 && at < b - EARLY)
    const found = lanes(this.replay, this, (car, k) => this.alone(car, this.replay.cars[car].progress[k]), busy)
    // Moving cars in one scene can bring them close to others just after it, so look again.
    for (let i = 0; i < 7 && untangle(this.replay, this, (car, p) => this.alone(car, p), busy, found, i); i++);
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
      return { along: p * this.length, across: Math.max(Math.min(0, MARGIN - left), Math.min(Math.max(0, right - MARGIN), across)) }
    }
    return drivers.map((_, car) => {
      const at = times[car]
      const { along, across } = place(car, at)
      const road = this.at(along / this.length, across)
      // Turn the car the way it moves, which is not quite the way the road goes.
      const [a, b] = [place(car, at - 0.15), place(car, at + 0.15)]
      const turn = Math.max(-0.25, Math.min(0.25, (b.across - a.across) / Math.max(b.along - a.along, 4)))
      const len = Math.hypot(1, turn)
      const [dx, dz] = [(road.dx - road.dz * turn) / len, (road.dz + road.dx * turn) / len]
      return this.inPit(car, at, { ...road, dx, dz })
    })
  }

  /** Where across the road a car would be with nobody near: its grid place at first, then the racing line. */
  private alone(car: number, progress: number): number {
    this.sides ??= this.gridSides()
    this.from ??= this.replay.cars.map((_, c) => this.progress(c, 0))
    const side = this.sides[car]
    const driven = (progress - this.from[car]) * this.length
    if (!side || driven > 250) return this.line(progress)
    const { left, right } = this.edges(progress)
    const hold = Math.max(0, 1 - driven / 250) ** 2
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
