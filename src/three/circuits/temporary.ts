import * as THREE from 'three'
import type { Course } from '../../engine/course'
import { addDeck, addRow } from '../crowd'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import type { Point } from '../env-road'
import type { Slice } from '../env-stands'
import { adCell, type Layer, layerOf } from '../env-textures'
import { Kit, type P3 } from '../landmark-kit'
import type { Builder } from '../mesh'
import { random } from '../textures'
import type { Grandstand, Site } from './own'
import { mark, upright } from './parts'

/**
 * What goes up for a race week and comes down again: raked stands on scaffolding, long white tents
 * with glass fronts, screens in towers of steel, and people on the grass. Every circuit gives its
 * own sizes, colours and roofs.
 */

export type XZ = readonly [x: number, z: number]

export interface Roof {
  /** Where it begins and ends, from 0 at the front row to 1 at the back. */
  from: number
  to: number
  /** Metres from the back row to its underside, there and at its front edge above that. */
  up: number
  lift?: number
  thick?: number
  top: string
  /** Colour of its lining as people see it from below. */
  under: string
  edge: string
  /** Rows of posts, by the same measure, one to so many slices, or so many of them to a slice. */
  posts?: { at: number[]; every: number; between?: number; color: string; wide?: number; fork?: boolean }
}

export interface Tribune {
  run: Slice[]
  base: number
  /** Metres up to the first row, and from there to the last. */
  first: number
  rise: number
  pitch?: number
  /** Colour of the seats at `along` metres from its start, for a row from 0 at the front to 1 at the back. */
  seats: (along: number, row: number) => string
  /** How many of the seats are taken, from 0 to 1, everywhere or by place like their colours. */
  full: number | ((along: number, row: number) => number)
  /** Colours that a share of the people here wear, on top of what the whole circuit wears (`fans` in env-places.ts). */
  shirts?: string[]
  share?: number
  /** The foot of the front, the steps between the blocks, and the scaffolding that shows at the back and the ends. */
  skirt: string
  steps?: string
  back: string
  stairs?: number
  roof?: Roof
  bright: number
  next: () => number
}

