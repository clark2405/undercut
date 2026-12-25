import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import type { Slice } from '../env-stands'
import { CROWD } from '../env-textures'
import { Kit, type P3, rect } from '../landmark-kit'
import { random } from '../textures'
import type { Row, Site } from './own'
import { FLOOR, frameAt, type PitTools } from '../pit-building'
import { at, block, frame, kitAt, type Pair, write } from './parts'

/** What race weekends put up: canopies over stands, hospitality, bridges, parked cars, boats. */

/** Metres from the middle of the road at a lap, read off rows of [lap, metres]. Nothing outside them. */
export function reach(rows: readonly (readonly [lap: number, off: number])[], lap: number): number | undefined {
  for (let i = 0; i + 1 < rows.length; i++) {
    const [[a, p], [b, q]] = [rows[i], rows[i + 1]]
    if (lap >= a && lap <= b) return p + ((q - p) * (lap - a)) / (b - a || 1)
  }
}

/** The far edges of beds beside the road, as places for a wall just behind them. */
export const behind = (beds: readonly { side: -1 | 1; rows: readonly Row[] }[], more = 0.6) => (lap: number, side: -1 | 1): number | undefined => {
  let far: number | undefined
  for (const b of beds) {
    if (b.side !== side) continue
    const off = reach(b.rows.map(([l, , f]) => [l, f] as const), lap)
    if (off !== undefined) far = Math.max(far ?? 0, off + more)
  }
  return far
}

export interface Canopy {
  /** Height of its front and back edges above the front row, and how far along the depth of the stand they are. */
  front: number
  back: number
  from?: number
  to?: number
  color: string
  under?: string
  fascia?: string
  post?: string
  /** Slices between posts, and whether they stand in front of the seats as well as behind. */
  every?: number
  both?: boolean
  /** Metres the roof bulges between two posts, as fabric does. */
  bulge?: number
}

/** How bright to paint what is seen from below. Only light off green ground gets there, so colours need to be strong and a little purple. */
export const below = (site: Site) => site.bright * 9.5

/** A roof over a stand that follows its bends. */
export function canopy(site: Site, run: readonly Slice[], c: Canopy, base = low(site, run)): Span[] {
  const { front, back, from = -0.06, to = 1.04, color, under = '#cbb6f2', fascia = color, post = '#9ba1a5', every = 3, both, bulge = 0 } = c
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  const shade = kitAt(site, 0, 0, 0, 1, below(site), 0)
  const p = (i: number, f: number, up = 0): P3 => {
    const { near, far } = run[i]
    return [near.x + (far.x - near.x) * f, base + front + ((back - front) * (f - from)) / (to - from) + up, near.y + (far.y - near.y) * f]
  }
  const mid = (from + to) / 2
  const puff = (i: number) => (bulge ? bulge * Math.sin((((i % every) + 0.0) / every) * Math.PI) : 0)
  for (let i = 0; i + 1 < run.length; i++) {
    const [a, b] = [puff(i), puff(i + 1) || (bulge && (i + 1) % every ? bulge : 0)]
    k.quad(p(i, from), p(i + 1, from), p(i + 1, mid, b + bulge * 0.5), p(i, mid, a + bulge * 0.5), color)
    k.quad(p(i, mid, a + bulge * 0.5), p(i + 1, mid, b + bulge * 0.5), p(i + 1, to), p(i, to), color)
    shade.quad(p(i, from, -0.5), p(i + 1, from, -0.5), p(i + 1, to, -0.5), p(i, to, -0.5), under)
    k.quad(p(i, from, -0.6), p(i + 1, from, -0.6), p(i + 1, from, 0.05), p(i, from, 0.05), fascia)
    k.quad(p(i, to, -0.6), p(i + 1, to, -0.6), p(i + 1, to, 0.05), p(i, to, 0.05), fascia)
  }
  const foot = ([x, y, z]: P3): P3 => [x, Math.min(y, site.level(x, z)) - 1, z]
  for (let i = 0; i < run.length; i += every) {
    const [a, b] = [p(i, Math.min(1.02, to), -0.4), p(i, 0.02, -0.4)]
    k.beam(foot(a), a, 0.36, post)
    if (both) k.beam(foot(b), b, 0.3, post)
    k.beam([a[0], a[1] - 3, a[2]], p(i, 0.62, -0.5), 0.2, post)
    k.beam(p(i, from, -0.4), p(i, to, -0.4), 0.3, post)
  }
  for (const i of [0, run.length - 1]) k.quad(p(i, from, -0.6), p(i, to, -0.6), p(i, to, 0.05), p(i, from, 0.05), fascia)
  const step = 6
  const spans: Span[] = []
  for (let i = 0; i + 1 < run.length; i += step) {
    const [a, b] = [run[i], run[Math.min(i + step, run.length - 1)]]
    const [m, n] = [a.near.clone().lerp(a.far, mid), b.near.clone().lerp(b.far, mid)]
    spans.push({ a: m, b: n, wide: a.near.distanceTo(a.far) * (to - from), low: base + Math.min(front, back) - 0.8, high: base + Math.max(front, back) + 0.6 })
  }
  return spans
}

