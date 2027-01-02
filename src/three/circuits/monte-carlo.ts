import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import type { Species } from '../env-places'
import { TREE } from '../env-trees'
import { layerOf } from '../env-textures'
import { streetLevel } from '../facades'
import { type P3, rect } from '../landmark-kit'
import { inside } from '../mesh'
import { FLOOR, frameAt, type PitTools } from '../pit-building'
import { people } from '../people'
import { TYRE_BRAND } from '../car-brands'
import type { Grandstand, Own, Paint, Planted, Site } from './own'
import { random } from '../textures'
import { guests, rooftops, shades } from './balconies'
import { arrow, church, crossing, heights, hotel, island, islandRing, parasol, RAMPART, restaurantTerrace, ribs, rungs, stairs, villas } from './monte-carlo-parts'
import { upright } from './parts'
import { canopy } from './pieces'
import { along, awnings, band, block, edge, facing, gantry, grove, kitAt, lined, onlookers, row, type Seats, sign } from './street'
import { roadLine } from './temporary'
import { depthOf, type Tier } from './terrace'

/**
 * Monaco as it is dressed for the race. Places come from the map, shapes, colours and storeys from
 * race pictures. The houses themselves are in `facades/monte-carlo.ts`.
 */

const [L, R] = [-1, 1] as const
const TYRES = TYRE_BRAND.name.toUpperCase()
const [STONE, TRIM, COPPER, DARK, WHITE] = ['#e2cd9e', '#f0e3c4', '#6f9c8a', '#2b2f33', '#f2f1ec']

// Stands on scaffolding, with the blue seats they all have.
const BLUE = ['#2f7fd0', '#3a8fd4', '#2f7fd0', '#2a74c2']
const TALL: Tier[] = [{ lift: 1.8, walk: 0.8, deep: 12.6, rise: 7.2 }]
const SMALL: Tier[] = [{ lift: 1.4, walk: 0.6, deep: 8.6, rise: 4.8 }]
const OPEN: Tier[] = [{ lift: 1.8, walk: 1, deep: 12, rise: 6.4 }]

const SEATS: Seats[] = [
  // K: a long bend of seats between the start straight and the harbour, in three blocks.
  { from: 71.4, to: 72.75, side: R, away: 5, tiers: TALL, seats: BLUE, full: 0.96, seed: 5 },
  { from: 72.9, to: 74.25, side: R, away: 5, tiers: TALL, seats: BLUE, full: 0.96, seed: 6 },
  { from: 74.4, to: 75.75, side: R, away: 5, tiers: TALL, seats: BLUE, full: 0.96, seed: 7 },
  // T: opposite the end of the pit building, open to the sky.
  { from: 81.9, to: 83.7, side: L, away: 4.6, tiers: OPEN, seats: BLUE, full: 0.92, seed: 8 },
  { from: 83.85, to: 85.7, side: L, away: 4.6, tiers: OPEN, seats: BLUE, full: 0.92, seed: 14 },
  // By the first corner, the casino, the chicane, the pool and the last bends.
  { from: 4.15, to: 5.15, side: R, away: 9.4, tiers: SMALL, seats: BLUE, full: 0.94, seed: 9 },
  { from: 25.1, to: 26.3, side: R, away: 4.4, tiers: SMALL, seats: BLUE, full: 0.94, seed: 10 },
  { from: 76.3, to: 77.5, side: R, away: 5, tiers: TALL, seats: BLUE, full: 0.94, seed: 11 },
  { from: 78.5, to: 80.2, side: L, away: 4.2, tiers: SMALL, seats: BLUE, full: 0.92, seed: 12 },
  { from: 88.5, to: 89.8, side: L, away: 5, tiers: SMALL, seats: BLUE, full: 0.92, seed: 13 },
]
/** The same slices as a stand has, for a roof over it. */
const slices = (course: Course, { from, to, side, away, tiers }: Seats) => Array.from({ length: 7 }, (_, i) => {
  const lap = from + ((to - from) * i) / 6
  const [a, b] = [edge(course, lap, side, away), edge(course, lap, side, away + depthOf(tiers))]
  return { near: new THREE.Vector2(a.x, a.z), far: new THREE.Vector2(b.x, b.z) }
})

const stands = (course: Course): Grandstand[] => SEATS.map((s) => along(course, s))

const PAVING = '#8f5446'
const [LAWN, TOWN] = ['#4a6a2c', '#66676a']
const PAINT: Paint[] = [
  // Woods and scrub up the slopes behind the town, darker than the dry grass the picture has.
  { color: '#47592f', strength: 0.5, area: [-1700, -260, -1240, 60, -1000, -40, -640, -330, -200, -330, 120, -420, 160, -900, -300, -1000, -1100, -900, -1700, -700] },
  // Asphalt, roofs and yards between the houses, where the picture from above is all sun and sand.
  { color: TOWN, strength: 0.72, area: [-1100, 330, -1100, 1000, -560, 1010, -560, 960, -700, 960, -700, 480, -160, 400, 0, 200, 20, -80, -60, -400, -700, -400, -1100, 0] },
  { color: '#6f6d68', band: band(L, [90, 4, 9], [106, 4, 9]) },
  // Red paving along the climb and round the harbour.
  { color: PAVING, band: band(L, [6.4, 5, 8.4], [23, 5, 8.4]) }, { color: PAVING, band: band(R, [7, 5, 7.6], [23, 5, 7.6]) },
  { color: PAVING, band: band(R, [64, 5, 9.8], [71, 5, 9.8]) }, { color: PAVING, band: band(L, [28, 5, 8], [34, 5, 8]) }, { color: PAVING, band: band(L, [35.7, 5, 6.8], [38.9, 5, 6.8]) },
  // The square in front of the casino, and the lawns above it.
  { color: '#b5aa9a', area: [-262, 214, -205, 216, -140, 132, -186, 110, -236, 150, -262, 180] },
  { color: LAWN, soft: true, area: [-286, 186, -272, 150, -256, 122, -300, 60, -350, 40, -420, 90, -392, 120, -330, 176] },
  { color: '#a5978a', path: [-268, 128, -330, 118, -392, 96], wide: 6 },
  { color: '#b9343a', path: [-276, 140, -330, 130, -380, 110], wide: 2.4 }, { color: '#e0c23a', path: [-272, 116, -330, 105, -384, 84], wide: 2 },
  // Gardens inside the road down to the hairpin, and below the terraces.
  { color: LAWN, soft: true, area: [-136, 40, -126, 92, -106, 122, -84, 128, -92, 146, -118, 152, -140, 128, -188, 108, -196, 96, -166, 52] },
  { color: LAWN, soft: true, area: [-70, 116, -62, 76, -72, 40, -56, 40, -44, 70, -48, 120] },
  { color: '#7d6a58', soft: true, area: [-742, 480, -712, 474, -700, 488, -720, 520, -742, 540] },
  { color: '#3f5a2a', soft: true, area: [-1040, 1060, -980, 1000, -760, 1000, -560, 1000, -330, 910, -330, 950, -540, 1022, -760, 1042, -900, 1046] },
  // The green slope of the Rock below its cliffs, and the gardens on the terraces below the casino.
  { color: '#4d5c38', soft: true, area: [-960, 1040, -900, 1028, -760, 1026, -560, 1012, -400, 962, -380, 986, -540, 1056, -640, 1082, -760, 1082, -900, 1070] },
  { color: '#4c6a30', soft: true, area: [-274, 398, -230, 380, -186, 352, -165, 318, -140, 285, -122, 236, -108, 196, -130, 188, -172, 200, -186, 260, -192, 294, -204, 296, -214, 318, -230, 340, -246, 353, -274, 368] },
  { color: '#4f6f33', soft: true, area: [-330, 358, -270, 345, -246, 324, -238, 300, -258, 306, -290, 322, -334, 334] },
  // The ravine behind the first corner, and the steep bank between the two arms of the hairpin.
  { color: '#4a6a2f', soft: true, area: [-850, 440, -840, 350, -760, 350, -740, 372, -748, 408, -762, 430, -784, 446, -812, 448] },
  { color: '#3f5a2a', soft: true, area: [-106, 90, -112, 74, -118, 57, -121, 42, -112, 33, -104, 36, -104, 50, -102, 66, -97, 80, -95, 90] },
  // Small squares and front gardens between the houses, the yard inside the last bend, and the walk along the quay.
  { color: '#857b6c', area: [-430, 250, -350, 262, -338, 300, -352, 342, -420, 344, -446, 300] }, { color: '#4f6d34', area: [-404, 286, -384, 288, -380, 312, -400, 316] },
  { color: '#7b6455', area: [-658, 936, -642, 921, -610, 924, -588, 945, -590, 972, -615, 984, -646, 973] }, { color: '#4d6a33', area: [-641, 936, -622, 934, -616, 946, -630, 954, -642, 950] },
  { color: '#8f8a80', path: [-299, 486, -283, 606], wide: 9 }, { color: '#7c6a55', path: [-308, 490, -292, 604], wide: 1.6 }, { color: '#7c6a55', path: [-290, 486, -274, 600], wide: 1.6 },
  { color: '#4f6d34', area: [-960, 1050, -905, 1040, -880, 1064, -905, 1100, -960, 1110] },
  // Pale paving before the church.
  { color: '#b3a68e', area: [-778, 420, -764, 412, -742, 452, -760, 466] },
]

