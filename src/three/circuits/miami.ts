import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import { type Kit, type P3, rect } from '../landmark-kit'
import { inside } from '../mesh'
import { frameAt, type PitTools } from '../pit-building'
import type { Grandstand, Own, Paint, Planted, Site } from './own'
import { at, band, beside, front, gabled, grandstand, groundName, kitAt, L, lane, type Pair, patches, planting, plot, R, ring, shed, write } from './parts'
import { behind, canopy, crossing, facing, hall, low, parked, people, pitHouse, screen, solid, sown, suite, towers, yacht } from './pieces'
import type { Tier } from './terrace'
import { random } from '../textures'

/**
 * Miami in race week. A satellite picture taken in a race week, and photographs laid over the map, give the
 * places. Heights and shapes come from photographs.
 */

const [AQUA, DEEP, NAVY, INK, TAR] = ['#17a4b5', '#0d7486', '#142a5e', '#15171a', '#55565a']
const [LAWN, SAND, PAVING, LOT] = ['#41612d', '#dccfae', '#a9a294', '#6f6a66']
const [WHITE, TEAL, PINK] = ['#e4e6e6', '#1f9aa5', '#e6b0c6']

/** Painted run-off, from the road outwards. */
const AQUA_BANDS = [
  band(L, [6, 5.5, 9], [6.6, 5.5, 19], [7, 5.5, 25], [7.3, 5.5, 48], [7.6, 5.5, 74], [8, 5.5, 62], [8.5, 5.5, 34], [9, 5.5, 15], [9.6, 5.5, 9]),
  band(R, [5.4, 5.5, 8], [6.2, 5.5, 14], [6.8, 5.5, 24], [7.2, 5.5, 28], [7.6, 5.5, 24], [8.2, 5.5, 14], [8.8, 5.5, 9]),
  band(R, [20.2, 5.5, 8], [21, 5.5, 15], [22, 5.5, 24], [23, 5.5, 26], [24, 5.5, 20], [24.8, 5.5, 9]),
  band(L, [23.2, 5.5, 8], [23.9, 5.5, 20], [24.4, 5.5, 42], [25, 5.5, 45], [25.6, 5.5, 34], [26.2, 5.5, 16], [26.8, 5.5, 8]),
  band(R, [25.6, 5.5, 8], [26.6, 5.5, 14], [27.3, 5.5, 24], [28, 5.5, 39], [28.8, 5.5, 45], [29.5, 5.5, 42], [30.2, 5.5, 38], [31, 5.5, 34], [31.6, 5.5, 20], [32.3, 5.5, 8]),
  band(L, [26.6, 5.5, 8], [27.4, 5.5, 11], [28.6, 5.5, 12], [30.6, 5.5, 11], [31.6, 5.5, 8]),
  band(R, [57, 5.5, 8], [57.5, 5.5, 14], [57.9, 5.5, 36], [58.3, 5.5, 70], [58.8, 5.5, 58], [59.2, 5.5, 22], [59.7, 5.5, 8]),
  band(L, [57.8, 5.5, 8], [58.4, 5.5, 14], [58.9, 5.5, 22], [59.3, 5.5, 13], [59.8, 5.5, 8]),
  band(R, [63.2, 5.5, 8], [63.8, 5.5, 12], [64.4, 5.5, 12], [65, 5.5, 8]),
  band(L, [63.2, 5.5, 8], [63.8, 5.5, 11], [64.4, 5.5, 12], [65, 5.5, 8]),
  band(R, [89.2, 5.5, 8], [89.8, 5.5, 14], [90.2, 5.5, 40], [90.55, 5.5, 74], [90.9, 5.5, 48], [91.3, 5.5, 20], [91.8, 5.5, 8]),
  band(R, [92.4, 5.5, 8], [93, 5.5, 14], [94, 5.5, 24], [95, 5.5, 25], [96, 5.5, 25], [97, 5.5, 31], [97.6, 5.5, 28], [98.2, 5.5, 10]),
]
/** Tarmac behind the kerbs that nobody painted. */
const APRONS = [
  band(L, [59.6, 6, 8], [60.2, 6, 17], [61, 6, 19], [61.9, 6, 16], [62.7, 6, 8]),
  band(R, [65.5, 6, 8], [66.2, 6, 20], [66.7, 6, 15], [67.3, 6, 8]),
]
/** A strip of aqua runs beside the road for most of the lap. */
const EDGES = ([[0, 20.2], [32.3, 58], [59.8, 66], [98.2, 100]] as const).flatMap(([a, b]) => [L, R].flatMap((side) => {
  // Not where a wider field of the same colour takes its place.
  const fields = AQUA_BANDS.filter((f) => f.side === side).map(({ rows }) => [rows[0][0], rows[rows.length - 1][0]] as const).filter(([from, to]) => to > a && from < b).sort((p, q) => p[0] - q[0])
  const cuts: number[] = [a, ...fields.flat(), b]
  return Array.from({ length: cuts.length / 2 }, (_, i) => [cuts[i * 2], cuts[i * 2 + 1]]).filter(([from, to]) => to > from).map(([from, to]) => band(side, [from, 5.5, 8.6], [to, 5.5, 8.6]))
}))

/** The shadow of a palm leaf, as it is painted on the aqua: a bent rib with narrow leaflets. */
function frond(x: number, z: number, long: number, turn: number): Paint[] {
  const a = THREE.MathUtils.degToRad(turn)
  const p = (u: number, v: number) => [x + Math.cos(a) * u - Math.sin(a) * v, z + Math.sin(a) * u + Math.cos(a) * v]
  const bend = (f: number) => 0.24 * long * f * f
  const out: Paint[] = [lane(DEEP, 1.6, ...[0, 0.25, 0.5, 0.75, 1].flatMap((f) => p(f * long, bend(f))))]
  for (let i = 1; i < 13; i++) {
    const f = i / 13
    const w = long * 0.42 * Math.sin(Math.PI * (0.15 + f * 0.8))
    for (const s of [-1, 1]) out.push(lane(DEEP, 1.5, ...p(f * long, bend(f)), ...p(f * long + w * 0.62, bend(f) + s * w * 0.8)))
  }
  return out
}

/** The stadium: its middle, half its canopy, and the way its front faces, which is the pit straight. */
const STADIUM = { x: 150, z: 187, w: 272, d: 245, fx: 0.515, fz: -0.857 }
/** The practice ground, and the three pitches side by side on it: the middle of each, and half their length and width. */
const FIELD: Pair[] = [[-440, 14], [-307, 14], [-307, 153], [-440, 153]]
const PITCHES = [37, 83.5, 130].map((z) => ({ x: -373.5, z, long: 54.9, wide: 21 }))
const BEACH = [-404, 292, -392, 276, -368, 262, -330, 258, -296, 270, -262, 300, -258, 352, -300, 376, -372, 376, -400, 362, -424, 340, -420, 312]
const BASIN = [-415, 330, -412, 306, -400, 290, -382, 278, -372, 288, -386, 312, -388, 342, -372, 358, -346, 362, -350, 374, -390, 370, -408, 352]

/** A white line on grass, kept sharp however far from the road it is. */
const crisp = (wide: number, ...path: number[]): Paint => ({ ...lane('#dfe6da', wide, ...path), soft: false })

