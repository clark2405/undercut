import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import type { Slice } from '../env-stands'
import { type P3, rect } from '../landmark-kit'
import { inside } from '../mesh'
import { FLOOR, frameAt, type PitTools } from '../pit-building'
import { random } from '../textures'
import type { Wild } from '../wild'
import type { Grandstand, Mosaic, Own, Paint, Planted, Site } from './own'
import { at, band, bed, beside, block, front, gantry, grandstand, type Hill, hillside, kitAt, L, lattice, lay, mark, marquee, type Pair, patches, plot, R, ribbon, ring, screenTruck, shades, shed, type Spot, write } from './parts'
import type { Tier } from './terrace'

/**
 * Zandvoort as it stands on race day: a road through the dunes behind the beach, with long open stands
 * on scaffolding that only go up for the race. Places were measured on a picture from the air.
 */

const [SAND, BLUE, GREEN, WHITE, ORANGE, PURPLE] = ['#cdb48c', '#2a8fd6', '#1f9e5a', '#f0efea', '#f26a1f', '#5a2fbf']
/** Roofs and tents, a little darker than white so that they do not burn out in the sun. */
const CANVAS = '#e2e4e4'

const PAINT: Paint[] = [
  // The paddock, the arena behind it and the yards behind the stands are paved.
  { color: '#66635f', area: [70, -340, 140, -505, 196, -486, 160, -392, 128, -352, 92, -338] },
  { color: '#66635f', area: [-2, -196, 40, -290, 66, -300, 62, -250, 118, -180, 96, -90, 108, 20, 60, 66, -20, 60, -52, 10, -30, -90] },
  { color: '#6d6a65', area: [-70, -210, -40, -200, 36, -390, 84, -520, 64, -530, -10, -340] },
  { color: '#7c7b4a', loose: 14, area: [-190, -160, -120, -170, -46, -330, 4, -470, -60, -500, -140, -440, -210, -290] },
  { color: '#6d6a65', area: [208, -196, 292, -232, 330, -238, 324, -272, 262, -280, 200, -236] },
  { color: '#6d6a65', area: [590, -205, 660, -222, 672, -196, 640, -190, 586, -186] },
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
  grandstand(course, run, { tiers, seats: patches(['#d8621c', color, '#d8621c'], 31 + i, 6), full: 0.94, seed: 41 + i, scaffold: true, concrete: '#cfd3d5', more: i === 2 ? 6 : 1, level: i > 8 }))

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

/** A wide flag on a tall pole, purple at the top and orange below, that blows out from the sea. */
function pennant(site: Site, [x, z]: Pair, foot: number) {
  // The sun shines through the cloth, so that both sides are bright.
  const k = kitAt(site, x, z, -0.42, 0.91, site.bright * 1.35)
  k.box(0, foot, 0, 0.13, 7.6, 0.13, '#dfe2e2')
  const wave = (u: number) => Math.sin(u * 2.1 + x) * 0.22 * u * 0.4
  const colors = ['#ff7a2e', '#d9456a', '#8a3fc0', '#5a2fbf']
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) {
    const p = (a: number, b: number): P3 => [0.1 + a * 1.1, foot + 5.2 + b * 0.55 - a * 0.1, wave(a * 1.1)]
    // The orange climbs towards the free end.
    k.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), colors[Math.max(0, j - (i > 1 ? 1 : 0))])
  }
  for (const [text, up] of [['ZAND', 6.25], ['VOORT', 5.5]] as const) for (const s of [-1, 1]) {
    write({ ...site, bright: site.bright * 1.2 }, text, 0.55, '#f4eef2', (u, v) => k.at([1.7 + u * 1.05, foot + up + v - 0.15, wave(1.7 + u) + s * 0.03]))
  }
}

