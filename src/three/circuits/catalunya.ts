import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import type { P3 } from '../landmark-kit'
import type { Range } from '../mountains'
import { FLOOR, frameAt, type PitTools } from '../pit-building'
import { random } from '../textures'
import type { Grandstand, Own, Paint, Planted, Site } from './own'
import { at, band, beside, flags, frame, front, gantry, grandstand, groundName, type Hill, hillside, kitAt, L, lane, lay, type Line, marquee, type Pair, patches, planting, plot, R, ribbon, shades, shed, type Spot, villages, write } from './parts'
import { canopy, facing, parked, people, screen, solid } from './pieces'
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
    // Three long ones after it, in front of the trees.
    ...([[8.2, 11.1], [11.8, 13.4], [13.6, 15.2]] as const).map(([a, b], i) => grandstand(course, beside(course, a, b, -21, 18), { ...some, tiers: one(1.8, 18, 8.4), seats: grey(7 + i), seed: 11 + i })),
    grandstand(course, front([[-227, 630], [-281, 712]], 18, L), { ...some, tiers: one(1.8, 18, 8.4), seats: grey(10), seed: 15 }),
    // The bank above the back straight, as packed as the hill at the ninth corner.
    grandstand(course, beside(course, 65.3, 67.9, -56, 22), { ...some, full: 0.96, concrete: '#6c6c3c', tiers: one(0.3, 22, 5.5), seats: patches(['#6f733d', '#7b7743'], 27, 9), seed: 33, pitch: 0.95 }),
    grandstand(course, arc(), { ...some, tiers: one(1.4, 22, 8.2), seats: grey(17), seed: 19 }),
    grandstand(course, front(HILL, 34, R), { ...some, full: 0.97, concrete: '#6c6c3c', tiers: one(0.3, 34, 10.5), seats: patches(['#6f733d', '#7b7743'], 23, 9), seed: 29, pitch: 0.95 }),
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

