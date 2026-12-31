import * as THREE from 'three'
import { guests as watchers } from './balconies'
import type { Course } from '../../engine/course'
import type { Span } from '../env-far'
import type { Slice } from '../env-stands'
import { addRow } from '../crowd'
import { AD, CROWD, layerOf } from '../env-textures'
import { Kit, type P3 } from '../landmark-kit'
import { type Builder, inside } from '../mesh'
import { FLOOR, frameAt, type PitTools } from '../pit-building'
import { random } from '../textures'
import { lettering } from './lettering'
import type { Band, Grandstand, Own, Paint, Planted, Row, Site } from './own'
import { upright } from './parts'
import { parked } from './pieces'
import { onlookers } from './street'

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
  // The garden of the poet Nizami below the literature museum, and the one of Sabir under the old wall.
  [10, -1384, 322, -1262, 290, -1246, 318, -1264, 343, -1330, 346, -1366, 356], [10, -1424, 424, -1386, 399, -1332, 383, -1286, 376, -1274, 396, -1284, 416, -1312, 426, -1350, 446, -1398, 468],
  // The square in front of Government House: planted at both ends, and open where its steps are.
  [9, 214, -222, 284, -246, 322, -160, 252, -166], [9, 4, -152, 68, -166, 74, -92, 16, -86],
  // The grove on the seafront.
  [9, -640, 384, -512, 330, -486, 352, -500, 392, -620, 410],
]

const strip = (side: -1 | 1, ...rows: Row[]): Band => ({ side, rows })

/** Run-off at the lowest corner, and in front of the old wall where the road turns away from the gate. The barriers stand behind it. */
const TARMAC: Band[] = [
  strip(R, [66.7, 5, 6.6], [67.2, 5, 12.2], [68.7, 5, 12.2], [69.3, 5, 6.6]),
  strip(L, [47.2, 5, 6.6], [47.5, 5, 15], [48.05, 5, 15], [48.4, 5, 6.6]),
]

/** Boards in two rows, one behind the other on a ledge, where the road squeezes into the old town. */
const LEDGE = { from: 45.12, to: 45.62, near: 8, far: 10.2 }