/** Rows of seats on steps with stairs up through them, over open scaffolding, with people, and a roof on posts if it has one. */
export function tribune(out: Builder, crowd: Builder, { run, base, first, rise, pitch = 1.25, seats, full, shirts, share = 0.35, skirt, steps = '#b9bdc0', back, stairs = 3, roof, bright, next }: Tribune) {
  const c = (hex: string, by = 1) => new THREE.Color(hex).multiplyScalar(bright * by)
  const deep = run.reduce((m, s) => m + s.near.distanceTo(s.far), 0) / run.length
  const rows = Math.max(3, Math.round(deep / pitch))
  const at = (i: number, f: number, h: number): Point => {
    // A place may lie between two slices.
    const [j, g] = [Math.floor(i), i % 1]
    const { near, far } = run[j]
    const [x, y, z] = [near.x + (far.x - near.x) * f, base + h, near.y + (far.y - near.y) * f]
    if (g < 1e-6) return [x, y, z]
    const [p, , r] = at(j + 1, f, h)
    return [x + (p - x) * g, y, z + (r - z) * g]
  }
  const height = (f: number) => first + rise * (0.86 * f + 0.14 * f * f)
  const [front, rail, frame, inner, stair, hollow, fans] = [c(skirt), c('#c4c9cb'), c(back), c(back, 0.75), c(steps), c(steps, 0.45), shirts?.map((s) => new THREE.Color(s))]
  const paints = new Map<string, THREE.Color>()
  const seat = (hex: string) => paints.get(hex) ?? paints.set(hex, c(hex, 1.1)).get(hex)!
  const top = first + rise
  const beam = (a: Point, b: Point, wide = 0.1, color = frame) => out.quad([a[0], a[1] - wide / 2, a[2]], [b[0], b[1] - wide / 2, b[2]], [b[0], b[1] + wide / 2, b[2]], [a[0], a[1] + wide / 2, a[2]], color)
  let along = 0
  const ways = [0]
  for (let i = 0; i + 1 < run.length; i++) {
    const long = (run[i].near.distanceTo(run[i + 1].near) + run[i].far.distanceTo(run[i + 1].far)) / 2
    out.kind = layerOf('plain')
    out.quad(at(i, 0, -2), at(i + 1, 0, -2), at(i + 1, 0, first), at(i, 0, first), front)
    // A rail along the front row.
    out.quad(at(i, 0, first + 0.85), at(i + 1, 0, first + 0.85), at(i + 1, 0, first + 0.95), at(i, 0, first + 0.95), rail)
    if (i % stairs === 0) beam(at(i, 0, first + 1.2), at(i, 1, top + 1.2), 0.09, rail)
    // From behind one looks in among the scaffolding, up to the dark underside of the floor.
    beam(at(i, 0.3, height(0.3) - 0.35), at(i, 1, top - 0.35), 0.3, inner)
    const [a, b, e] = [at(i, 1, 0), at(i, 0, 0), at(i + 1, 1, 0)]
    // Turned half way, one slip shows from the back and from the side.
    const [ex, ez] = [((e[0] - a[0]) / long + (b[0] - a[0]) / deep) * 0.05, ((e[2] - a[2]) / long + (b[2] - a[2]) / deep) * 0.05]
    for (const [f, tall, n] of [[1, top + 1.1, 2], [0.7, height(0.7), 2], [0.4, height(0.4), 1]]) for (let k = 0; k < n; k++) {
      const [x, , z] = at(i + k / n, f, 0)
      out.quad([x - ex, base - 2, z - ez], [x + ex, base - 2, z + ez], [x + ex, base + tall, z + ez], [x - ex, base + tall, z - ez], f === 1 ? frame : inner)
    }
    for (let h = 2; h < top - 1; h += 3) beam(at(i, 1, h), at(i + 1, 1, h))
    for (const h of [top + 0.55, top + 1.05]) beam(at(i, 1, h), at(i + 1, 1, h), 0.08)
    beam(at(i, 0.7, height(0.7) * 0.55), at(i + 1, 0.7, height(0.7) * 0.55), 0.1, inner)
    beam(at(i, 1, i % 2 ? 0.2 : top - 0.6), at(i + 1, 1, i % 2 ? top - 0.6 : 0.2))
    beam(at(i, 1, height(0.4) * 0.6), at(i, 0.4, height(0.4) * 0.6), 0.1, inner)
    along += long
    ways.push(along)
  }
  const way = (i: number) => ways[Math.floor(i)] + (i % 1 ? (ways[Math.floor(i) + 1] - ways[Math.floor(i)]) * (i % 1) : 0)
  addDeck(out, crowd, {
    slices: run.length - 1, along: way, rows, step: deep / rows, stairs, stair, next,
    at: (i, d, h) => at(i, d / deep, first + h),
    rise: (r) => height(r / rows) - first,
    seat: (m, row) => seat(seats(m, row)),
    floor: hollow,
    people: (r, m) => ({ full: typeof full === 'number' ? full : full(m, r / (rows - 1)), ...(fans?.length && { fans: fans[Math.floor(next() * fans.length)], share }) }),
  })
  // The ends: the edge of the floor, a handrail, and the frames that carry it.
  out.kind = layerOf('plain')
  for (const i of [0, run.length - 1]) {
    for (const [f, g] of [[0, 0.5], [0.5, 1]]) out.quad(at(i, f, height(f) - 0.45), at(i, g, height(g) - 0.45), at(i, g, height(g) + 0.3), at(i, f, height(f) + 0.3), inner)
    for (const h of [0.75, 1.2]) beam(at(i, 0, first + h), at(i, 1, top + h), 0.08, rail)
    const bays = Math.max(3, Math.round(deep / 3))
    for (let k = 1; k <= bays; k++) {
      const f = k / bays
      out.quad(at(i, f - 0.05 / deep, -2), at(i, f + 0.05 / deep, -2), at(i, f + 0.05 / deep, height(f) + 1.2), at(i, f - 0.05 / deep, height(f) + 1.2), frame)
      const low = height(f - 1 / bays)
      if (low > 2) beam(at(i, f - 1 / bays, 0.2), at(i, f, Math.min(low, 6)))
    }
    for (let h = 2; h < top - 1; h += 2.6) beam(at(i, Math.min(1, Math.max(0, (h - first) / rise + 0.06)), h), at(i, 1, h))
  }
  if (!roof) return
  const { from, to, up, lift = 0, thick = 0.4, posts } = roof
  const under = (f: number) => top + up + lift * ((to - f) / (to - from))
  const [cover, edge, low] = [c(roof.top, 1.25), c(roof.edge), c(roof.under)]
  out.kind = layerOf('plain')
  for (let i = 0; i + 1 < run.length; i++) {
    const [a, b] = [under(from), under(to)]
    out.quad(at(i, from, a + thick), at(i + 1, from, a + thick), at(i + 1, to, b + thick), at(i, to, b + thick), cover)
    out.quad(at(i, from, a), at(i + 1, from, a), at(i + 1, to, b), at(i, to, b), low)
    out.quad(at(i, from, a - 0.12), at(i + 1, from, a - 0.12), at(i + 1, from, a + thick), at(i, from, a + thick), edge)
    out.quad(at(i, to, b), at(i + 1, to, b), at(i + 1, to, b + thick), at(i, to, b + thick), edge)
  }
  for (const i of [0, run.length - 1]) out.quad(at(i, from, under(from)), at(i, to, under(to)), at(i, to, under(to) + thick), at(i, from, under(from) + thick), edge)
  if (!posts) return
  const [steel, wide] = [c(posts.color), posts.wide ?? 0.24]
  const { between = 1 } = posts
  for (let n = 0; n <= (run.length - 1) * between; n += posts.every) {
    const [i, part] = [Math.floor(n / between), (n % between) / between]
    const j = Math.min(i + 1, run.length - 1)
    const [a, b] = j > i ? [run[i], run[j]] : [run[i - 1], run[i]]
    const long = a.near.distanceTo(b.near) || 1
    const [dx, dz] = [(b.near.x - a.near.x) / long, (b.near.y - a.near.y) / long]
    for (const f of posts.at) {
      const foot = height(Math.min(1, f))
      const [p0, p1] = [at(i, f, 0), at(j, f, 0)]
      const [x, z] = [p0[0] + (p1[0] - p0[0]) * part, p0[2] + (p1[2] - p0[2]) * part]
      // Two crossed slips do for a post this thin.
      const [y0, y1] = [base + foot - 0.5, base + under(f) + 0.1]
      for (const [ex, ez] of [[dx, dz], [-dz, dx]]) out.quad([x - (ex * wide) / 2, y0, z - (ez * wide) / 2], [x + (ex * wide) / 2, y0, z + (ez * wide) / 2], [x + (ex * wide) / 2, y1, z + (ez * wide) / 2], [x - (ex * wide) / 2, y1, z - (ez * wide) / 2], steel)
      // Arms that spread out under the roof.
      if (posts.fork && f === posts.at[0]) for (const s of [-1, 1]) {
        const low = base + under(f) - 2
        for (const [ex, ez, o] of [[dx, dz, 2], [-dz, dx, 2]]) {
          const p = (k: number, y: number, t: number): Point => [x + ex * k * s, y + t, z + ez * k * s]
          out.quad(p(0, low, -0.08), p(o, base + under(f), -0.08), p(o, base + under(f), 0.08), p(0, low, 0.08), steel)
        }
      }
    }
  }
}

