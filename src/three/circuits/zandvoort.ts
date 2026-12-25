import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import type { Slice } from '../env-stands'
import { type P3, rect } from '../landmark-kit'
import { FLOOR, frameAt, type PitTools } from '../pit-building'
import { random } from '../textures'
import type { Grandstand, Own, Paint, Planted, Site } from './own'
import { at, band, bed, below, beside, block, flags, front, gantry, grandstand, kitAt, L, lattice, lay, lit, marquee, type Pair, patches, picnic, plot, R, ribbon, ring, screenTruck, shed, type Spot, write, UNDER } from './parts'
import type { Tier } from './terrace'

/**
 * Zandvoort as it stands on race day: a road through the dunes behind the beach, with long open stands
 * on scaffolding that only go up for the race. Places were measured on a picture from the air.
 */

const [SAND, BLUE, GREEN, WHITE, ORANGE, PURPLE] = ['#cdb48c', '#2a8fd6', '#1f9e5a', '#f0efea', '#f26a1f', '#5a2fbf']

const PAINT: Paint[] = [
  // The paddock, the arena behind it and the yards behind the stands are paved.
  { color: '#8f8a83', area: [70, -340, 140, -505, 196, -486, 160, -392, 128, -352, 92, -338] },
  { color: '#8f8a83', area: [-2, -196, 40, -290, 66, -300, 62, -250, 118, -180, 96, -90, 108, 20, 60, 66, -20, 60, -52, 10, -30, -90] },
  { color: '#98928a', area: [-70, -210, -40, -200, 36, -390, 84, -520, 64, -530, -10, -340] },
  { color: '#a59a86', area: [-190, -160, -120, -170, -46, -330, 4, -470, -60, -500, -140, -440, -210, -290] },
  { color: '#98928a', area: [208, -196, 292, -232, 330, -238, 324, -272, 262, -280, 200, -236] },
  { color: '#98928a', area: [590, -205, 660, -222, 672, -196, 640, -190, 586, -186] },
  // The sandy track that runs all round outside the fences.
  ...([[9.4, 15.6, L], [21.6, 46.6, L], [49, 53.4, R], [57, 62, R]] as const).map(([a, b, side]): Paint => ({ color: SAND, strength: 0.8, band: band(side, [a, 27, 29], [a + 0.5, 25, 31], [(a + b) / 2, 27, 33], [b - 0.5, 25, 31], [b, 27, 29]) })),
  // Bare sand inside the third and the seventh corner, and by the lake.
  { color: SAND, loose: 5, area: [118, -262, 150, -268, 176, -290, 170, -324, 146, -318, 128, -296, 112, -284] },
  { color: SAND, loose: 4, strength: 0.9, band: band(R, [36.6, 13, 15], [37.6, 13, 24], [39, 13, 27], [40.6, 13, 24], [42, 13, 16]) },
  { color: SAND, loose: 5, strength: 0.9, area: [566, -196, 578, -184, 566, -168, 552, -160, 548, -172, 556, -188] },
  // Blown-out hollows in the dunes beside the road.
  ...[[262, -345, 15], [300, -362, 11], [352, -352, 17], [415, -340, 12], [470, -352, 16], [520, -392, 14], [610, -412, 18], [668, -420, 12], [738, -418, 15], [262, -470, 16], [252, -540, 12], [276, -600, 15], [905, -330, 13], [930, -220, 16], [650, -318, 12], [700, -322, 9], [760, -300, 13], [812, -250, 12], [330, -92, 14], [262, -96, 10], [70, -716, 14], [120, -738, 16], [30, -700, 12]].map(([x, z, r], i): Paint =>
    ({ color: SAND, loose: 5, strength: 0.9, area: ring(x, z, r, 14).map((v, k) => v + Math.sin(i * 5 + (k >> 1) * 2.3) * r * 0.3) })),
]

