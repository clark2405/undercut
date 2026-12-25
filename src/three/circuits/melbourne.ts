import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import { AD } from '../env-textures'
import { Kit, type P3 } from '../landmark-kit'
import { FLOOR, frameAt, type PitTools } from '../pit-building'
import { random } from '../textures'
import { themeOf } from '../theme'
import type { Band, Grandstand, Own, Paint, Planted, Site } from './own'
import { alongRoad, block, chequers, gantry, kitOn, type Look, onGround, onlookers, outlineOf, overpass, type Plot, plotOn, roadLine, type Roof, screen, seated, sliced, tent, type Tent, type XZ } from './temporary'

/**
 * Albert Park: a road through a city park round a lake. Everything for the race is put up for the
 * week, placed by the circuit's own map of 2026 and by photographs from the air of 2024.
 */

const [L, R] = [-1, 1] as const
const LUSH = '#4e6d2b'
const [BLUE, RED, NAVY, TEAL] = ['#2258b4', '#cf2129', '#1f2740', '#1f5d5c']
const WHITE = '#f1f2ef'

/* ---------- Grandstands ---------- */

const flat = (from: number, posts: number[]): Roof => ({ from, to: 1.03, up: 3.1, lift: 0.9, thick: 0.3, top: WHITE, under: '#c9c4c4', edge: '#2b2d3b', posts: { at: posts, every: 1, color: '#e9e6e6', wide: 0.2, fork: true } })
const common = { first: 1.1, skirt: '#2f9d6b', back: '#a9aeb1', ground: themeOf('melbourne').ground, full: 0.86 }
const ORANGE = ['#ffffff', '#ffffff', '#ffa45c', '#ffa45c', '#ff9440', '#b9c4b4', '#ff9d94', '#9a98a4']
/** Blue seats below and red ones above, with a white roof on two rows of posts over the red. */
const MAIN: Look = { ...common, rise: 10.4, full: 0.96, shirts: ORANGE, seats: (_, row) => (row < 0.5 ? BLUE : RED), roof: flat(0.5, [0.56, 0.97]) }
const OPEN: Look = { ...common, rise: 6.2, seats: () => BLUE }
const open = (color: string, rise: number, more: Partial<Look> = {}): Look => ({ ...OPEN, rise, seats: () => color, ...more })

/** Those that follow the road: from and to in percent of the lap, the side, metres from the middle of the road to the first row, metres deep. */
const ALONG: [from: number, to: number, side: -1 | 1, off: number, deep: number, look: Look][] = [
  [93.95, 97.5, L, 13.5, 18, MAIN],
  [97.62, 100.1, L, 13.5, 18, MAIN],
  [91.15, 93.15, L, 13.5, 17, MAIN],
  [90.15, 91.05, L, 20, 17, MAIN],
  [86.85, 90.05, L, 21, 17, MAIN],
]
/** The others: the line through their middle, metres deep. */
const PLACED: [from: XZ, to: XZ, deep: number, look: Look][] = [
  [[-426, -115], [-332, -28], 17, open(BLUE, 7)],
  [[-325, -226], [-310, -76], 19, { ...common, rise: 7.6, seats: () => '#2b62ad', roof: flat(0.6, [0.66, 0.97]) }],
  [[429, 612], [499, 607], 16, open('#23262c', 6.5)],
  [[425, 497], [436, 583], 11, open('#23262c', 5)],
  [[740, 378], [762, 463], 13, open('#b9bec2', 5)],
  [[709, 454], [665, 474], 14, open('#262b33', 5.6)],
  [[344, -111], [439, -122], 15, open(TEAL, 6)],
  [[457, -125], [507, -76], 15, open('#c8cccd', 5.6, { roof: flat(0.5, [0.56, 0.97]) })],
  [[153, -817], [149, -742], 14, open(BLUE, 5.6)],
  [[5, -1151], [71, -1093], 15, open(BLUE, 6)],
  [[-168, -1206], [-123, -1164], 14, open(BLUE, 5.6)],
  [[-563, -1026], [-507, -1072], 13, open(BLUE, 5.2)],
  [[-646, -783], [-616, -817], 13, open(NAVY, 5.2)],
  [[-733, -775], [-687, -774], 15, open(NAVY, 6)],
  [[-701, -696], [-617, -725], 13, open(NAVY, 5.2)],
]

function stands(course: Course): Grandstand[] {
  return [
    ...ALONG.map(([from, to, side, off, deep, look], i) => seated(course, alongRoad(course, from, to, side, off, deep), look, 31 + i)),
    ...PLACED.map(([from, to, deep, look], i) => seated(course, sliced(plotOn(course, from, to, deep), deep), look, 61 + i)),
  ]
}

/* ---------- Tents for guests ---------- */

