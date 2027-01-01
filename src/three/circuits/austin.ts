import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import type { Slice } from '../env-stands'
import { AD } from '../env-textures'
import { type P3, rect } from '../landmark-kit'
import { inside } from '../mesh'
import { random } from '../textures'
import { clinic, garageHall, pits, plain, show, showSolids, standBack } from './austin-halls'
import { belts, horizon } from './austin-far'
import { AUSTIN_LAND } from './austin-land'
import { areasOf, treesOf } from './land'
import type { Band, Grandstand, Own, Paint, Planted, Row, Site } from './own'
import { at, band, beside, frame, front, grandstand, type Hill, hillside, kitAt, L, lane, mark, marquee, type Pair, patches, planting, R, type Ribbon, ribbon, ring, write } from './parts'
import { hall, parked, reach, screen, sheet, solid, suite } from './pieces'
import type { Tier } from './terrace'

/**
 * Austin in race week. A satellite picture, straightened onto the map, and pictures from the air give the places.
 * Heights and shapes come from photographs taken from the ground.
 */

const [RED, NAVY, WHITE, GREEN] = ['#c4232f', '#1d2a5c', '#eceeee', '#1c6b4a']
const [TAR, FRESH, SCREE, EARTH] = ['#706e6b', '#454547', '#bda684', '#a98a5e']
const [LAWN, PALE, SKY] = ['#5c6b34', '#e4e6e6', '#2a8fdd']

type Reach = readonly (readonly [lap: number, off: number])[]

/** Where the barriers stand, in metres from the middle of the road. The map only knows the road. */
const WALLS: readonly [side: -1 | 1, rows: Reach][] = [
  [L, [[8.2, 20], [10.3, 20], [10.7, 26]]],
  [L, [[12.4, 23], [13, 22], [14.9, 22], [15.4, 27], [15.9, 46], [16.3, 57], [17.5, 50], [18.5, 41], [19.5, 34], [20.4, 31], [21.5, 28], [22.3, 20], [22.8, 24], [23.3, 41], [23.8, 52], [24.6, 54], [25.3, 44], [26, 34], [26.5, 38], [26.9, 47], [27.2, 60], [31.3, 60], [31.8, 40], [32.2, 25], [33, 24], [33.5, 40], [33.8, 52], [35.8, 50], [36.3, 40], [36.8, 20], [38, 19], [42, 17], [44.8, 17], [45.4, 26], [47.5, 26], [48, 18], [53, 17], [61, 16]]],
  [L, [[64, 17], [67.5, 22], [68.2, 28], [70.8, 28], [72, 27], [72.5, 38], [73, 43], [74, 38], [75.4, 26]]],
  [L, [[81.3, 40], [81.8, 55], [82.2, 60], [84, 57], [86, 54], [90, 54], [90.6, 45], [91.2, 22], [92, 14], [94, 14], [95.4, 16]]],
  [R, [[6.6, 20], [8, 25], [10, 27], [10.9, 31], [11.3, 58], [11.7, 66], [12, 52], [12.4, 40], [13, 32], [14, 24], [16, 21], [18, 18], [20.5, 18], [21.1, 29], [21.6, 50], [22.2, 59], [23, 58], [23.6, 45], [24, 35], [24.5, 32], [24.9, 43], [25.2, 51], [26, 53], [26.6, 46], [27.2, 28], [28, 19], [30, 16], [30.6, 18], [31.1, 28], [31.4, 56], [32, 52], [33.5, 46], [34.6, 36], [35.5, 27], [36, 30], [36.6, 27], [37.5, 20], [38.8, 19], [39.2, 25], [39.6, 37], [41, 35], [43, 32], [44.5, 20], [45.5, 20], [46.1, 25], [46.6, 38], [47.2, 24], [48, 20], [50, 15], [52, 12], [60, 12.4], [61, 14], [64, 17], [66.5, 19], [67.4, 23], [68.15, 22]]],
  [R, [[68.8, 53], [69.2, 44], [69.65, 36], [70.35, 25], [70.8, 16]]],
  [R, [[76.7, 20], [77.2, 32], [77.5, 58], [77.9, 52], [78.4, 32], [79, 27], [80, 23], [81, 18], [82, 17], [84, 18], [86, 18], [90, 17], [91, 22], [91.6, 42], [92, 64], [93, 58], [94, 46], [94.8, 31], [95.5, 23], [96.3, 26], [96.7, 62], [97.2, 52], [97.8, 36], [98.6, 22], [99.2, 15]]],
]
const wall = (lap: number, side: -1 | 1) => {
  // Round the flag at turn 12 it stands far off: see `farWall`.
  if (side === R && lap > 68.15 && lap < 68.8) return NaN
  // Inside turn 1 the ends of two straight ones meet.
  if (side === L && lap > 10.7 && lap < 12.4) return NaN
  for (const [s, rows] of WALLS) {
    const off = s === side ? reach(rows, lap) : undefined
    if (off !== undefined) return off
  }
}

/** Beds of pale gravel. */
const GRAVEL: Band[] = [
  band(L, [15, 22, 23.4], [15.6, 25, 30], [16.2, 36, 54], [17.5, 28, 47], [18.5, 24, 38], [19.5, 20, 31]),
  band(L, [22.9, 18, 20], [23.4, 26, 38], [24, 28, 49], [24.7, 27, 51], [25.3, 20, 40], [25.9, 17, 30]),
  band(L, [26.6, 32, 36], [27, 35, 48], [27.35, 37, 57]),
  band(L, [28.7, 38, 57], [29.5, 34, 57], [31, 32, 57], [31.3, 28, 50], [31.6, 20, 32]),
  band(L, [33.4, 21, 34], [33.8, 20, 48], [34.5, 21, 44], [35, 22, 30], [35.6, 20, 22]),
  band(L, [72.2, 20, 25], [72.6, 24, 35], [73.2, 24, 40], [74, 22, 35], [75, 20, 24]),
  band(L, [81.6, 32, 38], [82, 37, 53], [83, 38, 55], [85, 38, 51], [87, 36, 50], [89, 37, 51], [90, 38, 52], [90.6, 30, 42], [91, 22, 25]),
  band(R, [11.5, 41, 55], [11.9, 36, 48], [12.3, 28, 38], [12.8, 22, 31], [13.4, 17, 21]),
  band(R, [30.9, 19, 23], [31.3, 24, 48], [32, 26, 49], [33, 27, 44], [33.8, 22, 30]),
  band(R, [35.5, 15, 22], [36, 15, 27], [36.6, 14, 24], [37, 13, 18]),
  band(R, [39.2, 20, 23], [39.6, 18, 34], [41, 17, 32], [43, 18, 29], [44, 15, 18]),
  band(R, [76.7, 13, 17], [77.15, 17, 28], [77.5, 26, 54], [77.9, 24, 48], [78.4, 15, 28], [79, 13, 15]),
  band(R, [91.4, 22, 32], [91.8, 45, 58], [93, 31, 54], [94, 24, 42], [94.8, 17, 26], [95.3, 14, 18]),
  band(R, [96.6, 30, 44], [96.9, 38, 57], [97.4, 30, 44], [98, 20, 31], [98.8, 13, 18]),
]
/** Where the road is wider than elsewhere. */
const WIDE: Reach = [[11.4, 12.8], [11.6, 11.6], [11.8, 10.5], [12, 9], [12.4, 7.6], [13, 7.5], [76.7, 7.5], [77.2, 8.2], [78, 7.5]]
/** Tarmac between them and the road, and where it is wide without any. */
const TARMAC: Band[] = [
  ...GRAVEL.map(({ side, rows }) => band(side, ...rows.map(([lap, a]): Row => [lap, reach(WIDE, lap) ?? 7.5, a]))),
  band(R, [10.4, 11.2, 12], [11, 13.2, 24], [11.48, 12.8, 40]),
  band(R, [21.1, 6.6, 10], [21.6, 6.6, 47], [22.4, 6.6, 56], [23.2, 6.6, 48], [24, 6.6, 32], [24.6, 6.6, 30], [25.2, 6.6, 45], [26, 6.6, 47], [26.8, 6.6, 32], [27.6, 6.6, 14]),
  band(L, [21.4, 6.6, 12], [22.3, 6.6, 17], [22.85, 6.6, 18]),
  band(L, [26, 6.6, 18], [26.55, 6.6, 32]),
  band(L, [27.4, 6.6, 56], [28.65, 6.6, 56]),
  band(L, [61.4, 6.9, 11], [61.8, 6.8, 50], [63.3, 7.7, 50], [63.7, 7.6, 11]),
  band(R, [46, 11.2, 12], [46.5, 10.2, 34], [46.8, 8.7, 30], [47.3, 7.5, 12]),
  band(R, [68, 9.1, 12], [68.4, 9.5, 60], [68.8, 8.6, 48], [69.2, 7.8, 36], [70.2, 7.4, 20], [70.7, 7.3, 10]),
  band(L, [95.8, 6.7, 13], [96.4, 6.6, 26], [97.2, 7.0, 26], [97.9, 7.0, 12]),
  band(R, [98.85, 7.4, 13], [99.3, 7.5, 10]),
]

