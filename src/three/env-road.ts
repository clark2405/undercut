import * as THREE from 'three'
import { type Course, GRID_GAP, type Pose, ROAD } from '../engine/course'
import { groundMaterial, type GroundLook } from './env-ground'
import type { Place } from './env-places'
import type { Theme } from './theme'

/** Metres between cross sections of the road. */
export const STEP = 3
/** How far the strip beside the road reaches before the open land takes over. */
export const VERGE = 15
/** Metres of deck on a bridge between the edge of the road and the parapet. */
export const SHOULDER = 1.5

export type Point = [number, number, number]

export interface Section {
  pose: Pose
  left: number
  right: number
  /** Width of the strip beside the road. Shorter where another road is close. */
  roomLeft: number
  roomRight: number
  bridge: boolean
  /** 0 where there is no kerb, 1 where it has its full width. */
  kerbLeft: number
  kerbRight: number
  bend: number
  /** How often cars brake here, from 0 to 1. */
  brake: number
}

/** Where cars brake on a lap: the share of cars on the brakes in each of `n` equal parts of it. */
export function brakingZones(course: Course, n: number): Float32Array {
  const { replay } = course
  const [on, all] = [new Float32Array(n), new Float32Array(n)]
  replay.meta.drivers.slice(0, 8).forEach((d, car) => {
    // Three racing laps each, early on but clear of the start.
    const [from, to] = [d.laps[3]?.end, d.laps[6]?.end]
    if (from === undefined || to === undefined) return
    for (let t = from; t < to; t += 0.2) {
      const p = course.progress(car, t)
      const i = Math.floor((p - Math.floor(p)) * n) % n
      all[i]++
      if (replay.telemetry(car, t).brake) on[i]++
    }
  })
  const reach = Math.max(1, Math.round((12 / course.length) * n))
  return on.map((_, i) => {
    let [a, b] = [0, 0]
    for (let k = -reach; k <= reach; k++) {
      a += on[(i + k + n) % n]
      b += all[(i + k + n) % n]
    }
    return b ? a / b : 0
  })
}

/** Spreads and softens a row of on and off values that runs in a ring. */
function eased(on: boolean[], reach: number) {
  const n = on.length
  return on.map((_, i) => {
    let near = reach
    for (let k = -reach; k <= reach; k++) if (on[(i + k + n) % n]) near = Math.min(near, Math.abs(k))
    return 1 - near / reach
  })
}

/**
 * Lines across the road at neighbouring places, inside a bend that is wide enough for them, must not cross within the strip
 * beside it. Where the survey wavers they do, and the land there would be folded over: those are turned a little.
 */
export function fanned(poses: Pose[], edges: readonly { left: number; right: number }[], bends: readonly number[]): Pose[] {
  const n = poses.length
  const out = poses.map((p) => ({ ...p }))
  // In a bend tighter than that, they may meet in its middle.
  const wide = (i: number, side: number) => Math.min((side < 0 ? edges[i].left : edges[i].right) + VERGE, bends[i] * side > 0 ? 0.8 / Math.abs(bends[i]) : Infinity)
  /** Metres from one line to the next at the edge of the strip, along the way of the road. */
  const step = (i: number, side: number) => {
    const [p, q] = [out[i], out[(i + 1) % n]]
    const [a, b] = [wide(i, side) * side, wide((i + 1) % n, side) * side]
    return (q.x - q.dz * b - p.x + p.dz * a) * p.dx + (q.z + q.dx * b - p.z - p.dx * a) * p.dz
  }
  for (let round = 0; round < 8; round++) {
    const bad = out.map((_, i) => step(i, -1) < 0.2 || step(i, 1) < 0.2)
    if (!bad.includes(true)) break
    const next = out.map((p, i) => {
      if (!bad[i] && !bad[(i + n - 1) % n]) return p
      const [a, b] = [out[(i + n - 1) % n], out[(i + 1) % n]]
      const [dx, dz] = [a.dx + p.dx * 2 + b.dx, a.dz + p.dz * 2 + b.dz]
      const long = Math.hypot(dx, dz) || 1
      return { ...p, dx: dx / long, dz: dz / long }
    })
    out.splice(0, n, ...next)
  }
  return out
}

export function sections(course: Course): Section[] {
  const n = Math.round(course.length / STEP)
  const brake = brakingZones(course, n)
  const bends = Array.from({ length: n }, (_, i) => course.bend(i / n))
  const above = bends.map((_, i) => course.isBridge(i / n))
  // Where the lower road only runs alongside, as below a hillside, the upper one stands on the ground.
  const over = above.map((on, i) => {
    const p = course.at(i / n)
    return on && course.lowestNear(p.x, p.z, 6) < p.y - 3.5
  })
  const bridges = above.map((on, i) => {
    const reach = Math.round(30 / STEP)
    return on && Array.from({ length: reach * 2 + 1 }, (_, k) => over[(i + k - reach + n) % n]).includes(true)
  })
  // The inside of any corner, and the outside of tight ones where cars run wide.
  const kerb = (side: -1 | 1) => eased(bends.map((k, i) => !bridges[i] && (k * side > 1 / 260 || k * side < -1 / 110)), 4)
  const [kl, kr] = [kerb(-1), kerb(1)]
  const poses = fanned(bends.map((_, i) => course.at(i / n)), bends.map((_, i) => course.edges(i / n)), bends)
  return bends.map((bend, i) => {
    const pose = poses[i]
    const { left, right } = course.edges(i / n)
    const bridge = bridges[i]
    // Stop the strip half way to the next road.
    const room = (side: -1 | 1, edge: number) => {
      if (bridge) return 0
      for (let d = 1.5; d <= VERGE; d += 1.5) {
        const off = (edge + d) * side
        if (course.awayBelow(pose.x - pose.dz * off, pose.z + pose.dx * off, pose.y) < edge + d - 1) return d - 1.5
      }
      return VERGE
    }
    return {
      pose, left, right, bridge, bend, brake: brake[i],
      roomLeft: room(-1, left), roomRight: room(1, right),
      kerbLeft: bridge ? 0 : kl[i], kerbRight: bridge ? 0 : kr[i],
    }
  })
}