/** Colours painted on the run-off. */
const RIBBONS = [
  // The run-off outside the first corner, and wide bands behind the kerbs above the two banked ones.
  ribbon(L, [GREEN, GREEN, BLUE], [6.9, 5, 6.6], [7.3, 5, 11], [8, 5, 12], [8.5, 5, 7]),
  ribbon(R, [BLUE, GREEN], [18.2, 5, 6.6], [18.7, 5, 12.4], [20.9, 5, 12.4], [21.5, 5, 6.6]),
  ribbon(L, [BLUE, GREEN], [84.9, 5, 6.6], [85.6, 5, 12], [90.6, 5, 12], [91.4, 5, 6.6]),
  ribbon(R, [GREEN], [71.6, 6.8, 7.4], [72, 7, 10], [73.4, 7, 10], [74, 6.8, 7.4]),
]

/** Room for the bands above the banking. */
const TARMAC = [
  band(L, [6.8, 5, 6.6], [7.3, 5, 11.4], [8, 5, 12.4], [8.6, 5, 7]),
  band(R, [18.1, 5, 6.6], [18.7, 5, 12.8], [20.9, 5, 12.8], [21.6, 5, 6.6]),
  band(L, [84.8, 5, 6.6], [85.6, 5, 12.4], [90.6, 5, 12.4], [91.5, 5, 6.6]),
]

const GRAVEL = [
  band(L, [7.7, 15, 17], [8.2, 14, 30], [8.8, 10, 30], [9.4, 8, 20], [10, 8, 10]),
  band(L, [40, 8, 11], [40.6, 8, 24], [42, 8, 28], [43.6, 8, 24], [44.6, 8, 12]),
  band(L, [47.6, 8, 10], [48.4, 8, 20], [49.6, 8, 18], [50.6, 8, 10]),
  band(R, [57.2, 8, 10], [57.8, 8, 22], [59.4, 8, 26], [61, 8, 18], [62, 8, 10]),
]

const SHIRTS = ['#ff8a1e', '#ff7a12', '#ff8f2a', '#ff7a12', '#ff9a3c', '#ff6a10', '#ffffff', '#3a4a7a', '#ffb060', '#8c93b0']
const deck = (lift: number, deep: number, rise: number): Tier[] => [{ lift, walk: 1, deep, rise }]

/** Smaller stands: their front rows, with the seats to the left of that way. */
const LOOP: Pair[][] = [[[592, -164], [664, -184]], [[652, -238], [574, -228]]]
const INNER: Pair[] = [[238, -204], [286, -222]]

interface Planned {
  run: Slice[]
  tiers: Tier[]
  color: string
}

/** Every stand, with its colour of seats. */
function planned(course: Course): Planned[] {
  const [navy, blue, grey] = ['#22305c', '#2f58b4', '#4a4e57']
  return [
    // Along the pit straight, on the side of the sea: from the last corner to the first.
    { run: beside(course, 94.5, 97.9, -17, 25), tiers: deck(2, 23, 11), color: navy },
    { run: beside(course, 98.1, 99.8, -17, 25), tiers: deck(2, 23, 10), color: '#a9aaa8' },
    { run: beside(course, 100, 103.6, -17, 25), tiers: deck(2, 23, 9), color: '#8f9091' },
    { run: beside(course, 103.8, 107.2, -17, 26), tiers: deck(2, 24, 12), color: navy },
    // Above the banking of the third corner.
    { run: beside(course, 19.5, 21, 16, 9), tiers: deck(3.4, 8, 4), color: grey },
    // Round the arena: a long blue one, and grey ones facing it.
    { run: beside(course, 67.2, 72.4, -18, 29), tiers: deck(2, 27, 13), color: blue },
    { run: beside(course, 73.7, 78.2, 18, 21), tiers: deck(2, 19, 9.5), color: grey },
    { run: beside(course, 78.5, 81, 18, 16), tiers: deck(2, 14, 7), color: grey },
    { run: front(INNER, 13, R), tiers: deck(2, 11, 5.5), color: grey },
    { run: front(LOOP[0], 17, L), tiers: deck(2, 15, 8), color: blue },
    { run: front(LOOP[1], 26, L), tiers: deck(2, 24, 10), color: grey },
  ]
}

const stands = (course: Course): Grandstand[] => planned(course).map(({ run, tiers, color }, i) =>
  grandstand(course, run, { tiers, seats: patches(['#d8621c', color, '#d8621c'], 31 + i, 6), full: 0.3, packed: 0.92, folk: ['fans'], shirts: SHIRTS, seed: 41 + i, scaffold: true, concrete: '#cfd3d5', more: i === 2 ? 6 : 1, level: i > 8 }))

