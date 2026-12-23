import * as THREE from 'three'
import { type Course, GRID_GAP, type Pose } from '../engine/course'
import { Builder } from './mesh'
import type { Theme } from './theme'

/** Metres between cross sections of the road. */
const STEP = 3
/** How far the strip beside the road reaches before the open land takes over. */
const VERGE = 15

interface Section {
  pose: Pose
  left: number
  right: number
  /** Width of the strip beside the road. Shorter where another road is close. */
  roomLeft: number
  roomRight: number
  bridge: boolean
  kerbLeft: boolean
  kerbRight: boolean
}

export type Point = [number, number, number]

const color = (hex: string) => new THREE.Color(hex)

function sections(course: Course): Section[] {
  const n = Math.round(course.length / STEP)
  return Array.from({ length: n }, (_, i) => {
    const p = i / n
    const pose = course.at(p)
    const { left, right } = course.edges(p)
    const bridge = course.isBridge(p)
    // Stop the strip half way to the next road.
    const room = (side: -1 | 1, edge: number) => {
      if (bridge) return 0
      for (let d = 1.5; d <= VERGE; d += 1.5) {
        const off = (edge + d) * side
        if (course.awayBelow(pose.x - pose.dz * off, pose.z + pose.dx * off, pose.y) < edge + d - 1) return d - 1.5
      }
      return VERGE
    }
    const k = course.bend(p)
    return {
      pose, left, right, bridge,
      roomLeft: room(-1, left), roomRight: room(1, right),
      // The inside of any corner, and the outside of tight ones where cars run wide.
      kerbLeft: !bridge && (k < -1 / 260 || k > 1 / 110),
      kerbRight: !bridge && (k > 1 / 260 || k < -1 / 110),
    }
  })
}

/** GPS loses the pit lane before it rejoins, so carry both ends on until they meet the road. */
function joined(course: Course, lane: THREE.Vector2[]): THREE.Vector2[] {
  if (lane.length < 2) return lane
  const end = (from: THREE.Vector2, before: THREE.Vector2) => {
    const s = course.survey(from.x, from.y)
    const c = course.at(s.progress)
    const side = (from.x - c.x) * -c.dz + (from.y - c.z) * c.dx
    const way = (from.x - before.x) * c.dx + (from.y - before.y) * c.dz > 0 ? 1 : -1
    const e = course.edges(s.progress)
    const target = Math.sign(side) * ((side < 0 ? e.left : e.right) - 2)
    const long = Math.min(140, Math.max(30, Math.abs(side - target) * 7))
    return Array.from({ length: 12 }, (_, i) => {
      const f = (i + 1) / 12
      const p = course.at(s.progress + (way * long * f) / course.length, side + (target - side) * f * f * (3 - 2 * f))
      return new THREE.Vector2(p.x, p.z)
    })
  }
  return [...end(lane[0], lane[1]).reverse(), ...lane, ...end(lane[lane.length - 1], lane[lane.length - 2])]
}