const PAINT: Paint[] = [
  // The campus is tarmac and paving nearly everywhere, with lawns in between.
  { color: LOT, area: [-300, -40, -250, -60, -60, -20, 40, -70, 130, -90, 330, -72, 640, -60, 640, 360, 560, 430, 380, 470, 180, 450, 60, 402, -300, 400, -360, 380, -470, 420, -495, 260, -440, 200, -300, 215] },
  { color: PAVING, area: [-300, 160, -40, 150, 90, 10, 340, 150, 206, 372, 20, 290, -90, 255, -250, 240] },
  { color: '#7a6257', area: [-245, 96, -100, 100, -100, 214, -245, 214] },
  { color: PAVING, area: [380, 130, 460, 180, 440, 260, 420, 370, 330, 412, 240, 402, 330, 250] },
  { color: '#8a7360', area: [420, -50, 610, -44, 610, 100, 470, 110, 400, 60] },
  { color: '#7b7466', area: [500, 260, 620, 210, 640, 420, 470, 460, 440, 400] },
  { color: LAWN, soft: true, area: [-112, 300, -46, 288, 60, 330, 120, 372, 60, 398, -112, 398] },
  { color: LAWN, soft: true, area: [-228, -88, -60, -82, -62, -60, -120, -34, -170, -24, -214, -46, -240, -74] },
  { color: '#2f6128', area: FIELD.flat() },
  ...Array.from({ length: 7 }, (_, i): Paint => ({ color: '#366b2d', area: [-437 + i * 18.3, 14, -427.9 + i * 18.3, 14, -427.9 + i * 18.3, 153, -437 + i * 18.3, 153] })),
  ...PITCHES.flatMap(({ x, z, long, wide }): Paint[] => [
    ...[-1, 1].map((s) => crisp(0.35, x - long, z + s * wide, x + long, z + s * wide)),
    ...Array.from({ length: 13 }, (_, i) => crisp(i % 12 ? 0.25 : 0.4, x - long + i * 9.15, z - wide, x - long + i * 9.15, z + wide)),
    // Numbers beside the lines, too small to read from anywhere but the air.
    ...[-1, 1].flatMap((s) => Array.from({ length: 9 }, (_, i) => crisp(1.1, x - long + (i + 2) * 9.15 - 1.6, z + s * 12.5, x - long + (i + 2) * 9.15 + 1.6, z + s * 12.5))),
  ]),
  // South of the last straight: a car park, the tennis stadium and gardens.
  { color: '#3a3b3e', area: [-245, 418, -100, 418, -100, 474, -245, 474] },
  { color: PAVING, area: [-96, 418, 60, 420, 190, 455, 190, 540, -96, 540] },
  { color: '#8d8a6a', area: [200, 480, 440, 500, 640, 460, 640, 490, 430, 540, 200, 530] },
  { color: PAVING, area: [-430, 398, -260, 404, -262, 470, -430, 470] },
  // Round the ramps of the motorway: car parks and tarmac inside the last loop.
  { color: '#b5aca2', area: [700, 116, 850, 116, 850, 330, 720, 372, 700, 340] },
  { color: '#4a494c', area: [935, 262, 1052, 252, 1066, 336, 960, 352, 880, 352, 850, 362] },
  { color: '#a39d92', area: [870, 90, 890, 70, 1050, 66, 1050, 90, 900, 100, 890, 290, 868, 290] },
  { color: SAND, area: [932, 184, 928, 160, 944, 138, 1000, 132, 1040, 116, 1062, 96, 1066, 200, 1010, 204, 960, 206] },
  { color: AQUA, area: ring(980, 166, 11, 20) },
  ...EDGES.map((b): Paint => ({ color: AQUA, band: b })),
  ...APRONS.map((b): Paint => ({ color: TAR, band: b })),
  ...AQUA_BANDS.map((b): Paint => ({ color: AQUA, band: b })),
  // The marina: sand, and a painted basin along the bend where the boats lie.
  { color: SAND, area: BEACH },
  { color: AQUA, area: BASIN },
  ...frond(-452, 246, 34, 200), ...frond(-470, 300, 40, 95), ...frond(-466, 384, 36, 60), ...frond(-392, 226, 30, 190), ...frond(-262, 322, 34, 20), ...frond(-232, 330, 26, -70), ...frond(-88, 272, 24, 10), ...frond(-40, -30, 30, 30), ...frond(20, -34, 28, 12), ...frond(-110, 10, 26, -30), ...frond(986, 232, 30, -10),
  // Deep blue fields at the first corner, and black ones round the marina.
  { color: NAVY, band: band(L, [6.3, 7, 14], [6.7, 7, 21], [7, 7, 25], [7.25, 7, 42], [7.45, 7, 46]) },
  { color: NAVY, band: band(R, [5.7, 7, 9], [6.3, 9, 13], [6.9, 11, 20], [7.2, 12, 20]) },
  { color: INK, band: band(R, [28.6, 7, 8], [28.8, 7, 17], [31, 7, 17], [31.2, 7, 8]) },
  { color: '#23a05a', band: band(R, [22.3, 8, 16], [23.7, 8, 19]) },
  { color: NAVY, band: band(R, [23.95, 8, 18], [24.6, 8, 11]) },
  { color: INK, band: band(L, [58.1, 7, 9], [58.4, 7, 13], [58.9, 7, 16], [59.2, 7, 11]) },
]

const SEATS = ['#1c8fb0', '#1a86a6', '#2090b4']
const deck = (lift: number, deep: number, rise: number): Tier[] => [{ lift, walk: 1.4, deep, rise }]

/** Stands: laps, metres from the middle of the road to the front row, and depth. */
const MAIN = { from: 98.9, to: 104.5, off: 15, deep: 30 }
const LAST = [{ from: 91.7, to: 94.1, off: 28, deep: 25 }, { from: 94.5, to: 97.2, off: 36, deep: 23 }]
const MARINA = [[28.35, 29.05], [29.25, 29.95], [30.15, 30.9]].map(([from, to]) => ({ from, to, off: 52, deep: 17 }))
const SHORE = { from: 59.7, to: 62.7, off: 23, deep: 20 }
const FIRST: Pair[] = [[462, 116], [578, 186]]
const run = (course: Course, s: { from: number; to: number; off: number; deep: number }, side: -1 | 1) => beside(course, s.from, s.to, s.off * side, s.deep)

function stands(course: Course): Grandstand[] {
  const all = { full: 0.95, concrete: '#c7cbcc', scaffold: true }
  const mixed = (seed: number) => patches(SEATS, seed, 12)
  return [
    grandstand(course, run(course, MAIN, L), { ...all, tiers: deck(2.4, MAIN.deep - 1.4, 14), seats: mixed(3), seed: 5, more: 6 }),
    grandstand(course, front(FIRST, 27, L), { ...all, full: 0.85, tiers: deck(2.2, 25.6, 14.5), seats: mixed(7), seed: 11 }),
    ...LAST.map((s, i) => grandstand(course, run(course, s, R), { ...all, tiers: deck(3, s.deep - 1.4, 10), seats: mixed(13 + i), seed: 17 + i, more: 5 })),
    ...MARINA.map((s, i) => grandstand(course, run(course, s, R), { ...all, full: 0.7, tiers: deck(3.4, s.deep - 1.4, 7.5), seats: mixed(23 + i), seed: 29 + i, more: 4 })),
    grandstand(course, run(course, SHORE, L), { ...all, tiers: deck(2.6, SHORE.deep - 1.4, 8.5), seats: mixed(37), seed: 41, more: 5 }),
  ]
}

/** A roof with a bow from front to back, given as shares of the depth and heights, on posts at both edges. With `peak` every bay of it is a tent. */
function bowed(site: Site, line: ReturnType<typeof run>, bow: readonly Pair[], c: { top: string; under: string; edge: string; post: string; every: number; peak?: number }): Span[] {
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  const base = low(site, line)
  const last = line.length - 1
  const p = (i: number, j: number, up = 0): P3 => {
    const [{ near, far }, [f, h]] = [line[i], bow[j]]
    // The cloth is stretched tight at the edges and highest in the middle.
    const tent = c.peak && i % c.every && i < last ? c.peak * (0.3 + 0.7 * Math.sin((Math.PI * j) / (bow.length - 1))) : 0
    return [near.x + (far.x - near.x) * f, base + h + tent + up, near.y + (far.y - near.y) * f]
  }
  const back = bow.length - 1
  for (let i = 0; i < last; i++) {
    for (let j = 0; j < back; j++) {
      k.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), c.top)
      k.quad(p(i, j, -0.4), p(i + 1, j, -0.4), p(i + 1, j + 1, -0.4), p(i, j + 1, -0.4), c.under)
    }
    for (const j of [0, back]) k.quad(p(i, j, -0.5), p(i + 1, j, -0.5), p(i + 1, j, 0.05), p(i, j, 0.05), c.edge)
  }
  for (const i of [0, last]) for (let j = 0; j < back; j++) k.quad(p(i, j, -0.5), p(i, j + 1, -0.5), p(i, j + 1, 0.05), p(i, j, 0.05), c.edge)
  for (let i = 0; i <= last; i += c.every) {
    for (const j of [0, back]) {
      const [x, y, z] = p(i, j, -0.3)
      k.beam([x, Math.min(y, site.level(x, z)) - 1, z], [x, y, z], 0.28, c.post)
    }
    for (let j = 0; j < back; j++) k.beam(p(i, j, -0.7), p(i, j + 1, -0.7), 0.34, c.post)
    if (i) k.beam(p(i, back, -4), p(i, back - 1, -0.8), 0.22, c.post)
  }
  const heights = bow.map(([, h]) => h)
  const spans: Span[] = []
  for (let i = 0; i < last; i += 6) {
    const [a, b] = [line[i], line[Math.min(i + 6, last)]].map(({ near, far }) => near.clone().lerp(far, 0.5))
    spans.push({ a, b, wide: line[i].near.distanceTo(line[i].far) * (bow[back][0] - bow[0][0]), low: base + Math.min(...heights) - 1, high: base + Math.max(...heights) + (c.peak ?? 0) + 0.3 })
  }
  return spans
}

