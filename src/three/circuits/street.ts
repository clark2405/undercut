import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Point } from '../env-road'
import type { Slice } from '../env-stands'
import type { Species } from '../env-places'
import { layerOf } from '../env-textures'
import type { Span } from '../env-far'
import { Kit, type P3 } from '../landmark-kit'
import type { Builder } from '../mesh'
import { people } from '../people'
import { random } from '../textures'
import { type Flat, lettering } from './lettering'
import type { Band, Grandstand, Planted, Row, Site } from './own'
import { depthOf, terrace, type Tier, topOf } from './terrace'

/** What circuits on city streets share: stands on scaffolding, awnings, gantries and rows of trees. Laps are in percent, and left is -1. */

export const band = (side: -1 | 1, ...rows: Row[]): Band => ({ side, rows })

export const at = (course: Course, lap: number, off = 0) => course.at((((lap / 100) % 1) + 1) % 1, off)

/** A place beside the road, `away` metres from its edge. */
export function edge(course: Course, lap: number, side: -1 | 1, away: number) {
  const { left, right } = course.edges((((lap / 100) % 1) + 1) % 1)
  return at(course, lap, side * ((side < 0 ? left : right) + away))
}

export function block(course: Course, pts: THREE.Vector2[], h: number): Block {
  const low = pts.map((p) => course.survey(p.x, p.y))
  return { pts, h, base: Math.min(...low.map((s) => s.y)), away: low.map((s) => s.away), box: new THREE.Box2().setFromPoints(pts) }
}

/** A kit that stands at a place on the map and faces a way. Its x runs to the left of that way, seen from above with north up. */
export const kitAt = (site: Site, x: number, z: number, fx = 0, fz = 1, y = site.level(x, z), bright = site.bright, foot?: number) => {
  const long = Math.hypot(fx, fz) || 1
  return new Kit(site.out, site.lamps, { x, y, z, fx: fx / long, fz: fz / long, w: 1, d: 1, h: 1, foot }, bright, site.night)
}

/** A kit beside the road that faces it, `away` metres from its edge. */
export function facing(site: Site, lap: number, side: -1 | 1, away: number, bright = site.bright) {
  const p = edge(site.course, lap, side, away)
  return kitAt(site, p.x, p.z, p.dz * side, -p.dx * side, site.level(p.x, p.z), bright)
}

/** A corner of a circle's worth of seats, with neighbours that mostly agree. */
export const patches = (list: readonly string[], seed: number) => (along: number, row: number, tier: number) => {
  const patch = Math.floor(along / 9) * 7 + Math.floor(row * 2) * 131 + tier * 1031 + seed
  return list[Math.floor(random(patch)() * list.length)]
}

export interface Seats {
  /** From and to in percent of the lap, the side, and metres from the edge of the road to its front. */
  from: number
  to: number
  side: -1 | 1
  away: number
  tiers: Tier[]
  seats: readonly string[]
  /** How many are taken, from 0 to 1. */
  full?: number
  concrete?: string
  /** A roof on posts: how far it is above the back row, and its colour. */
  roof?: { up: number; color: string; edge?: string }
  /** The frame it stands on shows at the back. */
  scaffold?: boolean
  seed?: number
  step?: number
}

/** A stand beside the road that follows it. */
export function along(course: Course, s: Seats): Grandstand {
  const deep = depthOf(s.tiers)
  const long = ((s.to - s.from) / 100) * course.length
  const n = Math.max(2, Math.round(long / (s.step ?? 6)))
  const run = Array.from({ length: n + 1 }, (_, i): Slice => {
    const lap = s.from + ((s.to - s.from) * i) / n
    const [a, b] = [edge(course, lap, s.side, s.away), edge(course, lap, s.side, s.away + deep)]
    return { near: new THREE.Vector2(a.x, a.z), far: new THREE.Vector2(b.x, b.z) }
  })
  return grandstand(course, run, s)
}

