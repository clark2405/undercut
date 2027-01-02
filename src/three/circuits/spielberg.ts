import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import { type Kit, type P3, rect } from '../landmark-kit'
import type { Range } from '../mountains'
import { FLOOR, frameAt, type PitTools } from '../pit-building'
import { random } from '../textures'
import type { Grandstand, Own, Paint, Planted, Site } from './own'
import { at, band, bed, beside, block, flags, frame, front, gabled, gantry, grandstand, groundName, type Hill, hillside, kitAt, L, lane, lay, type Line, marquee, type Pair, patches, picnic, planting, plot, R, ribbon, ring, screenTruck, shades, shed, type Spot, villages, woods, write } from './parts'
import { parked } from './pieces'
import type { Tier } from './terrace'

/**
 * Spielberg as it stands. Places were measured on a satellite picture laid over the map, and heights
 * and shapes taken from photographs.
 */

const [RED, NAVY, GREEN] = ['#d4232f', '#14234f', '#1d9e5a']
const [TAR, PALE, LOT, MEADOW] = ['#7f7d7b', '#a19b90', '#6b6863', '#7f8f3e']

const FLAG = [RED, '#f4f4f4', RED]

/** Service roads and paths. */
const PATHS = [
  [-422, -300, -392, -306, -326, -302, -296, -284], [-422, -300, -418, -238, -376, -138, -326, -121, -280, -146, -213, -212, -150, -238, -67, -262, 0, -304],
  [-351, -784, -293, -676, -263, -617, -255, -563, -234, -557, -150, -566, -50, -574, 42, -561, 88, -509, 92, -417, 76, -392, 72, -334, 88, -292, 134, -284, 200, -290, 342, -250, 434, -238, 467, -208, 475, -150, 492, -75, 486, 40, 440, 88],
  [-1035, -605, -943, -605, -876, -618], [-884, -630, -810, -606, -584, -584, -451, -613, -326, -630],
  [-1035, -209, -951, -109, -910, -9, -835, 83, -760, 158, -676, 217, -601, 284, -568, 350, -568, 417],
  [42, -561, -20, -600, -150, -590],
]

const PAINT: Paint[] = [
  // The meadows are mown for hay about now, some earlier than others.
  // Grass covers the hill above the climb, which looks bare from high up.
  { color: '#4f7230', strength: 0.8, loose: 14, area: [-790, -690, -730, -820, -560, -860, -340, -830, -270, -740, -290, -640, -420, -620, -600, -636, -720, -650] },
  { color: MEADOW, strength: 0.4, area: [-700, -545, -440, -524, -160, -478, -60, -450, -120, -372, -260, -356, -500, -400, -560, -410] },
  { color: '#8b8f48', strength: 0.4, loose: 14, area: [236, -88, 300, -110, 400, -100, 384, -10, 330, 38, 230, 52, 200, 6] },
  { color: '#8b8f48', strength: 0.36, loose: 14, area: [80, -140, 180, -150, 200, -60, 150, -20, 90, -30] },
  { color: '#a9a45c', strength: 0.42, loose: 14, area: [390, -650, 430, -684, 640, -690, 690, -600, 480, -520, 420, -560] },
  { color: '#b7a55c', strength: 0.42, loose: 14, area: [-560, -640, -470, -655, -420, -610, -520, -590] },
  // Tarmac of the driving centre, with grass between its bends and two wet black discs.
  { color: TAR, area: [-218, -145, -160, -174, -93, -170, -60, -128, -60, -20, -93, 22, -193, 35, -235, 90, -302, 82, -335, 56, -318, -2, -260, -78] },
  { color: '#5f7a35', soft: true, area: [-176, -140, -150, -152, -132, -134, -128, -104, -168, -96, -186, -78, -196, -96] },
  { color: '#5f7a35', soft: true, area: [-108, -150, -84, -142, -78, -30, -96, -10, -112, -30, -104, -90] },
  { color: '#5f7a35', soft: true, area: [-210, 10, -186, -10, -160, 4, -130, 12, -150, 30, -200, 26] },
  { color: '#2b2b2d', area: ring(-151, -48, 36) },
  { color: '#47474a', area: ring(-151, -48, 14) },
  { color: '#2b2b2d', area: ring(-301, 48, 26) },
  { color: '#3a3a3d', area: [-262, 8, -246, -36, -238, -32, -254, 14] },
  // The paddock, the yards beside it and the car parks behind the main stand.
  { color: '#66635f', area: [-160, 74, 42, -2, 148, 24, 166, 56, -142, 154, -236, 180, -210, 112] },
  { color: LOT, area: [32, 186, 124, 172, 166, 300, 158, 416, 74, 416, 56, 326] },
  { color: TAR, area: [60, 200, 180, 150, 300, 118, 306, 132, 240, 168, 150, 196] },
  // Tarmac beyond the first corner, where the old circuit went on, and beyond the third.
  { color: '#66635f', area: [-436, 248, -318, 226, -252, 234, -402, 306, -570, 290, -611, 246, -560, 204, -502, 246] },
  { color: '#6b6864', area: [-926, -602, -834, -594, -760, -582, -814, -548, -826, -514, -834, -493, -897, -569] },
  // The motocross course: narrow tracks in the grass.
  ...[[-590, -720, -540, -700, -580, -680, -540, -668], [-490, -760, -440, -740, -400, -764], [-520, -730, -470, -712, -430, -730]].map((p) => lane('#7d7a48', 3.5, ...p)),
  ...PATHS.map((p) => lane(PALE, 5, ...p)),
]

/** Colours painted on the run-off. */
const RIBBONS = [
  // The first corner: a deep blue field with green at its edges, and red outside.
  ribbon(L, [NAVY, NAVY, NAVY, NAVY, GREEN, RED], [9.8, 7.6, 11], [10.15, 7.6, 33], [10.5, 7.6, 35], [11, 7.6, 27], [11.6, 7.6, 17], [12.4, 7.4, 8.4]),
  // The third, ninth and tenth: red, white and red.
  ribbon(L, FLAG, [29.9, 7.2, 8.4], [30.7, 7.4, 20], [31.3, 7.4, 28], [32, 7.4, 24], [32.8, 7.4, 17], [34, 7.4, 13], [35.4, 7.2, 8.4]),
  ribbon(L, FLAG, [86.2, 7.6, 9], [86.7, 10, 20], [87.1, 10, 27], [87.7, 8.5, 23], [88.5, 7.6, 18], [89.5, 7.5, 13], [90.4, 7.3, 8]),
  ribbon(L, FLAG, [91, 7.4, 9], [91.6, 7.6, 24], [92.2, 7.6, 52], [92.9, 7.6, 50], [93.6, 7.6, 32], [94.6, 7.6, 15], [95.6, 7.3, 8]),
  ribbon(R, FLAG, [88.8, 15, 19], [89.6, 22, 30], [90.8, 24, 30]),
  // And outside the fourth.
  ribbon(L, FLAG, [50.2, 7.4, 8.6], [50.8, 7.4, 13.4], [53.4, 7.4, 13.4], [54.2, 7.4, 8.6]),
  // Green behind the kerbs, inside the corners and where cars run wide.
  ...([[8.9, 10.6], [30.8, 32.6], [49.8, 51.6], [54.3, 55.8], [69, 71], [86.6, 88.2]] as const).map(([a, b]) => ribbon(R, [GREEN], [a, 6, 6.4], [a + 0.6, 6, 9.4], [b - 0.6, 6, 9.4], [b, 6, 6.4])),
  ...([[12.5, 15, L], [23.6, 26.4, R], [35.5, 37.4, L], [47.2, 49.6, L], [54.4, 55.8, L], [60.4, 63, L], [66.4, 68.6, R], [73, 75.6, L], [83, 86, L], [95.7, 97.4, L]] as const).map(([a, b, side]) => ribbon(side, [GREEN], [a, 6, 6.4], [a + 0.6, 6, 9], [b - 0.6, 6, 9], [b, 6, 6.4])),
]

