import * as THREE from 'three'
import type { Course } from '../../engine/course'
import { addRow } from '../crowd'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import { AD } from '../env-textures'
import { type Kit, type P3 } from '../landmark-kit'
import type { Range } from '../mountains'
import { FLOOR, frameAt, type PitTools } from '../pit-building'
import { random } from '../textures'
import { crossing, kitOf, marquee as tent, near, pagoda, people } from './fixtures'
import { lettering } from './lettering'
import type { Grandstand, Own, Paint, Planted, Site } from './own'
import { at, band, bed, block, flags, frame, gabled, gantry, type Hill, hillside, kitAt, L, lane, lattice, lay, type Pair, R, ribbon, screenTruck, shed, write } from './parts'
import { parked } from './pieces'
import { along, deck, grandstand, type Roof, type Seating } from './seating'

/**
 * Monza on race day: flat out through the woods of a royal park, past the steep concrete of an oval from 1955
 * that nobody has raced on since the sixties. Places were measured on a satellite picture laid over the map, and
 * heights, shapes and colours taken from photographs and film of 2022 to 2026.
 */

const [GREEN, RED, WHITE] = ['#1d9c7c', '#c22a2c', '#e6e7e4']
const SHIRTS = ['#c4161c', '#d2222a', '#b3141a', '#c4161c', '#f1efe9', '#d2222a', '#e8c21a', '#f1efe9', '#20242c', '#c4161c', '#e8792a', '#2b62b8']

/**
 * The old oval: its middle line, how wide it is and how steep, from 0 for flat to 1 for the full bank. It leaves the
 * straight behind the pits, turns round through the woods, crosses over the road, and comes back at the Parabolica.
 */
type Slab = readonly [x: number, z: number, wide: number, bank: number]
const NORTH_BANK: readonly Slab[] = [
  [-65, -590, 8, 0.02], [-59.5, -645, 9, 0.08], [-45, -700, 10, 0.18], [-32, -745, 10, 0.28], [-13.5, -790, 11, 0.38], [18, -838, 12, 0.55], [50, -880, 12, 0.8], [92, -915, 12, 1], [135, -939, 12, 1], [181, -956, 12, 1],
  [226, -964, 12, 1], [272, -967, 12, 1], [330, -961, 12, 1], [385, -946, 12, 0.95], [434, -924, 12, 0.8], [475, -898, 12, 0.55], [515, -857, 13, 0.3], [548, -808, 12, 0.6], [574, -755, 12, 0.9], [588, -700, 12, 0.9], [594, -640, 12, 0.6], [594, -580, 11, 0.25], [590, -530, 11, 0.02],
]
const SOUTH_BANK: readonly Slab[] = [
  [464, 430, 11, 0.02], [458, 490, 11, 0.3], [445, 555, 12, 0.7], [418, 618, 12, 1], [382, 676, 12, 1], [337, 720, 12, 1], [292, 750, 12, 1], [246, 772, 12, 1], [190, 786, 12, 1], [129, 789, 12, 1],
  [75, 781, 12, 1], [25, 765, 12, 1], [-30, 733, 12, 1], [-79, 687, 12, 0.95], [-116, 638, 12, 0.8], [-146, 583, 11, 0.5], [-163, 530, 11, 0.25], [-171, 479, 10, 0.02],
]
const OVER = { lap: 61.72, x: 515, z: -857, half: 21 }
/** Height of the steepest slabs at their outer edge. */
const STEEP = 5.6

interface Cut { x: number; z: number; ux: number; uz: number; wide: number; bank: number }
/** The oval cut into slabs of nine metres. `u` points along it, and its outer edge is on the left. */
function slabs(list: readonly Slab[], step = 9): Cut[] {
  const flat = new THREE.CatmullRomCurve3(list.map(([x, z]) => new THREE.Vector3(x, 0, z)))
  const n = Math.round(flat.getLength() / step)
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = flat.getUtoTmapping(i / n, 0)
    const [p, d] = [flat.getPoint(t), flat.getTangent(t)]
    const f = t * (list.length - 1)
    const [a, b] = [list[Math.floor(f)], list[Math.min(list.length - 1, Math.floor(f) + 1)]]
    const s = f % 1
    return { x: p.x, z: p.z, ux: d.x, uz: d.z, wide: a[2] + (b[2] - a[2]) * s, bank: a[3] + (b[3] - a[3]) * s }
  })
}
const RUNS = [slabs(NORTH_BANK), slabs(SOUTH_BANK)]
const ALL = RUNS.flat()
const byOval = (x: number, z: number, room: number) => ALL.some((c) => Math.abs(c.x - x) < room + 9 && Math.hypot(c.x - x, c.z - z) < room)

/** What is left of its straights lies flat in the grass, narrower than it was. */
const STRAIGHTS = [
  [590, -532, 585, -480, 575, -430, 567, -350, 559, -250, 545, -200, 532, -100, 520, 0, 512, 100, 505, 150, 495, 250, 480, 350, 464, 432],
  [-171, 481, -169, 440, -163, 392], [-66, -588, -72, -545, -77, -505],
]
const PATHS = [
  [2, -1222, 60, -1290, 130, -1340, 205, -1357, 250, -1330, 258, -1260, 244, -1120, 226, -900, 214, -760, 208, -620, 200, -540], [345, -1412, 330, -1260, 312, -1120, 300, -985],
  [172, -415, 215, -462, 270, -470, 400, -452, 572, -430], [140, 130, 300, 142, 500, 160, 800, 190, 1010, 210], [540, -1420, 580, -1250, 690, -1070],
]

const TARMAC = [
  // Straight on at the first chicane, and what cars slide over at the others.
  band(L, [15.1, 4, 6.5], [15.45, 4, 9]), band(L, [18.2, 4, 9], [18.8, 4, 7]),
  band(L, [36.1, 5, 7], [36.6, 5, 11], [36.9, 5, 8]),
  band(R, [36.5, 6, 9], [36.9, 6, 26], [37.3, 6, 31], [37.8, 5, 22], [38.4, 5, 10]),
  band(L, [88.2, 5.6, 9], [88.7, 5.8, 22], [89.4, 6, 23], [90.6, 6, 20], [92, 6, 15], [93.6, 6, 12], [94.8, 5.4, 8]),
  band(R, [67.3, 5, 8], [67.8, 5, 13], [68.3, 5, 9]), band(L, [69.3, 5, 9], [69.8, 5, 13], [70.4, 5, 8]),
]
const RIBBONS = [
  ribbon(L, [GREEN], [88.4, 6, 7], [88.9, 6.4, 9.6], [91, 6.4, 9.4], [93.6, 6.2, 8.8], [95.4, 5.6, 6.4]),
  ribbon(L, [GREEN, RED, WHITE, '#2c4f97'], [88.5, 12, 13], [88.8, 12, 21], [89.4, 12, 21.6], [89.9, 12, 13]),
  ribbon(R, [GREEN], [33.6, 5, 5.8], [34.6, 5, 6.6], [35.8, 5, 6.8], [36.4, 5, 5.8]), ribbon(R, [GREEN], [36.7, 7, 7.6], [37, 7, 10], [37.8, 6, 9], [38.3, 6, 6.6]), ribbon(L, [GREEN], [36.1, 5, 5.6], [36.5, 5, 9], [36.9, 5, 6]),
  ribbon(R, [GREEN], [14.9, 5, 5.6], [15.3, 5, 8.6], [15.7, 5, 9.6], [16, 5, 6]), ribbon(R, [GREEN], [16.6, 5, 5.6], [17, 5, 8], [18.6, 5.6, 8.4], [19.2, 5.6, 6]), ribbon(L, [GREEN], [38, 5, 5.6], [38.6, 5, 8], [40, 5, 7.6], [40.6, 5, 5.6]),
  ribbon(L, [GREEN], [43.6, 5, 5.6], [44.2, 5.2, 8], [46, 5.2, 8], [47, 5.2, 5.8]), ribbon(L, [GREEN], [48.9, 5.2, 5.8], [49.4, 5.2, 8], [51, 5.2, 8], [51.8, 5.2, 5.8]),
  ribbon(R, ['#23407f'], [67.4, 5.4, 6], [67.8, 5.4, 11], [68.2, 5.4, 7]), ribbon(L, ['#23407f', GREEN], [69.4, 5.4, 7], [69.8, 5.4, 12], [70.3, 5.4, 7]), ribbon(R, [GREEN], [71, 5.8, 6.4], [71.5, 6, 9], [72.6, 6, 9], [73.2, 6, 6.6]),
]
const BEDS = bed(RIBBONS.filter(({ rows: [[lap, a]] }) => a < 11 && lap > 20 && lap < 88))

