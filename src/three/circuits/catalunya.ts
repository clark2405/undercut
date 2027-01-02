import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import type { P3 } from '../landmark-kit'
import type { Crests, Range } from '../mountains'
import { FLOOR, frameAt, type PitTools } from '../pit-building'
import { random } from '../textures'
import type { Grandstand, Own, Paint, Planted, Site } from './own'
import { at, band, beside, flags, frame, front, gantry, grandstand, groundName, type Hill, hillside, kitAt, L, lane, lay, type Line, marquee, type Pair, patches, planting, plot, R, ribbon, shades, shed, type Spot, villages, write } from './parts'
import { canopy, facing, parked, people, reach, screen, solid } from './pieces'
import type { Tier } from './terrace'

/**
 * Barcelona-Catalunya as it stands, with places from the map and shapes, heights and colours from photographs. The pits
 * are on the right of the straight, and the main stand on its left.
 */

const [RED, GREEN, BLUE, NAVY] = ['#c8202b', '#1fa35c', '#2f9fd8', '#16203f']
const [TAR, WORN, EARTH, STRAW] = ['#6f6c69', '#837c70', '#8d8448', '#9a8f55']

/* ---------- Ground ---------- */

/** Painted run-off. */
const RIBBONS = [
  // Blue outside the first corner and inside the second, with grey tarmac beyond it and a green edge.
  ribbon(L, [BLUE], [16.9, 7.2, 8], [17.3, 7.2, 17], [17.9, 7.2, 27], [18.6, 7.2, 31], [19.3, 7.2, 27], [20, 7.2, 19], [20.8, 7.2, 8]),
  ribbon(L, ['#f1f1ec'], [17.3, 17, 17.5], [17.9, 27, 27.6], [18.6, 31, 31.6], [19.3, 27, 27.6], [20, 19, 19.5]),
  // Red inside the corners, right behind the kerbs.
  ...([[16.9, 18.4, R, 10], [60.6, 63.4, R, 11], [80.8, 84, R, 9.4], [87, 89, R, 9]] as const).map(([a, b, side, far]) => ribbon(side, [RED], [a, 6.6, 7], [a + 0.5, 6.6, far], [b - 0.5, 6.6, far], [b, 6.6, 7])),
  // The nose between the road and the way out of the pits.
  ribbon(R, [RED], [8.2, 5.8, 8.2], [9.9, 5.4, 5.7]),
  // A strip of green beyond the kerb where cars run wide.
  ...([[20.8, 22.4, R], [56, 58, L], [84.6, 86.4, L], [13.4, 16, L]] as const).map(([a, b, side]) => ribbon(side, [GREEN], [a, 6.4, 6.8], [a + 0.5, 6.4, 8.4], [b - 0.5, 6.4, 8.4], [b, 6.4, 6.8])),
  // The field inside the twelfth corner: green with a red patch, a road across it, and green again with a yellow wedge.
  ribbon(R, [GREEN], [81.2, 9.4, 11], [81.8, 9.4, 27], [82.3, 9.4, 32]),
  ribbon(R, [GREEN], [82.75, 9.4, 34], [83.4, 9.4, 30], [84.4, 9.4, 20], [85.6, 7.6, 9]),
  ribbon(R, ['#f1f1ec'], [81.6, 11, 19], [82.05, 11, 23]), ribbon(R, [RED], [81.65, 11.6, 18.4], [82, 11.6, 22.2]),
  ribbon(R, ['#e9c21a'], [82.95, 20, 28], [83.5, 12, 24], [84.3, 11, 15], [84.8, 10.6, 11.2]),
]
/** The ground below it, where no grass grows. */
const BEDS = RIBBONS.map(({ side, rows }) => band(side, ...rows.map(([lap, , far]) => [lap, 5.3, far + 0.8] as const)))
const TARMAC = [
  band(L, [16.6, 7, 9], [17.2, 7, 30], [18, 7, 44], [18.8, 7, 44], [19.5, 7, 34], [20.3, 7, 20], [21, 7, 8]),
  band(R, [81, 7, 11], [81.8, 7, 29], [82.6, 7, 36], [83.4, 7, 32], [84.6, 7, 21], [85.8, 7, 9]),
  band(L, [73.8, 7, 9], [74.6, 7, 9]),
  band(R, [64.3, 5.3, 7.1], [71.9, 5.3, 7.1]),
]

/** Gravel reaches further than on the map below the stands at the twelfth corner. */
const GRAVEL = [band(L, [79.6, 9, 12], [80.6, 9, 26], [82.5, 9, 30], [84.5, 9, 28], [86.4, 9, 20])]

const PAINT: Paint[] = [
  // Yards: the paddock, the land behind the main stand, and the one behind the hill at the ninth corner.
  { color: TAR, soft: true, area: [122, -24, 92, -44, -128, 308, -96, 330, -40, 236] },
  { color: WORN, soft: true, area: [70, -66, 10, -96, -60, -50, -230, 36, -300, 70, -300, 140, -240, 180, -130, 300, -96, 250] },
  { color: WORN, soft: true, area: [214, -10, 232, 2, 84, 250, 66, 240] },
  { color: TAR, soft: true, area: [-118, 330, -170, 404, -190, 388, -140, 300] },
  // The road between the back straight and the land above it, and others behind the stands.
  { ...lane(WORN, 6, -250, 24, -190, -38, -130, -92, -60, -126, -20, -140), soft: true },
  { ...lane(WORN, 6, -10, 352, -76, 458, -146, 566, -210, 664, -250, 720), soft: true },
  { ...lane(WORN, 5, -474, 60, -466, 130, -456, 210, -444, 290, -420, 350), soft: true },
  { ...lane(WORN, 5, -190, -230, -196, -310, -150, -390, -70, -440, 0, -490, 120, -496, 300, -380, 370, -300), soft: true },
  // Bare banks and dry grass.
  { color: EARTH, strength: 0.5, soft: true, area: [-330, 20, -200, -50, -60, -116, -100, -150, -200, -100, -330, -20] },
  { color: STRAW, strength: 0.45, soft: true, area: [-470, 300, -400, 430, -430, 520, -500, 560, -470, 440] },
  { color: STRAW, strength: 0.45, soft: true, area: [-20, -330, 120, -380, 220, -330, 150, -300, 40, -290] },
  { color: EARTH, strength: 0.45, soft: true, area: [-300, 420, -240, 440, -330, 540, -450, 580, -400, 480] },
]

/* ---------- Stands ---------- */

/** The main stand: laps at both ends, metres from the middle of the road to its first row, and its depth. */
const MAIN = { from: 98.9, to: 105.2, off: 19, deep: 24.5 }
/** The one above the twelfth corner that turns with the road. Part of it has a roof of canvas. */
const ARC: Pair[] = [[-149, -245], [-147, -280], [-133, -321], [-105, -354], [-65, -380], [-25, -401], [8, -424]]
/** Where the hill beside the road up to the ninth corner is packed from the fence to the pines. */
const HILL: Pair[] = [[-380, 116], [-368, 152], [-359, 195], [-353, 233], [-340, 285]]
const H: Pair[] = [[147, -174], [197, -198]]

