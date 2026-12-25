import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Span } from '../env-far'
import type { Slice } from '../env-stands'
import { AD, CROWD, layerOf } from '../env-textures'
import { Kit, type P3 } from '../landmark-kit'
import { type Builder, inside } from '../mesh'
import { FLOOR, frameAt, type PitTools } from '../pit-building'
import { random } from '../textures'
import { lettering } from './lettering'
import type { Band, Grandstand, Own, Paint, Planted, Row, Site } from './own'

/**
 * What stands round the streets of Baku besides its houses, which are in `facades/baku.ts`: the park
 * between the last straight and the sea, the stand on the square at the lowest corner, the pits, the
 * bridges, the paint, and what shows above the roofs. Laps are in percent, and +1 is the right.
 */
const [L, R] = [-1, 1] as const

const at = (course: Course, lap: number, off = 0) => course.at((((lap / 100) % 1) + 1) % 1, off)
const kitAt = (site: Site, x: number, z: number, fx = 0, fz = 1) => new Kit(site.out, site.lamps, { x, y: site.level(x, z), z, fx, fz, w: 1, d: 1, h: 1 }, site.bright, site.night)
/** A frame at a lap position: +x to the right of the road, and +z back along it. */
const frame = (site: Site, lap: number) => {
  const p = at(site.course, lap)
  return new Kit(site.out, site.lamps, { x: p.x, y: p.y, z: p.z, fx: -p.dx, fz: -p.dz, w: 1, d: 1, h: 1 }, site.bright, site.night)
}

/** Metres from the road to the sea wall, measured on the map, along the park on the seafront. */
const SHORE: readonly (readonly [lap: number, far: number])[] = [
  [69.2, 212], [70, 199], [71, 193], [72, 187], [73, 178], [74, 163], [75, 154], [76, 163], [77, 206], [78.4, 214], [79, 211], [80, 205], [81, 199], [84.4, 199], [85, 190], [86, 192],
  [87, 181], [88, 172], [89, 169], [91, 175], [92, 178], [93, 184], [94, 209], [96, 214], [99, 208], [100, 196], [101, 215], [102, 228], [103, 212], [104, 181],
]
const shore = (lap: number) => {
  const i = Math.max(1, SHORE.findIndex(([l]) => l >= lap))
  const [[a, m], [b, n]] = [SHORE[i - 1], SHORE[i]]
  return m + ((n - m) * Math.max(0, Math.min(1, (lap - a) / (b - a))))
}

const LAWNS = ['#5d7d3a', '#587838', '#64833f', '#55733a']
const [PATH, STONE] = ['#8d897f', '#6c6b69']
/** The park is laid out in beds of this many percent of the lap, with a path between every two. */
const BED = 0.86
/** The first strip of lawn starts this far from the road, and the last ends this far from the sea wall. */
const [EDGE, WALK] = [30, 21]
const ROWS = 4

/** The corners of the beds: where along the lap, and how far from the road. Every seventh is a paved place with a fountain. */
const beds = Array.from({ length: Math.floor((104 - 69.4) / BED) }, (_, i) => 69.4 + i * BED).flatMap((lap, i) => Array.from({ length: ROWS }, (_, k) => {
  const cut = (l: number, f: number) => EDGE + (shore(l) - WALK - EDGE) * f
  return { from: lap + 0.045, to: lap + BED - 0.045, near: (l: number) => cut(l, k / ROWS) + 2, far: (l: number) => cut(l, (k + 1) / ROWS) - 2, paved: (i * 3 + k) % 11 === 5, i, k }
}))

/** Gardens and squares under trees, seen on the aerial picture: the corners of each, and metres between its trees. */
const GARDENS: readonly (readonly [gap: number, ...corners: number[]])[] = [
  // The long garden with the fountains, inside the second and third turns.
  [9, -540, -34, -338, -122, -306, -78, -516, 8],
  // A corner under trees beside the short straight, and the one across the street from it.
  [8, -762, 342, -738, 322, -716, 372, -752, 388], [8, -690, 292, -664, 278, -646, 310, -662, 318],
  // In the last hairpin of the lower town.
  [8, -1096, 560, -1066, 546, -1016, 572, -1064, 612, -1082, 606],
  // The grove on the seafront.
  [9, -640, 384, -512, 330, -486, 352, -500, 392, -620, 410],
]

