import * as THREE from 'three'
import { addGroup } from '../crowd'
import type { Course } from '../../engine/course'
import { type Block, fit } from '../env-buildings'
import type { Span } from '../env-far'
import { CROWD } from '../env-textures'
import type { Slice } from '../env-stands'
import { Kit, type P3, rect } from '../landmark-kit'
import { random } from '../textures'
import { type Flat, lettering } from './lettering'
import type { Band, Grandstand, Paint, Planted, Row, Site } from './own'
import { terrace, type Tier, topOf } from './terrace'

/** Pieces that several circuits build with. Laps are in percent, and offsets in metres to the right of the middle of the road. */

export const [L, R] = [-1, 1] as const
export const band = (side: -1 | 1, ...rows: Row[]): Band => ({ side, rows })
export const lane = (color: string, wide: number, ...path: number[]): Paint => ({ color, wide, path })
export const at = (course: Course, lap: number, off: number) => course.at((((lap / 100) % 1) + 1) % 1, off)

/** Stripes of equal width that share one strip beside the road, from the road outwards. */
export const stripes = (side: -1 | 1, colors: readonly string[], ...rows: Row[]): Paint[] => colors.map((color, i) => ({
  color, band: band(side, ...rows.map(([lap, a, b]): Row => [lap, a + ((b - a) * i) / colors.length, a + ((b - a) * (i + 1)) / colors.length])),
}))

/** Stripes beside the road that begin behind the kerb wherever that is, and end in a hard line. */
export interface Ribbon {
  side: -1 | 1
  colors: readonly string[]
  rows: readonly Row[]
}
export const ribbon = (side: -1 | 1, colors: readonly string[], ...rows: Row[]): Ribbon => ({ side, colors, rows })
/** The ground below them, for tarmac to lie there and no grass to grow. */
export const bed = (list: readonly Ribbon[]): Band[] => list.map(({ side, rows }) => band(side, ...rows.map(([lap, a, b]): Row => [lap, Math.min(a, 5), b + 0.8])))

export function lay({ course, marks }: Site, list: readonly Ribbon[]) {
  for (const { side, colors, rows } of list) {
    const [from, to] = [rows[0][0], rows[rows.length - 1][0]]
    const n = Math.max(2, Math.round((((to - from) / 100) * course.length) / 4))
    marks?.push(...stripes(side, colors, ...Array.from({ length: n + 1 }, (_, i): Row => {
      const lap = from + ((to - from) * i) / n
      const k = Math.max(0, rows.findIndex(([l], j) => j > 0 && l >= lap - 1e-9) - 1)
      const [[l0, a0, b0], [l1, a1, b1]] = [rows[k], rows[k + 1]]
      const f = (lap - l0) / (l1 - l0)
      const { left, right } = course.edges((((lap / 100) % 1) + 1) % 1)
      const near = Math.max(a0 + (a1 - a0) * f, (side < 0 ? left : right) + 1.4)
      return [lap, near, Math.max(near, b0 + (b1 - b0) * f)]
    })))
  }
}

export const ring = (x: number, z: number, r: number, n = 40) => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * r, z + Math.sin((i / n) * Math.PI * 2) * r]).flat()

export function block(course: Course, pts: THREE.Vector2[], h: number): Block {
  const low = pts.map((p) => course.survey(p.x, p.y))
  return { pts, h, base: Math.min(...low.map((s) => s.y)), away: low.map((s) => s.away), box: new THREE.Box2().setFromPoints(pts) }
}

export type Pair = readonly [x: number, z: number]

/** Slices of a stand whose front row follows these points, with the back row to the left or right of that way. */
export function front(line: readonly Pair[], deep: number, side: -1 | 1, step = 6): Slice[] {
  const v = line.map(([x, z]) => new THREE.Vector3(x, 0, z))
  const curve = v.length > 2 ? new THREE.CatmullRomCurve3(v) : new THREE.LineCurve3(v[0], v[1])
  const n = Math.max(2, Math.round(curve.getLength() / step))
  return Array.from({ length: n + 1 }, (_, i) => {
    const [p, t] = [curve.getPointAt(i / n), curve.getTangentAt(i / n)]
    return { near: new THREE.Vector2(p.x, p.z), far: new THREE.Vector2(p.x - t.z * side * deep, p.z + t.x * side * deep) }
  })
}

