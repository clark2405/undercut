import * as THREE from 'three'
import type { Course } from '../../engine/course'
import { type Block, fit } from '../env-buildings'
import type { Span } from '../env-far'
import { type Slice, slices } from '../env-stands'
import { AD, BAY, STOREY } from '../env-textures'
import { Kit, type P3, rect } from '../landmark-kit'
import { inside } from '../mesh'
import { FLOOR, frameAt, type PitTools } from '../pit-building'
import { random } from '../textures'
import { type Flat, lettering } from './lettering'
import type { Band, Grandstand, Own, Paint, Planted, Row, Site } from './own'
import { depthOf, straight, terrace, type Tier, topOf } from './terrace'

/**
 * Shanghai as it stands. Places were measured on a satellite picture laid over the map, and heights
 * and shapes taken from photographs. Offsets from the road are in metres from its middle.
 */

const [L, R] = [-1, 1] as const
const band = (side: -1 | 1, ...rows: Row[]): Band => ({ side, rows })

const GRAVEL: Band[] = [
  // Outside the first corner, which tightens into the snail.
  band(L, [10.35, 57, 84], [10.6, 57, 86], [11, 49, 74], [11.5, 44, 68], [12, 39, 63], [12.5, 32, 58], [13, 24, 46], [13.5, 21, 37], [14, 21, 32], [15, 20, 25]),
  band(R, [16.3, 14, 22], [17, 12, 24], [18, 12, 22], [18.6, 14, 20]),
  band(R, [19, 10, 33], [20, 11, 34], [21, 12, 35], [22, 13, 35], [23, 18, 35], [23.8, 28, 33]),
  band(L, [25, 9, 14], [25.5, 10, 18], [26, 10, 20], [28.3, 9, 20]),
  band(R, [27.6, 14, 30], [28, 11, 44], [28.6, 9, 40], [29.4, 9, 40], [29.8, 11, 44]),
  band(L, [29.7, 17, 28], [30.5, 16, 28], [31, 16, 24], [32.4, 14, 18]),
  band(L, [39.9, 12, 25], [41, 11, 26], [41.5, 13, 36], [42, 18, 44], [42.5, 29, 53], [43, 33, 53], [44, 32, 53], [45, 29, 48], [46, 28, 36]),
  band(R, [38, 56, 68], [39, 46, 78], [40, 44, 86], [41, 38, 82], [41.5, 33, 78], [42, 28, 72], [42.3, 13, 66], [42.7, 11, 58]),
  band(R, [47, 20, 28], [48, 20, 28]),
  band(R, [49, 18, 34], [49.5, 18, 37], [50.5, 18, 39], [51.8, 18, 35]),
  band(L, [58.7, 16, 24], [59, 13, 34], [59.5, 12, 42], [61, 12, 43], [63, 12, 47]),
  band(L, [63, 33, 54], [64, 33, 54], [65, 38, 55], [66, 35, 49], [67, 28, 41], [68, 22, 33], [69.4, 15, 20]),
  band(L, [87.75, 33, 52], [88.1, 28, 48], [88.6, 17, 33], [89, 12, 22], [89.5, 9.2, 17], [90.6, 9, 13]),
  band(R, [94.9, 36, 54], [95.8, 32, 46], [96.7, 27, 38]),
  band(R, [97, 18, 36], [98, 12, 28], [98.8, 10, 19]),
]

const TARMAC: Band[] = [
  band(L, [9.2, 8, 15], [9.8, 8, 34], [10.1, 8, 54], [10.35, 8, 57], [11, 8, 49], [11.5, 8, 44], [12, 8, 39], [12.5, 8, 32], [13, 8, 24], [13.5, 8, 21], [15, 8, 19]),
  band(R, [22.2, 9, 11], [23, 9, 17], [24, 9, 26], [25, 13, 26], [26, 12, 22], [27, 10, 21]),
  band(L, [28.2, 8, 12], [28.5, 8, 44], [28.8, 8, 62], [29.1, 8, 60], [29.3, 8, 20], [30, 8, 15], [32.4, 8, 13]),
  band(R, [34.9, 8, 10], [35.2, 8, 20], [35.6, 8, 33], [36.2, 8, 38], [37, 8, 50], [37.6, 8, 52], [38, 8, 50], [39, 8, 44], [40, 8, 43], [41, 9, 37], [41.5, 9, 32], [42, 9, 27], [42.4, 9, 12]),
  band(L, [42, 13, 18], [42.5, 11, 28], [43, 10, 32], [44, 10, 31], [45, 8, 28], [46, 8, 26], [47, 8, 23], [47.4, 8, 13]),
  band(R, [48.6, 8, 12], [49.2, 8, 17], [51.8, 8, 17]),
  band(R, [51.6, 47, 60], [53, 43, 58], [55, 34, 52], [57, 28, 46]),
  band(L, [63, 9, 32], [64, 9, 33], [65, 9, 37], [66, 9, 34], [67, 9, 27], [68, 9, 21], [69.4, 9, 14]),
  band(R, [62.9, 12, 28], [63.2, 9, 52], [63.6, 20, 60], [64.2, 38, 64], [65, 50, 66], [66, 46, 65], [68, 43, 61], [71.3, 38, 54]),
  // Straight on at the hairpin.
  band(L, [87.15, 8, 12], [87.35, 8, 40], [87.55, 8, 95], [87.8, 8, 100], [88, 8, 60], [88.3, 8, 27], [89, 8, 12]),
  band(R, [94.8, 9, 35], [95.8, 9, 31], [96.8, 9, 26]),
]

const [CONCRETE, PALE, LUSH, GREY, LOT] = ['#9f9789', '#b3ab9d', '#5f7a3a', '#75737a', '#858382']
const GREEN = '#1fb466'
const lane = (color: string, wide: number, ...path: number[]): Paint => ({ color, wide, path })

/** The lake of the paddock, from outline of its pieces on the map. */
const WATER = [-292, 118, -300, 96, -262, 57, -234, 38, -204, 12, -182, -2, -150, -4, -130, -26, -62, -28, -30, -8, -14, 8, -10, 38, -18, 56, -46, 58, -68, 68, -98, 80, -132, 76, -176, 92, -212, 94, -244, 103, -264, 108]
const lake = Array.from({ length: WATER.length / 2 }, (_, i) => new THREE.Vector2(WATER[i * 2], WATER[i * 2 + 1]))

/** Car parks: outlines, and the way their rows run in degrees. */
const LOTS: [turn: number, ...ring: number[]][] = [
  [8, -287, -1008, -200, -1008, -83, -975, 25, -908, 17, -867, -67, -875, -267, -900],
  [58, 142, -683, 175, -692, 283, -500, 200, -458, 142, -600],
  [58, 200, -458, 300, -483, 408, -300, 317, -258],
  [58, 350, -258, 425, -283, 550, -100, 458, -33],
  [58, 458, -33, 567, -67, 675, 83, 583, 150],
  [60, -1083, -383, -1025, -383, -950, -217, -1000, -192, -1075, -283],
  [60, -992, -192, -917, -200, -825, -33, -883, -8],
  [66, -867, 8, -808, -17, -742, 117, -747, 200],
  [4, 208, 500, 475, 567, 467, 667, 208, 650],
  [4, 483, 567, 767, 583, 767, 700, 483, 675],
  [56, 783, 517, 933, 492, 1033, 650, 783, 708],
  [56, 708, 333, 800, 317, 917, 483, 767, 508],
  [90, -583, 450, -358, 458, -367, 683, -467, 667],
]

/** Cars side by side in long rows, seen from above. */
function parked([turn, ...ring]: (typeof LOTS)[number], next: () => number): Paint[] {
  const pts = Array.from({ length: ring.length / 2 }, (_, i) => new THREE.Vector2(ring[i * 2], ring[i * 2 + 1]))
  const box = new THREE.Box2().setFromPoints(pts)
  const [middle, r] = [box.getCenter(new THREE.Vector2()), box.getSize(new THREE.Vector2()).length() / 2]
  const a = THREE.MathUtils.degToRad(turn)
  const [ux, uz] = [Math.cos(a), Math.sin(a)]
  const out: Paint[] = []
  for (let v = -r, k = 0; v < r; v += k++ % 2 ? 5.4 : 11) for (let u = -r; u < r; u += 3.1) {
    if (next() < 0.5) continue
    const [x, z] = [middle.x + ux * u - uz * v, middle.y + uz * u + ux * v]
    if (inside(pts, x, z)) out.push(lane(['#e6e6e4', '#e6e6e4', '#2b2d31', '#54585e', '#9a9da1', '#7b2529', '#2c4668'][Math.floor(next() * 7)], 2, x + uz * 1.6, z - ux * 1.6, x - uz * 1.6, z + ux * 1.6))
  }
  return out
}

const rails = Array.from({ length: 10 }, (_, i): Paint => {
  const d = i * 5 - 22
  return lane('#6d5d51', 1.8, -1050 + d, -100 + d, -983 + d, 33 - d * 0.4, -900 + d, 200 - d * 0.4, -800 + d, 350 - d * 0.5, -683, 483)
})