/** The casino's two small towers over the way in, its clock, the glass awning, and the opera behind. */
function casino(site: Site, b: Block) {
  const y = streetLevel(site.course, b.pts)
  const k = kitAt(site, -205.2, 217.4, -0.758, -0.653, y)
  const wall = 17.2
  // The way in stands out from the front.
  k.box(0, 0, -1.6, 27, wall, 7, STONE, 'plain', TRIM)
  for (const [h, t] of [[6.2, 0.5], [13.4, 0.5], [wall, 0.9]]) k.box(0, h - t, -1.6, 28, t, 8, TRIM)
  for (const x of [-8, -4, 0, 4, 8]) {
    k.opening(x, 0.4, 1.95, 2.9, 5, '#33291f')
    k.opening(x, 7.1, 1.95, 2.8, 5.6, '#3a4248')
    k.box(x - 2, 6.4, 2, 0.45, 6.6, 0.5, TRIM)
  }
  k.box(10, 6.4, 2, 0.45, 6.6, 0.5, TRIM)
  // The clock, held up by figures, over a curved gable.
  k.prism([[-4.2, 0], [4.2, 0], [4.2, 1.2], [-4.2, 1.2]], wall, 2.6, STONE, 'plain', TRIM)
  k.arch(0, wall + 2.6, 0.9, 7.2, 2.6, 0.7, TRIM)
  for (let i = 0; i < 16; i++) {
    const [a, c] = [(i / 16) * 6.283, ((i + 1) / 16) * 6.283]
    k.triangle([0, wall + 2.7, 1.32], [Math.cos(a) * 1.35, wall + 2.7 + Math.sin(a) * 1.35, 1.32], [Math.cos(c) * 1.35, wall + 2.7 + Math.sin(c) * 1.35, 1.32], '#f5f1e2')
  }
  k.beam([0, wall + 2.7, 1.38], [0.5, wall + 3.5, 1.38], 0.14, DARK)
  k.beam([0, wall + 2.7, 1.38], [-0.75, wall + 2.8, 1.38], 0.14, DARK)
  for (const s of [-1, 1]) {
    k.box(s * 5.3, wall, 0.9, 1.3, 2.3, 1.1, '#7a8f7c')
    k.box(s * 5.0, wall + 2.3, 0.9, 0.6, 0.7, 0.6, '#7a8f7c')
  }
  const tower = (x: number, z: number, from: number, w: number, high: number, cap: number) => {
    k.box(x, from, z, w, high * 0.4, w, STONE, 'plain', TRIM)
    k.box(x, from + high * 0.4, z, w + 0.8, 0.5, w + 0.8, TRIM)
    // An open storey with an arch on each side.
    const [low, tall] = [from + high * 0.4 + 0.5, high * 0.6 - 0.5]
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.box(x + (u * (w - 1)) / 2, low, z + (v * (w - 1)) / 2, 1, tall, 1, STONE)
    k.box(x, low, z, w - 2, tall, w - 2, '#4d463b')
    k.box(x, low + tall - 0.9, z, w, 0.9, w, STONE)
    k.box(x, low + tall, z, w + 1, 0.5, w + 1, TRIM)
    k.round(x, low + tall + 0.5, z, [[w * 0.52, 0], [w * 0.5, cap * 0.3], [w * 0.36, cap * 0.62], [w * 0.14, cap * 0.8], [w * 0.13, cap], [0.05, cap * 1.35]], COPPER, 12)
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.round(x + (u * w) / 2, low + tall + 0.5, z + (v * w) / 2, [[0.45, 0], [0.3, 1.2], [0.02, 1.9]], TRIM, 6)
  }
  for (const s of [-1, 1]) tower(s * 10.6, -2.2, wall, 5.6, 10, 5)
  // An awning of iron and glass over the steps.
  for (const x of [-6.4, -2.2, 2.2, 6.4]) k.cylinder(x, 0, 7.6, 0.16, 4.2, '#4d5a50', 6)
  k.quad([-7.6, 4.4, 8.6], [7.6, 4.4, 8.6], [7.6, 5.6, 1.9], [-7.6, 5.6, 1.9], '#a9c0b8')
  k.quad([-7.6, 5.5, 1.9], [7.6, 5.5, 1.9], [7.6, 4.3, 8.6], [-7.6, 4.3, 8.6], '#8ea79e')
  k.box(0, 4, 8.6, 15.4, 0.6, 0.2, '#4d5a50')
  for (let i = 0; i < 3; i++) k.box(0, i * 0.16, 3.8 - i * 0.5, 16 - i, 0.16, 4 - i, '#d8d0c0')
  // The glass roof of the hall, and the opera with its dome and taller towers towards the sea.
  k.dome(0, wall + 0.2, -15, 7, 4.4, '#8fb0b4', 16)
  k.box(0, 0, -40, 34, wall + 4, 26, STONE, 'plain', TRIM)
  k.round(0, wall + 4, -40, [[13.5, 0], [13, 2.4], [10.5, 5], [6, 7], [2, 7.8], [1.6, 10], [0.05, 12]], COPPER, 20, 'plain', 0.86)
  for (const s of [-1, 1]) tower(s * 14, -52, wall + 2, 6.4, 13, 6)
  for (const x of [-7, 0, 7]) k.opening(x, 6, -53.2, 5, 11, '#3a4248')
}

/** The square before it: a round lawn with a mirror in the middle, lamps and low hedges. */
function square(site: Site) {
  const k = kitAt(site, -238, 190)
  k.round(0, 0.05, 0, [[11, 0], [11, 0.5], [10.2, 0.5], [10.2, 0.3], [6, 0.35]], '#d9cdb8', 28)
  k.round(0, 0.3, 0, [[10.2, 0], [6.4, 0.12]], '#537a34', 28)
  k.round(0, 0.35, 0, [[6.2, 0], [6.2, 0.35], [5.7, 0.35], [5.7, 0.2]], '#e2d8c6', 24)
  k.round(0, 0.55, 0, [[5.7, 0]], '#7fa8b4', 24)
  // A tilted mirror on a foot, which shows the sky and the casino upside down.
  k.box(0, 0.5, 0, 1.6, 0.7, 1, '#cfcac0')
  for (let i = 0; i < 20; i++) {
    const p = (a: number, z: number): P3 => [Math.cos((a / 20) * 6.283) * 1.5, 2.6 + Math.sin((a / 20) * 6.283) * 1.46, z + Math.sin((a / 20) * 6.283) * 0.3]
    k.triangle([0, 2.6, -0.1], p(i, 0.25), p(i + 1, 0.25), i > 2 && i < 8 ? '#c9bfa4' : '#dcecf5')
    k.triangle([0, 2.6, -0.3], p(i + 1, 0.2), p(i, 0.2), '#c4cdd2')
  }
  for (let i = 0; i < 8; i++) lamp(site, -238 + Math.cos(i * 0.785) * 15, 190 + Math.sin(i * 0.785) * 15)
}