/** Stars and stripes: from the road outwards on the left after turn 2, on the right through the esses, on the left round turns 16 to 18. */
const strip = (side: -1 | 1, from: number, to: number, ...list: readonly [color: string, a: number, b: number][]): Ribbon[] => list.map(([color, a, b]) => ribbon(side, [color], [from, a, b], [to, a, b]))
const RIBBONS: Ribbon[] = [
  ...strip(L, 15.6, 20.1, [WHITE, 8, 11.4], [NAVY, 11.4, 14], [WHITE, 14, 14.8], [NAVY, 14.8, 17.6], [WHITE, 17.6, 18.4]),
  ribbon(L, [RED], [15.6, 18.4, 18.8], [16.4, 18.4, 23], [19.2, 18.4, 22.4], [20.1, 18.4, 19]),
  ribbon(L, [SKY], [16.72, 18.4, 23.6], [18.95, 18.4, 23.4]),
  // Red, dark blue and red again all round the outside of turn 1.
  ribbon(R, [RED], [10.75, 13, 13.4], [11.05, 13.8, 17], [11.3, 14, 18.4], [11.9, 11.4, 16], [12.4, 9.4, 13], [12.9, 9, 9.4]),
  ribbon(R, [NAVY], [11.05, 17, 17.3], [11.3, 18.4, 24.6], [11.9, 16, 22.2], [12.4, 13, 17.6], [12.75, 10.6, 11]),
  ribbon(R, [RED], [11.1, 17.6, 19], [11.3, 24.6, 30], [11.9, 22.2, 27], [12.4, 17.6, 21], [12.85, 11, 13]),
  ribbon(R, [RED], [21.5, 9, 12], [21.75, 9, 33], [22.2, 9, 42], [22.9, 9, 42], [23.4, 9, 33], [23.9, 9, 28.5], [26, 9, 28], [27.25, 9, 21]),
  ribbon(R, [WHITE], [21.45, 14.6, 15], [21.8, 14.6, 22.6], [27.3, 14.6, 22.6]),
  ...strip(R, 21.45, 27.3, [NAVY, 8, 14.6]),
  ...strip(L, 81.45, 90.7, [WHITE, 8, 12.8]),
  ribbon(L, [NAVY], [81.45, 12.8, 16.6], [90.2, 12.8, 16.6], [90.5, 12.8, 14]),
  ribbon(L, [WHITE], [81.45, 16.6, 17.5], [90, 16.6, 17.5]),
  ribbon(L, [NAVY], [81.6, 17.5, 21.3], [89.6, 17.5, 21.3], [90, 17.5, 18.4]),
  ribbon(L, [WHITE], [83.2, 21.3, 22.2], [88.4, 21.3, 22.2]),
  ribbon(L, [RED], [81.7, 21.3, 23], [82.4, 21.3, 25], [83.2, 22.2, 27], [88.4, 22.2, 27], [89.2, 21.3, 26], [89.9, 21.3, 22]),
]
/** Every star: lap, metres from the middle of the road, size and colour. The big ones have an edge in white. */
const STARS: readonly (readonly [lap: number, off: number, size: number, color: string])[] = [
  [16.9, -21, 9, RED], [16.5, -13, 3, WHITE], [17.2, -13, 3.2, RED], [17.35, -19, 3, WHITE], [16.2, -17, 3.2, RED], [17.6, -16, 2.6, WHITE],
  [22.65, 28, 13, NAVY], [22, 29, 6, NAVY], [22.15, 13, 4.4, RED], [23.3, 32, 6, WHITE], [23.45, 12, 4, WHITE], [22.2, 39, 4.6, WHITE], [23.1, 20, 3, RED], [23.55, 24, 3, WHITE], [21.72, 19, 3, RED], [21.8, 27, 3, WHITE],
  [82, -25, 13, RED], [81.62, -20, 4.4, RED], [81.75, -13, 4.4, WHITE], [82.4, -17, 6, NAVY], [82.7, -17, 5, WHITE], [82.85, -25, 5.4, RED], [83.15, -19, 4, RED], [83.35, -23, 3.4, WHITE], [83.6, -20, 3, RED], [81.55, -26, 3.4, WHITE],
  [89.6, -23, 13.5, RED], [89.08, -20, 6.6, NAVY], [88.72, -13.4, 5, RED], [88.72, -25, 6, WHITE], [88.35, -26, 5, RED], [90.05, -20, 5.4, WHITE], [90.3, -15.4, 4.4, RED], [88.1, -20, 4, NAVY], [87.9, -25, 3.6, RED], [90.45, -20, 3, WHITE], [88.4, -17, 3.4, WHITE],
]
const starAt = (x: number, z: number, size: number, turn: number): number[] => Array.from({ length: 10 }, (_, i) => {
  const [a, r] = [turn + (i / 5) * Math.PI, i % 2 ? size * 0.4 : size]
  return [x + Math.sin(a) * r, z - Math.cos(a) * r]
}).flat()
const crisp = (color: string, area: number[]): Paint => ({ color, soft: false, area })

/** The flag of Texas outside turn 12, on the ground as large as the corner. */
const FLAG: Paint[] = [
  crisp(NAVY, [320, -420, 393, -428, 379, -404, 368, -388, 358, -367, 323, -380]),
  crisp(WHITE, [378, -402, 385, -396, 412, -346, 443, -311, 366, -385]),
  crisp(RED, [366, -385, 443, -311, 428, -319, 392, -346, 358, -367]),
  crisp(WHITE, starAt(349, -401, 16, 0.1)),
]

/** Dark new asphalt in the places where cars run wide. */
const DARK: Paint[] = [
  crisp(FRESH, [-36, -218, -8, -222, -7, -215, -35, -211]),
  crisp(FRESH, [-72, -207, -42, -217, -40, -210, -70, -200]),
  { color: FRESH, soft: false, band: band(R, [97.05, 9.6, 16], [97.5, 9.6, 22], [98.2, 9.6, 16], [98.9, 9.6, 10]) },
  { color: FRESH, soft: false, band: band(L, [96.2, 9.6, 10], [96.6, 9.6, 21], [97.2, 9.6, 21], [97.7, 9.6, 10]) },
  { color: FRESH, soft: false, band: band(R, [46.35, 13, 20], [46.45, 13, 32], [46.65, 13, 32], [46.75, 13, 20]) },
]

/** The link roads of the short circuit, with their red edges. */
const LINKS = [[743, -276, 736, -300, 730, -323, 722, -352, 713, -374, 699, -386, 687, -398, 684, -417, 676, -432], [752, -432, 770, -398, 787, -367, 800, -340, 820, -313, 850, -283, 872, -258]]
const aside = (path: readonly number[], off: number) => path.flatMap((_, i) => {
  if (i % 2) return []
  const [a, b] = [Math.max(0, i - 2), Math.min(path.length - 2, i + 2)]
  const [dx, dz] = [path[b] - path[a], path[b + 1] - path[a + 1]]
  const long = Math.hypot(dx, dz)
  return [path[i] - (dz / long) * off, path[i + 1] + (dx / long) * off]
})

/** The kart track behind the main stand. */
const KART = [-70, 178, -92, 205, -110, 233, -122, 243, -137, 236, -146, 208, -165, 189, -186, 190, -190, 212, -180, 232, -150, 256, -100, 302, -66, 333, -44, 336, -28, 318, -8, 322, 6, 348, 34, 345, 40, 318, 26, 303, -44, 298, -74, 284, -73, 262, -50, 256, -16, 272, 4, 268, 14, 246, -4, 224, -56, 190, -70, 178]

const PAINT: Paint[] = [
  // A trace of the ground shows through, which also tells the grass by the road not to look for them.
  ...areasOf(AUSTIN_LAND).map((p) => ({ ...p, soft: true, strength: 0.84 })),
  // The yard round the pits, the lawns that are watered, and bare earth between turns 12 and 15.
  { color: '#77726a', soft: true, strength: 0.86, area: [-205, -52, -160, -115, -20, -165, 0, -160, 30, -60, 80, 20, 150, 62, 232, 92, 262, 190, 190, 262] },
  { color: LAWN, soft: true, area: ring(94, -337, 42) },
  { color: LAWN, soft: true, area: [142, -178, 196, -222, 238, -196, 168, -150] },
  { color: '#77743f', soft: true, area: [55, -255, 185, -290, 190, -235, 120, -178] },
  { color: '#3b4650', soft: true, area: Array.from({ length: 30 }, (_, i) => {
    const a = (i / 30) * Math.PI * 2
    const [u, v] = [Math.cos(a) * 26, Math.sin(a) * 14]
    return [92 + u * 0.42 - v * 0.9, -337 + u * 0.9 + v * 0.42]
  }).flat() },
  { color: EARTH, soft: true, area: [412, -255, 440, -262, 470, -270, 492, -232, 482, -214, 432, -218] },
  { color: EARTH, soft: true, area: [318, -262, 338, -296, 348, -262, 368, -218, 392, -168, 372, -166, 346, -208, 330, -248] },
  { color: SCREE, area: [276, -428, 319, -422, 322, -379, 276, -388] },
  { color: '#55565a', soft: true, area: ring(566, -330, 34) },
  // The banks are trodden bare under the crowd.
  { color: '#39322d', soft: true, strength: 0.86, band: band(R, [9.2, 31, 32], [9.5, 31, 64], [10.9, 31, 66], [11.25, 31, 33]) },
  { color: '#3f372f', soft: true, strength: 0.84, band: band(R, [27.3, 30, 32], [27.8, 30, 62], [29.9, 30, 64], [30.25, 30, 32]) },
  // Fields worn by cars, and the brown ground of the fan village.
  { color: '#55555a', soft: true, area: [-206, 178, -170, 172, -112, 214, -72, 172, -40, 196, 22, 236, 22, 268, 52, 330, 62, 372, -20, 372, -70, 348, -196, 236] },
  { color: '#8b6d4b', soft: true, area: [-10, 188, 20, 176, 118, 262, 92, 292] },
  { color: '#4a4a4d', soft: true, path: KART, wide: 8 },
  ...LINKS.flatMap((path) => [lane(TAR, 17, ...path), lane(RED, 1.8, ...aside(path, -7.4)), lane(RED, 1.8, ...aside(path, 7.4))]),
  ...DARK,
  ...FLAG,
  // The red oval before turn 7 and the green one outside turn 15.
  { color: RED, band: band(L, [26.05, 9.4, 10], [26.3, 9.4, 21], [26.8, 9.4, 31], [27.2, 10, 34], [27.42, 16, 33]) },
  { color: GREEN, band: band(R, [76.5, 9.6, 9.8], [77, 9.6, 17], [77.5, 9.6, 25], [77.9, 9.6, 24], [78.4, 9.6, 15], [78.9, 9.6, 9.8]) },
]

