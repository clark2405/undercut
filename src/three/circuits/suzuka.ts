import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import { AD } from '../env-textures'
import type { P3 } from '../landmark-kit'
import type { Range } from '../mountains'
import { rect } from '../landmark-kit'
import { FLOOR, frameAt, type PitTools } from '../pit-building'
import { random } from '../textures'
import { areasOf, stripsOf, treesOf } from './land'
import type { Band, Grandstand, Own, Paint, Planted, Site } from './own'
import { at, band, bigWheel, blocks, ceiling, crossing, frame, hall, kitAt, kitOf, L, marquee, mown, near, pagoda, people, R, ring, screen, sign, spanOf } from './fixtures'
import { type Hill, hillside, lattice, villages } from './parts'
import { inside } from '../mesh'
import { parked } from './pieces'
import { along, block, deck, grandstand, type Seating } from './seating'
import { SUZUKA_LAND } from './suzuka-land'

/**
 * Suzuka as it stands in early spring. Places were measured on a satellite picture laid over the map,
 * heights and shapes taken from photographs. Offsets from the road are in metres from its middle.
 */

const [GREEN, GRAVEL_LINE] = ['#17a673', '#8a7868']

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
const stroke = (side: -1 | 1, from: number, to: number, a: number, b: number): Paint => ({ color: GREEN, band: band(side, [from, a, a + 0.5], [from + 0.3, a, b], [to - 0.3, a, b], [to, a, a + 0.5]) })
const STROKES: Paint[] = [
  stroke(L, 11.9, 16.6, 5.8, 9.4), stroke(R, 64.9, 70.2, 5.8, 9.2), stroke(L, 21.2, 22.8, 5.8, 8), stroke(R, 24.4, 26.2, 5.8, 8), stroke(L, 28, 29.4, 5.8, 8),
  stroke(L, 32.2, 34.8, 5.8, 8), stroke(L, 39.2, 41, 5.8, 8.2), stroke(L, 42.4, 43.6, 5.8, 8.2), stroke(R, 50.6, 52, 5.8, 8.2), stroke(R, 70.4, 72.4, 5.8, 8.4), stroke(R, 86.2, 88.2, 5.8, 8.4),
  stroke(L, 94.9, 96.6, 6.8, 9.4),
]

/** Furrows of the rake in the gravel, side by side along the road. */
const raked = (side: -1 | 1, from: number, to: number, a: number, b: number): Paint[] =>
  Array.from({ length: Math.floor((b - a) / 3.4) }, (_, i): Paint => ({ color: GRAVEL_LINE, strength: 0.5, band: band(side, [from, a + i * 3.4, a + i * 3.4 + 1.5], [to, a + i * 3.4, a + i * 3.4 + 1.5]) }))

