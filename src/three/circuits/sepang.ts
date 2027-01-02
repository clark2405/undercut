import * as THREE from 'three'
import type { Course } from '../../engine/course'
import { addRow } from '../crowd'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import type { Slice } from '../env-stands'
import { AD, CROWD } from '../env-textures'
import type { P3 } from '../landmark-kit'
import { inside } from '../mesh'
import { random } from '../textures'
import { areasOf, treesOf } from './land'
import type { Band, Grandstand, Own, Paint, Planted, Site } from './own'
import { at, band, front, grandstand, type Hill, kitAt, L, lane, marquee, mark, type Pair, planting, plot, R, ring } from './parts'
import { parked, reach, screen, sheet, suite } from './pieces'
import { control, FLOWER, flat, flower, gallery, gateHouse, hallSolids, leaves, malaysia, pitRoofs, pits, vaults } from './sepang-halls'
import { SEPANG_LAND } from './sepang-land'
import type { Tier } from './terrace'

/**
 * Sepang in the week of its race in 2026. Two pictures from an aeroplane, straightened onto the map, give the places.
 * Heights, shapes and colours come from photographs taken from the ground and from the air.
 */

const [NAVY, GREEN, CLOTH] = ['#1b2a52', '#25a04f', '#e4e6e6']

type Reach = readonly (readonly [lap: number, off: number])[]

/** Where the walls of tyres stand behind the gravel, in metres from the middle of the road. */
const WALLS: readonly [side: -1 | 1, rows: Reach][] = [
  [L, [[10.2, 17], [10.5, 24], [10.8, 62], [11.1, 80], [11.5, 70], [12, 44], [12.4, 36], [13, 28]]],
  [L, [[15.2, 16], [15.7, 24], [17, 45], [18, 50], [19, 60], [20, 75], [21, 81], [22, 74], [23, 53], [23.7, 30], [24.2, 20]]],
  [L, [[27.7, 18], [28, 46], [28.2, 76], [28.5, 50], [28.9, 34], [29.6, 24], [30.4, 18]]],
  [L, [[37.4, 20], [38, 36], [38.6, 56], [39.5, 70], [40, 69], [41, 53], [42, 36], [42.6, 24]]],
  [L, [[45.5, 17], [45.9, 46], [46.2, 74], [46.8, 68], [47.5, 56], [48.4, 63], [49.5, 50], [50.2, 36], [51, 20]]],
  [L, [[58.5, 18], [59, 32], [59.5, 44], [61, 53], [62.5, 53], [63, 66], [63.6, 76], [64.3, 60], [65.2, 42], [66, 28], [67, 20]]],
  [L, [[70.3, 20], [71, 32], [72, 50], [73, 72], [74, 79], [75, 78], [75.6, 74], [76, 56], [76.5, 30], [77, 20]]],
  [R, [[31.4, 15], [33, 18], [33.6, 40], [34.2, 56], [35, 68], [36, 70], [36.5, 48], [37, 26]]],
  [R, [[55.9, 20], [56.2, 52], [56.6, 62], [57.2, 52], [58, 36], [58.6, 20]]],
  [R, [[68.2, 17], [68.8, 40], [69.3, 62], [69.9, 78], [70.5, 76], [71.2, 62], [71.8, 42], [72.3, 20]]],
  [R, [[91.2, 17], [91.5, 50], [91.8, 84], [92.1, 95], [92.6, 84], [93, 64], [93.3, 34], [93.7, 17]]],
]
const wall = (lap: number, side: -1 | 1) => {
  for (const [s, rows] of WALLS) {
    const off = s === side ? reach(rows, lap) : undefined
    if (off !== undefined) return off
  }
}

/** The one bed of gravel that the map does not have, inside the bend before the last long corner. */
const GRAVEL: Band[] = [band(R, [68.5, 14, 20], [69, 17, 48], [69.5, 32, 68], [70, 41, 74], [70.6, 42, 72], [71.1, 35, 62], [71.6, 22, 38])]
const TARMAC: Band[] = [
  // Between the road at turn 1 and its gravel.
  band(L, [10.3, 8, 10], [10.7, 8, 16], [11, 8, 22], [11.5, 8, 28], [12, 8, 20], [12.5, 8, 16.5], [12.9, 8, 9]),
  band(R, [68.5, 8, 14], [69, 8, 17], [69.5, 8, 32], [70, 8, 41], [70.6, 8, 42], [71.1, 8, 35], [71.6, 8, 22]),
  band(L, [72.6, 8, 14], [73.5, 8.4, 24], [75, 8.4, 30], [75.9, 8.2, 22], [76.4, 8, 10]),
  band(R, [33.2, 8, 12], [34.2, 8, 22], [35, 8, 25], [36, 8, 21], [36.6, 8, 12]),
]

/** How far from the middle of the road the dark blue strip at turn 1 begins: it is six metres wide and runs along the gravel. */
const BLUE: Reach = [[10.9, 14], [11.2, 18.4], [11.5, 21.4], [11.75, 18.2], [12, 13.6], [12.35, 11]]
/** Stones in drains a few metres beyond the edge of the road. */
const DRAINS: readonly [side: -1 | 1, rows: Reach][] = [
  [L, [[7, 11], [10, 11.4]]], [R, [[7.6, 24], [9.6, 25]]], [R, [[10.5, 15], [11.2, 14], [12, 14], [12.5, 15]]], [R, [[12.9, 12.4], [21, 12.4]]], [L, [[13.2, 13], [15, 12.6]]],
  [R, [[48.6, 13], [53, 13]]], [L, [[50.6, 13], [53, 13]]], [R, [[94, 13.5], [95.6, 13.5]]], [R, [[97, 12.5], [99.4, 12.5]]],
]

