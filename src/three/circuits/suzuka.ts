import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import { addRow } from '../crowd'
import { AD } from '../env-textures'
import type { P3 } from '../landmark-kit'
import type { Range } from '../mountains'
import { rect } from '../landmark-kit'
import { FLOOR, frameAt, type PitTools } from '../pit-building'
import { random } from '../textures'
import { areasOf, stripsOf, treesOf } from './land'
import { lettering } from './lettering'
import type { Band, Grandstand, Own, Paint, Planted, Site } from './own'
import { at, band, bigWheel, blocks, ceiling, crossing, frame, hall, kitAt, kitOf, L, marquee, near, pagoda, people, R, ring, screen, sign, spanOf } from './fixtures'
import { type Hill, hillside, lattice, villages } from './parts'
import { inside } from '../mesh'
import { parked } from './pieces'
import { along, block, deck, grandstand, type Seating } from './seating'
import { SUZUKA_LAND } from './suzuka-land'

/**
 * Suzuka as it stands in early spring. Places were measured on a satellite picture laid over the map,
 * heights and shapes taken from photographs. Offsets from the road are in metres from its middle.
 */

const GREEN = '#17a673'

const TARMAC: Band[] = [
  // Outside the first two corners, Spoon and 130R.
  band(L, [12.7, 6, 7], [13.6, 6, 18], [14.4, 6, 23], [15.2, 6, 21], [16.2, 6, 8]),
  band(R, [64.8, 6, 7], [65.6, 6, 16], [66.5, 6, 23], [67.5, 6, 28], [68.5, 6, 26], [69.3, 6, 14], [69.9, 6, 7]),
  band(R, [85.7, 6, 7], [86.4, 6, 20], [87.4, 6, 26], [88.6, 6, 20], [90.2, 6, 7]),
]

const GRAVEL: Band[] = [
  // Round Spoon, on the way into it, and round the hairpin.
  band(R, [64.9, 9, 16], [66, 21, 33], [67.4, 28, 39], [68.4, 27, 44], [69.2, 16, 42], [70, 8, 34], [71, 7, 20], [72.3, 7, 10]),
  band(L, [59.4, 7, 9], [60.4, 7, 22], [61.5, 7, 34], [62.6, 8, 35], [63.3, 8, 13]),
  band(R, [48.9, 8, 11], [49.6, 7, 19], [50.2, 8, 23], [50.8, 7, 19], [51.4, 7, 14], [51.9, 7, 9]),
  band(L, [47.9, 10, 14], [48.6, 11, 21], [49.2, 10, 19], [49.5, 9, 12]),
]

/** Painted strip outside a kerb, from thin to full width and back. */
const stroke = (side: -1 | 1, from: number, to: number, a: number, b: number): Paint => ({ color: GREEN, band: band(side, [from, a, a + 0.3], [from + 0.2, a, a + (b - a) * 0.55], [from + 0.5, a, b], [to - 0.5, a, b], [to - 0.2, a, a + (b - a) * 0.55], [to, a, a + 0.3]) })
const STROKES: Paint[] = [
  stroke(L, 11.9, 16.6, 5.8, 9.4), stroke(R, 64.9, 71.6, 5.8, 9.2), stroke(L, 21.2, 22.8, 5.8, 8), stroke(R, 24.4, 26.2, 5.8, 8), stroke(L, 28, 29.4, 5.8, 8),
  stroke(L, 32.2, 34.8, 5.8, 8), stroke(L, 39.2, 41, 5.8, 8.2), stroke(L, 42.4, 43.6, 5.8, 8.2), stroke(R, 50.6, 52, 5.8, 8.2), stroke(R, 86.2, 88.2, 5.8, 8.4),
  stroke(L, 94.9, 96.6, 6.8, 9.4),
]

/** Kart tracks by the last corner, from north to south. */
const KARTS = [
  [88, -224, 76, -200, 56, -160, 54, -146, 66, -142, 82, -158, 98, -190, 106, -202, 114, -194, 106, -168, 92, -146, 82, -130, 92, -120, 106, -126, 122, -156, 128, -186, 116, -210, 100, -220, 88, -224],
  [138, -120, 130, -98, 138, -88, 160, -92, 172, -106, 182, -112, 186, -132, 172, -144, 158, -138, 150, -122, 138, -120],
  [142, -72, 152, -80, 172, -78, 182, -92, 186, -78, 194, -70, 196, -92, 204, -106, 216, -104, 226, -84, 240, -66, 262, -42, 268, -30, 258, -24, 244, -36, 226, -52, 214, -72, 206, -66, 200, -56, 180, -62, 148, -62, 142, -72],
]
const circle = (x: number, z: number, r: number, n = 12) => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * 6.283) * r, z + Math.sin((i / n) * 6.283) * r]).flat()
/** White lines between the rows of parked cars. */
const BAYS = [[448, 536, 496, 594], [460, 530, 506, 586], [434, 548, 480, 602], [420, 538, 458, 584], [286, 84, 400, 104], [284, 96, 396, 118], [292, 110, 388, 130]]