/** The same on given slices, which run from the front row to the back row. */
export function grandstand(course: Course, run: Slice[], { tiers, seats, full = 0.8, concrete = '#a9acae', roof, scaffold = true, seed = 1 }: Omit<Seats, 'from' | 'to' | 'side' | 'away'>): Grandstand {
  const pts = [...run.map((s) => s.near), ...run.map((s) => s.far).reverse()]
  const tall = topOf(tiers)
  const b = block(course, pts, tall + (roof ? roof.up + 1 : 1.2))
  const own = (out: Builder, crowd: Builder, bright: number) => {
    terrace(out, crowd, { run, base: b.base, tiers, seats: patches(seats, seed), full, bright, next: random(seed), concrete, scaffold })
    const at = (i: number, f: number, h: number): Point => {
      const { near, far } = run[i]
      return [near.x + (far.x - near.x) * f, b.base + h, near.y + (far.y - near.y) * f]
    }
    const c = (hex: string, by = 1) => new THREE.Color(hex).multiplyScalar(bright * by)
    out.kind = layerOf('plain')
    const bar = (p: Point, q: Point, thick: number, color: THREE.Color) => post(out, p, q, thick, color)
    if (scaffold) {
      // Uprights, ledgers and a brace in every other bay.
      const steel = c('#aeb4b8')
      for (let i = 0; i < run.length; i += 1) {
        bar(at(i, 1.03, -1), at(i, 1.03, tall + 1.1), 0.12, steel)
        if (i + 1 === run.length) break
        for (let h = 2.2; h < tall; h += 2.2) bar(at(i, 1.03, h), at(i + 1, 1.03, h), 0.09, steel)
        if (i % 2 === 0) bar(at(i, 1.03, 0), at(i + 1, 1.03, tall), 0.09, steel)
      }
    }
    if (roof) {
      const [h, lid, rim] = [tall + roof.up, c(roof.color), c(roof.edge ?? roof.color)]
      for (let i = 0; i + 1 < run.length; i++) {
        // It rises towards the road, and hangs out over the first rows.
        const [p, q, r, s] = [at(i, 1.05, h - 0.4), at(i + 1, 1.05, h - 0.4), at(i + 1, -0.04, h + 0.9), at(i, -0.04, h + 0.9)]
        out.quad(p, q, r, s, lid)
        const down = (v: Point): Point => [v[0], v[1] - 0.55, v[2]]
        out.quad(down(s), down(r), down(q), down(p), c(roof.color, 0.75))
        out.quad(down(s), s, r, down(r), rim)
        out.quad(down(r), r, s, down(s), rim)
        out.quad(down(p), p, q, down(q), rim)
        out.quad(down(q), q, p, down(p), rim)
        if (i % 2 === 0) bar(at(i, 0.98, tall), at(i, 0.98, h - 0.5), 0.22, c('#d7dadc'))
      }
      for (const i of [0, run.length - 1]) out.quad(at(i, 1.05, h - 0.95), at(i, 1.05, h - 0.4), at(i, -0.04, h + 0.9), at(i, -0.04, h + 0.35), rim)
    }
  }
  return { block: b, plan: { runs: [run], base: b.base, tall, roofed: !!roof, own } }
}

/** A square bar between two places on the map. */
export function post(out: Builder, a: Point, b: Point, thick: number, color: THREE.Color) {
  const way = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
  const side = new THREE.Vector3(0, 1, 0).cross(way)
  if (side.length() < 1e-3 * way.length()) side.set(1, 0, 0)
  side.setLength(thick / 2)
  const up = way.clone().cross(side).setLength(thick / 2)
  const p = (o: Point, s: number, t: number): Point => [o[0] + side.x * s + up.x * t, o[1] + side.y * s + up.y * t, o[2] + side.z * s + up.z * t]
  // Three sides are enough for something this thin.
  const ring = [[-1, -1], [1, -1], [0, 1]]
  ring.forEach(([s, t], i) => {
    const [q, r] = ring[(i + 1) % 3]
    out.quad(p(a, s, t), p(a, q, r), p(b, q, r), p(b, s, t), color)
  })
}

/** Words made of strokes, in the plane of a kit's front. */
export function write(site: Site, text: string, tall: number, color: string, place: (across: number, up: number) => P3) {
  const { shapes, wide } = lettering(text, tall)
  const paint = new THREE.Color(color).multiplyScalar(site.bright)
  site.out.kind = 0
  const p = ([u, v]: Flat) => place(u - wide / 2, v)
  for (const [a, b, c, d] of shapes) site.out.quad(p(a), p(b), p(c), p(d), paint)
}

/** Words on something a kit has built: their middle at x, their foot at y, on a wall at depth z. */
export const sign = (site: Site, k: Kit, text: string, tall: number, color: string, x: number, y: number, z: number) => write(site, text, tall, color, (u, v) => k.at([x + u, y + v, z]))

