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
import { crossing, kitOf, marquee as tent, mown, near, screen } from './fixtures'
import { lettering } from './lettering'
import type { Grandstand, Own, Paint, Planted, Site } from './own'
import { at, band, bed, block, frame, gantry, type Hill, hillside, kitAt, L, lane, lattice, lay, R, ribbon, screenTruck, shed, write } from './parts'
import { facing, parked } from './pieces'
import { along, beside, deck, grandstand, type Seating } from './seating'

/**
 * Imola: a narrow road from the fifties that runs against the clock between a river with its poplars, a park and the
 * first hills of the Apennines, with the roofs of the town right behind it. Places were measured on a satellite
 * picture laid over the map; heights, shapes and colours come from photographs and film, most of them of 2022 to 2025.
 */

const [GREEN, RED, YELLOW] = ['#1f9a78', '#c0272d', '#dcbf2a']
const TILES = ['#a5533a', '#b0603f', '#9a4a32', '#b56a48', '#a85a44']
const PLASTER = ['#d9b98c', '#e2cfa6', '#cf9f72', '#c98a5e', '#dcc7a0', '#d6a884', '#e6dcc4', '#cf8f6a']
const SHIRTS = ['#c4161c', '#d2222a', '#b3141a', '#c4161c', '#f1efe9', '#d2222a', '#20242c', '#f1efe9', '#c4161c', '#8f1216', '#2b62b8', '#e8792a']

/** Tarmac where cars run wide: outside Piratella and Acque Minerali, at the high chicane, and the rest of the one motorcycles used before the line. */
const TARMAC = [
  band(R, [51, 5, 6.5], [51.6, 5, 12], [52.6, 5, 15], [54, 5, 12], [55.4, 5, 8], [56.2, 5, 6]),
  band(L, [59.2, 5, 6.5], [60, 5, 12], [61, 5, 16], [62, 5, 18], [62.8, 5, 15], [63.8, 5, 10], [64.8, 5, 6.5]),
  band(R, [72.9, 5, 7.5], [73.3, 5, 17], [74, 5, 20], [75, 5, 14], [76, 5, 7]),
]
/** Dark blue paint in the middle of the high chicane, between the kerb and the gravel. */
const BLUE = ribbon(L, ['#27417f'], [72.98, 9.2, 9.6], [73.06, 9.2, 14], [73.24, 9.2, 15], [73.32, 9.2, 9.6])
/** What is painted on it. */
const APRONS = [
  ribbon(R, [YELLOW], [51.3, 7.4, 8], [51.9, 7.4, 12], [52.8, 7.4, 14], [54, 7.2, 11], [55.2, 6.4, 7.6]),
  ribbon(L, ['#22a860'], [59.4, 6, 6.6], [60, 6, 11], [60.8, 7, 15], [61.3, 7, 16.4]), BLUE, ribbon(L, ['#4f9fc4'], [61.36, 7, 16.4], [62, 7, 17], [62.8, 7, 14], [63.8, 6.4, 9.4], [64.5, 6, 6.6]),
]
/** Green paint with white stripes behind the kerbs: between these places on the lap, and how wide. */
const STRIPED: readonly (readonly [from: number, to: number, side: -1 | 1, wide: number])[] = [
  [17.9, 18.9, L, 2.6], [19, 20.5, R, 2.4], [21.2, 22.8, L, 2.6], [22.9, 23.9, R, 1.6], [30.5, 31.6, L, 2.4], [32.2, 33.6, R, 2.6], [34, 35, L, 1.8], [40.4, 41.6, R, 1.8],
  [51.2, 52.8, L, 1.8], [59.4, 60.4, R, 1.6], [61.4, 62.5, R, 2], [71.7, 72.5, R, 2.2], [72.7, 73.6, L, 2.4], [87.5, 88.4, L, 1.6], [88.9, 90.2, R, 2], [91.6, 93.4, R, 2.2],
]
const OUT = 6.98
const taper = ([from, to, side, wide]: (typeof STRIPED)[number]) => ribbon(side, [GREEN], [from, OUT, OUT + 0.3], [from + 0.2, OUT, OUT + wide], [to - 0.2, OUT, OUT + wide], [to, OUT, OUT + 0.3])
const BEDS = bed([BLUE, ...STRIPED.map((s) => taper(s))])

const area = (color: string, strength: number, ...pts: number[]): Paint => ({ color, strength, soft: true, area: pts })
const PAINT: Paint[] = [
  // Corn and vines on the slopes inside the lap and behind the crowds.
  area('#4d7a2c', 0.85, -1120, 690, -930, 715, -900, 760, -905, 850, -1080, 800, -1225, 740), area('#5f8434', 0.85, -1235, 765, -1090, 815, -900, 866, -930, 900, -1060, 925, -1240, 900), area('#86904c', 0.85, -1120, 640, -900, 700, -930, 712, -1130, 684),
  area('#4f7f2e', 0.85, -640, 560, -560, 556, -540, 590, -640, 600), area('#8a5f3f', 0.85, -560, 572, -440, 560, -450, 590, -560, 640), area('#4c7c2b', 0.85, -600, 440, -440, 430, -420, 500, -560, 512),
  area('#8f6a45', 0.85, -1020, 1120, -700, 1090, -690, 1210, -980, 1240), area('#9a7450', 0.85, -610, 250, -470, 250, -470, 395, -620, 395), area('#567f34', 0.85, -450, 262, -340, 262, -330, 350, -450, 380),
  ...mown([-1390, 1000, -1290, 985, -1160, 965, -1165, 935, -1300, 905, -1390, 950], 62, 3.2, '#3f6a28', 0.5),
  // The yards behind the pits and by the river, where the lorries stand.
  area('#77746f', 0.85, -560, 78, -230, 70, -110, 20, 20, -60, 130, -88, 170, 20, 60, 78, -60, 96, -130, 108, -560, 100), area('#b4aa94', 0.85, 150, -95, 260, -100, 275, 0, 190, 14),
  // What is left of the chicane that motorcycles used before the line, and the way across the gravel at Rivazza.
  lane('#6b6a68', 6, -70, 166, -130, 173, -188, 184, -240, 182, -285, 172), area('#5f5e5c', 1, 268, 150, 300, 126, 304, 152, 262, 172),
  // Paths through the park and along the fence, full of vans on race day.
  lane('#9a917c', 6, -1120, 340, -1160, 430, -1205, 540, -1240, 640, -1248, 740, -1250, 800), lane('#a59d8b', 5, -1010, 320, -1050, 420, -1120, 520, -1130, 640), lane('#a59d8b', 5, -700, 260, -690, 400, -560, 470, -430, 500),
  lane('#8f8c86', 6, -1610, 1090, -1480, 1100, -1380, 1105, -1230, 1078, -1100, 1075, -880, 1075), lane('#8f8c86', 6, 350, 320, 330, 210, 410, 120, 360, 0, 330, -60),
]