const strip = (side: -1 | 1, ...rows: Row[]): Band => ({ side, rows })

/** Run-off at the lowest corner, and in front of the old wall where the road turns away from the gate. The barriers stand behind it. */
const TARMAC: Band[] = [
  strip(R, [66.7, 5, 6.6], [67.2, 5, 12.2], [68.7, 5, 12.2], [69.3, 5, 6.6]),
  strip(L, [47.2, 5, 6.6], [47.5, 5, 15], [48.05, 5, 15], [48.4, 5, 6.6]),
]

const PAINT: Paint[] = [
  // The paving of the city, over everything between its houses.
  { color: '#5d5d5e', strength: 0.9, area: [-1960, 200, -1500, 60, -1100, 20, -800, -260, -500, -420, 200, -640, 640, -560, 620, -60, 480, 40, 360, 180, -300, 440, -900, 780, -1130, 1060, -1160, 1260, -1960, 1260] },
  // The seafront: pavement first, then the wide walk along the sea wall, then the lawns.
  { color: STONE, band: strip(R, ...SHORE.map(([lap, far]): Row => [lap, 8, far - 1])) },
  { color: '#9b958a', band: strip(R, ...SHORE.map(([lap, far]): Row => [lap, far - WALK, far - 1])) },
  { color: PATH, band: strip(R, ...SHORE.map(([lap, far]): Row => [lap, EDGE - 3, far - WALK - 2])) },
  ...beds.map(({ from, to, near, far, paved, i, k }): Paint => ({ color: paved ? '#8d897f' : LAWNS[(i * 5 + k * 3) % 4], band: strip(R, [from, near(from), far(from)], [to, near(to), far(to)]) })),
  ...GARDENS.map(([, ...area]): Paint => ({ color: '#55733a', area })),
  // The run-off at the lowest corner is painted in a band that follows the way out, and the one below the old wall is dark blue.
  { color: '#d9482b', band: strip(R, [66.95, 7.4, 7.6], [67.3, 7.6, 11.6], [68.6, 7.6, 11.6], [69.05, 7.4, 7.6]) },
  { color: '#1e2f55', band: strip(L, [47.3, 6.2, 6.6], [47.52, 6.6, 14.6], [48.04, 6.6, 14.6], [48.3, 6.2, 6.6]) },
]

/** The stand on the square: where it runs, how deep and high it is, and how far from the middle of the road. */
const SQUARE = { from: 67.1, to: 69.05, deep: 12.5, tall: 7.4, off: 15.5 }
const PASTELS = ['#e48aa0', '#5cc4c0', '#8fc56a', '#5b8fd6', '#d8535a']

