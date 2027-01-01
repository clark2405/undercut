import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import { type Kit, type P3, rect } from '../landmark-kit'
import { inside, outline } from '../mesh'
import { FLOOR, frameAt, type PitTools } from '../pit-building'
import { random } from '../textures'
import type { Grandstand, Own, Paint, Planted, Row, Site } from './own'
import { at, band, bed, block, flags, front, gantry, grandstand, groundName, type Hill, hillside, kitAt, L, lane, lay, lattice, marquee, type Pair, patches, planting, plot, R, ribbon, ring, screenTruck, shades, shed, type Spot, villages, write } from './parts'
import { parked, people } from './pieces'
import type { Tier } from './terrace'

/**
 * The Hungaroring as it stands. Places were measured on a satellite picture laid over the map. In 2024 the
 * stand and the pits of 1986 were in use for the last time; since 2025 a new stand and new pits take their place.
 */

const old = (course: Course) => course.replay.meta.date < '2025'

const [TEAL, GREEN, YELLOW, MAROON, WHITE] = ['#1a8a75', '#159457', '#e6c52c', '#6b1f42', '#e9e8e2']
const [TAR, PALE, SLAB, DUST] = ['#5d5b58', '#8d8779', '#a09c94', '#a18f6c']

/** Service roads round the circuit, as x and z of the places they pass. */
const ROADS: readonly number[][] = [
  [-282, -873, -232, -835, -182, -823, -40, -804], [160, -1146, 235, -1071, 319, -988, 386, -930, 436, -863, 487, -796, 546, -713, 554, -680],
  [269, -979, 319, -904, 370, -838, 412, -771, 487, -704, 504, -646, 500, -571, 454, -487, 463, -429, 497, -345, 539, -303, 547, -262, 472, -186, 439, -169, 372, -111, 250, 60, 160, 140, 130, 200, 60, 226],
  [-716, -180, -692, -290, -678, -380, -670, -480, -664, -560], [-460, 120, -340, 30, -300, 26, -120, 150, 60, 262, 150, 240, 230, 180],
]

/** The public road along the back of the circuit, which the map draws. */
const PUBLIC = [69, -1104, 303, -955, 337, -921, 525, -713, 545, -687, 550, -673] as const

/** The yard behind the main stand. */
const YARD = [-392, -118, -370, -108, -216, 25, -160, 70, -100, 118, -120, 142, -250, 68, -400, -76]

/** Ground worn bare round a place: three uneven patches, one inside the other, so that it fades into the grass. */
const worn = (color: string, strength: number, x: number, z: number, wide: number, deep: number, seed: number): Paint[] => [1, 0.8, 0.58].map((size, k) => {
  const next = random(seed * 7 + k)
  const waves = [2, 3, 5, 8, 13].map((n) => [n, next() * 6.3, 0.34 / Math.sqrt(n)])
  return { color, strength, soft: true, area: Array.from({ length: 56 }, (_, i) => {
    const a = (i / 56) * Math.PI * 2
    const far = size * (1 + waves.reduce((sum, [n, from, tall]) => sum + Math.sin(a * n + from) * tall, 0) * 0.6)
    return [x + Math.cos(a) * wide * far, z + Math.sin(a) * deep * far]
  }).flat() }
})

const PAINT: Paint[] = [
  // Straw where the July sun burns longest, and bare earth by the motocross course.
  ...worn('#a3935c', 0.13, 385, -230, 62, 96, 3), ...worn(DUST, 0.2, 392, -288, 24, 42, 8), ...worn(DUST, 0.17, 318, -262, 38, 34, 15), ...worn('#a3935c', 0.15, 290, -200, 44, 30, 21),
  { color: '#9c8f58', strength: 0.45, soft: true, area: [-262, 134, 14, 242, 56, 241, -179, 113] },
  { color: '#a3935c', strength: 0.4, soft: true, area: [-300, -860, -170, -810, -120, -700, -200, -640, -300, -720] },
  { color: '#a3935c', strength: 0.4, soft: true, area: [310, -900, 420, -760, 480, -640, 430, -560, 380, -700, 320, -800] },
  // The yards behind the main stand and the paddocks.
  { color: '#aaa294', area: YARD },
  { color: TAR, area: [-330, -172, -118, 4, -60, 40, -8, 78, 8, 60, -10, 40, 30, 14, -10, -30, -150, -160, -268, -262, -300, -245, -320, -226] },
  // The yard for lorries inside the first corner: tarmac worn pale in the middle, with trees and grass round it.
  { color: TAR, area: [-502, -340, -480, -372, -440, -364, -398, -325, -345, -281, -302, -243, -310, -224, -332, -234, -372, -237, -382, -244, -386, -254, -398, -260, -412, -262, -434, -282, -432, -297, -454, -300] },
  { color: '#74716c', strength: 0.55, area: [-400, -314, -376, -306, -340, -272, -322, -246, -350, -256, -384, -262, -396, -290] },
  { color: TAR, area: [-60, -190, -100, -150, -112, -160, -118, -196, -66, -256, -10, -208, 16, -190, 26, -166, 0, -152, -20, -160, -34, -172] },
  // Two landing places for helicopters by the medical centre.
  ...([[32, 51], [54, 68]] as const).flatMap(([x, z]): Paint[] => [
    { color: '#8f8b85', area: ring(x, z, 7.6) }, { color: '#6d7040', area: ring(x, z, 6.4) },
    { color: '#f0eee8', wide: 2.6, path: [x - 4, z - 1, x + 4, z + 1] }, { color: '#f0eee8', wide: 2.6, path: [x + 1, z - 4, x - 1, z + 4] },
  ]),
  // The driving centre inside the fifth and the sixth corner: tarmac lanes round a skid disc and two long skid pads.
  lane(TAR, 8, 74, -858, 40, -915, 10, -966, 4, -984, 8, -1006, 24, -1022, 46, -1029, 78, -1022, 118, -992, 158, -944, 176, -926, 188, -872, 198, -822, 212, -772),
  lane(TAR, 9, 82, -862, 82, -848, 62, -834, 50, -818, 30, -800, 8, -768, 8, -744, 18, -704),
  lane(TAR, 9, 50, -818, 90, -816, 124, -811, 156, -806, 184, -812, 197, -820),
  lane(TAR, 9, 14, -994, 16, -1006, 40, -1007, 60, -1010),
  { color: TAR, area: ring(56, -980, 31) },
  { color: TAR, area: [46, -954, 60, -946, 74, -950, 88, -938, 106, -910, 156, -824, 148, -810, 122, -814, 100, -850, 58, -920] },
  { color: TAR, area: [98, -962, 110, -978, 124, -968, 142, -928, 172, -858, 184, -826, 168, -832, 152, -842, 126, -900] },
  lane(TAR, 9, 90, -952, 104, -930, 140, -864, 160, -836),
  { color: '#7d7a75', area: ring(56, -980, 23) },
  { color: SLAB, wide: 7, path: Array.from({ length: 13 }, (_, i) => [56 + Math.cos(-1.9 + i * 0.235) * 19.5, -980 + Math.sin(-1.9 + i * 0.235) * 19.5]).flat() },
  { color: '#625f5c', area: ring(56, -980, 15) },
  { color: SLAB, area: [58, -935, 67, -939, 114, -861, 106, -857] },
  { color: SLAB, area: [130, -920, 136, -922, 162, -866, 154, -863] },
  // Its car park, and the small loop to the south of it.
  { color: TAR, area: [48, -811, 100, -804, 159, -799, 159, -789, 96, -794, 50, -801] },
  lane(TAR, 11, 100, -662, 50, -644, 18, -640, -4, -648, -10, -664, -4, -684, 14, -698, 50, -697, 100, -705, 136, -712, 152, -708, 158, -696, 148, -680, 118, -668, 100, -662),
  { color: SLAB, wide: 5.5, path: [98, -667, 60, -652, 28, -643, 12, -642, -1, -650, -6, -664, -2, -678, 9, -688] },
  // Roads round the circuit.
  ...ROADS.map((p) => lane(PALE, 5, ...p)),
  // Terraces mown into the slope behind the stands.
  ...[0, 1, 2, 3, 4].map((i): Paint => ({ ...lane('#5f7034', 3.5, -200 - i * 9, 128 + i * 12, -60 - i * 8, 208 + i * 12, 10 - i * 4, 246 + i * 11), soft: true })),
  // Green behind the kerbs inside the corners.
  ...([[13, 15.6, R], [25, 27.2, L], [30.2, 31.6, R], [41, 42.6, L], [46, 49, R], [71, 73, R], [80.4, 82, R], [85.8, 88, L], [92, 95.4, R]] as const).map(([a, b, side]): Paint => ({ color: GREEN, band: band(side, [a, 5.8, 6.2], [a + 0.3, 5.6, 8.2], [b - 0.3, 5.6, 8.2], [b, 5.8, 6.2]) })),
]