/** An iron lamp post with three globes, as they stand on the squares and along the harbour. */
function lamp(site: Site, x: number, z: number, high = 4.6) {
  if (!site.free(x, z)) return
  const k = kitAt(site, x, z)
  k.round(0, 0, 0, [[0.28, 0], [0.12, 0.9], [0.08, high]], '#2f4a3e', 6)
  k.beam([-0.7, high - 0.3, 0], [0.7, high - 0.3, 0], 0.09, '#2f4a3e')
  for (const u of [-0.7, 0, 0.7]) k.round(u, high - (u ? 0.2 : -0.05), 0, [[0.05, 0], [0.24, 0.2], [0.24, 0.35], [0.03, 0.55]], '#f4efe0', 6)
}

/** The palace on the rock: a long cream front, a tower with a flag, and battlements. */
function palace(site: Site) {
  const [x, z] = [-838, 1078]
  const k = kitAt(site, x, z, 0.62, -0.78)
  const [cream, trim] = ['#fff0c4', '#fff8e2']
  const teeth = (cx: number, y: number, cz: number, w: number, d: number) => {
    for (const s of [-1, 1]) {
      for (let i = 0; i * 2 < w; i++) k.box(cx - w / 2 + 0.6 + i * 2, y, cz + (s * d) / 2, 1.1, 1.2, 0.6, trim)
      for (let i = 1; i * 2 < d - 1; i++) k.box(cx + (s * w) / 2, y, cz - d / 2 + 0.6 + i * 2, 0.6, 1.2, 1.1, trim)
    }
  }
  k.box(0, 0, -14, 96, 14, 24, cream, 'house', '#a9583c')
  k.box(0, 13.4, -14, 97, 0.7, 25, trim)
  k.box(-46, 0, -34, 18, 12, 40, cream, 'house', '#a9583c')
  for (const [u, w, h] of [[-42, 12, 22], [-20, 9, 19], [44, 11, 24]] as const) {
    k.box(u, 0, -5, w, h, w, '#fff3d0', 'plain', trim)
    k.box(u, h - 2.2, -5, w + 1.2, 1.6, w + 1.2, trim)
    teeth(u, h, -5, w + 0.6, w + 0.6)
    for (const y of [5, 10, 15]) if (y < h - 4) k.opening(u, y, -5 + w / 2 + 0.05, 1.6, 2.8, '#4a4a48')
  }
  // The middle, with a loggia of arches, and its clock tower behind.
  for (let i = 0; i < 8; i++) k.opening(-8 + i * 5, 7, -1.9, 3.2, 5, '#5a5148')
  k.box(12, 14, -18, 7, 12, 7, '#fff3d0', 'plain', trim)
  k.dome(12, 26, -18, 3.4, 4, '#a9583c', 12)
  k.cylinder(-42, 22, -5, 0.14, 12, '#e6e6e6', 5)
  k.quad([-42, 30.6, -5], [-36.6, 30.6, -5], [-36.6, 32.3, -5], [-42, 32.3, -5], '#f4f4f0')
  k.quad([-42, 32.3, -5], [-36.6, 32.3, -5], [-36.6, 34, -5], [-42, 34, -5], '#ce1126')
  k.quad([-36.6, 30.6, -5.02], [-42, 30.6, -5.02], [-42, 32.3, -5.02], [-36.6, 32.3, -5.02], '#f4f4f0')
  k.quad([-36.6, 32.3, -5.02], [-42, 32.3, -5.02], [-42, 34, -5.02], [-36.6, 34, -5.02], '#ce1126')
}

/**
 * The wall of the old fort along the edge of the Rock, on bare cliffs, with small round turrets and a great bastion below the palace.
 * The land from afar is too coarse to drop straight down, so the cliff stands in front of its slope, and a ledge joins the two on top.
 */
function rampart(site: Site) {
  const p = Array.from({ length: RAMPART.length / 2 }, (_, i) => [RAMPART[i * 2], RAMPART[i * 2 + 1]] as const)
  const next = random(77)
  const { smoothstep } = THREE.MathUtils
  const c = (hex: string) => new THREE.Color(hex).multiplyScalar(site.bright)
  const [stone, coping, ledge, ...cliffs] = ['#c2ae84', '#d8c8a2', '#5d6b41', '#8f8878', '#a39b8a', '#7b7567', '#989080', '#6c7052'].map(c)
  // One column of points for every few metres, from the foot of the cliff to the slope behind the wall.
  const columns = p.slice(1).flatMap(([x1, z1], i) => {
    const [x0, z0] = p[i]
    const long = Math.hypot(x1 - x0, z1 - z0)
    const [nx, nz] = [(z1 - z0) / long, -(x1 - x0) / long]
    const n = Math.ceil(long / 8)
    return Array.from({ length: n }, (_, k) => {
      const [x, z] = [x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n]
      const reach = 3 + 17 * smoothstep(x, -905, -870) * (1 - smoothstep(x, -570, -500))
      const top = site.level(x - nx * 10, z - nz * 10)
      const at = (out: number, y: number): [number, number, number] => [x + nx * out, y, z + nz * out]
      const low = at(reach + 6, 0)
      const foot = Math.min(site.level(low[0], low[2]), top - 5)
      const rock = (f: number, out: number) => at(reach + out * (0.4 + next() * 0.9), foot + (top - foot) * (f + next() * 0.1))
      return [at(reach + 5 + next() * 3, foot - 6), rock(0.22, 4), rock(0.42, 2.6), at(reach + 0.8, foot + (top - foot) * (0.58 + next() * 0.12)), at(reach, top + 1.6), at(reach - 0.8, top + 1.6), at(reach - 0.8, top + 0.4), at(-10, top + 0.2)]
    })
  })
  for (let i = 0; i + 1 < columns.length; i++) for (let k = 0; k < 7; k++) {
    const [q, r, s, t] = [columns[i + 1][k], columns[i][k], columns[i][k + 1], columns[i + 1][k + 1]]
    site.out.kind = layerOf('plain')
    if (k > 2) site.out.quad(q, r, s, t, k === 6 ? ledge : k === 4 ? coping : stone)
    else {
      // Broken rock: two faces to a piece, split one way and then the other.
      const [a, b] = [0, 1].map(() => cliffs[Math.floor(next() * cliffs.length)])
      if ((i + k) % 2) {
        site.out.triangle(q, r, s, a)
        site.out.triangle(q, s, t, b)
      } else {
        site.out.triangle(r, s, t, a)
        site.out.triangle(r, t, q, b)
      }
    }
  }
  // Turrets stand on the wall. The bastion is as wide as a house, and leans in all the way up.
  for (const [i, wide] of [[4, 0], [16, 9], [27, 0], [41, 0], [56, 0]] as const) {
    const [x, y, z] = columns[Math.min(i, columns.length - 1)][4]
    if (wide) kitAt(site, x, z + 2, 0, 1, y).round(0, 0, 0, [[wide + 2.4, -26], [wide, -3.4], [wide + 0.3, -3], [wide, 0.4], [wide - 0.5, 0.4], [wide - 0.5, -1]], '#b9a67e', 18)
    kitAt(site, x, z - wide + 1.4, 0, 1, y).round(0, 0, 0, [[0.4, -3.4], [1.4, -1.4], [1.4, 2.2], [1.7, 2.4], [1.6, 2.8], [0.05, 4.6]], '#cdbb92', 9)
  }
}

