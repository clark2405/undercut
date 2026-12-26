import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import { type Slice, slices } from '../env-stands'
import { AD } from '../env-textures'
import { type P3, pill, rect } from '../landmark-kit'
import { FLOOR, frameAt, type PitTools } from '../pit-building'
import { random } from '../textures'
import { areasOf, stripsOf, treesOf } from './land'
import { lettering } from './lettering'
import type { Band, Grandstand, Own, Paint, Planted, Site } from './own'
import { at, band, bigWheel, crossing, frame, hall, kitAt, kitOf, blocks, ceiling, dashes, L, marquee, mown, near, pagoda, people, R, screen, sign, spanOf } from './fixtures'
import { type Hill, hillside, lattice } from './parts'
import { along, beside, block, deck, grandstand, type Roof, type Seating } from './seating'
import { SILVERSTONE_LAND } from './silverstone-land'

/**
 * Silverstone as it stands. Places were measured on a satellite picture laid over the map, and heights
 * and shapes taken from photographs. Offsets from the road are in metres from its middle.
 */

const [SOIL, TURF, CLARET, BLUE] = ['#7b5f50', '#1d9a60', '#6e1b3a', '#2b62b8']

const TARMAC: Band[] = [
  // Outside the first two corners, Village, the Loop, Brooklands, Copse, Becketts and Stowe.
  band(L, [7.4, 8, 10], [8, 8, 22], [9, 8, 30], [10, 8, 26], [11, 8, 12]),
  band(R, [10.6, 8, 10], [11.5, 8, 24], [12.6, 8, 25], [14, 8, 14]),
  band(L, [14.2, 8, 12], [15, 8, 30], [16, 8, 34], [17, 8, 16]),
  band(R, [17.4, 8, 12], [18.4, 8, 22], [20, 8, 22], [21.6, 8, 34], [23, 8, 30], [25, 8, 10]),
  band(L, [32.4, 8, 10], [33.4, 8, 22], [34.4, 8, 24], [35.4, 8, 10]),
  band(L, [51.8, 8, 12], [52.8, 8, 26], [54, 8, 30], [55.4, 8, 20], [57, 8, 10]),
  band(L, [63.2, 8, 12], [64, 8, 30], [65.4, 8, 40], [67, 8, 12]),
  band(L, [67.4, 8, 12], [68.4, 8, 40], [69.4, 8, 52], [70.4, 8, 28], [71.4, 8, 10]),
  band(L, [84.2, 8, 10], [85.4, 8, 24], [86.6, 8, 26], [88, 8, 22], [89.2, 8, 10]),
]

const stroke = (color: string, side: -1 | 1, from: number, to: number, a: number, b: number): Paint => ({ color, band: band(side, [from, a, a + 0.4], [from + 0.25, a, b], [to - 0.25, a, b], [to, a, a + 0.4]) })

/** Dark red soil in furrows, as beside the grid. */
const furrows = (from: number, to: number, a: number, b: number): Paint[] => [
  { color: SOIL, soft: true, band: band(L, [from, a, b], [to, a, b]) },
  ...Array.from({ length: 5 }, (_, i): Paint => ({ color: '#6b5145', strength: 0.6, band: band(L, [from, a + 1 + (i * (b - a)) / 5, a + 1.9 + (i * (b - a)) / 5], [to, a + 1 + (i * (b - a)) / 5, a + 1.9 + (i * (b - a)) / 5]) })),
]

/** The old runways: long concrete between tarmac shoulders, laid in bays. Each as its middle line, with how wide it is. */
const RUNWAYS = [[10, -92, 452, -420, 50], [338, -300, 246, 210, 34], [556, -1050, 512, -830, 40]] as const
const runways: Paint[] = RUNWAYS.flatMap(([x0, z0, x1, z1, wide]): Paint[] => {
  const long = Math.hypot(x1 - x0, z1 - z0)
  const [ux, uz] = [(x1 - x0) / long, (z1 - z0) / long]
  const spot = (m: number, off: number) => [x0 + ux * m - uz * off, z0 + uz * m + ux * off]
  const n = Math.round(long / 26)
  return [
    ...Array.from({ length: n }, (_, i): Paint => ({ color: ['#7a7a79', '#737475', '#82817d'][(i * 5) % 3], soft: true, wide: wide * 0.62, path: [...spot((long * i) / n + 9, 0), ...spot((long * (i + 1)) / n - 9, 0)] })),
    ...[-1, 1].map((s): Paint => ({ color: '#5b5c5f', soft: true, wide: 2.2, path: [...spot(0, s * wide * 0.36), ...spot(long, s * wide * 0.36)] })),
  ]
})

/** Yards and car parks on the wide tarmac: the middle, the way of the rows in degrees, the size, and how many places are taken. */
const YARDS: [x: number, z: number, turn: number, w: number, d: number, full: number][] = [
  [-235, -760, 4, 190, 150, 0.012], [-235, -590, 4, 200, 150, 0.012], [-215, -420, 4, 180, 140, 0.012],
  [330, -1085, 82, 54, 90, 0.2], [470, -1085, 6, 90, 60, 0.2], [170, -1215, 8, 60, 34, 0.22], [545, 60, 28, 84, 66, 0.2], [482, 205, 117, 150, 30, 0.22], [372, -1204, -6.5, 250, 12, 0.2], [505, -190, 8, 60, 90, 0.16], [390, -780, 48, 110, 56, 0.16],
]
const yards: Paint[] = YARDS.flatMap(([x, z, turn, w, d]) => {
  const a = THREE.MathUtils.degToRad(turn)
  const [ux, uz, vx, vz] = [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a)]
  const line = (v: number, wide: number, color: string): Paint => ({ color, soft: true, wide, path: [x + vx * v - (ux * w) / 2, z + vz * v - (uz * w) / 2, x + vx * v + (ux * w) / 2, z + vz * v + (uz * w) / 2] })
  const out: Paint[] = []
  // Aisles worn paler than the places on both sides, with a white line at the head of the rows.
  for (let v = -d / 2 + 4; v < d / 2 - 2; v += 16.6) out.push(line(v, 10, '#55565a'), line(v + 8.3, 6.2, '#77787a'), line(v, 0.9, '#a7a8a8'))
  return out
})
/** Tarmac that was laid again, darker than what lies round it. */
const PATCHES: Paint[] = [[250, -1160, 330, -1170, 334, -1138, 254, -1128], [380, -1128, 540, -1140, 542, -1112, 383, -1100], [120, -1190, 190, -1195, 186, -1160, 128, -1158], [470, -260, 540, -262, 542, -215, 472, -212], [500, 10, 590, -2, 592, 18, 502, 30]].map((area) => ({ color: '#515256', soft: true, area }))

/** Where green lies outside a corner: from, to and side. */
const GREENS = [[7.6, 9, L], [15.4, 17.2, L], [53.4, 56.6, L], [63.4, 65, L], [66.6, 68.4, L], [42, 52.2, L], [88, 89.4, L], [34, 35.4, R], [21.6, 24.6, R], [93.6, 95.3, R], [70, 71.4, R], [10.8, 12, R]] as const