const lots = random(47)
/** The middle of the great plaza, and circles round it. */
const HALL = { x: -46, z: 567 }
const around = (r: number) => Array.from({ length: 61 }, (_, i) => [HALL.x + Math.cos((i / 30) * Math.PI) * r, HALL.z + Math.sin((i / 30) * Math.PI) * r]).flat()
const PAINT: Paint[] = [
  // Ring roads, with the canal roads to the east and south.
  lane(GREY, 15, -267, -1042, -333, -1008, -467, -917, -667, -800, -783, -767, -900, -700, -1017, -617, -1083, -517, -1092, -400, -1017, -233, -950, -67, -850, 67, -767, 200, -700, 317, -600, 433, -517, 567, -450, 700),
  lane(GREY, 15, -267, -1042, -133, -1017, 17, -933, 75, -817, 158, -683, 283, -517, 400, -367, 483, -200, 583, -33, 700, 133, 817, 317, 870, 400),
  lane(GREY, 11, -770, -430, -776, -300, -752, -180, -722, -60, -722, 40, -742, 130, -752, 210, -720, 300, -650, 384, -560, 440, -440, 432, -250, 400),
  // The driving school and the kart track.
  { color: '#5a5559', area: [-800, -783, -717, -808, -600, -833, -533, -808, -533, -717, -600, -633, -667, -600, -733, -583, -783, -600, -800, -667] },
  lane('#c9bda6', 5, -683, -700, -667, -742, -633, -775, -600, -783, -583, -742, -600, -700, -633, -683, -667, -683, -683, -700),
  lane('#d8c9a8', 9, -448, -754, -473, -771, -465, -800, -475, -825, -473, -846, -423, -875, -394, -892),
  lane('#5c5759', 8, -600, -588, -605, -567, -594, -554, -578, -553, -552, -554, -531, -541, -523, -517, -538, -494, -532, -471, -502, -458, -452, -442, -407, -421, -382, -404),
  lane('#5c5759', 8, -600, -588, -561, -592, -532, -617, -498, -640, -475, -646, -471, -633, -484, -612, -528, -588, -530, -567, -515, -555, -457, -554, -434, -546, -431, -525, -440, -500, -440, -479, -428, -468, -407, -474, -390, -462, -365, -454, -348, -429, -323, -431, -286, -438),
  // The dirt oval, where horses run.
  { color: '#6f7d3f', area: [-983, -533, -942, -555, -883, -558, -833, -525, -808, -433, -792, -333, -780, -233, -800, -183, -850, -167, -883, -208, -917, -300, -967, -400, -992, -467] },
  lane('#c9a86a', 13, -983, -533, -942, -555, -883, -558, -833, -525, -808, -433, -792, -333, -780, -233, -800, -183, -850, -167, -883, -208, -917, -300, -967, -400, -992, -467, -983, -533),
  ...rails,
  ...LOTS.flatMap((lot): Paint[] => [{ color: LOT, area: lot.slice(1) }, ...parked(lot, lots)]),
  // The great round plaza, with the joints in its paving.
  { color: '#b0aca2', area: around(218) },
  ...[122, 170, 214].map((r) => lane('#8f8c84', 2.2, ...around(r))),
  ...Array.from({ length: 8 }, (_, i) => lane('#8f8c84', 3, -46 + Math.cos(i * 0.785 + 0.26) * 80, 567 + Math.sin(i * 0.785 + 0.26) * 80, -46 + Math.cos(i * 0.785 + 0.26) * 216, 567 + Math.sin(i * 0.785 + 0.26) * 216)),
  // Paved yards: behind the pits, round the main stand and behind the two rows of umbrellas.
  { color: CONCRETE, area: [-364, 60, -330, 6, -262, 0, -205, -38, -150, -62, -30, -66, 70, -48, 118, 30, 96, 82, 60, 120, -300, 196, -352, 205] },
  { color: CONCRETE, area: [-378, 266, -330, 240, -312, 292, 66, 208, 58, 166, 100, 160, 210, 170, 270, 168, 345, 262, 420, 380, 408, 412, 372, 420, 300, 324, 258, 262, 120, 236, 110, 262, -60, 292, -250, 322, -372, 306] },
  // Behind the umbrellas: beds of clipped green in the paving, plots of dark red clay, and the joints of the slabs.
  ...[[161, 206, 198, 204, 200, 220, 163, 222], [206, 204, 262, 203, 264, 220, 208, 221], [272, 203, 286, 200, 300, 240, 288, 246], [312, 250, 322, 246, 352, 296, 342, 302], [364, 330, 374, 326, 408, 380, 398, 386], [382, 398, 392, 394, 404, 412, 394, 416]].map((area): Paint => ({ color: '#4f6a34', area })),
  ...Array.from({ length: 9 }, (_, i) => lane('#8b8477', 0.7, 232 + i * 17, 176 + i * 25, 208 + i * 17, 192 + i * 25)),
  { color: '#5a4346', area: [503, 124, 520, 113, 542, 165, 530, 184] },
  { color: '#5a4346', area: [604, 292, 624, 278, 656, 334, 638, 348] },
  // The lake under the houses of the teams, with its kerb of pale stone.
  lane('#b9b3a6', 3, ...WATER, WATER[0], WATER[1]),
  { color: '#263d3d', area: WATER },
  // The service road round the outside, along which the white cabins stand.
  lane(CONCRETE, 15, -154, -496, -201, -490, -279, -494, -326, -508, -376, -546, -400, -600, -409, -668, -408, -725, -390, -771, -348, -806, -300, -834, -227, -850, -99, -835, -50, -806, 0, -746, 61, -632, 118, -500, 192, -324, 261, -217, 329, -110, 393, -10, 452, 62, 498, 128, 566, 232, 626, 330, 672, 400, 694, 452, 684, 500, 640, 524, 563, 508, 500, 484, 440, 440, 408, 410),
  lane(CONCRETE, 13, -348, 282, -415, 328, -530, 358, -600, 366, -650, 346, -682, 300, -700, 238, -704, 170, -698, 105, -676, 50, -656, -10, -679, -121, -721, -229, -760, -338, -774, -462, -752, -504, -716, -518, -667, -514, -612, -480, -563, -440, -530, -396, -492, -340, -466, -280, -448, -237, -424, -190),
  // The road behind the gravel at the first corners, and the path that winds round the island in the snail.
  lane(PALE, 4.5, -396, 262, -470, 276, -598, 300, -628, 250, -645, 180, -640, 130, -618, 90, -580, 62, -530, 52, -480, 60, -444, 84, -430, 112, -428, 140, -438, 160),
  lane(PALE, 5, -498, 172, -494, 150, -499, 138, -513, 134, -530, 139, -540, 154, -541, 172, -535, 192, -522, 212, -504, 228, -482, 236, -462, 238),
  lane(PALE, 4, -498, 172, -499, 192, -490, 207, -468, 218, -440, 224, -410, 216, -390, 200, -376, 190),
  // Links between the legs of the track.
  lane(PALE, 4, -424, 62, -470, -20, -530, -110, -590, -200, -640, -290),
  lane(PALE, 4, -372, 190, -368, 120, -366, 60, -340, 10),
  lane(PALE, 4, -209, -704, -150, -616, -100, -540, -20, -420, 60, -300, 130, -205),
  // Bleached tarmac down the middle of the infield beside the back straight.
  { color: '#8f8b84', band: band(R, [71.4, 39, 54], [73, 34, 52], [75, 30, 49], [77, 26, 44], [80, 23, 41], [83, 19, 37], [86, 14, 33]) },
  { color: '#767779', band: band(R, [86, 14, 32], [86.8, 12, 27]) },
  // The yard for the smaller series.
  { color: '#928c85', area: [-425, -335, -300, -395, -190, -450, -160, -425, -180, -385, -215, -350, -262, -282, -330, -190, -375, -180, -405, -240] },
  // Grass that is watered and mown, along the main stand.
  { color: LUSH, band: band(L, [98.4, 8.2, 16.5], [106.4, 8.2, 16.5]) },
  { color: '#ab9058', area: [-536, 150, -526, 140, -513, 137, -502, 143, -497, 155, -500, 176, -498, 196, -488, 212, -470, 226, -482, 232, -504, 224, -522, 208, -534, 186, -538, 168] },
  // The painted run-off outside the first corners: a pale strip with ribs across it.
  { color: '#b4c4be', band: band(L, [9.55, 8, 15.5], [12, 8, 16], [13.4, 8, 14], [13.9, 8, 12.5]) },
  ...Array.from({ length: 48 }, (_, i): Paint => ({ color: '#8b9995', band: band(L, [9.6 + i * 0.089, 8, 15.8 - i * 0.05], [9.615 + i * 0.089, 8, 15.8 - i * 0.05]) })),
  { color: '#e8d21f', band: band(L, [28.62, 13, 34], [29.14, 13, 34]) },
  // Green strips where cars run wide over the kerbs.
  ...([[18.8, 20.6, L], [30, 31.8, L], [37.6, 40.4, L], [47.3, 48.3, R], [49.4, 51.4, L], [55.4, 57, L], [62.6, 65.8, L], [94.4, 96.2, L]] as const).map(([a, b, side]): Paint => ({ color: '#2fbf7a', band: band(side, [a, 7.8, 8.4], [a + 0.3, 7.8, 11.5], [b - 0.3, 7.8, 11.5], [b, 7.8, 8.4]) })),
  // The hairpin: green all the way round, with blue stripes at its edge.
  { color: GREEN, band: band(L, [86.7, 7.6, 8.5], [87.2, 7.6, 14], [87.5, 7.6, 31], [87.9, 7.6, 31], [88.3, 7.6, 25], [88.6, 7.6, 17], [89, 7.6, 12.5], [89.5, 7.6, 9.5], [90, 7.6, 8]) },
  ...[0, 1, 2, 3, 4].map((i): Paint => ({ color: '#2f7fd6', band: band(L, [88.4 + i * 0.17, 9.5, 20.5 - i * 2.5], [88.47 + i * 0.17, 9.5, 19.8 - i * 2.5]) })),
]

/** The two rows of umbrellas: the middle of the first and the last one, and the side the seats look to. */
const ROWS = [
  { from: [423, 94], to: [576, 339], side: L },
  { from: [313, 170], to: [484, 404], side: R },
] as const
const COUNT = 13
const RADIUS = 15.5
/** Metres from the front wall to the masts. */
const MAST = 15
const umbrellas = ROWS.flatMap(({ from, to }, row) => Array.from({ length: COUNT }, (_, i) => {
  const f = i / (COUNT - 1)
  // Every second one stands higher, so that their rims overlap.
  return { x: from[0] + (to[0] - from[0]) * f, z: from[1] + (to[1] - from[1]) * f, rim: (i + row) % 2 ? 24.2 : 21.2 }
}))

const MIXED = ['#d3222a', '#d3222a', '#d3222a', '#d3222a', '#ee6a2c', '#ee6a2c', '#ee6a2c', '#f6b61f', '#f6b61f', '#eadfc4']
const GOLD = ['#dcb95c', '#dcb95c', '#e6dcc2', '#e6dcc2', '#cf7443', '#ab3a3b']
/** Seats in patches of a few metres and rows, each of one colour with some strays. */
const patches = (list: string[], seed: number) => (along: number, row: number, tier: number) => {
  const patch = Math.floor(along / 8) * 7 + Math.floor(row * 3) * 131 + tier * 1031 + seed
  const stray = random(patch * 17 + Math.floor(row * 40) * 5 + Math.floor(along / 6))
  const roll = stray() < 0.8 ? random(patch)() : stray()
  return list[Math.floor(roll * list.length)]
}

const LOTUS: Tier[] = [{ lift: 3.4, walk: 0.6, deep: 7.4, rise: 3.8 }, { lift: 0.6, walk: 1.6, deep: 9.2, rise: 5 }]
const MAIN: Tier[] = [{ lift: 2.4, walk: 1.5, deep: 21, rise: 7 }, { lift: 3, walk: 3, deep: 24, rise: 11.5 }]
const LOW: Tier[] = [{ lift: 1.6, walk: 1, deep: 11, rise: 3.2 }, { lift: 0.8, walk: 1.8, deep: 11, rise: 3.4 }]

/** Lap positions of the two wings, and how far they reach to the left and the right of the road. */
const WINGS = [99.4, 6.14] as const
const [WING_L, WING_R] = [-80, 76]
const TOWER = { off: 47, r: 14 }
const SPAN = 14
const at = (course: Course, lap: number, off: number) => course.at((((lap / 100) % 1) + 1) % 1, off)

function block(course: Course, pts: THREE.Vector2[], h: number): Block {
  const low = pts.map((p) => course.survey(p.x, p.y))
  return { pts, h, base: Math.min(...low.map((s) => s.y)), away: low.map((s) => s.away), box: new THREE.Box2().setFromPoints(pts) }
}

/** The home crowd wears red, white and black. */
const RACEGOERS = ['#ffffff', '#fff1e6', '#ff8f82', '#ff8f82', '#6f6d73', '#6f6d73', '#ffb48a']

function grandstand(course: Course, run: Slice[], tiers: Tier[], seats: ReturnType<typeof patches>, full: number, seed: number, more = 1, packed = 0.93, open = false): Grandstand {
  const pts = [...run.map((s) => s.near), ...run.map((s) => s.far).reverse()]
  const tall = topOf(tiers)
  const b = block(course, pts, tall + more)
  return {
    block: b,
    plan: { runs: [run], base: b.base, tall, roofed: false, own: (out, crowd, bright) => terrace(out, crowd, { run, base: b.base, tiers, seats, full, bright, next: random(seed), concrete: open ? '#fff0d2' : '#d6ccb8', pitch: open ? 1.6 : 2, packed, open, stairs: open ? 4 : 3, shirts: RACEGOERS }) },
  }
}

/** The main stand reaches from the far side of one wing to that of the other. */
const FRONT = 17
const mainEnds = (course: Course, off: number) => [at(course, 99.15, -off), at(course, 106.39, -off)] as const

/** The middle rows of the two stands behind the gravel of the first corner, which are too far off to be found from the road. */
const OUTER = [[[-586, 334], [-618, 330], [-644, 306]], [[-650, 296], [-671, 254], [-684, 205], [-684, 155], [-672, 108]]].map((line) => line.map(([x, z]) => [x, z] as const))

