import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import { type Kit, type P3, rect } from '../landmark-kit'
import { FLOOR, frameAt, type PitTools } from '../pit-building'
import { random } from '../textures'
import type { Grandstand, Own, Paint, Planted, Site } from './own'
import { at, band, bed, below, beside, block, flags, frame, front, gabled, gantry, grandstand, groundName, kitAt, L, lane, lay, lit, marquee, onlookers, type Pair, patches, planting, plot, R, ranges, ribbon, ring, screenTruck, shed, woods, write, UNDER } from './parts'
import type { Tier } from './terrace'

/**
 * Spielberg as it stands. Places were measured on a satellite picture laid over the map, and heights
 * and shapes taken from photographs.
 */

const [RED, NAVY, GREEN] = ['#d4232f', '#171c4a', '#1d9e5a']
const [TAR, PALE, LOT, GRIT, MEADOW] = ['#7f7d7b', '#a19b90', '#8d877c', '#b59a70', '#7f8f3e']

const FLAG = [RED, '#f4f4f4', RED]

const PAINT: Paint[] = [
  // The meadows are mown for hay about now, some earlier than others.
  { color: MEADOW, strength: 0.4, area: [-700, -545, -440, -524, -160, -478, -60, -450, -120, -372, -260, -356, -500, -400, -560, -410] },
  { color: '#a59a55', strength: 0.55, area: [236, -88, 300, -110, 400, -100, 384, -10, 330, 38, 230, 52, 200, 6] },
  { color: '#a59a55', strength: 0.45, area: [80, -140, 180, -150, 200, -60, 150, -20, 90, -30] },
  { color: '#a9a45c', strength: 0.5, area: [390, -650, 430, -684, 640, -690, 690, -600, 480, -520, 420, -560] },
  { color: '#b7a55c', strength: 0.5, area: [-560, -640, -470, -655, -420, -610, -520, -590] },
  // Tarmac of the driving centre, with grass between its bends and two wet black discs.
  { color: TAR, area: [-218, -145, -160, -174, -93, -170, -60, -128, -60, -20, -93, 22, -193, 35, -235, 90, -302, 82, -335, 56, -318, -2, -260, -78] },
  { color: '#5f7a35', area: [-176, -140, -150, -152, -132, -134, -128, -104, -168, -96, -186, -78, -196, -96] },
  { color: '#5f7a35', area: [-108, -150, -84, -142, -78, -30, -96, -10, -112, -30, -104, -90] },
  { color: '#5f7a35', area: [-210, 10, -186, -10, -160, 4, -130, 12, -150, 30, -200, 26] },
  { color: '#2b2b2d', area: ring(-151, -48, 36) },
  { color: '#47474a', area: ring(-151, -48, 14) },
  { color: '#2b2b2d', area: ring(-301, 48, 26) },
  { color: '#3a3a3d', area: [-262, 8, -246, -36, -238, -32, -254, 14] },
  // The paddock, the yards beside it and the car parks behind the main stand.
  { color: '#8a8785', area: [-160, 74, 42, -2, 148, 24, 166, 56, -142, 154, -236, 180, -210, 112] },
  { color: LOT, area: [32, 186, 124, 172, 166, 300, 158, 416, 74, 416, 56, 326] },
  { color: TAR, area: [60, 200, 180, 150, 300, 118, 306, 132, 240, 168, 150, 196] },
  // Tarmac beyond the first corner, where the old circuit went on, and beyond the third.
  { color: '#84817c', area: [-436, 248, -318, 226, -252, 234, -402, 306, -570, 290, -611, 246, -560, 204, -502, 246] },
  { color: '#8a8681', area: [-926, -602, -834, -594, -760, -582, -814, -548, -826, -514, -834, -493, -897, -569] },
  // The motocross course.
  { color: GRIT, area: [-610, -730, -501, -764, -501, -788, -401, -788, -368, -755, -401, -714, -484, -697, -534, -655, -609, -651] },
  ...[[-590, -720, -540, -700, -580, -680, -540, -668], [-490, -760, -440, -740, -400, -764], [-520, -730, -470, -712, -430, -730]].map((p) => lane('#8d7348', 5, ...p)),
  // Service roads and paths.
  ...[
    [-422, -300, -392, -306, -326, -302, -296, -284], [-422, -300, -418, -238, -376, -138, -326, -121, -280, -146, -213, -212, -150, -238, -67, -262, 0, -304],
    [-351, -784, -293, -676, -263, -617, -255, -563, -234, -557, -150, -566, -50, -574, 42, -561, 88, -509, 92, -417, 76, -392, 72, -334, 88, -292, 134, -284, 200, -290, 342, -250, 434, -238, 467, -208, 475, -150, 492, -75, 486, 40, 440, 88],
    [-1035, -605, -943, -605, -876, -618], [-884, -630, -810, -606, -584, -584, -451, -613, -326, -630],
    [-1035, -209, -951, -109, -910, -9, -835, 83, -760, 158, -676, 217, -601, 284, -568, 350, -568, 417],
    [42, -561, -20, -600, -150, -590],
  ].map((p) => lane(PALE, 5, ...p)),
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
  ...([[8.9, 10.6], [30.8, 32.6], [49.8, 51.6], [54.3, 55.8], [69, 71], [86.6, 88.2], [91, 92.6]] as const).map(([a, b]) => ribbon(R, [GREEN], [a, 6, 7.6], [a + 0.2, 6, 9.4], [b - 0.2, 6, 9.4], [b, 6, 7.6])),
  ...([[12.5, 15, L], [23.6, 26.4, R], [35.5, 37.4, L], [47.2, 49.6, L], [54.4, 55.6, L], [60.4, 63, L], [66.4, 68.6, R], [73, 75.6, L], [83, 86, L], [95.7, 97.4, L]] as const).map(([a, b, side]) => ribbon(side, [GREEN], [a, 6, 7.6], [a + 0.2, 6, 9], [b - 0.2, 6, 9], [b, 6, 7.6])),
]

