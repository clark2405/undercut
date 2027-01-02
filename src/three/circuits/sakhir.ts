import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import { AD } from '../env-textures'
import type { P3 } from '../landmark-kit'
import { random } from '../textures'
import { areasOf, treesOf } from './land'
import type { Band, Grandstand, Own, Paint, Planted, Site } from './own'
import { at, band, front, frame, grandstand, kitAt, L, mark, marquee, type Pair, planting, plot, R, write } from './parts'
import { behind, facing, parked, people, reach, screen, sheet } from './pieces'
import { CLOTH, control, hallSolids, pits, plates, SAND, sails, STEEL, tower, TOWER, villa, wheel } from './sakhir-halls'
import { SAKHIR_LAND } from './sakhir-land'
import type { Tier } from './terrace'

/**
 * Sakhir at night. A picture from a satellite, laid onto the map, gives the places; heights, shapes
 * and colours come from photographs taken from the ground and from the round tower.
 */

const [CREAM, GREEN, BLUE, NAVY, TEAL, YELLOW] = ['#a2855a', '#2c4427', '#2f7cbd', '#1a2342', '#128a7c', '#e3b018']

type Reach = readonly (readonly [lap: number, off: number])[]

/** Paint in the colour of sand beside the road, in metres from its middle. */
const SANDY: readonly Band[] = [
  band(R, [17, 14, 17], [17.4, 8.4, 32], [18, 8.4, 34], [18.6, 8.4, 54], [19.5, 8.4, 42], [20.3, 8.4, 28], [21.1, 8.4, 17], [27.2, 8.4, 15]),
  band(R, [27.9, 8, 13], [28.5, 11, 27], [29.5, 12.5, 28], [30.5, 10.5, 22], [31.6, 8.6, 14], [32.6, 8, 17], [33.1, 8, 32], [33.8, 8, 70], [34.5, 8, 75], [35.2, 8, 71], [35.8, 8, 50], [36.2, 8, 34], [36.4, 8, 12]),
  band(R, [36.6, 8, 12], [37, 8, 31], [37.6, 8, 46], [38.4, 8, 50], [39.2, 8, 47], [40, 8, 34], [40.7, 8, 17]),
  band(R, [41.9, 8, 11], [42.5, 8.4, 16], [47, 8.4, 15], [48, 8.4, 11]),
  band(R, [50.5, 8, 15], [51.4, 8, 20], [53, 8, 16.5], [62.6, 8, 15.5]),
  band(R, [68, 8, 20], [68.6, 8.4, 26], [70, 8.4, 24], [71.5, 8.4, 20], [72.5, 8.4, 22], [74, 8.4, 22], [75, 8, 20], [76.4, 8, 20], [77.5, 8, 11]),
  band(R, [79.6, 8, 11], [80.4, 8, 18], [87.6, 8, 17]), band(R, [88.9, 8, 18], [89.7, 8, 20], [90.2, 9, 27], [91.5, 9, 25], [92, 8, 26], [93.5, 8, 16], [94.5, 8, 11]),
  band(L, [16.8, 8, 10], [17, 11, 18], [17.4, 18, 30.6], [18, 25, 34.5], [18.4, 24.4, 37], [18.7, 24, 34.5], [19.2, 16, 30.5], [19.6, 10, 27.4], [19.7, 8.4, 26.7], [21.1, 8.4, 18], [22, 8.4, 15], [27, 8, 14]),
  band(L, [33, 8, 42], [33.5, 8, 22], [33.8, 8, 9]),
  band(L, [42.2, 9, 20], [42.8, 8.4, 25], [43.6, 8.4, 24], [44.6, 8.4, 16], [49.4, 8.4, 16], [49.9, 8, 13]),
  band(L, [50.6, 8, 14], [51, 8, 18], [62.5, 8, 16], [63.9, 8, 14], [66, 8.4, 20], [67.5, 8.4, 14], [67.9, 8, 10]),
  band(L, [75.7, 8, 12], [76, 8.4, 25], [77.5, 8.4, 24], [79, 8.4, 15], [80.5, 8.4, 18], [82, 8.4, 14], [87.9, 8, 14]),
  band(L, [91, 14, 30], [91.4, 14, 62], [92, 11, 50], [92.8, 8.4, 35], [93.5, 8.4, 20], [94.5, 8, 12], [95.2, 8, 9]),
]
/** The two lenses of tarmac beside the road after turn 2. The sand begins behind them. */
const LENSES: readonly Band[] = [band(L, [17, 8.4, 11], [17.4, 8.4, 18], [18, 8.4, 25], [18.7, 8.4, 24], [19.2, 8.4, 16], [19.6, 8.4, 10])]
/** Green paint beside the straight and round turn 1. */
const GREENS: readonly Band[] = [
  band(L, [0, 6.6, 14.6], [7, 7, 14.4], [12.6, 8, 12.4], [13, 8, 9.5]), band(L, [96, 6.8, 14.4], [99.99, 6.6, 14.6]), band(R, [9.6, 8, 12], [10.6, 8, 14], [11.4, 8, 20], [12, 9, 34], [12.5, 10, 46]),
  band(L, [14.4, 9, 12], [15, 8, 13], [16.6, 8, 13]),
]