/** GPS loses the pit lane before it rejoins, so carry both ends on until they meet the road. */
export function joined(course: Course, lane: THREE.Vector2[]): THREE.Vector2[] {
  if (lane.length < 2) return lane
  const end = (from: THREE.Vector2, before: THREE.Vector2) => {
    const s = course.survey(from.x, from.y)
    if (s.away < 9) return []
    const c = course.at(s.progress)
    const side = (from.x - c.x) * -c.dz + (from.y - c.z) * c.dx
    const way = (from.x - before.x) * c.dx + (from.y - before.y) * c.dz > 0 ? 1 : -1
    const e = course.edges(s.progress)
    const target = Math.sign(side) * ((side < 0 ? e.left : e.right) - 3.7)
    const long = Math.min(140, Math.max(30, Math.abs(side - target) * 7))
    return Array.from({ length: 12 }, (_, i) => {
      const f = (i + 1) / 12
      const p = course.at(s.progress + (way * long * f) / course.length, side + (target - side) * f * f * (3 - 2 * f))
      return new THREE.Vector2(p.x, p.z)
    })
  }
  return [...end(lane[0], lane[1]).reverse(), ...lane, ...end(lane[lane.length - 1], lane[lane.length - 2])]
}

/** What each part of the road mesh shows. */
const KIND = { road: 0, kerb: 1, plain: 2, paint: 3 }

/** A mesh with the extra numbers the road shader needs at each corner. */
class Surface {
  private position: number[] = []
  private road: number[] = []
  private kind: number[] = []
  private color: number[] = []
  private index: number[] = []

  /** `road` is metres right of the centre line, metres along, then the road's width to each side. */
  point(p: Point, road: [number, number, number, number], kind: number, brake = 0, color = WHITE, line = 0) {
    this.position.push(p[0], p[1], p[2])
    this.road.push(...road)
    this.kind.push(kind, brake, line)
    this.color.push(color.r, color.g, color.b)
    return this.kind.length / 3 - 1
  }

  face(a: number, b: number, c: number, d: number) {
    this.index.push(a, b, c, a, c, d)
  }

  /** A flat patch of its own. */
  patch(points: [Point, Point, Point, Point], kind: number, color: THREE.Color) {
    const [a, b, c, d] = points.map((p) => this.point(p, [0, 0, 6, 6], kind, 0, color))
    this.face(a, b, c, d)
  }

  build() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3))
    g.setAttribute('road', new THREE.Float32BufferAttribute(this.road, 4))
    g.setAttribute('kind', new THREE.Float32BufferAttribute(this.kind, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3))
    g.setIndex(this.index)
    g.computeVertexNormals()
    return g
  }
}

const WHITE = new THREE.Color('#ffffff')

/** Height of the road `off` metres to the right of its middle, and level beyond its edges. */
const heightOf = ({ pose, left, right }: Section, off: number) => pose.y + (pose.tilt ?? 0) * Math.max(-left - 1.5, Math.min(right + 1.5, off))

/** The point `off` metres to the right of the centre line, `up` metres above the road. */
export const beside = (s: Section, off: number, up = 0): Point =>
  [s.pose.x - s.pose.dz * off, heightOf(s, off) + up, s.pose.z + s.pose.dx * off]

/** Height of the ground `off` metres to the side, on the strip or on the open land beyond it. */
export class Strip {
  private outer: Float32Array
  /** How far across the strip it stays level beside the road before a steep bank starts, from 0 to 1. */
  private shelf: Float32Array

  constructor(private course: Course, readonly all: Section[]) {
    this.outer = new Float32Array(all.length * 2)
    this.shelf = new Float32Array(all.length * 2).fill(1 / 3)
    all.forEach((s, i) => {
      if (s.bridge) return
      for (const side of [-1, 1] as const) {
        const [x, , z] = beside(s, this.edge(i, side) + this.room(i, side) * side)
        this.outer[i * 2 + (side > 0 ? 1 : 0)] = course.survey(x, z).y
      }
    })
  }

  edge = (i: number, side: number) => (side < 0 ? -this.all[i].left : this.all[i].right)
  room = (i: number, side: number) => (side < 0 ? this.all[i].roomLeft : this.all[i].roomRight)