/** Walls of printed cloth along the front of the stands, which fade from purple to orange and back. */
function skirts(site: Site, { run, tiers }: Planned) {
  const [a, b] = [new THREE.Color(PURPLE), new THREE.Color(ORANGE)]
  site.out.kind = 0
  let along = 0
  for (let i = 0; i + 1 < run.length; i++) {
    const [p, q] = [run[i], run[i + 1]]
    const long = p.near.distanceTo(q.near)
    const color = a.clone().lerp(b, 0.5 - Math.cos((along / 34) * Math.PI) * 0.5).multiplyScalar(site.bright * 1.1)
    along += long
    const spot = (s: Slice, up: number): P3 => {
      const f = -0.12 / s.near.distanceTo(s.far)
      const [x, z] = [s.near.x + (s.far.x - s.near.x) * f, s.near.y + (s.far.y - s.near.y) * f]
      return [x, site.course.survey(s.near.x, s.near.y).y + up, z]
    }
    const high = tiers[0].lift + 0.9
    site.out.quad(spot(p, 0.1), spot(q, 0.1), spot(q, high), spot(p, high), color)
    // The same cloth hangs on the back, over the scaffolding.
    const back = (s: Slice, up: number): P3 => {
      const f = 0.3 / s.near.distanceTo(s.far)
      const [x, z] = [s.far.x + (s.far.x - s.near.x) * f, s.far.y + (s.far.y - s.near.y) * f]
      return [x, site.course.survey(s.near.x, s.near.y).y + up, z]
    }
    const top = tiers[0].lift + tiers[0].rise + 1.3
    site.out.quad(back(q, top - 3.4), back(p, top - 3.4), back(p, top), back(q, top), color)
  }
}

/** Roofs of pale cloth in broad panels over the stand opposite the pits, with a dark gap between each two. */
function canopies(site: Site): Span[] {
  const run = beside(site.course, 100, 103.6, -15.5, 27, 17)
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  const under = kitAt(site, 0, 0, 0, 1, UNDER, 0)
  const y = run.reduce((sum, s) => sum + site.course.survey(s.near.x, s.near.y).y, 0) / run.length
  const [low, high] = [y + 9.4, y + 14.6]
  for (let i = 0; i + 1 < run.length; i++) {
    const p = (f: number, g: number, up: number): P3 => {
      const [a, b] = [run[i], run[i + 1]]
      const [nx, nz] = [a.near.x + (b.near.x - a.near.x) * f, a.near.y + (b.near.y - a.near.y) * f]
      const [fx, fz] = [a.far.x + (b.far.x - a.far.x) * f, a.far.y + (b.far.y - a.far.y) * f]
      return [nx + (fx - nx) * g, up, nz + (fz - nz) * g]
    }
    const [f0, f1] = [0.03, 0.97]
    k.quad(p(f0, 0, low), p(f1, 0, low), p(f1, 1, high), p(f0, 1, high), '#e9e2d0')
    k.quad(p(f0, 0, low - 0.9), p(f1, 0, low - 0.9), p(f1, 0, low), p(f0, 0, low), '#f5f1e6')
    under.quad(p(f0, 0, low - 0.15), p(f1, 0, low - 0.15), p(f1, 1, high - 0.15), p(f0, 1, high - 0.15), below('#d8d2c4'))
    for (const g of [0.02, 0.98]) k.beam(p(0, g, y), p(0, g, g < 0.5 ? low : high), 0.3, '#dadcdc')
  }
  const [a, b] = [run[0], run[run.length - 1]]
  return [{ a: a.near.clone().lerp(a.far, 0.5), b: b.near.clone().lerp(b.far, 0.5), wide: 28, low: low - 1, high: high + 0.5 }]
}

/** Boxes for guests in long white rows behind the stands, a storey above the others. */
function lodges(site: Site, from: number, to: number, near: number, deep: number, foot: number, tall: number) {
  const run = beside(site.course, from, to, near, deep, 20)
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  for (let i = 0; i + 1 < run.length; i++) {
    const [a, b] = [run[i], run[i + 1]]
    const y = site.course.survey(a.near.x, a.near.y).y
    const pts = [a.near, b.near, b.far, a.far].map((p) => [p.x, p.y] as const)
    k.prism(pts, y + foot, tall, '#e9e9e6', 'suite', WHITE)
    if (foot > 0) k.prism(pts, y - 1, foot + 1, '#8f9396', 'truss')
  }
}