const PAINT: Paint[] = [
  // The paving of the city, over everything between its houses.
  { color: '#5d5d5e', strength: 0.9, area: [-1960, 200, -1500, 60, -1100, 20, -800, -260, -500, -420, 200, -640, 640, -560, 620, -60, 480, 40, 360, 180, -300, 440, -900, 780, -1130, 1060, -1160, 1260, -1960, 1260] },
  // The seafront: pavement first, then the wide walk along the sea wall, then the lawns.
  { color: STONE, soft: true, band: strip(R, ...SHORE.map(([lap, far]): Row => [lap, 8, far - 1])) },
  { color: '#9b958a', soft: true, band: strip(R, ...SHORE.map(([lap, far]): Row => [lap, far - WALK, far - 1])) },
  { color: PATH, soft: true, band: strip(R, ...SHORE.map(([lap, far]): Row => [lap, EDGE - 3, far - WALK - 2])) },
  ...beds.map(({ from, to, near, far, paved, i, k }): Paint => ({ color: paved ? '#8d897f' : LAWNS[(i * 5 + k * 3) % 4], soft: true, band: strip(R, [from, near(from), far(from)], [to, near(to), far(to)]) })),
  ...GARDENS.map(([, ...area]): Paint => ({ color: '#55733a', soft: true, area })),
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
  const rows = 11
  const seeds = Array.from({ length: rows }, () => Math.floor(next() * 4096))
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
      const taken = next() <= 0.62
      // Where people sit in front of them, every other colour is enough.
      const n = Math.max(1, Math.round(long / (taken ? 2 : 1)))
      const [p, q, s, t] = [at2(a, g - 0.02, y + 0.1), at2(b, g - 0.02, y + 0.1), at2(b, g - 0.02, y + rise + 0.22), at2(a, g - 0.02, y + rise + 0.22)]
      for (let k = 0; k < n; k++) out.quad(mix(p, q, (k + 0.06) / n), mix(p, q, (k + 0.94) / n), mix(t, s, (k + 0.94) / n), mix(t, s, (k + 0.06) / n), seats[Math.floor(next() * seats.length)])
      const m = f + (g - f) * 0.2
      const e = f + (g - f) * 0.7
      addRow(crowd, at2(a, m, y), at2(b, m, y), at2(b, e, y + CROWD.tall), at2(a, e, y + CROWD.tall), along, long, seeds[r], { full: 0.7 })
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
    return [p.x, site.level(p.x, p.z) + 0.14, p.z]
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
function screen(site: Site): Span {
  const p = at(site.course, SCREEN.lap, SCREEN.off)
  const k = kitAt(site, p.x, p.z, -p.dz, p.dx)
  for (const x of [-4.3, 4.3]) k.lattice(x, 0, -0.7, 0.7, 0.7, 9.6, '#8d9397', 6)
  k.beam([-4.3, 9.4, -0.7], [4.3, 9.4, -0.7], 0.3, '#8d9397')
  k.box(0, 3.4, -0.2, 8.4, 5.4, 0.5, '#1b1d20')
  // Its back, which the road sees as well: cabinets in a steel frame, with struts between the masts.
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) k.box(-3.06 + i * 2.04, 3.55 + j * 1.74, -0.52, 1.9, 1.6, 0.16, (i + j) % 2 ? '#6d747a' : '#7a8288')
  for (const y of [3.35, 5.2, 6.95, 8.75]) k.beam([-4.3, y, -0.72], [4.3, y, -0.72], 0.14, '#9aa1a5')
  for (const x of [-2.04, 0, 2.04]) k.beam([x, 3.35, -0.72], [x, 8.75, -0.72], 0.12, '#9aa1a5')
  for (const x of [-1, 1]) {
    k.beam([x * 4.3, 3.35, -0.8], [0, 8.75, -0.8], 0.1, '#8d9397')
    k.beam([x * 4.3, 0.2, -2.6], [x * 4.3, 5.2, -0.8], 0.16, '#8d9397')
  }
  k.quad([-4, 3.6, 0.08], [4, 3.6, 0.08], [4, 8.6, 0.08], [-4, 8.6, 0.08], '#ffffff', 'screen', [0, 0, 1, 0, 1, 1, 0, 1])
  return upright(k, 9.4, 9.8, -0.4)
}

/** Whether something small fits here, close by a house as well, and off the other half of streets that the lap uses twice. */
const open = (site: Site) => (x: number, z: number) => (site.clear ?? site.free)(x, z) && site.course.survey(x, z).away > 7.6

/** White blocks a metre high in two tiers, with blue and red on every one of them. The second stands on a grey step behind the first, with a red floor before it. */
function ledge(site: Site) {
  const { from, to, near, far } = LEDGE
  const n = Math.round((((to - from) / 100) * site.course.length) / 4.5)
  for (let i = 0; i < n; i++) {
    const [a, b] = [i, i + 1].map((k) => from + ((to - from) * k) / n)
    const [p, q] = [at(site.course, a, far), at(site.course, b, far)]
    if (!open(site)(p.x, p.z) || !open(site)(q.x, q.z)) continue
    const [c, d] = [at(site.course, a, near), at(site.course, b, near)]
    const y = Math.max(site.level(c.x, c.z), site.level(d.x, d.z), site.level(p.x, p.z)) + 1
    const wide = Math.hypot(q.x - p.x, q.z - p.z)
    // Its front looks at the road.
    const k = new Kit(site.out, site.lamps, { x: (p.x + q.x) / 2, y, z: (p.z + q.z) / 2, fx: (q.z - p.z) / wide, fz: (p.x - q.x) / wide, w: 1, d: 1, h: 1 }, site.bright, site.night)
    const deep = far - near
    k.box(0, -2.4, deep / 2, wide + 0.1, 2.4, deep, i % 2 ? '#c5342c' : '#b92e28')
    k.box(0, 0, -0.35, wide + 0.02, 0.96, 0.9, '#8f8f8b')
    // Blocks stand a hand apart, so that each one shows its side.
    for (const [z, y] of [[deep - 0.42, 0], [-0.3, 0.96]]) for (const half of [-1, 1]) {
      const [x, broad] = [(half * wide) / 4, wide / 2 - 0.16]
      k.box(x, y, z, broad, 0.98, 0.8, half * (i % 2 ? 1 : -1) > 0 ? '#eceeed' : '#e2e4e3')
      k.board(x, y + 0.5, z + 0.42, broad - 0.44, 0.4, AD.navy)
      k.board(x, y + 0.09, z + 0.42, broad - 0.44, 0.4, AD.red)
    }
  }
}