/** Gravel stops short of the new tarmac, and more of it lies along the climb. */
const TARMAC = [
  band(L, [9.6, 8, 14], [10.1, 8, 44], [10.6, 8, 52], [11.2, 8, 36], [12, 8, 20], [12.8, 8, 9]),
  band(L, [29.6, 7, 9], [30.5, 7, 20], [31.2, 7, 30], [32, 7, 27], [33, 7, 19], [35.6, 7, 9]),
  band(L, [86, 8, 10], [86.8, 8, 30], [87.6, 8, 40], [88.6, 8, 34], [89.6, 8, 26], [90.6, 8, 16], [91.4, 8, 26], [92.2, 8, 56], [92.9, 8, 54], [93.8, 8, 34], [94.8, 8, 16], [95.8, 8, 9]),
]

const GRAVEL = [band(L, [30.2, 18, 20], [30.7, 22, 38], [31.3, 30, 58], [32, 27, 54], [32.8, 19, 40], [33.8, 14, 28], [34.8, 12, 16])]

const [NIGHT, SKYBLUE] = ['#262b56', '#8f9fc0']
const deck = (lift: number, deep: number, rise: number): Tier[] => [{ lift, walk: 1, deep, rise }]

/** The roof of the main stand, and the building shaped like a wing in the middle of it: laps at both ends. */
const MAIN = { from: 96.7, to: 106.2, off: 19, deep: 21 }
const WING = { from: 101, to: 103.9 }
/** Front rows of the stands: along the climb, above the first corner, at the third and fourth, and inside. */
const CLIMB: Pair[][] = [[[-395, 178], [-511, -19]], [[-520, -28], [-608, -195]]]
const CORNER: Pair[] = [[-248, 249], [-342, 268]]
const TOP: Pair[] = [[-866, -626], [-773, -634]]
const CURVE: Pair[] = [[66, -545], [89, -482], [92, -424]]
const LAST: Pair[][] = [[[461, -168], [458, -114]], [[457, -100], [461, 38]]]
const HILL: Pair[] = [[-388, -242], [-316, -150]]
const SOUTH: Pair[] = [[-216, -258], [-108, -272]]

function stands(course: Course): Grandstand[] {
  const some = { full: 0.94 }
  const seats = patches([NIGHT, SKYBLUE], 3, 6)
  const full = (seed: number) => patches(['#8d9095', '#a9acb0'], seed, 6)
  return [
    grandstand(course, beside(course, MAIN.from, MAIN.to, -MAIN.off, MAIN.deep), { ...some, concrete: '#8f9294', tiers: deck(0.9, MAIN.deep - 1, 9.2), seats: patches(['#3b4046', '#4a5058'], 7, 6), seed: 5, more: 4, shirts: ['#d9d8d4', '#3a4052'], share: 0.6 }),
    ...CLIMB.map((line, i) => grandstand(course, front(line, 27, L), { ...some, tiers: [{ lift: 1.4, walk: 1, deep: 12.5, rise: 5 }, { lift: 0.5, walk: 1.6, deep: 12, rise: 6 }], seats, concrete: '#39406e', seed: 11 + i, lifted: 1.2, scaffold: true })),
    grandstand(course, front(CORNER, 17, L), { ...some, tiers: deck(1.2, 16, 7.6), seats: full(13), seed: 17, lifted: 2.6, scaffold: true }),
    grandstand(course, front(TOP, 38, L), { ...some, tiers: [{ lift: 2, walk: 1, deep: 18, rise: 7.5 }, { lift: 0.8, walk: 2, deep: 17, rise: 8.5 }], seats: full(19), seed: 23, scaffold: true, pitch: 1.5 }),
    grandstand(course, front(CURVE, 25, L), { ...some, tiers: deck(2.2, 23, 10), seats: full(27), seed: 29, more: 5, level: true }),
    ...LAST.map((line, i) => grandstand(course, front(line, 22, L), { ...some, tiers: deck(1.8, 20, 11), seats: patches(['#2b4a9a', '#2b4a9a', '#dfe3ea'], 21, 6), seed: 31 + i, scaffold: true })),
    grandstand(course, front(HILL, 18, L), { ...some, full: 0.45, concrete: '#b4b7ba', tiers: deck(1.2, 17, 4), seats: () => '#1f3f8a', seed: 41, lifted: 0.6 }),
    grandstand(course, front(SOUTH, 13, L), { ...some, tiers: deck(1.6, 12, 5.4), seats: patches(['#5e93a6'], 12, 6), seed: 43, lifted: 1.2, scaffold: true }),
  ]
}

const PANEL = ['#5e6369', '#62676d']

/** Panels that lean one way, side by side along z, as on every roof here. `lift` says how far one edge stands up. */
function louvres(k: Kit, from: number, to: number, a: readonly [number, number], b: readonly [number, number], lift = 0.16, step = 2) {
  const n = Math.round((to - from) / step)
  for (let i = 0; i < n; i++) {
    const [z0, z1] = [i, i + 1].map((j) => from + ((to - from) * j) / n)
    k.quad([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1] + lift, z1], [a[0], a[1] + lift, z1], PANEL[i % 2])
    k.quad([a[0], a[1] + lift, z1], [b[0], b[1] + lift, z1], [b[0], b[1], z1], [a[0], a[1], z1], '#4e5359')
  }
}

/** The frame of the main stand: x to the right of the road, z back along it, with the middle of the stand at 0. */
function mainFrame(site: Site, bright = site.bright) {
  const k = frame(site, (MAIN.from + MAIN.to) / 2, bright)
  const half = (((MAIN.to - MAIN.from) / 200) * site.course.length)
  const z = (lap: number) => (((MAIN.from + MAIN.to) / 2 - lap) / 100) * site.course.length
  return { k, half: half + 2, z }
}