/** The end of the stand at the line, seen from the first corner: a teal wall with its name. Over the one at that corner stands a frame without a roof. */
function ends(site: Site) {
  const { course } = site
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  const line = run(course, MAIN, L)
  const { near, far } = line[line.length - 1]
  const [q, base] = [line[line.length - 2], low(site, line)]
  const long = near.distanceTo(q.near)
  const [ox, oz] = [(near.x - q.near.x) / long, (near.y - q.near.y) / long]
  const wall = (f: number, h: number, out = 0.3): P3 => [near.x + (far.x - near.x) * f + ox * out, base + h, near.y + (far.y - near.y) * f + oz * out]
  k.quad(wall(0, -1), wall(1.02, -1), wall(1.02, 17.6), wall(0.02, 3.6), '#1c6f7b')
  k.quad(wall(0, 3.4, 0.4), wall(1.02, 17.4, 0.4), wall(1.02, 18, 0.4), wall(0, 4, 0.4), '#c9d0d2')
  for (const [i, text] of ['TORMELUND', 'START FINISH', 'GRANDSTAND'].entries()) write(site, text, i ? 1.6 : 2, '#eef2f2', (u, v) => wall(0.68 + u / MAIN.deep, 8.6 - i * 2.7 + v, 0.5))

  const steep = front(FIRST, 27, L)
  const [foot, top] = [low(site, steep) + 16.4, low(site, steep) + 24.6]
  const v = (i: number, f: number, y: number): P3 => [steep[i].near.x + (steep[i].far.x - steep[i].near.x) * f, y, steep[i].near.y + (steep[i].far.y - steep[i].near.y) * f]
  for (let i = 0; i < steep.length; i++) {
    k.beam(v(i, 1, foot), v(i, 1, top), 0.32, '#23282d')
    k.beam(v(i, 1, top - 3), v(i, 0.84, top + 0.6), 0.22, '#23282d')
    k.beam(v(i, 1, top), v(i, 0.8, top + 0.8), 0.28, '#23282d')
    if (i + 1 === steep.length) break
    k.beam(v(i, 1, top), v(i + 1, 1, top), 0.36, '#23282d')
    k.beam(v(i, 0.8, top + 0.8), v(i + 1, 0.8, top + 0.8), 0.3, '#23282d')
    k.beam(v(i, 1, top), v(i + 1, 0.8, top + 0.8), 0.2, '#23282d')
  }
}

/** The name of the city as the run-off has it, in joined handwriting: strokes in a frame 20 long and 7 tall. */
const SCRIPT: readonly (readonly number[])[] = [
  [0, 0.2, 1.1, 3.6, 2.4, 6.9, 2.7, 6.3, 2.5, 3.2, 2.7, 1.2, 4, 4, 5.5, 7, 5.8, 6.4, 5.4, 3, 5.5, 0.7, 6.1, 0.2, 7, 1.4],
  [7, 1.4, 7.9, 3.4, 7.8, 1.2, 8.3, 0.3, 9.1, 1.3, 9.8, 2.6],
  [11.7, 3, 10.7, 3.5, 9.8, 2.4, 9.7, 0.9, 10.4, 0.3, 11.4, 1.5, 11.9, 3.3, 11.8, 1.2, 12.3, 0.3, 13.1, 1.4],
  [13.1, 1.4, 13.9, 3.4, 13.7, 0.2, 14.7, 2.9, 15.4, 3.2, 15.4, 0.3, 16.4, 2.9, 17.1, 3.2, 17.1, 1.2, 17.6, 0.3, 18.3, 1.3],
  [18.3, 1.3, 19.1, 3.4, 19, 1.2, 19.5, 0.3, 20.6, 1.4], [8.4, 5, 8.9, 6], [19.6, 5, 20.1, 6],
]
function script(site: Site, x: number, z: number, long: number, turn: number, color: string) {
  const [a, s] = [THREE.MathUtils.degToRad(turn), long / 20]
  const place = (u: number, v: number): Pair => [x + (Math.cos(a) * (u - 10) + Math.sin(a) * (v - 3)) * s, z + (Math.sin(a) * (u - 10) - Math.cos(a) * (v - 3)) * s]
  for (const line of SCRIPT) {
    const points = Array.from({ length: line.length / 2 }, (_, i) => new THREE.Vector3(...place(line[i * 2], line[i * 2 + 1])))
    const n = points.length > 2 ? (points.length - 1) * 3 : 1
    const curve = points.length > 2 ? new THREE.CatmullRomCurve3(points, false, 'centripetal') : new THREE.LineCurve3(points[0], points[1])
    const at2 = Array.from({ length: n + 1 }, (_, i) => curve.getPoint(i / n))
    // Thick where the brush comes down and thin where it goes up.
    site.marks?.push({ ...lane(color, s * 0.72, ...at2.flatMap((p) => [p.x, p.y])), soft: false })
  }
}

/** A ring with six sides over a name in one of the blue fields, seen the way `groundName` is read. */
function emblem(site: Site, x: number, z: number, r: number, turn: number, color: string) {
  const a = THREE.MathUtils.degToRad(turn)
  const p = (i: number, f: number): Pair => { const [u, v] = [Math.sin((i * Math.PI) / 3) * r * 1.2 * f, Math.cos((i * Math.PI) / 3) * r * f]; return [x + Math.cos(a) * u + Math.sin(a) * v, z + Math.sin(a) * u - Math.cos(a) * v] }
  for (let i = 0; i < 6; i++) {
    site.marks?.push({ color, soft: false, area: [...p(i, 1), ...p(i + 1, 1), ...p(i + 1, 0.86), ...p(i, 0.86)] })
    if (i % 2) site.marks?.push({ color, soft: false, area: [...p(i, 0.62), ...p(i + 1, 0.62), ...p(i, 0.1)] })
  }
}

/** Black cloth on the fence round the outside of the hairpin, from the top of its wall upwards. */
function cloth(site: Site): Span[] {
  const { course } = site
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  const line = Array.from({ length: 26 }, (_, i) => at(course, 90.87 + i * 0.07, (WALL(90.87 + i * 0.07, R) ?? 9) + 0.45)).map((p) => [p.x, site.level(p.x, p.z), p.z] as P3)
  const spans: Span[] = []
  line.slice(1).forEach((b, i) => {
    const a = line[i]
    // The wall ends where the way out of the run-off begins. From there on it reaches the ground.
    const foot = i < 8 ? -0.2 : 1.05
    k.quad([a[0], a[1] + foot, a[2]], [b[0], b[1] + foot, b[2]], [b[0], b[1] + 4.1, b[2]], [a[0], a[1] + 4.1, a[2]], i % 2 ? '#101214' : '#141619')
    if (i % 4 === 0 && line[i + 4]) spans.push({ a: new THREE.Vector2(a[0], a[2]), b: new THREE.Vector2(line[i + 4][0], line[i + 4][2]), wide: 1, low: a[1], high: a[1] + 4.2 })
  })
  return spans
}