/**
 * The house for guests inside the first corner: white below, a glazed floor above with a terrace in orange,
 * and a white roof in many peaks.
 */
function clubhouse(site: Site, b: Block) {
  const { k, w, d } = plot(site, b)
  k.box(0, 0, 0, w - 2, 3.6, d - 6, WHITE, 'plain')
  k.box(0, 3.6, 0, w, 0.5, d, '#d8d6d0')
  k.box(0, 4.1, 0, w - 4, 3.4, d - 8, '#4e5a60', 'glass')
  k.box(0, 7.5, 0, w, 0.5, d, '#d8d6d0')
  k.box(0, 8, 0, w - 4, 3, d - 9, '#5a6266', 'glass')
  for (const s of [-1, 1]) for (const y of [4.1, 8]) k.quad([-w / 2, y, (s * d) / 2], [w / 2, y, (s * d) / 2], [w / 2, y + 1.1, (s * d) / 2], [-w / 2, y + 1.1, (s * d) / 2], ORANGE)
  for (const s of [-1, 1]) for (const y of [4.1, 8]) k.quad([(s * w) / 2, y, -d / 2], [(s * w) / 2, y, d / 2], [(s * w) / 2, y + 1.1, d / 2], [(s * w) / 2, y + 1.1, -d / 2], ORANGE)
  const n = Math.round(w / 10)
  const wide = w / n
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const [x, z] = [(i + 0.5) * wide - w / 2, (s * d) / 4]
    k.prism(rect(x, z, wide, d / 2), 11, 2.6, WHITE, 'plain', WHITE, rect(x, z, wide * 0.12, 0.6))
    k.box(x - wide / 2 + 0.2, 0, (s * d) / 2 - s * 0.2, 0.3, 11, 0.3, '#e6e6e2')
  }
  return true
}

function house(site: Site, b: Block): boolean {
  const { x, y: z } = b.box.getCenter(new THREE.Vector2())
  const near = (u: number, v: number, r: number) => Math.hypot(x - u, z - v) < r
  if (near(172, -598, 26)) return clubhouse(site, b)
  // Outlines of last year's tents and stands in the paddock and the arena.
  if (near(290, -252, 50)) {
    const { k, w, d } = plot(site, b)
    k.box(0, 0, 0, w - 3, 4.4, d - 3, '#cfd2d3', 'glass')
    k.box(0, 4.4, 0, w, 0.9, d, ORANGE)
    k.prism(rect(0, 0, w, d), 5.3, 1.6, WHITE, 'plain', WHITE, rect(0, 0, w - 6, d * 0.3))
    return true
  }
  if (x > -60 && x < 130 && z > -230 && z < 70) return shed(site, b, '#e8e8e4', '#f1f1ee', Math.min(b.h, 4.6), 'shed')
  if (x > 60 && x < 215 && z < -330 && z > -570) return shed(site, b, '#e4e5e4', '#f1f1ee', Math.min(b.h, 4.2), 'door')
  // The bungalows between the circuit and the sea: brick and white, with low tiled roofs.
  if (x < -60 && z > -130 && z < 180 && b.h < 6) {
    const { k, w, d } = plot(site, b)
    k.box(0, 0, 0, w, 2.7, d, Math.round(x) % 2 ? '#a4684c' : '#e2ddd0', 'house')
    k.roof(0, 2.6, 0, w + 0.8, 2.4, d + 1, '#8f3f2a')
    return true
  }
  // Marshals' huts, stores and toilets beside the road.
  if (z < 60 && x > -60) return shed(site, b, '#d9d5ca', '#b9b6ad', Math.min(b.h, 3.4), 'shed')
  return false
}

const SEAFRONT: Pair[] = [[-257, -851], [-339, -646], [-386, -511], [-401, -445], [-539, -72], [-600, 90]]

