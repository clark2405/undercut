import * as THREE from 'three'
import type { Course } from '../../engine/course'
import { type Block, fit } from '../env-buildings'
import type { Span } from '../env-far'
import type { Point } from '../env-road'
import { type Layer, layerOf } from '../env-textures'
import { Kit, type P3, rect } from '../landmark-kit'
import { inside } from '../mesh'
import { people as row } from '../people'
import { random } from '../textures'
import { type Flat, lettering } from './lettering'
import type { Band, Paint, Row, Site } from './own'
import { upright } from './parts'

/** Small things that several circuits build with. */

export const [L, R] = [-1, 1] as const
export const band = (side: -1 | 1, ...rows: Row[]): Band => ({ side, rows })
export const at = (course: Course, lap: number, off = 0) => course.at((((lap / 100) % 1) + 1) % 1, off)

/** A frame at a place on the map, whose front looks along (fx, fz). */
export function kitAt(site: Site, x: number, z: number, fx = 0, fz = 1, y = site.level(x, z)) {
  const long = Math.hypot(fx, fz) || 1
  return new Kit(site.out, site.lamps, { x, y, z, fx: fx / long, fz: fz / long, w: 1, d: 1, h: 1 }, site.bright, site.night)
}

/** A frame at a lap position: +x to the right of the road, and +z back along it. */
export function frame(site: Site, lap: number) {
  const p = at(site.course, lap)
  return new Kit(site.out, site.lamps, { x: p.x, y: p.y, z: p.z, fx: -p.dx, fz: -p.dz, w: 1, d: 1, h: 1 }, site.bright, site.night)
}

/** A frame in the middle of a building on the map, with its long side as the front, which looks towards the road. */
export function kitOf(site: Site, b: Block) {
  const f = fit(b.pts)
  let [fx, fz] = [-f.uz, f.ux]
  const { away } = site.course.survey(f.x + fx * 12, f.z + fz * 12)
  if (away > site.course.survey(f.x - fx * 12, f.z - fz * 12).away) [fx, fz] = [-fx, -fz]
  return { k: new Kit(site.out, site.lamps, { x: f.x, y: b.base, z: f.z, fx, fz, w: f.long, d: f.wide, h: b.h }, site.bright, site.night), w: f.long, d: f.wide }
}

/** A flat ceiling `y` metres up, `w` by `d` around a spot. */
export function ceiling({ out, bright }: Site, k: Kit, x: number, y: number, z: number, w: number, d: number, color: string) {
  const [a, b, c, e] = [[x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2]].map(([u, v, w]) => k.at([u, v, w]))
  out.kind = layerOf('plain')
  out.quad(a, b, c, e, new THREE.Color(color).multiplyScalar(bright))
}

/** Whether a building on the map is the one that stands here. */
export function near(b: Block, x: number, z: number, within = 9) {
  const c = b.box.getCenter(new THREE.Vector2())
  return Math.abs(c.x - x) < within && Math.abs(c.y - z) < within
}

/** Solid letters on the front of a frame at depth z, with the middle of the line at x. */
export function sign(k: Kit, text: string, x: number, y: number, z: number, tall: number, color: string, turn: 1 | -1 = 1) {
  const { shapes, wide } = lettering(text, tall)
  const p = ([u, v]: Flat): P3 => [x + (u - wide / 2) * turn, y + v, z]
  for (const [a, b, c, d] of shapes) k.quad(p(a), p(b), p(c), p(d), color)
}

export interface Crossing {
  /** Metres from the middle of the road to where it lands, left and right. */
  left: number
  right: number
  /** Height of its floor over the road, how high its sides are, and how wide it is. */
  floor?: number
  side?: number
  wide?: number
  color: string
  deck?: string
  layer?: Layer
  legs?: string
  /** Stairs down at its ends. */
  stairs?: boolean
  /** Thin steel posts and open stairs, where a camera looks past them. */
  slim?: boolean
  /** Sides of open steelwork, with a board in `color` over the road that carries this name. */
  name?: string
  ink?: string
}