const one = (lift: number, deep: number, rise: number): Tier[] => [{ lift, walk: 1, deep: deep - 1, rise }]
const arc = () => front(ARC, 22, L)
/** A long stand in pieces, each with a small outline of its own, so that cameras and trees find room close to a bent one. */
const pieces = <T>(run: readonly T[], n: number): T[][] => Array.from({ length: n }, (_, i) => {
  const [a, b] = [i, i + 1].map((f) => Math.round((f * (run.length - 1)) / n))
  return run.slice(a, b + 1)
})
const CROWD = ['#c4262b', '#d9482c', '#2b3048', '#f0efea', '#e6e2d8', '#8d2a2a']

function stands(course: Course): Grandstand[] {
  const some = { full: 0.94, shirts: CROWD, share: 0.45, concrete: '#a8a49a' }
  const grey = (seed: number) => patches(['#a4a8ab', '#989da1', '#b2b6b8'], seed, 8)
  const list: readonly (readonly [line: Pair[], deep: number, side: -1 | 1, lift: number, rise: number])[] = [
    [H, 14, R, 1.6, 5.4], [[[-479, 744], [-432, 748]], 14, R, 1.4, 5], [[[-382, 786], [-336, 786]], 10, R, 1.4, 4], [[[-383, 114], [-391, 80], [-389, 51], [-375, 28], [-345, -2]], 18, L, 1.2, 7],
    [[[28, -441], [51, -456]], 22, L, 1.4, 8], [[[54, -458], [75, -465]], 18, L, 1.4, 7], [[[-552, 564], [-586, 615]], 24, R, 1.6, 9], [[[-536, 694], [-536, 656]], 38, L, 1.4, 13],
    [[[-125, -213], [-89, -177]], 22, R, 1.4, 8.5], [[[-145, -240], [-128, -217]], 22, R, 1.4, 8.5], [[[-87, -175], [-64, -160]], 22, R, 1.4, 8.5], [[[221, -403], [292, -338]], 10, L, 3.6, 4.4],
  ]
  return [
    grandstand(course, beside(course, MAIN.from, MAIN.to, -MAIN.off, MAIN.deep), { ...some, tiers: [{ lift: 2.2, walk: 1.5, deep: 11, rise: 5.4 }, { lift: 4.4, walk: 1, deep: 11, rise: 6 }], seats: patches(['#c9ccce', '#b9bdc0', '#b3303a'], 3, 7), seed: 5, more: 6.5, level: true }),
    // Three long ones after it, in front of the trees. Each stands level where the road runs down to the first corner.
    ...([[8.2, 11.1], [11.8, 13.4], [13.6, 15.2]] as const).map(([a, b], i) => grandstand(course, beside(course, a, b, -21, 18), { ...some, tiers: one(1.8, 18, 8.4), seats: grey(7 + i), seed: 11 + i, level: true })),
    grandstand(course, front([[-227, 630], [-281, 712]], 18, L), { ...some, tiers: one(1.8, 18, 8.4), seats: grey(10), seed: 15 }),
    // The bank above the back straight, as packed as the hill at the ninth corner.
    grandstand(course, beside(course, 65.3, 67.9, -56, 22), { ...some, full: 0.96, concrete: '#6c6c3c', tiers: one(0.3, 22, 5.5), seats: patches(['#6f733d', '#7b7743'], 27, 9), seed: 33, pitch: 0.95 }),
    ...pieces(arc(), 4).map((run, i) => grandstand(course, run, { ...some, tiers: one(1.4, 22, 8.2), seats: grey(17), seed: 19 + i * 20 })),
    // The last piece has fewer rows, and the pines come down beside it.
    ...pieces(front(HILL, 34, R), 5).map((run, i) => grandstand(course, i < 4 ? run : run.map(({ near, far }) => ({ near, far: near.clone().lerp(far, 0.6) })), { ...some, full: 0.97, concrete: '#6c6c3c', tiers: i < 4 ? one(0.3, 34, 10.5) : one(0.3, 20.4, 6.3), seats: patches(['#6f733d', '#7b7743'], 23, 9), seed: 29 + i * 20, pitch: 0.95 })),
    ...list.map(([line, deep, side, lift, rise], i) => grandstand(course, front(line, deep, side), { ...some, tiers: one(lift, deep, rise), seats: grey(31 + i), seed: 41 + i * 3 })),
  ]
}

/** The roof of the main stand: a flat cantilever that bends round its back like a hook, on ribs of pale steel. */
const HOOK: [number, number][] = [[-16.5, 24.2], [-29, 24.6], [-38, 23.8], [-43.6, 21.4], [-46, 17.6], [-45, 13.6], [-40, 10.6]]
function mainStand(site: Site): Span[] {
  const lap = (MAIN.from + MAIN.to) / 2
  const k = frame(site, lap)
  const half = ((MAIN.to - MAIN.from) / 200) * site.course.length
  const [skin, shade, steel] = ['#8f969b', '#24272a', '#b3babd']
  for (let i = 0; i + 1 < HOOK.length; i++) {
    const [[x0, y0], [x1, y1]] = [HOOK[i], HOOK[i + 1]]
    const way = Math.hypot(x1 - x0, y1 - y0)
    const [nx, ny] = [((y1 - y0) / way) * 0.6, (-(x1 - x0) / way) * 0.6]
    for (const [a, b, c] of [[-half, 0, skin], [0, half, skin]] as const) k.quad([x0 + nx, y0 + ny, a], [x0 + nx, y0 + ny, b], [x1 + nx, y1 + ny, b], [x1 + nx, y1 + ny, a], c)
    k.quad([x0, y0, half], [x0, y0, -half], [x1, y1, -half], [x1, y1, half], shade)
  }
  k.box(-16.5, 23.8, 0, 0.5, 1.2, half * 2, '#d5d9da')
  // Ribs, thick at both ends of the stand.
  const ribs = Math.round((half * 2) / 12)
  for (let i = 0; i <= ribs; i++) {
    const z = -half + (half * 2 * i) / ribs
    const end = i === 0 || i === ribs
    k.path(HOOK.map(([x, y]): P3 => [x, y + 0.1, z]), end ? 1.5 : 0.7, steel)
    k.beam([-31.6, 12, z], [-25.5, 24, z], end ? 0.5 : 0.35, '#3a3f43')
    k.beam([-43, 0, z], [-43, 14, z], 0.6, '#8b9094')
  }
  // Boxes of dark glass hang over the upper seats, and lean out towards the road.
  const z = half - 3
  k.quad([-36.5, 18.9, -z], [-36.5, 18.9, z], [-34, 23.4, z], [-34, 23.4, -z], '#2c373d', 'glass')
  k.quad([-36.5, 18.9, z], [-36.5, 18.9, -z], [-43, 18.9, -z], [-43, 18.9, z], '#4b5054')
  for (const s of [-z, z]) k.quad([-36.5, 18.9, s], [-43, 18.9, s], [-43, 23.4, s], [-34, 23.4, s], '#5d6468')
  for (const u of [-70, 70]) write(site, 'BARCELONA', 2, '#d9dcdd', (a, v) => k.at([-35.75 + v * 0.556, 19.9 + v, u - a]))
  // A white rail in front of each deck, and stairs of concrete at its ends.
  for (const [x, y] of [[-20.4, 3.2], [-32.4, 13]] as const) for (const h of [0, 0.45, 0.9]) k.beam([x + 1, y + h, -half], [x + 1, y + h, half], 0.08, '#dfe2e2')
  k.box(-31.4, 11, 0, 1, 1.1, half * 2, '#c3c1ba')
  for (const s of [-1, 1]) {
    k.box(-38, 0, s * (half + 2.2), 9, 11.6, 3.6, '#a9a69d', 'concrete')
    k.quad([-20, 2.2, s * (half + 0.4)], [-32, 7.8, s * (half + 0.4)], [-32, 8.9, s * (half + 0.4)], [-20, 3.3, s * (half + 0.4)], '#c3c1ba')
    k.quad([-31, 11.8, s * (half + 0.4)], [-43, 18.2, s * (half + 0.4)], [-43, 19.5, s * (half + 0.4)], [-31, 13.1, s * (half + 0.4)], '#c3c1ba')
  }
  const [p, q] = [k.at([-31, 0, -half]), k.at([-31, 0, half])]
  return [{ a: new THREE.Vector2(p[0], p[2]), b: new THREE.Vector2(q[0], q[2]), wide: 32, low: p[1] + 18, high: p[1] + 26 }]
}