/** The beach: pavilions on the sand and rows of small white huts. */
function beach(site: Site) {
  const next = random(17)
  for (let i = 0; i + 1 < SEAFRONT.length; i++) {
    const [[ax, az], [bx, bz]] = [SEAFRONT[i], SEAFRONT[i + 1]]
    const long = Math.hypot(bx - ax, bz - az)
    const [dx, dz] = [(bx - ax) / long, (bz - az) / long]
    // The land lies to the east.
    const spot = (m: number, off: number) => [ax + dx * m - dz * -off, az + dz * m + dx * -off] as const
    for (let m = 40; m < long; m += 95) {
      const [x, z] = spot(m, 52)
      const k = kitAt(site, x, z, dz, -dx)
      k.box(0, 0, 0, 24, 0.8, 16, '#a58b68')
      k.box(0, 0.8, -3, 20, 3.2, 9, ['#e9e6dc', '#3f5c66', '#d9c9a4', '#c8d6d8'][Math.floor(next() * 4)], 'house')
      k.roof(0, 3.9, -3, 21, 1.8, 11, ['#6f6a60', '#8b3b2c', '#d8d5cb'][Math.floor(next() * 3)])
    }
    for (let m = 8; m < long; m += 7) {
      if (m % 95 < 62) continue
      const [x, z] = spot(m, 48)
      const k = kitAt(site, x, z, dz, -dx)
      k.box(0, 0, 0, 2.2, 2.3, 2, next() < 0.75 ? '#f2f1ec' : '#7fb0c8')
    }
  }
}

/** Camper vans in rows on the field between the stands and the sea road. */
function campers(site: Site) {
  const next = random(29)
  const [a, b, c, d]: Pair[] = [[-215, -170], [-150, -470], [-30, -500], [-118, -200]]
  for (let i = 0; i < 24; i++) for (let j = 0; j < 9; j++) {
    if (next() < 0.16) continue
    const [f, g] = [(i + next() * 0.3) / 24, (j + next() * 0.3) / 9]
    const mix = (n: 0 | 1) => (a[n] * (1 - f) + b[n] * f) * (1 - g) + (d[n] * (1 - f) + c[n] * f) * g
    const [x, z] = [mix(0), mix(1)]
    if (!site.free(x, z) || site.course.survey(x, z).away < 62) continue
    const k = kitAt(site, x, z, 0.94, 0.35)
    k.box(0, 0.5, 0, 2.3, 2.2, 6.2, next() < 0.8 ? '#f0f0ec' : '#c9ccd0', 'plain', '#fbfbf8')
    if (next() < 0.4) k.box(2.6, 0, 0, 2.6, 2.1, 4, ['#d8772c', '#3f6f9c', '#8a8f86', '#c94a34'][Math.floor(next() * 4)])
  }
}