/** An iron or steel bridge over the road with a board along both sides, and where cameras have to look past it. */
export function gantry(site: Site, lap: number, { reach = [3, 3], low = 6.2, high = 2.4, deep = 2.4, color = '#8e949a', board = '#f2c200', text = '', ink = '#15171a', truss = false }: {
  reach?: [left: number, right: number]; low?: number; high?: number; deep?: number; color?: string; board?: string; text?: string; ink?: string; truss?: boolean
} = {}): Span {
  const { left, right } = site.course.edges((((lap / 100) % 1) + 1) % 1)
  const p = at(site.course, lap)
  const k = new Kit(site.out, site.lamps, { x: p.x, y: p.y, z: p.z, fx: -p.dx, fz: -p.dz, w: 1, d: 1, h: 1 }, site.bright, site.night)
  const [a, b] = [-left - reach[0], right + reach[1]]
  const wide = b - a
  for (const x of [a, b]) for (const z of [-deep / 2 + 0.2, deep / 2 - 0.2]) k.box(x, 0, z, 0.35, low + high, 0.35, color)
  // An open frame: two beams along it, bars across and from corner to corner, below and on top.
  const bays = Math.max(3, Math.round(wide / 2.6))
  for (const y of [low + 0.12, low + high - 0.06]) {
    for (const z of [-deep / 2, deep / 2]) k.box((a + b) / 2, y - 0.12, z, wide, 0.24, 0.24, color)
    for (let i = 0; i <= bays; i++) {
      const [u, v] = [a + (wide * i) / bays, a + (wide * Math.min(bays, i + 1)) / bays]
      k.quad([u - 0.07, y, -deep / 2], [u + 0.07, y, -deep / 2], [u + 0.07, y, deep / 2], [u - 0.07, y, deep / 2], color)
      if (i < bays) k.quad([u - 0.05, y, -deep / 2], [u + 0.05, y, -deep / 2], [v + 0.05, y, deep / 2], [v - 0.05, y, deep / 2], color)
    }
  }
  // A grating to walk on, half as wide as the frame.
  k.quad([a, low + 0.26, deep * 0.24], [b, low + 0.26, deep * 0.24], [b, low + 0.26, -deep * 0.24], [a, low + 0.26, -deep * 0.24], '#c9cdcf')
  if (truss) {
    const n = Math.max(3, Math.round(wide / 2.4))
    for (const z of [-deep / 2, deep / 2]) {
      k.beam([a, low + high, z], [b, low + high, z], 0.22, color)
      for (let i = 0; i < n; i++) {
        const [u, v] = [a + (wide * i) / n, a + (wide * (i + 1)) / n]
        k.beam([u, low, z], [v, low + high, z], 0.12, color)
        k.beam([v, low, z], [v, low + high, z], 0.12, color)
      }
    }
  }
  for (const s of [-1, 1]) {
    const z = s * (deep / 2 + 0.12)
    k.box((a + b) / 2, low + 0.1, z, wide * (truss ? 0.72 : 1), high * (truss ? 0.6 : 0.95), 0.12, board)
    if (text) write(site, text, high * 0.4, ink, (u, v) => k.at([(a + b) / 2 + u * s, low + high * (truss ? 0.18 : 0.28) + v, z + s * 0.08]))
  }
  const [q, r] = [k.at([a, 0, 0]), k.at([b, 0, 0])]
  return { a: new THREE.Vector2(q[0], q[2]), b: new THREE.Vector2(r[0], r[2]), wide: deep + 0.4, low: p.y + low, high: p.y + low + high }
}