const area = (color: string, strength: number, ...pts: number[]): Paint => ({ color, strength, soft: true, area: pts })
/** The golf course between the oval and the river: long mown strips with trees in between. */
const FAIRWAYS = [
  [706, -978, 760, -1002, 900, -1050, 1040, -1060], [660, -905, 800, -960, 960, -985, 1080, -970], [640, -820, 740, -890, 880, -920], [650, -740, 690, -600, 670, -480], [710, -800, 745, -660, 730, -500], [780, -830, 810, -680, 790, -520],
  [850, -840, 880, -700, 940, -620], [620, -350, 780, -390, 940, -410], [640, -280, 700, -330, 880, -350], [650, -200, 640, -60, 620, 110], [720, -220, 710, -60, 680, 100], [790, -280, 780, -100, 750, 80], [880, -320, 860, -140, 820, 40],
  [560, 620, 700, 600, 860, 520], [580, 720, 740, 700, 900, 620], [620, 300, 700, 430, 840, 480],
]
/** Bare ground, which has no edge but thins out into the grass over some metres. */
const worn = (color: string, loose: number, ...pts: number[]): Paint => ({ color, loose, area: pts })
const PAINT: Paint[] = [
  // The floor of the woods, darker than any meadow.
  area('#3b4a25', 0.75, 30, -1180, 90, -1295, 200, -1375, 440, -1410, 680, -1425, 1040, -1545, 1066, -1300, 960, -1210, 700, -1060, 560, -930, 420, -985, 180, -1000, 20, -920, 4, -1020),
  area('#3b4a25', 0.75, 70, -850, 140, -915, 270, -940, 400, -920, 470, -860, 250, -670, 140, -500, 20, -560, -25, -680, 8, -790), area('#3b4a25', 0.7, 560, -720, 540, -600, 560, -450, 400, -470, 300, -480, 290, -600, 420, -740),
  // Fields and meadows round the track, some of them already dry.
  worn('#716f3d', 7, 236, -172, 440, -160, 424, 124, 226, 112), area('#5e7438', 0.8, 236, 300, 446, 316, 424, 560, 200, 530), area('#5b6f34', 0.8, 560, -1392, 780, -1420, 770, -1180, 690, -1050, 560, -1130),
  area('#5a6c34', 0.8, 232, -400, 536, -390, 520, -190, 240, -190), area('#6b713d', 0.8, 300, -1010, 620, -1005, 560, -930, 480, -920, 340, -980),
  ...FAIRWAYS.map((p): Paint => ({ color: '#5f8638', strength: 0.55, soft: true, wide: 30, path: p })),
  // Sand and gravel yards inside the paddock and by the way out of the last corner.
  worn('#8f8068', 9, 34, -120, 116, -110, 104, 86, 24, 80), worn('#b3a88c', 6, 0, 98, 58, 104, 44, 204, 18, 214, -4, 170), worn('#8f7763', 6, -262, 330, -178, 326, -172, 372, -262, 372), worn('#8f7763', 6, -118, 344, -24, 344, -26, 366, -116, 366),
  area('#4b4f53', 1, -76, 396, -10, 394, -6, 470, -38, 512, -64, 478), worn('#85796a', 6, 2, 394, 50, 394, 46, 496, 8, 522, -8, 492), worn('#897a68', 6, -60, -372, 130, -366, 126, -330, -64, -334), worn('#917a66', 6, -190, -392, -128, -386, -134, -346, -196, -352),
  // Where the oval ran beside the road, and the ground under the great stand at the first corner.
  area('#5a5b5b', 0.9, -72, -812, -52, -812, -52, -842, -62, -850, -66, -900, -58, -1000, -70, -1006), area('#8a8371', 0.6, -112, -826, -72, -830, -62, -996, -100, -1000),
  ...STRAIGHTS.map((p) => lane('#a8a59b', 9, ...p)), ...PATHS.map((p) => lane('#a39a84', 4.5, ...p)),
]

/** Metres from the middle of the road to the barrier, where it does not stand where the usual rules would put it. */
const WALLS: Record<-1 | 1, readonly (readonly (readonly [lap: number, off: number])[])[]> = {
  [-1]: [
    [[14.6, 9.5], [15.2, 11], [15.5, 24]], [[18.2, 21], [18.3, 20], [19, 13], [19.6, 9.5]],
  ],
  [1]: [[[9.4, 9], [15, 9], [15.3, 11]], [[36.1, 11], [36.7, 28], [37.2, 34], [37.8, 27], [38.5, 14], [39.2, 10]], [[66.3, 11], [68.2, 54], [68.9, 56], [70.7, 12]]],
}
/** Inside the first chicane it cuts straight across behind the gravel, between these places. */
const SHORT = [[15.48, -24], [18.24, -21]] as const
const wall = (lap: number, side: -1 | 1): number | undefined => {
  if (side < 0 && lap > SHORT[0][0] && lap < SHORT[1][0]) return NaN
  for (const run of WALLS[side]) {
    const k = run.findIndex(([l]) => l > lap)
    if (k > 0) return run[k - 1][1] + ((run[k][1] - run[k - 1][1]) * (lap - run[k - 1][0])) / (run[k][0] - run[k - 1][0])
  }
  return undefined
}

/** The stands by the line: the long one of dark steel over the garages, and the concrete one beside the start lights with a round cabin on its roof. */
const HOME = { steel: [-160.5, 57, -141, -161], stone: [-144, -178, -136, -244], deep: 24 }
/** Stands under roofs of dark steel, with boards along the front: where they are, how deep, and how high the roof is at its front edge. */
const STEEL = [{ line: HOME.steel, deep: HOME.deep, up: 17.6 }, { line: [-131, -258, -123, -331], deep: 22, up: 16.6 }, { line: [-189, 299, -173, 155], deep: 15, up: 14.4 }]
/** Metres these roofs fall towards the back. */
const FALL = 2.6
/** Rows close behind the barrier of the second chicane. */
const ROGGIA = [722, -1462, 756, -1472]
const FAST = [[-60, -553, -51, -643], [-50, -650, -28, -737], [-26, -743, -5, -789]]
const BLEACHERS = [[126, 265, 118, 336], [119, 342, 113, 394], [113, 398, 109, 432], [109, 438, 106, 473], [104, 478, 102, 515]]

function stands(course: Course): Grandstand[] {
  const steelRoof = (deep: number, up: number): Roof => ({ shape: [[-3.5, up], [deep + 1, up - FALL]], color: '#b3b7b6', under: '#33373a', edge: '#2b2e31', thick: 0.4, posts: [deep * 0.42, deep + 0.4], gap: 16, post: '#33373b', stout: 0.6 })
  const open: Pick<Seating, 'full' | 'frame' | 'front' | 'shirts' | 'share' | 'back'> = { full: 0.96, frame: '#9aa0a4', front: '#b9bdbf', shirts: SHIRTS, share: 0.7, back: ['#8d9397', 'truss'] }
  const loose = (deep: number, rise: number, lift = 1.8): Seating => ({ ...open, tiers: [deck(deep - 1, rise, lift)], seats: '#b9bec1' })
  const place = (line: readonly number[], deep: number, side: -1 | 1, s: Seating, seed: number) => grandstand(course, along(line, deep, side), s, seed)
  return [
    place(HOME.steel, HOME.deep, L, { ...open, tiers: [deck(6, 2.2, 1.2), deck(HOME.deep - 7.6, 8, 1.6)], seats: '#a9adaf', front: '#c4c5c1', ends: '#d7d8d4', back: ['#9ea09c', 'concrete'], roof: steelRoof(HOME.deep, STEEL[0].up) }, 11),
    // Pale concrete steps with yellow rails, over rooms behind glass, under a roof that only covers the upper rows.
    place(HOME.stone, 22, L, { ...open, tiers: [deck(21, 9.4, 4.6)], seats: (along) => (along % 13 < 0.9 ? '#e0be2e' : '#dcddd8'), steps: '#aeaca3', front: '#8f908c', ends: '#d9d8d2', back: ['#c9c8c2', 'concrete'], roof: { shape: [[4, 18.6], [13, 16.9], [23, 18]], color: '#d6d4cc', under: '#b5aea0', edge: '#e0ded6', thick: 0.9, posts: [20.6], gap: 11, post: '#bcb9b0', stout: 0.6 } }, 13),
    place(STEEL[1].line, STEEL[1].deep, L, { ...open, tiers: [deck(21, 9.6, 1.8)], seats: '#a9adaf', ends: '#d7d8d4', roof: steelRoof(22, STEEL[1].up) }, 19),
    place([-118, -368, -111, -450], 11, L, loose(11, 5.4), 23), place([-100, -577, -96, -627], 10, L, loose(10, 4.2, 1.2), 29),
    // The great open stand outside the first chicane.
    place([-77, -838, -66, -984], 27, L, { ...loose(27, 12.6, 2.6), flags: [9, '#e9e9e6', '#c4161c', '#2f9a63'] }, 31),
    place(STEEL[2].line, STEEL[2].deep, L, { ...open, tiers: [deck(14, 7, 1.8)], seats: '#a9adaf', ends: '#d7d8d4', roof: steelRoof(15, STEEL[2].up) }, 37),
    place([-88, -263, -81, -334], 11, R, { ...loose(11, 5.4), roof: { shape: [[-1.4, 10.6], [12, 9.4]], color: '#e4e6e6', under: '#d8dbdb', edge: '#e4e6e6', posts: [0.6, 11.6], gap: 8, post: '#8d9397' } }, 41),
    // The rows that look over the old concrete at the braking zone.
    ...FAST.map((line, i) => place(line, 13, R, loose(13, 6.6, 2.4), 43 + i)), place([13, -856, 7, -867], 8, R, loose(8, 3.6), 47),
    place([786, -1484, 810, -1498], 11, R, loose(11, 6.6, 2.4), 53), place([767, -1454, 779, -1478], 11, R, loose(11, 6.6, 2.4), 59), place(ROGGIA, 11, R, loose(11, 6.6, 2.4), 60),
    // Along Ascari, and at the way out of it.
    place([257, -656, 232, -634], 9, R, loose(9, 4.4), 61), place([179, -566, 169, -520], 11, R, loose(11, 6), 67), place([168, -512, 163, -482], 11, R, loose(11, 6), 71), place([162, -477, 156, -417], 11, R, loose(11, 6), 73),
    place([139, -326, 135, -278], 10, R, loose(10, 5), 79), place([136, -268, 130, -210], 10, R, loose(10, 5), 83),
    // Long grey bleachers before the last corner, one roof at their end, and low rows inside its way out.
    ...BLEACHERS.map((line, i) => place(line, 15, L, loose(15, 8.6, 2), 89 + i)),
    place([95, 526, 86, 607], 15, L, { ...loose(15, 7, 3), front: '#dbd8ce', ends: '#cfcabd', back: ['#c4beb0', 'concrete'], roof: { shape: [[-3, 14.6], [8, 13], [16, 11.6]], color: '#c9c2b2', under: '#a39d8e', edge: '#d8d2c3', thick: 0.7, posts: [13], gap: 12, post: '#c4beb0', stout: 0.7 } }, 97),
    place([-117.5, 466, -122.4, 449, -127, 430, -130.6, 410, -133, 388, -133.8, 366, -134, 347], 9, R, loose(9, 3.6, 1), 101), place([-134, 343, -132.4, 286], 10, R, loose(10, 4.4, 1.2), 103), place([-130, 280, -127, 243], 9, R, loose(9, 4, 1.2), 107),
  ]
}