/** The same along the road, `off` metres to the side of its middle. */
export const beside = (course: Course, from: number, to: number, off: number, deep: number, step = 6): Slice[] => {
  const n = Math.max(2, Math.round((((to - from) / 100) * course.length) / step))
  return Array.from({ length: n + 1 }, (_, i) => {
    const lap = from + ((to - from) * i) / n
    const [a, b] = [at(course, lap, off), at(course, lap, off + Math.sign(off) * deep)]
    return { near: new THREE.Vector2(a.x, a.z), far: new THREE.Vector2(b.x, b.z) }
  })
}

export interface Seating {
  tiers: Tier[]
  seats: (along: number, row: number, tier: number) => string
  full: number
  empty?: (along: number, row: number, tier: number) => boolean
  seed: number
  shirts?: readonly string[]
  share?: number
  concrete?: string
  pitch?: number
  /** Metres of roof above the back row, for cameras to look past. */
  more?: number
  /** Metres the front row stands above the land. */
  lifted?: number
  /** Its rows run level though the land falls away, instead of following it. */
  level?: boolean
  /** Scaffolding instead of a wall at the back and the ends. */
  scaffold?: boolean
}

export function grandstand(course: Course, run: Slice[], { tiers, seats, full, empty, seed, shirts, share, concrete = '#c0bdb4', pitch, more = 1, lifted = 0, scaffold, level }: Seating): Grandstand {
  const pts = [...run.map((s) => s.near), ...run.map((s) => s.far).reverse()]
  const tall = topOf(tiers)
  const b = block(course, pts, tall + more + lifted)
  // It stands as high as the land at its front row, and its back is dug into the slope or raised on legs.
  const land = run.map((s) => course.survey(s.near.x, s.near.y).y)
  const base = land.reduce((sum, y) => sum + y, 0) / run.length + lifted
  const foot = level ? base - b.base + 1 : 2 + lifted
  const slope = level ? base : land.map((_, i) => {
    const some = land.slice(Math.max(0, i - 2), i + 3)
    return some.reduce((sum, y) => sum + y, 0) / some.length + lifted
  })
  return {
    block: { ...b, h: (typeof slope === 'number' ? slope : Math.max(...slope)) + tall + more - b.base },
    plan: { runs: [run], base, tall, roofed: false, own: (out, crowd, bright) => terrace(out, crowd, { run, base: slope, foot, tiers, seats, full, empty, bright, next: random(seed), concrete, shirts, share, pitch, scaffold }) },
  }
}

/** Seats in patches of a few metres and rows, each of one colour with some strays. */
export const patches = (list: readonly string[], seed: number, wide = 8) => (along: number, row: number, tier: number) => {
  const patch = Math.floor(along / wide) * 7 + Math.floor(row * 3) * 131 + tier * 1031 + seed
  const stray = random(patch * 17 + Math.floor(row * 40) * 5 + Math.floor(along / 6))
  const roll = stray() < 0.8 ? random(patch)() : stray()
  return list[Math.floor(roll * list.length)]
}

export const kitAt = (site: Site, x: number, z: number, fx = 0, fz = 1, bright = site.bright, y = site.level(x, z)) => new Kit(site.out, site.lamps, { x, y, z, fx, fz, w: 1, d: 1, h: 1 }, bright, site.night)

/** A frame at a lap position: +x to the right of the road, and +z back along it. */
export const frame = (site: Site, lap: number, bright = site.bright) => {
  const p = at(site.course, lap, 0)
  return new Kit(site.out, site.lamps, { x: p.x, y: p.y, z: p.z, fx: -p.dx, fz: -p.dz, w: 1, d: 1, h: 1 }, bright, site.night)
}

/** The frame of a building on the map: x along its longer side. */
export function plot(site: Site, b: Block) {
  const f = fit(b.pts)
  const k = new Kit(site.out, site.lamps, { x: f.x, y: b.base, z: f.z, fx: -f.uz, fz: f.ux, w: f.long, d: f.wide, h: b.h }, site.bright, site.night)
  return { k, w: f.long, d: f.wide }
}

/** Lays letters out as solid shapes, `place` telling where a point across and up the line of text goes. */
export function write(site: Site, text: string, tall: number, color: string, place: (across: number, up: number) => P3) {
  const { shapes, wide } = lettering(text, tall)
  const paint = new THREE.Color(color).multiplyScalar(site.bright)
  site.out.kind = 0
  const p = ([u, v]: Flat) => place(u - wide / 2, v)
  for (const [a, b, c, d] of shapes) site.out.quad(p(a), p(b), p(c), p(d), paint)
}