const SUITE: Tent = { floors: 1, tall: 4, roof: 'gable' }
const ROW: Tent = { floors: 1, tall: 3.2, roof: 'row' }
const VAULT: Tent = { floors: 2, tall: 3.2, roof: 'vault', band: '#d9dbd9' }
const PLAIN: Tent = { floors: 1, tall: 3.4, roof: 'flat' }
const byRoad = (course: Course, from: number, to: number, off: number): [XZ, XZ] => {
  const [a, b] = [from, to].map((lap) => course.at((((lap / 100) % 1) + 1) % 1, off))
  return [[a.x, a.z], [b.x, b.z]]
}
interface Marquee {
  plot: Plot
  deep: number
  look: Tent
}
function marquees(course: Course): Marquee[] {
  const make = ([from, to]: [XZ, XZ], deep: number, look: Tent, front?: XZ): Marquee => ({ plot: plotOn(course, from, to, deep, front), deep, look })
  return [
    // The two-storey pavilion behind the gravel of turn 1, which every start is filmed towards.
    make([[-398, -241], [-438, -188]], 15, { floors: 2, tall: 3.6, roof: 'gable', ad: AD.melbourne }),
    make(byRoad(course, 3.4, 4.5, -29), 13, SUITE),
    make(byRoad(course, 0.3, 2.4, -23), 13, SUITE),
    make(byRoad(course, 0.6, 2.2, 24), 13, VAULT),
    make(byRoad(course, 91.7, 94.5, 34), 15, VAULT),
    make([[307, 296], [268, 406]], 15, { floors: 2, tall: 3.4, roof: 'flat', band: '#23272d' }, [383, 393]),
    make(byRoad(course, 86.4, 87.4, 29), 14, ROW),
    make(byRoad(course, 63.2, 64.2, 26), 12, SUITE),
    make(byRoad(course, 64.4, 65.4, 26), 12, SUITE),
    make([[507, -76], [555, -22]], 15, { floors: 2, tall: 3.3, roof: 'gable', band: '#c9cccb' }),
    make(byRoad(course, 70.4, 71.2, 24), 12, SUITE),
    make(byRoad(course, 45.8, 47, 34), 12, SUITE),
    make(byRoad(course, 42.1, 43.4, -25), 11, SUITE),
    make(byRoad(course, 79.9, 80.5, 24), 12, SUITE),
    make(byRoad(course, 25.2, 26.1, -21), 11, { ...PLAIN, wall: '#d982a8', band: '#d982a8' }),
    make(byRoad(course, 18.1, 19.1, -21), 11, { ...PLAIN, wall: '#d982a8', band: '#d982a8' }),
    // The support paddock: long tents side by side between the main one and the lake.
    ...[0, 1, 2, 3, 4, 5].map((i) => make([[-74 + i * 27, -62 + i * 26], [-10 + i * 24, -106 + i * 26]], 12, i % 2 ? SUITE : ROW, [0, 600])),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => make([[60 + (i % 4) * 26, 128 + (i % 4) * 30 + (i > 3 ? -42 : 0)], [84 + (i % 4) * 26, 110 + (i % 4) * 30 + (i > 3 ? -42 : 0)]], 10, i % 3 ? ROW : SUITE, [600, 700])),
    // Kitchens and stores on the grass behind the main stand.
    make([[-208, 214], [-160, 254]], 10, SUITE),
    make([[-60, 392], [-20, 420]], 9, ROW),
    make([[92, 520], [180, 534]], 11, ROW),
  ]
}

/* ---------- Solid things the map lacks ---------- */

function solids(course: Course): Block[] {
  const round = Array.from({ length: 12 }, (_, i) => new THREE.Vector2(-272 + Math.cos((i / 6) * Math.PI) * 22, -777 + Math.sin((i / 6) * Math.PI) * 22))
  return [...marquees(course).map(({ plot, deep, look }) => block(course, outlineOf(plot, deep, 0.5), look.floors * (look.tall ?? 3.4) + 3)), block(course, round, 11)]
}

/* ---------- Buildings of the map ---------- */