/** Metres from the middle of the road to the barrier behind the gravel. */
const WALLS: Record<-1 | 1, readonly (readonly (readonly [lap: number, off: number])[])[]> = {
  [1]: [
    [[17.8, 12], [18.4, 28], [18.8, 48], [19.2, 58], [20.2, 56], [20.8, 51], [21.4, 42], [22.1, 33], [23, 29], [24, 23], [25, 18], [25.8, 12]], [[30.8, 12], [31.5, 28], [32, 38], [32.4, 47], [33, 47.5], [33.2, 45.5], [33.6, 45], [34, 32], [34.6, 18], [35.2, 12]],
    [[37.6, 12], [38.2, 20], [38.6, 35], [39, 47], [39.5, 26], [40, 18], [40.8, 12]], [[51, 12], [51.8, 28], [52.3, 42], [52.9, 54], [53.3, 44], [53.8, 38], [54.4, 31], [55.2, 25], [56.2, 25], [57, 22], [57.6, 12]],
    [[72.5, 12], [73.2, 19], [74, 22.5], [75, 17], [76, 12]], [[87, 13], [87.5, 24], [88.1, 52], [88.5, 67], [88.9, 66], [89.3, 55], [89.8, 46], [90.3, 36], [90.8, 27], [91.3, 22], [91.9, 17], [93, 15], [93.8, 12]],
  ],
  [-1]: [
    [[98.2, 12], [99, 19], [99.8, 23], [100.4, 28], [101.1, 32], [101.7, 34], [103, 32], [103.6, 25], [104.2, 18], [104.8, 12]], [[18.9, 12], [19.5, 26], [20, 38], [20.5, 32], [21, 26], [21.6, 12]], [[32.2, 12], [32.7, 25], [33.2, 35], [33.7, 56], [34.4, 52], [34.9, 20], [35.3, 12]],
    [[59, 12], [59.8, 20], [60.3, 31], [60.8, 35], [61.4, 36], [62, 45], [62.8, 44], [63.3, 39], [63.9, 30], [64.4, 22], [65, 12]], [[73.1, 12], [73.4, 27], [73.7, 27], [74.1, 12]], [[84.7, 12], [85.4, 28], [86.4, 45], [87, 53], [87.5, 57], [88.1, 57], [88.4, 53], [88.6, 48.5], [89.1, 46.5], [89.3, 27], [89.5, 20.5], [90.1, 12]],
  ],
}
/** Behind the corners of deep gravel it turns away from the road too sharply for that, so there it runs along points on the map. */
export const RAILS: readonly { side: -1 | 1; from: number; to: number; path: readonly number[]; color: string; name?: string }[] = [
  { side: R, from: 18.1, to: 20.6, path: [-1057, 172, -1101, 198], color: '#1c9a63', name: 'GLISKANE' },
  { side: R, from: 32.1, to: 34, path: [-1350, 797], color: '#1f8f66' },
  { side: L, from: 33.2, to: 35.3, path: [-1279, 862, -1285, 883, -1303, 895, -1320, 902, -1364, 889], color: '#1f8f66' },
  { side: R, from: 38, to: 39.4, path: [-1521, 989, -1549, 1030, -1550, 1039, -1545, 1045, -1532, 1051], color: '#dcb91f', name: 'CALDRIVO' },
  { side: L, from: 86.9, to: 89.6, path: [284, 110, 288, 107], color: '#dcb91f', name: 'CALDRIVO' },
]
const wall = (lap: number, side: -1 | 1): number | undefined => (RAILS.some((r) => r.side === side && lap > r.from && lap < r.to) ? NaN : stretch(lap, side))
const stretch = (at: number, side: -1 | 1): number | undefined => {
  const lap = at < 5 ? at + 100 : at
  for (const run of WALLS[side]) {
    const k = run.findIndex(([l]) => l > lap)
    if (k > 0) return run[k - 1][1] + ((run[k][1] - run[k - 1][1]) * (lap - run[k - 1][0])) / (run[k][0] - run[k - 1][0])
  }
  return undefined
}

/** The road falls away to both sides here and there; where the crowds stand it climbs: along these lines, so wide and so high. */
const BANKS: readonly (readonly [wide: number, high: number, ...path: number[]])[] = [
  [52, 7.5, -1400, 1092, -1290, 1076, -1180, 1058, -1100, 1046], [52, 7, 172, 128, 120, 150, 60, 180, 6, 196], [30, 4, -800, 440, -720, 462, -660, 488],
]
const reach = (path: readonly number[], x: number, z: number) => {
  let best = Infinity
  for (let i = 0; i + 3 < path.length; i += 2) {
    const [ax, az, bx, bz] = [path[i], path[i + 1], path[i + 2], path[i + 3]]
    const t = THREE.MathUtils.clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1)
    best = Math.min(best, Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z))
  }
  return best
}
const ease = THREE.MathUtils.smoothstep
/** The same banks with the land each of them lifts: west, east, north and south. */
const LIFTS = BANKS.map(([wide, high, ...path]) => {
  const [west, east, north, south] = [0, 1].flatMap((k) => {
    const line = path.filter((_, i) => i % 2 === k)
    return [Math.min(...line) - wide, Math.max(...line) + wide]
  })
  return { wide, high, path, west, east, north, south }
})
const dunes = (x: number, z: number, away: number) => {
  if (away < 12) return 0
  let up = 0
  for (const b of LIFTS) if (x > b.west && x < b.east && z > b.north && z < b.south) up = Math.max(up, b.high * (1 - ease(reach(b.path, x, z), 6, b.wide)))
  return up * ease(away, 12, 40)
}

/** Places of the crowd on the grass: above the climb from Tosa, along the park, and inside the last two corners. */
const HILLS: Hill[] = [[40.9, 47.4, R, 15, 46, 1], [23.4, 29.8, L, 14, 21, 0.5], [91.9, 92.8, L, 15, 40, 0.8], [96.7, 97.9, L, 16, 52, 0.9], [57.4, 59.2, L, 15, 22, 0.5], [65.2, 67.4, L, 15, 24, 0.7], [41.2, 46.6, R, 15, 30, 0.45]]