function build(site: Site): Span[] {
  const { course } = site
  const spans = canopies(site)
  lay(site, RIBBONS)
  const all = planned(course)
  for (const s of all) skirts(site, s)
  lodges(site, 97.6, 100.4, -44, 11, 9, 5.4)
  lodges(site, 104.9, 106.9, -45, 6, 11.5, 3.4)
  // Behind the pits, lorries and white units stand in rows.
  for (const [lap, text] of [[22.8, 'BARNAQUAY'], [35, 'CHRONAVEL'], [46, 'BARNAQUAY'], [66.4, 'CHRONAVEL']] as const) {
    spans.push(gantry(site, lap, text, lap === 46 ? '#e9eae8' : '#15171a', lap === 46 ? '#1f6fb0' : '#ffffff', lap === 46 ? '#e4e5e4' : '#26292d'))
  }
  // White names on the bands above the banked corners.
  for (const [lap, side, text] of [[19.7, R, 'BARNAQUAY'], [87, L, 'CHRONAVEL'], [89.6, L, 'BARNAQUAY']] as const) {
    write(site, text, 2.4, WHITE, (u, v) => {
      const p = at(course, lap - (side * u * 1.7 * 100) / course.length, side * (8.6 + v))
      return [p.x, (site.top ?? site.level)(p.x, p.z) + 0.16, p.z]
    })
  }
  // Tall flags in purple and orange stand close together along the back rows.
  const banners: Pair[] = []
  for (const { run } of all) run.forEach((s, i) => void (i % 2 === 0 && banners.push([s.far.x, s.far.y])))
  const height = new Map(all.flatMap(({ run, tiers }) => run.map((s) => [s.far.x, course.survey(s.near.x, s.near.y).y + tiers[0].lift + tiers[0].rise - site.level(s.far.x, s.far.y)] as const)))
  for (const [i, spot] of banners.entries()) flags(site, [spot], height.get(spot[0])!, 7, [['#7a4fe0', '#ff8a3c', '#ff8a3c'][i % 3]])
  // The lattice mast behind the first corner.
  const mast = kitAt(site, 84, -712)
  lattice(mast, 0, 0, 2.6, 2.2, 0, 38, '#c9ced0', 0.3, 8)
  lattice(mast, 0, 0, 3.2, 3.2, 35, 38.6, '#d6dadb', 0.3, 1)

  for (const [lap, off, to, side] of [[17.4, 36, 20, -14], [55.4, -26, 53, 30], [71, 26, 68, -34], [83.6, 34, 80, 30], [9.8, 26, 8, -30], [40.6, 40, 41.4, -30]] as const) {
    const [s, q] = [at(course, lap, off), at(course, to, side)]
    const long = Math.hypot(q.x - s.x, q.z - s.z)
    if (site.free(s.x, s.z)) screenTruck(kitAt(site, s.x, s.z, (q.x - s.x) / long, (q.z - s.z) / long))
  }
  for (const [x, z, n, dx, dz] of [[-6, -110, 6, 12, 5], [16, -20, 5, 13, 2], [40, 20, 4, 11, -8], [680, -212, 1, 0, 0], [446, 40, 5, 14, 4]] as const) {
    for (let i = 0; i < n; i++) if (site.free(x + i * dx, z + i * dz)) marquee(kitAt(site, x + i * dx, z + i * dz, 0.4, 0.92), n === 1 ? 17 : 10, n === 1 ? 9 : 10)
  }
  beach(site)
  campers(site)

  // People in orange sit in thick groups all over the slopes of the dunes that look down on the road.
  const next = random(83)
  const spots: Spot[] = []
  for (const [from, to, side, near, far, count] of [[21.8, 34, L, 24, 50, 100], [34, 46, L, 32, 58, 115], [10, 15, L, 32, 52, 34], [34, 45, R, 30, 52, 85], [55, 58.4, R, 32, 52, 18], [66, 70, L, 52, 60, 10], [82, 90, R, 24, 40, 30]] as const) for (let i = 0; i < count; i++) {
    const { x, z, dx, dz } = at(course, from + (to - from) * next(), side * (near + (far - near) * next()))
    if (course.survey(x, z).away > near - 3 && site.free(x, z) && !spots.some((s) => Math.hypot(s.x - x, s.z - z) < 3.6)) spots.push({ x, z, fx: dz * side, fz: -dx * side })
  }
  picnic(site, spots, 71, ['#ff7a12', '#ff8a1e', '#ff6a10', '#ff8f2a', '#ff7a12', '#ff9a3c', '#f0640f', '#ffffff', '#2a3350'], true)
  return spans
}

const solids = (course: Course): Block[] => [block(course, rect(84, -712, 6, 6).map(([x, z]) => new THREE.Vector2(x, z)), 38)]

const ease = (x: number, a: number, b: number) => THREE.MathUtils.smoothstep(x, a, b)

/** Smooth hills and hollows, from 0 to 1. */
function waves(x: number, z: number) {
  const grid = (i: number, j: number) => {
    const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453
    return s - Math.floor(s)
  }
  const [i, j] = [Math.floor(x), Math.floor(z)]
  const [u, v] = [x - i, z - j].map((f) => f * f * (3 - 2 * f))
  const [a, b] = [grid(i, j) * (1 - u) + grid(i + 1, j) * u, grid(i, j + 1) * (1 - u) + grid(i + 1, j + 1) * u]
  return a * (1 - v) + b * v
}