function mainStand(site: Site): Span[] {
  const { k, half, z } = mainFrame(site)
  // A thin plate that climbs towards the road, held by struts from the wall behind the seats.
  const [front, back]: [number, number][] = [[-14.5, 17.4], [-43, 14.6]]
  const [w0, w1] = [z(WING.to), z(WING.from)]
  for (const [a, b] of [[-half, w0], [w1, half]]) {
    louvres(k, a, b, front, back)
    k.quad([front[0], front[1] - 0.7, a], [front[0], front[1] - 0.7, b], [back[0], back[1] - 0.7, b], [back[0], back[1] - 0.7, a], '#5a5d61')
    k.quad([front[0], front[1] - 0.9, a], [front[0], front[1] - 0.9, b], [front[0] - 0.5, front[1] + 0.3, b], [front[0] - 0.5, front[1] + 0.3, a], '#dfe2e2')
    k.quad([back[0], back[1] - 0.9, a], [back[0], back[1] - 0.9, b], [back[0], back[1] + 0.2, b], [back[0], back[1] + 0.2, a], '#dfe2e2')
  }
  for (const s of [-half, half]) k.quad([front[0], front[1] - 0.9, s], [back[0], back[1] - 0.9, s], [back[0], back[1] + 0.5, s], [front[0], front[1] + 0.5, s], '#dfe2e2')
  // Light trusses under the roof, and a lengthwise tube that ties them together.
  const trusses = Math.round((half * 2) / 6)
  for (let i = 0; i <= trusses; i++) {
    const t = -half + 0.6 + ((half * 2 - 1.2) * i) / trusses
    k.beam([-15.5, 16.4, t], [-41, 13.7, t], 0.22, '#9ea3a8')
    k.beam([-15.5, 16.4, t], [-28, 14.2, t], 0.14, '#9ea3a8')
    k.beam([-28, 14.2, t], [-41, 13.7, t], 0.14, '#9ea3a8')
  }
  k.beam([-28, 14.2, -half], [-28, 14.2, half], 0.24, '#9ea3a8')
  // Seats begin just above the grass. Ways in come out half way up, between concrete cheeks, and stairs climb the ends.
  const ways = Math.round((half * 2) / 34)
  for (let i = 0; i < ways; i++) {
    const t = -half + 17 + (half * 2 * i) / ways
    const y = site.level(...((([x, , w]) => [x, w])(k.at([-30, 0, t])) as [number, number])) - k.at([0, 0, 0])[1]
    k.box(-31.2, y + 4.4, t, 3.4, 3, 3.4, '#8f9294', 'concrete')
    k.box(-29.46, y + 5.2, t, 0.1, 2, 2.4, '#1d2023')
  }
  for (const s of [-half - 1.6, half + 1.6]) {
    k.box(-38, 0, s, 5, 14.4, 2.6, '#565c61', 'glass')
    for (let y = 2.6; y < 14; y += 2.6) k.box(-38, y, s, 5.3, 0.25, 2.9, '#c9ced2')
  }
  const ribs = Math.round((half * 2) / 9)
  for (let i = 0; i <= ribs; i++) {
    const t = -half + 1 + ((half * 2 - 2) * i) / ribs
    k.beam([-40.4, 11, t], [-33, 15.1, t], 0.32, '#2b2e32')
    k.beam([-40.4, 12, t], [back[0] + 1, 14, t], 0.32, '#2b2e32')
    // Leaning slabs of concrete at the back, with a way in between every few.
    if (i % 3 !== 1) k.prism(rect(-42.4, t, 3.4, 7.4), 0, 11.6, '#b0aba0', 'concrete', '#b0aba0', rect(-40.8, t, 0.9, 7.4))
    else k.box(-41.4, 8.6, t, 1.2, 2.2, 7, NAVY)
  }

  // The wing: its section leans out over the back, with the roof falling towards the road.
  const wide = 5
  const section: [number, number][] = [[-12.5, 18.4], [-44, 26.5], [-56, 18.6], [-49, 12.8], [-31, 15.4], [-13.5, 15.6]]
  const [skin, glass] = ['#c9ced2', '#3f5766']
  louvres(k, w0 - wide, w1 + wide, section[0], section[1], 0.14, 2.5)
  louvres(k, w0 - wide, w1 + wide, section[1], section[2], 0.2, 2.6)
  const face = (i: number, color: string, layer: 'plain' | 'glass' = 'plain') => {
    const [a, b] = [section[i], section[(i + 1) % section.length]]
    k.quad([a[0], a[1], w0 - wide], [a[0], a[1], w1 + wide], [b[0], b[1], w1 + wide], [b[0], b[1], w0 - wide], color, layer)
  }
  face(2, '#6b7075')
  face(3, '#6b7075')
  face(4, '#7d8388')
  face(5, glass)
  for (const [s, turn] of [[w0 - wide, -1], [w1 + wide, 1]] as const) {
    const p = ([x, y]: [number, number], out = 0): P3 => [x, y, s + turn * out]
    k.quad(p(section[0]), p(section[1]), p(section[2]), p(section[3]), skin)
    k.quad(p(section[0]), p(section[3]), p(section[4]), p(section[5]), skin)
    // A slanted window, and the name of the place.
    k.quad(p([-37, 17.2], 0.06), p([-26, 17.6], 0.06), p([-22, 18.8], 0.06), p([-37, 20], 0.06), glass)
    write(site, 'SPIELBERG', 2.1, '#22262b', (u, v) => k.at(p([-38 + u * turn, 20.6 + v], 0.08)))
  }
  // The glazed house below it, behind black slats, and the lower floors by the steps.
  k.box(-47, 0, (w0 + w1) / 2, 8, 13.4, w1 - w0 - 8, '#54707c', 'glass')
  for (let y = 1; y < 8; y += 1.1) k.box(-52.5, y, (w0 + w1) / 2, 0.5, 0.45, w1 - w0 + 4, '#1f2226')
  k.box(-52, 0, (w0 + w1) / 2, 3, 1, w1 - w0 + 6, '#8d8b85')
  k.box(-48, 8.4, (w0 + w1) / 2, 11, 0.4, w1 - w0 + 4, '#9b9d9e')
  const [a, b] = [at(site.course, MAIN.from, -29), at(site.course, MAIN.to, -29)]
  const [c, d] = [at(site.course, WING.from, -34), at(site.course, WING.to, -34)]
  return [
    { a: new THREE.Vector2(a.x, a.z), b: new THREE.Vector2(b.x, b.z), wide: 30, low: a.y + 13, high: a.y + 18.5 },
    { a: new THREE.Vector2(c.x, c.z), b: new THREE.Vector2(d.x, d.z), wide: 46, low: c.y + 12.5, high: c.y + 27 },
  ]
}

