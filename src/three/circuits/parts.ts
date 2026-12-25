import * as THREE from 'three'
import type { Course } from '../../engine/course'
import { type Block, fit } from '../env-buildings'
import type { Span } from '../env-far'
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

/**
 * Only light off the grass reaches what faces down, and that is weak and green. Such faces are painted
 * this much brighter, in colours that are blue and red on their own.
 */
export const UNDER = 25
const COOL = new THREE.Color(0.348, 0.228, 0.61)
/** The colour for a kit as bright as `UNDER`, and the same as one paint for the pits. */
export const below = (hex: string) => `#${new THREE.Color(hex).multiply(COOL).getHexString()}`
export const lit = (hex: string, by = 1) => new THREE.Color(hex).multiply(COOL).multiplyScalar(UNDER * by)

/** Stripes that end in a hard line, as paint on tarmac does: laid over the ground as shapes of their own. */
export interface Ribbon {
  side: -1 | 1
  colors: readonly string[]
  rows: readonly Row[]
}
export const ribbon = (side: -1 | 1, colors: readonly string[], ...rows: Row[]): Ribbon => ({ side, colors, rows })
/** The ground below them, for tarmac to lie there and no grass to grow. */
export const bed = (list: readonly Ribbon[]): Band[] => list.map(({ side, rows }) => band(side, ...rows.map(([lap, a, b]): Row => [lap, Math.min(a, 5), b + 0.8])))

