import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import type { Slice } from '../env-stands'
import type { Kit, P3 } from '../landmark-kit'
import { frameAt, type PitTools } from '../pit-building'
import type { Grandstand, Own, Paint, Planted, Site } from './own'
import { at, band, frame, front, grandstand, groundName, kitAt, L, type Pair, patches, planting, plot, R, ring, write } from './parts'
import { behind, facing, low, peaks, pitHouse, screen, sheet, solid, sown, suite, yacht } from './pieces'
import type { Tier } from './terrace'
import { random } from '../textures'

/** Abu Dhabi. Places come from the map and a satellite picture, colours and heights from photographs of race weeks. */

const [TEAL, DEEP, RED, TAR] = ['#1f9d9a', '#187f80', '#c23a48', '#4a4b4e']
const [LAWN, SAND, STONE, FABRIC] = ['#55803a', '#c9b28a', '#d8cdb8', '#e6e1d6']

/** Wide run-off of tarmac as far as the wall, with broad stripes of teal along the way of the road. */
const ZONES = [
  // Outside the first corner and up the hill to the second.
  { side: R, rows: [[5.8, 9], [6.6, 26], [7.4, 42], [8.6, 34], [10, 22], [11.2, 16], [11.8, 9]] },
  { side: R, rows: [[12.2, 9], [12.9, 23], [13.8, 39], [14.6, 26], [15.4, 9]] },
  { side: L, rows: [[17.6, 9], [18.4, 25], [19.2, 39], [19.9, 51], [20.6, 39], [21.6, 21], [22.2, 9]] },
  // The hairpin, outside and in.
  { side: R, rows: [[24.2, 9], [25.2, 20], [26.2, 46], [27, 62], [27.8, 54], [28.6, 34], [29.6, 18], [30.4, 9]] },
  { side: L, rows: [[23.2, 9], [24, 12], [25, 24], [25.8, 17]] },
  { side: R, rows: [[48.2, 9], [49, 22], [49.8, 51], [50.4, 46], [51, 36], [51.7, 23], [52.4, 9]] },
  { side: L, rows: [[54, 9], [54.8, 18], [56, 20], [57, 9]] },
  // Round the outside of the banked corner.
  { side: R, rows: [[67, 9], [68, 26], [69.2, 46], [70.4, 44], [72, 36], [73.4, 24], [74.8, 18], [76, 9]] },
  { side: L, rows: [[79.2, 9], [80, 27], [81, 41], [82, 38], [82.6, 18], [83.4, 14], [84.2, 9]] },
  { side: L, rows: [[90.8, 9], [91.6, 26], [92.4, 41], [93.2, 24], [94, 9]] },
  { side: L, rows: [[94.8, 9], [95.6, 22], [96.4, 34], [97.2, 24], [98, 9]] },
] as const
const BEDS = ZONES.map(({ side, rows }) => band(side, ...rows.map(([lap, far]) => [lap, 6.4, far] as [number, number, number])))
const WALL = behind(BEDS)
const STRIPES = [[6.6, 12], [18, 27], [35, 44], [53, 62]]

/** A design sown into a lawn: a pointed oval of pale gravel, cut by green curls that swell and run out in a point like strokes of a brush. */
const CURLS: readonly (readonly [wide: number, ...path: number[]])[] = [
  [0.15, -0.3, -0.6, -0.6, -0.3, -0.7, 0.02, -0.5, 0.26, -0.15, 0.3, 0.12, 0.2], [0.13, -0.36, 0.06, -0.1, 0.1, 0.1, 0, 0.06, -0.18, -0.16, -0.25, -0.38, -0.2],
  [0.14, 0.2, 0.36, 0.42, 0.33, 0.52, 0.16, 0.42, 0, 0.22, -0.04], [0.13, 0.42, -0.6, 0.4, -0.34, 0.56, -0.16, 0.8, -0.1, 1.02, -0.16], [0.09, 0.62, 0.36, 0.76, 0.2, 0.98, 0.12], [0.07, -0.1, 0.42, 0.02, 0.4, 0.14, 0.42],
]
function swirl(x: number, z: number, r: number, turn: number, color: string): Paint[] {
  const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)]
  const p = (u: number, v: number): Pair => [x + (c * u - s * v) * r, z + (s * u + c * v) * r]
  const n = 40
  const oval = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2
    return p(Math.cos(a) * (1 + 0.08 * Math.cos(a * 3)), Math.sin(a) * 0.5 * (1 - 0.12 * Math.cos(a * 2)))
  }).flat()
  return [{ color, soft: false, area: oval }, ...CURLS.map(([wide, ...path]): Paint => {
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: path.length / 2 }, (_, i) => new THREE.Vector3(path[i * 2], path[i * 2 + 1], 0)))
    const m = 16
    const edge = (side: number) => Array.from({ length: m + 1 }, (_, i): Pair => {
      const [q, t] = [curve.getPoint(i / m), curve.getTangent(i / m)]
      const w = (wide / 2) * Math.sin(Math.PI * (0.06 + 0.88 * (i / m))) ** 0.7 * side
      return p(q.x - t.y * w, q.y + t.x * w)
    })
    return { color: LAWN, soft: false, area: [...edge(1), ...edge(-1).reverse()].flat() }
  })]
}