/** Strips of paint outside two bends: green beyond the kerb, and a dark blue one with a name on it at turn 1. */
const KERBS: readonly Band[] = [
  // Green behind the kerbs, on both sides of the bends.
  ...([[12.8, 14.6, 9.2], [27.4, 29, 8.6], [32.3, 37.3, 8.9], [37.6, 40.3, 9.3], [45.2, 46.4, 8.9], [47.1, 48.4, 9], [55.7, 57.5, 8.5], [58.2, 59.8, 9], [62.3, 63.8, 9.1], [68.2, 70, 8.7], [71.4, 72, 9.2], [74.3, 76.5, 9], [91.2, 94, 8.4]] as const).map(([a, b, off]) => band(L, [a, off - 1.3, off + 0.3], [a + 0.25, off - 1.3, off + 1.2], [b - 0.25, off - 1.3, off + 1.2], [b, off - 1.3, off + 0.3])),
  ...([[10, 12.8, 8.7], [13, 14.5, 9.7], [14.7, 17, 8.7], [17.4, 20.9, 8.6], [27.2, 28.9, 8.5], [37.3, 40.5, 8.7], [45.1, 46.4, 8.5], [47.1, 48.4, 8.5], [55.8, 57.3, 8.8], [58, 61.9, 8.6], [61.9, 63.9, 8.5], [68.3, 69.8, 9.3], [71, 72.3, 8.8], [72.3, 76.6, 8.8], [91.4, 93.7, 8.9]] as const).map(([a, b, off]) => band(R, [a, off - 1.3, off + 0.3], [a + 0.25, off - 1.3, off + 1.2], [b - 0.25, off - 1.3, off + 1.2], [b, off - 1.3, off + 0.3])),
  // Wider fields inside turn 2 and outside the bends where the cars run wide.
  band(R, [12.9, 9.6, 10], [13.5, 9.6, 14.5], [14.2, 9.6, 10]), band(L, [37.2, 7.8, 9.4], [38, 7.8, 12.4], [41, 7.8, 12.4], [41.8, 7.8, 9.4]), band(L, [59, 7.5, 9.2], [59.8, 7.5, 12], [63.2, 7.5, 12], [64, 7.5, 9.2]),
]
const STRIPS: Paint[] = [
  ...KERBS.map((b): Paint => ({ color: GREEN, soft: false, band: b })),
  { color: GREEN, soft: false, band: band(L, [16, 7.6, 9], [16.6, 7.6, 13], [22, 7.6, 13], [22.6, 7.6, 9]) },
  { color: NAVY, soft: false, band: band(L, ...BLUE.map(([lap, off]): [number, number, number] => [lap, off, off + 6])) },
]

/** The concrete rounds where helicopters land. */
const PADS: readonly Pair[] = [[250, 36], [287, 13], [327, 8]]

const PAINT: Paint[] = [
  ...areasOf(SEPANG_LAND).map((p) => ({ ...p, strength: 0.94 })),
  ...PADS.flatMap(([x, z]): Paint[] => [{ color: '#a9a79f', soft: true, area: ring(x, z, 11.5, 24) }, { color: '#dcdcd6', soft: true, area: ring(x, z, 4.4, 4) }]),
  // The road beside the pits that the cars of other series use, and the one across the field.
  lane('#6f6d6a', 7, 138, 46, 220, 46, 330, 26, 430, 6, 478, -16, 486, -40, 478, -66),
  ...DRAINS.map(([side, rows]): Paint => ({ color: '#bdb5a5', soft: true, band: band(side, ...rows.map(([lap, off]): [number, number, number] => [lap, off, off + 1.9])) })),
  ...STRIPS,
]

const deck = (lift: number, deep: number, rise: number, walk = 1): Tier => ({ deep, rise, lift, walk })
const GREENS = ['#2f8f3a', '#1d6b3c', '#3fa238', '#175538', '#cfcdb8', '#2a7f3b']
const FANS = ['#c4161c', '#8f1c20', '#1c1e22', '#2a2c31', '#d9781e', '#ecebe7', '#a3191f', '#24304a', '#55595f']

/** Sweeps of light green, dark green and cream across the stands at the two ends. */
const waves = (along: number, row: number) => {
  const s = Math.sin(along / 11 + row * 2.6) + Math.sin(along / 23 - row * 1.7 + 1)
  return s > 0.75 ? '#d8d5c2' : s > 0.1 ? '#46a52c' : s > -0.8 ? '#2b8435' : '#12553a'
}

/** The two long fronts of the main stand, which meet at the flower. */
const NORTH: readonly Pair[] = [[-195, 137], [396, 86]]
const SOUTH: readonly Pair[] = [[-179, 247], [398, 141]]
const MAIN = [deck(1.7, 8, 5, 0.6), deck(1.5, 15.4, 8.4, -5.2)]
/** Where the upper deck begins and where the lower one ends, as shares of the depth, and how high its floor is. */
const OVER = [3.4 / 21, 9 / 21, 8.2] as const
const sides = () => [front(NORTH, 21, R, 9), front(SOUTH, 21, L, 9)]

/** The ring of seats round the stem of the flower, open towards the stand. It ends below the lower lookout. */
const FAN = [deck(1.6, 8, 3, 0.6)]
const fan = (): Slice[] => Array.from({ length: 31 }, (_, i) => {
  const a = ((-132 + i * 9) / 180) * Math.PI
  const p = (r: number) => new THREE.Vector2(FLOWER.x + Math.cos(a) * r, FLOWER.z + Math.sin(a) * r)
  return { near: p(28), far: p(19.4) }
})

/** The covered stands outside turn 1 and along the straight before turn 9. */
const FIRST: readonly Pair[] = [[-584, 171], [-587, 138], [-584, 104], [-571, 79], [-554, 60], [-540, 45], [-528, 25], [-521, 0]]
const NINTH: readonly Pair[] = [[580, -26], [671, 102]]
const first = () => front(FIRST, 27, L)
const ninth = () => front(NINTH, 31, L)

function stands(course: Course): Grandstand[] {
  const base = { concrete: '#bfc1bd', shirts: FANS, share: 0.55, full: 0.97 }
  const mix = (seed: number) => (along: number, row: number, tier: number) => {
    const block = random(Math.floor(along / 17) * 31 + tier * 7 + Math.floor(row * 3) + seed)()
    return GREENS[Math.floor(block * GREENS.length)]
  }
  return [
    ...sides().map((run, i) => grandstand(course, run, { ...base, tiers: MAIN, seats: mix(i), seed: 5 + i, more: 6, level: true })),
    grandstand(course, fan(), { ...base, concrete: '#3d4244', tiers: FAN, seats: mix(9), seed: 8, more: 2, level: true }),
    grandstand(course, first(), { ...base, concrete: '#5a5f62', tiers: [deck(2.4, 25.4, 12.5, 1.6)], seats: waves, seed: 11, more: 7, lifted: 3.5, level: true }),
    grandstand(course, ninth(), { ...base, concrete: '#8b8f90', tiers: [deck(1.8, 28.6, 11.5, 1.6)], seats: waves, seed: 13, more: 7, level: true }),
  ]
}