/** The oval itself: slabs of pale concrete that grow steeper towards the outside, a rusty rail on top, and struts behind. */
function oval(site: Site): Span[] {
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  const road = at(site.course, OVER.lap, 0).y
  const shade = random(21)
  for (const run of RUNS) {
    // The land is asked for at every third slab, which is plenty where it is this flat.
    const land = run.map((c, i) => (i % 3 === 0 || i === run.length - 1 ? site.level(c.x, c.z) : NaN))
    for (let i = 1; i < run.length; i++) if (Number.isNaN(land[i])) {
      const b = Math.min(run.length - 1, i - (i % 3) + 3)
      land[i] = land[i - 1] + (land[b] - land[i - 1]) / (b - i + 1)
    }
    const deckAt = (i: number) => {
      const gap = Math.hypot(run[i].x - OVER.x, run[i].z - OVER.z)
      return THREE.MathUtils.lerp(Math.max(land[i], road + DECK), land[i], THREE.MathUtils.smoothstep(gap, OVER.half, 150)) + 0.22
    }
    const point = (i: number, f: number, up = 0): P3 => {
      const c = run[i]
      const off = (f - 0.5) * c.wide
      return [c.x + c.uz * off, deckAt(i) + c.bank * STEEP * f * f + up, c.z - c.ux * off]
    }
    const cuts = [0, 0.3, 0.55, 0.78, 1]
    for (let i = 0; i + 1 < run.length; i++) {
      const old = run[i].z > -800 && run[i].x < 0 && run[i].z < 0
      const tone = new THREE.Color(old ? '#8f8d88' : '#b5b2a8').multiplyScalar(0.94 + shade() * 0.12)
      const color = `#${tone.getHexString()}`
      const over = Math.hypot(run[i].x - OVER.x, run[i].z - OVER.z) < OVER.half
      for (let j = 0; j < 4; j++) k.quad(point(i, cuts[j]), point(i + 1, cuts[j]), point(i + 1, cuts[j + 1]), point(i, cuts[j + 1]), color, 'concrete')
      if (!old) k.quad(point(i, 0.3, 0.03), point(i + 1, 0.3, 0.03), point(i + 1, 0.325, 0.035), point(i, 0.325, 0.035), '#d9b24a')
      const foot = (p: P3, down = 1.6): P3 => [p[0], p[1] - down, p[2]]
      k.quad(foot(point(i + 1, 0)), foot(point(i, 0)), point(i, 0), point(i + 1, 0), '#9b988f')
      const high = run[i].bank * STEEP
      k.quad(foot(point(i, 1), high + 1.6), foot(point(i + 1, 1), run[i + 1].bank * STEEP + 1.6), point(i + 1, 1), point(i, 1), '#8e8b82', 'concrete')
      if (over) continue
      // The rail stands on the edge and hides nothing.
      const [a, b] = [point(i, 1), point(i + 1, 1)]
      const color2 = old ? '#4d5053' : '#74665c'
      k.quad([a[0], a[1] + 0.35, a[2]], [b[0], b[1] + 0.35, b[2]], [b[0], b[1] + 0.75, b[2]], [a[0], a[1] + 0.75, a[2]], color2)
      k.quad([b[0], b[1] + 0.35, b[2]], [a[0], a[1] + 0.35, a[2]], [a[0], a[1] + 0.75, a[2]], [b[0], b[1] + 0.75, b[2]], color2)
      k.beam(a, [a[0], a[1] + 0.8, a[2]], 0.14, '#5b554e')
      if (high > 2.4 && i % 2 === 0) {
        // Leaning struts of concrete under the outer edge.
        const c = run[i]
        const out: P3 = [a[0] + c.uz * 2.4, a[1] - high - 1, a[2] - c.ux * 2.4]
        k.beam([a[0], a[1] - 0.4, a[2]], out, 0.55, '#98958b', 'concrete')
      }
    }
  }
  // Where it crosses the road: thick walls along the edges of the deck, and a long board with a name over each mouth.
  const f = frame(site, OVER.lap)
  for (const s of [-1, 1]) {
    f.box(0, DECK, s * (OVER.half - 6), 34, 1.5, 0.6, '#8f8c84', 'concrete')
    f.box(0, DECK - 1.5, s * (OVER.half - 5.4), 16, 2.7, 0.2, '#e3c02c')
    write(site, 'CALDRIVO', 1.6, '#22262b', (u, v) => f.at([u * s, DECK - 0.95 + v, s * (OVER.half - 5.26)]))
    for (const x of [-14, 15]) f.box(x, -1, s * (OVER.half - 5.6), 2.2, DECK + 3.2, 1.4, '#7c7a73', 'concrete')
  }
  const [a, b] = [f.at([-17, 0, 0]), f.at([17, 0, 0])]
  // Its walls, so that no camera looks along one of them from close by.
  const sides = [-1, 1].map((s): Span => {
    const [c, d] = [f.at([s * 10, 0, -OVER.half - 2]), f.at([s * 10, 0, OVER.half + 2])]
    return { a: new THREE.Vector2(c[0], c[2]), b: new THREE.Vector2(d[0], d[2]), wide: 7, low: road - 2, high: road + DECK + 2 }
  })
  return [{ a: new THREE.Vector2(a[0], a[2]), b: new THREE.Vector2(b[0], b[2]), wide: OVER.half * 2 - 8, low: road + 5.2, high: road + DECK + 2 }, ...sides]
}
/** Height of the deck over the road below: the tunnel of env-tunnel.ts ends just under it. */
const DECK = 7

/** The round podium: a disc of steel on one column at the pit wall, joined to the building by an arm over the pit lane. */
const PODIUM = { lap: 99.86, off: 11.6, up: 7.2, r: 5.4 }
function podium(site: Site): Span[] {
  const { off, up, r } = PODIUM
  const k = frame(site, PODIUM.lap).part(off, 0, 0)
  const [steel, dark] = ['#a9aeb1', '#6c7175']
  k.cylinder(0, 0, 0, 0.55, up - 0.6, dark, 12)
  k.cylinder(0, up - 0.75, 0, 1, 0.75, dark, 24, 'plain', r)
  k.cylinder(0, up, 0, r, 0.2, '#8d9295', 28)
  const ring = (rr: number, y: number, thick: number, color: string) => k.path(Array.from({ length: 25 }, (_, i): P3 => [Math.cos((i / 24) * Math.PI * 2) * rr, y, Math.sin((i / 24) * Math.PI * 2) * rr]), thick, color)
  ring(r + 0.35, up - 0.05, 0.6, steel)
  ring(r, up + 1.35, 0.14, steel)
  ring(r, up + 0.8, 0.08, steel)
  for (let i = 0; i < 24; i++) k.box(Math.cos((i / 24) * Math.PI * 2) * r, up, Math.sin((i / 24) * Math.PI * 2) * r, 0.1, 1.35, 0.1, steel)
  // The arm, and the black wall behind the three steps.
  k.box(r + 4.2, up - 0.5, 0, 10, 0.6, 3.2, '#8d9295')
  for (const z of [-1.6, 1.6]) {
    k.beam([r - 0.4, up + 1.3, z], [r + 9.2, up + 1.3, z], 0.12, steel)
    k.beam([r, up - 2, z * 0.8], [r + 9, up - 0.6, z * 0.8], 0.35, dark)
  }
  // A black box as tall as three people stands open towards the road: a wall with checks in yellow, a wing at each side, and a lid.
  const wall = r - 2.7
  k.box(wall + 0.2, up + 0.2, 0, 0.4, 5.4, 10.6, '#121417')
  k.box(wall - 1.1, up + 5.4, 0, 3.2, 1, 11.2, '#1b1e21')
  k.box(wall - 2.72, up + 5.55, 0, 0.06, 0.7, 7.6, '#a3161f')
  for (const e of [-1, 1]) {
    k.box(wall - 0.9, up + 0.2, e * 5.05, 2.4, 5.2, 0.9, '#17191c')
    k.box(wall - 2.13, up + 2, e * 5.05, 0.06, 0.5, 0.8, '#e6c21f')
    k.box(wall - 2.13, up + 2.6, e * 5.05, 0.06, 0.6, 0.8, '#a3161f')
  }
  for (let row = 0; row < 4; row++) for (let i = 0; i < 9; i++) if ((row + i) % 2) k.box(wall - 0.03, up + 2.5 + row * 0.5, -3.2 + i * 0.8, 0.06, 0.42, 0.72, '#e0bd22')
  k.box(wall - 1.3, up + 0.2, 0, 1.7, 0.12, 6.4, '#a3161f')
  for (const [z, h] of [[0, 0.75], [-1.5, 0.5], [1.5, 0.3]] as const) k.box(wall - 1.2, up + 0.2, z, 1.1, h, 1.3, '#1c1f23')
  for (const [z, c] of [[-3, ['#2f8f4e', '#e9e9e6', '#c4161c']], [3.2, ['#23407f']]] as const) {
    k.box(r - 1, up, z, 0.1, 9.6, 0.1, '#d5d8d8')
    c.forEach((color, i) => k.box(r - 1, up + 8, z + 0.3 + i * 0.6, 0.05, 1.3, 0.6, color))
  }
  const [p, q] = [k.at([0, 0, -3.4]), k.at([0, 0, 3.4])]
  people(site, [p[0], p[2], q[0], q[2]], up + 0.2, { rows: 1, gap: 1.2, full: 0.9, seed: 9 })
  const [a, b] = [k.at([-r - 0.7, 0, 0]), k.at([r + 9.4, 0, 0])]
  return [{ a: new THREE.Vector2(a[0], a[2]), b: new THREE.Vector2(b[0], b[2]), wide: r * 2 + 1.6, low: a[1] + up - 2, high: a[1] + up + 7 }]
}