export function buildRoad(course: Course, theme: Theme, gpsLane: THREE.Vector2[]) {
  const pitLane = joined(course, gpsLane)
  const all = sections(course)
  const road = new Builder()
  const verge = new Builder()
  const walls = new Builder()

  const TAR = [color('#46494e'), color('#383b3f')]
  const WHITE = color('#eceeec')
  const RED = color('#c92f2f')
  const wall = color(theme.walls ? '#c3c6c7' : '#d3d7da')
  const stripe = theme.walls ? color('#a4a8aa') : color('#6f767c')
  const deck = color('#8b8f92')
  // The strip takes its colour from the painted ground, so these only shade it.
  const mown = [color('#ffffff'), color('#f3f3f3')]

  const at = (s: Section, off: number, up = 0): Point => [s.pose.x - s.pose.dz * off, s.pose.y + up, s.pose.z + s.pose.dx * off]
  const land = new Map<string, number>()
  const onLand = (s: Section, i: number, off: number, down = 0): Point => {
    const [x, , z] = at(s, off)
    const key = `${i}:${off.toFixed(2)}`
    if (!land.has(key)) land.set(key, course.survey(x, z).y)
    return [x, land.get(key)! - down, z]
  }
  const mid = (a: Point, b: Point, f: number): Point => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]

  const barrier = (s: Section, side: -1 | 1) => {
    const [edge, room] = side < 0 ? [s.left, s.roomLeft] : [s.right, s.roomRight]
    const off = theme.walls ? Math.min(1.8, room - 0.5) : Math.min(11, room - 1.5)
    if (s.bridge || off < (theme.walls ? 0.6 : 3)) return null
    const p = at(s, (edge + off) * side)
    if (pitLane.some((q) => Math.hypot(q.x - p[0], q.y - p[2]) < 7)) return null
    return (edge + off) * side
  }

  all.forEach((a, i) => {
    const j = (i + 1) % all.length
    const b = all[j]

    // The road: a white line, tar that darkens to the middle where the rubber goes down, a white line.
    const bands = (s: Section) => [-s.left, -s.left + 0.22, -2.6, -0.6, 0.6, 2.6, s.right - 0.22, s.right]
    const [from, to] = [bands(a), bands(b)]
    const shades = [[WHITE, WHITE], [TAR[0], TAR[0]], [TAR[0], TAR[1]], [TAR[1], TAR[1]], [TAR[1], TAR[0]], [TAR[0], TAR[0]], [WHITE, WHITE]]
    shades.forEach(([l, r], k) =>
      road.quad(at(a, from[k]), at(a, from[k + 1]), at(b, to[k + 1]), at(b, to[k]), l, undefined, r))

    const kerb = i % 2 ? RED : WHITE
    for (const side of [-1, 1] as const) {
      const [ea, eb] = side < 0 ? [a.left, b.left] : [a.right, b.right]
      const [ra, rb] = side < 0 ? [a.roomLeft, b.roomLeft] : [a.roomRight, b.roomRight]
      const facing = (p: Point, q: Point, r: Point, s: Point, into: Builder, shade: THREE.Color) =>
        side > 0 ? into.quad(p, q, r, s, shade) : into.quad(q, p, s, r, shade)

      if ((side < 0 ? a.kerbLeft : a.kerbRight) && ra > 1.5 && rb > 1.5) {
        facing(at(a, ea * side, 0.02), at(a, (ea + 1.3) * side, 0.09), at(b, (eb + 1.3) * side, 0.09), at(b, eb * side, 0.02), road, kerb)
        facing(at(a, (ea + 1.3) * side, 0.09), at(a, (ea + 1.45) * side, -0.1), at(b, (eb + 1.45) * side, -0.1), at(b, (eb + 1.3) * side, 0.09), road, kerb)
      }

      if (a.bridge || b.bridge) {
        // A bridge: a parapet on top, the side of the deck, and its underside.
        const [oa, ob] = [(ea + 0.4) * side, (eb + 0.4) * side]
        facing(at(a, ea * side), at(a, oa), at(b, ob), at(b, eb * side), road, deck)
        facing(at(a, oa, 1), at(a, oa, -1.3), at(b, ob, -1.3), at(b, ob, 1), walls, deck)
        if (side > 0) walls.quad(at(a, -ea - 0.4, -1.3), at(b, -eb - 0.4, -1.3), at(b, ob, -1.3), at(a, oa, -1.3), deck)
        continue
      }

      const inner: [Point, Point] = [at(a, ea * side, -0.02), at(b, eb * side, -0.02)]
      const outer: [Point, Point] = [onLand(a, i, (ea + ra) * side), onLand(b, j, (eb + rb) * side)]
      const shade = mown[Math.floor((i * STEP) / 12) % 2]
      let last = inner
      for (const f of [0.33, 0.66, 1]) {
        const next: [Point, Point] = [mid(inner[0], outer[0], f), mid(inner[1], outer[1], f)]
        facing(last[0], next[0], next[1], last[1], verge, shade)
        last = next
      }
      facing(last[0], onLand(a, i, (ea + ra + 5) * side, 2), onLand(b, j, (eb + rb + 5) * side, 2), last[1], verge, shade)

      const [wa, wb] = [barrier(a, side), barrier(b, side)]
      if (wa !== null && wb !== null && Math.abs(wa - wb) < 3) {
        // Heights come from the strip the barrier stands on.
        const foot = (s: Section, k: number, off: number, e: number, r: number): Point =>
          mid(at(s, off), onLand(s, k, (e + r) * side), (Math.abs(off) - e) / Math.max(r, 0.1))
        const [pa, pb] = [foot(a, i, wa, ea, ra), foot(b, j, wb, eb, rb)]
        const [pa2, pb2]: Point[] = [[at(a, wa)[0], pa[1], at(a, wa)[2]], [at(b, wb)[0], pb[1], at(b, wb)[2]]]
        const up = (p: Point, h: number): Point => [p[0], p[1] + h, p[2]]
        // Solid concrete with a darker top in cities, two pale rails with a gap elsewhere.
        const rows = theme.walls ? [[-0.5, 0.85, wall], [0.85, 1.1, stripe]] as const
          : [[-0.5, 0.2, stripe], [0.2, 0.5, wall], [0.5, 0.62, stripe], [0.62, 0.92, wall]] as const
        for (const [low, high, shade] of rows) walls.quad(up(pa2, low), up(pb2, low), up(pb2, high), up(pa2, high), shade)
      }
    }
  })

  startLine(course, road)
  pitRoad(course, pitLane, road)
  return { road: road.build(), verge: verge.build(), walls: walls.build() }
}