/** The grey roof over the curved stand at the fourth corner. */
function curveRoof(site: Site): Span[] {
  const run = front(CURVE, 27, L)
  const spans: Span[] = []
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  const y = run.reduce((sum, s) => sum + site.level(s.near.x, s.near.y), 0) / run.length
  const p = (i: number, f: number, up: number): P3 => {
    const { near, far } = run[i]
    return [near.x + (far.x - near.x) * f, y + up, near.y + (far.y - near.y) * f]
  }
  for (let i = 0; i + 1 < run.length; i++) {
    k.quad(p(i, 0.04, 17.4), p(i + 1, 0.04, 17.4), p(i + 1, 1.04, 15), p(i, 1.04, 15), i % 2 ? '#6b7178' : '#747a80')
    k.quad(p(i, 0.04, 16.8), p(i + 1, 0.04, 16.8), p(i + 1, 1.04, 14.4), p(i, 1.04, 14.4), '#6d7176')
    k.quad(p(i, 0.04, 16.8), p(i + 1, 0.04, 16.8), p(i + 1, 0.04, 17.4), p(i, 0.04, 17.4), '#dfe2e2')
    k.beam(p(i, 0.98, 0), p(i, 0.98, 14.6), 0.4, '#50565b')
    k.beam(p(i, 0.98, 11), p(i, 0.6, 15.6), 0.25, '#50565b')
  }
  for (const i of [0, 7, 14].filter((j) => j + 7 < run.length + 6)) {
    const [a, b] = [run[Math.min(i, run.length - 1)], run[Math.min(i + 7, run.length - 1)]]
    spans.push({ a: a.near.clone().lerp(a.far, 0.5), b: b.near.clone().lerp(b.far, 0.5), wide: 28, low: y + 14, high: y + 18 })
  }
  return spans
}

/** The bull of rusted steel that leaps through an arch, 18 metres high. Its frame looks the way it runs. */
const BULL = { x: -294, z: -222, turn: 200 }
/** It stands on a low mound of its own. */
const dunes = (x: number, z: number) => 4.5 * (1 - THREE.MathUtils.smoothstep(Math.hypot(x - BULL.x, z - BULL.z), 14, 38))
function bull(k: Kit) {
  const [steel, foot, gold] = ['#8b8d89', '#97705a', '#d9a92c']
  const n = 20
  const arch = (i: number): P3 => {
    const t = (i / n) * 2 - 1
    // Steep sides and a tight crown.
    return [t * 12.6 * (1 - 0.1 * (1 - t * t)), 17 * (1 - Math.abs(t) ** 2.35), 0.8 * (1 - t * t)]
  }
  for (let i = 0; i < n; i++) {
    const low = Math.min(i, n - 1 - i)
    k.beam(arch(i), arch(i + 1), 1.9 - Math.min(low, 7) * 0.05, low < 1 ? foot : low % 2 ? steel : '#7d7f7c')
  }
  // Rings of plates along the back, from the tail to the neck: how far forward, height, half width and half height.
  const rust = ['#6b3425', '#54261a', '#7b4030', '#47201a']
  const loft = (rings: readonly (readonly [z: number, y: number, w: number, h: number])[], seed: number) => {
    const m = 12
    const p = (r: number, j: number): P3 => {
      const [z, y, w, h] = rings[r]
      const a = (j / m) * Math.PI * 2
      return [Math.cos(a) * w, y + Math.sin(a) * h, z]
    }
    for (let r = 0; r + 1 < rings.length; r++) for (let j = 0; j < m; j++) {
      // The plates are cut full of holes, which show as darker marks.
      const tone = rust[(r * 5 + j * 3 + seed + ((r * j) % 3)) % 4]
      k.triangle(p(r, j), p(r, j + 1), p(r + 1, j), tone)
      k.triangle(p(r, j + 1), p(r + 1, j + 1), p(r + 1, j), rust[(r * 3 + j * 7 + seed) % 4])
    }
  }
  loft([[-8.1, 7.4, 0.3, 0.6], [-7.6, 7.4, 1.5, 1.8], [-6.2, 7.4, 2.2, 2.4], [-4.4, 7.6, 2.3, 2.3], [-2.4, 8, 2.2, 2.3], [-0.6, 8.7, 2.5, 3], [1.4, 9, 2.7, 3.2], [3, 9.1, 2.2, 2.7], [4.3, 8.9, 1.6, 2], [5.4, 8.6, 1.2, 1.4], [6, 8.5, 0.5, 0.7]], 0)
  loft([[5.9, 8.9, 0.6, 0.4], [5.8, 8, 1.1, 1], [5, 7, 1, 1], [4.2, 6.2, 0.7, 0.7], [3.8, 5.9, 0.3, 0.3]], 3)
  for (const s of [-1, 1]) {
    k.path([[s * 0.9, 8.9, 5.8], [s * 1.9, 8.8, 6.3], [s * 2.1, 8.4, 7.2], [s * 1.7, 8.1, 8.2]], 0.42, gold)
    k.beam([s * 1, 8.8, 5.2], [s * 2, 8.5, 5], 0.5, rust[0])
    // Forelegs tucked under, hind legs still on the ground.
    k.path([[s * 1.5, 7.6, 2], [s * 1.7, 5.6, 2.6], [s * 1.6, 5.2, 0.4], [s * 1.6, 5.3, -1.3]], 1, rust[1])
    const back = s > 0 ? 0 : -2.2
    k.beam([s * 1.3, 6.8, -5.4 + back * 0.4], [s * 1.6, 3.6, -4.2 + back], 2.1, rust[0])
    k.beam([s * 1.6, 3.9, -4.2 + back], [s * 1.6, 2, -5.1 + back * 1.3], 1.2, rust[3])
    k.beam([s * 1.6, 2.2, -5.1 + back * 1.3], [s * 1.6, -0.4, -3.9 + back * 1.7], 1, rust[1])
  }
  k.path([[0, 8.4, -8], [0.2, 6.4, -8.8], [0.3, 3.8, -7.9]], 0.5, rust[1])
}

/** The guest house above the straight after the third corner: white, three floors, with balconies and a dark hipped roof. */
function manor(site: Site, b: Block) {
  const { k, w, d } = plot(site, b)
  k.box(0, 0, 0, w, 9, d, '#ecebe4', 'house')
  for (const y of [3, 6]) k.box(0, y, 0, w + 2, 0.9, d + 2, '#5d4030')
  k.roof(0, 9, 0, w + 2.4, 6.2, d + 2.4, '#4a4744', w * 0.28)
  return true
}