/* ---------- The pits and the paddock ---------- */

/** Three floors: garages, and two rows of open terraces under a silver roof that curls down over the pit lane. */
function pits({ layout, shell, glass, rail, sweep, guests }: PitTools) {
  const { front: face, back, from, to } = layout
  const [white, pane, dark, silver] = ['#dfe1e0', '#2a343a', '#33373b', '#a3aaaf']
  const p = (u: number, out: number, up: number): P3 => {
    const q = layout.at(u, out)
    return [q.x, q.y + up, q.z]
  }
  const tall = 3.9
  const top = FLOOR + tall * 2
  const edges = [face - 2.6, face - 1]
  edges.forEach((edge, i) => {
    const y = FLOOR + tall * i
    sweep(shell, layout, from, to, [
      [[edge, y - 0.5], [face + 2, y - 0.5], '#8b8f91'],
      [[edge, y + 1.3], [edge, y - 0.5], i ? '#d9a514' : white],
      [[edge + 4, y + 0.4], [edge, y + 0.4], '#a09e98'],
    ], 9)
    sweep(glass, layout, from, to, [[[edge + 4, y + tall - 0.5], [edge + 4, y + 0.4], pane]], 9)
    sweep(rail, layout, from, to, [[[edge + 0.1, y + 1.7], [edge + 0.1, y + 1.3], '#9db4b6']], 9)
    for (let u = from + 2, n = 0; u < to - 12; u += 11, n++) for (const [out, full] of [[edge + 0.8, 0.85], [edge + 2.4, 0.6]] as const) people({ seats: guests } as Site, p(u, out, y + 0.55), p(u + 10, out, y + 0.55), 9 + n * 5 + i * 31 + Math.round(out), undefined, full)
  })
  const roof: [number, number][] = [[back + 0.6, top + 0.9], [face + 7, top + 2.5], [face + 1, top + 2.6], [face - 3.4, top + 1.7], [face - 6, top + 0.1]]
  sweep(shell, layout, from - 3, to + 3, roof.slice(1).map(([x, y], i) => [[roof[i][0], roof[i][1]], [x, y], i > 1 ? silver : '#8f979c']), 9)
  sweep(shell, layout, from - 3, to + 3, roof.slice(1).map(([x, y], i) => [[x, y - 0.4], [roof[i][0], roof[i][1] - 0.4], dark]), 9)
  sweep(shell, layout, from - 3, to + 3, [[[face - 6, top + 0.2], [face - 6, top - 0.4], white], [[back + 0.6, 0], [back + 0.6, top + 0.9], '#c9cac6']], 9)
  for (let u = from; u < to; u += 8) {
    shell.in(new THREE.Matrix4()).bar(p(u, face + 3, top - 1), p(u, face - 5.6, top - 0.1), 0.28, '#e0e3e3', 4)
    shell.in(frameAt(layout, u, face + 1, FLOOR)).box([0, tall, 0], [0.3, tall * 2, 0.3], white)
  }
}

/** The tower of race control beside the start: a grey foot, five floors of glass between white slabs, and a red sign. */
function control(site: Site) {
  const k = frame(site, 99.35)
  const [x, w, d] = [35, 20, 25]
  k.box(x, 0, 0, w, 6, d, '#9a9fa1', 'concrete')
  for (let i = 0; i < 5; i++) {
    const y = 6 + i * 3.5
    k.box(x, y, 0, w - 1.6, 3.5, d - 1.6, i % 2 ? '#35464c' : '#46585c', 'glass')
    k.box(x - 0.6, y + 3, 0, w + 1.6, 0.5, d + 1.4, '#e1e3e2')
    k.beam([x - w / 2 - 1.2, y + 4.4, -d / 2], [x - w / 2 - 1.2, y + 4.4, d / 2], 0.09, '#d5d8d8')
  }
  k.box(x + 2, 23.5, 0, 10, 3, 14, '#54595c')
  for (const z of [-5, -2, 2]) k.box(x + 4, 26.5, z, 0.12, 6 + z * 0.4, 0.12, '#c9cdcf')
  // Towards the first corner and towards the road.
  k.box(x, 24, -d / 2 + 1, 15, 4, 0.5, RED)
  write(site, 'CIRCUIT', 1.4, '#ffffff', (u, v) => k.at([x - u, 26.1 + v, -d / 2 + 0.7]))
  write(site, 'DE BARCELONA', 1.1, '#ffffff', (u, v) => k.at([x - u, 24.5 + v, -d / 2 + 0.7]))
  k.box(x - w / 2 + 0.6, 24, 1, 0.5, 4, 17, RED)
  write(site, 'CATALUNYA', 2, '#ffffff', (u, v) => k.at([x - w / 2 + 0.3, 25 + v, 1 + u]))
  // A dark screen on its corner over the place where the winners stand, with a red canopy.
  k.box(x - w / 2 - 0.5, 5.6, 7, 0.8, 7.6, 9, '#15181b')
  k.box(x - w / 2 - 0.2, 4.7, 7, 3.4, 0.35, 11, RED)
  for (let i = 0; i < 2; i++) people(site, k.at([x - w / 2 + 1, 24, -11 + i * 4]), k.at([x - w / 2 + 1, 24, -8 + i * 4]), 71 + i)
}

/** Guests watch from four terraces one over the other at the end of the pits, and from the roof. */
function lounge(site: Site) {
  const k = frame(site, 6.95)
  const [w, d] = [20, 62]
  const x = 41
  for (let i = 0; i < 5; i++) {
    const [y, out] = [i * 3.7, x - w / 2 - 1.5 + (i % 2) * 1.2]
    if (i < 4) k.box(x + 2, y, 0, w - 4, 3.7, d - 1, i ? '#37454b' : '#a7aaa8', i ? 'glass' : 'concrete')
    if (!i) continue
    k.box((out + x + w / 2) / 2, y - 0.4, 0, x + w / 2 - out, 0.5, d, '#d6d8d6')
    k.box(out, y - 0.4, 0, 0.3, 1.6, d, '#eceeec')
    for (let z = -d / 2 + 1; z < d / 2 - 9; z += 10) for (const r of [0.7, 2]) people(site, k.at([out + r, y + 0.3, z]), k.at([out + r, y + 0.3, z + 9]), 81 + i * 7 + Math.round(z + r * 3), undefined, 0.85)
  }
  for (const z of [-24, -10, 6, 22]) k.box(x + 5, 14.8, z, 2.4, 1.6, 2.4, '#b9bcbb')
}