/** Where dashes in white lie on the red edge of the road, on each side. */
const DASHED: readonly [side: -1 | 1, from: number, to: number][] = [
  [L, 13.6, 15.4], [L, 17.3, 19.4], [L, 28.5, 30.4], [L, 50, 52.6], [L, 70.5, 71.9], [L, 73, 74], [L, 75.3, 76.6], [L, 82.3, 85],
  [R, 6.6, 10.6], [R, 12.6, 13.8], [R, 18.4, 20.3], [R, 28, 29.4], [R, 31.4, 34.4], [R, 36.6, 38.6], [R, 40, 45.4], [R, 47, 49.8], [R, 59.8, 61.6], [R, 63.4, 67.4], [R, 71, 73], [R, 75.6, 76.8], [R, 78.4, 80.4], [R, 85, 87], [R, 89, 90.6], [R, 92, 93.6], [R, 95, 96], [R, 97.4, 99.2],
]
/** The edges of the road are painted red nearly all the way round. */
function edges({ course, marks }: Site) {
  const step = 0.55
  const row = (side: -1 | 1, lap: number, a: number, b: number): Row => {
    const e = course.edges((((lap / 100) % 1) + 1) % 1)
    const edge = side < 0 ? e.left : e.right
    return [lap, edge + a, edge + b]
  }
  const run = (side: -1 | 1, from: number, to: number, a: number, b: number, color: string) => {
    const n = Math.max(1, Math.round((to - from) / step))
    marks?.push({ color, soft: false, band: band(side, ...Array.from({ length: n + 1 }, (_, i) => row(side, from + ((to - from) * i) / n, a, b))) })
  }
  for (const [side, from, to] of [[L, 7, 27.3], [L, 28.6, 61.7], [L, 63.5, 97.4], [R, 5.4, 99.4]] as const) run(side, from, to, 0.15, 1.7, RED)
  // Wider along the pits, down to the wall.
  run(L, 97.6, 107, 0.15, 4.2, RED)
  run(R, 99.4, 105.4, 0.15, 3.4, RED)
  for (const [from, to] of [[91.9, 93.7]] as const) run(R, from, to, 1.7, 3.4, GREEN)
  run(R, 97.6, 99.8, 1.7, 3.2, GREEN)
  // The game has kerbs of its own in the bends.
  const kerbed = (side: -1 | 1, lap: number) => {
    const k = course.bend(lap / 100) * side
    return k > 1 / 260 || k < -1 / 110
  }
  for (const [side, from, to] of DASHED) for (let lap = from; lap < to; lap += 0.088) if (!kerbed(side, lap)) marks?.push({ color: WHITE, soft: false, band: band(side, row(side, lap, 0.25, 1.1), row(side, lap + 0.048, 0.25, 1.1)) })
}

/** Kerbs in red and white along the kart track, and grass and paint between its bends. */
function kart({ marks }: Site) {
  let gone = 0
  for (let i = 0; i + 3 < KART.length; i += 2) {
    const [x0, z0, x1, z1] = KART.slice(i, i + 4)
    const long = Math.hypot(x1 - x0, z1 - z0)
    const [ux, uz] = [(x1 - x0) / long, (z1 - z0) / long]
    for (let m = 0; m < long; m += 2.2, gone++) for (const s of [-1, 1]) {
      // Only round the bends.
      if (m > 11 && m < long - 11) continue
      const p = (d: number, o: number) => [x0 + ux * d - uz * o * s, z0 + uz * d + ux * o * s]
      const end = Math.min(long, m + 2.2)
      marks?.push(crisp(gone % 2 ? WHITE : RED, [...p(m, 3.6), ...p(end, 3.6), ...p(end, 4.5), ...p(m, 4.5)]))
    }
  }
}

function stars(site: Site) {
  for (const [lap, off, size, color] of STARS) {
    const p = at(site.course, lap, off)
    const turn = Math.atan2(p.dx, -p.dz) + Math.sin(lap * 71) * 0.5
    if (color !== WHITE) site.marks?.push(crisp(WHITE, starAt(p.x, p.z, size * 1.16, turn)))
    site.marks?.push(crisp(color, starAt(p.x, p.z, size, turn)))
  }
}

/** Names in white on the strips outside turns 1 and 2, read from the far side. */
function strips(site: Site) {
  const { course } = site
  const along = (text: string, tall: number, lap: number, off: number, stretch: number) => mark(site, text, tall, WHITE, (u, v) => {
    const p = at(course, lap - ((u * stretch * Math.sign(off)) / course.length) * 100, off + Math.sign(off) * (v - tall / 2))
    return [p.x, p.z]
  })
  along('BARNAQUAY', 3.2, 17.85, -21, 2.6)
  along('GLISKANE', 3.6, 11.66, 20.6, 1)
}

const deck = (lift: number, deep: number, rise: number, walk = 1.2): Tier => ({ deep, rise, lift, walk })
const ALUMINIUM = ['#aeb3b6', '#a2a8ab', '#b9bec0', '#989ea2']
const FANS = ['#c4161c', '#16181c', '#f0efeb', '#1f2f5c', '#c4161c', '#d9d6cc', '#e87b1e', '#5a5f66', '#e6e4dc', '#23262b']

/** The main stand: a long low row of benches beside the road, and between laps 0.5 and 3.4 a high deck over a red band with glass, under a white sail. */
const MAIN = { from: 0.55, to: 3.35, off: 16, deep: 28, front: 25.4 }
const LOW: readonly (readonly [from: number, to: number])[] = [[-0.65, 0.45], [3.45, 5.2]]

const POINTED: readonly { line: readonly Pair[]; deep: number; side: -1 | 1; tiers: Tier[]; colors: readonly string[]; share?: number; more?: number }[] = [
  // On top of the hill at turn 1, with red folding seats.
  { line: [[320, 472], [391, 490]], deep: 29, side: R, tiers: [deck(2.6, 27.8, 13)], colors: ['#b3222c', '#a81f28', '#bd2a33'] },
  // Bare benches along the end of the straight.
  { line: [[406, -442], [534, -457]], deep: 26, side: L, tiers: [deck(1.8, 24.8, 11.4)], colors: ALUMINIUM },
  // Turn 15 and the way from there, in dark grey and blue.
  { line: [[241, -283], [333, -147]], deep: 26, side: R, tiers: [deck(1.6, 24.8, 11)], colors: ['#3d4654', '#454e5b', '#363f4d'] },
  { line: [[235, -364], [235, -302]], deep: 23, side: R, tiers: [deck(1.6, 21.8, 9.6)], colors: ['#3d4654', '#454e5b', '#363f4d'] },
  // Along the esses.
  { line: [[604, 24], [694, -96]], deep: 21, side: R, tiers: [deck(2, 19.8, 9)], colors: ALUMINIUM },
  { line: [[716, -124], [746, -216]], deep: 23, side: R, tiers: [deck(2, 21.8, 9.6)], colors: ALUMINIUM },
]
const mainRun = (course: Course, from = MAIN.from, to = MAIN.to) => beside(course, from, to, MAIN.off, MAIN.deep)

function stands(course: Course): Grandstand[] {
  const grey = { concrete: '#c4c5c1', shirts: FANS, share: 0.4 }
  return [
    grandstand(course, mainRun(course), { ...grey, tiers: [deck(1.4, 8.4, 3.6), deck(5.6, 15.6, 9.2, 1.6)], seats: patches(['#9a9fa3', '#8f9498', '#a5aaad'], 3), full: 0.96, seed: 3, more: 5, level: true }),
    ...LOW.map(([from, to], i) => grandstand(course, beside(course, from, to, MAIN.off, 13), { ...grey, tiers: [deck(1.4, 11.8, 5)], seats: patches(ALUMINIUM, 7 + i), full: 0.93, seed: 7 + i, scaffold: true, level: true })),
    ...POINTED.map(({ line, deep, side, tiers, colors }, i) => grandstand(course, front(line, deep, side), { ...grey, tiers, seats: patches(colors, 11 + i), full: 0.95, seed: 21 + i, scaffold: true, level: i !== 4 && i !== 5 })),
  ]
}