const PAINT: Paint[] = [
  { color: SAND, area: [-60, -455, 330, -470, 372, -280, 340, -300, -40, -262] },
  { color: LAWN, soft: true, area: [20, -690, 60, -700, 130, -640, 210, -480, 180, -482, 110, -500, 40, -580] },
  { color: LAWN, soft: true, area: [252, -842, 300, -850, 332, -800, 330, -640, 300, -612, 250, -640, 240, -700] },
  { color: LAWN, soft: true, area: [440, -655, 505, -655, 512, -330, 470, -330] },
  { color: LAWN, soft: true, area: [168, -1075, 218, -1078, 222, -960, 160, -920, 150, -990] },
  { color: LAWN, soft: true, area: [316, 392, 380, 384, 500, 392, 542, 420, 552, 470, 530, 505, 440, 480, 350, 440] },
  { color: LAWN, soft: true, area: [16, 90, 48, 96, 100, 178, 60, 190] },
  { color: LAWN, soft: true, area: [-60, -780, 0, -790, -20, -640, -70, -640] },
  ...swirl(446, 436, 56, 14, '#ded5c2'), ...swirl(100, -598, 46, -58, '#ded5c2'), ...swirl(290, -735, 34, 84, '#ded5c2'),
  // Paddock and quays of pale paving.
  { color: '#b7ae9e', area: [-60, -196, 400, -170, 400, -156, 470, -50, 612, -10, 612, -290, 560, -290, 500, -120, 290, -34, 120, -14, 0, 0, -60, -60] },
  { color: '#b7ae9e', area: [452, 262, 545, 256, 540, 60, 615, 50, 660, 300, 640, 330, 460, 330] },
  // Tarmac under it all. Its edges lie under paint or behind the walls, so they may be soft.
  ...([[0, 47.6], [52.6, 85.2], [88, 100]] as const).flatMap(([a, b]) => [L, R].map((side): Paint => ({ color: TAR, soft: true, band: band(side, [a, 6, 13], [b, 6, 13]) }))),
  ...BEDS.map((b): Paint => ({ color: TAR, soft: true, band: b })),
  ...ZONES.flatMap(({ side, rows }) => STRIPES.flatMap(([a, b], i): Paint[] => {
    const wide = rows.filter(([, far]) => far > a + 1.5)
    return wide.length < 2 ? [] : [{ color: i % 2 ? DEEP : TEAL, soft: false, band: band(side, ...wide.map(([lap, far]) => [lap, a, Math.min(b, far)] as [number, number, number])) }]
  })),
  // Red bands at the hairpin and past the chicane, in front of the wall.
  { color: RED, band: band(R, [25.8, 28, 34], [26.4, 45, 51], [27, 47, 53], [27.8, 45, 51], [28.4, 29, 35]) },
  { color: RED, band: band(R, [49.4, 28, 33], [49.9, 43, 48], [50.4, 40, 45], [51, 29, 34]) },
  { color: RED, band: band(R, [68.8, 29, 33], [70, 36, 40], [71.6, 29, 33]) },
  // A teal line follows the road nearly everywhere.
  ...([[0, 47.6], [52.6, 86], [88, 100]] as const).flatMap(([a, b]) => [L, R].map((side): Paint => ({ color: TEAL, band: band(side, [a, 5.6, 7], [b, 5.6, 7]) }))),
  { color: '#c8b893', area: ring(476, -36, 10) },
]

/** Front rows on the map, and how deep each stand is. The side is where its back is, seen along the line. */
const HAIRPIN: Pair[] = [[266, -1066], [262, -1110], [256, -1170], [249, -1224], [240, -1250], [222, -1270], [198, -1279], [176, -1276], [158, -1264], [146, -1244], [132, -1206], [114, -1158], [94, -1106], [88, -1092]]
const MAIN: Pair[] = [[25, -226], [372, -270]]
const WEST: Pair[] = [[-200, -232], [-232, -146], [-262, -62], [-264, -46], [-252, -34], [-214, -12], [-174, 12]]
const SOUTH: Pair[] = [[-42, 215], [154, 379]]
const MARINA: Pair[] = [[344, 500], [540, 591]]

const TENTED = [
  { line: HAIRPIN, deep: 26, side: R, lift: 3.2, seed: 5, full: 0.7 },
  { line: WEST, deep: 24, side: R, lift: 3.4, seed: 9, full: 0.76 },
  { line: SOUTH, deep: 26, side: R, lift: 3.2, seed: 13, full: 0.74 },
  { line: MARINA, deep: 22, side: R, lift: 3, seed: 17, full: 0.74 },
] as const

/** Two banks of seats: rows above the wall, a walkway with a dark band of boxes, and more rows over it. */
const two = (deep: number, lift: number): Tier[] => {
  const each = (deep - 4.4) / 2
  return [{ lift, walk: 1.2, deep: each, rise: each * 0.5 }, { lift: 3.2, walk: 2.4, deep: each, rise: each * 0.56 }]
}
const high = (deep: number, lift: number) => lift + 3.2 + ((deep - 4.4) / 2) * 1.06
const SEATS = ['#e8e6e0', '#e3e0d8', '#ebe9e2']
/** Blocks of seats that nobody took, about one in seven, more of them high up. */
const spare = (seed: number) => (along: number, row: number, tier: number) => random(Math.floor(along / 18) * 37 + Math.floor(row * 2.6) * 911 + tier * 5003 + seed)() < (row > 0.6 ? 0.2 : 0.1)

/** Slices of a stand cut into bays of equal width for its roofs. */
const runOf = (t: { line: readonly Pair[]; deep: number; side: -1 | 1 }, step = 6) => front(t.line, t.deep, t.side, step)

function stands(course: Course): Grandstand[] {
  const look = { concrete: '#c9c4b8' }
  return [
    grandstand(course, runOf({ line: MAIN, deep: 27, side: L }), { ...look, tiers: two(27, 3.4), seats: patches(SEATS, 3), full: 0.82, empty: spare(3), seed: 3, more: 9 }),
    ...TENTED.map((t) => grandstand(course, runOf(t), { ...look, tiers: two(t.deep, t.lift), seats: patches(SEATS, t.seed), full: t.full, empty: spare(t.seed), seed: t.seed, more: 9 })),
  ]
}

/** Cones of cloth over a stand, one for each bay, on masts behind the last row. */
function tents(site: Site, t: (typeof TENTED)[number]): Span[] {
  const run = runOf(t, 3)
  const bay = 5
  const bays = Math.floor((run.length - 1) / bay)
  const base = low(site, run)
  const k = kitAt(site, 0, 0, 0, 1, site.bright * 1.02, 0)
  const top = high(t.deep, t.lift)
  const spot = (a: number, f: number, up: number): P3 => {
    const x = Math.max(0, Math.min(run.length - 1, a * bay))
    const i = Math.min(run.length - 2, Math.floor(x))
    const [p, q] = [run[i], run[i + 1]]
    const g = -0.12 + f * 1.2
    const e = (s: Slice): [number, number] => [s.near.x + (s.far.x - s.near.x) * g, s.near.y + (s.far.y - s.near.y) * g]
    const [[px, pz], [qx, qz]] = [e(p), e(q)]
    return [px + (qx - px) * (x - i), base + top + 4.4 + up, pz + (qz - pz) * (x - i)]
  }
  peaks(k, bays, spot, { color: FABRIC, rise: 6.4, top: 0.55 })
  const steel = '#c9cccb'
  for (let a = 0; a <= bays; a++) {
    // A bent arm holds each corner from the back of the stand.
    const [back, edge, seat] = [spot(a, 1, 0), spot(a, 0, 0), spot(a, 0.86, -4.6)]
    k.beam([back[0], site.level(back[0], back[2]), back[2]], back, 0.5, steel)
    k.beam(seat, spot(a, 0.4, -0.4), 0.36, steel)
    k.beam(spot(a, 0.4, -0.4), edge, 0.26, steel)
    k.beam(seat, back, 0.3, steel)
    // Lamps hang along the front edge.
    if (site.lamps) k.box(edge[0], edge[1] - 0.8, edge[2], 1.3, 0.5, 1.1, '#fff6df', 'light')
  }
  const spans: Span[] = []
  for (let a = 0; a < bays; a += 2) {
    const [p, q] = [spot(a, 0.5, 0), spot(Math.min(bays, a + 2), 0.5, 0)]
    spans.push({ a: new THREE.Vector2(p[0], p[2]), b: new THREE.Vector2(q[0], q[2]), wide: t.deep * 1.2, low: base + top + 3.2, high: base + top + 11 })
  }
  return spans
}