const OPEN: Pick<Seating, 'full' | 'frame' | 'front' | 'shirts' | 'share' | 'back'> = { full: 0.97, frame: '#9aa0a4', front: '#8f9698', shirts: SHIRTS, share: 0.72, back: ['#7f868a', 'truss'] }
const STAND = { old: [-428, 199, -342, 214], long: [-458, 188, -616, 156] }
function stands(course: Course): Grandstand[] {
  const loose = (deep: number, rise: number, lift = 1.8): Seating => ({ ...OPEN, tiers: [deck(deep - 1, rise, lift)], seats: '#b9bec1' })
  const place = (line: readonly number[], deep: number, side: -1 | 1, s: Seating, seed: number) => grandstand(course, along(line, deep, side), s, seed)
  // Seats in blocks of black, white and red, as on the flag over the gate.
  const blocks = (u: number) => ['#26282b', '#d9dbd8', '#26282b', '#a92a2c', '#d9dbd8'][Math.floor(u / 9) % 5]
  return [
    place(STAND.long, 15, L, { ...OPEN, tiers: [deck(14, 6.8, 2.2)], seats: blocks, front: '#9b2a2c', ends: '#b9bcba' }, 11),
    // The old main stand, whose roof climbs towards the road with brown boards on its underside.
    place([STAND.old[2], STAND.old[3], STAND.old[0], STAND.old[1]], 17, L, { ...OPEN, tiers: [deck(16, 7.6, 1.8)], seats: '#8d8a8c', front: '#c5c5bf', ends: '#c9c8c2', back: ['#bdbab0', 'concrete'], roof: { shape: [[-3, 14], [7, 12.4], [18, 11.4]], color: '#c3bba9', under: '#7e4a3c', edge: '#d3ccbb', thick: 0.7, posts: [13.5], gap: 8, post: '#a9a79e', girders: '#8c8a82' } }, 13),
    place([-104, 184, -228, 206], 20, L, loose(20, 10, 2), 17),
    // Inside the last corner a steep wall of people looks over the road and the lorries by the river.
    grandstand(course, beside(course, 93.1, 96.4, -19, 25), { ...loose(25, 12.6, 2.2), flags: [10, '#c4161c', '#e9e9e6', '#c4161c', '#e8c21a'] }, 19),
    // Bare steel on the bank outside Tosa, and above the way out of Acque Minerali.
    place([-1552, 1046, -1532, 1060], 12, R, loose(12, 6, 3), 23), place([-1526, 1062, -1440, 1066], 15, R, loose(15, 8, 3.4), 29),
    place([-794, 474, -771, 484], 12, L, loose(12, 6, 2.2), 31), place([-767, 485, -727, 501], 12, L, loose(12, 6, 2.2), 37), place([-723, 502, -686, 517], 12, L, loose(12, 6, 2.2), 41),
    place([168, 253, 232, 221], 14, R, loose(14, 7, 2.4), 43), place([-1268, 905, -1262, 810], 9, R, loose(9, 4, 1.4), 47),
  ]
}

/** A house under a roof with four slopes, as the town builds them, with a chimney of brick. */
function hipped(k: Kit, w: number, d: number, tall: number, wall: string, tiles: string) {
  k.box(0, 0, 0, w, tall, d, wall, tall > 8 ? 'balcony' : 'house')
  const turn = d > w
  const rise = Math.min(w, d) * 0.24
  const roof = turn ? k.part(0, 0, 0, Math.PI / 2) : k
  roof.roof(0, tall - 0.1, 0, Math.max(w, d) + 1.5, rise, Math.min(w, d) + 1.5, tiles, Math.min(w, d) * 0.45)
  k.box(w * 0.22, tall + rise * 0.3, d * 0.12, 0.9, rise * 0.7 + 1, 0.9, '#8a4a38')
  k.box(w * 0.22, tall + rise + 1.25, d * 0.12, 1.3, 0.25, 1.3, '#a5583a')
}

/** The farm inside Tosa: long low roofs of old tiles, patched and bleached, with brick chimneys. */
function farm(k: Kit, w: number, d: number, high: number, i: number) {
  const tall = high - 2.3
  k.box(0, 0, 0, w, tall, d, i % 2 ? '#d8c3a0' : '#c98f6a', 'house')
  for (const s of [-1, 1]) k.triangle([(s * w) / 2, tall, -d / 2], [(s * w) / 2, tall, d / 2], [(s * w) / 2, tall + 2.2, 0], '#c9b08a')
  k.roof(0, tall - 0.1, 0, w + 1.4, 2.4, d + 1.8, i % 2 ? '#a8563a' : '#b3643f')
  for (const [x, z] of [[-w * 0.3, d * 0.16], [w * 0.28, -d * 0.1]]) {
    k.box(x, tall + 0.8, z, 0.95, 2.6, 0.95, '#8a4634')
    k.box(x, tall + 3.4, z, 1.3, 0.2, 1.3, '#a5583a')
    for (const a of [-0.35, 0.35]) k.box(x + a, tall + 3.6, z, 0.2, 0.45, 0.8, '#8a4634')
    k.box(x, tall + 4.05, z, 1.4, 0.18, 1.3, '#b0603f')
  }
}

/**
 * The tower at the end of the pits: grey floors with the colours of the flag round them, balconies behind glass towards
 * the road, and behind it all a scaffold of red steel that climbs past the roof in two arches.
 */
const TOWER = { x: -586, z: 104, w: 15, d: 12, floors: 7, storey: 3.5 }
function tower(site: Site) {
  const { x, z, w, d, floors, storey } = TOWER
  const k = kitAt(site, x, z)
  const [grey, dark, steel] = ['#4a5056', '#22262a', '#b3282d']
  for (let i = 0; i < floors; i++) {
    const y = i * storey
    k.box(0, y, -0.8, w, storey, d - 1.6, grey, i ? 'plain' : 'concrete')
    // Open floors with glass rails at the corner over the road, windows in the rest.
    k.box(-w * 0.2, y + 0.9, d / 2 - 1.4, w * 0.6, storey - 1.5, 0.5, '#1d262b', 'glass')
    k.box(w * 0.33, y + 1, d / 2 - 1.58, w * 0.24, 1.3, 0.1, '#1d262b', 'glass')
    k.box(-w / 2 - 0.02, y + 0.9, 1.2, 0.3, storey - 1.5, d * 0.55, '#1d262b', 'glass')
    for (const s of [-1, 1]) k.box(w / 2 + 0.04, y + 0.9, s * 2.6 - 0.8, 0.1, storey - 1.4, 4.4, '#26343b', 'glass')
    if (!i) continue
    k.box(-0.2, y - 0.3, 0.1, w + 0.8, 0.75, d + 0.3, dark)
    for (const [j, color] of ['#2f9a63', '#e6e7e4', '#c0221f'].entries()) {
      k.box(-w * 0.34 + j * 2.5, y - 0.28, d / 2 + 0.3, 2.5, 0.72, 0.1, color)
      k.box(-w / 2 - 0.65, y - 0.28, -2 + (2 - j) * 2.5, 0.1, 0.72, 2.5, color)
    }
    k.box(-w * 0.2, y + 1.4, d / 2 + 0.1, w * 0.6, 0.08, 0.08, '#c9ced0')
    for (let j = 0; j < 5; j++) k.box(-w * 0.48 + j * w * 0.14, y + 0.45, d / 2 + 0.1, 0.08, storey - 0.7, 0.08, '#c9ced0')
  }
  const top = floors * storey
  k.box(-0.2, top - 0.1, 0.1, w + 0.8, 1.3, d + 0.3, dark)
  // A slab of white wall on the side of the pits.
  k.box(w / 2 + 0.3, 0, d / 2 - 1.5, 0.6, top + 1.6, 3.2, '#e0e2e0')
  const beam = (a: P3, b: P3, thick = 0.5) => k.beam(a, b, thick, steel)
  for (const [m, high] of [[-w / 2 + 2.6, 7.4], [w / 2 - 2.6, 6]] as const) {
    const [near, far] = [-d / 2 - 0.6, -d / 2 - 3.4]
    for (const u of [-2.3, 2.3]) for (const v of [near, far]) beam([m + u, 0, v], [m + u, top + high, v])
    for (let y = storey; y <= top + high + 0.1; y += storey) {
      for (const v of [near, far]) beam([m - 2.3, y, v], [m + 2.3, y, v], 0.36)
      for (const u of [-2.3, 2.3]) beam([m + u, y, near], [m + u, y, far], 0.36)
    }
    // The arch at the top.
    for (const v of [near, far]) k.path(Array.from({ length: 9 }, (_, i): P3 => [m - Math.cos((i / 8) * Math.PI) * 2.3, top + high + Math.sin((i / 8) * Math.PI) * 1.9, v]), 0.45, steel)
  }
  beam([-w / 2, top + 3.4, -d / 2 - 0.6], [w / 2, top + 3.4, -d / 2 - 0.6], 0.36)
  for (const v of [-4.4, -0.2, 3.6]) beam([w / 2 + 0.3, 0, v - 0.6], [w / 2 + 0.3, top, v - 0.6], 0.4)
  for (let i = 1; i <= floors; i++) beam([w / 2 + 0.3, i * storey, -5], [w / 2 + 0.3, i * storey, 3], 0.32)
  k.box(4, top + 1.2, 1, 0.16, 12, 0.16, '#a9aeb0')
}