/** Runs along the outline of a garden: a low kerb of stone, and benches that look into it. */
function kerbs(site: Site) {
  const next = random(23)
  for (const [, ...c] of GARDENS.slice(4, 8)) {
    const pts = c.flatMap((x, i) => (i % 2 ? [] : [[x, c[i + 1]] as const]))
    pts.forEach(([x0, z0], i) => {
      const [x1, z1] = pts[(i + 1) % pts.length]
      const long = Math.hypot(x1 - x0, z1 - z0)
      const n = Math.ceil(long / 12)
      for (let m = 0; m < n; m++) {
        const [u, v] = [(m + 0.5) / n, long / n]
        const [x, z] = [x0 + (x1 - x0) * u, z0 + (z1 - z0) * u]
        const { away, progress } = site.course.survey(x, z)
        if (away < 11.5 || !open(site)(x, z)) continue
        const at2 = (f: number, up: number): P3 => {
          const [px, pz] = [x0 + (x1 - x0) * (u + (f * v) / long), z0 + (z1 - z0) * (u + (f * v) / long)]
          return [px, site.level(px, pz) + up, pz]
        }
        site.out.kind = 0
        site.out.quad(at2(-0.5, -0.4), at2(0.5, -0.4), at2(0.5, 0.42), at2(-0.5, 0.42), new THREE.Color('#c9bda2').multiplyScalar(site.bright))
        if (next() > 0.4) continue
        const road = site.course.at(progress)
        const k = kitAt(site, x, z, (road.x - x) / away, (road.z - z) / away)
        k.box(0, 0.1, 1.4, 1.9, 0.38, 0.5, '#6b4a30')
        k.box(0, 0.48, 1.18, 1.9, 0.5, 0.08, '#7a5638')
      }
    })
  }
}

/** Poets in bronze on plinths of dark stone, in the gardens named after them. One stands, and the other sits. */
function poets(site: Site) {
  const [bronze, granite] = ['#4d5a4c', '#5d4440']
  const one = kitAt(site, -1326, 334, 0.1, 1)
  for (const [w, y, h] of [[9, 0, 0.5], [7, 0.5, 0.5], [5, 1, 0.5]]) one.box(0, y, 0, w, h, w, '#9b9184')
  one.box(0, 1.5, 0, 3.2, 6.4, 3.2, granite)
  one.box(0, 7.9, 0, 3.8, 0.5, 3.8, granite)
  one.round(0, 8.4, 0, [[1.25, 0], [1.05, 1.6], [0.95, 3.2], [1, 4.4], [0.45, 5]], bronze, 9)
  one.round(0, 13.3, 0, [[0.38, 0], [0.55, 0.4], [0.62, 0.8], [0.1, 1.2]], bronze, 8)
  const two = kitAt(site, -1391, 443, 0.5, -0.85)
  two.box(0, 0, 0, 4.4, 0.6, 4.4, '#9b9184')
  two.box(0, 0.6, 0, 2.6, 2.6, 2.6, granite)
  two.box(0, 3.2, -0.1, 1.5, 1.3, 1.9, bronze)
  two.round(0, 4.4, -0.4, [[0.75, 0], [0.8, 1.2], [0.35, 1.9]], bronze, 8)
  two.round(0, 6.2, -0.3, [[0.3, 0], [0.42, 0.4], [0.05, 0.95]], bronze, 8)
}