/** How much higher the dunes stand than the land between the heights of the road, in metres. */
function dunes(x: number, z: number, away: number): number {
  const ramp = ease(away, 17, 42) * (1 - ease(away, 330, 500))
  if (ramp <= 0) return 0
  const flat = (u: number, v: number, r: number) => ease(Math.hypot(x - u, z - v), r, r + 35)
  const where = Math.max(
    ease(x, 205, 265) * ease(-z, 285, 335),
    ease(-z, 690, 735),
    ease(-x, -40, 30) * ease(-z, 590, 650) * 0.7,
    ease(x, 850, 895),
    ease(x, 545, 590) * ease(-z, 5, 40) * ease(-x, -900, -850) * 0.75 * flat(620, -200, 72),
    ease(x, 235, 290) * ease(-x, -560, -500) * ease(-z, -20, 10) * ease(away, 50, 72) * 0.6,
  )
  if (where <= 0) return 0
  const crest = waves(x / 82 + 3, z / 64 + 7) * 0.68 + waves(x / 37 + 11, z / 33 + 5) * 0.32
  return ramp * where * (1.5 + 11 * ease(crest, 0.3, 0.82))
}

/** Where thorn and pines cover the dunes: one bit for every 20 metres, from the north-west corner. */
const SCRUB = [
  '03fe0ffbfe270440', '03981fbffc3c0db8', '003f1ffff9fc1939', '003f1ffffffe3a43', '07000fe1fff67600', '0f087fe0fffefe03',
  '0e007f80fffcce47', '1c407c00fffd8401', '11401800fffd100c', '1f8005e0ffde701c', '3e0001e1f77e6338', '300001e0cffa0f08',
  '640001c41ffb8e04', '6c00007e3ffb06ff', '6800007fbffe00fb', '40000267dffe41fb', '000007ffdfcfe1fc', '000007fb7fffe1f5',
  '00000febbc7ff3f8', '00001fe13c7ffff8', '00001f81b80ffdf9', '00001f19ffc03dfc', '000013b9fff81fff', '000003b96fff1fff',
  '000007b81ff3dfff', '00001dff9fc0ffff', '000000fdd8001fff', '0000003c00000fff', '0000003801ff83db', '0000000000ff81f9',
  '00000000001f81f1', '00000000000381f9', '00000000000101f8', '00000000780101f8', '00000000f000c0c4', '00000000f000830d',
  '0000000070018613', '00000000400e0c07', '0000000e803c1807', '1000001e05fe18e6', '0000001e04fe39ff', '000001df00fc7ffe',
  '010003dfc0fc7fee', '00000fcfe0787fe7', '00001ffff0007ff7', '00003ff7f800fff7', '00003fcfff00fff3', '00003fbfffc1fff0',
  '02803ffffff3fff0', '03e03bfff8fffff2', '03c03ffff87f87f3', '03001fffe0ff81f9', '00003fffc33f01fc', '04003fff831fc1fc',
  '00007fff031f4600', '0000fb90001e7f00', '0031ff800000c380', '003cef8000008000', '0001ff80000c0000', '0001ff83803c3030',
]
const [WEST, NORTH, CELL] = [-160, -900, 20]

function trees(course: Course): Planted[] {
  const next = random(61)
  const out: Planted[] = []
  SCRUB.forEach((row, j) => {
    const bits = BigInt(`0x${row}`)
    for (let i = 0; i < 64; i++) {
      if (!((bits >> BigInt(63 - i)) & 1n)) continue
      const far = course.survey(WEST + (i + 0.5) * CELL, NORTH + (j + 0.5) * CELL).away
      // Pines stand in dark clumps further out, and thorn a metre or three high everywhere else.
      const pines = far > 110 && waves(i / 5 + 2, j / 5) > 0.66
      for (let k = 0; k < (pines ? 1 : 2); k++) {
        const [x, z, size] = [WEST + (i + next()) * CELL, NORTH + (j + next()) * CELL, pines ? 0.45 + next() * 0.2 : 0.26 + next() * 0.24]
        out.push([x, z, size, pines ? 'pine' : 'broadleaf', pines ? undefined : next() < 0.14 ? '#d8cf6a' : '#bcc99c', pines ? 1 : size * 5.4])
      }
    }
  })
  return out.filter(([x, z]) => course.survey(x, z).away > 21)
}