export function block(course: Course, pts: THREE.Vector2[], h: number): Block {
  const low = pts.map((p) => course.survey(p.x, p.y))
  return { pts, h, base: Math.min(...low.map((s) => s.y)), away: low.map((s) => s.away), box: new THREE.Box2().setFromPoints(pts) }
}

/** The ground of something on a straight line: its corners, and the unit vectors along it and towards the road. */
export interface Plot {
  /** The middle of the front. */
  x: number
  z: number
  long: number
  ux: number
  uz: number
  fx: number
  fz: number
}

/** Metres that have to stay free between the edge of the road and anything solid. */
export const CLEAR = 5.5

/** Lays something `deep` metres deep along the line through its middle, with its front to the road and clear of it. */
export function plotOn(course: Course, from: XZ, to: XZ, deep: number, front?: XZ): Plot {
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]]
  const long = Math.hypot(dx, dz)
  const [ux, uz] = [dx / long, dz / long]
  const [mx, mz] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]
  const road = front ? { x: front[0], z: front[1] } : course.at(course.survey(mx, mz).progress)
  const s = (road.x - mx) * -uz + (road.z - mz) * ux > 0 ? 1 : -1
  const [fx, fz] = [-uz * s, ux * s]
  let [x, z] = [mx + (fx * deep) / 2, mz + (fz * deep) / 2]
  const tight = () => [-0.5, -0.25, 0, 0.25, 0.5].some((f) => [0, -deep].some((d) => {
    const p = course.survey(x + ux * long * f + fx * d, z + uz * long * f + fz * d)
    const e = course.edges(p.progress)
    return p.away < Math.max(e.left, e.right) + CLEAR
  }))
  for (let k = 0; k < 40 && tight(); k++) {
    x -= fx
    z -= fz
  }
  return { x, z, long, ux, uz, fx, fz }
}