/** A name painted on the land, in metres on the map. It becomes part of the paint there, so it follows every slope and keeps sharp edges. */
export function mark(site: Pick<Site, 'marks'>, text: string, tall: number, color: string, place: (across: number, up: number) => readonly [x: number, z: number], bold = 1) {
  const { shapes, wide } = lettering(text, tall, bold)
  for (const s of shapes) site.marks?.push({ color, soft: false, area: s.flatMap(([u, v]) => place(u - wide / 2, v)) })
}

/** A name on the ground, read by someone who looks along `turn` degrees from north. */
export function groundName(site: Site, text: string, x: number, z: number, tall: number, turn: number, color: string, wide = 1, bold = 1) {
  const a = THREE.MathUtils.degToRad(turn)
  mark(site, text, tall, color, (u, v) => [x + Math.cos(a) * u * wide + Math.sin(a) * v, z + Math.sin(a) * u * wide - Math.cos(a) * v], bold)
}

/** A slim beam with a name on it across the road, on two posts. */
export function gantry(site: Site, lap: number, text: string, color: string, ink = '#ffffff', post = '#3a3e43', low = 6.6, tall = 1.3): Span {
  const { left, right } = site.course.edges((((lap / 100) % 1) + 1) % 1)
  const k = frame(site, lap)
  const [a, b] = [-left - 3.6, right + 3.6]
  for (const x of [a, b]) k.box(x, 0, 0, 0.45, low + CROWD.tall, 0.45, post)
  k.box((a + b) / 2, low, 0, b - a + 0.5, tall, 0.7, color)
  const size = tall * 0.62
  for (const s of [-1, 1]) write(site, text, size, ink, (u, v) => k.at([(a + b) / 2 + u * s, low + CROWD.tall * 0.2 + v, s * 0.38]))
  const [p, q] = [k.at([a, 0, 0]), k.at([b, 0, 0])]
  return { a: new THREE.Vector2(p[0], p[2]), b: new THREE.Vector2(q[0], q[2]), wide: 1, low: p[1] + low - 0.1, high: p[1] + low + CROWD.tall + 0.1 }
}

/** A house with a pitched roof, its ridge along the longer side. */
export function gabled(site: Site, b: Block, wall: string, tiles: string, tall: number, rise: number, layer: 'house' | 'plain' | 'hut' = 'house') {
  const { k, w, d } = plot(site, b)
  k.box(0, 0, 0, w, tall, d, wall, layer)
  for (const s of [-1, 1]) k.triangle([(s * w) / 2, tall, -d / 2], [(s * w) / 2, tall, d / 2], [(s * w) / 2, tall + rise, 0], wall)
  k.roof(0, tall - 0.1, 0, w + 1.4, rise + 0.3, d + 1.6, tiles)
  return true
}

/** A hall with a nearly flat roof in a colour of its own. */
export function shed(site: Site, b: Block, wall: string, roof: string, tall = b.h, layer: 'shed' | 'plain' | 'office' | 'suite' | 'door' = 'plain') {
  const { k, w, d } = plot(site, b)
  k.box(0, 0, 0, w, tall - 0.4, d, wall, layer)
  k.prism(rect(0, 0, w + 0.8, d + 0.8), tall - 0.4, 0.5, roof)
  return true
}

/** A tent with a pointed top. */
export function marquee(k: Kit, w: number, d: number, color = '#f4f3ef') {
  k.box(0, 0, 0, w, 2.7, d, color)
  k.prism(rect(0, 0, w + 0.5, d + 0.5), 2.7, Math.min(w, d) * 0.3, color, 'plain', color, rect(0, 0, 0.3, 0.3))
}

/** What a screen hides, legs and all: from one end to the other, and from the ground to its top. */
export function upright(k: Pick<Kit, 'at'>, wide: number, top: number, z = 0): Span {
  const [p, q] = [k.at([-wide / 2, 0, z]), k.at([wide / 2, 0, z])]
  return { a: new THREE.Vector2(p[0], p[2]), b: new THREE.Vector2(q[0], q[2]), wide: 1.5, low: p[1], high: p[1] + top }
}