/** Slices along a curve through these points, with the rows on both sides of it. */
function curved(line: readonly (readonly [number, number])[], deep: number, side: -1 | 1, step = 6): Slice[] {
  const curve = new THREE.CatmullRomCurve3(line.map(([x, z]) => new THREE.Vector3(x, 0, z)))
  const n = Math.round(curve.getLength() / step)
  return Array.from({ length: n + 1 }, (_, i) => {
    const [p, t] = [curve.getPointAt(i / n), curve.getTangentAt(i / n)]
    const [ox, oz] = [(-t.z * side * deep) / 2, (t.x * side * deep) / 2]
    return { near: new THREE.Vector2(p.x - ox, p.z - oz), far: new THREE.Vector2(p.x + ox, p.z + oz) }
  })
}

/** The red deck outside the long banked corner, by metres back from its front edge. */
const DECK = { deep: 14, low: 1, high: 6.2 }
const isBowl = (b: Block) => b.box.min.y < -400
const isFirst = (b: Block) => b.box.max.x < -380 && b.box.min.y > 90

function stands(course: Course, map: Block[]): Grandstand[] {
  const out: Grandstand[] = []
  const [a, b] = mainEnds(course, FRONT)
  out.push(grandstand(course, straight([a.x, a.z], [b.x, b.z], depthOf(MAIN), L, 7), MAIN, patches(MIXED, 5), 0.8, 11, 6, 0.42))
  ROWS.forEach(({ from, to, side }, i) => {
    const [dx, dz] = [to[0] - from[0], to[1] - from[1]]
    const long = Math.hypot(dx, dz)
    const [ux, uz] = [dx / long, dz / long]
    // Out of the front, towards the road.
    const [fx, fz] = [uz * side, -ux * side]
    const end = (p: readonly [number, number], by: number) => [p[0] + ux * by + fx * MAST, p[1] + uz * by + fz * MAST] as const
    out.push(grandstand(course, straight(end(from, -13), end(to, 13), depthOf(LOTUS), side), LOTUS, patches(GOLD, 40 + i * 9), 0.85, 21 + i, 1, 0.93, true))
  })
  for (const b of map) {
    if (isFirst(b)) {
      // Blue at the end by the pits, then violet, and red towards the first corner.
      const near = b.box.max.x > -450
      const colors = near ? ['#93324a', '#9a3a4c', '#55488a', '#474c8c'] : ['#474c8c', '#55488a', '#93324a', '#9c2c36']
      const far = OUTER.filter(([[x, z]]) => inside(b.pts, x, z)).map((line) => curved(line, depthOf(LOW), L))
      for (const run of far.length ? far : slices(course, b.pts)) if (run.length > 2) {
        const long = run.length * run[0].near.distanceTo(run[1].near)
        out.push(grandstand(course, run, LOW, (along) => colors[Math.min(3, Math.floor((along / long) * 4))], 0.6, 31 + out.length, 1, 0.45))
      }
    } else if (isBowl(b)) out.push({ block: { ...b, h: DECK.high }, plan: { runs: [], base: b.base, tall: DECK.high, roofed: false, own: () => {} } })
  }
  return out
}

const kitAt = (site: Site, x: number, z: number, fx = 0, fz = 1, bright = site.bright) => new Kit(site.out, site.lamps, { x, y: site.level(x, z), z, fx, fz, w: 1, d: 1, h: 1 }, bright, site.night)

/**
 * Only light off the straw reaches what faces down, and that is weak and yellow. Such faces are
 * painted this much brighter, in colours that are blue on their own.
 */
const UNDER = 6.5
const [LINING, CLOTH, SEAM] = ['#bcc9ff', '#cbc4cc', '#55525c']

/** Height of the lower plate of an umbrella under its rim, and of the ring its cables hang from above that. */
const CONE = 5.9
const HEAD = 5.4

/** One umbrella: a shallow white funnel hung by cables from its own tall mast. */
function umbrella(site: Site, k: Kit, rim: number, foot: number, turn: number) {
  const n = 24
  const [white, cloth, steel] = ['#ffffff', '#f6f3ea', '#ffffff']
  const hub = rim - CONE
  const p = (r: number, y: number, a: number): P3 => [Math.cos(a) * r, hub + y, Math.sin(a) * r]
  k.round(0, hub, 0, [[1.9, 0.3], [RADIUS - 0.2, 5.2]], cloth, n)
  // The rim is a thick white tube.
  k.round(0, hub, 0, [[RADIUS - 0.3, 5.05], [RADIUS, 5.35], [RADIUS - 0.15, CONE - 0.05], [RADIUS - 0.7, 5.6]], white, n)
  // Below, the cloth is darker towards the middle, and no two lengths of it catch the light the same.
  const shade = (hex: string, by: number) => new THREE.Color(hex).multiplyScalar(UNDER * by)
  site.out.kind = 0
  for (let i = 0; i < n; i++) {
    const [a, b] = [turn + (i / n) * Math.PI * 2, turn + ((i + 1) / n) * Math.PI * 2]
    const by = [1, 0.93, 1.03, 0.96][i % 4]
    site.out.quad(k.at(p(2, 0.22, a)), k.at(p(RADIUS - 0.2, 5.08, a)), k.at(p(RADIUS - 0.2, 5.08, b)), k.at(p(2, 0.22, b)), shade(CLOTH, 0.62 * by), undefined, shade(CLOTH, by))
    if (i % 2 === 0) {
      const c = b + (Math.PI * 2) / n
      site.out.quad(k.at(p(0.6, 0, a)), k.at(p(2.15, 0, a)), k.at(p(2.15, 0, c)), k.at(p(0.6, 0, c)), shade(CLOTH, 0.7))
    }
    const across = (q: number, h: number, e: number): P3 => [Math.cos(a) * q - Math.sin(a) * e, hub + h, Math.sin(a) * q + Math.cos(a) * e]
    site.out.quad(k.at(across(2, 0.12, -0.07)), k.at(across(RADIUS - 0.3, 5, -0.07)), k.at(across(RADIUS - 0.3, 5, 0.07)), k.at(across(2, 0.12, 0.07)), shade(SEAM, 1))
  }
  // The plate at the bottom on its thin column, and the mast: a tube up to the cables and a long needle over them.
  k.round(0, foot, 0, [[0.62, 0], [0.62, hub - foot]], '#dedad0', 8)
  k.round(0, hub, 0, [[2.15, 0], [2.15, 0.35]], '#dedad0', 12)
  const top = CONE + HEAD
  k.round(0, hub, 0, [[0.6, 0.3], [0.58, top - 0.1], [0.78, top], [0.5, top + 0.25], [0.17, top + 5.1], [0.27, top + 5.3]], white, 6)
  for (let i = 0; i < 16; i++) {
    // They come in pairs.
    const a = turn + ((i + (i % 2 ? -0.28 : 0.28)) / 16) * Math.PI * 2
    const [head, end] = [p(0.6, top, a), p(RADIUS - 0.35, CONE - 0.1, a)]
    const [ex, ez] = [-Math.sin(a) * 0.055, Math.cos(a) * 0.055]
    k.quad([head[0] - ex, head[1], head[2] - ez], [end[0] - ex, end[1], end[2] - ez], [end[0] + ex, end[1], end[2] + ez], [head[0] + ex, head[1], head[2] + ez], steel)
    k.quad(head, end, [end[0], end[1] + 0.11, end[2]], [head[0], head[1] + 0.11, head[2]], steel)
  }
  // Floodlights in groups of three on the rim.
  for (const a of [turn + 0.35, turn + 2.2, turn + 4.1]) for (const d of [-0.09, 0, 0.09]) {
    const [x, y, z] = p(RADIUS - 0.4, CONE, a + d)
    // Two crossed panes are enough of a lamp at this height.
    k.quad([x - 0.32, y + 0.3, z], [x + 0.32, y + 0.3, z], [x + 0.32, y + 1.1, z], [x - 0.32, y + 1.1, z], '#777d82')
    k.quad([x, y + 0.3, z - 0.32], [x, y + 0.3, z + 0.32], [x, y + 1.1, z + 0.32], [x, y + 1.1, z - 0.32], '#70767b')
  }
}

/** A frame at a lap position: +x to the right of the road, and +z back along it. */
const frame = (site: Site, lap: number, bright = site.bright) => {
  const p = at(site.course, lap, 0)
  return new Kit(site.out, site.lamps, { x: p.x, y: p.y, z: p.z, fx: -p.dx, fz: -p.dz, w: 1, d: 1, h: 1 }, bright, site.night)
}

/** Height of the underside and the top of a wing, `off` metres to the right of the road. */
function lens(off: number): [low: number, high: number] {
  const f = ((off - WING_L) / (WING_R - WING_L)) * 2 - 1
  // Deepest over the road, and thin at both ends.
  const deep = 1.4 + 7.8 * (1 - Math.abs(f) ** 2.2)
  const low = 28.2 + 1.5 * Math.abs(f) ** 5
  return [low, low + deep]
}
/** Its windows: one long one over the road, and a slit towards either end. */
const PANES = [[-38, 26, 0.4], [38, 56, 0.34], [-66, -50, 0.34]] as const
const pane = (x: number) => {
  for (const [from, to, tall] of PANES) if (x >= from && x <= to) return tall * Math.min(1, 3 * (1 - Math.abs((x - (from + to) / 2) / ((to - from) / 2)) ** 2.6))
  return 0
}

/** One of the two buildings shaped like a wing that hang over the straight, on a glass drum and the end of the stand. */
function wing(k: Kit, lit: Kit, shaded: Kit) {
  const [shell, roof, belly, glass, line] = ['#e2e5e6', '#b9c0c6', LINING, '#62a593', '#e6ebea']
  const n = 52
  const half = (off: number) => SPAN * Math.min(1, 0.12 + (WING_R - off) / 52, 0.7 + (off - WING_L) / 40)
  for (let i = 0; i < n; i++) {
    const [a, b] = [i, i + 1].map((j) => WING_L + ((WING_R - WING_L) * j) / n)
    const [[a0, a1], [b0, b1]] = [lens(a), lens(b)]
    const [p, q] = [half(a), half(b)]
    const tint = i % 2 ? roof : '#b2bac0'
    k.quad([a, a1 + 0.6, 0], [b, b1 + 0.6, 0], [b, b1, q], [a, a1, p], tint)
    k.quad([a, a1 + 0.6, 0], [b, b1 + 0.6, 0], [b, b1, -q], [a, a1, -p], tint)
    lit.quad([a, a0, -p], [b, b0, -q], [b, b0, q], [a, a0, p], belly)
    const [oa, ob] = [pane(a), pane(b)]
    for (const s of [-1, 1]) {
      const strip = (fa: number, ga: number, fb: number, gb: number, color: string, out = 0) => {
        const y = (l: number, h: number, f: number) => l + (h - l) * f
        // The white face that cars drive up to has the sun behind it.
        const kit = s > 0 && color === shell ? shaded : k
        kit.quad([a, y(a0, a1, fa), s * (p + out)], [b, y(b0, b1, fb), s * (q + out)], [b, y(b0, b1, gb), s * (q + out)], [a, y(a0, a1, ga), s * (p + out)], color)
      }
      if (!oa && !ob) strip(0, 1, 0, 1, shell)
      else {
        strip(0, 0.5 - oa / 2, 0, 0.5 - ob / 2, shell)
        // The floor and the people behind the glass show as a dark band along its middle.
        for (const [low, high, color] of [[-0.5, -0.18, glass], [-0.18, 0.16, '#263437'], [0.16, 0.5, glass]] as const) strip(0.5 + oa * low, 0.5 + oa * high, 0.5 + ob * low, 0.5 + ob * high, color, -0.2)
        strip(0.5 + oa / 2, 1, 0.5 + ob / 2, 1, shell)
        if (oa) {
          const [low, high, z] = [a0 + (a1 - a0) * (0.5 - oa / 2), a0 + (a1 - a0) * (0.5 + oa / 2), s * (p - 0.1)]
          k.quad([a - 0.09, low, z], [a + 0.09, low, z], [a + 0.09, high, z], [a - 0.09, high, z], line)
        }
      }
    }
  }
  for (const x of [WING_L, WING_R]) {
    const [[low, high], w] = [lens(x), half(x)]
    k.quad([x, low, -w], [x, low, w], [x, high, w], [x, high, -w], shell)
  }

  // The drum: dark green glass with thin lines round it, and a ring set back under the wing.
  const { off, r } = TOWER
  k.cylinder(off, 0, 0, r, 25.4, '#4a6a6b', 30)
  k.cylinder(off, 25.4, 0, r - 1.6, 3.2, '#6fae9a', 24)
  for (let i = 0; i < 15; i++) {
    const floor = i % 2 === 0
    k.round(off, 1.4 + i * 1.72, 0, [[r + 0.1, 0], [r + 0.1, floor ? 0.27 : 0.11]], floor ? '#8fa19f' : '#6d8583', 24)
  }
  for (let i = 0; i < 40; i++) {
    const [a, b] = [i, i + 0.055].map((j) => (j / 40) * Math.PI * 2)
    const up = (angle: number, y: number): P3 => [off + Math.cos(angle) * (r + 0.09), y, Math.sin(angle) * (r + 0.09)]
    k.quad(up(a, 1.2), up(b, 1.2), up(b, 25.2), up(a, 25.2), '#5c7d7a')
  }
}