/** The flag of Malaysia painted on the slope beside the stand at turn 1, and the green slopes next to it. */
function slope(site: Site) {
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  // Corners at the foot of the slope, and at its head.
  const [a, b, c, d]: P3[] = ([[-517, -12, 0.6], [-522, -44, 0.6], [-553, -52, 9], [-548, -16, 9]] as const).map(([x, z, up]) => [x, site.level(x, z) + up, z])
  const p = (u: number, v: number, lift: number): P3 => {
    const on = (i: 0 | 1 | 2) => (a[i] + (b[i] - a[i]) * u) * (1 - v) + (d[i] + (c[i] - d[i]) * u) * v
    return [on(0) + lift * 0.3, on(1) + lift + 0.12, on(2)]
  }
  malaysia((q, r, s, t, color) => sheet(k, [q, r, s, t], color), p)
  const ground = (x: number, z: number, up: number): P3 => [x, site.level(x, z) + up, z]
  const skirt = (q: P3, r: P3) => sheet(k, [q, r, ground(r[0] + (r[0] < -535 ? -16 : 4), r[2] - 12, -0.4), ground(q[0] + (q[0] < -535 ? -16 : 4), q[2], -0.4)], '#5b7230')
  skirt(d, c)
  sheet(k, [b, ground(-524, -56, -0.4), ground(-566, -64, -0.4), c], '#5b7230')
  sheet(k, [ground(-512, 2, -0.3), a, d, ground(-550, -6, 6)], '#62b08c')
}

/** White tents with a peak, or in a colour of their own. */
const tent = (site: Site, x: number, z: number, size: number, turn = 0, cloth = CLOTH, steep = 0.5) => {
  const k = kitAt(site, x, z, Math.sin(turn), Math.cos(turn))
  const [s, h] = [size / 2, 2.7]
  for (const q of [-1, 1]) for (const r of [-1, 1]) k.box(q * (s - 0.1), 0, r * (s - 0.1), 0.12, h, 0.12, '#d5d8d8')
  const rings = [[s, h], [s * 0.42, h + size * 0.16], [0.08, h + size * steep]] as const
  for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) {
    const c = (r: number, y: number, n: number): P3 => [[-1, 1, 1, -1][n % 4] * r, y, [-1, -1, 1, 1][n % 4] * r]
    const [[r0, y0], [r1, y1]] = [rings[i], rings[i + 1]]
    sheet(k, [c(r0, y0, j), c(r0, y0, j + 1), c(r1, y1, j + 1), c(r1, y1, j)], cloth)
    if (!i) sheet(k, [c(r0, y0 - 0.06, j), c(r0, y0 - 0.06, j + 1), c(0.08, h + size * 0.2, j + 1), c(0.08, h + size * 0.2, j)], cloth === CLOTH ? '#c6c9c8' : cloth, false)
  }
}

/** The row of white peaks along the crest of the hill outside turn 11. */
const CREST: readonly Pair[] = [[335, 312], [318, 318], [315, 328], [323, 382], [328, 424], [325, 470], [312, 513], [287, 569], [251, 605], [200, 640], [147, 666]]
function crest(site: Site): Span[] {
  const line = new THREE.CatmullRomCurve3(CREST.map(([x, z]) => new THREE.Vector3(x, 0, z)))
  const n = Math.round(line.getLength() / 10.4)
  for (let i = 0; i <= n; i++) {
    const [p, t] = [line.getPointAt(i / n), line.getTangentAt(i / n)]
    tent(site, p.x, p.z, 10.4, Math.atan2(t.x, t.z))
  }
  return []
}

/** The paddock: team houses, white halls and lorries on the yard behind the pits. */
function paddock(site: Site) {
  const next = random(23)
  const spot = (x: number, z: number, fx = 0.088, fz = 0.996) => kitAt(site, x, z, fx, fz)
  for (const [x, z, w, d] of [[-10, -79, 80, 20], [-322, -106, 20, 14], [-300, -108, 20, 16], [-277, -110, 20, 16], [-252, -117, 22, 16], [-60, -130, 12, 9], [-72, -124, 12, 9], [-84, -118, 12, 9], [26, -58, 18, 12]] as const) if (site.free(x, z)) marquee(spot(x, z), w, d, CLOTH)
  // Lorries and boxes of freight in rows.
  for (const [z, from, to] of [[-20, -210, 40], [-41, -230, 60], [-96, -200, -70]] as const) for (let x = from; x < to; x += 4.6) {
    if (next() < 0.3 || !site.free(x, z)) continue
    spot(x, z - x * 0.088).box(0, 0.3, 0, 2.6, 3.5, 11 + next() * 2, next() < 0.66 ? CLOTH : ['#b9bfc2', '#24282d', '#b3202b', '#1d5c50', '#24365f'][Math.floor(next() * 5)])
  }
  // Roofs of cloth over the walk between the team houses.
  for (let x = -176; x < 84; x += 9) if (site.free(x, 54 - x * 0.088) && next() < 0.8) tent(site, x, 54 - x * 0.088, 6.5, 0.088)
  parked(site, -285, 0, -5, 60, 90, 0.5, 41)
  parked(site, -262, -60, -5, 70, 44, 0.45, 43)
  parked(site, -760, 210, 20, 150, 130, 0.6, 47)
  parked(site, -20, 338, 10, 110, 34, 0.5, 49)
}

/** The square between the gate and the main stand, with its stalls. */
function square(site: Site) {
  const next = random(37)
  for (let i = 0; i < 20; i++) {
    const f = i / 19
    for (const s of [-1, 1]) {
      const [x, z] = [-215 - f * 260 + next() * 4, 199 + f * 46 + s * (21 - f * 4)]
      if (next() < 0.25 || !site.free(x, z)) continue
      tent(site, x, z, 5 + next() * 3, 0.1)
    }
  }
}

