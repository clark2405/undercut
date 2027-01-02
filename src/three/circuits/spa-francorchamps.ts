import * as THREE from 'three'
import type { Course } from '../../engine/course'
import { addRow } from '../crowd'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import { AD } from '../env-textures'
import { type Kit, type P3, rect } from '../landmark-kit'
import type { Range } from '../mountains'
import { FLOOR, frameAt, type PitTools } from '../pit-building'
import { random } from '../textures'
import { crossing, kitOf, marquee as tent, near, pagoda, people, sign } from './fixtures'
import type { Grandstand, Own, Paint, Planted, Site } from './own'
import { at, band, bed, block, flags, frame, gabled, gantry, groundName, type Hill, hillside, kitAt, L, lane, lattice, lay, type Pair, picnic, planting, R, ribbon, screenTruck, shades, shed, type Spot, villages, woods } from './parts'
import { parked, people as row } from './pieces'
import { along, beside, deck, grandstand } from './seating'

/**
 * Spa-Francorchamps on race day: a road that falls from La Source to a stream, climbs a wall of a hill and
 * goes round a valley full of spruce. Places were measured on a satellite picture laid over the map, and
 * heights, shapes and colours taken from photographs of 2022 to 2026.
 */

const [RED, YELLOW, PINK, CREAM, GREEN, DARK, WHITE, BLUE] = ['#cf2f33', '#ecc52f', '#dd8d88', '#eee3c4', '#2a9d63', '#3c3d41', '#e9e8e4', '#1d3f86']
/** The dull blue-green that lies behind the kerbs all round the lap. */
const TEAL = '#35997b'
const [LOT, ROAD, EARTH] = ['#5d5c5b', '#5c5b5a', '#9d8a6c']

/** Tarmac beside the road: the great fan at the foot of the climb, the one above it, and beyond the slow corners. */
const TARMAC = [
  band(L, [14.7, 6.5, 8], [15.2, 6.5, 18], [15.8, 6.5, 32], [16.5, 6.5, 39], [17.2, 6.5, 37], [18, 6.5, 30], [18.8, 6.5, 26], [19.6, 6.5, 21], [20.6, 6, 14], [21.4, 6, 8]),
  band(R, [18.5, 6, 9], [19, 6, 20], [19.6, 6, 28], [20.4, 6, 27], [21.2, 6, 21], [21.9, 6, 9]),
  // The road out of the old pits, which runs up inside the climb.
  band(R, [14.2, 6, 10], [14.9, 6.5, 13], [15.4, 8, 17], [15.9, 14, 22], [16.6, 18, 26], [17.4, 17, 25], [18, 12, 20], [18.5, 7, 17]),
  band(L, [33.6, 6.5, 8], [34.1, 6.5, 20], [34.7, 6.5, 26], [35.3, 6, 34], [36, 6, 36], [36.6, 6, 27], [37.2, 6, 9]),
  band(L, [42.6, 6.5, 9], [43.2, 6.5, 16], [44.4, 6.5, 16], [45.4, 6.5, 9]), band(R, [46.4, 6.5, 8], [47.2, 6.5, 13], [48.6, 6.5, 8]),
  band(R, [53.4, 6.5, 8], [54.6, 6.5, 20], [56, 6.5, 24], [58, 6.5, 20], [60, 6.5, 12], [61.6, 6.5, 8]),
  band(L, [63.6, 6.5, 8], [64.4, 6.5, 12], [65.4, 6.5, 8]), band(R, [65.8, 6.5, 8], [66.6, 6.5, 12], [68, 6.5, 8]),
  band(L, [69.8, 6.5, 8], [71, 6.5, 14], [74.6, 6.5, 15], [78, 6.5, 11], [81.4, 6.5, 8]),
  band(R, [83.4, 6.5, 8], [84.6, 6.5, 14], [88.6, 6.5, 16], [91.4, 6.5, 10], [92.4, 6.5, 8]),
  band(L, [94.2, 7, 9], [95, 7, 20], [96.2, 7.5, 23]),
  // La Source: wide on the way in, and a strip on the way out.
  band(L, [4.1, 9, 11], [4.6, 9, 20], [4.9, 9.2, 28], [5.15, 9.6, 34], [5.35, 10, 44], [5.6, 10.5, 40], [5.9, 10.5, 28], [6.3, 10.5, 18], [7, 10.5, 13]),
  band(R, [97.35, 6.6, 9], [97.7, 6.8, 16], [98.5, 7.2, 15.4], [99.2, 7.2, 9.6]),
]

/** Colours painted on it. The one above the climb is laid by year. */
const RIBBONS = [
  ribbon(L, [DARK, RED, PINK, RED, PINK, DARK, CREAM, YELLOW, YELLOW, YELLOW, CREAM, YELLOW, DARK, WHITE, DARK], [14.9, 6.6, 7.6], [15.3, 6.6, 17], [15.8, 6.6, 30], [16.5, 6.6, 37], [17.2, 6.6, 34], [17.9, 6.6, 24], [18.4, 6.6, 14], [18.9, 6.6, 9]),
  ribbon(R, [GREEN, DARK, YELLOW, YELLOW, CREAM, RED, RED, PINK], [18.7, 6, 7], [19.3, 6, 16], [19.9, 6, 20], [20.6, 6, 18.6], [21.3, 6, 13], [21.9, 6, 6.8]),
  ribbon(L, [RED, YELLOW, RED, RED], [3.9, 9, 10], [4.5, 9, 15], [5.1, 9.4, 16], [5.5, 10.4, 12]),
  // The bus stop, on the way out.
  ribbon(R, [GREEN, DARK, YELLOW, CREAM, RED, PINK], [97.35, 7, 8], [97.7, 7, 15], [98.5, 7.4, 14.6], [99.2, 7.4, 9]),
  // Yellow and red outside the first corner after the long straight.
  ribbon(L, [GREEN, RED, PINK, YELLOW, CREAM, DARK], [33.7, 6.4, 7.4], [34.2, 6.4, 19], [34.7, 6.4, 22], [35.1, 6.4, 9]),
  // A plain blue-green strip behind the kerbs.
  ...([[42.7, 45.3, L, 6.4], [46.6, 48.4, R, 3.4], [53.6, 61.4, R, 5.6], [63.8, 65.2, L, 4.6], [66, 67.8, R, 4.6], [70, 81, L, 5], [83.6, 92, R, 4.6], [94.4, 96.1, L, 6], [37.4, 39.2, L, 4.4]] as const).map(([a, b, side, wide]) => ribbon(side, [TEAL], [a, 6, 6.6], [a + 0.5, 6, 6.6 + wide], [b - 0.5, 6, 6.6 + wide], [b, 6, 6.6])),
]

/** The road is wider than usual at the start and round La Source, where tarmac is laid by hand. */
const BEDS = bed(RIBBONS.filter(({ rows: [[lap]] }) => lap > 8 && lap < 94))

/** Gravel that was brought back in 2022, where the map has none yet. */
const GRAVEL = [band(L, [96.4, 16, 22], [96.7, 10, 22])]

/** The road out of the old pits, as it runs beside the climb. */
const BYROAD = [[14.1, 9], [14.7, 9.5], [15.2, 11.5], [15.6, 15], [16.1, 19.5], [16.6, 21.8], [17.2, 21.4], [17.8, 17.8], [18.3, 14], [18.8, 14.5], [19.3, 21], [19.8, 24], [20.4, 23.4], [21, 18.6], [21.5, 12.5], [21.9, 8.6]] as const