/** Rows of loose coloured seats on open scaffolding, with no roof and nothing to hide the steel. */
function scaffold(out: Builder, crowd: Builder, bright: number, run: Slice[], base: number) {
  const next = random(61)
  const paint = (hex: string, by = 1) => new THREE.Color(hex).multiplyScalar(bright * by)
  const [deck, steel, rail] = [paint('#8b9094'), paint('#b4babd'), paint('#d5d8d8')]
  const seats = PASTELS.map((hex) => paint(hex, 1.25))
  const shirts = ['#ffffff', '#ffffff', '#ffb3a6', '#8f8d94', '#a8d0cc', '#ffc890'].map((hex) => new THREE.Color(hex))
  const rows = 11
  const low = 1.7
  const at2 = (s: Slice, f: number, h: number): P3 => [s.near.x + (s.far.x - s.near.x) * f, base + h, s.near.y + (s.far.y - s.near.y) * f]
  const mix = (a: P3, b: P3, f: number): P3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]
  const rise = (SQUARE.tall - low) / rows
  const bar = (a: P3, b: P3, thick: number) => {
    // Two flat faces across each other look round enough from where people stand.
    const way = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()
    const one = new THREE.Vector3(0, 1, 0).cross(way)
    if (one.lengthSq() < 0.01) one.set(1, 0, 0)
    one.setLength(thick / 2)
    const two = way.clone().cross(one).setLength(thick / 2)
    for (const v of [one, two]) out.quad([a[0] - v.x, a[1] - v.y, a[2] - v.z], [a[0] + v.x, a[1] + v.y, a[2] + v.z], [b[0] + v.x, b[1] + v.y, b[2] + v.z], [b[0] - v.x, b[1] - v.y, b[2] - v.z], steel)
  }
  let along = 0
  out.kind = layerOf('plain')
  for (let i = 0; i + 1 < run.length; i++) {
    const [a, b] = [run[i], run[i + 1]]
    const long = (a.near.distanceTo(b.near) + a.far.distanceTo(b.far)) / 2
    out.quad(at2(a, 0, 0.5), at2(b, 0, 0.5), at2(b, 0, low + 0.9), at2(a, 0, low + 0.9), rail)
    for (let r = 0; r < rows; r++) {
      const [f, g, y] = [r / rows, (r + 1) / rows, low + r * rise]
      out.quad(at2(a, f, y), at2(b, f, y), at2(b, g, y), at2(a, g, y), deck)
      // One seat back a metre, each in a colour of its own.
      const n = Math.max(1, Math.round(long / 1))
      const [p, q, s, t] = [at2(a, g - 0.02, y + 0.1), at2(b, g - 0.02, y + 0.1), at2(b, g - 0.02, y + rise + 0.22), at2(a, g - 0.02, y + rise + 0.22)]
      for (let k = 0; k < n; k++) out.quad(mix(p, q, (k + 0.06) / n), mix(p, q, (k + 0.94) / n), mix(t, s, (k + 0.94) / n), mix(t, s, (k + 0.06) / n), seats[Math.floor(next() * seats.length)])
      if (next() > 0.62) continue
      const row = Math.floor(next() * CROWD.rows)
      const u = along / CROWD.metres + (r % 2) * 0.5
      const [v0, v1] = [1 - (row + 1) / CROWD.rows, 1 - row / CROWD.rows - 0.004]
      const m = f + (g - f) * 0.55
      crowd.quad(at2(a, m, y), at2(b, m, y), at2(b, m, y + CROWD.tall), at2(a, m, y + CROWD.tall), shirts[Math.floor(next() * shirts.length)], [u, v0, u + long / CROWD.metres, v0, u + long / CROWD.metres, v1, u, v1])
    }
    along += long
  }
  // The steel under it: uprights, and a cross in every second field.
  for (let i = 0; i < run.length; i++) {
    for (const f of [0.02, 0.35, 0.68, 1]) {
      const h = low + (SQUARE.tall - low) * f
      bar(at2(run[i], f, -1.5), at2(run[i], f, h + (f === 1 ? 1.1 : 0)), 0.12)
      if (i + 1 < run.length && f > 0.3 && i % 2 === 0) bar(at2(run[i], f, 0.1), at2(run[i + 1], f, h), 0.08)
    }
    bar(at2(run[i], 0.02, 0.2), at2(run[i], 1, SQUARE.tall - 0.4), 0.08)
    if (i + 1 < run.length) for (const h of [SQUARE.tall, SQUARE.tall + 1.1]) bar(at2(run[i], 1, h), at2(run[i + 1], 1, h), 0.09)
  }
}

function stands(course: Course): Grandstand[] {
  const n = Math.round(((SQUARE.to - SQUARE.from) / 100) * course.length / 5)
  const run = Array.from({ length: n + 1 }, (_, i): Slice => {
    const lap = SQUARE.from + ((SQUARE.to - SQUARE.from) * i) / n
    const [a, b] = [at(course, lap, SQUARE.off), at(course, lap, SQUARE.off + SQUARE.deep)]
    return { near: new THREE.Vector2(a.x, a.z), far: new THREE.Vector2(b.x, b.z) }
  })
  const pts = [...run.map((s) => s.near), ...run.map((s) => s.far).reverse()]
  const low = pts.map((p) => course.survey(p.x, p.y))
  const base = Math.min(...low.map((s) => s.y))
  return [{
    block: { pts, h: SQUARE.tall + 1, base, away: low.map((s) => s.away), box: new THREE.Box2().setFromPoints(pts) },
    plan: { runs: [run], base, tall: SQUARE.tall, roofed: false, own: (out, crowd, bright) => scaffold(out, crowd, bright, run, base) },
  }]
}