const area = (color: string, area: number[]): Paint[] => [{ color, soft: true, area }]
const PAINT: Paint[] = [
  ...areasOf(SUZUKA_LAND),
  // The square behind the main stand with its red way out, the school for drivers beside it, the yard of the teams and the car park by the pond.
  ...area('#69676b', [262, 50, 296, 64, 340, 64, 366, 44, 402, 62, 434, 84, 412, 150, 398, 196, 420, 232, 446, 268, 444, 284, 396, 240, 372, 206, 352, 176, 330, 160, 300, 112]),
  ...area('#85564c', [356, 132, 378, 158, 404, 184, 400, 206, 424, 232, 446, 262, 444, 284, 420, 252, 394, 226, 376, 206, 352, 176, 346, 150]),
  ...area('#77737a', [448, 80, 590, 108, 632, 128, 634, 180, 590, 330, 545, 418, 520, 412, 478, 350, 452, 300, 462, 236, 420, 200, 424, 150]),
  ...area('#35363a', [592, 160, 609, 160, 591, 222, 574, 216]), ...area('#a59d94', [539, 328, 549, 332, 534, 392, 520, 387]), ...area('#b7a996', [457, 303, 497, 290, 514, 293, 512, 317, 499, 342, 487, 346, 471, 331]), ...area('#d2d0ca', [434, 216, 466, 223, 455, 263, 446, 251, 441, 232]),
  ...[[607, 167, 574, 265, 557, 317, 550, 373], [632, 153, 622, 242, 611, 298, 585, 364, 553, 415]].map((path, i): Paint => ({ color: '#56683a', soft: true, strength: 0.85, wide: i ? 9 : 4, path })),
  ...area('#706c70', [112, 138, 128, 128, 196, 206, 330, 362, 300, 372, 240, 366, 206, 332, 168, 336, 66, 322, 46, 296, 52, 262, 84, 212, 96, 168]),
  ...area('#7a7479', [392, 520, 420, 490, 520, 580, 528, 596, 506, 614, 470, 610, 428, 560]),
  ...BAYS.map((path): Paint => ({ color: '#c9c7c4', soft: true, strength: 0.8, wide: 0.9, path })),
  // Round the curves of the school.
  ...[
    [455, 270, 449, 307, 457, 340, 478, 378, 501, 406, 520, 419, 539, 413, 562, 387, 585, 335, 604, 279, 618, 204, 625, 158, 618, 134, 599, 129, 588, 139, 581, 172, 562, 188, 539, 181, 501, 167, 487, 172, 478, 214, 455, 270],
    [478, 106, 501, 94, 553, 108, 569, 130, 562, 167, 543, 172, 492, 153, 473, 134, 478, 106],
    [485, 118, 562, 137], [520, 99, 511, 158], [497, 106, 490, 148], [546, 108, 539, 169],
    [487, 204, 501, 202, 506, 214, 492, 223, 485, 228, 497, 237, 508, 228, 511, 218], [478, 251, 497, 247, 501, 263, 480, 265], [522, 200, 520, 218, 539, 225, 546, 214, 529, 209],
  ].map((path): Paint => ({ color: '#cfcdc9', soft: true, strength: 0.7, wide: 1.7, path })),
  { color: '#a98a68', soft: true, strength: 0.55, wide: 1.5, path: [497, 186, 543, 190, 557, 204, 539, 279, 520, 368, 497, 375, 492, 354, 518, 289, 520, 242] },
  // Inside Spoon the tarmac of an old car park lies in rings and patches, with pale concrete where buildings stood.
  ...[[-1303, -230, -1286, -247, -1261, -253, -1232, -243, -1216, -222], [-1241, -197, -1228, -168, -1208, -148, -1191, -139], [-1307, -168, -1278, -156, -1249, -143], [-1294, -193, -1278, -176, -1249, -181, -1232, -197]].map((path, i): Paint => ({ color: i % 2 ? '#57525a' : '#7d767a', soft: true, strength: 0.5, wide: 9 + i * 3, path })),
  { color: '#5d565b', soft: true, strength: 0.6, wide: 7, path: [...circle(-1262, -210, 22), -1240, -210] },
  ...area('#b5aea7', [-1325, -238, -1321, -241, -1316, -240, -1317, -231, -1315, -219, -1319, -215, -1324, -217, -1323, -228]), ...area('#c4beb6', [-1274, -217, -1269, -221, -1263, -220, -1258, -224, -1256, -217, -1257, -211, -1254, -207, -1259, -204, -1262, -200, -1267, -204, -1272, -202, -1275, -210]), ...area('#b2aba6', [-1202, -130, -1191, -129, -1175, -123, -1180, -113, -1185, -102, -1195, -106, -1206, -112, -1204, -121]),
  { color: '#5c6a35', soft: true, strength: 0.9, area: [-1345, -168, -1337, -185, -1331, -198, -1326, -185, -1322, -168, -1311, -154, -1294, -143, -1274, -133, -1249, -121, -1224, -106, -1208, -97, -1209, -85, -1237, -74, -1257, -90, -1282, -114, -1307, -137, -1325, -148] },
  ...area('#8a838a', [262, -232, 300, -262, 318, -300, 352, -312, 402, -312, 410, -250, 404, -214, 436, -196, 470, -180, 452, -172, 400, -186, 368, -128, 404, -100, 400, -84, 352, -84, 346, -46, 332, -30, 338, -74, 322, -112, 312, -150, 276, -152, 262, -196]),
  // Kart tracks below the wheel, and the decks round the pools.
  ...KARTS.flatMap((path): Paint[] => [{ color: '#c9c3bb', soft: true, wide: 10.4, path }, { color: '#55535a', soft: true, wide: 8, path }]),
  ...area('#ddd2b6', [500, -96, 560, -99, 602, -76, 596, -44, 540, -34, 504, -46]), ...area('#ddd2b6', [546, 18, 572, 10, 590, 30, 604, 52, 592, 78, 560, 66, 544, 50]),
  ...[[562, 34, 9], [575, 52, 9], [560, 53, 7]].flatMap(([x, z, r]) => area('#4f97d6', circle(x, z, r))),
  // A strip of grass down the straight on the side of the stands, with a path behind it.
  { color: '#7b7245', soft: true, strength: 0.45, band: band(L, [99.4, 7, 9], [100, 7, 12], [104, 7, 12.6], [109.6, 7, 12]) },
  { color: '#5c673a', soft: true, strength: 0.5, band: band(L, [99.6, 7.6, 9], [104, 7.8, 9.8], [109.4, 7.6, 9.4]) },
  // A narrow road runs through the grass below the stand at the top of the hill.
  { color: '#7f7140', soft: true, area: [2, 150, 22, 160, 20, 200, 10, 236, 2, 252, -14, 246, -6, 214, 4, 188] },
  { color: '#5f5e60', soft: true, wide: 4.4, path: [14, 128, 17, 160, 13, 196, 3, 224, -12, 246] },
  ...STROKES,
  // The ball ground and the pitches behind 130R, fields of straw and rows of solar panels beyond the back of the lap.
  ...area('#b3916b', [-436, -108, -350, -84, -318, -40, -315, -8, -342, 36, -387, 50, -436, 36, -454, 2, -450, -60]),
  ...area('#6d7a3e', [-441, -40, -379, -42, -357, -71, -333, -47, -325, -15, -349, 27, -387, 41, -429, 27, -445, 1]),
  ...area('#6b4d3c', [-429, -96, -357, -71, -379, -42, -397, -29, -440, -37]),
  ...area('#56654a', [-469, -239, -347, -245, -357, -109, -445, -114]), ...area('#83705a', [-341, -245, -256, -245, -264, -111, -352, -109]),
  ...[
    [-1145, -365, -1063, -365, -1090, -289, -1112, -310], [-1019, -316, -975, -311, -997, -201, -1019, -92, -1044, -108, -1024, -212, -1057, -256, -1030, -283],
    [-1003, -174, -951, -152, -951, -135, -1008, -135], [-1008, -122, -953, -111, -956, -59, -1014, -62], [-691, -234, -650, -196, -691, -144, -732, -196],
  ].flatMap((p) => area('#c2a068', p)),
  // The panels stand in rows with grass between them.
  ...[[-889, -96, -861, -96, 5, 8.6], [-919, -104, -903, -103, 5, 9], [-766, -124, -727, -91, 5, 8]].flatMap(([x, z, tx, tz, n, gap]) => Array.from({ length: n }, (_, i): Paint => {
    const long = Math.hypot(tx - x, tz - z)
    const [dx, dz] = [((z - tz) / long) * gap * i, ((tx - x) / long) * gap * i]
    return { color: '#4c566a', soft: true, strength: 0.9, wide: 4, path: [x + dx, z + dz, tx + dx, tz + dz] }
  })),
  // The island inside the chicane is painted all over.
  { color: GREEN, area: [-170.8, -29.6, -136.7, -43.3, -130.4, -42, -117, -15, -136.7, -4.6, -149, -10] },
]

const PLAIN: Pick<Seating, 'front' | 'ends' | 'back' | 'steps' | 'full' | 'follow'> = { front: '#c9c6bd', ends: '#a9a69d', back: ['#8f9290', 'truss'], steps: '#a39c90', full: 0.97, follow: true }
/** Seats in blocks of a few colours, as the plastic ones on the hill have. */
const mixed = (...colors: string[]) => (a: number, r: number) => colors[Math.floor(a / 24 + (r > 0.5 ? 1 : 0)) % colors.length]
const open = (deep: number, rise: number, lift = 1.6, seats: Seating['seats'] = mixed('#b5a79c', '#c2b4a9')): Seating => ({ ...PLAIN, tiers: [deck(deep, rise, lift)], seats })

/** The main stand: where its front row starts, which way it runs, and where its parts begin and end. */
const MAIN = { x: 169, z: 52, dx: 0.6495, dz: 0.7604, roof: [13, 200], box: [205, 268], long: 306 } as const
const main = (from: number, to: number) => [MAIN.x + MAIN.dx * from, MAIN.z + MAIN.dz * from, MAIN.x + MAIN.dx * to, MAIN.z + MAIN.dz * to]
const LOWER = deck(12.5, 5, 1.8, 0.8)
const UPPER = { lift: 3.4, walk: 2.2, deep: 23, rise: 11.8 }
const DARK = mixed('#39434f', '#46505c', '#39434f')

const SKY: [string, string] = ['#1f3f8f', '#f1f1ee']

/** Every stand: the front row as driven past, which side of the road it is on, how deep it reaches and what it is like. */
const STANDS: { line: number[]; side: -1 | 1; look: Seating; crown?: string; ink?: [board: string, letters: string] }[] = [
  {
    line: main(...MAIN.roof), side: L, look: {
      ...PLAIN, tiers: [LOWER, UPPER], seats: DARK, back: ['#b3aea4', 'plain'],
      roof: { shape: [[9, 27.6], [26, 25.4], [42.5, 26.2]], color: '#d3d1cd', under: '#c5c6c3', edge: '#f1f1ee', thick: 0.35, posts: [38.5], gap: 12, post: '#bdb9b0', stout: 0.7, girders: '#9da2a4' },
    },
  },
  { line: main(...MAIN.box), side: L, look: { ...PLAIN, tiers: [LOWER, { ...UPPER, deep: 13, rise: 6.4 }], seats: DARK, back: ['#b3aea4', 'plain'] } },
  { line: main(0, 12), side: L, look: { ...PLAIN, tiers: [LOWER], seats: '#d9b84a', full: 0.8 } },
  { line: main(269, MAIN.long), side: L, look: { ...PLAIN, tiers: [LOWER], seats: DARK } },
  // Down the hill towards the first corner.
  { line: [415.6, 341.7, 481, 423], side: L, look: open(17, 7) },
  { line: [548, 487, 602, 556], side: L, look: open(14, 7.4, 2.2) },
  // Round the outside of the first two corners: the first is open, the other has two decks.
  { line: [621, 696, 611, 741], side: L, look: open(17, 7.6, 3, '#7f8f95') },
  { line: [612.7, 745.4, 587.7, 764.6, 558.8, 780, 527.3, 788.8], side: L, look: { ...PLAIN, tiers: [deck(9, 3.8, 3.4), { lift: 3.6, walk: 1, deep: 10, rise: 6.2 }], seats: '#7f8f95' }, crown: 'MERIDAXA' },
  { line: [518.5, 784, 495.4, 768.5, 472.3, 743.5, 449.2, 714.6, 426.2, 693.5, 395.4, 666.5, 372.3, 651.2, 345.4, 630, 314.6, 601, 287, 579], side: L, look: open(27, 11.4, 1.6, mixed('#8f8a80', '#9c968b')), crown: 'MERIDAXA' },
  // The hill along the curves.
  { line: [197, 500, 181, 437], side: L, look: open(20, 10.6), crown: 'BARNAQUAY', ink: SKY },
  { line: [167.8, 420, 150.4, 402.6, 128.7, 390.9, 85.2, 389.6, 46, 385.2, 24.3, 372.2], side: L, look: open(18, 10.4), crown: 'PELLUNE', ink: SKY },
  { line: [20, 368, 7, 354.8, -10.4, 330.9, -23.5, 304.8, -27.8, 272.2], side: L, look: open(11, 7.4), crown: 'BARNAQUAY', ink: SKY },
  { line: [-32, 233, -19, 209, -8.3, 191.7, -0.9, 165.7, -1.7, 135, -14.8, 122, -36.5, 107, -58, 96, -80, 92.6], side: L, look: open(18, 10.4), crown: 'MERIDAXA', ink: SKY },
  // Both sides of the corner before 130R, and the end of the hairpin.
  { line: [-553, 157, -580, 49.6], side: R, look: open(9, 3.6) },
  { line: [-513, 171.7, -403, 125.4], side: L, look: open(9, 3.6) },
  { line: [-651, -145, -674, -95], side: R, look: open(12, 5.4, 1.6, '#8d9092') },
  // Round the chicane and the last corner.
  { line: [-184.6, -50.4, -149, -65], side: L, look: open(14, 6) },
  { line: [-145, -65, -107.5, -73.3], side: L, look: open(16, 6.8) },
  { line: [-103, -75.4, -65, -83.7], side: L, look: open(16, 6.8) },
  { line: [-54, -73, -26, -74], side: L, look: open(10, 4.4, 1.6, '#8f9391') },
  { line: [-17, -78.7, 7, -73.5, 46, -69, 74.3, -58.3], side: L, look: open(16, 6.6, 1.6, '#8f9391') },
  { line: [87.4, -51.7, 124.3, -1.7], side: L, look: open(17, 7) },
]