/** Slopes where people watch, all of them behind the walls of tyres. */
const HILLS: Hill[] = [
  [16.4, 18.4, L, 49, 78, 0.95], [18.4, 19.8, L, 63, 90, 0.95], [59.4, 62.8, L, 58, 86, 0.92], [47.1, 48.9, L, 70, 92, 0.6], [64.4, 65.6, L, 66, 84, 0.6],
]
/** The slope below the white peaks, where the map has a building that is not there. */
const CRESTED = (x: number, z: number) => Math.hypot(x - 290, z - 480) < 130
/** People shoulder to shoulder in rows along a slope, most of them on their feet, thinner towards the top, with lanes left free between blocks. */
function crowd(site: Site, clear: (x: number, z: number) => boolean) {
  const { course } = site
  const next = random(31)
  const worn = FANS.map((c) => new THREE.Color(c))
  const each = 4.5
  for (const [from, to, side, near, far, full] of HILLS) {
    const many = Math.round((((to - from) / 100) * course.length * (1 + near / 260)) / each)
    for (let off = near, r = 0; off < far; off += 1.25 + next() * 0.35, r++) {
      // Places along the row, each with its height and whether people may stand there, shared by the two groups that meet there.
      const spot = (i: number) => {
        const { x, z } = at(course, from + ((to - from) * i) / many, side * (off + Math.sin(i * 1.7 + r) * 0.25))
        return { x, z, y: 0, known: false }
      }
      const high = (e: ReturnType<typeof spot>) => {
        if (!e.known) [e.y, e.known] = [site.level(e.x, e.z), true]
        return e.y
      }
      // Another stretch of road, or the wall, can only be close to the lowest rows.
      const low = off < near + 9
      let p = spot(0)
      for (let i = 0; i < many; i++) {
        const q = spot(i + 1)
        const a = p
        p = q
        const up = (off - near) / (far - near)
        // Lanes to walk, and room that stays free further up.
        if ((i + (r >> 3)) % 13 === 12 || next() > full * (1.06 - up * 0.45)) continue
        const [x, z] = [(a.x + q.x) / 2, (a.z + q.z) / 2]
        if ((low && course.survey(x, z).away < near - 2) || !clear(x, z) || !(CRESTED(x, z) || site.free(x, z)) || site.gravel?.(x, z)) continue
        if (low && [a, q].some((e) => (site.shielded?.(e.x, e.z) ?? Infinity) < 1.8)) continue
        const long = Math.hypot(q.x - a.x, q.z - a.z)
        const [bx, bz] = [(-(q.z - a.z) / long) * side * 0.75, ((q.x - a.x) / long) * side * 0.75]
        const [ya, yq] = [high(a), high(q)]
        const cut = next() < 0.3 ? 0.42 : 0
        const tall = CROWD.tall - cut
        const e: P3[] = [[a.x, ya, a.z], [q.x, yq, q.z], [q.x + bx, yq + tall, q.z + bz], [a.x + bx, ya + tall, a.z + bz]]
        const [b, c, d, f] = side < 0 ? [e[1], e[0], e[3], e[2]] : e
        addRow(site.seats, b, c, d, f, 0, long, Math.floor(next() * 4096), { full: 0.93, fans: worn[Math.floor(next() * worn.length)], share: 0.22, cut })
      }
    }
  }
}

/** Where the picture from above shows closed forest, in squares of ten metres: each has a number made of its two places. */
const SQUARE = 10
const squareKey = (i: number, j: number) => (i + 400) * 1000 + j + 400
const placeOf = (key: number): readonly [i: number, j: number] => [Math.floor(key / 1000) - 400, (key % 1000) - 400]
const WAYS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const
const WOODS = new WeakMap<Course, { on: Set<number>; far: (x: number, z: number) => { away: number; progress: number } }>()
function wooded(course: Course) {
  const known = WOODS.get(course)
  if (known) return known
  // How far the road is: asked at every twenty metres, which is exact enough between them unless the road is close.
  const asked = new Map<number, { away: number; progress: number }>()
  const node = (i: number, j: number) => {
    let c = asked.get(squareKey(i, j))
    if (!c) asked.set(squareKey(i, j), (c = course.survey(i * 20, j * 20)))
    return c
  }
  const wide = new Map<number, { away: number; progress: number }>()
  const far = (x: number, z: number) => {
    // Far out one answer does for forty metres.
    const [m, n] = [Math.floor(x / 40), Math.floor(z / 40)]
    let c0 = wide.get(squareKey(m, n))
    if (!c0) wide.set(squareKey(m, n), (c0 = course.survey((m + 0.5) * 40, (n + 0.5) * 40)))
    if (c0.away > 130) return c0
    const [i, j] = [Math.floor(x / 20), Math.floor(z / 20)]
    const [u, v] = [x / 20 - i, z / 20 - j]
    const [a, b, c, d] = [node(i, j), node(i + 1, j), node(i, j + 1), node(i + 1, j + 1)]
    const away = (a.away * (1 - u) + b.away * u) * (1 - v) + (c.away * (1 - u) + d.away * u) * v
    return away < 45 ? course.survey(x, z) : { away, progress: (v < 0.5 ? (u < 0.5 ? a : b) : u < 0.5 ? c : d).progress }
  }
  const many = new Map<number, number>()
  for (const [x, z] of treesOf(SEPANG_LAND, (x, z) => [x, z, 1, 'palm'])) {
    const [ci, cj] = [Math.round(x / SQUARE - 0.5), Math.round(z / SQUARE - 0.5)]
    for (let i = ci - 2; i <= ci + 2; i++) for (let j = cj - 2; j <= cj + 2; j++) if (Math.hypot((i + 0.5) * SQUARE - x, (j + 0.5) * SQUARE - z) < 21) many.set(squareKey(i, j), (many.get(squareKey(i, j)) ?? 0) + 1)
  }
  const on = new Set<number>()
  for (const [key, n] of many) {
    if (n < 3) continue
    const [i, j] = placeOf(key)
    const [x, z] = [(i + 0.5) * SQUARE, (j + 0.5) * SQUARE]
    // The square behind the main stand has its palms in rows.
    if (x > -500 && x < 420 && z > 150 && z < 290) continue
    const s = far(x, z)
    if (s.away < 33 || (s.progress > 0.158 && s.progress < 0.205 && s.away < 260 && x < -440)) continue
    if (HILLS.some(([a, b, , , far]) => s.progress * 100 > a - 1 && s.progress * 100 < b + 1 && s.away < far + 14)) continue
    on.add(key)
  }
  const made = { on, far }
  WOODS.set(course, made)
  return made
}