/** Colours painted on the run-off. */
const RIBBONS = [
  // The first two corners: wide fields of turquoise, with room for lettering.
  ribbon(L, [TEAL], [13, 7.4, 8.4], [13.7, 7.6, 21], [14.6, 7.6, 25], [15.4, 7.6, 24], [16.6, 7.6, 21], [18, 7.4, 8.4]),
  ribbon(R, [TEAL], [25, 7.4, 8.4], [25.6, 7.6, 18], [26.6, 7.6, 21], [27.6, 7.6, 16], [28.6, 7.2, 8]),
  ribbon(L, [GREEN, TEAL], [30.3, 7.4, 8], [30.9, 7.6, 11], [32, 7.6, 11], [33, 7.2, 8]),
  ribbon(R, [TEAL], [41.4, 7.4, 8.4], [42.1, 7.6, 17], [43.4, 7.6, 17], [45, 7.2, 8]),
  ribbon(L, ['#c43a34', WHITE], [54.3, 7.2, 8], [55, 7.6, 11], [55.8, 7.6, 11], [56.4, 7.2, 8]),
  ribbon(L, [GREEN], [61.8, 7.2, 8], [62.6, 7.4, 10], [64, 7.4, 10], [65, 7.2, 8]),
  ribbon(L, [TEAL], [69.9, 7.2, 8], [70.8, 7.6, 17], [72, 7.6, 17], [73.2, 7.2, 8]),
  ribbon(R, [MAROON], [85.6, 5, 8], [86, 5, 26], [86.6, 5, 30], [87.2, 5, 24], [87.8, 5, 14], [88.4, 5, 8]),
]

const TARMAC = [
  band(L, [13.2, 5, 12], [13.6, 5, 20], [14, 5, 36], [14.5, 5, 42], [15, 5, 34], [16, 5, 30], [17, 5, 31], [18, 5, 24], [19, 5, 12]),
  band(R, [25, 5, 10], [25.5, 5, 22], [26, 5, 35], [26.5, 5, 38], [27, 5, 28], [28, 5, 14], [29, 5, 9]),
  band(L, [29.6, 5, 9], [30.5, 5, 30], [31, 5, 29], [32, 5, 26], [32.6, 5, 20], [33.2, 5, 9]),
  band(R, [40.9, 5, 12], [41.5, 5, 36], [42, 5, 64], [42.5, 5, 60], [43, 5, 51], [44, 5, 33], [45, 5, 15], [45.6, 5, 9]),
  band(L, [45.2, 5, 8], [46, 5, 18], [46.5, 5, 46], [47, 5, 46], [47.5, 5, 28], [48, 5, 18], [48.8, 5, 8]),
  band(R, [57.4, 5, 10], [58.5, 5, 19], [59, 5, 23], [59.5, 5, 29], [60, 5, 20], [61, 5, 10]),
  band(L, [61.6, 5, 9], [62, 5, 18], [62.5, 5, 37], [63, 5, 26], [64, 5, 20], [65, 5, 12], [65.6, 5, 8]),
  band(L, [69.8, 5, 8], [70.5, 5, 19], [71, 5, 37], [71.5, 5, 56], [72, 5, 34], [72.5, 5, 21], [73.4, 5, 9]),
  band(L, [80.2, 5, 12], [80.6, 5, 25], [81, 5, 38], [81.5, 5, 36], [82, 5, 34], [83, 5, 30], [83.6, 5, 20], [84.2, 5, 10]),
  band(R, [85.3, 5, 10], [86, 5, 42], [86.5, 5, 38], [87, 5, 29], [87.5, 5, 24], [88.2, 5, 14], [88.8, 5, 9]),
  band(L, [91, 5, 9], [92, 5, 18], [93, 5, 18], [94, 5, 17], [95, 5, 16], [96.4, 5, 9]),
]

/** The sand trap outside the chicane, with the hillside stand above it. */
const GRAVEL = [band(L, [54.6, 11, 13], [55, 12, 34], [55.6, 12, 47], [56.2, 12, 46], [56.8, 10, 30], [57.4, 8, 12])]

/** The walls behind the run-off of the first corner and behind the sand: metres from the middle of the road, by lap. */
const WALLS = [
  [[13.2, 13], [13.6, 20], [13.9, 25], [14.2, 36], [14.4, 41], [14.6, 43], [14.8, 38], [15.2, 35], [16, 34], [17.2, 31], [18, 25], [19, 13]],
  [[52.4, 11], [53.2, 17], [53.6, 17]],
  [[66.4, 12], [67.2, 25], [68, 37], [68.3, 40], [69.2, 26], [70, 13]],
] as const
/** Where the wall behind the sand of the chicane runs straight, as it cannot follow the road there. */
const SAND: Pair[] = [[242, -911], [299, -847], [295, -828], [257, -752]]
const wall = (lap: number, side: -1 | 1) => {
  if (side < 0 && lap > 53.6 && lap < 57.3) return NaN
  for (const list of side < 0 ? WALLS.slice(0, 2) : WALLS.slice(2)) for (let i = 1; i < list.length; i++) {
    const [[a, u], [b, v]] = [list[i - 1], list[i]]
    if (lap >= a && lap <= b) return u + ((v - u) * (lap - a)) / (b - a)
  }
  return undefined
}

const deck = (lift: number, deep: number, rise: number): Tier[] => [{ lift, walk: 1, deep, rise }]

/** Front rows, in the direction the cars go. */
const MAIN: Pair[] = [[-150, 33], [-357, -138]]
const LAST: Pair[] = [[28, 192], [-55, 121], [-97, 89], [-146, 50]]
const HAIRPIN: Pair[][] = [[[128, 152], [86, 186]], [[78, 184], [36, 196]]]
const UPPER: Pair[] = [[14, 226], [-86, 156]]
/** One long stand up the hill, all the way into the first corner. */
const FIRST: Pair[] = [[-466, -230], [-606, -347.5]]
const CLIMB: Pair[][] = [[[139, -1023], [183, -979]], [[233, -923], [303, -848]]]
const BACK: Pair[] = [[391, -112], [331, -50]]

/** What most people wear in the stands at both ends of the straight. */
const REDS = ['#c9202a', '#d2281f', '#c9202a', '#ef5a1c', '#ff7a1a', '#b8332c', '#f1efe9'] as const

function stands(course: Course): Grandstand[] {
  const some = { full: 0.97 }
  const [blue, teal] = [patches(['#2f6fae', '#2f6fae', '#8d9095'], 3, 6), patches(['#3f93a8', '#3f93a8', '#8d9095'], 5, 6)]
  const main = old(course)
    ? grandstand(course, front(MAIN, 25, L), { ...some, tiers: deck(2, 23, 9.5), seats: patches(['#9a9d98', '#9a9d98', '#7d3c30'], 9, 6), seed: 5, more: 6, level: true, concrete: '#a7a49b' })
    : grandstand(course, front(MAIN, 36, L), { ...some, tiers: [{ lift: 2.6, walk: 1.4, deep: 17, rise: 8 }, { lift: 2.8, walk: 2.4, deep: 13, rise: 6 }], seats: patches(['#dc7f7f', '#dc7f7f', '#e3dfda'], 9, 6), seed: 5, more: 9, level: true, concrete: '#b5b3ad' })
  return [
    main,
    grandstand(course, front(LAST, 28, L), { ...some, tiers: deck(1.6, 26, 13), seats: teal, seed: 11, shirts: REDS, share: 0.5, scaffold: true }),
    grandstand(course, front(HAIRPIN[0], 15, L), { ...some, tiers: deck(1.6, 13, 5.6), seats: blue, seed: 12, scaffold: true }),
    grandstand(course, front(HAIRPIN[1], 20, L), { ...some, tiers: deck(1.6, 18, 8), seats: blue, seed: 13, scaffold: true }),
    grandstand(course, front(UPPER, 18, L), { ...some, tiers: deck(1.4, 16, 8), seats: teal, seed: 14, scaffold: true, lifted: 1 }),
    grandstand(course, front(FIRST, 32, L), { ...some, tiers: deck(2, 30, 16), seats: blue, seed: 17, shirts: REDS, share: 0.8, scaffold: true }),
    ...CLIMB.map((line, i) => grandstand(course, front(line, 19, L), { ...some, tiers: deck(1.4, 17, 7), seats: patches(['#4d3a38', '#4d3a38', '#8d9095'], 23 + i, 6), seed: 21 + i, scaffold: true })),
    grandstand(course, front(BACK, 12, L), { ...some, tiers: deck(1.6, 10, 4.6), seats: blue, seed: 27, scaffold: true }),
  ]
}