/** The height of the land along the front row of a stand. */
export const low = (site: Site, run: readonly Slice[]) => run.reduce((sum, s) => sum + site.course.survey(s.near.x, s.near.y).y, 0) / run.length

/** People in a row along a line, seen from both sides. Heads are 1.2 m over the floor they sit or stand on. */
export function people(site: Site, a: P3, b: P3, seed: number, tall = CROWD.tall) {
  const next = random(seed)
  const row = Math.floor(next() * CROWD.rows)
  const u = next()
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]) / CROWD.metres
  const [v0, v1] = [1 - (row + 1) / CROWD.rows, 1 - row / CROWD.rows - 0.004]
  site.seats.quad(a, b, [b[0], b[1] + tall, b[2]], [a[0], a[1] + tall, a[2]], WHITE, [u, v0, u + long, v0, u + long, v1, u, v1])
}
const WHITE = new THREE.Color('#ffffff')

export interface Suite {
  floors: number
  roof?: string
  wall?: string
  glass?: string
  trim?: string
  /** Metres the roof rises to its middle, and height of a floor. */
  rise?: number
  storey?: number
  /** No people on the balconies. */
  empty?: boolean
  legs?: number
}

/** A temporary hospitality building: open balconies in front of glass, under a white roof. The kit's front looks at the track. */
export function suite(site: Site, k: Kit, w: number, d: number, { floors, roof = '#f1f2f0', wall = '#e4e6e5', glass = '#39474e', trim = '#eceeed', rise = 1.4, storey = 3.7, empty, legs = 0 }: Suite, seed = 1) {
  const porch = Math.min(4, d * 0.3)
  if (legs) {
    k.box(0, 0, 0, w, legs, d - 1, '#23282c', 'truss')
  }
  for (let f = 0; f < floors; f++) {
    const y = legs + f * storey
    k.box(0, y + 0.02, -porch / 2, w - 0.5, storey - 0.4, d - porch, glass, 'suite')
    k.box(0, y + storey - 0.4, 0, w, 0.45, d, trim)
    if (f || legs) {
      k.quad([-w / 2, y, d / 2], [w / 2, y, d / 2], [w / 2, y + 0.95, d / 2], [-w / 2, y + 0.95, d / 2], f % 2 ? wall : '#59646a')
    }
    if (!empty) people(site, k.at([-w / 2 + 0.6, y + 0.35, d / 2 - 0.7]), k.at([w / 2 - 0.6, y + 0.35, d / 2 - 0.7]), seed * 7 + f)
    if (!empty) people(site, k.at([-w / 2 + 0.6, y + 0.45, d / 2 - 2.2]), k.at([w / 2 - 0.6, y + 0.45, d / 2 - 2.2]), seed * 11 + f)
  }
  const top = legs + floors * storey
  const n = Math.max(2, Math.round(w / 9))
  for (let i = 0; i <= n; i++) k.box(-w / 2 + (w * i) / n, 0, d / 2 - 0.1, 0.22, top, 0.22, trim)
  // A shallow roof, higher in the middle.
  k.box(0, top, 0, w + 1, 0.4, d + 1.4, roof)
  k.roof(0, top + 0.4, 0, w + 1, rise, d + 1.4, roof)
}