/** The open end of the main stand under the outer edge of a wing: columns and floors of concrete, with glass between some. `out` is the way it looks. */
function standEnd(k: Kit, out: -1 | 1) {
  const [concrete, z] = ['#b9b4a9', out * (SPAN + 0.7)]
  const top = (x: number) => Math.min(27, 1 + (x - FRONT) * 0.42)
  for (let x = 24; x <= 74; x += 7) k.box(-x, 0, z, 1.1, x > 66 ? 27.6 : top(x), 1.1, concrete)
  for (const y of [4.5, 9, 13.5, 18, 22.5]) {
    const x = FRONT + (y + 1) / 0.42
    if (x < 70) k.box(-(x + 74) / 2, y, z, 74 - x, 0.5, 1, '#a5a096')
  }
  k.quad([-73, 4.9, z * 0.985], [-45, 4.9, z * 0.985], [-45, 13.4, z * 0.985], [-73, 13.4, z * 0.985], '#5b8f84')
  // Stairs in a white frame on the corner, and the red drum beside them.
  for (let y = 0; y < 26; y += 3.7) {
    k.box(-79, y + 3.2, out * (SPAN - 5), 6.4, 0.4, 9, '#e2e0da')
    k.beam([-82, y, out * (SPAN - 9)], [-82, y + 3.4, out * (SPAN - 1)], 0.5, '#d6d3cb')
  }
  for (const dz of [-9.3, -0.7]) k.box(-82, 0, out * (SPAN + dz), 0.7, 27, 0.7, '#e2e0da')
  k.cylinder(-79, 0, out * (SPAN - 15), 4, 28.2, '#c8202c', 18)
}

/** The roof of the main stand: one long flat plate from wing to wing, carried from behind. */
function mainRoof(site: Site) {
  const { course } = site
  const [a, b] = mainEnds(course, 0)
  const long = Math.hypot(b.x - a.x, b.z - a.z)
  const stand = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, fx: -a.dx, fz: -a.dz, w: 1, d: 1, h: 1 }
  const [k, under] = [site.bright, UNDER].map((bright) => new Kit(site.out, site.lamps, stand, bright, site.night))
  const half = long / 2 - SPAN * 2 + 1.5
  // Over its last metres the plate swells to the full depth of the wing and runs into it.
  const NECK = 16
  const plate = half - NECK
  const [edge, concrete] = ['#e3e6e8', '#a9a9a4']
  // Across: metres left of the road and height, from the front edge to the back.
  const shape: [number, number][] = [[17, 32.4], [30, 33.2], [48, 32.8], [64, 31.4], [80, 29.2]]
  const n = 26
  for (let i = 0; i < n; i++) {
    const [z0, z1] = [i, i + 1].map((j) => -plate + (plate * 2 * j) / n)
    for (let j = 0; j + 1 < shape.length; j++) {
      const [[x0, y0], [x1, y1]] = [shape[j], shape[j + 1]]
      k.quad([-x0, y0, z0], [-x0, y0, z1], [-x1, y1, z1], [-x1, y1, z0], i % 2 ? '#a3adb8' : '#9ba6b1')
      const deep = j === 0 ? [1, 1.9] : [1.9, 1.9]
      under.quad([-x0, y0 - deep[0], z0], [-x0, y0 - deep[0], z1], [-x1, y1 - deep[1], z1], [-x1, y1 - deep[1], z0], i % 2 ? LINING : '#b5c2f6')
    }
    k.quad([-17, 31.4, z0], [-17, 31.4, z1], [-17, 32.4, z1], [-17, 32.4, z0], edge)
    k.quad([-80, 27.3, z0], [-80, 27.3, z1], [-80, 29.2, z1], [-80, 29.2, z0], edge)
    // The joints between its sheets.
    for (const [x0, y0, x1, y1] of [[17.2, 31.33, 30, 31.23], [30, 31.23, 48, 30.83], [48, 30.83, 64, 29.43], [64, 29.43, 79.5, 27.23]]) under.quad([-x0, y0, z0 - 0.07], [-x0, y0, z0 + 0.07], [-x1, y1, z0 + 0.07], [-x1, y1, z0 - 0.07], '#8e98c0')
  }
  const full: [number, number][] = shape.map(([x], j) => {
    const [low, high] = lens(j === 0 ? -x : Math.max(-x, WING_L + 1))
    return [low + 0.15, high - 0.05]
  })
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const [f, g] = [i, i + 1].map((k) => THREE.MathUtils.smoothstep(k / 4, 0, 1))
    const [z0, z1] = [s * (plate + (NECK * i) / 4), s * (plate + (NECK * (i + 1)) / 4)]
    const up = (j: number, t: number) => shape[j][1] + (full[j][1] - shape[j][1]) * t
    const down = (j: number, t: number) => shape[j][1] - (j ? 1.9 : 1) + (full[j][0] - shape[j][1] + (j ? 1.9 : 1)) * t
    for (let j = 0; j + 1 < shape.length; j++) {
      const [x0, x1] = [shape[j][0], shape[j + 1][0]]
      k.quad([-x0, up(j, f), z0], [-x0, up(j, g), z1], [-x1, up(j + 1, g), z1], [-x1, up(j + 1, f), z0], '#a7b0ba')
      under.quad([-x0, down(j, f), z0], [-x0, down(j, g), z1], [-x1, down(j + 1, g), z1], [-x1, down(j + 1, f), z0], LINING)
    }
    for (const j of [0, shape.length - 1]) k.quad([-shape[j][0], down(j, f), z0], [-shape[j][0], down(j, g), z1], [-shape[j][0], up(j, g), z1], [-shape[j][0], up(j, f), z0], edge)
  }
  // The back of the stand: a tall open frame of concrete with floors and stairs in between.
  const ribs = Math.round((half * 2) / 8)
  for (let i = 0; i <= ribs; i++) {
    const z = -half + 1 + ((half * 2 - 2) * i) / ribs
    k.box(-76.4, 0, z, 2.2, 27.4, 1, concrete)
  }
  for (const y of [4, 8, 12, 16, 20]) k.box(-74, y, 0, 6.6, 0.55, half * 2 - 2, '#b8b7b1')
  for (const s of [-1, 1]) k.box(-81, 0, s * (half - 20), 6, 25, 7, '#bdbbb4', 'concrete')
  for (const z of [-90, -30, 30, 90]) {
    k.beam([-78.6, 0, z - 9], [-78.6, 8, z + 9], 1.3, '#c4c2bb')
    k.beam([-78.6, 8, z + 9], [-78.6, 16, z - 9], 1.3, '#c4c2bb')
  }
}

/** Height of the decks and the walks over the lake. */
const DECK_UP = 1.7

/** A house of the teams: two low floors of glass on stilts in the water, under a wide pale roof. */
function pavilion(site: Site, b: Block) {
  const f = fit(b.pts)
  const k = new Kit(site.out, site.lamps, { x: f.x, y: b.base, z: f.z, fx: -f.uz, fz: f.ux, w: f.long, d: f.wide, h: 7 }, site.bright, site.night)
  const [w, d] = [f.long - 3.8, f.wide - 3.8]
  k.box(0, DECK_UP - 0.4, 0, w + 3.4, 0.4, d + 3.4, '#c3bcae')
  for (const x of [-1, -0.33, 0.33, 1]) for (const z of [-1, 1]) k.box(x * (w / 2 + 1), -0.5, z * (d / 2 + 1), 0.5, DECK_UP + 0.1, 0.5, '#d8d4ca')
  k.box(0, DECK_UP, 0, w, 6.2, d, '#e4e6e4', 'suite')
  k.box(0, DECK_UP + 2.9, 0, w + 0.5, 0.35, d + 0.5, '#d9dbd8')
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(x * (w / 2 + 1.1), DECK_UP, z * (d / 2 + 1.1), 0.35, 6.2, 0.35, '#c9c7c0')
  const eave = rect(0, 0, f.long + 1.2, f.wide + 1.2)
  k.prism(eave, DECK_UP + 6.2, 0.4, '#d9dbda')
  k.prism(eave, DECK_UP + 6.6, 1.1, '#cfd4d6', 'plain', '#d3d7d9', rect(0, 0, f.long * 0.3, f.wide * 0.3))
}

/** The small white houses along the service road. */
function cabin(site: Site, b: Block) {
  const f = fit(b.pts)
  const k = new Kit(site.out, site.lamps, { x: f.x, y: b.base, z: f.z, fx: -f.uz, fz: f.ux, w: f.long, d: f.wide, h: 5 }, site.bright, site.night)
  k.box(0, 0, 0, f.long, 3.4, f.wide, '#efefea', 'hut')
  k.prism(rect(0, 0, f.long + 1, f.wide + 1), 3.4, 1.3, '#f3f2ee', 'plain', '#f3f2ee', rect(0, 0, f.long * 0.6, 0.6))
  k.box(f.long / 2 + 1.6, 0, 0, 2.4, 2.4, f.wide * 0.6, '#5d6264')
}

/** The sheds of the metro depot: long bays side by side, with roofs of blue and white sheet. */
const DEPOT = [[-1136, 221], [-1012, 428], [-865, 340], [-991, 134]].map(([x, z]) => new THREE.Vector2(x, z))
function depot(site: Site) {
  const f = fit(DEPOT)
  const k = kitAt(site, f.x, f.z, -f.uz, f.ux)
  k.box(0, 0, 0, f.long, 7.5, f.wide, '#d5d8d8', 'shed')
  const bays = Math.max(3, Math.round(f.wide / 16))
  for (let i = 0; i < bays; i++) {
    const z = -f.wide / 2 + ((i + 0.5) * f.wide) / bays
    k.roof(0, 7.5, z, f.long + 1, 2.6, f.wide / bays, i % 4 === 3 ? '#dfe2e3' : '#6f97d6')
  }
}

/** Workshops and halls with a coloured roof. */
function hall(site: Site, b: Block, roof: string, wall: string) {
  const f = fit(b.pts)
  const k = new Kit(site.out, site.lamps, { x: f.x, y: b.base, z: f.z, fx: -f.uz, fz: f.ux, w: f.long, d: f.wide, h: b.h }, site.bright, site.night)
  k.box(0, 0, 0, f.long, b.h - 1.5, f.wide, wall, 'shed')
  k.roof(0, b.h - 1.5, 0, f.long + 1, 2.4, f.wide + 1, roof)
}

const LAKE = [-318, 128, -262, 52, -170, -22, -60, -58, 8, -30, 14, 60, -20, 78, -180, 112]
const pond = Array.from({ length: LAKE.length / 2 }, (_, i) => new THREE.Vector2(LAKE[i * 2], LAKE[i * 2 + 1]))