/** The tall block where the garages begin: grey metal, blue glass, one dark opening as high as two floors, and a board over the yard. */
const HEAD = { x: -142, z: 119, w: 30, d: 19, h: 14.6 }
function head(site: Site) {
  const { x, z, w, d, h } = HEAD
  const k = kitAt(site, x, z)
  const [metal, pane] = ['#8f969b', '#6fa3b8']
  k.box(0, 0, 0, w, 5, d, '#5b6166')
  k.box(0, 5, 0, w, h - 5, d, metal, 'shed')
  k.box(0, h, 0, w + 0.5, 0.5, d + 0.5, '#6b7277')
  k.box(-4.5, 5.4, d / 2 + 0.05, 9, 7.4, 0.15, '#171a1d')
  for (const [a, b] of [[4.5, 7], [-12, 5]] as const) {
    k.box(a, 6, d / 2 + 0.08, b, 6, 0.16, pane, 'glass')
    for (let i = 0; i <= 3; i++) k.box(a - b / 2 + (b * i) / 3, 6, d / 2 + 0.2, 0.14, 6, 0.1, '#3a4045')
  }
  for (const v of [-4.6, 2.4]) {
    k.box(w / 2 + 0.06, 8.8, v, 0.14, 3, 4.4, pane, 'glass')
    for (const s of [-1, 1]) k.box(w / 2 + 0.16, 8.8, v + s * 2.2, 0.1, 3, 0.2, RED)
  }
  k.box(w / 2 + 1.1, 4.2, 1, 0.5, 2.9, 17, '#6a1e3c')
  write(site, 'QUILLMOOR', 1.5, '#e9e4e4', (u, v) => k.at([w / 2 + 1.4, 4.9 + v, 1 - u]))
  for (let i = 0; i < 8; i++) k.box(-w / 2 + 1 + i * 4, h + 0.5, -d / 2 + 0.4, 0.1, 1.1, 0.1, '#b9bec0')
  lattice(k, -24, -14, 1.5, 0.7, 0, 34, '#a9aeb0', 0.24, 8)
  k.box(-24, 34, -14, 0.18, 7, 0.18, '#c9ced0')
}

function house(site: Site, b: Block): boolean {
  if (near(b, -585, 105, 12)) return true
  const { x, y: z } = b.box.getCenter(new THREE.Vector2())
  if (x > -170 && x < -120 && z > 95 && z < 140) return true
  const { k, w, d } = kitOf(site, b)
  const i = Math.abs(Math.round(x * 7 + z * 3))
  if (z > 960 && z < 1010 && x < -1380) return (farm(k, w, d, b.h, i), true)
  if (near(b, -390, 680, 40)) return shed(site, b, '#d9cfb4', '#a5583a', 9, 'office')
  if (near(b, -725, 790, 40)) return shed(site, b, '#dcd2b4', '#d9d6cb', 6.5, 'suite')
  if (near(b, 250, -35, 22)) return shed(site, b, '#8e979c', '#b4babc', 6, 'suite')
  if (x < -1480 || (z > 90 && z < 120 && x < -120 && x > -520)) return shed(site, b, '#cfd0cc', '#b9bcba', Math.min(b.h, 6), 'suite')
  // Blocks of flats stand outside Rivazza, and houses of two floors everywhere else.
  const flats = x > 330 && Math.min(w, d) > 8
  hipped(k, w, d, flats ? 9.6 + (i % 3) * 3.1 : Math.max(5.8, Math.min(b.h, 7)), PLASTER[i % PLASTER.length], TILES[i % TILES.length])
  return true
}

/** Where the statue in the park sits: behind the fence inside Tamburello. */
const MEMORIAL = { lap: 20, off: -47 }
/** A man of bronze who sits on the edge of a stone and looks down, with flowers and flags at his feet. */
function memorial(site: Site) {
  const p = at(site.course, MEMORIAL.lap, MEMORIAL.off)
  const k = kitAt(site, p.x, p.z, -p.dz, p.dx)
  const [bronze, stone] = ['#5d4a33', '#b9b4a8']
  k.cylinder(0, 0, 0, 3.4, 0.12, '#a7a298', 20)
  k.box(0, 0.1, 0, 1.9, 1.5, 1.3, stone)
  k.box(0, 1.6, 0.1, 0.62, 0.3, 0.7, bronze)
  k.beam([0, 1.8, -0.05], [0, 2.5, 0.16], 0.52, bronze)
  k.dome(0, 2.55, 0.34, 0.17, 0.3, bronze, 8)
  for (const e of [-1, 1]) {
    k.beam([e * 0.18, 1.72, 0.3], [e * 0.22, 1.68, 0.78], 0.22, bronze)
    k.beam([e * 0.22, 1.68, 0.78], [e * 0.2, 0.95, 0.86], 0.18, bronze)
    k.beam([e * 0.33, 2.4, 0.14], [e * 0.3, 1.9, 0.5], 0.15, bronze)
  }
  const next = random(41)
  for (let i = 0; i < 40; i++) k.box((next() - 0.5) * 3, 0.12, 0.85 + next() * next() * 1.4, 0.13, 0.1 + next() * 0.16, 0.13, ['#c4262b', '#e8c21a', '#e9e9e6', '#2f9a63'][i % 4])
  for (const [u, color] of [[-1.9, '#2f9a63'], [1.9, '#e8c21a']] as const) {
    k.box(u, 0, -0.8, 0.06, 3.4, 0.06, '#c9cccc')
    for (const s of [0, 0.03]) k.box(u + 0.5, 2.5, -0.8 + s, 1, 0.8, 0.02, color)
  }
}