/** A slim tower of green glass between pale slabs, at the way into the pits. */
function glassTower(k: Kit, w: number, d: number, floors: number, storey = 3.7) {
  for (let i = 0; i < floors; i++) {
    const y = i * storey
    k.box(0, y ? y + 0.3 : 0, 0, w, storey - 0.4, d, '#3d6660', 'glass')
    k.box(0, y + storey - 0.2, 0, w + 0.5, 0.45, d + 0.5, '#c8cac7')
  }
  k.box(0, floors * storey + 0.2, 0, w + 1.6, 0.9, d + 1.6, '#d9dbd9')
}

/** The long block of dark glass where the garages end: floors that step out towards the road between pale slabs, and a wide dark roof that lifts at the front. */
const BLOCK = { x: -76.5, z: -192.5, fx: -0.997, fz: -0.078, long: 91, deep: 25, storey: 4.2, floors: 4 }
function northBlock(site: Site) {
  const { x, z, fx, fz, long, deep, storey, floors } = BLOCK
  const k = kitAt(site, x, z, fx, fz)
  const out = (i: number) => deep / 2 + i * 0.7
  k.box(0, -0.5, 0, long, storey, deep, '#85898b')
  for (let i = 0; i < 15; i++) k.box(-long / 2 + 3 + i * 6.05, 0, deep / 2 + 0.05, 4.4, 3, 0.12, i % 5 === 2 ? '#8f9496' : '#2c3134')
  for (let i = 1; i <= floors; i++) {
    const y = i * storey
    const front = out(i) - (i === floors ? 7 : 2.2)
    // The slab, its pale edge, and a rail of blue glass along it.
    k.box(0, y - 0.5, (out(i) - deep / 2) / 2, long + 2.4, 0.55, out(i) + deep / 2 + 1, '#a9aeaf')
    k.box(0, y - 0.95, out(i) + 0.52, long + 2.4, 1, 0.12, '#d3d6d5')
    k.box(0, y + 0.05, out(i) + 0.3, long + 1.8, 1.05, 0.08, '#5a9dbb')
    for (const e of [-1, 1]) k.box(e * (long / 2 + 0.9), y + 0.05, 0, 0.08, 1.05, deep, '#5b7f90', 'glass')
    k.box(0, y + 0.05, (front - deep / 2) / 2, long - 1, storey - 0.6, front + deep / 2, '#33454d', 'glass')
    for (let u = -long / 2 + 3.5; u < long / 2; u += 7) k.box(u, y, front + 0.06, 0.22, storey - 0.5, 0.12, '#59636a')
    // Two rows of sky-blue seats stand behind the rail.
    if (i < 3) for (const [d, h] of [[0.5, 1], [1.5, 1.5]] as const) k.box(0, y + 0.05, out(i) - d, long - 3, h, 0.5, '#3f9fd0')
  }
  // A white drum on a post at the end towards the garages.
  k.cylinder(-long / 2 - 3, 0, deep / 2 + 1.5, 0.3, 4.2, '#8d9295', 8)
  k.cylinder(-long / 2 - 3, 4.2, deep / 2 + 1.5, 2, 2.6, '#eceeed', 18)
  // The roof, with a grid of steel on its dark underside.
  const [low, high, back, tip] = [(floors + 1) * storey - 0.3, (floors + 1) * storey + 1.9, -deep / 2 - 1.5, out(floors) + 4.6]
  const e = long / 2 + 3.4
  const up = (d: number) => low + ((high - low) * (d - back)) / (tip - back)
  k.quad([-e, low + 0.6, back], [-e, high + 0.6, tip], [e, high + 0.6, tip], [e, low + 0.6, back], '#7f8588')
  k.quad([-e, high, tip], [-e, low, back], [e, low, back], [e, high, tip], '#2d3236')
  k.quad([-e, high, tip], [e, high, tip], [e, high + 0.7, tip], [-e, high + 0.7, tip], '#a7adae')
  for (const s of [-e, e]) k.quad([s, low, back], [s, high, tip], [s, high + 0.7, tip], [s, low + 0.7, back], '#a7adae')
  for (let u = -e + 1.5; u < e; u += 5) k.beam([u, up(deep / 2 - 4) - 0.12, deep / 2 - 4], [u, high - 0.12, tip - 0.2], 0.22, '#68727a')
  for (let d = deep / 2 - 2; d < tip; d += 3) k.beam([-e, up(d) - 0.15, d], [e, up(d) - 0.15, d], 0.18, '#68727a')
  const [p, q] = [k.at([-long / 2 + 2, 0, out(floors) - 0.9]), k.at([long / 2 - 2, 0, out(floors) - 0.9])]
  people(site, [p[0], p[2], q[0], q[2]], floors * storey, { rows: 2, gap: 1.3, full: 0.85, seed: 15 })
}

/** Trusses of steel under the roofs of the main stands, and boards in yellow and black along their front edges. */
function roofs(site: Site) {
  for (const { line: [ax, az, bx, bz], deep, up } of STEEL) {
    const long = Math.hypot(bx - ax, bz - az)
    const [ux, uz] = [(bx - ax) / long, (bz - az) / long]
    const y = (site.level(ax, az) + site.level(bx, bz)) / 2
    const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
    const p = (m: number, d: number, h: number): P3 => [ax + ux * m + uz * d, y + h, az + uz * m - ux * d]
    const top = (d: number) => up - 0.55 - (FALL * (d + 3.5)) / (deep + 4.5)
    const mid = deep * 0.42
    const low = (d: number) => top(d) - (d < mid ? 0.5 + (1.9 * (d + 3.4)) / (mid + 3.4) : 2.4 - (1.5 * (d - mid)) / (deep - mid))
    const cuts = Array.from({ length: 9 }, (_, i) => -3.4 + ((deep + 3.8) * i) / 8)
    const n = Math.round(long / 8)
    for (let i = 0; i <= n; i++) {
      const m = 0.3 + ((long - 0.6) * i) / n
      for (let j = 0; j < 8; j++) {
        const [a, b] = [cuts[j], cuts[j + 1]]
        k.beam(p(m, a, low(a)), p(m, b, low(b)), 0.2, '#8a9296')
        k.beam(p(m, a, j % 2 ? low(a) : top(a)), p(m, b, j % 2 ? top(b) : low(b)), 0.13, '#7b8388')
      }
    }
    for (const d of [-2.9, mid / 2, mid, (mid + deep) / 2]) k.beam(p(0, d, low(d)), p(long, d, low(d)), 0.18, '#8a9296')
    for (let i = 0; i < n * 2; i++) k.beam(p((long * i) / n / 2, mid, i % 2 ? low(mid) : top(mid)), p((long * (i + 1)) / n / 2, mid, i % 2 ? top(mid) : low(mid)), 0.12, '#7b8388')
    const boards = Math.round(long / 11)
    for (let i = 0; i < boards; i++) {
      const [a, b] = [(long * i) / boards, (long * (i + 1)) / boards]
      const dark = i % 2 > 0
      const four: [P3, P3, P3, P3] = [p(a, -3.62, up - 1.75), p(b, -3.62, up - 1.75), p(b, -3.62, up + 0.3), p(a, -3.62, up + 0.3)]
      k.quad(...four, dark ? '#1b1d20' : '#e6c21f')
      k.quad(four[1], four[0], four[3], four[2], dark ? '#1b1d20' : '#e6c21f')
      write(site, 'CALDRIVO', 1.15, dark ? '#e6c21f' : '#b3262c', (u, v) => p((a + b) / 2 + u, -3.68, up - 1.28 + v))
    }
  }
}

/** Where a place in a stand is: metres along its front row, metres back, and metres up from the row there. */
const seatOf = (site: Site, [ax, az, bx, bz]: readonly number[], side: -1 | 1, slope: (d: number) => number) => {
  const long = Math.hypot(bx - ax, bz - az)
  const [ux, uz] = [(bx - ax) / long, (bz - az) / long]
  const y = site.level((ax + bx) / 2, (az + bz) / 2)
  return { long, p: (m: number, d: number, h: number): P3 => [ax + ux * m - uz * side * d, y + slope(d) + h, az + uz * m + ux * side * d] }
}

