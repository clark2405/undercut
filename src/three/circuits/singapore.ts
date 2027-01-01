import * as THREE from 'three'
import type { Course } from '../../engine/course'
import { addRow } from '../crowd'
import { type Block, fit } from '../env-buildings'
import type { Span } from '../env-far'
import { AD, type Layer } from '../env-textures'
import type { P3 } from '../landmark-kit'
import { inside } from '../mesh'
import { FLOOR, type PitTools } from '../pit-building'
import { random } from '../textures'
import { areasOf, treesOf } from './land'
import { type Flat, lettering } from './lettering'
import type { Grandstand, Own, Paint, Planted, Site } from './own'
import { band, bed, front, grandstand, kitAt, L, lay, marquee, type Pair, R, ribbon, type Seating, upright, write } from './parts'
import { people as standing } from './fixtures'
import { behind, crossing, screen, solid } from './pieces'
import { SINGAPORE_LAND } from './singapore-land'
import { edge } from './street'
import { depthOf } from './terrace'

/** Marina Bay at night. Places come from the map and a satellite picture, colours and shapes from photographs of race weekends. */

const [BLUE, WHITE, YELLOW, NAVY] = ['#2f4db4', '#f2f2ee', '#f6c81e', '#16264f']

/** Painted run-off that winds past the first three corners, and the one round the last two. */
const WAVES = [BLUE, YELLOW, YELLOW, WHITE, WHITE, BLUE, BLUE, BLUE, BLUE, BLUE, WHITE, WHITE, BLUE, YELLOW, BLUE, WHITE]
const SWEEP = [BLUE, YELLOW, WHITE, WHITE, BLUE, BLUE, BLUE, BLUE, BLUE, WHITE, WHITE, YELLOW]
const RUNOFF = [
  ribbon(R, WAVES, [8.15, 7, 8], [8.5, 7, 16], [8.85, 7, 40], [9.5, 7, 44], [10, 7, 38], [10.35, 7, 29], [10.7, 7, 26], [11.1, 7, 17], [11.5, 7, 9]),
  ribbon(R, SWEEP, [95.2, 7, 8], [95.6, 7, 29], [96.4, 7, 31], [97.1, 7, 31], [97.6, 7, 25], [98.3, 7, 18], [99, 7, 11], [99.4, 7, 8]),
]
const BEDS = bed(RUNOFF)
const PAINT: Paint[] = [
  ...areasOf(SINGAPORE_LAND),
  { color: YELLOW, band: band(R, [99.4, 5.8, 7.8], [107.6, 5.8, 7.8]) },
  { color: BLUE, band: band(R, [99.4, 7.8, 8.4], [107.6, 7.8, 8.4]) },
  // The boulevard has it on the far side from the hotels, and the lawn with the stage all round its corner.
  { color: YELLOW, band: band(R, [24.6, 5.9, 7], [36, 5.9, 7]) },
  { color: YELLOW, band: band(L, [43.8, 5.9, 7], [47.4, 5.9, 7]) },
]

const [LIME, AQUA, CRIMSON, AZURE, MUSTARD, ASH] = ['#8fc63f', '#2bb3c0', '#9c1f30', '#3a6fd0', '#d9a51e', '#a4adb8']
const deck = (deep: number, rise: number, lift: number, walk = 1.2) => ({ deep, rise, lift, walk })
type Seats = Omit<Seating, 'scaffold' | 'concrete'>
const opposite = (m: number, row: number, tier: number) => (Math.floor(m / 11 + row * 1.6 + tier) % 4 === 1 ? AQUA : LIME)
const padang = (m: number, row: number) => ((m + row * 9) % 23 < 8 ? '#c8899a' : ASH)
const STANDS: (Seats & { from: number; to: number; side: -1 | 1; away: number })[] = [
  // Opposite the garages.
  { from: 98.9, to: 106.6, side: R, away: 5.6, tiers: [deck(14, 6, 1.4), deck(15, 7.6, 0.25, 1.4)], full: 0.9, seed: 3, seats: opposite },
  // Along the memorial park, in long bands with a walkway half way up.
  { from: 37.2, to: 39.2, side: R, away: 9, tiers: [deck(9, 3.6, 1.2), deck(11, 5.6, 1.2, 2.4)], full: 0.72, seed: 5, seats: (m, row, tier) => (tier ? (row > 0.3 && m % 46 < 15 ? MUSTARD : AZURE) : row > 0.4 && row < 0.7 ? AZURE : MUSTARD) },
  // On the edge of the Padang.
  { from: 48.7, to: 50.5, side: L, away: 6, tiers: [deck(9, 4, 1.4), deck(10, 5.4, 1.2)], full: 0.9, seed: 6, seats: padang },
  { from: 50.7, to: 52.3, side: L, away: 6, tiers: [deck(9, 4, 1.4), deck(10, 5.4, 1.2)], full: 0.9, seed: 7, seats: padang },
  // Beside Esplanade Drive, yellow in front and red behind.
  { from: 68.3, to: 71.4, side: L, away: 6, tiers: [deck(5, 1.7, 1), deck(9, 4.4, 1, 2.4)], full: 0.82, seed: 8, seats: (_, row, tier) => (tier || row > 0.75 ? '#b3202c' : MUSTARD) },
  { from: 80.2, to: 85.4, side: R, away: 6, tiers: [deck(12, 6.4, 1.3)], full: 0.85, seed: 9, seats: (m) => (Math.floor(m / 18) % 2 ? AZURE : '#c9ced6') },
]
/** Round the outside of the run-off at the first corner: front rows on the map, with the crowd behind them. */
const FIRST: readonly (readonly Pair[])[] = [[[96, -348], [95, -385], [84, -410]], [[72, -418], [40, -430], [6, -428]]]
const RED: Seats = { tiers: [deck(8, 3.4, 1.2), deck(9, 4.4, 0.25, 1.5)], full: 0.8, seed: 12, seats: () => CRIMSON }

function stands(course: Course): Grandstand[] {
  const more = { scaffold: true, concrete: '#5d6267', share: 0.3 }
  return [
    ...STANDS.map(({ from, to, side, away, ...s }) => {
      const deep = depthOf(s.tiers)
      const n = Math.max(3, Math.round((((to - from) / 100) * course.length) / 6))
      const run = Array.from({ length: n + 1 }, (_, i) => {
        const lap = from + ((to - from) * i) / n
        const [a, b] = [edge(course, lap, side, away), edge(course, lap, side, away + deep)]
        return { near: new THREE.Vector2(a.x, a.z), far: new THREE.Vector2(b.x, b.z) }
      })
      return grandstand(course, run, { ...s, ...more })
    }),
    ...FIRST.map((line, i) => grandstand(course, front(line, depthOf(RED.tiers), L), { ...RED, ...more, seed: 12 + i })),
  ]
}

/** A kit on the map itself: x east, z south, up from the land there. */
const chart = (site: Site, y: number, bright = site.bright) => kitAt(site, 0, 0, 0, 1, bright, y)
const footOf = (b: Block, grow = 0): [number, number][] => {
  const f = fit(b.pts)
  const [u, v] = [1 + (grow * 2) / f.long, 1 + (grow * 2) / f.wide]
  return [...b.pts].reverse().map((p) => {
    const [x, z] = [p.x - f.x, p.y - f.z]
    const [a, c] = [(x * f.ux + z * f.uz) * u, (-x * f.uz + z * f.ux) * v]
    return [f.x + a * f.ux - c * f.uz, f.z + a * f.uz + c * f.ux]
  })
}