/** Lamps with two globes: laps, side, and metres from the middle of the road. */
const LAMPS: readonly (readonly [from: number, to: number, side: -1 | 1, off: number])[] = [
  [8.6, 24, L, 10.4], [9.4, 24, R, 10.4], [26, 41, R, 10.2], [46.4, 49.4, R, 10.4], [48.8, 53, L, 10.4], [56.5, 66, R, 10.4], [70.8, 84, L, 10.6], [85, 96, L, 11],
]
/** What stands on the pavements behind the barriers. */
function pavements(site: Site) {
  const globe = new THREE.Color('#f3eedf').multiplyScalar(site.bright * 1.4)
  const step = (34 / site.course.length) * 100
  for (const [from, to, side, off] of LAMPS) for (let lap = from; lap < to; lap += step) {
    const p = at(site.course, lap, side * off)
    if (!open(site)(p.x, p.z)) continue
    const k = kitAt(site, p.x, p.z, p.dx, p.dz)
    for (const turn of [0, Math.PI / 2]) k.part(0, 0, 0, turn).quad([-0.1, 0, 0], [0.1, 0, 0], [0.05, 5.2, 0], [-0.05, 5.2, 0], '#2b2a28')
    k.quad([-0.75, 4.75, 0], [0.75, 4.75, 0], [0.75, 4.85, 0], [-0.75, 4.85, 0], '#2b2a28')
    const out = site.night ? site.lamps : site.out
    for (const x of [-0.75, 0.75]) for (const turn of [0, 1]) {
      const ball = [[-0.24, 5], [0, 4.76], [0.24, 5], [0, 5.26]].map(([u, y]) => k.at([x + (turn ? 0 : u), y, turn ? u : 0]))
      out.quad(ball[0], ball[1], ball[2], ball[3], globe)
    }
  }
  const near = { ...site, free: open(site) }
  // Shut off for the race, the side streets and yards are where people leave their cars.
  parked(near, -1572, 1062, 27, 44, 26, 0.6, 5)
  parked(near, -1255, 338, 18, 20, 12, 0.7, 6)
  for (const [from, to, side, off, share] of [[46.5, 48.2, R, 8.2, 0.55], [48.6, 50.5, R, 8.4, 0.5], [9, 10, L, 8.2, 0.4], [63, 66, R, 8.2, 0.45], [1.2, 3.4, R, 9, 0.5]] as const) onlookers(near, from, to, side, off - 5.5, share)
}

/** The long pier off the park, with a paved head as the picture from above shows it. What stands on it is not known. */
function pier(site: Site) {
  const k = kitAt(site, 100, 835, 0.35, 0.94)
  k.s.y = -1.7
  const stone = '#cfc7b6'
  const way: [number, number][] = [[-112, 336], [-100, 331], [72, 772], [60, 778]]
  const head: [number, number][] = [[56, 790], [92, 758], [196, 838], [122, 925], [66, 878]]
  const flat = new Kit(site.out, site.lamps, { ...k.s, x: 0, z: 0, fx: 0, fz: 1 }, site.bright, site.night)
  for (const ring of [way, head]) flat.prism(ring, 0.01, 2.6, stone)
  for (const [x, z, w, d] of [[-28, -10, 26, 9], [14, -22, 9, 30], [22, 24, 34, 8]]) {
    k.box(x, 2.6, z, w, 3.6, d, '#ece8df', 'plain')
    k.box(x, 6.2, z, w + 1.4, 0.4, d + 1.4, '#8d979c')
  }
  for (let i = 0; i < 9; i++) k.box(-42 + i * 10, 2.6, 36, 0.2, 5, 0.2, '#d9dbda')
}