/** The edge of the town on the far bank, which looks over the trees: houses of three to five floors in ochre under red tiles, and two dark towers. */
function town(site: Site) {
  const next = random(29)
  for (const [x0, z0, x1, z1] of [[-180, -170, 470, -330], [-150, -212, 490, -372], [-300, -130, -900, -170]]) {
    const long = Math.hypot(x1 - x0, z1 - z0)
    for (let m = 0; m < long; m += 21 + next() * 9) {
      const f = m / long
      const [x, z] = [x0 + (x1 - x0) * f + next() * 6, z0 + (z1 - z0) * f + (next() - 0.5) * 12]
      if (!(site.clear ?? site.free)(x, z)) continue
      const k = kitAt(site, x, z, (x1 - x0) / long + (next() - 0.5) * 0.4, (z1 - z0) / long)
      hipped(k, 11 + next() * 3, 15 + next() * 9, 10 + Math.floor(next() * 3) * 3.1, PLASTER[Math.floor(next() * PLASTER.length)], TILES[Math.floor(next() * TILES.length)])
    }
  }
  for (const [x, z] of [[96, -430], [150, -452]]) {
    const k = kitAt(site, x, z, 0.2, 1)
    k.box(0, 0, 0, 20, 42, 17, '#6d5548', 'balcony')
    k.box(0, 42, 0, 12, 4, 10, '#54433a')
  }
}

/** Whether somebody may build or sit here: behind the barrier, out of the gravel, and with nothing in the way. */
const open = (site: Site, x: number, z: number, more = 3) => (site.clear ?? site.free)(x, z) && !site.gravel?.(x, z) && (site.shielded?.(x, z) ?? site.course.survey(x, z).away - 16) > more

/** The rails behind deep gravel, with boards and wire on posts. */
function rails(site: Site) {
  for (const { side, from, to, path, color, name } of RAILS) {
    const ends = [from, to].map((lap) => at(site.course, lap, side * stretch(lap, side)!))
    const line = [ends[0].x, ends[0].z, ...path, ends[1].x, ends[1].z]
    for (let i = 0; i + 3 < line.length; i += 2) {
      const [ax, az, bx, bz] = line.slice(i, i + 4)
      const long = Math.hypot(bx - ax, bz - az)
      const n = Math.max(1, Math.round(long / 4))
      const p = (j: number) => [ax + ((bx - ax) * j) / n, az + ((bz - az) * j) / n] as const
      for (let j = 0; j < n; j++) {
        const [a, b] = [p(j), p(j + 1)]
        const [low, high] = [site.level(...a), site.level(...b)]
        const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
        for (const [up, more, paint] of [[-0.9, 0.08, '#4a4d47'], [0.08, 1.1, color]] as const) {
          const four: [P3, P3, P3, P3] = [[a[0], low + up, a[1]], [b[0], high + up, b[1]], [b[0], high + more, b[1]], [a[0], low + more, a[1]]]
          k.quad(...four, paint)
          k.quad(four[1], four[0], four[3], four[2], paint)
        }
        // Wire on posts above it, as along the rest.
        k.beam([a[0], low, a[1]], [a[0], low + 3.2, a[1]], 0.09, '#8d9498')
        for (const up of [1.9, 2.6, 3.2]) k.beam([a[0], low + up, a[1]], [b[0], high + up, b[1]], 0.03, '#9ba2a5')
        // The name faces the road: the side from which the line runs from left to right.
        if (!name || j % 3 || n < 2) continue
        const [dx, dz] = [(b[0] - a[0]) * side, (b[1] - a[1]) * side]
        const size = Math.hypot(dx, dz)
        const [mx, mz] = [(a[0] + b[0]) / 2 + ((dz * 0.03) / size), (a[1] + b[1]) / 2 - ((dx * 0.03) / size)]
        write(site, name, 0.55, color === '#dcb91f' ? '#c0272d' : '#eef2f0', (u, v) => [mx - ((dx * u) / size), (low + high) / 2 + 0.34 + v, mz - ((dz * u) / size)])
      }
    }
  }
}

function trackside(site: Site): Span[] {
  const spans: Span[] = []
  spans.push(
    gantry(site, 41.9, 'KYRVANTA', '#17191c', '#dfe2e2', '#2b2f33', 6.4, 2), gantry(site, 94.6, 'QUILLMOOR', '#5c1a34', '#efe9ea', '#d5d8d8', 6.2, 1.5), gantry(site, 15.4, 'BARNAQUAY', '#1f6fa8', '#ffffff', '#3a3e43', 6.4, 1.5),
    crossing(site, 36.4, { left: 15, right: 15, floor: 6.2, side: 1.7, wide: 3.2, color: '#dcb91f', name: 'CALDRIVO', ink: '#22262b', legs: '#aab0b3' }),
    crossing(site, 47.9, { left: 15, right: 15, floor: 6.2, side: 1.6, wide: 3, color: '#2b5f94', name: 'TORMELUND', legs: '#7f8a92', stairs: true }),
    crossing(site, 56.8, { left: 15, right: 26, floor: 6.2, side: 1.5, wide: 2.6, color: '#8f9599', legs: '#8f9599', stairs: true }),
    crossing(site, 68.2, { left: 15, right: 15, floor: 6.2, side: 1.5, wide: 2.6, color: '#3a4045', legs: '#5c6368', stairs: true }),
  )
  // Over the way into the pits hangs a long board, from green to blue.
  const g = frame(site, 98.35)
  for (const [x, w, color] of [[14, 6, '#1c9a63'], [20, 6, '#1f8f94'], [26, 6, '#2274b4']] as const) g.box(x, 6.4, 0, w, 2.5, 0.6, color)
  lattice(g, 10.2, 0, 0.5, 0.5, 0, 10.5, '#8d9498', 0.16, 6)
  lattice(g, 30, 0, 0.5, 0.5, 0, 10.5, '#8d9498', 0.16, 6)
  for (const s of [-1, 1]) write(site, 'GLISKANE', 1.5, '#eef2f0', (u, v) => g.at([20 + u * s, 6.9 + v, s * 0.34]))
  const [a, b] = [g.at([10, 0, 0]), g.at([30.5, 0, 0])]
  spans.push({ a: new THREE.Vector2(a[0], a[2]), b: new THREE.Vector2(b[0], b[2]), wide: 1, low: a[1] + 6.2, high: a[1] + 9.2 })
  // Screens for the slopes, and lamps on tall masts over the yards.
  for (const [x, z, tx, tz] of [[-1078, 322, -1140, 250], [-1318, 992, -1310, 1080], [-792, 588, -750, 480], [212, 152, 120, 150]]) if (open(site, x, z, 2)) screenTruck(facing(site, x, z, tx, tz))
  for (const [x, z] of [[20, -30], [150, 10], [-70, 60], [-240, 82], [-430, 84], [96, 190], [340, 196], [-1420, 1010], [-820, 452]]) {
    const k = kitAt(site, x, z)
    k.cylinder(0, 0, 0, 0.5, 30, '#9aa1a4', 8)
    for (const y of [26, 28, 30]) k.box(0, y, 0, 3.4, 0.7, 0.9, '#d5dadb')
  }
  // Street lamps on poles of concrete, left from when this was the road out of town.
  for (let lap = 9.9; lap < 17.4; lap += 0.72) {
    const s = frame(site, lap)
    s.box(-12.6, 0, 0, 0.3, 8.6, 0.3, '#a39d90')
    s.beam([-12.6, 8.5, 0], [-9.9, 9.2, 0], 0.14, '#8d8f8c')
    s.box(-9.6, 9.05, 0, 0.9, 0.2, 0.35, '#c5c9c8')
  }
  return spans
}