/** The field of blue and turquoise triangles inside turns 5 to 8, in metres on the map. */
const FIELD: readonly Pair[] = [[605, -456], [593, -421], [543, -366], [473, -320], [302, -240], [277, -235], [282, -250], [307, -285], [357, -356], [402, -396], [442, -414], [523, -411], [563, -431], [578, -451]]
const within = (ring: readonly Pair[], x: number, z: number) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[a, b], [c, d]] = [ring[i], ring[j]]
    if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) hit = !hit
  }
  return hit
}
const FACETS = ['#3f6a76', '#4a7d80', '#5c8f8c', '#3d5c7c', '#4b7488', '#6a9a94', '#38606e']
function facets(): Paint[] {
  const next = random(17)
  const step = 27
  const out: Paint[] = [{ color: '#43707a', soft: false, area: FIELD.flat() }]
  const p = (i: number, j: number): Pair => [270 + i * step + (j % 2) * step * 0.5, -460 + j * step * 0.9]
  for (let i = -1; i < 14; i++) for (let j = 0; j < 10; j++) {
    const odd = j % 2 ? 1 : 0
    for (const t of [[p(i, j), p(i + 1, j), p(i + odd, j + 1)], [p(i + 1, j), p(i + 1 + odd, j + 1), p(i + odd, j + 1)]]) {
      const color = FACETS[Math.floor(next() * FACETS.length)]
      if (t.every(([x, z]) => within(FIELD, x, z))) out.push({ color, soft: false, area: t.flat() })
    }
  }
  return out
}

const PANEL: readonly Pair[] = [[20, -823], [18.5, -792], [-1.5, -792], [-1.5, -816]]
const PAINT: Paint[] = [
  ...areasOf(SAKHIR_LAND).map((p) => ({ ...p, strength: 0.95 })),
  ...SANDY.map((b): Paint => ({ color: CREAM, soft: false, band: b })),
  ...LENSES.map((b): Paint => ({ color: '#2a2a2c', soft: true, band: b })),
  ...GREENS.map((b): Paint => ({ color: GREEN, soft: false, band: b })),
  ...facets(),
  ...([['#a8323a', 6.3, 6.8], ['#cfd0cc', 6.8, 7.2], ['#a8323a', 7.2, 7.7]] as const).map(([color, a, b]): Paint => ({ color, soft: false, band: band(R, [0, a, b], [4, a, b], [7.4, a + 0.3, b + 0.2]) })),
  { color: '#4a4b4c', soft: false, wide: 9, path: [581, -451, 573, -416, 543, -381, 513, -366, 463, -371, 408, -384] },
]

const deck = (lift: number, deep: number, rise: number, walk = 1): Tier => ({ deep, rise, lift, walk })
const FANS = ['#ecebe7', '#f1efe9', '#1c1e22', '#e6e4dd', '#c4161c', '#2b2e33', '#24304a', '#55595f', '#e0dccf', '#1b6b62']

/** The two stands under cloth: along the straight, and back to back with the paddock, looking over the drag strip. */
const MAIN: readonly Pair[] = [[-59.1, -130.1], [-45.5, -480.4]]
const EAST: readonly Pair[] = [[122.9, -479.1], [112.3, -234.2]]
const main = () => front(MAIN, 19, L)
const east = () => front(EAST, 17, R)
/** The stands under white roofs: along the straight to turn 1, outside turns 2 and 3, and outside the last two corners. */
const ROOFED: readonly { line: readonly Pair[]; side: -1 | 1; lift: number; bays: number }[] = [
  { line: [[-45.9, -645.7], [-37.7, -851]], side: L, lift: 2.6, bays: 14 },
  { line: [[92.5, -870.3], [160.5, -859.9]], side: L, lift: 1.4, bays: 5 },
  { line: [[175.3, -866.4], [243.3, -855.9]], side: L, lift: 1.4, bays: 5 },
  { line: [[256.5, -862.2], [324.6, -852]], side: L, lift: 1.4, bays: 5 },
  { line: [[144.5, 330.4], [203.6, 297.2]], side: R, lift: 1.4, bays: 5 },
  { line: [[0.2, 406], [61.8, 372.4]], side: R, lift: 1.4, bays: 5 },
]

function stands(course: Course): Grandstand[] {
  const base = { shirts: FANS, share: 0.5, full: 0.93, level: true }
  // Grey blue seats, with a yellow one here and there.
  const grey = (along: number, row: number) => (random(Math.floor(along / 9) * 17 + Math.floor(row * 9))() < 0.06 ? '#c9a63a' : '#74839a')
  return [
    grandstand(course, main(), { ...base, concrete: '#b9a988', tiers: [deck(2.4, 17.6, 9.2, 1.4)], seats: grey, seed: 5, more: 6 }),
    grandstand(course, east(), { ...base, concrete: '#b9a988', tiers: [deck(2.4, 15.6, 8.4, 1.4)], seats: grey, seed: 6, more: 6, full: 0.85 }),
    ...ROOFED.map(({ line, side, lift }, i) => grandstand(course, front(line, 17, side), { ...base, concrete: '#8a8d8e', tiers: [deck(1.6, 15.6, 7.4, 1.4)], seats: () => '#1e2946', seed: 11 + i, more: 4, lifted: lift })),
  ]
}