/** A royal palm: a smooth grey trunk, a green shaft on top of it, and long feathers that arch over and hang down. */
function royal(k: Kit, tall: number, turn: number) {
  k.round(0, 0, 0, [[0.36, 0], [0.27, 0.8], [0.29, tall * 0.4], [0.2, tall - 2]], '#b3aea2', 8)
  k.round(0, tall - 2, 0, [[0.24, 0], [0.13, 2]], '#7f9c55', 6)
  const n = 17
  for (let i = 0; i < n; i++) {
    const a = turn + i * 2.4
    // The youngest stand upright, the oldest hang.
    const up = 1.25 - (i / n) * 1.5
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const m = 9
    const rib = (t: number): P3 => {
      const out = 4.1 * t * (0.7 + 0.3 * Math.cos(up))
      return [c * out, tall + Math.sin(up) * 3.4 * t - 2.4 * t * t, s * out]
    }
    for (let j = 0; j < m; j++) {
      const [p, q] = [rib(0.1 + (j / m) * 0.9), rib(0.1 + ((j + 0.8) / m) * 0.9)]
      const long = 1.15 * Math.sin(Math.PI * (0.16 + 0.76 * (j / m))) + 0.12
      for (const side of [-1, 1]) {
        const tip: P3 = [q[0] - s * side * long + c * 0.3, q[1] - long * 0.5, q[2] + c * side * long + s * 0.3]
        k.triangle(p, q, tip, ['#5f8439', '#547a34', '#6c9142'][(i + j) % 3])
      }
    }
  }
}

/** A live oak: limbs that fork low and reach out far, and leaves in loose clouds at their ends with sky between them. */
function oak(k: Kit, tall: number, seed: number) {
  const rand = random(seed)
  const bark = '#4b443b'
  const lean = 0.8
  k.round(0, 0, 0, [[0.62, 0], [0.46, 1.4], [0.42, 2.8]], bark, 8)
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + seed
    const far = i === 0 ? 1.2 : 3.6 + rand() * 2.6
    const elbow: P3 = [Math.cos(a) * far * 0.45 + lean * 0.4, 2.6 + (tall - 5) * (0.3 + 0.2 * rand()), Math.sin(a) * far * 0.45]
    const end: P3 = [Math.cos(a) * far + lean, tall * (i === 0 ? 0.86 : 0.52 + 0.28 * rand()), Math.sin(a) * far]
    k.beam([0, 2.5, 0], elbow, 0.38, bark)
    k.beam(elbow, end, 0.24, bark)
    for (let j = 0; j < 3; j++) {
      const b = a + (j - 1) * 0.95
      const out = 0.9 + rand() * 1.7
      const [x, y, z] = [end[0] + Math.cos(b) * out, end[1] + (rand() - 0.4) * 1.9, end[2] + Math.sin(b) * out]
      k.beam([elbow[0] * 0.4 + end[0] * 0.6, elbow[1] * 0.4 + end[1] * 0.6, elbow[2] * 0.4 + end[2] * 0.6], [x, y, z], 0.12, bark)
      // Leaves of one cloud: small and at every slant, most of them near its flat middle.
      const wide = 1.5 + rand() * 0.9
      for (let l = 0; l < 56; l++) {
        const [u, v, w] = [rand() * Math.PI * 2, Math.sqrt(rand()) * wide, (rand() - 0.5) * wide * 0.85]
        const p: P3 = [x + Math.cos(u) * v, y + w * (1.1 - v / wide / 1.6), z + Math.sin(u) * v]
        const [t, size] = [rand() * Math.PI * 2, 0.36 + rand() * 0.32]
        const turned = (e: number, h: number): P3 => [p[0] + Math.cos(t + e) * size, p[1] + h * size, p[2] + Math.sin(t + e) * size]
        k.triangle(turned(0, 0.35 * (rand() - 0.5)), turned(2.1, rand() - 0.5), turned(4.2, rand() - 0.5), ['#2f4a22', '#3a5829', '#466730', '#2a421f'][l % 4])
      }
    }
  }
}

/** Place and height, and what the growth of each oak is drawn from. */
const ROYALS = [[437, 111, 16.2], [445, 103, 18], [453, 109, 16.8], [589, 170, 17.4], [597, 178, 16], [588, 184, 18]] as const
const OAKS = [[-268, -28, 12.6, 3], [-293, -33, 11.4, 8]] as const

/** Palms at both ends of the stand by the first corner, taller than its top row, and what stands behind the fence of the hairpin: two old oaks and a white pylon. */
function grove(site: Site): Span[] {
  const spans: Span[] = []
  const post = (x: number, z: number, wide: number, high: number) => {
    const y = site.level(x, z)
    spans.push({ a: new THREE.Vector2(x - 0.2, z), b: new THREE.Vector2(x + 0.2, z), wide, low: y - 1, high: y + high })
  }
  for (const [i, [x, z, tall]] of ROYALS.entries()) {
    royal(kitAt(site, x, z), tall, i * 1.3)
    post(x, z, 4, tall + 2)
  }
  for (const [x, z, tall, seed] of OAKS) {
    oak(kitAt(site, x, z), tall, seed)
    post(x, z, 14, tall)
  }
  const k = facing(site, -251, -30, -244, -60)
  k.box(0, 0, 0, 2.6, 9, 1.1, '#e4e6e6')
  k.box(0.25, 0.4, 0, 1.9, 7, 1.24, '#138c9c')
  k.box(0.5, 3.6, 0, 0.9, 2.6, 1.3, '#0f4c58')
  post(-251, -30, 3, 9)
  return spans
}

function roofs(site: Site): Span[] {
  const { course } = site
  const white = { color: WHITE, fascia: '#dfe2e2', post: '#aeb3b6' }
  const spans = [
    // Dark under its bowed roof, which is what the road and the first corner see of it.
    ...bowed(site, run(course, MAIN, L), [[-0.06, 19.8], [0.12, 21.3], [0.34, 22.2], [0.58, 21.9], [0.82, 20.4], [1.04, 18.2]], { top: WHITE, under: '#232c3f', edge: '#2a3347', post: '#23282e', every: 3 }),
    ...LAST.flatMap((s) => canopy(site, run(course, s, R), { ...white, front: 17, back: 16, every: 4, bulge: 0.8, both: true })),
    ...MARINA.flatMap((s) => canopy(site, run(course, s, R), { ...white, front: 14.6, back: 13.4, every: 3 })),
    // A tent of white cloth over the stand by the beach: a peak over every bay, and valleys at the posts.
    ...bowed(site, run(course, SHORE, L), [[-0.08, 14.4], [0.22, 15.6], [0.5, 16.2], [0.78, 15.6], [1.06, 14.2]], { top: WHITE, under: '#d3d7d8', edge: '#dfe2e2', post: '#8f979c', every: 2, peak: 3.4 }),
  ]
  // The backs of the stands at the last corners are clad in pink, with openings in it.
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  for (const s of LAST) {
    const line = run(course, s, R)
    line.slice(0, -1).forEach((p, i) => {
      const q = line[i + 1]
      const y = course.survey(p.near.x, p.near.y).y
      const v = (a: THREE.Vector2, b: THREE.Vector2, up: number): P3 => [b.x + (b.x - a.x) * 0.05, y + up, b.y + (b.y - a.y) * 0.05]
      const [h0, h1] = [14.4 + (i % 7 === 0 ? 2 : 0), 14.4 + (i % 7 === 6 ? 2 : 0)]
      k.quad(v(p.near, p.far, -1), v(q.near, q.far, -1), v(q.near, q.far, h1), v(p.near, p.far, h0), i % 7 === 3 ? '#d79bb4' : PINK)
    })
  }
  return spans
}