/** The finish line at the start of the lap, then the start line with a grid place behind it for each car. */
function startLine(course: Course, road: Builder) {
  const white = color('#f4f5f4')
  const start = course.startLine()
  const paint = (from: number, long: number, x0: number, x1: number) => {
    const p = (m: number, off: number): Point => {
      const q = course.at(m / course.length, off)
      return [q.x, q.y + 0.03, q.z]
    }
    road.quad(p(from, x0), p(from, x1), p(from + long, x1), p(from + long, x0), white)
  }
  for (const m of [0, start]) {
    const { left, right } = course.edges(m / course.length)
    paint(m, 0.8, -left + 0.3, right - 0.3)
  }
  course.replay.cars.forEach((_, i) => {
    const front = start - 1 - i * GRID_GAP
    const { left, right } = course.edges(front / course.length)
    const middle = (i % 2 ? 1 : -1) * Math.min(left, right) * 0.45
    paint(front, 0.2, middle - 1.3, middle + 1.3)
    paint(front - 2, 2, middle - 1.3, middle - 1.15)
    paint(front - 2, 2, middle + 1.15, middle + 1.3)
  })
}

function pitRoad(course: Course, lane: THREE.Vector2[], road: Builder) {
  const tar = color('#474a4f')
  const line = color('#dfe2e0')
  const rows = lane.map((p, i) => {
    const [a, b] = [lane[Math.max(i - 1, 0)], lane[Math.min(i + 1, lane.length - 1)]]
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const [dx, dz] = [(b.x - a.x) / len, (b.y - a.y) / len]
    const y = course.survey(p.x, p.y).y + 0.07
    return (off: number): Point => [p.x - dz * off, y, p.y + dx * off]
  })
  // The ends run into the road itself, where the lane has no lines of its own.
  const away = lane.map((p) => course.survey(p.x, p.y).away)
  for (let i = 0; i + 1 < rows.length; i++) {
    const near = Math.min(away[i], away[i + 1])
    if (near < 5) continue
    const [a, b] = [rows[i], rows[i + 1]]
    road.quad(a(-3.6), a(3.6), b(3.6), b(-3.6), tar)
    if (near > 11) for (const s of [-3.6, 3.4]) {
      const lift = (p: Point): Point => [p[0], p[1] + 0.03, p[2]]
      road.quad(lift(a(s)), lift(a(s + 0.2)), lift(b(s + 0.2)), lift(b(s)), line)
    }
  }
}