/** The frame of a building whose front is the side that looks at the road most. */
function facade(site: Site, b: Block, bright = site.bright) {
  const f = fit(b.pts)
  const c = site.course.at(site.course.survey(f.x, f.z).progress)
  const ways = [[f.ux, f.uz, f.wide, f.long], [-f.ux, -f.uz, f.wide, f.long], [-f.uz, f.ux, f.long, f.wide], [f.uz, -f.ux, f.long, f.wide]]
  const best = ways.reduce((a, w) => (w[0] * (c.x - f.x) + w[1] * (c.z - f.z) > a[0] * (c.x - f.x) + a[1] * (c.z - f.z) ? w : a))
  return { k: kitAt(site, f.x, f.z, best[0], best[1], bright, b.base), w: best[2], d: best[3] }
}

/** The convention hall: white walls between columns, and a roof of white pyramids whose rim goes up and down like a saw. */
function convention(site: Site, b: Block) {
  const { k, w, d } = facade(site, b, site.bright * 0.95)
  const [wall, pale] = ['#e3e5e2', '#f4f5f2']
  const h = 30
  k.box(0, 0, 0, w - 8, 7, d - 8, '#5d666b', 'suite')
  k.box(0, 7, 0, w - 2, h - 7, d - 2, wall)
  const [n, m] = [Math.round(w / 19), Math.round(d / 19)]
  const rim = (i: number, j: number) => h + ((i + j) % 2 ? 7.5 : 0.5)
  const p = (i: number, j: number): P3 => [((i / n) * 2 - 1) * (w / 2 + 3), rim(i, j), ((j / m) * 2 - 1) * (d / 2 + 3)]
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const ring = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)]
    const top: P3 = [(ring[0][0] + ring[1][0]) / 2, h + 9, (ring[0][2] + ring[3][2]) / 2]
    ring.forEach((a, q) => k.triangle(a, ring[(q + 1) % 4], top, q % 2 ? '#454b4e' : '#363c3f'))
  }
  // Glass behind slats between white columns, on every side.
  for (const [turn, wide, deep, bays] of [[0, w, d, n], [Math.PI / 2, d, w, m], [Math.PI, w, d, n], [-Math.PI / 2, d, w, m]] as const) {
    const s = k.part(0, 0, 0, turn)
    const z = deep / 2 - 0.9
    for (let i = 0; i <= bays; i++) s.box((i / bays - 0.5) * (wide - 3), 0, z + 0.4, 1.5, h + 2, 1.5, pale)
    for (let i = 0; i < bays; i++) {
      const x = ((i + 0.5) / bays - 0.5) * (wide - 3)
      const bay = wide / bays - 2.4
      s.quad([x - bay / 2, 9, z + 0.1], [x + bay / 2, 9, z + 0.1], [x + bay / 2, 19, z + 0.1], [x - bay / 2, 19, z + 0.1], '#6d8586', 'glass', [i, 0, i + 1, 0, i + 1, 2, i, 2])
      for (let q = 0; q < 5; q++) s.box(x, 21 + q * 1.7, z + 0.15, bay, 0.5, 0.25, '#b9c0c0')
    }
  }
  const z = d / 2
  k.box(w * 0.12, 9, z + 0.2, 25, 21, 1, pale)
  k.quad([w * 0.12 - 9, 15.5, z + 0.8], [w * 0.12 + 9, 15.5, z + 0.8], [w * 0.12 + 9, 28.5, z + 0.8], [w * 0.12 - 9, 28.5, z + 0.8], '#8f6cff', 'screen', [0, 0, 1, 0, 1, 1, 0, 1])
  write(site, 'CONVENTION', 1.7, '#22408c', (u, v) => k.at([w * 0.12 + u, 11.5 + v, z + 0.85]))
}

/** The long office next to it: floors of glass behind white louvres that reach out all round, under a tilted canopy. */
function louvres(site: Site, b: Block) {
  const k = chart(site, b.base, site.bright * 1.1)
  k.prism(footOf(b, -2), 0, 38, '#4c5e68', 'office', '#3a3f42')
  for (let y = 4.5; y < 38; y += 4.2) for (const up of [0, 0.75, 1.5]) k.prism(footOf(b, 0.6), y + up, 0.28, '#eef0ee')
  const f = fit(b.pts)
  const r = kitAt(site, f.x, f.z, f.ux, f.uz, site.bright * 1.1, b.base)
  for (let i = -8; i <= 8; i++) r.beam([-f.wide / 2 - 1, 39.6, (i / 17) * f.long], [f.wide / 2 + 1, 42, (i / 17) * f.long], 0.6, '#f2f3f1')
  r.quad([-f.wide / 2 - 1, 40, -f.long / 2], [-f.wide / 2 - 1, 40, f.long / 2], [f.wide / 2 + 1, 42.4, f.long / 2], [f.wide / 2 + 1, 42.4, -f.long / 2], '#24282a')
}

/** A long front of cream columns, as the two old halls by the Padang have. */
function colonnade(site: Site, b: Block) {
  const { k, w, d } = facade(site, b, site.bright * 1.15)
  const [stone, shade] = ['#dcd5c3', '#b9b2a1']
  k.box(0, 0, -2, w, 24, d - 4, shade, 'stone')
  k.box(0, 0, 0, w, 5, d, stone)
  k.box(0, 20, 0, w + 1, 2.6, d + 1, stone)
  k.prism([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], 22.6, 0.3, '#24221f', 'plain', '#24221f')
  k.box(0, 24, -3, w - 6, 3, d - 10, '#2b2925')
  const n = Math.round(w / 5.4)
  for (let i = 0; i <= n; i++) k.cylinder((i / n - 0.5) * (w - 3), 5, d / 2 - 1.2, 0.95, 15, stone, 10, 'plain', 0.8)
  for (let i = 0; i < n; i++) k.quad(...pane(((i + 0.5) / n - 0.5) * (w - 3), 6.5, d / 2 - 3.9, 2.2, 11), '#ffdf9e', 'light')
}
const pane = (x: number, y: number, z: number, w: number, h: number): [P3, P3, P3, P3] => [[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]]

/** The cricket club: white verandas on posts, with rails and dark shutters behind, under a roof of red tiles. */
function club(site: Site, b: Block) {
  const { k, w, d } = facade(site, b, site.bright * 1.1)
  const [wall, tiles, shade] = ['#eceae2', '#a8482f', '#4a4338']
  for (const [x, z, a, c, h] of [[0, 0, w * 0.55, d * 0.6, 9], [-w * 0.34, 2, w * 0.3, d * 0.5, 6.4], [w * 0.34, 2, w * 0.3, d * 0.5, 6.4]]) {
    k.box(x, 0, z, a, h, c, wall)
    k.roof(x, h, z, a + 6, 4.4, c + 6, tiles, 4)
    const n = Math.round(a / 3.4)
    const floors = h > 8 ? [0.3, 4.7] : [0.3]
    for (const s of [-1, 1]) for (const y of floors) {
      const out = z + s * (c / 2 + 2.3)
      if (y > 1) k.box(x, y - 0.5, z + s * (c / 2 + 1.2), a + 1, 0.4, 2.6, wall)
      k.box(x, y + 1, out, a + 1, 0.09, 0.09, wall)
      k.box(x, y + 0.1, out, a + 1, 0.7, 0.05, '#c9c5b8')
      for (let i = 0; i <= n; i++) k.box(x + (i / n - 0.5) * a, y - 0.3, out, 0.26, 4.2, 0.26, wall)
      for (let i = 0; i < n; i++) {
        const u = x + ((i + 0.5) / n - 0.5) * (a - 1)
        k.quad(...pane(u, y + 0.1, z + s * (c / 2 + 0.06), 1.9, 2.9), shade)
        // A few rooms have their lamps on behind a glazed door.
        if ((i * 7 + y) % 5 < 2) for (const e of [-0.42, 0.42]) for (const v of [0.5, 1.7]) k.quad(...pane(u + e, y + v, z + s * (c / 2 + 0.1), 0.66, 1), '#b98a4a', 'light')
      }
    }
  }
}