const SHADES = ['#24371a', '#2a3f1e', '#203217'] as const
/** The dark inside of the forest: no more than what shows between the fronds of the palms that close its edge. */
function forest(site: Site) {
  const woods = wooded(site.course)
  const next = random(83)
  const on = new Set([...woods.on].filter((key) => {
    const [i, j] = placeOf(key)
    const [x, z] = [(i + 0.5) * SQUARE, (j + 0.5) * SQUARE]
    // Deep in the woods nothing else stands.
    const { away } = woods.far(x, z)
    // Where the wall leaves no room for palms in front of it, none of it may show.
    return away < 250 && (away > 130 || (site.shielded?.(x, z) ?? 99) > 15) && (WAYS.every(([di, dj]) => woods.on.has(squareKey(i + di, j + dj))) || site.free(x, z))
  }))
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  const corners = new Map<number, { top: P3; foot: P3 }>()
  const corner = (i: number, j: number) => {
    const key = squareKey(i, j)
    let c = corners.get(key)
    if (!c) {
      // At the edge it stands back behind the palms.
      let [ix, iz, around] = [0, 0, 0]
      for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) if (on.has(squareKey(i + a, j + b))) [ix, iz, around] = [ix + a + 0.5, iz + b + 0.5, around + 1]
      const [x, z] = [i * SQUARE + (around < 4 ? ix * 3.4 : 0), j * SQUARE + (around < 4 ? iz * 3.4 : 0)]
      const y = site.level(x, z)
      corners.set(key, (c = { top: [x, y + (around < 4 ? 2.6 : 4) + next() * 1.4, z], foot: [x, y - 0.5, z] }))
    }
    return c
  }
  const shade = () => SHADES[Math.floor(next() * SHADES.length)]
  const done = new Set<number>()
  for (const key of on) {
    const [i, j] = placeOf(key)
    if (!done.has(key)) {
      // Deep inside one piece covers up to four squares by four.
      const block = (n: number) => Array.from({ length: n * n }, (_, m) => squareKey(i + (m % n), j + Math.floor(m / n)))
      const n = [4, 2].find((size) => block(size).every((f) => on.has(f) && !done.has(f))) ?? 1
      if (n > 1) for (const f of block(n)) done.add(f)
      k.quad(corner(i, j + n).top, corner(i + n, j + n).top, corner(i + n, j).top, corner(i, j).top, shade())
    }
    if (WAYS.every(([di, dj]) => on.has(squareKey(i + di, j + dj)))) continue
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const
    WAYS.forEach(([di, dj], e) => {
      if (on.has(squareKey(i + di, j + dj))) return
      const [l, r] = [corner(...q[e]), corner(...q[(e + 1) % 4])]
      k.quad(r.foot, l.foot, l.top, r.top, shade())
    })
  }
}

/** Stacks of tyres side by side along the walls behind the gravel, black in most places, and white and teal by turns in some. */
function tyres(site: Site) {
  const { course } = site
  for (const [side, rows] of WALLS) {
    const step = (1.6 / course.length) * 100
    let [near, asked, lift] = [false, false, 0]
    for (let lap = rows[0][0] + 0.35, i = 0; lap < rows[rows.length - 1][0] - 0.35; lap += step, i++) {
      if (board(Math.floor(lap * 10) / 10, side) !== 'tyres') continue
      const off = (reach(rows, lap) ?? 0) - 1.02
      const p = at(course, lap, side * off)
      // Another stretch of road may come close, which is asked for every ten metres.
      if (i % 7 === 0 || !asked) [near, asked, lift] = [course.survey(p.x, p.z).away < 14, true, site.level(p.x, p.z) - p.y]
      if (near) continue
      const y = p.y + lift
      // The wall may run at an angle to the road.
      const q = at(course, lap + step, side * ((reach(rows, lap + step) ?? off + 1.02) - 1.02))
      const long = Math.hypot(q.x - p.x, q.z - p.z) || 1
      const parts = Math.min(9, Math.max(1, Math.round(long / 1.55)))
      for (let s = 0; s < parts; s++) {
        const k = kitAt(site, p.x + ((q.x - p.x) * (s + 0.5)) / parts, p.z + ((q.z - p.z) * (s + 0.5)) / parts, ((q.z - p.z) / long) * side, (-(q.x - p.x) / long) * side, site.bright, y)
        const half = long / parts / 2
        const block = Math.floor(lap * 2.2) % 4 === 1
        for (let t = 0; t < 3; t++) {
          const [y0, y1] = [t * 0.36, t * 0.36 + 0.34]
          const color = block ? (((i + s) >> 1) % 2 ? '#dfe2e0' : '#17968c') : ['#1d1f21', '#26292b', '#303335'][(t + i + s) % 3]
          k.quad([-half, y0, 0], [0, y0, 0.3], [0, y1, 0.3], [-half, y1, 0], color)
          k.quad([0, y0, 0.3], [half, y0, 0], [half, y1, 0], [0, y1, 0.3], color)
        }
      }
    }
  }
}

/** Screens of cloth in teal and blue on the fence behind one wall. */
function cloths(site: Site) {
  for (let lap = 45.9, i = 0; lap < 48.4; lap += 0.11, i++) {
    const [a, b] = [lap, lap + 0.11].map((l) => at(site.course, l, -((reach(WALLS[4][1], l) ?? 0) + 0.66)))
    if (site.course.survey(a.x, a.z).away < 14) continue
    const [ya, yb] = [site.level(a.x, a.z), site.level(b.x, b.z)]
    const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
    const color = ['#15a394', '#15a394', '#1d57a8', '#15a394', '#2c9a4b'][(i >> 1) % 5]
    for (const s of [true, false]) sheet(k, [[a.x, ya + 1.15, a.z], [b.x, yb + 1.15, b.z], [b.x, yb + 2.9, b.z], [a.x, ya + 2.9, a.z]], color, s)
  }
}

/** Land that rises above the road: round hills, each with its middle, its reach and its height. */
const KNOLLS: readonly (readonly [x: number, z: number, reach: number, tall: number])[] = [[196, -196, 105, 9], [330, 480, 135, 10], [-575, -135, 120, 9], [230, 640, 110, 8], [-640, 90, 90, 5]]
function dunes(x: number, z: number, away: number) {
  if (away < 16) return 0
  let up = 0
  for (const [cx, cz, r, tall] of KNOLLS) {
    if (Math.abs(x - cx) > r || Math.abs(z - cz) > r) continue
    const f = 1 - Math.hypot(x - cx, z - cz) / r
    if (f > 0) up = Math.max(up, tall * f * f * (3 - 2 * f))
  }
  const near = Math.min(1, Math.max(0, (away - 16) / 34))
  return up * near * near * (3 - 2 * near)
}

/** People keep off the roads and yards. */
function offRoads(): (x: number, z: number) => boolean {
  const roads = areasOf(SEPANG_LAND).flatMap((p) => ('area' in p && SEPANG_LAND.colors.indexOf(p.color) !== 4 ? [p.area] : [])).map((a) => Array.from({ length: a.length / 2 }, (_, i) => new THREE.Vector2(a[i * 2], a[i * 2 + 1]))).map((pts) => ({ pts, box: new THREE.Box2().setFromPoints(pts) }))
  const p = new THREE.Vector2()
  return (x, z) => !roads.some((r) => r.box.containsPoint(p.set(x, z)) && inside(r.pts, x, z))
}