/** The black tower that shows who is where: ten rows of places on a column, and a screen on top. */
function places(site: Site): Span {
  const k = frame(site, 5.75)
  const x = 15.5
  const black = '#111315'
  k.box(x, 0, 0, 1.7, 7, 1.4, '#3a3e41')
  k.box(x, 5.5, 0, 4.3, 19, 1.5, black)
  k.box(x, 24.5, 0, 7.4, 11.4, 1.9, black)
  for (const s of [-1, 1]) {
    const q = k.part(x, 0, 0, s > 0 ? 0 : Math.PI)
    for (let i = 0; i < 10; i++) {
      const y = 22 - i * 1.68
      write(site, String(i + 1), 1, '#f2f2ee', (u, v) => q.at([-1.25 + u, y + v, 0.8]))
      q.box(0.75, y + 0.15, 0.78, 1.9, 0.62, 0.06, '#d8a520')
      q.box(0, y - 0.36, 0.78, 3.9, 0.06, 0.06, '#4b5054')
    }
    q.quad([-3.4, 28.2, 1], [3.4, 28.2, 1], [3.4, 32.6, 1], [-3.4, 32.6, 1], '#ffffff', 'screen', [0, 0, 1, 0, 1, 1, 0, 1])
    write(site, 'CHRONAVEL', 0.95, '#f2f2ee', (u, v) => q.at([u, 25.9 + v, 1.02]))
    write(site, 'CHRONAVEL', 0.8, '#e0b83c', (u, v) => q.at([u, 33.8 + v, 1.02]))
  }
  const [a, b] = [k.at([x - 3.7, 0, 0]), k.at([x + 3.7, 0, 0])]
  return { a: new THREE.Vector2(a[0], a[2]), b: new THREE.Vector2(b[0], b[2]), wide: 2.4, low: a[1], high: a[1] + 36 }
}

/* ---------- Houses ---------- */

/** Floors of scaffold with dark rooms in them, under a wide flat roof with a red edge. */
function steelHouse(site: Site) {
  const k = facing(site, -143, 389, -92, 424)
  const [w, d, floors, storey] = [46, 20, 5, 3.3]
  const tall = 1.2 + floors * storey
  k.box(0, 1.2, -4, w - 3, tall - 1.2, d - 11, '#24282b')
  for (let i = 0; i <= 12; i++) for (const z of [-d / 2, d / 2]) {
    const x = (i / 12 - 0.5) * w
    k.box(x, 0, z, 0.22, tall, 0.22, '#a9afb2')
    if (i < 12) for (let f = 0; f < floors; f++) k.beam([x + (i % 2 ? w / 12 : 0), 1.2 + f * storey, z], [x + (i % 2 ? 0 : w / 12), 1.2 + (f + 1) * storey, z], 0.12, '#a9afb2')
  }
  for (let f = 0; f < floors; f++) {
    const y = 1.2 + f * storey
    k.box(0, y - 0.25, 0, w, 0.3, d, '#7b8286')
    for (const h of [0.55, 1.1]) k.beam([-w / 2, y + h, d / 2], [w / 2, y + h, d / 2], 0.08, '#c3c8ca')
    for (let x = -w / 2 + 1; x < w / 2 - 8; x += 9) people(site, k.at([x, y + 0.1, d / 2 - 0.8]), k.at([x + 8, y + 0.1, d / 2 - 0.8]), 91 + f * 5 + Math.round(x), undefined, 0.7)
  }
  k.box(0, tall, 0, w + 4, 0.5, d + 4, '#dfe1e0')
  k.box(0, tall + 0.5, 0, w + 4.6, 1.3, d + 4.6, RED)
}

/** The red house across the back straight: two piers of striped stone, a glazed truss from one to the other, and a floor of glass between red decks whose ends run to a point. */
function overRoad(site: Site): Span[] {
  const k = frame(site, 72)
  const [stone, band, white, pane] = ['#c6bfae', '#a9a393', '#e0e1dd', '#33434b']
  const d = 20
  const [low, deck, top] = [7.2, 10, 14.3]
  /** Plan of a deck that narrows to its ends, `out` metres beyond the walls. */
  const plan = (a: number, b: number, out: number, cut: number): Pair[] => [[a, d / 2 + out - cut], [a + cut * 1.6, d / 2 + out], [b - cut * 1.6, d / 2 + out], [b, d / 2 + out - cut], [b, -d / 2 - out + cut], [b - cut * 1.6, -d / 2 - out], [a + cut * 1.6, -d / 2 - out], [a, -d / 2 - out + cut]]
  for (const [x0, x1] of [[-25, -13], [15, 24]]) {
    for (let y = -1, i = 0; y < deck - 0.1; y += 1.45, i++) k.box((x0 + x1) / 2, y, 0, x1 - x0, Math.min(1.45, deck - y), d - 2, i % 2 ? band : stone)
  }
  // Struts carry what stands out beyond the pier on the side of the paddock, round an open stair.
  for (const s of [-1, 1]) {
    for (const [x, x2] of [[32, 30], [28, 32], [24.5, 28]]) k.beam([x, 0, s * (d / 2 - 2)], [x2, deck, s * (d / 2 - 2)], 0.35, white)
    k.beam([24, low - 0.6, s * (d / 2 - 2)], [33, low - 0.6, s * (d / 2 - 2)], 0.35, white)
  }
  for (let i = 0; i < 4; i++) k.quad([25, i * 2.2, i % 2 ? -3 : 1], [31, i * 2.2 + (i % 2 ? 0 : 2.2), i % 2 ? -3 : 1], [31, i * 2.2 + (i % 2 ? 0 : 2.2), i % 2 ? -1 : 3], [25, i * 2.2 + (i % 2 ? 2.2 : 0), i % 2 ? -1 : 3], '#8f9598')
  // The truss over the road, with glass behind its struts.
  k.box(1, low, 0, 28.4, 0.8, d - 2, stone)
  k.box(1, low + 0.8, 0, 28.4, deck - low - 1.3, d - 3, pane, 'glass')
  k.box(1, deck - 0.6, 0, 28.4, 0.6, d - 2, stone)
  for (const s of [-1, 1]) for (let x = -12; x < 15; x += 3) k.beam([x, x % 2 ? low + 0.7 : deck - 0.5, s * (d / 2 - 1)], [x + 3, x % 2 ? deck - 0.5 : low + 0.7, s * (d / 2 - 1)], 0.24, white)
  k.prism(plan(-27, 34, 1.4, 3), deck, 1.3, RED, 'plain', '#9a9690')
  // The floor above: glass in the middle, and walls set back behind a terrace at both ends.
  k.box(-1.5, deck + 1.3, 0, 27, top - deck - 1.3, d - 2, pane, 'glass')
  k.box(18, deck + 1.3, 0, 12, top - deck - 1.3, d - 5, stone)
  k.box(-19, deck + 1.3, 0, 8, top - deck - 1.3, d - 5, stone)
  for (const s of [-1, 1]) {
    for (let x = -15; x <= 12; x += 3) k.box(x, deck + 1.3, s * (d / 2 - 1), 0.16, top - deck - 1.3, 0.16, white)
    for (const [a, b] of [[13, 23], [23, 32], [-25, -16]]) people(site, k.at([a, deck + 1.35, s * (d / 2 + 0.6)]), k.at([b, deck + 1.35, s * (d / 2 + 0.6)]), 111 + a + s, undefined, 0.8)
    k.beam([-25, deck + 2.3, s * (d / 2 + 1.2)], [-15, deck + 2.3, s * (d / 2 + 1.2)], 0.07, white)
    k.beam([12, deck + 2.3, s * (d / 2 + 1.2)], [32, deck + 2.3, s * (d / 2 + 1.2)], 0.07, white)
  }
  k.prism(plan(-29, 37, 2.2, 4), top, 1.3, RED, 'plain', '#b9b6ae')
  // On the roof stand a ribbed box, and a pavilion with a screen between red fins.
  k.box(5, top + 1.3, 0, 13, 2.3, 9, '#b6b2a6', 'shed', '#a5a196')
  k.box(20, top + 1.3, 0, 6, 2.9, 8, white)
  k.box(21, top + 4.2, 0, 12, 0.6, 13, '#8d9394')
  for (const s of [-1, 1]) k.box(20.5, top + 2, s * 4.1, 3.6, 1.7, 0.2, '#15181b')
  for (let i = 0; i < 5; i++) for (const x of [14.5, 27.5]) k.box(x, top + 1.3, -5 + i * 2.5, 1.6, 4, 0.5, RED)
  const spot = (x: number) => {
    const p = k.at([x, 0, 0])
    return new THREE.Vector2(p[0], p[2])
  }
  const ground = k.at([0, 0, 0])[1]
  return [
    { a: spot(-29), b: spot(37), wide: d + 3, low: ground + low - 0.1, high: ground + top + 6.2 },
    { a: spot(-25), b: spot(-13), wide: d - 2, low: ground, high: ground + low }, { a: spot(15), b: spot(33), wide: d - 2, low: ground, high: ground + low },
  ]
}