/** Gravel stops short of the new tarmac, and more of it lies along the climb. */
const TARMAC = [
  band(L, [9.6, 8, 14], [10.1, 8, 44], [10.6, 8, 52], [11.2, 8, 36], [12, 8, 20], [12.8, 8, 9]),
  band(L, [29.6, 7, 9], [30.5, 7, 20], [31.2, 7, 30], [32, 7, 27], [33, 7, 19], [35.6, 7, 9]),
  band(L, [86, 8, 10], [86.8, 8, 30], [87.6, 8, 40], [88.6, 8, 34], [89.6, 8, 26], [90.6, 8, 16], [91.4, 8, 26], [92.2, 8, 56], [92.9, 8, 54], [93.8, 8, 34], [94.8, 8, 16], [95.8, 8, 9]),
]

const GRAVEL = [band(L, [30.2, 18, 20], [30.7, 22, 38], [31.3, 30, 58], [32, 27, 54], [32.8, 19, 40], [33.8, 14, 28], [34.8, 12, 16])]

const ORANGE = ['#ff9436', '#ff9436', '#ffa24a', '#ff8628', '#ff8628', '#ffffff', '#ffffff', '#ff8a80', '#b5b3c2', '#9fa6c8']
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
  const some = { full: 0.3, packed: 0.92, folk: ['fans', 'fans', 'people'] as const, shirts: ORANGE }
  const seats = patches([NIGHT, SKYBLUE], 3, 6)
  const full = (seed: number) => patches(['#8d9095', '#a9acb0'], seed, 6)
  return [
    grandstand(course, beside(course, MAIN.from, MAIN.to, -MAIN.off, MAIN.deep), { ...some, folk: ['people'], concrete: '#8f9294', tiers: deck(2.6, MAIN.deep - 1, 9.4), seats: patches(['#3b4046', '#4a5058'], 7, 6), seed: 5, more: 4, level: true, shirts: [...ORANGE, '#ffffff', '#a5a3aa', '#8f8d94'] }),
    ...CLIMB.map((line, i) => grandstand(course, front(line, 27, L), { ...some, tiers: [{ lift: 1.4, walk: 1, deep: 12.5, rise: 5 }, { lift: 0.5, walk: 1.6, deep: 12, rise: 6 }], seats, concrete: '#39406e', seed: 11 + i, lifted: 1.2, scaffold: true })),
    grandstand(course, front(CORNER, 17, L), { ...some, tiers: deck(1.2, 16, 7.6), seats: full(13), seed: 17, lifted: 2.6, scaffold: true }),
    grandstand(course, front(TOP, 38, L), { ...some, tiers: [{ lift: 2, walk: 1, deep: 18, rise: 7.5 }, { lift: 0.8, walk: 2, deep: 17, rise: 8.5 }], seats: full(19), seed: 23, scaffold: true, pitch: 1.5 }),
    grandstand(course, front(CURVE, 25, L), { ...some, tiers: deck(2.2, 23, 10), seats: full(27), seed: 29, more: 5, level: true }),
    ...LAST.map((line, i) => grandstand(course, front(line, 22, L), { ...some, tiers: deck(1.8, 20, 11), seats: patches(['#2b4a9a', '#2b4a9a', '#dfe3ea'], 21, 6), seed: 31 + i, scaffold: true })),
    grandstand(course, front(HILL, 18, L), { ...some, folk: ['people'], packed: 0.35, full: 0.35, concrete: '#b4b7ba', tiers: deck(1.2, 17, 4), seats: () => '#1f3f8a', seed: 41, lifted: 0.6 }),
    grandstand(course, front(SOUTH, 13, L), { ...some, tiers: deck(1.6, 12, 5.4), seats: patches(['#5e93a6'], 12, 6), seed: 43, lifted: 1.2, scaffold: true }),
  ]
}