/** The recreation club across from it: a long grey-tiled house with lit verandas. */
function pavilion(site: Site, b: Block) {
  const { k, w, d } = facade(site, b, site.bright)
  k.box(0, 0, 0, w - 2, 9.5, d * 0.7, '#dedcd2')
  k.roof(0, 9.5, 0, w + 1, 5, d * 0.7 + 4, '#5c6166', 6)
  const n = Math.round(w / 4)
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) for (const y of [0.6, 5.2]) k.quad(...pane(((i + 0.5) / n - 0.5) * (w - 4), y, s * (d * 0.35 + 0.08), 2.6, 3), i % 4 ? '#d9a75c' : '#8f7a52', 'light')
}

interface Tower {
  x: number
  z: number
  /** Degrees its front is turned from south. */
  turn: number
  w: number
  d: number
  h: number
  color: string
  layer: Layer
  /** Its plan: an oblong, a circle, or a bow that swells at the front. */
  plan?: 'round' | 'bow' | 'fan'
  /** A lit edge along the roof. */
  rim?: string
  /** Bands between the floors, and metres from one to the next. */
  band?: [color: string, gap: number]
  /** Slimmer towards the top. */
  taper?: number
}

/** Hotels and offices near the road that the map has too low, or not at all. */
const TOWERS: Tower[] = [
  // The white hotel like a tall drum above the cathedral, and its lower neighbours on the same block.
  { x: -1108, z: -240, turn: 0, w: 44, d: 44, h: 226, color: '#dcdcd6', layer: 'balcony', plan: 'round', rim: '#fff0cf', band: ['#ecece6', 17] },
  { x: -1112, z: -345, turn: 24, w: 46, d: 46, h: 132, color: '#c3c6c4', layer: 'office', rim: '#dfeaff' },
  { x: -1170, z: -335, turn: 24, w: 42, d: 40, h: 104, color: '#cfcdc4', layer: 'balcony' },
  { x: -1066, z: -318, turn: 24, w: 44, d: 40, h: 104, color: '#cfcdc4', layer: 'balcony' },
  // Two dark towers with fronts of slanted glass.
  { x: -842, z: -352, turn: 30, w: 58, d: 28, h: 158, color: '#33444e', layer: 'glass', plan: 'bow', rim: '#9fd4ff', taper: 0.9 },
  { x: -800, z: -452, turn: 30, w: 50, d: 26, h: 192, color: '#3d4c54', layer: 'glass', plan: 'bow', rim: '#dfeaff', taper: 0.92 },
  // Four of the five that stand in a ring behind the hall, and the hotels of Marina Centre.
  { x: -703, z: -68, turn: 200, w: 62, d: 40, h: 84, color: '#c2b9a8', layer: 'balcony', plan: 'fan', rim: '#ffd9a0' },
  { x: -568, z: 36, turn: 200, w: 70, d: 44, h: 78, color: '#d2c6ae', layer: 'balcony', plan: 'fan', rim: '#ffcf8a' },
  { x: -518, z: -126, turn: 24, w: 40, d: 40, h: 146, color: '#c9c6bc', layer: 'balcony', rim: '#dfeaff', band: ['#dcdad1', 13] },
  { x: -360, z: 52, turn: 28, w: 78, d: 18, h: 112, color: '#c4c0b6', layer: 'balcony', rim: '#ffe6b8' },
  { x: -351, z: -256, turn: 0, w: 52, d: 46, h: 148, color: '#8f9ea6', layer: 'glass', plan: 'round', rim: '#cfe0ff' },
]

function tower(site: Site, t: Tower) {
  const a = THREE.MathUtils.degToRad(t.turn)
  const k = kitAt(site, t.x, t.z, Math.sin(a), Math.cos(a), site.bright * 0.36)
  const { w, d, h, taper = 1 } = t
  const shape = (g: number): [number, number][] => {
    const [x, z] = [(w / 2) * g, (d / 2) * g]
    if (t.plan === 'round') return Array.from({ length: 24 }, (_, i) => [Math.cos((i / 24) * Math.PI * 2) * x, Math.sin((i / 24) * Math.PI * 2) * z])
    if (t.plan === 'bow') return [[-x, -z], [x, -z], [x, z * 0.5], [x * 0.5, z * 0.92], [0, z * 1.1], [-x * 0.5, z * 0.92], [-x, z * 0.5]]
    if (t.plan === 'fan') return [[-x * 0.3, -z], [x * 0.3, -z], [x, z * 0.5], [x * 0.55, z], [0, z * 0.7], [-x * 0.55, z], [-x, z * 0.5]]
    return [[-x, -z], [x, -z], [x, z], [-x, z]]
  }
  k.prism(shape(1), 0, h, t.color, t.layer, '#5c6266', shape(taper))
  if (t.band) for (let y = t.band[1]; y < h; y += t.band[1]) k.prism(shape(1.03 * (1 - (1 - taper) * (y / h))), y, 1.1, t.band[0], 'plain', 'none')
  k.prism(shape(taper * 0.55), h, 5, '#6b7276')
  if (t.rim) k.prism(shape(taper * 1.01), h - 0.9, 0.9, t.rim, 'light', 'none')
}

/** The block of flats by the sea whose white floors reach out further now on one side and now on the other. */
function stacked(site: Site) {
  const k = kitAt(site, -514, -961, 0, 1, site.bright * 0.4)
  const round = (r: number, x = 0, z = 0): [number, number][] => Array.from({ length: 20 }, (_, i) => [x + Math.cos((i / 20) * Math.PI * 2) * r, z + Math.sin((i / 20) * Math.PI * 2) * r])
  k.prism(round(27), 0, 176, '#55626a', 'balcony')
  for (let i = 0; i < 24; i++) {
    const a = Math.floor(i / 3) * 2.3
    k.prism(round(28.5, Math.cos(a) * 2.6, Math.sin(a) * 2.6), 6 + i * 7.1, 2.6, '#dfe2e0', 'plain', '#9ba0a0')
  }
}

/** The tall towers by the river, whose tops stand under floodlights: octagons in steps, and slabs with a lit edge. */
function crowns(site: Site) {
  const eight = (r: number): [number, number][] => Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8 + 1 / 16) * Math.PI * 2) * r, Math.sin((i / 8 + 1 / 16) * Math.PI * 2) * r])
  for (const [x, z, h, r, color] of [[-1480, 615, 280, 19, '#a8743a'], [-1403, 893, 280, 25, '#8c97a8'], [-1384, 699, 283, 32, '#b9c4d8'], [-1275, 880, 245, 40, '#6f86c0'], [-1278, 702, 190, 36, '#a88c5c']] as const) {
    const k = kitAt(site, x, z, 0.73, -0.68)
    // A sign near the top, towards the circuit.
    k.box(0, h - 34, r * 0.95, r * 0.8, 5, 1, r % 2 ? '#ff4a3a' : '#f2f5ff', 'light')
    for (let i = 0; i < 4; i++) k.prism(eight(r * (1 - i * 0.1)), h - 20 + i * 6.5, 1.6, color, 'light', '#3a3f48')
    k.prism(eight(r * 0.55), h, 12, color, 'light', '#3a3f48')
  }
}