const PAINT: Paint[] = [
  // Grass mown in stripes, under everything else.
  ...mown([-60, -590, 210, -540, 380, -640, 520, -760, 330, -930, 120, -1080, -60, -960, -70, -800], 50),
  ...mown([330, -330, 560, -200, 470, 20, 260, 330, 60, 170, 130, -20, 240, -240], 28),
  ...mown([560, -1140, 690, -1130, 700, -900, 640, -760, 560, -780], 4),
  ...mown([690, -560, 850, -560, 830, -420, 720, -330, 650, -420], 40),
  ...mown([-130, 40, 20, 90, 130, 330, 60, 380, -120, 190], 40),
  ...areasOf(SILVERSTONE_LAND),
  ...runways,
  ...yards,
  ...PATCHES,
  ...furrows(98.7, 101.75, 10.6, 33),
  // Grass between the grid and the pit wall, with paths across it.
  { color: '#66783a', soft: true, band: band(R, [97.6, 8, 15], [106, 8, 19]) },
  ...Array.from({ length: 14 }, (_, i): Paint => ({ color: '#a9a69b', band: band(R, [99.2 + i * 0.42, 8.6, 9.6], [99.4 + i * 0.42, 17.4, 18.4]) })),
  // Green behind the kerbs, along the grid most of all.
  stroke(TURF, L, 97.4, 102, 5.6, 10.2),
  ...GREENS.map(([a, b, side]) => stroke(TURF, side, a, b, 7.8, 11.6)),
  // The two red yards by the small circuit.
  { color: '#8f5a52', area: [908, -472, 930, -466, 944, -392, 922, -390] },
  // The wedge inside Abbey, and the blue run-off at Luffield.
  { color: CLARET, band: band(R, [7.35, 8.2, 8.6], [7.9, 8.2, 17], [8.7, 8.2, 9]) },
  { color: '#2f6fc4', band: band(L, [35.6, 8.2, 9], [36.4, 8.2, 14], [38, 8.2, 14], [39.2, 8.2, 9]) },
]

/** White sheets on slim poles: up from the edge to a ridge near the front, then down to the back. */
const sheet = (deep: number, up = 8.6): Roof => ({
  shape: [[-1.6, up], [2.6, up + 2.1], [deep + 1.6, up + 0.5]], color: '#d3d8dc', under: '#fffaf0', edge: '#eceeee', thick: 0.12,
  posts: [0.1, deep + 1], gap: 6, post: '#7d8388', girders: '#6f7478',
})
const PLAIN: Pick<Seating, 'front' | 'back' | 'steps' | 'full'> = { front: '#2f5f50', back: ['#9aa0a4', 'truss'], steps: '#8b8276', full: 0.94 }
const covered = (seats: string, deep = 16, up = 8.6, rise = 6.4): Seating => ({ ...PLAIN, tiers: [deck(deep, rise)], seats, roof: sheet(deep, up) })
const open = (seats: string, deep = 14, rise = 5.8): Seating => ({ ...PLAIN, tiers: [deck(deep, rise)], seats })

/** The stands on the map, by their middle, and those the map has as buildings or leaves out. */
const MAPPED: [x: number, z: number, look: Seating][] = [
  [-208, -145, covered('#2350a8', 17)], [-2, -422, covered('#2350a8', 17)], [216, -387, covered('#2c66bd', 13, 8)], [151, -549, open('#2f78c4', 14)],
  [316, -560, open('#2f78c4', 11, 5)], [500, -670, covered('#2c66bd', 14)], [309, -983, covered('#2350a8', 9, 6.4, 4)], [-103, -912, covered('#2c66bd', 15)],
  [-112, -1059, covered('#2c66bd', 15)], [-37, -1200, covered('#2c66bd', 17)], [31, -1283, covered('#2456b4', 17, 10.2, 8)], [193, -1343, covered('#2a7a6e', 11)],
  [473, -1362, open('#4a86d2', 9, 4)], [523, -1364, covered('#4a86d2', 9, 7, 4)], [608, -1364, covered('#4a86d2', 10, 7, 4.4)], [684, -1342, covered('#4a86d2', 10, 7.4, 4.6)],
  [726, -1272, covered('#4a86d2', 10, 7.4, 4.6)], [735, -1188, open('#4a86d2', 13, 5)], [840, -517, covered(BLUE, 17, 9)], [764, -295, open(BLUE, 12, 5)],
]
/** Yellow all over: one high stand wrapped round the corner, full to its last row. */
const NEON = ['#d3ea2e', '#c8e026', '#dcee4a']
const STOWE: Seating = { ...PLAIN, tiers: [deck(12, 5.2, 1.4), deck(13, 6.6, 0.4, 1.6)], seats: (a, r) => ['#c9dc3a', '#2350a8', '#d8ea48', '#8f9a5a'][Math.floor(a * 1.7 + r * 97) % 4], full: 1, shirts: NEON, share: 0.75, flags: [26, '#d7f23a', '#1f4a3c'] }

const EXTRA: { run: (course: Course) => Slice[]; look: Seating }[] = [
  { run: () => along([326, 408, 290, 450, 262, 480, 232, 488, 190, 482, 148, 462, 112, 438], 26, L), look: STOWE },
  { run: () => along([-18, 300, -128, 202], 15, L), look: open('#2350a8', 14) },
  { run: () => along([-140, 188, -218, 122], 12, L), look: open('#1e3f94', 14, 6.2) },
  { run: () => along([-226, 116, -262, 80, -282, 40, -286, 0, -281, -22], 18, L), look: covered('#2350a8', 17, 8.8) },
  { run: () => along([415, -582, 473, -629], 13, L), look: open('#2f78c4', 12, 5.4) },
  { run: (course) => beside(course, 2.75, 4.5, -21, 10), look: open('#2350a8', 9.5, 4) },
  { run: () => along([80, -1306, 138, -1326], 11, L), look: open('#5f97dc', 11, 4.6) },
]
/** Buildings on the map that are really stands. */
const STANDS = [[294, 460], [297, 500], [216, 496], [144, 473], [-75, 257], [-206, 147], [-165, 176], [-276, 56], [433, -614]] as const

/** Two stands side by side before the first corner, which the map has as one: the first open to the sky, the second under a roof. */
const ABBEY = [-2, -422] as const
function abbey(course: Course, run: Slice[]): [roofed: Slice[], bare: Slice[]] {
  const lap = (s: Slice) => course.survey(s.near.x, s.near.y).progress
  const line = lap(run[0]) < lap(run[run.length - 1]) ? run : [...run].reverse()
  const cut = Math.round((line.length - 1) * 0.48)
  const [first, second] = [line.slice(0, cut), line.slice(cut + 1)]
  // Each keeps the way round it had.
  return line === run ? [second, first] : [second.reverse(), first.reverse()]
}

function stands(course: Course, map: Block[]): Grandstand[] {
  const out: Grandstand[] = []
  for (const b of map) {
    const look = MAPPED.find(([x, z]) => near(b, x, z, 14))?.[2]
    if (look) for (const run of slices(course, b.pts)) {
      const [a, c] = near(b, ...ABBEY) ? abbey(course, run) : [run]
      if (c) out.push(grandstand(course, c, open('#2f78c4', 17, 7.4), 40 + out.length))
      out.push(grandstand(course, a, look, 40 + out.length))
    }
  }
  return [...out, ...EXTRA.map(({ run, look }, i) => grandstand(course, run(course), look, 80 + i))]
}