const depth = (look: Seating) => look.tiers.reduce((sum, t) => sum + t.walk + t.deep, 0)
const stands = (course: Course): Grandstand[] => STANDS.map(({ line, side, look }, i) => grandstand(course, along(line, depth(look), side), look, 40 + i))

/** The stands on the hill along the curves start some metres over the road. */
const REACH = 46
const SLOPE = [9, 8, 10, 11, 12].flatMap((i) => {
  const { line } = STANDS[i]
  return Array.from({ length: line.length / 2 - 1 }, (_, j) => {
    const [ax, az, bx, bz] = line.slice(j * 2, j * 2 + 4)
    const [ux, uz] = [bx - ax, bz - az]
    return { ax, az, ux, uz, long: ux * ux + uz * uz, x0: Math.min(ax, bx) - REACH, x1: Math.max(ax, bx) + REACH, z0: Math.min(az, bz) - REACH, z1: Math.max(az, bz) + REACH }
  })
})
function dunes(x: number, z: number, away: number): number {
  if (x < -110 || x > 560 || z < 70 || z > 830 || away < 14) return 0
  let gap = REACH * REACH
  for (const s of SLOPE) {
    if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue
    const f = Math.max(0, Math.min(1, ((x - s.ax) * s.ux + (z - s.az) * s.uz) / s.long))
    const [dx, dz] = [s.ax + s.ux * f - x, s.az + s.uz * f - z]
    gap = Math.min(gap, dx * dx + dz * dz)
  }
  if (gap >= REACH * REACH) return 0
  const far = Math.sqrt(gap)
  // The bank is up where the first row stands, however near the road that is.
  const top = Math.min(31, away + far) - 1
  const foot = 13.5 + 3 * THREE.MathUtils.smoothstep(top, 19, 26)
  // It runs out towards the end of the curves, where the stand comes down to the road.
  return 6.5 * THREE.MathUtils.smoothstep(z, 104, 152) * THREE.MathUtils.smoothstep(away, foot, top) * THREE.MathUtils.smoothstep(top, 14, 21) * (1 - THREE.MathUtils.smoothstep(far, 25, REACH))
}

/** A frame at the main stand: x along it from its first seat, and +z towards the road from its front row. */
const mainFrame = (site: Site) => kitAt(site, MAIN.x, MAIN.z, -MAIN.dz, MAIN.dx)

/** The back of the main stand on its concrete legs, the masts on its roof, and the glazed box at its far end. */
function mainStand(site: Site) {
  const k = mainFrame(site)
  /** Height of the land under the back, from the height of the frame. */
  const foot = (x: number) => site.level(MAIN.x + MAIN.dx * x, MAIN.z + MAIN.dz * x) - k.s.y
  const [concrete, white] = ['#a8a298', '#eceeed']
  const back = -depth({ tiers: [LOWER, UPPER] } as Seating)
  const step = (MAIN.roof[1] - MAIN.roof[0]) / 16
  for (let i = 0; i < 16; i++) {
    const [a, b] = [MAIN.roof[0] + step * i, MAIN.roof[0] + step * (i + 1)]
    const [y, y2, m] = [foot(a), foot(b), (a + b) / 2]
    // Legs that lean out under the highest rows, floors between them, a white one low and a long pink picture high up.
    k.beam([a, y - 1, back - 1.6], [a, y + 21, back - 1.6], 1.3, concrete)
    k.beam([a, y + 11, back - 1], [a, y + 20, back - 5], 0.9, concrete)
    const sheet = (low: number, high: number, z: number, color: string) => k.quad([b, y2 + low, z], [a, y + low, z], [a, y + high, z], [b, y2 + high, z], color)
    sheet(4.6, 7.6, back - 2.4, white)
    sheet(12, 13, back - 2, concrete)
    sheet(15.4, 20.6, back - 5.2, i % 4 === 3 ? '#7a2f8f' : '#d6307f')
    sheet(20.8, 22.4, back - 5.3, white)
    k.box(m, y2, back - 0.6, step * 0.6, 3.4, 0.2, '#4b4f52')
    // Pointed white masts lean out over the back of the roof and hold it by rods.
    const [tip, root]: P3[] = [[a, y + 32.2, back - 5], [a, y + 25.6, back + 0.5]]
    k.beam(root, tip, 0.8, white)
    k.beam([a, y + 25.6, back - 3.4], tip, 0.45, white)
    k.beam(tip, [a, y + 25.6, back + 17], 0.16, white)
    k.beam(tip, [a - 2.4, y + 25.8, back - 4], 0.2, white)
    k.beam([a, y + 26, back - 3.6], [a, y + 27.8, back + 33], 0.55, '#c3c1bc')
  }
  // Its ends show the frames under the seats, with stairs between them and a long banner.
  const ends = (x: number, s: 1 | -1, deep: number, rise: number) => {
    const y0 = foot(x)
    const last = -(12.5 + 0.8 + UPPER.walk + deep)
    const top = (z: number) => (z > -13 ? 1.8 + (-z / 13) * 5 : 10.2 + ((-z - 15.5) / deep) * rise)
    const face = (a: number, b: number, low: number, high: number, high2: number, color: string, out: number) => {
      const p: P3[] = [[x + s * out, low, a], [x + s * out, low, b], [x + s * out, high2, b], [x + s * out, high, a]]
      if (s > 0) k.quad(p[0], p[1], p[2], p[3], color)
      else k.quad(p[1], p[0], p[3], p[2], color)
    }
    const n = Math.round((-last - 15.5) / 5.6)
    for (let i = 0; i < n; i++) {
      const [a, b] = [-15.5 - (i * deep) / n, -15.5 - ((i + 1) * deep) / n]
      for (let y = y0 + 0.4; y + 3.4 < top(a); y += 4.4) face(a - 0.7, b + 0.7, y, Math.min(y + 3.5, top(a) - 0.6), Math.min(y + 3.5, top(b) - 0.6), y < y0 + 4 ? '#3b4045' : '#565b5f', 0.12)
      k.beam([x + s * 0.3, y0, a], [x + s * 0.3, top(a), a], 0.8, concrete)
      if (i % 2 === 0) for (let y = y0 + 0.4, up = true; y + 4.4 < top(a); y += 4.4, up = !up) k.beam([x + s * 0.7, y, up ? a - 1 : b + 1], [x + s * 0.7, y + 4.4, up ? b + 1 : a - 1], 0.5, '#8d9296')
    }
    k.beam([x + s * 0.2, top(-15.5) + 0.3, -15.5], [x + s * 0.2, top(last) + 0.3, last], 0.9, white)
    const m = last + 8
    k.box(x + s * 1.1, y0 + 4.2, m, 0.2, Math.max(4, top(m + 5) - y0 - 6), 9, '#d6307f')
    sign(k.part(x + s * 1.24, 0, m, (-s * Math.PI) / 2), 'SUZUKA', 0, y0 + 5.2, 0, 1.3, white)
  }
  ends(MAIN.roof[0], -1, UPPER.deep, UPPER.rise)
  ends(MAIN.box[1], 1, 13, 6.4)
  // Stairs in towers behind it.
  for (const x of [60, 150]) {
    const y = foot(x)
    k.box(x, y - 1, back - 8.6, 7, 24, 5.6, '#4c5157')
    k.box(x, y + 1, back - 11.5, 5.4, 19, 0.2, '#262b36')
    for (let i = 0; i < 6; i++) k.box(x, y + 2 + i * 3.4, back - 8.6, 7.4, 0.35, 6, '#8d9296')
  }
  // The block: four floors of dark glass that lean out over the seats and stand clear of the roof beside them, under a flat canopy with a prow.
  const [a, b] = MAIN.box
  const y = foot(b) + 17
  const [deep, tall] = [26, Math.max(15, 35 - foot(b) - 17)]
  const edge = (h: number, out: number): P3[] => [[a, y + h, -12 + out], [b + 1 + out * 1.6, y + h, -12 + out], [b + 1 + out * 1.6, y + h, -12 - deep], [a, y + h, -12 - deep]]
  const wall = (low: P3[], high: P3[], colors: string[]) => low.forEach((p, i) => k.quad(p, low[(i + 1) % 4], high[(i + 1) % 4], high[i], colors[i]))
  const [glass, dim] = ['#3d5a6e', '#2c3f4f']
  const floors = Math.round(tall / 3.6)
  const [each, lean] = [tall / floors, 2.6 / floors]
  for (let i = 0; i < floors; i++) {
    wall(edge(each * i - 0.35, lean * i + 0.25), edge(each * i + 0.35, lean * i + 0.25), [white, white, white, white])
    wall(edge(each * i + 0.35, lean * i), edge(each * (i + 1) - 0.35, lean * (i + 1)), [glass, dim, dim, dim])
  }
  const [under, lid] = [edge(tall + 0.5, 6), edge(tall + 1.3, 6)]
  wall(edge(tall - 0.35, 2.6), edge(tall + 0.5, 2.6), [dim, dim, dim, dim])
  wall(under, lid, [white, white, white, white])
  k.quad(under[3], under[2], under[1], under[0], '#8d9296')
  k.quad(lid[0], lid[1], lid[2], lid[3], '#d5d3cf')
  ceiling(site, k, (a + b) / 2, y - 0.4, -12 - deep / 2, b - a, deep, '#4a5056')
  for (let i = 0; i <= 18; i++) {
    const x = a + ((b - a) * i) / 18
    k.beam([x, y, -11.8], [x, y + tall, -9.2], 0.16, '#24323d')
  }
  for (let x = a + 3; x < b; x += 11.4) for (const z of [-14, -36]) k.beam([x, foot(x) - 1, z], [x, y - 1, z], 1.1, concrete)
  k.box((a + b) / 2, foot(b) - 1, -40, b - a, 13, 5, '#bcb7ad', 'suite')
}