/** White sails side by side over a stand: each bay swells up and out at its front, and hangs lower where it is held. */
function sail(site: Site, run: readonly Slice[], bays: number, o: { front: number; back: number; out: number; to: number; swell: number; posts: boolean }) {
  const base = run.reduce((sum, s) => sum + site.course.survey(s.near.x, s.near.y).y, 0) / run.length
  const [a, b] = [run[0], run[run.length - 1]]
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  const p = (u: number, f: number): P3 => {
    const bay = (u * bays) % 1
    const puff = Math.sin(bay * Math.PI)
    const g = -o.out + (o.to + o.out) * f - (1 - f) * puff * o.out * 0.7
    const [nx, nz] = [a.near.x + (b.near.x - a.near.x) * u, a.near.y + (b.near.y - a.near.y) * u]
    const [fx, fz] = [a.far.x + (b.far.x - a.far.x) * u, a.far.y + (b.far.y - a.far.y) * u]
    // Up at the front, low over the seats and up again to the wall behind.
    const dip = (1 - 2 * f) ** 2 * 0.6 - 0.6
    return [nx + (fx - nx) * g, base + o.front + (o.back - o.front) * f + dip * o.swell + puff * o.swell * (0.75 - f * 0.4), nz + (fz - nz) * g]
  }
  const [parts, deep] = [4, 4]
  for (let i = 0; i < bays * parts; i++) {
    // The bay a piece belongs to decides which side its seam is on.
    const [u, v] = [(i + (i % parts ? 0 : 1e-6 * bays)) / (bays * parts), (i + 1 - (i % parts === parts - 1 ? 1e-6 * bays : 0)) / (bays * parts)]
    for (let j = 0; j < deep; j++) {
      const four = [p(u, j / deep), p(v, j / deep), p(v, (j + 1) / deep), p(u, (j + 1) / deep)] as const
      sheet(k, four, i % parts === 0 || i % parts === 3 ? '#d3d5d3' : PALE)
      sheet(k, four.map(([x, y, z]): P3 => [x, y - 0.12, z]) as unknown as [P3, P3, P3, P3], '#c3bfb1', false)
    }
    k.beam(p(u, 0), p(v, 0), 0.24, '#dfe1e0')
    if (i % parts) continue
    const low = ([x, y, z]: P3): P3 => [x, y - 0.5, z]
    for (let j = 0; j < deep; j++) k.beam(low(p(u, j / deep)), low(p(u, (j + 1) / deep)), 0.35, '#d6d8d7')
    if (o.posts) for (const f of [0.18, 0.98]) k.beam([p(u, f)[0], base - 1, p(u, f)[2]], low(p(u, f)), 0.3, '#d6d8d7')
    else k.beam(low(p(u, 0.35)), [p(u, 0.98)[0], base + o.back - 5, p(u, 0.98)[2]], 0.3, '#d6d8d7')
  }
  const [m, n] = [a.near.clone().lerp(a.far, 0.4), b.near.clone().lerp(b.far, 0.4)]
  return { a: m, b: n, wide: a.near.distanceTo(a.far) * (o.to + o.out), low: base + Math.min(o.front, o.back) - 2, high: base + Math.max(o.front, o.back) + o.swell } satisfies Span
}

function mainStand(site: Site): Span[] {
  const { course } = site
  const run = mainRun(course)
  const [a, b] = [run[0], run[run.length - 1]]
  const [mx, mz] = [(a.near.x + b.near.x) / 2, (a.near.y + b.near.y) / 2]
  const way = a.near.clone().sub(a.far).normalize()
  const long = a.near.distanceTo(b.near)
  standBack(site, mx, mz, way.x, way.y, long, MAIN.deep)
  // Rooms behind glass under the high deck, and the red wall in front of its first row, along the stand.
  const base = run.reduce((sum, s) => sum + course.survey(s.near.x, s.near.y).y, 0) / run.length
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  const point = (s: Slice, f: number, y: number): P3 => [s.near.x + (s.far.x - s.near.x) * f, base + y, s.near.y + (s.far.y - s.near.y) * f]
  run.slice(1).forEach((s, i) => {
    const r = run[i]
    for (const [f, low, high, color, layer] of [[0.335, 5, 8.9, '#4b575e', 'suite'], [0.32, 8.7, 10.4, RED, 'plain'], [0.325, 4.9, 5.3, '#c9ccc9', 'plain']] as const) k.quad(point(s, f, low), point(r, f, low), point(r, f, high), point(s, f, high), color, layer)
  })
  return [
    sail(site, run, 17, { front: 25.2, back: 22.6, out: 0.02, to: 0.98, swell: 2.2, posts: false }),
    ...LOW.map(([from, to]) => sail(site, beside(course, from + 0.05, to - 0.05, MAIN.off + 7.4, 9), Math.round((to - from) * 6), { front: 9.6, back: 9, out: 0, to: 1, swell: 0.8, posts: true })),
  ]
}

/** The barrier and its fence behind the gravel at the flag, far from the road. */
function farWall(site: Site) {
  const line: readonly Pair[] = [[411, -431], [330, -433], [255, -433], [252, -378], [306, -369], [352, -360], [364, -354]]
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  line.slice(1).forEach(([x1, z1], i) => {
    const [x0, z0] = line[i]
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 6)
    const p = (f: number, y: number): P3 => {
      const [x, z] = [x0 + (x1 - x0) * f, z0 + (z1 - z0) * f]
      return [x, site.level(x, z) + y, z]
    }
    for (let j = 0; j < n; j++) {
      const [a, b] = [j / n, (j + 1) / n]
      k.quad(p(a, -0.3), p(b, -0.3), p(b, 1.1), p(a, 1.1), '#b9b5aa')
      k.quad(p(b, -0.3), p(a, -0.3), p(a, 1.1), p(b, 1.1), '#b9b5aa')
      k.beam(p(a, 1), p(a, 4.2), 0.1, '#5d6266')
      if (j % 2 === 0) for (const y of [2.1, 3.2, 4.2]) k.beam(p(a, y), p(Math.min(1, (j + 2) / n), y), 0.04, '#7d8386')
    }
  })
}

/** A dark tower of numbers in the infield and at the end of the pits, with a sign on top. */
const PYLONS: readonly (readonly [x: number, z: number, tall: number, tx: number, tz: number])[] = [[436, -290, 30, 370, -250]]
/** The slab of lap times stands on the end of the pit wall, between the road and the way out of the pits: percent of the lap, metres to the left of the middle. */
const BOARD = { lap: 6.5, off: 11.2, tall: 19 }
function lapBoard(site: Site): Span {
  const k = frame(site, BOARD.lap).part(-BOARD.off, 0, 0)
  const { tall } = BOARD
  k.box(0, 0, 0, 1.3, 3.4, 0.8, '#15171a')
  k.box(0, 3.4, 0, 3.9, tall - 3.4, 0.9, '#15171a')
  for (const s of [-1, 1]) {
    const z = 0.47 * s
    write(site, 'LAP', 1, '#e06a2c', (u, v) => k.at([u * s, tall - 4 + v, 0.5 * s]))
    for (let i = 0; i < 10; i++) {
      const y = tall - 5.8 - i * 0.96
      for (const [a, b, color] of [[-1.5, -0.8, '#d8dadb'], [-0.2, 1.4, i % 3 ? '#e2b33a' : '#e06a2c']] as const) k.quad([a * s, y, z], [b * s, y, z], [b * s, y + 0.62, z], [a * s, y + 0.62, z], color)
    }
  }
  const [p, q] = [k.at([-1.95, 0, 0]), k.at([1.95, 0, 0])]
  return { a: new THREE.Vector2(p[0], p[2]), b: new THREE.Vector2(q[0], q[2]), wide: 1.5, low: k.s.y, high: k.s.y + tall }
}

function pylon(site: Site, [x, z, tall, tx, tz]: (typeof PYLONS)[number]): Span {
  const d = Math.hypot(tx - x, tz - z)
  const k = kitAt(site, x, z, (tx - x) / d, (tz - z) / d)
  k.box(0, 0, 0, 3.4, tall - 4, 2.4, '#15171a')
  k.box(0, tall - 4, 0, 6.6, 4, 3, '#1b1e22')
  const places = 11
  for (let i = 0; i < places; i++) {
    const y = tall - 5.6 - i * ((tall - 8) / places)
    for (const s of [-1, 1]) {
      k.quad([-1.3 * s, y, 1.24 * s], [-0.5 * s, y, 1.24 * s], [-0.5 * s, y + 0.95, 1.24 * s], [-1.3 * s, y + 0.95, 1.24 * s], '#d8dadb')
      k.quad([-0.2 * s, y, 1.24 * s], [1.3 * s, y, 1.24 * s], [1.3 * s, y + 0.95, 1.24 * s], [-0.2 * s, y + 0.95, 1.24 * s], i % 3 ? '#e2b33a' : '#e06a2c')
    }
  }
  for (const s of [-1, 1]) write(site, 'LAP', 2, '#f4f4f0', (u, v) => k.at([u * s, tall - 3 + v, 1.56 * s]))
  const [p, q] = [k.at([-3.2, 0, 0]), k.at([3.2, 0, 0])]
  return { a: new THREE.Vector2(p[0], p[2]), b: new THREE.Vector2(q[0], q[2]), wide: 3, low: k.s.y, high: k.s.y + tall }
}

/** Hundreds of cars nose to nose on grass and in car parks where nobody comes near, some vans among them: two sides and a roof each. A row is its start, its heading, its length and how full it is. */
function carRows(site: Site, rows: readonly (readonly [x0: number, z0: number, ux: number, uz: number, long: number, full: number])[], seed: number) {
  const next = random(seed)
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  for (const [x0, z0, ux, uz, long, full] of rows) for (let m = 0; m < long; m += 2.9) for (const side of [-2.7, 2.7]) {
    if (next() > full) continue
    const [x, z] = [x0 + ux * m - uz * side, z0 + uz * m + ux * side]
    if (!site.free(x, z)) continue
    const van = next() < 0.06
    const [half, tall, top, y] = [van ? 2.9 : 2.2, van ? 2.5 : 1.45, van ? 0.9 : 0.66, site.level(x, z)]
    const p = (across: number, up: number, along: number): P3 => [x + ux * across - uz * along, y + up, z + uz * across + ux * along]
    const paint = van ? '#e4e6e6' : ['#e1e3e3', '#c3c7ca', '#9ea4a8', '#4a4f54', '#e1e3e3', '#7d3535', '#3c5478', '#dcdedd'][Math.floor(next() * 8)]
    for (const s of [-1, 1]) k.quad(p(0.92 * s, 0.25, half * s), p(0.92 * s, 0.25, -half * s), p(top * s, tall, -half * 0.55 * s), p(top * s, tall, half * 0.55 * s), van ? paint : '#4b5257')
    k.quad(p(-top, tall, half * 0.55), p(top, tall, half * 0.55), p(top, tall, -half * 0.55), p(-top, tall, -half * 0.55), paint)
  }
}
/** A car park about its middle, turned so many degrees, with its rows along its width. */
const lot = (x: number, z: number, turn: number, w: number, d: number, full: number) => {
  const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)]
  return Array.from({ length: Math.floor(d / 16.6) }, (_, i) => {
    const v = -d / 2 + 5.3 + i * 16.6
    return [x - (c * w) / 2 + s * v, z + (s * w) / 2 + c * v, c, -s, w, full] as const
  })
}