/** Where the restaurant in the last bend but one stands: its middle, how wide and how deep it is. Cars on their way into the pits turn in right after it, and need the room. */
const RASCASSE = [-623.6, 964.4, 16, 4.2] as const
/** It: glass under red awnings below, a terrace with parasols and guests above it, and one tall end with a tiled roof. */
function restaurant(site: Site): Span[] {
  const [x, z, w, d] = RASCASSE
  const k = kitAt(site, x, z, 0, 1)
  const [cream, trim, red, glass] = ['#efdcb6', '#f8f0dc', '#b3262b', '#28343c']
  const half = w / 2
  k.box(0, 0, 0, w, 3.6, d, cream, 'plain', '#b98a68')
  k.box(0, 3.45, 0, w + 0.5, 0.3, d + 0.5, trim)
  // Tall windows all round, with an awning over each pair.
  for (let u = -half + 1.5; u < half - 0.8; u += 2.25) k.quad([u - 0.85, 0.35, d / 2 + 0.04], [u + 0.85, 0.35, d / 2 + 0.04], [u + 0.85, 2.9, d / 2 + 0.04], [u - 0.85, 2.9, d / 2 + 0.04], glass)
  for (let u = -half + 1.8; u < half - 0.8; u += 2.25) k.quad([u + 0.85, 0.35, -d / 2 - 0.04], [u - 0.85, 0.35, -d / 2 - 0.04], [u - 0.85, 2.9, -d / 2 - 0.04], [u + 0.85, 2.9, -d / 2 - 0.04], glass)
  for (const s of [-1, 1]) k.quad([s * (half + 0.04), 0.35, s * 1.5], [s * (half + 0.04), 0.35, -s * 1.5], [s * (half + 0.04), 2.9, -s * 1.5], [s * (half + 0.04), 2.9, s * 1.5], glass)
  for (let u = -half + 2.6; u < half - 1.6; u += 4.5) {
    k.quad([u - 2, 2.7, d / 2 + 0.95], [u + 2, 2.7, d / 2 + 0.95], [u + 2, 3.4, d / 2 + 0.05], [u - 2, 3.4, d / 2 + 0.05], red)
    k.quad([u - 2, 2.45, d / 2 + 0.95], [u + 2, 2.45, d / 2 + 0.95], [u + 2, 2.7, d / 2 + 0.95], [u - 2, 2.7, d / 2 + 0.95], trim)
  }
  // The end away from the bend has another floor.
  const [end, wide] = [-half + 4.1, 8.2]
  k.box(end, 3.75, 0, wide, 3.1, d - 0.2, '#f3e3c2')
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const [u, v] = [end - 2.6 + i * 2.6, s * (d / 2 - 0.05)]
    k.quad([u - s * 0.6, 4.4, v], [u + s * 0.6, 4.4, v], [u + s * 0.6, 6.2, v], [u - s * 0.6, 6.2, v], glass)
    for (const t of [-1, 1]) k.quad([u + t * 0.85 - s * 0.24, 4.35, v], [u + t * 0.85 + s * 0.24, 4.35, v], [u + t * 0.85 + s * 0.24, 6.25, v], [u + t * 0.85 - s * 0.24, 6.25, v], '#8a3a30')
  }
  k.roof(end, 6.85, 0, wide + 0.9, 1.5, d + 0.7, '#b0623f', 2)
  // The terrace: a rail, a hedge in boxes, parasols, tables, and people along the edge.
  const [a, b] = [end + wide / 2 + 0.3, half - 0.1]
  for (const v of [-d / 2 + 0.1, d / 2 - 0.1]) {
    k.beam([a, 4.75, v], [b, 4.75, v], 0.07, '#f4efe2')
    for (let u = a; u <= b; u += 1.9) k.beam([u, 3.7, v], [u, 4.75, v], 0.05, '#f4efe2')
  }
  for (let u = a + 1; u < b - 1; u += 5.4) k.box(u, 3.75, d / 2 - 0.35, 1.5, 0.65, 0.4, '#e6ddc8', 'plain', '#4d7034')
  for (let u = a + 2; u < b; u += 3.6) {
    parasol(k, u, 3.75, -0.5, red, 1.45)
    k.box(u, 4.45, -0.5, 1, 0.06, 1, '#f7f4ec')
  }
  for (const [v, tall] of [[d / 2 - 0.7, 1.72], [-0.2, 1.5], [-d / 2 + 0.5, 1.72]] as const) for (let u = a + 0.4; u < b - 2; u += 3.1) {
    const m = u + chance(u + v) * 0.6
    const [p, q] = v > 0 || v < -1 ? [k.at([m, 3.75, v]), k.at([m + 2.3, 3.75, v])] : [k.at([m, 3.75, v]), k.at([m + 1.4, 3.75, v])]
    people(site.seats, [...p], [...q], chance(u * 3 + v), undefined, tall)
  }
  k.box((a + b) / 2, 2.9 + 0.62, d / 2 + 0.32, 7.4, 0.95, 0.12, red)
  sign(site, k, 'LE VIRAGE', 0.62, '#fbf6ea', (a + b) / 2, 3.68, d / 2 + 0.4)
  // What it hides from a camera: the end with two floors, and the terrace up to the parasols.
  const part = (from: number, to: number, high: number): Span => {
    const [p, q] = [k.at([from, 0, 0]), k.at([to, 0, 0])]
    return { a: new THREE.Vector2(p[0], p[2]), b: new THREE.Vector2(q[0], q[2]), wide: d + 1.4, low: p[1], high: p[1] + high }
  }
  return [part(-half, a, 8.6), part(a, half, 6.6)]
}
/** A number from 0 to 1 that is always the same for the same seed. */
const chance = (seed: number) => random(Math.abs(Math.round(seed * 91)))()

/** The road bridge over the ravine behind the church: one flat arch, with a clock maker's sign on it. */
function viaduct(site: Site) {
  const [ax, az, bx, bz] = [-832, 381, -760, 351]
  const long = Math.hypot(bx - ax, bz - az)
  const [fx, fz] = [-(bz - az) / long, (bx - ax) / long]
  const k = kitAt(site, (ax + bx) / 2, (az + bz) / 2, fx, fz)
  const [deck, color, trim, half] = [15, '#b9b19f', '#d9d1be', long / 2]
  const under = (x: number) => deck - 1.6 - 9.5 * (x / half) ** 2
  const n = 14
  for (let i = 0; i < n; i++) {
    const [x0, x1] = [-half + (i / n) * long, -half + ((i + 1) / n) * long]
    for (const z of [4.5, -4.5]) {
      const [p, q] = z > 0 ? [x0, x1] : [x1, x0]
      k.quad([p, under(p), z], [q, under(q), z], [q, deck, z], [p, deck, z], color)
    }
    k.quad([x0, under(x0), -4.5], [x1, under(x1), -4.5], [x1, under(x1), 4.5], [x0, under(x0), 4.5], '#8f8878')
  }
  for (const y of [deck, deck - 2.2]) k.box(0, y, 0, long, 0.4, 9.7, trim)
  for (const z of [4.6, -4.6]) k.box(0, deck + 1.1, z, long, 0.2, 0.3, trim)
  for (let x = -half + 1; x < half; x += 2.4) for (const z of [4.6, -4.6]) k.box(x, deck + 0.3, z, 0.24, 0.9, 0.24, trim)
  for (const s of [-1, 1]) k.box(s * (half + 1.5), -5, 0, 4, deck + 6.6, 11, '#c4bca8')
  k.box(4, deck - 2.6, 5, 9, 4.2, 0.3, '#0c5a36')
  sign(site, k, 'CHRONAVEL', 1.2, '#e9d58a', 4, deck - 1.1, 5.2)
}