const area = (color: string, area: number[]): Paint[] => [{ color, soft: true, area }]
const PAINT: Paint[] = [
  // Grass mown in stripes, under everything else.
  ...mown([285, 560, 390, 570, 470, 700, 440, 720, 330, 640], 142, 7, '#a59a5c', 0.4),
  ...mown([500, 720, 560, 660, 590, 590, 600, 640, 575, 720, 540, 745], 20, 6, '#a59a5c', 0.4),
  ...mown([-1340, -250, -1200, -260, -1180, -200, -1210, -230, -1330, -200], 90, 6, '#a59a5c', 0.4),
  ...areasOf(SUZUKA_LAND),
  // Grass all the way down the straight on the side of the stands.
  { color: '#7f7140', soft: true, band: band(L, [99.4, 7, 9], [100, 7, 14], [104, 7, 15], [109.6, 7, 14]) },
  // A narrow road runs through the grass below the stand at the top of the hill.
  { color: '#7f7140', soft: true, area: [2, 150, 22, 160, 20, 200, 10, 236, 2, 252, -14, 246, -6, 214, 4, 188] },
  { color: '#5f5e60', soft: true, wide: 4.4, path: [14, 128, 17, 160, 13, 196, 3, 224, -12, 246] },
  ...raked(L, 13.4, 15.8, 25, 42), ...raked(L, 20.6, 23.4, 10, 24), ...raked(R, 19.4, 21.6, 10, 30), ...raked(R, 24.6, 26.8, 9, 24), ...raked(L, 27, 29, 10, 24),
  ...raked(R, 29.6, 32, 10, 24), ...raked(R, 67, 69.4, 30, 42), ...raked(R, 86.4, 89.4, 28, 42), ...raked(L, 41.6, 43, 9, 26),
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
  ...[[-890, -100, -858, -100, -860, -53, -896, -59], [-920, -108, -901, -105, -904, -59, -923, -62], [-762, -130, -715, -97, -737, -70, -781, -103]].flatMap((p) => area('#57637c', p)),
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

/** Every stand: the front row as driven past, which side of the road it is on, how deep it reaches and what it is like. */
const STANDS: { line: number[]; side: -1 | 1; look: Seating; crown?: string }[] = [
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
  { line: [518.5, 784, 495.4, 768.5, 472.3, 743.5, 449.2, 714.6, 426.2, 693.5, 395.4, 666.5, 372.3, 651.2, 345.4, 630, 314.6, 601, 287, 579], side: L, look: open(27, 9.4, 1.6, mixed('#8f8a80', '#9c968b')) },
  // The hill along the curves.
  { line: [197, 500, 181, 437], side: L, look: open(20, 7) },
  { line: [167.8, 420, 150.4, 402.6, 128.7, 390.9, 85.2, 389.6, 46, 385.2, 24.3, 372.2], side: L, look: open(18, 6.8), crown: 'PELLUNE' },
  { line: [20, 368, 7, 354.8, -10.4, 330.9, -23.5, 304.8, -27.8, 272.2], side: L, look: open(11, 4.8) },
  { line: [-32, 233, -19, 209, -8.3, 191.7, -0.9, 165.7, -1.7, 135, -14.8, 122, -36.5, 107, -58, 96, -80, 92.6], side: L, look: open(18, 6.6) },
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
const REACH = 40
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
  return gap >= REACH * REACH ? 0 : 3.6 * THREE.MathUtils.smoothstep(away, 15, 25) * (1 - THREE.MathUtils.smoothstep(Math.sqrt(gap), 24, REACH))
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
  // Stairs in towers behind it.
  for (const x of [60, 150]) {
    const y = foot(x)
    k.box(x, y - 1, back - 8.6, 7, 24, 5.6, '#4c5157')
    k.box(x, y + 1, back - 11.5, 5.4, 19, 0.2, '#262b36')
    for (let i = 0; i < 6; i++) k.box(x, y + 2 + i * 3.4, back - 8.6, 7.4, 0.35, 6, '#8d9296')
  }
  // The box: seats below, a dark floor of glass that leans out over them, and a flat roof with a prow.
  const [a, b] = MAIN.box
  const y = foot(b) + 17
  const deep = 26
  const edge = (h: number, out: number): P3[] => [[a, y + h, -12 + out], [b + 1 + out * 1.6, y + h, -12 + out], [b + 1 + out * 1.6, y + h, -12 - deep], [a, y + h, -12 - deep]]
  const wall = (low: P3[], high: P3[], colors: string[]) => low.forEach((p, i) => k.quad(p, low[(i + 1) % 4], high[(i + 1) % 4], high[i], colors[i]))
  const [navy, glass] = ['#26313d', '#6f949a']
  wall(edge(-1, 0), edge(0.6, 0), [white, navy, navy, navy])
  wall(edge(0.6, 0), edge(8.4, 2.6), [glass, glass, navy, navy])
  wall(edge(8.4, 2.6), edge(9.6, 4), ['#cfd6d6', '#cfd6d6', navy, navy])
  const lid = edge(9.6, 4)
  k.quad(lid[0], lid[1], lid[2], lid[3], '#d5d3cf')
  ceiling(site, k, (a + b) / 2, y - 1.05, -12 - deep / 2, b - a, deep, '#4a5056')
  for (let i = 0; i <= 22; i++) {
    const x = a + ((b - a) * i) / 22
    k.beam([x, y + 0.6, -11.9], [x, y + 8.4, -9.3], 0.16, '#33424a')
    if (i % 4 === 0) k.beam([x, y + 9.4, -8.4], [x, y + 11.4, -14], 0.3, '#3a4650')
  }
  for (const h of [3.2, 5.8]) k.beam([a, y + h, -11.95 + (h - 0.6) / 3], [b + 3, y + h, -11.95 + (h - 0.6) / 3], 0.2, '#33424a')
  k.beam([a + 2, y + 11.4, -14], [b - 1, y + 11.4, -14], 0.35, '#3a4650')
  for (let x = a + 3; x < b; x += 11.4) for (const z of [-14, -36]) k.beam([x, foot(x) - 1, z], [x, y - 1, z], 1.1, concrete)
  k.box((a + b) / 2, foot(b) - 1, -40, b - a, 13, 5, '#bcb7ad', 'suite')
}

/** The gantry over the road before the first corner: a dark lattice tower by the pits, red boards from there to the grass. */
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
    k.box((right - left) / 2, low + 0.3, z * 0.9, left + right, 3, 0.1, '#c8202a')
    k.box((right - left) / 2, low + 0.3, z * 0.95, (left + right) * 0.42, 3, 0.1, '#4b2440')
    for (const x of [-11.1, 5.4]) sign(k, 'KYRVANTA', x, low + 1.15, z * 1.02, 1.1, '#ffffff', turn)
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

/** Rides and low bright houses across the street from the wheel. */
function park(site: Site) {
  const spot = (x: number, z: number, turn = 0) => kitAt(site, x, z, Math.sin(turn), Math.cos(turn))
  /** A track on legs through points given as x, height, z. */
  const track = (x: number, z: number, points: [number, number, number][], rail: string, post: string) => {
    const k = spot(x, z)
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), true)
    const all = curve.getSpacedPoints(64)
    for (let i = 0; i < 64; i++) {
      const [p, q] = [all[i], all[i + 1]]
      const s = new THREE.Vector3(q.z - p.z, 0, p.x - q.x).setLength(0.8)
      for (const w of [-1, 1]) k.beam([p.x + s.x * w, p.y, p.z + s.z * w], [q.x + s.x * w, q.y, q.z + s.z * w], 0.28, rail)
      if (i % 3 === 0) k.beam([p.x, 0, p.z], [p.x, p.y, p.z], 0.3, post)
    }
  }
  track(300, -80, [[-22, 4, -20], [0, 9, -34], [20, 5, -20], [24, 12, 6], [8, 4, 24], [-12, 8, 18], [-24, 3, 4]], '#e08a2c', '#d8d8d4')
  track(440, -20, [[-30, 5, -26], [-6, 14, -34], [18, 6, -16], [42, 10, 4], [30, 4, 22], [6, 11, 18], [-22, 5, 10]], '#3d7fc0', '#e9e9e5')
  track(560, -120, [[-40, 6, -10], [-16, 20, -24], [14, 7, -20], [40, 16, 0], [18, 5, 20], [-20, 12, 18]], '#f2f2ee', '#c9cbc8')
  // Round tents, slides into the pools, and a tower whose seats swing out.
  for (const [x, z, r, color] of [[395, -96, 8, '#d8433a'], [470, -108, 9, '#e6b23c'], [430, -64, 7, '#3f8fc4'], [512, -20, 7, '#d8433a'], [488, 30, 8, '#58a868']] as const) spot(x, z).round(0, 0, 0, [[r, -1], [r, 3.4], [r * 1.12, 3.6], [0.3, 7.4]], color, 14)
  const slide = spot(588, 20)
  slide.box(0, 0, 0, 5, 11, 5, '#e9e4d6')
  for (const [s, color] of [[1, '#3d9fd0'], [-1, '#e6b23c']] as const) slide.path(Array.from({ length: 18 }, (_, i): P3 => [s * (4 + Math.sin(i * 0.8) * 5), 10.6 - i * 0.6, 3 + i * 1.6]), 1.1, color)
  const swing = spot(380, 5)
  swing.cylinder(0, 0, 0, 0.9, 15, '#f2f2ee', 10)
  swing.round(0, 14, 0, [[6.5, 0], [6.8, 1.2], [0.4, 3.6]], '#d8433a', 16)
  for (let i = 0; i < 16; i++) {
    const [c, s] = [Math.cos((i / 8) * Math.PI), Math.sin((i / 8) * Math.PI)]
    swing.beam([c * 6.2, 14.2, s * 6.2], [c * 9.4, 7.4, s * 9.4], 0.08, '#8d9296')
    swing.box(c * 9.4, 6.6, s * 9.4, 0.7, 0.9, 0.7, '#3f8fc4')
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

/** Long white boards with a name over the last row, and in front of the upper deck. */
function crowns(site: Site) {
  STANDS.forEach(({ line, side, look, crown }) => {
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
        k.box(0, up, 0, wide + 0.3, high, 0.3, '#f1f1ee')
        if (i % 2 === lap) sign(k, crown, 0, up + high * 0.25, 0.2, high * 0.5, '#26456f')
        if (back === deep) for (const x of [-wide / 2, wide / 2]) k.box(x, up - 2.4, -0.3, 0.2, high + 2.4, 0.2, '#7d8286')
      }
    }
    strip(deep, tall + 2, 2.2, 0)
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
  return [gate(site), ...screens, crossing(site, 92.35, { left: 17, right: 18, floor: 6.6, color: '#2c3238', side: 1.4, wide: 3, stairs: true })]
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
  return [block(course, box(WHEEL.x, WHEEL.z, 34, 34), 50), block(course, box(131, -34, 22, 22), 10)]
}

/** Cherry trees in bloom: rows from x, z to x, z. */
const CHERRIES = [[212, 268, 262, 330], [90, 262, 60, 318], [190, 20, 262, -4], [392, 268, 420, 330], [500, 560, 560, 580], [120, 410, 60, 412], [-40, 330, -52, 262], [-60, 200, -90, 130], [210, 460, 226, 520], [300, 366, 250, 398], [-20, -108, 90, -86], [-230, -40, -200, -58], [-330, 60, -260, 6]] as const

/** What turns green leaves into this colour. */
const leaves = (hex: string) => {
  const c = new THREE.Color(hex)
  return c.setRGB(c.r * 7.4, c.g * 4.6, c.b * 11)
}

function trees(): Planted[] {
  const [scrub, moss, bare, dark] = ['#8d7f5c', '#66713f', '#86796a', '#46552f'].map(leaves)
  const pink = new THREE.Color(8, 2.8, 11.4)
  const next = random(29)
  const wild = treesOf(SUZUKA_LAND, (x, z): Planted => {
    const roll = next()
    // Low scrub round both ponds. Elsewhere dark evergreens, and grey ones without leaves in between.
    if (cleared(x, z)) return [x, z, 0.34 + next() * 0.2, 'broadleaf', roll < 0.6 ? scrub : moss, 0.6]
    if (roll < 0.3) return [x, z, 0.6 + next() * 0.35, 'broadleaf', bare]
    return [x, z, 0.62 + next() * 0.45, roll < 0.72 ? 'broadleaf' : roll < 0.88 ? 'conifer' : 'pine', roll < 0.72 ? dark : undefined]
  })
  const bloom = CHERRIES.flatMap(([x0, z0, x1, z1]) => {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 9)
    return Array.from({ length: n + 1 }, (_, i): Planted => [x0 + ((x1 - x0) * i) / n + next() * 3 - 1.5, z0 + ((z1 - z0) * i) / n + next() * 3 - 1.5, 0.42 + next() * 0.16, 'broadleaf', pink])
  })
  return [...bloom, ...wild.filter(([x, z]) => !OPEN.some((p) => inside(p, x, z)))]
}