const PATHS = [
  // The old road down the valley side, and tracks through the woods.
  [560, -700, 575, -560, 640, -420, 760, -300, 775, -190, 730, -120, 640, -60, 575, 10, 580, 90, 660, 230, 720, 380, 770, 560, 850, 640, 940, 700, 965, 800, 960, 1000, 965, 1240, 1000, 1360, 1060, 1440],
  [215, 440, 262, 480, 262, 600, 252, 740, 240, 820], [60, 1040, -40, 1100, -110, 1170, -160, 1240, -200, 1290], [-470, 1390, -560, 1440, -660, 1560, -740, 1660],
  [-420, -620, -330, -520, -250, -400, -170, -240, -110, -110, -90, 0],
]
const area = (color: string, strength: number, ...pts: number[]): Paint => ({ color, strength, soft: true, area: pts })
/** Trodden ground, which has no edge but thins out into the grass over some metres. */
const worn = (color: string, loose: number, ...pts: number[]): Paint => ({ color, loose, area: pts })
const PAINT: Paint[] = [
  // Car parks and yards: west of the start, between the two pits, below them, and on the plateau to the north-east.
  area(LOT, 1, -400, -470, -372, -486, -240, -338, -150, -186, -78, -66, -46, 6, -118, 20, -150, -60, -230, -206, -326, -350),
  area(LOT, 1, -178, -404, -110, -386, -20, -334, 60, -270, 150, -182, 236, -92, 262, -40, 236, 0, 170, -20, 120, -62, 60, -112, 30, -130, 5, -100, -60, -215, -150, -372),
  area(LOT, 1, 112, -60, 150, -20, 204, 20, 286, 76, 268, 100, 190, 90, 110, 50, 90, 0), area('#7d776d', 0.95, 240, 110, 214, 180, 176, 360, 220, 395, 270, 440, 300, 440, 286, 380, 270, 260, 262, 170),
  area('#6f6d69', 0.95, 236, -628, 420, -624, 430, -380, 402, -326, 270, -330, 244, -460), area(EARTH, 0.9, 282, -298, 330, -322, 402, -290, 406, -212, 330, -172, 292, -90, 262, -112, 228, -206),
  // Gravel and thin grass on the slope over the concrete steps, in patches.
  ...[[-52, -444, -18, -436, -8, -424, -44, -430], [4, -434, 44, -420, 50, -404, 12, -416], [58, -404, 96, -388, 104, -372, 66, -386], [-20, -452, 14, -448, 26, -438, -10, -440]].map((p) => area('#8a8265', 0.42, ...p)), area(LOT, 0.95, 430, -60, 470, -20, 504, 150, 484, 168, 440, 20, 402, -40),
  // The yards of the karting course and the school inside Stavelot.
  worn('#6d6b47', 20, -415, 1180, -330, 1110, -200, 1060, -190, 1110, -270, 1240, -330, 1300, -360, 1420, -410, 1380),
  worn('#7b725e', 7, -345, 1140, -310, 1160, -290, 1230, -300, 1310, -375, 1345, -410, 1330, -415, 1250, -370, 1225),
  worn('#74705f', 7, -270, 1265, -235, 1240, -190, 1265, -225, 1300, -290, 1350, -330, 1440, -385, 1395, -340, 1330),
  area('#87827a', 0.9, -470, 1380, -500, 1340, -640, 1470, -720, 1590, -690, 1610, -600, 1500),
  // The clearing beside the road down from Pouhon: thin grass, with bare earth down its middle.
  worn('#6a6947', 20, 92, 940, 172, 940, 146, 1080, 106, 1200, 30, 1290, -20, 1240, 50, 1150, 80, 1040),
  worn('#756b57', 8, 112, 965, 140, 960, 128, 1050, 96, 1110, 104, 1030), worn('#756b57', 8, 84, 1130, 108, 1120, 84, 1200, 30, 1262, 4, 1236, 60, 1178),
  // Mown meadows between the woods, brighter than the verges.
  area('#7d8a3c', 0.28, 0, -640, 60, -560, 120, -480, 60, -430, -90, -480, -160, -640), area('#5d8a35', 0.45, 0, 1540, 180, 1480, 220, 1540, 60, 1660, -20, 1700, -110, 1640), area('#5d8a35', 0.45, 480, 1640, 640, 1560, 660, 1660, 560, 1790, 330, 1800),
  // Bare earth between the tyres and the forest above the climb, and mown grass down the hill, greener than the banks.
  { color: '#8f826f', loose: 6, band: band(R, [18.2, 27, 28], [18.7, 27, 40], [19.4, 30, 50], [20.6, 30, 48], [21.3, 24, 40], [22.2, 14, 26]) },
  { color: '#6f9c2f', strength: 0.4, soft: true, band: band(L, [8.4, 5, 15], [9.4, 5, 24], [13, 5, 24], [14.6, 5, 13]) },
  { color: '#6f9c2f', strength: 0.4, soft: true, band: band(R, [15.4, 5, 7], [16.2, 5, 15], [16.9, 5, 17], [17.8, 5, 10], [18.2, 5, 7]) },
  ...PATHS.map((p) => lane('#8d8a83', 5, ...p)),
]

/** Metres from the middle of the road to the barrier, at laps along each side. */
const WALLS: Record<-1 | 1, readonly (readonly (readonly [lap: number, off: number])[])[]> = {
  [-1]: [
    [[4, 12], [4.6, 22], [4.9, 30], [5.15, 36], [5.32, 48], [5.45, 54], [5.62, 51], [5.9, 42], [6.3, 36], [7, 31], [7.6, 27], [8.1, 20], [8.4, 17], [13.6, 17], [14.6, 15], [15.2, 20], [15.8, 34], [16.5, 41], [17.2, 39], [18, 32], [18.8, 28], [19.6, 23], [20.6, 16], [21.4, 11.5], [33.5, 11.5], [34.1, 22], [34.8, 29], [35.4, 36], [36, 38], [36.6, 29], [37.3, 20], [38, 26], [38.8, 24], [39.6, 13], [42, 13], [42.6, 34], [43.1, 45], [43.7, 42], [44.6, 34], [45.4, 22], [46.2, 12], [63, 11.5], [64, 24], [64.8, 28], [65.5, 20], [66.2, 11.5]],
    [[69.4, 11.5], [70.4, 26], [71.4, 31], [73, 31], [75, 34], [78, 30], [80.6, 27], [82.2, 13]],
    [[94, 11.5], [94.8, 23], [95.8, 27], [96.4, 27]],
  ],
  [1]: [
    [[9, 9.6], [14, 9.6], [14.6, 14], [15.3, 18], [16, 25], [16.6, 28], [17.4, 26.6], [18, 21.6], [18.6, 20], [19.2, 29], [20.2, 29], [21, 24], [21.8, 13], [22.6, 11.5], [34.6, 11.5], [35.2, 22], [36, 25], [36.8, 21], [37.5, 11.5]],
    [[46, 12], [46.8, 24], [47.4, 28], [48.2, 22], [49, 12.5], [53, 12.5], [54, 34], [55, 43], [57.4, 43], [58.6, 36], [60, 26], [61.6, 18], [62.6, 11.5], [65.4, 11.5], [66.3, 22], [67.2, 24], [68, 16], [69, 11.5]],
    [[83, 12], [84, 27], [86, 31], [88, 35], [89.4, 34], [91, 27], [92, 18], [93, 12]],
  ],
}
const HAIRPIN = [4.5, 6.1]
const wall = (lap: number, side: -1 | 1): number | undefined => {
  // None inside the hairpin: there is no room for one between the road and the way out of the pits.
  if (side > 0 && lap > HAIRPIN[0] && lap < HAIRPIN[1]) return NaN
  for (const run of WALLS[side]) {
    const k = run.findIndex(([l]) => l > lap)
    if (k > 0) return run[k - 1][1] + ((run[k][1] - run[k - 1][1]) * (lap - run[k - 1][0])) / (run[k][0] - run[k - 1][0])
  }
  return undefined
}

/** The big stand above the climb: its front row, and how high its first row stands over the ground. */
const HIGH = { line: [425, 20, 463, 146], deep: 24, lift: 12.4, rise: 12.4, top: 32 }
/** The lattice mast past the end of the pits. */
const MAST = { lap: 99.35, off: 27 }
const MAIN = { line: [-61, -113, -113, -196], deep: 24 }
const OLD = { line: [57, -338, 137, -277], deep: 27 }
const HOLLOW = [244, -218, 296, -300]
const SOURCE = [[-290, -505, -258, -513], [-248, -513, -208, -505]]
const CONCRETE = [-36, -409, 10, -386, 56, -350]

function stands(course: Course): Grandstand[] {
  const [blue, steel] = ['#2458b8', '#9ba1a5']
  const mixed = (list: readonly string[], seed: number) => (m: number, row: number) => list[Math.floor(random(Math.floor(m / 5) * 31 + Math.floor(row * 9) * 7 + seed)() * list.length)]
  const loose = { seats: blue, full: 0.95, frame: steel, front: '#e2b72c' }
  const white = (back: number, up: number) => ({ shape: [[-1.5, up], [back * 0.45, up + 2], [back + 0.6, up + 0.4]] as const, color: '#dfe1e0', under: '#d9dcdb', edge: '#e4e6e6', posts: [0.6, back], gap: 6, post: '#8d9397', girders: '#a4aaae' })
  return [
    // Over the start: red steel, a red roof that climbs towards the road, seats in red and grey.
    grandstand(course, along(MAIN.line, MAIN.deep, L), { tiers: [deck(MAIN.deep - 1, 11, 4.6, 1)], seats: mixed(['#b7262c', '#b7262c', '#c9c8c4'], 3), full: 0.95, front: '#8c1f24', frame: '#a5242b', back: ['#7c2226', 'truss'], roof: { shape: [[-4, 21.4], [25.4, 17.2]], color: '#c51f36', under: '#a8323a', edge: '#a3192b', thick: 0.6, posts: [12, 24], gap: 9, post: '#8c1f24', stout: 0.4 } }, 11),
    // Pale steps let into the slope below La Source, with gravel between them and nowhere to sit but the stone.
    grandstand(course, along(CONCRETE, 17, L), { tiers: [deck(16, 6.6, 0.5, 1)], seats: '#c9c6bd', steps: '#a79f90', full: 0.85, front: '#c2bfb6', ends: '#bdb9af', back: ['#aaa496', 'concrete'], pitch: 1.35 }, 13),
    // The long stand across from the old pits: a thin dark roof, grey seats on concrete.
    grandstand(course, along(OLD.line, OLD.deep, L), { tiers: [deck(OLD.deep - 1.4, 10.4, 1.6, 1.4)], seats: mixed(['#b3202c', '#c9c8c4', '#c9c8c4', '#bdbdb9'], 5), full: 0.82, front: '#b9b7b0', ends: '#b2afa6', back: ['#a5a49d', 'concrete'], steps: '#8b8880', roof: { shape: [[1, 16.6], [28.4, 15]], color: '#d3d4d0', under: '#6e262c', edge: '#8e1f2f', thick: 0.7, posts: [2.2, 27], gap: 6, post: '#8e1f2f', stout: 0.34, girders: '#7d1f2b' } }, 17),
    grandstand(course, along(HOLLOW, 22, L), { tiers: [deck(21, 9, 2, 1)], seats: mixed(['#b9bcbd', '#a7abad'], 7), full: 0.85, front: '#8f9497', frame: '#6d7276', back: ['#7b8084', 'truss'] }, 19),
    // Above the climb: rooms behind glass at its foot, concrete that leans out over them, and a flat roof held at the back.
    grandstand(course, along(HIGH.line, HIGH.deep, L), { tiers: [{ lift: HIGH.lift, walk: 1.4, deep: HIGH.deep - 1.4, rise: HIGH.rise }], seats: mixed(['#c6c4ba', '#d0cec4', '#bcbab0'], 9), full: 0.96, steps: '#b1ada2', front: '#c9c6bb', ends: '#62666a', back: ['#8b8d8b', 'concrete'], roof: { shape: [[-1, HIGH.top], [HIGH.deep + 5, HIGH.top - 3.6]], color: '#8b98a6', under: '#4d5257', edge: '#c9cac6', thick: 0.7, posts: [HIGH.deep + 4], gap: 11, post: '#d3d0c6', stout: 0.8 } }, 23),
    // Blue seats on scaffolding that only stand here for the race.
    grandstand(course, beside(course, 15.7, 16.45, -47, 17), { ...loose, tiers: [deck(16, 6.6, 1.6)] }, 29),
    grandstand(course, beside(course, 13.2, 14.5, -31, 18), { ...loose, tiers: [deck(17, 7.4, 1.8)], front: '#3b2470' }, 31),
    grandstand(course, beside(course, 17, 17.45, 35, 12), { ...loose, tiers: [deck(11, 5.4, 2)], roof: white(12, 11) }, 37),
    ...SOURCE.map((line, i) => grandstand(course, along(line, 19, L), { ...loose, tiers: [deck(18, 8, 1.6)], roof: white(19, 13.4) }, 41 + i)),
    grandstand(course, beside(course, 37.4, 38.4, -37, 15), { ...loose, tiers: [deck(14, 6.4, 1.6)] }, 47),
    grandstand(course, beside(course, 39.8, 40.7, -24, 15), { ...loose, tiers: [deck(14, 6.4, 1.6)], roof: white(15, 12) }, 53),
    grandstand(course, beside(course, 46.3, 47.4, -23, 14), { ...loose, tiers: [deck(13, 5.6, 1.4)] }, 59),
    ...[[93.7, 94.35], [94.5, 95.1]].map(([a, b], i) => grandstand(course, beside(course, a, b, -37, 14), { ...loose, tiers: [deck(13, 6, 1.6)], roof: white(14, 11) }, 61 + i)),
    grandstand(course, beside(course, 98.7, 99.4, -27, 14), { ...loose, tiers: [deck(13, 6, 1.6)] }, 67),
  ]
}