/** Waves in two blues across the sandy paint on both sides of the back straight, and on the walls behind it. */
function waves(site: Site) {
  const { course, marks } = site
  const next = random(29)
  for (const [side, from, to, far] of [[R, 51.2, 62.4, 15.2], [L, 51, 63.4, 15.4]] as const) for (let lap = from, i = 0; lap < to; i++) {
    const long = 0.16 + next() * 0.3
    const lean = (next() - 0.4) * 0.5
    const color = i % 3 === 1 ? '#34457c' : BLUE
    const [low, high] = next() < 0.35 ? [8.6, 11 + next() * 2] : [9 + next() * 3, far]
    const p = (a: number, off: number): number[] => {
      const q = at(course, lap + a, side * off)
      return [q.x, q.z]
    }
    const n = 5
    const edge = (add: number, out: number) => Array.from({ length: n + 1 }, (_, j) => {
      const f = out > 0 ? j / n : 1 - j / n
      return p(add + lean * f + Math.sin(f * 2.6 + i) * 0.07, low + (high - low) * f)
    }).flat()
    marks?.push({ color, soft: false, area: [...edge(0, 1), ...edge(long * (0.6 + next() * 0.4), -1)] })
    lap += long + 0.12 + next() * 0.3
  }
}

/** The edge of the higher ground inside turns 9 to 13, on the map: a bank of broken rock towards turns 8 to 10. */
const BANK: readonly Pair[] = [[427, -283], [392, -252], [330, -222], [303, -213], [268, -182], [238, -155], [207, -142], [200, -96], [193, -30], [191, 16]]
const HIGH: readonly Pair[] = [...BANK, [222, 30], [272, 26], [307, -6], [330, -86], [360, -150], [390, -212]]
function bank(site: Site) {
  const k = kitAt(site, 0, 0, 0, 1, site.bright * 1.25, 0)
  const next = random(61)
  const line = new THREE.CatmullRomCurve3(BANK.map(([x, z]) => new THREE.Vector3(x, 0, z)))
  const n = 190
  const rows = Array.from({ length: n + 1 }, (_, i) => {
    const [p, t] = [line.getPointAt(i / n), line.getTangentAt(i / n)]
    // Three ragged steps up, away from the road.
    return [[0, -0.6], [1.1, 2.1], [1.9, 4.2], [4.2, 6]].map(([out, up], j): P3 => {
      const far = out + (next() - 0.5) * 1.1
      const [x, z] = [p.x - t.z * -far, p.z + t.x * -far]
      return [x, site.level(p.x - t.z * 3, p.z + t.x * 3) + up * Math.min(1, i / 9, (n - i) / 9) + (j ? (next() - 0.5) * 0.8 : 0), z]
    })
  })
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) {
    const q = [rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]] as const
    const color = next() < 0.14 ? '#6f5838' : ['#b2945f', '#a38552', '#bd9f6a', '#a98b58', '#957848'][Math.floor(next() * 5)]
    k.quad(q[0], q[1], q[2], q[3], color)
    k.quad(q[3], q[2], q[1], q[0], color)
  }
}

/** The flat edge of the higher desert far off in the east, as the stand beside the back straight sees it, with two cones of spoil in front. */
function ridge(site: Site) {
  const k = kitAt(site, 0, 0, 0, 1, site.bright * 0.7, 0)
  const next = random(71)
  const n = 110
  const rows = Array.from({ length: n + 1 }, (_, i) => {
    const turn = -0.16 + (i / n) * 1.62
    // Gullies cut into it, no two alike.
    const out = next() * 30
    return [[1210 - out, -6], [1232 - out * 0.7, 15 + next() * 6], [1262, 33 + next() * 1.6 - (i < 9 ? (9 - i) * 2.4 : 0)]].map(([r, y]): P3 => [130 + Math.cos(turn) * r, y, -350 + Math.sin(turn) * r])
  })
  for (let i = 0; i < n; i++) for (const j of [0, 1]) k.quad(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1], j ? ['#9d8053', '#a5885a', '#957a4f'][Math.floor(next() * 3)] : ['#8a6f46', '#92764b', '#826941'][Math.floor(next() * 3)])
  for (const [x, z, r, tall] of [[1010, 20, 62, 30], [1030, 128, 74, 33]]) k.round(x, -3, z, [[r, 0], [r * 0.5, tall * 0.56], [1, tall]], '#b3935f', 12)
}