/** Dark steel over the road on two masts behind the barriers, some with a name on it. */
const GANTRIES: readonly (readonly [lap: number, left: number, right: number, name?: string])[] = [[5.5, 11, 15.5, 'TORMELUND'], [13.5, 22, 27, 'CHRONAVEL'], [28.3, 0, 19, 'BARNAQUAY'], [43.4, 17.5, 28], [61.1, 17, 14.6, 'HALVERIC'], [94.8, 15.5, 31, 'GLISKANE']]
function overhead(site: Site, [lap, left, right, name]: (typeof GANTRIES)[number]): Span {
  const k = frame(site, lap)
  const e = site.course.edges(lap / 100)
  // Where the way is open on the left, its mast stands between the two roads.
  const [a, b] = [-(left || e.left + 34), right]
  const clear = 7.2
  const foot = (x: number) => Math.min(0, k.at([0, 0, 0])[1] * 0 + site.level(k.at([x, 0, 0])[0], k.at([x, 0, 0])[2]) - k.s.y) - 1
  for (const x of [a, b]) for (const z of [-0.7, 0.7]) k.box(x, foot(x), z, 0.45, clear + 1.5 - foot(x), 0.45, '#26292d')
  for (const z of [-0.8, 0.8]) for (const y of [clear, clear + 1.5]) k.beam([a, y, z], [b, y, z], 0.22, '#26292d')
  const n = Math.round((b - a) / 3.4)
  // The thin bars between are flat, one face to either side.
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const [u, v, y0, y1] = [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n, clear + (i % 2 ? 1.5 : 0), clear + (i % 2 ? 0 : 1.5)]
    const q: [P3, P3, P3, P3] = [[u, y0 - 0.08, 0.8 * s], [v, y1 - 0.08, 0.8 * s], [v, y1 + 0.08, 0.8 * s], [u, y0 + 0.08, 0.8 * s]]
    k.quad(q[0], q[1], q[2], q[3], '#3a3e43')
    k.quad(q[3], q[2], q[1], q[0], '#3a3e43')
  }
  if (name) {
    k.box((e.right - e.left) / 2, clear - 0.2, 0, e.left + e.right + 5, 2, 2, '#17191c')
    for (const s of [-1, 1]) write(site, name, 1.15, '#f1f1ed', (u, v) => k.at([(e.right - e.left) / 2 + u * s, clear + 0.25 + v, s * 1.04]))
  }
  const [p, q] = [k.at([a, 0, 0]), k.at([b, 0, 0])]
  return { a: new THREE.Vector2(p[0], p[2]), b: new THREE.Vector2(q[0], q[2]), wide: 2.4, low: k.s.y + clear - 0.3, high: k.s.y + clear + 1.9 }
}

/** Two footbridges of dark steel. The first has a white tower with a red cap at its left end, and red cloth along its sides. */
const BRIDGES = [{ lap: 20.4, left: 40, right: 58, cloth: '#b3202b', ink: '#f4f1ea', name: 'KYRVANTA', cap: true }, { lap: 81.25, left: 56, right: 46, cloth: '#e0b22e', ink: '#1a1c1f', name: 'CALDRIVO', cap: false }]
function footbridge(site: Site, { lap, left, right, cloth, ink, name, cap }: (typeof BRIDGES)[number]): Span[] {
  const k = frame(site, lap)
  const [low, wide] = [6.4, 4.2]
  const foot = (x: number) => {
    const [px, , pz] = k.at([x, 0, 0])
    return Math.min(0, site.level(px, pz) - k.s.y) - 1
  }
  k.box((right - left) / 2, low - 0.8, 0, left + right, 0.9, wide, '#4a4d50')
  for (const s of [-1, 1]) {
    const z = (s * wide) / 2
    const n = Math.round((left + right) / 3.2)
    for (let i = 0; i <= n; i++) k.box(-left + ((left + right) * i) / n, low, z, 0.14, 2.5, 0.14, '#33363a')
    for (const y of [low + 1.1, low + 2.5]) k.beam([-left, y, z], [right, y, z], 0.16, '#33363a')
    k.box(0, low - 0.6, z + s * 0.12, 44, 2, 0.12, cloth)
    write(site, name, 1.2, ink, (u, v) => k.at([u * s, low - 0.2 + v, z + s * 0.2]))
  }
  const gap = [[-left + 1, 3], [-22, 1.4], [20, 1.4], [right - 1, 3]] as const
  for (const [x, w] of gap) if (w < 2 ? site.course.survey(k.at([x, 0, 0])[0], k.at([x, 0, 0])[2]).away > 14 : true) k.box(x, foot(x), 0, w, low - foot(x), wide - 0.6, w > 2 ? '#d9d8d2' : '#7d8184')
  const spans: Span[] = []
  const span = (x0: number, x1: number, from: number, to: number) => {
    const [p, q] = [k.at([x0, 0, 0]), k.at([x1, 0, 0])]
    spans.push({ a: new THREE.Vector2(p[0], p[2]), b: new THREE.Vector2(q[0], q[2]), wide: wide + 1, low: k.s.y + from, high: k.s.y + to })
  }
  span(-left, right, low - 0.9, low + 2.6)
  if (cap) {
    k.box(-left - 2.4, foot(-left - 2), 0, 4.6, 13.5 - foot(-left - 2), 5.4, '#e2e3e1')
    k.box(-left - 2.4, 13.5, 0, 5.4, 1.5, 6.2, RED)
    span(-left - 4.8, -left, 0, 15)
  }
  return spans
}

/** Two flags as large as houses on tall white masts: Texas over the bank at turn 7, and the stars and stripes beside the stand on the hill. */
const MAST = { x: 828, z: -214, tall: 44 }
const UNION = { x: 398, z: 513, tall: 42 }
type Cloth = (u: number, v: number) => P3
function mast(site: Site, { x, z, tall }: typeof MAST, draw: (both: (a: P3, b: P3, c: P3, d: P3, color: string) => void, p: Cloth, star: (u: number, v: number, size: number) => void) => void): Span {
  const k = kitAt(site, x, z, 0.35, 0.94, site.bright * 1.25)
  k.cylinder(0, 0, 0, 0.42, tall, '#e6e7e5', 8, 'plain', 0.2)
  const [w, h] = [15, 9.6]
  const p: Cloth = (u, v) => [u * w * 0.94, tall - 1 - h + v * h - u * u * 2.6, Math.sin(u * 7) * 1.1 * u]
  draw((a, b, c, d, color) => {
    k.quad(a, b, c, d, color)
    k.quad(d, c, b, a, color)
  }, p, (cu, cv, size) => {
    const star = Array.from({ length: 10 }, (_, i): [number, number] => {
      const [a, r] = [(i / 5) * Math.PI, i % 2 ? size * 0.4 : size]
      return [cu + (Math.sin(a) * r) / w, cv + (Math.cos(a) * r) / h]
    })
    for (const s of [-1, 1]) star.forEach((_, i) => {
      const lift = ([u, v]: readonly [number, number]): P3 => {
        const [x, y, z] = p(u, v)
        return [x, y, z + s * 0.09]
      }
      const [a, b] = [lift(star[i]), lift(star[(i + 1) % 10])]
      if (s > 0) k.triangle(lift([cu, cv]), b, a, '#f4f4f0')
      else k.triangle(lift([cu, cv]), a, b, '#f4f4f0')
    })
  })
  return { a: new THREE.Vector2(x - 1, z), b: new THREE.Vector2(x + 1, z), wide: 2, low: k.s.y, high: k.s.y + tall }
}
const flagOfTexas = (site: Site) => mast(site, MAST, (both, p, star) => {
  const n = 8
  for (let i = 0; i < n; i++) {
    const [u, v] = [i / n, (i + 1) / n]
    if (v <= 0.376) both(p(u, 0), p(v, 0), p(v, 1), p(u, 1), '#22337a')
    else {
      both(p(u, 0), p(v, 0), p(v, 0.5), p(u, 0.5), '#c3202c')
      both(p(u, 0.5), p(v, 0.5), p(v, 1), p(u, 1), '#f0f0ec')
    }
  }
  star(0.19, 0.5, 2.1)
})
const starsAndStripes = (site: Site) => mast(site, UNION, (both, p, star) => {
  const n = 8
  for (let i = 0; i < n; i++) for (let j = 0; j < 13; j++) {
    const [u, v] = [i / n, (i + 1) / n]
    if (v <= 0.376 && j > 5) continue
    both(p(u, j / 13), p(v, j / 13), p(v, (j + 1) / 13), p(u, (j + 1) / 13), j % 2 ? '#f0f0ec' : '#b9222e')
  }
  for (let i = 0; i < 3; i++) both(p(i / n, 6 / 13), p((i + 1) / n, 6 / 13), p((i + 1) / n, 1), p(i / n, 1), '#25366f')
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) star(0.04 + i * 0.074 + (j % 2) * 0.018, 0.53 + j * 0.13, 0.36)
})