/** What the big stand above the climb has besides its rows: rooms behind glass under the first of them, on rough rock, and ribs on the roof. */
function highStand(site: Site): Span[] {
  const [x0, z0, x1, z1] = HIGH.line
  const long = Math.hypot(x1 - x0, z1 - z0)
  const [ux, uz] = [(x1 - x0) / long, (z1 - z0) / long]
  // Seen from the road the front runs from right to left.
  const run = along(HIGH.line, HIGH.deep, L)
  const base = Math.min(...[run[0], run[run.length - 1]].flatMap((s) => [s.near, s.far]).map((p) => site.course.survey(p.x, p.y).y))
  const k = kitAt(site, (x0 + x1) / 2, (z0 + z1) / 2, -uz, ux, site.bright, base)
  const w = long / 2
  k.box(0, -3, 0.5, long + 2, 4.4, 1.6, '#8a7d68', 'stone')
  k.box(0, -3, -7, long, 15, 13.4, '#3a3e44')
  // At its foot dark rooms behind green boards, then a terrace where guests stand, then rooms behind glass, each under a pale slab.
  k.box(0, 1.4, 0.2, long, 3.9, 0.8, '#26302f', 'glass')
  const n = Math.round(long / 11)
  for (let i = 0; i < n; i++) {
    const x = -w + (long * (i + 0.5)) / n
    if (i % 5 === 4) continue
    k.box(x, 2, 3.2, 9.4, 3, 0.2, '#178a5a')
    if (i % 2 === 0) sign(k, 'GLISKANE', x, 2.9, 3.32, 1.25, '#f0e2b0')
  }
  k.box(0, 5.4, 1.4, long + 2, 0.35, 4.4, '#85878a')
  k.box(0, 5.75, -1.2, long, 2.8, 0.9, '#33424a', 'glass')
  const y = base + 5.75
  for (const [z, seed] of [[2.3, 61], [1.4, 62], [0.5, 63]] as const) {
    const [p, q] = [k.at([-w + 1, 0, z]), k.at([w - 1, 0, z])]
    row(site, [p[0], y, p[2]], [q[0], y, q[2]], seed, undefined, 0.85)
  }
  k.box(0, 5.75, 3.5, long + 2, 1.05, 0.14, '#5d6266')
  k.box(0, 8.6, 1.2, long + 2, 0.4, 4, '#85878a')
  k.box(0, 9, 0.5, long, 2.7, 0.9, '#33424a', 'glass')
  k.box(0, HIGH.lift - 0.7, 1.3, long + 2, 0.45, 3.2, '#9b9c9a')
  for (let x = -w; x <= w + 0.1; x += 5.5) k.box(x, 1, 2.9, 0.35, HIGH.lift - 1.7, 0.35, '#6c7074')
  // The lower end shows how it is built: floors behind glass, and a dark hollow under the leaning beam.
  k.quad([-w - 0.1, 12.2, -HIGH.deep], [-w - 0.1, 12.2, -2], [-w - 0.1, HIGH.lift + 1.2, -2], [-w - 0.1, HIGH.lift + HIGH.rise - 1.6, -HIGH.deep], '#3b4044')
  for (const up of [2, 5.8, 9]) k.quad([-w - 0.1, up, -13], [-w - 0.1, up, -1], [-w - 0.1, up + 2.5, -1], [-w - 0.1, up + 2.5, -13], '#33424a', 'glass')
  const [front, back]: [number, number][] = [[1, HIGH.top + 0.3], [-HIGH.deep - 5, HIGH.top - 3.3]]
  for (let i = 0; i <= 12; i++) {
    const x = -w + (long * i) / 12
    k.beam([x, front[1], front[0]], [x, back[1], back[0]], 0.45, '#d9dad6')
    k.beam([x, 18, -HIGH.deep - 4], [x, HIGH.top - 2.6, -HIGH.deep * 0.55], 0.4, '#8f9396')
  }
  const [a, b] = [k.at([-w, 0, -12]), k.at([w, 0, -12])]
  return [{ a: new THREE.Vector2(a[0], a[2]), b: new THREE.Vector2(b[0], b[2]), wide: 34, low: base + HIGH.top - 4.7, high: base + HIGH.top + 1.2 }]
}

/** Long arms of red steel that lean out from behind the main stand and carry its roof. */
function mainStand(site: Site) {
  const [x0, z0, x1, z1] = MAIN.line
  const long = Math.hypot(x1 - x0, z1 - z0)
  const [ux, uz] = [(x1 - x0) / long, (z1 - z0) / long]
  const base = Math.min(...along(MAIN.line, MAIN.deep, L).flatMap((s) => [s.near, s.far]).map((p) => site.course.survey(p.x, p.y).y))
  const k = kitAt(site, (x0 + x1) / 2, (z0 + z1) / 2, -uz, ux, site.bright, base)
  for (let i = 0; i <= 10; i++) {
    const x = -long / 2 + (long * i) / 10
    k.beam([x, 4, 0.2], [x, 20.6, -6], 0.42, '#a5242b')
    k.beam([x, 13, -MAIN.deep], [x, 20.4, 2.6], 0.34, '#a5242b')
  }
  k.box(0, 0.4, 0.35, long, 3.6, 0.3, '#d8d6cf')
  for (let i = 0; i < 5; i++) k.box(-long / 2 + (long * (i + 0.5)) / 5, 0.9, 0.6, 12, 2.4, 0.2, i % 2 ? '#c5202c' : '#1d3f86')
}

/** The old pits below La Source, now for endurance races: a narrow row of very different houses along the lane. */
const PITS = { near: 17.6, far: 26.4, tower: 11.95 }
function oldPits(site: Site): Span[] {
  const { course } = site
  const { near: a, far: b } = PITS
  const [mid, deep] = [(a + b) / 2, b - a]
  const step = (9 / course.length) * 100
  const brown = '#7d2f28'
  const bay = (lap: number, draw: (k: Kit) => void) => draw(frame(site, lap).part(mid, 0, 0, Math.PI / 2))
  // In the frame of a bay the front looks at the road, x runs along it and z towards it.
  const garage = (k: Kit) => {
    k.box(0, -1.5, 0, 9, 5.3, deep, '#a7a59d', 'plain')
    k.box(0, 0, deep / 2 + 0.05, 7.6, 3.1, 0.12, '#2a2d31')
    k.box(0, 3.8, 0.6, 9, 0.4, deep + 1.4, '#c3c1ba')
  }
  for (let lap = 9.5; lap < 13.95; lap += step) {
    if (Math.abs(lap - PITS.tower) < step * 1.2) continue
    bay(lap, (k) => {
      garage(k)
      if (lap < 11.7) {
        // Rooms of glass between red steel, each under a pointed roof of its own.
        k.box(0, 4.2, 0, 8.4, 3.7, deep - 0.6, '#4d6470', 'glass')
        for (const x of [-4.4, 4.4]) k.box(x, 0, deep / 2 + 0.3, 0.35, 8.2, 0.4, brown)
        k.box(0, 7.9, 0, 9, 0.35, deep + 0.6, brown)
        k.prism(rect(0, 0, 8.6, deep), 8.2, 2.9, '#5f7683', 'glass', '#5f7683', rect(0, 0, 0.3, 0.3))
      } else {
        // An open terrace with a white tent on it.
        k.box(0, 4.2, deep / 2 + 0.5, 9, 1, 0.1, '#c9ccca')
        k.box(0, 4.2, -deep / 2 + 1.4, 9, 2.6, 2.6, '#2f3338', 'glass')
        pagoda(k.part(0, 4.2, 0.6), 0, 0, 5.8)
      }
    })
  }
  // A house with a pyramid on it, and a long hall under half a barrel.
  bay(8.75, (k) => {
    k.box(0, -1.5, 0, 17, 8.8, deep + 2, '#9fa19e', 'plain')
    k.box(0, 4, deep / 2 + 1.05, 15, 2, 0.1, '#2f3a42', 'glass')
    k.prism(rect(0, 0, 18, deep + 3), 7.3, 4.4, '#8b9094', 'plain', '#8b9094', rect(0, 0, 0.6, 0.6))
  })
  bay(9.2, (k) => {
    k.box(0, -1.5, 0, 30, 5, deep, '#8d8f8c', 'shed')
    const arc = (i: number): [number, number] => [Math.cos((i / 8) * Math.PI) * (deep / 2 + 0.4), 3.5 + Math.sin((i / 8) * Math.PI) * 4.4]
    for (let i = 0; i < 8; i++) {
      const [[z0, y0], [z1, y1]] = [arc(i), arc(i + 1)]
      k.quad([-15, y0, z0], [15, y0, z0], [15, y1, z1], [-15, y1, z1], i % 2 ? '#7f868c' : '#8a9197')
      for (const x of [-15, 15]) k.triangle([x, y0, z0], [x, y1, z1], [x, 3.5, 0], '#6f7478')
    }
  })
  const line = (from: number, to: number, up: number, off: number, seed: number) => {
    const [p, q] = [at(course, from, off), at(course, to, off)]
    people(site, [p.x, p.z, q.x, q.z], up, { rows: 2, full: 0.75, seed })
  }
  line(12.4, 13.9, 4.2, a + 1.2, 5)
  return course.replay.meta.date < '2026' ? tower(site) : newTower(site)
}