/** The gantry over the road before the first corner: a dark lattice tower by the pits, yellow boards from there to the grass. */
const GATE = { lap: 5.55, left: 14.5, right: 8.8, low: 9 }
function gate(site: Site): Span {
  const k = frame(site, GATE.lap)
  const { left, right, low } = GATE
  const dark = '#23272c'
  lattice(k, right, 0, 0.6, 0.6, 0, 21, dark, 0.3, 7)
  lattice(k, -left, 0, 0.7, 0.7, 0, low + 3.6, dark, 0.22, 5)
  k.box((right - left) / 2, low, 0, left + right, 0.4, 1.2, dark)
  k.box((right - left) / 2, low + 3.2, 0, left + right, 0.4, 1.2, dark)
  for (const [z, turn] of [[0.75, 1], [-0.75, -1]] as const) {
    k.box((right - left) / 2, low + 0.3, z * 0.9, left + right, 3, 0.1, '#f2d200')
    k.box((right - left) / 2, low + 0.3, z * 0.95, (left + right) * 0.36, 3, 0.1, '#23272c')
    for (const x of [-10.2, 5.1]) sign(k, 'KYRVANTA', x, low + 1.3, z * 1.02, 0.9, '#c4161c', turn)
    sign(k, 'SUZUKA', -2.85, low + 1.05, z * 1.05, 1.3, '#ffffff', turn)
  }
  // The order of the cars, high on the tower.
  for (const z of [1.7, -1.7]) {
    k.box(right, 11.5, z, 3.6, 9.4, 0.3, '#111417')
    for (let i = 0; i < 10; i++) for (const x of [-0.9, 0.7]) k.box(right + x, 12.1 + i * 0.86, z * 1.1, x < 0 ? 0.5 : 1.2, 0.42, 0.08, '#e08a2c')
  }
  return spanOf(k, -left, right, 2, low - 0.3, low + 3.8)
}

/** The big wheel over the park: white, with red cabins and legs and a dark sign on each side of its hub. */
const WHEEL = { x: 173, z: -42, r: 23.5, hub: 27 }
function wheel(site: Site) {
  const k = kitAt(site, WHEEL.x, WHEEL.z, -0.81, 0.59)
  const { r, hub } = WHEEL
  const red = '#d3202b'
  bigWheel(k, r, hub, { cars: 36, rim: '#efe9da', spoke: '#e9e4d6', cabin: [red], legs: red, n: 48 })
  for (let i = 0; i < 48; i += 2) {
    const [a, b] = [(i / 48) * Math.PI * 2, ((i + 2) / 48) * Math.PI * 2]
    for (const q of [0.72, 0.9]) k.beam([Math.cos(a) * r * q, hub + Math.sin(a) * r * q, 0], [Math.cos(b) * r * q, hub + Math.sin(b) * r * q, 0], 0.14, '#e9e4d6')
  }
  for (const z of [-1, 1]) {
    for (const x of [-15, -8, 8, 15]) k.beam([x, 0, z * 9], [x * 0.06, hub, z * 2.2], 0.7, red)
    for (const h of [0.3, 0.6]) k.beam([-15 * (1 - h), hub * h, z * (9 - 6.8 * h)], [15 * (1 - h), hub * h, z * (9 - 6.8 * h)], 0.4, red)
    k.box(z * 1.4, hub - 4.6, z * 4.4, 7.4, 8.4, 0.7, z > 0 ? '#1d2024' : '#8f1f2a')
    sign(k, 'SUZUKA', z * 1.4, hub - 1.6, z * 4.8, 1.25, '#f2f2ee', z > 0 ? 1 : -1)
    sign(k, 'CIRCUIT', z * 1.4, hub - 3.4, z * 4.8, 1.05, '#f2f2ee', z > 0 ? 1 : -1)
  }
  k.box(0, 0, 0, 30, 1.2, 16, '#b8a698')
}

type House = [x: number, z: number, wide: number, deep: number, tall: number, turn: number, wall: string, roof: string, shape?: 'hip' | 'gable' | 'tent']
/** Houses of the park across the street, by their middle. Turns are in degrees. */
const PARK: readonly House[] = [
  [168, -270, 34, 46, 11, 8, '#f1f0ec', '#f4f3ef'], [180, -318, 20, 24, 8, 40, '#eeece6', '#f1f0ec'], [226, -301, 34, 14, 6, 10, '#e9e2d0', '#efe8d8', 'hip'],
  [280, -211, 20, 26, 7, 5, '#e6e2d8', '#d9d6ce', 'gable'], [283, -172, 24, 17, 6.5, 10, '#efe3c4', '#e7e4dc', 'hip'], [323, -168, 24, 18, 7, 35, '#e7d3a8', '#c9c6be', 'gable'],
  [302, -133, 32, 24, 8, 32, '#e9e7e0', '#d2d4d4', 'gable'], [338, -196, 11, 11, 5, 45, '#e9e2d0', '#6f757c', 'hip'], [347, -186, 11, 11, 5, 45, '#e9e2d0', '#6f757c', 'hip'],
  [385, -156, 32, 24, 7, -28, '#d8d2bd', '#4f7a57', 'gable'], [391, -113, 22, 32, 8, 5, '#dcdad2', '#c2c3c2'], [366, -291, 30, 40, 9, 20, '#8d8a88', '#6a6c72', 'hip'],
  [335, -269, 18, 24, 7, 30, '#f0e6cb', '#efe7d2'], [290, -246, 14, 14, 5, 35, '#eef0ef', '#3f7fc0', 'hip'], [318, -238, 20, 15, 6, 35, '#eeebe4', '#e4e3de', 'gable'],
  [360, -248, 15, 10, 5, 35, '#f0e6cb', '#f4efdf', 'hip'], [424, -193, 14, 11, 5, 0, '#efe3c4', '#f0e2b8', 'hip'], [491, -236, 24, 18, 8, 40, '#eceae4', '#f1f0ec'],
  [523, -172, 18, 14, 6, 50, '#efe7d2', '#f0eadb', 'hip'], [586, -166, 28, 20, 9, -25, '#ecdcb9', '#c23b2e', 'hip'], [572, -147, 13, 15, 6, 20, '#ecdcb9', '#b5483a', 'hip'],
  [619, -137, 34, 14, 7, 45, '#b9b4ae', '#85807d'], [521, -107, 22, 12, 7, 40, '#c8a67c', '#7c4a3c', 'gable'], [422, -106, 18, 9, 5, -25, '#dcc39a', '#a78256', 'gable'], [418, -68, 15, 10, 5, 25, '#efe0b4', '#dcb65c', 'hip'],
  [470, -67, 22, 30, 7, 15, '#e9d2c4', '#cf9a88', 'gable'], [368, -18, 28, 16, 8, 18, '#efe3c9', '#c23b2e', 'hip'], [371, -42, 9, 13, 6, 10, '#e2c9a8', '#8f5a4a', 'gable'], [385, -48, 15, 14, 7, 10, '#dfe6ea', '#4f86ac', 'gable'],
  [420, -40, 26, 14, 9, 30, '#dfe3e4', '#8fa6b8', 'gable'], [590, -76, 32, 16, 9, 2, '#e8cf9c', '#a9773c', 'hip'], [586, -60, 20, 14, 7, 2, '#e8cf9c', '#b5854a', 'hip'], [571, -52, 9, 18, 6, 0, '#f1efe8', '#f4f3ef'],
  [622, 28, 15, 15, 6, 15, '#eef0ef', '#3c6eb4', 'hip'], [128, -146, 15, 24, 6, 28, '#e7eef0', '#9fd2dc'], [166, -148, 24, 9, 5, -35, '#eef0ef', '#4f63b8', 'gable'], [152, -136, 12, 9, 5, -35, '#eef0ef', '#f1f0ec'],
  // The hotel over the trees and the white one at the crossing.
  [508, -344, 23, 74, 21, 3, '#eadfc6', '#5d7288'], [126, -338, 26, 44, 13, 40, '#eae0cc', '#d9c8a8'],
]