/** Places along the pits: metres past the start line, and metres to the left of it. */
const yard = (s: number, o: number): Pair => [-135 + 0.796 * s + 0.605 * o, 45 + 0.605 * s - 0.796 * o]
/** The paddock: a street of white team houses behind the pits, lorries behind those, and long tents. */
function paddock(site: Site) {
  const next = random(23)
  const spot = (s: number, o: number) => {
    const [x, z] = yard(s, o)
    return kitAt(site, x, z, -0.605, 0.796)
  }
  // The street of houses on two floors: glass below, rooms behind a railed terrace above, and a flat roof or sunshades.
  const tint = ['#e4e6e6', '#dfe1e0', '#24282d', '#e4e6e6', '#b3202b', '#e4e6e6', '#e0762a', '#e4e6e6', '#1d5c50', '#24365f']
  for (let i = 0; i < 20; i++) {
    const s = 52 + i * 14.6
    const k = spot(s, 80)
    if (!site.free(...yard(s, 80))) continue
    const wall = tint[(i * 7) % tint.length]
    k.box(0, 0, 0, 12.6, 3.4, 10.5, '#46525a', 'suite')
    for (const x of [-6.2, 0, 6.2]) k.quad([x - 0.25, 0, 5.3], [x + 0.25, 0, 5.3], [x + 0.25, 3.4, 5.3], [x - 0.25, 3.4, 5.3], wall)
    k.box(0, 3.4, 0, 13.4, 0.5, 12, wall)
    k.prism(rect(0, -2.2, 12.6, 6.4), 3.9, 3, '#3f4a51', 'suite')
    for (const x of [-6.3, 6.3]) k.prism(rect(x, -2.2, 0.5, 6.8), 3.9, 3, wall)
    k.box(0, 6.9, i % 3 ? -2.2 : -0.4, 13.4, 0.35, i % 3 ? 7.2 : 10.8, PALE)
    k.quad([-6.6, 3.9, 5.9], [6.6, 3.9, 5.9], [6.6, 4.95, 5.9], [-6.6, 4.95, 5.9], '#9fb0b6')
    for (const z of [-5.9, 5.9]) k.beam([-6.6, 5, z], [6.6, 5, z], 0.12, '#e9ebeb')
    if (i % 3) for (const x of [-3.6, 0.4, 4]) {
      k.quad([x - 0.07, 3.9, 3.4], [x + 0.07, 3.9, 3.4], [x + 0.07, 6, 3.4], [x - 0.07, 6, 3.4], '#8e9497')
      k.prism(rect(x, 3.4, 2.6, 2.6), 6, 0.6, i % 2 ? PALE : wall, 'plain', PALE, rect(x, 3.4, 0.2, 0.2))
    }
  }
  // White tents with a peak between lorries whose cabs look down the street.
  const lorry = (s: number, o: number, long: number) => {
    const k = spot(s, o)
    const color = next() < 0.7 ? PALE : ['#c4c9cc', '#24282d', '#b3202b', '#24365f'][Math.floor(next() * 4)]
    k.prism(rect(0, -1, 2.55, long - 2.6), 0.28, 3.72, color)
    k.prism(rect(0, long / 2 - 1.1, 2.4, 2), 0.12, 2.88, color)
    k.quad([-1.05, 1.9, long / 2 - 0.05], [1.05, 1.9, long / 2 - 0.05], [1.05, 2.8, long / 2 - 0.05], [-1.05, 2.8, long / 2 - 0.05], '#20272c')
    for (const s of [-1, 1]) k.quad([1.2 * s, -0.1, 0.48 * long * s], [1.2 * s, -0.1, -0.48 * long * s], [1.2 * s, 0.3, -0.48 * long * s], [1.2 * s, 0.3, 0.48 * long * s], '#1c1d1f')
  }
  for (const [o, from, to, long] of [[97, 50, 335, 12.5], [114, 62, 330, 10]] as const) for (let s = from; s < to;) {
    const big = next() < (o < 100 ? 0.34 : 0.6)
    const step = big ? 9.4 : 4.1
    if (next() > 0.08 && site.free(...yard(s + step / 2, o)) && site.free(...yard(s + step / 2, o + 5)) && site.free(...yard(s + step / 2, o - 5))) {
      if (big) marquee(spot(s + step / 2, o), 8.6, 9, PALE)
      else lorry(s + step / 2, o, long)
    }
    s += step
  }
  // The yard for freight behind the hall at the entry: rows of white units and the large tents.
  for (const [o, from, to] of [[111, -40, 52], [126, -54, 58], [142, -58, 30], [158, -58, 8]] as const) for (let s = from; s < to; s += 4.3) if (next() < 0.74 && site.free(...yard(s, o))) lorry(s, o, 11)
  for (const [s, o, w, d] of [[52, 142, 26, 18], [74, 128, 17, 12], [-28, 175, 24, 11], [318, 112, 14, 13], [338, 118, 10, 10], [352, 124, 13, 9], [340, 138, 10, 10], [365, 134, 9, 9], [372, 108, 16, 10]] as const) if (site.free(...yard(s, o))) marquee(spot(s, o), w, d, PALE)
  // Tents and halls behind the hall of the smaller series.
  for (const [s, o, w, d, tall] of [[-8, 92, 32, 20, 5], [40, 108, 22, 10, 3.4], [205, 128, 24, 12, 3.6], [262, 128, 18, 12, 3.6], [150, 131, 22, 9, 3.4]] as const) if (site.free(...yard(s, o))) hall(spot(s, o), w, d, tall, tall * 0.5, PALE, PALE)
  parked(site, 10, -92, 58, 60, 46, 0.75, 41)
  parked(site, 62, 2, 52, 60, 26, 0.7, 43)
}

/** Motorhomes side by side, as people bring them for the weekend: they stand at the ends of these lines, `gap` metres apart, some with an awning and a car beside them. */
function campers(site: Site, lines: readonly (readonly [x0: number, z0: number, x1: number, z1: number, gap: number, full: number, fine?: boolean])[], seed: number) {
  const next = random(seed)
  for (const [x0, z0, x1, z1, gap, full, fine] of lines) {
    const long = Math.hypot(x1 - x0, z1 - z0)
    const [ux, uz] = [(x1 - x0) / long, (z1 - z0) / long]
    for (let m = 0; m < long; m += gap * (fine ? 0.8 + next() * 0.5 : 1)) {
      if (next() > full) continue
      const off = fine ? (next() - 0.5) * 5 : 0
      const [x, z] = [x0 + ux * m - uz * off, z0 + uz * m + ux * off]
      if (!site.free(x, z)) continue
      // Along the straight they stand at an angle, each in its own slot.
      const turn = fine ? 0.42 + (next() - 0.5) * 0.1 : 0
      const [fx, fz] = [-uz * Math.cos(turn) + ux * Math.sin(turn), ux * Math.cos(turn) + uz * Math.sin(turn)]
      const k = kitAt(site, x, z, fx, fz)
      const size = 6 + next() * 4
      const wall = ['#e2e3e0', '#d6d5cf', '#e6e6e3', '#c9c3b4', '#8d9296'][Math.floor(next() * 5)]
      const o = (next() - 0.5) * 2
      // A fine one has a nose that slopes back over the windscreen.
      const nose = fine ? 1.3 : 0
      k.prism(rect(0, o - nose / 2, 2.5, size - nose), 0.4, fine ? 2.25 : 2.85, wall)
      if (fine) {
        // The roof rounds off, with a cooler on it, and wheels stand in the dark under the floor.
        k.prism(rect(0, o - nose / 2, 2.5, size - nose), 2.65, 0.5, wall, 'plain', PALE, rect(0, o - nose / 2, 2, size - nose - 0.7))
        k.prism(rect(0, o - 1, 0.9, 1.1), 3.15, 0.3, '#b9bdbf')
        k.prism(rect(0, o, 2.2, size - 1.4), 0, 0.4, '#1c1d1f')
        k.quad([0.85, 1.6, o - size / 2 - 0.03], [-0.85, 1.6, o - size / 2 - 0.03], [-0.85, 2.4, o - size / 2 - 0.03], [0.85, 2.4, o - size / 2 - 0.03], '#2a3238')
      }
      if (fine) k.prism(rect(0, o + size / 2 - nose / 2, 2.4, nose), 0.35, 2.7, wall, 'plain', wall, rect(0, o + size / 2 - nose, 2.3, 0.2))
      if (fine) {
        // The windscreen, windows and a stripe along the side, and the cloth over the door.
        const [sz, tz] = [o + size / 2 + 0.05, o + size / 2 - nose + 0.14]
        k.quad([-1, 1.5, sz - 0.45], [1, 1.5, sz - 0.45], [1, 2.85, tz + 0.08], [-1, 2.85, tz + 0.08], '#232a2f')
        const stripe = ['#7c5b46', '#46597a', '#8d2f2f', '#5b6164'][Math.floor(next() * 4)]
        for (const s of [-1, 1]) for (const [low, high, color, a, b] of [[1.9, 2.6, '#2a3238', -0.4, 0.3], [1, 1.4, stripe, -0.48, 0.48]] as const) {
          const q = (f: number, y: number): P3 => [s * 1.29, y, o + f * size * s]
          k.quad(q(b, low), q(a, low), q(a, high), q(b, high), color)
        }
        if (next() < 0.55) {
          const paint = ['#2b2e33', '#8c2a2a', '#c9ccce', '#34465f', '#e6e6e3'][Math.floor(next() * 5)]
          k.prism(rect(3.1, o - 1, 1.8, 4.4), 0.25, 0.7, paint)
          k.prism(rect(3.1, o - 1.3, 1.7, 2.8), 0.95, 0.6, '#20272c', 'plain', paint, rect(3.1, o - 1.4, 1.35, 1.7))
        }
      }
      if (next() < (fine ? 0.6 : 0.3)) {
        // The cloth hangs from the wall, lower at its outer edge, on two thin poles.
        const cloth = ['#6d7f99', '#a86a5c', '#d8d3c4', '#7f937e'][Math.floor(next() * 4)]
        const four: [P3, P3, P3, P3] = [[-1.25, 2.75, o - 1.6], [-1.25, 2.75, o + 1.6], [-3.4, 2.15, o + 1.6], [-3.4, 2.15, o - 1.6]]
        for (const up of [true, false]) sheet(k, four, cloth, up)
        if (fine) for (const s of [-1.5, 1.5]) k.quad([-3.4, 0, o + s], [-3.32, 0, o + s], [-3.32, 2.15, o + s], [-3.4, 2.15, o + s], '#b9bcbc')
      }
    }
  }
}