  /** Keeps the ground level as far as the barriers, which stand `walls` metres beyond the edges of the road. */
  shelve(walls: ArrayLike<number>) {
    this.shelf = this.shelf.map((f, k) => {
      const room = this.room(k >> 1, k % 2 ? 1 : -1)
      return walls[k] >= 0 && room > 1 ? Math.max(0.2, Math.min(0.85, (walls[k] + 1) / room)) : f
    })
  }

  /** Where the slope across the strip changes, as shares of its width. */
  folds(i: number, side: -1 | 1) {
    const s = this.shelf[i * 2 + (side > 0 ? 1 : 0)]
    return [0, s, (1 + s) / 2, 1]
  }

  /** Height of the ground at a place, on the strip or beyond it. */
  top(x: number, z: number): number {
    const s = this.course.survey(x, z)
    const n = this.all.length
    const i = Math.floor((((s.progress % 1) + 1) % 1) * n)
    const { pose } = this.all[i]
    const off = (x - pose.x) * -pose.dz + (z - pose.z) * pose.dx
    const side = off < 0 ? -1 : 1
    const d = Math.abs(off) - Math.abs(this.edge(i, side))
    return d < 0 || d > this.room(i, side) ? s.y : Math.max(s.y, this.ground(i, side, d)[1])
  }

  /** Whether the strip lies over a point at this height, so that nothing there is seen. */
  covers(x: number, y: number, z: number): boolean {
    const s = this.course.survey(x, z)
    const n = this.all.length
    const i = Math.floor((((s.progress % 1) + 1) % 1) * n)
    const { pose } = this.all[i]
    const off = (x - pose.x) * -pose.dz + (z - pose.z) * pose.dx
    const side = off < 0 ? -1 : 1
    const d = Math.abs(off) - Math.abs(this.edge(i, side))
    return d < 0 || (d < this.room(i, side) - 1 && this.ground(i, side, d)[1] > y + 0.3)
  }

  /** `d` is metres beyond the edge of the road. */
  ground(i: number, side: -1 | 1, d: number): Point {
    const s = this.all[i]
    const room = this.room(i, side)
    const [x, , z] = beside(s, this.edge(i, side) + d * side)
    if (s.bridge) return [x, s.pose.y, z]
    if (d > room) return [x, this.course.survey(x, z).y, z]
    const inner = heightOf(s, this.edge(i, side)) - 0.02
    const k = i * 2 + (side > 0 ? 1 : 0)
    const [rise, t, flat] = [this.outer[k] - inner, d / Math.max(room, 0.1), this.shelf[k]]
    const gentle = Math.max(-0.08 * room, Math.min(0.08 * room, rise))
    return [x, inner + gentle * t + (rise - gentle) * Math.max(0, (t - flat) / (1 - flat)), z]
  }
}

/** Metres right of the middle of the road where cars run, if the course knows. */
const racingLine = (course: Course & { line?: (progress: number) => number }, progress: number) => course.line?.(progress) ?? 0