/** A big screen on the back of a lorry. The kit's front is the side people look at. */
export function screenTruck(k: Kit, wide = 8.5, tall = 5) {
  k.box(0, 0.9, 0, 12, 1.6, 2.5, '#eceef0')
  k.box(-7.2, 0.6, 0, 2.2, 2.8, 2.5, '#d8dbde')
  for (const x of [-4.6, -3.2, 3.2, 4.6]) k.box(x, 0, 0, 1, 1, 2.3, '#1b1c1e')
  k.box(0, 2.5, 0, 0.8, 1.2, 0.8, '#50555a')
  k.box(0, 3.5, 0, wide + 0.6, tall + 0.6, 0.9, '#1b1d20')
  k.quad([-wide / 2, 3.8, 0.5], [wide / 2, 3.8, 0.5], [wide / 2, 3.8 + tall, 0.5], [-wide / 2, 3.8 + tall, 0.5], '#ffffff', 'screen', [0, 0, 1, 0, 1, 1, 0, 1])
}

/** Poles with long flags along the back row of a stand, or anywhere else along a line. */
export function flags(site: Site, spots: readonly Pair[], foot: number, tall: number, colors: readonly string[]) {
  spots.forEach(([x, z], i) => {
    // The sun shines through the cloth, so that both sides are bright.
    const k = kitAt(site, x, z, 0, 1, site.bright * 1.6)
    k.box(0, foot, 0, 0.12, tall, 0.12, '#b4b6b5')
    const c = colors[i % colors.length]
    k.quad([0, foot + tall * 0.42, 0], [1.1, foot + tall * 0.42, 0.25], [1.1, foot + tall, 0.25], [0, foot + tall, 0], c)
  })
}

/** Rows of trees: metres between them, how big, what kind, and the line they follow. */
export type Line = [gap: number, size: number, kind: Planted[3], ...path: number[]]
/** Trees scattered over a circle. */
export type Copse = [x: number, z: number, r: number, count: number, size: number, kind?: Planted[3]]

export function planting(course: Course, lines: readonly Line[], copses: readonly Copse[], seed: number, clear = 14): Planted[] {
  const next = random(seed)
  const out: Planted[] = []
  for (const [gap, size, kind, ...p] of lines) for (let i = 2; i < p.length; i += 2) {
    const long = Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])
    for (let m = gap * next(); m < long; m += gap) {
      out.push([p[i - 2] + ((p[i] - p[i - 2]) * m) / long + (next() - 0.5) * 2, p[i - 1] + ((p[i + 1] - p[i - 1]) * m) / long + (next() - 0.5) * 2, size * (0.8 + next() * 0.4), kind])
    }
  }
  for (const [cx, cz, r, n, size, kind] of copses) for (let i = 0; i < n; i++) {
    const [a, d] = [next() * 6.28, Math.sqrt(next()) * r]
    out.push([cx + Math.cos(a) * d, cz + Math.sin(a) * d, size * (0.7 + next() * 0.6), kind])
  }
  return out.filter(([x, z]) => course.survey(x, z).away > clear)
}

/**
 * The woods on the hills all round, which the map of the circuit leaves out. `rows` has one bit for every
 * 100 metres, from the north-west corner of the surroundings, `x0`, `z0`. Trees far off stand for several.
 */
export function woods(course: Course, rows: readonly string[], x0: number, z0: number, each: number, kinds: readonly [Planted[3], number][], seed: number, clear = 520): Planted[] {
  const next = random(seed)
  const out: Planted[] = []
  rows.forEach((row, j) => {
    const bits = BigInt(`0x${row}`)
    for (let i = 0; i < 60; i++) {
      if (!((bits >> BigInt(59 - i)) & 1n)) continue
      for (let k = 0; k < each; k++) {
        const [x, z] = [x0 + (i + next()) * 100, z0 + (j + next()) * 100]
        const { away } = course.survey(x, z)
        if (away < clear) continue
        let roll = next()
        out.push([x, z, 1.1 + Math.min(1.3, away / 1100) + next() * 0.4, kinds.find(([, share]) => (roll -= share) <= 0)?.[0] ?? kinds[0][0]])
      }
    }
  })
  return out
}