/** The aquatic centre: a long hall under saw-tooth roofs, with a white roof hung from masts at its north end. */
function pool(site: Site, b: Block) {
  const { x, y: z } = b.box.getCenter(new THREE.Vector2())
  const y = b.base
  const k = new Kit(site.out, site.lamps, { x: 0, y, z: 0, fx: 0, fz: 1, w: 1, d: 1, h: 20 }, site.bright, site.night)
  // Outlines run either way round, and walls have to face out.
  const ring = b.pts.map((p) => [p.x, p.y] as [number, number])
  if (THREE.ShapeUtils.area(b.pts) < 0) ring.reverse()
  k.prism(ring, -1.5, 10.5, '#9fabb2', 'suite', '#7f8f99')
  // The halls lie along the railway, so their teeth do too.
  const [ux, uz] = [0.45, 0.893]
  const teeth = 11
  for (let i = 0; i < teeth; i++) {
    const m = (i - (teeth - 1) / 2) * 17
    const [cx, cz] = [x + ux * m + 4, z + uz * m]
    const [half, w] = [44, 8.5]
    const p = (s: number, t: number, up: number): P3 => [cx + uz * half * s + ux * t, up, cz - ux * half * s + uz * t]
    k.quad(p(-1, -w, 9), p(1, -w, 9), p(1, w, 14), p(-1, w, 14), i % 2 ? '#8b9ba5' : '#97a6af')
    k.quad(p(-1, w, 14), p(1, w, 14), p(1, w, 9), p(-1, w, 9), '#4b5c68')
    for (const s of [-1, 1]) k.triangle(p(s, -w, 9), p(s, w, 9), p(s, w, 14), '#8f9ea8')
  }
}

function hung(site: Site, x: number, z: number, long: number, wide: number, turn: number) {
  const k = new Kit(site.out, site.lamps, { x, y: site.level(x, z), z, fx: Math.sin(turn), fz: Math.cos(turn), w: long, d: wide, h: 34 }, site.bright, site.night)
  const n = 14
  const up = (i: number) => 13 + 7 * Math.sin((i / n) * Math.PI)
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n - 0.5) * long, ((i + 1) / n - 0.5) * long]
    k.quad([a, up(i), wide / 2], [b, up(i + 1), wide / 2], [b, up(i + 1), -wide / 2], [a, up(i), -wide / 2], i % 2 ? '#f6f7f5' : '#e6e9e8')
    for (const z of [-1, 1]) k.quad([a, 0, (z * wide) / 2 - z], [b, 0, (z * wide) / 2 - z], [b, up(i + 1), (z * wide) / 2 - z], [a, up(i), (z * wide) / 2 - z], '#8fa3ad', 'glass', [0, 0, 0.8, 0, 0.8, 1, 0, 1])
  }
  for (const s of [-0.36, -0.12, 0.12, 0.36]) for (const t of [-1, 1]) {
    const mast: P3 = [s * long, 31, (t * (wide + 6)) / 2]
    k.beam([s * long, 0, (t * (wide + 6)) / 2], mast, 0.6, WHITE)
    for (const o of [-0.1, 0.1]) k.beam(mast, [(s + o) * long, 19, t * wide * 0.2], 0.16, WHITE)
  }
}

function house(site: Site, b: Block): boolean {
  const { x, y: z } = b.box.getCenter(new THREE.Vector2())
  if (Math.abs(x + 789) < 70 && Math.abs(z + 610) < 90 && b.h > 11) {
    pool(site, b)
    return true
  }
  return false
}

/* ---------- The lake, the park and its roads ---------- */

function fountain(site: Site, x: number, z: number) {
  const y = site.level(x, z)
  const k = new Kit(site.out, site.lamps, { x, y, z, fx: 0, fz: 1, w: 6, d: 6, h: 20 }, site.bright, site.night)
  // A straight jet that opens out and falls back as spray.
  k.round(0, 0, 0, [[0.5, 0], [0.45, 11], [0.9, 16], [0.2, 19]], '#eef4f6', 8)
  k.round(0, 0, 0, [[3.4, 0], [2.4, 6], [1.3, 12], [0.8, 15]], '#cfdde2', 10)
}

/** The crowns that cover the island in the lake. */
function island(site: Site) {
  const next = random(7)
  const k = new Kit(site.out, site.lamps, { x: -112, y: site.level(-112, -712), z: -712, fx: 0, fz: 1, w: 1, d: 1, h: 10 }, site.bright, site.night)
  for (let i = 0; i < 80; i++) {
    const [a, d] = [next() * 6.283, Math.sqrt(next())]
    k.dome(Math.cos(a) * d * 27, 0.4, Math.sin(a) * d * 72, 5 + next() * 4, 7 + next() * 5, ['#33462a', '#3c5130', '#2c3f26'][i % 3], 7)
  }
}