/** Grass without a tree on it: where people sit over Spoon, below the long stand, in the arms of the hairpin, by the first Degner and on the ball ground. */
const OPEN = [
  [-1121, -172, -1141, -217, -1163, -264, -1221, -317, -1290, -324, -1349, -309, -1405, -250, -1403, -175, -1367, -120, -1385, -102, -1428, -165, -1430, -259, -1359, -333, -1293, -350, -1211, -341, -1140, -276, -1118, -228, -1097, -182],
  [285, 560, 330, 530, 400, 560, 470, 700, 540, 770, 400, 690], [-722, 20, -640, -110, -612, -80, -596, 40, -578, 150, -650, 140, -705, 40],
  [-600, -110, -560, -150, -546, -70, -540, 30, -560, 160, -580, 160, -600, 20], [-540, 235, -390, 235, -300, 110, -380, 180, -500, 225],
  [-460, -112, -350, -90, -315, -40, -312, 0, -342, 40, -387, 54, -440, 40, -458, 0], [-470, -245, -256, -245, -260, -108, -445, -112],
].map((p) => ring(...p))

/** Open banks where the map still has woods: round the ponds inside the first corners and behind the pits. */
function cleared(x: number, z: number) {
  return (x > 480 && x < 596 && z > 545 && z < 705) || (x > 250 && x < 440 && z > 355 && z < 545)
}