/** A lattice mast with four legs that lean in from `r0` to `r1`, half its width at the foot and the top. */
export function lattice(k: Kit, x: number, z: number, r0: number, r1: number, low: number, high: number, color: string, thick = 0.25, parts = 5) {
  const p = (i: number, c: number): P3 => {
    const r = r0 + ((r1 - r0) * i) / parts
    return [x + (c % 4 < 2 ? r : -r), low + ((high - low) * i) / parts, z + ((c + 1) % 4 < 2 ? r : -r)]
  }
  for (let c = 0; c < 4; c++) {
    k.beam(p(0, c), p(parts, c), thick, color)
    for (let i = 0; i < parts; i++) k.beam(p(i, c + (i % 2)), p(i + 1, c + 1 - (i % 2)), thick * 0.6, color)
  }
}

/** Where a group of people sits, and which way the road is from there. */
export interface Spot { x: number; z: number; fx: number; fz: number }

const RUGS = ['#6f7f94', '#8c5a50', '#76815c', '#a39a86']
const CHAIRS = ['#1f3f78', '#2f3a35', '#7a2a26']

/**
 * People who watch from the grass in small groups, on rugs and folding chairs, looking at the road. Half of them wear
 * one of `clothes`, the others what people wear at this circuit.
 */
export function picnic(site: Site, spots: readonly Spot[], seed: number, clothes: readonly string[]) {
  const next = random(seed)
  const worn = clothes.map((c) => new THREE.Color(c))
  const [rugs, chairs] = [RUGS, CHAIRS].map((list) => list.map((c) => new THREE.Color(c).multiplyScalar(site.bright)))
  const pick = <T>(list: readonly T[]) => list[Math.floor(next() * list.length)]
  const { out } = site
  out.kind = 0
  for (const { x, z, fx, fz } of spots) {
    if ((site.shielded?.(x, z) ?? Infinity) < 3.4) continue
    // The hill is taken as flat, though not level, over the few metres of a group.
    const y = site.level(x, z)
    const [down, along] = [site.level(x + fx * 3, z + fz * 3) - y, site.level(x - fz * 3, z + fx * 3) - y]
    const p = (u: number, v: number, up: number): P3 => [x - fz * u + fx * v, y + (down * v + along * u) / 3 + up, z + fx * u + fz * v]
    if (next() < 0.55) {
      const [u, v] = [next() - 0.5, next() * 0.6 - 0.3]
      out.quad(p(u - 1.1, v - 0.9, 0.06), p(u + 1.1, v - 0.7, 0.06), p(u + 1.1, v + 0.8, 0.06), p(u - 1.1, v + 0.9, 0.06), pick(rugs))
    }
    // Two or three each on three sides of the rug, so that they never all show their edge at once.
    for (const [turn, u, v] of [[0, 0, -0.9], [-1, 1.25, 0.1], [1, -1.25, 0.1]]) {
      const half = 0.5 + Math.floor(next() * 3) * 0.25
      const a = turn + (next() - 0.5) * 0.5
      const [c, s] = [Math.cos(a), Math.sin(a)]
      const chair = next() < 0.4
      const cut = chair ? 0.1 : 0.42
      const [du, dv] = [u + (next() - 0.5) * 0.5, v + (next() - 0.5) * 0.5]
      const q = (side: number, back: number, up: number) => p(du + side * half * c - back * s, dv - side * half * s - back * c, up)
      // The way to their backs, which is where the slope climbs or falls by so much.
      const [l, r, b] = [q(1, 0, 0), q(-1, 0, 0), q(1, 1, 0)]
      addGroup(site.seats, l, r, [b[0] - l[0], b[2] - l[2]], b[1] - l[1], 0.4, Math.floor(next() * 4096), { full: 0.9, fans: pick(worn), share: 0.5, cut })
      if (chair) out.quad(q(1, 0.5, 0.1), q(-1, 0.5, 0.1), q(-1, 0.62, 0.85), q(1, 0.62, 0.85), pick(chairs))
    }
  }
}

/** A stretch of open ground where people watch: laps, side, metres from the middle of the road, and how full it is from 0 to 1. */
export type Hill = readonly [from: number, to: number, side: -1 | 1, near: number, far: number, full: number]

/**
 * A slope covered with people, in small groups next to and behind each other: most of them sit on the ground, those further up are on
 * their feet more often, and `stand` is how many of the lowest are. They gather in some places and leave others free. Nobody
 * is ever on the side of the barrier where the cars are. A
 * third wear one of `clothes`, group by group.
 */