/** A canopy of white slats that rolls along between the two dark towers like a wave. */
function waves(site: Site) {
  const line: Pair[] = [[-905, -322], [-868, -296], [-832, -312], [-806, -356], [-782, -404], [-758, -452], [-742, -500]]
  const curve = new THREE.CatmullRomCurve3(line.map(([x, z]) => new THREE.Vector3(x, 0, z)))
  const k = chart(site, site.level(-840, -330), site.bright * 1.2)
  const n = 96
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n
    const [p, t] = [curve.getPointAt(f), curve.getTangentAt(f)]
    const y = 15 + Math.sin(f * 14) * 5
    const reach = 17 + Math.sin(f * 9 + 1) * 5
    const spot = (s: number, up: number): P3 => [p.x - t.z * s, up, p.z + t.x * s]
    k.beam(spot(-reach, y + 3), spot(0, y - 1.4), 0.7, '#e6e8e4')
    k.beam(spot(0, y - 1.4), spot(reach, y + 2), 0.7, '#e6e8e4')
    if (i % 12 === 6) k.beam([p.x, 0, p.z], [p.x, y - 1.4, p.z], 1, '#aab1b3')
    if (i % 6 === 3) site.beads?.push([...k.at(spot(0, y - 2)), '#ffe0ae'])
  }
}

/** The wheel by the bay: a thin rim held by cables, glass cabins outside it, and blue and violet lamps all the way round. */
function flyer(site: Site) {
  const [x, z, r] = [-16, 186, 75]
  const [ux, uz] = [0.852, -0.524]
  const k = kitAt(site, x, z, -uz, ux, site.bright)
  const hub = 90
  const n = 56
  const p = (i: number, f: number, q = 0): P3 => [Math.cos((i / n) * Math.PI * 2) * r * f, hub + Math.sin((i / n) * Math.PI * 2) * r * f, q]
  for (let i = 0; i < n; i++) {
    for (const q of [-1.6, 1.6]) k.beam(p(i, 1, q), p(i + 1, 1, q), 0.55, '#d9dde2')
    k.beam(p(i, 0.985), p(i + 1, 0.985), 0.5, i % 8 < 4 ? '#6a5cff' : '#8f5cf0', 'light')
    k.beam(p(i, 1, -1.6), p(i, 1, 1.6), 0.3, '#d9dde2')
    if (i % 2 === 0) for (const q of [-4, 4]) k.beam([0, hub, q], p(i, 1), 0.12, '#aeb6bf')
    if (i % 2) continue
    const [cx, cy] = p(i, 1.055)
    k.part(cx, cy, 0, Math.PI / 2).box(0, -1.9, 0, 7, 3.8, 3.8, '#7f93a6', 'suite')
    site.beads?.push([...k.at(p(i, 1.02, 2.2)), '#b9a8ff'], [...k.at(p(i + 1, 1.0, 2.2)), '#7d6cff'])
  }
  k.beam([0, hub, -9], [0, hub, 9], 4.4, '#e4e8ea')
  for (const s of [-1, 1]) for (const q of [-1, 1]) k.beam([s * 30, 0, q * 22], [0, hub, q * 8], 2.5, '#e4e8ea')
  for (const q of [-1, 1]) k.beam([0, 0, q * 60], [0, hub, q * 9], 0.4, '#c9cfd2')
  // Three round floors at its foot, with gardens on the roof.
  const oval = (g: number): [number, number][] => Array.from({ length: 28 }, (_, i) => [Math.cos((i / 28) * Math.PI * 2) * 58 * g, Math.sin((i / 28) * Math.PI * 2) * 40 * g])
  for (const f of [0, 1, 2]) {
    k.prism(oval(0.94), f * 4.4, 3.6, '#56666c', 'suite', 'none')
    k.prism(oval(1), f * 4.4 + 3.6, 0.8, '#e6e7e2')
  }
  k.prism(oval(0.86), 13.2, 0.5, '#4c6332')
  const top = k.at([0, 0, 0])
  const [a, b] = [new THREE.Vector2(x - ux * r, z - uz * r), new THREE.Vector2(x + ux * r, z + uz * r)]
  return { a, b, wide: 8, low: top[1] + 14, high: top[1] + hub + r }
}

/** The footbridge by the bay, inside a double coil of steel with violet light. */
function helix(site: Site): Span[] {
  const line: Pair[] = [[-292, 268], [-311, 312], [-301, 378], [-304, 450], [-328, 523]]
  const curve = new THREE.CatmullRomCurve3(line.map(([x, z]) => new THREE.Vector3(x, 0, z)))
  const k = chart(site, 0)
  const n = 132
  const spot = (i: number, turn: number, r: number): P3 => {
    const [p, t] = [curve.getPointAt(Math.min(1, i / n)), curve.getTangentAt(Math.min(1, i / n))]
    const a = i * 0.32 + turn
    return [p.x - t.z * Math.cos(a) * r, 12 + Math.sin(a) * r, p.z + t.x * Math.cos(a) * r]
  }
  for (let i = 0; i < n; i++) {
    for (const turn of [0, Math.PI]) k.beam(spot(i, turn, 5.2), spot(i + 1, turn, 5.2), 0.34, '#d7dcdf')
    for (const turn of [1.2, 1.2 + Math.PI]) k.beam(spot(i, -turn, 4.4), spot(i + 1, -turn, 4.4), 0.26, i % 2 ? '#7a5cf0' : '#b7a4ff', 'light')
    const [p, q] = [curve.getPointAt(i / n), curve.getPointAt((i + 1) / n)]
    if (i % 2 === 0) k.beam([p.x, 8.6, p.z], [q.x + (q.x - p.x), 8.6, q.z + (q.z - p.z)], 5.4, '#6d6a66')
  }
  for (const f of [0.2, 0.4, 0.6, 0.8]) {
    const p = curve.getPointAt(f)
    for (const s of [-3, 3]) k.beam([p.x + s * 1.6, -3, p.z], [p.x + s * 0.4, 7, p.z], 0.8, '#c3c9cc')
  }
  return line.slice(1).map(([x, z], i) => ({ a: new THREE.Vector2(...line[i]), b: new THREE.Vector2(x, z), wide: 12, low: 5, high: 18 }))
}

/** The white cathedral with its spire, all under floodlights. */
function cathedral(site: Site) {
  const k = kitAt(site, -1230, -135, 0.47, -0.883, site.bright * 1.7)
  const [stone, shade, slate] = ['#f2f3f0', '#cfd6da', '#7f868c']
  k.box(0, 0, 0, 17, 13, 52, stone)
  k.part(0, 0, 0, Math.PI / 2).roof(0, 13, 0, 52, 9, 18, slate)
  for (const s of [-1, 1]) {
    k.box(s * 12.5, 0, 0, 8, 7, 46, stone)
    for (let i = -4; i <= 4; i++) {
      k.box(s * 17, 0, i * 5.4, 1.4, 9, 1.4, stone)
      k.round(s * 17, 9, i * 5.4, [[0.9, 0], [0.05, 3.6]], stone, 4)
      k.box(s * 16.6, 2, i * 5.4 + 2.7, 0.2, 3.8, 1.5, '#4b5662')
      k.box(s * 8.6, 8.4, i * 5.4 + 2.7, 0.2, 3.6, 1.3, '#4b5662')
    }
  }
  k.box(0, 0, 4, 40, 12, 12, stone)
  for (const s of [-1, 1]) k.box(s * 20, 3, 4, 0.3, 6.5, 3, '#4b5662')
  k.box(0, 0, 30, 10.5, 30, 10.5, stone)
  for (const y of [9, 19]) for (const x of [-2.4, 2.4]) k.box(x, y, 35.3, 1.5, 7, 0.2, '#4b5662')
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.round(x * 4.8, 30, 30 + z * 4.8, [[1, 0], [1, 2.5], [0.05, 10]], stone, 6)
  k.round(0, 30, 30, [[4.6, 0], [3.4, 8], [0.12, 33]], stone, 8)
  for (const [y, r] of [[36, 4], [44, 2.9]] as const) k.round(0, y, 30, [[r, 0], [r, 0.5]], shade, 8)
}