/** The lawn with its oval pond, the ring of white roofs round it, food stalls, and the field that leads to the stage. */
function plaza(site: Site) {
  const [cx, cz] = [94, -337]
  const k = kitAt(site, cx, cz)
  // Curved roofs on slim posts, in three parts.
  for (const [from, to] of [[0.32, 1.35], [2.5, 3.9], [4.95, 5.95]]) {
    const n = 16
    for (let i = 0; i < n; i++) {
      const [a, b] = [from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n]
      const p = (r: number, t: number, h: number): P3 => [Math.cos(t) * r, h, Math.sin(t) * r]
      sheet(k, [p(56, a, 4), p(56, b, 4), p(62, b, 5), p(62, a, 5)], PALE)
      sheet(k, [p(56, a, 3.8), p(56, b, 3.8), p(62, b, 4.8), p(62, a, 4.8)], '#c9cccb', false)
      if (i % 2 === 0) k.box(Math.cos(a) * 59, 0, Math.sin(a) * 59, 0.25, 4.3, 0.25, '#d5d8d8')
    }
  }
  const next = random(9)
  // Stalls and tents round about.
  const stalls: readonly (readonly [x: number, z: number, w: number, d: number, tall: number])[] = [[193, -418, 12, 8, 3.2], [205, -405, 16, 9, 3.4], [186, -380, 10, 8, 3], [198, -368, 18, 10, 3.6], [205, -318, 26, 14, 4.4], [20, -452, 16, 9, 3.4], [96, -447, 14, 6, 3.2], [36, -392, 16, 9, 3.4], [14, -326, 14, 8, 3.2], [60, -274, 9, 9, 3.2], [212, -268, 14, 9, 3.4], [226, -250, 12, 8, 3.2], [240, -226, 12, 8, 3.2], [254, -206, 14, 8, 3.2], [268, -184, 12, 8, 3.2], [282, -160, 12, 8, 3.2], [122, -190, 14, 8, 3.2], [168, -118, 24, 17, 4.6]]
  for (const [x, z, w, d, tall] of stalls) {
    if (!site.free(x, z)) continue
    const q = kitAt(site, x, z, Math.sin(x), Math.cos(x))
    if (next() < 0.24) q.box(0, 0, 0, w, 3.4, 3, [RED, '#2c3f78', '#d9822b'][Math.floor(next() * 3)])
    else marquee(q, w, d, tall > 4 ? PALE : ['#e4e6e6', '#e4e6e6', '#dcd9ce'][Math.floor(next() * 3)])
  }
  // The six-sided roofs in the middle of the field.
  const hex = (x: number, z: number, r: number) => Array.from({ length: 6 }, (_, i): [number, number] => [x + Math.cos((i / 6) * Math.PI * 2) * r, z + Math.sin((i / 6) * Math.PI * 2) * r])
  const h = kitAt(site, 114, -262)
  for (const [x, z] of [[0, 0], [9, -5.2], [9, 5.2], [-9, 5.2], [0, 10.4], [0, -10.4]]) {
    h.prism(hex(x, z, 6), 3.6, 2.6, '#e2c9ce', 'plain', '#e2c9ce', hex(x, z, 0.3))
    h.box(x, 0, z, 0.3, 3.8, 0.3, '#c9cccc')
  }
  // Benches on dark boxes at the end of the lawn, looking to the stage.
  const b = kitAt(site, 178, -210, 0.47, 0.883)
  for (let i = 0; i < 5; i++) b.box(0, 0, 2.4 - i * 1.2, 66, 4.6 + i * 0.7, 1.2, i % 2 ? '#8b9195' : '#7b8185')
  b.box(0, 0, -4.4, 66, 8, 0.8, '#3a4a5a')
}

/** What stands on the hill at turn 1, by the turn 12 stand, over turn 13 and on the way from there. */
function hospitality(site: Site) {
  const see = (x: number, z: number, tx: number, tz: number) => {
    const d = Math.hypot(tx - x, tz - z)
    return kitAt(site, x, z, (tx - x) / d, (tz - z) / d)
  }
  suite(site, see(355, -455, 372, -420), 60, 17, { floors: 2, roof: PALE }, 3)
  // White decks in a row outside turns 13 and 14, stepping along the bend.
  const deckRow: readonly Pair[] = [[553, -206], [545, -180], [526, -160], [502, -148], [476, -141], [450, -137]]
  deckRow.forEach(([x, z], i) => {
    const c = site.course.survey(x, z)
    const p = site.course.at(c.progress)
    suite(site, see(x, z, p.x, p.z), 23, 9.5, { floors: 2, roof: PALE, storey: 3.3 }, 11 + i)
  })
  // The long tent with a scalloped roof by the pond.
  const t = kitAt(site, 201, -350, 1, 0)
  t.box(0, 0, 0, 44, 4.2, 14, '#d9dcdb', 'suite')
  for (let i = 0; i < 9; i++) t.roof(-19.5 + i * 4.9, 4.2, 0, 4.9, 1.9, 15, PALE, 1.8)
  // Tents on the hill, white and dark.
  for (const [x, z, w, d, dark] of [[322, 508, 13, 9, 0], [322, 528, 11, 7, 0], [342, 511, 8, 6, 0], [358, 512, 8, 6, 0], [381, 519, 8, 5, 0], [352, 537, 28, 18, 1], [272, 469, 34, 20, 0], [262, 539, 40, 18, 0]] as const) if (site.free(x, z)) marquee(kitAt(site, x, z, 0.24, -0.97), w, d, dark ? '#2b2e33' : PALE)
  // White tops of the smaller series between turns 11 and 13, dark ones among them, and a long hall.
  const next = random(5)
  for (let i = 0; i < 11; i++) for (const [ox, oz] of [[0, 0], [31, 14]]) {
    const [x, z] = [520 + i * 4.6 + ox, -376 + i * 14 + oz]
    if (!site.free(x, z) || next() < 0.1) continue
    const k = kitAt(site, x, z, 0.95, 0.31)
    k.box(0, 0, -8, 2.6, 3.8, 13, ['#e2e3e0', '#b3202b', '#24365f', '#e2e3e0', '#2b2e33'][Math.floor(next() * 5)])
    marquee(k.part(0, 0, 3.4), 10.5, 8, ['#e4e6e6', '#d9dcdc', '#a8323a'][Math.floor(next() * 3)])
  }
  // Dark boxes of the stage hands below the tower.
  for (const [x, z, w, d] of [[236, -48, 3, 12], [241, -36, 6, 8], [246, -27, 7, 5]] as const) kitAt(site, x, z, 0.4, 0.92).box(0, 0, 0, w, 3, d, '#3b3f44')
  hall(kitAt(site, 628, -270, 0.92, 0.39), 60, 17, 5.4, 3, PALE, PALE)
  // Behind the red rows of the fan village, tents in red and white.
  for (const [x, z, w, d, color] of [[36, 220, 18, 15, 0], [52, 229, 8, 8, 1], [60, 238, 8, 8, 1], [70, 244, 8, 8, 1], [98, 266, 16, 12, 0], [102, 288, 9, 12, 1], [72, 296, 18, 10, 0], [-62, 196, 0, 0, 0], [-110, 160, 12, 8, 0], [-96, 153, 9, 8, 1], [500, -114, 50, 15, 1], [462, -118, 9, 12, 1], [472, -148, 16, 9, 0], [504, -145, 16, 9, 0], [530, -149, 20, 9, 0], [587, 93, 9, 8, 0], [846, -150, 26, 11, 0], [818, -134, 20, 10, 0], [617, 55, 10, 8, 0], [625, 69, 11, 6, 0], [611, 74, 7, 6, 1], [-64, -302, 18, 8, 0], [-94, -286, 18, 8, 0], [-116, -270, 13, 11, 0]] as const) if (w && site.free(x, z)) marquee(kitAt(site, x, z, -0.605, 0.796), w, d, color ? '#b8242f' : PALE)
  // Long tables between them.
  for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) {
    const [x, z] = [8 + i * 9.5 + j * 5, 206 + i * 7.2 - j * 6.4 + 12]
    if (site.free(x, z)) kitAt(site, x, z, -0.605, 0.796).box(0, 0, 0, 5.4, 0.8, 0.9, '#7a5a3c')
  }
}

/** Banks of grass where people watch, all of them behind the barriers and the road that runs round behind those. */
const HILLS: Hill[] = [
  [7.8, 9.3, R, 36, 57, 0.72], [13.6, 16.4, R, 37, 55, 0.72], [16.4, 19.9, R, 32, 45, 0.6], [20.7, 21.4, R, 40, 58, 0.95],
  [36.4, 39, R, 34, 49, 0.7], [88.1, 91.3, R, 34, 53, 0.95],
]

/** Where they sit shoulder to shoulder, in two halves with a walk between them: the hill above turn 1, and the bank round the flag. */
const PACKED: Hill[] = [[9.3, 11.2, R, 33, 46, 3], [9.3, 11.2, R, 48.5, 64, 3], [27.3, 30.2, R, 31, 46, 3], [27.5, 30.2, R, 48, 63, 3]]