/** Blocks of flats that climb the hill behind the old town, and pale towers inland: where from and to, how many, and storeys. */
const HILL: readonly (readonly [x0: number, z0: number, x1: number, z1: number, count: number, low: number, high: number])[] = [
  [-2040, 1060, -1840, 1290, 16, 5, 9], [-1990, 1500, -1800, 1900, 18, 5, 12], [-2420, 1150, -2170, 1330, 12, 6, 12], [-2400, 1480, -2140, 1800, 14, 7, 12],
  [-2300, 760, -1900, 1040, 20, 6, 13], [-2360, 1850, -1840, 2450, 26, 5, 11], [-2560, 240, -1980, 720, 22, 11, 20], [-1900, -380, -1300, 40, 14, 12, 19], [-700, -1050, 300, -620, 14, 12, 20],
  // Along the crest left of the towers, and down the slope to the harbour.
  [-2150, 1950, -1950, 2500, 22, 6, 12], [-1930, 1900, -1740, 2560, 26, 5, 10], [-1760, 1560, -1640, 2300, 16, 4, 7], [-2300, 2450, -1800, 2900, 20, 5, 11],
]
function hill(site: Site) {
  const next = random(91)
  const [walls, faces] = [['#e6dfcd', '#d9ccb0', '#efece4', '#cdbd9c', '#e9e4d6', '#d3c8b4'], ['balcony', 'house', 'balcony', 'office'] as const]
  for (const [x0, z0, x1, z1, count, low, high] of HILL) for (let i = 0; i < count; i++) {
    const [x, z] = [x0 + (x1 - x0) * next(), z0 + (z1 - z0) * next()]
    const tall = (low + Math.floor((high - low + 1) * next() * (next() * 0.5 + 0.5))) * 3.1 + 1
    const slab = next() < 0.55 && high < 14
    const turn = 0.36 + (next() < 0.5 ? 0 : Math.PI / 2)
    if (site.course.survey(x, z).away < 150) continue
    const k = kitAt(site, x, z, Math.sin(turn), Math.cos(turn))
    k.box(0, -9, 0, slab ? 44 + next() * 22 : 19 + next() * 6, tall + 9, slab ? 13 : 18, walls[Math.floor(next() * walls.length)], faces[Math.floor(next() * faces.length)])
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
  // Dark red boards on the side of the pit wall that the track sees, with a name now and then.
  const board = layout.wall - 0.33
  sweep(shell, layout, from + 1, to - 1, [[[board, 1], [board, 0.06], '#6d1f40']], step)
  const { shapes, wide } = lettering('QUILLMOOR', 0.52)
  for (let u = from + 14; u < to - 10; u += 26) {
    shell.in(frameAt(layout, u, board - 0.02))
    for (const four of shapes) shell.patch(four.map(([a, b]) => [wide / 2 - a, b + 0.28, 0]) as unknown as Parameters<typeof shell.patch>[0], '#ffffff')
  }
  shell.in(new THREE.Matrix4())
  glass.in(new THREE.Matrix4())
}

/** How far the front row on the terrace over the garages stands from the road, and where along the lap. */
const GUESTS = { from: 100.5, to: 104.5, off: -23.7 }
function guests({ course, seats }: Site) {
  const step = (3 / course.length) * 100
  for (let lap = GUESTS.from, i = 0; lap < GUESTS.to; lap += step, i++) for (const row of [0, 1]) {
    const [a, b] = [at(course, lap, GUESTS.off - row * 1.1), at(course, lap + step, GUESTS.off - row * 1.1)]
    const y = a.y + terrace() + 0.02
    addRow(seats, [b.x, y, b.z], [a.x, y, a.z], [a.x, y + 1.7, a.z], [b.x, y + 1.7, b.z], i * -3, 3, 3 + row * 5, { full: 0.7 })
  }
}

function build(site: Site): Span[] {
  ledge(site)
  kerbs(site)
  poets(site)
  pavements(site)
  hill(site)
  pier(site)
  fountains(site)
  mast(site)
  bay(site)
  guests(site)
  // Nobody is seen on the roofs in the photos.
  watchers(site, { share: 0.3, roofs: 0 })
  painted(site, 'GLISKANE', 68, R, 7.9, 3.2)
  painted(site, 'TORMELUND', 47.68, L, 8, 3.7)
  return [screen(site), truss(site, 79, 'QUILLMOOR', 10), truss(site, 97.2, 'QUILLMOOR'), footbridge(site, 75)]
}

/** Trees in a line beside the road: laps, side, metres from the middle, metres between them, size, and kinds in turn. */
const LINES: readonly (readonly [from: number, to: number, side: -1 | 1, off: number, gap: number, size: number, ...kinds: NonNullable<Planted[3]>[]])[] = [
  // Planes along the pavements of the city.
  ...([[8.4, 35, L], [8.4, 35, R]] as const).flatMap(([a, b, side]) => [11.4, 17].map((off) => [a, b, side, off, 12, 0.68, 'broadleaf'] as const)),
  // Dark pines and planes between the two streets that run side by side, and below the gardens. These pines are bushy from low down.
  [36.4, 41.6, L, 12.5, 9, 0.62, 'pine', 'broadleaf'], [36.4, 41.6, L, 19, 9, 0.8, 'broadleaf', 'pine'],
  [70.6, 76.8, R, 15, 8, 0.66, 'broadleaf', 'pine'], [70.4, 77, R, 23, 8, 0.78, 'broadleaf', 'broadleaf', 'pine'],
  [77.4, 84.8, R, 15, 8, 0.66, 'broadleaf', 'pine'], [77.4, 84.8, R, 23, 8, 0.78, 'broadleaf', 'pine', 'broadleaf'],
  // Rows on the seafront, thinner where the stands are, and palms along the walk by the sea.
  [85, 96.4, R, 17, 10, 0.6, 'broadleaf', 'palm'], [85, 104, R, 28, 13, 0.76, 'broadleaf', 'pine', 'broadleaf'],
]

/** The pines of Baku are dark and bushy from low down, unlike any that the forests here have: a round tree in another green comes nearest. */
const planted = (x: number, z: number, size: number, kind?: Planted[3]): Planted => (kind === 'pine' ? [x, z, size, 'broadleaf', '#46583f'] : [x, z, size, kind])

/** How many trees stand on the slope over the harbour. */
const WOODS = 700

function trees(course: Course): Planted[] {
  const next = random(71)
  const out: Planted[] = []
  const add = (lap: number, off: number, size: number, kind?: Planted[3]) => {
    const p = at(course, lap, off)
    out.push(planted(p.x, p.z, size * (0.86 + next() * 0.28), kind))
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
    if (!paved) for (let i = 0; i < 4; i++) add(from + (to - from) * (0.15 + next() * 0.7), near(from) + (far(from) - near(from)) * (0.2 + next() * 0.6), 0.4 + next() * 0.45, next() < 0.35 ? 'pine' : 'broadleaf')
  }
  for (let lap = 69.4; lap < 104; lap += 11 * metre) for (const back of [WALK + 1, 5]) add(lap, shore(lap) - back, 0.72, 'palm')
  for (const [gap, ...c] of GARDENS) {
    const pts = c.flatMap((x, i) => (i % 2 ? [] : [new THREE.Vector2(x, c[i + 1])]))
    const box = new THREE.Box2().setFromPoints(pts)
    for (let x = box.min.x; x < box.max.x; x += gap) for (let z = box.min.y; z < box.max.y; z += gap) {
      const [u, v] = [x + next() * gap * 0.6, z + next() * gap * 0.6]
      if (inside(pts, u, v)) out.push(planted(u, v, 0.62 + next() * 0.34, next() < 0.35 ? 'pine' : 'broadleaf'))
    }
  }
  // The hill behind the old town is green between its houses, in clumps.
  for (let i = 0; i < 84; i++) {
    const [x, z] = [-1880 - next() * 700, 1000 + next() * 1500]
    for (let k = 0; k < 5; k++) out.push(planted(x + (next() - 0.5) * 34, z + (next() - 0.5) * 34, 0.7 + next() * 0.55, next() < 0.6 ? 'pine' : 'broadleaf'))
  }
  // Its slope over the harbour is dark with trees from the park up to the crest.
  for (let i = 0; i < WOODS; i++) {
    const down = next()
    out.push(planted(-1950 + down * 330 + next() * 40, 1500 + next() * 1150, 0.95 + next() * 0.6, next() < 0.7 ? 'pine' : 'broadleaf'))
  }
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