/** Lorries, white halls and tents in the yards between the pits and the river, inside a fence of red boards. */
function yards(site: Site) {
  const next = random(61)
  const fence = [-236, 62, -170, 40, -108, 4, -40, -44, 40, -74, 130, -104, 262, -116, 292, -60]
  for (let i = 0; i + 3 < fence.length; i += 2) {
    const [ax, az, bx, bz] = fence.slice(i, i + 4)
    const long = Math.hypot(bx - ax, bz - az)
    const n = Math.round(long / 6)
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n
      kitAt(site, ax + (bx - ax) * t, az + (bz - az) * t, (bx - ax) / long, (bz - az) / long).box(0, 0, 0, 0.25, 1.5, 6, j % 9 === 4 ? '#dcbf2a' : j % 9 === 5 ? '#e0e2e0' : '#b3262c')
    }
  }
  const halls: [number, number, number, number, number][] = [[36, 20, 34, 16, 0.44], [92, -24, 46, 24, 0.44], [126, 22, 30, 18, 0.44], [150, -40, 40, 22, 0.44], [-46, 46, 26, 14, 0.44], [-20, -10, 30, 16, 0.6], [64, -56, 32, 14, 0.44], [214, -62, 34, 18, 0.1], [-320, 84, 30, 9, 0.06], [-370, 84, 30, 9, 0.02], [-460, 84, 34, 10, 0]]
  for (const [x, z, w, d, turn] of halls) {
    if (!open(site, x, z)) continue
    const k = kitAt(site, x, z, Math.sin(turn), Math.cos(turn))
    tent(k, w, d, 4.6)
    k.box(0, 0.3, d / 2 + 0.06, w - 3, 2.4, 0.1, '#33434c', 'glass')
  }
  const colors = ['#e4e6e6', '#24282d', '#8f1d22', '#23407f', '#e4e6e6', '#c9cdcf', '#1f6b57', '#33373b', '#d9791f']
  for (const [x, z, n, turn] of [[-96, 46, 9, 0.5], [-62, 18, 12, 0.5], [-8, 36, 7, 0.44], [10, -34, 10, 0.44], [70, 24, 6, 0.44], [170, -6, 8, 0.44], [120, -74, 9, 0.44], [-300, 78, 10, 0], [-410, 80, 6, 0]]) for (let i = 0; i < n; i++) {
    const [ux, uz] = [Math.cos(turn), -Math.sin(turn)]
    const [px, pz] = [x + ux * i * 4.1, z + uz * i * 4.1]
    if (!open(site, px, pz)) continue
    const k = kitAt(site, px, pz, Math.sin(turn), Math.cos(turn))
    const color = colors[Math.floor(next() * colors.length)]
    k.box(0, 0.9, -1.4, 2.6, 3, 12.6, color)
    k.box(0, 0.5, 6.6, 2.5, 2.9, 2.2, color)
    k.box(0, 1.9, 7.72, 2.2, 1, 0.08, '#20272b')
    for (const v of [-6, -4.6, 3.6, 6.4]) k.box(0, 0, v, 2.5, 0.9, 0.9, '#17181a')
  }
  const s = facing(site, -6, 66, 20, 170)
  if (open(site, -6, 66)) screen(s, 10, 5.6, 4)
  parked(site, -760, 300, 0, 46, 40, 0.6, 3)
  parked(site, 230, -78, 6, 50, 24, 0.7, 5)
  parked(site, -1270, 1120, 8, 90, 34, 0.7, 7)
  parked(site, -300, 620, 24, 50, 40, 0.55, 9)
  parked(site, 380, 300, 30, 60, 40, 0.5, 11)
  // Vans along the path between the park and the fence.
  for (let i = 0; i < 46; i++) {
    const p = at(site.course, 23.6 + i * 0.2 + next() * 0.1, -(44 + next() * 4))
    if (!open(site, p.x, p.z)) continue
    const k = kitAt(site, p.x, p.z, p.dx, p.dz)
    k.box(0, 0.4, 0, 2, 1.9, 5.2, next() < 0.7 ? '#e0e2e0' : colors[i % colors.length])
    k.box(0, 1.5, 2.1, 1.9, 0.7, 1.1, '#2b3338')
  }
}

function aprons({ course, marks }: Site) {
  // Thin slanting bars across the green, all leaning the way the cars go.
  for (const [from, to, side, wide] of STRIPED) for (let lap = from + 0.24; lap < to - 0.22; lap += (2 / course.length) * 100) {
    const lean = (1.1 / course.length) * 100
    const thick = (0.6 / course.length) * 100
    const spots = [[lap, OUT + 0.15], [lap + thick, OUT + 0.15], [lap + lean + thick * 0.5, OUT + wide - 0.15], [lap + lean, OUT + wide - 0.15]]
    marks?.push({ color: '#dfeae6', soft: false, area: spots.flatMap(([l, o]) => { const p = at(course, l, o * side); return [p.x, p.z] }) })
  }
}

function build(site: Site): Span[] {
  lay(site, [...APRONS, ...STRIPED.map((s) => taper(s))])
  aprons(site)
  const spans = trackside(site)
  rails(site)
  tower(site)
  head(site)
  yards(site)
  town(site)
  memorial(site)
  hillside(site, HILLS, 71, SHIRTS, (x, z) => (site.clear ?? site.free)(x, z), 0.4)
  return spans
}

const solids = (course: Course): Block[] => {
  const box = ({ x, z, w, d }: { x: number; z: number; w: number; d: number }, h: number) => block(course, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector2(x + (a * w) / 2, z + (b * d) / 2)), h)
  return [box({ ...TOWER, z: TOWER.z - 2, d: TOWER.d + 5 }, 34), box(HEAD, HEAD.h)]
}