/** A bridge over the track, on legs outside the barriers. */
export function crossing(site: Site, lap: number, { left, right, floor = 6, side = 1.6, wide = 3, color, deck = '#8b8c8a', layer = 'plain', legs = '#8f9599', stairs = false, slim = false, name, ink = '#f2f3f3' }: Crossing): Span {
  const k = frame(site, lap)
  const [mid, long] = [(right - left) / 2, right + left]
  k.box(mid, floor, 0, long, 0.5, wide, deck)
  if (name) lattice(k, -left, right, floor, side, wide, color, name, ink)
  else for (const z of [-wide / 2, wide / 2]) k.box(mid, floor - 0.15, z, long, side + 0.5, 0.18, color, layer)
  for (const [x, s] of [[-left, -1], [right, 1]] as const) {
    if (slim) for (const z of [-1, 1]) k.box(x, 0, z * wide * 0.44, 0.3, floor, 0.3, legs)
    else k.box(x, 0, 0, 1, floor, wide * 0.8, legs)
    if (stairs && slim) {
      for (const z of [-wide / 2, wide / 2]) for (const up of [0, 1.1]) k.beam([x, floor + up, z], [x + s * floor * 1.7, up, z], up ? 0.08 : 0.3, legs)
      for (let i = 1; i < 12; i++) k.box(x + (s * floor * 1.7 * i) / 12, floor * (1 - i / 12), 0, 0.5, 0.06, wide, deck)
    } else if (stairs) {
      for (const z of [-1, 1]) k.quad([x, floor, z * wide * 0.5], [x + s * floor * 1.7, 0, z * wide * 0.5], [x + s * floor * 1.7, 1, z * wide * 0.5], [x, floor + 1.1, z * wide * 0.5], legs)
      k.quad([x, floor, -wide / 2], [x, floor, wide / 2], [x + s * floor * 1.7, 0, wide / 2], [x + s * floor * 1.7, 0, -wide / 2], deck)
    }
  }
  return spanOf(k, -left, right, wide, floor - 0.3, floor + side + 0.5)
}

/** The sides of a bridge as open steelwork from x to x, and a board on them over the road. */
function lattice(k: Kit, from: number, to: number, floor: number, side: number, wide: number, color: string, name: string, ink: string) {
  const steel = '#c9ced1'
  const top = floor + side + 0.35
  const n = Math.max(2, Math.round((to - from) / 3))
  const x = (i: number) => from + ((to - from) * i) / n
  const across = (to - from) * 0.52
  for (const s of [-1, 1] as const) {
    const z = (s * wide) / 2
    for (const y of [floor + 0.1, top]) k.beam([from, y, z], [to, y, z], 0.24, steel)
    // Posts and braces are flat, as nobody looks along the side.
    const strut = (x0: number, y0: number, x1: number, y1: number, thick: number) => {
      const long = Math.hypot(x1 - x0, y1 - y0)
      const [u, v] = [((y0 - y1) / long) * (thick / 2), ((x1 - x0) / long) * (thick / 2)]
      k.quad([x0 - u, y0 - v, z], [x1 - u, y1 - v, z], [x1 + u, y1 + v, z], [x0 + u, y0 + v, z], steel)
    }
    for (let i = 0; i <= n; i++) {
      strut(x(i), floor + 0.1, x(i), top, 0.16)
      if (i < n) strut(x(i), i % 2 ? top : floor + 0.1, x(i + 1), i % 2 ? floor + 0.1 : top, 0.13)
    }
    k.box(0, floor - 0.1, z + s * 0.2, across, side + 0.6, 0.12, color)
    sign(k, name, 0, floor + side * 0.24, z + s * 0.28, side * 0.56, ink, s)
  }
}

/** What of a frame at the road hangs in the air, from x to x. */
export function spanOf(k: Kit, from: number, to: number, wide: number, low: number, high: number): Span {
  const [a, b] = [k.at([from, 0, 0]), k.at([to, 0, 0])]
  return { a: new THREE.Vector2(a[0], a[2]), b: new THREE.Vector2(b[0], b[2]), wide, low: a[1] + low, high: a[1] + high }
}