export function hillside(site: Site, hills: readonly Hill[], seed: number, clothes: readonly string[], clear: (x: number, z: number) => boolean = () => true, stand = 0.16) {
  const { course } = site
  const next = random(seed)
  const worn = clothes.map((c) => new THREE.Color(c))
  for (const [from, to, side, near, far, full] of hills) {
    const long = ((to - from) / 100) * course.length
    // Where they gather, in squares of a few metres that fade into each other.
    const [wide, deep] = [Math.ceil(long / 13) + 2, Math.ceil((far - near) / 6) + 2]
    const table = Array.from({ length: wide * deep }, next)
    const gathered = (m: number, off: number) => {
      const [u, v] = [m / 13, (off - near) / 6]
      const [i, j] = [Math.floor(u), Math.floor(v)]
      const [f, g] = [u - i, v - j]
      const t = (a: number, b: number) => table[a + b * wide]
      return (t(i, j) * (1 - f) + t(i + 1, j) * f) * (1 - g) + (t(i, j + 1) * (1 - f) + t(i + 1, j + 1) * f) * g
    }
    // Heights are asked for every few metres and shared by everybody in between.
    const [every, apart] = [4, 3]
    const nodes = new Map<number, { x: number; y: number; z: number; away: number }>()
    const node = (i: number, j: number) => {
      const key = i * 256 + j
      let n = nodes.get(key)
      if (!n) {
        const { x, z } = at(course, from + ((i * every) / course.length) * 100, side * (near - apart + j * apart))
        nodes.set(key, (n = { x, z, y: site.level(x, z), away: course.survey(x, z).away }))
      }
      return n
    }
    // Above 2 they sit shoulder to shoulder, with their feet beside those in front.
    const packed = full > 2
    for (let off = near; off < far; off += (packed ? 1 : 1.45) + next() * (packed ? 0.25 : 0.5)) {
      const up = (off - near) / (far - near)
      for (let m = next() * 3; m < long;) {
        // Two together, or three or four, with grass around them. Half a metre is one person.
        const group = 1 + Math.floor(Math.sqrt(next()) * 4)
        const half = group / 4
        const [d, o] = [m + half, off + (next() - 0.5) * 1.1]
        m += half * 2 + (packed ? 0.2 + next() * next() * 1 : 0.35 + next() * next() * 2.6)
        // Fewer reach the top, and nobody wants to sit right behind the fence.
        if (d > long || gathered(d, off) > 0.28 + full * 0.5 - up * 0.14) continue
        const [u, v] = [d / every, (o - near) / apart + 1]
        const [i, j] = [Math.floor(u), Math.floor(v)]
        const [a, b, c, e] = [node(i, j), node(i + 1, j), node(i, j + 1), node(i + 1, j + 1)]
        const mix = (k: 'x' | 'y' | 'z' | 'away') => (a[k] * (1 - u + i) + b[k] * (u - i)) * (1 - v + j) + (c[k] * (1 - u + i) + e[k] * (u - i)) * (v - j)
        const [x, z] = [mix('x'), mix('z')]
        if (mix('away') < near - 2 || !clear(x, z) || !site.free(x, z) || site.gravel?.(x, z)) continue
        const safe = site.shielded?.(x, z) ?? Infinity
        if (safe < 1.7 + half) continue
        // They look at the road, each group a little to one side or the other.
        const turn = (next() - 0.5) * 0.9
        const wide = Math.hypot(b.x - a.x, b.z - a.z)
        const [ax, az] = [(b.x - a.x) / wide, (b.z - a.z) / wide]
        const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
        const [dx, dz] = [ax * cos - az * sin, ax * sin + az * cos]
        // Where the barrier bends, it may be right beside one end of a row.
        if (safe < 9 && [-1, 1].some((e) => site.shielded!(x + dx * e * (half + 0.6), z + dz * e * (half + 0.6)) < 1.7)) continue
        const [bx, bz] = [-dz * side, dx * side]
        // How the ground climbs along the row and to its back, from the corners around.
        const climb = [(b.y - a.y) / wide, (c.y - a.y) / apart]
        const [along, rise] = [climb[0] * cos + climb[1] * sin * side, climb[1] * cos - climb[0] * sin * side]
        const y = mix('y')
        const p = (s: number): readonly [number, number, number] => [x + dx * s, y + along * s, z + dz * s]
        const cut = next() < stand + up * 0.2 ? 0 : 0.42
        addGroup(site.seats, p(side < 0 ? half : -half), p(side < 0 ? -half : half), [bx, bz], rise, 0.5, Math.floor(next() * 4096), { full: 0.92, fans: worn[Math.floor(next() * worn.length)], share: 0.4, cut })
      }
    }
  }
}