function house(site: Site, b: Block): boolean {
  const { x, y: z } = b.box.getCenter(new THREE.Vector2())
  const near = (u: number, v: number, r = 26) => Math.hypot(x - u, z - v) < r
  if (near(-188, -590)) return manor(site, b)
  if (near(-295, -624, 34)) return gabled(site, b, '#8b6a4e', '#6b4a38', 5, 5)
  if (near(-161, 313, 40)) return gabled(site, b, '#d8cdb8', '#6e6058', 6, 5.5)
  if (near(-118, 352, 34)) return gabled(site, b, '#e6dcc8', '#b0583a', 5, 4)
  if (near(-245, 360, 40)) return gabled(site, b, '#e4ddcf', '#9c3f30', 5, 4)
  // A plain hall by the motocross course.
  if (near(-438, -728, 40)) return gabled(site, b, '#cfd2d1', '#8b5a48', 6, 3)
  // The long low house across the old infield, and the halls of the driving centre.
  if (x > 180 && x < 340 && z > -130 && z < 0) return shed(site, b, '#8f9396', '#6d7276', 4.6, 'office')
  if (x < -180 && x > -330 && z > 50 && z < 160) return shed(site, b, '#dfe1e0', '#eeefec', 6, 'suite')
  if (z > 160) return gabled(site, b, '#e2dccf', '#7b5143', 4.4, 3)
  return shed(site, b, '#c9cbca', '#a5a8aa', Math.min(b.h, 6), 'shed')
}

/** The chapel among the farms, white with a small tower. */
function chapel(site: Site) {
  const k = kitAt(site, -203, -697, 0.1, 0.99)
  k.box(0, 0, 0, 20, 7, 9, '#efede6', 'house')
  k.roof(0, 7, 0, 21, 5.5, 10.4, '#5a5450')
  k.box(-12, 0, 0, 5, 13, 5, '#efede6')
  k.prism(rect(-12, 0, 5.6, 5.6), 13, 6.5, '#4c4a48', 'plain', '#4c4a48', rect(-12, 0, 0.2, 0.2))
}

/** How high the mountains stand at a compass bearing: highest to the south and the north. */
const alps = (bearing: number) => Math.max(0.55, ...([[345, 130, 0.8], [225, 100, 0.85], [168, 80, 1], [135, 100, 0.85]] as const).map(([peak, wide, high]) => high * (1 - ((Math.abs(((bearing - peak + 540) % 360) - 180)) / wide) ** 2)))

/** Fields on the valley floor: middle, width and depth in metres, colour. They all lie along the railway, `LIE` radians round. */
const LIE = -0.86
const FIELDS: readonly (readonly [x: number, z: number, wide: number, deep: number, color: string])[] = [
  [470, 340, 330, 190, '#557e33'], [1120, 400, 300, 230, '#658b3b'], [150, 880, 340, 210, '#718f40'], [640, 850, 280, 190, '#4f7631'], [1170, 800, 300, 210, '#7a9546'], [900, 1010, 260, 170, '#567d34'],
  [-242, 784, 250, 160, '#527932'], [1580, 760, 300, 210, '#5b8237'], [600, 1270, 360, 240, '#6e903f'], [-130, 1190, 320, 220, '#537b33'], [1620, 1130, 340, 240, '#698d3d'], [-560, 760, 240, 170, '#62883a'],
  [1150, 1500, 480, 280, '#63893b'], [300, 1720, 460, 280, '#58803a'], [1950, 1300, 420, 280, '#719042'], [-420, 1560, 380, 240, '#678b3d'],
]
/** From the middle of a field to a place `u` along it and `v` across. */
const inField = (x: number, z: number, u: number, v: number): Pair => [x + u * Math.cos(LIE) - v * Math.sin(LIE), z + u * Math.sin(LIE) + v * Math.cos(LIE)]
/** No field is a true rectangle: each of its corners lies a few metres off, along it and across. */
const CORNERS = FIELDS.map(([x, z]) => {
  const next = random(Math.abs(x * 7 + z))
  return Array.from({ length: 8 }, () => (next() < 0.5 ? -1 : 1) * (6 + next() * 19))
})
/** A place in a field, from 0 to 1 along it and across. */
const spotIn = (field: number, u: number, v: number): Pair => {
  const [[x, z, w, d], c] = [FIELDS[field], CORNERS[field]]
  const mix = (i: number) => (c[i] * (1 - u) + c[i + 2] * u) * (1 - v) + (c[i + 4] * (1 - u) + c[i + 6] * u) * v
  return inField(x, z, (u - 0.5) * w + mix(0), (v - 0.5) * d + mix(1))
}
/** Whether a place is in a field, or closer to one than `edge` metres. */
const onField = (x: number, z: number, edge = 0) => FIELDS.some(([, , w, d], i) => {
  const [e, g] = [edge / w, edge / d]
  const around = [spotIn(i, -e, -g), spotIn(i, 1 + e, -g), spotIn(i, 1 + e, 1 + g), spotIn(i, -e, 1 + g)]
  return around.every(([ax, az], k) => {
    const [bx, bz] = around[(k + 1) % 4]
    return (bx - ax) * (z - az) - (bz - az) * (x - ax) > 0
  })
})
/** What grows beside the grass: hay, ripe corn, bare earth and a darker green. */
const CROPS = ['#7d9a48', '#a8a25c', '#b79a62', '#4e6e34', '#5f7f3a'] as const
/** Hedgerows with trees in them along the far side and one end of every field. */
const HEDGES: Line[] = FIELDS.map((_, i) => [13, 0.5, 'broadleaf', ...spotIn(i, -0.02, 0), ...spotIn(i, -0.02, 1.03), ...spotIn(i, 1, 1.03)])
/** Long white halls at the edges of the fields. */
const HALLS: readonly Pair[] = [[330, 700], [420, 760], [780, 560], [850, 500], [900, 790], [980, 720], [1380, 620], [1340, 1000], [380, 1120], [400, 1040]]