export function sliced({ x, z, long, ux, uz, fx, fz }: Plot, deep: number, step = 9): Slice[] {
  const n = Math.max(1, Math.round(long / step))
  return Array.from({ length: n + 1 }, (_, i) => {
    const k = (i / n - 0.5) * long
    const near = new THREE.Vector2(x + ux * k, z + uz * k)
    return { near, far: new THREE.Vector2(near.x - fx * deep, near.y - fz * deep) }
  })
}

/** Slices that follow the road, their front row `off` metres from its middle. */
export function alongRoad(course: Course, from: number, to: number, side: -1 | 1, off: number, deep: number, step = 9): Slice[] {
  const n = Math.max(1, Math.round((((to - from) / 100) * course.length) / step))
  return Array.from({ length: n + 1 }, (_, i) => {
    const lap = (((from + ((to - from) * i) / n) / 100) % 1 + 1) % 1
    const [a, b] = [course.at(lap, off * side), course.at(lap, (off + deep) * side)]
    return { near: new THREE.Vector2(a.x, a.z), far: new THREE.Vector2(b.x, b.z) }
  })
}

export type Look = Omit<Tribune, 'run' | 'base' | 'bright' | 'next'>

export function seated(course: Course, run: Slice[], look: Look, seed: number): Grandstand {
  const pts = [...run.map((s) => s.near), ...run.map((s) => s.far).reverse()]
  const tall = look.first + look.rise
  const b = block(course, pts, tall + (look.roof ? look.roof.up + (look.roof.lift ?? 0) + 0.5 : 1))
  return { block: b, plan: { runs: [run], base: b.base, tall, roofed: !!look.roof, own: (out, crowd, bright) => tribune(out, crowd, { ...look, run, base: b.base, bright, next: random(seed) }) } }
}

export const outlineOf = ({ x, z, long, ux, uz, fx, fz }: Plot, deep: number, more = 0) =>
  [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([s, t]) => new THREE.Vector2(x + ux * s * (long / 2 + more) - fx * t * deep, z + uz * s * (long / 2 + more) - fz * t * deep))

/** A frame with x along the front of a plot and +z out of it, towards the road. */
export function kitOn(site: Site, p: Plot, deep: number, h = 8): Kit {
  const y = Math.min(...outlineOf(p, deep).map((q) => site.level(q.x, q.y)), site.level(p.x, p.z))
  // The kit's own x runs to the left of the way it faces.
  return new Kit(site.out, site.lamps, { x: p.x, y, z: p.z, fx: p.fx, fz: p.fz, w: p.long, d: deep, h }, site.bright, site.night)
}