/** A long white tent with a pitched roof, and gables at its ends. */
export function marquee(k: Kit, w: number, d: number, h: number, color = '#f1f1ee', wall: Layer = 'plain') {
  const eave = h * 0.68
  k.box(0, 0, 0, w, eave, d, color, wall, 'none')
  const bays = Math.max(1, Math.round(w / 10))
  const span = d > 22 ? Math.round(d / 18) : 1
  for (let j = 0; j < span; j++) {
    const [z0, z1] = [-d / 2 + (d * j) / span, -d / 2 + (d * (j + 1)) / span]
    const m = (z0 + z1) / 2
    for (let i = 0; i < bays; i++) {
      const [a, b] = [-w / 2 + (w * i) / bays, -w / 2 + (w * (i + 1)) / bays]
      const tint = i % 2 ? color : '#e6e6e2'
      k.quad([a, eave, z1], [b, eave, z1], [b, h, m], [a, h, m], tint)
      k.quad([b, eave, z0], [a, eave, z0], [a, h, m], [b, h, m], tint)
    }
    for (const x of [-w / 2, w / 2]) k.triangle([x, eave, z0], [x, eave, z1], [x, h, m], color)
  }
}

/** Small tents with a pointed top, as on every show ground. */
export function pagoda(k: Kit, x: number, z: number, size: number, color = '#f6f5f1') {
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    // Two crossed strips are enough for a pole this thin.
    const [u, v] = [x + (a * size) / 2, z + (b * size) / 2]
    k.quad([u - 0.07, -1, v], [u + 0.07, -1, v], [u + 0.07, 2.6, v], [u - 0.07, 2.6, v], '#d8d8d4')
    k.quad([u, -1, v - 0.07], [u, -1, v + 0.07], [u, 2.6, v + 0.07], [u, 2.6, v - 0.07], '#d8d8d4')
  }
  k.prism(rect(x, z, size, size), 2.6, size * 0.16, color, 'plain', 'none', rect(x, z, size * 0.6, size * 0.6))
  k.prism(rect(x, z, size * 0.6, size * 0.6), 2.6 + size * 0.16, size * 0.42, color, 'plain', color, rect(x, z, 0.1, 0.1))
}

/** A big wheel in the plane of the front, `r` metres in radius with its hub at height y. */
export function bigWheel(k: Kit, r: number, y: number, { cars = 24, rim = '#e9ebec', spoke = '#cfd3d6', cabin = ['#d8352f', '#f4f4f0'], legs = '#e9ebec', n = 40 } = {}) {
  const p = (q: number, i: number, z: number): P3 => [Math.cos((i / n) * Math.PI * 2) * q, y + Math.sin((i / n) * Math.PI * 2) * q, z]
  for (let i = 0; i < n; i++) {
    for (const z of [-0.9, 0.9]) {
      k.beam(p(r, i, z), p(r, i + 1, z), 0.3, rim)
      if (i % 2 === 0) k.beam([0, y, z * 0.7], p(r, i, z), 0.13, spoke)
    }
    if (i % 2 === 0) k.beam(p(r * 0.93, i, -0.9), p(r * 0.93, i + 2, 0.9), 0.14, spoke)
  }
  for (let i = 0; i < cars; i++) {
    const a = (i / cars) * Math.PI * 2
    const [x, h] = [Math.cos(a) * (r + 0.6), y + Math.sin(a) * (r + 0.6)]
    k.box(x, h - 1.9, 0, 1.7, 1.9, 1.7, cabin[i % cabin.length])
    k.quad([x - 0.8, h - 1.15, 0.88], [x + 0.8, h - 1.15, 0.88], [x + 0.8, h - 0.35, 0.88], [x - 0.8, h - 0.35, 0.88], '#2c3a44')
  }
  for (const z of [-3.4, 3.4]) for (const x of [-1, 1]) k.beam([x * r * 0.42, 0, z], [0, y, z * 0.45], 0.55, legs)
  k.box(0, y - 0.7, 0, 1.4, 1.4, 3.6, legs)
  k.box(0, 0, 0, r * 1.1, 1, 9, '#b9bbb8')
}

/** A big screen on a scaffold, with a dark back. Gives what it hides. */
export function screen(k: Kit, w: number, h: number, up: number, frame = '#23262a'): Span {
  for (const x of [-w * 0.4, 0, w * 0.4]) for (const z of [-1.6, -0.4]) k.box(x, 0, z, 0.22, up + h, 0.22, '#5a5f64')
  k.box(0, up, -0.4, w + 0.5, h + 0.5, 0.7, frame)
  k.quad([-w / 2, up + 0.25, -0.02], [w / 2, up + 0.25, -0.02], [w / 2, up + h + 0.25, -0.02], [-w / 2, up + h + 0.25, -0.02], '#ffffff', 'screen', [0, 0, 1, 0, 1, 1, 0, 1])
  return upright(k, w + 0.5, up + h + 0.5, -0.4)
}