/** The valley below: fields between hedges, villages with brown roofs, long halls, rows of parked cars. */
function valley(site: Site) {
  const next = random(97)
  for (const [f, [, , w, d, color]] of FIELDS.entries()) {
    // In strips, as it is mown, each following the land.
    const [n, m] = [Math.round(w / 22), Math.round(d / 22)]
    // Some of its strips belong to somebody else, who grows something different.
    const [from, crop] = [Math.round(n * (0.3 + next() * 0.45)), CROPS[f % CROPS.length]]
    for (let i = 0; i < n; i++) {
      const c = new THREE.Color(i < from ? color : crop).multiplyScalar(site.bright * (i % 2 ? 1 : 0.93))
      for (let j = 0; j < m; j++) {
        const middle = spotIn(f, (i + 0.5) / n, (j + 0.5) / m)
        if (!site.free(...middle)) continue
        const p = ([[i, j + 1], [i + 1, j + 1], [i + 1, j], [i, j]] as const).map(([a, b]): P3 => {
          const [x, z] = spotIn(f, a / n, b / m)
          return [x, site.level(x, z) + 0.55, z]
        })
        site.out.quad(p[0], p[1], p[2], p[3], c)
      }
    }
  }
  for (const [x, z] of HALLS) {
    const k = kitAt(site, x, z, Math.sin(LIE), -Math.cos(LIE))
    k.box(0, -1, 0, 56 + next() * 10, 10, 20, '#e2e4e4', 'shed')
    k.roof(0, 9, 0, 67, 3.6, 21.6, '#e2e4e4')
  }
  const empty = villages({ ...site, free: (x, z) => site.free(x, z) && !onField(x, z, 26) && !HALLS.some(([u, v]) => Math.hypot(u - x, v - z) < 44) }, [[820, 640, 300, 6], [1500, 420, 280, 5], [380, 980, 300, 5], [1240, 1180, 340, 6], [-420, 860, 280, 5], [-960, 560, 260, 4], [0, 1500, 360, 5], [900, 1750, 380, 5], [1900, 900, 380, 5], [-700, 1450, 320, 3]], next,
    ['#efe9da', '#e6dcc4', '#f1f0ea', '#e2d3b0', '#d9dcd8'], ['#8a4632', '#7a4334', '#9a5038', '#6e4a40', '#5d5654'])
  // Works and warehouses lie together by the railway.
  for (const [cx, cz, turn, rows, count] of [[1330, 690, 0.35, 4, 7], [2050, 420, 0.35, 3, 6], [560, 1330, -0.2, 3, 5], [-150, 1130, 0.5, 2, 4]] as const) for (let j = 0; j < rows; j++) for (let i = 0; i < count; i++) {
    const [u, v] = [(i - count / 2) * 82, (j - rows / 2) * 62]
    const [x, z] = [cx + u * Math.cos(turn) - v * Math.sin(turn), cz + u * Math.sin(turn) + v * Math.cos(turn)]
    if (next() < 0.14 || !empty(x, z, 140)) continue
    const k = kitAt(site, x, z, -Math.sin(turn), Math.cos(turn))
    k.box(0, -1, 0, 40 + next() * 32, 8 + next() * 5, 24 + next() * 20, ['#eceded', '#a9b0b5', '#c9cdd0', '#7f93a5', '#dfe2e2'][Math.floor(next() * 5)], 'shed')
  }
  // Cars stand in rows on the fields behind the main stand and by the first corner.
  const paint = ['#d9dcde', '#2a2d31', '#8b9095', '#2f4a78', '#a3322c', '#f1f2f2', '#50565c']
  for (const [x0, z0, rows, count, turn] of [[44, 206, 9, 30, 0.1], [-420, 330, 8, 26, 0.25]] as const) for (let j = 0; j < rows; j++) for (let i = 0; i < count; i++) {
    if (next() < 0.12) continue
    const [u, v] = [i * 3.1, j * 9.5]
    const [x, z] = [x0 + u * Math.cos(turn) - v * Math.sin(turn), z0 + u * Math.sin(turn) + v * Math.cos(turn)]
    if (!site.free(x, z) || site.course.survey(x, z).away < 60) continue
    const k = kitAt(site, x, z, -Math.sin(turn), Math.cos(turn))
    k.box(0, 0.25, 0, 1.8, 0.8, 4.4, paint[Math.floor(next() * 7)])
    k.box(0, 1.05, 0.2, 1.6, 0.5, 2.3, '#25292d')
  }
}

function build(site: Site): Span[] {
  const { course } = site
  const spans = [...mainStand(site), ...curveRoof(site)]
  lay(site, RIBBONS)
  const a = THREE.MathUtils.degToRad(BULL.turn)
  const foot = site.level(BULL.x, BULL.z)
  const k = kitAt(site, BULL.x, BULL.z, Math.sin(a), -Math.cos(a), site.bright, foot)
  bull(k)
  chapel(site)
  // The car park behind the main stand fills up from the road.
  parked(site, 116, 356, 0, 78, 104, 0.42, 5)
  for (const [lap, text, color] of [[17.7, 'BARNAQUAY', '#17191d'], [25.4, 'HALVERIC', '#17191d'], [35.3, 'TORMELUND', '#17191d'], [48.1, 'CHRONAVEL', '#17191d'], [57.1, 'PELLUNE', '#17191d'], [80.1, 'MERIDAXA', '#17191d']] as const) spans.push(gantry(site, lap, text, color))
  const p = at(course, 10.75, -20)
  groundName(site, 'TORMELUND', p.x, p.z, 7, 62, '#f2f3f4')

  // Screens: on lorries inside the climb and by the sixth corner, and on a scaffold above the grass.
  for (const [lap, off, to, side] of [[15.2, 46, 16, -40], [27.5, 60, 27, -60], [63.2, 62, 20, 0]] as const) {
    const [s, q] = [at(course, lap, off), at(course, to, side)]
    const long = Math.hypot(q.x - s.x, q.z - s.z)
    screenTruck(kitAt(site, s.x, s.z, (q.x - s.x) / long, (q.z - s.z) / long))
  }
  // White tents by the bull and behind the stands of the climb.
  for (let i = 0; i < 4; i++) marquee(kitAt(site, -346 + i * 11, -262 + i * 3, 0.3, 0.95), 10, 7)
  for (const [x, z] of [[-552, 40], [-560, 26], [-500, 120], [-488, 140], [-452, 186], [-640, -150]]) if (site.free(x, z)) marquee(kitAt(site, x, z, 0.86, 0.5), 9, 7)
  const along = (line: Pair[], back: number, side: -1 | 1) => front(line, back, side, 24).map((s): Pair => [s.far.x, s.far.y])
  flags(site, [...along(CLIMB[0], 28.5, L), ...along(CLIMB[1], 28.5, L)], 13, 7, ['#c9202a', '#f0f0ec', '#ec7a1c', '#1d2550'])
  flags(site, along(CORNER, 18, L), 9, 8, ['#1d9a63', '#c9202a', '#f0f0ec'])
  flags(site, [...along(LAST[0], 23, L), ...along(LAST[1], 23, L)], 10, 7, ['#c9202a', '#f0f0ec', '#1d2550'])

  // The grass hill fills from the fence upwards, and once more along its crest: families and friends in small groups.
  const next = random(67)
  const onPath = (x: number, z: number) => PATHS.some((p) => p.some((_, i) => {
    if (i % 2 || i < 2) return false
    const [ax, az, bx, bz] = p.slice(i - 2, i + 2)
    const f = THREE.MathUtils.clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1)
    return Math.hypot(x - ax - (bx - ax) * f, z - az - (bz - az) * f) < 5.5
  }))
  const HILL: Hill[] = [[22.4, 26, L, 24, 50, 0.5], [26, 29.6, L, 22, 58, 0.75], [34.4, 41, L, 18, 46, 1], [41, 48.4, L, 18, 42, 0.9], [51.9, 54.4, L, 39, 54, 0.55], [54.4, 56, L, 56, 68, 0.45], [80.5, 85.5, L, 18, 30, 0.3]]
  const free = (x: number, z: number) => !onPath(x, z)
  const scatter = (count: number, apart: number) => {
    const list: Spot[] = []
    for (const [from, to, , near, far, full] of HILL) for (let i = 0; i < count * (to - from) * full; i++) {
      const { x, z, dx, dz } = at(course, from + (to - from) * next(), -(near + (far - near) * next()))
      if (course.survey(x, z).away > near - 3 && site.free(x, z) && !site.gravel?.(x, z) && free(x, z) && !list.some((s) => Math.hypot(s.x - x, s.z - z) < apart)) list.push({ x, z, fx: -dz, fz: dx })
    }
    return list
  }
  // Orange first: half of the crowd wears it anyway.
  const shirts = ['#ff6a13', '#ff7a1a', '#f0640f', '#ff8a2a', '#20242c', '#2a3350', '#f1efe9', '#f1efe9', '#b3262b', '#3f6fa8', '#7f858c', '#1f2126', '#e3c23a']
  hillside(site, HILL, 71, shirts.slice(4), free)
  picnic(site, scatter(9, 4), 72, shirts)
  shades(site, scatter(7, 6), 73, ['#f2f0ea', '#c9202a', '#ec7a1c', '#1d2550', '#e8b423', '#c9202a', '#ec7a1c'])
  // Austrian flags on tall poles: behind the top stand, along the ridge that follows, and by the bull.
  const ridge: Pair[] = [...front(TOP, 40, L, 12).map((s): Pair => [s.far.x, s.far.y]), ...Array.from({ length: 14 }, (_, i): Pair => [-730 + i * 23, -652 + 9 * Math.sin(i * 1.7) + i * 1.2]), ...Array.from({ length: 6 }, (_, i): Pair => [-338 + i * 9, -238 + i * 4])]
  for (const [x, z] of ridge) {
    const pole = kitAt(site, x, z, 0.5, 0.87)
    pole.box(0, 0, 0, 0.16, 12, 0.16, '#e4e5e4')
    FLAG.forEach((c, i) => pole.quad([0, 10.6 - i * 1.2, 0], [3.6, 10.4 - i * 1.2, 0.5], [3.6, 11.6 - i * 1.2, 0.5], [0, 11.8 - i * 1.2, 0], c))
  }
  // White tents with pointed tops on the same ridge, joined in twos to fives and never in line.
  for (const [cx, cz, turn, count, size] of [[-700, -640, 0.25, 3, 5], [-640, -632, -0.35, 5, 5], [-596, -648, 0.1, 2, 7], [-552, -626, 0.5, 4, 5], [-520, -642, -0.15, 3, 6], [-478, -628, 0.3, 5, 5], [-436, -646, -0.4, 2, 8], [-404, -630, 0.15, 3, 5]] as const) for (let i = 0; i < count; i++) {
    const [u, v] = [(i % 3) * (size + 0.3), Math.floor(i / 3) * (size + 0.3)]
    const [x, z] = [cx + u * Math.cos(turn) + v * Math.sin(turn), cz + u * Math.sin(turn) - v * Math.cos(turn)]
    if (site.free(x, z)) marquee(kitAt(site, x, z, -Math.sin(turn), Math.cos(turn)), size, size)
  }
  valley(site)
  return spans
}