/** Closed marquees side by side, with the ridge of each across the row or along it. */
export function hall(k: Kit, w: number, d: number, tall = 4, rise = 2.4, wall = '#ecedeb', roof = '#f4f5f3') {
  k.box(0, 0, 0, w, tall, d, wall)
  for (const s of [-1, 1]) k.triangle([(s * w) / 2, tall, -d / 2], [(s * w) / 2, tall, d / 2], [(s * w) / 2, tall + rise, 0], wall)
  k.roof(0, tall, 0, w + 0.4, rise, d + 0.6, roof)
}

const CARS = ['#e9eaea', '#d4d7d9', '#9ea4a8', '#3b3f44', '#1f2226', '#7d2a2a', '#2f4a6e', '#c9c2b2', '#f1f1ef']

/** Rows of parked cars on a rectangle: its middle, the way of the rows, and its size. */
export function parked(site: Site, x: number, z: number, turn: number, w: number, d: number, full: number, seed: number) {
  const next = random(seed)
  const a = THREE.MathUtils.degToRad(turn)
  const k = kitAt(site, x, z, Math.sin(a), Math.cos(a))
  let row = 0
  for (let v = -d / 2 + 2.6; v < d / 2 - 2; v += row++ % 2 ? 11.4 : 5.2) {
    for (let u = -w / 2 + 1.4; u < w / 2 - 1; u += 2.75) {
      if (next() > full) continue
      const [px, , pz] = k.at([u, 0, v])
      if (!site.free(px, pz)) continue
      const paint = CARS[Math.floor(next() * CARS.length)]
      const y = site.level(px, pz) - k.s.y
      k.box(u, y + 0.25, v, 1.8, 0.75, 4.4, paint)
      k.prism(rect(u, v - 0.2, 1.66, 2.6), y + 1, 0.55, '#20272c', 'plain', paint, rect(u, v - 0.3, 1.4, 1.6))
    }
  }
}

/** A motor yacht on dry land or water: white hull, dark windows, bow towards +z. */
export function yacht(k: Kit, long: number, hull = '#f4f5f4', glass = '#232b31') {
  const w = long * 0.27
  const deck = (s: number, tip = long / 2): [number, number][] => [[-w * s * 0.42, -long / 2], [w * s * 0.42, -long / 2], [w * s * 0.5, 0], [w * s * 0.36, long * 0.28], [0, tip], [-w * s * 0.36, long * 0.28], [-w * s * 0.5, 0]]
  const h = 0.8 + long * 0.055
  k.prism(deck(0.78, long * 0.42), 0.02, h, hull, 'plain', hull, deck(1))
  k.prism([[-w * 0.36, -long * 0.3], [w * 0.36, -long * 0.3], [w * 0.36, long * 0.12], [w * 0.12, long * 0.3], [-w * 0.12, long * 0.3], [-w * 0.36, long * 0.12]], h, long * 0.03, hull, 'plain', hull)
  k.prism([[-w * 0.35, -long * 0.29], [w * 0.35, -long * 0.29], [w * 0.35, long * 0.12], [w * 0.11, long * 0.28], [-w * 0.11, long * 0.28], [-w * 0.35, long * 0.12]], h + long * 0.03, long * 0.03, glass, 'plain', '#fbfbf9')
  k.prism(rect(0, -long * 0.1, w * 0.62, long * 0.3), h + long * 0.06, long * 0.022, hull, 'plain', hull)
  k.prism(rect(0, -long * 0.1, w * 0.6, long * 0.29), h + long * 0.082, long * 0.033, glass, 'plain', '#fbfbf9', rect(0, -long * 0.13, w * 0.58, long * 0.22))
  k.box(0, h + long * 0.115, -long * 0.12, w * 0.5, 0.12, long * 0.2, '#fbfbf9')
}