/** Four white columns that lean together as they rise, over a pool. */
function memorial(site: Site) {
  const k = kitAt(site, -970, -211, 0.6, 0.8, site.bright * 1.75)
  k.box(0, 0, 0, 30, 1.2, 30, '#b9b7ae')
  const at = (c: number, r: number, half: number): [number, number][] => [[c * r - half, -half], [c * r + half, -half], [c * r + half, half], [c * r - half, half]]
  for (const turn of [0, 1, 2, 3]) k.part(0, 0, 0, (turn * Math.PI) / 2 + Math.PI / 4).prism(at(1, 5, 1.7), 1.2, 66, '#f6f6f1', 'plain', '#f6f6f1', at(1, 2.6, 0.55))
}

/** Trees of steel in the gardens over the water, wide at the top and lit from inside. */
function supertrees(site: Site) {
  const next = random(8)
  for (let i = 0; i < 12; i++) {
    const [x, z] = [58 + Math.cos(i * 2.4) * (16 + i * 5), 1000 + Math.sin(i * 2.4) * (16 + i * 4.4)]
    const h = 26 + next() * 24
    const k = kitAt(site, x, z, 0, 1, site.bright * 0.7, 2)
    k.round(0, 0, 0, [[3.4, 0], [2.4, h * 0.45], [2.8, h * 0.72]], '#3b5a4a', 10)
    k.round(0, h * 0.7, 0, [[2.6, 0], [4, h * 0.14], [h * 0.3, h * 0.28]], i % 3 ? '#7fd0ff' : '#c79bff', 14, 'light')
    for (let q = 0; q < 14; q++) {
      const a = (q / 14) * Math.PI * 2
      k.beam([Math.cos(a) * 3.4, h * 0.78, Math.sin(a) * 3.4], [Math.cos(a) * h * 0.38, h * 1.02, Math.sin(a) * h * 0.38], 0.5, '#8a6f9c')
    }
  }
}

/** Halls and tents put up for the weekend: middle, direction of the long side in degrees, size, and how many peaks. */
const TENTS: readonly (readonly [x: number, z: number, turn: number, w: number, d: number, peaks: number])[] = [
  // Behind the garages.
  [18, 58, 0, 44, 13, 4], [14, 24, 0, 36, 12, 3], [10, -12, 0, 34, 12, 3], [2, -52, 0, 30, 12, 3], [-2, -92, 0, 30, 12, 3], [-8, -132, 0, 30, 12, 3],
  // In the middle of the Padang.
  [-1172, 66, 118, 84, 10, 8], [-1157, 74, 118, 84, 10, 8], [-1192, 8, 118, 40, 14, 3],
  // The village by the wheel and the gardens at the first corner.
  [-140, 60, 100, 30, 10, 3], [-150, 200, 0, 26, 10, 2], [-30, -330, 20, 26, 10, 2],
]

function tents(site: Site) {
  for (const [x, z, turn, w, d, n] of TENTS) {
    const a = THREE.MathUtils.degToRad(turn)
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n - 0.5) * w
      const [px, pz] = [x + Math.cos(a) * u, z + Math.sin(a) * u]
      if (!(site.clear ?? site.free)(px, pz)) continue
      marquee(kitAt(site, px, pz, -Math.sin(a), Math.cos(a), site.bright * 1.15), w / n - 0.4, d)
    }
    site.beads?.push([x, site.level(x, z) + 5.6, z, '#ffe2b0'])
  }
  // The big stage on the grass, dark from behind, with coloured lamps on its roof.
  const k = kitAt(site, -1150, -40, -0.48, 0.877, site.bright * 1.6)
  k.box(0, 0, -6, 54, 17, 14, '#23262d')
  k.prism([[-30, -16], [30, -16], [30, 16], [-30, 16]], 17, 2.4, '#30343c')
  for (const s of [-1, 1]) k.box(s * 28, 0, 13, 1.6, 17, 1.6, '#8a9096', 'truss')
  k.quad([-20, 3, 1.2], [20, 3, 1.2], [20, 15, 1.2], [-20, 15, 1.2], '#c05cff', 'screen', [0, 0, 1, 0, 1, 1, 0, 1])
  for (let i = -5; i <= 5; i++) site.beads?.push([...k.at([i * 5, 16.4, 16]), i % 2 ? '#ff5fd0' : '#6a8cff'])
}

/** The old bridge over the river: three white arches of steel lattice, girders from one to the next, and a tall pier at every corner. The road runs between two of them. */
function oldBridge(site: Site): Span[] {
  const y = site.course.at(0.594).y
  const k = chart(site, y, site.bright * 1.5)
  const white = '#f0f1ee'
  const [x, z, ux, uz, long] = [-1178.5, 394.4, 0.757, 0.653, 64]
  const at = (u: number, out: number, h: number): P3 => [x + ux * u * long - uz * out, h, z + uz * u * long + ux * out]
  const rise = (u: number) => 1.5 + 7.7 * Math.sin(Math.PI * u) ** 0.8
  const [rows, bays] = [[-8.4, 9.8, 23], 14]
  for (const out of rows) for (let i = 0; i < bays; i++) {
    const [a, b] = [i / bays, (i + 1) / bays]
    k.beam(at(a, out, 0.9), at(b, out, 0.9), 0.5, white)
    k.beam(at(a, out, rise(a)), at(b, out, rise(b)), 0.55, white)
    k.beam(at(a, out, 0.9), at(a, out, rise(a)), 0.28, white)
    k.beam(at(i < bays / 2 ? a : b, out, rise(i < bays / 2 ? a : b)), at(i < bays / 2 ? b : a, out, 0.9), 0.24, white)
  }
  for (const i of [5, 6, 7, 8, 9]) {
    const h = rise(i / bays)
    k.beam(at(i / bays, rows[0], h), at(i / bays, rows[2], h), 0.42, white)
    k.beam(at(i / bays, rows[0], h - 0.9), at(i / bays, rows[2], h - 0.9), 0.24, white)
    // Lamps hang from the girders, as there are no poles on the bridge.
    for (const out of [-4.6, 4.6]) k.beam(at(i / bays - 0.012, out, h - 1.1), at(i / bays + 0.012, out, h - 1.1), 0.3, '#fff6e6', 'light')
    if (i % 2) site.glows?.push([at(i / bays, 0.4, 0)[0], y + h - 1.2, at(i / bays, 0.4, 0)[2]])
  }
  for (const u of [-0.03, 1.03]) for (const out of [rows[0] - 1.2, rows[2] + 1.2]) {
    const [px, , pz] = at(u, out, 0)
    k.part(px, 0, pz, Math.atan2(uz, ux)).box(0, -4, 0, 3, 11, 3, white)
    k.part(px, 7, pz, Math.atan2(uz, ux)).box(0, 0, 0, 3.8, 0.8, 3.8, white)
    k.round(px, 7.8, pz, [[1.5, 0], [1.1, 1.2], [0.1, 2]], white, 8)
  }
  const flat = (p: P3) => new THREE.Vector2(p[0], p[2])
  return [
    ...rows.slice(0, 2).flatMap((out) => [0, 0.25, 0.5, 0.75].map((u) => ({ a: flat(at(u, out, 0)), b: flat(at(u + 0.25, out, 0)), wide: 0.8, low: y, high: y + rise(Math.abs(u - 0.5) < 0.3 ? 0.5 : 0.25) + 0.5 }))),
    { a: flat(at(0.5, rows[0], 0)), b: flat(at(0.5, rows[2], 0)), wide: 20, low: y + 6.6, high: y + 9.8 },
  ]
}

/** The low white houses in the last bend before the long bridge. */
function pier(site: Site, b: Block) {
  const { k, w, d } = facade(site, b, site.bright * 0.9)
  k.box(0, -1, 0, w, 5.6, d, '#dcdad2')
  k.box(0, 4.6, 0, w + 1, 0.5, d + 1, '#8b8e90')
  const n = Math.max(1, Math.round(w / 3.2))
  for (let i = 0; i < n; i++) k.quad(...pane(((i + 0.5) / n - 0.5) * (w - 1), 0.5, d / 2 + 0.08, 2.2, 2.6), i % 3 ? '#39454c' : '#b98f52', i % 3 ? 'plain' : 'light')
}