/** Sunshades and flags that people bring to a slope, each at a place of its own. */
export function shades(site: Site, spots: readonly Spot[], seed: number, colors: readonly string[]) {
  const next = random(seed)
  const paint = colors.map((c) => new THREE.Color(c).multiplyScalar(site.bright))
  const pole = new THREE.Color('#b9bcbf').multiplyScalar(site.bright)
  const { out } = site
  for (const { x, z, fx, fz } of spots) {
    if ((site.shielded?.(x, z) ?? Infinity) < 1.8) continue
    const [y, color] = [site.level(x, z), paint[Math.floor(next() * paint.length)]]
    out.kind = 0
    if (next() < 0.4) {
      const rim = Array.from({ length: 6 }, (_, i): P3 => [x + Math.cos(i * 1.047) * 1.15, y + 1.95, z + Math.sin(i * 1.047) * 1.15])
      rim.forEach((p, i) => out.triangle(rim[(i + 1) % 6], p, [x, y + 2.45, z], i % 2 ? color : paint[0]))
      out.box(x, y, z, 0.05, 2.3, 0.05, 1, 0, pole)
    } else {
      const [tall, long] = [3.4 + next() * 2.4, 1.4 + next() * 1]
      const turn = Math.atan2(fz, fx) + 1.2 + next() * 0.9
      const [dx, dz] = [Math.cos(turn), Math.sin(turn)]
      const p = (u: number, v: number): P3 => [x + dx * long * u + dz * 0.12 * Math.sin(u * 5), y + tall - v - u * 0.25, z + dz * long * u - dx * 0.12 * Math.sin(u * 5)]
      out.box(x, y, z, 0.05, tall, 0.05, 1, 0, pole)
      for (const u of [0, 0.5]) out.quad(p(u, 0.95), p(u + 0.5, 0.95), p(u + 0.5, 0), p(u, 0), color)
    }
  }
}

/**
 * Villages: a few streets that bend, with houses under pitched roofs close together along both sides. Each has its
 * middle, its reach and how many streets it has. Gives back what tells whether a place further on is still free.
 */
export function villages(site: Site, list: readonly (readonly [x: number, z: number, reach: number, streets: number])[], next: () => number, walls: readonly string[], roofs: readonly string[]) {
  const taken = new Set<string>()
  const empty = (x: number, z: number, away: number) => {
    const key = `${Math.round(x / 17)},${Math.round(z / 17)}`
    if (taken.has(key) || !site.free(x, z) || site.course.survey(x, z).away < away) return false
    taken.add(key)
    return true
  }
  for (const [cx, cz, r, streets] of list) for (let s = 0; s < streets; s++) {
    let turn = (s % 2) * 1.57 + (next() - 0.5) * 0.7
    let [x, z] = [cx + (next() - 0.5) * r * 1.5 - Math.cos(turn) * r * 0.6, cz + (next() - 0.5) * r * 1.5 - Math.sin(turn) * r * 0.6]
    for (let m = 0; m < r * 1.15; m += 22) {
      turn += (next() - 0.5) * 0.16
      x += Math.cos(turn) * 22
      z += Math.sin(turn) * 22
      for (const side of [-1, 1]) {
        const [px, pz] = [x - Math.sin(turn) * 13 * side, z + Math.cos(turn) * 13 * side]
        if (next() < 0.2 || !empty(px, pz, 120)) continue
        const k = kitAt(site, px, pz, Math.sin(turn) * side, -Math.cos(turn) * side)
        const [w, h, e] = [5 + next() * 3.5, 4.5 + next() * 3, 4 + next() * 1.2]
        const wall = walls[Math.floor(next() * walls.length)]
        const corners: P3[] = [[-w, -1.5, e], [w, -1.5, e], [w, -1.5, -e], [-w, -1.5, -e]]
        corners.forEach((a, i) => {
          const b = corners[(i + 1) % 4]
          const long = (i % 2 ? e : w) / 2
          k.quad(a, b, [b[0], h, b[2]], [a[0], h, a[2]], wall, 'house', [0, 0, long, 0, long, h / 3, 0, h / 3])
        })
        k.roof(0, h - 0.1, 0, w * 2 + 1.4, 3.6, e * 2 + 1.4, roofs[Math.floor(next() * roofs.length)])
      }
    }
  }
  return empty
}