/** What the map has as houses, and something else stands in the place of: crowds on the hill, and what is built by hand above. */
const TAKEN: Pair[] = [[-244, 673], [-382, 164], [-370, 219], [-361, 250], [-348, 282], [54, -126], [36, -161], [131, -31], [-17, 161], [-143, 393], [-70, 265]]

function house(site: Site, b: Block): boolean {
  const { x, y: z } = b.box.getCenter(new THREE.Vector2())
  if (TAKEN.some(([u, v]) => Math.hypot(x - u, z - v) < 24)) return true
  // Guests of the teams and the sponsors, in low white pavilions outside the last corners.
  if (x > 70 && z < -230) {
    const { k, w, d } = plot(site, b)
    k.box(0, 0, 0, w, 3.4, d, '#4b555a', 'suite')
    k.box(0, 3.4, 0, w + 1.6, 0.5, d + 1.6, '#e2e4e2')
    return true
  }
  // Offices and workshops in the paddock.
  if (x > -300 && x < 240 && z > -170 && z < 320) return shed(site, b, '#d3d2cb', '#a9aaa6', Math.min(b.h, 7), b.h > 5 ? 'office' : 'shed')
  return false
}

/* ---------- What stands by the road ---------- */

/** Crowds on the grass, as laps, side, metres from the road and how full. */
const HILLS: Hill[] = [[64.6, 68.2, L, 46, 56, 0.9], [68.4, 71.2, L, 27, 50, 0.7], [56.2, 57.5, L, 30, 50, 0.7], [25, 28.5, L, 36, 48, 0.5], [36, 39, L, 56, 68, 0.5]]

/** A lift with a long arm and a camera on it. */
function cherry(site: Site, lap: number, off: number, turn: number) {
  const k = frame(site, lap).part(off, 0, 0, turn)
  k.box(0, 0.4, 0, 2.4, 1.6, 5, '#c0392b')
  for (const z of [-1.6, 1.6]) k.box(0, 0, z, 2.6, 0.9, 0.9, '#1b1c1e')
  k.beam([0, 2, 0], [2.4, 13, 0], 0.7, '#c0392b')
  k.beam([2.4, 13, 0], [-1.6, 20, 0], 0.55, '#e0a81c')
  k.box(-2.4, 20, 0, 1.8, 1.1, 1.2, '#33373a')
}

function build(site: Site): Span[] {
  const { course } = site
  lay(site, RIBBONS)
  const spans: Span[] = [...mainStand(site), places(site), ...overRoad(site)]
  control(site)
  lounge(site)
  steelHouse(site)
  // Canvas on lattice girders over the blocks at the twelfth corner, and a red roof on the stand opposite.
  const run = arc()
  spans.push(...canopy(site, run.slice(Math.round(run.length * 0.34), Math.round(run.length * 0.8)), { front: 12.6, back: 15, from: -0.1, to: 1.04, color: '#d9d4c6', under: '#c9c7c0', fascia: '#5b6064', post: '#5b6064', every: 3, both: true, bulge: 0.4 }))
  spans.push(...canopy(site, front(H, 14, R), { front: 9, back: 10.6, from: -0.12, to: 1.1, color: '#c9413f', under: '#8b8e90', fascia: RED, post: '#d5d8d8', every: 3 }))
  // The lattice girder along its front.
  const beam = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  const edge = run.slice(Math.round(run.length * 0.34), Math.round(run.length * 0.8)).map(({ near, far }) => near.clone().lerp(far, 0.02))
  const y = edge.reduce((sum, p) => sum + site.level(p.x, p.y), 0) / edge.length + 11
  for (let i = 0; i + 1 < edge.length; i++) for (const t of [0, 0.5]) {
    const [p, q] = [edge[i].clone().lerp(edge[i + 1], t), edge[i].clone().lerp(edge[i + 1], t + 0.5)]
    beam.beam([p.x, y, p.y], [q.x, y, q.y], 0.2, '#4b5053')
    beam.beam([p.x, y, p.y], [(p.x + q.x) / 2, y + 1.3, (p.y + q.y) / 2], 0.13, '#4b5053')
    beam.beam([(p.x + q.x) / 2, y + 1.3, (p.y + q.y) / 2], [q.x, y, q.y], 0.13, '#4b5053')
  }
  // Ribs below the canvas, from the front to the back.
  for (const { near, far } of run.slice(Math.round(run.length * 0.34), Math.round(run.length * 0.8))) {
    const [p, q] = [near.clone().lerp(far, 0.02), near.clone().lerp(far, 1)]
    beam.beam([p.x, y + 1.3, p.y], [q.x, y + 3.5, q.y], 0.22, '#4b5053')
  }
  // Gantries: dark blue before the ninth corner, green on the straight.
  spans.push(gantry(site, 60.15, ' ', NAVY, '#ffffff', '#4b5156', 6.2, 2.2), gantry(site, 97.3, 'GLISKANE', '#1c6b45', '#ffffff', '#c9cdcf', 6.4, 1.9))
  // The same name three times across the blue one.
  const over = frame(site, 60.15)
  for (const s of [-1, 1]) for (const x of [-5.8, 0, 5.8]) write(site, 'TORMELUND', 0.66, '#ffffff', (u, v) => over.at([x + u * s, 6.9 + v, s * 0.38]))
  // Names on the blue field.
  for (const [lap, off, turn] of [[17.9, 18, 20], [18.6, 19, 48], [19.35, 17.5, 56]] as const) {
    const p = at(course, lap, -off)
    groundName(site, 'BARNAQUAY', p.x, p.z, 4.6, turn, '#f4f4f0', 0.72, 1.2)
  }
  // Screens: one inside the last corners, and one in front of the steel house, clear of the way out of the pits.
  const [by, to] = [at(course, 8.9, 27), at(course, 5, -25)]
  spans.push(screen(facing(site, 196, -272, 120, -330)), screen(facing(site, by.x, by.z, to.x, to.z)))
  // A long kerb on the right of the back straight, from the ninth corner to the red house.
  for (let m = 64.3, i = 0; m < 71.9; m += 0.0665, i++) site.marks?.push({ color: i % 2 ? '#f0efea' : '#c8202b', soft: false, area: [[m, 5.5], [m + 0.0665, 5.5], [m + 0.0665, 6.9], [m, 6.9]].flatMap(([lap, off]) => {
    const p = at(course, lap, off)
    return [p.x, p.z]
  }) })
  cherry(site, 6.6, -19, 0.5)
  const tent = at(course, 6.9, -31)
  marquee(facing(site, tent.x, tent.z, 0, 300), 22, 12, '#d9cba8')
  for (const [x, z, w] of [[-205, -120, 9], [-176, -130, 7], [90, 268, 8], [-470, 772, 8], [110, -490, 9]] as const) if (site.free(x, z)) marquee(kitAt(site, x, z, 0.6, 0.8), w, 6, '#eeefec')
  hillside(site, HILLS, 7, CROWD, undefined, 0.3)
  const next = random(17)
  const umbrellas: Spot[] = HILLS.flatMap(([from, to, side, near, far, full]) => Array.from({ length: Math.round((to - from) * full * 7) }, () => {
    const p = at(course, from + (to - from) * next(), side * (near + (far - near) * next()))
    return { x: p.x, z: p.z, fx: -p.dz * side, fz: p.dx * side }
  }))
  shades(site, umbrellas.filter(({ x, z }) => site.free(x, z)), 19, ['#d8412f', '#2f7fc4', '#e9e7df', '#e0b030', '#3a9a5a'])
  // Red banners along the wall of the last corners.
  flags(site, Array.from({ length: 22 }, (_, i): Pair => {
    const p = at(course, 86.5 + i * 0.36, -34)
    return [p.x, p.z]
  }).filter(([x, z]) => site.free(x, z)), 0, 6, [RED, RED, '#e9e7df'])
  parked(site, -160, 340, 57, 40, 30, 0.8, 5)
  parked(site, -110, 20, 30, 90, 30, 0.6, 9)
  parked(site, 152, 134, 57, 190, 16, 0.7, 13)
  for (const [line, tall] of [[shifted(CREST, -3), 8], [shifted(CREST, -8), 4.5], [shifted(GROVE, 6), 5.5], [STRAIGHT, 6], [TWELFTH, 6], [LAST, 6]] as const) shade(site, line, tall, Math.round(Math.abs(line[0])))
  country(site)
  return spans
}