/** The stadium: a wide flat canopy open in the middle, four spires through it with cables, and decks of concrete under it. */
function stadium(site: Site): Span[] {
  const { x, z, w, d, fx, fz } = STADIUM
  const y = site.level(x + fx * 100, z + fz * 100)
  const k = kitAt(site, x, z, fx, fz, site.bright * 1.05, y)
  const [RIM, EYE] = [46, 42.5]
  const [hx, hz, ix, iz] = [w / 2, d / 2, 70, 42]
  const outer: Pair[] = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]]
  const inner: Pair[] = [[-ix, -iz], [ix, -iz], [ix, iz], [-ix, iz]]
  outer.forEach((a, i) => {
    const [b, c, e] = [outer[(i + 1) % 4], inner[(i + 1) % 4], inner[i]]
    const n = 6
    const mix = (p: Pair, q: Pair, f: number): Pair => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]
    for (let j = 0; j < n; j++) {
      const [p, q, s, t] = [mix(a, b, j / n), mix(a, b, (j + 1) / n), mix(e, c, (j + 1) / n), mix(e, c, j / n)]
      k.quad([p[0], RIM, p[1]], [q[0], RIM, q[1]], [s[0], EYE, s[1]], [t[0], EYE, t[1]], j % 2 ? '#e2e5e5' : '#dcdfdf')
      k.quad([p[0] * 0.985, RIM - 1, p[1] * 0.985], [q[0] * 0.985, RIM - 1, q[1] * 0.985], [s[0], EYE - 3.4, s[1]], [t[0], EYE - 3.4, t[1]], j % 2 ? '#dfe1e1' : '#d3d6d7')
      // Ribs on the underside, as thick as beams.
      k.beam([p[0] * 0.97, RIM - 1.6, p[1] * 0.97], [t[0], EYE - 4, t[1]], 1.4, '#c3c8ca')
    }
    k.quad([a[0], RIM, a[1]], [b[0], RIM, b[1]], [b[0] * 0.985, RIM - 1, b[1] * 0.985], [a[0] * 0.985, RIM - 1, a[1] * 0.985], '#e4e6e6')
    k.quad([e[0], EYE, e[1]], [c[0], EYE, c[1]], [c[0], EYE - 3.4, c[1]], [e[0], EYE - 3.4, e[1]], '#dfe2e2')
  })
  // Bowed trusses stand over the two long edges of the opening, with a name in amber on the roof beyond.
  for (const s of [-1, 1]) {
    const bow = (f: number, up = 0): P3 => [-ix * 0.95 + ix * 1.9 * f, EYE + up + 9 * Math.sin(Math.PI * f), s * (iz + 4)]
    for (let i = 0; i < 14; i++) {
      k.beam(bow(i / 14), bow((i + 1) / 14), 1, WHITE)
      const [px, py, pz] = bow(i / 14)
      k.beam([px, EYE, pz], [px, py, pz], 0.4, WHITE)
      k.beam([px, EYE, pz], bow((i + 1) / 14), 0.35, WHITE)
    }
    k.prism(ellipse(0, s * 82, 34, 13), 44.6, 0.5, '#5a5148')
    write(site, 'MIAMI', 11, '#c98f35', (u, v) => k.at([u * s, 45.4, s * (87.5 - v)]))
  }
  // Spires of white steel, with a ring at the foot where they go through the canopy.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const [px, pz] = [sx * 94, sz * 72]
    k.round(px, 0, pz, [[2, 0], [2.2, 44], [1.9, 60], [1.2, 92], [0.35, 107]], '#f4f5f4', 10)
    k.round(px, 43.6, pz, [[6.5, 0], [6.5, 1.4], [3, 3]], '#d5d9da', 14)
    const tip: P3 = [px, 98, pz]
    for (const [cx, cz] of [[sx * 132, sz * 118], [sx * 132, sz * 60], [sx * 74, sz * 119], [sx * 130, sz * 20], [sx * 30, sz * 118], [sx * 66, sz * 40], [sx * 72, sz * 14], [sx * 40, sz * 46]]) k.beam(tip, [cx, 45, cz], 0.32, '#dfe3e4')
  }
  // Columns, in pairs along every side.
  const [col, slab, dark] = ['#c9ccca', '#d9dbd8', '#2d3337']
  for (const s of [-1, 1]) {
    for (const u of [-104, -60, -20, 20, 60, 104]) k.box(u, 0, s * 102, 3, 43, 3, col)
    for (const v of [-60, -20, 20, 60]) k.box(s * 116, 0, v, 3, 43, 3, col)
  }
  // The decks: walkways with rails round a dark core, each a little further out than the one above.
  const [bx, bz] = [106, 90]
  for (const [i, h] of [0, 7, 14, 21].entries()) {
    const out = 5 - i * 1.4
    frameOf(k, bx + out - 3.5, bz + out - 3.5, h, 6, i % 2 ? '#454d52' : dark, i ? 'suite' : 'office')
    frameOf(k, bx + out, bz + out, h + 6, 1.1, slab)
    frameOf(k, bx + out, bz + out, h + 1, 0.9, '#8b979c')
  }
  // Seats of the upper deck, teal, seen from the air and through the opening.
  const lower: Pair = [104, 76]
  for (let r = 0; r < 14; r++) {
    const [a, b] = [r / 14, (r + 1) / 14]
    const at2 = (f: number): Pair => [lower[0] + (bx - 1 - lower[0]) * f, lower[1] + (bz - 1 - lower[1]) * f]
    const [[ax, az], [cx, cz]] = [at2(a), at2(b)]
    const h = 20 + a * 13
    for (const [p, q, s, t] of [[[-ax, -az], [ax, -az], [cx, -cz], [-cx, -cz]], [[ax, az], [-ax, az], [-cx, cz], [cx, cz]], [[ax, -az], [ax, az], [cx, cz], [cx, -cz]], [[-ax, az], [-ax, -az], [-cx, -cz], [-cx, cz]]] as Pair[][]) k.quad([p[0], h, p[1]], [q[0], h, q[1]], [s[0], h + 1, s[1]], [t[0], h + 1, t[1]], r % 2 ? TEAL : '#1a8791')
  }
  frameOf(k, bx, bz, 28, 6, '#dfe1de')
  // Screens hang in the four corners under the canopy.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    k.part(sx * 86, 0, sz * 62, Math.atan2(sx, -sz) + Math.PI / 2).box(0, 25, 0, 34, 13, 2, INK)
    // Round ramps climb outside them.
    k.round(sx * 121, 0, sz * 104, [[13, 0], [13, 1], [12, 1.2], [12, 6], [13, 6.2], [13, 7.2], [12, 7.4], [12, 12.6], [13, 12.8], [13, 13.8], [12, 14], [12, 19.6], [13, 19.8], [13, 21]], '#b9bdbb', 20)
  }
  // Towards the pits: a curved wall of silver glass over three floors, and white boxes for guests on the other sides.
  k.round(0, 8, 100, [[54, 0], [58, 10], [55, 20]], '#a9b6bc', 24, 'glass', 0.32)
  for (const u of [-70, -24, 24, 70]) suite(site, k.part(u, 0, -112, Math.PI), 38, 12, { floors: 2, roof: WHITE }, 60 + u)
  const mark = (u: number, v: number) => { const p = k.at([u, 0, v]); return new THREE.Vector2(p[0], p[2]) }
  return ([[-hx, 84, hx, 84], [-hx, -84, hx, -84]] as const).map(([a, b, c, e]): Span => ({ a: mark(a, b), b: mark(c, e), wide: 78, low: y + 39, high: y + RIM + 1 }))
    .concat(([[-104, -42, -104, 42], [104, -42, 104, 42]] as const).map(([a, b, c, e]): Span => ({ a: mark(a, b), b: mark(c, e), wide: 66, low: y + 39, high: y + RIM + 1 })))
}

const ellipse = (x: number, z: number, w: number, d: number, n = 20): Pair[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * Math.PI * 2) * w, z + Math.sin((i / n) * Math.PI * 2) * d])

/** Four walls round the bowl at a height, seen from outside. */
function frameOf(k: Kit, w: number, d: number, y: number, h: number, color: string, layer: 'plain' | 'suite' | 'office' = 'plain') {
  k.prism([[-w, -d + 12], [-w + 12, -d], [w - 12, -d], [w, -d + 12], [w, d - 12], [w - 12, d], [-w + 12, d], [-w, d - 12]], y, h, color, layer, 'none')
}

/** Solid parts of the stadium: a ring of four blocks, open where the paddock is. */
const RING = [[0, 82, 216, 26], [0, -82, 216, 26], [96, 0, 26, 138], [-96, 0, 26, 138]] as const