/** Sloping awnings over the balconies of a house, on the walls that see the road, one in so many bays. */
export function awnings(site: Site, b: Block, { floors, from = 4.5, storey = 3.1, bay = 3.8, out = 1.5, colors, share = 0.7, crowd = 0, seed = 7 }: {
  floors: number; from?: number; storey?: number; bay?: number; out?: number; colors: readonly string[]; share?: number; crowd?: number; seed?: number
}, level: number) {
  const next = random(seed)
  const paints = colors.map((hex) => new THREE.Color(hex).multiplyScalar(site.bright * 1.1))
  const pts = THREE.ShapeUtils.isClockWise(b.pts) ? [...b.pts].reverse() : b.pts
  site.out.kind = 0
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length]
    const long = p.distanceTo(q)
    if (long < bay) return
    const [ux, uz] = [(q.x - p.x) / long, (q.y - p.y) / long]
    const [nx, nz] = [uz, -ux]
    const s = site.course.survey((p.x + q.x) / 2, (p.y + q.y) / 2)
    const c = site.course.at(s.progress)
    if ((c.x - p.x) * nx + (c.z - p.y) * nz < 0) return
    const n = Math.floor(long / bay)
    // A house on a lower street has nothing on the wall right beside the upper road, or it would reach over the barrier.
    const shut = Array.from({ length: n }, (_, k) => {
      const m = ((k + 0.5) * long) / n
      const t = site.course.survey(p.x + ux * m, p.y + uz * m)
      return level < t.y - 5 && t.away < 11
    })
    for (let f = 0; f < floors; f++) for (let k = 0; k < n; k++) {
      if (shut[k]) continue
      const spot = (m: number, d: number, y: number): Point => [p.x + ux * m + nx * d, y, p.y + uz * m + nz * d]
      if (next() < crowd) people(site.seats, spot((k * long) / n + 0.2, 0.75, level + from + f * storey), spot(((k + 1) * long) / n - 0.2, 0.75, level + from + f * storey), next())
      if (next() > share) continue
      const paint = paints[Math.floor(next() * paints.length)]
      const [m0, m1] = [((k + 0.08) * long) / n, ((k + 0.92) * long) / n]
      const [hi, lo] = [level + from + f * storey + storey - 0.35, level + from + f * storey + storey - 1.25]
      const v = (m: number, d: number, y: number): Point => [p.x + ux * m + nx * d, y, p.y + uz * m + nz * d]
      site.out.quad(v(m0, 0.1, hi), v(m1, 0.1, hi), v(m1, out, lo), v(m0, out, lo), paint)
      site.out.quad(v(m0, out, lo), v(m1, out, lo), v(m1, out, lo - 0.3), v(m0, out, lo - 0.3), paint)
      site.out.quad(v(m1, out - 0.02, lo), v(m0, out - 0.02, lo), v(m0, 0.12, hi - 0.06), v(m1, 0.12, hi - 0.06), paint)
    }
  })
}

/** Metres from the edge of the road that are always behind its barrier. */
const BEHIND = 3.8

/** A row of people behind the barrier, with gaps: `share` is how much of it is taken. */
export function onlookers(site: Site, from: number, to: number, side: -1 | 1, away: number, share = 0.7, up = 0, seed = 3, color?: string) {
  const next = random(seed + Math.round(from * 7))
  const step = (4 / site.course.length) * 100
  for (let lap = from; lap < to; lap += step) {
    if (next() > share) continue
    // The barrier stands up to 3.4 m from the edge of the road where there is a kerb.
    const off = Math.max(away, BEHIND)
    const [p, q] = [edge(site.course, lap, side, off), edge(site.course, lap + step, side, off)]
    if (!site.free(p.x, p.z) || !site.free(q.x, q.z)) continue
    const [a, b]: Point[] = [[p.x, site.level(p.x, p.z) + up, p.z], [q.x, site.level(q.x, q.z) + up, q.z]]
    people(site.seats, side < 0 ? a : b, side < 0 ? b : a, next(), color)
  }
}

/** Trees beside the road, `gap` metres apart and `off` metres from its edge. */
export function row(course: Course, from: number, to: number, side: -1 | 1, off: number, gap: number, kind: Species, size = 0.6, seed = 3): Planted[] {
  const next = random(seed + Math.round(from * 10))
  const out: Planted[] = []
  for (let lap = from; lap < to; lap += (gap / course.length) * 100) {
    const p = edge(course, lap, side, off + next() * 0.8)
    out.push([p.x, p.z, size * (0.85 + next() * 0.3), kind])
  }
  return out
}

/** Trees spread over an oblong piece of land. */
export function grove(x: number, z: number, w: number, d: number, n: number, kinds: readonly Species[], size = 0.55, turn = 0): Planted[] {
  const next = random(Math.abs(Math.round(x * 3 + z * 7)) + n)
  return Array.from({ length: n }, () => {
    const [u, v] = [(next() - 0.5) * w, (next() - 0.5) * d]
    return [x + Math.cos(turn) * u - Math.sin(turn) * v, z + Math.sin(turn) * u + Math.cos(turn) * v, size * (0.75 + next() * 0.5), kinds[Math.floor(next() * kinds.length)]] as Planted
  })
}

/** Trees along a line on the map. */
export function lined(gap: number, size: number, kind: Species, ...path: number[]): Planted[] {
  const next = random(Math.abs(Math.round(path[0] + path[1])) + 5)
  const out: Planted[] = []
  for (let i = 2; i < path.length; i += 2) {
    const [x0, z0, x1, z1] = [path[i - 2], path[i - 1], path[i], path[i + 1]]
    const long = Math.hypot(x1 - x0, z1 - z0)
    for (let m = i > 2 ? gap : 0; m <= long; m += gap) out.push([x0 + ((x1 - x0) * m) / long + next() - 0.5, z0 + ((z1 - z0) * m) / long + next() - 0.5, size * (0.88 + next() * 0.24), kind])
  }
  return out
}