/** The park: houses under bright roofs, two tracks on legs, a round stage with a chequered roof, a swinging ship and slides into the pools. */
function park(site: Site) {
  const spot = (x: number, z: number, turn = 0) => kitAt(site, x, z, Math.sin(turn), Math.cos(turn))
  for (const [x, z, w, d, h, turn, wall, roof, shape] of PARK) {
    const k = spot(x, z, THREE.MathUtils.degToRad(turn))
    const big = h > 12
    k.box(0, -1, 0, w, h + 1, d, wall, big ? 'balcony' : 'plain', shape ? 'none' : roof)
    if (shape) k.roof(0, h, 0, w + 1.6, Math.min(w, d) * 0.34, d + 1.6, roof, shape === 'hip' ? Math.min(w, d) * 0.5 : 0)
    else k.box(0, h, 0, w * 0.92, 0.9, d * 0.94, big ? roof : '#dfe0de')
    if (big) k.roof(0, h + 0.9, 0, w, 3, d, roof, 5)
    else for (const s of [-1, 1]) for (let u = -w / 2 + 2; u < w / 2 - 2; u += 4) k.box(u + 1, 0.4, s * (d / 2), 2.3, 2.5, 0.16, '#46565f')
  }
  /** A track on legs through points given as x, z and height. */
  const track = (points: [number, number, number][], rail: string, post: string) => {
    const k = kitAt(site, points[0][0], points[0][1])
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z, h]) => new THREE.Vector3(x - points[0][0], h, z - points[0][1])), true)
    const n = 72
    const all = curve.getSpacedPoints(n)
    for (let i = 0; i < n; i++) {
      const [p, q] = [all[i], all[i + 1]]
      const s = new THREE.Vector3(q.z - p.z, 0, p.x - q.x).setLength(0.9)
      for (const w of [-1, 1]) k.beam([p.x + s.x * w, p.y, p.z + s.z * w], [q.x + s.x * w, q.y, q.z + s.z * w], 0.42, rail)
      if (i % 2 === 0) k.beam([p.x - s.x, p.y - 0.2, p.z - s.z], [p.x + s.x, p.y - 0.2, p.z + s.z], 0.3, rail)
      if (i % 3 === 0) k.beam([p.x + s.x * 2, -1, p.z + s.z * 2], [p.x, p.y, p.z], 0.45, post)
    }
  }
  track([[452, -190, 5], [466, -214, 8], [477, -240, 13], [464, -256, 15], [452, -236, 11], [468, -206, 7], [496, -194, 9], [524, -176, 12], [550, -150, 15], [576, -128, 12], [600, -114, 8], [606, -126, 9], [584, -140, 11], [556, -160, 7], [522, -186, 5], [486, -184, 4]], '#c23b2e', '#e6e4dd')
  track([[367, -62, 5], [392, -60, 9], [418, -56, 14], [450, -44, 15], [472, -22, 9], [492, -4, 5], [516, -2, 8], [522, -16, 12], [504, -20, 9], [482, 4, 6], [476, 20, 9], [462, 12, 12], [448, -10, 8], [440, -34, 5], [402, -46, 4], [372, -48, 4]], '#3c6eb4', '#e6e4dd')
  // The round stage on the square, and the plaza by the gate with a star in it.
  const stage = spot(342, -147)
  for (let i = 0; i < 16; i++) stage.beam([Math.cos(i * 0.3927) * 13, 0, Math.sin(i * 0.3927) * 13], [Math.cos(i * 0.3927) * 13, 6, Math.sin(i * 0.3927) * 13], 0.5, '#f1f0ec')
  for (let i = 0; i < 16; i++) {
    const p = (a: number, r: number, y: number): P3 => [Math.cos(a * 0.3927) * r, y, Math.sin(a * 0.3927) * r]
    stage.quad(p(i + 1, 15, 6), p(i, 15, 6), p(i, 7, 8.6), p(i + 1, 7, 8.6), i % 2 ? '#5f86c8' : '#f1f0ec')
    stage.triangle(p(i + 1, 7, 8.6), p(i, 7, 8.6), [0, 10.4, 0], i % 2 ? '#f1f0ec' : '#5f86c8')
  }
  spot(235, -256).round(0, -0.6, 0, [[19, 0], [19, 0.9], [17, 1.2], [0.2, 1.3]], '#ddd2b6', 24)
  // A ship on a swing over the dark pond, slides, and a tower whose seats fly out.
  const ship = spot(286, -108, 0.9)
  for (const s of [-1, 1]) ship.beam([s * 9, 0, 0], [0, 14, 0], 0.7, '#f2f2ee')
  ship.path([[-9, 6, 0], [-5, 3.4, 0], [0, 2.6, 0], [5, 3.4, 0], [9, 6, 0]], 2.2, '#e08a2c')
  ship.beam([0, 14, 0], [0, 3, 0], 0.3, '#8d9296')
  for (const [x, z, s, color] of [[610, 40, 1, '#e6b23c'], [614, 52, -1, '#e6b23c'], [604, 46, -1, '#3d9fd0']] as const) {
    const slide = spot(x, z)
    slide.cylinder(0, 0, 0, 0.5, 12, '#e9e4d6', 8)
    slide.path(Array.from({ length: 20 }, (_, i): P3 => [Math.cos(i * 0.75 * s) * 5 + i * 0.4 * s, 11.6 - i * 0.55, Math.sin(i * 0.75 * s) * 5]), 1.2, color)
  }
  const swing = spot(432, -88)
  swing.cylinder(0, 0, 0, 0.9, 15, '#f2f2ee', 10)
  swing.round(0, 14, 0, [[6.5, 0], [6.8, 1.2], [0.4, 3.6]], '#d8433a', 16)
  for (let i = 0; i < 16; i++) {
    const [c, s] = [Math.cos((i / 8) * Math.PI), Math.sin((i / 8) * Math.PI)]
    swing.beam([c * 6.2, 14.2, s * 6.2], [c * 9.4, 7.4, s * 9.4], 0.08, '#8d9296')
    swing.box(c * 9.4, 6.6, s * 9.4, 0.7, 0.9, 0.7, '#3f8fc4')
  }
  // Low white walls along the kart tracks.
  for (const path of KARTS) for (let i = 2; i < path.length; i += 2) {
    const [ax, az, bx, bz] = path.slice(i - 2, i + 2)
    const long = Math.hypot(bx - ax, bz - az)
    for (const s of [-5.4, 5.4]) kitAt(site, (ax + bx) / 2 - ((bz - az) / long) * s, (az + bz) / 2 + ((bx - ax) / long) * s, bz - az, ax - bx).box(0, -0.4, 0, long * 0.7, 1, 0.5, i % 4 ? '#eeeeea' : '#c8303a')
  }
}

/** Where fans gather behind the main stand: a white canopy in an arc, red gates, and rows of stalls. */
function square(site: Site) {
  const arc = Array.from({ length: 13 }, (_, i): [number, number] => {
    const a = THREE.MathUtils.degToRad(35 + i * 9.2)
    return [331 + Math.cos(a) * 46, 4 + Math.sin(a) * 46]
  })
  arc.slice(1).forEach(([x, z], i) => {
    const [px, pz] = arc[i]
    const k = kitAt(site, (x + px) / 2, (z + pz) / 2, 331 - (x + px) / 2, 4 - (z + pz) / 2)
    const w = Math.hypot(x - px, z - pz) + 1.2
    k.box(0, 4.4, 0, w, 0.5, 9, '#f0eeea')
    for (const u of [-3.6, 3.6]) k.box(0, 0, u, 0.4, 4.4, 0.4, '#c9cac8')
  })
  const next = random(23)
  for (let row = 0; row < 4; row++) for (let i = 0; i < 9; i++) {
    const [x, z] = [292 + i * 8.6 + row * 10.4, 74 + i * 3.4 + row * 19]
    if (!site.free(x, z)) continue
    const k = kitAt(site, x, z, 0.37, -0.93)
    if (next() < 0.55) pagoda(k, 0, 0, 6.4, next() < 0.75 ? '#f4f3ef' : '#d63a34')
    else k.box(0, 0, 0, 6.6, 3, 3, ['#c8202a', '#22303f', '#f0efeb', '#1f7a5c', '#2b5fa8'][Math.floor(next() * 5)])
  }
  for (let row = 0; row < 4; row++) people(site, [300 + row * 10.4, 84 + row * 19, 366 + row * 10.4, 110 + row * 19], 0, { rows: 2, full: 0.75, seed: 60 + row, gap: 2.4 })
}

/** White peaked tents and the dark club house beside the last corner, below the wheel. */
function terrace(site: Site) {
  for (let i = 0; i < 6; i++) pagoda(kitAt(site, 146 + i * 6.2, -14 + i * 7.6, -0.76, 0.65), 0, 0, 9.5)
  const k = kitAt(site, 131, -34, -0.8, 0.6)
  k.box(0, 0, 0, 23, 7.2, 10, '#2d3134', 'plain', '#7d7a73')
  for (const y of [1, 4.4]) k.quad([-10.6, y, 5.05], [10.6, y, 5.05], [10.6, y + 2.2, 5.05], [-10.6, y + 2.2, 5.05], '#55686f')
  k.box(0, 10.4, 0, 24, 0.4, 11, '#e4e3df')
  for (const x of [-11, -4, 4, 11]) for (const z of [-4.8, 4.8]) k.box(x, 7.2, z, 0.25, 3.2, 0.25, '#d9d9d5')
  k.box(0, 8.3, 5, 23, 0.1, 0.1, '#d9d9d5')
}