/** The frame of the main stand: x along its front, z out towards the road, with the front row at 0. */
function mainFrame(site: Site, bright = site.bright) {
  const [[ax, az], [bx, bz]] = MAIN
  const [dx, dz] = [bx - ax, bz - az]
  const long = Math.hypot(dx, dz)
  const run = front(MAIN, 30, L)
  const y = run.reduce((sum, s) => sum + site.level(s.near.x, s.near.y), 0) / run.length
  return { k: kitAt(site, (ax + bx) / 2, (az + bz) / 2, -dz / long, dx / long, bright, y), half: long / 2, y }
}

/** A plate that stands across the front: its outline as z and y, and its thickness along x. */
function slab(k: Kit, x: number, wide: number, line: readonly (readonly [z: number, y: number])[], color: string) {
  const [a, b] = [x - wide / 2, x + wide / 2]
  for (let i = 1; i + 1 < line.length; i++) for (const s of [a, b]) k.triangle([s, line[0][1], line[0][0]], [s, line[i][1], line[i][0]], [s, line[i + 1][1], line[i + 1][0]], color)
  line.forEach(([z, y], i) => {
    const [z1, y1] = line[(i + 1) % line.length]
    k.quad([a, y, z], [b, y, z], [b, y1, z1], [a, y1, z1], color)
  })
}

/**
 * The stand of 2025: one great plate, 272 by 33 metres, that rises towards the road from a valley above the
 * last rows, on leaning slabs of concrete and thin struts behind.
 */
function newStand(site: Site): Span[] {
  const { k, half, y } = mainFrame(site)
  const [grey, white, dark, raw] = ['#b9bdc0', '#f0f1f0', '#3a3d41', '#a9a59c']
  const edge: [z: number, y: number][] = [[-5, 28.5], [-30, 22], [-39, 25]]
  // The ends run slantwise, so that the front is longer than the back.
  const ends = [half + 7, half - 1, half + 3]
  const n = 30
  for (let j = 0; j < 2; j++) {
    const [[z0, y0], [z1, y1]] = [edge[j], edge[j + 1]]
    for (let i = 0; i < n; i++) {
      const x = (e: number, i: number) => (i / n * 2 - 1) * ends[e]
      k.quad([x(j, i), y0, z0], [x(j, i + 1), y0, z0], [x(j + 1, i + 1), y1, z1], [x(j + 1, i), y1, z1], i % 2 ? grey : '#adb1b4')
    }
    k.quad([-ends[j], y0 - 1.5, z0 - 0.3], [ends[j], y0 - 1.5, z0 - 0.3], [ends[j + 1], y1 - 1.5, z1], [-ends[j + 1], y1 - 1.5, z1], dark)
    for (const s of [-1, 1]) k.quad([s * ends[j], y0 - 1.5, z0], [s * ends[j + 1], y1 - 1.5, z1], [s * ends[j + 1], y1 + 0.25, z1], [s * ends[j], y0 + 0.25, z0], white)
  }
  k.quad([-ends[0], edge[0][1] - 1.5, edge[0][0]], [ends[0], edge[0][1] - 1.5, edge[0][0]], [ends[0], edge[0][1] + 0.25, edge[0][0] + 0.3], [-ends[0], edge[0][1] + 0.25, edge[0][0] + 0.3], white)
  k.quad([-ends[2], edge[2][1] - 1.5, edge[2][0]], [ends[2], edge[2][1] - 1.5, edge[2][0]], [ends[2], edge[2][1] + 0.25, edge[2][0]], [-ends[2], edge[2][1] + 0.25, edge[2][0]], white)
  const fins = 24
  for (let i = 0; i <= fins; i++) {
    const x = (i / fins * 2 - 1) * (half - 2)
    const end = i === 0 || i === fins
    slab(k, end ? Math.sign(x) * (half + 0.6) : x, end ? 1.8 : 0.9, end ? [[-26.6, 7.6], [-31.6, 7.6], [-29, 20.7], [-22, 22.4]] : [[-32.6, 12], [-36, 12], [-35.6, 22.4], [-28.6, 21.2]], raw)
    // Struts lean both ways between the wall and the back edge.
    for (const s of [-3.4, 3.4]) if (Math.abs(x + s) < half) k.beam([x, 14.2, -41.6], [x + s, 24, -38.6], 0.45, i % 2 ? '#e6e7e6' : '#2b2d30')
  }
  // A white balcony in front of the upper seats, and glazed boxes at the back of them.
  k.quad([-half - 1, 9.6, -17.6], [half + 1, 9.6, -17.6], [half + 1, 12.2, -16.8], [-half - 1, 12.2, -16.8], white)
  k.quad([-half - 1, 9.6, -17.6], [half + 1, 9.6, -17.6], [half + 1, 9.6, -19.6], [-half - 1, 9.6, -19.6], '#8c8e8f')
  k.box(0, 20, -35.4, half * 2 - 8, 2.2, 2, '#46535c', 'glass')
  // Behind the rows run two floors with a white deck over them. Their last bays stand open.
  k.box(0, 0, -38, half * 2 - 18, 12.6, 7, raw, 'concrete')
  k.box(0, 12.6, -37, half * 2 + 5, 1.6, 10.6, white)
  for (const s of [-1, 1]) {
    const x = s * (half - 4.4)
    k.box(s * (half - 8.9), 0.4, -38, 0.3, 11.8, 6.6, '#2f3d46', 'glass')
    for (const y of [3.9, 8.2]) k.box(x, y, -38, 9.4, 0.5, 7.4, '#cfcdc6')
    for (const [u, z] of [[half + 0.2, -34.8], [half + 0.2, -41.3], [half - 4.4, -41.3]] as const) k.box(s * u, 0, z, 0.5, 12.6, 0.5, raw)
    k.box(x, 0, -35, 9, 12.6, 0.4, '#3a3d41')
    // People look out from the deck, over a rail at its end and its back.
    const out = half + 2.3
    for (const y of [14.7, 15.25]) {
      k.beam([s * out, y, -32], [s * out, y, -42], 0.06, '#c9cdd0')
      k.beam([s * out, y, -42], [s * (half - 22), y, -42], 0.06, '#c9cdd0')
    }
    people(site, k.at([s * (out - 0.5), 14.2, -32.4]), k.at([s * (out - 0.5), 14.2, -41.6]), 61 + s)
    people(site, k.at([s * (out - 1), 14.2, -41.4]), k.at([s * (half - 22), 14.2, -41.4]), 65 + s)
    // The end of the rows: a rail of pale concrete that climbs with the lower ones, the shade of the gap over them, and
    // the white foot of the upper ones.
    slab(k, s * (half + 0.4), 0.7, [[0.4, 1.8], [0.4, 3.7], [-18.4, 11.9], [-18.4, 9.9]], '#bdb9b0')
    slab(k, s * (half + 0.2), 0.3, [[-18.4, 8.2], [-18.4, 12.9], [-32, 18.2], [-32, 8.2]], '#2b2e32')
    slab(k, s * (half + 0.4), 0.8, [[-17.4, 12], [-17.4, 14.8], [-27.6, 18.6], [-27.6, 16]], white)
    // A bank of grass leans against it, and falls away to the land beside.
    const [cols, rows] = [6, 12]
    const wide = s < 0 ? 11 : 9
    const grass = (i: number, j: number): P3 => {
      const [u, z] = [half + 0.7 + (i / cols) * wide, -4.4 - (j / rows) * 29]
      const [gx, , gz] = k.at([s * u, 0, z])
      const land = site.level(gx, gz) - y - 0.25
      const top = Math.max(land, Math.min(7.6, (-4 - z) * 0.45))
      return [s * u, land + (top - land) * (1 - THREE.MathUtils.smoothstep(i / cols, 0.12, 1)), z]
    }
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const four = [grass(i, j), grass(i + 1, j), grass(i + 1, j + 1), grass(i, j + 1)] as const
      k.quad(...four, ['#7c883c', '#7f8a3d', '#79853a', '#818b3f'][(i * 5 + j * 3 + ((i * j) % 3)) % 4], 'gravel', four.flatMap(([u, , z]) => [u / 4, z / 4]))
    }
  }
  const [p, q] = [k.at([-half, 0, -22]), k.at([half, 0, -22])]
  return [{ a: new THREE.Vector2(p[0], p[2]), b: new THREE.Vector2(q[0], q[2]), wide: 38, low: y + 20, high: y + 29 }]
}