const PANEL = ['#5c6167', '#676d73']

/** Panels that lean one way, side by side along z, as on every roof here. `lift` says how far one edge stands up. */
function louvres(k: Kit, from: number, to: number, a: readonly [number, number], b: readonly [number, number], lift = 0.55, step = 4) {
  const n = Math.round((to - from) / step)
  for (let i = 0; i < n; i++) {
    const [z0, z1] = [i, i + 1].map((j) => from + ((to - from) * j) / n)
    k.quad([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1] + lift, z1], [a[0], a[1] + lift, z1], PANEL[i % 2])
    k.quad([a[0], a[1] + lift, z1], [b[0], b[1] + lift, z1], [b[0], b[1], z1], [a[0], a[1], z1], '#3f4449')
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
  const under = mainFrame(site, UNDER).k
  // A thin plate that climbs towards the road, held by struts from the wall behind the seats.
  const [front, back]: [number, number][] = [[-14.5, 17.4], [-43, 14.6]]
  const [w0, w1] = [z(WING.to), z(WING.from)]
  for (const [a, b] of [[-half, w0], [w1, half]]) {
    louvres(k, a, b, front, back)
    under.quad([front[0], front[1] - 0.7, a], [front[0], front[1] - 0.7, b], [back[0], back[1] - 0.7, b], [back[0], back[1] - 0.7, a], below('#5a5d61'))
    k.quad([front[0], front[1] - 0.9, a], [front[0], front[1] - 0.9, b], [front[0] - 0.5, front[1] + 0.3, b], [front[0] - 0.5, front[1] + 0.3, a], '#dfe2e2')
    k.quad([back[0], back[1] - 0.9, a], [back[0], back[1] - 0.9, b], [back[0], back[1] + 0.2, b], [back[0], back[1] + 0.2, a], '#dfe2e2')
  }
  for (const s of [-half, half]) k.quad([front[0], front[1] - 0.9, s], [back[0], back[1] - 0.9, s], [back[0], back[1] + 0.5, s], [front[0], front[1] + 0.5, s], '#dfe2e2')
  // Light trusses under the roof, and a lengthwise tube that ties them together.
  const trusses = Math.round((half * 2) / 6)
  for (let i = 0; i <= trusses; i++) {
    const t = -half + 0.6 + ((half * 2 - 1.2) * i) / trusses
    under.beam([-15.5, 16.4, t], [-41, 13.7, t], 0.22, below('#9ea3a8'))
    under.beam([-15.5, 16.4, t], [-28, 14.2, t], 0.14, below('#9ea3a8'))
    under.beam([-28, 14.2, t], [-41, 13.7, t], 0.14, below('#9ea3a8'))
  }
  under.beam([-28, 14.2, -half], [-28, 14.2, half], 0.24, below('#9ea3a8'))
  // The wall along the road: ways in with dark doors, a rail, and stair towers of steel between the blocks.
  const doors = Math.round((half * 2) / 11)
  for (let i = 0; i < doors; i++) {
    const t = -half + 5 + (half * 2 * i) / doors
    if (i % 4 === 3) k.box(-18.7, 0, t, 0.5, 3.5, 4.6, '#5d6469', 'shed')
    else for (const [at0, wide, tall, c] of [[t, 3, 2, '#24272b'], [t + 4.4, 3.4, 1.6, i % 2 ? '#c9202a' : '#2b3c8f']] as const) k.box(-18.86, 0.1, at0, 0.12, tall, wide, c)
  }
  k.box(-18.9, 3.5, 0, 0.1, 0.1, half * 2 - 2, '#d8dbdc')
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
  louvres(k, w0 - wide, w1 + wide, section[0], section[1], 0.35, 5)
  louvres(k, w0 - wide, w1 + wide, section[1], section[2], 0.5, 2.6)
  const face = (kit: Kit, i: number, color: string, layer: 'plain' | 'glass' = 'plain') => {
    const [a, b] = [section[i], section[(i + 1) % section.length]]
    kit.quad([a[0], a[1], w0 - wide], [a[0], a[1], w1 + wide], [b[0], b[1], w1 + wide], [b[0], b[1], w0 - wide], color, layer)
  }
  face(under, 2, below('#6b7075'))
  face(under, 3, below('#6b7075'))
  face(under, 4, below('#7d8388'))
  face(k, 5, glass)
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
  const under = kitAt(site, 0, 0, 0, 1, UNDER, 0)
  const y = run.reduce((sum, s) => sum + site.level(s.near.x, s.near.y), 0) / run.length
  const p = (i: number, f: number, up: number): P3 => {
    const { near, far } = run[i]
    return [near.x + (far.x - near.x) * f, y + up, near.y + (far.y - near.y) * f]
  }
  for (let i = 0; i + 1 < run.length; i++) {
    k.quad(p(i, 0.04, 17.4), p(i + 1, 0.04, 17.4), p(i + 1, 1.04, 15), p(i, 1.04, 15), i % 2 ? '#6b7178' : '#747a80')
    under.quad(p(i, 0.04, 16.8), p(i + 1, 0.04, 16.8), p(i + 1, 1.04, 14.4), p(i, 1.04, 14.4), below('#6d7176'))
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
  // The long low house across the old infield, and the halls of the driving centre.
  if (x > 180 && x < 340 && z > -130 && z < 0) return shed(site, b, '#8f9396', '#6d7276', 4.6, 'office')
  if (x < -180 && x > -330 && z > 50 && z < 160) return shed(site, b, '#dfe1e0', '#eeefec', 6, 'suite')
  if (z > 160) return gabled(site, b, '#e2dccf', '#7b5143', 4.4, 3)
  return shed(site, b, '#c9cbca', '#a5a8aa', Math.min(b.h, 6))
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

/** The valley below: villages with brown roofs, long halls, hedges of parked cars. */
function valley(site: Site) {
  const next = random(97)
  const roofs = ['#8a4632', '#7a4334', '#9a5038', '#6e4a40']
  for (const [cx, cz, r, n] of [[820, 640, 260, 46], [1500, 420, 240, 30], [380, 980, 260, 34], [1240, 1180, 300, 30], [-420, 860, 240, 24]] as const) for (let i = 0; i < n; i++) {
    const [a, d] = [next() * 6.28, Math.sqrt(next()) * r]
    const [x, z] = [cx + Math.cos(a) * d, cz + Math.sin(a) * d]
    if (!site.free(x, z) || site.course.survey(x, z).away < 120) continue
    const turn = Math.floor(next() * 4) * 1.57 + 0.3
    const k = kitAt(site, x, z, Math.sin(turn), Math.cos(turn))
    if (i % 9 === 4) k.box(0, 0, 0, 46 + next() * 30, 7, 20, i % 2 ? '#e4e5e3' : '#b3b8bb', 'shed')
    else {
      const [w, h, e] = [10 + next() * 6, 4.5 + next() * 2.5, 8 + next() * 2]
      k.box(0, -1, 0, w, h + 1, e, ['#efe9da', '#e6dcc4', '#f1f0ea'][i % 3], 'house')
      k.roof(0, h - 0.1, 0, w + 1.4, 3.4, e + 1.4, roofs[i % 4])
    }
  }
  // Cars stand in rows on the fields behind the main stand and by the first corner.
  const paint = ['#d9dcde', '#2a2d31', '#8b9095', '#2f4a78', '#a3322c', '#f1f2f2', '#50565c']
  for (const [x0, z0, rows, count, turn] of [[44, 206, 9, 30, 0.1], [-420, 330, 8, 26, 0.25], [330, 170, 8, 24, -0.2]] as const) for (let j = 0; j < rows; j++) for (let i = 0; i < count; i++) {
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
  for (const [lap, text, color] of [[17.7, 'BARNAQUAY', '#17191d'], [25.4, 'HALVERIC', '#17191d'], [35.3, 'TORMELUND', '#17191d'], [48.1, 'CHRONAVEL', '#17191d'], [57.1, 'PELLUNE', '#17191d'], [80.1, 'MERIDAXA', '#17191d']] as const) spans.push(gantry(site, lap, text, color))
  const p = at(course, 10.75, -20)
  groundName(site, 'TORMELUND', p.x, p.z, 7, 62, '#f2f3f4')

  // Screens: on lorries inside the climb and by the sixth corner, and on a scaffold above the grass.
  for (const [lap, off, to, side] of [[15.2, 46, 16, -40], [27.5, 60, 27, -60], [63.2, 62, 20, 0]] as const) {
    const [s, q] = [at(course, lap, off), at(course, to, side)]
    const long = Math.hypot(q.x - s.x, q.z - s.z)
    screenTruck(kitAt(site, s.x, s.z, (q.x - s.x) / long, (q.z - s.z) / long))
  }
  // White tents on the ridge over the third corner, by the bull and behind the stands of the climb.
  for (let i = 0; i < 9; i++) marquee(kitAt(site, -560 + i * 13, -612 - i * 2.4), 12, 9)
  for (let i = 0; i < 4; i++) marquee(kitAt(site, -346 + i * 11, -262 + i * 3, 0.3, 0.95), 10, 7)
  for (const [x, z] of [[-552, 40], [-560, 26], [-500, 120], [-488, 140], [-452, 186], [-640, -150]]) if (site.free(x, z)) marquee(kitAt(site, x, z, 0.86, 0.5), 9, 7)
  const along = (line: Pair[], back: number, side: -1 | 1) => front(line, back, side, 24).map((s): Pair => [s.far.x, s.far.y])
  flags(site, [...along(CLIMB[0], 28.5, L), ...along(CLIMB[1], 28.5, L)], 13, 7, ['#c9202a', '#f0f0ec', '#ec7a1c', '#1d2550'])
  flags(site, along(CORNER, 18, L), 9, 8, ['#1d9a63', '#c9202a', '#f0f0ec'])
  flags(site, [...along(LAST[0], 23, L), ...along(LAST[1], 23, L)], 10, 7, ['#c9202a', '#f0f0ec', '#1d2550'])

  // People on the grass between the second and the third corner, and on the ridge that follows.
  const next = random(67)
  const spots: { x: number; z: number; dx: number; dz: number }[] = []
  for (const [from, to, side, near, far, count] of [[22.4, 28.6, L, 26, 62, 90], [35, 48.4, L, 24, 58, 330], [51.8, 56, L, 34, 52, 40], [80.5, 85.5, L, 18, 30, 40]] as const) for (let i = 0; i < count; i++) {
    const lap = from + (to - from) * next()
    const spot = at(course, lap, side * (near + (far - near) * next()))
    if (course.survey(spot.x, spot.z).away > near - 4 && site.free(spot.x, spot.z)) spots.push(spot)
  }
  onlookers(site, spots, 71)
  // The hill between the third and the fourth corner is full: people in orange on rugs, group beside group.
  const groups: typeof spots = []
  for (const [from, to, near, far, count] of [[26, 29.6, 22, 58, 140], [34.4, 41, 20, 56, 340], [41, 48.4, 20, 50, 190]] as const) for (let i = 0; i < count; i++) {
    const spot = at(course, from + (to - from) * next(), -(near + (far - near) * next()))
    if (course.survey(spot.x, spot.z).away > near - 3 && site.free(spot.x, spot.z)) groups.push(spot)
  }
  onlookers(site, groups, 73, ['#ff8a2a', '#ff7a1a', '#ff9436', '#ff6a13', '#ff8a2a', '#ffffff', '#c98a80'])
  const poles = groups.filter((_, i) => i % 18 === 0).map((s): Pair => [s.x, s.z])
  flags(site, poles, 0, 6, ['#ff6a13', '#c9202a', '#f0f0ec', '#ff6a13', '#2f4f9f'])
  // Austrian flags on tall poles along the ridge and behind the bull.
  const ridge: Pair[] = [...Array.from({ length: 12 }, (_, i): Pair => [-566 + i * 14, -628 - i * 2]), ...Array.from({ length: 6 }, (_, i): Pair => [-338 + i * 9, -238 + i * 4])]
  for (const [x, z] of ridge) {
    const pole = kitAt(site, x, z, 0.5, 0.87)
    pole.box(0, 0, 0, 0.16, 12, 0.16, '#e4e5e4')
    FLAG.forEach((c, i) => pole.quad([0, 10.6 - i * 1.2, 0], [3.6, 10.4 - i * 1.2, 0.5], [3.6, 11.6 - i * 1.2, 0.5], [0, 11.8 - i * 1.2, 0], c))
  }
  for (const [x, z, w, d, turn] of [[-520, -640, 14, 10, 0.3], [-498, -632, 10, 10, 0.1], [-470, -646, 18, 9, 0.5], [-446, -634, 9, 9, 0], [-428, -650, 12, 8, 0.7], [-560, -636, 10, 8, 0.4]] as const) if (site.free(x, z)) marquee(kitAt(site, x, z, Math.sin(turn), Math.cos(turn)), w, d)
  valley(site)
  ranges(site, [[2700, 60, 300, '#2f5038', '#6a8a48'], [3500, 220, 560, '#36586c', '#466c60'], [4300, 420, 980, '#48698c', '#4f7190']], alps)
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
  return [...woods(course, WOODS, -3199, -3169, 6, [['conifer', 0.86], ['broadleaf', 0.14]], 91), ...planting(course, [
    // A row between the public road and the fields, hedges by the farms, and the edge of the wood along the climb.
    [9, 0.55, 'broadleaf', -960, -90, -915, 20, -850, 100, -770, 176, -690, 230], [10, 0.5, 'broadleaf', -560, 300, -470, 316, -400, 318], [11, 0.5, 'broadleaf', -240, 296, -180, 300],
    [8, 0.6, 'broadleaf', -652, -140, -600, -60, -560, 10, -520, 76, -470, 150], [9, 0.6, 'broadleaf', -700, -330, -668, -260, -650, -200],
    [7, 0.7, 'conifer', 96, -590, 128, -540, 136, -470, 130, -410], [9, 0.5, 'broadleaf', 20, 214, 90, 196, 150, 178],
    [12, 0.7, 'broadleaf', 400, 420, 760, 380, 1200, 300], [12, 0.7, 'broadleaf', 200, 620, 560, 700, 980, 860], [13, 0.7, 'broadleaf', 600, 980, 1000, 960, 1500, 760],
  ], [
    // Single trees and copses in the meadows, round the farms and by the driving centre.
    [-450, 300, 40, 10, 0.6, 'broadleaf'], [-210, -660, 60, 16, 0.5, 'broadleaf'], [-300, -590, 40, 6, 0.5, 'broadleaf'], [-60, -610, 60, 22, 0.42, 'broadleaf'], [-120, -640, 50, 14, 0.4, 'broadleaf'], [-216, 62, 22, 12, 0.5, 'broadleaf'],
    [-300, -248, 9, 5, 0.5, 'conifer'], [-520, -400, 14, 2, 0.6, 'broadleaf'], [-585, 90, 60, 44, 0.65, 'broadleaf'], [180, -140, 60, 30, 0.55, 'broadleaf'], [-20, 240, 26, 12, 0.6, 'broadleaf'],
    [820, 640, 300, 60, 0.7, 'broadleaf'], [1500, 420, 280, 40, 0.8, 'broadleaf'], [380, 980, 300, 50, 0.7, 'broadleaf'], [1240, 1180, 340, 50, 0.9, 'broadleaf'], [-420, 860, 280, 40, 0.8, 'broadleaf'],
    // Spruce on the rise behind the last two corners.
    [760, -160, 150, 90, 0.9, 'conifer'], [700, 60, 120, 50, 0.9, 'conifer'], [820, -420, 160, 80, 0.9, 'conifer'],
  ], 37, 20)]
}

/**
 * The floors over the garages: a leaning band of polished metal, a glass rail, and rooms of green glass
 * under a pale roof. Towards the first corner a third floor stands on it, and at the other end a dark
 * block with sharp edges and a terrace.
 */
function pits({ layout, shell, glass, rail, sweep }: PitTools) {
  const { front: face, back, from, to } = layout
  const long = to - from
  const [white, green, steel, dark] = ['#dfe2e2', '#24282e', '#b9bfc6', '#b9bfc6']
  const spot = (u: number, out: number, up: number) => frameAt(layout, u, out, up)
  const eave = face - 1.9
  const deck = FLOOR + 1.5
  const top = deck + 4.1
  sweep(shell, layout, from, to, [
    [[eave, FLOOR - 0.05], [face, FLOOR - 0.05], lit('#8d9093', 0.6)],
    [[eave - 0.7, deck], [eave, FLOOR - 0.05], steel],
    [[face + 2.4, deck], [eave - 0.7, deck], '#8b8d8c'],
    [[back, -1.5], [back, top], '#cfd2d1'],
  ], 6)
  sweep(rail, layout, from, to, [[[eave - 1.1, deck + 1.15], [eave - 0.7, deck], '#a9c9c4']], 6)
  sweep(shell, layout, from, to, [[[eave - 1.12, deck + 1.2], [eave - 1.12, deck + 1.12], '#e6e8e8']], 9)
  // Garages stand between pale piers.
  for (const plot of layout.plots) shell.in(spot(plot.at - plot.width / 2, face - 0.25, 0)).box([0, FLOOR / 2, 0], [0.7, FLOOR, 0.6], '#b8b2a6')
  // The rooms behind dark glass with thin pale floor lines, under one flat roof that reaches out over the lane.
  const [end, block0] = [from + long * 0.3, from + long * 0.02]
  sweep(glass, layout, end, to, [[[face + 2.4, top], [face + 2.4, deck], green]], 6)
  for (let u = end; u <= to; u += 5) shell.in(spot(u, face + 2.3, deck)).box([0, 2, 0], [0.12, 4, 0.16], '#8b9095')
  /** A flat roof from one place along the lane to another, closed all round. */
  const plate = (a: number, b: number, up: number, out: number, deep: number) => sweep(shell, layout, a, b, [
    [[out, up], [deep, up], lit('#8d9093', 0.6)], [[out, up + 0.45], [out, up], white], [[deep, up + 0.45], [out, up + 0.45], '#a4a8aa'], [[deep, up], [deep, up + 0.45], white],
  ], 6)
  plate(end, to, top, eave - 1.6, back + 0.4)
  // The third floor stands on it.
  const [a, b] = [from + long * 0.66, to]
  const [low, high] = [top + 0.45, top + 4.4]
  sweep(glass, layout, a, b, [[[face + 1.6, high], [face + 1.6, low], green], [[back - 2, low], [back - 2, high], green]], 6)
  sweep(rail, layout, a, b, [[[eave - 1.4, low + 1.1], [eave - 1.4, low], '#a9c9c4']], 6)
  for (let u = a; u <= b; u += 5) shell.in(spot(u, face + 1.5, low)).box([0, 1.98, 0], [0.12, 3.95, 0.16], '#8b9095')
  plate(a, b, high, eave - 0.9, back - 1.4)
  // The silver block leans out over the lane, with a terrace on top.
  sweep(shell, layout, block0, end, [
    [[eave - 2.6, deck + 2.6], [eave - 0.6, deck + 1], dark], [[eave - 1.2, deck + 5.2], [eave - 2.6, deck + 2.6], '#a3a9b0'],
    [[back, deck + 5.2], [eave - 1.2, deck + 5.2], '#a9a59c'], [[face + 2.4, deck + 1], [eave - 0.6, deck + 1], lit('#8d9093', 0.6)],
  ], 6)
  sweep(glass, layout, block0, end, [[[face + 1.8, deck + 1], [face + 1.8, deck], '#1d2429'], [[back + 0.03, deck + 1], [back + 0.03, deck + 4], '#1d252c']], 6)
  sweep(rail, layout, block0, end, [[[eave - 1.1, deck + 6.3], [eave - 1.1, deck + 5.2], '#a9c9c4']], 6)
  sweep(shell, layout, block0, end, [[[back, top], [back, deck + 5.2], '#8d9094']], 9)
  // The walls at the ends, each a closed shape, with dark glass let into them.
  shell.in(new THREE.Matrix4())
  glass.in(new THREE.Matrix4())
  const p = (u: number, out: number, up: number): P3 => {
    const q = layout.at(u, out)
    return [q.x, q.y + up, q.z]
  }
  const wall = (kit: typeof shell, u: number, line: readonly (readonly [out: number, up: number])[], color: string) => {
    const four = line.map(([out, up]) => p(u, out, up)) as [P3, P3, P3, P3]
    kit.patch(four, color).patch([...four].reverse() as [P3, P3, P3, P3], color)
  }
  const box = (o0: number, o1: number, y0: number, y1: number) => [[o0, y0], [o1, y0], [o1, y1], [o0, y1]] as const
  for (const u of [from, to]) wall(shell, u, box(face + 1.6, back, -1.5, deck), '#c3c6c5')
  for (const u of [block0, end]) {
    wall(shell, u, box(face + 1.8, back, deck, deck + 1), '#8f959b')
    wall(shell, u, [[eave - 0.6, deck + 1], [back, deck + 1], [back, deck + 2.6], [eave - 2.6, deck + 2.6]], steel)
    wall(shell, u, [[eave - 2.6, deck + 2.6], [back, deck + 2.6], [back, deck + 5.2], [eave - 1.2, deck + 5.2]], steel)
  }
  for (const [u, near, low0, high0] of [[to, face + 2.4, deck, top], [a, face + 1.6, low, high], [to, face + 1.6, low, high]] as const) wall(shell, u, box(near, back - (low0 > top ? 2 : 0), low0, high0), '#c3c6c5')
  for (let o = face + 2.6; o + 3 < back; o += 3.6) {
    wall(glass, from - 0.08, box(o, o + 3, 0.9, FLOOR - 0.4), green)
    wall(glass, block0 - 0.08, box(o, o + 3, deck + 1.9, deck + 4.3), green)
  }
  sweep(glass, layout, end, to, [[[back + 0.03, 1.2], [back + 0.03, 3.6], '#1d252c'], [[back + 0.03, deck + 0.6], [back + 0.03, top - 0.7], '#24282e']], 6)
  shell.in(new THREE.Matrix4())
  glass.in(new THREE.Matrix4())
  // Windows in the end wall towards the first corner.
  for (const [o0, o1, y0, y1] of [[face + 2.6, back - 1, 0.9, FLOOR - 0.6], [face + 2.6, back - 1, deck + 0.5, top - 0.7], [face + 2.6, back - 3, low + 0.5, high - 0.3]] as const) wall(glass, to + 0.08, box(o0, o1, y0, y1), green)
  // A red board on the silver block.
  sweep(shell, layout, end - 16, end - 3, [[[eave - 2.35, deck + 4.6], [eave - 2.62, deck + 3.1], RED]], 6)
}

export const SPIELBERG: Own = { gravel: GRAVEL, tarmac: [...TARMAC, ...bed(RIBBONS)], paint: PAINT, bare: [...PAINT.flatMap((p) => ('band' in p ? [p.band] : [])), ...bed(RIBBONS)], stands, solids, house, build, trees, dunes, board: (lap, side) => (side < 0 && lap > 9 && lap < 31 ? 7 : lap > 84 && lap < 94 ? 9 : undefined), cover: '#2b3c8f', pits }