/** The main stand has wings of pale cloth, one after another, that rise towards the road on white trusses. */
function wings(site: Site): Span[] {
  const run = runOf({ line: MAIN, deep: 27, side: L }, 3)
  const base = low(site, run)
  const k = kitAt(site, 0, 0, 0, 1, site.bright * 1.02, 0)
  const top = base + high(27, 3.4)
  const p = (i: number, f: number, up: number): P3 => {
    const j = Math.max(0, Math.min(run.length - 1, i))
    const [n, m] = [Math.floor(j), Math.min(run.length - 1, Math.floor(j) + 1)]
    const e = (s: Slice): [number, number] => [s.near.x + (s.far.x - s.near.x) * f, s.near.y + (s.far.y - s.near.y) * f]
    const [[ax, az], [bx, bz]] = [e(run[n]), e(run[m])]
    return [ax + (bx - ax) * (j - n), top + up, az + (bz - az) * (j - n)]
  }
  const bay = 5
  for (let i = 0; i + 1 < run.length; i += bay) {
    const [a, b, m] = [i + 0.25, i + bay - 0.25, i + bay / 2]
    // Each wing: a ridge from the back mast out to a pointed tip over the front rows.
    const [tip, tail, l0, r0, l1, r1] = [p(m, -0.3, 8.6), p(m, 1.06, 7.2), p(a, -0.02, 5.4), p(b, -0.02, 5.4), p(a, 1.04, 3.6), p(b, 1.04, 3.6)]
    for (const [q, s, t, u] of [[l0, tip, tail, l1], [tip, r0, r1, tail]] as const) sheet(k, [q, s, t, u], FABRIC)
    const mast = p(m, 1.0, 0)
    k.beam([mast[0], site.level(mast[0], mast[2]), mast[2]], p(m, 1.0, 9.6), 0.7, '#dfe1e0')
    k.beam(p(m, 1.0, 1.4), p(m, 0.3, 5.6), 0.5, '#e6e8e7')
    k.beam(p(m, 0.3, 5.6), tip, 0.36, '#e6e8e7')
    k.beam(p(m, 1.0, 9.6), p(m, 0.1, 7.9), 0.16, '#e6e8e7')
    // Floodlights in a long row under the front of the roof, turned down to the road.
    for (let j = i + 0.5; j < i + bay; j += 1) {
      k.quad(p(j - 0.3, 0.05, 4.1), p(j + 0.3, 0.05, 4.1), p(j + 0.3, -0.02, 5.2), p(j - 0.3, -0.02, 5.2), '#fffaf0', 'light')
    }
    if ((i / bay) % 2 === 0) site.glows?.push(p(m, 0, 4.6))
  }
  const out: Span[] = []
  for (let i = 0; i + 10 < run.length; i += 10) {
    const [q, s] = [p(i, 0.4, 0), p(Math.min(run.length - 1, i + 10), 0.4, 0)]
    out.push({ a: new THREE.Vector2(q[0], q[2]), b: new THREE.Vector2(s[0], s[2]), wide: 38, low: top + 2.6, high: top + 9.8 })
  }
  return out
}

/** The tower by the first corner: a white net of diamonds round a waisted shaft, and a wide dark head under a crown of white cloth. */
function tower(site: Site) {
  const k = kitAt(site, 503, -272)
  const side: [r: number, y: number][] = [[10.2, 0], [9.2, 10], [8.8, 20], [9.4, 29], [11, 37], [13, 44]]
  k.round(0, 0, 0, side.map(([r, y]) => [r - 0.35, y]), '#b9c0c4', 24)
  const n = 24
  const rows = 12
  const r = (y: number) => {
    const i = Math.max(0, side.findIndex(([, h]) => h >= y) - 1)
    const [[a, p], [b, q]] = [side[i], side[i + 1]]
    return a + ((b - a) * (y - p)) / (q - p)
  }
  const spot = (i: number, j: number): P3 => {
    const [a, y] = [(i / n) * Math.PI * 2, (44 * j) / rows]
    return [Math.cos(a) * r(y), y, Math.sin(a) * r(y)]
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
    const s = j % 2 ? 0.5 : 0
    const [a, b, c] = [spot(i + s, j), spot(i + 1 + s, j), spot(i + 0.5 + s, j + 1)]
    k.triangle(a, b, c, (i * 5 + j * 3) % 7 ? '#e2e4e3' : '#9aa7ad')
    k.beam(a, c, 0.24, '#e4e6e4')
  }
  k.round(0, 44, 0, [[13, 0], [15.6, 11]], '#26323a', 24, 'glass')
  k.round(0, 55, 0, [[16, 0], [16, 0.8], [6, 5]], FABRIC, 24)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    k.beam([Math.cos(a) * 15.6, 55, Math.sin(a) * 15.6], [Math.cos(a) * 18, 57.4, Math.sin(a) * 18], 0.5, '#e4e6e4')
  }
}

/** A white portal over the pit straight with rounded shoulders and one name on it. */
function portal(site: Site, lap: number, text: string): Span {
  const k = frame(site, lap)
  // Its right leg stands on the pit wall, clear of the lane behind it.
  const [a, b, h, t] = [-11.4, 8.4, 8.2, 2.7]
  const w = '#eceeed'
  for (const x of [a, b]) k.box(x, 0, 0, 1.7, h, 2.4, w)
  k.box((a + b) / 2, h, 0, b - a - 2, t, 2.4, w)
  for (const [x, s] of [[a, 1], [b, -1]] as const) k.prism([[x - 0.85 * s, -1.2], [x - 0.85 * s, 1.2], [x + 0.85 * s, 1.2], [x + 0.85 * s, -1.2]].map(([u, v]) => [u, v] as [number, number]), h, t, w, 'plain', w, [[x + 0.6 * s, -1.2], [x + 0.6 * s, 1.2], [x + 1.2 * s, 1.2], [x + 1.2 * s, -1.2]])
  k.box((a + b) / 2, h + 0.35, 0, b - a - 3.4, t - 0.7, 2.5, '#17191c')
  for (const s of [-1, 1]) write(site, text, 1.25, '#f7f7f4', (u, v) => k.at([(a + b) / 2 + u * s, h + 0.72 + v, s * 1.28]))
  k.box((a + b) / 2, h - 0.12, 1.25, b - a - 2.4, 0.16, 0.1, '#e0303a', 'light')
  const [p, q] = [k.at([a - 1, 0, 0]), k.at([b + 1, 0, 0])]
  return { a: new THREE.Vector2(p[0], p[2]), b: new THREE.Vector2(q[0], q[2]), wide: 2.6, low: p[1] + h - 0.2, high: p[1] + h + t + 0.2 }
}