/** Lays letters out as solid shapes, `place` telling where a point across and up the line of text goes. */
function write(site: Site, text: string, tall: number, color: string, place: (across: number, up: number) => P3) {
  const { shapes, wide } = lettering(text, tall)
  const paint = new THREE.Color(color).multiplyScalar(site.bright)
  site.out.kind = 0
  for (const [a, b, c, d] of shapes) site.out.quad(place(a[0] - wide / 2, a[1]), place(b[0] - wide / 2, b[1]), place(c[0] - wide / 2, c[1]), place(d[0] - wide / 2, d[1]), paint)
}

/** A name painted on the run-off, that follows the bend and is read by those who come towards it. */
function painted(site: Site, text: string, lap: number, side: -1 | 1, near: number, tall: number) {
  const metre = 100 / site.course.length
  write(site, text, tall, '#f2f2ee', (u, v) => {
    const p = at(site.course, lap + u * metre * -side, side * (near + v))
    return [p.x, site.level(p.x, p.z) + 0.09, p.z]
  })
}

const span = (k: Kit, from: number, to: number, wide: number, low: number, high: number): Span => {
  const [p, q] = [k.at([from, 0, 0]), k.at([to, 0, 0])]
  return { a: new THREE.Vector2(p[0], p[2]), b: new THREE.Vector2(q[0], q[2]), wide, low: p[1] + low, high: p[1] + high }
}

/** A dark red board on a bridge of open steel across the road, and `more` metres further to the left where another part of the lap runs beside it. */
function truss(site: Site, lap: number, text: string, more = 0): Span {
  const { left, right } = site.course.edges((lap / 100) % 1)
  const k = frame(site, lap)
  const [a, b] = [-left - 4.4 - more, right + 4.4]
  const steel = '#aab0b4'
  for (const x of [a, b]) for (const z of [-0.8, 0.8]) k.box(x, 0, z, 0.28, 8.6, 0.28, steel)
  for (const x of [a, b]) for (let y = 0.4; y < 8; y += 1.6) k.beam([x, y, -0.8], [x, y + 1.6, 0.8], 0.12, steel)
  const n = Math.round((b - a) / 1.8)
  for (const z of [-0.8, 0.8]) {
    for (const y of [6.3, 8.6]) k.beam([a, y, z], [b, y, z], 0.16, steel)
    for (let i = 0; i < n; i++) k.beam([a + ((b - a) * i) / n, i % 2 ? 6.3 : 8.6, z], [a + ((b - a) * (i + 1)) / n, i % 2 ? 8.6 : 6.3, z], 0.1, steel)
    k.box((a + b) / 2, 6.25, z * 1.2, b - a - 3, 2.2, 0.08, '#7a1f45')
    write(site, text, 1.15, '#ffffff', (u, v) => k.at([(a + b) / 2 + u * Math.sign(z), 6.75 + v, z * 1.2 + Math.sign(z) * 0.06]))
  }
  return span(k, a, b, 2.2, 6.2, 8.8)
}

/** A white covered footbridge with a flight of steps at each end. */
function footbridge(site: Site, lap: number): Span {
  const { left, right } = site.course.edges((lap / 100) % 1)
  const k = frame(site, lap)
  const [a, b] = [-left - 3.4, right + 3.4]
  const [white, grey] = ['#eceeed', '#9ba1a5']
  for (const x of [a, b]) for (const z of [-1.2, 1.2]) k.box(x, 0, z, 0.3, 6, 0.3, grey)
  k.box((a + b) / 2, 5.9, 0, b - a + 1, 0.35, 2.9, grey)
  for (const z of [-1.4, 1.4]) k.box((a + b) / 2, 6.25, z, b - a + 1, 1.15, 0.06, white)
  k.box((a + b) / 2, 8.7, 0, b - a + 1.6, 0.16, 3.2, white)
  for (let i = 0; i <= 6; i++) for (const z of [-1.4, 1.4]) k.box(a - 0.4 + ((b - a + 0.8) * i) / 6, 7.4, z, 0.1, 1.3, 0.1, grey)
  return span(k, a, b, 3.2, 5.8, 8.9)
}