/** A telescopic crane on wheels with its boom over the corner, ready to lift cars away. */
function crane(site: Site, x: number, z: number, fx: number, fz: number, color: string, reach = 30) {
  const k = kitAt(site, x, z, fx, fz)
  for (const u of [-1.2, 1.2]) for (const w of [-3.6, -2, 2, 3.6]) k.part(u, 0.6, w, Math.PI / 2).round(0, -0.3, 0, [[0.6, 0], [0.6, 0.5]], '#1c1d1f', 8)
  k.box(0, 0.7, 0, 2.6, 1.1, 9.4, color)
  k.box(0, 1.8, -1.6, 2.6, 1.9, 4, color)
  k.box(-0.8, 1.8, 3.6, 1, 1.4, 1.8, '#2b3a44')
  k.beam([0.5, 2.6, -2.4], [0.5, 3 + reach * 0.86, 4 + reach * 0.5], 0.95, color)
  k.beam([0.5, 2.8 + reach * 0.42, 1 + reach * 0.25], [0.5, 3 + reach * 1.1, 4 + reach * 0.66], 0.6, '#d8dadc')
  k.beam([0.5, 3 + reach * 1.1, 4 + reach * 0.66], [0.5, reach * 0.62, 4 + reach * 0.66], 0.08, DARK)
}

/** A big screen on a scaffold tower. */
function screen(site: Site, lap: number, side: -1 | 1, away: number, up = 5): Span {
  const k = facing(site, lap, side, away)
  for (const x of [-3.6, 0, 3.6]) for (const z of [-1.6, -0.3]) k.box(x, 0, z, 0.2, up + 4.6, 0.2, '#9ea4a8')
  for (const x of [-3.6, 0]) for (const y of [0.4, up - 1]) k.beam([x, y, -1.6], [x + 3.6, y + 2, -1.6], 0.12, '#9ea4a8')
  k.box(0, up, -0.7, 8, 4.8, 0.8, '#16181b')
  k.quad([-3.75, up + 0.25, -0.27], [3.75, up + 0.25, -0.27], [3.75, up + 4.55, -0.27], [-3.75, up + 4.55, -0.27], '#ffffff', 'screen', [0, 0, 1, 0, 1, 1, 0, 1])
  // Cars show between its legs.
  const whole = upright(k, 8, up + 4.8, -0.7)
  return { ...whole, low: whole.low + up }
}

/** Rows of white tents on the quay, where guests are looked after. */
function tents(site: Site, places: [x: number, z: number, turn: number, w: number, d: number][]) {
  for (const [x, z, turn, w, d] of places) {
    if (!site.free(x, z)) continue
    const a = THREE.MathUtils.degToRad(turn)
    const k = kitAt(site, x, z, Math.sin(a), Math.cos(a))
    for (const [u, v] of rect(0, 0, w - 0.3, d - 0.3)) k.box(u, 0, v, 0.14, 2.7, 0.14, '#d9dcdd')
    k.box(0, 2.6, 0, w, 0.45, d, WHITE)
    const top: P3 = [0, 5, 0]
    const foot = rect(0, 0, w, d)
    foot.forEach(([u, v], i) => {
      const [s, t] = foot[(i + 1) % 4]
      k.triangle([u, 3.05, v], [s, 3.05, t], top, WHITE)
    })
  }
}

/** A stone railing on turned posts at the edge of the road above the harbour. */
function balustrade(site: Site, from: number, to: number, side: -1 | 1, away: number) {
  const step = 0.09
  for (let lap = from; lap < to; lap += step) {
    const [a, b] = [facing(site, lap, side, away), facing(site, lap + step, side, away)]
    const [p, q] = [a.at([0, 0, 0]), b.at([0, 0, 0])]
    const long = Math.hypot(q[0] - p[0], q[2] - p[2])
    const k = kitAt(site, (p[0] + q[0]) / 2, (p[2] + q[2]) / 2, a.s.fx, a.s.fz, Math.min(p[1], q[1]))
    k.box(0, 0.95, 0, long + 0.1, 0.18, 0.4, '#dcd2bc')
    k.box(0, 0, 0, long + 0.1, 0.2, 0.34, '#d2c7b0')
    k.box(-long / 2, 0, 0, 0.42, 1.25, 0.42, '#dcd2bc')
    // Turned posts, of which only the two broad faces are ever seen.
    for (let i = 1; i < 4; i++) for (const s of [-1, 1]) {
      const u = -long / 2 + (long * i) / 4
      k.quad([u - 0.1 * s, 0.2, 0.08 * s], [u + 0.1 * s, 0.2, 0.08 * s], [u + 0.1 * s, 0.95, 0.08 * s], [u - 0.1 * s, 0.95, 0.08 * s], '#dcd2bc')
    }
  }
}

// Awnings: blue on the flats by the hairpin and on the white house over the harbour, other colours elsewhere.
const AWNINGS: [x: number, z: number, share: number, ...colors: string[]][] = [
  [-80, 54, 0.6, '#56708a', '#6a84a0'], [-385, 402, 0.45, '#3f86b8', '#5a9ac4'], [-462, 434, 0.4, '#e8dcc0', '#3f86b8'], [-792, 616, 0.35, '#e9d9a6', '#d98a52'],
  [-785, 557, 0.3, '#3e6f56', '#e8dcc0'], [-769, 510, 0.35, '#d98a52', '#e8dcc0'], [-780, 786, 0.4, '#c98a4a', '#d9a565'], [-660, 425, 0.4, '#e8dcc0'], [-634, 432, 0.3, '#3e6f56'],
  [-536, 398, 0.3, '#5a9ac4'], [-494, 432, 0.45, '#f0e6cf', '#d9a565'], [-531, 442, 0.4, '#3e6f56'], [-323, 403, 0.3, '#56708a'], [-216, 62, 0.35, '#e8dcc0'], [-784, 664, 0.35, '#b85a3a'],
]

/** A white liner at anchor outside the harbour. */
function liner(site: Site) {
  const k = kitAt(site, 330, 980, 0.5, 0.86, 0.6)
  const hull = [[-14, 105], [14, 105], [14, -70], [0, -118], [-14, -70]] as [number, number][]
  k.prism(hull, -1, 11, WHITE, 'plain', '#cfc7b8')
  k.box(0, 10, 12, 27, 14, 160, '#f7f7f4', 'balcony', WHITE)
  k.box(0, 24, 18, 24, 6, 120, '#f7f7f4', 'balcony', WHITE)
  k.box(0, 30, 48, 9, 9, 16, '#1f3f74')
  k.box(0, 30, -36, 20, 3.4, 14, '#2b3a44')
}

/** The hotel over the tunnel, and the church, as the map has them. */
const HOTEL_PARTS = [[-52, 153], [-59, 132], [-780, 404], [-805, 385]] as const

const HOUSES: [x: number, z: number, dress: (site: Site, b: Block) => void][] = [
  [-170, 215, casino],
  [-212, 146, (site, b) => awnings(site, b, { floors: 1, from: 0.8, storey: 3.6, bay: 4, out: 2.4, colors: ['#f0e6cf'], share: 0.95 }, streetLevel(site.course, b.pts))],
]
function house(site: Site, b: Block) {
  // These are drawn in one piece in `build`.
  if (HOTEL_PARTS.some(([x, z]) => inside(b.pts, x, z))) return true
  if (inside(b.pts, -39, 53)) {
    ribs(site, b)
    return true
  }
  for (const [x, z, dress] of HOUSES) if (inside(b.pts, x, z)) dress(site, b)
  return false
}

