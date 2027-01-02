import * as THREE from 'three'
import type { Course } from '../engine/course'
import type { Span } from './env-far'
import type { Lake } from './env-ground'
import { layerOf } from './env-textures'
import { Kit } from './landmark-kit'
import { boat, type Rail } from './boats'
import { yacht } from './landmark-shapes'
import { type Builder, inside } from './mesh'
import { people } from './people'
import { random } from './textures'

/** Where boats lie along the quay: a stretch of the lap, the furthest from the road, and their lengths. */
export interface Moorings {
  from: number
  to: number
  away: number
  long: [number, number]
  /** How many at most. */
  most?: number
  /** Share of them with guests on deck, who look over the quay to the road. */
  guests?: number
  /** All kinds of boats instead of one. */
  mixed?: boolean
  /** A pontoon in the water, from x, z to x, z on the map, with boats along both sides instead of along the quay. */
  dock?: readonly [x0: number, z0: number, x1: number, z1: number]
}

/** How far from the track shores are still built up. */
const NEAR = 520

/** Metres from the edge of the road to the water at least, which leaves room for the barrier and the edge of the quay. */
const DRY = 2.6

/** Upright walls along the water, with a stone edge on top. */
export function addQuays(out: Builder, water: Lake[], course: Course, lit = 1) {
  const [stone, edge] = ['#a89f8d', '#c9c2b2'].map((c) => new THREE.Color(c).multiplyScalar(0.66 * lit))
  // A map that is a few metres off would put the quay on the road, so it is kept beside it.
  const beside = (p: THREE.Vector2) => {
    const { progress, away } = course.survey(p.x, p.y)
    const { left, right } = course.edges(progress)
    if (away > Math.max(left, right) + DRY) return p
    const c = course.at(progress)
    const side = (p.x - c.x) * -c.dz + (p.y - c.z) * c.dx < 0 ? -1 : 1
    const off = (side < 0 ? left : right) + DRY
    return away > off ? p : new THREE.Vector2(c.x - c.dz * side * off, c.z + c.dx * side * off)
  }
  for (const { pts, level } of water) {
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length]
      const whole = p.distanceTo(q)
      if (whole < 0.2) return
      const parts = Math.min(60, Math.max(1, Math.round(whole / 12)))
      for (let k = 0; k < parts; k++) {
        const [a, b] = [beside(p.clone().lerp(q, k / parts)), beside(p.clone().lerp(q, (k + 1) / parts))]
        const long = a.distanceTo(b)
        if (long < 0.05) continue
        const [s, t] = [course.survey(a.x, a.y), course.survey(b.x, b.y)]
        if (Math.min(s.away, t.away) > NEAR) continue
        // Where the road crosses the water, the wall ends on one side and goes on on the other.
        const across = [0.25, 0.5, 0.75].some((f) => {
          const { progress, away } = course.survey(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f)
          const { left, right } = course.edges(progress)
          return away < Math.min(left, right)
        })
        if (across) continue
        // Outlines all run the same way round, so the land is always on the same side.
        const [nx, nz] = [(b.y - a.y) / long, -(b.x - a.x) / long]
        const [y0, y1] = [s.y + 0.12, t.y + 0.12]
        out.kind = layerOf('concrete')
        out.quad([a.x, level - 2, a.y], [b.x, level - 2, b.y], [b.x, y1, b.y], [a.x, y0, a.y], stone, [0, 0, 3, 0, 3, 1, 0, 1])
        out.kind = layerOf('plain')
        out.quad([a.x, y0, a.y], [b.x, y1, b.y], [b.x + nx * 1.3, y1, b.y + nz * 1.3], [a.x + nx * 1.3, y0, a.y + nz * 1.3], edge)
      }
    })
  }
}