/** The big screen across the square from the stand. */
const SCREEN = { lap: 68.05, off: -19 }
function screen(site: Site) {
  const p = at(site.course, SCREEN.lap, SCREEN.off)
  const k = kitAt(site, p.x, p.z, -p.dz, p.dx)
  for (const x of [-4.3, 4.3]) k.lattice(x, 0, -0.7, 0.7, 0.7, 9.6, '#8d9397', 6)
  k.beam([-4.3, 9.4, -0.7], [4.3, 9.4, -0.7], 0.3, '#8d9397')
  k.box(0, 3.4, -0.2, 8.4, 5.4, 0.5, '#1b1d20')
  k.quad([-4, 3.6, 0.08], [4, 3.6, 0.08], [4, 8.6, 0.08], [-4, 8.6, 0.08], '#ffffff', 'screen', [0, 0, 1, 0, 1, 1, 0, 1])
}

/** People who live in the old town and round it watch from their balconies: from, to, and height of the floor above the street. */
const BALCONIES: readonly (readonly [x0: number, z0: number, x1: number, z1: number, up: number])[] = [
  [-1172.4, 416.1, -1182, 413.5, 4.4], [-1172.4, 416.1, -1182, 413.5, 7.8],
]
function balconies(site: Site) {
  const next = random(12)
  for (const [x0, z0, x1, z1, up] of BALCONIES) {
    const long = Math.hypot(x1 - x0, z1 - z0)
    const y = Math.max(site.level(x0, z0), site.level(x1, z1)) + up
    // Out of the wall, towards the road.
    const [ox, oz] = [(z0 - z1) / long, (x1 - x0) / long].map((v) => v * -1)
    const k = new Kit(site.out, site.lamps, { x: (x0 + x1) / 2 + ox * 0.7, y, z: (z0 + z1) / 2 + oz * 0.7, fx: ox, fz: oz, w: 1, d: 1, h: 1 }, site.bright, site.night)
    k.box(0, 0.01, 0, long, 0.18, 1.5, '#cbbd9d')
    for (let x = -long / 2; x <= long / 2; x += 0.35) k.box(x, 0.18, 0.7, 0.04, 0.95, 0.04, '#26282b')
    k.box(0, 1.1, 0.7, long, 0.06, 0.07, '#26282b')
    const [u, v] = [next(), 1 - Math.floor(next() * CROWD.rows) / CROWD.rows]
    const wide = (long - 1) / CROWD.metres
    site.seats.quad(k.at([-long / 2 + 0.5, 0.75, 0.2]), k.at([long / 2 - 0.5, 0.75, 0.2]), k.at([long / 2 - 0.5, 0.75 + CROWD.tall, 0.2]), k.at([-long / 2 + 0.5, 0.75 + CROWD.tall, 0.2]), new THREE.Color('#ffffff'), [u, v - 1 / CROWD.rows, u + wide, v - 1 / CROWD.rows, u + wide, v - 0.004, u, v - 0.004])
  }
}

/** Round basins with a jet of water, in the paved places of the park. */
function fountains(site: Site) {
  for (const { from, to, near, far, paved } of beds) {
    if (!paved) continue
    const lap = (from + to) / 2
    const p = at(site.course, lap, (near(lap) + far(lap)) / 2)
    if (!site.free(p.x, p.z)) continue
    const k = kitAt(site, p.x, p.z)
    k.round(0, 0, 0, [[6.4, 0], [6.4, 0.55], [5.9, 0.55], [5.9, 0.35]], '#cdc6b6', 20)
    k.round(0, 0, 0, [[5.9, 0.38], [0.1, 0.38]], '#6f9aa6', 20)
    k.round(0, 0.38, 0, [[1.3, 0], [0.5, 1], [0.35, 2.4], [0.9, 3.2], [0.1, 4]], '#dfeaee', 8)
  }
}

/** The tower of the television, on the hill beyond the glass flames: a shaft, a round deck, and a mast in red and white. */
function mast(site: Site) {
  const k = kitAt(site, -2330, 2330)
  const [red, white, grey] = ['#c8372f', '#efefec', '#cfd0cd']
  k.round(0, -20, 0, [[13, 0], [9, 40], [6.4, 110], [5.4, 194]], grey, 12)
  k.round(0, 172, 0, [[5.6, 0], [11, 5], [12, 8], [12, 13], [8, 18], [5, 24]], '#7f8f9a', 16)
  k.round(0, 183, 0, [[12.2, 0], [12.2, 2]], white, 16)
  for (let i = 0; i < 9; i++) {
    const r = 3.6 - i * 0.36
    k.round(0, 194 + i * 12.9, 0, [[r, 0], [r - 0.3, 12.9]], i % 2 ? white : red, 8)
  }
}