/** Lattice towers of the power line past the first corner and along the park. */
const PYLONS = [[1010, 720], [820, 500], [690, 262], [640, -190], [470, -480], [250, -760], [-60, -900]] as const
function pylons(site: Site) {
  const tops = PYLONS.map(([x, z], i) => {
    const [px, pz] = PYLONS[Math.max(0, i - 1)]
    const [nx, nz] = PYLONS[Math.min(PYLONS.length - 1, i + 1)]
    const k = kitAt(site, x, z, nx - px, nz - pz)
    lattice(k, 0, 0, 4.4, 0.8, 0, 50, '#a9aeb0', 0.42, 9)
    for (const [y, w] of [[32, 8.5], [39, 7.4], [45.6, 6]]) for (const s of [-1, 1]) {
      k.beam([0, y, 0], [s * w, y + 0.4, 0], 0.34, '#a9aeb0')
      k.beam([0, y + 2.8, 0], [s * w, y + 0.4, 0], 0.24, '#a9aeb0')
    }
    return [32, 39, 45.6].flatMap((y, j) => [-1, 1].map((s) => k.at([s * [8.5, 7.4, 6][j], y - 1, 0])))
  })
  site.out.kind = 0
  const paint = new THREE.Color('#4a4e52').multiplyScalar(site.bright)
  for (let i = 0; i + 1 < tops.length; i++) tops[i].forEach((a, j) => {
    const b = tops[i + 1][j]
    const p = (f: number, up: number): P3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - 14 * 4 * f * (1 - f) + up, a[2] + (b[2] - a[2]) * f]
    for (let q = 0; q < 8; q++) site.out.quad(p(q / 8, 0), p((q + 1) / 8, 0), p((q + 1) / 8, 0.12), p(q / 8, 0.12), paint)
  })
}

/** Tall dark posts bent in at the top, in front of the seats, with wire between them. */
function fences(site: Site) {
  for (const [i, { line, side }] of STANDS.entries()) {
    if (i === 1 || i === 3) continue
    const run = along(line, 2, side, 5)
    const posts = run.map(({ near, far }) => {
      const [dx, dz] = [(far.x - near.x) / 2, (far.y - near.y) / 2]
      return { x: near.x - dx * 2.4, z: near.y - dz * 2.4, dx, dz }
    })
    for (const { x, z, dx, dz } of posts) {
      const k = kitAt(site, x, z, -dx, -dz)
      k.beam([0, -0.5, 0], [0, 3.3, 0], 0.16, '#1f2326')
      k.beam([0, 3.3, 0], [0, 4, 0.7], 0.14, '#1f2326')
    }
    for (let j = 0; j + 1 < posts.length; j++) {
      const [a, b] = [posts[j], posts[j + 1]]
      const [k, m] = [kitAt(site, a.x, a.z), site.level(b.x, b.z)]
      for (const h of [0.9, 2, 3.2]) k.beam([0, h, 0], [b.x - a.x, m - k.s.y + h, b.z - a.z], 0.045, '#3a4043')
    }
  }
}

/** Long boards, white or blue, with a name over the last row, and in front of the upper deck. */
function crowns(site: Site) {
  STANDS.forEach(({ line, side, look, crown, ink = ['#f1f1ee', '#26456f'] }) => {
    if (!crown) return
    const deep = depth(look)
    const tall = look.tiers.reduce((sum, t) => sum + t.lift + t.rise, 0)
    const run = along(line, deep, side, 12)
    const strip = (back: number, up: number, high: number, lap: number) => {
      for (let i = 0; i + 1 < run.length; i++) {
        const spot = ({ near, far }: (typeof run)[number]) => near.clone().lerp(far, back / deep)
        const [a, b] = [spot(run[i]), spot(run[i + 1])]
        const foot = Math.min(...[run[i].near, run[i].far, run[i + 1].near, run[i + 1].far].map((p) => site.course.survey(p.x, p.y).y))
        // The front looks from the last row to the first.
        const way = run[i].near.clone().sub(run[i].far)
        const k = kitAt(site, (a.x + b.x) / 2, (a.y + b.y) / 2, way.x, way.y, foot)
        const wide = a.distanceTo(b)
        k.box(0, up, 0, wide + 0.3, high, 0.3, ink[0])
        if (i % 2 === lap) sign(k, crown, 0, up + high * 0.25, 0.2, high * 0.5, ink[1])
        if (back === deep) for (const x of [-wide / 2, wide / 2]) k.box(x, up - 2.4, -0.3, 0.2, high + 2.4, 0.2, '#7d8286')
      }
    }
    strip(deep, tall + 1.9, ink === SKY ? 1.5 : 2.2, 0)
    if (look.tiers.length > 1) strip(look.tiers[0].walk + look.tiers[0].deep + 0.4, look.tiers[0].lift + look.tiers[0].rise + 1.4, 1.5, 1)
  })
}

/** Lamp and loudspeaker poles beside the road, as at every corner here. */
function poles(site: Site) {
  for (const [lap, off] of [[14.2, -44], [16.6, -26], [19.6, -24], [22.4, -26], [25.2, -20], [27.4, -26], [30.4, -26], [33, -17], [37, -16], [41.2, 26], [50.2, 30], [55, 18], [63, -20], [68, 48], [87, -22], [90.6, -18], [96.8, -26], [98.4, -20]]) {
    const p = at(site.course, lap, off)
    const k = kitAt(site, p.x, p.z, p.dx, p.dz)
    k.cylinder(0, -1, 0, 0.16, 11, '#b9bcba', 6, 'plain', 0.1)
    for (const [y, s] of [[8.4, 1], [8.4, -1], [7.2, 1], [7.2, -1]]) {
      k.beam([0, y, 0], [s * 1.1, y, 0], 0.1, '#8d9296')
      k.round(s * 1.2, y - 0.3, 0.2, [[0.42, 0], [0.12, 0.5]], '#d9dad6', 8)
    }
  }
}

/** Trucks, white cabins and cars behind the pits and down by the ponds. */
function yards(site: Site) {
  const next = random(41)
  // None on the road or in the gravel beside it.
  const lot: Site = { ...site, free: (x, z) => site.free(x, z) && !site.gravel?.(x, z) && site.course.survey(x, z).away > 24 }
  parked(lot, 126, 216, -49.5, 124, 44, 0.8, 7)
  parked(lot, 264, 414, 4, 32, 50, 0.7, 8)
  parked(lot, 455, 561, 58, 92, 80, 0.6, 9)
  parked(lot, 40, 20, 40, 70, 34, 0.5, 10)
  parked(lot, 440, 212, 5, 30, 90, 0.5, 11)
  for (const [x, z, w, d, turn] of [[238, 300, 60, 36, 0.86], [202, 214, 130, 9, -0.864], [90, 300, 60, 30, 0.2], [470, 500, 90, 14, -0.7], [505, 548, 40, 16, 0.55], [400, 400, 70, 12, -0.8]] as const) {
    const k = kitAt(site, x, z, Math.sin(turn), Math.cos(turn))
    for (let v = -d / 2; v <= d / 2; v += 9) for (let u = -w / 2; u <= w / 2; u += 4.4) {
      const [px, , pz] = k.at([u, 0, v])
      if (next() < 0.3 || !site.free(px, pz) || site.course.survey(px, pz).away < 24) continue
      const q = kitAt(site, px, pz, Math.sin(turn), Math.cos(turn))
      const color = ['#f0f0ec', '#e4e5e2', '#c8303a', '#22303f', '#f0f0ec', '#2b5fa8'][Math.floor(next() * 6)]
      q.box(0, 0.7, 0, 2.6, 2.9, 7.4, color)
      q.box(0, 0, 0, 2.3, 0.7, 6.8, '#1d1f22')
    }
  }
}

/** Grass where people sit: over Spoon and on the way there. */
const BANKS: Hill[] = [[63.6, 69.6, R, 48, 62, 0.8], [57.4, 61.4, R, 20, 32, 0.6]]

/** The town: small houses under grey tiles, to the east and south. */
const TOWN = [[880, -260, 230, 7], [1020, 140, 260, 8], [900, 560, 220, 6], [560, -520, 200, 5], [330, 1080, 230, 6], [-260, 900, 200, 5], [-620, -620, 170, 4]] as const

/** Mountains inland, blue with distance, and none where the sea is. */
const RANGES: Range[] = [[5200, -58, 300, '#4d6474', '#56707a', 0.1], [6400, -58, 560, '#7f96ab', '#879db0', 0]]
const inland = (bearing: number) => THREE.MathUtils.smoothstep(Math.cos(THREE.MathUtils.degToRad(bearing - 292)), -0.15, 0.7)

/** Walls painted red, white and green below the stands at the last corners. */
const WALLS = [[95.1, 98.6, -25.5]] as const

function build(site: Site): Span[] {
  mainStand(site)
  wheel(site)
  park(site)
  square(site)
  terrace(site)
  pylons(site)
  fences(site)
  crowns(site)
  poles(site)
  yards(site)
  for (const [from, to, off] of WALLS) blocks(site, from, to, off, ['#c43a30', '#eeeeea', '#1f8f5c'], 1.1)
  villages(site, TOWN, random(53), ['#e2ded4', '#cfc9bb', '#d9d9d5', '#b9aa94', '#c4c8c8'], ['#5d656b', '#4a5157', '#6f777c', '#3f464c'])
  hillside(site, BANKS, 71, ['#c4161c', '#f1efe9', '#ea6a10', '#24304a'], undefined, 0.3)
  const screens = [[500, 664, 560, 770], [262, 464, 150, 420], [-150, 30, -140, -70]].map(([x, z, tx, tz]) => screen(kitAt(site, x, z, tx - x, tz - z), 11, 6.4, 3.4))
  return [gate(site), ...screens, crossing(site, 92.35, { left: 22, right: 18, floor: 6.6, color: '#2c3238', side: 1.4, wide: 3, stairs: true, slim: true })]
}