/** A plain hall with a flat or low pitched roof in a colour of its own. */
export function hall(site: Site, b: Block, wall: string, roof: string, layer: Layer = 'shed', pitch = 0) {
  const { k, w, d } = kitOf(site, b)
  k.prism(rect(0, 0, w, d), 0, b.h - pitch, wall, layer, roof)
  if (pitch) k.roof(0, b.h - pitch, 0, w + 0.8, pitch, d + 0.8, roof)
  else k.box(0, b.h, 0, w * 0.18, 1, d * 0.3, '#9da1a2')
}

/** An outline from x, z, x, z. */
export const ring = (...p: number[]) => Array.from({ length: p.length / 2 }, (_, i) => new THREE.Vector2(p[i * 2], p[i * 2 + 1]))

/** Rows of people standing along a line, `up` metres above the ground. */
export function people({ seats, level }: Site, [x0, z0, x1, z1]: readonly number[], up: number, { rows = 2, gap = 1.1, full = 0.8, seed = 5 } = {}) {
  const next = random(seed)
  const long = Math.hypot(x1 - x0, z1 - z0)
  const [ux, uz] = [(x1 - x0) / long, (z1 - z0) / long]
  // The height every six metres will do for all rows.
  const land = Array.from({ length: Math.floor(long / 6) + 1 }, (_, i) => level(x0 + ux * i * 6, z0 + uz * i * 6) + up)
  for (let r = 0; r < rows; r++) for (let m = 0; m + 6 <= long; m += 6) {
    if (next() > full) continue
    const p = (d: number, h: number): Point => [x0 + ux * d - uz * r * gap, land[Math.round(d / 6)] + h, z0 + uz * d + ux * r * gap]
    row(seats, p(m, 0), p(m + 6, 0), next())
  }
}

/** A low wall in blocks of two colours beside the road, `off` metres from its middle. */
export function blocks(site: Site, from: number, to: number, off: number, colors: readonly string[], tall = 0.9) {
  const step = (8 / site.course.length) * 100
  for (let lap = from, i = 0; lap + step <= to; lap += step, i++) {
    const [a, b] = [at(site.course, lap, off), at(site.course, lap + step, off)]
    const long = Math.hypot(b.x - a.x, b.z - a.z)
    kitAt(site, (a.x + b.x) / 2, (a.z + b.z) / 2, b.x - a.x, b.z - a.z).box(0, 0, 0, 0.5, tall, long, colors[i % colors.length])
  }
}

/** Flat blocks of two colours along the edge of the road, from `a` to `b` metres outside it. */
export function dashes({ course, marks }: Site, side: -1 | 1, from: number, to: number, a: number, b: number, colors: readonly string[]) {
  const step = (4.4 / course.length) * 100
  const spot = (lap: number): Row => {
    const e = course.edges((((lap / 100) % 1) + 1) % 1)
    const edge = side < 0 ? e.left : e.right
    return [lap, edge + a, edge + b]
  }
  for (let lap = from, i = 0; lap + step <= to; lap += step, i++) marks?.push({ color: colors[i % colors.length], soft: false, band: band(side, spot(lap), spot(lap + step)) })
}

/** Stripes left by the mower: bands `wide` metres apart across an outline, at `turn` degrees. */
export function mown(area: readonly number[], turn: number, wide = 9, color = '#979a5c', strength = 0.45): Paint[] {
  const pts = ring(...area)
  const box = new THREE.Box2().setFromPoints(pts)
  const [c, r] = [box.getCenter(new THREE.Vector2()), box.getSize(new THREE.Vector2()).length() / 2]
  const a = THREE.MathUtils.degToRad(turn)
  const [ux, uz] = [Math.sin(a), -Math.cos(a)]
  const out: Paint[] = []
  for (let v = -r; v < r; v += wide * 2) {
    let start: number | null = null
    for (let u = -r; u <= r + 4; u += 4) {
      const [x, z] = [c.x + ux * u - uz * v, c.y + uz * u + ux * v]
      const hit = inside(pts, x, z)
      if (hit && start === null) start = u
      if (!hit && start !== null) {
        out.push({ color, strength, wide, path: [c.x + ux * start - uz * v, c.y + uz * start + ux * v, x, z] })
        start = null
      }
    }
  }
  return out
}