/** Glass towers past the end of the straight: one like a new moon standing on its tips, and a tall pointed one beside it. */
function bay(site: Site) {
  const glass = ['#4f86b8', '#5b93c4', '#6ea4cf']
  // Across the way it faces, from the outline on the map.
  const moon = kitAt(site, 648, 116, 0.35, 0.94)
  const [w, deep, high, n] = [82, 15, 164, 22]
  const arc = (r: number, up: number, i: number): [number, number] => [-Math.cos((i / n) * Math.PI) * r, Math.sin((i / n) * Math.PI) * up]
  for (let i = 0; i < n; i++) {
    const [[ax, ay], [bx, by]] = [arc(w, high, i), arc(w, high, i + 1)]
    const [[cx, cy], [dx, dy]] = [arc(w * 0.62, high * 0.66, i), arc(w * 0.62, high * 0.66, i + 1)]
    const c = glass[i % 3]
    for (const z of [-deep, deep]) moon.quad([ax, ay, z], [bx, by, z], [dx, dy, z], [cx, cy, z], c, 'glass', [ax / 12, ay / 6.6, bx / 12, by / 6.6, dx / 12, dy / 6.6, cx / 12, cy / 6.6])
    moon.quad([ax, ay, -deep], [bx, by, -deep], [bx, by, deep], [ax, ay, deep], '#8fb6d2')
    moon.quad([cx, cy, -deep], [dx, dy, -deep], [dx, dy, deep], [cx, cy, deep], '#3f6c92')
  }
  const tall = kitAt(site, 604, -70, 0.35, 0.94)
  const ring = (f: number): [number, number][] => Array.from({ length: 14 }, (_, k) => {
    const a = (k / 14) * Math.PI * 2
    const r = 19 * (1 - f ** 3) + 0.5
    return [Math.cos(a) * r + 9 * f ** 3, Math.sin(a) * r * 0.8]
  })
  for (let i = 0; i < 12; i++) tall.prism(ring(i / 12), i * 17.5 + 0.01, 17.5, glass[(i >> 2) % 3], 'glass', 'none', ring((i + 1) / 12))
}

/** A clock on a dark green tower, by the end of the garages. */
function clock({ layout, shell }: PitTools, u: number) {
  const { front } = layout
  const [green, face] = ['#0b3a22', '#f3f3ee']
  shell.in(frameAt(layout, u, front + 1.2)).box([0, 5, 0], [3, 10, 1.5], green).box([0, 10.1, 0], [3.3, 0.25, 1.8], '#0a3620')
  for (const s of [-1, 1]) {
    const z = s * 0.76
    // The clock shows three, when the race starts.
    shell.box([0, 7.9, z], [2.3, 2.3, 0.04], '#c9a64a').box([0, 7.9, z + s * 0.02], [2.1, 2.1, 0.04], face)
    shell.box([0, 8.3, z + s * 0.05], [0.09, 0.85, 0.03], '#15181b').box([0.27 * s, 7.9, z + s * 0.05], [0.6, 0.1, 0.03], '#15181b')
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      shell.box([Math.sin(a) * 0.88, 7.9 + Math.cos(a) * 0.88, z + s * 0.05], [0.09, 0.09, 0.02], '#15181b')
    }
    const { shapes, wide } = lettering('CHRONAVEL', 0.38)
    for (const four of shapes) shell.patch(four.map(([a, b]) => [(a - wide / 2) * s, b + 6, z + s * 0.02]) as unknown as Parameters<typeof shell.patch>[0], '#e0c063')
  }
}