/** A board across the road on two towers of open steel, in one colour or in two halves. */
function sign(site: Site, lap: number, text: string, colors: readonly [string, string], low: number, tall: number, foot?: number): Span[] {
  const { left, right } = site.course.edges((((lap / 100) % 1) + 1) % 1)
  const k = frame(site, lap)
  const [a, b] = [-left - 5, foot ?? right + 5]
  for (const x of [a, b]) {
    // On the wall of the pits there is only room for a post.
    if (x === foot) {
      k.box(x, 0, 0, 0.3, low + tall, 0.5, '#a7adb0')
      continue
    }
    for (const u of [-0.8, 0.8]) for (const v of [-0.8, 0.8]) k.box(x + u, 0, v, 0.16, low + tall, 0.16, '#a7adb0')
    for (let y = 0; y + 1.7 < low + tall; y += 1.7) for (const v of [-0.8, 0.8]) k.beam([x - 0.8, y, v], [x + 0.8, y + 1.7, v], 0.1, '#a7adb0')
  }
  const m = (a + b) / 2
  for (const [i, color] of colors.entries()) k.box(i ? (m + b) / 2 : (a + m) / 2, low, 0, (b - a) / 2, tall, 0.9, color)
  // Names stay inside their half of the board.
  const size = Math.min(tall * 0.5, (b - a) / 2 / (text.length * 0.95))
  for (const s of [-1, 1]) for (const c of [(a + m) / 2, (m + b) / 2]) write(site, text, size, '#f0f1f0', (u, v) => k.at([c + u * s, low + tall * 0.26 + v, s * 0.48]))
  const [p, q] = [k.at([a, 0, 0]), k.at([b, 0, 0])]
  const across = (from: number, to: number, under: number): Span => {
    const [c, d] = [from, to].map((f) => new THREE.Vector2(p[0] + (q[0] - p[0]) * f, p[2] + (q[2] - p[2]) * f))
    return { a: c, b: d, wide: 2, low: p[1] + under - 0.1, high: p[1] + low + tall + 0.1 }
  }
  // A camera right behind a tower would see nothing but steel.
  const thick = 1 / (b - a)
  return [across(0, 1, low), across(-thick, thick, -1), ...(foot ? [] : [across(1 - thick, 1 + thick, -1)])]
}

const LAMP = new THREE.Color('#fff3dc').multiplyScalar(4)
/** Very tall poles all over the circuit, each with rows of square lamps at the top that look down at the road. */
function masts(site: Site): Span[] {
  const { course } = site
  const spans: Span[] = []
  const many = 58
  for (let i = 0; i < many; i++) {
    const lap = (i / many) * 100 + 0.7
    const side = i % 2 ? 1 : -1
    // The inside of turn 1 stays clear for its panel.
    if (side === 1 && lap > 11 && lap < 15) continue
    const off = (behind(SANDY, 7)(lap, side) ?? 17) + 7
    const p = at(course, lap, side * Math.min(off, 46))
    if (!site.free(p.x, p.z) || course.survey(p.x, p.z).away < 15) continue
    const c = at(course, lap, 0)
    const k = facing(site, p.x, p.z, c.x, c.z)
    const tall = 31 + (i % 4) * 1.5
    k.prism([[-0.36, -0.36], [0.36, -0.36], [0.36, 0.36], [-0.36, 0.36]], 0, tall, '#8d908e', 'plain', '#8d908e', [[-0.18, -0.18], [0.18, -0.18], [0.18, 0.18], [-0.18, 0.18]])
    for (let r = 0; r < 4; r++) {
      const y = tall - 0.2 - r * 1.15
      k.box(0, y - 0.12, 0.25, 5, 0.14, 0.14, '#3a3f41')
      for (let j = 0; j < 5; j++) {
        const x = (j - 2) * 1.05
        k.quad([x + 0.45, y - 0.2, 0.3], [x - 0.45, y - 0.2, 0.3], [x - 0.45, y + 0.6, 0.1], [x + 0.45, y + 0.6, 0.1], '#2a2e30')
        site.lamps.quad(k.at([x - 0.42, y - 0.24, 0.5]), k.at([x + 0.42, y - 0.24, 0.5]), k.at([x + 0.42, y + 0.56, 0.3]), k.at([x - 0.42, y + 0.56, 0.3]), LAMP)
      }
    }
    // The glare below the rows, which shows from every side.
    for (const r of [0, 2]) {
      const y = tall - 0.5 - r * 1.15
      for (const s of [-1, 1]) site.lamps.quad(k.at([-2.5 * s, y, 0.32]), k.at([2.5 * s, y, 0.32]), k.at([2.5 * s, y + 0.3, 0.32 - s * 0.3]), k.at([-2.5 * s, y + 0.3, 0.32 - s * 0.3]), LAMP)
    }
    site.glows?.push(k.at([0, tall - 1.8, 1]))
    spans.push({ a: new THREE.Vector2(p.x - 0.2, p.z), b: new THREE.Vector2(p.x + 0.2, p.z), wide: 5, low: p.y - 1, high: p.y + tall })
  }
  return spans
}

/** Arms that lean out from the blocks of stone over the garages, each with two rows of lamps across its head. */
function arms(site: Site): Span[] {
  return [0, 4, 8, 12, 16, 20].flatMap((i) => [-1, 1].map((s): Span => {
    const k = kitAt(site, -19.2 + i * 0.74, -153.4 - i * 17.15 + s * 4.6, -1, 0)
    const head: P3 = [1.5, 20.4, 3.4]
    k.beam([0, 11.4, -1], head, 0.34, '#d5d8d7')
    for (const z of [0, 1]) {
      k.box(head[0], head[1] + z * 0.9, head[2] - 0.15, 4.6, 0.14, 0.14, '#d5d8d7')
      for (let j = -2; j <= 2; j++) site.lamps.quad(k.at([head[0] + j * 0.95 - 0.38, head[1] + z * 0.9 - 0.3, head[2] + 0.1]), k.at([head[0] + j * 0.95 + 0.38, head[1] + z * 0.9 - 0.3, head[2] + 0.1]), k.at([head[0] + j * 0.95 + 0.38, head[1] + z * 0.9 + 0.35, head[2] - 0.05]), k.at([head[0] + j * 0.95 - 0.38, head[1] + z * 0.9 + 0.35, head[2] - 0.05]), LAMP)
    }
    site.glows?.push(k.at([head[0], head[1], head[2] + 0.5]))
    const [a, b] = [k.at([-1, 0, 1]), k.at([4, 0, 1])]
    return { a: new THREE.Vector2(a[0], a[2]), b: new THREE.Vector2(b[0], b[2]), wide: 5, low: a[1] + 11, high: a[1] + 22 }
  }))
}