/** The race control of 1985, which stood here until late 2025: platforms of glass one above the other on a frame of brown steel. */
function tower(site: Site): Span[] {
  const k = frame(site, PITS.tower).part((PITS.near + PITS.far) / 2 + 0.6, 0, 0, Math.PI / 2)
  const brown = '#83443a'
  k.box(0, -1.5, 0, 14, 11, 11, '#8f8a83', 'plain')
  k.box(0, 0, 5.6, 11, 3.2, 0.12, '#25282b')
  k.box(0, 4.6, 5.6, 13, 3.4, 0.2, '#3a4a54', 'glass')
  k.cylinder(0, 8, 0, 4.4, 18, '#9a9187', 12)
  const eight = (r: number) => Array.from({ length: 8 }, (_, i): [number, number] => [Math.cos(((i + 0.5) / 8) * Math.PI * 2) * r, Math.sin(((i + 0.5) / 8) * Math.PI * 2) * r])
  // Three decks: a slab, a band of glass, and a rail round it.
  for (const [y, r] of [[10.4, 7.4], [15, 7], [20.4, 8]] as const) {
    k.prism(eight(r), y, 0.6, brown)
    k.prism(eight(r - 1.4), y + 0.6, 2.7, '#3b4c56', 'glass')
    for (let i = 0; i < 8; i++) {
      const [p, q] = [eight(r - 0.1)[i], eight(r - 0.1)[(i + 1) % 8]]
      k.beam([p[0], y + 1.7, p[1]], [q[0], y + 1.7, q[1]], 0.12, '#c9cac6')
      k.beam([p[0], y, p[1]], [p[0] * 0.5, y - 2.8, p[1] * 0.5], 0.3, brown)
    }
  }
  k.prism(eight(7.6), 23.7, 0.5, '#8f8a83')
  k.box(0, 24.2, 0, 5, 2.4, 5, '#a49c92')
  for (const [x, z, h] of [[-3, -2, 6], [-1, 2, 4.4], [1.6, -1, 7], [3.4, 2, 5]] as const) k.box(x, 24.2, z, 0.22, h, 0.22, '#d5d6d3')
  return []
}

/** What replaced it in June 2026: five floors for guests, taller and wider, with a bridge from the other side of the road. */
function newTower(site: Site): Span[] {
  const k = frame(site, PITS.tower).part((PITS.near + PITS.far) / 2 + 0.8, 0, 0, Math.PI / 2)
  for (let i = 0; i < 5; i++) {
    const y = i * 5
    k.box(0, y - (i ? 0 : 1.5), 0, 20, 4.4 + (i ? 0 : 1.5), 11, '#43545d', 'glass')
    k.box(0, y + 4.4, 0.7, 21.6, 0.6, 13.6, '#d6d8d6')
  }
  k.box(-8.4, 0, -3, 4.4, 29, 5.4, '#8e9294', 'concrete')
  k.box(2, 25, 6.6, 17, 1.1, 0.1, '#c3cdd0')
  return [crossing(site, PITS.tower - 0.28, { left: 19, right: 18, floor: 6.4, side: 1.5, wide: 3.4, color: '#8d9295', legs: '#8f9294', stairs: true })]
}

/** The house by the stream: white, with slate roofs and dormers. */
function manor(site: Site, b: Block) {
  const { k, w, d } = kitOf(site, b)
  const [white, slate] = ['#e6e3d9', '#3f444b']
  k.box(0, -1.5, 0, w, 8.4, d, white, 'house')
  k.roof(0, 6.8, 0, w + 1.6, 5.8, d + 1.6, slate, w * 0.2)
  for (const x of [-w * 0.28, 0, w * 0.28]) {
    k.box(x, 6.4, d / 2 - 1, 2.4, 3, 2.6, white)
    k.roof(x, 9.4, d / 2 - 1, 3, 1.5, 3, slate)
  }
  for (const x of [-w * 0.36, w * 0.36]) k.box(x, 10, 0, 1, 3.6, 1.4, '#8d6a58')
  return true
}

function house(site: Site, b: Block): boolean {
  // The old pits are drawn with everything else beside the road.
  if (near(b, 115, -205, 30) && b.pts.length > 40) return true
  if (near(b, 242, -44, 8)) return manor(site, b)
  if (near(b, 250, -36, 14)) return shed(site, b, '#55524c', '#6a6761', 4.6, 'office')
  // By La Source: white houses with tiled roofs, one of them the hotel on the bank above the corner.
  if (near(b, -332, -566, 20)) return gabled(site, b, '#ece7dc', '#7a3f35', 7.4, 5.4)
  if (near(b, -294, -466, 16)) return gabled(site, b, '#e9e4d8', '#4a4d52', 6, 4.4)
  if (near(b, 186, -26, 12) || near(b, 176, -34, 8)) return gabled(site, b, '#a3674f', '#6a4238', 4.6, 4.6)
  const { x, y: z } = b.box.getCenter(new THREE.Vector2())
  if (z > 1300 && x < -400) return shed(site, b, '#8d9294', '#767c80', 5.6, 'shed')
  if (z > 1100 && x < -100) return shed(site, b, '#d8d9d5', '#8c9194', Math.min(b.h, 8), 'suite')
  return shed(site, b, '#c9c7bf', '#74787b', Math.min(b.h, 6), 'plain')
}

/** Who watches from the grass and from under the trees, all along the way. */
const HILLS: Hill[] = [
  [21.7, 24.4, L, 16, 48, 1.3], [24.4, 29, L, 16, 34, 0.9], [29, 33.2, L, 16, 30, 0.7],
  [49.2, 52.9, R, 17, 44, 0.75], [52.9, 54.2, R, 38, 62, 1.3], [54.2, 57.6, R, 48.5, 72, 1.4], [57.6, 60.4, R, 44, 58, 0.9],
  [69.8, 73.6, L, 35, 54, 1.1], [84.4, 89, L, 18.5, 33, 0.6], [89, 93.4, L, 18.5, 31, 0.7], [18.9, 20.4, L, 31, 44, 0.9], [42.5, 43.2, R, 18, 27, 0.6], [44.7, 45.6, R, 17, 30, 0.6],
]
const onHill = (lap: number, side: -1 | 1, away: number, more = 0) => HILLS.some(([a, b, s, , far]) => s === side && lap > a - 0.15 && lap < b + 0.15 && away < far + more)

function fans(site: Site) {
  const { course } = site
  const next = random(67)
  const shirts = ['#f07818', '#ea6a10', '#f58a26', '#20242c', '#2a3350', '#f1efe9', '#f1efe9', '#c4161c', '#3f6fa8', '#7f858c', '#1f2126', '#e3c23a']
  hillside(site, HILLS, 71, shirts, undefined, 0.3)
  const scatter = (count: number, apart: number) => {
    const list: Spot[] = []
    for (const [from, to, side, a, b, full] of HILLS) for (let i = 0; i < count * (to - from) * full; i++) {
      const { x, z, dx, dz } = at(course, from + (to - from) * next(), side * (a + (b - a) * next()))
      if (course.survey(x, z).away > a - 3 && site.free(x, z) && !site.gravel?.(x, z) && !list.some((s) => Math.hypot(s.x - x, s.z - z) < apart)) list.push({ x, z, fx: dz * side, fz: -dx * side })
    }
    return list
  }
  picnic(site, scatter(3, 5), 72, shirts)
  shades(site, scatter(3.4, 7), 73, ['#f2f0ea', '#e8b423', '#c9202a', '#ec7a1c', '#1f2126', '#ec7a1c'])
}

/** A white hall for guests beside the main stand, looking at the start. */
const HALL = { x: -146, z: -238, fx: 0.85, fz: -0.53, w: 52, d: 22, h: 9 }

/** Whether a place lies behind the barriers, with room for a walk. */
export function outside(course: Course, x: number, z: number, more = 3) {
  const { away, progress } = course.survey(x, z)
  const p = course.at(progress)
  return away > (wall(progress * 100, (x - p.x) * -p.dz + (z - p.z) * p.dx < 0 ? L : R) ?? 16) + more
}