/** The towns in the valley, with red roofs close together, and the long sheds on their near side. */
function country(site: Site) {
  const next = random(53)
  villages(site, [[950, 1550, 220, 4], [-900, 1250, 150, 3], [170, 1800, 170, 4], [400, 2200, 230, 5], [-390, 1850, 200, 5]], next, ['#e6dccb', '#d9c3a5', '#efe9dd', '#d8b394', '#c9b8a4'], ['#b5573c', '#a84e35', '#c0664a', '#9c4a36'])
  // Blocks of flats among them, two to six floors high, in the colours of sand and brick: most where one looks over the ninth corner.
  for (let i = 0; i < 200; i++) {
    const [u, v] = [next(), next()]
    const [x, z] = i < 80 ? [-361 + (1650 + v * 1100) * (0.27 + u * 0.16), (1650 + v * 1100) * (0.96 - u * 0.05)] : i < 155 ? [-540 + u * 290, 1330 + v * 1250] : [300 + u * 1200, 1300 + v * 850]
    const turn = 0.5 + Math.floor(next() * 2) * 1.57
    kitAt(site, x, z, Math.sin(turn), Math.cos(turn)).box(0, -6, 0, 20 + next() * 30, 13 + next() * 14, 13, ['#f4eee2', '#d48a68', '#f1ebe0', '#e9cdb4', '#b9654a'][i % 5], 'house', i % 3 ? '#c4603f' : '#d9d2c6')
  }
  for (const [x, z, turn, w, d, tall, wall, roof] of [[640, 1150, 0.5, 170, 60, 11, '#c9cdcf', '#aeb4b8'], [820, 1020, 0.5, 120, 46, 10, '#dfe0dd', '#c3c7c9'], [470, 1300, 0.5, 130, 50, 10, '#d8641e', '#c9cdcf'], [1050, 1180, 0.5, 150, 54, 12, '#8f969b', '#9fa6aa'], [235, 1480, 0.39, 170, 44, 12, '#b9c0c6', '#8d99a6'], [60, 1330, 0.3, 90, 30, 8, '#d8641e', '#c9cdcf'], [-335, 1340, 0.03, 140, 40, 12, '#dfe0dd', '#9aa5b0'], [-760, 980, -0.4, 110, 46, 9, '#dfe0dd', '#c3c7c9'], [760, 1330, 0.5, 100, 16, 21, '#b98b6a', '#a9a59c'], [900, 1280, 0.5, 90, 16, 21, '#c49a78', '#a9a59c']] as const) {
    if (!site.free(x, z)) continue
    const k = kitAt(site, x, z, Math.sin(turn), Math.cos(turn))
    k.box(0, -4, 0, w, tall + 4, d, wall, tall > 15 ? 'house' : 'shed', roof)
  }
}

/* ---------- Trees ---------- */