export interface Tent {
  /** Floors, and metres to each. */
  floors: number
  tall?: number
  /** One long gable, one round vault, a row of gables across, or flat. */
  roof: 'gable' | 'vault' | 'row' | 'flat'
  cloth?: string
  wall?: string
  glass?: string
  band?: string
  /** A named board along the terraces. */
  ad?: number
}

/** A long white tent for guests: glass in front, terraces with a rail, and a bright roof of cloth in bays. */
export function tent(k: Kit, long: number, deep: number, { floors, tall = 3.4, roof, cloth = '#f4f4f1', wall = '#e3e4e2', glass = '#73838c', band = '#2a2350', ad }: Tent) {
  const h = floors * tall + 0.6
  const [l, r] = [-long / 2, long / 2]
  const set = floors > 1 ? 1.8 : 0.4
  k.prism([[l, -set], [r, -set], [r, -deep], [l, -deep]], 0, h, wall, 'plain', wall)
  for (let f = 0; f < floors; f++) {
    const y = 0.6 + f * tall
    k.quad([l + 0.3, y + 0.1, -set + 0.05], [r - 0.3, y + 0.1, -set + 0.05], [r - 0.3, y + tall - 0.5, -set + 0.05], [l + 0.3, y + tall - 0.5, -set + 0.05], glass, 'suite', [0, 0.02, Math.round(long / 12), 0.02, Math.round(long / 12), 0.48, 0, 0.48])
    if (set > 1) {
      k.box(0, y - 0.25, -set / 2, long, 0.25, set, '#c9cbca')
      if (ad === undefined) k.quad([l, y - 0.2, 0.02], [r, y - 0.2, 0.02], [r, y + 0.95, 0.02], [l, y + 0.95, 0.02], band)
      else strip(k, l, r, y - 0.2, 1.15, 0.02, ad)
      for (let i = 0; i <= Math.round(long / 6); i++) k.box(l + 0.1 + ((long - 0.2) * i) / Math.round(long / 6), y - 0.5, -0.12, 0.14, tall, 0.14, '#d8dad9')
    }
  }
  const over = 0.6
  const [z0, z1, mid] = [over, -deep - over, -deep / 2]
  const shade = new THREE.Color(cloth).multiplyScalar(0.9).getStyle()
  if (roof === 'flat') return void k.prism([[l - over, z0], [r + over, z0], [r + over, z1], [l - over, z1]], h, 0.6, cloth)
  if (roof === 'row') {
    const n = Math.max(1, Math.round(long / 10))
    for (let i = 0; i < n; i++) {
      const [a, b] = [l + (long * i) / n, l + (long * (i + 1)) / n]
      const m = (a + b) / 2
      k.quad([a, h, z0], [m, h + 2.4, z0], [m, h + 2.4, z1], [a, h, z1], cloth)
      k.quad([b, h, z0], [m, h + 2.4, z0], [m, h + 2.4, z1], [b, h, z1], shade)
      for (const z of [z0, z1]) k.triangle([a, h, z], [b, h, z], [m, h + 2.4, z], cloth)
    }
    return
  }
  const shape: [z: number, up: number][] = roof === 'gable' ? [[z0, 0], [mid, deep * 0.17 + 0.6], [z1, 0]] : [0, 0.17, 0.36, 0.64, 0.83, 1].map((f) => [z0 + (z1 - z0) * f, 0.2 + deep * 0.2 * Math.sin(f * Math.PI)])
  const n = Math.max(1, Math.round(long / 6))
  for (let i = 0; i < n; i++) {
    const [a, b] = [l + (long * i) / n, l + (long * (i + 1)) / n]
    for (let j = 0; j + 1 < shape.length; j++) {
      const [[p, u], [q, v]] = [shape[j], shape[j + 1]]
      k.quad([a, h + u, p], [b, h + u, p], [b, h + v, q], [a, h + v, q], i % 2 ? cloth : shade)
    }
  }
  k.quad([l, h - 0.5, z0], [r, h - 0.5, z0], [r, h + shape[0][1], z0], [l, h + shape[0][1], z0], cloth)
  k.quad([l, h - 0.5, z1], [r, h - 0.5, z1], [r, h + shape[0][1], z1], [l, h + shape[0][1], z1], cloth)
  for (const x of [l, r]) for (let j = 1; j + 1 < shape.length; j++) k.triangle([x, h, z0], [x, h + shape[j][1], shape[j][0]], [x, h + shape[j + 1][1], shape[j + 1][0]], cloth)
}