function house(site: Site, b: Block): boolean {
  const size = Math.abs(THREE.ShapeUtils.area(b.pts))
  const { x, y: z } = b.box.getCenter(new THREE.Vector2())
  // The stalls put up on the plaza for shows are not there on race day.
  if (Math.hypot(x - HALL.x, z - HALL.z) < 215) return true
  if (size > 180 && size < 460 && inside(pond, x, z)) pavilion(site, b)
  else if (x < -700 && z > -230 && z < -20 && b.h > 6.5) hall(site, b, x < -790 ? '#dfe0dc' : '#a8402f', '#cfc8ba')
  else if (x > 590 && x < 740 && z > 160 && z < 320) hall(site, b, size > 2000 ? '#3c6fc4' : '#b9bdc0', '#d6d8d6')
  else if (x > -430 && x < -150 && z > -460 && z < -180) hall(site, b, '#e8e8e4', '#e3e2dd')
  else if (size < 320 && b.h < 9) cabin(site, b)
  else if (b.h < 11) hall(site, b, '#e6e6e2', '#d9d6cd')
  else return false
  return true
}

/** Walks on low posts that join the houses of the paddock, from the middle of one to the next. */
const WALKS = [
  [-294, 117, -271, 103, -246, 103, -218, 96, -196, 85, -168, 89, -146, 78, -109, 69, -83, 71, -60, 60, -38, 48, -14, 49],
  [-266, 66, -236, 65, -192, 48, -171, 43, -146, 40, -116, 28, -87, 14, -57, 20, -26, 20], [-217, 32, -176, 9, -146, 13, -128, -22, -84, -20, -48, -14, -26, 20],
  [-246, 103, -236, 65, -217, 32], [-196, 85, -192, 48, -176, 9], [-109, 69, -116, 28, -146, 13], [-60, 60, -57, 20, -48, -14], [-87, 14, -84, -20],
]
function walks(site: Site) {
  for (const line of WALKS) for (let i = 2; i < line.length; i += 2) {
    const [x0, z0, x1, z1] = line.slice(i - 2, i + 2)
    const long = Math.hypot(x1 - x0, z1 - z0)
    const k = kitAt(site, (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / long, (z1 - z0) / long)
    k.box(0, DECK_UP - 0.3, 0, 2.6, 0.28, long, '#cfc9bc')
    for (const s of [-1, 1]) k.quad([s * 1.25, DECK_UP + 0.85, -long / 2], [s * 1.25, DECK_UP + 0.85, long / 2], [s * 1.25, DECK_UP + 0.97, long / 2], [s * 1.25, DECK_UP + 0.97, -long / 2], '#e4e6e4')
    for (let z = -long / 2 + 3; z < long / 2; z += 7) k.box(0, -0.5, z, 1.6, DECK_UP + 0.2, 0.4, '#d8d4ca')
  }
}

/** Behind the umbrella stands on race day: white tents of the stalls, and people between them. */
function fair(site: Site) {
  const next = random(37)
  const white = new THREE.Color('#ffffff')
  const [ux, uz] = [0.59, 0.81]
  for (let i = 0; i < 15; i++) {
    const m = i * 17
    const [x, z] = [262 + ux * m, 214 + uz * m]
    if ([[-5, -5], [5, -5], [5, 5], [-5, 5]].every(([a, b]) => site.free(x + a, z + b))) {
      const k = kitAt(site, x, z, ux, uz)
      k.box(0, 0, 0, 6, 2.6, 6, ['#f0efec', '#f0efec', '#c8323a', '#2f6b57'][Math.floor(next() * 4)])
      k.prism(rect(0, 0, 6.8, 6.8), 2.6, 2.2, '#f6f5f2', 'plain', '#f6f5f2', rect(0, 0, 0.4, 0.4))
    }
    for (let j = 0; j < 3; j++) {
      const [u, v] = [m + next() * 14, 3 + next() * 14]
      const [px, pz] = [250 + ux * u + uz * v, 224 + uz * u - ux * v]
      if (!site.free(px, pz)) continue
      const [y, a, row] = [site.level(px, pz), next() * 3.14, (Math.floor(next() * 4) + 1) / 4]
      const [ex, ez] = [Math.cos(a) * 3, Math.sin(a) * 3]
      site.seats.quad([px - ex, y, pz - ez], [px + ex, y, pz + ez], [px + ex, y + 1.7, pz + ez], [px - ex, y + 1.7, pz - ez], white, [i / 2, 1 - row, i / 2 + 0.5, 1 - row, i / 2 + 0.5, 1.246 - row, i / 2, 1.246 - row])
    }
  }
}

/** Containers, tents and lorries of the smaller series, in rows across their yard. */
function yard(site: Site) {
  const next = random(71)
  const ring = [-420, -330, -300, -390, -200, -436, -188, -395, -225, -345, -272, -280, -332, -200, -372, -190, -400, -240]
  const pts = Array.from({ length: ring.length / 2 }, (_, i) => new THREE.Vector2(ring[i * 2], ring[i * 2 + 1]))
  const [ux, uz] = [Math.cos(-0.45), Math.sin(-0.45)]
  for (let v = -110; v < 120; v += 11) for (let u = -130; u < 130; u += 14.5) {
    const [x, z] = [-305 + ux * u - uz * v, -312 + uz * u + ux * v]
    if (next() < 0.12 || !inside(pts, x, z)) continue
    if (site.course.survey(x, z).away < 36 || ![[-7, -3], [7, -3], [7, 3], [-7, 3], [0, 0]].every(([a, b]) => site.free(x + ux * a - uz * b, z + uz * a + ux * b))) continue
    const k = kitAt(site, x, z, -uz, ux)
    const roll = next()
    if (roll < 0.3) {
      k.box(0, 0, 0, 10, 2.6, 6, '#f0efec')
      k.prism(rect(0, 0, 10.6, 6.6), 2.6, 1.9, '#f6f5f2', 'plain', '#f6f5f2', rect(0, 0, 0.4, 0.4))
    } else k.box(0, 0, 0, 12, roll > 0.85 ? 5.4 : 2.8, roll < 0.5 ? 5.6 : 2.6, ['#e8e8e4', '#e8e8e4', '#b33a32', '#3b5f94', '#cfd0cc'][Math.floor(next() * 5)])
  }
}

/**
 * The town all round, which the map leaves out: blocks of flats in groups of one design to the north
 * and east, and halls and scattered towers elsewhere. Bearing, spread in degrees, metres from the
 * middle of the circuit, height, how many, how wide, and what they look like.
 */
const FLATS: [bearing: number, spread: number, away: number, high: number, count: number, wide: number, color: string, layer: 'balcony' | 'office' | 'glass'][] = [
  [350, 13, 2150, 90, 22, 28, '#bcb19e', 'balcony'], [2, 11, 1700, 71, 26, 31, '#c3bfb2', 'balcony'], [12, 10, 2240, 112, 24, 24, '#afbcc8', 'office'],
  [22, 10, 1620, 81, 32, 31, '#beb29c', 'balcony'], [31, 9, 1980, 117, 28, 25, '#aab9c6', 'balcony'], [39, 9, 1580, 90, 30, 30, '#bbad98', 'balcony'],
  [47, 9, 2150, 120, 28, 26, '#b2bfca', 'office'], [54, 8, 1700, 102, 28, 28, '#c1baac', 'balcony'], [61, 8, 2320, 137, 26, 28, '#a5baca', 'glass'],
  [68, 9, 1640, 98, 32, 31, '#beb5a3', 'balcony'], [76, 9, 1980, 120, 28, 25, '#a5b3c0', 'balcony'], [84, 9, 1700, 105, 28, 31, '#bfb5a2', 'balcony'],
  [93, 10, 2240, 122, 25, 28, '#acbecc', 'glass'], [102, 10, 1870, 93, 26, 30, '#c1bcae', 'balcony'], [114, 13, 2320, 98, 22, 26, '#b4bec7', 'office'],
  [35, 32, 3150, 150, 20, 32, '#aebcca', 'office'], [85, 40, 3250, 150, 22, 32, '#b1bdca', 'glass'],
  // The blocks of the older town, lower and nearer, close the horizon to the west and the north.
  [338, 22, 2350, 58, 22, 30, '#c0baac', 'balcony'], [312, 18, 2650, 66, 16, 28, '#b3bcc4', 'office'], [285, 26, 2500, 56, 26, 30, '#c2bbac', 'balcony'], [258, 26, 2300, 62, 24, 28, '#b9bfc2', 'balcony'],
  [232, 26, 2450, 54, 26, 30, '#c4bcab', 'balcony'], [208, 24, 2500, 60, 22, 28, '#b4bdc5', 'office'],
  [140, 22, 3200, 86, 16, 28, '#b9b7ae', 'balcony'], [172, 24, 3300, 90, 16, 30, '#b0bcc7', 'office'], [205, 20, 2700, 68, 18, 32, '#bdb7a9', 'balcony'],
  [232, 18, 3000, 95, 16, 28, '#acbac6', 'office'], [262, 22, 3300, 81, 16, 30, '#bab4a6', 'balcony'], [292, 20, 3500, 86, 13, 30, '#b1bdc7', 'balcony'], [325, 20, 3400, 79, 15, 30, '#bcb8ac', 'balcony'],
]
const HALLS: [bearing: number, spread: number, away: number, count: number][] = [[345, 40, 1900, 26], [18, 20, 1800, 12], [128, 30, 1700, 18], [180, 40, 2500, 22], [262, 50, 1600, 38], [340, 30, 1500, 14], [230, 40, 1900, 20], [75, 40, 1750, 14], [305, 20, 2100, 12]]
/** Rows of houses and low flats: how far they reach, and how many rows. */
const STREETS: [bearing: number, spread: number, near: number, far: number, count: number][] = [
  [222, 44, 1400, 2200, 112], [255, 34, 1500, 2300, 90], [350, 36, 1450, 2150, 90], [325, 26, 1700, 2400, 60], [195, 30, 1700, 2300, 40], [40, 46, 1450, 2000, 90], [88, 46, 1450, 2100, 120], [128, 40, 1500, 2300, 80], [160, 40, 1900, 2600, 50], [285, 40, 1800, 2600, 60],
]

/** The sides of a block and its roof, without those that nobody at the circuit can see. */
function slab(k: Kit, [ex, ez]: readonly [number, number], [x, y, z]: P3, [w, h, d]: P3, color: string, layer: 'balcony' | 'office' | 'glass' | 'house' | 'plain', lid = color) {
  const { s } = k
  const [dx, dz] = [ex - s.x, ez - s.z]
  const long = Math.hypot(dx, dz)
  const [tx, tz] = [(dx * s.fz - dz * s.fx) / long, (dx * s.fx + dz * s.fz) / long]
  const foot = rect(x, z, w, d)
  const v = Math.max(1, Math.round(h / STOREY)) / 2
  for (const [i, nx, nz] of [[0, 0, -1], [1, 1, 0], [2, 0, 1], [3, -1, 0]]) {
    if (nx * tx + nz * tz < -0.45) continue
    const [[x0, z0], [x1, z1]] = [foot[i], foot[(i + 1) % 4]]
    const u = Math.max(1, Math.round((Math.hypot(x1 - x0, z1 - z0) / BAY) * 4)) / 4
    k.quad([x0, y, z0], [x1, y, z1], [x1, y + h, z1], [x0, y + h, z0], color, layer, [0, 0, u, 0, u, v, 0, v])
  }
  const [a, b, c, e] = foot
  k.quad([a[0], y + h, a[1]], [b[0], y + h, b[1]], [c[0], y + h, c[1]], [e[0], y + h, e[1]], lid)
}

function town(site: Site) {
  const next = random(83)
  const b = site.course.bounds()
  const eye = [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2] as const
  // They stand in haze with the sun behind them, and look paler than they are.
  const kit = (bearing: number, away: number, turn: number, bright: number) => {
    const a = THREE.MathUtils.degToRad(bearing)
    return kitAt(site, eye[0] + Math.sin(a) * away, eye[1] - Math.cos(a) * away, Math.sin(turn), Math.cos(turn), site.bright * bright)
  }
  for (const [bearing, spread, away, high, count, wide, color, layer] of FLATS) {
    // The streets here run square to each other, a few degrees off north.
    const turn = 0.2 + (next() - 0.5) * 0.2
    for (let i = 0; i < count; i++) {
      const k = kit(bearing + (((i + 0.5) / count - 0.5) + (next() - 0.5) * 0.12) * spread, away * (0.92 + (i % 4) * 0.06 + next() * 0.03), turn, site.night ? 1.3 : 2.5)
      // Whole groups share a height, and now and then one stands out.
      const h = high * (0.72 + (Math.floor(i / 4) % 3) * 0.12 + next() * 0.06 + (next() < 0.12 ? 0.2 : 0))
      const deep = layer === 'balcony' ? 15 : 24
      slab(k, eye, [0, -5, 0], [wide, h + 5, deep], color, layer)
      if (away > 2280) continue
      // Tops differ: a plant room, a narrower crown, or a step down to one side.
      const roll = i % 3
      if (roll === 0) slab(k, eye, [wide * 0.1, h, 0], [wide * 0.34, 4.5, deep * 0.6], color, 'plain')
      else if (roll === 1) slab(k, eye, [0, h, 0], [wide * 0.62, 9, deep * 0.7], color, layer)
      if (layer === 'balcony') slab(k, eye, [-wide * 0.62, -5, 3], [wide * 0.3, h * 0.9 + 5, deep * 0.9], color, layer)
    }
  }
  // One slim white tower stands out from the rest.
  kit(66, 2250, 0, 1.6).round(0, 0, 0, [[5, 0], [3.2, 90], [5, 96], [5, 104], [1.2, 108], [0.4, 138]], '#e8e8e4', 10)
  for (const [bearing, spread, away, count] of HALLS) for (let i = 0; i < count; i++) {
    const k = kit(bearing + (next() - 0.5) * spread, away * (0.9 + next() * 0.4), 0.2, 1.4)
    slab(k, eye, [0, -3, 0], [45 + next() * 65, 11 + next() * 4, 25 + next() * 20], '#d3d5d3', 'plain', next() < 0.5 ? '#5b84c8' : '#d7dadd')
  }
  for (const [bearing, spread, near, far, count] of STREETS) for (let i = 0; i < count; i++) {
    const k = kit(bearing + (next() - 0.5) * spread, near + (far - near) * next(), 0.2 + (i % 5 === 0 ? 1.57 : 0), 1.6)
    slab(k, eye, [0, 0, 0], [42 + next() * 34, 3.3 * (3 + Math.floor(next() * 5)), 11], ['#d3c6ae', '#c6c3bb', '#dad1c0'][i % 3], 'house', ['#8a6557', '#7d8286', '#94503f'][i % 3])
  }
}

/** Fields west of the depot and beyond the motorway: the middle, how far each way, how they are turned, and the metres of one. */
const FIELDS = [[-1370, -130, 180, 300, -0.42, 62, 34], [-1330, -760, 330, 230, -0.42, 76, 40]] as const
const CROPS = ['#5d6f35', '#6f7d3f', '#8a8450', '#7b6446', '#6a573f', '#4d6330', '#94895c', '#3f5a55']
function fields(site: Site) {
  const next = random(61)
  for (const [cx, cz, across, along, turn, w, d] of FIELDS) {
    const k = kitAt(site, cx, cz, Math.sin(turn), Math.cos(turn))
    for (let x = -across; x < across; x += w) for (let z = -along; z < along; z += d) {
      // A path or a ditch is left between them. They lie clear of the land below, or the two would flicker from the air.
      const middle = k.at([x + w / 2, 0, z + d / 2])
      if (site.course.survey(middle[0], middle[2]).away < 480) continue
      const [a, b, y] = [x + w - 2.5, z + d - (next() < 0.3 ? 5 : 2), 0.8]
      k.quad([x, y, z], [a, y, z], [a, y, b], [x, y, b], CROPS[Math.floor(next() * CROPS.length)])
    }
  }
}

/** The two motorways that pass on stilts, to the north-west and to the east. */
const DECKS = [[-2600, -180, -1400, -642, -800, -880, -396, -1085, 65, -1382, 700, -1800], [150, -1640, 550, -1100, 940, -590, 1308, -67, 1900, 760, 2400, 1420]]
function motorways(site: Site) {
  const next = random(19)
  for (const line of DECKS) for (let i = 2; i < line.length; i += 2) {
    const [x0, z0, x1, z1] = line.slice(i - 2, i + 2)
    const long = Math.hypot(x1 - x0, z1 - z0)
    const k = kitAt(site, (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / long, (z1 - z0) / long)
    k.box(0, 7, 0, 30, 1.4, long + 12, '#9a9a98', 'plain', '#6b6a6c')
    for (const x of [-15, 0, 15]) k.box(x, 8.4, 0, 0.4, 0.9, long + 12, '#c6c6c2')
    for (let z = -long / 2; z < long / 2; z += 60) k.box(0, 0, z, 14, 7, 2, '#a3a29e')
    for (let z = -long / 2; z < long / 2; z += 40 + next() * 40) {
      const lorry = next() < 0.35
      k.box((next() < 0.5 ? -1 : 1) * (4 + Math.floor(next() * 3) * 3.6), 8.4, z, 2.2, lorry ? 3.6 : 1.5, lorry ? 12 : 4.5, ['#e8e8e6', '#c23a34', '#3b5f94', '#3c3f44'][Math.floor(next() * 4)])
    }
  }
}

/** The round exhibition hall in the middle of the great plaza: a ring of glass with a bridge across. */
function plaza(site: Site) {
  const k = kitAt(site, HALL.x, HALL.z, 0.26, 0.97)
  const n = 44
  const p = (r: number, y: number, i: number): P3 => [Math.cos((i / n) * Math.PI * 2) * r, y, Math.sin((i / n) * Math.PI * 2) * r]
  const skin = [[75, -3], [75, 11], [77, 11.4], [77, 12.4], [47, 13.4], [45, 12], [45, -3]]
  for (let i = 0; i < n; i++) {
    for (let j = 1; j < skin.length; j++) {
      const [[r0, y0], [r1, y1]] = [skin[j - 1], skin[j]]
      k.quad(p(r0, y0, i), p(r0, y0, i + 1), p(r1, y1, i + 1), p(r1, y1, i), j === 1 || j === 6 ? '#5a6b76' : '#b4babd')
    }
    const a = (i / n) * Math.PI * 2
    k.beam([Math.cos(a) * 75.3, 0, Math.sin(a) * 75.3], [Math.cos(a) * 75.3, 11, Math.sin(a) * 75.3], 0.7, '#cfd3d3')
  }
  for (const z of [-9, 9]) k.box(0, 0, z, 92, 11, 9, '#8b979c', 'office', '#d9dcdb')
}

/** Lays letters out as solid shapes, `place` telling where a point across and up the line of text goes. */
function write(site: Site, text: string, tall: number, color: string, place: (across: number, up: number) => P3, bold = 1) {
  const { shapes, wide } = lettering(text, tall, bold)
  const paint = new THREE.Color(color).multiplyScalar(site.bright * bold)
  site.out.kind = 0
  const p = ([u, v]: Flat) => place(u - wide / 2, v)
  for (const [a, b, c, d] of shapes) site.out.quad(p(a), p(b), p(c), p(d), paint)
}

/** Names on the ground, read by someone who looks along `turn` degrees from north. */
function groundName(site: Site, text: string, x: number, z: number, tall: number, turn: number, color: string, bold = 1) {
  const a = THREE.MathUtils.degToRad(turn)
  write(site, text, tall, color, (u, v) => {
    const [px, pz] = [x + Math.cos(a) * u + Math.sin(a) * v, z + Math.sin(a) * u - Math.cos(a) * v]
    return [px, site.level(px, pz) + 0.09, pz]
  }, bold)
}

/** A round mark on the ground: a ring with a wing in it. */
function groundRing(site: Site, x: number, z: number, r: number) {
  const paint = new THREE.Color('#ffffff').multiplyScalar(site.bright * 1.45)
  site.out.kind = 0
  const p = (px: number, pz: number): P3 => [px, site.level(px, pz) + 0.09, pz]
  const at = (i: number, q: number) => p(x + Math.cos((i / 12) * Math.PI) * q, z + Math.sin((i / 12) * Math.PI) * q)
  for (let i = 0; i < 24; i++) site.out.quad(at(i, r), at(i + 1, r), at(i + 1, r * 0.8), at(i, r * 0.8), paint)
  for (const d of [-0.3, 0.1]) site.out.quad(p(x + r * d, z - r * 0.62), p(x + r * (d + 0.2), z - r * 0.62), p(x + r * (d + 0.2), z + r * 0.62), p(x + r * d, z + r * 0.62), paint)
}

/** The red deck with the name of the district round the outside of the long banked corner. */
const BOWL = [[-295, -528], [-325, -552], [-347, -580], [-364, -615], [-371, -652], [-365, -690], [-352, -725], [-332, -758], [-305, -782], [-272, -800], [-235, -810], [-200, -813], [-170, -811]] as const
function bowl(site: Site) {
  const run = curved(BOWL, DECK.deep, L, 4)
  const n = run.length - 1
  const point = (f: number, back: number, h: number): P3 => {
    const i = Math.min(n - 1, Math.max(0, Math.floor(f * n)))
    const [a, b, g] = [run[i], run[i + 1], f * n - i]
    const p = a.near.clone().lerp(b.near, g).lerp(a.far.clone().lerp(b.far, g), back / DECK.deep)
    return [p.x, site.level(p.x, p.y) + h, p.y]
  }
  const { low, high, deep } = DECK
  const rake = (back: number) => low + ((high - low) * back) / deep
  const paint = (hex: string) => new THREE.Color(hex).multiplyScalar(site.bright)
  site.out.kind = 0
  for (let i = 0; i < n; i++) {
    const [a, b] = [i / n, (i + 1) / n]
    // Steps show faintly under the cloth.
    for (let r = 0; r < 4; r++) {
      const [c, d] = [(r * deep) / 4, ((r + 1) * deep) / 4]
      site.out.quad(point(a, c, rake(c)), point(b, c, rake(c)), point(b, d, rake(d)), point(a, d, rake(d)), paint(r % 2 ? '#d22b2b' : '#cb2729'))
    }
    site.out.quad(point(a, 0, -1), point(b, 0, -1), point(b, 0, low), point(a, 0, low), paint('#d9d6cf'))
    site.out.quad(point(a, deep, -1), point(b, deep, -1), point(b, deep, high), point(a, deep, high), paint('#a9a49a'))
    if (i % 6 === 0) {
      const [x, y, z] = point(a, deep - 0.4, high)
      const k = new Kit(site.out, site.lamps, { x, y, z, fx: 0, fz: 1, w: 1, d: 1, h: 1 }, site.bright, site.night)
      k.box(0, -2, 0, 0.14, 7.5, 0.14, '#f0f0ec')
      k.box(0.8, 3.7, 0, 1.6, 1.7, 0.05, i % 12 ? '#f4f4f0' : '#d22b2b')
      site.out.kind = 0
    }
  }
  for (const f of [0, 1]) site.out.quad(point(f, 0, -1), point(f, deep, -1), point(f, deep, high), point(f, 0, low), paint('#a9a49a'))
  // Read from the road, the name runs the way cars drive.
  const long = run.reduce((sum, s, i) => sum + (i ? s.near.distanceTo(run[i - 1].near) + s.far.distanceTo(run[i - 1].far) : 0), 0) / 2
  const names = Math.round(long / 36)
  for (let i = 0; i < names; i++) {
    const [text, tall] = i % 2 ? ['JIADING', 7] : ['嘉定', 8.6]
    write(site, text, tall, '#f7f3ee', (u, v) => point((i + 0.5) / names + u / long, 2.6 + v, rake(2.6 + v) + 0.09))
  }
}

/** A dark red beam with a name on it across the straight, on two square posts. */
function gantry(site: Site, lap: number, text: string): Span {
  const { left, right } = site.course.edges((lap / 100) % 1)
  const k = frame(site, lap)
  const [a, b] = [-left - 4.6, right + 1.2]
  for (const x of [a, b]) k.box(x, 0, 0, 0.8, 9.1, 0.8, '#8e949a')
  k.box((a + b) / 2, 7, 0, b - a + 0.8, 2, 1.1, '#7a1030')
  for (const s of [-1, 1]) for (const [x, word, tall] of [[(a + b) / 2, text, 1.1], [a + 2.6, 'SGP', 0.8], [b - 2.6, 'SGP', 0.8]] as const) {
    write(site, word, tall, '#ffffff', (u, v) => k.at([x + u * s, 7.45 + v, s * 0.58]))
  }
  const [p, q] = [k.at([a, 0, 0]), k.at([b, 0, 0])]
  return { a: new THREE.Vector2(p[0], p[2]), b: new THREE.Vector2(q[0], q[2]), wide: 1.2, low: p[1] + 6.8, high: p[1] + 9.2 }
}

/** The big screen on a scaffold in the middle of the hairpin, which the people under the umbrellas watch. */
const SCREEN = { lap: 85.2, off: 38 }
function screen(site: Site) {
  const p = at(site.course, SCREEN.lap, SCREEN.off)
  // Turned to the stand across the straight.
  const k = kitAt(site, p.x, p.z, p.dz, -p.dx)
  for (const x of [-4, 0, 4]) for (const z of [-1.4, -0.2]) k.box(x, 0, z, 0.25, 4, 0.25, '#4b4f55')
  for (const x of [-4, 0]) k.beam([x, 0.2, -1.4], [x + 4, 3.8, -1.4], 0.14, '#4b4f55')
  k.box(0, 4, -0.6, 9.6, 5.6, 0.9, '#1b1d20')
  k.quad([-4.5, 4.3, -0.1], [4.5, 4.3, -0.1], [4.5, 9.3, -0.1], [-4.5, 9.3, -0.1], '#ffffff', 'screen', [0, 0, 1, 0, 1, 1, 0, 1])
}

/** People on the terrace over the garages: five rows deep along the whole of its front edge. */
const roof = () => FLOOR + 8.9
function terraceCrowd({ course, seats }: Site) {
  const white = new THREE.Color('#ffffff')
  for (let lap = 0, i = 0; lap < 5.8; lap += 0.11, i++) for (const [row, d] of [26.9, 28.2, 29.5, 30.9, 32.3].entries()) {
    const [a, b] = [at(course, lap, d), at(course, lap + 0.11, d)]
    const v = (((i * 7 + row * 3) % 4) + 1) / 4
    const y = a.y + roof() + 0.05
    seats.quad([a.x, y, a.z], [b.x, y, b.z], [b.x, y + 1.7, b.z], [a.x, y + 1.7, a.z], white, [i / 2, 1 - v, i / 2 + 0.5, 1 - v, i / 2 + 0.5, 1.246 - v, i / 2, 1.246 - v])
  }
}

function build(site: Site): Span[] {
  const { course } = site
  const spans: Span[] = []
  for (const lap of WINGS) {
    const k = frame(site, lap)
    wing(k, frame(site, lap, UNDER), frame(site, lap, site.bright * 1.9))
    standEnd(k, lap > 50 ? 1 : -1)
    const [a, b] = [at(course, lap, WING_L), at(course, lap, WING_R)]
    spans.push({ a: new THREE.Vector2(a.x, a.z), b: new THREE.Vector2(b.x, b.z), wide: SPAN * 2, low: a.y + 28, high: a.y + 38 })
  }
  mainRoof(site)
  const [a, b] = mainEnds(course, 48)
  spans.push({ a: new THREE.Vector2(a.x, a.z), b: new THREE.Vector2(b.x, b.z), wide: 63, low: a.y + 27, high: a.y + 33.4 })
  umbrellas.forEach(({ x, z, rim }, i) => {
    umbrella(site, kitAt(site, x, z), rim, 6, i * 0.7)
    const p = new THREE.Vector2(x, z)
    spans.push({ a: p, b: p.clone().addScalar(0.5), wide: RADIUS * 2, low: site.level(x, z) + rim - CONE, high: site.level(x, z) + rim + 0.2 })
  })
  bowl(site)
  terraceCrowd(site)
  screen(site)
  yard(site)
  walks(site)
  spans.push(gantry(site, 3.45, 'ZEPHRANE'))
  // The green run-off carries a name that fills it, and the island in the snail a greeting.
  // It is read from the stand behind, so it runs against the way cars drive, with its feet to the wall.
  const metre = 100 / course.length
  const [p, q] = [at(course, 88.45, -16), at(course, 88.55, -16)]
  const stretch = Math.hypot(q.x - p.x, q.z - p.z) / (0.1 / metre)
  write(site, 'GLISKANE', 7, '#f2f5f2', (u, v) => {
    const { x, z } = at(course, 88.42 - (u * metre) / stretch, -(20.5 - v))
    return [x, site.level(x, z) + 0.09, z]
  })
  groundName(site, "SHANGHAI LET'S RACE", -527, 168, 3.8, 98, '#ffffff', 1.45)
  groundRing(site, -513, 166, 7)
  plaza(site)
  depot(site)
  motorways(site)
  fields(site)
  fair(site)
  town(site)
  return spans
}

const solids = (course: Course): Block[] => {
  const ring = (lap: number, off: number, wide: number, long: number) => {
    const k = at(course, lap, 0)
    return rect(0, 0, wide, long).map(([x, z]) => new THREE.Vector2(k.x - k.dz * (off + x) - k.dx * z, k.z + k.dx * (off + x) - k.dz * z))
  }
  return [
    ...WINGS.flatMap((lap) => [block(course, ring(lap, TOWER.off, TOWER.r * 1.9, TOWER.r * 1.9), 28), block(course, ring(lap, -79, 9, 26), 28)]),
    block(course, DEPOT, 10),
    block(course, ring(SCREEN.lap, SCREEN.off, 3, 10), 9.5),
    block(course, Array.from({ length: 16 }, (_, i) => new THREE.Vector2(HALL.x + Math.cos(i / 2.546) * 78, HALL.z + Math.sin(i / 2.546) * 78)), 12),
  ]
}

/** Rows of trees: metres between them, how big, and the line they follow. */
const LINES: [gap: number, size: number, ...path: number[]][] = [
  // Along the car parks to the north-east, and the canal beside the back straight.
  [8, 0.5, 118, -690, 300, -372, 480, -84, 700, 262], [8, 0.5, 190, -720, 356, -424, 566, -98, 770, 226], [9, 0.55, 200, -400, 330, -190, 470, 22, 600, 226, 690, 372],
  [8, 0.45, 200, -458, 283, -500], [8, 0.45, 317, -258, 420, -300], [8, 0.45, 458, -33, 556, -84], [8, 0.45, 583, 150, 686, 96],
  // Outside the service road, all round the top of the circuit and down its west side.
  [7, 0.5, -430, -560, -440, -660, -432, -740, -404, -800, -346, -846, -256, -876, -180, -880, -90, -860, -20, -810], [8, 0.5, -780, -330, -796, -440, -760, -530], [8, 0.5, -740, -200, -715, -80],
  // Along the plaza, behind the main stand, and behind the first corner's stands.
  [9, 0.5, -330, 306, 60, 222], [9, 0.5, -330, 330, 60, 246], [8, 0.55, -640, 400, -540, 398, -440, 372, -330, 344],
  [8, 0.55, 260, 280, 330, 400, 420, 520], [8, 0.55, 650, 420, 690, 520, 620, 552, 520, 520],
  [10, 0.55, -500, 700, -300, 742, -100, 800, 60, 792, 220, 724, 380, 694, 580, 706, 780, 756],
]

/** In spring the conifers have half their needles: from dull green to rusty brown. */
const RUST = ['#fff0c0', '#f4eab8', '#e4e2b0', '#ffd49c', '#ffc08a', '#dfe0b0']

/** A row of tall conifers that keeps its distance from the road, evenly spaced on the ground. */
function row(out: Planted[], course: Course, [from, to]: readonly [number, number], off: number, gap: number, next: () => number) {
  let last: { x: number; z: number } | null = null
  for (let lap = from; lap < to; lap += 0.03) {
    const p = at(course, lap, off)
    if (last && Math.hypot(p.x - last.x, p.z - last.z) < gap) continue
    last = p
    out.push([p.x + next() - 0.5, p.z + next() - 0.5, 0.5 + next() ** 2 * 0.42, 'conifer', RUST[Math.floor(next() * RUST.length)]])
  }
}

function trees(course: Course): Planted[] {
  const next = random(29)
  const out: Planted[] = []
  for (const [gap, size, ...p] of LINES) {
    for (let i = 2; i < p.length; i += 2) {
      const [dx, dz] = [p[i] - p[i - 2], p[i + 1] - p[i - 1]]
      const long = Math.hypot(dx, dz)
      // Closed belts: crowns touch, some stand a second row deep, and shrubs fill the gaps below.
      for (let m = 0; m < long; m += gap * 0.55) for (const side of next() < 0.68 ? [0, 1] : [0]) {
        const off = side * (4 + next() * 3) + next() * 2 - 1
        const f = (m + next() * 2 - 1) / long
        out.push([p[i - 2] + dx * f - (dz / long) * off, p[i - 1] + dz * f + (dx / long) * off, side && next() < 0.4 ? 0.2 + next() * 0.12 : size * (0.85 + next() * 0.75)])
      }
    }
  }
  // Tall pointed conifers in rows behind the fences.
  for (const off of [-70, -76]) row(out, course, [25, 28.4], off, 5, next)
  for (const off of [-72, -78]) row(out, course, [29.6, 40], off, 5, next)
  for (const off of [-84, -90]) row(out, course, [63.4, 70], off, 5, next)
  for (const off of [24, 34]) for (const { far } of curved(BOWL, off, L, 4.4)) out.push([far.x + next(), far.y + next(), 0.5 + next() ** 2 * 0.42, 'conifer', RUST[Math.floor(next() * RUST.length)]])
  // Dense planting on the shores between the houses of the paddock.
  for (let x = -330; x < 24; x += 5.6) for (let z = -72; z < 140; z += 5.6) {
    const [u, v] = [x + next() * 5, z + next() * 5]
    if (inside(pond, u, v) && !inside(lake, u, v)) out.push([u, v, 0.42 + next() * 0.32])
  }
  // Clipped shrubs on the beds behind the umbrellas.
  for (const [x0, z0, x1, z1] of [[166, 212, 196, 212], [211, 212, 260, 212], [282, 208, 292, 238], [320, 256, 344, 294], [372, 336, 400, 380]]) {
    const long = Math.hypot(x1 - x0, z1 - z0)
    for (let m = 0; m <= long; m += 3.4) out.push([x0 + ((x1 - x0) * m) / long + next(), z0 + ((z1 - z0) * m) / long + next(), 0.3 + next() * 0.06, undefined, undefined, m % 13.6 < 3.4 ? 0 : 1.3])
  }
  // Copses to the south and by the ponds, and the park round the plaza.
  for (const [cx, cz, r, n] of [[-416, -176, 34, 40], [-290, -185, 26, 26], [250, 325, 40, 40], [265, 445, 55, 70], [330, 480, 45, 40], [-420, 440, 60, 40], [620, 420, 40, 30], [-300, 440, 45, 50], [-330, 760, 110, 90], [160, 820, 110, 80], [-620, 560, 80, 70], [-560, 800, 120, 90], [420, 780, 90, 60]]) {
    for (let i = 0; i < n * 1.7; i++) {
      const [a, d] = [next() * 6.28, Math.sqrt(next()) * r]
      out.push([cx + Math.cos(a) * d, cz + Math.sin(a) * d, 0.6 + next() * 0.4])
    }
  }
  // Nurseries and orchards across the canal to the east, planted in squares.
  for (const [cx, cz, w, d, turn] of [[760, -330, 170, 120, -0.6], [900, -120, 150, 130, -0.6], [1010, 90, 150, 120, -0.6], [880, -430, 130, 100, -0.6], [1130, 330, 150, 130, -0.6], [560, -640, 130, 110, 0.4]]) {
    for (let u = -w / 2; u < w / 2; u += 13) for (let v = -d / 2; v < d / 2; v += 11) out.push([cx + Math.cos(turn) * u - Math.sin(turn) * v, cz + Math.sin(turn) * u + Math.cos(turn) * v, 0.36 + next() * 0.12])
  }
  return out.filter(([x, z]) => course.survey(x, z).away > 18)
}

/** The floors over the garages: two bands of yellow boards with dark glass between them, a grey roof edge, and a paved terrace with glass houses on it. */
function pits({ layout, shell, glass, rail, sweep }: PitTools) {
  const { front, back } = layout
  // The row of garages in use is shorter than the building, which ends at the first tower.
  const [from, to] = [layout.from - 24, layout.to]
  const rear = front + 29
  const [grey, dark, yellow, pale] = ['#8b8a86', '#3a3d41', '#ffc400', '#aca294']
  const step = 9
  const eave = front - 1.7
  const spot = (u: number, out: number, up: number) => frameAt(layout, u, out, up)
  const say = (text: string, tall: number, ink: string, u: number, out: number, up: number, turn: -1 | 1) => {
    const { shapes, wide } = lettering(text, tall)
    shell.in(spot(u, out, up))
    for (const four of shapes) shell.patch(four.map(([a, b]) => [(a - wide / 2) * turn, b, 0]) as unknown as Parameters<typeof shell.patch>[0], ink)
  }
  const floors: [y: number, h: number][] = [[FLOOR, 4.3], [FLOOR + 4.3, 4.6]]
  for (const [i, [y, h]] of floors.entries()) {
    sweep(shell, layout, from, to, [
      [[eave, y - 0.02], [front, y - 0.02], grey],
      [[eave, y + 1.35], [eave, y], yellow],
      [[front + 1.6, y + 1.35], [eave, y + 1.35], '#9d9a94'],
      [[front + 1.6, y + h], [front + 1.6, y + h - 0.5], dark],
    ], step)
    sweep(glass, layout, from, to, [[[front + 1.6, y + h - 0.5], [front + 1.6, y + 1.35], '#2b3a44']], step)
    for (let u = from + 2; u < to; u += 6) shell.in(spot(u, front + 1.4, y)).box([0, h / 2 + 0.6, 0], [0.3, h - 1.2, 0.35], i ? grey : '#77787a')
    for (let u = from + 9 + i * 11; u < to - 6; u += 22) say('CALDRIVO', 0.95, '#cf1020', u, eave - 0.03, y + 0.2, layout.side < 0 ? 1 : -1)
    // Screens hang in the bands.
    for (const f of [0.2, 0.52, 0.82]) shell.in(spot(from + (to - from) * f, eave - 0.12, y)).box([0, 1.7, 0], [7.5, 3.9, 0.3], '#14171b').box([0, 2.6, -0.17], [6.9, 1.5, 0.04], '#7fa6bf').box([0, 1.55, -0.17], [6.9, 0.7, 0.04], '#5d7f45').box([0, 0.65, -0.17], [6.9, 1.1, 0.04], '#55585c').box([1.2, 0.95, -0.2], [2.4, 0.5, 0.04], ['#c23a34', '#e8893a', '#d9dcdd'][Math.round(f * 3)])
  }
  // Stout piers with rounded heads stand in front of the garages.
  for (let i = 0; i <= layout.plots.length; i++) {
    const plot = layout.plots[Math.min(i, layout.plots.length - 1)]
    const u = plot.at + ((i < layout.plots.length ? -1 : 1) * plot.width) / 2
    shell.in(spot(u, front - 0.5, 0)).box([0, FLOOR / 2, 0], [0.8, FLOOR, 0.9], '#9c9a94')
    for (const [w, h] of [[2.4, 0.22], [1.9, 0.5], [1.4, 0.95]]) shell.box([0, FLOOR - h / 2 - 0.02, 0], [w, h, 0.88], '#9c9a94')
  }
  const top = roof()
  sweep(shell, layout, from, to, [
    [[eave - 0.5, top - 1.3], [front + 1.6, top - 1.3], dark],
    [[eave - 0.5, top], [eave - 0.5, top - 1.3], '#55585c'],
    [[rear, top], [eave - 0.5, top], pale],
    [[rear, top - 1.2], [rear, top], '#a9a69f'],
    [[back, -1.5], [back, top - 1.2], '#b5b1a8'],
    [[back, top - 1.2], [rear, top - 1.2], '#8f8d88'],
  ], step)
  sweep(rail, layout, from, to, [[[eave - 0.3, top + 1.1], [eave - 0.3, top], '#b9c6cc']], step)
  sweep(shell, layout, from, to, [[[eave - 0.3, top + 1.16], [eave - 0.3, top + 1.08], '#dfe2e3']], step)
  sweep(glass, layout, from + 1, to - 1, [[[back + 0.03, top - 5.4], [back + 0.03, top - 2.2], '#1d252c'], [[back + 0.03, 1], [back + 0.03, 4], '#1d252c']], step)
  // The part beyond the garages in use is closed at the ground.
  sweep(shell, layout, from, layout.from, [[[front + 0.1, FLOOR], [front + 0.1, -1.5], '#a3a09a']], step)
  // The ends: a dark opening at the ground, two floors of glass between bands of grey, and the roof carried on to the back.
  for (const [u, s] of [[from, -1], [to, 1]] as const) {
    const deep = back - front
    shell.in(spot(u, (front + back) / 2, 0)).box([0, top / 2 - 0.9, 0], [0.3, top + 1.6, deep], '#b5b1a8')
    const face = (y: number, h: number, z: number, w: number, color: string, out: number) => shell.patch([[s * out, y, z + (s * w) / 2], [s * out, y, z - (s * w) / 2], [s * out, y + h, z - (s * w) / 2], [s * out, y + h, z + (s * w) / 2]], color)
    face(0, FLOOR - 0.7, -deep / 4, deep * 0.38, '#24282c', 0.2)
    face(0, 2.4, deep / 4, 2.2, '#4d565c', 0.2)
    for (const [y, h] of floors) {
      face(y, 1.35, 0, deep, yellow, 0.22)
      face(y + 1.35, h - 1.85, 0, deep - 1.6, '#2b3a44', 0.2)
      for (let z = -deep / 2 + 2.4; z < deep / 2 - 1; z += 2.7) face(y + 1.35, h - 1.85, z, 0.16, '#a9b0b2', 0.24)
    }
    shell.box([0, top - 0.6, (rear - back) / 2 + deep / 2], [0.5, 1.2, rear - back], '#a9a69f')
  }
  // Columns under the part of the roof that reaches out over the yard.
  for (let u = from + 4; u < to; u += 12) shell.in(spot(u, rear - 0.8, 0)).box([0, (top - 1.2) / 2, 0], [1.1, top - 1.2, 1.1], '#a9a69f')
  // Seven glass houses stand across the terrace, with paving laid between them.
  for (let i = 0; i < 7; i++) {
    const u = from + ((to - from) * (i + 0.5)) / 7
    glass.in(spot(u, front + 16, top)).box([0, 2.3, 0], [10, 4.6, 21], '#4d7a70')
    shell.in(spot(u, front + 16, top)).box([0, 4.75, 0], [10.6, 0.3, 21.6], '#d9dcd8').box([0, 4.92, 0], [9, 0.05, 20], '#5b8f83').box([0, 0.12, 0], [10.2, 0.24, 21.2], '#c9ccc8')
    // Frames of pale steel, with a floor's height and a rail showing through. They are flat, for nobody gets near them.
    for (const s of [-1, 1]) {
      const side = (z: number, y: number, w: number, h: number) => shell.patch([[s * 5.06, y - h, z + s * w], [s * 5.06, y - h, z - s * w], [s * 5.06, y + h, z - s * w], [s * 5.06, y + h, z + s * w]], '#c3d6cf')
      const end = (x: number, y: number, w: number, h: number) => shell.patch([[x - s * w, y - h, s * 10.56], [x + s * w, y - h, s * 10.56], [x + s * w, y + h, s * 10.56], [x - s * w, y + h, s * 10.56]], '#c3d6cf')
      for (let z = -10.5; z <= 10.5; z += 2.1) side(z, 2.3, 0.06, 2.3)
      for (let x = -5; x <= 5; x += 2) end(x, 2.3, 0.06, 2.3)
      for (const y of [1.15, 3.4]) {
        side(0, y, 10.5, 0.05)
        end(0, y, 5, 0.05)
      }
    }
    if (i) shell.box([-(to - from) / 14, 0.02, -2], [0.35, 0.06, 27], '#a2998d')
  }
  // Boards on both sides of the pit wall: red to the track, green to the lane.
  const { wall } = layout
  sweep(shell, layout, layout.from - 8, to + 8, [
    [[wall - 0.34, 0.98], [wall - 0.34, 0.12], '#b51f2b'],
    [[wall + 0.04, 0.12], [wall + 0.04, 0.98], '#00843d'],
  ])
  for (let u = layout.from, i = 0; u < to; u += 18, i++) {
    say(i % 2 ? 'HALVERIC' : 'ZEPHRANE', 0.62, '#ffffff', u, wall - 0.37, 0.24, layout.side < 0 ? 1 : -1)
    say('GLISKANE', 0.62, '#ffffff', u + 9, wall + 0.07, 0.24, layout.side < 0 ? -1 : 1)
  }
  shell.in(new THREE.Matrix4())
  glass.in(new THREE.Matrix4())
}

/** Two boards side by side, 9 m, as a share of the lap. */
const PAIR = 900 / 5416

/** Yellow all along the umbrella stands, blue and green in turn inside the hairpin, and green tyre walls behind the gravel. */
function board(lap: number, side: -1 | 1) {
  const within = (list: number[][]) => list.some(([a, b]) => lap > a && lap < b)
  if (side === L) {
    if (lap > 80 && lap < 94) return AD.yellow
    if (within([[9.8, 15], [25, 32.4], [41, 47], [58.7, 69]])) return 'tyres' as const
    if (lap > 32.4 && lap < 34.6) return Math.round(lap / PAIR) % 2 ? AD.green : AD.blue
  } else {
    if (lap > 86.9 && lap < 87.1) return AD.black
    if (lap > 84 && lap < 92) return Math.round(lap / PAIR) % 2 ? AD.green : AD.blue
    if (within([[16, 24], [38, 43], [47, 52]])) return 'tyres' as const
  }
  return undefined
}

/** Grass and shrubs under the belts of trees. */
const BEDS = LINES.map(([, , ...path]) => lane('#69733f', 13, ...path))

export const SHANGHAI: Own = { gravel: GRAVEL, tarmac: TARMAC, paint: [...BEDS, ...PAINT], bare: PAINT.flatMap((p) => ('band' in p && p.color !== LUSH ? [p.band] : [])), stands, solids, house, build, trees, board, cover: '#2f6b57', pits }