/** Buildings on the map by their middle and the colour of their roofs, seen from above. */
const ROOFS = ['#f6f2f1', '#d6d3d2', '#cfc8c3', '#bcb6b3', '#b7a49e', '#a29690', '#8493a5', '#c86b70', '#907f79', '#746866', '#505249', '#5b8abf', '#eeedea']
const SPECIAL: [x: number, z: number, roof: number][] = [[411, 520, 8], [429, 514, 8], [36, 546, 11], [115, 729, 12], [-104, 434, 6], [-84, 448, 6], [369, -17, 7], [-489, -134, 7], [-468, 93, 7]]
/** Halls the map has where the stands are. */
const GONE = [[256, 112], [347, 213], [233, 111], [241, 135], [208, 82], [397, 273], [435, 334], [563, 798], [134, -34], [321, 52], [302, 40], [351, 48], [231, 220], [109, -151]]
const CREW = [[156, 203], [258, 320], [289, 356], [213, 291], [100, 307], [256, 364]]

function house(site: Site, b: Block): boolean {
  const { x, y: z } = b.box.getCenter(new THREE.Vector2())
  const size = Math.abs(THREE.ShapeUtils.area(b.pts))
  if (GONE.some(([u, v]) => near(b, u, v, 9))) return true
  const roof = ROOFS[SPECIAL.find(([u, v]) => near(b, u, v, 10))?.[2] ?? [1, 2, 0, 3, 5, 2, 4][Math.abs(Math.round(x * 3 + z)) % 7]]
  if (CREW.some(([u, v]) => near(b, u, v, 12))) {
    // White offices of three floors, with rows of square windows.
    const { k, w, d } = kitOf(site, b)
    const floors = size > 1500 ? 3 : 2
    k.box(0, 0, 0, w, floors * 3.4 + 0.6, d, '#eef0ef', 'plain', '#cbc7c1')
    for (const s of [-1, 1]) for (let f = 0; f < floors; f++) for (let u = -w / 2 + 2; u < w / 2 - 1.6; u += 3.6) {
      const [a, c, y, e] = [u, u + 2, 1 + f * 3.4, (s * d) / 2 + s * 0.05]
      k.quad([s > 0 ? a : c, y, e], [s > 0 ? c : a, y, e], [s > 0 ? c : a, y + 1.5, e], [s > 0 ? a : c, y + 1.5, e], '#4e6170')
    }
    k.box(w * 0.32, floors * 3.4 + 0.6, 0, w * 0.1, 1.6, d * 0.4, '#dadcda')
  } else if (near(b, 228, -22, 12)) {
    const { k, w, d } = kitOf(site, b)
    k.box(0, 0, 0, w, 7, d, '#e9e6df', 'suite', '#ddd9d3')
    k.box(0, 4, d / 2, w, 1.2, 1.6, '#c8303a')
  } else if (size > 4000) {
    // Factories: pale ribbed walls and a long line of vents on the roof.
    const { k, w, d } = kitOf(site, b)
    k.box(0, 0, 0, w, b.h, d, '#d9d8d2', 'shed', roof)
    for (const v of [-0.3, 0, 0.3]) k.box(0, b.h, v * d, w * 0.92, 1.3, 2.4, '#b3afa9')
  } else if (size > 260) hall(site, b, ['#d8d9d5', '#c4c8c8', '#dfdacd'][Math.round(x + 2000) % 3], roof, size > 700 ? 'shed' : 'office', size > 500 ? 1.4 : 0)
  else if (Math.abs(Math.round(x + z)) % 3 === 0) {
    const { k, w, d } = kitOf(site, b)
    marquee(k, w, d, Math.max(4.6, b.h * 0.8), '#eeeeea')
  } else {
    const { k, w, d } = kitOf(site, b)
    k.box(0, 0, 0, w, 4.4, d, '#dedbd2', 'house', 'none')
    for (const s of [-1, 1]) k.triangle([(s * w) / 2, 4.4, -d / 2], [(s * w) / 2, 4.4, d / 2], [(s * w) / 2, 6.6, 0], '#dedbd2')
    k.roof(0, 4.3, 0, w + 1, 2.4, d + 1.2, '#6f7579')
  }
  return true
}

const solids = (course: Course): Block[] => {
  const box = (x: number, z: number, w: number, d: number) => rect(x, z, w, d).map(([a, b]) => new THREE.Vector2(a, b))
  const turned = ([x, z, w, d, h, turn]: House) => {
    const [c, s] = [Math.cos(THREE.MathUtils.degToRad(turn)), Math.sin(THREE.MathUtils.degToRad(turn))]
    return block(course, rect(0, 0, w, d).map(([a, b]) => new THREE.Vector2(x + a * c + b * s, z - a * s + b * c)), h)
  }
  return [block(course, box(WHEEL.x, WHEEL.z, 34, 34), 50), block(course, box(131, -34, 22, 22), 10), ...PARK.map(turned), block(course, box(342, -147, 30, 30), 10)]
}

/** Cherry trees in bloom: rows from x, z to x, z. */
const CHERRIES = [[212, 268, 262, 330], [90, 262, 60, 318], [190, 20, 262, -4], [392, 268, 420, 330], [500, 560, 560, 580], [120, 410, 60, 412], [-40, 330, -52, 262], [-60, 200, -90, 130], [210, 460, 226, 520], [300, 366, 250, 398], [-20, -108, 90, -86], [-230, -40, -200, -58], [-330, 60, -260, 6]] as const

/** What turns green leaves into this colour. */
const leaves = (hex: string) => {
  const c = new THREE.Color(hex)
  return c.setRGB(c.r * 7.4, c.g * 4.6, c.b * 11)
}

function trees(): Planted[] {
  const [scrub, moss, dark] = ['#8d7f5c', '#66713f', '#46552f'].map(leaves)
  const bare = '#a39a8c'
  const pink = new THREE.Color(8, 2.8, 11.4)
  const next = random(29)
  const wild = treesOf(SUZUKA_LAND, (x, z): Planted => {
    const roll = next()
    // Low scrub round both ponds. Elsewhere dark evergreens, and grey ones without leaves in between.
    if (cleared(x, z)) return [x, z, 0.34 + next() * 0.2, 'broadleaf', roll < 0.6 ? scrub : moss, 0.6]
    if (roll < 0.34) return [x, z, 0.72 + next() * 0.3, 'bare', bare]
    return [x, z, 0.62 + next() * 0.45, roll < 0.72 ? 'broadleaf' : 'conifer', roll < 0.72 ? dark : undefined]
  })
  const bloom = CHERRIES.flatMap(([x0, z0, x1, z1]) => {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 9)
    return Array.from({ length: n + 1 }, (_, i): Planted => [x0 + ((x1 - x0) * i) / n + next() * 3 - 1.5, z0 + ((z1 - z0) * i) / n + next() * 3 - 1.5, 0.42 + next() * 0.16, 'broadleaf', pink])
  })
  return [...bloom, ...wild.filter(([x, z]) => !unwooded(x, z))]
}

/** Grass without a tree on it: where people sit over Spoon, below the long stand, in the arms of the hairpin, by the first Degner and on the ball ground. */
const OPEN = [
  // The square behind the main stand, and the slope between the wheel and the park.
  [262, 50, 340, 64, 402, 62, 434, 84, 412, 150, 398, 196, 446, 262, 444, 290, 396, 244, 330, 160], [96, -100, 130, -130, 236, -110, 300, -40, 340, 10, 260, 14, 150, -10, 120, -60],
  [-1121, -172, -1141, -217, -1163, -264, -1221, -317, -1290, -324, -1349, -309, -1405, -250, -1403, -175, -1367, -120, -1385, -102, -1428, -165, -1430, -259, -1359, -333, -1293, -350, -1211, -341, -1140, -276, -1118, -228, -1097, -182],
  [285, 560, 330, 530, 400, 560, 470, 700, 540, 770, 400, 690], [-722, 20, -640, -110, -612, -80, -596, 40, -578, 150, -650, 140, -705, 40],
  [-600, -110, -560, -150, -546, -70, -540, 30, -560, 160, -580, 160, -600, 20], [-540, 235, -390, 235, -300, 110, -380, 180, -500, 225],
  [-460, -112, -350, -90, -315, -40, -312, 0, -342, 40, -387, 54, -440, 40, -458, 0], [-470, -245, -256, -245, -260, -108, -445, -112],
].map((p) => ring(...p)).map((pts) => ({ pts, box: new THREE.Box2().setFromPoints(pts) }))
const spotAt = new THREE.Vector2()
const unwooded = (x: number, z: number) => OPEN.some((p) => p.box.containsPoint(spotAt.set(x, z)) && inside(p.pts, x, z))

/** Open banks where the map still has woods: round the ponds inside the first corners and behind the pits. */
function cleared(x: number, z: number) {
  return (x > 480 && x < 596 && z > 545 && z < 705) || (x > 250 && x < 440 && z > 355 && z < 545)
}