/** Its height, asked for only when it is built: this file and the one with the garages use each other. */
const terrace = () => FLOOR + 0.35
/** Over the garages lies one open floor with a rail, under a flat white roof on thin posts. */
function pits(tools: PitTools) {
  const { layout, shell, glass, rail, sweep } = tools
  const { front, back, from, to } = layout
  const [white, grey, step] = ['#e6e7e4', '#a7abac', 9]
  const [eave, top] = [front - 1.6, terrace() + 3.4]
  sweep(shell, layout, from, to, [
    [[eave, FLOOR - 0.02], [front, FLOOR - 0.02], grey],
    [[eave, terrace()], [eave, FLOOR - 0.02], white],
    [[back, terrace()], [eave, terrace()], '#b8b4ab'],
    // The roof: its underside, its edge a metre high, and the sheets on top.
    [[eave - 0.6, top], [back + 0.4, top], '#d5d6d3'],
    [[eave - 0.6, top + 0.95], [eave - 0.6, top], white],
    [[back + 0.4, top + 0.95], [eave - 0.6, top + 0.95], '#dcdedb'],
    [[back + 0.4, top], [back + 0.4, top + 0.95], white],
    [[back, -1.5], [back, terrace()], '#c6c8c5'],
  ], step)
  // Rooms with glass fronts take up the back half of the floor.
  const room = front + (back - front) * 0.55
  sweep(glass, layout, from, to, [[[room, top], [room, terrace()], '#2b363f']], step)
  sweep(shell, layout, from, to, [[[back, terrace()], [back, top], '#d0d2cf']], step)
  sweep(rail, layout, from, to, [[[eave + 0.1, terrace() + 1.05], [eave + 0.1, terrace()], '#b9c6cc']], step)
  sweep(shell, layout, from, to, [[[eave + 0.1, terrace() + 1.12], [eave + 0.1, terrace() + 1.04], '#f0f1ef']], step)
  for (let u = from; u <= to + 0.1; u += (to - from) / Math.round((to - from) / 4.5)) for (const out of [eave, (eave + room) / 2]) shell.in(frameAt(layout, u, out, terrace())).box([0, 1.7, 0], [0.2, 3.4, 0.2], '#f0f1ef')
  for (const u of [from, to]) shell.in(frameAt(layout, u, (room + back) / 2)).box([0, (top + 0.9) / 2, 0], [0.2, top + 0.9, back - room], white)
  for (const u of [from, to]) shell.in(frameAt(layout, u, (front + room) / 2)).box([0, FLOOR / 2, 0], [0.2, FLOOR, room - front], white)
  clock(tools, from - 5)
  shell.in(new THREE.Matrix4())
  glass.in(new THREE.Matrix4())
}

/** How far the front row on the terrace over the garages stands from the road, and where along the lap. */
const GUESTS = { from: 100.5, to: 104.5, off: -23.7 }
function guests({ course, seats }: Site) {
  const white = new THREE.Color('#ffffff')
  const step = (3 / course.length) * 100
  for (let lap = GUESTS.from, i = 0; lap < GUESTS.to; lap += step, i++) for (const row of [0, 1]) {
    if ((i * 7 + row * 3) % 5 === 0) continue
    const [a, b] = [at(course, lap, GUESTS.off - row * 1.1), at(course, lap + step, GUESTS.off - row * 1.1)]
    const y = a.y + terrace() + 0.02
    const v = 1 - ((i * 5 + row * 2) % CROWD.rows) / CROWD.rows
    const u = (i * 3) / CROWD.metres
    seats.quad([b.x, y, b.z], [a.x, y, a.z], [a.x, y + CROWD.tall, a.z], [b.x, y + CROWD.tall, b.z], white, [u, v - 1 / CROWD.rows, u + 3 / CROWD.metres, v - 1 / CROWD.rows, u + 3 / CROWD.metres, v - 0.004, u, v - 0.004])
  }
}

function build(site: Site): Span[] {
  balconies(site)
  screen(site)
  fountains(site)
  mast(site)
  bay(site)
  guests(site)
  painted(site, 'GLISKANE', 68, R, 7.9, 3.2)
  painted(site, 'TORMELUND', 47.78, L, 7.8, 5)
  return [truss(site, 79, 'QUILLMOOR', 10), truss(site, 97.2, 'QUILLMOOR'), footbridge(site, 75)]
}