/** The building over the garages: a terrace of seats, dark glass and a white roof in front, white ribbons round the back and both ends. */
function pits({ layout, shell, glass, rail, sweep, color }: PitTools) {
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
    shell.in(frameAt(layout, plot.at, front - 1.68)).box([0, FLOOR + 1.3, 0], [plot.width - 0.8, 2.3, 0.08], paint)
    for (const s of [-1, 1]) shell.box([s * plot.width * 0.3, FLOOR + 1.3, -0.05], [plot.width * 0.16, 1.3, 0.06], '#eceeed').box([s * plot.width * 0.3, FLOOR + 1.3, -0.09], [plot.width * 0.13, 0.4, 0.04], '#23272c')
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
  if (within([[44.6, 48], [53.4, 58], [73, 85]])) return null
  if (within([[34, 41], [90, 91]])) return AD.yellow
  return turn ? AD.green : AD.blue
}

/** No barrier crosses the painted island of the chicane. */
const wall = (lap: number, side: -1 | 1) => (side === L && lap > 92.5 && lap < 94.7 ? NaN : undefined)

export const SUZUKA: Own = {
  mountains: { list: RANGES, share: inland },
  gravel: GRAVEL, tarmac: TARMAC, paint: PAINT, bare: [...stripsOf(SUZUKA_LAND), ...STROKES.flatMap((p) => ('band' in p ? [p.band] : []))],
  stands, solids, house, build, trees, dunes, wall, board, pits, cover: '#e9eae6', uncleared: (x, z) => !cleared(x, z) && !OPEN.some((p) => inside(p, x, z)),
}