/** The long white wall between the paddock and the road that falls away beside it. It hides the steps by which the yard comes down. */
function paddockWall(site: Site) {
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  const step = 0.1
  const post = (lap: number): [P3, P3] => {
    const p = at(site.course, lap, 17.5)
    const low = site.level(p.x, p.z)
    return [[p.x, low - 1, p.z], [p.x, low + 1.9 + 1.5 * (1 - THREE.MathUtils.smoothstep(lap, 7.4, 8)), p.z]]
  }
  for (let lap = 6.5; lap < 8.55; lap += step) {
    const [[a, b], [c, d]] = [post(lap), post(lap + step)]
    k.quad(c, a, b, d, '#d9dad7')
    k.quad(a, c, d, b, '#c4c5c1')
  }
  // White tents look over it.
  for (const lap of [7.3, 7.42, 7.54, 7.66, 7.78]) {
    const p = at(site.course, lap, 22.5)
    const t = kitAt(site, p.x, p.z, p.dx, p.dz)
    t.box(0, -1, 0, 7.4, 3.6, 7.4, '#bdbeba')
    pagoda(t.part(0, 2.6, 0), 0, 0, 6.4)
  }
}

/** White halls and tents, lorries and parked cars on every yard, and what stands on the car parks for the fans. */
function yards(site: Site) {
  // The yards lie close round houses that stand askew, so what counts is whether the thing itself has room.
  const room = (x: number, z: number, fx: number, fz: number, long: number) => [-long / 2, 0, long / 2].every((d) => {
    const [px, pz] = [x + fx * d, z + fz * d]
    return (site.clear ?? site.free)(px, pz) && outside(site.course, px, pz)
  })
  const put = (x: number, z: number, fx: number, fz: number, w: number, d: number, h: number, color?: string) => room(x, z, fz, -fx, w) && tent(kitAt(site, x, z, fx, fz), w, d, h, color)
  const hall = kitAt(site, HALL.x, HALL.z, HALL.fx, HALL.fz)
  tent(hall, HALL.w, HALL.d, HALL.h)
  // It looks at the start through a wall of glass, between posts and under a name.
  hall.box(0, 0.5, HALL.d / 2 + 0.06, HALL.w - 3, 3.6, 0.12, '#33434c', 'glass')
  hall.box(0, 4.3, HALL.d / 2 + 0.12, HALL.w - 1, 1, 0.12, '#8c1f24')
  for (const x of [-15, 15]) sign(hall, 'HALVERIC', x, 4.5, HALL.d / 2 + 0.2, 0.62, '#f2f2ee')
  for (let x = -HALL.w / 2 + 1.6; x < HALL.w / 2; x += 5.45) hall.box(x, 0, HALL.d / 2 + 0.2, 0.3, 5.4, 0.2, '#aeb3b5')
  for (const s of [-1, 1]) hall.box(s * (HALL.w / 2 + 0.06), 0.4, 0, 0.12, 3.4, HALL.d - 6, '#3b4a52', 'glass')
  put(-22, -44, 0.9, -0.43, 20, 10, 6)
  for (const [x, z, w, d] of [[46, -190, 26, 16], [66, -160, 30, 14], [34, -232, 24, 14], [120, -120, 22, 12]] as const) put(x, z, 0.72, 0.7, w, d, 6)
  for (let i = 0; i < 9; i++) {
    const [x, z] = [262 + (i % 3) * 17, -350 - Math.floor(i / 3) * 17]
    if (room(x, z, 1, 0, 8)) pagoda(kitAt(site, x, z), 0, 0, 7)
  }
  put(330, -365, 0.1, 1, 44, 16, 7)
  for (const [x, z, fx, fz] of [[330, -262, -0.75, 0.66], [420, -110, -0.8, -0.6]] as const) if (room(x, z, fx, fz, 8)) screenTruck(kitAt(site, x, z, fx, fz))
  parked(site, 250, -610, 0, 150, 200, 0.5, 5)
  parked(site, -348, -396, 1, 120, 40, 0.5, 9)
  parked(site, 200, 200, -0.2, 60, 150, 0.4, 11)
  parked(site, -640, 1470, -0.75, 110, 50, 0.45, 13)
  const next = random(31)
  // The yard behind the old pits: lorries side by side, tents and vans between them, and a second row further in.
  for (let lap = 9.4; lap < 13.8; lap += 0.075) for (const [off, share] of [[37, 0.62], [58, 0.42]] as const) {
    const s = at(site.course, lap, off)
    if (next() > share || !room(s.x, s.z, s.dz, -s.dx, 16) || site.course.survey(s.x, s.z).away < off - 3) continue
    const k = kitAt(site, s.x, s.z, -s.dz, s.dx)
    if (next() < 0.16) pagoda(k, 0, 0, 5)
    else {
      k.box(0, 1, 0, 2.6, 3, 12, ['#e9eae8', '#1f2328', '#c5202c', '#dfe1e0', '#2a3a5c', '#33383d', '#d98a22'][Math.floor(next() * 7)])
      k.box(0, 0.4, 7.3, 2.5, 2.7, 2.2, next() < 0.5 ? '#dadcdc' : '#2b2f34')
    }
  }
  // Lorries nose to tail between the woods and the start.
  for (let i = 0; i < 16; i++) {
    const [x, z] = [-196 + i * 7.4, -216 + i * 12.2]
    if (!room(x, z, 0.85, -0.52, 14) || site.course.survey(x, z).away < 44) continue
    const k = kitAt(site, x, z, 0.85, -0.52)
    k.box(0, 1, 0, 2.6, 3, 11, ['#e4e5e3', '#c5202c', '#e9b92c', '#2a3a5c', '#d9dbd9'][Math.floor(next() * 5)])
    k.box(0, 0.4, 6.9, 2.5, 2.8, 2.2, '#dadcdc')
  }
}

/** Scattered villages of grey stone and white walls under slate, on the farmland to the north-west and the south-east. */
const VILLAGES = [[-880, -1330, 300, 6], [-1250, -760, 260, 4], [1000, 1700, 300, 6], [1500, 1480, 260, 5], [1750, -1330, 240, 4], [-60, 2350, 260, 4], [-2250, -100, 220, 4]] as const

function build(site: Site): Span[] {
  const { course } = site
  const year = course.replay.meta.date
  lay(site, RIBBONS)
  // Above the climb the left was painted green, with a sponsor's name, and blue once that name had gone in 2025.
  lay(site, [ribbon(L, [DARK, year < '2025' ? GREEN : BLUE, year < '2025' ? GREEN : BLUE, DARK], [17.7, 24, 26], [18.2, 12, 25], [18.7, 8, 22], [19.4, 6.8, 18], [20.2, 6.4, 13], [20.8, 6, 8])])
  for (const [lap, off] of [[18.72, -16], [19.5, -13]] as const) {
    const p = at(course, lap, off)
    groundName(site, 'TORMELUND', p.x, p.z, 5.4, THREE.MathUtils.radToDeg(Math.atan2(p.dx, -p.dz)) - 78, '#f2f3f4', 0.95)
  }
  groundName(site, 'SPA', -246, -462, 6.4, 140, '#d9d9d5', 1.3, 1.5)
  // The tarmac inside the second corner of Les Combes is painted blue from the kerb to a straight edge, worn by tyres, with two drains across it.
  const lens = (t: number): [lap: number, far: number] => [35.42 + t * 1.25, 8 + 13 * Math.sin(t * Math.PI) ** 0.8]
  const curve = (f: number, from = 0, to = 1) => Array.from({ length: 13 }, (_, i) => {
    const [lap, far] = lens(from + ((to - from) * i) / 12)
    const p = at(course, lap, -(7.2 + (far - 7.2) * f))
    return [p.x, p.z]
  }).flat()
  site.marks?.push({ color: '#2a6f9b', soft: false, band: band(L, ...Array.from({ length: 11 }, (_, i) => {
    const [lap, far] = lens(i / 10)
    return [lap, 7.2, far] as const
  })) })
  const stroke = (color: string, wide: number, path: number[]) => site.marks?.push({ color, wide, soft: false, path })
  for (const [f, from, to, wide] of [[0.14, 0.05, 0.62, 0.5], [0.22, 0.02, 0.7, 0.3], [0.4, 0.1, 0.55, 0.35], [0.47, 0.12, 0.5, 0.3], [0.72, 0.4, 0.9, 0.3]] as const) stroke('#285f83', wide, curve(f, from, to))
  stroke('#d5d8d8', 0.3, curve(1))
  for (const t of [0.36, 0.64]) {
    const [lap, far] = lens(t)
    const [p, q] = [at(course, lap, -7.4), at(course, lap, -far + 0.4)]
    stroke('#5b5f62', 0.45, [p.x, p.z, q.x, q.z])
  }
  // The road out of the old pits, between white lines.
  for (const [wide, color] of [[7.4, WHITE], [6.9, ROAD]] as const) site.marks?.push({ color, soft: false, band: band(R, ...BYROAD.map(([lap, off]) => [lap, off - wide / 2, off + wide / 2] as const)) })

  const spans = [...highStand(site), ...oldPits(site)]
  mainStand(site)
  // A tall lattice mast with lamps stands past the end of the pits, on the side of the bus stop.
  const mast = frame(site, MAST.lap).part(MAST.off, 0, 0)
  lattice(mast, 0, 0, 0.7, 0.55, 0, 30, '#b9bebf', 0.16, 14)
  mast.box(0, 30, 0, 2.6, 0.9, 0.5, '#4b5054')
  // Below La Source a long white wall closes off the paddock.
  paddockWall(site)
  for (const [lap, text, color, ink] of [[1.9, 'HALVERIC', '#b51f2b', '#ffffff'], [3.7, 'HALVERIC', '#b51f2b', '#ffffff'], [10.2, 'QUILLMOOR', '#7a1f45', '#ffffff'], [13.55, 'QUILLMOOR', '#7a1f45', '#ffffff'], [31.4, 'TORMELUND', '#123a7c', '#ffffff'], [93.2, 'BARNAQUAY', '#0a5fc4', '#ffffff']] as const) spans.push(gantry(site, lap, text, color, ink))
  // Screens that the crowds on the slopes look at.
  for (const [lap, off, to, side] of [[22.9, 24, 23.4, -40], [55.6, -30, 55.2, 60], [71.6, 34, 71.8, -40], [90.6, 40, 90.4, -30]] as const) {
    const [s, q] = [at(course, lap, off), at(course, to, side)]
    const long = Math.hypot(q.x - s.x, q.z - s.z)
    if (site.free(s.x, s.z)) screenTruck(kitAt(site, s.x, s.z, (q.x - s.x) / long, (q.z - s.z) / long))
  }
  fans(site)
  yards(site)
  // Belgian, Dutch and other flags along the top of the stands.
  const top = (line: readonly number[], back: number): Pair[] => along(line, back, L, 16).map((s): Pair => [s.far.x, s.far.y])
  flags(site, top(HOLLOW, 23), 12, 6, ['#1f1f22', '#e9b92c', '#c9202a'])
  flags(site, top(CONCRETE, 19), 5, 6, ['#1f1f22', '#e9b92c', '#c9202a', '#ec7a1c'])
  villages(site, VILLAGES, random(97), ['#dcd8cc', '#b9b2a4', '#e8e5dc', '#a59c8c', '#cfc8b8'], ['#4a4f55', '#3f444a', '#5b5f63', '#6b4a40'])
  return spans
}