/** A covered footbridge for the race: a long box with a name on it over the road, and stairs down at both ends. */
export function crossing(site: Site, lap: number, { text = '', color, ink = '#ffffff', roof = '#f3f4f2', out = 6, low: clear = 5.8, tall = 3.1, wide = 4.4 }: { text?: string; color: string; ink?: string; roof?: string; out?: number | readonly [left: number, right: number]; low?: number; tall?: number; wide?: number }): Span {
  const { left, right } = site.course.edges((((lap / 100) % 1) + 1) % 1)
  const [ol, or] = typeof out === 'number' ? [out, out] : out
  const k = frame(site, lap)
  const [a, b] = [-left - ol, right + or]
  const mid = (a + b) / 2
  k.box(mid, clear, 0, b - a, 0.4, wide, '#8d9296')
  k.box(mid, clear + 0.4, 0, b - a, tall - 0.8, wide - 0.2, color)
  k.box(mid, clear + tall - 0.4, 0, b - a + 0.8, 0.45, wide + 0.6, roof)
  for (const [x, s] of [[a, -1], [b, 1]] as const) {
    for (const z of [-wide / 2, wide / 2]) k.box(x - s * 0.8, 0, z, 0.35, clear, 0.35, '#8d9296')
    k.box(x + s * 1.4, 0, 0, 3, clear + tall - 0.8, wide, '#c9cdcf', 'truss')
    // Stairs run away along the road.
    k.quad([x + s * 0.4, clear, wide / 2], [x + s * 2.6, clear, wide / 2], [x + s * 2.6, 0, wide / 2 + 9], [x + s * 0.4, 0, wide / 2 + 9], '#a9adb0')
  }
  if (text) {
    const size = Math.min(tall * 0.48, 1.6)
    for (const s of [-1, 1]) write(site, text, size, ink, (u, v) => k.at([(-left + right) / 2 + u * s, clear + 0.4 + (tall - 0.8 - size) / 2 + v, s * (wide / 2 - 0.06)]))
  }
  const [p, q] = [k.at([a - 3, 0, 0]), k.at([b + 3, 0, 0])]
  return { a: new THREE.Vector2(p[0], p[2]), b: new THREE.Vector2(q[0], q[2]), wide: wide + 1, low: p[1] + clear - 0.1, high: p[1] + clear + tall + 0.2 }
}

/** A big screen on a scaffold, looking along the kit's front. */
export function screen(k: Kit, wide = 9, tall = 5.2, foot = 4.5, frameColor = '#1a1c1f') {
  for (const x of [-wide * 0.36, wide * 0.36]) k.box(x, 0, -0.6, 0.8, foot + tall * 0.8, 0.8, '#8f959a', 'truss')
  k.box(0, foot, 0, wide + 0.6, tall + 0.6, 0.7, frameColor)
  k.quad([-wide / 2, foot + 0.3, 0.4], [wide / 2, foot + 0.3, 0.4], [wide / 2, foot + 0.3 + tall, 0.4], [-wide / 2, foot + 0.3 + tall, 0.4], '#ffffff', 'screen', [0, 0, 1, 0, 1, 1, 0, 1])
}

/** A kit at a place that looks towards another. */
export function facing(site: Site, x: number, z: number, tx: number, tz: number, bright = site.bright, y = site.level(x, z)) {
  const long = Math.hypot(tx - x, tz - z) || 1
  return kitAt(site, x, z, (tx - x) / long, (tz - z) / long, bright, y)
}