/** The stand of 1986: a white skin over arches, on green posts. */
function oldStand(site: Site): Span[] {
  const { k, half, y } = mainFrame(site)
  const green = '#234b37'
  // It covered all but the last blocks.
  const [from, to] = [-half + 46, half]
  const bays = Math.round((to - from) / 11)
  const wide = (to - from) / bays
  for (let i = 0; i < bays; i++) {
    const x = from + i * wide
    const p = (f: number, z: number, up = 0): P3 => [x + f * wide, (z > -12 ? 14.6 : 16.2) + Math.sin(f * Math.PI) * 1.5 + up, z]
    for (let j = 0; j < 5; j++) {
      k.quad(p(j / 5, 1.5), p((j + 1) / 5, 1.5), p((j + 1) / 5, -26), p(j / 5, -26), '#e9e8e3')
      k.quad(p(j / 5, 1.5, -0.15), p((j + 1) / 5, 1.5, -0.15), p((j + 1) / 5, -26, -0.15), p(j / 5, -26, -0.15), '#c9c8c2')
    }
    for (const z of [-1.5, -25]) k.box(x, 0, z, 0.4, z > -12 ? 14.6 : 16.2, 0.4, green)
    k.beam([x, 14.2, 1.5], [x, 15.8, -26], 0.35, green)
    k.beam([x, 13, -1.5], [x + wide, 13, -1.5], 0.25, green)
    k.beam([x, 13, -1.5], [x + wide / 2, 14.8, -1.5], 0.2, green)
    k.beam([x + wide / 2, 14.8, -1.5], [x + wide, 13, -1.5], 0.2, green)
  }
  k.box((from + to) / 2, 0, -27.4, to - from, 14, 2.6, '#c9c5ba', 'office')
  const [p, q] = [k.at([from, 0, -12]), k.at([to, 0, -12])]
  return [{ a: new THREE.Vector2(p[0], p[2]), b: new THREE.Vector2(q[0], q[2]), wide: 30, low: y + 12.6, high: y + 18 }]
}

/** A pylon of the power line that passes behind the last corner. */
function pylon(k: Kit, tall: number) {
  const steel = '#7f878b'
  lattice(k, 0, 0, 5.5, 1.5, 0, tall, steel, 0.24, 6)
  for (const [y, wide] of [[0.62, 9], [0.76, 11], [0.9, 7]] as const) {
    k.beam([-wide, tall * y, 0], [wide, tall * y, 0], 0.4, steel)
    for (const s of [-1, 1]) k.beam([s * wide, tall * y, 0], [s * 0.8, tall * y + 3, 0], 0.22, steel)
  }
}

const PYLONS: Pair[] = [[430, 250], [190, 336], [-60, 424], [-320, 512]]

/** A lorry with its trailer, along the x of its kit. */
function lorry(k: Kit, long: number, color: string) {
  k.box(0, 1, 0, long, 2.9, 2.5, color)
  k.box(long / 2 + 1.5, 0.5, 0, 2.2, 2.9, 2.4, '#d9dcde')
  k.box(long / 2 + 2.62, 1.9, 0, 0.06, 1.1, 2.1, '#20272c')
  k.box(0, 0.05, 0, long * 0.86, 0.95, 2, '#25272a')
}

/** What stands in the yards: lorries, vans and tents where the picture shows them, and rows of cars. */
function yards(site: Site) {
  const next = random(41)
  const cars = (ax: number, az: number, bx: number, bz: number, full = 0.85) => parked(site, (ax + bx) / 2, (az + bz) / 2, (Math.atan2(az - bz, bx - ax) * 180) / Math.PI, Math.hypot(bx - ax, bz - az), 5.3, full, Math.round(ax + bz * 3))
  /** `turn` counts from east towards south. */
  const kit = (x: number, z: number, turn: number) => kitAt(site, x, z, -Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180))
  // Inside the first corner.
  for (const [x, z, long, color] of [[-411, -290, 14, '#e4e6e6'], [-398, -279, 14, '#e9ebee'], [-493, -334, 13, '#eceae4'], [-480, -325, 11, '#e4e6e6'], [-450, -323, 17, '#d9d2dc'], [-392, -307, 11, '#e4e6e6'], [-389, -304, 11, '#c9ced4'], [-392, -282, 9, '#e4e6e6'], [-362, -291, 6, '#e4e6e6'], [-355, -286, 7, '#e4e6e6'], [-398, -260, 9, '#e6e2d8']] as const) if (site.free(x, z)) lorry(kit(x, z, 40), long, color)
  for (const [x, z, w, d, color] of [[-417, -326, 19, 17, '#e4e6e6'], [-441, -337, 9, 8, '#e4e6e6'], [-434, -331, 7, 7, '#e4e6e6'], [-463, -353, 9, 7, '#c8402c'], [-454, -345, 8, 6, '#d9562f'], [-480, -347, 10, 7, '#e4e6e6']] as const) if (site.free(x, z)) marquee(kit(x, z, 40), w, d, color)
  cars(-370, -251, -319, -240)
  cars(-376, -242, -340, -236)
  cars(-340, -236, -312, -222)
  cars(-470, -326, -448, -310, 0.6)
  cars(-447, -362, -424, -345, 0.7)
  cars(-420, -274, -402, -262, 0.6)
  // Beside the hairpin before the last corner: vans, trailers and tents of the smaller series.
  for (const [ax, az, bx, bz] of [[-104, -178, -64, -232], [-84, -168, -40, -226], [-66, -160, -30, -202]] as const) for (let t = 0.05; t < 1; t += 0.13) {
    const [x, z] = [ax + (bx - ax) * t, az + (bz - az) * t]
    if (!site.free(x, z)) continue
    if (next() < 0.34) marquee(kit(x, z, -48), 9 + next() * 3, 7)
    else lorry(kit(x, z, 38 + next() * 8), 8 + next() * 3, ['#e4e6e6', '#e4e7ea', '#c9402f', '#e9ebee', '#5a78a8'][Math.floor(next() * 5)])
  }
  cars(-62, -224, -40, -240)
  cars(-18, -172, 14, -190)
  // The big tent behind the medical centre.
  pavilion(kit(8, 62, 37), 20, 11, 4, 2.8)
  // The end of the paddock.
  cars(-32, -31, 24, 10)
  cars(-48, 34, -15, 61)
  cars(-34, 14, -18, 24)
  // The driving centre: its car park, small blue huts by the skid pads, and rows of cones.
  cars(54, -806, 98, -799, 0.4)
  cars(104, -799, 156, -794, 0.3)
  for (const [x, z] of [[72, -952], [123, -866], [146, -858], [97, -682]] as const) {
    const k = kit(x, z, 60)
    k.box(0, 0, 0, 5, 2.8, 4, '#dfe3e2', 'office')
    k.box(0, 2.8, 0, 7, 0.35, 6, '#4f9aa6')
  }
  for (const [ax, az, bx, bz] of [[56, -932, 104, -854], [69, -940, 116, -862], [128, -918, 152, -862], [138, -923, 164, -867]] as const) for (let i = 0; i <= 12; i++) {
    const [x, z] = [ax + ((bx - ax) * i) / 12, az + ((bz - az) * i) / 12]
    kitAt(site, x, z).prism(rect(0, 0, 0.6, 0.6), 0, 0.8, '#e8662a', 'plain', '#f4f1ea', rect(0, 0, 0.1, 0.1))
  }
  for (const [x, z] of [[70, -900], [142, -880], [40, -648]] as const) parked(site, x, z, 0, 3, 5.3, 1, x)
}

/** A white tent as long as a house, with a ridge from end to end. */
function pavilion(k: Kit, w: number, d: number, tall: number, rise: number) {
  k.box(0, -0.5, 0, w, tall + 0.5, d, '#eceae5')
  for (const s of [-1, 1]) k.triangle([(s * w) / 2, tall, -d / 2], [(s * w) / 2, tall, d / 2], [(s * w) / 2, tall + rise, 0], '#eceae5')
  k.roof(0, tall - 0.05, 0, w + 0.4, rise + 0.1, d + 0.5, '#e4e6e6')
  // Seams where the frames stand.
  const bays = Math.round(w / 5)
  for (let i = 0; i <= bays; i++) for (const s of [-1, 1]) k.box((i / bays - 0.5) * w, 0, s * (d / 2 + 0.03), 0.16, tall, 0.06, '#c9cac8')
}