export function lay(site: Site, list: readonly Ribbon[]) {
  const { course } = site
  site.out.kind = 0
  for (const { side, colors, rows } of list) {
    const paints = colors.map((c) => new THREE.Color(c).multiplyScalar(site.bright))
    const [from, to] = [rows[0][0], rows[rows.length - 1][0]]
    const n = Math.max(2, Math.round((((to - from) / 100) * course.length) / 4))
    const across = Array.from({ length: n + 1 }, (_, i) => {
      const lap = from + ((to - from) * i) / n
      const k = Math.max(0, rows.findIndex(([l], j) => j > 0 && l >= lap) - 1)
      const [[l0, a0, b0], [l1, a1, b1]] = [rows[k], rows[k + 1]]
      const f = (lap - l0) / (l1 - l0)
      const { left, right } = course.edges((((lap / 100) % 1) + 1) % 1)
      const near = Math.max(a0 + (a1 - a0) * f, (side < 0 ? left : right) + 1.4)
      return { lap, near, far: Math.max(near, b0 + (b1 - b0) * f) }
    })
    // Narrow enough to follow the ground wherever it bends.
    const parts = Math.max(1, Math.ceil(Math.max(...across.map((s) => s.far - s.near)) / colors.length / 2.5))
    const total = parts * colors.length
    const spots = across.map(({ lap, near, far }) => Array.from({ length: total + 1 }, (_, j): P3 => {
      const p = at(course, lap, side * (near + ((far - near) * j) / total))
      return [p.x, (site.top ?? site.level)(p.x, p.z) + 0.1, p.z]
    }))
    for (let i = 0; i < n; i++) for (let j = 0; j < total; j++) {
      const [a, b, c, d] = [spots[i][j], spots[i][j + 1], spots[i + 1][j + 1], spots[i + 1][j]]
      const paint = paints[Math.floor(j / parts)]
      if (side > 0) site.out.quad(a, b, c, d, paint)
      else site.out.quad(b, a, d, c, paint)
    }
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
  seed: number
  shirts?: readonly string[]
  /** The share of rows with every seat taken, and who sits there. */
  packed?: number
  folk?: readonly ('people' | 'fans')[]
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

export function grandstand(course: Course, run: Slice[], { tiers, seats, full, seed, shirts, concrete = '#c0bdb4', pitch, more = 1, lifted = 0, scaffold, level, packed = 0.88, folk }: Seating): Grandstand {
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
    plan: { runs: [run], base, tall, roofed: false, own: (out, crowd, bright) => terrace(out, crowd, { run, base: slope, foot, tiers, seats, full, bright, next: random(seed), concrete, shirts, pitch, scaffold, packed, folk }) },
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

/** A name on the ground, read by someone who looks along `turn` degrees from north. */
export function groundName(site: Site, text: string, x: number, z: number, tall: number, turn: number, color: string, wide = 1) {
  const a = THREE.MathUtils.degToRad(turn)
  write(site, text, tall, color, (u, v) => {
    const [px, pz] = [x + Math.cos(a) * u * wide + Math.sin(a) * v, z + Math.sin(a) * u * wide - Math.cos(a) * v]
    return [px, site.level(px, pz) + 0.09, pz]
  })
}

/** A slim beam with a name on it across the road, on two posts. */
export function gantry(site: Site, lap: number, text: string, color: string, ink = '#ffffff', post = '#3a3e43', low = 6.6, tall = 1.3): Span {
  const { left, right } = site.course.edges((((lap / 100) % 1) + 1) % 1)
  const k = frame(site, lap)
  const [a, b] = [-left - 3.6, right + 3.6]
  for (const x of [a, b]) k.box(x, 0, 0, 0.45, low + tall, 0.45, post)
  k.box((a + b) / 2, low, 0, b - a + 0.5, tall, 0.7, color)
  const size = tall * 0.62
  for (const s of [-1, 1]) write(site, text, size, ink, (u, v) => k.at([(a + b) / 2 + u * s, low + tall * 0.2 + v, s * 0.38]))
  const [p, q] = [k.at([a, 0, 0]), k.at([b, 0, 0])]
  return { a: new THREE.Vector2(p[0], p[2]), b: new THREE.Vector2(q[0], q[2]), wide: 1, low: p[1] + low - 0.1, high: p[1] + low + tall + 0.1 }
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

/** People standing about on grass, in short loose rows that look towards the road. With `shirts` they sit close together on rugs instead, in those colours. */
export function onlookers(site: Site, spots: readonly { x: number; z: number; dx: number; dz: number }[], seed: number, shirts?: readonly string[]) {
  const next = random(seed)
  const white = new THREE.Color('#ffffff')
  const worn = shirts?.map((c) => new THREE.Color(c).multiplyScalar(2.1))
  const rugs = ['#b9372f', '#2f4f8f', '#d9d4c8', '#c9702a', '#3f6b45', '#8d8f94'].map((c) => new THREE.Color(c).multiplyScalar(site.bright))
  site.out.kind = 0
  for (const { x, z, dx, dz } of spots) {
    const half = 2 + next() * 2
    const [ax, az, bx, bz] = [x - dx * half, z - dz * half, x + dx * half, z + dz * half]
    const v = (Math.floor(next() * 4) + 1) / 4
    const u = next()
    const [ya, yb] = [site.level(ax, az), site.level(bx, bz)]
    const tall = !worn && next() < 0.5 ? 1.7 : 1.15
    if (worn) {
      const deep = 1.6
      const rug = (px: number, pz: number, s: number): P3 => [px - dz * s, site.level(px - dz * s, pz + dx * s) + 0.12, pz + dx * s]
      site.out.quad(rug(ax, az, deep), rug(bx, bz, deep), rug(bx, bz, -deep), rug(ax, az, -deep), rugs[Math.floor(next() * rugs.length)])
    }
    site.seats.quad([ax, ya, az], [bx, yb, bz], [bx, yb + tall, bz], [ax, ya + tall, az], worn ? worn[Math.floor(next() * worn.length)] : white, [u, 1 - v, u + half / 4, 1 - v, u + half / 4, 1.246 - v, u, 1.246 - v])
  }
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

/** A ring of mountains: metres from the middle of the circuit, height of its lowest and highest crests, and its colours. */
export type Range = readonly [out: number, low: number, high: number, rock: string, meadow: string]

/** Mountains one behind the other, bluer the further off they stand. `share` tells how high they are at a compass bearing, from 0 to 1. */
export function ranges(site: Site, list: readonly Range[], share: (bearing: number) => number) {
  const [n, m] = [240, 5]
  site.out.kind = 0
  const paint = new THREE.Color()
  list.forEach(([out, low, high, rock, meadow], k) => {
    const base = site.level(0, 0) - 60
    const [dark, pale] = [rock, meadow].map((c) => new THREE.Color(c).multiplyScalar(site.bright))
    const angle = (i: number) => (i / n) * Math.PI * 2
    const crest = Array.from({ length: n + 1 }, (_, i) => {
      const a = angle(i)
      const rough = 0.5 + 0.23 * Math.sin(a * 5 + k * 2.1) + 0.15 * Math.sin(a * 11 + k * 4.7) + 0.08 * Math.sin(a * 23 + k * 1.3) + 0.045 * Math.sin(a * 41 + k)
      return low + (high - low) * rough * share((a * 180) / Math.PI)
    })
    const rows = crest.map((h, i) => Array.from({ length: m + 1 }, (_, j): P3 => {
      const [a, f] = [angle(i), j / m]
      // Broad spurs run down from the crest. Slopes are steep, as a flat one shines pale against the sun.
      const r = out + f * (h + 60) * 0.5 + (Math.sin(a * 13 + k * 3 + f) * 60 + Math.sin(a * 29 + k - f * 2) * 16) * (1 - f)
      return [Math.sin(a) * r, base + (h + 60) * f ** 0.85, -Math.cos(a) * r]
    }))
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const a = angle(i)
      // Meadows lie in patches on the lower slopes, and woods are never quite even.
      const field = Math.sin(a * 19 + k * 5 + j * 1.3) + Math.sin(a * 31 - j * 2.1 + k)
      const share = j < 3 ? THREE.MathUtils.smoothstep(field, 0.9, 1.7) * 0.8 : 0
      paint.copy(dark).lerp(pale, share).multiplyScalar(0.94 + 0.12 * Math.sin(a * 9 + j) ** 2)
      site.out.quad(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1], paint.clone())
    }
  })
}