const solids = (course: Course): Block[] => {
  const strip = (a: number, b: number, near: number, far: number, h: number) => block(course, [[a, near], [b, near], [b, far], [a, far]].map(([lap, off]) => at(course, lap, off)).map((p) => new THREE.Vector2(p.x, p.z)), h)
  const { x, z, fx, fz, w, d } = HALL
  const hall = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => new THREE.Vector2(x + (fz * i * w) / 2 + (fx * j * d) / 2, z - (fx * i * w) / 2 + (fz * j * d) / 2))
  return [block(course, hall, HALL.h + 1), strip(PITS.tower - 0.16, PITS.tower + 0.16, PITS.near - 1, PITS.far + 2, 31), strip(8.6, 9.45, PITS.near - 1, PITS.far + 1, 12), strip(MAST.lap - 0.02, MAST.lap + 0.02, MAST.off - 1.4, MAST.off + 1.4, 31)]
}

/**
 * Where forest stands, from the satellite picture: one bit for every 25 metres round the circuit and for every
 * hundred beyond it, from the north-west corner. The second list says where it is dark, which is spruce.
 */
const [WEST, NORTH, CELL, WIDE] = [-900, -1000, 25, 88]
const FOREST = '0001f87fe1ffffffffffff 0003f8ff81ffffffffffff 0007ffff00ffffffffffff 0007fffc00ffffffffffff 0007fffc00ffffffffffff 0007dffc007fffffffffff 0006fffc00ffffebffffff 00001fff01f07fe9ffffff 00001ff801bfbfe1ffffff 000007fe003fd9e0ffffff 0001c1ff809fe1c0ffffff 0000e07fc1fff1e0ffffff 01083e1f07ff90e1ffffff 00001f8c07ff00e0ffffff 00040fc003fc02e0ffffff 000418e001fc03f03fffff 00000f3000f803780fffff 0000043000f802780fffff 0000c00000f802381ffc87 0001c600007802301ffc38 0003c000003802101ffcbc 000fe000003800001fbe3c 0007f000001800003e1e3c 0003f800000c00003e3c3c 0001fc00000400003f9ff8 00007c00000000007f8fff 00027e00001000007fe7ff 0007ff00000800fe3fffff 0007ff00000000ff9fffff 0003ff00000001fbdfffff 003fff80000000f1dfffff 003fffc0000000c01ffffe 003fffc0000004000ffffe 003fffc0000008000fffff 083fffc0000018401fffff 1ff7fff0000030f83fffff 1ff1fff8000000f87fffff 1ff00ff8000001f87fffff 1ff40ffc000001e6ffffff 1ff4fffc000001e7f7afff 1ffffffe000101cff207ff 3fffffff8003800ffe0fff 7fffffffc000800ffffffe 3fffffffc000800fffc03e 3fffffffc07180e7ffc000 ffffffffc0f980e7ff0000 fffdffffe0fbc0f3fe0000 fffeffffe0f3e0f3f8000f ffff7fffe0f1f0f9fe001f ffffbffff0e1f07cfe03ff ffffdffff1e1f87c7fc7ff fffffffff1e1fc1e7fefff fffffffff0e0fe3f3fffe7 fffffffff860ff1f3fffe7 ffdffffff860ffdf3fffff ffeffffff820ffefbfffff ffeffffffc38bfff9fffff ffeffefffc1c9ff79fffff 1ff7fefffe0e1ff39fffff 7ff7fffffe0e5ff1dfffff 51f3dffffe04fff1dfffff 19fdffffff00fff0cfffff 1ffdffffff00fff8efffff 0fffffffff00fff8e7ff7f cfbfffffff01fff873ffff c73fffffff0dfffc7cffff c07fffffff0dfffc7e7dff 00ffffffff0dfffc3f3dff 08fdfffffe0deffc3f9fff 04fffffffe1d8ffc1fcfff 06ffffbffc1d0ffc1fcfff 017fff1ffc3803fe1fcfdf 017ff40ff83000ff0fcfcf c1fff80ff870003f8fcf8f c7fff807c0e0003f8fcf8f 87ffff9f00c0183f8fcf8f 81fffffe01801c3fcfcfff 03fffff807801c3fcfcfff 07ffffe01f000e3fc7cffe 0fffffc03e00061fe7c3fc 5fff9f807c00073fe7c3f0 ffff3f00f0001f3fe3cbe0 fffc1c00e4046f3fe3cfe0 fffc1801ce082f1ff3cfe0 6ffc00019e1bff1ff1cf80 01fe10027c1fff1ff1df00 01fe0000fc1fff9fe1de00 03fe2000f83fff8fc1dc00 3ffe4001303fff0f80c800 3fff0060003fff0780c000 3fff0000007ff707c0c000 3ffe0000007ffb87c1c000 7ffe0000007fff83e38000 fffc0000f0ffff83e30000 fff80000fdffff81e00000 fff00001ffffef81c00000 ffe00000fffffe00000000 ffc00000fffffe00000000 ff80e000fffff800000000 ff03f001fffff830010000 fe0478009ffff860018000 fe0478009f8ff800018000 f80ff0039e07f80000c000 f01ff0070007f801a0c000 f03fe0040007f801e04000 e03fe000000ff000f04000 c07fe008000ff800f80000 807ff000000ff001ff0000 01fff800000fc001ff0000 03fff80000038001ff0000 03fff00400038001800000 03fff00c00020007800200 47fff00e00000007800100 fffff01e0000000f000080 fffef83c0000000f000080 fffff8f80000000f000000 fffffff80000000f000000 fffffff000000006000000 fffffde000000002000000 ffffff0000000002000000'.split(' ')
const SPRUCE = '0001f07fc0ffff37fffe3e 0001f8ff80ffff67fffe3e 0003fffe00ffff6fffffff 0007fff800ffffffffffff 0007fff8007ffeffffffff 00068ffc007ffeefffffff 0002fdfc00ffffe1ffffff 0000000201c03fc1ffffff 000007f8001f1dc0ffffff 000007fc003fc9c0fffffb 0000c0ff000fe1c0fffffb 0000607f0007f0c0fdffff 00001e1e003380e0fdffff 00001f0000f100c0fffffe 0000080000f800e07fffff 0000080000f802603dfffe 00000e000078027807fffe 0000002000f8003807fc1e 00000000007800300ffc06 000080000078023017fc00 0003c0000038000017fc00 000fe00000380000178c00 0007e000001000001e0c00 0003f000000000003e3c00 0001f800000000003f0c00 00007800000000003f0010 00003c00000000003f07f8 00003e00000000001ffff8 00001e00000000379ffff8 00003c0000000073dffff9 00383e00000000e0cffffc 00183e00000000000ffffc 00383e00000000000ffffe 00381e40000000000efffe 08001ec0000000001fffff 1fc01fe0000000401fffff 1fc01fe0000000f83fffff 1fe00fe0000001f07fffef 1fe00fd8000001c067ffcf 1fe01ff800000187e001cf 1f0cfffc00000007f001cf 3e1dfbf980000007fa09ef 7e7ffbffc0000007ff8bee 3fffffff80000007ffc00c 3fffffffc04000c7ff8000 fffdffffc0f900e3ff0000 fff8fdffc0f380e3fc0000 fffa7cffe0f3c063c00000 fffe3effe0e1e071800008 ffff1effe0e1f0787e008f ffff9e7fe0e1f8387f03ff ffcfcf7fe0e0f8107fe7ff ffdfe7fff0e0fc1e3fffe3 ffdff7fff060ff0e3fffe6 ff9f03fff800ff8f3ffbf3 ff8609777800ffef1ffff8 fe4264177808bbe71fffff 1c03fc77fc0c1ff31fffe7 0003f8fffe0e0ff31fffff 0001fcfffe061fe18fffff 00018ffffe007fe08fffff 00001ffffe00fff0cfffff 0000ffffff00fff8cfff7f 0000efffff00fbf867ff7f 00025fffff01fbf871ff3f c0003ffffe01fff878feff 80003ffffe0cfffc3e70ff 00003ffffe05fffc3f01ff 0000fffffe0deffc1f81ff 0001fffffe0d8ffc1f83ff 0003ff9ffc1803f81f0fe7 00033e0ffc3803fe088fcf 000e100ff830007f07cf8f 000b7807f060003f0fc78c 800bf8078040003f8fc30c 8061fc070080083f8bc18f 00e3ff8201801c3fc9c3ff 01e3ff8003000c3fc1cfff 03e7ff800e000e1fc1c7fe 07ffff801800061fc3c1fc 0fff1f007800061fe3c2f0 3fff1e007000071fe3cae0 7ffc1c00e0002f1fe3cfe0 7ff80800cc002f1fe1cfc0 2fb800009803ff1ff1cf80 01fc0000381fff1ff1cf00 01fe0000781fff0fe0de00 03fc0000e007ff0f80dc00 07fe00000027ff0f80c000 0ffe00000037ff0780c000 1fff0000003fe307c0c000 3ffe0000001ffb03c08000 7ffc0000001fff03c18000 fffc0000003fff03c00000 fff8000080fe1f81c00000 fff00000e3ffae00800000 ffe000007ffffe00000000 ffc000007fffe400000000 ff8060007fffe000000000 ff0070003fffd800000000 fe0078009feff800018000 fc0010009f87f800008000 f00c60038e07f800008000 e01ce0070007f80000c000 e03de0040007f001e04000 c03fc000000ff000e00000 c03fc000000ff000e80000 007ff000000ff001fc0000 00f7f000000fc001fd0000 01fff00000038001fe0000 03fff00400030001800000 03f7f00400000007800000 47f7f00600000007800000 fff9f0000000000f000000 7ffc60000000000f000000 fffe00380000000f000000 ffffe1f800000007000000 fffffdf000000006000000 fffffdc000000002000000 fffff60000000002000000'.split(' ')
const BEYOND = '13f000000000ffd f3f000000002fdf fb80000000027ff c7c1000000061ff c000800060011ff 8b8002000803dff fff004000003efe ff7c06000043fff fffc00000e47f7f fef800002bcffbf fee0000073feff3 ff800003d1fe093 ff800007f1bf10f ffa0011ff7ffbcf f9800167ffffff3 f80003c7ffffff5 f00000e7dffbff7 ec0000a65fffff7 700000044f9fff7 f00001040f8eff7 102001001b9fdff 002703807f9fcf7 003e07800ffddf3 007e0dc05ffffe2 007c0fe03bfce20 11781fe4382fc18 0873fff558df818 3dfffff5bfe0008 7cfffff1ffd0600 fdffeff9dff07c0 d3ff6ff9dff0fe0 ffffc7fbcbe0ff8 ffefc7346fc05c8 fcc067e02f80018 fe630f90bf001f8 fe7f0c1bb600038 e67b0e03a40003a c5cf7e07b00003b d7fffc1f800003f fffff91f000007f ffbff3031000077 ffffe7031800035 dffbcf00200000d 8fffdfc02000007 cff9ff00000061f cffb6e0000002fe fffd640002000be f7fc7c000000078 c7f73e0000000f0 c3de7e000000000 01ffff000000000 01ffbe000000200 006f8c000000400 003fc6000000400 0c1fc4000001800 0c07c8000005820 8e0748000023800 ce0500000033001 fe011000003b000 fe000000007b800'.split(' ')
const cells = (rows: readonly string[]) => rows.map((row) => BigInt(`0x${row}`))
const has = (rows: readonly bigint[], i: number, j: number) => !!((rows[j] >> BigInt(WIDE - 1 - i)) & 1n)