/** The hotel across from the pits: white balconies round five floors, and a sail over the terrace on its roof. */
function hotel(site: Site, b: Block) {
  const { k, w, d } = kitOf(site, b)
  // Which end looks to the last corner.
  const [px, , pz] = k.at([w / 2, 0, 0])
  const s = Math.hypot(px + 185, pz + 205) < w / 2 ? 1 : -1
  const [white, glass, grey] = ['#eceeee', '#3d5262', '#8a8f93']
  const long = w - 14
  const x0 = -s * 7
  k.box(x0, 0, 0, long, 4.4, d - 3, '#59646c', 'glass')
  for (let i = 0; i < 5; i++) {
    const y = 4.4 + i * 3.1
    const short = i === 4 ? 26 : 0
    const [cx, cw] = [x0 - (s * short) / 2, long - short]
    k.box(cx, y, 0, cw, 3.1, d - 3, glass)
    for (const z of [-1, 1]) {
      k.box(cx, y - 0.15, z * (d / 2 - 0.7), cw + 1.4, 1.15, 1.6, white)
      for (let x = -cw / 2; x <= cw / 2 + 0.1; x += cw / 10) k.box(cx + x, y + 1, z * (d / 2 - 1), 0.3, 2, 1, '#dfe2e3')
    }
    // Round the end the balconies go on, wider on every other floor.
    k.box(cx + s * (cw / 2 + (i % 2 ? 1.6 : 2.6)), y - 0.15, 0, i % 2 ? 3.2 : 5.2, 1.15, d - 1.2, white)
  }
  const top = 4.4 + 15.5
  k.box(x0 - s * 13, top, 0, long - 26, 0.6, d - 1.6, white, 'plain', grey)
  for (const [x, l] of [[-30, 14], [-8, 20], [18, 10]]) k.box(x0 + x, top + 0.6, 1, l, 2, 5.4, '#a5aaad')
  k.box(x0 + s * (long / 2 - 13), top - 3, 0, 26, 0.3, d - 1.6, '#c9c6bc')
  // The sail on its masts.
  const cx = x0 + s * (long / 2 - 13)
  for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.box(cx + a * 11, top - 3, c * 6.6, 0.25, 4.4, 0.25, white)
  k.prism(rect(cx, 0, 24, d - 2), top + 1, 1.1, '#e4e6e4', 'plain', 'none', rect(cx, 0, 12, 7))
  ceiling(site, k, cx, top + 0.95, 0, 24, d - 2, '#dcdcd6')
  k.prism(rect(cx, 0, 12, 7), top + 2.1, 2.2, '#e4e6e4', 'plain', '#e4e6e4', rect(cx, 0, 1, 0.8))
  // Legs in the shape of a V under the end that hangs over.
  for (const z of [-6, 0, 6]) for (const q of [-3, 3]) k.beam([x0 + s * (long / 2 + 3), 0, z], [x0 + s * (long / 2 + 3) + q, 4.4, z], 0.5, white)
}

/** The old pits: long and white on two floors, with railed terraces, a red line under the flat roof, and at the end by Copse a block in white and blue. */
function garages(site: Site, b: Block) {
  const { k, w, d } = kitOf(site, b)
  const white = '#f1f1ee'
  k.box(0, 0, 0, w, 3.9, d, white)
  const n = Math.max(2, Math.round(w / 6.2))
  const door = (x: number, z: number, s: 1 | -1, color: string) => k.quad([x - 2.3 * s, 0.05, z], [x + 2.3 * s, 0.05, z], [x + 2.3 * s, 2.9, z], [x - 2.3 * s, 2.9, z], color)
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * w
    // Most of the shutters are down on the weekend of the race.
    door(x, d / 2 + 0.04, 1, i % 6 === 2 ? '#3a4248' : i % 2 ? '#c9ced1' : '#d6dadb')
    door(x, -d / 2 - 0.04, -1, i % 5 === 1 ? '#4a5258' : '#c3c9cc')
  }
  // A railing round the terrace: thin bars on posts.
  const rail = (x0: number, x1: number, z: number, y: number) => {
    for (const up of [0.45, 0.75, 1.08]) k.quad([x0, y + up, z], [x1, y + up, z], [x1, y + up + (up > 1 ? 0.09 : 0.05), z], [x0, y + up + (up > 1 ? 0.09 : 0.05), z], '#dfe3e4')
    const m = Math.max(1, Math.round((x1 - x0) / 3.1))
    for (let i = 0; i <= m; i++) k.quad([x0 + ((x1 - x0) * i) / m - 0.05, y, z], [x0 + ((x1 - x0) * i) / m + 0.05, y, z], [x0 + ((x1 - x0) * i) / m + 0.05, y + 1.1, z], [x0 + ((x1 - x0) * i) / m - 0.05, y + 1.1, z], '#dfe3e4')
  }
  k.box(0, 3.55, d / 2 + 0.75, w, 0.4, 1.7, white)
  k.quad([-w / 2, 3.62, d / 2 + 1.62], [w / 2, 3.62, d / 2 + 1.62], [w / 2, 3.86, d / 2 + 1.62], [-w / 2, 3.86, d / 2 + 1.62], '#c22531')
  rail(-w / 2, w / 2, d / 2 + 1.55, 3.95)
  // Upstairs, set back behind the terrace: glass between white columns.
  const [front, back] = [d / 2 - 2.6, -d / 2 + 0.6]
  const [mid, deep] = [(front + back) / 2, front - back]
  k.box(0, 3.9, mid, w - 1, 3.1, deep, white, 'plain', '#d3d7d8')
  for (const [z, s] of [[front + 0.03, 1], [back - 0.03, -1]] as const) k.quad([(-w / 2 + 1) * s, 4.5, z], [(w / 2 - 1) * s, 4.5, z], [(w / 2 - 1) * s, 6.5, z], [(-w / 2 + 1) * s, 6.5, z], '#5a7078')
  for (let i = 0; i <= n; i++) k.quad([(i / n - 0.5) * (w - 2) - 0.3, 3.9, front + 0.06], [(i / n - 0.5) * (w - 2) + 0.3, 3.9, front + 0.06], [(i / n - 0.5) * (w - 2) + 0.3, 7, front + 0.06], [(i / n - 0.5) * (w - 2) - 0.3, 7, front + 0.06], white)
  k.box(0, 7, mid + 0.6, w, 0.45, deep + 2.4, white, 'plain', '#dcdfdf')
  k.quad([-w / 2, 7.1, mid + deep / 2 + 1.83], [w / 2, 7.1, mid + deep / 2 + 1.83], [w / 2, 7.32, mid + deep / 2 + 1.83], [-w / 2, 7.32, mid + deep / 2 + 1.83], '#c22531')
  rail(-w / 2 + 0.5, w / 2 - 0.5, mid + deep / 2 + 1.6, 7.45)
  if (w < 60) return
  // The end nearest to Copse.
  const [px] = k.at([w / 2, 0, 0])
  const s = px > k.at([0, 0, 0])[0] ? 1 : -1
  if (px > 480 || k.at([-w / 2, 0, 0])[0] > 480) {
    const x = s * (w / 2 - 5.5)
    k.box(x, 0, 0.6, 11, 10.4, d + 2.6, white)
    const z = d / 2 + 1.96
    k.quad([x - 4.6, 4.4, z], [x + 4.6, 4.4, z], [x + 4.6, 9.8, z], [x - 4.6, 9.8, z], '#24459c')
  } else {
    // Race control stands over the roof.
    const x = s * (w / 2 - 14)
    k.box(x, 0, mid, 8, 10.6, deep - 0.5, white)
    k.box(x, 10.6, mid, 8.6, 2.3, deep, '#4f656e')
    k.box(x, 12.9, mid, 9.6, 0.4, deep + 1, white)
  }
}