/** What the crowd brings along: cloths as wide as a house that go over the heads, and flags on poles, all in plain colours. */
function cloths(site: Site) {
  const next = random(97)
  const k = kitAt(site, 0, 0, 0, 1, site.bright * 1.25, 0)
  const lay = (p: (m: number, d: number, h: number) => P3, m0: number, d0: number, wide: number, deep: number, look: 'shield' | 'bands' | 'plain') => {
    const [nx, nz] = [look === 'shield' ? 18 : 12, look === 'shield' ? 9 : 5]
    const h = (i: number, j: number) => 1.75 + Math.sin(i * 1.7 + j) * 0.14 + Math.sin(j * 2.3 - i * 0.6) * 0.12
    const at = (i: number, j: number) => p(m0 + (wide * i) / nx, d0 + (deep * j) / nz, h(i, j))
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const [u, v] = [Math.abs((i + 0.5) / nx - 0.5), (j + 0.5) / nz]
      const color = look === 'bands' ? ['#1f8f56', '#ecebe6', '#c4161c'][Math.floor((i / nx) * 3)] : look === 'shield' && v > 0.1 && v < 0.9 && u < 0.24 * Math.min(1, Math.sqrt((v - 0.05) / 0.5)) ? '#ecc81e' : '#c4161c'
      const four: [P3, P3, P3, P3] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]
      k.quad(...four, color)
      k.quad(four[3], four[2], four[1], four[0], color)
    }
  }
  const wave = (q: P3) => {
    const [tall, wide, turn, lean] = [3.4 + next() * 1.6, 2 + next() * 1.6, next() * 6.3, (next() - 0.5) * 1.2]
    const [c, s] = [Math.cos(turn), Math.sin(turn)]
    const tip: P3 = [q[0] + lean, q[1] + tall, q[2] + lean * 0.5]
    k.beam([q[0], q[1] + 0.9, q[2]], tip, 0.05, '#c9cccc')
    const look = Math.floor(next() * 7)
    const colors = look < 4 ? ['#c4161c'] : look < 5 ? ['#ecc81e'] : ['#1f8f56', '#ecebe6', '#c4161c']
    const e = (f: number, down: number): P3 => {
      const out = Math.sin(f * 8 + turn + down * 0.7) * 0.34 * f
      return [tip[0] + c * wide * f - s * out, tip[1] - down * wide * 0.62 - f * f * 0.5 + Math.sin(f * 7) * 0.12, tip[2] + s * wide * f + c * out]
    }
    for (let i = 0; i < 6; i++) {
      const [a, b, color] = [i / 6, (i + 1) / 6, colors[Math.floor((i * colors.length) / 6)]]
      const four: [P3, P3, P3, P3] = [e(a, 1), e(b, 1), e(b, 0), e(a, 0)]
      k.quad(...four, color)
      k.quad(four[1], four[0], four[3], four[2], color)
    }
  }
  const two = (d: number) => (d < 6 ? 1.2 + d * 0.37 : 5 + ((d - 7.6) * 8) / 16.4)
  const one = (lift: number, rise: number, deep: number) => (d: number) => lift + (rise * d) / deep
  const list: [line: readonly number[], side: -1 | 1, slope: (d: number) => number, deep: number, flags: number, ...cloths: [number, number, number, number, 'shield' | 'bands' | 'plain'][]][] = [
    [HOME.steel, L, two, 20, 24, [30, 8.4, 22, 9, 'shield'], [82, 8.4, 15, 7, 'bands'], [150, 8.4, 20, 9, 'shield']], [HOME.stone, L, one(4.6, 9.4, 21), 18, 8, [40, 3, 18, 8, 'plain']],
    [STEEL[1].line, L, one(1.8, 9.6, 21), 18, 8], [STEEL[2].line, L, one(1.8, 7, 14), 12, 14, [56, 3, 18, 8, 'shield']],
    [[-77, -838, -66, -984], L, one(2.6, 12.6, 26), 24, 20, [34, 7, 24, 11, 'shield'], [96, 9, 18, 8, 'bands']],
    ...BLEACHERS.map((line, i): [readonly number[], -1 | 1, (d: number) => number, number, number, ...[number, number, number, number, 'shield' | 'bands' | 'plain'][]] => [line, L, one(2, 8.6, 14), 13, 7, ...(i % 2 ? [[10, 3, 15, 7, i > 2 ? 'bands' : 'shield'] as [number, number, number, number, 'shield' | 'bands']] : [])]),
    [[139, -326, 135, -278], R, one(1.8, 5, 9), 8, 6], [[136, -268, 130, -210], R, one(1.8, 5, 9), 8, 6], [ROGGIA, R, one(2.4, 6.6, 10), 9, 5], [[786, -1484, 810, -1498], R, one(2.4, 6.6, 10), 9, 4],
  ]
  for (const [line, side, slope, deep, flags, ...big] of list) {
    const { long, p } = seatOf(site, line, side, slope)
    for (const [m, d, w, e, look] of big) lay(p, m, d, w, e, look)
    for (let i = 0; i < flags; i++) wave(p(2 + next() * (long - 4), 1 + next() * (deep - 1), 0))
  }
  // Over the crowd on the bank inside the last corner.
  for (let i = 0; i < 26; i++) {
    const { x, z } = at(site.course, 84.9 + next() * 5, 17 + next() * 15)
    if ((site.shielded?.(x, z) ?? 9) > 3) wave([x, site.level(x, z), z])
  }
  const bank = (from: number) => (m: number, d: number, h: number): P3 => {
    const { x, z } = at(site.course, from + (m / site.course.length) * 100, 18 + d)
    return [x, site.level(x, z) + h, z]
  }
  lay(bank(86), 0, 0, 20, 9, 'shield')
  lay(bank(88.2), 0, 1, 15, 7, 'bands')
}

function house(site: Site, b: Block): boolean {
  // Drawn with everything else beside the road.
  if (near(b, -70, -192, 24)) return true
  if (near(b, -111, 135, 9)) {
    const { k, w, d } = kitOf(site, b)
    glassTower(k, Math.max(w, 11), Math.max(d, 9), 5)
    return true
  }
  const { x, y: z } = b.box.getCenter(new THREE.Vector2())
  if (near(b, 100, -225, 16)) return shed(site, b, '#b8623f', '#a5583a', 7, 'plain')
  if (z < -1440 && x > 0 && x < 200) return shed(site, b, '#d8d6cf', '#dfe0dd', 8.4, 'shed')
  if (z < -1440) return shed(site, b, x > 700 ? '#cfcabd' : '#d9d4c6', x > 700 ? '#b7b4aa' : '#a5583a', b.h, x > 700 ? 'office' : 'plain')
  // Low houses in cream and yellow under tiled roofs stand all over the park.
  if (x < -150 || x > 180 || (z < -500 && x > -100)) return gabled(site, b, '#e3d3ab', '#a5583a', Math.min(b.h, 6.5), 2.4)
  return shed(site, b, z > 90 ? '#e4e3de' : '#d9d5ca', z > 90 ? '#dcdedc' : '#959a9c', Math.min(b.h, 9), b.h > 6 ? 'office' : 'suite')
}

/** Whether a place lies behind the barriers, with room for a walk. */
export function outside(course: Course, x: number, z: number, more = 3) {
  const { away, progress } = course.survey(x, z)
  const p = course.at(progress)
  const stands = wall(progress * 100, (x - p.x) * -p.dz + (z - p.z) * p.dx < 0 ? L : R) ?? 12
  if (Number.isNaN(stands)) {
    const [a, b] = SHORT.map(([lap, off]) => at(course, lap, off))
    return ((x - a.x) * (b.z - a.z) - (z - a.z) * (b.x - a.x)) / Math.hypot(b.x - a.x, b.z - a.z) > more
  }
  return away > stands + more
}

/** Whether a place lies on one of the paths. */
const crosses = (path: readonly number[], x: number, z: number) => {
  for (let i = 0; i + 3 < path.length; i += 2) {
    const [ax, az, bx, bz] = path.slice(i, i + 4)
    const [dx, dz] = [bx - ax, bz - az]
    const t = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1)
    if (Math.hypot(ax + dx * t - x, az + dz * t - z) < 5) return true
  }
  return false
}

/** Where people stand under the trees along the fences. */
const HILLS: Hill[] = [
  [20.2, 22, L, 17, 27, 0.7], [34, 36, R, 14, 28, 0.8], [39.4, 42.2, R, 14, 28, 0.9], [45.4, 48.4, R, 14, 26, 0.8], [52.6, 55, L, 15, 27, 0.5],
  [84.8, 90.2, R, 15, 33, 2.4], [81.6, 83.3, L, 16, 28, 0.9], [76, 79, L, 16, 26, 0.5], [12.8, 14.4, L, 16, 28, 0.6],
]

/** A lorry with a yellow arm that lifts cars off the gravel. */
function crane(site: Site, x: number, z: number, turn: number, long = 24) {
  const k = kitAt(site, x, z, Math.sin(turn), Math.cos(turn))
  k.box(0, 0.9, 0, 2.7, 1.3, 9, '#e0a51c')
  k.box(0, 0.7, 3.8, 2.6, 2.4, 1.6, '#e9b52a')
  for (const y of [-3, -1.4, 1.4, 3]) k.box(0, 0, y, 2.8, 1, 1, '#1b1c1e')
  k.beam([0, 2.6, -2], [0, 2.6 + long * 0.72, long * 0.6], 0.8, '#e6ac22')
  k.beam([0, 2.6 + long * 0.72, long * 0.6], [0, 7, long * 0.6], 0.08, '#2b2e31')
}