/** The red house across the back straight: a block on either side of the road, and two floors over it. */
function overRoad(site: Site): Span[] {
  const k = frame(site, 72)
  const d = 21
  const [low, storey] = [7.2, 3.6]
  const [a, b] = [-34, 35]
  const mid = (a + b) / 2
  for (const [x0, x1] of [[a + 2, -13], [14, b - 2]]) {
    k.box((x0 + x1) / 2, -1, 0, x1 - x0, low + 1, d - 3, '#c9c7c0', 'office')
  }
  for (let f = 0; f < 2; f++) {
    const y = low + f * storey
    const wide = b - a + f * 4
    k.box(mid, y, 0, wide, 0.7, d, '#55595c')
    k.box(mid, y + 0.5, 0, wide - 3, storey - 0.5, d - 5, '#3a474d', 'glass')
    for (const s of [-1, 1]) {
      k.box(mid, y - 0.1, s * (d / 2), wide, 1.3, 0.3, RED)
      for (let x = a + 3; x < b - 10; x += 10) people(site, k.at([x, y + 0.75, s * (d / 2 - 0.9)]), k.at([x + 9, y + 0.75, s * (d / 2 - 0.9)]), 111 + f * 7 + Math.round(x + s), undefined, 0.8)
    }
  }
  const top = low + storey * 2
  k.box(mid, top, 0, b - a + 7, 0.4, d + 3, '#d5d7d6')
  for (const s of [-1, 1]) k.box(mid, top, s * (d / 2 + 1.6), b - a + 7, 1, 0.3, RED)
  for (const x of [a - 1.5, b + 1.5]) k.box(x, top, 0, 0.3, 1, d + 3, RED)
  k.box(-20, top + 0.4, 0, 15, 3, 9, RED)
  const [p, q] = [k.at([a - 4, 0, 0]), k.at([b + 4, 0, 0])]
  const [here, there] = [new THREE.Vector2(p[0], p[2]), new THREE.Vector2(q[0], q[2])]
  const [u, v] = [k.at([-13, 0, 0]), k.at([14, 0, 0])]
  return [
    { a: here, b: there, wide: d + 3, low: p[1] + low - 0.3, high: p[1] + top + 3.5 },
    { a: here, b: new THREE.Vector2(u[0], u[2]), wide: d, low: p[1], high: p[1] + low }, { a: new THREE.Vector2(v[0], v[2]), b: there, wide: d, low: p[1], high: p[1] + low },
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
  country(site)
  return spans
}

/** The towns in the valley, with red roofs close together, and the long sheds on their near side. */
function country(site: Site) {
  const next = random(53)
  villages(site, [[900, 1500, 200, 5], [1200, 1700, 220, 6], [-900, 1250, 150, 3]], next, ['#e6dccb', '#d9c3a5', '#efe9dd', '#d8b394', '#c9b8a4'], ['#b5573c', '#a84e35', '#c0664a', '#9c4a36'])
  // Blocks of flats among them, three to six floors high, in the colours of sand and brick.
  for (let i = 0; i < 170; i++) {
    const [x, z] = [100 + next() * 1500, 1300 + next() * 720]
    const turn = 0.5 + Math.floor(next() * 2) * 1.57
    kitAt(site, x, z, Math.sin(turn), Math.cos(turn)).box(0, -6, 0, 28 + next() * 34, 18 + next() * 15, 13, ['#f2d9bf', '#f4eee2', '#e6b191', '#f1ebe0', '#dc9f80'][i % 5], 'house', i % 3 ? '#c4603f' : '#d9d2c6')
  }
  for (const [x, z, turn, w, d, tall, wall, roof] of [[640, 1150, 0.5, 170, 60, 11, '#c9cdcf', '#aeb4b8'], [820, 1020, 0.5, 120, 46, 10, '#dfe0dd', '#c3c7c9'], [470, 1300, 0.5, 130, 50, 10, '#d8641e', '#c9cdcf'], [1050, 1180, 0.5, 150, 54, 12, '#8f969b', '#9fa6aa'], [300, 1420, 0.5, 90, 44, 9, '#e4e6e6', '#b9bec1'], [-760, 980, -0.4, 110, 46, 9, '#dfe0dd', '#c3c7c9'], [760, 1330, 0.5, 100, 16, 21, '#b98b6a', '#a9a59c'], [900, 1280, 0.5, 90, 16, 21, '#c49a78', '#a9a59c']] as const) {
    if (!site.free(x, z)) continue
    const k = kitAt(site, x, z, Math.sin(turn), Math.cos(turn))
    k.box(0, -4, 0, w, tall + 4, d, wall, tall > 15 ? 'house' : 'shed', roof)
  }
}

/* ---------- Trees ---------- */

const PINE = ['#7f8f5c', '#748655', '#8a9964']
/** Pines with round crowns, close together behind the stands and the crowds. */
const LINES: Line[] = [
  [6, 1, 'pine', -424, 112, -411, 152, -401, 195, -395, 235, -382, 300], [6, 1.1, 'pine', -434, 116, -420, 156, -410, 199, -403, 240, -390, 306], [7, 1, 'pine', -446, 124, -430, 164, -419, 206, -411, 248, -398, 314],
  [6, 1, 'pine', -378, 306, -358, 318, -330, 330], [7, 1.1, 'pine', -386, 314, -360, 328, -328, 342],
  // Bushes fill the gaps below their crowns.
  [6, 0.5, 'broadleaf', -417, 108, -404, 154, -394, 198, -388, 238, -375, 304],
  // Behind the long stands on the straight, and between them and the main one.
  [7, 0.6, 'pine', 8, 306, -24, 356, -60, 410], [7, 0.66, 'pine', -66, 440, -110, 506, -150, 570, -196, 640, -230, 700], [8, 0.6, 'broadleaf', -58, 452, -102, 516, -142, 580, -186, 650],
  [5, 0.55, 'broadleaf', 4, 300, -6, 318, -14, 334],
  // Round the back of the stands at the twelfth corner and the last ones.
  [8, 0.62, 'pine', -182, -240, -188, -300, -160, -360, -110, -404, -40, -450, 20, -488], [8, 0.66, 'pine', -194, -236, -200, -304, -170, -370, -116, -416, -44, -462],
  [8, 0.62, 'pine', 90, -500, 170, -462, 250, -412, 330, -350, 380, -290], [9, 0.66, 'pine', 96, -512, 178, -474, 258, -424, 340, -360],
  // The bank above the back straight.
  [7, 0.6, 'broadleaf', -160, -130, -130, -150, -112, -152], [9, 0.55, 'pine', -240, -80, -200, -110, -170, -150],
  // Behind the hill outside the second and third corner.
  [8, 0.62, 'pine', -400, 812, -470, 790, -560, 806, -640, 776], [8, 0.62, 'pine', -330, 806, -270, 770, -240, 740],
]
const trees = (course: Course): Planted[] => planting(course, LINES, [[224, -292, 26, 15, 0.66, 'pine'], [20, 300, 9, 6, 0.6, 'broadleaf'], [-300, 400, 14, 9, 0.6, 'pine'], [-310, 560, 20, 14, 0.62, 'pine'], [-470, 660, 12, 7, 0.55, 'pine'], [60, -70, 10, 5, 0.5, 'broadleaf']], 73, 15)
  .map(([x, z, size, kind], i): Planted => [x, z, size, kind, kind === 'pine' ? PINE[i % 3] : '#96a86c'])

/* ---------- Mountains ---------- */

/** Wooded hills on the other side of the valley to the south east, and the blue Montseny far off in the north east. */
const RANGES: Range[] = [[3900, 30, 900, '#40604f', '#7f9468', 0.16], [7600, -40, 1750, '#44648a', '#6c879c', 0], [1750, -58, 190, '#2b3f29', '#55663a', 0.05]]
const bump = (bearing: number, peak: number, wide: number) => Math.max(0, 1 - ((((bearing - peak + 540) % 360) - 180) / wide) ** 2)
const share = (bearing: number, range = 0) => [Math.max(0.12, bump(bearing, 158, 75), 0.55 * bump(bearing, 250, 60), 0.4 * bump(bearing, 28, 80), bump(bearing, 29, 24)), Math.max(0.2, bump(bearing, 32, 55), 0.5 * bump(bearing, 330, 50), 0.34 * bump(bearing, 170, 90)), bump(bearing, 204, 27)][range]

/** Banks that people sit on: the line of their crests, metres from it where they are flat and where they end, and how high. */
const BANKS: readonly (readonly [line: Pair[], flat: number, end: number, tall: number])[] = [
  [[[-435, 124], [-423, 160], [-414, 205], [-408, 245], [-394, 302]], 14, 52, 9],
  [[[-286, -92], [-238, -114], [-190, -136], [-150, -150]], 26, 72, 5],
]
function dunes(x: number, z: number, away: number): number {
  if (x > -60 || x < -500 || z > 370 || z < -240 || away < 9) return 0
  let high = 0
  for (const [line, flat, end, tall] of BANKS) {
    let near = Infinity
    for (let i = 0; i + 1 < line.length; i++) {
      const [[ax, az], [bx, bz]] = [line[i], line[i + 1]]
      const [ux, uz] = [bx - ax, bz - az]
      const t = Math.min(1, Math.max(0, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)))
      near = Math.min(near, (x - ax - ux * t) ** 2 + (z - az - uz * t) ** 2)
    }
    if (near < end * end) high = Math.max(high, tall * (1 - THREE.MathUtils.smoothstep(Math.sqrt(near), flat, end)))
  }
  return high * THREE.MathUtils.smoothstep(away, 9, 34)
}