/** Roofs of pale cloth in broad panels over the stand opposite the pits, with a dark gap between each two. */
function canopies(site: Site): Span[] {
  const run = beside(site.course, 100, 103.6, -15.5, 27, 17)
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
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
    k.quad(p(f0, 0, low - 0.15), p(f1, 0, low - 0.15), p(f1, 1, high - 0.15), p(f0, 1, high - 0.15), '#d8d2c4')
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
    k.prism(pts, y + foot, tall, '#e9e9e6', 'suite', CANVAS)
    if (foot > 0) k.prism(pts, y - 1, foot + 1, '#8f9396', 'truss')
  }
}

/**
 * The house for guests inside the first corner: white below, a glazed floor above with a terrace in orange,
 * and a white roof in many peaks.
 */
function clubhouse(site: Site, b: Block) {
  const { k, w, d } = plot(site, b)
  k.box(0, 0, 0, w - 2, 3.6, d - 6, CANVAS, 'plain')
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
    k.prism(rect(x, z, wide, d / 2), 11, 2.6, CANVAS, 'plain', CANVAS, rect(x, z, wide * 0.12, 0.6))
    k.box(x - wide / 2 + 0.2, 0, (s * d) / 2 - s * 0.2, 0.3, 11, 0.3, '#e6e6e2')
  }
  return true
}