/** Big screens between the tower and the paddock, towards the stands at turns 2 and 3. */
const SCREENS: readonly (readonly [x: number, z: number, tx: number, tz: number])[] = [[112, -628, 190, -800], [124, -614, 190, -800]]

/** A white tent with a peak, as the stalls behind the main stand have. */
function stall(site: Site, x: number, z: number, size: number, color: string) {
  const k = kitAt(site, x, z)
  const [s, h] = [size / 2, 2.6]
  for (const q of [-1, 1]) for (const r of [-1, 1]) k.box(q * (s - 0.1), 0, r * (s - 0.1), 0.12, h, 0.12, STEEL)
  const c = (r: number, y: number, n: number): P3 => [[-1, 1, 1, -1][n % 4] * r, y, [-1, -1, 1, 1][n % 4] * r]
  for (let j = 0; j < 4; j++) {
    sheet(k, [c(s, h, j), c(s, h, j + 1), c(s * 0.34, h + size * 0.24, j + 1), c(s * 0.34, h + size * 0.24, j)], color)
    sheet(k, [c(s * 0.34, h + size * 0.24, j), c(s * 0.34, h + size * 0.24, j + 1), c(0.06, h + size * 0.72, j + 1), c(0.06, h + size * 0.72, j)], color)
  }
}

/** The low white wall between the back straight and the drag strip, with a striped mark in red every so often. */
function dragWall(site: Site) {
  const [a, b] = [[150, -560], [133, 55]] as const
  const n = 41
  for (let i = 0; i < n; i++) {
    const [x, z] = [a[0] + ((b[0] - a[0]) * (i + 0.5)) / n, a[1] + ((b[1] - a[1]) * (i + 0.5)) / n]
    if (site.course.survey(x, z).away < 16.5) continue
    const k = kitAt(site, x, z, -1, -0.0276)
    k.box(0, -0.3, 0, (b[1] - a[1]) / n, 1.25, 0.35, '#cfd0cc')
    if (i % 7 === 3) for (const s of [-0.5, 0.5]) k.quad([s - 0.3, 0, 0.19], [s, 0, 0.19], [s + 0.3, 0.95, 0.19], [s, 0.95, 0.19], '#b3202b')
  }
}

/** The long wall left of the back straight, in the colour of sand with patches of two blues, as the paint in front of it. */
const SANDWALL = { from: 52.6, to: 63.2, off: 17 }
function sandWall(site: Site) {
  const next = random(67)
  const each = 0.11
  let [left, color] = [0, CREAM]
  for (let lap = SANDWALL.from; lap < SANDWALL.to; lap += each) {
    if (left-- <= 0) {
      color = color === CREAM ? (next() < 0.6 ? BLUE : '#34457c') : CREAM
      left = color === CREAM ? 3 + Math.floor(next() * 6) : 1 + Math.floor(next() * 2)
    }
    frame(site, lap + each / 2).box(-SANDWALL.off + 0.45, -0.2, 0, 0.25, 1.35, (each / 100) * site.course.length + 0.1, color === CREAM ? '#cdbc8a' : color)
  }
}

/** The kerb on the left of the straight begins long before turn 1. */
function longKerb({ course, marks }: Site) {
  const each = 0.037
  for (let i = 0; i < 54; i++) {
    const lap = 9.3 + i * each
    const off = course.edges(lap / 100).left
    const area = [[0, 0.05], [1, 0.05], [1, 1.15], [0, 1.15]].flatMap(([f, out]) => {
      const q = at(course, lap + f * each, -off - out)
      return [q.x, q.z]
    })
    marks?.push({ color: i % 2 ? '#d9d9d5' : '#a8252d', soft: false, area })
  }
}