/** The tallest towers of the city, which the map has as plain blocks: place, height, both sides, turn, and how the top ends. */
const TOWERS = [[-615, -2538, 231, 54, 24, 0.85, 2], [-774, -3000, 205, 69, 79, 0.93, 3], [-997, -2521, 198, 48, 30, 0.73, 1], [-653, -2520, 179, 43, 23, 0.71, 2], [-994, -2418, 173, 46, 40, 1.20, 1], [-482, -2923, 166, 47, 53, 1.04, 3], [-641, -2721, 166, 39, 17, 0.73, 1], [-968, -2433, 159, 56, 34, 1.20, 0], [-810, -2608, 153, 52, 47, 0.73, 2], [-1102, -2386, 152, 52, 38, 1.13, 1], [-1807, -3042, 142, 58, 56, 0.98, 3], [-1887, -2270, 140, 51, 31, 0.91, 0], [-1537, -3041, 138, 39, 66, 1.24, 2], [-1031, -2358, 136, 20, 9, 0.72, 3], [-429, -3059, 132, 55, 34, 0.37, 1], [-726, -2432, 131, 40, 65, 0.73, 2], [-619, -2733, 130, 22, 33, 0.73, 1], [-1830, -2197, 128, 47, 21, 0.92, 3], [-953, -2456, 127, 47, 40, 1.20, 1], [-933, -2429, 125, 21, 24, 1.20, 0], [-1688, -3078, 123, 95, 46, 1.00, 2], [-1231, -2311, 122, 40, 23, 0.73, 1], [-793, -2763, 118, 73, 48, 0.74, 3], [-751, -2672, 116, 49, 29, 0.61, 0], [-784, -2634, 116, 49, 29, 0.61, 2]]
const GLASS = ['#5f8196', '#8fa9b8', '#4f6a80', '#a9b4b9', '#6f8f9f', '#b08a63', '#7fa0b2', '#56707f']
function city(site: Site) {
  TOWERS.forEach(([x, z, h, w, d, turn, top], i) => {
    const color = GLASS[i % GLASS.length]
    const pale = new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.22).getStyle()
    const k = new Kit(site.out, site.lamps, { x, y: site.level(x, z), z, fx: -Math.sin(turn), fz: Math.cos(turn), w, d, h: h + 40 }, site.bright, site.night)
    k.box(0, 0, 0, w, h + 1, d, color, 'glass', pale)
    // Ribs from the ground to the roof, and bands at the floors for machines.
    for (const s of [-0.5, 0, 0.5]) k.box(s * w, 0, 0, 1.2, h + 2, d + 1, pale)
    for (const f of [0.34, 0.67]) k.box(0, h * f, 0, w + 0.8, 3.4, d + 0.8, '#3a434a')
    if (top === 1) k.box(0, h, 0, w * 0.66, 12, d * 0.66, color, 'glass', pale)
    if (top === 2) {
      k.box(0, h, 0, w * 0.5, 8, d * 0.5, pale)
      k.box(0, h + 8, 0, 1.6, 34, 1.6, '#d5dadd')
    }
    if (top === 3) {
      const [a, b, c, e] = [-w / 2, w / 2, d / 2, -d / 2]
      k.quad([a, h + 1, c], [b, h + 1, c], [b, h + 20, e], [a, h + 20, e], color, 'glass', [0, 0, 1, 0, 1, 1, 0, 1])
      k.quad([b, h + 1, e], [a, h + 1, e], [a, h + 20, e], [b, h + 20, e], pale)
      k.triangle([b, h + 1, c], [b, h + 1, e], [b, h + 20, e], pale)
      k.triangle([a, h + 1, e], [a, h + 1, c], [a, h + 20, e], pale)
    }
  })
}

/** Lamp posts of the park road, with an arm that curves out over it. */
function lamp(site: Site, lap: number, side: -1 | 1) {
  const p = site.course.at(lap / 100, side * 13.4)
  if (!site.free(p.x, p.z)) return
  const k = new Kit(site.out, site.lamps, { x: p.x, y: site.level(p.x, p.z), z: p.z, fx: p.dz * side, fz: -p.dx * side, w: 1, d: 3, h: 9 }, site.bright, site.night)
  k.path([[0, 0, 0], [0, 7.4, 0], [0, 8.6, 0.7], [0, 9, 2.4]], 0.16, '#6c7274')
  k.box(0, 8.85, 2.9, 0.35, 0.14, 1, '#c9cdce')
}

/** A walk on floats across the lake. */
function pontoon(site: Site, from: XZ, to: XZ) {
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]]
  const long = Math.hypot(dx, dz)
  const y = Math.max(site.level(from[0], from[1]), site.level(to[0], to[1])) + 0.5
  const k = new Kit(site.out, site.lamps, { x: (from[0] + to[0]) / 2, y, z: (from[1] + to[1]) / 2, fx: -dz / long, fz: dx / long, w: long, d: 4, h: 2 }, site.bright, site.night)
  k.box(0, -0.6, 0, long, 0.7, 4, '#aeb2b1')
  for (const z of [-1.9, 1.9]) k.box(0, 1, z, long, 0.1, 0.1, '#d6d9d9')
  for (let u = -long / 2; u <= long / 2; u += 5) for (const z of [-1.9, 1.9]) k.box(u, 0, z, 0.1, 1.1, 0.1, '#d6d9d9')
}