/** The medical centre by the landing places: one white floor with a row of windows, a wide door and a dark roof with hips. */
function medical(site: Site, b: Block) {
  const { k, w } = plot(site, b)
  const [d, tall] = [13, 3.7]
  k.box(0, -0.6, 0, w, tall + 0.6, d, '#eeede8')
  k.box(0, -0.6, 0, w + 0.1, 0.9, d + 0.1, '#a9a8a2')
  k.prism(rect(0, 0, w + 1.5, d + 1.5), tall, 0.22, '#dcdcd6')
  k.prism(rect(0, 0, w + 1.5, d + 1.5), tall + 0.22, 2.3, '#4b4e52', 'plain', '#54575b', rect(0, 0, w - d + 2, 0.3))
  const pane = (x: number, z: number, wide: number, high: number, low: number, color: string, across = true) => {
    k.box(x, low - 0.08, z, across ? wide + 0.24 : 0.1, high + 0.16, across ? 0.1 : wide + 0.24, '#fafaf6')
    k.box(x, low, z, across ? wide : 0.16, high, across ? 0.16 : wide, color)
  }
  const n = Math.floor(w / 2.7)
  for (const s of [-1, 1]) {
    // The doors for the ambulances take the place of two windows, on both sides.
    for (let i = 0; i < n; i++) if (i !== n - 3 && i !== n - 4) pane(((i + 0.5) / n - 0.5) * (w - 1), s * (d / 2), 1.3, 1.45, 1.15, '#34434c')
    pane(((n - 3) / n - 0.5) * (w - 1), s * (d / 2), 3.4, 2.9, 0.05, '#5b6166')
    for (const z of [-3.6, 0, 3.6]) pane(s * (w / 2), z, 1.4, 1.45, 1.15, '#34434c', false)
  }
  return true
}

function house(site: Site, b: Block): boolean {
  const { x, y: z } = b.box.getCenter(new THREE.Vector2())
  const near = (u: number, v: number, r = 14) => Math.hypot(x - u, z - v) < r
  if (near(11, 94, 12)) return medical(site, b)
  // The map takes the cross of a landing place for a house, and one that is gone from the infield for one that stands.
  if (near(50, 79, 8) || near(372, -315, 12)) return true
  if (near(288, -303, 12)) {
    const { k, w, d } = plot(site, b)
    pavilion(k, w, d, 4, 2.6)
    return true
  }
  // Outlines of what were stands, tents and vans on the day of the survey.
  if (z > 120 || (x < -440 && x > -640 && z > -380 && z < -190) || near(355, -78, 60) || near(275, -883, 20)) return true
  // Nothing stands on the run-off of the first corner any more.
  const s = site.course.survey(x, z)
  if (s.away < 40 && s.progress > 0.13 && s.progress < 0.19) return true
  if (near(190, -793, 16)) {
    // The white block of the driving centre.
    const { k, w, d } = plot(site, b)
    k.box(0, 0, 0, w, 10, d, '#e8e8e4', 'office')
    k.box(0, 10, 0, w + 1, 0.5, d + 1, '#e2e4e4')
    return true
  }
  // The hall at the end of the paddock.
  if (near(-14, 22, 14)) return shed(site, b, '#e6e5df', '#9a9c9b', 5.4, 'office')
  if (near(145, -894, 24)) return shed(site, b, '#d8d3c8', '#cfc6b4', 0.6)
  return shed(site, b, '#dedcd4', '#c9c8c3', Math.min(b.h, 4.4), 'shed')
}

/** How far a strip beside the road reaches at a place, or nothing where it is not. */
function reach(rows: readonly Row[], lap: number) {
  const k = rows.findIndex(([l]) => l >= lap)
  if (k < 1) return 0
  const [[l0, , a], [l1, , b]] = [rows[k - 1], rows[k]]
  return a + ((b - a) * (lap - l0)) / (l1 - l0)
}

/**
 * Signs of use on the tarmac beside the corners: seams between the lanes it was laid in, newer and older patches, and
 * the marks of cars that ran wide. They keep to what lies open behind the painted part.
 */
function aged(site: Site) {
  const { course, marks } = site
  TARMAC.forEach(({ side, rows }, i) => {
    const next = random(401 + i)
    const [from, to] = [rows[0][0], rows[rows.length - 1][0]]
    const step = 400 / course.length
    const laps = Array.from({ length: Math.ceil((to - from) / step) }, (_, j) => from + (j + 0.5) * step)
    const painted = (lap: number) => Math.max(8.6, ...RIBBONS.map((b) => (b.side === side ? reach(b.rows, lap) + 1 : 0)))
    const strip = (color: string, near: number, wide: number, a: number, b: number) => {
      let row: Row[] = []
      const end = () => {
        if (row.length > 2) marks?.push({ color, band: { side, rows: row } })
        row = []
      }
      for (const lap of laps) {
        if (lap >= a && lap <= b && near > painted(lap) && near + wide < reach(rows, lap) - 0.8) row.push([lap, near, near + wide])
        else end()
      }
      end()
    }
    for (let k = 0; k < 4; k++) {
      const a = from + (to - from) * (0.12 + next() * 0.6)
      strip(['#605e5c', '#545250', '#5b5957'][k % 3], 9.2 + Math.floor(next() * 5) * 5.6, 5.5, a, a + 0.25 + next() * 0.9)
    }
    for (let o = 9.1; o < 46; o += 5.6) strip('#4d4b49', o, 0.18, from, to)
    for (let k = 0; k < 4; k++) {
      const a = from + (to - from) * (0.15 + next() * 0.5)
      const [long, out] = [0.6 + next() * 0.9, 0.45 + next() * 0.4]
      for (const wheel of [0, 1.6]) {
        const path: number[] = []
        for (let j = 0; j <= 10; j++) {
          const lap = a + (long * j) / 10
          const [near, far] = [painted(lap), reach(rows, lap) - 1]
          const off = near + (far - near) * out * (j / 10) ** 1.5 + wheel
          if (off > far) break
          const p = at(course, lap, side * off)
          path.push(p.x, p.z)
        }
        if (path.length > 6) marks?.push({ color: '#4b4947', wide: 0.24, path })
      }
    }
  })
}

/**
 * The open ends of the stand at the first corner: stairs up the side between white rails, and cloth on the lower part of
 * the scaffold.
 */
function standEnds(site: Site) {
  const run = front(FIRST, 32, L)
  const [deep, low, high] = [32, 2, 18]
  for (const i of [0, run.length - 1]) {
    const { near, far } = run[i]
    const other = run[i ? i - 1 : 1].near
    const long = Math.hypot(near.x - other.x, near.y - other.y)
    const [ox, oz, bx, bz] = [(near.x - other.x) / long, (near.y - other.y) / long, (far.x - near.x) / deep, (far.y - near.y) / deep]
    const base = Math.min(...run.map((s) => site.level(s.near.x, s.near.y)))
    const k = kitAt(site, near.x, near.y, ox, oz, site.bright, base)
    // Along the side of the stand from front to back, whichever way that is from here.
    const [[x0, , z0], [x1, , z1]] = [k.at([0, 0, 0]), k.at([1, 0, 0])]
    const s = (x1 - x0) * bx + (z1 - z0) * bz < 0 ? -1 : 1
    const top = (d: number) => low + ((high - low) * Math.max(0, d - 2)) / (deep - 2)
    const sheet = (a: P3, b: P3, c: P3, d: P3, color: string) => (s > 0 ? k.quad(a, b, c, d, color) : k.quad(b, a, d, c, color))
    const land = (d: number, out: number) => site.level(near.x + bx * d + ox * out, near.y + bz * d + oz * out) - base
    // Cloth in lengths of its own, following the steps above, with the name of the circuit on it.
    for (let d = 5; d < deep - 1; d += 4) {
      const [a, b] = [d + 0.06, d + 3.94]
      const [p, q] = [top(a) - 1, top(b) - 1]
      const foot = (v: number) => Math.min(top(v) - 1.4, Math.max(land(v, 0) + 0.6, top(v) - 6.4))
      sheet([s * a, foot(a), 0.25], [s * b, foot(b), 0.25], [s * b, q, 0.25], [s * a, p, 0.25], (d - 5) % 8 ? '#27584d' : '#2a5e52')
    }
    write(site, 'HUNGARORING', 1.7, '#dfe2dc', (across, up) => k.at([s * 22.6 + across, top(22.6 + across * s) - 3.9 + up, 0.32]))
    // The stairs: treads, two strings under them, rails on both sides and legs of steel pipe.
    const n = 40
    for (let j = 0; j < n; j++) {
      const d = 2 + ((deep - 2) * (j + 0.5)) / n
      k.box(s * d, top(d) - 0.2, 1.2, (deep - 2) / n, 0.1, 1.7, '#9ba1a5')
    }
    for (const z of [0.35, 2.05]) {
      k.beam([s * 2, top(2) - 0.35, z], [s * deep, high - 0.35, z], 0.22, '#7f868b')
      for (const up of [0.55, 1.05]) k.beam([s * 2, top(2) + up, z], [s * deep, high + up, z], 0.07, '#e6e6e2')
      for (let d = 2; d <= deep; d += 2.5) k.beam([s * d, top(d) - 0.3, z], [s * d, top(d) + 1.05, z], 0.06, '#e6e6e2')
      for (let d = 4.5; d <= deep; d += 5) k.beam([s * d, -1, z], [s * d, top(d) - 0.3, z], 0.12, '#aeb4b8')
    }
    for (let d = 9.5; d + 5 <= deep; d += 5) k.beam([s * d, 1 + d * 0.1, 2.05], [s * (d + 5), top(d + 5) - 0.6, 2.05], 0.09, '#aeb4b8')
  }
}