function build(site: Site): Span[] {
  const spans: Span[] = []
  square(site)
  island(site)
  hotel(site)
  church(site)
  villas(site)
  for (const [x, z, share, ...colors] of AWNINGS) shades(site, x, z, { share, colors })
  rooftops(site)
  guests(site, { share: 0.34, roofs: 0.8, deep: 4, wide: 70 })
  palace(site)
  rampart(site)
  spans.push(...restaurant(site))
  liner(site)
  balustrade(site, 13.6, 22.8, R, 4.3)
  viaduct(site)
  crane(site, -728, 447, 0.2, 1, '#c8262c', 24)
  crane(site, -640, 895, -0.5, 0.86, '#e2b21c', 22)
  crane(site, -446, 446, 0.2, 1, '#e2b21c', 20)
  stairs(site, 4.07, R, 9.8, 5.6)
  stairs(site, 5.23, R, 9.8, 5.6)
  // The white roof over the stand by the pool.
  spans.push(...canopy(site, slices(site.course, SEATS[SEATS.length - 3]), { front: 13.4, back: 12, color: WHITE, under: '#ded4c4', fascia: '#e9e8e2', every: 2, bulge: 0.9 }))
  spans.push(screen(site, 5.9, R, 14, 4), screen(site, 85.9, R, 17.5, 9), screen(site, 26.7, R, 8, 3.4))
  spans.push(gantry(site, 7.6, { text: TYRES, board: '#f2c200', high: 2.6 }))
  spans.push(gantry(site, 84.9, { text: TYRES, board: '#f2c200', high: 2.4 }))
  spans.push(gantry(site, 90.9, { truss: true, color: '#e8e9e6', board: '#f4f4f0', low: 5.6, high: 3 }))
  spans.push(gantry(site, 70.2, { text: 'TORMELUND', board: '#1d3f86', ink: '#ffffff', high: 2.2, truss: true, color: '#c3c8cb' }))
  spans.push(gantry(site, 78.3, { text: TYRES, board: '#f2c200', high: 2 }))
  // The yellow line along the way out of the pits, arrows on the lanes, and the crossing before the bend.
  roadLine(site, 0.6, 6.7, 2.7, '#d9b21c', 0, 0, 0.16)
  roadLine(site, 7.2, 22.6, 4.3, '#d6d4cc', 0, 0, 0.13)
  for (const lap of [1.6, 3.1, 94.4, 96.2]) for (const off of [-1.7, 1.6]) arrow(site, lap, off, off < 0 ? 0 : 1)
  for (const lap of [9.2, 14.5, 19.6, 60.5, 66.4]) arrow(site, lap, 1.7)
  crossing(site, 69.4)
  restaurantTerrace(site, 88, L, 5.5, 20, '#b3262b')
  // The name of the place on the wall below the terraces, white on red.
  const k = facing(site, 36.9, R, 7.5)
  k.box(0, 0.6, 0, 26, 3, 0.4, '#b01e2c')
  sign(site, k, 'MONACO', 2, '#f6f2ea', 0, 1.1, 0.24)
  tents(site, [[-712, 690, 0, 6, 6], [-706, 680, 0, 6, 6], [-650, 715, 0, 7, 7], [-650, 723, 0, 7, 7], [-585, 942, 15, 6, 6], [-573, 945, 15, 6, 6], [-560, 948, 15, 6, 6], [-548, 951, 15, 6, 6]])
  // Guests on the terraces by the pool and above the first corner.
  onlookers(site, 71.2, 75.9, L, 4, 0.75)
  onlookers(site, 7, 22, L, 3.2, 0.3)
  onlookers(site, 27.4, 33.6, L, 3, 0.45)
  onlookers(site, 34.4, 36.4, R, 3, 0.7)
  // Marshals in orange behind the barriers of the corners.
  for (const [lap, side] of [[4.6, L], [6.9, L], [26.2, L], [31.2, L], [36.6, L], [39.9, L], [60.6, L], [63.6, R], [71.1, R], [76.1, L], [79.6, L], [86.7, L], [90.2, L]] as const) onlookers(site, lap, lap + 0.09, side, 4, 1, 0.5, 11, '#ff8a3a')
  for (let lap = 64.4; lap < 71; lap += 0.75) {
    const p = facing(site, lap, R, 4.4).at([0, 0, 0])
    lamp(site, p[0], p[2])
  }
  return spans
}

const solids = (course: Course): Block[] => [
  block(course, rect(...RASCASSE).map(([x, z]) => new THREE.Vector2(x, z)), 8),
  // The steps and the paving before the church, where no tree stands.
  block(course, [[-786, 420], [-768, 408], [-745, 446], [-760, 458]].map(([x, z]) => new THREE.Vector2(x, z)), 0.3),
  block(course, rect(-838, 1088, 100, 50).map(([x, z]) => new THREE.Vector2(x, z)), 24),
  // Nothing hides the front of the palace, or the cliff under it.
  block(course, rect(-805, 1034, 230, 50).map(([x, z]) => new THREE.Vector2(x, z)), 0.3),
  ...[[-728, 447], [-640, 895], [-446, 446]].map(([x, z]) => block(course, rect(x, z, 5, 9).map(([u, v]) => new THREE.Vector2(u, v)), 6)),
]

/** The flat-crowned pines of the harbour. To become a kind of their own as soon as env-trees.ts has one. */
const UMBRELLA: Species = 'umbrella'

/** Makes a bush of a tree. */
const sunk = ([x, z, size, kind]: Planted): Planted => [x, z, size, kind, undefined, 2]