/** The road with its kerbs, painted lines and pit lane, and the strip of land on either side. */
export function buildRoad(course: Course, strip: Strip, gpsLane: THREE.Vector2[], pitTar: string, flags: Place['flags'] = []) {
  const { all } = strip
  const road = new Surface()
  const n = all.length
  const rows: number[][] = []
  for (let i = 0; i <= n; i++) {
    const s = all[i % n]
    const along = (i / n) * course.length
    rows.push([-s.left, 0, s.right].map((off) => road.point(beside(s, off), [off, along, s.left, s.right], KIND.road, s.brake, WHITE, racingLine(course, i / n))))
  }
  const deck = new THREE.Color('#8b8f92')
  const verge = { position: [] as number[], away: [] as number[], brink: [] as number[], index: [] as number[] }
  /** Corners at the end of a bank, shaded like level ground so that they blend with the land they meet. */
  const level: number[] = []
  /** The shape of the strip across one section, down to below the open land. */
  const across = (k: number, side: -1 | 1) => {
    const w = strip.room(k, side)
    const low = strip.ground(k, side, w + 5)
    const folds = strip.folds(k, side)
    return { folds, points: [...folds.map((f) => strip.ground(k, side, w * f)), [low[0], low[1] - 2, low[2]] as Point] }
  }
  const row = (k: number, side: -1 | 1, { folds, points } = across(k, side)) => {
    const s = all[k]
    const first = verge.away.length
    points.forEach((v, f) => {
      verge.position.push(...v)
      const d = strip.room(k, side) * (folds[f] ?? 1)
      verge.away.push(Math.abs(strip.edge(k, side)) + d)
      verge.brink.push(1 - (d - 1.45 * (side < 0 ? s.kerbLeft : s.kerbRight)) / 5)
    })
    return first
  }
  const join = (ra: number, rb: number, side: -1 | 1) => {
    for (let k = 0; k < 4; k++) {
      const quad = side > 0 ? [ra + k, ra + k + 1, rb + k + 1, rb + k] : [ra + k + 1, ra + k, rb + k, rb + k + 1]
      verge.index.push(quad[0], quad[1], quad[2], quad[0], quad[2], quad[3])
    }
  }
  /** Where a bank ends at a bridge it slopes down to the lower road's ground, `way` along the lap. */
  const hip = (k: number, side: -1 | 1, way: -1 | 1) => {
    const { dx, dz } = all[k].pose
    const end = across(k, side)
    const points = end.points.map(([x, y, z]): Point => {
      const low = course.lowestNear(x, z, 45) - 0.6
      // It stops short of the lower road and the walls beside it.
      let out = Math.max(0, (y - low) * 1.6)
      while (out > 0.5 && course.awayBelow(x + dx * way * out, z + dz * way * out, low) < ROAD + 3.5) out -= 0.5
      return [x + dx * way * out, Math.min(y, low), z + dz * way * out]
    })
    const [near, far] = [row(k, side), row(k, side, { folds: end.folds, points })]
    join(way > 0 ? near : far, way > 0 ? far : near, side)
    level.push(...[near, far].flatMap((first) => points.map((_, i) => first + i)))
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const [a, b] = [all[i], all[j]]
    const [p, q] = [rows[i], rows[i + 1]]
    for (const k of [0, 1]) road.face(p[k], p[k + 1], q[k + 1], q[k])
    for (const side of [-1, 1] as const) {
      const [ea, eb] = [Math.abs(strip.edge(i, side)), Math.abs(strip.edge(j, side))]
      const [ka, kb] = side < 0 ? [a.kerbLeft, b.kerbLeft] : [a.kerbRight, b.kerbRight]
      const facing = (into: Surface, w: [number, number, number, number]) => (side > 0 ? into.face(...w) : into.face(w[1], w[0], w[3], w[2]))
      if (ka + kb > 0 && !a.bridge && !b.bridge && Math.min(strip.room(i, side), strip.room(j, side)) > 1.5) {
        // A raised kerb: a lip, a flat top that climbs, and a drop on the far side.
        const lap = (i / n) * 100
        const look = flags.some(([from, to, where]) => where === side && lap > from && lap < to) ? 7 : flags.length ? 5 : 6
        const row = (s: Section, e: number, k: number, m: number) =>
          [[-0.04, 0.012], [0.12, 0.045], [1.25, 0.085], [1.45, -0.1]].map(([d, up]) =>
            road.point(beside(s, (e + d * (0.25 + 0.75 * k)) * side, up * Math.min(1, 0.15 + k)), [d, m, 6, look], KIND.kerb))
        const [ra, rb] = [row(a, ea, ka, i * STEP), row(b, eb, kb, (i + 1) * STEP)]
        for (const k of [0, 1, 2]) facing(road, [ra[k], ra[k + 1], rb[k + 1], rb[k]])
      }
      if (a.bridge || b.bridge) {
        const [oa, ob] = [(ea + SHOULDER) * side, (eb + SHOULDER) * side]
        const pts = [beside(a, ea * side), beside(a, oa), beside(b, ob), beside(b, eb * side)] as [Point, Point, Point, Point]
        road.patch(side > 0 ? pts : [pts[1], pts[0], pts[3], pts[2]], KIND.plain, deck)
        if (a.bridge !== b.bridge) hip(a.bridge ? j : i, side, a.bridge ? -1 : 1)
        continue
      }
      join(row(i, side), row(j, side), side)
    }
  }
  startLine(course, road)
  pitRoad(course, strip, gpsLane, road, pitTar)

  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(verge.position, 3))
  g.setAttribute('away', new THREE.Float32BufferAttribute(verge.away, 1))
  g.setAttribute('brink', new THREE.Float32BufferAttribute(verge.brink, 1))
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(verge.position.length).fill(1), 3))
  // Shaded without its last quarter, which drops below the open land: with it the ground would darken towards its edge.
  g.setIndex(verge.index.filter((_, i) => i % 24 < 18))
  g.computeVertexNormals()
  g.setIndex(verge.index)
  const normal = g.getAttribute('normal')
  for (let i = 4; i < normal.count; i += 5) normal.setXYZ(i, normal.getX(i - 1), normal.getY(i - 1), normal.getZ(i - 1))
  for (const i of level) g.getAttribute('normal').setXYZ(i, 0, 1, 0)
  return { road: road.build(), verge: g }
}

/** The finish line at the start of the lap, then the start line with a grid place behind it for each car. */
function startLine(course: Course, road: Surface) {
  const white = new THREE.Color('#e9eae8')
  const yellow = new THREE.Color('#d9b62a')
  const start = course.startLine()
  const paint = (from: number, long: number, x0: number, x1: number, color = white) => {
    const p = (m: number, off: number): Point => {
      const q = course.at(m / course.length, off)
      return [q.x, q.y + 0.03, q.z]
    }
    road.patch([p(from, x0), p(from, x1), p(from + long, x1), p(from + long, x0)], KIND.paint, color)
  }
  for (const m of [0, start]) {
    const { left, right } = course.edges(m / course.length)
    paint(m, 0.8, -left + 0.3, right - 0.3)
  }
  course.replay.cars.forEach((_, i) => {
    const front = start - 1 - i * GRID_GAP
    const { left, right } = course.edges(front / course.length)
    const middle = (i % 2 ? 1 : -1) * Math.min(left, right) * 0.45
    paint(front, 0.2, middle - 1.35, middle + 1.35)
    paint(front - 1, 1, middle - 1.35, middle - 1.2)
    paint(front - 1, 1, middle + 1.2, middle + 1.35)
    // The line drivers aim their front wheels at.
    paint(front - 1.1, 0.12, middle + 1.35, middle + 2.1, yellow)
  })
}

/**
 * The way through the pits where it nears the road at both ends, without the wobble of the cars it was read from:
 * once it is clearly nearer than along the garages it only comes closer.
 */