function build(site: Site): Span[] {
  const { course } = site
  waves(site)
  bank(site)
  ridge(site)
  dragWall(site)
  rail(site)
  sandWall(site)
  longKerb(site)
  // The white panel inside turn 1, with a wing and a name, and the names outside the bend.
  site.marks?.push({ color: '#dcdcd8', soft: false, area: PANEL.flat() })
  const on = (u: number, v: number): Pair => [-1.5 + 21 * v, -822 + 29 * u]
  for (let i = 0; i < 7; i++) {
    const a = 0.16 + i * 0.015
    site.marks?.push({ color: '#9a8657', soft: false, area: [...on(a, 0.2 + i * 0.075), ...on(a + 0.52 - i * 0.05, 0.24 + i * 0.085), ...on(a + 0.5 - i * 0.05, 0.275 + i * 0.085), ...on(a, 0.25 + i * 0.075)] })
  }
  mark(site, 'TORMELUND', 2.6, NAVY, (u, v) => [-0.2 + (2.6 - v), -805 - u])
  for (const lap of [13.2, 13.95]) mark(site, 'TORMELUND', 2.7, '#d9dbdd', (u, v) => {
    const p = at(course, lap - (u / course.length) * 58, -(13.4 + (2.7 - v)))
    return [p.x, p.z]
  })
  // Navy boards on the wall below the main stand, and a yellow strip before turn 1, each with its fence on the usual wall.
  const next = random(37)
  for (let z = -470; z < -140; z += 15) for (const row of [0, 1]) if (next() < 0.72 && site.free(-112 - row * 15, z)) stall(site, -112 - row * 15, z + next() * 4, 6 + next() * 3, next() < 0.7 ? '#dfe1e0' : '#b3202b')
  // A red wall under the stand before turn 1, with cars of the rescue crews and two small turrets of stone beside it.
  const [p, q] = ROOFED[0].line
  const long = Math.hypot(q[0] - p[0], q[1] - p[1])
  const k = kitAt(site, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, -(q[1] - p[1]) / long, (q[0] - p[0]) / long)
  k.box(0, 0, 0.3, long + 8, 3, 0.3, '#8e1f24')
  for (const s of [-1, 1]) {
    const t = k.part(s * (long / 2 + 9), 0, 3)
    t.box(0, 0, 0, 2.6, 4.2, 2.6, SAND)
    t.box(0, 4.2, 0, 3.2, 0.4, 3.2, '#e0cba2')
    t.prism([[-1.3, -1.3], [1.3, -1.3], [1.3, 1.3], [-1.3, 1.3]], 4.6, 0.9, SAND, 'plain', SAND, [[-0.3, -0.3], [0.3, -0.3], [0.3, 0.3], [-0.3, 0.3]])
  }
  for (let i = -5; i <= 5; i++) if (next() < 0.75) {
    const car = k.part(i * 15 + next() * 6, 0, 7, (next() - 0.5) * 0.3)
    car.box(0, 0.4, 0, 4.9, 0.9, 1.9, '#d9dbda')
    car.box(-0.4, 1.3, 0, 2.6, 0.7, 1.7, '#2a3034')
    car.box(-0.4, 2, 0, 2.5, 0.08, 1.65, '#d9dbda')
    car.box(0, 0, 0, 4, 0.5, 1.95, '#1c1e20')
  }
  // Guests of the crews at the fence behind the yellow boards.
  for (const out of [11.2, 12.4]) for (let i = -9; i < 9; i++) if (next() < 0.8) people(site, k.at([i * 10, 0, out]), k.at([i * 10 + 8, 0, out]), 80 + i, undefined, 0.6)
  parked(site, -260, -130, 90, 60, 90, 0.35, 41)
  parked(site, 22, 138, 92, 70, 90, 0.5, 43)
  // Lorries and boxes of freight in rows on the field beyond the paddock.
  for (let x = 2; x < 66; x += 9) for (let z = 6; z < 100; z += 14) if (next() < 0.6 && site.free(x, z)) kitAt(site, x, z, 0, 1).box(0, 0.3, 0, 2.6, 3.4, 11.5, next() < 0.6 ? '#d9dbd9' : ['#3a4046', '#9aa2a6', '#8d1f28', '#24365f'][Math.floor(next() * 4)])
  return [
    ...tower(site),
    ...control(site),
    ...sails(site, main(), { bays: 7, front: 16, back: 15, from: -0.16, to: 1.55 }),
    ...sails(site, east(), { bays: 5, front: 15, back: 14, from: -0.16, to: 1.65 }),
    ...ROOFED.flatMap(({ line, side, bays, lift }) => plates(site, front(line, 17, side), bays, 12.6 + lift)),
    ...sign(site, 4.9, 'HALVERIC', [NAVY, NAVY], 6.6, 1.9, 8.2),
    ...sign(site, 21.1, 'KYRVANTA', [YELLOW, YELLOW], 6.6, 1.9),
    ...sign(site, 30.3, 'HALVERIC', [NAVY, NAVY], 6.6, 1.5),
    ...sign(site, 43.2, 'HALVERIC', [NAVY, NAVY], 6.6, 1.5),
    ...sign(site, 56.7, 'CALDRIVO', [TEAL, '#1a57a8'], 6.2, 4),
    ...sign(site, 67.7, 'HALVERIC', [NAVY, NAVY], 6.6, 1.5),
    ...arms(site),
    ...masts(site),
    ...wheel(site, -150, -42, 1, 0),
    ...SCREENS.flatMap(([x, z, tx, tz]) => {
      const d = Math.hypot(tx - x, tz - z)
      return site.free(x, z) ? [screen(kitAt(site, x, z, (tx - x) / d, (tz - z) / d), 9, 5.2, 4)] : []
    }),
  ]
}