/** Tents and hospitality: place, the point its front looks at, width, depth, floors (0 for a marquee). */
type Tent = readonly [x: number, z: number, tx: number, tz: number, w: number, d: number, floors: number]
const TENTS: readonly Tent[] = [
  // Inside the first corner and along the next two.
  [406, 165, 470, 60, 66, 26, 3], [438, 206, 520, 190, 34, 22, 3], [402, 300, 460, 300, 62, 17, 2], [382, 366, 430, 400, 34, 16, 2], [354, 238, 440, 260, 34, 26, 0],
  [474, 318, 420, 318, 60, 16, 2], [452, 392, 400, 370, 44, 16, 2],
  // Above the bends by the stadium, and across from them.
  [-196, 246, -186, 330, 60, 18, 2], [-170, 340, -170, 280, 24, 16, 3], [-114, 320, -120, 260, 34, 18, 2], [-62, 312, -66, 250, 32, 17, 2],
  [-205, 384, -205, 440, 54, 10, 1], [-150, 376, -150, 440, 30, 18, 0], [-96, 370, -96, 420, 30, 14, 0], [-20, 392, -20, 440, 26, 12, 0], [-60, 356, -60, 300, 22, 14, 0], [40, 350, 40, 420, 24, 16, 0], [84, 384, 84, 440, 34, 10, 1],
  // In the marina.
  [-286, 312, -380, 312, 40, 20, 3],
  // The long marquees between the car park and the last stands.
  [-74, 76, -74, 200, 66, 12, 0], [-74, 92, -74, 200, 66, 12, 0], [-168, 92, -168, 200, 80, 12, 0], [-10, 92, -10, 200, 40, 14, 0],
  // By the last loop.
  [1040, 290, 960, 270, 26, 18, 0], [1036, 320, 960, 300, 24, 16, 0], [980, 82, 980, 140, 30, 12, 0], [735, 210, 800, 210, 40, 22, 0],
  // South of the fast bends.
  [330, 446, 330, 400, 40, 14, 2], [450, 436, 450, 500, 30, 14, 0], [-326, 434, -326, 390, 28, 14, 0], [-410, 432, -410, 380, 34, 12, 0],
]

/** Screens on scaffolds: place, the point they look at, and width. Floodlights of the campus: place. */
const SCREENS = [[-120, -66, -110, 20, 14], [534, 268, 520, 150, 13], [-250, 238, -400, 330, 12]] as const
const LAMPS: readonly Pair[] = [[-250, 120], [-170, 160], [-100, 215], [420, 20], [520, 60], [600, 120], [560, 330], [480, 440], [-240, 426], [-100, 480], [80, 470], [250, 500], [720, 140], [840, 160]]

function build(site: Site): Span[] {
  const { course } = site
  const spans = [...stadium(site), ...roofs(site), ...cloth(site), ...grove(site)]
  ends(site)
  TENTS.forEach(([x, z, tx, tz, w, d, floors], i) => {
    const k = facing(site, x, z, tx, tz)
    if (floors) suite(site, k, w, d, { floors, roof: WHITE, trim: i % 3 === 1 ? '#dfe3e2' : WHITE, legs: 0 }, i + 1)
    else hall(k, w, d, 3.6 + (i % 3) * 0.5, 2.6, '#dfe2e1', WHITE)
  })
  // Small white tents fill the paths of the campus.
  const paths: Pair[] = ([[-250, 220, -80, 250, 14], [-290, 290, -262, 372, 10], [-160, 300, -20, 400, 26], [-60, 130, 60, 60, 22], [230, 350, 400, 420, 26], [340, 150, 440, 300, 22], [500, 300, 590, 420, 20], [-90, 425, 180, 455, 26], [-430, 400, -270, 420, 12], [870, 70, 1040, 92, 14], [720, 130, 840, 330, 14]] as const).flatMap(([a, b, c, d, n], i) => sown(Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d), n, 211 + i, (x, z) => site.free(x, z) && past(course, x, z) > 7))
  for (const [i, [x, z]] of paths.entries()) {
    const p = kitAt(site, x, z, Math.sin(i), Math.cos(i))
    const s = 1.6 + (i % 4) * 0.5
    p.box(0, 0, 0, s * 2, 2.5, s * 2, i % 5 ? '#dfe2e1' : '#2f3a40')
    p.prism(rect(0, 0, s * 2 + 0.3, s * 2 + 0.3), 2.5, 1.4, i % 7 ? WHITE : TEAL, 'plain', WHITE, rect(0, 0, 0.3, 0.3))
  }
  // Covered bridges with one name each.
  for (const [lap, text, color, ink, out] of [[14.9, 'BARNAQUAY', '#0f7f8c', '#ffffff', [6, 5]], [20.4, 'BARNAQUAY', '#0f7f8c', '#ffffff', 6], [26.5, 'KOLVEX', '#f0c417', '#17191c', 8], [32.4, 'GLISKANE', '#f0c417', '#17191c', 8], [38, 'TORMELUND', '#1d2c66', '#ffffff', 6], [84.6, 'BARNAQUAY', '#0f7f8c', '#ffffff', [6, 5]]] as const) spans.push(...crossing(site, lap, { text, color, ink, out, roof: WHITE }))

  // Yachts lie round the basin with their bows to the road.
  const k = kitAt(site, 0, 0, 0, 1, site.bright * 1.1, 0)
  const quay: Pair[] = [[-370, 268], [-380, 276], [-389, 286], [-396, 297], [-402, 309], [-404, 322], [-403, 335], [-398, 347], [-390, 357], [-379, 364], [-366, 367]]
  quay.forEach(([x, z], i) => {
    const way = Math.atan2(x + 350, z - 318)
    const kit = kitAt(site, x - Math.sin(way) * 5, z - Math.cos(way) * 5, Math.sin(way), Math.cos(way), site.bright * 1.1)
    yacht(kit, 12 + ((i * 5) % 7), i % 4 === 2 ? '#2b3a4c' : '#f5f6f5')
  })
  // The beach club beside them: a two-storey deck with a blue roof and a screen on top, a black tent, and parasols.
  const club = facing(site, -352, 282, -420, 300)
  club.box(0, 0, 0, 26, 0.6, 14, '#cbb48f')
  for (const x of [-12, -4, 4, 12]) for (const z of [-6, 6]) club.box(x, 0, z, 0.4, 8, 0.4, '#e8e9e6')
  club.box(0, 3.8, 0, 26, 0.4, 14, '#e8e4da')
  club.box(0, 8, 0, 27, 0.5, 15, '#1f4fa8')
  for (const y of [0.6, 4.2]) people(site, club.at([-12, y, 6]), club.at([12, y, 6]), 5 + y)
  spans.push(screen(facing(site, -340, 268, -470, 300), 14, 8, 9))
  hall(facing(site, -338, 356, -338, 300), 24, 15, 3.4, 3.6, '#24282c', '#2f353a')
  const parasols = sown(-342, 280, -272, 366, 46, 61, (x, z) => site.free(x, z) && Math.hypot(x + 352, z - 282) > 18 && Math.hypot(x + 338, z - 356) > 16)
  for (const [x, z] of parasols) {
    const p = kitAt(site, x, z)
    p.box(0, 0, 0, 0.08, 2.3, 0.08, '#d9d2c2')
    p.round(0, 2.1, 0, [[1.5, 0], [0.05, 0.6]], (Math.round(x) & 3) === 0 ? AQUA : '#f2efe6', 8)
    p.box(1, 0, 0.4, 0.6, 0.4, 1.7, '#f4f2ea')
  }
  // Behind the wall people stand all along the inside of the bend, on the sand and by the bridges.
  spans.push(...crowds(site))

  // The beach at the last loop: white decks round a pool, with two screens over them.
  const beach = facing(site, 952, 168, 890, 158)
  beach.box(0, 0, 0, 44, 0.5, 9, '#efe9e2')
  for (const x of [-21, -14, -7, 0, 7, 14, 21]) for (const z of [-4, 4]) beach.box(x, 0, z, 0.35, 7.6, 0.35, '#f3eef0')
  for (const y of [3.6, 7.4]) beach.box(0, y, 0, 45, 0.35, 9.6, y > 5 ? '#f3f1ee' : PINK)
  for (const y of [0.5, 4]) people(site, beach.at([-21, y, 4]), beach.at([21, y, 4]), 31 + y)
  spans.push(screen(facing(site, 966, 158, 880, 130), 20, 9, 9))
  for (const [x, z] of sown(960, 140, 1050, 198, 30, 67, (x, z) => site.free(x, z) && z < 176 - (x - 960) * 0.1 && Math.hypot(x - 980, z - 166) > 13)) {
    const p = kitAt(site, x, z)
    p.box(0, 0, 0, 0.08, 2.3, 0.08, '#d9d2c2')
    p.round(0, 2.1, 0, [[1.6, 0], [0.05, 0.6]], (Math.round(z) & 1) ? '#e79ab8' : '#f2efe6', 8)
  }
  // Screens on scaffolds where stands look at them, and floodlights of the campus.
  for (const [x, z, tx, tz, w] of SCREENS) spans.push(screen(facing(site, x, z, tx, tz), w, w * 0.56, 6))
  for (const [x, z] of LAMPS) {
    const p = kitAt(site, x, z)
    p.box(0, 0, 0, 0.5, 22, 0.5, '#c5c9ca')
    p.box(0, 22, 0, 4.4, 0.6, 1.2, '#dadddd')
  }

  tennis(kitAt(site, -4, 480, 0, -1))
  // Yellow goal posts at both ends of every pitch, each on one leg behind the line.
  for (const { x, z, long } of PITCHES) for (const s of [-1, 1]) {
    const p = kitAt(site, x + s * long, z)
    p.box(s * 1.8, 0, 0, 0.3, 3.2, 0.3, '#efcf35')
    p.box(s * 0.9, 3, 0, 1.9, 0.26, 0.26, '#efcf35')
    p.box(0, 3, 0, 0.26, 0.26, 5.8, '#efcf35')
    for (const v of [-2.8, 2.8]) p.box(0, 3, v, 0.24, 10.6, 0.24, '#efcf35')
  }

  parked(site, -172, 446, 0, 138, 50, 0.75, 71)
  parked(site, -172, 156, 90, 108, 136, 0.72, 73)
  parked(site, 512, 26, 90, 140, 170, 0.3, 79)
  parked(site, 560, 330, 90, 150, 90, 0.4, 83)
  parked(site, 776, 220, 90, 190, 130, 0.22, 89)
  parked(site, 120, 500, 0, 110, 60, 0.6, 97)

  // Names on the run-off, big enough to read from a stand or a helicopter.
  script(site, -424, 246, 34, 128, '#f4f7f7')
  script(site, 528, 240, 30, 196, '#f4f7f7')
  groundName(site, 'TORMELUND', 516, 193, 6, 212, '#f4f5fa')
  // A six-sided ring by the name outside the first corner, and both again on the blue field inside it.
  emblem(site, 533, 190, 4, 212, '#f4f5fa')
  const field = at(course, 6.55, 14)
  emblem(site, field.x, field.z, 2.6, 212, '#f4f5fa')
  // Along the bends by the stadium, read from the road.
  for (const [text, lap, off, tall] of [['HALVERIC', 21.8, 11, 6], ['CALDRIVO', 23, 10.2, 4], ['OSSWICK', 24.25, 9.4, 3.4]] as const) {
    const [p, q] = [at(course, lap, off), at(course, lap, 0)]
    groundName(site, text, p.x, p.z, tall, THREE.MathUtils.radToDeg(Math.atan2(p.x - q.x, q.z - p.z)), '#f4f7f7')
  }
  // On the black band, one letter after another round the bend.
  for (const [i, lap] of [28.95, 29.55, 30.15, 30.75].entries()) {
    const [p, q] = [at(course, lap, 11.8), at(course, lap, 0)]
    groundName(site, 'KOLVEX', p.x, p.z, 4, THREE.MathUtils.radToDeg(Math.atan2(q.x - p.x, -(q.z - p.z))), i % 2 ? '#f0c417' : '#f3cb2b')
  }
  // The city on the horizon, and three radio masts north of the circuit.
  towers(site, 307, 186, 152, 22, 2760, 62, 46, '#a9b9c4', 5)
  towers(site, 307, 186, 98, 26, 2800, 40, 34, '#b7c4cc', 9)
  for (const [x, z] of [[1330, -1500], [1650, -1330], [1010, -1720]]) kitAt(site, x, z).beam([0, 0, 0], [0, 190, 0], 2.2, '#9aa3aa')
  void k
  return spans
}