/** Woods: metres between two trees, how big they are, which kinds, and the outline. */
type Wood = readonly [gap: number, size: number, kinds: readonly Planted[3][], ...outline: number[]]
const WOODS: Wood[] = [
  // The strip between the road and the river, and the poplars on its banks.
  [10.5, 1.55, ['broadleaf', 'broadleaf', 'broadleaf', 'oak'], -620, 62, -780, 50, -910, 74, -1010, 116, -1100, 172, -1180, 205, -1210, 270, -1255, 390, -1300, 500, -1340, 600, -1385, 690, -1440, 770, -1400, 850, -1358, 780, -1346, 700, -1325, 680, -1288, 590, -1258, 510, -1236, 450, -1205, 330, -1180, 280, -1110, 200, -1045, 152, -930, 126, -800, 104, -640, 96],
  [15, 1.65, ['broadleaf'], -1640, 930, -1540, 850, -1490, 740, -1420, 660, -1365, 540, -1310, 400, -1250, 270, -1215, 165, -1110, 118, -1030, 58, -930, 16, -790, -12, -600, 0, -350, 14, -240, 8, -130, -36, -60, -72, -50, -126, -150, -74, -250, -28, -350, -22, -600, -38, -800, -50, -950, -22, -1060, 24, -1140, 84, -1250, 140, -1290, 260, -1350, 390, -1405, 530, -1460, 640, -1530, 730, -1580, 830, -1680, 900],
  // Thinner towards Rivazza, where the town looks through.
  [19, 1.25, ['broadleaf', 'oak'], -30, -86, 100, -146, 250, -166, 330, -196, 340, -232, 240, -205, 90, -186, -40, -126],
  [10, 1.6, ['broadleaf'], -560, 66, -350, 74, -236, 54, -176, 32, -112, -6, -40, -56, 40, -86, 130, -116, 270, -130, 268, -142, 130, -136, 30, -104, -52, -72, -124, -20, -190, 16, -240, 32, -350, 58, -560, 54],
  // The park inside Tamburello: old cedars and pines among the leaves.
  [12.5, 1.35, ['broadleaf', 'broadleaf', 'pine', 'broadleaf', 'umbrella', 'broadleaf', 'cypress', 'broadleaf', 'conifer'], -1140, 318, -1050, 306, -1000, 330, -930, 392, -850, 440, -812, 470, -850, 510, -905, 590, -885, 650, -960, 660, -1060, 620, -1110, 560, -1180, 540, -1190, 470, -1168, 390],
  [13, 1.2, ['broadleaf', 'oak'], -760, 145, -640, 152, -630, 200, -690, 240, -800, 240, -800, 190], [13, 1.2, ['broadleaf', 'umbrella'], -1080, 1092, -890, 1086, -860, 1130, -1060, 1150],
  [12, 1.35, ['broadleaf', 'broadleaf', 'pine', 'broadleaf', 'umbrella'], -860, 620, -820, 600, -700, 570, -660, 600, -640, 760, -700, 770, -780, 740, -815, 740, -842, 690],
  [17, 1.3, ['broadleaf', 'oak'], -790, 840, -720, 840, -690, 1010, -770, 1020], [14, 1.15, ['broadleaf', 'broadleaf', 'cypress'], 40, 230, 120, 250, 90, 300, 40, 370, -20, 400, -20, 320], [14, 1.1, ['broadleaf', 'oak', 'broadleaf', 'umbrella'], 110, 300, 240, 262, 330, 250, 340, 300, 200, 400, 110, 400],
  [17, 1.3, ['broadleaf', 'oak'], -690, 430, -610, 400, -470, 405, -380, 440, -330, 500, -420, 512, -560, 500, -640, 480],
  [20, 1.35, ['broadleaf', 'oak'], -900, 1130, -700, 1230, -640, 1230, -600, 1000, -560, 900, -600, 780, -660, 780, -680, 1020, -760, 1060],
]
/** Rows close behind the fences: laps, side, metres from the road, metres between trees, and kinds. */
const BELTS: readonly (readonly [from: number, to: number, side: -1 | 1, offs: readonly number[], gap: number, kinds: readonly Planted[3][]])[] = [
  [10.2, 17.3, R, [19, 27], 9, ['broadleaf']], [10.4, 15.8, L, [19], 10, ['broadleaf', 'oak', 'broadleaf', 'umbrella']], [10.4, 17.2, L, [27], 10, ['broadleaf', 'oak', 'broadleaf', 'umbrella']], [24.9, 30.4, R, [19, 27, 35], 9, ['broadleaf']], [22.6, 24.4, L, [34, 42], 9, ['broadleaf', 'pine']],
  [57.6, 59.4, R, [19, 27], 9, ['broadleaf', 'broadleaf', 'pine']], [64.9, 66.6, R, [27], 13, ['broadleaf', 'oak']], [69.6, 71.4, R, [30], 13, ['broadleaf', 'oak']], [69.6, 71.6, L, [28, 36], 11, ['broadleaf', 'umbrella']],
  // Further back where the stairs of a footbridge stand, and with a clearing for a camera along the way to the last corners.
  [66.6, 69.6, R, [33], 12, ['broadleaf', 'oak']], [66.9, 69.6, L, [32, 40], 11, ['broadleaf', 'umbrella']], [76.4, 84.6, L, [19, 27], 10, ['broadleaf', 'oak']], [76.4, 80.2, R, [20], 12, ['broadleaf', 'cypress', 'oak']], [81.8, 84.2, R, [20], 12, ['broadleaf', 'cypress', 'oak']],
  [48.6, 50.8, R, [19, 28], 9, ['broadleaf', 'umbrella', 'pine']], [49, 50.6, L, [20, 28], 11, ['broadleaf', 'oak']],
]
const within = (pts: readonly number[], x: number, z: number) => {
  let inside = false
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) if (pts[i + 1] > z !== pts[j + 1] > z && x < ((pts[j] - pts[i]) * (z - pts[i + 1])) / (pts[j + 1] - pts[i + 1]) + pts[i]) inside = !inside
  return inside
}

function trees(course: Course): Planted[] {
  const next = random(53)
  const still = at(course, MEMORIAL.lap, MEMORIAL.off)
  const out: Planted[] = []
  const grow = (x: number, z: number, size: number, kinds: readonly Planted[3][], sunk?: number) => {
    const kind = kinds[Math.floor(next() * kinds.length)]
    const roll = next()
    out.push([x, z, kind === 'cypress' ? size * 0.8 : size, kind, kind === 'broadleaf' && roll < 0.3 ? '#d3dea6' : undefined, sunk])
  }
  for (const [gap, size, kinds, ...pts] of WOODS) {
    const [xs, zs] = [pts.filter((_, i) => i % 2 === 0), pts.filter((_, i) => i % 2 === 1)]
    for (let z = Math.min(...zs); z < Math.max(...zs); z += gap) for (let x = Math.min(...xs); x < Math.max(...xs); x += gap) {
      const [px, pz] = [x + (next() - 0.5) * gap * 0.9, z + (next() - 0.5) * gap * 0.9]
      if (within(pts, px, pz) && course.survey(px, pz).away > 17 && Math.hypot(px - still.x, pz - still.z) > 9) grow(px, pz, size * (0.8 + next() * 0.45), kinds, size > 1.3 ? 1 + next() * 1.5 : undefined)
    }
  }
  for (const [from, to, side, offs, gap, kinds] of BELTS) for (const off of offs) for (let lap = from; lap < to; lap += (gap * (0.7 + next() * 0.6) * 100) / course.length) {
    const { x, z } = at(course, lap, side * (off + next() * 5))
    if (course.survey(x, z).away < off - 3) continue
    grow(x, z, 1.25 + next() * 0.5, kinds, 1.6 + next() * 1.6)
  }
  return out
}