const SCREENS: [x: number, z: number, look: number][] = [
  [-209, -1147, 36], [-513, -1015, 28], [65, -956, 43.5], [56, -883, 45.5], [39, -724, 49], [11, -576, 52], [413, -4, 66], [713, 408, 77], [706, 538, 79], [741, 613, 79],
  [491, 526, 83.6], [-581, -745, 23], [-688, -695, 20], [-407, -371, 10.6], [-525, -452, 14.5], [178, 355, 94], [258, 397, 90],
]

/** The road over the race: how far round the lap, the look of its roof, and any name on it. */
const BRIDGES: [lap: number, bow: number, ad?: number][] = [[2.8, 1.6, AD.melbourne], [16, 0], [32, 0], [54.6, 0], [57.2, 0], [57.8, 0], [73.5, 0], [80.8, 0], [85.6, 0, AD.melbourne]]

function build(site: Site): Span[] {
  const { course } = site
  for (const { plot, deep, look } of marquees(course)) tent(kitOn(site, plot, deep, look.floors * (look.tall ?? 3.4) + 3), plot.long, deep, look)
  for (const [x, z, look] of SCREENS) if (site.free(x, z)) screen(site, x, z, look)
  hung(site, -838, -774, 74, 42, 0.45)
  fountain(site, -248, -612)
  island(site)
  city(site)
  // The round pavilion on the west shore, with glass all round and a low cone for a roof.
  const round = new Kit(site.out, site.lamps, { x: -272, y: site.level(-272, -777), z: -777, fx: 0, fz: 1, w: 40, d: 40, h: 11 }, site.bright, site.night)
  round.cylinder(0, 0, 0, 19, 5.4, '#7d949e', 24, 'suite')
  round.round(0, 0, 0, [[22, 5.4], [22, 6], [7, 9], [0, 11.5]], '#e9eae6', 24)
  for (let lap = 8.6; lap < 86; lap += 0.75) if ((lap > 40.5 && lap < 61.5) || lap < 26 || (lap > 28 && lap < 34) || lap > 67) lamp(site, lap, Math.round(lap / 0.75) % 2 ? L : R)
  pontoon(site, [51, -252], [-43, -197])
  pontoon(site, [73, -223], [-9, -166])
  // The painted run-off inside turns 1 and 2, with a name for the stand beside it to read.
  const p = course.at(0.0755, 21)
  onGround(site, 'ZEPHRANE', p.x, p.z, 7, -0.98, 0.2, '#f3f1ee')
  // People on the grass, thickest at the corners of the infield.
  for (const [from, to, side, off, rows, full] of [[2.6, 3.3, L, 19, 3, 0.7], [10.2, 11.6, L, 17, 3, 0.7], [12.4, 15.6, L, 16, 3, 0.55], [12.6, 15.4, R, 16, 2, 0.5], [28.5, 31.6, L, 16, 3, 0.6], [43.8, 45.6, L, 17, 3, 0.55], [48, 53.6, L, 16, 2, 0.5], [58.6, 61, L, 17, 3, 0.6], [69.2, 70.6, L, 16, 3, 0.55], [66.8, 70, R, 17, 2, 0.5], [71.6, 73, L, 16, 2, 0.5], [81.2, 85.2, R, 17, 5, 0.75], [78.4, 79.6, R, 17, 3, 0.6]] as const) onlookers(site, from, to, side, off, rows, Math.round(from * 10), full)
  // Lines of the public road that the race runs on.
  for (const off of [-0.75, 0.75]) roadLine(site, 9.6, 34, off, '#d9dad6')
  for (const off of [-0.75, 0.75]) roadLine(site, 40.6, 61.4, off, '#d9dad6')
  for (const off of [-3.7, 3.7]) {
    roadLine(site, 9.6, 34, off, '#d9dad6', 3, 9)
    roadLine(site, 40.6, 61.4, off, '#d9dad6', 3, 9)
  }
  chequers(site)
  const beams = [gantry(site, 12, AD.melbourne, '#23204a', false), gantry(site, 78, AD.melbourne, '#23204a'), gantry(site, -95, AD.melbourne, '#23204a')]
  return beams.concat(BRIDGES.map(([lap, bow, ad]) => overpass(site, lap, { bow, ad, color: WHITE, steel: '#d4d8d9', sides: ad === undefined ? '#e4e6e4' : '#1f1a3d' })))
}

/* ---------- Ground ---------- */