const SCREENS: readonly (readonly [x: number, z: number, tx: number, tz: number])[] = [[-375, 98, -560, 90], [528, 18, 640, 30]]

/** Dark blue boards on the wall between the lane of the pits and the straight: percent of the lap, and metres to the right of the middle. */
const PIT_WALL: Reach = [[-0.45, 8.2], [0, 8.24], [0.9, 8.66], [2.26, 9.02], [3.71, 9.46], [5.06, 9.92]]
function pitWall(site: Site) {
  const n = 22
  const p = (i: number) => {
    const lap = -0.45 + (5.5 * i) / n
    return at(site.course, lap, (reach(PIT_WALL, lap) ?? 9) - 0.7)
  }
  for (let i = 0; i < n; i++) {
    const [a, b] = [p(i), p(i + 1)]
    const long = Math.hypot(b.x - a.x, b.z - a.z)
    kitAt(site, (a.x + b.x) / 2, (a.z + b.z) / 2, (b.z - a.z) / long, -(b.x - a.x) / long, site.bright, (a.y + b.y) / 2).board(0, 0.12, 0, long, 0.95, AD.navy)
  }
}

/** Rows of orange blocks here and there in front of the walls behind the gravel. */
function orange(site: Site) {
  for (const [side, rows] of WALLS) for (let lap = rows[0][0] + 0.7; lap < rows[rows.length - 1][0] - 0.5; lap += 0.72) {
    const off = (reach(rows, lap) ?? 0) - 1.5
    // Another stretch of road may run close behind the wall.
    const mid = at(site.course, lap, side * off)
    if (site.course.survey(mid.x, mid.z).away < 13 || !site.free(mid.x, mid.z)) continue
    const many = Math.floor(lap * 7) % 3 ? 3 : 5
    for (let j = 0; j < many; j++) {
      const d = (j - (many - 1) / 2) * 0.052
      const p = at(site.course, lap + d, side * off)
      kitAt(site, p.x, p.z, -p.dz, p.dx).prism([[-1.3, -0.35], [1.3, -0.35], [1.3, 0.35], [-1.3, 0.35]], -0.1, 1.15, j % 2 ? '#e8641e' : '#d9541a')
    }
  }
}

function build(site: Site): Span[] {
  const { course } = site
  // The name on the dark strip at turn 1, read from the stand.
  const middle = 11.62
  mark(site, 'TORMELUND', 3.4, '#eceeee', (u, v) => {
    const lap = middle - (u / course.length) * 62
    const p = at(course, lap, -((reach(BLUE, lap) ?? 18) + 1.3 + (3.4 - v)))
    return [p.x, p.z]
  })
  slope(site)
  paddock(site)
  square(site)
  gateHouse(site)
  crowd(site, offRoads())
  forest(site)
  tyres(site)
  cloths(site)
  pitWall(site)
  orange(site)
  const six = (r: number) => Array.from({ length: 6 }, (_, i): [number, number] => [Math.cos((i * Math.PI) / 3) * r, Math.sin((i * Math.PI) / 3) * r])
  // Umbrellas against the sun all through the crowds.
  const next = random(53)
  for (const [from, to, side, near, far, full] of HILLS) for (let i = 0; i < (to - from) * 44 * full; i++) {
    const p = at(course, from + next() * (to - from), side * (near + 1 + next() * (far - near - 2)))
    if (!(CRESTED(p.x, p.z) || site.free(p.x, p.z)) || (site.shielded?.(p.x, p.z) ?? 9) < 2) continue
    const shade = ['#c4161c', '#e2b12c', '#23262b', '#2f5f9e', '#e9e9e4', '#d9781e', '#2f8f5a', '#23262b'][Math.floor(next() * 8)]
    kitAt(site, p.x, p.z).prism(six(0.78), 1.85 + next() * 0.35, 0.36, shade, 'plain', shade, six(0.08))
  }
  // Behind the crowd outside turn 4 a row of stalls in orange, blue, yellow and red, vans that sell food, and green flags.
  for (let i = 0; i < 34; i++) {
    const lap = 16.35 + i * 0.1
    // They stand side by side just above the last rows of people.
    const p = at(course, lap, -(lap < 18.4 ? 77 : 88.5) - (i % 3) * 0.8)
    if (!site.free(p.x, p.z)) continue
    if (i % 7 === 3) {
      const k = kitAt(site, p.x, p.z, -p.dz, p.dx)
      k.box(0, 0.4, 0, 2.3, 2.5, 5.2, ['#dba91f', '#e4e6e6', '#30353a'][i % 3])
      k.box(1.5, 2.1, 0, 1.2, 0.1, 4, '#e07a1f')
    } else if (i % 7 === 5) kitAt(site, p.x, p.z).box(0, 0, 0, 0.9, 4.2, 0.08, '#57b12f')
    else tent(site, p.x, p.z, i % 6 === 0 ? 6 : 4.6, 0.2 * i, i % 6 === 0 ? CLOTH : ['#e8760f', '#1d55b5', '#eab00f', '#c8141f', '#e8760f'][i % 5], i % 6 === 0 ? 0.5 : 0.3)
  }
  // Stalls above the slopes.
  for (const [lap, off, size] of [[17, -89, 9], [17.35, -90, 9], [17.7, -91, 11], [18.15, -94, 12], [18.6, -102, 12]] as const) {
    const p = at(course, lap, off)
    if (site.free(p.x, p.z)) tent(site, p.x, p.z, size)
  }
  const [north, south] = sides()
  for (const run of [north, south]) gallery(site, run, ...OVER, 48)
  // Dark blue boards on the wall below the first row, all along the straight.
  const [from, to] = [north[0].near, north[north.length - 1].near]
  const long = from.distanceTo(to)
  const k = kitAt(site, (from.x + to.x) / 2, (from.y + to.y) / 2, (to.y - from.y) / long, -(to.x - from.x) / long)
  for (let i = 0; i < 15; i++) {
    const [x, w] = [(i - 7) * (long / 15), long / 15]
    k.board(x, 0.1, 0.12, w, 1.15, AD.navy)
    // Dark cloth on the fence hides the wall above them.
    k.quad([x - w / 2, 1.25, 0.06], [x + w / 2, 1.25, 0.06], [x + w / 2, 2.7, 0.06], [x - w / 2, 2.7, 0.06], '#24282b')
  }
  // Behind them the tall fence, its dark posts bent over the track at the top.
  const posts = Math.round(long / 6)
  for (let i = 0; i <= posts; i++) {
    const x = (i - posts / 2) * (long / posts)
    k.quad([x - 0.08, 0, 0.1], [x + 0.08, 0, 0.1], [x + 0.08, 3.3, 0.1], [x - 0.08, 3.3, 0.1], '#25292c')
    for (const s of [-1, 1]) k.quad([x, 0, 0.1 + 0.09 * s], [x, 0, 0.1 - 0.09 * s], [x, 3.3, 0.1 - 0.09 * s], [x, 3.3, 0.1 + 0.09 * s], '#25292c')
    flat(k, [x, 3.3, 0.1], [x, 4, 0.8], 0.14, '#25292c')
    if (i < posts) for (const [y, z] of [[1.7, 0.1], [2.5, 0.1], [3.3, 0.1], [4, 0.8]]) flat(k, [x, y, z], [x + long / posts, y, z], 0.045, '#4a5054')
  }
  return [
    leaves(site, north, 48, { front: 20.6, back: 17.2 }),
    leaves(site, south, 48, { front: 20.6, back: 17.2 }),
    ...flower(site),
    ...vaults(site, first(), 7, { front: 21.5, back: 19.4, top: 15, lift: 3.5, open: true }),
    ...vaults(site, ninth(), 6, { front: 18, back: 16.6, top: 13.3, open: true }),
    ...pitRoofs(site),
    ...control(site),
    ...crest(site),
    ...SCREENS.flatMap(([x, z, tx, tz]) => {
      const d = Math.hypot(tx - x, tz - z)
      return site.free(x, z) ? [screen(kitAt(site, x, z, (tx - x) / d, (tz - z) / d), 10, 5.8, 4)] : []
    }),
  ]
}