/**
 * Houses beside Maggotts: timber and glass below, and above it a black frame bent out of square that hangs
 * out towards the road, with a terrace on each floor. Those of the rows behind are plainer.
 */
function lodge(site: Site, b: Block) {
  const { course } = site
  const c = b.box.getCenter(new THREE.Vector2())
  const { progress, away } = course.survey(c.x, c.y)
  const road = course.at(progress, 0)
  const [fx, fz] = [road.x - c.x, road.z - c.y].map((v) => v / Math.hypot(road.x - c.x, road.z - c.y))
  const k = kitAt(site, c.x, c.y, fx, fz)
  const [timber, black, glass, floor] = ['#8d7860', '#3a3d41', '#b4c6cc', '#a98a68']
  if (b.h > 9) {
    // The clubhouse at the end of the row: glass from floor to ceiling between black slabs, and a terrace on the roof.
    k.box(0, 0, 0, 20, 9.3, 13, '#5d727b', 'glass')
    for (const y of [3, 6.2, 9.3]) k.box(0, y, 0.6, 21.4, 0.55, 15.4, black)
    k.box(-6.4, 9.85, -2, 6, 2.4, 6, black)
    return
  }
  if (away > 72) {
    k.box(0, 0, 0, 10.5, 3, 13, timber)
    k.box(0.6, 3, 0.8, 9.6, 3.4, 13.6, black)
    for (const s of [1, -1]) k.quad([0.6 - 4 * s, 3.6, 0.8 + 6.86 * s], [0.6 + 4 * s, 3.6, 0.8 + 6.86 * s], [0.6 + 4 * s, 5.9, 0.8 + 6.86 * s], [0.6 - 4 * s, 5.9, 0.8 + 6.86 * s], glass)
    return
  }
  const m = Math.round(c.x + c.y) % 2 ? 1 : -1
  // Turns the outline over for every second house, and keeps its faces the right way round.
  const face = (color: string, ...q: P3[]) => {
    const four = q.map(([x, y, z]): P3 => [x * m, y, z])
    if (m < 0) four.reverse()
    k.quad(four[0], four[1], four[2], four[3], color)
  }
  k.box(0, 0, -1.5, 12, 4.4, 12, timber)
  face(glass, [-1.6, 1.3, 4.56], [5.8, 1.3, 4.56], [5.8, 4.1, 4.56], [-1.6, 4.1, 4.56])
  k.box(2.4 * m, 0.95, 6.6, 9.4, 0.3, 4.4, floor)
  // The lower roof, drawn out to a point.
  face(black, [-3, 4.4, 8.6], [8.6, 5.4, 9.2], [6.4, 4.6, -4], [-3, 4.4, -4])
  face(black, [-3, 4.1, 8.6], [8.6, 5.2, 9.2], [8.6, 5.4, 9.2], [-3, 4.5, 8.6])
  face(black, [6, 0.9, 8.4], [6.9, 0.9, 5], [8.6, 5.4, 9.2], [7.1, 4.9, 9.1])
  // The upper floor.
  const [out, hole]: [number, number][][] = [[[-7.6, 3.9], [2.9, 4.5], [3.5, 8], [-6.8, 9.6]], [[-6, 4.8], [2.1, 5.2], [2.5, 7.4], [-5.7, 8.6]]]
  const [near, deep, back] = [8.2, 6.6, -7]
  for (let i = 0; i < 4; i++) {
    const [p, q, u, v] = [out[i], out[(i + 1) % 4], hole[i], hole[(i + 1) % 4]]
    face(black, [...p, near], [...q, near], [...v, near], [...u, near])
    face('#7a644c', [...u, near], [...v, near], [...v, deep], [...u, deep])
    face(i === 2 ? '#3a3d41' : i ? timber : black, [...q, near], [...p, near], [...p, back], [...q, back])
  }
  face(glass, [...hole[0], deep], [...hole[1], deep], [...hole[2], deep], [...hole[3], deep])
  face(timber, [...out[1], back], [...out[0], back], [...out[3], back], [...out[2], back])
  face('#4c5a62', [-1, 5.6, back - 0.05], [-5, 5.6, back - 0.05], [-5, 7.6, back - 0.05], [-1, 7.6, back - 0.05])
  const [q, r] = [k.at([-2.2 * m, 0, 7.4]), k.at([3.9 * m, 0, 7.4])]
  people(site, m > 0 ? [r[0], r[2], q[0], q[2]] : [q[0], q[2], r[0], r[2]], 1.25, { rows: 1, full: 1, seed: Math.round(c.x) })
}

/** The round clubhouse beside Hangar Straight: a dark drum with rings, on a wider ground floor. */
function drum(site: Site, b: Block) {
  const c = b.box.getCenter(new THREE.Vector2())
  const k = kitAt(site, c.x, c.y)
  k.round(0, 0, 0, [[16, -2], [16, 3.4], [16.8, 3.5], [16.8, 4.1]], '#c9cbc8', 28)
  k.round(0, 4.1, 0, [[12, 0], [12, 3.2], [13, 3.3], [13, 3.9], [8, 4.1], [8, 5.6]], '#565c62', 28)
  k.cylinder(0, 9.7, 0, 5, 1.2, '#8b9093', 20)
}

/** The college outside Woodcote: dark grey slabs behind a tall red wall. */
function college(site: Site, b: Block) {
  const { k, w, d } = kitOf(site, b)
  k.box(0, 0, -d * 0.2, w, 11, d * 0.5, '#6a6e73', 'office')
  k.box(0, 0, d * 0.09, w * 0.94, 13.4, 1.2, '#b5242c')
  for (const [x, l, h] of [[-0.3, 0.3, 7.6], [0.02, 0.26, 9.4], [0.33, 0.28, 6.4]]) k.box(x * w, 0, d * 0.31, l * w, h, d * 0.36, '#55595e', 'office', '#8f9395')
}

const WHITE_HALLS = [[-4, 93], [162, 221], [493, -165], [106, -598], [37, -626], [109, -1214], [87, -1180], [-87, -776], [323, -1194], [884, -416], [236, 310], [-81, -553]] as const

function house(site: Site, b: Block): boolean {
  const { x, y: z } = b.box.getCenter(new THREE.Vector2())
  const size = Math.abs(THREE.ShapeUtils.area(b.pts))
  if (STANDS.some(([u, v]) => near(b, u, v, 16)) || (b.h > 17 && b.h < 19)) return true
  if (near(b, -142, -248, 14)) hotel(site, b)
  else if ([[300, -1258], [450, -1273], [228, -1247]].some(([u, v]) => near(b, u, v, 14))) garages(site, b)
  else if (x > 715 && z < -690 && z > -1060 && size < 420) lodge(site, b)
  else if (near(b, 549, 68, 14)) drum(site, b)
  else if (near(b, 349, -1396, 14)) college(site, b)
  else if (WHITE_HALLS.some(([u, v]) => near(b, u, v, 16))) {
    const { k, w, d } = kitOf(site, b)
    marquee(k, w, d, Math.max(5.5, b.h), '#e4e6e4', 'hut')
  } else if (size > 200) hall(site, b, ['#c9ccca', '#b9bdbe', '#d6d3ca'][Math.round(x + 2000) % 3], ['#b4babd', '#d9dcdc', '#c4c9c6'][Math.round(z + 2000) % 3], size > 700 ? 'shed' : 'office')
  else hall(site, b, '#dddcd6', '#a9adad', 'hut')
  return true
}