/** The building over the garages: a terrace of seats, dark glass and a white roof in front, white ribbons round the back and both ends. */
function pits({ layout, shell, glass, rail, sweep, guests, color, cars }: PitTools) {
  const { front } = layout
  const [from, to] = [layout.from - 3, layout.to + 3]
  const rear = Math.max(layout.back, Math.min(front + 32, 52))
  const [white, grey, dark] = ['#eef0ef', '#a9adae', '#25313a']
  const step = 9
  sweep(shell, layout, from, to, [
    [[front - 1.6, FLOOR], [front, FLOOR], grey],
    [[front - 1.6, FLOOR + 2.6], [front - 1.6, FLOOR], '#2b2f33'],
    // Rows of seats on top.
    ...[0, 1, 2, 3, 4].flatMap((i) => [
      [[front - 0.6 + i * 1.1, FLOOR + 1.6 + i * 0.5], [front - 1.6 + i * 1.1, FLOOR + 1.6 + i * 0.5], '#b9b7b0'],
      [[front - 0.6 + i * 1.1, FLOOR + 2.1 + i * 0.5], [front - 0.6 + i * 1.1, FLOOR + 1.6 + i * 0.5], '#e4e6e5'],
    ] as [[number, number], [number, number], string][]),
    [[front + 7, FLOOR + 3.6], [front + 3.8, FLOOR + 3.6], '#b9b7b0'],
    [[front - 1, 13], [front + 7, 12.6], '#c9ccca'],
    [[front - 1, 13.9], [front - 1, 13], white],
    [[rear + 1.4, 13.9], [front - 1, 13.9], '#cfccc7'],
    [[rear + 1.4, 12.9], [rear + 1.4, 13.9], white],
    // Two balconies like white ribbons behind.
    [[rear + 3, 4.2], [rear + 3, 5.8], white], [[rear, 5.8], [rear + 3, 5.8], '#c4c2bb'],
    [[rear + 2.4, 8.4], [rear + 2.4, 9.8], white], [[rear, 9.8], [rear + 2.4, 9.8], '#c4c2bb'],
    [[rear, -1.5], [rear, 1], '#c9ccca'],
  ], step)
  sweep(glass, layout, from, to, [
    [[front + 7, 12.7], [front + 7, FLOOR + 3.6], dark],
    [[rear, 1], [rear, 4.2], '#3c4a54'], [[rear, 5.8], [rear, 8.4], dark], [[rear, 9.8], [rear, 12.9], dark],
  ], step)
  sweep(rail, layout, from, to, [[[front - 1.5, FLOOR + 3.6], [front - 1.5, FLOOR + 2.6], '#c3cdd1']], step)
  for (let u = from + 4; u < to; u += 8.4) {
    shell.in(frameAt(layout, u, front + 6.8)).box([0, 10.4, 0], [0.3, 4.6, 0.3], '#d9dcdc')
    shell.in(frameAt(layout, u, rear + 1)).box([0, 6, 0], [0.4, 14, 0.4], '#d9dcdc')
  }
  // Each team hangs its colours over its garages.
  for (const plot of layout.plots) {
    if (!plot.team) continue
    const paint = color(plot.team)
    const c = new THREE.Color(paint)
    const ink = c.r * 0.3 + c.g * 0.6 + c.b * 0.1 > 0.32 ? '#15181b' : '#f4f5f3'
    shell.in(frameAt(layout, plot.at, front - 1.7)).box([0, FLOOR + 1.25, 0], [plot.width - 0.5, 3, 0.08], paint).box([0, FLOOR - 0.12, -0.05], [plot.width - 0.5, 0.16, 0.06], ink)
    // The numbers of both cars.
    cars(plot.team).slice(0, 2).forEach((number, i) => {
      const { shapes, wide } = lettering(number, 1.9, 1.5)
      const x0 = (i ? -1 : 1) * plot.width * 0.25
      for (const s of shapes) {
        const [a, b, d, e] = s.map(([u, v]): [number, number, number] => [x0 + wide / 2 - u, FLOOR + 0.3 + v, -0.08])
        shell.patch([a, b, d, e], ink).patch([e, d, b, a], ink)
      }
    })
  }
  // Round ends: every ribbon goes on round half a circle.
  const V = (u: number, out: number, up: number): [number, number, number] => {
    const p = layout.at(u, out)
    return [p.x, p.y + up, p.z]
  }
  shell.in(new THREE.Matrix4())
  glass.in(new THREE.Matrix4())
  const [mid, half] = [(front - 1 + rear + 1.4) / 2, (rear + 2.4 - front) / 2]
  for (const [u0, s] of [[from, -1], [to, 1]] as const) {
    const n = 12
    const spot = (i: number, grow: number, up: number) => {
      const a = (i / n) * Math.PI
      return V(u0 + s * Math.sin(a) * (half * 0.75 + grow), mid - Math.cos(a) * (half + grow), up)
    }
    const both = (kit: typeof shell, i: number, grow: number, low: number, high: number, color: string, lean = 0) => {
      const [a, b, c, d] = [spot(i, grow, low), spot(i + 1, grow, low), spot(i + 1, grow + lean, high), spot(i, grow + lean, high)]
      kit.patch([a, b, c, d], color).patch([d, c, b, a], color)
    }
    for (let i = 0; i < n; i++) {
      both(shell, i, -1.4, -1.5, 1, '#c9ccca')
      both(glass, i, -1.4, 1, 4.2, '#3c4a54')
      both(shell, i, 1.4, 4.2, 5.8, white, 0.5)
      both(shell, i, 1.9, 5.8, 5.9, '#c4c2bb', -3.2)
      both(glass, i, -1.4, 5.8, 8.4, dark)
      both(shell, i, 0.8, 8.4, 9.8, white, 0.4)
      both(shell, i, 1.2, 9.8, 9.9, '#c4c2bb', -2.6)
      both(glass, i, -1.4, 9.8, 13, dark)
      both(shell, i, 0, 13, 13.9, white)
      const [a, b, c] = [spot(i, 0, 13.9), spot(i + 1, 0, 13.9), V(u0, mid, 13.9)]
      shell.patch([a, b, c, c], '#cfccc7').patch([c, c, b, a], '#cfccc7')
    }
  }
  // People on the terrace, and standing behind its rail.
  for (let i = 0; i < 6; i++) for (let u = from + 2, n = 0; u < to - 8; u += 8, n++) {
    const [out, up] = i ? [front - 1.2 + i * 1.1, FLOOR + 1.1 + i * 0.5] : [front - 1.35, FLOOR + 2.6]
    const [a, b, c, d] = [V(u, out, up), V(u + 8, out, up), V(u + 8, out + 0.35, up + 1.5), V(u, out + 0.35, up + 1.5)]
    addRow(guests, a, b, c, d, n * 8, 8, 310 + i * 7, { full: i ? 0.62 : 0.4 })
  }
  // A room of dark glass on the roof by the end of the straight, with white lines between its floors under a wide flat canopy.
  const lounge = to - 34
  glass.in(frameAt(layout, lounge, front + 13)).box([0, 17.6, 0], [30, 7.4, 13], '#1c2c44')
  shell.in(frameAt(layout, lounge, front + 13)).box([0, 21.6, 0], [36, 0.7, 19], white).box([0, 17.6, 0], [30.6, 0.5, 13.6], white).box([0, 14.2, 0], [30.6, 0.6, 13.6], white)
  for (let x = -15; x <= 15; x += 5) shell.box([x, 17.6, -6.6], [0.3, 7.4, 0.3], white)
  // White stair heads on the roof, three of them with a dark box that carries screens.
  const long = to - from
  for (const [i, f] of [0.06, 0.27, 0.46, 0.65, 0.84].entries()) {
    shell.in(frameAt(layout, from + long * f, front + 9)).box([0, 16, 4], [9, 4.4, 8], white).box([0, 18.3, 4], [9.8, 0.4, 8.8], '#d9dcdc')
    if (i % 2 === 0) shell.box([12, 17.4, 0], [6.4, 7, 5], '#22282e')
  }
  shell.in(new THREE.Matrix4())
}

/** Red down the straight and through the first curves, blue and green round the ponds, blue and yellow up the hill. */
function board(lap: number, side: -1 | 1) {
  const turn = Math.floor(lap * 4) % 2
  const within = (list: number[][]) => list.some(([a, b]) => lap > a && lap < b)
  if (side === L && within([[11, 21], [24, 29.6], [41.4, 44], [59, 63]])) return 'tyres' as const
  if (side === R && within([[21.4, 24], [29.8, 31.6], [49, 51.4], [65, 71.5], [86, 90]])) return 'tyres' as const
  if (lap > 98 || lap < 9.6) return AD.red
  if (side === R && lap < 16.8) return turn ? AD.blue : AD.green
  if (lap < 24) return AD.red
  if (lap < 34) return turn ? AD.blue : AD.yellow
  if (within([[91, 95.4]])) return AD.navy
  if (lap > 45 && lap < 52.4) return AD.teal
  if (within([[53.4, 58], [73, 85]])) return null
  if (within([[34, 41], [90, 91]])) return AD.yellow
  return turn ? AD.green : AD.blue
}

/** No barrier crosses the painted island of the chicane. */
const wall = (lap: number, side: -1 | 1) => (side === L && lap > 92.5 && lap < 94.7 ? NaN : undefined)

export const SUZUKA: Own = {
  mountains: { list: RANGES, share: inland, hazy: true },
  gravel: GRAVEL, tarmac: TARMAC, paint: PAINT, bare: [...stripsOf(SUZUKA_LAND), ...STROKES.flatMap((p) => ('band' in p ? [p.band] : []))],
  stands, solids, house, build, trees, dunes, wall, board, pits, cover: '#e9eae6', uncleared: (x, z) => !cleared(x, z) && !unwooded(x, z),
}