const PINE = ['#74865a', '#687a4f', '#80915f']
const LEAF = ['#7d8e58', '#6f824e', '#8a9a62']
/** The wood behind the packed hill is the darkest. */
const DARK = ['#4d5d3a', '#465535', '#566640']
/** Lines that woods stand along: on the crest behind the packed hill, and between the back straight and the paddock. */
const CREST: Pair[] = [[-428, 106], [-416, 150], [-405, 197], [-396, 238], [-381, 262], [-370, 285], [-360, 305], [-334, 322]]
const GROVE: Pair[] = [[-318, 104], [-302, 78], [-268, 48], [-231, 28], [-189, 6], [-148, -15], [-108, -35], [-66, -56], [-24, -76], [8, -92]]
const STRAIGHT = [-58, 452, -102, 516, -142, 580, -186, 650]
const TWELFTH = [-186, -238, -193, -302, -165, -365, -113, -410, -42, -456]
const LAST = [92, -506, 174, -468, 254, -418, 334, -354]
/** Another line beside one, metres to the right of it. */
const shifted = (line: readonly Pair[], off: number) => line.flatMap(([x, z], i) => {
  const [[a, b], [c, d]] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]
  const long = Math.hypot(c - a, d - b)
  return [x - ((d - b) / long) * off, z + ((c - a) / long) * off]
})
/** Woods of pines with round crowns, and leaves below them that close the gaps between their trunks. */
const LINES: Line[] = [
  ...([-10, -3, 4] as const).map((off, i): Line => [5, 0.95 + (i % 2) * 0.12, 'pine', ...shifted(CREST, -off)]),
  ...([-7, 1, 7] as const).map((off): Line => [4.5, 0.85, 'broadleaf', ...shifted(CREST, -off)]),
  // Undergrowth at the edge, down to the backs of the crowd.
  ...([1, 5, 11] as const).map((off): Line => [2.6, 0.4, 'broadleaf', ...shifted(CREST, -off)]),
  ...([2, 10] as const).map((off, i): Line => [6.5, 0.72 + i * 0.08, i ? 'pine' : 'broadleaf', ...shifted(GROVE, off)]),
  [5, 0.46, 'broadleaf', ...shifted(GROVE, -2)],
  [6, 1, 'pine', -378, 306, -358, 318, -330, 330], [7, 1.1, 'pine', -386, 314, -360, 328, -328, 342], [5.5, 0.8, 'broadleaf', -382, 310, -358, 322, -330, 335],
  // Inside the ninth corner.
  [5, 0.85, 'pine', -312, 114, -300, 97], [5, 0.55, 'broadleaf', -308, 116, -296, 99],
  // Behind the long stands on the straight, and between them and the main one.
  [6, 0.66, 'pine', 8, 306, -24, 356, -60, 410], [6, 0.72, 'pine', -66, 440, -110, 506, -150, 570, -196, 640, -230, 700], [5, 0.62, 'broadleaf', ...STRAIGHT], [7, 0.75, 'pine', -58, 446, -102, 512, -142, 576, -188, 646],
  [5, 0.55, 'broadleaf', 4, 300, -6, 318, -14, 334], [6, 0.7, 'pine', 14, 296, 2, 318, -6, 336],
  // Round the back of the stands at the twelfth corner and the last ones.
  [6, 0.66, 'pine', -182, -240, -188, -300, -160, -360, -110, -404, -40, -450, 20, -488], [7, 0.72, 'pine', -194, -236, -200, -304, -170, -370, -116, -416, -44, -462], [5, 0.6, 'broadleaf', ...TWELFTH],
  [7, 0.66, 'pine', 90, -500, 170, -462, 250, -412, 330, -350, 380, -290], [8, 0.7, 'pine', 96, -512, 178, -474, 258, -424, 340, -360], [6, 0.6, 'broadleaf', ...LAST],
  // The bank above the back straight.
  [6, 0.62, 'broadleaf', -160, -130, -130, -150, -112, -152], [7, 0.6, 'pine', -240, -80, -200, -110, -170, -150],
  // Behind the hill outside the second and third corner.
  [6, 0.66, 'pine', -400, 812, -470, 790, -560, 806, -640, 776], [6, 0.66, 'pine', -330, 806, -270, 770, -240, 740], [5, 0.48, 'broadleaf', -398, 818, -470, 796, -560, 812, -640, 782],
]
const trees = (course: Course): Planted[] => planting(course, LINES, [[224, -292, 26, 15, 0.66, 'pine'], [20, 300, 9, 6, 0.6, 'broadleaf'], [-300, 400, 14, 9, 0.6, 'pine'], [-310, 560, 20, 14, 0.62, 'pine'], [-470, 660, 12, 7, 0.55, 'pine'], [60, -70, 10, 5, 0.5, 'broadleaf'], [-96, -128, 7, 5, 0.75, 'broadleaf']], 73, 15)
  .map(([x, z, size, kind], i): Planted => [x, z, size, kind, (x < -322 && z > 90 && z < 350 ? DARK : kind === 'pine' ? PINE : LEAF)[i % 3]])

/** The dark inside of a wood: ragged sheets between its rows, where no light falls and nobody looks through. */
function shade(site: Site, line: readonly number[], tall: number, seed: number) {
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  const next = random(seed)
  let last: P3 | undefined
  for (let i = 2; i < line.length; i += 2) {
    const [ax, az, bx, bz] = line.slice(i - 2, i + 2)
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 3))
    for (let j = last ? 1 : 0; j <= n; j++) {
      const [x, z] = [ax + ((bx - ax) * j) / n + next() - 0.5, az + ((bz - az) * j) / n + next() - 0.5]
      const y = site.level(x, z)
      const here: P3 = [x, y + tall * (0.6 + next() * 0.5), z]
      if (last && site.free(x, z)) k.quad([last[0], y - 2, last[2]], [x, y - 2, z], here, last, next() < 0.5 ? '#2a3822' : '#323f27')
      last = here
    }
  }
}

/* ---------- Mountains ---------- */

/** Wooded hills on the other side of the valley, a dark one close by, the blue Montseny with its peak behind the main stand, and the ridge in front of that. */
const RANGES: Range[] = [[3900, -50, 1750, '#3a5459', '#8a9a7c', 0.2, 0.72], [1750, -58, 450, '#26382a', '#45552f', 0.05, 0.6], [4900, -50, 1700, '#31526d', '#3a5a7a', 0], [4600, -58, 1080, '#2a4559', '#35536b', 0]]
/**
 * Their crests in metres above the circuit, from the Copernicus elevation model: what stands up to 5 km off, as seen from the ninth corner, a wooded hill 2 km off,
 * what stands further, and the lower ridge in front of the Montseny, both as seen from the end of the main straight.
 */