export function calmed(course: Course, line: THREE.Vector2[]): THREE.Vector2[] {
  const out = line.map((p) => p.clone())
  const offs = line.map((p) => {
    const s = course.survey(p.x, p.y)
    const c = course.at(s.progress)
    const off = (p.x - c.x) * -c.dz + (p.y - c.z) * c.dx
    return { at: s.progress, off, away: Math.abs(off) }
  })
  const middle = offs.slice(Math.floor(line.length * 0.3), Math.ceil(line.length * 0.7)).map((o) => o.away).sort((a, b) => a - b)
  const usual = middle[middle.length >> 1] ?? 0
  const close = usual * 0.75
  for (const way of [1, -1]) {
    const order = line.map((_, i) => (way > 0 ? i : line.length - 1 - i))
    // One that goes its own way, well away from the road, does so on purpose.
    const apart = order.findIndex((i) => offs[i].away > usual + 8)
    const last = Math.max(-1, ...order.slice(0, Math.min(line.length >> 1, apart < 0 ? Infinity : apart)).map((i, k) => (offs[i].away < close ? k : -1)))
    const end = order.slice(0, last + 1)
    // The run of the last metres that are never further off than any place deeper in the pits.
    const calm = end.map((i) => offs[i].away)
    for (let k = calm.length - 2; k >= 0; k--) calm[k] = Math.min(calm[k], calm[k + 1])
    end.forEach((i, k) => {
      const some = calm.slice(Math.max(0, k - 5), k + 6)
      const off = Math.sign(offs[i].off || 1) * (some.reduce((sum, v) => sum + v, 0) / some.length)
      const p = course.at(offs[i].at, off)
      // The last one before the open lane goes half way back to where it was.
      out[i].lerp(new THREE.Vector2(p.x, p.z), Math.min(1, (end.length - k) / 2))
    })
  }
  return out
}

function pitRoad(course: Course, strip: Strip, gpsLane: THREE.Vector2[], road: Surface, color: string) {
  const lane = calmed(course, gpsLane)
  const tar = new THREE.Color(color)
  const line = new THREE.Color('#dfe2e0')
  const rows = lane.map((p, i) => {
    const [a, b] = [lane[Math.max(i - 1, 0)], lane[Math.min(i + 1, lane.length - 1)]]
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const [dx, dz] = [(b.x - a.x) / len, (b.y - a.y) / len]
    // Above the grass all the way across, which slopes there and may belong to two roads.
    const y = Math.max(...[-3.6, 0, 3.6].map((off) => strip.top(p.x - dz * off, p.y + dx * off))) + 0.07
    return (off: number, up = 0): Point => [p.x - dz * off, y + up, p.y + dx * off]
  })
  // The ends run into the road itself, where the lane has no lines of its own.
  const away = lane.map((p) => course.survey(p.x, p.y).away)
  // How far across it reaches to each side: it stops at the edge of the road instead of lying on top of it.
  const across = lane.map((p, i): [number, number] => {
    const s = course.survey(p.x, p.y)
    const c = course.at(s.progress)
    const e = course.edges(s.progress)
    const side = (p.x - c.x) * -c.dz + (p.y - c.z) * c.dx
    const beside = strip.all[Math.floor((((s.progress % 1) + 1) % 1) * strip.all.length)]
    const kerb = 1.45 * (side < 0 ? beside.kerbLeft : beside.kerbRight)
    const short = (side < 0 ? e.left : e.right) + kerb - 0.05 - Math.abs(side)
    if (short <= -3.6) return [-3.6, 3.6]
    const edge = Math.min(3.6, short)
    const [q, r] = [rows[i](0), rows[i](1)]
    const outward = ((r[0] - q[0]) * -c.dz + (r[2] - q[2]) * c.dx) * (side < 0 ? -1 : 1) > 0
    return outward ? [edge, 3.6] : [-3.6, -edge]
  })
  // Where it runs along the road for its last metres only a ragged strip would be left. It narrows to a point before that.
  for (const order of [across, [...across].reverse()]) {
    const wide = order.findIndex(([n, f]) => f - n > 0.6)
    order.slice(0, Math.max(wide, 0)).forEach((a) => (Math.abs(a[0]) < 3.6 ? (a[0] = a[1]) : (a[1] = a[0])))
  }
  for (let i = 0; i + 1 < rows.length; i++) {
    const near = Math.min(away[i], away[i + 1])
    const [a, b] = [rows[i], rows[i + 1]]
    const [[a0, a1], [b0, b1]] = [across[i], across[i + 1]]
    if (a1 - a0 + b1 - b0 < 0.1) continue
    road.patch([a(a0), a(a1), b(b1), b(b0)], KIND.plain, tar)
    if (near > 11) {
      for (const s of [-3.6, 3.45]) road.patch([a(s, 0.03), a(s + 0.15, 0.03), b(s + 0.15, 0.03), b(s, 0.03)], KIND.paint, line)
    }
  }
}