const WALL = behind([...AQUA_BANDS, ...APRONS])

/** Metres from the wall beside the road, or from where the grass would begin, out to a place. */
function past(course: Course, x: number, z: number): number {
  const s = course.survey(x, z)
  const [l, r] = [L, R].map((side) => course.at(s.progress, side * 5)).map((p) => Math.hypot(p.x - x, p.z - z))
  return s.away - (WALL(s.progress * 100, l < r ? L : R) ?? 9)
}

/** People behind the wall, in loose rows that follow it: on sand and paving, not on painted water. Gives what they hide. */
function crowds(site: Site): Span[] {
  const { course } = site
  const basin = Array.from({ length: BASIN.length / 2 }, (_, i) => new THREE.Vector2(BASIN[i * 2], BASIN[i * 2 + 1]))
  const spans: Span[] = []
  let seed = 101
  for (const [from, to, off, rows] of [[26.8, 31.8, -15, 3], [57.6, 59.4, -28, 2], [22.4, 25, -11, 2], [20.6, 23.4, 30, 2], [9.4, 12.6, -11.5, 2], [9.4, 12.4, 11.5, 2], [33, 40, -10.5, 1], [33, 40, 10.5, 1], [16, 20, -10.5, 1], [95.2, 97.4, -11, 1]] as const) {
    const n = Math.round(((to - from) / 100) * course.length / 9)
    const side = off < 0 ? L : R
    for (let i = 0; i < n; i++) for (let r = 0; r < rows; r++) {
      // Nobody stands on the run-off: where it is wide, they are behind its wall.
      const [a, b] = [0, 0.94].map((f) => {
        const lap = from + ((to - from) * (i + f)) / n
        return at(course, lap, side * (Math.max(Math.abs(off), (WALL(lap, side) ?? 0) + 2) + r * 1.5))
      })
      if ([a, b].some((p) => !site.free(p.x, p.z) || past(course, p.x, p.z) < 1 || inside(basin, p.x, p.z))) continue
      const y = site.level(a.x, a.z)
      people(site, [a.x, y + 0.35 + r * 0.25, a.z], [b.x, site.level(b.x, b.z) + 0.35 + r * 0.25, b.z], seed++, 1.4)
      if (!r) spans.push({ a: new THREE.Vector2(a.x, a.z), b: new THREE.Vector2(b.x, b.z), wide: 6, low: y, high: y + 1.9 })
    }
  }
  return spans
}

/** The tennis stadium: a blue court, teal seats on four sides and white walls behind them. */
function tennis(k: Kit) {
  k.box(0, 0, 0, 40, 0.15, 22, '#2470a8')
  k.box(0, 0.05, 0, 24, 0.15, 11, '#2f8fc6')
  for (let r = 0; r < 12; r++) {
    const h = 1.4 + r
    for (const s of [-1, 1]) {
      k.box(0, h - 0.6, s * (13 + r * 1.3), 44 + r, 0.9, 1.3, r % 2 ? TEAL : '#23a3a6')
      if (s < 0 || r < 7) k.box(s * (23 + r * 1.3), h - 0.6, 0, 1.3, 0.9, 24 + r, r % 2 ? TEAL : '#23a3a6')
    }
  }
  for (const s of [-1, 1]) {
    k.box(0, 0, s * 30, 60, 14, 2, '#e9ebea', 'suite')
    k.box(s * 40, 0, 0, 2, s < 0 ? 14 : 8, 52, '#e9ebea', 'suite')
  }
}