function trackside(site: Site): Span[] {
  const { course } = site
  const spans: Span[] = []
  const looking = (lap: number, off: number, to: number, side: number): [number, number, number, number] => {
    const [s, q] = [at(course, lap, off), at(course, to, side)]
    const long = Math.hypot(q.x - s.x, q.z - s.z)
    return [s.x, s.z, (q.x - s.x) / long, (q.z - s.z) / long]
  }
  for (const spot of [looking(18.9, 26, 17.4, -45), looking(36.2, 26, 38, 60), looking(66.6, -26, 70.4, 60), looking(93.2, -34, 94, 18), looking(86, 30, 85.6, -20), looking(45, -30, 46, 20)]) if (site.free(spot[0], spot[1])) screenTruck(kitAt(site, ...spot))
  for (const [lap, off, turn] of [[16.9, 27, -0.9], [38.9, -24, 2.4], [70.8, -32, 0.6], [50.4, -34, -1.2], [91, -42, 0.4]] as const) {
    const p = at(course, lap, off)
    crane(site, p.x, p.z, turn)
  }
  // The rail behind the gravel of the first chicane, with boards on it.
  const [from, to] = SHORT.map(([lap, off]) => at(course, lap, off))
  const pieces = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 4)
  for (let i = 0; i < pieces; i++) {
    const [p, q] = [i, i + 1].map((n) => [from.x + ((to.x - from.x) * n) / pieces, from.z + ((to.z - from.z) * n) / pieces] as const)
    const [low, high] = [site.level(...p), site.level(...q)]
    const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
    const four = (up: number, more: number): [P3, P3, P3, P3] => [[p[0], low + up, p[1]], [q[0], high + up, q[1]], [q[0], high + more, q[1]], [p[0], low + more, p[1]]]
    for (const [up, more, color] of [[-0.6, 0.1, '#4a4d47'], [0.1, 1.05, i % 4 < 3 ? '#178a5a' : '#c9cdcf']] as const) {
      const quad = four(up, more)
      k.quad(...quad, color)
      k.quad(quad[1], quad[0], quad[3], quad[2], up < 0 ? color : '#9aa0a4')
    }
  }
  // Rescue lorries wait on the grass between the road and the old oval.
  ;['#e8a21d', '#3aa64a', '#c4262b'].forEach((color, i) => {
    const p = at(course, 13.5 + i * 0.35, 14.6)
    const k = kitAt(site, p.x, p.z, p.dx, p.dz)
    k.box(0, 0.45, -0.6, 2.2, 0.8, 5.4, color)
    k.box(0, 0.45, 2.9, 2.1, 1.9, 1.5, '#dadcdc')
    k.box(0, 1.35, 3.1, 2.14, 0.7, 1.2, '#1d2429')
    k.beam([0, 1.3, -2.4], [0, 3.4, 1.6], 0.3, '#e0601d')
    for (const z of [-2, 2.4]) k.box(0, 0, z, 2.24, 0.8, 0.8, '#1b1c1e')
  })
  // The tower the flag is waved from: round and blue, right by the line.
  const k = frame(site, 0.12).part(-11.6, 0, 0)
  const blue = '#1f7fc4'
  for (let i = 0; i < 6; i++) {
    const [x, z] = [Math.cos((i / 6) * Math.PI * 2) * 1.3, Math.sin((i / 6) * Math.PI * 2) * 1.3]
    k.beam([x, 0, z], [x, 6.6, z], 0.16, blue)
  }
  for (const [y, h] of [[0.6, 0.12], [3.3, 0.3], [4.6, 0.16], [6.5, 0.35]] as const) k.cylinder(0, y, 0, 1.45, h, blue, 14)
  k.box(0, 3.6, 0, 0.5, 1.5, 0.4, '#23262b')
  k.box(0, 5.1, 0, 0.24, 0.26, 0.24, '#b98a6a')
  cabin(site)
  for (const [lap, off] of [[96, -52], [7.6, 34], [13.6, -32], [88.2, -40], [92.4, 34]] as const) {
    const p = at(course, lap, off)
    lattice(kitAt(site, p.x, p.z), 0, 0, 1.4, 0.5, 0, 26, '#c5c9ca', 0.22, 6)
  }
  spans.push(gantry(site, 98.55, 'CHRONAVEL', '#12603f', '#ffffff', '#c9cdce'), gantry(site, 6.2, 'CALDRIVO', '#e3c02c', '#22262b', '#c9cdce'), crossing(site, 32.6, { left: 15, right: 15, floor: 6.2, side: 1.7, wide: 3.4, color: '#7a1f45', name: 'QUILLMOOR', legs: '#aab0b3', stairs: true }))
  return spans
}

/** What tops the concrete stand: a round white cabin over the middle of its roof, carried by a curved bracket, a rail and masts; and rooms behind glass under its rows. */
function cabin(site: Site) {
  const { long, p } = seatOf(site, HOME.stone, L, () => 0)
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  const mid = long * 0.5
  const [x, y, z] = p(mid, 5.6, 0)
  const c = kitAt(site, x, z, 0, 1, site.bright, y - 1.3)
  c.cylinder(0, 18.2, 0, 4.9, 0.6, '#d9d6cc', 24)
  c.cylinder(0, 18.8, 0, 4.2, 0.9, '#e4e3dc', 24)
  c.cylinder(0, 19.7, 0, 4.1, 1.9, '#5b7078', 24, 'glass')
  for (let i = 0; i < 12; i++) c.box(Math.cos(i * 0.524) * 4.15, 19.7, Math.sin(i * 0.524) * 4.15, 0.16, 1.9, 0.16, '#e4e3dc')
  c.cylinder(0, 21.6, 0, 4.6, 0.5, '#e4e3dc', 24)
  // The bracket swings up from the back wall.
  for (let i = 0; i < 6; i++) {
    const at = (f: number) => p(mid, 19 - 13 * f, 12.4 + 5.6 * Math.sin((f * Math.PI) / 2))
    k.beam(at(i / 6), at((i + 1) / 6), 2.6 - i * 0.3, '#c6c1b5')
  }
  const line = (m: number, d: number, h: number) => p(m, d, h)
  k.beam(line(1, 4.4, 20.4), line(long - 1, 4.4, 20.4), 0.08, '#c9cccc')
  for (let m = 1; m < long; m += 4) k.beam(line(m, 4.4, 19.2), line(m, 4.4, 20.4), 0.08, '#c9cccc')
  for (const [m, d, h] of [[mid - 9, 15, 6], [mid + 10, 13, 7], [mid + 18, 14, 9], [mid + 22, 12, 12]] as const) {
    k.beam(line(m, d, 17), line(m, d, 18 + h), 0.35, '#8fa3b3')
    for (const e of [-1, 1]) k.beam(line(m + e * 0.8, d, 15.4 + h), line(m + e * 0.8, d, 17.8 + h), 0.45, '#cdd6dc')
  }
  // Windows under the roof, and the glazed rooms at the foot with their stairs.
  const sheet = (m: number, n: number, d: number, low: number, high: number, color: string, kind: 'glass' | 'plain' = 'plain') => k.quad(line(m, d, low), line(n, d, low), line(n, d, high), line(m, d, high), color, kind)
  sheet(1, long - 1, 20.2, 14.9, 16.4, '#3a4247', 'glass')
  for (let m = 1; m + 5 < long; m += 5.6) sheet(m, m + 5, -0.32, 0.5, 3.9, '#45555a', 'glass')
  sheet(0, long, -0.34, 4.1, 5.1, '#d6d5cf')
}

/** The big meadow between the back straight and the oval, where the fans have a stage and stand by white letters taller than they are. */
function park(site: Site) {
  const next = random(83)
  const field = (x: number, z: number) => (site.clear ?? site.free)(x, z) && outside(site.course, x, z, 8) && !byOval(x, z, 14)
  // Read from the road, so the line runs from south to north and its letters stand upright.
  const foot = site.level(184, -56)
  write({ ...site, bright: site.bright * 2.6 }, 'MONZA CIRCUIT', 5, '#f1f2f0', (u, v) => [184, foot + v, -56 + u])
  const k = kitAt(site, 330, -40, -1, 0)
  k.box(0, 0, -3, 26, 1.8, 12, '#23262a')
  k.box(0, 1.8, -8, 26, 11, 0.8, '#1a1c20')
  k.quad([-9, 3.4, -7.5], [9, 3.4, -7.5], [9, 11, -7.5], [-9, 11, -7.5], '#ffffff', 'screen', [0, 0, 1, 0, 1, 1, 0, 1])
  k.box(0, 12.8, -3, 28, 0.8, 13, '#2b2f34')
  for (const x of [-13, 13]) for (const z of [-8.5, 2.6]) k.box(x, 0, z, 0.7, 13, 0.7, '#4b5056')
  for (let i = 0; i < 40; i++) {
    const [x, z] = [246 + next() * 170, -150 + next() * 250]
    if (Math.hypot(x - 330, z + 40) < 34 || !field(x, z)) continue
    const p = kitAt(site, x, z, next() - 0.5, 1)
    if (i % 3) pagoda(p, 0, 0, 5 + next() * 2)
    else tent(p, 12 + next() * 8, 8, 3.6, i % 2 ? '#f0f0ec' : '#c4262b')
  }
  for (let i = 0; i < 26; i++) {
    const [x, z] = [262 + next() * 60, -90 + next() * 100]
    const a = next() * Math.PI
    people(site, [x, z, x + Math.cos(a) * 9, z + Math.sin(a) * 9], 0, { rows: 2, full: 0.5, seed: 200 + i })
  }
  // Inside the last corner: cars on the dark yard, tents on the pale one, and by the paddock's south end white halls round a lawn.
  parked(site, -38, 436, 0, 52, 66, 0.55, 5)
  parked(site, 300, 470, 6, 150, 100, 0.5, 7)
  parked(site, 620, -1240, 20, 60, 130, 0.25, 9)
  for (const [x, z, w, d] of [[26, 420, 26, 12], [26, 446, 26, 12], [20, 474, 20, 12], [30, 124, 30, 14], [24, 150, 26, 14], [22, 178, 22, 12], [70, -70, 34, 14], [70, -40, 34, 14], [66, 0, 30, 14], [64, 40, 30, 14]] as const) {
    if (!field(x, z)) continue
    const hall = kitAt(site, x, z)
    tent(hall, w, d, 5.4)
    // Glass along both sides under a strip of colour, and doors in the gables.
    for (const s of [-1, 1]) {
      hall.box(0, 0.4, s * (d / 2 + 0.06), w - 2, 2.5, 0.12, '#33434c', 'glass')
      hall.box(0, 3, s * (d / 2 + 0.1), w - 0.6, 0.55, 0.12, z < 100 ? '#c4262b' : '#23407f')
      hall.box(s * (w / 2 + 0.06), 0, 0, 0.12, 2.6, 3.4, '#3b4a52', 'glass')
    }
  }
}

function build(site: Site): Span[] {
  lay(site, RIBBONS)
  const spans = [...oval(site), ...podium(site), ...trackside(site)]
  northBlock(site)
  roofs(site)
  cloths(site)
  hillside(site, HILLS, 71, SHIRTS, (x, z) => (site.clear ?? site.free)(x, z) && !byOval(x, z, 9), 0.75)
  park(site)
  const top = (line: readonly number[], back: number, side: -1 | 1): Pair[] => along(line, back, side, 14).map((s): Pair => [s.far.x, s.far.y])
  for (const line of FAST) flags(site, top(line, 14, R), 9, 5, ['#e9e9e6', '#c4161c', '#2f9a63', '#e8c21a'])
  for (const line of BLEACHERS) flags(site, top(line, 16, L), 11, 5, ['#c4161c', '#e8c21a', '#e9e9e6', '#2f9a63'])
  return spans
}