export function roadMaterial(look: GroundLook, place: Place, theme: Theme, tunnels: THREE.Vector2[] = [], lanes: THREE.Vector2[] = [], odd = new THREE.Vector2(-9, -9)) {
  const kerb = [0, 1, 2, 3].map((i) => new THREE.Color(place.kerb[i % place.kerb.length]))
  const uniforms = {
    kerbs: { value: kerb },
    tints: { value: place.kerb.length },
    /** Where the kerbs have two colours of their own, in metres of the lap. */
    odd: { value: odd },
    odds: { value: [0, 1].map((i) => new THREE.Color(place.odd?.colors[i] ?? '#ffffff')) },
    lip: { value: new THREE.Color(place.lip ?? place.kerb[0]) },
    lipped: { value: place.lip ? 1 : 0 },
    // City streets are older and lighter than race tracks.
    glow: { value: theme.walls && theme.sky === 'night' ? 0.035 : 0 },
    /** Where the road runs under lamps, in metres of the lap. */
    tubes: { value: [0, 1].map((i) => tunnels[i] ?? new THREE.Vector2(-9, -9)) },
    /** Where the road has the lane lines of every day, in metres of the lap. */
    lanes: { value: [0, 1, 2, 3].map((i) => lanes[i] ?? new THREE.Vector2(-9, -9)) },
    mended: { value: place.whole ? 0 : 1 },
    tar: { value: new THREE.Color(place.tar ?? (theme.walls ? '#58585a' : '#575656')) },
  }
  return groundMaterial(look, 'road', {
    vertexHead: 'attribute vec4 road;\nattribute vec3 kind;\nvarying vec4 vRoad;\nvarying vec3 vKind;',
    vertex: 'vRoad = road;\nvKind = kind;',
    head: `
      varying vec4 vRoad;
      varying vec3 vKind;
      uniform vec3 kerbs[4];
      uniform float tints;
      uniform vec2 odd;
      uniform vec3 odds[2];
      uniform vec3 lip;
      uniform float lipped;
      uniform vec3 tar;
      uniform float glow;
      uniform float mended;
      uniform vec2 tubes[2];
      uniform vec2 lanes[4];
      vec3 neon(float i) { return 0.5 + 0.5 * cos(6.2832 * (fract(sin(i * 12.989) * 43758.5) + vec3(0.0, 0.33, 0.67))); }
      float chance(float n) { return fract(sin(n * 91.345) * 47453.5453); }
      // How much of this pixel a painted line covers.
      float stripe(float at, float middle, float wide, float px) {
        return clamp((wide * 0.5 + px * 0.5 - abs(at - middle)) / px, 0.0, 1.0) * min(1.0, wide / px + 0.15);
      }
      // A pair of skid marks in each length of road, somewhere across it and never quite straight.
      float skid(float lane, float along, float every, float seed, float px) {
        float lot = floor(along / every) + seed * 57.0;
        float f = fract(along / every);
        float from = 0.05 + 0.4 * chance(lot);
        float to = from + 0.2 + 0.32 * chance(lot + 0.31);
        float shift = (chance(lot + 0.57) - 0.5) * 3.4 + (f - from) * (chance(lot + 0.83) - 0.5) * 2.2;
        return smoothstep(from, from + 0.12, f) * smoothstep(to, to - 0.05, f) * stripe(abs(lane - shift), 0.8, 0.27, px) * (0.4 + 0.6 * chance(lot + 0.11));
      }
      vec3 tooth(float i) { return kerbs[int(mod(i, tints) + 0.5)]; }`,
    paint: `
      vec2 at = vWorld.xz;
      float off = vRoad.x, along = vRoad.y;
      vec4 near1 = texture2D(tone, at / 1.35);
      vec4 near2 = texture2D(tone, at.yx / 6.1);
      float broad = texture2D(tone, at / 43.0).a;
      // Pale stones in the tar, seen only from close by.
      float stone = texture2D(tone, at.yx / 0.62 + 0.17).r;
      // Bigger grain that still shows from the chase camera, turned so that its repeats do not line up.
      vec2 askew = mat2(0.788, -0.616, 0.616, 0.788) * at;
      float grain = texture2D(tone, askew / 2.3).b;
      float worn2 = texture2D(tone, askew / 3.7 + 0.4).a;
      vec3 face = tar * (0.2 + 0.62 * near1.r + 0.34 * stone + 0.4 * grain + 0.4 * smoothstep(0.78, 0.95, stone)) * (0.8 + 0.22 * near2.a + 0.18 * worn2) * (0.82 + 0.36 * broad);
      slopes = (texture2D(bump, at / 1.35).rg * 2.0 - 1.0) * 0.6 + (texture2D(bump, askew / 2.3).ba * 2.0 - 1.0) * 0.4;
      gloss = 0.88 - 0.16 * near1.r;
      float dry = 1.0;
      if (vKind.x < 0.5) {
        float brake = vKind.y;
        float px = max(fwidth(off), 0.0005);
        // Rubber: a dark track under each wheel, over a fainter band where the cars spread out.
        float lane = off - vKind.z + (texture2D(tone, vec2(0.37, along / 390.0)).a - 0.5) * 0.7;
        float beside = abs(lane) - 0.86;
        float wheels = exp(-pow(beside / 0.33, 2.0));
        float band = exp(-pow(lane / (1.9 + broad), 4.0));
        // Long streaks left by single cars break up both.
        float streak = texture2D(tone, vec2(off / 3.1, along / 160.0)).a;
        float thin = texture2D(tone, vec2(off / 0.9 + 0.2, along / 71.0)).a;
        float rubber = band * (0.12 + 0.2 * streak) + wheels * (0.26 + 0.2 * thin) + brake * band * 0.12;
        face *= 0.9 + 0.2 * thin;
        // Dust settles where nobody drives.
        float dusty = smoothstep(2.6, 5.4, abs(lane)) * (0.5 + 0.5 * near2.a);
        face *= mix(vec3(1.0), vec3(1.2, 1.17, 1.1), dusty);
        // Tyre marks where cars brake, long and thin.
        float mark = texture2D(tone, vec2(lane / 5.3, along / 210.0)).a;
        float mark2 = texture2D(tone, vec2(lane / 2.1 + 0.37, along / 95.0)).a;
        float hard = smoothstep(0.12, 0.6, brake);
        rubber += smoothstep(0.55, 0.8, mark * 0.5 + mark2 * 0.5) * brake * 0.3 * exp(-pow(lane / 3.4, 4.0));
        rubber += (skid(lane, along, 47.0, 1.0, px) + skid(lane, along + 19.0, 71.0, 2.0, px) + skid(lane, along + 7.0, 33.0, 3.0, px)) * (0.04 + 0.42 * hard);
        face *= 1.0 - min(rubber, 0.72);
        // Rubber fills the gaps between the stones, so the line is smoother and shines a little.
        gloss -= min(rubber, 0.7) * 0.12;
        slopes *= 1.0 - 0.45 * min(rubber, 0.7);
        dry = 1.0 - band * 0.75 * smoothstep(1.0, 0.35, wet);
        // Bits of rubber thrown off line.
        float litter = smoothstep(2.4, 3.2, abs(lane)) * smoothstep(5.6, 4.2, abs(lane));
        face *= 1.0 - 0.45 * litter * step(0.7, texture2D(tone, at / 0.93).b * texture2D(tone, at / 1.37).b * 1.35) * smoothstep(40.0, 12.0, length(vViewPosition));
        // Joints between the strips the road was laid in, and across it where work stopped.
        float seam = stripe(off, 1.9 - vRoad.z * 0.5 + 1.0, 0.035, px) + stripe(off, vRoad.w * 0.5 + 0.7, 0.035, px);
        float day = floor(along / 173.0);
        float line = fract(along / 173.0) * 173.0;
        seam += stripe(line, 40.0 + 90.0 * chance(day), 0.05, max(fwidth(along), 0.0005));
        face *= 1.0 - 0.34 * min(seam, 1.0);
        // Each strip was laid on its own day, and a third of the lap has been laid again since.
        float strip2 = floor((off + 60.0) / 3.7);
        face *= 0.95 + 0.1 * chance(day * 3.0 + strip2);
        float fresh = step(line, 40.0 + 90.0 * chance(day)) * step(0.62, chance(day + 7.0));
        face *= 1.0 - 0.17 * fresh;
        // A few repaired patches, weathered until they hardly show.
        float lot = floor(along / 61.0);
        if (mended > 0.5 && chance(lot + 3.0) > 0.58) {
          vec2 mid = vec2((chance(lot) - 0.5) * 7.0, 61.0 * (0.3 + 0.4 * chance(lot + 1.0)));
          vec2 half2 = vec2(0.8 + 1.3 * chance(lot + 2.0), 2.0 + 9.0 * chance(lot + 4.0));
          vec2 gap = half2 - abs(vec2(off, fract(along / 61.0) * 61.0) - mid);
          float inner = min(gap.x, gap.y);
          float patch2 = clamp(inner / max(fwidth(inner), 0.0005) + 0.5, 0.0, 1.0);
          float sealed2 = stripe(inner, 0.0, 0.07 + 0.05 * near2.a, max(fwidth(inner), 0.0005));
          face *= 1.0 - (chance(lot + 5.0) > 0.35 ? 0.09 : -0.06) * patch2 - 0.05 * sealed2;
        }
        // White lines at both edges.
        float rim = min(off + vRoad.z, vRoad.w - off);
        // Scuffed, and nearly gone where the line runs over them.
        float scuff = smoothstep(0.42, 0.72, worn2 * 0.5 + near1.r * 0.3 + 0.3 * exp(-pow(lane / 2.6, 2.0)));
        float paint2 = stripe(rim, 0.09, 0.17, px) * (0.94 - 0.62 * scuff);
        face = mix(face, vec3(0.78, 0.79, 0.77) * (0.8 + 0.25 * near1.r), paint2);
        gloss = mix(gloss, 0.62, paint2);
        // Lane lines: three metres of paint and six without, at each third of the road.
        float street = 0.0;
        for (int i = 0; i < 4; i++) street += step(lanes[i].x, along) * step(along, lanes[i].y);
        if (street > 0.0) {
          float lots = along / 9.0;
          float soft2 = max(fwidth(lots), 0.001);
          float dash = smoothstep(0.0, soft2, fract(lots)) * smoothstep(0.333 + soft2, 0.333, fract(lots));
          dash = mix(dash, 0.33, smoothstep(0.3, 1.0, soft2));
          float third = (vRoad.z + vRoad.w) / 3.0;
          float white = (stripe(off, third - vRoad.z, 0.15, px) + stripe(off, third * 2.0 - vRoad.z, 0.15, px)) * dash * (0.8 - 0.5 * scuff);
          face = mix(face, vec3(0.62, 0.62, 0.59) * (0.8 + 0.25 * near1.r), white);
        }
      } else if (vKind.x < 1.5) {
        // Kerb: blocks of colour with ribs across them, dirty where the tyres climb on.
        float count = along / (vRoad.w < 5.5 ? 0.85 : 1.5);
        float soft = max(fwidth(count), 0.001);
        float part = fract(count);
        vec3 block = mix(tooth(floor(count)), tooth(floor(count) + 1.0), smoothstep(1.0 - min(soft, 0.5), 1.0, part));
        vec3 blend = (tints > 2.5 ? (kerbs[0] + kerbs[1] + kerbs[2]) / 3.0 : (kerbs[0] + kerbs[1]) * 0.5);
        if (along > odd.x && along < odd.y) {
          block = mix(odds[0], odds[1], step(1.0, mod(count, 2.0)));
          blend = (odds[0] + odds[1]) * 0.5;
        }
        block = mix(block, blend, smoothstep(0.6, 1.6, soft));
        // Some wear the colours of a flag from one end to the other, green beside the road and red beside the grass.
        if (vRoad.w > 6.5) {
          float near3 = max(fwidth(off), 0.0005);
          block = mix(mix(vec3(0.022, 0.3, 0.16), vec3(0.8, 0.81, 0.78), smoothstep(-near3, near3, off - 0.4)), vec3(0.55, 0.018, 0.022), smoothstep(-near3, near3, off - 0.8));
        }
        // Or short blocks behind a line of white and one of blue.
        if (vRoad.w < 5.5) {
          float near4 = max(fwidth(off), 0.0005);
          block = mix(mix(vec3(0.8, 0.81, 0.78), vec3(0.03, 0.16, 0.5), smoothstep(-near4, near4, off - 0.16)), block, smoothstep(-near4, near4, off - 0.34));
        }
        float worn = 0.62 + 0.3 * near1.r + 0.2 * near2.a;
        float black = exp(-pow((off - 0.45) / 0.5, 2.0)) * (0.3 + 0.4 * smoothstep(0.35, 0.75, broad));
        // Paint chips down to the concrete, most of all along the edge the tyres hit.
        float chip = smoothstep(0.66, 0.78, near2.a * 0.55 + near1.r * 0.3 + 0.3 * smoothstep(0.5, 0.0, off));
        block = mix(block, vec3(0.3, 0.29, 0.27), chip * 0.7);
        // A painted line along the road side stays whole longer than the blocks do.
        float line = lipped * smoothstep(0.36, 0.32, off);
        block = mix(block, lip, line);
        face = block * worn * (1.0 - black * (1.0 - 0.6 * line));
        // The far side drops into the grass and stays dirty.
        face *= mix(vec3(1.0), vec3(0.52, 0.47, 0.36), smoothstep(1.02, 1.3, off));
        slopes = vec2(0.0);
        if (soft < 0.16) face *= 0.86 + 0.14 * smoothstep(0.1, 0.35, abs(fract(along / 0.25) - 0.5) * 2.0);
        gloss = 0.72;
        dry = 0.3;
      } else if (vKind.x < 2.5) {
        face = vColor.rgb * vColor.rgb * 1.25 * (0.55 + 0.75 * near1.r) * (0.85 + 0.3 * near2.a);
      } else {
        face = vColor.rgb * 0.86 * (0.76 + 0.3 * near1.r) * (0.9 + 0.2 * near2.a);
        gloss = 0.66;
      }
      // Wet tarmac is darker and shines, and stands in puddles off the racing line.
      face *= 1.0 - 0.45 * wet * mix(1.0, dry, 0.5);
      // Signs and lit fronts spill colour on city streets at night.
      if (glow > 0.0 && vKind.x < 0.5) {
        float sign2 = along / 90.0;
        vec3 spill = mix(neon(floor(sign2)), neon(floor(sign2) + 1.0), smoothstep(0.2, 0.8, fract(sign2)));
        totalEmissiveRadiance += spill * glow * (0.35 + 0.65 * grain) * smoothstep(0.0, 1.0, abs(off) / max(vRoad.z, 1.0)) * (1.0 + 1.5 * wet);
      }
      gloss = mix(gloss, 0.3, wet * mix(0.75, 1.0, dry));
      slopes *= 1.0 - 0.6 * wet;
      still = pools(dry);
      // Warm lamps in a tunnel, in two rows, that shine a little on the polished line.
      float tube = max(smoothstep(-2.0, 14.0, along - tubes[0].x) * smoothstep(-2.0, 14.0, tubes[0].y - along), smoothstep(-2.0, 14.0, along - tubes[1].x) * smoothstep(-2.0, 14.0, tubes[1].y - along));
      if (tube > 0.0 && vKind.x < 1.5) {
        float rows = exp(-pow((off + vRoad.z - 1.4) / 1.5, 2.0)) + exp(-pow((vRoad.w - 1.4 - off) / 1.5, 2.0));
        totalEmissiveRadiance += face * vec3(1.0, 0.74, 0.42) * tube * (1.5 + 0.9 * rows);
        face *= 1.0 - 0.55 * tube;
        still *= 1.0 - tube;
      }
      diffuseColor.rgb = face;`,
  }, uniforms, { vertexColors: true })
}