/** The bridge from the hotel to the Wing: a dark blue board in a white frame, on legs like a V. */
const BRIDGE = { lap: 2.25, from: -45, to: 32, floor: 8.6, tall: 3.1 }
function link(site: Site): Span {
  const k = frame(site, BRIDGE.lap)
  const { from, to, floor, tall } = BRIDGE
  const [mid, long, white] = [(from + to) / 2, to - from, '#f0f2f2']
  k.box(mid, floor, 0, long, tall, 4, '#23285a')
  for (const y of [floor - 0.35, floor + tall]) k.box(mid, y, 0, long, 0.4, 4.6, white)
  for (const [z, turn] of [[2.04, 1], [-2.04, -1]] as const) for (const x of [-32, -6, 20]) sign(k, 'KYRVANTA', x, floor + 0.85, z, 1.4, '#f0f2f2', turn)
  const { left, right } = site.course.edges(BRIDGE.lap / 100)
  for (const x of [-left - 8.5, right + 7]) for (const z of [-1.5, 1.5]) for (const q of [-4, 4]) k.beam([x, -0.5, z * 0.4], [x + q, floor - 0.3, z], 0.55, white)
  return spanOf(k, from, to, 5, floor - 0.5, floor + tall + 0.5)
}

/** The tall red board at the end of the pits, with a screen on the side of the stands and one for those who come out of Vale. */
const TOWER = { lap: 98.75, off: 38 }
function tower(site: Site) {
  const p = at(site.course, TOWER.lap, TOWER.off)
  const k = kitAt(site, p.x, p.z, p.dz, -p.dx)
  const face: [number, number][] = [[-6.5, 0], [6, 0], [8.4, 15], [-5, 18.5]]
  // Red paper folded into facets, lighter towards the top, with splinters of white.
  const facets: [color: string, ...at: [number, number][]][] = [
    ['#8c1433', [-6.5, 0], [6, 0], [7.04, 6.5], [-5.97, 6.5]],
    ['#b81c36', [-5.97, 6.5], [7.04, 6.5], [7.6, 10], [-5.68, 10]],
    ['#d8323c', [-5.68, 10], [1.6, 10], [-1.2, 17.53], [-5, 18.5]],
    ['#c1243a', [1.6, 10], [7.6, 10], [8.4, 15], [-1.2, 17.53]],
  ]
  const shards: [color: string, ...at: [number, number][]][] = [
    ['#f0776c', [-5.4, 11.4], [-2.2, 10.2], [-1.6, 11.6], [-4.9, 15.8]],
    ['#f6d9d6', [-3.6, 15.4], [0.2, 10.8], [0.9, 11], [-2.4, 17]],
    ['#ef5a55', [2.2, 11.2], [6.6, 10.4], [7.6, 13.4], [4.4, 15.4]],
    ['#f6d9d6', [3.2, 15.4], [6.4, 11.4], [7, 11.8], [4.4, 15.6]],
  ]
  for (const s of [1, -1]) {
    const z = s > 0 ? 0.5 : -0.9
    const draw = (list: typeof facets, lift: number) => {
      for (const [color, ...q] of list) {
        const [a, b, c, d] = (s > 0 ? q : [...q].reverse()).map(([x, y]): P3 => [x, y, z + s * lift])
        k.quad(a, b, c, d, color)
      }
    }
    draw(facets, 0)
    draw(shards, 0.04)
    k.quad([-4.9 * s, 2.4, z + s * 0.05], [5.2 * s, 2.4, z + s * 0.05], [5.2 * s, 9.4, z + s * 0.05], [-4.9 * s, 9.4, z + s * 0.05], '#3a0d1c')
    k.quad([-4.5 * s, 2.8, z + s * 0.09], [4.8 * s, 2.8, z + s * 0.09], [4.8 * s, 9, z + s * 0.09], [-4.5 * s, 9, z + s * 0.09], '#ffffff', 'screen', [0, 0, 1, 0, 1, 1, 0, 1])
  }
  // The mast beside it with the lamps and cameras of television.
  lattice(k, 10.5, -3, 0.55, 0.45, 0, 19, '#b9bdbf', 0.12, 9)
  k.box(10.5, 19, -3, 1.7, 0.9, 1, '#4a4f53')
  for (let i = 0; i < 4; i++) {
    const [[x0, y0], [x1, y1]] = [face[i], face[(i + 1) % 4]]
    k.quad([x0, y0, 0.5], [x0, y0, -0.9], [x1, y1, -0.9], [x1, y1, 0.5], '#6e1230')
  }
}

/** Walls painted red and white in blocks, and how far from the middle of the road they stand. */
const WALLS = [[17.2, 19.4, 34], [24.4, 26.8, 24], [57, 63, -16.7], [72.4, 75.6, 20], [77, 81, 20]] as const

/** What the show brings: a round white tent, a dark blue big top with two points, a wheel and rows of small tents. */
function infield(site: Site): Span[] {
  const spot = (x: number, z: number, turn = 0) => kitAt(site, x, z, Math.sin(turn), Math.cos(turn))
  spot(215, -784).round(0, 0, 0, [[11, -1], [11, 4], [7, 6.6], [0.2, 9.5]], '#e4e6e4', 20)
  const top = spot(150, -870, 0.5)
  top.prism(pill(0, 0, 62, 34, 9), 0, 4.2, '#26356e', 'plain', 'none')
  top.prism(pill(0, 0, 66, 38, 9), 4.2, 6.5, '#2c3d80', 'plain', '#2c3d80', pill(0, 0, 30, 8, 9))
  for (const x of [-12, 12]) {
    top.round(x, 9, 0, [[8, 0], [3, 4.6], [0.4, 8]], '#2c3d80', 14)
    top.box(x, 14, 0, 0.3, 6, 0.3, '#e8e8e4')
  }
  bigWheel(spot(236, -930, 0.7), 16, 18.5)
  const seen = [spanOf(top, -18, 18, 38, 0, 16)]
  const next = random(12)
  for (const [x, z, w, d, turn] of [[150, -760, 90, 50, 0.1], [300, -890, 60, 40, 0.7], [-20, -1010, 40, 46, 0], [520, -600, 26, 50, 0.6], [-120, -330, 40, 16, 0.6], [620, -960, 60, 26, 0.1]]) {
    const k = spot(x, z, turn)
    for (let u = -w / 2; u < w / 2; u += 8) for (let v = -d / 2; v < d / 2; v += 11) {
      const [px, , pz] = k.at([u, 0, v])
      if (next() < 0.3 || !site.free(px, pz) || site.course.survey(px, pz).away < 34) continue
      if (next() < 0.6) pagoda(k, u, v, 5)
      else k.box(u, 0, v, 6, 2.7, 2.6, ['#e8e8e4', '#2d3136', '#c23a34', '#2f5c9c'][Math.floor(next() * 4)])
      seen.push({ a: new THREE.Vector2(px, pz), b: new THREE.Vector2(px + 0.1, pz), wide: 6, low: k.at([u, 0, v])[1], high: k.at([u, 5.5, v])[1] })
    }
  }
  return seen
}