function house(site: Site, b: Block): boolean {
  const { x, y: z } = b.box.getCenter(new THREE.Vector2())
  const within = (x0: number, z0: number, x1: number, z1: number) => x > x0 && x < x1 && z > z0 && z < z1
  // Under the stadium and in the tennis court, where ours stand.
  if (within(-40, 0, 340, 380) || within(-60, 425, 60, 540)) return true
  // What the map has in the marina is ours too.
  if (within(-425, 255, -250, 380) || within(860, 125, 1066, 250)) return true
  if (within(-540, -80, -300, 60)) {
    // The training hall: white, with a low dark door and glass at one end.
    const { k, w, d } = plot(site, b)
    k.box(0, 0, 0, w, 17, d, '#eceeed', 'shed')
    k.prism(rect(0, 0, w + 0.6, d + 0.6), 17, 0.6, WHITE)
    return true
  }
  if (within(-470, 150, -300, 185)) return shed(site, b, '#8d959b', '#7f93a3', 8)
  if (z < -150 || z > 560 || x > 1140) return gabled(site, b, Math.round(x) % 3 ? '#dcd6ca' : '#e5dcc8', ['#8a7d72', '#9c6a50', '#77706a'][Math.abs(Math.round(x * 3 + z)) % 3], 3.2, 2)
  return shed(site, b, '#dfe1df', WHITE, Math.min(b.h, 6))
}

function solids(course: Course): Block[] {
  const { x, z, fx, fz } = STADIUM
  return [
    ...RING.map(([u, v, w, d]) => solid(course, x + fz * u + fx * v, z - fx * u + fz * v, fx, fz, w, d, 47)),
    // The spires, for what flies over them.
    ...[-1, 1].flatMap((a) => [-1, 1].map((b) => solid(course, x + fz * a * 94 + fx * b * 72, z - fx * a * 94 + fz * b * 72, fx, fz, 4, 4, 107))),
    ...TENTS.map(([x, z, tx, tz, w, d, floors]) => {
      const long = Math.hypot(tx - x, tz - z)
      return solid(course, x, z, (tx - x) / long, (tz - z) / long, w, d, floors ? floors * 3.7 + 2 : 7)
    }),
    ...SCREENS.map(([x, z, tx, tz, w]) => { const long = Math.hypot(tx - x, tz - z); return solid(course, x, z, (tx - x) / long, (tz - z) / long, w, 3, w * 0.56 + 7) }),
    ...LAMPS.map(([x, z]) => solid(course, x, z, 0, 1, 1, 1, 23)),
    ...ROYALS.map(([x, z, tall]) => solid(course, x, z, 0, 1, 2, 2, tall + 2)), ...OAKS.map(([x, z, tall]) => solid(course, x, z, 0, 1, 8, 8, tall + 1)), solid(course, -251, -30, 0, 1, 3, 2, 9),
    solid(course, -340, 268, -0.97, 0.24, 15, 3, 18),
    solid(course, -352, 282, -1, 0, 26, 16, 9), solid(course, 958, 166, -0.98, -0.16, 46, 22, 18), solid(course, -4, 480, 0, -1, 84, 62, 14),
  ]
}

function trees(course: Course): Planted[] {
  const palms = planting(course, [
    // Avenues of royal palms on the campus.
    [10, 1.25, 'palm', -296, 226, -90, 236, -50, 210], [10, 1.25, 'palm', -290, 40, -280, 230], [11, 1.35, 'palm', 350, 160, 236, 372], [10, 1.15, 'palm', -240, 408, 70, 402], [10, 1.2, 'palm', -96, 412, -96, 540],
    [10, 1.3, 'palm', 392, 120, 392, 230], [9, 0.95, 'palm', 200, 440, 330, 470], [10, 0.95, 'palm', -50, 70, 80, 0], [9, 1.3, 'palm', 590, 176, 596, 340], [9, 0.9, 'palm', -270, 300, -266, 372], [9, 1.45, 'palm', 500, 84, 612, 152],
    [9, 0.95, 'palm', 700, 100, 700, 350], [10, 0.9, 'palm', 1000, 215, 1070, 215], [9, 0.9, 'palm', -470, 440, -250, 470], [12, 0.9, 'palm', -440, 162, -300, 162],
    // Big live oaks behind the walls at the second corner, along the canal and south of the bends.
    [16, 1.05, 'oak', 497, 296, 500, 330, 480, 430], [11, 0.8, 'broadleaf', -480, 470, -250, 488, 60, 548, 210, 540, 420, 560, 650, 500, 900, 412, 1060, 372],
    [12, 0.7, 'broadleaf', -520, -128, -300, -132, 200, -118, 640, -108, 1000, -100], [10, 0.75, 'broadleaf', 640, -40, 650, 400], [11, 0.7, 'broadleaf', 676, -30, 690, 390], [9, 0.6, 'broadleaf', 900, -46, 1000, -40, 1030, -30],
    [10, 0.7, 'broadleaf', 60, 470, 200, 474], [10, 0.7, 'broadleaf', -260, 90, -262, 216], [12, 0.7, 'broadleaf', -520, 170, -500, 230],
  ], [[-396, 440, 24, 14, 0.7, 'broadleaf'], [-330, 330, 40, 12, 0.7, 'palm'], [1000, 170, 40, 16, 0.7, 'palm'], [20, 372, 60, 14, 0.7, 'broadleaf'], [540, 306, 44, 9, 1, 'oak']], 131, 9)
  // Clumps of tall royal palms beside the pits and along the first bends.
  const royal = ([[128, 10, 1.5], [138, 18, 1.65], [120, 20, 1.4], [372, 128, 1.5], [364, 136, 1.6], [357, 128, 1.4], [470, 262, 1.4], [484, 280, 1.5], [452, 340, 1.5], [418, 262, 1.45], [413, 256, 1.6]] as const).map(([x, z, size]): Planted => [x, z, size, 'palm'])
  // Live oaks spread past the wall of the first corner, and further back at the hairpin.
  const oaks = ([[-276, -8, 0.95], [-298, -10, 0.9], [496, 284, 1.1], [516, 282, 1.2], [537, 284, 1.05], [556, 282, 1.15]] as const).map(([x, z, size]): Planted => [x, z, size, 'oak'])
  // The suburbs are full of trees, between low houses all the way to the horizon.
  const streets = ([[-1500, -1500, 2400, -190, 1950], [-1500, 560, -300, 1500, 700], [250, 820, 2400, 1700, 750], [1140, -180, 2400, 800, 750], [-1700, -200, -520, 560, 800]] as const)
    .flatMap(([x0, z0, x1, z1, n], i) => sown(x0, z0, x1, z1, n, 140 + i).map(([x, z], j): Planted => [x, z, 0.55 + ((j * 7) % 10) * 0.05, j % 9 ? 'broadleaf' : 'palm']))
  return [...palms, ...royal, ...oaks, ...streets.filter(([x, z]) => course.survey(x, z).away > 60)]
}

/** Two floors over the garages: a white terrace full of people, dark glass, and teal boxes on the roof. */
function pits(tools: PitTools) {
  const { layout: l, shell } = tools
  const top = pitHouse(tools, { floors: [{ tall: 4.2, out: 2.4 }, { tall: 4.2, out: 0.4 }], wall: '#d5d7d6', full: 0.8 })
  for (const f of [0.08, 0.7, 0.93]) shell.in(frameAt(l, l.from + (l.to - l.from) * f, l.front + 9, top)).box([0, 1.8, 0], [(l.to - l.from) * 0.12, 3.6, 8], f === 0.7 ? '#e8eae9' : TEAL)
}

/** One name along each stretch of wall. */
function board(lap: number, side: -1 | 1): number | null {
  const l = ((lap % 100) + 100) % 100
  if (l > 95.6 || l < 6) return 4
  if (l < 9) return side < 0 ? 4 : 0
  if (l > 20.4 && l < 24) return 9
  if (l > 26.4 && l < 32.4) return 8
  if (l > 57 && l < 63) return 1
  if (l > 44 && l < 56) return 7
  if (l > 82 && l < 90.6) return 8
  if (l > 90.6 && l < 92.4) return 1
  if (l > 92.4 && l < 95) return 2
  return Math.floor(l / 1.1) % 3 ? null : Math.floor(l) % 8
}

export const MIAMI: Own = {
  tarmac: [], paint: PAINT, bare: [...AQUA_BANDS, ...APRONS, ...EDGES],
  stands, house, build, solids, trees, board, pits,
  wall: WALL,
  concrete: '#5fb9c2',
  bridged: [26.4, 31.9],
}