/** Where flyovers hang low over the road, there is no room for the lamps. */
const LOW: readonly Pair[] = [[5.4, 8.5], [12, 13.6], [14.3, 17.2], [21, 23.4], [88.8, 91.2], [58.5, 60.5]]
const WALL = behind(BEDS, 1.2)

/** What makes night into day here: a truss full of lamps on poles, along both sides of the road for the whole lap. */
function lights(site: Site): Span[] {
  const { course, lamps } = site
  const n = Math.round(course.length / 30)
  const [steel, glow] = [new THREE.Color('#9aa1a6').multiplyScalar(site.bright), new THREE.Color('#fff6e6').multiplyScalar(5)]
  const spans: Span[] = []
  for (const side of [L, R]) {
    const spot = (i: number) => {
      const lap = ((i % n) / n) * 100
      const { left, right } = course.edges(lap / 100)
      return { lap, p: course.at(lap / 100, side * Math.max((side < 0 ? left : right) + 4.7, (WALL(lap, side) ?? 0) + 1.6)) }
    }
    const shut = ({ lap, p }: ReturnType<typeof spot>) => LOW.some(([a, b]) => lap > a && lap < b) || !(site.clear ?? site.free)(p.x, p.z) || Math.abs(course.survey(p.x, p.z).progress * 100 - lap) > 1.5
    for (let i = 0; i < n; i++) {
      const [a, b] = [spot(i), spot(i + 1)]
      if (shut(a)) continue
      const y = Math.max(a.p.y, site.level(a.p.x, a.p.z))
      site.out.kind = 0
      site.out.box(a.p.x, y - 1.5, a.p.z, 0.3, 12.2, 0.3, a.p.dx, a.p.dz, steel)
      if (shut(b)) continue
      const z = Math.max(b.p.y, site.level(b.p.x, b.p.z))
      const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
      const [u, v] = [Math.hypot(b.p.x - a.p.x, b.p.z - a.p.z) / 1.2, 1]
      const [p, q]: P3[] = [[a.p.x, y + 9.9, a.p.z], [b.p.x, z + 9.9, b.p.z]]
      for (const s of [-0.3, 0.3]) {
        const [ox, oz] = [-((q[2] - p[2]) / 30) * s, ((q[0] - p[0]) / 30) * s]
        k.quad([p[0] + ox, p[1], p[2] + oz], [q[0] + ox, q[1], q[2] + oz], [q[0] + ox, q[1] + 0.8, q[2] + oz], [p[0] + ox, p[1] + 0.8, p[2] + oz], '#f2f5f7', 'truss', [0, 0, u, 0, u, v, 0, v])
      }
      // Heads of lamps under it, turned to the road.
      const way = new THREE.Vector3(q[0] - p[0], 0, q[2] - p[2]).normalize()
      const [ix, iz] = [side * way.z, -side * way.x]
      for (const f of [0.15, 0.38, 0.62, 0.85]) {
        const [x, h, w] = [p[0] + (q[0] - p[0]) * f + ix * 0.7, p[1] + (q[1] - p[1]) * f - 0.1, p[2] + (q[2] - p[2]) * f + iz * 0.7]
        const c = (s: number, t: number): P3 => [x + way.x * s * 0.55 - ix * t * 0.34, h + t * 0.22, w + way.z * s * 0.55 - iz * t * 0.34]
        lamps.quad(c(-1, -1), c(1, -1), c(1, 1), c(-1, 1), glow)
      }
      if (i % 2 === 0) site.glows?.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2])
      if (i % 2 === 0 || !spans.length) spans.push({ a: new THREE.Vector2(p[0], p[2]), b: new THREE.Vector2(q[0], q[2]), wide: 0.8, low: Math.min(p[1], q[1]) - 0.3, high: Math.max(p[1], q[1]) + 0.9 })
    }
  }
  return spans
}

/** Round lamps like moons on tall poles, behind the stands and along the promenade. */
function moons(site: Site) {
  const { course } = site
  const row = (from: number, to: number, side: -1 | 1, away: number, gap: number, color = '#ffd58e') => {
    for (let lap = from; lap <= to; lap += (gap / course.length) * 100) {
      const p = edge(course, lap, side, away)
      if (!(site.clear ?? site.free)(p.x, p.z)) continue
      const k = kitAt(site, p.x, p.z)
      k.cylinder(0, 0, 0, 0.09, 15.4, '#6d7377', 4)
      k.dome(0, 16.4, 0, 1.3, 1.3, color, 8, 'light')
      k.round(0, 15.1, 0, [[0.05, 0], [0.9, 0.4], [1.3, 1.3]], color, 8, 'light')
    }
  }
  row(98.9, 106.6, R, 38, 17)
  row(98.9, 106.2, L, 50, 20, '#ffb55e')
  row(80, 85.6, R, 23, 26)
  row(48.5, 52.4, L, 32, 26)
}

/** The yellow rail along the top of the stand opposite the garages. */
function backRail(site: Site) {
  const { course } = site
  const k = chart(site, 0, site.bright * 2)
  const top = (lap: number): P3 => {
    const p = edge(course, lap, R, 36.4)
    return [p.x, course.survey(p.x, p.z).y + 16.6, p.z]
  }
  const n = 44
  for (let i = 0; i < n; i++) k.beam(top(98.9 + (7.7 * i) / n), top(98.9 + (7.7 * (i + 1)) / n), 0.4, '#d8d83a')
}

/** Lawns of this city are lit by lamps in the trees and along the paths. */
function gardens(site: Site) {
  const next = random(31)
  const spots: readonly (readonly [number, number, number, number, number])[] = [[-1090, 20, 60, 120, 40], [-1200, 340, 40, 60, 14], [-1260, -90, 60, 60, 16], [-960, -260, 50, 50, 12], [-330, 110, 60, 30, 14], [-60, 90, 40, 60, 16], [-900, 210, 80, 30, 16]]
  for (const [x, z, w, d, n] of spots) for (let i = 0; i < n; i++) {
    const [px, pz] = [x + (next() * 2 - 1) * w, z + (next() * 2 - 1) * d]
    if (site.free(px, pz) && site.course.survey(px, pz).away > 14) site.beads?.push([px, site.level(px, pz) + 2.6 + next() * 3, pz, ['#ffd08a', '#ffe7bd', '#ff9e5a', '#ffd08a'][i % 4]])
  }
}

/** The three towers across the bay are lit in violet on the side of the circuit. */
function violet(site: Site) {
  for (const t of [-106, 0, 106]) for (const u of [-24, -8, 8, 24]) for (let y = 14; y < 184; y += 13) {
    const [along, out] = [t + u, 30.5 - (y / 186) * 11]
    site.beads?.push([-311.7 - 0.438 * along - 0.899 * out, y, 826.3 + 0.899 * along - 0.438 * out, (u + 24) % 32 ? '#8a6bff' : '#c9a8ff'])
  }
}

/** The lamps of the streets all round, warm and white, with a red or a blue one here and there. */
function streets(site: Site) {
  const next = random(64)
  for (let i = 0; i < 1500; i++) {
    // Closer together towards the middle of the town.
    const [a, r] = [next() * Math.PI * 2, 150 + next() * 1250]
    const [x, z] = [-720 + Math.sin(a) * r, 60 - Math.cos(a) * r]
    const s = site.course.survey(x, z)
    if (s.away < 30 || !site.free(x, z)) continue
    site.beads?.push([x, s.y + 3 + next() * 7, z, ['#ffcf8a', '#ffb765', '#fff0d2', '#ffd9a0', '#dfe8ff', '#ffc27a', i % 3 ? '#ff6a4a' : '#6fa4ff'][Math.floor(next() * 7)]])
  }
}