/** Caravans and tents of those who stay the weekend, in the fields all round. */
const FIELDS: [x: number, z: number, w: number, d: number, turn: number][] = [[-450, 420, 170, 220, 0.2], [560, 440, 200, 170, 0.5], [900, -80, 200, 160, 0.4], [1010, -640, 160, 200, 0.1], [-380, -1300, 180, 160, 0.4], [420, -1540, 260, 110, 0.05]]
function camp(site: Site) {
  const next = random(31)
  for (const [x, z, w, d, turn] of FIELDS) {
    const k = kitAt(site, x, z, Math.sin(turn), Math.cos(turn))
    for (let v = -d / 2; v < d / 2; v += 15) for (let u = -w / 2; u < w / 2; u += 8.5) {
      const [px, , pz] = k.at([u, 0, v])
      if (next() < 0.83 || !site.free(px, pz)) continue
      const q = kitAt(site, px, pz, Math.sin(turn + next() * 0.3), Math.cos(turn))
      if (next() < 0.45) q.box(0, 0, 0, 6.2, 2.7, 2.3, '#eeeeea')
      else q.prism(rect(0, 0, 4.4, 3.4), 0, 1.9, ['#3f7a4a', '#2f5c9c', '#d9822b', '#8a8f93', '#c9c2ae'][Math.floor(next() * 5)], 'plain', 'none', rect(0, 0, 4, 0.1))
    }
  }
}

/** Lorries of the smaller series, side by side behind the old garages with awnings between them. */
function lorries(site: Site) {
  for (let i = 0; i < 15; i++) {
    const x = 246 + i * 17.5
    const k = kitAt(site, x, -1222 - (x - 246) * 0.117, 0.116, 0.993)
    const [px, , pz] = k.at([0, 0, 0])
    if (!site.free(px, pz)) continue
    k.box(0, 0, 0, 2.6, 4, 13, ['#eceeed', '#b8322f', '#28457c', '#d9dcdd', '#3a3f45', '#d5a021'][(i * 7) % 6])
    k.prism(rect(6.4, 0, 9.6, 11), 0, 3, ['#e6e8e8', '#c9ced0', '#7a2030'][(i * 5) % 3], 'plain', 'none')
    k.prism(rect(6.4, 0, 9.8, 11.2), 3, 1.5, '#eceeec', 'plain', '#eceeec', rect(6.4, 0, 0.4, 11.2))
  }
}

const CARS = ['#e9eaea', '#c9cdd0', '#8f959a', '#3b3f44', '#1f2226', '#8a2a2a', '#2f4a6e', '#f1f1ef']
/** Cars in the places on both sides of the aisles, and now and then a van. */
function cars(site: Site, x: number, z: number, turn: number, w: number, d: number, full: number, seed: number) {
  const next = random(seed)
  const a = THREE.MathUtils.degToRad(turn)
  const k = kitAt(site, x, z, -Math.sin(a), Math.cos(a))
  for (let v = -d / 2 + 4; v < d / 2 - 2; v += 16.6) for (const s of [-2.5, 2.5]) for (let u = -w / 2 + 1.4; u < w / 2 - 1; u += 2.75) {
    if (next() > full) continue
    const [px, , pz] = k.at([u, 0, v + s])
    if (!site.free(px, pz)) continue
    const y = site.level(px, pz) - k.s.y
    const paint = CARS[Math.floor(next() * CARS.length)]
    const van = next() < 0.15
    k.prism(rect(u, v + s, 1.8, 4.5), y + 0.2, van ? 1.9 : 0.8, paint)
    if (!van) k.prism(rect(u, v + s - 0.2, 1.66, 2.6), y + 1, 0.55, '#20272c', 'plain', paint, rect(u, v + s - 0.3, 1.4, 1.6))
  }
}

/** Where people sit and stand on the ground behind the fence, with nothing but grass under them. */
const HILLS: Hill[] = [[13, 14.6, L, 21, 31, 0.6], [49.2, 51.8, L, 20, 27, 0.7], [73, 74.8, L, 25, 36, 0.7], [79, 82, L, 29, 40, 0.5], [91, 93.4, L, 22, 34, 0.8]]
const SHIRTS = ['#ff7a12', '#ff8a1e', '#c9202a', '#0f7f78', '#1f2a4a', '#f1efe9', '#d3ea2e', '#20242c']

/** Big screens: the lap, metres from the middle of the road, and how much further on the lap the place is that they face. */
const SCREENS = [[89.4, 34, 0], [12.6, 44, -1.5], [36.6, 40, 1.5], [55.6, 44, -1.5], [67, 50, -1]] as const

function build(site: Site): Span[] {
  tower(site)
  const show = infield(site)
  camp(site)
  lorries(site)
  YARDS.forEach(([x, z, turn, w, d, full], i) => cars(site, x, z, turn, w, d, full, 60 + i))
  people(site, [-133, -112, 58, -394], FLOOR + 2.87)
  people(site, [-131.4, -111, 59.6, -393], 12.8, { rows: 1, full: 0.5, seed: 9 })
  hillside(site, HILLS, 47, SHIRTS, undefined, 0.4)
  // White and grey in turn along the edge of the grid.
  dashes(site, L, 97.5, 101.8, 0.1, 1.2, ['#f0f0ec', '#4a4d50'])
  // White dashes on the green strips round the corners.
  for (const [from, to, side] of GREENS) dashes(site, side, from + 0.3, to - 0.3, 2.1, 2.8, ['#f0f0ec', '#1d9a60'])
  for (const [from, to, off] of WALLS) blocks(site, from, to, off, ['#c43a30', '#eeeeea'])
  return [
    ...SCREENS.flatMap(([lap, off, on]) => {
      const [s, to] = [at(site.course, lap, off), at(site.course, lap + on, 0)]
      return site.free(s.x, s.z) ? [screen(kitAt(site, s.x, s.z, to.x - s.x, to.z - s.z), 13, 7.4, 4.6)] : []
    }),
    link(site),
    ...show,
    // Ways across on foot.
    crossing(site, 48.7, { left: 15, right: 24, color: '#eceeed', ink: '#b3262e', name: 'HALVERIC', stairs: true }),
    crossing(site, 59.55, { left: 17, right: 15, color: '#eceeed', ink: '#1f7a4d', name: 'GLISKANE', side: 2, wide: 2.4, stairs: true }),
    crossing(site, 91.9, { left: 14, right: 17, color: '#23285a', name: 'TORMELUND', side: 2, wide: 2.4, stairs: true }),
  ]
}

const solids = (course: Course): Block[] => {
  const p = at(course, TOWER.lap, TOWER.off)
  const box = (x: number, z: number, w: number, d: number) => rect(x, z, w, d).map(([a, b]) => new THREE.Vector2(a, b))
  return [block(course, box(p.x, p.z, 14, 14), 18), block(course, box(343, -1261, 9, 9), 14), block(course, box(150, -870, 66, 56), 14), block(course, box(236, -930, 30, 30), 34), block(course, box(215, -784, 22, 22), 9)]
}