function trees(course: Course): Planted[] {
  const bed = islandRing(course)
  // What grows on the mound in the island. `stem` is how much of the trunk is in the soil, as a share of the height of the tree.
  const spot = rungs(course)
  const grown = (f: number, s: number, size: number, kind: Species, stem: number): Planted => {
    const p = spot(f, s)
    return [p.x, p.z, size, kind, undefined, course.survey(p.x, p.z).y - p.y + stem * TREE[kind].tall * size]
  }
  const blooms = ['#ff5c7a', '#ffa9c6', '#ffffff', '#ff6a4c', '#c8d86a']
  const palms = [
    // Flowers behind the rim, in patches of one colour.
    ...Array.from({ length: 40 }, (_, i): Planted => {
      const [x, z, size, kind, , low] = grown(0.03 + (Math.floor(i / 2) / 20) * 0.8, i % 2 ? 0.17 : 0.83, 0.13 + (i % 3) * 0.015, 'broadleaf', 0.42)
      return [x, z, size, kind, blooms[Math.floor(i / 4) % blooms.length], low]
    }),
    grown(0.5, 0.46, 0.5, 'palm', 0.05), grown(0.8, 0.58, 0.42, 'palm', 0.05),
    // Bushes close together over all of it, with fans of short palms between them.
    ...[0.05, 0.13, 0.21, 0.29, 0.37, 0.45, 0.53, 0.61, 0.69, 0.77, 0.83].flatMap((f, i) => (i < 3 ? [0.36, 0.64] : [0.28, 0.5, 0.72]).map((s, k) => grown(f + (k % 2) * 0.04, s, 0.25 + ((i * 5 + k * 3) % 5) * 0.024, (i + k) % 4 === 3 ? 'palm' : 'broadleaf', (i + k) % 4 === 3 ? 0.62 : 0.36))),
  ]
  return [
    ...palms,
    // Stone pines along the boulevard, above the pits, and on the quay behind the barrier.
    ...row(course, 91.5, 100, L, 5.4, 9, UMBRELLA, 0.62), ...row(course, 0.2, 5.4, L, 5, 9, UMBRELLA, 0.62), ...row(course, 0.4, 4.2, R, 9, 9, UMBRELLA, 0.6),
    ...row(course, 64.6, 69.6, R, 6.6, 9, UMBRELLA, 0.62), ...row(course, 71.6, 75.6, R, 21, 9, UMBRELLA, 0.66),
    // The big one that hangs over the bend.
    [-676, 463, 0.95, UMBRELLA] as Planted,
    ...lined(8, 0.62, 'pine', -742, 470, -716, 500, -724, 520),
    // Palms round the square, in the gardens and along the sea.
    ...lined(8, 0.6, 'palm', -262, 176, -240, 152, -196, 116), ...lined(9, 0.62, 'palm', -258, 210, -218, 214), ...lined(12, 0.64, 'palm', -276, 126, -330, 112, -396, 88), ...lined(12, 0.64, 'palm', -284, 146, -336, 134, -392, 112),
    ...row(course, 57, 61, L, 5, 11, 'palm', 0.6), ...row(course, 23.4, 24.8, R, 5, 9, 'palm', 0.6),
    // Bushes up the bank between the two arms of the hairpin.
    ...lined(4, 0.42, 'broadleaf', -113, 78, -116, 64, -119, 50, -117, 40).map(sunk), ...lined(4.5, 0.42, 'broadleaf', -108, 74, -112, 60, -113, 46).map(sunk),
    // The gardens above the hotel and down the bends, thick and dark.
    ...grove(-345, 100, 90, 80, 34, ['broadleaf', 'pine', 'palm'], 0.6, 0.2),
    ...grove(-120, 126, 34, 44, 26, ['broadleaf', 'pine', 'broadleaf'], 0.5), ...grove(-168, 86, 30, 44, 20, ['broadleaf', 'pine', 'palm'], 0.5, 0.7), ...grove(-60, 84, 16, 60, 22, ['broadleaf', 'pine', 'palm'], 0.5),
    // At the foot of the cliff under the palace. The map has the trees on the slope of the rock.
    ...grove(-850, 1000, 150, 12, 8, ['pine', 'broadleaf'], 0.42),
    // Where the ravine of the first corner climbs behind the church.
    ...grove(-818, 356, 60, 30, 16, ['broadleaf', 'pine'], 0.6), ...grove(-828, 402, 24, 40, 10, ['pine', 'broadleaf'], 0.6),
    // Beds on the terraces below the casino, and what grows over their walls.
    ...lined(5, 0.42, 'broadleaf', -268, 377, -243, 364, -224, 351, -205, 333, -192, 314, -181, 292).map(sunk),
    ...lined(9, 0.5, UMBRELLA, -270, 384, -244, 373, -224, 361, -206, 344),
    ...lined(11, 0.55, 'palm', -262, 368, -238, 354, -216, 336, -200, 314, -190, 290, -184, 262),
    ...grove(-292, 338, 66, 34, 22, ['broadleaf', UMBRELLA, 'palm'], 0.5, -0.2),
    // The gardens before the casino, thick with trees on both sides of the paths.
    ...grove(-318, 92, 110, 44, 34, ['broadleaf', 'palm', 'pine', 'broadleaf'], 0.56, -0.25), ...grove(-318, 156, 90, 26, 18, ['broadleaf', 'palm', 'pine'], 0.56, -0.2), ...grove(-292, 78, 40, 50, 14, ['pine', 'broadleaf'], 0.6),
    // Green between the houses up the hill, and woods where the last of them stand.
    ...grove(-420, 200, 460, 180, 150, ['broadleaf', 'pine', 'broadleaf'], 0.62, -0.1), ...grove(-420, -20, 640, 200, 220, ['broadleaf', 'pine', 'pine'], 0.66),
    ...grove(-560, -290, 1000, 300, 330, ['pine', 'broadleaf', 'pine'], 0.72), ...grove(-600, -580, 1100, 280, 260, ['pine', 'broadleaf'], 0.8), ...grove(-1080, 60, 260, 600, 150, ['pine', 'broadleaf'], 0.72),
    ...grove(-500, 330, 420, 110, 48, ['broadleaf', 'pine', 'broadleaf'], 0.55, -0.1), ...grove(-880, 560, 160, 420, 38, ['broadleaf', 'pine'], 0.55), ...grove(-330, 20, 220, 130, 34, ['broadleaf', 'pine', 'palm'], 0.55),
  ].filter(([x, z]) => course.survey(x, z).away > 8.5 || inside(bed, x, z))
}