/** Yachts side by side with their sterns to the quay, and a few at anchor. Returns them for what they hide. */
export function addYachts(out: Builder, lamps: Builder, water: Lake[], course: Course, where: Moorings[], bright: number, night: boolean, stands: THREE.Vector2[][], seats?: Builder): Span[] {
  const hulls: Span[] = []
  const [next, party, kind] = [random(303), random(71), random(515)]
  const taken: { x: number; z: number; r: number }[] = []
  const boxed = (list: THREE.Vector2[][]) => list.map((pts) => ({ pts, box: new THREE.Box2().setFromPoints(pts) }))
  const [lakes, dry] = [boxed(water.map((w) => w.pts)), boxed(stands)]
  const within = (list: typeof lakes, x: number, z: number) => list.some(({ pts, box }) => x >= box.min.x && x <= box.max.x && z >= box.min.y && z <= box.max.y && inside(pts, x, z))
  const wet = (x: number, z: number) => within(lakes, x, z) && !within(dry, x, z)
  const far = new Map<THREE.Vector2, number>()
  const reach = (p: THREE.Vector2, q: THREE.Vector2) => {
    if (!far.has(p)) far.set(p, course.survey((p.x + q.x) / 2, (p.y + q.y) / 2).away)
    return far.get(p)!
  }
  const moor = (x: number, z: number, fx: number, fz: number, long: number, level: number, mixed = false): readonly Rail[] | null => {
    const clear = () => [0.15, 0.4, 0.7, 1, 1.25].every((f) => [-0.12, 0.12].every((s) => wet(x + fx * long * f - fz * long * s, z + fz * long * f + fx * long * s)))
    const middle = { x: x + fx * long * 0.5, z: z + fz * long * 0.5, r: long * 0.5 }
    if (taken.some((t) => {
      // Neighbours may lie side by side, but not on top of each other.
      const [dx, dz] = [middle.x - t.x, middle.z - t.z]
      const across = Math.abs(dx * -fz + dz * fx)
      const along = Math.abs(dx * fx + dz * fz)
      return across < (t.r + middle.r) * 0.25 + 0.6 && along < t.r + middle.r
    }) || !clear()) return null
    taken.push(middle)
    hulls.push({ a: new THREE.Vector2(x, z), b: new THREE.Vector2(x + fx * long, z + fz * long), wide: long * 0.22, low: level, high: level + long * 0.28 })
    const kit = new Kit(out, lamps, { x, y: level, z, fx: -fx, fz: -fz, w: 0, d: 0, h: 0 }, bright, night)
    if (mixed) return boat(kit, long, kind())
    yacht(kit, long)
    const [half, side] = [long * 0.21 * 0.36, long * 0.07 + 0.8]
    return [[half, long * 0.05, side], [half, long * 0.17, side + 2.1 + long * 0.01]]
  }
  for (const { from, to, away, long: [least, most], most: room = 90, guests = 0, mixed, dock } of where) {
    const full = taken.length + room
    if (dock) {
      const [x0, z0, x1, z1] = dock
      const long = Math.hypot(x1 - x0, z1 - z0)
      const [ux, uz] = [(x1 - x0) / long, (z1 - z0) / long]
      const level = water.find((w) => inside(w.pts, (x0 + x1) / 2, (z0 + z1) / 2))?.level
      if (level === undefined) continue
      new Kit(out, lamps, { x: (x0 + x1) / 2, y: level, z: (z0 + z1) / 2, fx: -uz, fz: ux, w: 0, d: 0, h: 0 }, bright, night).box(0, 0.35, 0, long, 0.35, 2.4, '#b8ae9c')
      for (const s of [-1, 1]) for (let m = 2; m < long; m += 1.5) {
        const size = least + (most - least) * next()
        const [fx, fz, x, z] = [-uz * s, ux * s, x0 + ux * m - uz * s * 2.2, z0 + uz * m + ux * s * 2.2]
        const rails = moor(x, z, fx, fz, size, level, true)
        if (!rails) continue
        m += size * 0.2
        if (seats && party() < guests) aboard(seats, x, z, fx, fz, level, rails, party)
      }
      continue
    }
    for (const { pts, level } of water) {
      pts.forEach((p, i) => {
        const q = pts[(i + 1) % pts.length]
        const long = p.distanceTo(q)
        const [fx, fz] = [-(q.y - p.y) / long, (q.x - p.x) / long]
        // No spot on it is nearer to the road than this.
        if (reach(p, q) - long / 2 > away) return
        for (let m = 3; m < long && taken.length < full; m += 2.5) {
          const [x, z] = [p.x + ((q.x - p.x) * m) / long, p.y + ((q.y - p.y) * m) / long]
          const s = course.survey(x, z)
          if (s.away > away || s.progress < from || s.progress > to) continue
          const size = least + (most - least) * next() ** 1.6
          const rails = moor(x + fx * 2.5, z + fz * 2.5, fx, fz, size, level, mixed)
          if (!rails) continue
          m += size * 0.2
          if (seats && party() < guests) aboard(seats, x + fx * 2.5, z + fz * 2.5, fx, fz, level, rails, party)
        }
      })
    }
  }
  return hulls
}

/** Guests along the rails at the stern of a yacht, two rows deep on a big one. */
function aboard(seats: Builder, x: number, z: number, fx: number, fz: number, level: number, rails: readonly Rail[], next: () => number) {
  const spot = (across: number, along: number, up: number): [number, number, number] => [x + fx * along + fz * across, level + up, z + fz * along - fx * across]
  for (const [half, along, up] of rails) {
    people(seats, spot(half, along, up), spot(-half, along, up), next())
    // Half as many stand behind them, as far as the deck goes on a boat of that width.
    if (half > 1.6) people(seats, spot(half * 0.75, along + 0.9, up), spot(-half * (0.1 + next() * 0.6), along + 0.9, up), next())
  }
}