/**
 * The hotel over the track: two bodies with floors of dark glass and white slabs, a white tube between them,
 * and one net of glass diamonds that swells over both like a cloth in the wind.
 */
const [WEST_WING, EAST_WING, GAP]: [Pair, Pair, Pair] = [[158, 90], [309, 48], [272, 62]]
function hotel(site: Site): Span[] {
  const { course } = site
  const y = course.survey(GAP[0], GAP[1]).y
  const shades = ['#93a9b0', '#a3b8be', '#879da6', '#b2c4c8', '#9bb0b6']
  const skin: Site = { ...site, out: site.shell ?? site.out }
  // Red all over at night, and violet along its lower edge, where `down` is 1.
  const lamp = (at: P3, down: number) => site.beads?.push([at[0], at[1], at[2], down > 0.97 ? '#7a3cc8' : down > 0.86 ? '#b02c78' : ['#e0203a', '#ea2a30', '#d61c30'][site.beads.length % 3]])
  /** An egg of glass: its middle, the way it lies, half its length and width, and how far round it the net hangs, in degrees either way. */
  const egg = (x: number, z: number, turn: number, a: number, b: number, mid: number, tall: number, hang: (u: number, s: number) => number, n: number, m: number) => {
    const k = kitAt(site, x, z, Math.sin(turn), Math.cos(turn), site.bright, y)
    const p = (i: number, j: number): P3 => {
      const u = Math.max(-1, Math.min(1, (i / n) * 2 - 1))
      const v = Math.max(-1, Math.min(1, (j / m) * 2 - 1))
      const r = (1 - Math.abs(u) ** 2.7) ** (1 / 2.3)
      const t = (v * hang(u, Math.sign(v)) * Math.PI) / 180
      return [u * a, mid + Math.cos(t) * tall * (0.3 + 0.7 * r) + Math.sin(u * 4.2 + 0.8) * 1.6, Math.sin(t) * b * r]
    }
    const net = kitAt(skin, x, z, Math.sin(turn), Math.cos(turn), site.bright, y)
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const c = shades[(i * 7 + j * 3 + ((i * j) % 5)) % 5]
      const [q, s, t, w] = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)]
      if ((i + j) % 2) {
        net.triangle(q, s, t, c, 'plain')
        net.triangle(q, t, w, shades[(i + j) % 5], 'plain')
        net.beam(q, t, 0.3, '#e6ecec')
      } else {
        net.triangle(q, s, w, c, 'plain')
        net.triangle(s, t, w, shades[(i + j * 2) % 5], 'plain')
        net.beam(s, w, 0.3, '#e6ecec')
      }
      if (j === 0) net.beam(q, s, 0.5, '#e9eeee')
      if (j === m - 1) net.beam(w, t, 0.5, '#e9eeee')
    }
    // A lamp on every crossing of the net, a little way off the glass.
    for (let i = 1; i < n; i++) for (let j = 0; j <= m; j++) {
      const [u, h, v] = p(i, j)
      const out = Math.hypot(h - mid, v) || 1
      lamp(net.at([u, h + ((h - mid) / out) * 0.7, v + (v / out) * 0.7]), Math.abs((j / m) * 2 - 1))
    }
    return k
  }
  // The long wing on land, whose net floats over its floors like the peak of a cap, and the egg in the harbour.
  const tilt = Math.atan2(40, 190)
  const long = egg(WEST_WING[0], WEST_WING[1], tilt, 104, 37, 15, 21, (u, s) => (s > 0 ? 84 + 20 * Math.sin(u * 3.1 + 0.7) : 92 + 12 * Math.sin(u * 2.6)), 40, 18)
  const round = egg(EAST_WING[0], EAST_WING[1], Math.PI / 2, 68, 24, 24, 20, (u) => 118 + 8 * Math.cos(u * 3), 26, 22)
  const floors = (k: ReturnType<typeof kitAt>, a: number, b: number, from: number, count: number, squash = 1) => {
    const outline = (grow: number): Pair[] => Array.from({ length: 28 }, (_, i) => {
      const t = (i / 28) * Math.PI * 2
      const e = (v: number) => Math.sign(v) * Math.abs(v) ** 0.62
      return [e(Math.cos(t)) * (a + grow), e(Math.sin(t)) * (b + grow) * squash]
    })
    for (let f = 0; f < count; f++) {
      k.prism(outline(-1.6), from + f * 3.7, 3.7, '#4b5d67', 'glass', 'none')
      k.prism(outline(0), from + f * 3.7, 0.7, '#eef0ee')
    }
    k.prism(outline(0), from + count * 3.7, 0.8, '#eef0ee')
  }
  floors(long, 88, 23, 6.5, 6)
  floors(round, 54, 14, 7, 7)
  // White feet: a terrace with a curved wall under the long wing, and columns in the water under the other.
  long.prism(Array.from({ length: 30 }, (_, i): Pair => [Math.cos((i / 30) * Math.PI * 2) * 94, Math.sin((i / 30) * Math.PI * 2) * 25]), 0, 5.6, '#eceeec', 'plain')
  for (let u = -78; u <= 78; u += 13) long.beam([u, 5, 24], [u + 7, 14, 31], 0.5, '#e6eae9')
  for (let u = -44; u <= 44; u += 11) for (const v of [-10, 10]) round.beam([u, -4, v], [u * 1.06, 8, v * 1.1], 1.1, '#dfe4e4')
  // The net runs on across the gap as a saddle, high over the road.
  const from = long.at([90, 0, 0])
  const to = round.at([0, 0, -14])
  const way = Math.hypot(to[0] - from[0], to[2] - from[2])
  const [dx, dz] = [(to[0] - from[0]) / way, (to[2] - from[2]) / way]
  const k = kitAt(site, from[0], from[2], dx, dz, site.bright, y)
  const net = kitAt(skin, from[0], from[2], dx, dz, site.bright, y)
  const saddle = (i: number, j: number): P3 => {
    const [f, t] = [i / 10, (((j / 10) * 2 - 1) * 78 * Math.PI) / 180]
    const waist = 0.72 + 0.6 * (f - 0.5) ** 2 * 2
    return [Math.sin(t) * 20 * waist, 21 + Math.cos(t) * 11 * (0.86 + 0.5 * (f - 0.5) ** 2), f * way]
  }
  for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) {
    const [q, s, t, w] = [saddle(i, j), saddle(i + 1, j), saddle(i + 1, j + 1), saddle(i, j + 1)]
    net.quad(q, s, t, w, shades[(i * 2 + j * 3) % 5])
    net.quad(w, t, s, q, '#74858c')
    net.beam((i + j) % 2 ? q : s, (i + j) % 2 ? t : w, 0.3, '#e6ecec')
    lamp(net.at([q[0] * 1.03, q[1] + 0.6, q[2]]), Math.abs(j / 5 - 1))
  }
  // The tube below it, white and round, with a long dark window on either side.
  const tube = (z: number, t: number): P3 => [Math.cos(t) * 5.2, 12.2 + Math.sin(t) * 3.4 * (1 + 0.22 * Math.cos((z / way) * Math.PI * 2)), z]
  for (let i = 0; i < 8; i++) for (let j = 0; j < 12; j++) {
    const [z0, z1, a, b] = [(way * i) / 8, (way * (i + 1)) / 8, (j / 12) * Math.PI * 2, ((j + 1) / 12) * Math.PI * 2]
    k.quad(tube(z0, b), tube(z1, b), tube(z1, a), tube(z0, a), '#e2e5e4')
  }
  // A long window of blue glass lies in the curve of either side, pointed at its ends, with the evening sky in its lower half.
  const face = (z: number, t: number): P3 => {
    const [x, h, w] = tube(z, t)
    return [x + Math.cos(t) * 0.06, h + Math.sin(t) * 0.06, w]
  }
  const panes = 14
  for (const side of [0, Math.PI]) for (let i = 0; i < panes; i++) for (let j = 0; j < 4; j++) {
    const glass = (a: number, b: number) => {
      const u = (a / panes) * 2 - 1
      return face(way * (0.5 + u * 0.4), side + ((b / 4) * 2 - 1) * 0.5 * Math.sqrt(Math.max(0, 1 - u * u)))
    }
    k.quad(glass(i, j + 1), glass(i + 1, j + 1), glass(i + 1, j), glass(i, j), ['#a9b9cf', '#5f7cb4', '#34509a', '#2a4186'][side ? 3 - j : j])
    if (i && i % 2 === 0 && j === 0) for (let m = 0; m < 4; m++) k.beam(glass(i, m), glass(i, m + 1), 0.12, '#e3e8ea')
  }
  const v = (p: P3) => new THREE.Vector2(p[0], p[2])
  return [{ a: v(from), b: v(to), wide: 34, low: y + 8.4, high: y + 34 }]
}