const solids = (course: Course): Block[] => {
  const strip = (a: number, b: number, from: number, to: number, h: number) => block(course, [[a, from], [b, from], [b, to], [a, to]].map(([lap, off]) => at(course, lap, off)).map((p) => new THREE.Vector2(p.x, p.z)), h)
  const banks = RUNS.flatMap((run) => {
    const out: Block[] = []
    for (let i = 0; i + 1 < run.length; i += 4) {
      const [a, b] = [run[i], run[Math.min(run.length - 1, i + 4)]]
      if (Math.min(a.bank, b.bank) < 0.36 || [a, b].some((c) => Math.hypot(c.x - OVER.x, c.z - OVER.z) < 62)) continue
      const edge = (c: Cut, s: number) => new THREE.Vector2(c.x + c.uz * s * (c.wide / 2 + (s > 0 ? 2 : 0)), c.z - c.ux * s * (c.wide / 2 + (s > 0 ? 2 : 0)))
      out.push(block(course, [edge(a, -1), edge(b, -1), edge(b, 1), edge(a, 1)], Math.max(a.bank, b.bank) * STEEP + 1))
    }
    return out
  })
  // The long block of glass: cars leave the pits close beside its foot, and under the edges of its floors.
  const glass = (pts: number[][]) => block(course, pts.map(([x, z]) => new THREE.Vector2(x, z)), 22)
  const over = glass([[-92, -240], [-57, -237], [-66, -145], [-99, -148]])
  return [...banks, glass([[-85.5, -240], [-57, -237], [-66, -145], [-92.5, -148]]), { ...over, from: over.base + 3.2 }, strip(98.7, 99, 27, 44, 21)]
}

/** The bank inside the last corner with everybody on it. */
const mounds = (course: Course): Block[] => Array.from({ length: 9 }, (_, i) => {
  const [a, b] = [84.8 + i * 0.6, 85.4 + i * 0.6]
  return block(course, ([[a, 15], [b, 15], [b, 33], [a, 33]] as const).map(([lap, off]) => at(course, lap, off)).map((p) => new THREE.Vector2(p.x, p.z)), 5.6)
})

/** Where wood stands, from the map and the satellite picture: one bit for every 25 metres from the north-west corner. */
const [WEST, NORTH, CELL, WIDE] = [-400, -1700, 25, 64]
const FOREST = 'f0000 90000 60 40000 e0000 20000000000e0000 7800000000040000 70000000000002c0 1c01e80 3e00 3e00 1c0 17e00030f9fc0fe0 1fb90039f9fc1ce0 3e3f001bfdfc31e0 3f1f014bfdfc07e0 3d9e038bfcfc07c0 3d9e0f8bfcfc0f80 1f9c1f93fefc7e00 f1c3f93fffdf800 efc7ff3fff9e000 78c7ff7fffbc03c 704fff7fffb09fe 380ffbffffe183e 1e0ffbffff2240e 1f8ffbfff80a406 1e0ff8fff864002 60ffb87f840000 8e0ffb001d81c00 3e0fe0003b1b800 3c0f030077373e2 380e3ff00f6e706 7800fffc1fedc06 f001fffe3ed98ee fe03fffe3ef33ee 7b07fc7c1e7671c 7f07f8789f7f80f 7f07f0668f7e1cf 7e07f687cf6cfcf 3f0ff607cb6e7cf 3f0ff60feb693cf 3207f41feb6d98f 3003f01fe86d989 7e00fe07fe34dc08 fe00fe07fc34dc18 fe00cc07fc906818 3f00cc07fcda2818 3fc0ec03fc4d2010 3fc0e801fcc58020 1f80c0003ce68020 3e03180000f20220 fc031801f8ff4640 fc018000fcff8418 fe011801fc800698 ff000003fd960098 fe000003fdf40090 fe000001f9f00190 fc000001f9e00110 fe000001f9600300 fc000001e9600300 fc000007d9600710 f800000000600600 f880000002604e00 f880000002400e00 f000000002408c00 f000000002409c00 f800000002c01800 f800000002c01800 7000000002c01800 7000000002801808 7000000004c00800 f800000001800800 fe00000000800000 ff00000000800000 ff00007b00000000 ff000073c7800000 fe000070c6800000 fe04007987800000 f80d807bc1e00e00 f007e00001000600 f007e0000d000600 f001e0002d000700 f001c0004c000700 f00080000c000700 f00000000c000380 f0000000880000c0 7000000009000060 7100000041000100 7706000041000000 6002000010000004 6600000018000004 661003fe9e000006 601801ff5a000006 e00e03ff52000002 e007cbfec4000002 e007effcd8000601 e013effdd8000e01 c000dff3d8003801 c0001f8f8c1f0001 4000007f8ffc0000 c7ff8e780300 f2086fff86784001 ffe87fff8438c101 7ff8dfff84788001'.split(' ')
/** Those of them that the map leaves out. */
const UNMAPPED = '0 0 0 0 20000 0 0 0 0 0 0 0 0 0 20000000000000 0 0 2000000000000000 0 0 80000000000000 0 0 80000000000820 20000000000000 8000000000000 80000000000000 40000000 1000000 8000 200 4 121000 80 200002 10 8400003 68000102 40000007c200002 7c204003 fe20004f 1fe00400f 1fe024009 7fe100008 7fc009018 7fc000018 7fc000818 3fc040010 4000001fc000020 3c020020 2000000000000220 1f8014640 fc038418 1fc000698 3fd060098 3fc040090 1f8100190 1f8000110 2000001f8000300 1e8200300 7d8200710 200600 204e00 2000e00 2008c00 9c00 1800 2000000000001800 1800 1808 400800 800 0 0 7b00000000 73c0000000 70c0000000 7982000000 7bc0e00e00 600 4000600 700 700 700 4000380 800000c0 60 100 1000000 4 4 6000006 6 2 2 601 10080400000e01 80040003801 800041f0001 400ffc0000 c0000e780300 8208680006784001 80e870000438c101 8d00004788001'.split(' ')

/** Tall trees close behind the fences on both sides, as a wall the eye cannot pass: laps, side, metres from the road, and metres between them. */
const BELTS: readonly (readonly [from: number, to: number, side: -1 | 1, offs: readonly number[], gap: number])[] = [
  [24.5, 66.4, L, [21, 28, 35, 43], 8.5], [66.4, 73.6, L, [46, 53, 61], 8], [73.6, 76.6, L, [30], 11], [79.6, 81.4, L, [30], 11], [81.4, 83.8, L, [21, 28, 36], 8.5], [83.8, 88.6, L, [36, 43], 8.5],
  [16.6, 36.6, R, [21, 28, 35, 43], 8.5], [36.6, 39.4, R, [58, 66], 8], [39.4, 61, R, [21, 28, 35, 43], 8.5], [61, 67.2, R, [20, 27], 8.5], [74.4, 79.6, R, [30], 10],
]

/** Places the map still shows as wood where there is none: in front of the crowd inside the last corner, the letters in the meadow, and the rows at the second chicane. */
const OPEN = [[-34, 250, 104, 566], [152, -150, 226, 30], [700, -1498, 824, -1442]]
const uncleared = (x: number, z: number) => !OPEN.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1)

function trees(course: Course): Planted[] {
  const next = random(53)
  const [wood, more] = [FOREST, UNMAPPED].map((list) => list.map((row) => BigInt(`0x${row}`)))
  const has = (rows: bigint[], i: number, j: number) => !!((rows[j] >> BigInt(WIDE - 1 - i)) & 1n)
  const out: Planted[] = []
  for (let j = 0; j < FOREST.length; j++) for (let i = 0; i < WIDE; i++) {
    if (!has(wood, i, j)) continue
    const { away } = course.survey(WEST + (i + 0.5) * CELL, NORTH + (j + 0.5) * CELL)
    // What the map knows is planted from there, so here it only grows thicker.
    const count = has(more, i, j) ? 2 : away < 40 ? 0 : 1
    for (let k = 0; k < count; k++) {
      const [x, z] = [WEST + (i + next()) * CELL, NORTH + (j + next()) * CELL]
      const size = 1.15 + next() * 0.5 + Math.min(0.8, away / 420)
      if (!uncleared(x, z) || byOval(x, z, 10) || (away < 60 && !outside(course, x, z, 5))) continue
      const roll = next()
      out.push(roll < 0.07 ? [x, z, size, 'broadleaf', '#c9ad7f'] : roll < 0.3 ? [x, z, size, 'broadleaf', '#d7dcae'] : [x, z, size, 'broadleaf'])
    }
  }
  for (const [from, to, side, offs, gap] of BELTS) for (const off of offs) for (let lap = from; lap < to; lap += (gap * (0.7 + next() * 0.6) * 100) / course.length) {
    const { x, z } = at(course, lap, side * (off + next() * 5))
    if (!uncleared(x, z) || byOval(x, z, 9) || PATHS.some((path) => crosses(path, x, z)) || course.survey(x, z).away < off - 3) continue
    // Their crowns begin low, as leaves do at the edge of a wood, so only a little of each trunk shows.
    out.push([x, z, 1.35 + next() * 0.5, 'broadleaf', next() < 0.25 ? '#d7dcae' : undefined, 2.6 + next() * 1.6])
  }
  return out
}

/** The road dips where the oval goes over it, between banks of grass. */
const ease = THREE.MathUtils.smoothstep
/** The crest of the bank where the crowd stands inside the last corner. */
const BANK = [80, 284, 75, 342, 69, 399, 63, 457, 57, 511, 36, 542, 18, 551, 0, 554]
const toBank = (x: number, z: number) => {
  let best = Infinity
  for (let i = 0; i + 3 < BANK.length; i += 2) {
    const [ax, az, bx, bz] = BANK.slice(i, i + 4)
    const [dx, dz] = [bx - ax, bz - az]
    const t = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1)
    best = Math.min(best, Math.hypot(ax + dx * t - x, az + dz * t - z))
  }
  return best
}
const dunes = (x: number, z: number, away: number) => {
  if (away > 13 && x < 110 && x > -30 && z > 250 && z < 590) return 3.4 * (1 - ease(toBank(x, z), 4, 20)) * ease(away, 13, 26)
  const [dx, dz] = [x - OVER.x, z - OVER.z]
  if (away < 9 || Math.abs(dx) > 230 || Math.abs(dz) > 230) return 0
  return 6.4 * ease(away, 9, 21) * (1 - ease(Math.hypot(dx, dz), 50, 220))
}