/** The floor over the garages: a terrace full of guests behind yellow boards, under one long white roof on thin posts. */
function pits({ layout, shell, glass, rail, sweep, guests }: PitTools) {
  const { front: face, back, from, to, wall: inner } = layout
  const [one, top] = [FLOOR + 0.5, FLOOR + 5.1]
  const lip = face - 2.6
  sweep(shell, layout, from, to, [
    [[lip, one - 0.5], [back, one - 0.5], '#85898b'], [[lip, one], [lip, one - 0.5], '#4b5055'], [[back, one], [lip, one], '#9c9c97'], [[back, -1.5], [back, one + 1], '#cfd0cc'],
    // The boards along the edge, the white roof with its rim, and a wall at the back of the terrace.
    [[lip - 0.12, one + 0.5], [lip - 0.12, one - 0.9], '#e0bb24'], [[lip, one - 0.9], [lip, one + 0.5], '#9a8a3a'],
    [[lip - 0.7, top + 0.1], [back + 0.8, top + 1.3], '#e4e6e6'], [[back + 0.8, top + 1.1], [lip - 0.7, top - 0.1], '#cfd2d2'], [[lip - 0.7, top + 0.1], [lip - 0.7, top - 0.5], '#e4e6e6'], [[back + 0.8, top - 0.5], [back + 0.8, top + 1.3], '#dfe2e2'],
  ], 6)
  sweep(shell, layout, from, to, [[[back - 3, top + 0.4], [back - 3, one], '#4b5054']], 6)
  sweep(glass, layout, from, to, [[[back + 0.05, one + 1], [back + 0.05, top + 0.6], '#3a4a52']], 6)
  sweep(rail, layout, from, to, [[[lip + 0.1, one + 1.1], [lip + 0.1, one + 1.02], '#c9ced0']], 6)
  const p = (u: number, out: number, up: number): P3 => {
    const q = layout.at(u, out)
    return [q.x, q.y + up, q.z]
  }
  const spot = (u: number, out: number, up: number) => frameAt(layout, u, out, up)
  // Between the lane and the garages runs a band of blocks in two greens with a white line on each side.
  const edge = layout.fastEdge
  sweep(shell, layout, from, to, [[[edge + 0.98, 0.03], [edge + 0.84, 0.03], '#e8e9e6'], [[edge + 0.84, 0.03], [edge + 0.07, 0.03], '#22b59c']], 6)
  for (let u = from + 0.6; u < to - 1.4; u += 1.6) sweep(shell, layout, u, u + 0.8, [[[edge + 0.8, 0.042], [edge + 0.12, 0.042], '#8fdccb']], 1)
  for (const line of layout.plots) shell.in(spot(line.at - line.width / 2, face - 0.3, 0)).box([0, FLOOR / 2, 0], [0.8, FLOOR, 0.7], '#5d6266')
  const posts = Math.round((to - from) / 5.5)
  for (let i = 0; i <= posts; i++) shell.in(spot(from + 0.2 + ((to - from - 0.4) * i) / posts, lip + 0.3, 0)).box([0, (one + top) / 2, 0], [0.14, top - one, 0.14], '#d9dcdc')
  for (const [out, full] of [[lip + 0.55, 0.96], [lip + 1.5, 0.85], [lip + 2.6, 0.6], [lip + 4.4, 0.4]] as const) {
    const parts = Math.round((to - from - 2) / 5)
    for (let i = 0; i < parts; i++) {
      const [u, v] = [i, i + 1].map((j) => from + 1 + ((to - from - 2) * j) / parts)
      addRow(guests, p(u, out, one), p(v, out, one), p(v, out, one + 1.72), p(u, out, one + 1.72), u - from, v - u, Math.round(out * 40), { full, fans: new THREE.Color('#c4161c'), share: 0.35 })
    }
  }
  shell.in(new THREE.Matrix4())
  const { shapes, wide } = lettering('CALDRIVO', 0.72)
  for (let u = from + 7; u < to - 4; u += 10.5) for (const shape of shapes) shell.patch(shape.map(([x, y]): P3 => p(u + wide / 2 - x, lip - 0.16, one - 0.55 + y)) as [P3, P3, P3, P3], '#a3212a')
  sweep(shell, layout, from, to, [[[inner - 0.34, 0.98], [inner - 0.34, 0.06], '#17191c']], 6)
  // Painted bars in green, blue and white run along the line where the crews wait.
  const bars = Math.round((to - from) / 1.3)
  for (let i = 0; i < bars; i++) {
    const [u, v] = [i, i + 1].map((j) => from + ((to - from) * j) / bars)
    const [near, far] = [layout.fastEdge - 1.15, layout.fastEdge - 0.12]
    shell.patch([p(u, near, 0.045), p(v, near, 0.045), p(v, far, 0.045), p(u, far, 0.045)], i % 2 ? '#e4e9e8' : i % 4 ? '#3f9fc9' : '#27b196')
  }
  // Both ends are plain walls.
  const both = (four: [P3, P3, P3, P3], color: string) => shell.patch(four, color).patch([...four].reverse() as [P3, P3, P3, P3], color)
  for (const u of [from, to]) both([p(u, face + 0.4, -1.5), p(u, back, -1.5), p(u, back, one + 1), p(u, face + 0.4, one)], '#c5c7c4')
}

/** Walls are green wherever nobody pays for a board: most of the way through the woods. */
const ADS: Record<-1 | 1, readonly (readonly [from: number, to: number, ad: number | 'tyres'])[]> = {
  [-1]: [[0, 5, AD.black], [16.6, 19.2, AD.green], [19.2, 21.4, 'tyres'], [26, 28, AD.white], [33.4, 34.6, 'tyres'], [51, 53, AD.navy], [59.6, 62.8, 7], [62.8, 65, 0], [70.4, 72.4, AD.red], [85.8, 88.6, AD.yellow], [90, 92.4, AD.yellow], [98.5, 100, AD.black]],
  [1]: [[13.6, 15.4, AD.blue], [18.3, 20.6, AD.green], [20.6, 22, 'tyres'], [22, 24, AD.green], [31.6, 33.6, 'tyres'], [33.6, 35, AD.navy], [37.2, 41, AD.yellow], [51.8, 53.8, 7], [53.8, 55.4, AD.white], [60, 62.2, AD.green], [72.6, 75, AD.red], [88, 89.8, 'tyres'], [89.8, 92, AD.maroon], [92, 95.4, 5], [95.4, 97.4, AD.blue]],
}
const board = (lap: number, side: -1 | 1): number | 'tyres' | null => {
  const ad = ADS[side].find(([a, b]) => lap > a && lap < b)
  return ad ? ad[2] : side < 0 && lap < 9 ? null : AD.bareGreen
}

/** Low hills with woods and fields rise in the south, one behind the other, and the plain lies open in the north. */
const RANGES: Range[] = [[3200, 2, 140, '#4a6138', '#8a9156', 0.55], [5600, 8, 320, '#627a64', '#8d9c79', 0.4]]

export const IMOLA: Own = {
  mountains: { list: RANGES, share: (bearing) => Math.max(0.01, 0.5 - 0.62 * Math.cos(((bearing - 20) * Math.PI) / 180)) },
  tarmac: [...TARMAC, ...BEDS], paint: PAINT, bare: [...TARMAC, ...BEDS], stands, solids, house, build, trees, dunes, wall, board, pits, concrete: '#47704f', arm: R,
  fenced: (lap, side) => (side < 0 ? lap > 85 || lap < 31 || (lap > 56 && lap < 72) : (lap > 9 && lap < 31) || (lap > 36 && lap < 51) || (lap > 76 && lap < 92)),
}