/** The edge of the sea, from north to south. The land lies to the east. */
const SEAFRONT: Pair[] = [[165, -1939], [34, -1655], [-96, -1313], [-157, -1128], [-257, -851], [-339, -646], [-386, -511], [-401, -445], [-539, -72], [-610, 84], [-657, 234], [-736, 397], [-793, 572], [-875, 798], [-998, 1092], [-1083, 1316]]
function house(site: Site, b: Block): boolean {
  const { x, y: z } = b.box.getCenter(new THREE.Vector2())
  const near = (u: number, v: number, r: number) => Math.hypot(x - u, z - v) < r
  if (near(172, -598, 26)) return clubhouse(site, b)
  // Outlines of last year's tents and stands in the paddock and the arena.
  if (near(290, -252, 50)) {
    const { k, w, d } = plot(site, b)
    k.box(0, 0, 0, w - 3, 4.4, d - 3, '#cfd2d3', 'glass')
    k.box(0, 4.4, 0, w, 0.9, d, ORANGE)
    k.prism(rect(0, 0, w, d), 5.3, 1.6, CANVAS, 'plain', CANVAS, rect(0, 0, w - 6, d * 0.3))
    return true
  }
  if (x > -60 && x < 130 && z > -230 && z < 70) return shed(site, b, '#e8e8e4', '#e2e4e4', Math.min(b.h, 4.6), 'shed')
  if (x > 60 && x < 215 && z < -330 && z > -570) return shed(site, b, '#e4e5e4', '#e2e4e4', Math.min(b.h, 4.2), 'door')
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

/** The beach: pale sand with surf along it, pavilions, and rows of small white huts. */
function beach(site: Site) {
  const next = random(17)
  const paint = (c: string) => new THREE.Color(c).multiplyScalar(site.bright)
  const line = new THREE.CatmullRomCurve3(SEAFRONT.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal')
  const n = 110
  const spine = Array.from({ length: n + 1 }, (_, i) => {
    const [p, d] = [line.getPointAt(i / n), line.getTangentAt(i / n)]
    return { p, d }
  })
  const spot = (i: number, off: number) => {
    const { p, d } = spine[i]
    return [p.x - d.z * -off, p.z + d.x * -off] as const
  }
  const { out } = site
  out.kind = 0
  // Wet and dark at the edge of the water, then dry and pale up to the foot of the dunes.
  const across = [-6, 4, 12, 26, 48, 66, 80]
  const sands = ['#a08f72', '#b5a382', '#d0bc95', '#e3d3a8', '#e6d7ae', '#e3d3a8', '#d2bf92'].map(paint)
  out.sheet(spine.map((_, i) => across.map((off, k): P3 => {
    const wobble = k ? (waves(i / 3, k * 2 + 0.5) - 0.5) * 9 : 0
    const [x, z] = spot(i, off + wobble)
    return [x, Math.max(site.level(x, z), -2.1) + (k === across.length - 1 ? -0.3 : 0.25 + k * 0.03), z]
  })), (_, k) => sands[k].clone().multiplyScalar(0.94 + next() * 0.1))
  // Three lines of surf, flat on the water: ragged white fronts that trail off into it behind.
  const [foam, trail] = ['#e9efef', '#a4bac6'].map(paint)
  const fine = 420
  const coast = Array.from({ length: fine + 1 }, (_, i) => [line.getPointAt(i / fine), line.getTangentAt(i / fine)] as const)
  for (const [off, wide, share] of [[1.5, 4, 1.3], [-19, 5, 0.8], [-40, 5.5, 0.62]] as const) out.sheet(coast.map(([p, d], k) => {
    const reach = off + (waves(k / 9, off) - 0.5) * 11 + (waves(k / 2.3, off + 3) - 0.5) * 3
    const half = wide * (0.35 + waves(k / 1.9, off * 3) * 0.65) * THREE.MathUtils.clamp((share + 0.1 - waves(k / 11, -off)) * 6, 0, 1)
    const y = Math.max(site.level(p.x + d.z * reach, p.z - d.x * reach), -2.1) + 0.12
    return [-1.8 - waves(k / 1.3, off) * 1.4, -0.5, 0.5].map((by): P3 => [p.x + d.z * (reach + by * half), y, p.z - d.x * (reach + by * half)])
  }), (_, k) => (k ? foam : trail))
  for (let i = 0; i + 1 < SEAFRONT.length; i++) {
    const [[ax, az], [bx, bz]] = [SEAFRONT[i], SEAFRONT[i + 1]]
    if (az < -900 || bz > 900) continue
    const long = Math.hypot(bx - ax, bz - az)
    const [dx, dz] = [(bx - ax) / long, (bz - az) / long]
    const place = (m: number, off: number) => [ax + dx * m + dz * off, az + dz * m - dx * off] as const
    for (let m = 40; m < long; m += 95) {
      const [x, z] = place(m, 52)
      // Further north the map has the pavilions that stand there.
      if (z < 0) continue
      const k = kitAt(site, x, z, dz, -dx)
      k.box(0, 0, 0, 24, 0.8, 16, '#a58b68')
      k.box(0, 0.8, -3, 20, 3.2, 9, ['#e9e6dc', '#3f5c66', '#d9c9a4', '#c8d6d8'][Math.floor(next() * 4)], 'house')
      k.roof(0, 3.9, -3, 21, 1.8, 11, ['#8d8a80', '#b9b4a6', '#d8d5cb'][Math.floor(next() * 3)])
      // Sun shades on the sand in front.
      for (let c = 0; c < 5; c++) {
        const [px, pz] = place(m - 10 + c * 5, 36 + (c % 2) * 5)
        const y = site.level(px, pz) + 0.25
        const rim = [0, 1, 2, 3].map((e): P3 => [px + Math.cos(e * 1.571) * 1.8, y + 2.1, pz + Math.sin(e * 1.571) * 1.8])
        const color = paint(['#f0ede2', '#f0ede2', '#e07a2a', '#3f8fb0'][Math.floor(next() * 4)])
        for (let e = 0; e < 4; e++) site.out.triangle(rim[(e + 1) % 4], rim[e], [px, y + 2.8, pz], color)
      }
    }
    // White huts of four by six metres in one long row, a little apart, which stops for the pavilions.
    for (let m = 6; m < long; m += 10) {
      const [x, z] = place(m, 29)
      if ((z > 0 && Math.abs(((m + 55) % 95) - 47.5) > 31) || !site.free(x, z)) continue
      const k = kitAt(site, x, z, dz, -dx)
      k.box(0, 0, 0, 4, 2.7, 6, next() < 0.86 ? '#e6e7e3' : ['#a9c4cf', '#d8c08a', '#b9cbb8'][Math.floor(next() * 3)])
      k.roof(0, 2.7, 0, 4.4, 1.2, 6.4, '#d9dbd8')
      k.quad([-1.1, 0.1, 3.02], [1.1, 0.1, 3.02], [1.1, 2.1, 3.02], [-1.1, 2.1, 3.02], '#5a6a72')
    }
  }
}

/** The streets of the town south of the circuit, from the map. */
const STREETS: readonly number[][] = [
  [340, 523, 362, 522, 523, 466], [333, 552, 472, 503, 500, 490, 525, 474], [270, 419, 273, 444, 280, 462, 326, 516], [523, 466, 551, 445, 602, 379, 597, 360, 544, 310], [544, 310, 498, 269, 464, 249],
  [544, 310, 603, 260, 661, 250], [907, 265, 874, 255, 796, 312], [865, 406, 796, 312], [914, 494, 899, 453, 865, 406],
  [-452, 112, -402, 171, -386, 201, -375, 241, -376, 290], [-378, 290, -386, 318, -409, 367, -465, 488], [-370, 292, -349, 299, -314, 322, -300, 311], [-404, 369, -370, 292],
  [52, 812, 66, 767, 88, 730, 106, 692, 124, 668, 157, 636, 183, 620, 232, 589, 276, 571, 314, 558], [-368, 747, -460, 712], [-324, 764, -169, 823], [-47, 795, 1, 804, 52, 812], [-152, 776, -96, 787, -47, 795],
  [406, 790, 382, 723, 299, 803], [426, 707, 501, 681, 581, 654, 700, 610], [571, 612, 544, 521, 525, 474], [668, 696, 762, 664, 739, 599, 926, 534], [762, 664, 823, 642, 883, 622, 948, 599],
  // Streets between them, laid out as they run there: along the coast and straight inland.
  [-340, 330, -120, 420, 60, 470, 250, 500], [-370, 410, -150, 500, 40, 560, 170, 600], [-400, 500, -190, 585, 0, 640, 110, 660], [-430, 590, -220, 670, -40, 720, 70, 740], [-250, 300, -330, 480, -400, 660], [-120, 330, -190, 520, -260, 720], [20, 380, -40, 580, -90, 760], [140, 420, 90, 600, 50, 760],
]

/** Rows of narrow brick houses with red roofs, two and three floors high, along both sides of every street. */
function town(site: Site) {
  const next = random(131)
  const taken = new Set<string>()
  for (const line of STREETS) for (let s = 0; s + 3 < line.length; s += 2) {
    const [ax, az, bx, bz] = line.slice(s, s + 4)
    const long = Math.hypot(bx - ax, bz - az)
    const [dx, dz] = [(bx - ax) / long, (bz - az) / long]
    for (const back of [-13, 13, -36, 36]) for (let m = 14; m < long - 6; m += 27) {
      const wide = 17 + next() * 8
      const [x, z] = [ax + dx * m - dz * back, az + dz * m + dx * back]
      const key = `${Math.round(x / 19)},${Math.round(z / 19)}`
      if (taken.has(key) || next() < 0.1 || !site.free(x, z) || site.course.survey(x, z).away < 90) continue
      taken.add(key)
      const k = kitAt(site, x, z, -dz, dx)
      const tall = next() < 0.25 ? 8.6 : 5.6
      const wall = ['#96583f', '#a9694c', '#8a5b45', '#d9cfbd', '#b87a58', '#e4dccb'][Math.floor(next() * 6)]
      const [w, d] = [wide / 2, 4.5]
      const around: P3[] = [[-w, -1.5, d], [w, -1.5, d], [w, -1.5, -d], [-w, -1.5, -d]]
      around.forEach((p, i) => {
        const q = around[(i + 1) % 4]
        k.quad(p, q, [q[0], tall, q[2]], [p[0], tall, p[2]], wall, 'house', [0, 0, (i % 2 ? d : w) / 2, 0, (i % 2 ? d : w) / 2, tall / 6, 0, tall / 6])
      })
      k.roof(0, tall, 0, wide + 0.6, 3.4, 10, ['#a5613f', '#9a5a40', '#8a5140', '#a86c48', '#7d5a4a', '#5f5854'][Math.floor(next() * 6)])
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
    k.box(0, 0.5, 0, 2.3, 2.2, 6.2, next() < 0.8 ? '#f0f0ec' : '#c9ccd0', 'plain', '#e4e6e6')
    if (next() < 0.4) k.box(2.6, 0, 0, 2.6, 2.1, 4, ['#d8772c', '#3f6f9c', '#8a8f86', '#c94a34'][Math.floor(next() * 4)])
  }
}

/** Where dune faces come down to the fence: laps, side, and how thickly they are grown over. */
const FACES = [[20.4, 50, L, 1], [22, 50, R, 1], [9.6, 15.6, L, 0.7], [54.6, 62, R, 0.6], [82, 90, R, 0.5]] as const

/**
 * What grows on the dune faces beside the road: tufts of marram as high as a knee, yellow flowers in patches
 * between them, and grey-green thorn bushes.
 */
function wild(site: Site): Wild[] {
  const { course } = site
  const next = random(211)
  const out: Wild[] = []
  const [every, apart] = [6, 4]
  for (const [from, to, side, full] of FACES) {
    const rows = Math.floor(((to - from) / 100) * course.length / every)
    const line = (i: number) => Array.from({ length: 7 }, (_, j) => {
      const { x, z } = at(course, from + ((i * every) / course.length) * 100, side * (14.5 + j * apart))
      const { away } = course.survey(x, z)
      // Nothing grows on tarmac, in gravel, or where the road comes back on the inside of a bend.
      const open = away > 13 + j * apart && site.free(x, z) && !site.gravel?.(x, z) && !paved(x, z)
      return { x, y: open ? site.level(x, z) : 0, z, open }
    })
    let here = line(0)
    for (let i = 0; i < rows; i++) {
      const ahead = line(i + 1)
      for (let j = 0; j < 6; j++) {
        const [a, b, c, d] = [here[j], ahead[j], here[j + 1], ahead[j + 1]]
        if (!a.open || !b.open || !c.open || !d.open) continue
        // Closest together by the fence, where one sees them best.
        for (let n = 0; n < [20, 20, 15, 10, 7, 7][j] * full; n++) {
          const [f, g] = [next(), next()]
          const mix = (k: 'x' | 'y' | 'z') => (a[k] * (1 - f) + b[k] * f) * (1 - g) + (c[k] * (1 - f) + d[k] * f) * g
          const [x, y, z] = [mix('x'), mix('y') - 0.05, mix('z')]
          const drift = rough(x / 7, z / 7)
          if (drift > 0.63) {
            // With gaps, or they look like one yellow hedge.
            if (next() < 0.65) out.push([x, y, z, 0.42 + next() * 0.2, 'flowers'])
          } else if (drift < 0.5) out.push([x, y, z, 0.6 + next() * 0.32, 'marram'])
          else if (j && next() < 0.2) out.push([x, y - 0.1, z, 1.1 + next() * 1.1, 'thorn'])
        }
      }
      here = ahead
    }
  }
  return out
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
    mark(site, text, 2.4, WHITE, (u, v) => {
      const p = at(course, lap - (side * u * 1.7 * 100) / course.length, side * (8.6 + v))
      return [p.x, p.z]
    })
  }
  // Wide flags in purple and orange stand close together along the back rows.
  const banners: Pair[] = []
  for (const { run } of all) run.forEach((s, i) => void (i % 2 === 0 && banners.push([s.far.x, s.far.y])))
  const height = new Map(all.flatMap(({ run, tiers }) => run.map((s) => [s.far.x, course.survey(s.near.x, s.near.y).y + tiers[0].lift + tiers[0].rise - site.level(s.far.x, s.far.y)] as const)))
  for (const spot of banners) pennant(site, spot, height.get(spot[0])!)
  // The lattice mast behind the first corner.
  const mast = kitAt(site, 84, -712)
  for (let i = 0; i < 5; i++) lattice(mast, 0, 0, 3.6 - i * 0.5, 3.1 - i * 0.5, i * 8, i * 8 + 8, '#dfe3e4', 0.34, 2)
  for (const y of [30, 36, 39.6]) {
    mast.box(0, y, 0, 4.6, 0.3, 0.3, '#e9ebeb')
    mast.box(0, y, 0, 0.3, 0.3, 4.6, '#e9ebeb')
  }
  mast.box(0, 40, 0, 0.18, 5, 0.18, '#e9ebeb')

  for (const [lap, off, to, side] of [[17.4, 36, 20, -14], [55.4, -26, 53, 30], [71, 26, 68, -34], [83.6, 34, 80, 30], [9.8, 26, 8, -30], [40.6, 40, 41.4, -30]] as const) {
    const [s, q] = [at(course, lap, off), at(course, to, side)]
    const long = Math.hypot(q.x - s.x, q.z - s.z)
    if (site.free(s.x, s.z)) screenTruck(kitAt(site, s.x, s.z, (q.x - s.x) / long, (q.z - s.z) / long))
  }
  for (const [x, z, n, dx, dz] of [[-6, -110, 6, 12, 5], [16, -20, 5, 13, 2], [40, 20, 4, 11, -8], [680, -212, 1, 0, 0], [446, 40, 5, 14, 4]] as const) {
    for (let i = 0; i < n; i++) if (site.free(x + i * dx, z + i * dz)) marquee(kitAt(site, x + i * dx, z + i * dz, 0.4, 0.92), n === 1 ? 17 : 10, n === 1 ? 9 : 10)
  }
  beach(site)
  town(site)
  campers(site)

  // People cover the crests and slopes of the dunes that look down on the road, most of them in orange.
  const DUNE: Hill[] = [[21.8, 34, L, 24, 52, 1.15], [34, 38.4, L, 32, 60, 1.25], [38.4, 41.6, L, 40, 66, 1.25], [41.6, 46, L, 33, 60, 1.25], [46, 47.2, L, 29, 60, 1.1], [47.2, 49.8, L, 50, 74, 1.2], [10, 15, L, 32, 52, 0.4], [34, 45, R, 30, 54, 1.15], [55, 58.4, R, 32, 52, 0.4], [82, 90, R, 24, 40, 0.4]]
  hillside(site, DUNE, 71, ['#ff7a12', '#ff8a1e', '#ff6a10', '#ff8f2a', '#ffffff', '#2a3350'], undefined, 0.6)
  const next = random(83)
  const spots: Spot[] = []
  for (const [from, to, side, near, far, full] of DUNE) for (let i = 0; i < 8 * (to - from) * full; i++) {
    const { x, z, dx, dz } = at(course, from + (to - from) * next(), side * (near + (far - near) * next()))
    if (course.survey(x, z).away > near - 3 && site.free(x, z) && !site.gravel?.(x, z) && !spots.some((s) => Math.hypot(s.x - x, s.z - z) < 6)) spots.push({ x, z, fx: dz * side, fz: -dx * side })
  }
  shades(site, spots, 79, ['#ff7a12', '#ff7a12', '#ff8f2a', '#c9202a', '#f1efe9', '#2f4f9f'])
  return spans
}

const solids = (course: Course): Block[] => [block(course, rect(84, -712, 6, 6).map(([x, z]) => new THREE.Vector2(x, z)), 45)]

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

const MAP = SCRUB.map((row) => Array.from({ length: 64 }, (_, i) => Number((BigInt(`0x${row}`) >> BigInt(63 - i)) & 1n)))
const cell = (i: number, j: number) => MAP[j]?.[i] ?? 0
/** How many of the cells round each one are overgrown. */
const ROUND = MAP.map((row, j) => row.map((_, i) => [-2, 0, 2].reduce((sum, a) => sum + cell(i + a, j - 2) + cell(i + a, j) + cell(i + a, j + 2), 0)))

/** Smooth noise from a table, which is quicker than `waves` where it is asked for hundreds of thousands of times. */
const TABLE = (() => {
  const next = random(907)
  return Float32Array.from({ length: 64 * 64 }, next)
})()
function rough(x: number, z: number) {
  const [i, j] = [Math.floor(x), Math.floor(z)]
  const [f, g] = [x - i, z - j]
  const [u, v] = [f * f * (3 - 2 * f), g * g * (3 - 2 * g)]
  const [a, b, c, d] = [i & 63, (i + 1) & 63, (j & 63) << 6, ((j + 1) & 63) << 6]
  return (TABLE[a + c] * (1 - u) + TABLE[b + c] * u) * (1 - v) + (TABLE[a + d] * (1 - u) + TABLE[b + d] * u) * v
}

/** How thick the thorn grows at a place, from 0 to 1, and how far the dunes reach there. */
function growth(x: number, z: number, fine = rough(x / 6, z / 6)): [thorn: number, dune: number] {
  const [u, v] = [(x - WEST) / CELL - 0.5, (z - NORTH) / CELL - 0.5]
  const [i, j] = [Math.floor(u), Math.floor(v)]
  const [f, g] = [u - i, v - j]
  const here = (cell(i, j) * (1 - f) + cell(i + 1, j) * f) * (1 - g) + (cell(i, j + 1) * (1 - f) + cell(i + 1, j + 1) * f) * g
  return [ease(here * 0.62 + (rough(x / 24, z / 24) - 0.5) * 0.9 + (fine - 0.5) * 0.9, 0.2, 0.42), ease(ROUND[j]?.[i] ?? 0, 1, 4)]
}

/** Paths trodden through the sand: narrow, winding, and all joined up. */
const trodden = (x: number, z: number, fine = rough(x / 15, z / 15 + 9)) => 1 - ease(Math.abs(rough(x / 74 + 5, z / 74) + (fine - 0.5) * 0.1 - 0.5), 0.012, 0.034)

/** Dark thorn, straw-coloured marram and bare sand, in patches a few metres across. */
const DUNES: Mosaic = {
  within: [WEST, NORTH, WEST + 64 * CELL, NORTH + SCRUB.length * CELL],
  at(x, z, away, out) {
    const clear = ease(away, 25, 33)
    if (!clear) return
    const [fine, small] = [rough(x / 3.4, z / 3.4), rough(x / 9 + 3, z / 9)]
    const [thorn, dune] = growth(x, z, fine)
    if (!dune) return
    const sand = Math.max(trodden(x, z, small), ease(rough(x / 46 + 21, z / 46) + (small - 0.5) * 0.4 - thorn * 0.12, 0.8, 0.9))
    const shade = 0.82 + fine * 0.36
    if (sand > 0.25 && (sand > fine || sand > 0.8)) {
      ;[out[0], out[1], out[2], out[3]] = [205 * shade, 182 * shade, 142 * shade, 255 * clear * Math.min(1, sand * 1.3) * 0.94]
    } else if (thorn > 0.3 + fine * 0.35) {
      // Some of it is in flower.
      const [r, g, b] = small > 0.72 && fine > 0.45 ? [168, 154, 62] : small < 0.3 ? [104, 110, 82] : [74, 84, 52]
      ;[out[0], out[1], out[2], out[3]] = [r * shade, g * shade, b * shade, 255 * clear * dune * 0.9]
    } else {
      ;[out[0], out[1], out[2], out[3]] = [150 * shade, 138 * shade, 82 * shade, 255 * clear * dune * ease(fine * 0.5 + small * 0.5, 0.42, 0.75) * 0.6]
    }
  },
}

/** The paved yards, where nothing grows. */
const YARDS = PAINT.slice(0, 6).flatMap((p) => ('area' in p && !p.loose ? [Array.from({ length: p.area.length / 2 }, (_, i) => new THREE.Vector2(p.area[i * 2], p.area[i * 2 + 1]))] : []))
const paved = (x: number, z: number) => YARDS.some((yard) => inside(yard, x, z))

function trees(course: Course): Planted[] {
  const next = random(61)
  const out: Planted[] = []
  // A cell is small enough that only those next to the road need to be asked place by place.
  const clear = (x: number, z: number, far: number) => (far > 42 || course.survey(x, z).away > 21) && !paved(x, z)
  for (let j = 0; j < SCRUB.length; j++) for (let i = 0; i < 64; i++) {
    const [cx, cz] = [WEST + (i + 0.5) * CELL, NORTH + (j + 0.5) * CELL]
    const { away } = course.survey(cx, cz)
    // Pines stand in dark belts further out.
    const pines = cell(i, j) && away > 110 && waves(i / 5 + 2, j / 5) > 0.62
    if (pines) for (let k = 0; k < 5; k++) {
      const size = 0.5 + next() * 0.3
      const [x, z] = [cx + (next() - 0.5) * CELL * 1.3, cz + (next() - 0.5) * CELL * 1.3]
      if (clear(x, z, away)) out.push([x, z, size, 'pine', '#7f9270', size * 6.6])
    }
    const many = pines ? 0 : cell(i, j) ? (away < 130 ? 15 : away < 260 ? 4 : 1) : away < 130 ? 5 : 0
    for (let k = 0; k < many; k++) {
      const [x, z] = [cx + (next() - 0.5) * CELL, cz + (next() - 0.5) * CELL]
      if (growth(x, z)[0] < 0.35 || trodden(x, z) > 0.4 || !clear(x, z, away)) continue
      const roll = next()
      const size = (away < 130 ? 0.65 : away < 260 ? 1.1 : 1.7) + next() ** 2 * 0.8
      out.push([x, z, size, 'scrub', roll < 0.18 ? '#f6dc3c' : roll < 0.4 ? '#dfe4c8' : '#c6d29c', size * 0.55])
    }
  }
  return out
}

/** The pits: garages in white, one low floor above them behind dark glass, and a flat white roof. */
function pits({ layout, shell, glass, rail, sweep }: PitTools) {
  const { front: face, back, from, to } = layout
  const [white, dark, soft] = ['#eeeeea', '#2f373d', '#ecece8']
  const eave = face - 1.6
  const [one, top] = [FLOOR + 0.6, FLOOR + 4.4]
  sweep(shell, layout, from, to, [[[eave, FLOOR], [face, FLOOR], '#a5a6a3'], [[eave, one], [eave, FLOOR], ORANGE], [[back, one], [eave, one], '#a9a69d']], 6)
  sweep(rail, layout, from, to, [[[eave + 0.1, one + 1.1], [eave + 0.1, one], '#c4cfd2']], 6)
  sweep(glass, layout, from, to, [[[face + 1.6, top - 0.3], [face + 1.6, one], dark], [[back, one], [back, top - 0.3], dark]], 6)
  sweep(shell, layout, from, to, [[[eave - 0.6, top + 0.5], [eave - 0.6, top], white], [[back + 0.8, top + 0.5], [eave - 0.6, top + 0.5], '#e2e4e4'], [[eave - 0.6, top], [back + 0.8, top], '#c9cac6'], [[back + 0.8, top], [back + 0.8, top + 0.5], white], [[back, -1.5], [back, one], white]], 6)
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

export const ZANDVOORT: Own = { gravel: GRAVEL, tarmac: [...TARMAC, ...bed(RIBBONS)], paint: PAINT, mosaic: DUNES, bare: [...PAINT.flatMap((p) => ('band' in p ? [p.band] : [])), ...bed(RIBBONS)], stands, solids, house, build, wild, trees, dunes, board, cover: '#2a6fb8', pits }