function build(site: Site): Span[] {
  const { course } = site
  const spans = old(course) ? oldStand(site) : newStand(site)
  aged(site)
  lay(site, RIBBONS)
  standEnds(site)
  for (const [lap, text] of [[6.4, 'BARNAQUAY'], [96.6, 'BARNAQUAY'], [21.7, 'CHRONAVEL'], [34.2, 'HALVERIC'], [57, 'TORMELUND'], [74, 'CALDRIVO']] as const) spans.push(gantry(site, lap, text, '#15171a'))
  const spot = (lap: number, off: number) => at(course, lap, off)
  const words: [string, number, number, number, number, string][] = [['MERIDAXA', 86.6, 18, 5, 135, '#f2f0ee']]
  // Yellow names on the turquoise, each read by who comes towards it.
  for (const [lap, off] of [[14, -14.6], [15, -16], [16, -15.4], [17, -14], [26, 13.4], [27.1, 13.6], [42.5, 12.6], [44, 12], [71.1, -12.6], [72.2, -12.4]] as const) {
    const p = spot(lap, off)
    groundName(site, 'CHRONAVEL', p.x, p.z, 4.4, (Math.atan2(-p.dz * Math.sign(off), -p.dx * Math.sign(off)) * 180) / Math.PI, YELLOW, 1.15)
  }
  // The name of the circuit lies outside the last corner, for those in the stand above it.
  const name = spot(93.4, -12.5)
  groundName(site, 'HUNGARORING', name.x, name.z, 4.2, (Math.atan2(-name.dz, -name.dx) * 180) / Math.PI, '#f2f0ee', 1.3)
  for (const [text, lap, off, tall, turn, color] of words) {
    const p = spot(lap, off)
    groundName(site, text, p.x, p.z, tall, turn, color)
  }
  for (const [lap, off, to, side] of [[17, 40, 14, -40], [51.5, 46, 53, -30], [88.6, -34, 93, -40], [90.6, 48, 94, -40], [72, 60, 76, -30]] as const) {
    const [s, q] = [spot(lap, off), spot(to, side)]
    const long = Math.hypot(q.x - s.x, q.z - s.z)
    if (site.free(s.x, s.z)) screenTruck(kitAt(site, s.x, s.z, (q.x - s.x) / long, (q.z - s.z) / long))
  }
  // White tents in a row on the ridge above the last corner, and more by the first.
  for (let i = 0; i < 11; i++) marquee(kitAt(site, 36 - i * 11.6, 262 - i * 8.2, 0.58, -0.82), 10, 10)
  for (let i = 0; i < 5; i++) marquee(kitAt(site, -430 - i * 13, -146 - i * 10, 0.62, -0.78), 11, 9)
  PYLONS.forEach(([x, z], i) => {
    const [[ax, az], [bx, bz]] = [PYLONS[Math.max(0, i - 1)], PYLONS[Math.min(PYLONS.length - 1, i + 1)]]
    const long = Math.hypot(bx - ax, bz - az)
    const k = kitAt(site, x, z, (bx - ax) / long, (bz - az) / long)
    pylon(k, 46)
    const [u, v] = PYLONS[i + 1] ?? [0, 0]
    if (!PYLONS[i + 1]) return
    const far = kitAt(site, u, v, (bx - ax) / long, (bz - az) / long)
    // Wires sag between them.
    for (const [w, y] of [[-9, 28], [9, 28], [-11, 34.5], [11, 34.5]] as const) {
      const [p, q] = [k.at([w, y, 0]), far.at([w, y, 0])]
      const wire = kitAt(site, 0, 0, 0, 1, site.bright, 0)
      const link = (t: number): P3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - 7 * 4 * t * (1 - t), p[2] + (q[2] - p[2]) * t]
      wire.path([0, 0.25, 0.5, 0.75, 1].map(link), 0.14, '#3a3e41')
    }
  })
  // The red and white mast beside them.
  const mast = kitAt(site, 40, 350)
  for (let i = 0; i < 6; i++) lattice(mast, 0, 0, 2.4 - i * 0.3, 2.1 - i * 0.3, i * 8.5, i * 8.5 + 8.5, i % 2 ? '#e6e4df' : '#b8433a', 0.2, 2)

  yards(site)

  // Walls of tyres with a fence behind them, on the far side of the sand.
  // At both ends it bends back to the barrier beside the road.
  const [first, last] = [spot(53.5, -17), spot(57.4, -14.6)]
  const line: Pair[] = [[first.x, first.z], ...SAND.slice(0, -1), [last.x, last.z]]
  line.slice(1).forEach(([bx, bz], i) => {
    const [ax, az] = line[i]
    const long = Math.hypot(bx - ax, bz - az)
    const n = Math.max(1, Math.round(long / 4))
    for (let j = 0; j < n; j++) {
      const f = (j + 0.5) / n
      const k = kitAt(site, ax + (bx - ax) * f, az + (bz - az) * f, -(bz - az) / long, (bx - ax) / long)
      const half = long / n / 2
      const color = Math.floor(j / 2) % 2 ? '#1d5fb0' : '#1f8f7a'
      k.box(0, -0.4, 0, half * 2 + 0.05, 1.5, 1, color)
      // The belt round the tyres is held by two straps.
      for (const y of [0.18, 0.62]) for (const s of [1, -1]) k.quad([-half * s, y, 0.52 * s], [half * s, y, 0.52 * s], [half * s, y + 0.06, 0.52 * s], [-half * s, y + 0.06, 0.52 * s], '#22313a')
      // Either end is round, with loose tyres stacked behind it and a stay for the last post.
      for (const s of i === 0 && j === 0 ? [-1] : i === line.length - 2 && j === n - 1 ? [1] : []) {
        k.cylinder(half * s, -0.4, 0, 0.5, 1.5, color, 14)
        for (const [x, z, tall] of [[0.35, -1.5, 5], [-0.42, -1.62, 3]]) for (let t = 0; t < tall; t++) k.cylinder(half * s + x * s, t * 0.26 - 0.1, z, 0.34, 0.23, t % 2 ? '#25272a' : '#2e3033', 12)
        k.beam([half * s, 3.4, -0.9], [(half - 2.2) * s, 0, -2.3], 0.08, '#6d7579')
        if (s > 0) k.box(half, -0.4, -0.9, 0.09, 5, 0.09, '#6d7579')
      }
      k.box(-half, -0.4, -0.9, 0.09, 5, 0.09, '#6d7579')
      // Wire netting between the posts.
      const wire = (a: P3, b: P3, c: P3, d: P3) => k.quad(a, b, c, d, '#858d91')
      for (let y = 1.2; y < 4.6; y += 0.42) wire([-half, y, -0.9], [half, y, -0.9], [half, y + 0.035, -0.9], [-half, y + 0.035, -0.9])
      for (let x = -half + 0.5; x < half; x += 0.5) wire([x, 1.1, -0.9], [x + 0.03, 1.1, -0.9], [x + 0.03, 4.6, -0.9], [x, 4.6, -0.9])
    }
  })

  // People cover the natural banks of the bowl: below and round the stands of the first corner, above the last one,
  // over the sand trap, along the climb and round the back of the circuit.
  const next = random(83)
  const BANKS: Hill[] = [[5.8, 8.8, L, 20, 52, 1.1], [8.8, 13.3, L, 16, 46, 1.3], [18, 23, L, 20, 44, 0.6], [30.6, 34, L, 34, 60, 0.7], [47.6, 53.6, L, 17, 60, 1.15], [53.6, 59.6, L, 52, 78, 1], [64.8, 69.6, L, 24, 56, 0.9], [73.6, 79.6, L, 20, 56, 1], [92.6, 99.6, L, 74, 106, 1]]
  const shirts = ['#c9202a', '#ff7a1a', '#c9202a', '#f1efe9', '#1f2a4a', '#20242c', '#b8332c', '#f1efe9', '#2f7d4c', '#3f6fa8', '#ec7a1c']
  // Squares of 3 m that a road runs through or beside.
  const square = (x: number, z: number) => Math.floor(x / 3) * 4096 + Math.floor(z / 3)
  const roads = new Set<number>()
  for (const p of [...ROADS, PUBLIC]) for (let i = 2; i < p.length; i += 2) {
    const [ax, az, dx, dz] = [p[i - 2], p[i - 1], p[i] - p[i - 2], p[i + 1] - p[i - 1]]
    const n = Math.ceil(Math.hypot(dx, dz) / 3)
    const wide = p === PUBLIC ? 6 : 3
    for (let k = 0; k <= n; k++) for (let u = -wide; u <= wide; u += 3) for (let v = -wide; v <= wide; v += 3) roads.add(square(ax + (dx * k) / n + u, az + (dz * k) / n + v))
  }
  const onRoad = (x: number, z: number) => roads.has(square(x, z))
  // The room between the straight wall and the road.
  const trap = [[242, -916], [304, -848], [299, -825], [260, -746], [225, -800], [240, -870]].map(([x, z]) => new THREE.Vector2(x, z))
  // Nor does anyone sit in the yard behind the main stand, or on the grass that leans against it.
  const yard = outline(YARD.map((v, i) => (i % 2 ? -v : v) * 10))
  const lawn = (x: number, z: number) => inside(yard, x, z) || (!old(course) && MAIN.some(([u, v]) => Math.hypot(x - u, z - v) < 42))
  hillside(site, BANKS, 71, shirts, (x, z) => !onRoad(x, z) && !inside(trap, x, z) && !lawn(x, z))
  const spots: Spot[] = []
  for (const [from, to, side, near, far, full] of BANKS) for (let i = 0; i < 7 * (to - from) * full; i++) {
    const { x, z, dx, dz } = at(course, from + (to - from) * next(), side * (near + (far - near) * next()))
    if (course.survey(x, z).away > near - 4 && site.free(x, z) && !site.gravel?.(x, z) && !onRoad(x, z) && !inside(trap, x, z) && !lawn(x, z) && !spots.some((s) => Math.hypot(s.x - x, s.z - z) < 6)) spots.push({ x, z, fx: dz * side, fz: -dx * side })
  }
  shades(site, spots, 73, ['#f2f0ea', '#c9202a', '#ec7a1c', '#2f7d4c', '#c9202a', '#f1efe9'])
  // The village on the hills to the north, with its white church.
  villages(site, VILLAGE, next, ['#f1ece0', '#ead9b4', '#f4f2ec', '#e6cfa6', '#dfe0da'], ['#a5452f', '#b04f34', '#93402c', '#a8553a', '#8a4a38'])
  const church = kitAt(site, -640, -1640, 0.4, 0.92)
  church.box(0, -1, 0, 34, 12, 14, '#f3efe4', 'house')
  church.roof(0, 11, 0, 36, 8, 16, '#93402c')
  church.box(-20, -1, 0, 8, 27, 8, '#f3efe4')
  church.prism(rect(-20, 0, 8.8, 8.8), 26, 11, '#4f6f62', 'plain', '#4f6f62', rect(-20, 0, 0.3, 0.3))
  const row = (line: Pair[], back: number) => front(line, back, L, 26).map((s): Pair => [s.far.x, s.far.y])
  flags(site, [...row(LAST, 29), ...row(FIRST, 33)], 9, 6, ['#b8332c', '#eeeeea', '#2f7d4c', '#ec7a1c'])
  return spans
}