const solids = (course: Course): Block[] => {
  const [fx, fz] = [Math.sin(THREE.MathUtils.degToRad(BULL.turn)), -Math.cos(THREE.MathUtils.degToRad(BULL.turn))]
  const box = (x: number, z: number, w: number, d: number) => rect(0, 0, w, d).map(([u, v]) => new THREE.Vector2(x + fz * u + fx * v, z - fx * u + fz * v))
  const wing = [[WING.from, -43], [WING.to, -43], [WING.to, -54], [WING.from, -54]].map(([lap, off]) => at(course, lap, off)).map((p) => new THREE.Vector2(p.x, p.z))
  return [block(course, box(BULL.x, BULL.z, 26, 18), 18), block(course, wing, 26)]
}

/** Spruce woods on the slopes to the north, as wide as the surroundings. */
const WOODS = 'fef0efc7fffffff fef9ffe3fffffff 8ff53ef9ffdffff ff8c3ffcffe3f7f ffccfffc3f83e6f 3fffffff3f17fff dfffffff065ffff fffdff7f82ffe4f fff1e19fc3fff3f 7fffe009e3fffff 3fff701fa0fffff fff3ffff70ffffd 3fe3fffff8f7fef 3ff3fffff87fcff 9ffbfef3fe3f9ff ffffbdfff81f1ff fffffefffe079ff ff7fffffbe03fff fffffffff803dff fdfffffff8419ff fb0bfffff1c3f3d fb0bffdff0c7f07 fb07ffff80c3f01 df23ffe18040d00 ff01cc008000600 ff8000000200600 7fc000000620000 3fe107002e30000 bfe787806c0c000 1f871380460e000 0f2789c0460e000 142681c0071e000 e366c0e00723000 5207c0001f33804'.split(' ')

function trees(course: Course): Planted[] {
  const list = [...woods(course, WOODS, -3199, -3169, 6, [['conifer', 0.86], ['broadleaf', 0.14]], 91), ...planting(course, [
    // A row between the public road and the fields, hedges by the farms, and the edge of the wood along the climb.
    [9, 0.55, 'broadleaf', -960, -90, -915, 20, -850, 100, -770, 176, -690, 230], [10, 0.5, 'broadleaf', -560, 300, -470, 316, -400, 318], [11, 0.5, 'broadleaf', -240, 296, -180, 300],
    [8, 0.6, 'broadleaf', -652, -140, -600, -60, -560, 10, -520, 76, -470, 150], [9, 0.6, 'broadleaf', -700, -330, -668, -260, -650, -200],
    [7, 0.7, 'conifer', 96, -590, 128, -540, 136, -470, 130, -410], [9, 0.5, 'broadleaf', 20, 214, 90, 196, 150, 178],
    [12, 0.7, 'broadleaf', 400, 420, 760, 380, 1200, 300], [11, 0.8, 'broadleaf', 60, 470, 300, 520, 640, 460], [11, 0.8, 'broadleaf', -700, 480, -300, 560, 60, 640, 200, 620], [13, 0.9, 'broadleaf', -900, 900, -300, 1080, 300, 1240, 900, 1420], [13, 0.9, 'broadleaf', 560, 540, 700, 860, 760, 1300], [12, 0.8, 'broadleaf', 1100, 200, 1160, 620, 1080, 960], [13, 0.7, 'broadleaf', 600, 980, 1000, 960, 1500, 760], ...HEDGES,
  ], [
    // Single trees and copses in the meadows, round the farms and by the driving centre.
    [-450, 300, 40, 10, 0.6, 'broadleaf'], [-210, -660, 60, 16, 0.5, 'broadleaf'], [-300, -590, 40, 6, 0.5, 'broadleaf'], [-60, -610, 60, 22, 0.42, 'broadleaf'], [-120, -640, 50, 14, 0.4, 'broadleaf'], [-216, 62, 22, 12, 0.5, 'broadleaf'],
    [-300, -248, 9, 5, 0.5, 'conifer'], [-520, -400, 14, 2, 0.6, 'broadleaf'], [-585, 90, 60, 44, 0.65, 'broadleaf'], [180, -140, 60, 30, 0.55, 'broadleaf'], [-20, 240, 26, 12, 0.6, 'broadleaf'],
    [820, 640, 300, 60, 0.7, 'broadleaf'], [1500, 420, 280, 40, 0.8, 'broadleaf'], [380, 980, 300, 50, 0.7, 'broadleaf'], [1240, 1180, 340, 50, 0.9, 'broadleaf'], [-420, 860, 280, 40, 0.8, 'broadleaf'],
    // Spruce on the rise behind the last two corners.
    [760, -160, 150, 90, 0.9, 'conifer'], [700, 60, 120, 50, 0.9, 'conifer'], [820, -420, 160, 80, 0.9, 'conifer'],
  ], 37, 20)]
  return list.filter(([x, z]) => !onField(x, z, 1))
}