function trees(): Planted[] {
  const next = random(29)
  return treesOf(SILVERSTONE_LAND, (x, z) => [x, z, 0.62 + next() * 0.45])
}

/**
 * The Wing. Its roof is two long leaves, folded along the way: the first turns up into a blade at the
 * last corner, and its other end rises over the start of the second.
 */
const LEAVES: [along: number, front: number, rear: number][][] = [
  [[-0.04, 30.5, 21.5], [0.055, 18.8, 17], [0.2, 23.4, 18.6], [0.32, 19.6, 17.2], [0.45, 25, 18.8]],
  [[0.42, 18.2, 16.4], [0.6, 23.2, 17.8], [0.74, 18.8, 16.6], [0.89, 22.6, 17.6], [1.03, 19.4, 16.6]],
]
function pits({ layout, shell, glass, rail, sweep }: PitTools) {
  // Where the building on the map begins and ends along the lane.
  const uOf = (x: number, z: number) => {
    const scan = (from: number, to: number, step: number) => {
      let [best, gap] = [from, Infinity]
      for (let u = from; u < to; u += step) {
        const p = layout.at(u, layout.front)
        const d = Math.hypot(p.x - x, p.z - z)
        if (d < gap) [best, gap] = [u, d]
      }
      return best
    }
    const rough = scan(layout.from - 160, layout.to + 160, 12)
    return scan(rough - 12, rough + 12, 1)
  }
  const [from, to] = [Math.min(uOf(-132, -72), layout.from - 4), Math.max(uOf(66, -374), layout.to + 4)]
  const { front } = layout
  const rear = Math.max(layout.back, front + 21)
  const long = to - from
  const V = THREE.Vector3
  type V3 = [number, number, number]
  const p = (u: number, out: number, up: number): V3 => {
    const q = layout.at(u, out)
    return [q.x, q.y + up, q.z]
  }
  shell.in(new THREE.Matrix4())
  const both = (kit: typeof shell, a: V3, b: V3, c: V3, d: V3, color: THREE.ColorRepresentation, other = color) => kit.patch([a, b, c, d], color).patch([d, c, b, a], other)
  const [pale, grey, panel, dark] = ['#eceeee', '#a3a8ab', '#c3c7c8', '#27333b']
  const eave = front - 4.6
  const wall = front + 2.4
  const roofAt = (f: number, which: 1 | 2) => {
    let high = 0
    for (const leaf of LEAVES) for (let i = 0; i + 1 < leaf.length; i++) {
      const [a, b] = [leaf[i], leaf[i + 1]]
      if (f >= a[0] && f <= b[0]) high = Math.max(high, a[which] + ((b[which] - a[which]) * (f - a[0])) / (b[0] - a[0]))
    }
    return high
  }
  const step = 9
  // Garages, a yellow band, a grey one with a terrace on it, two tall floors of glass and the pale line between.
  sweep(shell, layout, from + 6, to, [
    [[front - 1.4, FLOOR - 0.02], [front, FLOOR - 0.02], grey],
    [[front - 1.4, FLOOR + 1.35], [front - 1.4, FLOOR], '#ffcc00'],
    [[front - 1.4, FLOOR + 2.7], [front - 1.4, FLOOR + 1.35], grey],
    [[wall, FLOOR + 2.7], [front - 1.4, FLOOR + 2.7], '#b9b7b0'],
    [[wall, 11.6], [front - 0.8, 11.6], '#8d9294'],
    [[front - 0.8, 12.6], [front - 0.8, 11.6], pale],
    [[wall, 12.6], [front - 0.8, 12.6], '#c9ccca'],
    [[rear, 1], [rear, 15.8], panel],
    [[rear, -1.5], [rear, 1], '#8d9294'],
  ], step)
  sweep(glass, layout, from + 6, to, [
    [[wall, 11.6], [wall, FLOOR + 2.7], '#4c6a68'],
    [[rear + 0.05, 2], [rear + 0.05, 5], dark], [[rear + 0.05, 7.4], [rear + 0.05, 10.4], dark], [[rear + 0.05, 12], [rear + 0.05, 14.6], dark],
  ], step)
  sweep(rail, layout, from + 6, to, [[[front - 1.3, FLOOR + 3.8], [front - 1.3, FLOOR + 2.7], '#a9bfc4'], [[front - 0.7, 13.7], [front - 0.7, 12.6], '#a9bfc4']], step)
  // The part beyond the garages in use is closed at the ground.
  for (const [a, b] of [[from + 6, layout.from], [layout.to, to]]) if (b - a > 1) sweep(shell, layout, a, b, [[[front, FLOOR], [front, -1.5], '#7d8285']], step)
  for (let u = from + 8; u < to; u += 4.5) shell.in(frameAt(layout, u, wall, 0)).box([0, 9.5, -0.06], [0.14, 4.2, 0.16], '#d4d8d9')
  shell.in(new THREE.Matrix4())
  // Dark glass fills what is left under the roof.
  const n = 44
  for (let i = 0; i < n; i++) {
    const [f, g] = [0.03 + (0.97 * i) / n, 0.03 + (0.97 * (i + 1)) / n]
    const [u, w] = [from + long * f, from + long * g]
    const [a, b] = [roofAt(f, 1) - 0.6, roofAt(g, 1) - 0.6]
    both(glass, p(u, wall, 12.6), p(w, wall, 12.6), p(w, wall, b), p(u, wall, a), i % 3 ? '#41555e' : '#4a606a')
    both(shell, p(u, rear, 15.8), p(w, rear, 15.8), p(w, rear, roofAt(g, 2)), p(u, rear, roofAt(f, 2)), panel)
  }
  glass.in(new THREE.Matrix4())

  for (const [k, leaf] of LEAVES.entries()) {
    const spot = (f: number, s: number, up: number): V3 => {
      // The roof comes a little further forward at its folds.
      return p(from + long * f, eave - (k ? 0 : 0.8) + (rear + 2.4 - eave) * s, up)
    }
    for (let i = 0; i + 1 < leaf.length; i++) {
      const [[f, a, c], [g, b, d]] = [leaf[i], leaf[i + 1]]
      const parts = Math.max(1, Math.round((long * (g - f)) / 14))
      const lerp = (q: number, s: number, lift = 0) => spot(f + (g - f) * q, s, a + (b - a) * q + (c + (d - c) * q - a - (b - a) * q) * s + lift)
      for (let j = 0; j < parts; j++) {
        const [q, r] = [j / parts, (j + 1) / parts]
        both(shell, lerp(q, 0), lerp(r, 0), lerp(r, 1), lerp(q, 1), i % 2 ? '#dde1e2' : j % 2 ? '#c6cccf' : '#cdd3d5')
        const low = [lerp(q, 1, -0.5), lerp(r, 1, -0.5), lerp(r, 0, -1), lerp(q, 0, -1)] as const
        both(shell, ...low, '#d2d4d2')
        // A thick white edge with a thin red line under it.
        both(shell, lerp(q, 0, -1), lerp(r, 0, -1), lerp(r, 0, 0.12), lerp(q, 0, 0.12), pale)
        both(shell, lerp(q, 0, -1.3), lerp(r, 0, -1.3), lerp(r, 0, -1), lerp(q, 0, -1), '#b0202c')
        both(shell, lerp(q, 1, -0.6), lerp(r, 1, -0.6), lerp(r, 1, 0.1), lerp(q, 1, 0.1), pale)
        // A row of slate blue panels on the folds that face the sun.
        if (i % 2) for (const s of [0.24, 0.52]) both(shell, lerp(q + 0.12 / parts, s, 0.12), lerp(r - 0.12 / parts, s, 0.12), lerp(r - 0.12 / parts, s + 0.2, 0.12), lerp(q + 0.12 / parts, s + 0.2, 0.12), '#6f7f94')
      }
    }
    const end = leaf[leaf.length - 1]
    both(shell, spot(end[0], 0, end[1] - 1), spot(end[0], 1, end[2] - 0.6), spot(end[0], 1, end[2] + 0.1), spot(end[0], 0, end[1] + 0.12), pale)
    // The wall under the open end of a leaf.
    both(shell, p(from + long * (end[0] - 0.012), wall, 12.6), p(from + long * (end[0] - 0.012), rear, 12.6), p(from + long * (end[0] - 0.012), rear, end[2] - 0.6), p(from + long * (end[0] - 0.012), wall, end[1] - 1.2), panel)
  }

  // The blade at the end leans out over the way into the pits: pale panels inside a black, red and white edge.
  const [tip] = LEAVES[0]
  const corner = { front: p(from + long * tip[0], eave - 0.8, tip[1] - 0.1), rear: p(from + long * tip[0] + 2, rear + 2.4, tip[2] - 0.1), foot: p(from + 9, front - 2, 12.8), heel: p(from + 5, rear, 8.6) }
  const mix = (s: number, t: number): V3 => {
    const [a, b] = [new V(...corner.front).lerp(new V(...corner.rear), s), new V(...corner.foot).lerp(new V(...corner.heel), s)]
    return a.lerp(b, t).toArray() as V3
  }
  const out = (q: V3, by: number): V3 => {
    const d = layout.at(from, front)
    return [q[0] - d.dx * by, q[1], q[2] - d.dz * by]
  }
  for (let i = 0; i < 6; i++) for (let j = 0; j < 7; j++) {
    const [s, t] = [i / 6, j / 7]
    both(shell, mix(s, t), mix(s + 1 / 6, t), mix(s + 1 / 6, t + 1 / 7), mix(s, t + 1 / 7), (i + j) % 2 ? '#cfd2d2' : '#cbcece')
  }
  for (const [by, w, color] of [[0.15, 0.12, '#26161a'], [0.3, 0.075, '#a01f2c'], [0.45, 0.05, '#eceeee']] as const) {
    const q = (s: number, t: number) => out(mix(s, t), by)
    both(shell, q(0, 0), q(1, 0), q(1, w), q(0, w), color)
    both(shell, q(0, 0), q(w, 0), q(w, 1), q(0, 1), color)
    both(shell, q(1 - w * 0.6, 0), q(1, 0), q(1, 1), q(1 - w * 0.6, 1), color)
  }
  both(shell, p(from + 7, front - 1.4, -1.5), p(from + 5, rear, -1.5), p(from + 5, rear, 8.7), p(from + 9, front - 1.4, 12.8), '#8d9296')
  // Dark glass on two floors under the blade.
  const wallAt = (s: number, up: number): V3 => {
    const t = (up + 1.5) / 14.3
    return out(p(from + 7 + 2 * t * (1 - s) - 2 * s, front - 1.4 + (rear - front + 1.4) * s, up), 0.25)
  }
  for (const [y, h, a, b] of [[4.6, 2, 0.08, 0.62], [8.2, 2.2, 0.08, 0.9]] as const) both(shell, wallAt(a, y), wallAt(b, y), wallAt(b, y + h - b * 1.4), wallAt(a, y + h), '#33434b')
  // A leaning wedge of pale panels over the stairs at the other end.
  {
    const [u, s, h, color] = [to + 9, 1, 11, '#b9bfc2']
    const w = 5
    // From the outline at the ground to the slanted top, in five courses.
    const side = (a: number, t: number, o: number) => p(u + s * ((a ? w : -w) + (a ? 4 : 0.8 * w) * t), front + 6 + o, -1 + (a ? h + 1 : h * 0.5 + 1) * t)
    for (const o of [0, 3]) for (let i = 0; i < 5; i++) both(shell, side(0, i / 5, o), side(1, i / 5, o), side(1, (i + 1) / 5, o), side(0, (i + 1) / 5, o), i % 2 ? color : pale)
    both(shell, p(u - s * w * 0.2, front + 6, h * 0.5), p(u + s * (w + 4), front + 6, h), p(u + s * (w + 4), front + 9, h), p(u - s * w * 0.2, front + 9, h * 0.5), pale)
    both(shell, p(u + s * w, front + 6, -1), p(u + s * w, front + 9, -1), p(u + s * (w + 4), front + 9, h), p(u + s * (w + 4), front + 6, h), color)
  }
  // Letters on the glass where the first leaf ends.
  const { shapes, wide } = lettering('SILVERSTONE', 3.6)
  shell.in(frameAt(layout, from + long * 0.39, wall - 0.2, 13.6))
  const turn = layout.side < 0 ? -1 : 1
  for (const four of shapes) shell.patch(four.map(([a, b]) => [(wide / 2 - a) * turn, b, 0]) as unknown as Parameters<typeof shell.patch>[0], '#d9dcdd')
  const words = lettering('GLISKANE', 0.95)
  for (let u = from + 20; u < to - 8; u += 17) {
    shell.in(frameAt(layout, u, front - 1.44, FLOOR + 0.2))
    for (const four of words.shapes) shell.patch(four.map(([a, b]) => [(words.wide / 2 - a) * turn, b, 0]) as unknown as Parameters<typeof shell.patch>[0], '#c4202b')
  }
  shell.in(new THREE.Matrix4())
}