const VILLAGE = [[-640, -1620, 300, 8], [-1050, -1500, 280, 6], [-300, -1850, 300, 6], [-900, -2050, 340, 7], [150, -2100, 300, 5]] as const

/** The rims of the bowl: middle, reach and height of the hills that stand round the circuit. */
const RIMS = [[40, 330, 270, 14], [-340, 90, 230, 11], [-640, -140, 230, 10], [-330, -560, 230, 16], [-240, -900, 250, 15], [330, -1080, 300, 14], [620, -760, 270, 13], [680, -340, 280, 13], [420, 60, 260, 12]] as const
const dunes = (x: number, z: number, away: number) => {
  if (away < 24) return 0
  let most = 0
  for (const [u, v, r, h] of RIMS) {
    const far = (x - u) ** 2 + (z - v) ** 2
    if (far < r * r && h > most) most = Math.max(most, h * (1 - THREE.MathUtils.smoothstep(Math.sqrt(far), r * 0.35, r)))
  }
  return most && most * THREE.MathUtils.smoothstep(away, 24, 74)
}

/** What stands higher than the roofs: the pylons, the mast beside them and the church tower. */
const TALL = [...PYLONS.map(([x, z]) => [x, z, 6, 46] as const), [40, 350, 5, 52], [-648, -1622, 12, 38]] as const
const solids = (course: Course): Block[] => TALL.map(([x, z, wide, tall]) => block(course, rect(x, z, wide, wide).map(([u, v]) => new THREE.Vector2(u, v)), tall))

function trees(course: Course): Planted[] {
  return planting(course, [
    [8, 1.05, 'broadleaf', 96, 250, 150, 214, 214, 150], [9, 0.8, 'broadleaf', 238, -180, 260, -250, 250, -300], [8, 0.7, 'broadleaf', 470, -480, 486, -590, 470, -660],
  ], [
    [330, -760, 60, 16, 0.5, 'broadleaf'], [430, -620, 50, 14, 0.5, 'broadleaf'], [-250, -760, 60, 22, 0.7, 'broadleaf'], [-360, 60, 60, 26, 0.9, 'broadleaf'], [200, 40, 34, 9, 0.7, 'broadleaf'], [500, -260, 40, 12, 0.6, 'broadleaf'],
  ], 53, 20)
}

/** The pits of 2025: white decks one above the other, each reaching out further, with glass set far back between them. */
function newPits({ layout, shell, glass, rail, sweep }: PitTools) {
  const { front: face, back, from, to } = layout
  const long = to - from
  const [white, dark, blue, red] = ['#eceeed', '#565a5e', '#46606f', '#7a1f35']
  const spot = (u: number, out: number, up: number) => frameAt(layout, u, out, up)
  const eave = face - 2.2
  /** A deck between two places along the lane, with its underside, its white edge and its floor. */
  const plate = (a: number, b: number, up: number, out: number, thick = 1) => sweep(shell, layout, a, b, [
    [[out, up], [back + 1, up], '#c4c7c6'], [[out - 0.25, up + thick], [out, up], white], [[back + 1, up + thick], [out - 0.25, up + thick], '#a9aaa7'], [[back + 1, up], [back + 1, up + thick], white],
  ], 6)
  const fence = (a: number, b: number, up: number, out: number) => sweep(rail, layout, a, b, [[[out + 0.1, up + 1.15], [out + 0.1, up], '#b4c8cc']], 6)
  plate(from, to, FLOOR, eave)
  fence(from, to, FLOOR + 1, eave)
  for (const p of layout.plots) shell.in(spot(p.at - p.width / 2, face - 0.3, 0)).box([0, FLOOR / 2, 0], [0.8, FLOOR, 0.7], '#d9dad6')
  // The rooms of the first floor run the whole length, under a terrace.
  const [one, two] = [FLOOR + 1, FLOOR + 5]
  sweep(glass, layout, from, to, [[[face + 3.4, two], [face + 3.4, one], blue], [[back - 0.5, one], [back - 0.5, two], blue]], 6)
  for (let u = from; u <= to; u += 6) shell.in(spot(u, face + 3.2, one)).box([0, 2, 0], [0.2, 4, 0.3], u % 12 < 6 ? dark : white)
  plate(from, to, two, eave - 1.2)
  fence(from, to, two + 1, eave - 1.2)
  // The main building stands at the end towards the last corner: two floors more, and a red wall with the name.
  const [a, b] = [from, from + Math.min(70, long * 0.32)]
  const [three, four] = [two + 1, two + 5]
  sweep(glass, layout, a, b, [[[face + 2.6, four], [face + 2.6, three], blue], [[back - 0.5, three], [back - 0.5, four], blue]], 6)
  plate(a, b, four, eave - 2.4)
  fence(a, b, four + 1, eave - 2.4)
  const [five, top] = [four + 1, four + 4.6]
  sweep(glass, layout, a + 4, b - 6, [[[face + 4, top], [face + 4, five], blue], [[back - 2, five], [back - 2, top], blue]], 6)
  plate(a + 1, b - 3, top, eave + 0.5, 0.7)
  sweep(shell, layout, a + 9, a + 24, [[[eave - 1.6, four + 0.2], [eave - 1.2, one + 0.6], red], [[face + 2, four + 0.2], [eave - 1.6, four + 0.2], red]], 5)
  // A roof of thin blades over the middle of the terrace.
  for (let u = b + 16; u < to - 8; u += 9) shell.in(spot(u, face + 7, two + 1)).box([0, 1.4, 0], [0.14, 2.8, 0.14], white).box([0, 2.9, 0], [6.5, 0.14, 6], white).box([0, 2.81, 0], [6.4, 0.02, 5.9], '#c4c7c6')
  shell.in(new THREE.Matrix4())
  glass.in(new THREE.Matrix4())
  const p = (u: number, out: number, up: number): P3 => {
    const q = layout.at(u, out)
    return [q.x, q.y + up, q.z]
  }
  for (const [u, o, low, high] of [[from, face + 1.6, -1.5, FLOOR], [to, face + 1.6, -1.5, FLOOR], [from, face + 2.6, one, top], [b, face + 2.6, three, four], [to, face + 3.4, one, two]] as const) {
    const four4: [P3, P3, P3, P3] = [p(u, o, low), p(u, back, low), p(u, back, high), p(u, o, high)]
    for (const side of [four4, [...four4].reverse()]) shell.patch(side as [P3, P3, P3, P3], '#d3d5d3')
    // Dark bands of windows, with pale piers between them.
    const step = u === from ? -0.08 : 0.08
    for (let y = Math.max(low, 0) + 1; y + 2.2 < high; y += 4.1) for (let v = o + 1.4; v + 2.6 < back; v += 3.4) {
      const pane: [P3, P3, P3, P3] = [p(u + step, v, y), p(u + step, v + 2.6, y), p(u + step, v + 2.6, y + 2.1), p(u + step, v, y + 2.1)]
      for (const side of [pane, [...pane].reverse()]) glass.patch(side as [P3, P3, P3, P3], blue)
    }
  }
  sweep(shell, layout, from, to, [[[back, -1.5], [back, FLOOR], '#cfd1cf']], 9)
}