/** A strip of boards with one name, from x to x, facing the front. */
export function strip(k: Kit, from: number, to: number, y: number, h: number, z: number, ad: number) {
  const [layer, low] = adCell(ad)
  const names = Math.max(1, Math.round((to - from) / (h * 4.2)))
  k.quad([from, y, z], [to, y, z], [to, y + h, z], [from, y + h, z], '#ffffff', LAYER_NAMES[layer], [0, low, names, low, names, low + 0.496, 0, low + 0.496])
}
const LAYER_NAMES: Record<number, Layer> = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [layerOf(`ads${i}` as Layer), `ads${i}` as Layer]))

/** A big screen hung in a square frame of steelwork, facing a place by the road. Gives what it hides. */
export function screen(site: Site, x: number, z: number, look: number, wide = 8, high = 4.6): Span {
  const p = site.course.at((((look / 100) % 1) + 1) % 1)
  const long = Math.hypot(p.x - x, p.z - z) || 1
  const k = new Kit(site.out, site.lamps, { x, y: site.level(x, z), z, fx: (p.x - x) / long, fz: (p.z - z) / long, w: wide, d: 2, h: 11 }, site.bright, site.night)
  for (const s of [-1, 1]) k.box(s * (wide / 2 + 0.8), 0, 0, 1, high + 5.5, 1, '#eef0f0', 'truss')
  k.beam([-wide / 2 - 0.8, high + 5.1, 0], [wide / 2 + 0.8, high + 5.1, 0], 0.6, '#dfe2e3')
  k.box(0, 3.4, 0, wide + 0.5, high + 0.5, 0.5, '#16181b')
  k.quad([-wide / 2, 3.65, 0.3], [wide / 2, 3.65, 0.3], [wide / 2, 3.65 + high, 0.3], [-wide / 2, 3.65 + high, 0.3], '#ffffff', 'screen', [0, 0, 1, 0, 1, 1, 0, 1])
  return upright(k, wide + 2.6, high + 5.5)
}

/** People who stand and sit on the grass behind the fence, `off` metres from the middle of the road. */
export function onlookers(site: Site, from: number, to: number, side: -1 | 1, off: number, rows: number, seed: number, full = 0.7) {
  const { course } = site
  const next = random(seed)
  const n = Math.round((((to - from) / 100) * course.length) / 7)
  for (let i = 0; i < n; i++) for (let r = 0; r < rows; r++) {
    if (next() > full) continue
    const d = (off + r * 2.6 + (next() - 0.5) * 1.6) * side
    const [a, b] = [i, i + 1].map((k) => course.at((((from + ((to - from) * k) / n) / 100) % 1 + 1) % 1, d))
    if (!site.free(a.x, a.z) || !site.free(b.x, b.z)) continue
    const [y0, y1] = [site.level(a.x, a.z), site.level(b.x, b.z)]
    addRow(site.seats, [a.x, y0, a.z], [b.x, y1, b.z], [b.x, y1 + 1.75, b.z], [a.x, y0 + 1.75, a.z], 0, Math.hypot(a.x - b.x, a.z - b.z), Math.floor(next() * 4096), { full: 0.75 })
  }
}

export type { P3 }