/** Boats lie side by side with their sterns to a quay: from, to, the way the bows point, and lengths. */
const QUAYS: readonly (readonly [x0: number, z0: number, x1: number, z1: number, bx: number, bz: number, long: number, gap: number])[] = [
  // The basin north of the hotel, in front of the pits, and the quays round the wide one to the south-east.
  [138, -112, 280, -132, 0, 1, 17, 7.5], [150, -40, 274, -56, 0, -1, 19, 8], [322, -146, 372, -150, 0, 1, 24, 9], [384, -110, 392, -42, -1, 0, 28, 10],
  [404, -28, 476, -20, 0, 1, 34, 12], [312, 108, 318, 40, 1, 0, 20, 8.5], [206, 176, 302, 160, 0, 1, 15, 6], [198, 186, 214, 262, 1, -0.2, 18, 7],
  [226, 292, 290, 318, 0.3, -1, 22, 8], [310, 322, 440, 304, 0, -1, 30, 11], [446, 262, 510, 250, 0, -1, 38, 14], [518, 236, 522, 76, -1, 0, 40, 14],
  // Large ones along the outer quay, behind the wall of the long bend.
  [640, 160, 660, 420, 1, 0, 46, 17],
]

/** How high the water of the harbour stands. */
const SEA = -1.55

/** The outline of a hull, from its stern: metres long and wide, and how far back from the bow it begins to narrow. */
const hull = (long: number, wide: number, full = 0.28): Pair[] => [[-wide * 0.42, -long / 2], [wide * 0.42, -long / 2], [wide / 2, 0], [wide * 0.38, long * full], [0, long / 2], [-wide * 0.38, long * full], [-wide / 2, 0]]
const smaller = (foot: readonly Pair[], wide: number, long = wide): Pair[] => foot.map(([x, z]) => [x * wide, z * long])
const [CREAM, PANE, SMOKE, TEAK] = ['#e4e6e4', '#26323a', '#4d5c66', '#b08a5e']