/**
 * The floors over the garages: long bands of dark glass behind a rail, each under a flat pale roof that
 * reaches out over the lane, and a third floor on them towards the first corner.
 */
function pits({ layout, shell, glass, rail, sweep }: PitTools) {
  const { front: face, back, from, to } = layout
  const long = to - from
  const [white, dark, steel] = ['#dfe2e2', '#36434d', '#b9bfc6']
  const spot = (u: number, out: number, up: number) => frameAt(layout, u, out, up)
  const eave = face - 1.9
  const deck = FLOOR + 1.5
  const top = deck + 4.1
  sweep(shell, layout, from, to, [
    [[eave, FLOOR - 0.05], [face, FLOOR - 0.05], '#8d9093'],
    [[eave - 0.7, deck], [eave, FLOOR - 0.05], steel],
    [[face + 2.4, deck], [eave - 0.7, deck], '#8b8d8c'],
    [[back, -1.5], [back, 1], '#8f959b'],
  ], 6)
  sweep(rail, layout, from, to, [[[eave - 1.1, deck + 1.15], [eave - 0.7, deck], '#a9c9c4']], 6)
  sweep(shell, layout, from, to, [[[eave - 1.12, deck + 1.2], [eave - 1.12, deck + 1.12], '#e6e8e8']], 9)
  // Garages stand between pale piers.
  for (const plot of layout.plots) shell.in(spot(plot.at - plot.width / 2, face - 0.25, 0)).box([0, FLOOR / 2, 0], [0.7, FLOOR, 0.6], '#b8b2a6')
  /** A flat roof from one place along the lane to another, closed all round. */
  const plate = (a: number, b: number, up: number, out: number, deep: number) => sweep(shell, layout, a, b, [
    [[out, up], [deep, up], '#8d9093'], [[out, up + 0.45], [out, up], white], [[deep, up + 0.45], [out, up + 0.45], '#8a8f93'], [[deep, up], [deep, up + 0.45], white],
  ], 6)
  shell.in(new THREE.Matrix4())
  glass.in(new THREE.Matrix4())
  const p = (u: number, out: number, up: number): P3 => {
    const q = layout.at(u, out)
    return [q.x, q.y + up, q.z]
  }
  const wall = (kit: typeof shell, u: number, [o0, o1, y0, y1]: readonly [number, number, number, number], color: string) => {
    const four: [P3, P3, P3, P3] = [p(u, o0, y0), p(u, o1, y0), p(u, o1, y1), p(u, o0, y1)]
    kit.patch(four, color).patch([...four].reverse() as [P3, P3, P3, P3], color)
  }
  /** A floor of dark glass with thin pale posts and a line at its foot, closed on all sides or open to the garages. */
  const storey = (a: number, b: number, near: number, far: number, low: number, high: number, open = false) => {
    if (!open) sweep(glass, layout, a, b, [[[near, high], [near, low], dark]], 6)
    if (!open) sweep(shell, layout, a, b, [[[near - 0.06, low + 0.3], [near - 0.06, low], steel]], 6)
    sweep(glass, layout, a, b, [[[far, low], [far, high], dark]], 6)
    sweep(shell, layout, a, b, [[[far + 0.06, low], [far + 0.06, low + 0.3], steel]], 6)
    for (let u = a; u <= b + 0.1; u += 5) for (const out of open ? [far + 0.1] : [near - 0.1, far + 0.1]) shell.in(spot(u, out, low)).box([0, (high - low) / 2, 0], [0.12, high - low, 0.16], '#8b9095')
    shell.in(new THREE.Matrix4())
    glass.in(new THREE.Matrix4())
    for (const [u, away] of [[a, -1], [b, 1]] as const) {
      wall(glass, u, [near, far, low, high], dark)
      wall(shell, u + away * 0.06, [near, far, low, low + 0.3], steel)
      for (let o = near; o <= far; o += 3.6) wall(shell, u + away * 0.06, [o - 0.07, o + 0.07, low, high], '#8b9095')
    }
  }
  // Behind and at the ends the ground floor is glass as well. Above it one long floor, and a third set back towards the first corner.
  storey(from, to, face + 1.6, back, 0.9, deck, true)
  storey(from, to, face + 2.4, back - 0.1, deck, top)
  plate(from - 1.4, to + 1.4, top, eave - 1.6, back + 0.6)
  const [a, low, high] = [from + long * 0.6, top + 0.45, top + 4.2]
  storey(a, to - 4, face + 3.4, back - 2, low, high)
  sweep(rail, layout, a, to, [[[eave - 1.4, low + 1.1], [eave - 1.4, low], '#a9c9c4']], 6)
  plate(a - 1.4, to - 2.6, high, eave + 0.4, back - 1.2)
  // A red board on the glass, and a silver band that closes the roof above it.
  sweep(shell, layout, from + long * 0.18, from + long * 0.3, [[[face + 2.2, top - 0.5], [face + 2.2, deck + 1.9], RED]], 6)
}

/** Dark spruce close by, then blue ridges one behind the other. */
const RANGES: Range[] = [[2700, 40, 430, '#2b4630', '#83a055', 0.64], [3500, 170, 880, '#2e5258', '#7c9b70', 0.58], [4200, 330, 1380, '#426f92', '#7396a0', 0.14]]

export const SPIELBERG: Own = {
  mountains: { list: RANGES, share: alps },
  gravel: GRAVEL, tarmac: [...TARMAC, ...bed(RIBBONS)], paint: PAINT, bare: [...PAINT.flatMap((p) => ('band' in p ? [p.band] : [])), ...bed(RIBBONS)], stands, solids, house, build, trees, dunes, board: (lap, side) => (side < 0 && lap > 9 && lap < 31 ? 7 : lap > 84 && lap < 94 ? 9 : undefined), cover: '#2b3c8f', pits }