/** A line of large letters painted on the ground, read by someone who looks along (fx, fz). */
export const onGround = (site: Site, text: string, x: number, z: number, tall: number, fx: number, fz: number, color: string) =>
  mark(site, text, tall, color, (u, v) => [x - fz * u + fx * v, z + fx * u + fz * v])

export interface Bridge {
  /** Height of the walk, and of its roof above that, with how far the roof curves up in the middle. */
  deck?: number
  roof?: number
  bow?: number
  color: string
  steel: string
  sides: string
  ad?: number
}

/** A bridge for people over the road, with stairs down on both sides, and where cameras have to look out for it. */
export function overpass(site: Site, lap: number, { deck = 5.9, roof = 2.6, bow = 0, color, steel, sides, ad }: Bridge): Span {
  const { course } = site
  const f = (((lap / 100) % 1) + 1) % 1
  const p = course.at(f)
  const { left, right } = course.edges(f)
  const [from, to] = [-left - 6.5, right + 6.5]
  const mid = course.at(f, (from + to) / 2)
  const w = to - from
  const k = new Kit(site.out, site.lamps, { x: mid.x, y: p.y, z: mid.z, fx: -p.dx, fz: -p.dz, w, d: 4, h: deck + roof + bow }, site.bright, site.night)
  k.box(0, deck - 0.5, 0, w, 0.5, 3.4, steel)
  for (const z of [-1.7, 1.7]) {
    k.quad(z > 0 ? [-w / 2, deck, z] : [w / 2, deck, z], z > 0 ? [w / 2, deck, z] : [-w / 2, deck, z], z > 0 ? [w / 2, deck + 1.2, z] : [-w / 2, deck + 1.2, z], z > 0 ? [-w / 2, deck + 1.2, z] : [w / 2, deck + 1.2, z], sides)
    k.quad(z < 0 ? [-w / 2, deck, z + 0.02] : [w / 2, deck, z - 0.02], z < 0 ? [w / 2, deck, z + 0.02] : [-w / 2, deck, z - 0.02], z < 0 ? [w / 2, deck + 1.2, z + 0.02] : [-w / 2, deck + 1.2, z - 0.02], z < 0 ? [-w / 2, deck + 1.2, z + 0.02] : [w / 2, deck + 1.2, z - 0.02], sides)
    const bays = Math.round(w / 3.2)
    for (let i = 0; i <= bays; i++) k.beam([(i / bays - 0.5) * w, deck, z], [(i / bays - 0.5) * w, deck + roof + bow * Math.sin((i / bays) * Math.PI), z], 0.14, steel)
  }
  const parts = bow ? 10 : 1
  for (let i = 0; i < parts; i++) {
    const [a, b] = [i, i + 1].map((j) => [(j / parts - 0.5) * (w + 1), deck + roof + bow * Math.sin((j / parts) * Math.PI)])
    k.quad([a[0], a[1], 2.1], [b[0], b[1], 2.1], [b[0], b[1], -2.1], [a[0], a[1], -2.1], color)
    k.quad([a[0], a[1] - 0.2, -2.1], [b[0], b[1] - 0.2, -2.1], [b[0], b[1] - 0.2, 2.1], [a[0], a[1] - 0.2, 2.1], color)
    for (const z of [-2.1, 2.1]) k.quad([a[0], a[1] - 0.3, z], [b[0], b[1] - 0.3, z], [b[0], b[1], z], [a[0], a[1], z], color)
  }
  if (ad !== undefined) for (const turn of [0, Math.PI]) strip(k.part(0, 0, 0, turn), -w / 2 + 2, w / 2 - 2, deck - 0.45, 1.5, 1.76, ad)
  for (const s of [-1, 1]) {
    for (const z of [-1.5, 1.5]) k.box(s * (w / 2 - 0.4), -1, z, 0.35, deck + 1, 0.35, steel)
    // Stairs run back beside the fence, away from the road.
    const x = s * (w / 2 + 1.4)
    k.box(x, deck - 0.5, 0, 2.8, 0.4, 3.4, steel)
    k.beam([x, deck - 0.2, -1.7], [x, 0, -10.5], 1.5, sides)
    for (const o of [-1.2, 1.2]) k.beam([x + o, deck + 0.9, -1.7], [x + o, 1.1, -10.5], 0.12, steel)
  }
  const [a, b] = [course.at(f, from - 2.8), course.at(f, to + 2.8)]
  return { a: new THREE.Vector2(a.x, a.z), b: new THREE.Vector2(b.x, b.z), wide: 4.4, low: p.y + deck - 0.6, high: p.y + deck + roof + bow + 0.2 }
}