/** One boat of the marina. No two neighbours are of the same kind: sailing boats, cruisers with a deck on the roof, open boats under an awning, floating houses, and long yachts of three decks. */
function boat(k: Kit, l: number, n: number) {
  const dark = n % 9 === 4
  const side = dark ? '#22344b' : n % 7 === 5 ? '#c9d0d3' : CREAM
  if (l > 24) {
    const w = l * 0.19
    const [h, deck] = [l * 0.075 + 0.8, l * 0.052 + 0.5]
    k.prism(smaller(hull(l, w), 0.8, 0.95), 0.02, h, side, 'plain', TEAK, hull(l, w))
    k.prism(smaller(hull(l, w), 0.83, 0.6).map(([x, z]) => [x, z - l * 0.06]), h, deck, SMOKE, 'plain', CREAM)
    for (const [i, long] of [0.6, 0.44, 0.26].entries()) {
      const y = h + deck * (i + 1)
      // Each deck reaches out over the glass below it, and further back.
      k.prism(smaller(hull(l, w), 0.9 - i * 0.12, long + 0.05).map(([x, z]) => [x, z - l * (0.07 + i * 0.02)]), y - 0.14, 0.34, CREAM)
      if (i < 2) k.prism(smaller(hull(l, w), 0.74 - i * 0.12, long - 0.14).map(([x, z]) => [x, z - l * (0.05 + i * 0.02)]), y + 0.2, deck - 0.34, SMOKE, 'plain', CREAM)
    }
    // The decks at the stern are lit for the evening.
    for (const i of [1, 2]) k.box(0, h + deck * i - 0.22, -l * (0.37 - i * 0.08), w * 0.5, 0.1, 0.8, '#ffdca8', 'light')
    const top = h + deck * 3
    k.beam([0, top, -l * 0.1], [0, top + l * 0.1, -l * 0.13], 0.5, CREAM)
    k.beam([-w * 0.24, top + l * 0.05, -l * 0.11], [w * 0.24, top + l * 0.05, -l * 0.11], 0.3, CREAM)
    for (const s of [-1, 1]) k.dome(s * w * 0.2, top + l * 0.055, -l * 0.11, w * 0.07, w * 0.1, '#e6e6e4', 8)
    return
  }
  const kind = n % 7
  if (kind === 0 || kind === 4) {
    // A sailing boat with its sail rolled up on the boom under a blue cover.
    const [w, h] = [l * 0.24, 0.7 + l * 0.05]
    k.prism(smaller(hull(l, w, 0.2), 0.7, 0.88), 0.02, h, side, 'plain', TEAK, hull(l, w, 0.2))
    k.prism(smaller(hull(l * 0.42, w * 0.56), 1), h, 0.6, CREAM)
    const tall = l * 1.3
    k.beam([0, h, l * 0.07], [0, h + tall, l * 0.05], 0.2, '#e4e6e5')
    k.beam([0, h + 1.5, l * 0.05], [0, h + 1.6, -l * 0.36], 0.42, n % 2 ? '#29548c' : '#d8d2c2')
    k.beam([-l * 0.07, h + tall * 0.55, l * 0.055], [l * 0.07, h + tall * 0.55, l * 0.055], 0.1, '#e4e6e5')
    for (const [x, z] of [[0, l * 0.48], [0, -l * 0.48], [w * 0.45, 0], [-w * 0.45, 0]]) k.beam([0, h + tall * 0.97, l * 0.05], [x, h, z], 0.05, '#c3c8ca')
  } else if (kind === 2) {
    // An open boat: seats, a windscreen and an awning on a bent frame.
    const s = l * 0.62
    const w = s * 0.34
    k.prism(smaller(hull(s, w), 0.72, 0.9), 0.02, 1.15, n % 4 ? side : '#274a86', 'plain', '#c49a66', hull(s, w))
    k.box(0, 1.15, s * 0.16, w * 0.62, 0.5, s * 0.22, CREAM)
    k.quad([-w * 0.3, 1.3, s * 0.05], [w * 0.3, 1.3, s * 0.05], [w * 0.25, 2, -s * 0.02], [-w * 0.25, 2, -s * 0.02], PANE)
    for (const a of [-1, 1]) k.beam([a * w * 0.36, 1.1, -s * 0.14], [a * w * 0.3, 2.9, -s * 0.06], 0.1, '#e8eae8')
    k.box(0, 2.9, -s * 0.12, w * 0.74, 0.1, s * 0.3, n % 3 ? '#2d5c9c' : '#e6dfca')
  } else if (kind === 6) {
    // A house on two floats, all windows.
    const [w, s] = [l * 0.36, l * 0.8]
    for (const a of [-1, 1]) k.box(a * w * 0.32, 0.02, 0, w * 0.24, 1, s, CREAM)
    k.box(0, 1, 0, w, 0.25, s, CREAM)
    k.box(0, 1.25, -s * 0.03, w * 0.84, 2.3, s * 0.68, PANE)
    k.box(0, 3.55, 0, w * 0.96, 0.3, s * 0.84, CREAM)
    k.box(0, 3.85, -s * 0.04, w * 0.6, 2, s * 0.4, PANE)
    k.box(0, 5.85, -s * 0.02, w * 0.74, 0.2, s * 0.56, CREAM)
    for (const a of [-1, 1]) for (const v of [-0.36, -0.12, 0.12, 0.3]) k.box(a * w * 0.43, 1.25, s * v, 0.3, 2.3, 0.5, CREAM)
  } else if (kind === 5) {
    // A cruiser with a second wheel on the roof, under an arch.
    const w = l * 0.29
    const h = 1 + l * 0.06
    k.prism(smaller(hull(l, w), 0.76, 0.9), 0.02, h, side, 'plain', CREAM, hull(l, w))
    k.prism(smaller(hull(l * 0.62, w * 0.82), 1), h, 0.7, CREAM)
    k.prism(smaller(hull(l * 0.6, w * 0.8), 1), h + 0.7, 1, PANE, 'plain', CREAM, smaller(hull(l * 0.5, w * 0.72), 1))
    k.box(0, h + 1.7, -l * 0.06, w * 0.8, 0.7, l * 0.34, CREAM, 'plain', TEAK)
    for (const a of [-1, 1]) k.beam([a * w * 0.38, h + 1.7, -l * 0.2], [a * w * 0.3, h + 3.9, -l * 0.1], 0.26, CREAM)
    k.box(0, h + 3.8, -l * 0.08, w * 0.72, 0.16, l * 0.26, n % 2 ? '#e4ddc8' : CREAM)
  } else yacht(k, l, side)
}

/** Boats at floating walkways of pale planks: a long one beside the quay, short ones between the boats, and dark piles with white caps at their ends. */
function harbour(site: Site) {
  // Beside a house nothing is free either, so there has to be water a few metres round it too.
  const afloat = (x: number, z: number) => (site.clear?.(x, z) ?? true) && [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].every(([a, b]) => !site.free(x + a, z + b))
  let n = 0
  for (const [x0, z0, x1, z1, bx, bz, long, gap] of QUAYS) {
    const wide = Math.hypot(x1 - x0, z1 - z0)
    const b = Math.hypot(bx, bz)
    const spot = (u: number, out: number): Pair => [x0 + ((x1 - x0) * u) / wide + (bx / b) * out, z0 + ((z1 - z0) * u) / wide + (bz / b) * out]
    const at2 = (u: number, out: number) => { const [x, z] = spot(u, out); return afloat(x, z) && site.course.survey(x, z).away > 13 ? kitAt(site, x, z, bx / b, bz / b, site.bright * 1.1, SEA) : null }
    const planks = '#cfc6b2'
    for (let u = 0; u < wide; u += gap) at2(u + gap / 2, 0.6)?.box(0, 0, 0, gap + 0.1, 0.55, 2.4, planks)
    for (let u = gap / 2, i = 0; u < wide; u += gap, i++) {
      n++
      if (i % 2 === 0) {
        const reach = Math.min(long * 0.72, 18)
        const k = at2(u - gap / 2, 1.8 + reach / 2)
        k?.box(0, 0, 0, 1.3, 0.5, reach, planks)
        k?.box(0, 0.5, -reach / 2 + 1, 0.35, 1, 0.35, '#eceae2')
        k?.cylinder(0, 0, reach / 2 + 0.4, 0.26, 3.2, '#2a2d2f', 6)
        k?.round(0, 3.2, reach / 2 + 0.4, [[0.28, 0], [0.02, 0.7]], '#eceae2', 6)
      }
      if (n % 11 === 0) continue
      const l = long * (0.72 + ((n * 7) % 10) * 0.055)
      const k = at2(u, l / 2 + 2.4)
      if (k) boat(k, l, n)
    }
  }
}

/** Low houses round the harbour: sand-coloured walls, pergolas on the roofs, some with a dome. */
const VILLAS: readonly (readonly [x: number, z: number, w: number, d: number, h: number])[] = [
  [568, 30, 30, 26, 9], [560, 210, 34, 40, 9], [556, 300, 44, 24, 8], [596, 330, 30, 24, 8], [430, -150, 44, 40, 11], [470, -100, 26, 34, 9], [520, -70, 28, 60, 9],
]