/** The low white building between the pits and the straight: garages below, and above them a long floor with an open terrace on both sides, dressed for guests. */
function pits({ layout, shell, glass, rail, sweep }: PitTools) {
  const { front, back, from, to } = layout
  const [white, grey, red] = ['#eceae4', '#b9bcbd', '#c5202b']
  const eave = front - 1.5
  const top = FLOOR + 3.5
  const step = 5
  // The rooms in the middle, which leave a terrace on either side.
  const [near, far] = [front + 3.4, back - 3.6]
  sweep(shell, layout, from, to, [
    [[eave, FLOOR - 0.02], [front, FLOOR - 0.02], grey], [[eave, FLOOR + 0.45], [eave, FLOOR], white], [[eave + 0.2, FLOOR + 0.45], [eave, FLOOR + 0.45], grey],
    [[near, FLOOR], [eave + 0.2, FLOOR], '#c8b795'], [[back, FLOOR], [far, FLOOR], '#c8b795'],
    // The roof reaches out on both sides over the lane and the straight.
    [[back + 1, top], [eave - 0.9, top], '#d9d8d2'], [[eave - 0.9, top + 0.1], [eave - 0.9, top - 0.45], white],
    [[eave - 0.9, top - 0.45], [back + 1, top - 0.45], '#a9abab'], [[back + 1, top - 0.45], [back + 1, top + 0.1], white],
    [[back, -1.5], [back, FLOOR + 0.45], white], [[back, FLOOR + 0.45], [back - 0.2, FLOOR + 0.45], grey],
  ], step)
  sweep(glass, layout, from, to, [[[near, top - 0.4], [near, FLOOR], '#2b3a44'], [[far, FLOOR], [far, top - 0.4], '#2b3a44']], step)
  sweep(rail, layout, from, to, [[[eave + 0.05, FLOOR + 1.12], [eave + 0.05, FLOOR + 0.45], '#c6d2d8'], [[back - 0.05, FLOOR + 0.45], [back - 0.05, FLOOR + 1.12], '#c6d2d8']], step)
  const spot = (u: number, out: number, up: number) => frameAt(layout, u, out, up)
  const next = random(29)
  const bays = Math.max(12, Math.round((to - from) / 5.6))
  const bay = (to - from) / bays
  for (let i = 0; i <= bays; i++) {
    const u = from + i * bay
    shell.in(spot(u, eave - 0.2, 0)).box([0, (FLOOR + top) / 2, 0], [0.22, top - FLOOR, 0.22], white)
    shell.in(spot(u, back + 0.05, 0)).box([0, top / 2, 0], [0.26, top, 0.2], '#dad9d3')
    if (i === bays) break
    // Along both edges of the roof a chequer in red and white, as long as half a bay.
    for (const [out, turn] of [[eave - 0.92, 1], [back + 1.02, -1]] as const) {
      shell.in(spot(u + bay / 2, out, top)).patch(turn > 0 ? [[-bay / 4, -0.42, 0], [-bay / 4, 0.08, 0], [bay / 4, 0.08, 0], [bay / 4, -0.42, 0]] : [[-bay / 4, -0.42, 0], [bay / 4, -0.42, 0], [bay / 4, 0.08, 0], [-bay / 4, 0.08, 0]], red)
    }
    // On the wall to the straight banners hang between the pillars, over grey doors.
    shell.in(spot(u + bay / 2, back + 0.04, 0))
    const wide = bay / 2 - 0.55
    const cloth = ['#c5202b', '#f6f4ee', '#1d3f86', '#f6f4ee'][i % 4]
    shell.patch([[-wide, 2.95, 0], [wide, 2.95, 0], [wide, FLOOR + 0.2, 0], [-wide, FLOOR + 0.2, 0]], cloth)
    shell.patch([[-wide, 3.3, 0.02], [wide, 3.3, 0.02], [wide, 3.55, 0.02], [-wide, 3.55, 0.02]], cloth === '#f6f4ee' ? '#c5202b' : '#f6f4ee')
    if (i % 2) shell.patch([[-1.5, -0.5, 0], [1.5, -0.5, 0], [1.5, 2.5, 0], [-1.5, 2.5, 0]], '#8d9498')
    // Hedges in boxes behind the rail, white tables, and blinds let down a little way in some of the bays.
    const box = i % 3 === 1
    if (box) {
      shell.in(spot(u + bay / 2, back - 0.45, FLOOR)).box([0, 0.5, 0], [2.6, 0.75, 0.45], '#f1eee6').box([0, 1.05, 0], [2.5, 0.42, 0.5], '#4b7034')
    }
    for (const out of [front + 1.4, back - 2.2]) if ((i + (out > front + 2 ? 1 : 0)) % 2) {
      shell.in(spot(u + bay * 0.4, out, FLOOR)).box([0, 0.74, 0], [1, 0.06, 1], '#fbfaf6').box([0, 0.36, 0], [0.1, 0.7, 0.1], '#8e9499')
    }
    if (i % 4 < 2) shell.in(spot(u + bay / 2, back + 0.75, top - 0.45)).patch([[-bay / 2 + 0.2, -0.75, 0], [bay / 2 - 0.2, -0.75, 0], [bay / 2 - 0.2, 0, -0.3], [-bay / 2 + 0.2, 0, -0.3]], i % 4 ? '#f4efe2' : red)
    if (i % 4 === 2) {
      const pole = shell.in(spot(u, back - 1, top))
      pole.box([0, 1.9, 0], [0.09, 3.8, 0.09], '#e9e9e6')
      pole.patch([[0.05, 3.15, 0], [1.7, 3.05, 0.25], [1.7, 3.6, 0.25], [0.05, 3.7, 0]], '#f4f4f0').patch([[1.7, 3.05, 0.24], [0.05, 3.15, -0.01], [0.05, 3.7, -0.01], [1.7, 3.6, 0.24]], '#f4f4f0')
      pole.patch([[0.05, 3.7, 0], [1.7, 3.6, 0.25], [1.7, 4.15, 0.25], [0.05, 4.25, 0]], '#ce1126').patch([[1.7, 3.6, 0.24], [0.05, 3.7, -0.01], [0.05, 4.25, -0.01], [1.7, 4.15, 0.24]], '#ce1126')
    }
  }
  for (const u of [from, to]) shell.in(spot(u, (near + far) / 2, 0)).box([0, top / 2 - 0.8, 0], [0.3, top + 1.5, far - near], white).box([0, FLOOR / 2 - 0.8, 0], [0.32, FLOOR + 1.6, back - front], white)
  // Guests in twos and threes at both rails and at the tables, of few faces since there are so many.
  const clothes = ['#f2f2ee', '#2a3f66', '#c43a3a', '#d9c48a', '#3c4046', '#7fa7c4', '#e8e4da']
  const [legs, body, head] = [figure(0.13, 0.17, 0.02, 0.84), figure(0.19, 0.24, 0.82, 1.44), figure(0.1, 0.1, 1.46, 1.74)]
  for (const [edge, inwards] of [[eave + 0.5, 1], [back - 0.5, -1]] as const) for (let u = from + 1.2; u < to - 1.2; u += 0.95 + next() * 0.5) {
    if (next() < 0.16) u += 1.2 + next() * 2.4
    const m = spot(Math.min(u, to - 1), edge + inwards * (next() < 0.68 ? 0 : 0.8 + next() * 1.7), FLOOR + 0.02).multiply(new THREE.Matrix4().makeRotationY(next() * 1.6 - 0.8))
    shell.in(m).add(legs, ['#2c3440', '#d8d0bf', '#4a5568'][Math.floor(next() * 3)]).add(body, clothes[Math.floor(next() * clothes.length)]).add(head, next() < 0.4 ? '#8a5a40' : '#c99a7c')
  }
  // Race control: two more floors, with a dark band of glass round each.
  const [a, b] = [from + 1, from + 21]
  for (const [i, y] of [top, top + 3.5].entries()) {
    sweep(shell, layout, a, b, [
      [[front + 0.2, y + 0.9], [front + 0.2, y], white], [[front + 0.2, y + 3.5], [front + 0.2, y + 2.9], white], [[back - 0.2, y], [back - 0.2, y + 0.9], white], [[back - 0.2, y + 2.9], [back - 0.2, y + 3.5], white],
      ...(i ? [[[back + 0.6, y + 3.6], [front - 0.6, y + 3.6], '#d9d8d2'], [[front - 0.6, y + 3.6], [front - 0.6, y + 3.3], red], [[back + 0.6, y + 3.3], [back + 0.6, y + 3.6], red]] as [[number, number], [number, number], string][] : []),
    ], step)
    sweep(glass, layout, a, b, [[[front + 0.24, y + 2.9], [front + 0.24, y + 0.9], '#22303a'], [[back - 0.24, y + 0.9], [back - 0.24, y + 2.9], '#22303a']], step)
    for (const u of [a, b]) shell.in(spot(u, (front + back) / 2, y)).box([0, 1.75, 0], [0.3, 3.5, back - front - 0.4], white)
  }
  // Machines and aerials on the roof.
  for (let u = b + 8; u < to - 4; u += 17) shell.in(spot(u, (front + back) / 2, top)).box([0, 0.7, 0], [3, 1.4, 1.8], '#c4c7c8')
  shell.in(spot(a + 6, (front + back) / 2, top + 7)).box([0, 3, 0], [0.16, 6, 0.16], '#8e9499')
  shell.in(new THREE.Matrix4())
}

/** Dark boards from the last corner to the first, blue round the harbour, red on the square, and steel rails in between. */
/** No barrier round the island, whose rim is one. */
const wall = (lap: number, side: -1 | 1) => (side < 0 && lap > 35.75 && lap < 38.85 ? NaN : undefined)

function board(lap: number) {
  if (lap > 90 || lap < 6.4) return 1
  if (lap > 58 && lap < 72) return 4
  if (lap > 23.6 && lap < 28.6) return 3
  if (lap > 35.6 && lap < 38.4) return 0
  if (lap > 76 && lap < 81) return 3
  return Math.floor(lap / 1.3) % 3 ? null : undefined
}

/** A post of four sides with a lid, wider at the top: a part of somebody a street away. */
function figure(low: number, high: number, from: number, to: number) {
  const corner = (r: number, y: number, k: number) => [r * (k % 4 === 1 || k % 4 === 2 ? 1 : -1), y, r * (k % 4 < 2 ? 0.62 : -0.62)]
  const four = (a: number[], b: number[], c: number[], d: number[]) => [a, b, c, a, c, d].flat()
  const sides = [0, 1, 2, 3].flatMap((k) => four(corner(low, from, k), corner(low, from, k + 1), corner(high, to, k + 1), corner(high, to, k)))
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([...sides, ...four(corner(high, to, 0), corner(high, to, 1), corner(high, to, 2), corner(high, to, 3))], 3))
  g.computeVertexNormals()
  return g
}

export const MONTE_CARLO: Own = { paint: PAINT, stands, solids, house, build, trees, board, steel: true, pits, wall, dunes: heights }