function trees(course: Course): Planted[] {
  const next = random(53)
  const [wood, dark] = [cells(FOREST), cells(SPRUCE)]
  const out: Planted[] = []
  for (let j = 0; j < FOREST.length; j++) for (let i = 0; i < WIDE; i++) {
    if (!has(wood, i, j)) continue
    const s = course.survey(WEST + (i + 0.5) * CELL, NORTH + (j + 0.5) * CELL)
    // The map plants the edges near the road closely already. Behind them the crowns have to run together.
    const count = s.away < 90 ? 4 : s.away < 260 ? 5 : s.away < 420 ? 3 : 2
    const spruce = has(dark, i, j)
    for (let k = 0; k < count; k++) {
      const [x, z] = [WEST + (i + next()) * CELL, NORTH + (j + next()) * CELL]
      const kind = next() < (spruce ? 0.9 : 0.35) ? 'conifer' : 'broadleaf'
      const size = (kind === 'conifer' ? 1.15 : 1.05) + next() * 0.45 + Math.min(0.75, s.away / 800)
      if (s.away < 90) {
        const here = course.survey(x, z)
        const p = course.at(here.progress)
        const side = (x - p.x) * -p.dz + (z - p.z) * p.dx < 0 ? L : R
        if (here.away < 17 || onHill(here.progress * 100, side, here.away, -4)) continue
      }
      out.push(kind === 'conifer' ? [x, z, size, kind, '#a3b8a9'] : [x, z, size, kind])
    }
  }
  return [...out, ...woods(course, BEYOND, -2799, -2438, 5, [['conifer', 0.7], ['broadleaf', 0.3]], 91, 900), ...planting(course, [
    // The belt between the two pits, and rows by the car parks.
    [6, 0.85, 'broadleaf', 58, -118, 72, -70, 92, -20], [7, 0.8, 'broadleaf', 70, -128, 86, -76, 104, -30], [8, 0.8, 'broadleaf', -258, -334, -196, -224, -128, -96],
    [7, 0.7, 'broadleaf', 268, -26, 300, 6, 330, 40], [7, 1.1, 'conifer', 306, -8, 330, 22, 352, 60],
  ], [
    [276, 34, 24, 26, 1.1, 'conifer'], [330, 60, 26, 24, 1, 'broadleaf'], [590, 1530, 34, 40, 0.8, 'broadleaf'], [545, 1548, 18, 16, 0.75, 'broadleaf'], [-60, -540, 80, 12, 0.6, 'broadleaf'],
  ], 37, 24)]
}

/** The banks where the crowds stand along the long straight and round Pouhon, which the map leaves out. */
const ease = THREE.MathUtils.smoothstep
const dunes = (x: number, z: number, away: number) => {
  if (away < 13 || away > 190) return 0
  if (z > 300 && z < 1090 && x > 540) {
    const east = (x - 545) * (1090 - 310) - (z - 310) * (818 - 545)
    return east > 0 ? 4.2 * ease(away, 13, 36) * (1 - ease(away, 70, 150)) * ease(z, 320, 400) * (1 - ease(z, 1000, 1080)) : 0
  }
  if (z < 700 || z > 900 || x < 190 || x > 580) return 0
  return 8.5 * ease(away, 43, 72) * (1 - ease(away, 100, 190)) * ease(x, 190, 260) * (1 - ease(z, 840, 900))
}

/**
 * The floors over the garages: grey sheet metal, with a glazed floor full of guests and above it a terrace under one
 * low white roof from end to end. Towards the bus stop the top floor reaches out over the lane, beside a narrow red
 * tower and a plain block with guests on its roof.
 */