const near = (b: Block, x: number, z: number, within = 12) => {
  const c = b.box.getCenter(new THREE.Vector2())
  return Math.hypot(c.x - x, c.y - z) < within
}
/** Buildings of the map that ours take the place of, and some that no picture shows. */
const TAKEN: readonly Pair[] = [[-609, 229], [-604, 250], [-603, 273], [121, 64], [250, 36], [287, 13], [327, 8], [-200, 330], [-8, -75], [-9, -60], [-302, -111], [-250, -119], [26, -51], [-190, 196]]
function house(site: Site, b: Block): boolean {
  if (TAKEN.some(([x, z]) => near(b, x, z)) || near(b, 290, 480, 60)) return true
  // The long low hall beyond race control: grey, with a dark blue front towards the track.
  if (near(b, 196, 57)) {
    const hall = kitAt(site, 196, 57, 0.088, 0.996)
    hall.box(0, 0, 0, 36, 5, 22, '#a9aeb0', 'plain', '#b4b8b9')
    hall.box(0, 5, 0.6, 37.4, 0.9, 24, '#4a5054', 'plain', '#b4b8b9')
    hall.quad([-10, 0.3, 11.05], [14, 0.3, 11.05], [14, 4.4, 11.05], [-10, 4.4, 11.05], NAVY)
    return true
  }
  const { k, w, d } = plot(site, b)
  // The eight houses of the teams, with a glass front under a flat roof.
  if (near(b, -134, 38, 52) || near(b, 32, 26, 56)) {
    suite(site, k, w, d, { floors: 2, roof: '#b9bdbd', wall: '#c9cdcd', glass: '#2c373d', trim: '#dfe2e1', rise: 0.5 }, Math.round(b.box.min.x) & 255)
    return true
  }
  const big = w * d > 900
  k.box(0, 0, 0, w, big ? 6 : 3.6, d, big ? '#c6cac9' : '#d3d2c6', big ? 'shed' : 'plain', '#c9cccb')
  if (!big) k.box(0, 3.6, 0, w + 1.6, 0.3, d + 1.6, '#cfd1cd')
  return true
}

const GREEN_OF = ['#4d6b35', '#557339', '#46622f'] as const
/** Jungle and oil palms beyond the map, one line of crowns behind the other all round, as the pictures from the air have it. */
export function jungle(course: Course): Planted[] {
  const next = random(91)
  const out: Planted[] = []
  const { x0, x1, z0, z1 } = course.bounds()
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2]
  for (const [far, step] of [[230, 11], [330, 12], [470, 14], [680, 17], [960, 26], [1350, 38]]) {
    const [a, b] = [(x1 - x0) / 2 + far, (z1 - z0) / 2 + far]
    for (let t = 0; t < Math.PI * 2;) {
      const [x, z] = [cx + Math.sin(t) * a, cz + Math.cos(t) * b]
      t += (step * (0.7 + next() * 0.6)) / Math.hypot(Math.cos(t) * a, Math.sin(t) * b)
      const wave = Math.sin(t * 9 + far) + Math.sin(t * 19 - far)
      if (wave < -1.3) continue
      const deep = (next() - 0.5) * 0.3 * far + wave * 0.1 * far
      const gone = Math.hypot(x - cx, z - cz)
      const [px, pz] = [x + ((x - cx) / gone) * deep, z + ((z - cz) / gone) * deep]
      // The corners of the map stand out beyond an oval round it.
      if (Math.max(x0 - px, px - x1, z0 - pz, pz - z1) < 150) continue
      const palm = Math.sin(t * 13 + far) > 0.1
      const size = (palm ? 1.15 : 1) + next() * 0.35 + far / 3500
      // Their trunks are hidden, so that the line of crowns closes down to the ground.
      out.push([px, pz, size, palm ? 'palm' : 'broadleaf', GREEN_OF[Math.floor(next() * 3)], size * (palm ? 4.5 + next() * 2 : 2.6)])
    }
  }
  return out
}