/** Trees in a line beside the road: laps, side, metres from the middle, metres between them, size, and kinds in turn. */
const LINES: readonly (readonly [from: number, to: number, side: -1 | 1, off: number, gap: number, size: number, ...kinds: NonNullable<Planted[3]>[]])[] = [
  // Planes along the pavements of the city.
  ...([[8.4, 35, L], [8.4, 35, R]] as const).flatMap(([a, b, side]) => [11.4, 17].map((off) => [a, b, side, off, 12, 0.68, 'broadleaf'] as const)),
  // Dark pines and planes between the two streets that run side by side, and below the gardens.
  [36.4, 41.6, L, 12.5, 9, 0.8, 'pine', 'broadleaf'], [36.4, 41.6, L, 19, 9, 0.86, 'pine'],
  [70.6, 76.8, R, 15, 8, 0.8, 'pine', 'broadleaf'], [70.4, 77, R, 23, 8, 0.86, 'pine', 'pine', 'broadleaf'],
  [77.4, 84.8, R, 15, 8, 0.8, 'pine', 'broadleaf'], [77.4, 84.8, R, 23, 8, 0.86, 'pine', 'pine', 'broadleaf'],
  // Rows on the seafront, thinner where the stands are, and palms along the walk by the sea.
  [85, 96.4, R, 17, 10, 0.72, 'pine', 'palm'], [85, 104, R, 28, 10, 0.72, 'broadleaf', 'pine', 'pine'],
]

function trees(course: Course): Planted[] {
  const next = random(71)
  const out: Planted[] = []
  const add = (lap: number, off: number, size: number, kind?: Planted[3]) => {
    const p = at(course, lap, off)
    out.push([p.x, p.z, size * (0.86 + next() * 0.28), kind])
  }
  const metre = 100 / course.length
  for (const [from, to, side, off, gap, size, ...kinds] of LINES) {
    for (let lap = from, i = 0; lap < to; lap += gap * metre, i++) add(lap + next() * metre * 2, side * (off + next() * 1.6), size, kinds[i % kinds.length])
  }
  // In the park they stand round the beds, with some on the grass.
  for (const { from, to, near, far, paved, k } of beds) {
    const olive = 0.42
    for (let i = 0; i < 5; i++) add(from + ((to - from) * (i + 0.5)) / 5, near(from) + 2.5, i % 3 ? 0.7 : olive, k === 0 ? 'broadleaf' : i % 2 ? 'pine' : 'broadleaf')
    for (let d = near(from) + 12; d < far(from) - 4; d += 10) add(from + 0.03, d, 0.66, k % 2 ? 'pine' : 'broadleaf')
    if (!paved) for (let i = 0; i < 4; i++) add(from + (to - from) * (0.15 + next() * 0.7), near(from) + (far(from) - near(from)) * (0.2 + next() * 0.6), 0.4 + next() * 0.45, next() < 0.5 ? 'pine' : 'broadleaf')
  }
  for (let lap = 69.4; lap < 104; lap += 11 * metre) for (const back of [WALK + 1, 5]) add(lap, shore(lap) - back, 0.72, 'palm')
  for (const [gap, ...c] of GARDENS) {
    const pts = c.flatMap((x, i) => (i % 2 ? [] : [new THREE.Vector2(x, c[i + 1])]))
    const box = new THREE.Box2().setFromPoints(pts)
    for (let x = box.min.x; x < box.max.x; x += gap) for (let z = box.min.y; z < box.max.y; z += gap) {
      const [u, v] = [x + next() * gap * 0.6, z + next() * gap * 0.6]
      if (inside(pts, u, v)) out.push([u, v, 0.62 + next() * 0.34, next() < 0.3 ? 'pine' : 'broadleaf'])
    }
  }
  // The hill behind the old town is green between its houses.
  for (let i = 0; i < 260; i++) out.push([-1960 - next() * 620, 1020 + next() * 1180, 0.7 + next() * 0.5, next() < 0.6 ? 'pine' : 'broadleaf'])
  return out.filter(([x, z]) => course.survey(x, z).away > 9.5)
}

/** Dark red along the pits and the last straight, blue round the square, and the low brick wall in front of the old one. */
function board(lap: number, side: -1 | 1) {
  if (lap >= 85 || lap < 5.2) return AD.maroon
  if (lap > 66 && lap < 70) return AD.blue
  // White blocks where the road squeezes past the house with the creeper, then the brick wall in front of the gate.
  if (lap > 44.9 && lap < 46.15) return AD.white
  if (side === L && lap > 46.15 && lap < 47.3) return AD.brick
  if (side === L && lap >= 47.3 && lap < 48.6) return AD.navy
  if (side === R && lap > 46.15 && lap < 48.6) return AD.navy
  return undefined
}

export const BAKU: Own = { tarmac: TARMAC, paint: PAINT, stands, build, trees, board, pits }