/** Asks about a place only once for everybody within two metres or so, as thousands sit there. */
function once(ask: (x: number, z: number) => boolean): (x: number, z: number) => boolean {
  const known = new Map<number, boolean>()
  return (x, z) => {
    const key = Math.round(x / 2.2) * 65536 + Math.round(z / 2.2)
    let yes = known.get(key)
    if (yes === undefined) known.set(key, (yes = ask(x, z)))
    return yes
  }
}

/** People keep off the roads and yards too. */
function offRoads(): (x: number, z: number) => boolean {
  const roads = areasOf(AUSTIN_LAND).flatMap((p) => ('area' in p && p.color !== AUSTIN_LAND.colors[2] ? [p.area] : [])).map((a) => Array.from({ length: a.length / 2 }, (_, i) => new THREE.Vector2(a[i * 2], a[i * 2 + 1]))).map((pts) => ({ pts, box: new THREE.Box2().setFromPoints(pts) }))
  const p = new THREE.Vector2()
  return (x, z) => !roads.some((r) => r.box.containsPoint(p.set(x, z)) && inside(r.pts, x, z))
}

/** Big screens: the place and what they face. */
const SCREENS: readonly (readonly [x: number, z: number, tx: number, tz: number])[] = [[392, 262, 450, 330], [500, -20, 640, -60], [806, -222, 800, -268], [388, -300, 300, -230], [30, -118, 60, -230]]

function build(site: Site): Span[] {
  edges(site)
  for (const { side, colors, rows } of RIBBONS) site.marks?.push({ color: colors[0], soft: false, band: band(side, ...rows) })
  stars(site)
  strips(site)
  kart(site)
  paddock(site)
  plaza(site)
  farWall(site)
  hospitality(site)
  // Rows of motorhomes along the straight, and the field full of cars outside turn 2.
  const row = (from: number, to: number, off: number): [number, number, number, number] => {
    const [a, b] = [at(site.course, from, off), at(site.course, to, off)]
    return [a.x, a.z, b.x, b.z]
  }
  campers(site, [[...row(52, 58, 36), 7.2, 0.82, true], [...row(58, 63.4, 36), 7.2, 0.88, true], [...row(52.6, 62, 50), 11, 0.42, true]], 3)
  carRows(site, [
    ...Array.from({ length: 17 }, (_, i) => [765 - i * 12.4, -66 + i * 17, 0.87, 0.493, 235 - i * 4.5, 0.6 - i * 0.012] as const),
    ...lot(-222, 104, -37.2, 130, 100, 0.5), ...lot(612, -606, 8, 170, 60, 0.6), ...lot(94, -490, 5, 80, 26, 0.6),
  ], 7)
  const clear = offRoads()
  const open = once((x, z) => clear(x, z) && site.free(x, z) && !site.gravel?.(x, z))
  const bank: Site = { ...site, free: open, gravel: undefined }
  hillside(bank, HILLS, 31, FANS, undefined, 0.3)
  hillside(bank, PACKED, 77, FANS, undefined, 0.2)
  horizon(site)
  return [
    ...show(site),
    ...mainStand(site),
    ...PYLONS.map((p) => pylon(site, p)),
    lapBoard(site),
    ...GANTRIES.map((g) => overhead(site, g)),
    ...BRIDGES.flatMap((b) => footbridge(site, b)),
    flagOfTexas(site),
    starsAndStripes(site),
    ...SCREENS.flatMap(([x, z, tx, tz]) => {
      const d = Math.hypot(tx - x, tz - z)
      return site.free(x, z) ? [screen(kitAt(site, x, z, (tx - x) / d, (tz - z) / d), 11, 6.2, 5)] : []
    }),
  ]
}

const near = (b: Block, x: number, z: number, within = 14) => {
  const c = b.box.getCenter(new THREE.Vector2())
  return Math.hypot(c.x - x, c.y - z) < within
}
/** Buildings of the map that ours take the place of. */
const TAKEN: readonly Pair[] = [[-104, 124], [273, -57], [234, -105], [351, -450], [125, 138], [165, 165], [108, 117], [-4, 30], [20, 50], [-31, 8], [-65, -6], [-99, -34], [44, -225], [12, -343], [150, -329], [60, -327], [272, 469], [261, 539], [350, 536], [-141, 131], [-131, 140], [-94, 168], [-172, 110], [287, -119], [224, -380], [222, -427], [204, -372], [-56, -49], [144, -226], [239, 114], [209, -145], [585, 98], [704, -205], [803, -194], [160, -110], [431, 274], [278, 108], [206, -46], [785, -322], [810, -395], [-72, -305], [-129, -278], [851, -419]]
function house(site: Site, b: Block): boolean {
  if (TAKEN.some(([x, z]) => near(b, x, z, 12))) return true
  if (near(b, -159, -53, 24)) garageHall(site, b)
  else if (near(b, 202, 240, 12)) clinic(site, b)
  else if (near(b, -278, -130, 24)) plain(site, b, '#3c4044')
  else plain(site, b, ['#d5d1c6', '#cdc8ba', '#c4bfb2'][Math.round(Math.abs(b.box.min.x)) % 3])
  return true
}

const lapBoardSolid = (course: Course): Block => {
  const p = at(course, BOARD.lap, -BOARD.off)
  return solid(course, p.x, p.z, p.dx, p.dz, 4, 1.2, BOARD.tall)
}
const solids = (course: Course): Block[] => [
  lapBoardSolid(course),
  ...showSolids(course),
  ...PYLONS.map(([x, z, tall]) => solid(course, x, z, 0, 1, 7, 5, tall)),
  ...[MAST, UNION].map(({ x, z, tall }) => solid(course, x, z, 0, 1, 2, 2, tall)),
  solid(course, 355, -455, 0.44, 0.9, 62, 18, 10),
  solid(course, 201, -350, 1, 0, 46, 16, 7),
]

/** Live oaks and cedars, low and dark, thick in the valleys: every one where the satellite shows it, and young trees in rows by the car parks. */
function trees(course: Course): Planted[] {
  const next = random(19)
  const wild = treesOf(AUSTIN_LAND, (x, z) => {
    const roll = next()
    return [x, z, roll < 0.55 ? 0.42 + next() * 0.3 : 0.34 + next() * 0.24, roll < 0.55 ? 'oak' : 'broadleaf']
  })
  return [
    ...wild.filter(([x, z]) => course.survey(x, z).away > 24),
    ...belts(course),
    ...planting(course, [
      [9, 0.3, 'broadleaf', -240, 50, -130, 134], [9, 0.3, 'broadleaf', -60, 204, 14, 256], [11, 0.32, 'broadleaf', -96, 176, -76, 200], [8, 0.32, 'oak', 30, -302, 78, -284], [8, 0.3, 'broadleaf', 142, -400, 142, -372], [8, 0.3, 'broadleaf', 156, -408, 156, -370],
      [7, 0.3, 'oak', 154, -318, 176, -306], [7, 0.3, 'oak', 150, -308, 172, -297], [12, 0.34, 'oak', 6, -300, 40, -262], [16, 0.32, 'broadleaf', -340, 60, -190, 176], [16, 0.32, 'broadleaf', -300, 200, -150, 312], [16, 0.32, 'broadleaf', -30, -470, 60, -500],
    ], [[640, 150, 34, 14, 0.5, 'oak'], [560, 150, 30, 12, 0.45, 'oak'], [1000, -150, 60, 40, 0.5, 'oak'], [300, 560, 70, 18, 0.45, 'oak']], 27, 24),
  ]
}

/** One name along each stretch of wall, as race week has it. */
const BOARDS: readonly (readonly [from: number, to: number, ad: number | null])[] = [
  [0, 6.6, AD.green], [6.6, 10.6, AD.blue], [10.6, 13.2, AD.green], [13.2, 16.4, AD.navy], [16.4, 21, AD.black], [21, 27.4, AD.navy], [27.4, 31, AD.blue], [31, 34.4, AD.black], [34.4, 38, AD.yellow], [38, 45, null], [45, 48, AD.yellow], [48, 60, null], [60, 64, AD.maroon], [64, 70.4, AD.green], [70.4, 75.6, AD.yellow], [75.6, 79, AD.green], [79, 82, AD.black], [82, 86, 0], [86, 91, AD.black], [91, 95, AD.navy], [95, 98, AD.blue], [98, 100, AD.green],
]
const TYRES: readonly (readonly [side: -1 | 1, from: number, to: number])[] = [[L, 15.8, 19.4], [L, 23.2, 25.6], [L, 28.8, 31.4], [L, 33.6, 34.4], [R, 21.5, 26.8], [R, 31.3, 33.8], [R, 39.5, 43], [L, 81.8, 90.2], [R, 91.8, 94.4], [L, 72.6, 74.6], [R, 77.2, 78.2]]
function board(lap: number, side: -1 | 1): number | 'tyres' | null {
  const l = ((lap % 100) + 100) % 100
  if (TYRES.some(([s, a, b]) => s === side && l > a && l < b)) return Math.floor(l * 3.2) % 4 === 0 ? BOARDS.find(([a, b]) => l >= a && l < b)![2] : 'tyres'
  return BOARDS.find(([a, b]) => l >= a && l < b)?.[2] ?? null
}

export const AUSTIN: Own = {
  gravel: GRAVEL, tarmac: TARMAC, paint: PAINT, stands, house, build, solids, trees, board, wall, pits,
  // Grass only grows between the painted edges of the road and the roads behind the barriers.
  bare: [...PAINT.flatMap((p) => ('band' in p ? [p.band] : [])), ...([L, R] as const).flatMap((side) => Array.from({ length: 50 }, (_, i) => [[0, i < 4 || i > 47 ? 20 : 8.7], [13, 60]].map(([a, b]) => band(side, [i * 2, a, b], [i * 2 + 2, a, b]))).flat())],
  concrete: '#b9b5aa',
  bridged: [20.4, 38.9, 81.25],
}