/** Oil palms and jungle where the picture from above shows them, and the tall palms planted along the square and the ridge. */
function trees(course: Course): Planted[] {
  const next = random(19)
  const wild = treesOf(SEPANG_LAND, (x, z) => {
    const palm = Math.sin(x / 90 + 1) + Math.cos(z / 70) > -0.6 ? next() < 0.92 : next() < 0.45
    return [x, z, palm ? 0.8 + next() * 0.4 : 0.8 + next() * 0.5, palm ? 'palm' : 'broadleaf']
  })
  // Behind the slope outside turn 4 stands a single row of tall palms.
  const ridge = Array.from({ length: 24 }, (_, i): Planted => {
    const p = at(course, 16.3 + i * 0.15, -(82 + i * 0.95) - next() * 3)
    return [p.x, p.z, 0.95 + next() * 0.25, 'palm']
  })
  // A wall of oil palms along the edge of the forest wherever it can be seen from the road: young ones whose fronds touch the ground,
  // taller ones over them, and grown palms and bushy trees behind.
  const { on, far } = wooded(course)
  const edge: Planted[] = []
  for (const key of on) {
    const [i, j] = placeOf(key)
    for (const [di, dj] of WAYS) {
      if (on.has(squareKey(i + di, j + dj))) continue
      const spot = (out: number, u: number): [x: number, z: number] => [(i + 0.5 + di * out + dj * u) * SQUARE, (j + 0.5 + dj * out + di * u) * SQUARE]
      const { away } = far(...spot(0.5, 0))
      // An edge that looks away from the road is only seen from above.
      if (away > 190 || away < 24 || (away > 45 && far(...spot(1.7, 0)).away > away + 4)) continue
      // The crown of a palm is this high over its foot.
      const palm = (out: number, u: number, size: number, crown: number, tint: string) => {
        const [x, z] = spot(out, u + (next() - 0.5) * 0.16)
        if (far(x, z).away > 28) edge.push([x, z, size, 'palm', tint, 9.4 * size - crown])
      }
      for (const u of away < 105 ? [-0.25, 0.25] : [0]) palm(0.4 + next() * 0.2, u, (away < 105 ? 0.75 : 1.1) + next() * 0.8, 1 + next() * 2.9, ['#e3edb4', '#cfe09c', '#f0f2c4'][Math.floor(next() * 3)])
      for (const u of away < 75 ? [-0.2, 0.28] : [0.3]) palm(0.2 + next() * 0.12, u, 0.95 + next() * 0.65, 3.9 + next() * 2.8, ['#b9cf92', '#a8c082', '#c6d79c'][Math.floor(next() * 3)])
      if (next() < 0.5) palm(-0.05, 0, 1 + next() * 0.3, 8.4 + next() * 2, ['#8ca86c', '#98b276', '#7f9c60'][Math.floor(next() * 3)])
      else edge.push([...spot(-0.05, (next() - 0.5) * 0.5), 0.85 + next() * 0.35, 'broadleaf', ['#8ca86c', '#98b276', '#7f9c60'][Math.floor(next() * 3)], 2])
    }
  }
  return [
    ...jungle(course),
    ...edge,
    ...ridge,
    ...wild.filter(([x, z]) => {
      const s = far(x, z)
      // Behind the wall of palms, and far from the road, half of the trees do.
      if ((s.away > 190 || (s.away > 95 && on.has(squareKey(Math.floor(x / SQUARE), Math.floor(z / SQUARE))))) && Math.abs(Math.round(x * 7 + z * 13)) % 20 < 11) return false
      return s.away > 26 && !(s.progress > 0.158 && s.progress < 0.205 && s.away < 260 && x < -440)
    }),
    ...planting(course, [
      [9, 0.95, 'palm', -560, -62, -582, -110, -580, -170, -556, -226], [10, 1, 'palm', -640, 30, -620, -40, -600, -66],
      [10, 0.85, 'palm', -212, 184, -330, 188, -470, 208], [10, 0.85, 'palm', -215, 226, -330, 246, -450, 270],
      [13, 0.75, 'palm', -170, 196, 60, 166, 300, 130], [12, 0.8, 'palm', -190, 60, -60, 50, 80, 40], [12, 0.8, 'palm', -215, -8, -60, -22, 60, -32],
      [14, 0.9, 'palm', 176, -130, 214, -128, 262, -122],
    ], [[180, -150, 30, 10, 0.95, 'palm'], [240, -160, 30, 9, 0.95, 'palm']], 27, 20),
  ]
}

/** One name along each stretch of wall, as race week has it. */
const BOARDS: readonly (readonly [from: number, to: number, ad: number | null])[] = [
  [0, 9.6, AD.navy], [9.6, 13.4, AD.black], [13.4, 15.6, AD.blue], [15.6, 22.6, AD.black], [22.6, 28, null], [28, 31, AD.navy], [31, 37, AD.yellow], [37, 42.4, AD.navy], [42.4, 46, AD.black], [46, 51, AD.yellow], [51, 56, null], [56, 59, AD.blue], [59, 65, AD.green], [65, 69, null], [69, 77, AD.yellow], [77, 91, AD.navy], [91, 94, AD.yellow], [94, 100, AD.navy],
]
function board(lap: number, side: -1 | 1): number | 'tyres' | null {
  const l = ((lap % 100) + 100) % 100
  const beds = WALLS.some(([s, rows]) => s === side && l > rows[0][0] + 0.3 && l < rows[rows.length - 1][0] - 0.3)
  const ad = BOARDS.find(([a, b]) => l >= a && l < b)?.[2] ?? null
  // Tyres behind belts of black rubber at the end of the gravel, with a board in every third place; only boards where the stand and the palms look on.
  if (beds && !(side === L && ((l > 9.6 && l < 13.4) || (l > 15.6 && l < 19.6)))) return Math.floor(l * 2.6) % 3 === 0 ? ad : 'tyres'
  return ad
}

/** Jungle on low hills all round, and the blue mountains that stand behind Kuala Lumpur, north-east of the circuit. */
const MOUNTAINS: Own['mountains'] = {
  list: [[2900, -58, 62, '#33482a', '#4c5c35', 0.12], [4300, -58, 130, '#44605c', '#4d665a', 0.05], [5700, -58, 500, '#4d6c8e', '#577596', 0]],
  hazy: true,
  share: (bearing) => 0.42 + 0.58 * Math.max(0, Math.cos(((bearing - 62) * Math.PI) / 180)) ** 1.5,
}

export const SEPANG: Own = {
  mountains: MOUNTAINS,
  gravel: GRAVEL, tarmac: TARMAC, paint: PAINT, stands, house, build, solids: hallSolids, trees, board, wall, pits, dunes,
  bare: STRIPS.flatMap((p) => ('band' in p ? [p.band] : [])),
  // Tall wire all along the stands on both straights.
  fenced: (lap, side) => side === L && (lap > 78 || lap < 9.4),
  uncleared: () => false,
  concrete: '#a7a8a3',
  cover: ['#1e2225', '#2a2e31'],
}