function build(site: Site): Span[] {
  const spans = [...wings(site), ...TENTED.flatMap((t) => tents(site, t)), portal(site, 0.75, 'KYRVANTA'), ...hotel(site)]
  tower(site)
  harbour(site)
  for (const [i, [x, z, w, d, h]] of VILLAS.entries()) {
    if (!site.free(x, z)) continue
    const k = kitAt(site, x, z)
    k.box(0, 0, 0, w, h, d, i % 2 ? '#d6b98d' : '#cdae82', 'house')
    k.box(w * 0.2, h, -d * 0.2, w * 0.4, 3, d * 0.4, '#d6b98d')
    k.dome(-w * 0.25, h, -d * 0.2, 3.4, 4, '#dcc296', 12)
    for (let u = -w * 0.4; u <= w * 0.4; u += 4) k.box(u, h + 2.6, d * 0.25, 0.3, 0.3, d * 0.4, '#5a3d2c')
    for (const u of [-w * 0.4, w * 0.4]) for (const v of [d * 0.06, d * 0.44]) k.box(u, h, v, 0.35, 2.6, 0.35, '#5a3d2c')
  }
  // White tents and decks of guests between the stands, and screens where the stands look.
  for (const [i, [x, z, tx, tz, w, d]] of ([[290, 470, 330, 440, 44, 12], [70, -500, 70, -420, 40, 12], [430, -560, 380, -560, 60, 14], [280, -930, 240, -930, 70, 14], [-96, -600, -40, -590, 60, 14]] as const).entries()) if (site.free(x, z)) suite(site, facing(site, x, z, tx, tz), w, d, { floors: 2, roof: FABRIC, trim: '#f0efea' }, 40 + i)
  for (const [x, z, tx, tz] of [[196, -1110, 190, -1270], [420, 430, 440, 560], [-150, -120, -260, -60], [60, 180, 20, 300], [110, -196, 110, -260]] as const) if (site.free(x, z)) spans.push(screen(facing(site, x, z, tx, tz), 13, 7.4, 7))
  spans.push(...masts(site))
  groundName(site, 'YAS ISLAND', 192, -1218, 9, 180, '#eef3f1')
  groundName(site, 'YAS MARINA', 578, 520, 9, 128, '#eef3f1')
  groundName(site, 'ABU DHABI', 432, -300, 8, 250, '#eef3f1')
  return spans
}

/**
 * Tall slim masts all round the circuit. Each carries four arms, one over the other and the widest on top, with
 * floodlights under dark hoods that all look down at the road.
 */
function masts(site: Site): Span[] {
  const { course } = site
  const spans: Span[] = []
  for (let i = 0; i < 74; i++) {
    const lap = (i / 74) * 100 + 0.4
    if ((lap > 84.5 && lap < 90) || lap < 4) continue
    const s = i % 2 ? 1 : -1
    const wall = behind(BEDS, 9)(lap, s) ?? 19
    const p = at(course, lap, s * wall)
    if (!site.free(p.x, p.z) || course.survey(p.x, p.z).away < 13) continue
    const c = at(course, lap, 0)
    const k = facing(site, p.x, p.z, c.x, c.z)
    const steel = '#7f8484'
    const tall = 31 + (i % 3)
    k.prism([[-0.32, -0.32], [0.32, -0.32], [0.32, 0.32], [-0.32, 0.32]], 0, tall, steel, 'plain', steel, [[-0.16, -0.16], [0.16, -0.16], [0.16, 0.16], [-0.16, 0.16]])
    for (const [r, n] of [6, 5, 4, 3].entries()) {
      const [y, w] = [tall - 0.3 - r * 1.25, (n - 1) * 1.15]
      k.box(0, y, 0.2, w + 0.4, 0.14, 0.14, '#33383a')
      for (let j = 0; j < n; j++) {
        const x = -w / 2 + (w * j) / (n - 1)
        // The hood, and the lamp in it, which leans towards the road.
        k.quad([x - 0.5, y - 0.1, 0.1], [x + 0.5, y - 0.1, 0.1], [x + 0.5, y + 0.3, 1.2], [x - 0.5, y + 0.3, 1.2], '#24282a')
        k.quad([x - 0.44, y - 0.62, 0.3], [x + 0.44, y - 0.62, 0.3], [x + 0.44, y + 0.2, 1.16], [x - 0.44, y + 0.2, 1.16], '#fff8e8', 'light')
      }
    }
    site.glows?.push(k.at([0, tall - 2, 1.4]))
    // Cameras keep out of the way of the pole.
    spans.push({ a: new THREE.Vector2(p.x - 0.2, p.z), b: new THREE.Vector2(p.x + 0.2, p.z), wide: 4.5, low: p.y - 1, high: p.y + tall })
  }
  return spans
}

function pits(tools: PitTools) {
  const { layout: l, shell } = tools
  const top = pitHouse(tools, { floors: [{ tall: 4, out: 1.2 }, { tall: 4, out: 2.2 }, { tall: 4, out: 3.4 }], wall: STONE, slab: '#ded6c6', sill: '#5a3f8c', post: STONE, roof: '#c4bba8', full: 1, eave: -9 })
  // Cones of cloth over the terrace on the roof.
  const bays = Math.max(2, Math.round((l.to - l.from) / 17))
  const kit = { quad: (a: P3, b: P3, c: P3, d: P3, color: string) => shell.patch([[...a], [...b], [...c], [...d]], color).patch([[...d], [...c], [...b], [...a]], color), beam: (a: P3, b: P3, thick: number, color: string) => shell.bar([...a], [...b], thick / 2, color) }
  const place = (a: number, f: number, up: number): P3 => {
    const v = new THREE.Vector3().setFromMatrixPosition(frameAt(l, l.from + ((l.to - l.from) * a) / bays, l.front - 6 + f * 17, top + 4.2 + up))
    return [v.x, v.y, v.z]
  }
  shell.in(new THREE.Matrix4())
  peaks(kit, bays, place, { color: FABRIC, rise: 5.6 })
  for (let i = 0; i <= bays; i++) for (const f of [0.34, 0.98]) shell.in(frameAt(l, l.from + ((l.to - l.from) * i) / bays, l.front - 6 + f * 17, top)).box([0, 2.1, 0], [0.35, 4.3, 0.35], '#e4e4df')
}