const GRAVEL: Band[] = [
  { side: L, rows: [[7.0, 9, 13], [7.6, 9, 33], [8.4, 10, 46], [9.2, 11, 30], [9.9, 10, 13]] },
  { side: L, rows: [[19.7, 10, 13], [20.3, 10, 34], [21, 11, 48], [21.8, 11, 32], [22.5, 10, 13]] },
  { side: L, rows: [[34.6, 10, 13], [35.2, 10, 38], [36, 11, 52], [36.9, 10, 30], [37.6, 10, 12]] },
  { side: R, rows: [[61.4, 9, 12], [62.2, 9, 26], [63, 9, 24], [63.6, 9, 12]] },
  { side: L, rows: [[64.6, 11, 14], [65.4, 10, 34], [66.6, 10, 36], [68, 9, 20], [68.8, 9, 11]] },
  { side: L, rows: [[77.6, 10, 13], [78.1, 10, 34], [79, 11, 40], [79.6, 10, 14]] },
  { side: L, rows: [[82.2, 9, 12], [82.8, 9, 42], [83.8, 10, 60], [84.7, 10, 44], [85.4, 9, 12]] },
]
const MAROON: Band = { side: R, rows: [[6.9, 7.4, 12], [7.3, 7.6, 30], [7.8, 7.6, 34], [8.15, 7.4, 12]] }

const green = (...area: number[]): Paint => ({ color: LUSH, strength: 0.8, area })
const tan = (...area: number[]): Paint => ({ color: '#97804f', strength: 0.6, area })
const fairway = (wide: number, ...path: number[]): Paint => ({ color: '#ab8450', strength: 0.8, path, wide })
const verge = (side: -1 | 1, from: number, to: number, wide: number): Paint => ({ color: LUSH, strength: 0.85, band: { side, rows: [[from, 6, wide], [to, 6, wide]] } })
/** Artificial turf behind the kerbs of the corners. */
const TURF = [[6.6, 9.4], [19.6, 23.8], [26.2, 27.8], [34.4, 37.4], [38, 41.6], [61.6, 66], [77.4, 79], [82.4, 84.8], [87.4, 91.6]].flatMap(([a, b]) => ([L, R] as const).map((side): Paint => ({ color: '#2c8a55', band: { side, rows: [[a, 6.6, 8.4], [b, 6.6, 8.4]] } })))
const PAINT: Paint[] = [
  // The golf course: parched fairways between its lines of trees.
  fairway(24, 210, -940, 250, -760, 230, -610), fairway(22, 300, -900, 320, -700, 300, -520), fairway(22, 380, -640, 410, -430, 470, -300), fairway(20, 180, -560, 250, -420, 340, -330),
  fairway(20, 190, -1090, 260, -1010, 340, -830), fairway(18, 90, -470, 170, -360, 270, -280), green(140, -905, 118, -946, 160, -880, 176, -760, 150, -700),
  // Dry grass where people walk: along the lake, and round the paddock.
  tan(-430, -470, -300, -420, -80, -230, 60, -130, 240, 50, 400, 210, 520, 330, 560, 400, 500, 440, 380, 310, 250, 180, 60, 0, -120, -130, -300, -300),
  tan(60, 250, 190, 380, 300, 470, 250, 520, 120, 420, 0, 330),
  // Sports fields, which are watered.
  green(60, 480, 150, 440, 220, 500, 230, 580, 130, 590, 60, 540), green(300, 500, 410, 490, 425, 610, 310, 625), green(270, 660, 400, 640, 420, 740, 290, 760), green(520, 600, 660, 580, 700, 680, 560, 700),
  green(-560, -330, -500, -330, -470, -250, -520, -200, -590, -250), green(290, 330, 372, 392, 330, 420, 285, 424),
  verge(L, 91, 107, 13), verge(R, 90, 104, 13), verge(R, 40, 62, 12), verge(L, 40, 62, 12), verge(R, 65.8, 78, 13), verge(L, 69, 77, 13), verge(L, 23, 34, 13), verge(R, 9, 34, 13), verge(L, 10, 19, 13), verge(R, 79, 90, 15), verge(L, 86, 91, 20),
  ...TURF,
  { color: '#4b1230', strength: 1, band: MAROON },
  // The point between the race and the way out of the pits.
  { color: '#6b1b40', strength: 1, band: { side: R, rows: [[0.7, 6.6, 9.4], [1.5, 6.6, 8.6], [2.5, 6.6, 6.8]] } },
]

/* ---------- Trees ---------- */