const board = (lap: number, side: -1 | 1) => {
  if (lap > 95 || lap < 8) return side < 0 ? (Math.floor(lap * 2) % 2 ? 9 : 10) : 1
  // White walls without names, after the main stand and along the back straight.
  if (lap < 16.5) return side < 0 ? null : 1
  if (lap > 65.6 && lap < 72.5) return null
  if (lap > 62.3 && lap < 65.6 && side < 0) return 8
  if (lap > 55 && lap < 62) return side < 0 ? 4 : 1
  if (lap > 80 && lap < 86) return side > 0 ? 9 : 4
  if (lap > 72.5 && lap < 76) return side < 0 ? 9 : 10
  if (lap > 86 && lap < 94) return side < 0 ? 10 : 1
  return undefined
}

const solids = (course: Course): Block[] => {
  const on = (lap: number, off: number, w: number, d: number, h: number) => {
    const p = at(course, lap, off)
    return solid(course, p.x, p.z, -p.dx, -p.dz, w, d, h)
  }
  return [on(99.35, 35, 22, 27, 27), on(6.95, 41, 24, 62, 17), on(5.75, 15.5, 5, 3, 36), solid(course, -143, 389, 0.82, 0.57, 48, 22, 19), on(72, -23, 23, 21, 16), on(72, 25, 22, 21, 16)]
}

export const CATALUNYA: Own = {
  gravel: GRAVEL, tarmac: [...TARMAC, ...BEDS], paint: PAINT, bare: [...TARMAC, ...BEDS], stands, solids, house, build, trees, dunes, board, pits,
  mountains: { list: RANGES, share, hazy: true }, bridged: [72], cover: ['#1f8f5a', '#1d6fb8'], concrete: '#dcdcd6', walled: true,
}