/** The crowd on the Padang, in front of the big stage and by the tents. */
function festival(site: Site) {
  const [ux, uz] = [-0.48, 0.877]
  for (let i = 0; i < 22; i++) {
    const [x, z] = [-1150 + ux * (20 + i * 3.4), -40 + uz * (20 + i * 3.4)]
    const half = 15 + i * 0.5
    const line = [x - uz * half, z + ux * half, x + uz * half, z - ux * half]
    if ([[line[0], line[1]], [line[2], line[3]]].every(([a, b]) => site.course.survey(a, b).away > 20 && site.free(a, b))) standing(site, line, 0, { rows: 2, gap: 1.6, full: 0.92, seed: 300 + i })
  }
}

function build(site: Site): Span[] {
  lay(site, RUNOFF)
  for (const t of TOWERS) tower(site, t)
  stacked(site)
  crowns(site)
  waves(site)
  cathedral(site)
  memorial(site)
  supertrees(site)
  tents(site)
  moons(site)
  gardens(site)
  streets(site)
  violet(site)
  festival(site)
  backRail(site)
  const spans = [flyer(site), ...helix(site), ...lights(site), ...oldBridge(site)]
  // Bridges for people, their sides lit in blue and in green, and the board over the straight.
  spans.push(...crossing(site, 43.4, { text: 'MARINA BAY', color: '#1f56c9', out: 7 }), ...crossing(site, 53, { text: 'SINGAPORE', color: '#12805a', out: 7 }))
  for (const [lap, color] of [[43.4, '#5f9dff'], [53, '#5ff0b0']] as const) {
    const { left, right } = site.course.edges(lap / 100)
    const p = site.course.at(lap / 100)
    const k = kitAt(site, p.x, p.z, -p.dx, -p.dz, site.bright, p.y)
    for (const z of [-2.3, 2.3]) k.beam([-left - 7, 5.9, z], [right + 7, 5.9, z], 0.16, color, 'light')
  }
  spans.push(straightBoard(site))
  for (const [lap, side, away, wide] of [[69.3, R, 10, 14], [38.4, L, 12, 12], [9.6, L, 16, 12], [96.4, L, 14, 12], [51.4, R, 9, 10]] as const) {
    const p = edge(site.course, lap, side, away)
    // The one by the theatres stands on the other half of the street.
    if (wide > 13 || site.free(p.x, p.z)) spans.push(screen(kitAt(site, p.x, p.z, p.dz * side, -p.dx * side), wide, wide * 0.56, 5))
  }
  return spans
}

/** A dark blue board on a slim beam over the straight, a little past the start. */
function straightBoard(site: Site): Span {
  const lap = 3.4
  const { left, right } = site.course.edges(lap / 100)
  const p = site.course.at(lap / 100)
  const k = kitAt(site, p.x, p.z, -p.dx, -p.dz, site.bright, p.y)
  const [a, b] = [-left - 2.6, right + 4.4]
  for (const x of [a, b]) k.box(x, 0, 0, 0.5, 7.6, 0.5, '#8d9499', 'truss')
  k.box((a + b) / 2, 6.9, 0, b - a, 0.7, 0.7, '#8d9499', 'truss')
  k.box(0, 6.6, 0, 12, 1.7, 1, '#1d3f96')
  for (const s of [-1, 1]) write(site, 'TORMELUND', 0.95, WHITE, (u, v) => k.at([u * s, 6.98 + v, s * 0.56]))
  return upright(k, b - a, 8.4)
}

/** Buildings that look like themselves, by a place inside each. */
const HOUSES: readonly (readonly [x: number, z: number, build: (site: Site, b: Block) => void])[] = [
  [-684, -272, convention],
  [-839, -111, louvres],
  [-1308, 44, colonnade],
  [-1248, 232, club],
  [-1103, 440, pier],
  [-1074, 463, pier],
  [-1062, -128, pavilion],
  // Stands, tents and huts of another year, and the ones that `build` puts up in full.
  ...([[60, -430], [92, -380], [134, -8], [118, -140], [-969, -209], [-1235, -150], [-1230, -165], [-343, -172], [-23, 190], [-20, 186], [10, 61], [30, -225], [15, -120], [24, -60], [33, 30], [-840, -340]] as Pair[]).map(([x, z]) => [x, z, () => {}] as const),
]

function house(site: Site, b: Block): boolean {
  const one = HOUSES.find(([x, z]) => inside(b.pts, x, z))
  one?.[2](site, b)
  return !!one
}

const solids = (course: Course): Block[] => [
  ...TOWERS.map((t) => {
    const a = THREE.MathUtils.degToRad(t.turn)
    return solid(course, t.x, t.z, Math.sin(a), Math.cos(a), t.w, t.d, t.h)
  }),
  solid(course, -970, -211, 0, 1, 12, 12, 67), solid(course, -1230, -135, 0.47, -0.883, 36, 70, 24),
]

/** The road, the rest of the pits, and the ground that the satellite picture covers. */
const mapped = (x: number, z: number) => x > -1420 && x < 175 && z > -480 && z < 560
/** Lawns and squares with nothing on them. */
const OPEN: readonly (readonly [number, number, number])[] = [[-1190, 30, 60], [-1210, 100, 60], [-1160, -40, 40]]

function trees(course: Course): Planted[] {
  const next = random(77)
  // Rain trees spread as wide as they are tall.
  const all = treesOf(SINGAPORE_LAND, (x, z, i): Planted => (i % 9 === 4 ? [x, z, 0.8 + next() * 0.35, 'palm'] : [x, z, 0.95 + next() * 0.6, i % 3 ? 'broadleaf' : 'fig', undefined, i % 3 ? 0 : 1]))
  // Palms along the drive by the theatres and round the bay.
  for (const [from, to, side, away, gap] of [[73.4, 78, R, 9, 13], [86, 88, L, 9, 12], [91.4, 95, R, 9, 12], [24, 30, R, 9, 14]] as const) {
    for (let lap = from; lap < to; lap += (gap / course.length) * 100) {
      const p = edge(course, lap, side, away + next())
      all.push([p.x, p.z, 0.8 + next() * 0.25, 'palm'])
    }
  }
  // The lamps of the road reach the first rows only.
  const shade = new THREE.Color(0.16, 0.175, 0.17)
  const first = new THREE.Color(0.55, 0.57, 0.5)
  return all.map((t): Planted => (course.survey(t[0], t[1]).away > 24 ? [t[0], t[1], t[2], t[3], shade, t[5]] : [t[0], t[1], t[2], t[3], first, t[5]])).filter(([x, z]) => {
    if (OPEN.some(([a, b, r]) => Math.hypot(x - a, z - b) < r)) return false
    const s = course.survey(x, z)
    const lap = s.progress * 100
    return s.away > 13 && STANDS.every((t) => lap < (t.from % 100) - 0.2 || lap > (t.to % 100 || 100) + 0.2 || s.away > 40)
  })
}