/** A kit beside the road that looks at it. */
export const beside1 = (site: Site, lap: number, off: number, bright = site.bright) => {
  const [p, c] = [at(site.course, lap, off), at(site.course, lap, 0)]
  return facing(site, p.x, p.z, c.x, c.z, bright)
}

/** A rectangle on the ground as something solid: its middle, the way its front looks, its size. */
export function solid(course: Course, x: number, z: number, fx: number, fz: number, w: number, d: number, h: number): Block {
  const p = (u: number, v: number) => new THREE.Vector2(x + (fz * u * w) / 2 + (fx * v * d) / 2, z - (fx * u * w) / 2 + (fz * v * d) / 2)
  return block(course, [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)], h)
}

/** Places on a loose grid over a rectangle, for trees in streets and gardens. */
export function sown(x0: number, z0: number, x1: number, z1: number, count: number, seed: number, keep: (x: number, z: number) => boolean = () => true): Pair[] {
  const next = random(seed)
  const out: Pair[] = []
  for (let i = 0; i < count * 3 && out.length < count; i++) {
    const [x, z] = [x0 + next() * (x1 - x0), z0 + next() * (z1 - z0)]
    if (keep(x, z)) out.push([x, z])
  }
  return out
}

/** A far row of towers on the horizon, flat and pale with distance: bearing from the middle in degrees, how wide, how many. */
export function towers(site: Site, mx: number, mz: number, bearing: number, spread: number, away: number, high: number, count: number, color: string, seed: number, bright = site.bright) {
  const next = random(seed)
  for (let i = 0; i < count; i++) {
    // Tallest near the middle of the group.
    const g = (next() + next() + next()) / 1.5 - 1
    const a = THREE.MathUtils.degToRad(bearing + (g * spread) / 2)
    const r = away * (0.94 + next() * 0.12)
    const [x, z] = [mx + Math.sin(a) * r, mz - Math.cos(a) * r]
    const k = kitAt(site, x, z, -Math.sin(a), Math.cos(a), bright)
    const h = high * (0.35 + next() * 0.65) * (1 - 0.6 * Math.abs(g))
    k.box(0, 0, 0, high * (0.16 + next() * 0.22), h, high * 0.2, color)
  }
}

export interface PitHouse {
  /** Floors over the garages: height of each, and how far its rail stands out in front of the garage doors. */
  floors: readonly { tall: number; out: number }[]
  wall: string
  slab?: string
  glass?: string
  /** Colour of the band over the garage doors. */
  sill?: string
  post?: string
  roof?: string
  /** How far the glass stands behind the rail, and how full the terraces are. */
  porch?: number
  full?: number
  /** Metres the roof reaches out in front of the top rail. */
  eave?: number
}