/** The low buildings between the last corners and the pits, in the pale stone of the pit building: windows and doors under a deep shade, and what cools them on the roof. */
function lodge(site: Site, b: Block): boolean {
  const { k, w, d } = plot(site, b)
  const h = 5.4
  k.box(0, 0, 0, w, h, d, STONE)
  k.box(0, 0, 0, w + 0.16, 0.7, d + 0.16, '#a89c86')
  k.box(0, h, 0, w + 0.5, 0.6, d + 0.5, '#e2dac9')
  const bays = Math.max(2, Math.round(w / 4))
  for (const s of [-1, 1]) {
    // A roof of slats on posts keeps the sun off the glass.
    k.box(0, 3.7, s * (d / 2 + 1.2), w - 0.6, 0.22, 2.4, '#efe9dc')
    for (let i = 0; i <= bays; i++) k.box(-w / 2 + 0.6 + ((w - 1.2) * i) / bays, 0, s * (d / 2 + 2.2), 0.2, 3.7, 0.2, '#efe9dc')
    for (let i = 0; i < bays; i++) {
      const [x, z] = [-w / 2 + (w * (i + 0.5)) / bays, s * (d / 2 + 0.03)]
      const open = (i + (s > 0 ? 1 : 0)) % 3 === 0
      k.box(x, open ? 0 : 0.95, z, w / bays - 1.3, open ? 2.7 : 1.9, 0.12, open ? '#5b4636' : '#33464c')
      k.box(x, 4.25, z, w / bays - 1.3, 0.6, 0.12, '#33464c')
    }
  }
  for (const s of [-1, 1]) for (const v of [-0.22, 0.22]) k.box(s * (w / 2 + 0.03), 1.1, v * d, 0.12, 2.2, d * 0.24, '#33464c')
  for (let u = -w / 2 + 2.5; u < w / 2 - 2; u += 5) k.box(u, h + 0.6, -d * 0.12, 2.2, 1.1, 1.6, '#b9bab6')
  return true
}

function house(site: Site, b: Block): boolean {
  const { x, y: z } = b.box.getCenter(new THREE.Vector2())
  // The base of the tower: a long white hall with a curved roof. Ours stands on it.
  if (Math.hypot(x - 503, z + 272) < 26) return true
  // And the hotel, which the map has as blocks.
  if ((x > 56 && x < 262 && z > 34 && z < 140) || (x > 284 && x < 334 && z > -22 && z < 120)) return true
  if (VILLAS.some(([vx, vz, w, d]) => Math.abs(x - vx) < w / 2 && Math.abs(z - vz) < d / 2)) return true
  // Homes of the teams stand in a row on the quay behind the pits: white boxes with a glass front to the water.
  if (x > 95 && x < 392 && z > -176 && z < -128) {
    const { k, w, d } = plot(site, b)
    k.box(0, 0, 0, w, 7.4, d, '#e6e1d6', 'suite')
    k.box(0, 7.4, 0, w + 1.6, 0.6, d + 1.6, '#e4e0d6')
    return true
  }
  if (z > -330 && z < 60 && x > -200 && x < 130) {
    // The map has a hut where the run-off is.
    const s = site.course.survey(x, z)
    const [l, r] = [L, R].map((side) => site.course.at(s.progress, side * 5)).map((p) => Math.hypot(p.x - x, p.z - z))
    if (s.away < (WALL(s.progress * 100, l < r ? L : R) ?? 0)) return true
    return lodge(site, b)
  }
  return false
}

function solids(course: Course): Block[] {
  return [
    solid(course, 503, -272, 1, 0, 24, 24, 58),
    solid(course, WEST_WING[0], WEST_WING[1], Math.sin(Math.atan2(40, 190)), Math.cos(Math.atan2(40, 190)), 180, 52, 36), solid(course, EAST_WING[0], EAST_WING[1], 1, 0, 128, 44, 44),
    ...VILLAS.map(([x, z, w, d, h]) => solid(course, x, z, 0, 1, w, d, h)),
  ]
}

function trees(course: Course): Planted[] {
  const out = planting(course, [
    // Date palms behind the crowd on the long straight, along the quays and round the lawns.
    [10, 1, 'palm', 72, -1050, -4, -830, -70, -650], [10, 1, 'palm', -96, -560, -170, -320], [12, 0.95, 'palm', 88, -1030, 14, -820],
    [9, 1, 'palm', -60, 160, 60, 260, 200, 372, 330, 450], [10, 1, 'palm', 210, 335, 300, 345, 470, 338, 560, 348], [10, 0.95, 'palm', 150, -22, 270, -30],
    [10, 1, 'palm', 430, -640, 470, -340], [10, 0.95, 'palm', 280, -880, 290, -650], [12, 0.9, 'palm', -290, -200, -300, 20, -190, 60], [11, 0.95, 'palm', 620, 60, 660, 300, 640, 560],
    [10, 0.95, 'palm', 20, -470, 300, -480], [12, 0.9, 'palm', -20, 260, 180, 430, 340, 540, 540, 640], [11, 0.95, 'palm', 556, -640, 560, -300], [11, 0.9, 'palm', 170, -940, 176, -1060],
  ], [[60, -560, 40, 12, 0.7, 'palm'], [-40, -700, 30, 14, 0.8, 'palm'], [420, 420, 26, 5, 0.6, 'palm'], [40, 150, 26, 9, 0.8, 'palm']], 77, 10)
  // Mangroves and planted belts on the west of the island.
  const belts = sown(-420, -1050, -210, -120, 260, 83, (x, z) => x < -200 - Math.max(0, (-z - 700) * 0.1)).map(([x, z], i): Planted => [x, z, 0.4 + (i % 5) * 0.06, i % 4 ? 'broadleaf' : 'palm'])
  return [...out, ...belts].filter(([x, z]) => {
    const s = course.survey(x, z)
    return s.away > (behind(BEDS, 5)(s.progress * 100, 1) ?? 12) - 1 && s.away > (behind(BEDS, 5)(s.progress * 100, -1) ?? 12) - 1
  })
}

/** Long runs of one name: black on the straights, navy and yellow at the ends of them. */
function board(lap: number, side: -1 | 1): number | null {
  const l = ((lap % 100) + 100) % 100
  if (l > 97 || l < 6) return 7
  if (l > 6 && l < 11.6) return 7
  if (l > 24 && l < 30.6) return 4
  if (l > 33 && l < 47) return 1
  if (l > 48.4 && l < 52.6) return 8
  if (l > 54 && l < 66) return side > 0 ? 8 : 1
  if (l > 67 && l < 76) return 1
  if (l > 79 && l < 84.4) return 4
  if (l > 90.4 && l < 96.6) return 1
  return Math.floor(l / 1.3) % 2 ? null : 1
}

export const YAS_MARINA: Own = {
  tarmac: [], paint: PAINT, bare: BEDS,
  stands, house, build, solids, trees, board, pits,
  wall: WALL,
}