const near = (b: Block, x: number, z: number, within = 12) => {
  const c = b.box.getCenter(new THREE.Vector2())
  return Math.hypot(c.x - x, c.y - z) < within
}
function house(site: Site, b: Block): boolean {
  if (near(b, TOWER.x, TOWER.z, 30)) return true
  const { k, w, d } = plot(site, b)
  // Roofs of cloth over the rows of parked cars beside the road to the gate.
  if (near(b, -171, -775, 125) && w > 90) {
    for (let x = -w / 2 + 4; x < w / 2; x += 16) k.box(x, 0, 0, 0.2, 2.6, 0.2, STEEL)
    k.quad([-w / 2, 2.5, d / 2], [w / 2, 2.5, d / 2], [w / 2, 3.3, -d / 2], [-w / 2, 3.3, -d / 2], '#cfc8b6')
    k.quad([-w / 2, 3.25, -d / 2], [w / 2, 3.25, -d / 2], [w / 2, 2.45, d / 2], [-w / 2, 2.45, d / 2], '#8d8674')
    return true
  }
  // The white hall behind the main stand, and the gate under its own tents.
  if (near(b, -177, -516, 20)) {
    marquee(k, w, d)
    return true
  }
  if (near(b, -132, -606, 20)) {
    for (let i = -2; i <= 2; i++) stall(site, -132 + i * 11, -606, 11, CLOTH)
    return true
  }
  // The six houses of the teams behind the pits.
  if (b.box.min.x > 40 && b.box.max.x < 80 && b.box.max.y < -150 && b.box.min.y > -470) {
    if (w > 30) villa(k, w, d)
    return true
  }
  // The long house beside the field of freight.
  if (near(b, 41, -113, 14)) {
    villa(k, w, d)
    return true
  }
  const big = w * d > 900
  const h = big ? 7.6 : 3.8
  k.box(0, 0, 0, w, h, d, big ? SAND : '#c9b48c', big ? 'shed' : 'plain', '#cdbf9f')
  k.box(0, h, 0, w + 0.5, 0.4, d + 0.5, '#dccaa4')
  return true
}

/** Date palms in the rows that the picture from above shows, round the tower, along the road to the gate and between the houses of the teams. */
function trees(course: Course): Planted[] {
  const next = random(19)
  return [
    ...treesOf(SAKHIR_LAND, (x, z) => [x, z, 0.5 + next() * 0.36, next() < 0.45 ? 'date' : 'broadleaf', course.survey(x, z).away > 70 ? '#2c2b1c' : '#5d5a3c']).filter(([x, z]) => course.survey(x, z).away > 24),
    ...planting(course, [
      [10, 0.95, 'date', -66, -630, -240, -634], [10, 0.95, 'date', -66, -588, -240, -592],
      [11, 1, 'date', 74, -778, 42, -754, 14, -724, 6, -690], [11, 1, 'date', 46, -716, 38, -684, 48, -652, 66, -640, 96, -646], [11, 0.95, 'date', 108, -660, 114, -690, 104, -716],
      [12, 0.7, 'broadleaf', 36, -462, 36, -154], [9, 0.8, 'date', 50, 172, 15, 158, -14, 112],
      [10, 0.9, 'date', 20, -640, 20, -600, 20, -520], [12, 0.9, 'date', -90, -520, -90, -560],
    ], [[88, -735, 14, 6, 1, 'date'], [-70, -560, 12, 5, 0.9, 'date']], 27, 16),
  ]
}

/** One name along each stretch of wall, as race week has it. */
const BOARDS: readonly (readonly [from: number, to: number, ad: number])[] = [[0, 8.8, AD.navy], [8.8, 12.9, AD.yellow], [12.9, 17, AD.black], [17, 21, AD.navy], [21, 31, AD.yellow], [31, 41, AD.navy], [41, 50, AD.teal], [50, 63.5, AD.teal], [63.5, 77, AD.yellow], [77, 90, AD.navy], [90, 100, AD.navy]]
function board(lap: number, side: -1 | 1): number | null {
  const l = ((lap % 100) + 100) % 100
  // Black boards between the round tower and the road, as seen from the stand at turn 1.
  if (side === R && l > 7.6 && l < 12.9) return AD.black
  // Long stretches of bare rail between the corners.
  if (side === L && l > 53 && l < 63) return null
  if ((l > 23 && l < 26.5) || (l > 80 && l < 88)) return null
  return BOARDS.find(([a, b]) => l >= a && l < b)?.[2] ?? null
}

/** Mounds of rock and sand in the old quarry east of turn 13. */
const MOUNDS: readonly (readonly [x: number, z: number, reach: number, tall: number])[] = [[620, 268, 130, 12], [680, 395, 100, 10], [690, 200, 80, 9], [560, 380, 80, 7], [760, 320, 120, 13], [575, 180, 34, 11], [610, 130, 30, 9], [820, 200, 130, 15], [840, 90, 120, 14], [850, 440, 130, 15]]
function dunes(x: number, z: number, away: number) {
  // Most of the land is flat: only the quarry and the ground inside turns 9 to 13 rise.
  const [quarry, high] = [x > 490 && z > -80, x > 185 && x < 432 && z > -290 && z < 36]
  if (away <= 17 || !(quarry || high)) return 0
  let up = 0
  if (quarry) for (const [cx, cz, r, tall] of MOUNDS) {
    const f = 1 - Math.hypot(x - cx, z - cz) / r
    if (f > 0) up = Math.max(up, tall * f * f * (3 - 2 * f))
  }
  const near = Math.min(1, Math.max(0, (away - 24) / 40))
  up *= near * near * (3 - 2 * near)
  // The higher ground inside turns 9 to 13 begins right behind its bank of rock.
  if (high && within(HIGH, x, z)) up += 5.8 * Math.min(1, (away - 17) / 9, edge(HIGH, x, z) / 7)
  return up
}
/** Metres from a place to the nearest edge of an outline. */
function edge(ring: readonly Pair[], x: number, z: number) {
  let least = Infinity
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[a, b], [c, d]] = [ring[i], ring[j]]
    const f = Math.min(1, Math.max(0, ((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2)))
    least = Math.min(least, Math.hypot(x - a - (c - a) * f, z - b - (d - b) * f))
  }
  return least
}