/** Gums mostly, dark figs and pines among them, and a few palms. */
const MIX: Planted[3][] = ['broadleaf', 'broadleaf', 'broadleaf', 'broadleaf', 'broadleaf', 'broadleaf', 'broadleaf', 'pine', 'pine', 'pine', 'palm']
function trees(course: Course): Planted[] {
  const next = random(58)
  const out: Planted[] = []
  const lined = (from: number, to: number, off: number, gap: number, size: number, kind: Planted[3]) => {
    const n = Math.round((((to - from) / 100) * course.length) / gap)
    for (let i = 0; i <= n; i++) {
      const p = course.at((from + ((to - from) * i) / n) / 100, off)
      out.push([p.x, p.z, size * (0.86 + next() * 0.28), kind])
    }
  }
  // Date palms on both sides of the road by the lake, and poplars and elms further on.
  lined(40, 57, 15.5, 15, 0.95, 'palm')
  lined(40.3, 57.3, -15.5, 15, 0.9, 'palm')
  lined(57.8, 61.4, 16, 16, 0.85, 'palm')
  lined(67.4, 73, -21, 12, 0.8, 'broadleaf')
  lined(67, 78, 22, 13, 0.7, 'broadleaf')
  lined(9.5, 16, 25, 11, 0.75, 'broadleaf')
  lined(11, 18, -27, 11, 0.8, 'broadleaf')
  lined(23.6, 34, -24, 11, 0.8, 'broadleaf')
  lined(23.6, 34, 24, 12, 0.72, 'broadleaf')
  // Belts of gums: between the road and the railway, behind the main stand, round the paddock and by the lake.
  const belt = (n: number, wide: number, low: number, high: number, ...p: number[]) => {
    const parts = p.length / 2 - 1
    for (let i = 0; i < n; i++) {
      const f = next() * parts
      const k = Math.floor(f) * 2
      const [t, s] = [f % 1, (next() + next() - 1) * wide]
      const [dx, dz] = [p[k + 2] - p[k], p[k + 3] - p[k + 1]]
      const long = Math.hypot(dx, dz)
      out.push([p[k] + dx * t - (dz / long) * s, p[k + 1] + dz * t + (dx / long) * s, low + next() * (high - low), MIX[Math.floor(next() * MIX.length)]])
    }
  }
  belt(620, 40, 0.75, 1.3, -640, -380, -520, -190, -400, -20, -270, 120, -120, 270, 20, 420, 130, 580, 240, 720)
  belt(60, 9, 0.7, 1.1, -250, 60, -150, 160, -60, 245)
  belt(240, 30, 0.65, 1.1, -330, -330, -230, -230, -120, -150, 0, -60, 90, 40)
  belt(70, 16, 0.6, 1, -20, 60, 60, 120, 130, 190)
  belt(60, 14, 0.6, 1, 170, 120, 300, 230, 420, 330)
  belt(150, 34, 0.7, 1.15, 200, 640, 300, 630, 420, 640, 520, 720)
  belt(70, 20, 0.7, 1.2, 270, 455, 285, 540, 290, 640)
  belt(150, 34, 0.6, 1.1, -300, -380, -180, -290, -60, -190, 60, -90)
  belt(120, 22, 0.6, 1.1, 60, 20, 170, 110, 280, 200)
  belt(90, 30, 0.6, 1.1, 600, 240, 560, 420, 610, 560)
  belt(80, 24, 0.7, 1.2, 100, 610, 240, 600, 270, 700)
  // The lines of trees that part the fairways.
  belt(70, 12, 0.7, 1.2, 270, -940, 285, -760, 265, -560)
  belt(70, 12, 0.7, 1.2, 350, -880, 365, -660, 340, -500)
  belt(80, 14, 0.7, 1.2, 420, -700, 460, -440, 520, -280)
  belt(60, 12, 0.7, 1.2, 190, -800, 215, -620, 300, -420)
  belt(60, 14, 0.7, 1.2, 130, -520, 230, -350, 370, -240)
  belt(70, 14, 0.7, 1.2, 480, -260, 600, -40, 700, 150, 780, 330)
  belt(60, 20, 0.7, 1.2, 60, -1160, 200, -1130, 330, -960)
  belt(60, 20, 0.7, 1.2, -420, -1130, -250, -1240, -60, -1260)
  // Streets and gardens of the suburbs round the park.
  for (let i = 0; i < 6000; i++) {
    const [a, d] = [next() * 6.283, 620 + Math.sqrt(next()) * 1150]
    const [x, z] = [30 + Math.cos(a) * d, -330 + Math.sin(a) * d]
    if (course.survey(x, z).away > 190) out.push([x, z, 0.5 + next() * 0.5, 'broadleaf'])
  }
  return out
}

/* ---------- Walls ---------- */