const CRESTS: Crests = [
  [[0, 118], [4.3, 51], [10.3, 1], [24.9, 11], [32.6, -2], [35.1, 17], [36, 4], [51.4, 10], [54.9, 1], [58.3, 6], [64.3, 43], [67.7, 49], [72, 80], [76.3, 67], [78, 91], [82.3, 95], [85.7, 127], [90, 151], [94.3, 147], [96.9, 188], [99.4, 213], [102, 200], [103.7, 221], [105.4, 210], [109.7, 151], [114, 168], [117.4, 152], [121.7, 155], [124.3, 119], [130.3, 143], [132.9, 171], [136.3, 180], [138, 146], [142.3, 117], [145.7, 119], [149.1, 138], [151.7, 110], [154.3, 109], [156, 121], [156.9, 141], [158, 117], [160, 170], [160.9, 168], [162.5, 185], [163.4, 201], [164.6, 241], [166.1, 265], [167, 249], [167.5, 236], [168.4, 224], [169.2, 224], [170.4, 206], [172.2, 194], [172.8, 171], [173.4, 175], [175.2, 144], [175.6, 140], [176.5, 116], [178.4, 177], [179.7, 197], [180.1, 199], [180.9, 190], [182.5, 143], [183.1, 136], [184.1, 131], [185.2, 115], [186.1, 115], [186.7, 107], [187.6, 107], [187.9, 111], [193.7, 143], [198, 144], [199.7, 134], [210.9, -21], [212.6, -34], [234, -4], [242.6, -6], [250.3, 12], [265.7, 7], [276.9, 27], [282.9, 21], [288.9, 42], [300, 42], [313.7, 73], [318, 62], [324, 72], [327.4, 58], [329.1, 68], [332.6, 59], [334.3, 70], [340.3, 44], [343.7, 49], [351.4, 29], [352.3, 43], [354, 128], [360, 118]],
  [[0, -62], [169.8, -62], [171, 2], [174.7, 30], [176.3, 27], [179.4, 16], [182, 24], [183, 22], [186.7, -21], [189.2, -62], [360, -62]],
  [[0, 143], [5.2, 146], [12.5, 230], [15.8, 253], [16.9, 234], [17, 237], [17.6, 250], [18.2, 257], [19, 267], [19.7, 269], [20.2, 279], [21.3, 291], [22.4, 286], [22.7, 290], [23, 279], [23.3, 264], [24, 274], [25, 248], [25.5, 258], [25.8, 255], [26.7, 233], [27, 230], [27.2, 218], [27.5, 200], [27.7, 195], [28.7, 171], [29.4, 185], [29.5, 186], [29.8, 181], [29.9, 183], [30.9, 220], [31.8, 254], [32.2, 275], [32.6, 285], [32.9, 297], [33, 299], [33.5, 295], [33.9, 307], [34.3, 298], [34.9, 302], [35.3, 292], [35.7, 288], [36.1, 292], [37, 271], [37.8, 257], [38.4, 256], [40.5, 235], [41.4, 218], [42.5, 205], [43.2, 182], [43.8, 179], [44.3, 158], [44.9, 146], [46.3, 88], [47, 86], [48.7, 45], [59.5, -7], [62, 20], [66.2, 40], [67.7, 73], [69.9, 60], [72.6, 113], [73.5, 104], [77, 131], [83, 78], [101, 133], [104, 122], [107, 150], [108, 150], [110, 102], [114, 80], [116, 27], [118, 51], [120, 58], [125, 44], [128, 92], [130, 82], [132, 36], [134, 39], [138, 87], [142, 14], [146, -9], [150, 23], [157, 13], [158.1, 156], [161, 265], [161.6, 273], [164.8, 229], [167.1, 257], [167.6, 270], [167.8, 272], [168.5, 264], [169.3, 263], [170.4, 246], [171.4, 242], [171.8, 247], [172.4, 263], [173.2, 257], [173.7, 273], [174, 276], [174.3, 271], [174.7, 256], [175.1, 249], [175.4, 252], [175.8, 248], [176.2, 239], [177.2, 234], [177.6, 240], [177.8, 240], [178.3, 227], [180, 200], [181, 179], [181.1, 177], [181.6, 187], [182.1, 174], [182.6, 189], [182.9, 191], [183.9, 170], [184.9, 166], [185.9, 137], [186.3, 133], [188.1, 165], [189.6, 163], [190.4, 149], [191, 166], [192, 77], [196, 96], [198, 63], [200, 109], [202, 103], [204, 62], [208, 38], [218, 105], [225, 129], [236, 103], [242, 146], [250, 129], [259, 142], [264, 111], [267, 113], [272, 94], [276, 59], [281, 107], [285, 127], [287, 124], [288, 144], [290, 131], [292, 153], [293, 134], [294, 136], [296, 193], [297, 208], [298, 187], [300, 170], [302, 66], [303, 34], [305, 14], [306, 31], [307, 65], [310, 207], [313, 239], [314, 210], [318, 185], [323, 197], [327, 182], [330, 192], [338, 142], [342, 175], [344, 238], [347, 234], [349, 251], [352, 210], [355, 203], [357, 215], [360, 143]],
  [[0, 137], [1.6, 123], [2.6, 133], [7.3, 212], [7.9, 230], [8.6, 207], [12.2, 249], [12.9, 242], [15, 261], [15.7, 253], [17, 266], [18.2, 264], [19.2, 273], [19.6, 272], [20, 282], [21.2, 258], [21.7, 263], [22.4, 262], [23, 251], [23.6, 258], [24, 254], [24.7, 270], [25.4, 271], [26.3, 248], [26.7, 241], [27.1, 244], [27.9, 227], [28.6, 224], [29, 215], [29.3, 217], [30, 203], [30.1, 202], [30.6, 209], [31.4, 201], [32.4, 177], [33.7, 156], [35.6, 119], [36.1, 115], [36.6, 108], [37.4, 84], [39.1, 85], [40, 92], [40.3, 89], [41.3, 62], [41.6, 57], [41.9, 59], [43.1, 56], [44.5, 61], [45, 57], [49.8, 49], [51.1, 57], [53.2, 40], [54.6, 37], [55.3, 46], [58.8, 24], [61.5, 23], [64.6, 94], [66, 112], [68.8, 111], [70.2, 89], [72.3, 93], [73.9, 126], [75, -36], [100, -43], [131, -18], [159, -50], [199, -40], [210, -51], [294, -6], [306, -14], [316, -4], [337, -13], [357, -39], [360, 137]],
]

/** Banks that people sit on: the line of their crests, metres from it where they are flat and where they end, and how high. */
const BANKS: readonly (readonly [line: Pair[], flat: number, end: number, tall: number, from?: number, to?: number])[] = [
  [[[-435, 124], [-423, 160], [-414, 205], [-408, 245], [-394, 302]], 14, 52, 9],
  [[[-286, -92], [-238, -114], [-190, -136], [-150, -150]], 26, 72, 5],
  // The steep one of grass right behind the road along the back straight.
  [[[-197, -83], [-157, -106], [-128, -122]], 27, 48, 5.5, 13, 27],
  [[[-134, -89], [-80, -118], [-26, -146]], 6, 20, 4.5, 13, 24],
]
function dunes(x: number, z: number, away: number): number {
  if (x > 0 || x < -500 || z > 370 || z < -240 || away < 9) return 0
  let high = 0
  for (const [line, flat, end, tall, from = 9, to = 34] of BANKS) {
    let near = Infinity
    for (let i = 0; i + 1 < line.length; i++) {
      const [[ax, az], [bx, bz]] = [line[i], line[i + 1]]
      const [ux, uz] = [bx - ax, bz - az]
      const t = Math.min(1, Math.max(0, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)))
      near = Math.min(near, (x - ax - ux * t) ** 2 + (z - az - uz * t) ** 2)
    }
    if (near < end * end) high = Math.max(high, tall * (1 - THREE.MathUtils.smoothstep(Math.sqrt(near), flat, end)) * THREE.MathUtils.smoothstep(away, from, to))
  }
  return high
}

const board = (lap: number, side: -1 | 1) => {
  if (lap > 95 || lap < 8) return side < 0 ? (Math.floor(lap * 2) % 2 ? 9 : 10) : 1
  // White walls without names, after the main stand and along the back straight.
  if (lap < 16.5) return side < 0 ? null : 1
  if (lap > 65.6 && lap < 72.5) return null
  if (lap > 62.3 && lap < 65.6 && side < 0) return 8
  if (lap > 55 && lap < 62) return side < 0 ? 4 : 1
  if (lap > 80 && lap < 86) return side > 0 ? 9 : 4
  // Yellow on both sides where they brake for the tenth corner.
  if (lap > 72.5 && lap < 76) return 8
  if (lap > 86 && lap < 94) return side < 0 ? 10 : 1
  return undefined
}

/** Inside the third corner the wall stands far back, behind the gravel, so that cameras outside see along the road past it. */
const wall = (lap: number, side: -1 | 1) => (side > 0 ? reach([[21, 29], [22, 36], [24, 36], [25.5, 17]], lap) : undefined)

const solids = (course: Course): Block[] => {
  const on = (lap: number, off: number, w: number, d: number, h: number) => {
    const p = at(course, lap, off)
    return solid(course, p.x, p.z, -p.dx, -p.dz, w, d, h)
  }
  return [on(99.35, 35, 22, 27, 27), on(6.95, 41, 24, 62, 17), on(5.75, 15.5, 5, 3, 36), solid(course, -143, 389, 0.82, 0.57, 48, 22, 19), on(72, -19, 12, 18, 15), on(72, 24, 19, 18, 15)]
}

export const CATALUNYA: Own = {
  gravel: GRAVEL, tarmac: [...TARMAC, ...BEDS], paint: PAINT, bare: [...TARMAC, ...BEDS], stands, solids, house, build, trees, dunes, board, pits, wall,
  mountains: { list: RANGES, share: CRESTS }, bridged: [72], cover: ['#1f8f5a', '#1d6fb8'], concrete: '#dcdcd6', walled: true,
}