/** Floors of glass behind terraces over the garages, with guests along the rails. Gives the height of its roof. */
export function pitHouse({ layout, shell, glass, rail, sweep }: PitTools, h: PitHouse): number {
  const { front: face, back, from, to } = layout
  const { floors, wall, slab = '#e9ebea', glass: pane = '#26343b', sill = slab, post = '#aab0b2', roof = '#c9c7c0', porch = 3.6, full = 0.7, eave = 0 } = h
  const step = 9
  const coats = ['#e9e9e6', '#d9d4c8', '#c94a3c', '#2f3542', '#e08a3a', '#4f8fb0', '#f3f3f1', '#77808a', '#20242b']
  const roll = random(17)
  let y = FLOOR
  floors.forEach(({ tall, out }, i) => {
    const edge = face - out
    const next = y + tall
    const reach = i + 1 < floors.length ? face - floors[i + 1].out : edge - eave
    sweep(shell, layout, from, to, [
      [[edge, y - 0.45], [face + 1, y - 0.45], '#a9adae'],
      [[edge, y + 0.45], [edge, y - 0.45], i ? slab : sill],
      [[edge + porch, y + 0.45], [edge, y + 0.45], '#b5b1a8'],
      [[edge + porch, next - 0.45], [edge + porch, next - 0.95], slab],
      ...(i + 1 === floors.length ? [[[reach, next - 0.45], [back, next - 0.45], '#a9adae'], [[reach, next], [reach, next - 0.45], slab], [[back, next], [reach, next], roof]] as [[number, number], [number, number], string][] : []),
    ], step)
    sweep(glass, layout, from, to, [[[edge + porch, next - 0.95], [edge + porch, y + 0.45], pane]], step)
    sweep(rail, layout, from, to, [[[edge + 0.1, y + 1.5], [edge + 0.1, y + 0.45], '#c3cdd1']], step)
    sweep(shell, layout, from, to, [[[edge + 0.1, y + 1.57], [edge + 0.1, y + 1.47], '#e9ebeb']], step)
    for (let u = from + 3; u < to; u += 6) shell.in(frameAt(layout, u, edge + porch - 0.2, y)).box([0, tall / 2, 0], [0.24, tall - 0.6, 0.3], post)
    for (let u = from + 2; u < to - 2; u += (0.75 + roll() * 1.5) / full) {
      shell.in(frameAt(layout, u, edge + 0.6 + roll() * 1.2, y + 0.45)).box([0, 0.72, 0], [0.42, 1.44, 0.3], coats[Math.floor(roll() * coats.length)]).box([0, 1.55, 0], [0.2, 0.24, 0.2], '#b08465')
    }
    y = next
  })
  sweep(shell, layout, from, to, [[[back, -1.5], [back, y], wall]], step)
  return y
}

/** A four-sided piece turned so that it is seen from above, or from below. */
export function sheet(k: { quad: Kit['quad'] }, [a, b, c, d]: readonly [P3, P3, P3, P3], color: string, up = true) {
  const n = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]) + (d[2] - c[2]) * (b[0] - c[0]) - (d[0] - c[0]) * (b[2] - c[2])
  if (n > 0 === up) k.quad(a, b, c, d, color)
  else k.quad(d, c, b, a, color)
}

/** A row of fabric roofs with a peak in each bay, drawn between two edges that `spot` gives. `a` runs from bay to bay and `f` from front to back. */
export function peaks(k: Pick<Kit, 'quad' | 'beam'>, under: Kit | null, bays: number, spot: (a: number, f: number, up: number) => P3, { sag = 1.6, rise = 6.5, top = 0.5, color = '#efe9dc', lining = '#cbb6f2', mast = '#d5d8d8' }: { sag?: number; rise?: number; top?: number; color?: string; lining?: string; mast?: string } = {}) {
  // Rings of a square that shrinks towards the peak, lower in the middle of each edge than at the corners.
  const rim = [[0, 0], [0.5, 0], [1, 0], [1, 0.5], [1, 1], [0.5, 1], [0, 1], [0, 0.5]] as const
  const steps = [[0, 0], [0.45, 0.17], [0.78, 0.5], [0.96, 1]] as const
  for (let i = 0; i < bays; i++) {
    const p = (j: number, s: number): P3 => {
      const [u, v] = rim[j % 8]
      const [t, h] = steps[s]
      return spot(i + u + (0.5 - u) * t, v + (top - v) * t, h * rise + (s || j % 2 === 0 ? 0 : sag * 0.6))
    }
    for (let s = 0; s < 3; s++) for (let j = 0; j < 8; j++) {
      sheet(k, [p(j, s), p(j + 1, s), p(j + 1, s + 1), p(j, s + 1)], color)
      const low = ([x, y, z]: P3): P3 => [x, y - 0.12, z]
      if (under) sheet(under, [low(p(j + 1, s)), low(p(j, s)), low(p(j, s + 1)), low(p(j + 1, s + 1))], lining, false)
    }
    k.beam(spot(i + 0.5, top, rise * 0.4), spot(i + 0.5, top, rise + 1.6), 0.28, mast)
  }
}