/** Metres to the barrier where the run-off is wide, as the picture from above has it. */
const WALLS: readonly [side: -1 | 1, rows: Reach][] = [
  [L, [[12.6, 12], [12.9, 13], [13, 17], [13.1, 28], [13.2, 57], [13.3, 112], [13.4, 102], [13.6, 67], [13.7, 58], [14.3, 44], [14.6, 54], [15.3, 53], [16.1, 35], [16.8, 25], [18, 31], [19.6, 13], [21.1, 8]]],
  [L, [[26.4, 19], [27.2, 22], [27.6, 31], [27.8, 48], [27.9, 64], [28.1, 125], [28.2, 120], [28.4, 97], [28.7, 54], [28.9, 39]]],
  [L, [[33.2, 38], [34, 45], [34.3, 43], [34.5, 48], [35.6, 107], [36, 121], [36.2, 123], [36.8, 118], [37.8, 116], [40.6, 42], [41, 27]]],
  [R, [[36.6, 26], [37.8, 59], [38.8, 73], [39.9, 64], [40.8, 45], [41, 45]]],
  [L, [[41, 23], [41.2, 31], [41.3, 41], [41.4, 60], [41.5, 104], [41.6, 93], [41.7, 72], [41.8, 57], [42, 41], [42.3, 35], [43.3, 31]]],
  [R, [[47.2, 13], [48.4, 36], [49.2, 75], [49.7, 79], [49.8, 84], [49.9, 99], [50, 88], [50.1, 57], [50.2, 43], [50.3, 37], [50.5, 34]]],
  [R, [[62.8, 16], [63.2, 22], [63.4, 38], [63.5, 53], [63.7, 110], [64.4, 78], [65.7, 43], [66.1, 38], [67.2, 33], [68.2, 18]]],
  [L, [[67.8, 12], [68.9, 23], [69.6, 35], [70.2, 53], [70.6, 75], [71, 83], [72, 82], [72.3, 70], [72.5, 67], [74.9, 50], [75.4, 34]]],
  [L, [[76.1, 74], [76.3, 63], [76.7, 56], [78.4, 50], [80.6, 22]]],
  [L, [[89.9, 21], [90.3, 28], [90.6, 43], [90.7, 53], [90.8, 68], [91, 107], [91.2, 124], [91.7, 92], [92.5, 60], [94.6, 28], [95.8, 15]]],
  [R, [[15.1, 38], [16.2, 39], [17.3, 25]]],
  [R, [[17.3, 34], [18.6, 56], [19.5, 43], [20.3, 30], [21.1, 19]]],
  [R, [[33, 30], [33.8, 72], [34.5, 77], [35.2, 73], [35.8, 52], [36.2, 36], [36.5, 27]]],
  [L, [[7, 15], [12.5, 14]]],
]
const wall = (lap: number, side: -1 | 1) => {
  // `rail` stands here instead.
  if (side === L ? lap > 33.9 && lap < 40.2 : lap > 11.1 && lap < 15.1) return NaN
  if (side === L && lap > SANDWALL.from && lap < SANDWALL.to) return SANDWALL.off
  for (const [s, rows] of WALLS) {
    const off = s === side ? reach(rows, lap) : undefined
    if (off !== undefined) return off
  }
}
/** Rails that lie too far from the road for the usual ones: along the field of triangles, and round the lawn inside turn 1. */
const RAILS: readonly (readonly Pair[])[] = [
  [[606, -452], [598, -421], [574, -388], [546, -358], [474, -312], [393, -274], [312, -234], [284, -226]],
  [[-3, -708], [15, -733], [61, -748], [111, -749], [151, -762]],
]
function rail(site: Site) {
  for (const line of RAILS) for (let i = 0; i + 1 < line.length; i++) {
    const [[a, b], [c, d]] = [line[i], line[i + 1]]
    const long = Math.hypot(c - a, d - b)
    const n = Math.max(1, Math.round(long / 6))
    for (let j = 0; j < n; j++) {
      const [x, z] = [a + ((c - a) * (j + 0.5)) / n, b + ((d - b) * (j + 0.5)) / n]
      const k = kitAt(site, x, z, (d - b) / long, -(c - a) / long)
      k.box(0, -0.4, 0, long / n, 1.4, 0.3, j % 5 === 2 ? NAVY : '#a9abaa')
    }
  }
}

export const SAKHIR: Own = {
  paint: PAINT, stands, house, build, solids: hallSolids, trees, board, wall, pits, dunes,
  lofty: true,
  bare: [...SANDY, ...LENSES, ...GREENS],
  fenced: (lap, side) => (side === L && (lap > 97 || lap < 13)) || (side === R && lap > 50 && lap < 62),
  concrete: '#b5afa2',
}