/** The pits: garages in white, one low floor above them behind dark glass, and a flat white roof. */
function pits({ layout, shell, glass, rail, sweep }: PitTools) {
  const { front: face, back, from, to } = layout
  const [white, dark, soft] = ['#eeeeea', '#2f373d', '#ecece8']
  const eave = face - 1.6
  const [one, top] = [FLOOR + 0.6, FLOOR + 4.4]
  sweep(shell, layout, from, to, [[[eave, FLOOR], [face, FLOOR], lit('#a5a6a3', 0.6)], [[eave, one], [eave, FLOOR], ORANGE], [[back, one], [eave, one], '#a9a69d']], 6)
  sweep(rail, layout, from, to, [[[eave + 0.1, one + 1.1], [eave + 0.1, one], '#c4cfd2']], 6)
  sweep(glass, layout, from, to, [[[face + 1.6, top - 0.3], [face + 1.6, one], dark], [[back, one], [back, top - 0.3], dark]], 6)
  sweep(shell, layout, from, to, [[[eave - 0.6, top + 0.5], [eave - 0.6, top], white], [[back + 0.8, top + 0.5], [eave - 0.6, top + 0.5], '#f4f4f1'], [[eave - 0.6, top], [back + 0.8, top], lit('#c9cac6', 0.7)], [[back + 0.8, top], [back + 0.8, top + 0.5], white], [[back, -1.5], [back, one], white]], 6)
  for (const p of layout.plots) shell.in(frameAt(layout, p.at - p.width / 2, face - 0.3, 0)).box([0, FLOOR / 2, 0], [0.7, FLOOR, 0.6], white)
  for (let u = from; u <= to; u += 7.5) shell.in(frameAt(layout, u, eave - 0.2, one)).box([0, 1.9, 0], [0.18, 3.8, 0.18], white)
  // Race control: a taller white block at the end towards the last corner.
  const [a, b] = [from + 2, from + 20]
  sweep(shell, layout, a, b, [[[face + 0.6, top + 4.4], [face + 0.6, top + 0.4], white], [[back - 1, top + 4.4], [face + 0.6, top + 4.4], '#e4e4e0'], [[back - 1, top + 0.4], [back - 1, top + 4.4], white]], 6)
  sweep(glass, layout, a + 0.6, b - 0.6, [[[face + 0.52, top + 3.4], [face + 0.52, top + 1.4], dark]], 6)
  // Windows in the wall at both ends.
  for (const [u, out] of [[from, -0.1], [to, 0.1]] as const) for (let n = 0; n < 5; n++) {
    const deep = back - face - 6
    glass.in(frameAt(layout, u + out, face + 4 + (deep * n) / 4, one)).box([0, 2, 0], [0.12, 1.8, deep / 6], dark)
  }
  for (const u of [a - 0.08, b + 0.08]) for (let n = 0; n < 3; n++) glass.in(frameAt(layout, u, face + 3 + ((back - face - 6) * n) / 2.4, top + 1.4)).box([0, 1, 0], [0.12, 1.7, 3.4], dark)
  shell.in(new THREE.Matrix4())
  glass.in(new THREE.Matrix4())
  const p = (u: number, out: number, up: number): P3 => {
    const q = layout.at(u, out)
    return [q.x, q.y + up, q.z]
  }
  for (const [u, near, low, high] of [[from, face + 1.6, -1.5, top], [to, face + 1.6, -1.5, top], [a, face + 0.6, top + 0.4, top + 4.4], [b, face + 0.6, top + 0.4, top + 4.4]] as const) {
    const four: [P3, P3, P3, P3] = [p(u, near, low), p(u, back - 1, low), p(u, back - 1, high), p(u, near, high)]
    for (const side of [four, [...four].reverse()]) shell.patch(side as [P3, P3, P3, P3], soft)
  }
}

/** Boards in blue and green by turns round the banked corners and the arena. */
const board = (lap: number, side: -1 | 1) => ((lap > 17 && lap < 22 && side > 0) || (lap > 71 && lap < 82) || (lap > 84 && lap < 93 && side < 0) ? (Math.floor(lap * 1.6) % 2 ? 10 : 9) : undefined)

export const ZANDVOORT: Own = { gravel: GRAVEL, tarmac: [...TARMAC, ...bed(RIBBONS)], paint: PAINT, bare: [...PAINT.flatMap((p) => ('band' in p ? [p.band] : [])), ...bed(RIBBONS)], stands, solids, house, build, trees, dunes, board, cover: '#2a6fb8', pits }