/** Maroon along the start and finish, green and blue in the corners, and tyres behind the gravel. */
function board(lap: number, side: -1 | 1) {
  const within = (list: number[][]) => list.some(([a, b]) => lap > a && lap < b)
  if (lap > 96.6 || lap < 6.8) return AD.maroon
  if (side === L && within([[8.4, 13], [15, 17], [53, 56], [68.4, 70.6], [85, 88.4]])) return 'tyres' as const
  if (side === R && within([[18, 21], [22, 24.5], [94, 95.6]])) return 'tyres' as const
  // Bare behind the red and white wall in front of the houses.
  if (side === L && lap > 56.8 && lap < 63.2) return null
  // Green and blue in turn along the old pits.
  if (side === R && lap > 43.5 && lap <= 50) return Math.floor(lap * 1.4) % 2 ? AD.green : AD.blue
  if (within([[33, 40], [50, 58], [95.6, 96.6]])) return AD.green
  if (within([[62, 71]])) return AD.blue
  if (within([[13, 15], [26, 32], [71, 75], [80, 84], [90, 94]])) return null
  return undefined
}

export const SILVERSTONE: Own = { tarmac: TARMAC, paint: PAINT, bare: [...stripsOf(SILVERSTONE_LAND), ...PAINT.flatMap((p) => ('band' in p && p.color !== '#66783a' ? [p.band] : []))], stands, solids, house, build, trees, board, cover: '#23262a', pits, bridged: [BRIDGE.lap] }