/** A beam over the road with a name on both faces, `m` metres from the start line. The one with the lights has legs of its own. */
export function gantry(site: Site, m: number, ad: number, steel: string, legs = true): Span {
  const { course } = site
  const f = (((course.startLine() + m) / course.length) % 1 + 1) % 1
  const p = course.at(f)
  const { left, right } = course.edges(f)
  const off = legs ? 2.6 : 1.6
  const mid = course.at(f, (right - left) / 2)
  const w = left + right + off * 2
  const k = new Kit(site.out, site.lamps, { x: mid.x, y: p.y, z: mid.z, fx: -p.dx, fz: -p.dz, w, d: 1.4, h: 9 }, site.bright, site.night)
  if (legs) for (const s of [-1, 1]) k.box((s * w) / 2, -1, 0, 0.7, 7.8, 0.8, steel)
  k.box(0, 6.65, 0, w + 0.6, 1.4, 1.15, steel)
  for (const turn of [0, Math.PI]) strip(k.part(0, 0, 0, turn), -w / 2 - 0.3, w / 2 + 0.3, 6.65, 1.4, 0.6, ad)
  const [a, b] = [course.at(f, -left - off), course.at(f, right + off)]
  return { a: new THREE.Vector2(a.x, a.z), b: new THREE.Vector2(b.x, b.z), wide: 2, low: p.y + 6.4, high: p.y + 8.1 }
}

/** Lines painted on the road: from and to in percent, metres from its middle, and the lengths of dash and gap if it is broken. */
export function roadLine(site: Site, from: number, to: number, off: number, color: string, dash = 0, gap = 0, wide = 0.13) {
  const { course } = site
  const paint = new THREE.Color(color).multiplyScalar(site.bright)
  site.out.kind = layerOf('plain')
  const long = ((to - from) / 100) * course.length
  const step = dash ? dash + gap : 5
  for (let m = 0; m < long; m += step) {
    const [a, b] = [m, m + (dash || step)].map((d) => (((from / 100 + d / course.length) % 1) + 1) % 1)
    const four = [[a, off - wide / 2], [a, off + wide / 2], [b, off + wide / 2], [b, off - wide / 2]].map(([at, o]) => {
      const p = course.at(at, o)
      return [p.x, p.y + 0.04, p.z] as const
    })
    site.out.quad(four[0], four[1], four[2], four[3], paint)
  }
}

/** A chequered band across the road at the finish. */
export function chequers(site: Site) {
  const { course } = site
  const at = (((course.startLine() / course.length) % 1) + 1) % 1
  const { left, right } = course.edges(at)
  const n = Math.round((left + right) / 0.62)
  const [white, black] = ['#f2f2f0', '#141517'].map((c) => new THREE.Color(c).multiplyScalar(site.bright))
  site.out.kind = layerOf('plain')
  for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) {
    const [a, b] = [i, i + 1].map((k) => -left + ((left + right) * k) / n)
    const [u, v] = [r, r + 1].map((k) => at + (k * 0.45) / course.length)
    const [p, q, s, t] = [course.at(u, a), course.at(u, b), course.at(v, b), course.at(v, a)]
    site.out.quad([p.x, p.y + 0.09, p.z], [q.x, q.y + 0.09, q.z], [s.x, s.y + 0.09, s.z], [t.x, t.y + 0.09, t.z], (i + r) % 2 ? black : white)
  }
}