/**
 * The floors over the garages: a glazed one behind slanting white fins, an open terrace above it full of guests, and
 * a long white roof of small vaults that hangs out over both. The end towards the last corner is round.
 */
function pits({ layout, shell, glass, rail, sweep, guests }: PitTools) {
  const { front: face, back, from, to, wall: inner } = layout
  const [pale, pane, white, under] = ['#d2d4d1', '#2c3d46', '#e4e6e6', '#6b7074']
  const [one, two, top] = [FLOOR + 0.5, FLOOR + 5, FLOOR + 9.4]
  const eave = face - 3.4
  const slab = (up: number, front: number, thick = 0.55) => sweep(shell, layout, from, to, [
    [[front, up - thick], [back, up - thick], '#8d9093'], [[front, up], [front, up - thick], pale], [[back, up], [front, up], '#a5a49f'], [[back, up - thick], [back, up], pale],
  ], 6)
  slab(one, face - 1.6)
  slab(two, face - 2.2)
  sweep(shell, layout, from, to, [[[back, -1.5], [back, two], '#c4c5c1']], 6)
  sweep(glass, layout, from, to, [[[face + 1.2, two - 0.55], [face + 1.2, one], pane], [[face + 9, top - 0.6], [face + 9, two], pane], [[back - 0.6, two], [back - 0.6, top - 0.6], pane], [[back + 0.05, one], [back + 0.05, two - 0.8], pane]], 6)
  sweep(rail, layout, from, to, [[[face - 1.5, one + 1.1], [face - 1.5, one], '#6fb0cf'], [[face - 2.1, two + 1.1], [face - 2.1, two], '#6fb0cf']], 6)
  // Boards in yellow and red along the edge over the garages.
  const boards = Math.round((to - from) / 12)
  for (let i = 0; i < boards; i++) {
    const a = from + ((to - from) * i) / boards
    sweep(shell, layout, a + 0.8, a + (to - from) / boards - 0.8, [[[face - 1.68, one + 0.1], [face - 1.68, one - 0.95], i % 4 === 3 ? '#c4262b' : '#e3c02c']], 6)
  }
  const spot = (u: number, out: number, up: number) => frameAt(layout, u, out, up)
  const p = (u: number, out: number, up: number): P3 => {
    const q = layout.at(u, out)
    return [q.x, q.y + up, q.z]
  }
  for (const line of layout.plots) shell.in(spot(line.at - line.width / 2, face - 0.3, 0)).box([0, FLOOR / 2, 0], [0.8, FLOOR, 0.7], '#7c8083')
  // Guests along both rails, and a loose second row on the terrace.
  for (const [up, out, full] of [[one, face - 1.2, 0.5], [two, face - 1.8, 0.92], [two, face - 0.5, 0.7], [two, face + 2.4, 0.35]] as const) {
    const parts = Math.round((to - from - 4) / 5)
    for (let i = 0; i < parts; i++) {
      const [u, v] = [i, i + 1].map((j) => from + 2 + ((to - from - 4) * j) / parts)
      addRow(guests, p(u, out, up), p(v, out, up), p(v, out, up + 1.72), p(u, out, up + 1.72), u - from, v - u, Math.round(out * 40 + up * 7), { full, fans: new THREE.Color('#c4161c'), share: 0.3 })
    }
  }
  shell.in(new THREE.Matrix4())
  glass.in(new THREE.Matrix4())
  // One long yellow board runs along the pit wall, with the same name over and over.
  sweep(shell, layout, from, to, [[[inner - 0.34, 0.98], [inner - 0.34, 0.06], '#e3c02c']], 6)
  const { shapes, wide } = lettering('CALDRIVO', 0.56)
  for (let u = from + 8; u < to - 4; u += 12.5) for (const shape of shapes) shell.patch(shape.map(([x, y]): P3 => p(u + wide / 2 - x, inner - 0.36, 0.24 + y)) as [P3, P3, P3, P3], '#22262b')
  const both = (kit: typeof shell, four: [P3, P3, P3, P3], color: string) => kit.patch(four, color).patch([...four].reverse() as [P3, P3, P3, P3], color)
  // Fins that lean out from the first floor to the edge of the roof.
  const fins = Math.round((to - from) / 6)
  for (let i = 0; i <= fins; i++) {
    const u = from + ((to - from) * i) / fins
    both(shell, [p(u, face - 1.5, one - 0.4), p(u, face - 0.7, one - 0.4), p(u, face - 1.9, top), p(u, face - 3, top)], white)
    for (const out of [face + 5, back - 1]) both(shell, [p(u, out - 0.2, two), p(u, out + 0.2, two), p(u, out + 0.2, top), p(u, out - 0.2, top)], '#a9aeb0')
  }
  // The roof: one small vault after the other, open to the road.
  const vaults = Math.round((to - from) / 6)
  const rear = back + 0.6
  for (let i = 0; i < vaults; i++) for (let j = 0; j < 3; j++) {
    const at = (f: number) => from + ((to - from) * (i + f)) / vaults
    const h = (f: number) => top + Math.sin(f * Math.PI) * 0.95
    const [f, g] = [j / 3, (j + 1) / 3]
    shell.patch([p(at(f), eave, h(f)), p(at(g), eave, h(g)), p(at(g), rear, h(g)), p(at(f), rear, h(f))], white)
    shell.patch([p(at(g), eave, h(g)), p(at(f), eave, h(f)), p(at(f), rear, h(f)), p(at(g), rear, h(g))], white)
  }
  sweep(shell, layout, from, to, [[[eave, top - 0.5], [rear, top - 0.5], under], [[eave, top + 0.12], [eave, top - 0.5], white], [[rear, top - 0.5], [rear, top + 0.12], white]], 6)
  // The round end: half a drum of glass under a round piece of roof.
  const mid = (face + back) / 2 - 3
  const r = mid - face + 1.6
  const arc = (i: number, more = 0): [number, number] => [from - Math.sin((i / 10) * Math.PI) * (r * 0.62 + more), mid - Math.cos((i / 10) * Math.PI) * (r + more)]
  for (let i = 0; i < 10; i++) {
    const wall = (more: number, low: number, high: number): [P3, P3, P3, P3] => {
      const [[a, b], [c, d]] = [arc(i, more), arc(i + 1, more)]
      return [p(a, b, low), p(c, d, low), p(c, d, high), p(a, b, high)]
    }
    both(shell, wall(-0.6, -1.5, one - 0.5), '#c9cac6')
    both(glass, wall(-0.6, one, two - 0.5), pane)
    both(glass, wall(-2.6, two, top - 0.5), pane)
    for (const up of [one, two]) {
      both(shell, wall(0, up - 0.55, up), pale)
      const [[a, b], [c, d]] = [arc(i), arc(i + 1)]
      both(shell, [p(from, mid, up), p(a, b, up), p(c, d, up), p(from, mid, up)], '#a5a49f')
      both(rail, wall(-0.05, up, up + 1.1), '#6fb0cf')
    }
    const [[a, b], [c, d]] = [arc(i, 1.6), arc(i + 1, 1.6)]
    both(shell, [p(from, mid, top + 0.7), p(a, b, top), p(c, d, top), p(from, mid, top + 0.7)], white)
    both(shell, wall(1.6, top - 0.5, top), white)
  }
  // The far end is a plain wall.
  both(shell, [p(to, face + 0.4, -1.5), p(to, back, -1.5), p(to, back, two), p(to, face + 0.4, two)], '#cfd0cc')
  both(glass, [p(to, face + 9, two), p(to, back - 0.6, two), p(to, back - 0.6, top - 0.6), p(to, face + 9, top - 0.6)], pane)
}

const TYRES: Record<-1 | 1, readonly (readonly [number, number])[]> = { [-1]: [[38.4, 39.8], [43.4, 45], [48.8, 50.8], [89.4, 92.4]], [1]: [[16.4, 17.6], [68, 69.6]] }
const board = (lap: number, side: -1 | 1): number | 'tyres' | null | undefined => {
  if (TYRES[side].some(([a, b]) => lap > a && lap < b)) return 'tyres'
  if (side > 0 && (lap > 97 || lap < 7)) return AD.yellow
  if (lap > 96 || lap < 9) return null
  if (lap > 12.6 && lap < 18) return AD.green
  if (lap > 31 && lap < 40) return side < 0 && lap > 36.6 ? AD.yellow : 0
  if (lap > 66 && lap < 73) return AD.navy
  if (lap > 89.5 && lap < 96 && side < 0) return AD.red
  if (lap > 87 && lap < 96) return AD.green
  if ((lap > 42.4 && lap < 45) || (lap > 48 && lap < 50.6)) return AD.navy
  return null
}

/** The Alps stand far off in the north, pale blue, and south of them lies nothing but the plain. */
const RANGES: Range[] = [[6500, 60, 470, '#5d7694', '#7f94aa', 0.35]]

export const MONZA: Own = {
  mountains: { list: RANGES, share: (bearing) => Math.max(0.04, Math.cos((bearing * Math.PI) / 180)) },
  arm: L, tarmac: [...TARMAC, ...BEDS], paint: PAINT, bare: [...TARMAC, ...BEDS], stands, solids, mounds, house, build, trees, uncleared, dunes, wall, board, pits, bridged: [OVER.lap],
  fenced: (lap, side) => (side < 0 ? lap > 84 || lap < 19 || (lap > 45 && lap < 47) : lap > 9.4 && lap < 15.4),
  cover: ['#c4262b', '#e9e9e6'],
}