/** The pits of 1986: a low white house with a terrace under white trusses, and a tower of glass and balconies at the end. */
function oldPits({ layout, shell, glass, rail, sweep }: PitTools) {
  const { front: face, back, from, to } = layout
  const long = to - from
  const [white, dark, soft] = ['#eeeeea', '#2b3238', '#dcdcd6']
  const spot = (u: number, out: number, up: number) => frameAt(layout, u, out, up)
  const eave = face - 1.2
  const deck = FLOOR + 0.9
  sweep(shell, layout, from, to, [[[eave, FLOOR - 0.05], [face, FLOOR - 0.05], '#a9aaa7'], [[eave, deck + 0.3], [eave, FLOOR - 0.05], white], [[back, deck], [eave, deck], '#a9a69d'], [[back, -1.5], [back, deck], white]], 6)
  sweep(rail, layout, from, to, [[[eave + 0.1, deck + 1.4], [eave + 0.1, deck + 0.3], '#cfd6d6']], 6)
  for (const p of layout.plots) shell.in(spot(p.at - p.width / 2, face - 0.25, 0)).box([0, FLOOR / 2, 0], [0.8, FLOOR, 0.6], white)
  // A closed block with a dark band of windows, then the open terrace.
  const [a, b] = [from + long * 0.06, from + long * 0.3]
  const box = (u0: number, u1: number, low: number, high: number, near: number, bands: number) => {
    sweep(shell, layout, u0, u1, [[[near, high], [near, low], white], [[back, high], [near, high], '#c2c2bc'], [[back, low], [back, high], white]], 6)
    for (let i = 0; i < bands; i++) {
      const y = low + ((high - low) / bands) * i
      sweep(glass, layout, u0 + 1, u1 - 1, [[[near - 0.05, y + 2.9], [near - 0.05, y + 1.1], dark], [[back + 0.05, y + 1.1], [back + 0.05, y + 2.9], dark]], 6)
    }
    const p = (u: number, out: number, up: number): P3 => {
      const q = layout.at(u, out)
      return [q.x, q.y + up, q.z]
    }
    for (const u of [u0, u1]) {
      const four: [P3, P3, P3, P3] = [p(u, near, low), p(u, back, low), p(u, back, high), p(u, near, high)]
      for (const side of [four, [...four].reverse()]) shell.in(new THREE.Matrix4()).patch(side as [P3, P3, P3, P3], soft)
      for (let i = 0; i < bands; i++) for (let v = near + 1.6; v + 2.4 < back; v += 3.6) {
        const y = low + ((high - low) / bands) * i + 1.1
        const x = u + (u === u0 ? -0.08 : 0.08)
        const pane: [P3, P3, P3, P3] = [p(x, v, y), p(x, v + 2.4, y), p(x, v + 2.4, y + 1.8), p(x, v, y + 1.8)]
        for (const side of [pane, [...pane].reverse()]) glass.in(new THREE.Matrix4()).patch(side as [P3, P3, P3, P3], dark)
      }
    }
  }
  box(a, b, deck, deck + 4, face + 1, 1)
  box(to - 24, to - 2, deck, deck + 14.6, face - 0.4, 4)
  for (let i = 1; i < 4; i++) sweep(shell, layout, to - 25, to - 1, [[[face - 2.6, deck + 3.65 * i], [face - 0.4, deck + 3.65 * i], '#b5b6b2'], [[face - 2.6, deck + 3.65 * i + 0.9], [face - 2.6, deck + 3.65 * i], white]], 6)
  const span = to - 27 - (b + 2)
  const bays = Math.max(3, Math.round(span / 9))
  for (let i = 0; i <= bays; i++) {
    const u = b + 2 + (span * i) / bays
    for (const out of [face + 0.6, back - 1]) shell.in(spot(u, out, deck)).box([0, 1.9, 0], [0.22, 3.8, 0.22], white)
  }
  for (let i = 0; i < bays; i++) for (let j = 0; j < 4; j++) {
    const rise = (f: number) => deck + 3.8 + Math.sin(f * Math.PI) * 1.3
    const [u0, u1] = [j, j + 1].map((f) => b + 2 + (span * (i + f / 4)) / bays)
    const p = (u: number, out: number, y: number): P3 => {
      const q = layout.at(u, out)
      return [q.x, q.y + y, q.z]
    }
    const four: [P3, P3, P3, P3] = [p(u0, eave, rise(j / 4)), p(u1, eave, rise((j + 1) / 4)), p(u1, back, rise((j + 1) / 4)), p(u0, back, rise(j / 4))]
    shell.in(new THREE.Matrix4()).patch(four, layout.side < 0 ? '#f1f1ed' : '#c9cac6').patch([...four].reverse() as [P3, P3, P3, P3], layout.side < 0 ? '#c9cac6' : '#f1f1ed')
  }
  for (const u of [from, to]) {
    const p = (out: number, up: number): P3 => {
      const q = layout.at(u, out)
      return [q.x, q.y + up, q.z]
    }
    const four: [P3, P3, P3, P3] = [p(face + 1.6, -1.5), p(back, -1.5), p(back, deck), p(face + 1.6, deck)]
    for (const side of [four, [...four].reverse()]) shell.in(new THREE.Matrix4()).patch(side as [P3, P3, P3, P3], soft)
  }
}

const pits = (tools: PitTools) => (tools.layout.replay.meta.date < '2025' ? oldPits(tools) : newPits(tools))

/** Boards in long runs of one colour: green at the first corner, blue round the last. */
const board = (lap: number, side: -1 | 1) => ((side < 0 && ((lap > 13.2 && lap < 18) || (lap > 91.6 && lap < 97))) || (side > 0 && lap > 25 && lap < 28.4) ? 'tyres' : lap > 13 && lap < 20 ? 0 : lap > 91 && lap < 98.6 && side < 0 ? 10 : lap > 54 && lap < 64 ? 8 : lap > 84.6 && lap < 90 ? 3 : undefined)

export const HUNGARORING: Own = { gravel: GRAVEL, tarmac: [...TARMAC, ...bed(RIBBONS)], paint: PAINT, bare: [...PAINT.flatMap((p) => ('band' in p ? [p.band] : [])), ...bed(RIBBONS)], stands, solids, house, build, trees, dunes, board, wall, cover: ['#1f8f7a', '#1d5fb0'], pits }