/** The hall over the garages: two floors of green glass behind boards, and a white brow that leans out over the lane. */
function pits({ layout, shell, glass, sweep, guests }: PitTools) {
  const { front: face, back } = layout
  const [from, to] = [layout.from - 6, layout.to + 6]
  const rear = Math.max(back, face + 26)
  const [white, grey, roof, green] = ['#d9dddb', '#a5abac', '#14161a', '#7f9c92']
  const step = 9
  sweep(shell, layout, from, to, [
    [[face - 1.8, 5.8], [face - 1.8, FLOOR], '#f2bd12'],
    [[face + 1.4, 5.8], [face - 1.8, 5.8], grey],
    [[face - 3, 8.5], [face + 1, 8.1], grey], [[face - 3, 9], [face - 3, 8.5], white], [[face - 3, 10], [face - 3, 9], NAVY], [[face + 0.6, 10], [face - 3, 10], grey],
    [[face - 2.4, 12.4], [face + 0.8, 12.1], grey],
    [[face - 4.4, 16.6], [face - 2.4, 12.4], white],
    [[face - 2, 17], [face - 4.4, 16.6], white],
    [[rear, 16.2], [face - 2, 17], roof],
    [[rear, 14.6], [rear, 16.2], white], [[rear, 5], [rear, 6.2], white], [[rear, 9.8], [rear, 11], white], [[rear, -1.5], [rear, 1], grey],
  ], step)
  sweep(glass, layout, from, to, [
    [[face + 1.4, 8.1], [face + 1.4, 5.8], green], [[face + 0.6, 12.2], [face + 0.6, 10], green],
    [[rear, 1], [rear, 5], '#2d3c40'], [[rear, 6.2], [rear, 9.8], green], [[rear, 11], [rear, 14.6], green],
  ], step)
  const V = (u: number, out: number, up: number): [number, number, number] => {
    const p = layout.at(u, out)
    return [p.x, p.y + up, p.z]
  }
  // Seen from both sides, and one geometry for each colour.
  const sheets = new Map<string, number[]>()
  const both = ([a, b, c, d]: [number, number, number][], color: string) => {
    if (!sheets.has(color)) sheets.set(color, [])
    sheets.get(color)!.push(...a, ...b, ...c, ...a, ...c, ...d, ...c, ...b, ...a, ...d, ...c, ...a)
  }
  for (const u of [from, to]) {
    both([V(u, face - 1.8, FLOOR), V(u, rear, FLOOR), V(u, rear, 16.2), V(u, face - 2, 16.6)], white)
    both([V(u, face - 2.4, 12.4), V(u, face, 12.4), V(u, face - 2, 17), V(u, face - 4.4, 16.6)], white)
  }
  // Fins of green steel between the panes.
  for (let u = from + 4; u < to; u += 8) for (const [y, h, out] of [[5.8, 2.4, 1.2], [10, 2.2, 0.4]] as const) both([V(u, face + out, y), V(u, face + out - 1.4, y), V(u, face + out - 1.4, y + h), V(u, face + out, y + h)], '#5d8f85')
  // Somebody at the road reads from left to right whichever way the lane runs.
  const [o, a, c] = [V(0, 0, 0), V(1, 0, 0), V(0, 1, 0)]
  const way = (a[0] - o[0]) * -(c[2] - o[2]) + (a[2] - o[2]) * (c[0] - o[0]) > 0 ? 1 : -1
  const text = (line: string, tall: number, color: string, bold: number, at: number, place: (up: number) => [out: number, up: number], stretch = 1) => {
    const { shapes, wide } = lettering(line, tall, bold)
    const p = ([u, v]: Flat) => V(at + way * (u - wide / 2) * stretch, ...place(v))
    for (const s of shapes) both(s.map(p), color)
  }
  const long = to - from
  // Guests at the windows of both floors.
  for (let u = from + 2, i = 0; u < to - 9; u += 8, i++) for (const [up, out] of [[5.8, 0.6], [10, -0.4]] as const) {
    const [p, q] = [V(u, face + out, up), V(u + 7.6, face + out, up)]
    addRow(guests, p, q, [q[0], q[1] + 1.5, q[2]], [p[0], p[1] + 1.5, p[2]], 0, 7.6, 40 + i * 3 + up, { full: 0.55 })
  }
  text('SINGAPORE. HOME OF NIGHT RACING', 1.9, '#4a545a', 1.2, from + long * (way > 0 ? 0.42 : 0.58), (v) => [face - 2.95 - v * 0.476, 13.5 + v])
  // One letter to a bay, over the whole length of the roof.
  const bay = (long - 36) / 9
  ;[...'SINGAPORE'].forEach((c, i) => text(c, 12, '#f1f2ef', 0.85, (from + to) / 2 + way * (i - 4) * bay, (v) => [face + 5 + v * 1.1, 17.1 - v * 0.033]))
  const flat = (u0: number, u1: number, o0: number, o1: number, color: string) => both([V(u0, o0, 17.12 - (o0 - face) * 0.03), V(u1, o0, 17.12 - (o0 - face) * 0.03), V(u1, o1, 17.12 - (o1 - face) * 0.03), V(u0, o1, 17.12 - (o1 - face) * 0.03)], color)
  for (let i = -4; i <= 5; i++) flat((from + to) / 2 + (i - 0.5) * bay - 0.2, (from + to) / 2 + (i - 0.5) * bay + 0.2, face + 1, rear - 1, '#3a3d42')
  flat(from, to, rear - 4, rear - 3.7, '#3a3d42')
  // A big screen stands on the brow at the end, with the order of the race on it.
  const show = (from + to) / 2 + way * (long / 2 - 14)
  const panel = (u0: number, u1: number, y0: number, y1: number, out: number, color: string) => both([V(show + way * u0, out, y0), V(show + way * u1, out, y0), V(show + way * u1, out, y1), V(show + way * u0, out, y1)], color)
  panel(-5.4, 5.4, 13, 19.6, face - 4.6, '#15181c')
  panel(-5, 5, 13.4, 19.2, face - 4.7, '#2c3fae')
  for (let i = 0; i < 6; i++) {
    panel(-4.6, -3.9, 18.2 - i * 0.86, 18.8 - i * 0.86, face - 4.8, ['#ff8a1c', '#37d3c4', '#e0262c', '#3f6fe0', '#1fa870', '#f0f2f4'][i])
    panel(-3.6, 0.6 - (i % 3) * 0.7, 18.2 - i * 0.86, 18.8 - i * 0.86, face - 4.8, '#e8ecff')
  }
  panel(1.4, 4.6, 14, 18.8, face - 4.8, '#8fb4ff')
  // Boards all along the pit wall, towards the road.
  const wall = layout.wall - 0.36
  for (let u = from - 2; u < to + 2; u += step) both([V(u, wall, 0), V(Math.min(u + step, to + 2), wall, 0), V(Math.min(u + step, to + 2), wall, 1.12), V(u, wall, 1.12)], NAVY)
  for (let u = from + 6; u < to - 2; u += 15) text('TORMELUND', 0.62, '#eef0f2', 1.1, u, (v) => [wall - 0.04, 0.26 + v], 1.25)
  for (let u = from + 8; u < to - 6; u += 24) {
    text('TORMELUND', 0.62, '#eef0f2', 1, u + 5, (v) => [face - 3.06, 9.2 + v])
    text('CALDRIVO', 0.72, '#c81e2b', 1.2, u + 5, (v) => [face - 1.86, 4.92 + v])
  }
  const kit = shell.in(new THREE.Matrix4())
  for (const [color, sheet] of sheets) {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(sheet, 3))
    g.computeVertexNormals()
    kit.add(g, color)
  }
}

function board(lap: number, side: -1 | 1): number | null | undefined {
  if (lap > 97.2 || lap < 6.4) return side === L ? AD.navy : null
  if ((lap > 8 && lap < 11.6) || (lap > 95 && lap < 97.3)) return AD.navy
  if ((lap > 34 && lap < 37.4) || (lap > 60 && lap < 64)) return AD.yellow
  if (lap > 66 && lap < 74) return AD.green
  if (lap > 80 && lap < 88) return side === R ? AD.yellow : AD.navy
  return Math.floor(lap / 3 + (side + 1)) % 3 === 0 ? null : undefined
}

export const SINGAPORE: Own = {
  tarmac: BEDS, paint: PAINT, bare: BEDS, stands, solids, house, build, trees, board, pits, wall: behind(BEDS),
  uncleared: (x, z) => !mapped(x, z), concrete: '#a9a9a4', curved: () => '#8b9297', cover: ['#e9e9e6', '#c8202c'], hung: true,
}