const beds = (side: -1 | 1, lap: number) => GRAVEL.some((g) => g.side === side && lap > g.rows[0][0] - 0.3 && lap < g.rows[g.rows.length - 1][0] + 0.3)
function board(lap: number, side: -1 | 1) {
  const run = Math.floor(lap / 0.62)
  if (beds(side, lap)) return run % 3 ? AD.melbourne : AD.bareGreen
  // Names stand in runs where the cameras look; the rest of the walls are plain green.
  if (side === L && lap > 86 && lap < 93) return run % 2 ? AD.melbourne : AD.bareGreen
  const kind = (run * 7 + (side > 0 ? 3 : 0)) % 9
  return kind === 2 || kind === 7 ? AD.maroon : kind === 4 ? AD.bareGreen : AD.melbourne
}
function near(lap: number, side: -1 | 1): number | undefined {
  if (beds(side, lap) || (side === R && lap > 6.4 && lap < 8.6)) return undefined
  if (side === L && lap > 85.4 && lap < 91.4) return 9
  if (lap > 40 && lap < 61) return 3.6
  return 4.6
}

/* ---------- Pits ---------- */

/** Two low storeys in six blocks with stairs between them, a glazed lounge behind a rail, and a thin white roof. */
function pits({ layout, shell, glass, rail, sweep }: PitTools) {
  const { front, back, from, to } = layout
  const [pale, grey, dark] = ['#d6d4cb', '#a9aaa5', '#33383c']
  const [step, set, top] = [9, front + 2.6, FLOOR + 3.7]
  const n = 6
  const gap = 3.4
  const long = (to - from + gap) / n
  sweep(shell, layout, from, to, [[[back, -1.5], [back, FLOOR + 0.3], pale], [[front - 1.2, FLOOR - 0.02], [front, FLOOR - 0.02], grey], [[front - 1.2, FLOOR + 0.42], [front - 1.2, FLOOR - 0.02], pale], [[back, FLOOR + 0.3], [front - 1.2, FLOOR + 0.42], grey]], step)
  sweep(rail, layout, from, to, [[[front - 1.15, FLOOR + 1.45], [front - 1.15, FLOOR + 0.42], '#b9c6cc']], step)
  sweep(shell, layout, from, to, [[[front - 1.2, FLOOR + 1.52], [front - 1.2, FLOOR + 1.44], '#dfe2e3']], step)
  for (let i = 0; i < n; i++) {
    const [a, b] = [from + i * long, from + (i + 1) * long - gap]
    sweep(glass, layout, a, b, [[[set, top - 0.3], [set, FLOOR + 0.42], '#2f3c44'], [[back + 0.03, FLOOR + 1.3], [back + 0.03, FLOOR + 3], '#2a353c']], step)
    sweep(shell, layout, a, b, [
      [[back, FLOOR + 0.3], [back, top], pale],
      [[front - 1.9, top], [set, top], '#c3c4c0'],
      [[front - 1.9, top + 0.4], [front - 1.9, top], WHITE],
      [[back, top + 0.9], [front - 1.9, top + 0.4], '#dcdedb'],
      [[back, top], [back, top + 0.9], WHITE],
    ], step)
    for (const u of [a, b]) shell.in(frameAt(layout, u, (set + back) / 2, FLOOR)).box([0, 2, 0], [0.3, 3.9, back - set], pale)
    for (let u = a + 0.4; u < b; u += 4.2) shell.in(frameAt(layout, u, front - 1, FLOOR + 0.4)).box([0, 1.7, 0], [0.14, 3.3, 0.14], '#8e9396')
    for (let u = a + 2; u < b; u += 2.1) shell.in(frameAt(layout, u, set - 0.04, FLOOR + 0.4)).box([0, 1.5, 0], [0.09, 3, 0.1], dark)
    // Plant on the roof.
    for (let u = a + 6; u < b - 3; u += 13) shell.in(frameAt(layout, u, (front + back) / 2 + 2, top + 0.6)).box([0, 0.7, 0], [3.6, 1.3, 2.2], '#9da2a3')
    if (i + 1 < n) shell.in(frameAt(layout, b + gap / 2, front + 4, FLOOR)).box([0, 1.2, 0], [gap, 0.3, 6], grey, 0).box([0, 0.9, -3], [gap, 1.2, 0.1], pale)
  }
  for (const u of [from, to]) shell.in(frameAt(layout, u, (front + back) / 2, 0)).box([0, FLOOR / 2 - 0.7, 0], [0.3, FLOOR + 1.5, back - front], pale)
  // The wall between lane and track is green on the side of the race.
  const { wall } = layout
  sweep(shell, layout, from - 8, to + 8, [[[wall - 0.34, 1], [wall - 0.34, 0.05], '#2f9d6b']])
  shell.in(new THREE.Matrix4())
  glass.in(new THREE.Matrix4())
}

export const MELBOURNE: Own = { gravel: GRAVEL, tarmac: [MAROON], paint: PAINT, bare: [MAROON], stands, solids, house, build, trees, board, verge: near, fenced: (lap, side) => !(side === R && lap > 93.5 && lap < 100) && !(side === R && lap < 1.4), cover: '#2f9d6b', pits }