function pits({ layout, shell, glass, rail, sweep, guests }: PitTools) {
  const { front: face, back, from, to } = layout
  const [grey, ribbed, dark, pale, pane, white] = ['#74787b', '#82878a', '#6d7174', '#c9cac6', '#3b454c', '#e4e6e6']
  const spot = (u: number, out: number, up: number) => frameAt(layout, u, out, up)
  const eave = face - 2
  const [one, two] = [FLOOR + 0.5, FLOOR + 4.7]
  const slab = (a: number, b: number, up: number, near: number, far = back, thick = 0.5) => sweep(shell, layout, a, b, [
    [[near, up - thick], [far, up - thick], '#8d9093'], [[near, up], [near, up - thick], pale], [[far, up], [near, up], '#9b9a95'], [[far, up - thick], [far, up], pale],
  ], 6)
  // The block, the tower, and the floor that reaches out end here, counted from the bus stop.
  const [block, tower, bay] = [from + 24, from + 31, from + 58]
  const reach = face - 3.8
  slab(from, to, one, eave)
  slab(from, tower, two, eave - 0.6)
  slab(tower, bay, two, reach - 0.2)
  slab(bay, to, two, eave - 0.6)
  for (const plot of layout.plots) shell.in(spot(plot.at - plot.width / 2, face - 0.3, 0)).box([0, FLOOR / 2, 0], [0.9, FLOOR, 0.7], '#6b6f72')
  // Boards hang over the garages in orange and red, and glass stands behind the balcony.
  const n = Math.round((to - from) / 12)
  for (let i = 0; i < n; i++) sweep(shell, layout, from + i * 12 + 1, from + i * 12 + 11, [[[eave - 0.08, one + 0.05], [eave - 0.08, one - 0.9], i % 3 === 2 ? '#c5202c' : '#e08a1e']], 6)
  sweep(glass, layout, from, to, [[[face + 1.4, two - 0.5], [face + 1.4, one], pane], [[back, one], [back, two - 0.5], pane]], 6)
  sweep(shell, layout, from, to, [[[back, -1.5], [back, one], grey]], 6)
  // Ribbed metal hangs under the terrace, with a thin pale canopy along its foot.
  for (const y of [0.5, 0.95, 1.4]) sweep(shell, layout, bay, to, [[[eave - 0.5, two - y], [eave - 0.5, two - y - 0.45], y === 0.95 ? '#767b7e' : ribbed]], 6)
  for (let u = bay + 1; u + 11 < to; u += 13) sweep(shell, layout, u, u + 11, [[[eave + 0.4, two - 1.8], [eave - 1.5, two - 2.1], '#d3d6d6'], [[eave - 1.5, two - 2.16], [eave + 0.4, two - 1.86], '#a9adae']], 6)
  sweep(rail, layout, from, to, [[[eave + 0.1, one + 1.1], [eave + 0.1, one], '#b9c4c6']], 6)
  sweep(rail, layout, bay, to, [[[eave - 0.5, two + 1.1], [eave - 0.5, two], '#b9c4c6']], 6)
  sweep(rail, layout, tower, bay, [[[reach, two + 1.1], [reach, two], '#b9c4c6']], 6)
  for (let u = from; u <= to; u += 6) shell.in(spot(u, face + 1.2, one)).box([0, 1.9, 0], [0.5, 3.8, 0.5], u % 24 < 6 ? '#a3262c' : grey)
  shell.in(new THREE.Matrix4())
  glass.in(new THREE.Matrix4())
  const p = (u: number, out: number, up: number): P3 => {
    const q = layout.at(u, out)
    return [q.x, q.y + up, q.z]
  }
  const both = (kit: typeof shell, four: [P3, P3, P3, P3], color: string) => kit.patch(four, color).patch([...four].reverse() as [P3, P3, P3, P3], color)
  // The floor that reaches out: closed metal round a band of windows, and a yellow board along its foot.
  sweep(shell, layout, tower, bay, [
    [[reach, two - 0.5], [reach, two - 1.9], ribbed], [[reach, one + 0.7], [reach, one + 0.1], dark], [[reach - 0.06, one + 0.1], [reach - 0.06, one - 0.8], '#e7a81f'],
    [[reach, one - 0.8], [eave, one - 0.8], '#5c6063'],
  ], 6)
  sweep(glass, layout, tower, bay, [[[reach, two - 1.9], [reach, one + 0.7], pane]], 6)
  for (const u of [tower, bay]) both(shell, [p(u, reach, one - 0.8), p(u, face + 1.4, one - 0.8), p(u, face + 1.4, two), p(u, reach, two)], dark)
  both(glass, [p(bay + 0.08, reach + 0.6, one + 0.7), p(bay + 0.08, reach + 2.2, one + 0.7), p(bay + 0.08, reach + 2.2, two - 1.9), p(bay + 0.08, reach + 0.6, two - 1.9)], pane)
  // Guests stand along the balcony, two deep on the terrace, and on the roof of the block.
  const [low, high] = [two + 3.3, two + 5.6]
  const roof = two + 3.2
  for (const [a, b, out, up, full] of [[bay + 1, to - 2, eave + 0.6, one, 0.7], [bay + 1, to - 1, eave + 0.1, two, 0.9], [bay + 1, to - 1, eave + 1.3, two, 0.8], [tower + 1, bay - 1, reach + 0.6, two, 0.9], [tower + 1, bay - 1, reach + 1.8, two, 0.75], [from + 1, block - 1, face, roof, 0.8]] as const) {
    const pieces = Math.round((b - a) / 5)
    for (let i = 0; i < pieces; i++) {
      const [u, v] = [i, i + 1].map((j) => a + ((b - a) * j) / pieces)
      addRow(guests, p(u, out, up), p(v, out, up), p(v, out, up + 1.72), p(u, out, up + 1.72), u - a, v - u, Math.round(out * 40 + up * 7), { full })
    }
  }
  // One white roof with its ridge along the middle, laid in long lengths that sit a hand's breadth higher one after the other.
  const ridge = (face + back) / 2
  const lengths = Math.round((to - bay) / 46)
  const parts = [[tower, bay, reach - 0.5], ...Array.from({ length: lengths }, (_, i) => [bay + ((to - bay) * i) / lengths, bay + ((to - bay) * (i + 1)) / lengths, eave - 1])]
  parts.forEach(([a, b, out], i) => {
    const more = (i % 2) * 0.25
    sweep(shell, layout, a, b, [
      [[ridge, high + more], [out, low + more], white], [[back + 0.5, low + more], [ridge, high + more], '#dadddd'],
      [[out, low + more], [out, low + more - 0.35], '#c6caca'], [[back + 0.5, low + more - 0.35], [back + 0.5, low + more], '#c6caca'],
      [[out, low + more - 0.35], [back + 0.5, low + more - 0.35], '#9ba0a2'],
    ], 6)
    for (const u of [a, b]) both(shell, [p(u, out, low - 0.35), p(u, back + 0.5, low - 0.35), p(u, ridge, high + more), p(u, out, low + more)], '#d2d6d6')
    // Long dark vents lie on the slope towards the road.
    for (let u = a + 10; u + 6 < b; u += 17) {
      const f = 0.3
      shell.in(spot(u + 3, ridge + (out - ridge) * f, high + more + (low - high) * f)).box([0, 0.2, 0], [6.4, 0.7, 1.1], '#8b9093')
    }
    shell.in(new THREE.Matrix4())
  })
  // White posts stand in front of dark glass at the back of the terrace.
  sweep(glass, layout, tower, to, [[[face + 2.6, low - 0.3], [face + 2.6, two], pane], [[back - 0.3, two], [back - 0.3, low - 0.3], pane]], 6)
  for (let u = tower + 1.5; u < to; u += 3) shell.in(spot(u, face + 1.6, two)).box([0, 1.5, 0], [0.34, 3, 0.2], '#dcdfdf')
  // Three flags on the ridge, as in the pictures: the country's own, and plain ones beside it.
  const tricolour = ['#17181a', '#f0c21c', '#d4232f']
  ;[bay + 8, bay + 30, bay + 37].forEach((u, i) => {
    const pole = shell.in(spot(u, ridge, high))
    pole.box([0, 2.1, 0], [0.09, 4.4, 0.09], '#c9cccd')
    for (let j = 0; j < 3; j++) pole.box([0.42 + j * 0.72, 3.4, 0.05 * j], [0.72, 1.5, 0.05], ['#f0c21c', tricolour[j], '#eceeee'][i])
  })
  shell.in(new THREE.Matrix4())
  // The plain block with offices, and the red tower beside it.
  const cube = (a: number, b: number, near: number, base: number, top: number, color: string, bands: number) => {
    sweep(shell, layout, a, b, [[[near, top], [near, base], color], [[back - 0.1, top], [near, top], '#8f938f'], [[back - 0.1, base], [back - 0.1, top], color]], 6)
    for (const u of [a, b]) both(shell, [p(u, near, base), p(u, back - 0.1, base), p(u, back - 0.1, top), p(u, near, top)], color)
    for (let i = 0; i < bands; i++) {
      const y = base + 1 + ((top - base) / bands) * i
      sweep(glass, layout, a + 1.4, b - 1.4, [[[near - 0.06, y + 1.5], [near - 0.06, y], pane], [[back, y], [back, y + 1.5], pane]], 6)
      for (const [u, s] of [[a, -0.07], [b, 0.07]] as const) both(glass, [p(u + s, near + 2, y), p(u + s, back - 2, y), p(u + s, back - 2, y + 1.5), p(u + s, near + 2, y + 1.5)], pane)
    }
  }
  cube(from, block, face - 0.6, two, roof, dark, 1)
  sweep(rail, layout, from, block, [[[face - 0.5, roof + 1.1], [face - 0.5, roof], '#b9c4c6']], 6)
  sweep(shell, layout, from + 2, block, [[[back - 1, roof + 3.2], [ridge - 2, roof + 3.2], '#c9cccc'], [[ridge - 2, roof + 3.2], [ridge - 2, roof + 2.9], pale], [[ridge - 2, roof + 2.9], [back - 1, roof + 2.9], '#8d9294']], 6)
  for (const u of [from + 3, from + 13, block - 1]) for (const out of [ridge - 1, back - 2]) shell.in(spot(u, out, roof)).box([0, 1.5, 0], [0.25, 3, 0.25], '#7b8083')
  shell.in(new THREE.Matrix4())
  cube(block, tower, face - 2.8, one - 0.9, low + 0.5, '#b3212c', 0)
  for (const u of [from, to]) both(shell, [p(u, face + 1.4, -1.5), p(u, back, -1.5), p(u, back, two), p(u, face + 1.4, two)], grey)
  both(shell, [p(to, face + 2.6, two), p(to, back - 0.3, two), p(to, back - 0.3, low - 0.3), p(to, face + 2.6, low - 0.3)], grey)
}

/** Boards: wine red down the hill, red over the start, yellow at Les Combes, and blocks of tyres in red and yellow outside the corners. */
const TYRES: Record<-1 | 1, readonly (readonly [number, number])[]> = { [-1]: [[6.6, 8.6], [15.2, 19.4], [34.4, 36.8], [43, 45.4], [64, 65.4], [70.6, 76]], [1]: [[19, 21.6], [35.2, 36.8], [47, 48.4], [54.2, 60], [66.2, 67.6], [84.4, 91]] }
const board = (lap: number, side: -1 | 1): number | 'tyres' | null | undefined => {
  if (TYRES[side].some(([a, b]) => lap > a && lap < b)) return 'tyres'
  if (lap > 98.6 || lap < 3.6) return AD.red
  if (lap < 6.6) return side < 0 ? AD.yellow : undefined
  if (lap < 14.4) return side > 0 ? AD.maroon : null
  if (lap > 32.8 && lap < 41) return AD.yellow
  if (lap > 45.6 && lap < 47) return AD.green
  if (lap > 93.6 && lap < 97.6) return AD.yellow
  return lap > 21 && lap < 32 ? null : undefined
}

/** Wooded ridges one behind the other, none of them much higher than the next, with farms on their backs. */
const RANGES: Range[] = [[3000, 10, 130, '#22392a', '#64813c', 0.5], [4000, 60, 230, '#2f4b44', '#6d8a58', 0.5]]

export const SPA: Own = {
  mountains: { list: RANGES, share: (bearing) => 0.72 + 0.28 * Math.sin(((bearing - 60) * Math.PI) / 180) },
  gravel: GRAVEL, tarmac: [...TARMAC, ...BEDS], paint: PAINT, bare: [...TARMAC, ...BEDS], stands, solids, house, build, trees, dunes, wall, board, pits,
  fenced: (lap, side) => (side < 0 ? lap < 34 || (lap > 42 && lap < 50.5) || (lap > 83 && lap < 97) || (lap > 69 && lap < 75) : (lap > 14 && lap < 22) || (lap > 48 && lap < 61)),
  cover: ['#c4262b', '#e3b021'],
}
