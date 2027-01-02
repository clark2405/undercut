import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import { addRow } from '../crowd'
import { CROWD, type Layer } from '../env-textures'
import { type Kit, type P3, rect } from '../landmark-kit'
import { inside } from '../mesh'
import { FLOOR, frameAt, type PitTools } from '../pit-building'
import { random } from '../textures'
import { dashes } from './fixtures'
import { type Bank, scaffoldStand, slicesOf } from './montreal-stands'
import { COPSES, LINES, PAINT } from './montreal-land'
import type { Grandstand, Own, Planted, Site } from './own'
import { at, band, block, flags, front, groundName, kitAt, L, type Pair, planting, R, upright, write } from './parts'
import { crossing, facing, hall, people, solid, suite } from './pieces'
import { chequers } from './temporary'

/**
 * The Circuit Gilles Villeneuve on Île Notre-Dame, between the river and the rowing basin. Places were measured
 * on a satellite picture of race week laid over the map, looks were taken from photos of 2018 to 2026.
 */

const [GREEN, GOLD, MAROON, RED, WHITE] = ['#0f4a34', '#d9b43c', '#6f1f3c', '#c5342c', '#e4e6e6']

/* ---------- Ground ---------- */

const TARMAC = [
  band(L, [15.4, 5, 6], [16.2, 5, 11], [16.9, 5, 13], [17.5, 5, 8], [18, 5, 6]),
  band(L, [27.4, 5, 6], [28, 5, 14], [28.6, 5, 16], [29.2, 5, 6]),
  band(R, [87.6, 5, 6], [88.4, 5, 8], [89.2, 5, 6]),
]

/** Where strips of green and yellow are painted beside the road. */
const KERBS = [[L, 8.3, 10.4], [R, 5.2, 6.1], [L, 56.9, 59.6], [R, 63.2, 65.4], [L, 91, 92.4]] as const

/* ---------- Walls ---------- */

/** Metres from the middle of the road to the wall on the left, where it does not stand close by. */
const OUTSIDE = [[6.9, 24], [7.2, 27], [7.6, 28], [8, 25], [8.5, 19], [9, 14], [9.6, 10], [10.2, 7]] as const
function wall(lap: number, side: -1 | 1) {
  // No wall stands inside the second corner, nor in the grass of the hairpin, where one runs down the middle.
  if (side > 0) return (lap > 6.4 && lap < 8.9) || (lap > 57.9 && lap < 64.4) ? NaN : undefined
  if ((lap > 59.9 && lap < 62.6) || (lap > 45 && lap < 47.9)) return NaN
  for (let i = 1; i < OUTSIDE.length; i++) {
    const [[a, u], [b, v]] = [OUTSIDE[i - 1], OUTSIDE[i]]
    if (lap >= a && lap <= b) return u + ((v - u) * (lap - a)) / (b - a)
  }
  return undefined
}

/** Walls that run straight where the road turns away, with the track on their right. Each has its boards, or tyres. */
const STRAIGHT: { line: Pair[]; ad: number | 'tyres' }[] = [
  { line: [[-91, -1634], [-100, -1664], [-105, -1700], [-108, -1744]], ad: 0 },
  { line: [[-108, -1746], [-64, -1752]], ad: 'tyres' },
  { line: [[-63, -1752], [-53, -1718], [-45, -1686], [-41, -1656]], ad: 0 },
  { line: [[-200, -1030], [-193, -1064], [-184, -1118]], ad: 3 },
  { line: [[-183, -1120], [-150, -1126], [-112, -1127]], ad: 'tyres' },
]
/** The low wall down the middle of the grass before the hairpin, from the red mast. */
const MIDDLE: Pair[] = [[-60, -1622], [-54, -1586], [-45, -1551]]

function straightWalls(site: Site) {
  const post = '#8d9296'
  for (const { line, ad } of STRAIGHT) for (let i = 1; i < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i - 1], line[i]]
    const long = Math.hypot(bx - ax, bz - az)
    const k = kitAt(site, (ax + bx) / 2, (az + bz) / 2, -(bz - az) / long, (bx - ax) / long)
    k.box(0, -0.6, -0.3, long + 0.3, 1.7, 0.4, '#c9cac8')
    if (ad === 'tyres') {
      const n = Math.round(long / 2.4)
      for (let j = 0; j < n; j++) k.box(((j + 0.5) / n - 0.5) * long, 0, 0.6, long / n, 1.15, 1.3, j % 2 ? '#ece9e2' : RED)
    } else k.board(0, 0.08, 0.05, long, 1, ad)
    const posts = Math.max(1, Math.round(long / 4))
    for (let j = 0; j <= posts; j++) k.box((j / posts - 0.5) * long, 1, -0.4, 0.09, 2.9, 0.09, post)
    for (const y of [1.6, 2.3, 3, 3.85]) k.beam([-long / 2, y, -0.4], [long / 2, y, -0.4], 0.05, post)
  }
  for (let i = 1; i < MIDDLE.length; i++) {
    const [[ax, az], [bx, bz]] = [MIDDLE[i - 1], MIDDLE[i]]
    const long = Math.hypot(bx - ax, bz - az)
    kitAt(site, (ax + bx) / 2, (az + bz) / 2, (bz - az) / long, -(bx - ax) / long).box(0, -0.5, 0, long + 0.2, 1.5, 0.4, '#eceae6')
  }
}

/* ---------- Stands ---------- */

const BUCKET = ['#8f969c', '#8a9197', '#969da2'] as const
const REDS = ['#a63a3a', '#b9bdc0', '#b2b7bb'] as const

/** All of them open, of bare aluminium on scaffolding, as on the satellite picture. */
const BANKS: Bank[] = [
  // Round the outside of the second corner, one slope of forty rows from end to end.
  { line: [[303, 232], [345, 247], [386, 260], [411, 249], [427, 211], [441, 166]], deep: 37, rise: 19, lift: 3.4, flags: true },
  // Along the straight: the big one opposite the pits comes up to the wall.
  { line: [[298, -202], [316.5, -104]], deep: 19, rise: 10.5, seats: BUCKET, lift: 2.2 },
  { line: [[279, -276], [297.5, -203]], deep: 10, rise: 5.5, seats: BUCKET, lift: 1.8 },
  { line: [[314, -90], [318, 44]], deep: 11, rise: 5.5 },
  { line: [[317, 74], [317, 103]], deep: 11, rise: 6 },
  { line: [[316, 127], [312, 160]], deep: 9, rise: 5 },
  // Round the hairpin and along the road to it.
  { line: [[-23, -1610], [-45, -1705]], deep: 26, rise: 13, seats: REDS, flags: true },
  { line: [[-101, -1672], [-94, -1640], [-84.5, -1593]], deep: 12, rise: 7, flags: true },
  { line: [[-58, -1758], [-106, -1753.5]], deep: 32, rise: 14 },
  // The one on the point of land between the two roads, which widens towards its back.
  { line: [[-41, -1482], [-11, -1487]], back: [[-38, -1440], [4, -1448]], deep: 42, rise: 18, lift: 1.4 },
  { line: [[49, -1401], [11, -1503]], deep: 21, rise: 11 },
  { line: [[10, -1436], [29, -1389]], deep: 17, rise: 8 },
  // Behind the field of tarmac at the ninth corner.
  { line: [[-112, -1131], [-158, -1129]], deep: 32, rise: 13 },
  { line: [[-166, -1036], [-134, -1044]], deep: 7, rise: 3.2, lift: 1 },
  // At the last chicane.
  { line: [[246, -562], [217, -527]], deep: 8, rise: 4.4 },
  { line: [[240, -454], [244, -430]], deep: 9, rise: 4.6 },
  { line: [[273, -553], [263, -616]], deep: 5.5, rise: 3 },
]

const stands = (course: Course): Grandstand[] => BANKS.map((bank, i) => scaffoldStand(course, bank, 5 + i * 3))

/** Towers of scaffold at the ends of the biggest stands, with flights of stairs that turn at every landing. */
function stairs(site: Site) {
  for (const bank of BANKS) if (bank.deep > 20) {
    const { rise, lift = 1.8 } = bank
    const run = slicesOf(bank)
    for (const i of [0, run.length - 1]) {
      const [{ near, far }, other] = [run[i], run[i ? i - 1 : 1].near]
      const long = near.distanceTo(other)
      const [ox, oz] = [(near.x - other.x) / long, (near.y - other.y) / long]
      // Two thirds of the way up, where the walkway behind the lower rows ends.
      const foot = near.clone().lerp(far, 0.7)
      const [x, z] = [foot.x + ox * 2.1, foot.y + oz * 2.1]
      if (!site.free(x, z) || site.course.survey(x, z).away < 18) continue
      const k = kitAt(site, x, z, ox, oz)
      const top = lift + rise * 0.7
      const floors = Math.max(2, Math.round(top / 2.5))
      const step = top / floors
      for (const u of [-3.4, 0, 3.4]) for (const v of [-1.6, 1.6]) k.box(u, -1, v, 0.1, top + 2.2, 0.1, '#aeb4b8')
      for (let j = 0; j < floors; j++) {
        const [y, s, v] = [j * step, j % 2 ? -1 : 1, j % 2 ? 0.8 : -0.8]
        k.beam([-2.3 * s, y, v], [2.3 * s, y + step, v], 0.16, '#8f969c')
        for (let t = 0; t < 8; t++) k.box(-2.3 * s + ((t + 0.5) / 8) * 4.6 * s, y + ((t + 0.5) / 8) * step, v, 0.5, 0.06, 1.3, '#9aa0a4')
        k.beam([-2.3 * s, y + 1, v * 2], [2.3 * s, y + step + 1, v * 2], 0.06, '#dfe1e0')
        k.box(2.85 * s, y + step - 0.08, 0, 1.1, 0.08, 3.2, '#9aa0a4')
        k.beam([3.4 * s, y + step + 1, -1.6], [3.4 * s, y + step + 1, 1.6], 0.06, '#dfe1e0')
        k.beam([-3.4 * s, y, 1.6], [0, y + step, 1.6], 0.06, '#aeb4b8')
      }
    }
  }
}

/* ---------- The pits ---------- */

/** The pit building of 2019: two floors of open terraces over the garages, under one wide white roof on leaning columns with timber below it. */
function pits({ layout, shell, glass, rail, sweep, guests }: PitTools) {
  const { front: face, back, from, to } = layout
  const [white, pane, grey, dark] = ['#e9ebea', '#2f383e', '#b3b5b3', '#2b2d31']
  const spot = (u: number, out: number, up: number) => frameAt(layout, u, out, up)
  const tall = 4.5
  const top = FLOOR + tall * 2
  const edge = face - 1.6
  const room = edge + 4.6
  const p = (u: number, out: number, up: number): P3 => {
    const q = layout.at(u, out)
    return [q.x, q.y + up, q.z]
  }
  for (const [i, y] of [FLOOR, FLOOR + tall].entries()) {
    sweep(shell, layout, from, to, [
      [[edge, y - 0.4], [face + 1, y - 0.4], '#9da0a0'],
      [[edge, y + 0.5], [edge, y - 0.4], i ? dark : '#e0a81c'],
      [[room, y + 0.5], [edge, y + 0.5], '#a5a29b'],
      [[room, y + tall - 0.4], [room, y + 3.7], white],
    ], 9)
    sweep(glass, layout, from, to, [[[room, y + 3.7], [room, y + 0.5], pane]], 9)
    sweep(rail, layout, from, to, [[[edge + 0.1, y + 1.6], [edge + 0.1, y + 0.5], '#a9c4c6']], 9)
    // White piers between tall windows and doors.
    for (let u = from + 0.7; u < to; u += 3.1) shell.in(spot(u, room - 0.1, y + 0.5)).box([0, 1.6, 0], [u % 9.3 < 3.1 ? 1.7 : 1.1, 3.2, 0.3], white)
    // Tables along the rail, with guests at them.
    for (let u = from + 3; u < to - 3; u += 4.4) shell.in(spot(u, edge + 2.2, y + 0.5)).box([0, 0.72, 0], [1.5, 0.08, 0.8], '#d4d6d5').box([0, 0.36, 0], [0.2, 0.72, 0.2], '#8d9092')
    for (let u = from + 2, k = 0; u < to - 12; u += 11, k++) for (const [out, full] of [[edge + 0.7, 0.55], [edge + 3, 0.4]] as const) people({ seats: guests } as Site, p(u, out, y + 0.55), p(u + 10, out, y + 0.55), 7 + k * 5 + i * 31 + Math.round(out), undefined, full)
  }
  // The roof, its deep white edge, and the timber under it.
  const eave = edge - 3.6
  sweep(shell, layout, from - 5, to + 7, [
    [[eave, top + 0.5], [eave, top - 1.1], '#dfe2e2'],
    [[eave, top - 1.1], [room, top - 0.5], '#a5794f'],
    [[room, top - 0.5], [back + 0.6, top - 0.5], grey],
    [[back + 0.8, top + 0.5], [eave, top + 0.5], WHITE],
    [[back + 0.8, top - 0.6], [back + 0.8, top + 0.5], '#dfe2e2'],
  ], 9)
  for (let u = from - 2; u < to + 4; u += 4.2) for (const s of [-1, 1]) {
    const [a, b] = [p(u - s * 2.1, eave + 0.3, top - 1.2), p(u + s * 2.1, room, top - 0.75)]
    shell.in(new THREE.Matrix4()).bar(a, b, 0.16, '#8f6238', 4)
  }
  // Columns that lean two and two.
  for (let u = from + 4; u < to; u += 15.5) for (const s of [-1, 1]) shell.in(new THREE.Matrix4()).bar(p(u + s * 0.4, edge + 0.5, FLOOR + 0.4), p(u + s * 2.5, edge - 0.6, top - 1), 0.22, '#dfe2e1', 7)
  // Frames and boxes on the roof.
  for (let u = from + 8; u < to - 10; u += 18) {
    shell.in(spot(u, (room + back) / 2 + 1, top + 0.5)).box([0, 0.6, 0], [5.5, 1.2, 3], '#c9cccb')
    for (const s of [-1, 1]) shell.in(new THREE.Matrix4()).bar(p(u + 9 - s * 8, room + 1, top + 0.75), p(u + 9 + s * 8, back - 2, top + 0.75), 0.14, '#cfd2d1', 4)
  }
  // Screens with lamps over them, on the edge of the roof.
  for (const f of [0.2, 0.55, 0.9]) shell.in(spot(from + (to - from) * f, eave - 0.3, top)).box([0, 1.4, 0], [5, 4.4, 0.5], '#17191c').box([0, 1.4, -0.28], [4.5, 3.8, 0.04], '#4a5c74').box([0, 4.6, 0], [5.6, 0.2, 0.2], '#9ea4a8').box([-1.5, 5, 0], [0.9, 0.7, 0.5], '#26282b').box([1.5, 5, 0], [0.9, 0.7, 0.5], '#26282b')
  // White ends with a strip of glass, and a back of panels and windows.
  shell.in(new THREE.Matrix4())
  glass.in(new THREE.Matrix4())
  for (const [u, s] of [[from, -1], [to, 1]] as const) for (const [low, high, out, color] of [[-1.5, FLOOR, face + 1, '#dcdedd'], [FLOOR, top - 0.5, room, white]] as const) {
    const four: [P3, P3, P3, P3] = [p(u, out, low), p(u, back, low), p(u, back, high), p(u, out, high)]
    for (const side of [four, [...four].reverse()]) shell.patch(side as typeof four, color)
    if (low > 0) for (const y of [low + 1, low + 1 + tall]) {
      const window: [P3, P3, P3, P3] = [p(u + s * 0.08, out + 1, y), p(u + s * 0.08, back - 1.4, y), p(u + s * 0.08, back - 1.4, y + 2.4), p(u + s * 0.08, out + 1, y + 2.4)]
      for (const side of [window, [...window].reverse()]) glass.patch(side as typeof four, '#4d6d7c')
    }
  }
  sweep(shell, layout, from, to, [[[back, -1.5], [back, top - 0.5], '#dcdedd']], 9)
  sweep(glass, layout, from + 2, to - 2, [[[back + 0.06, FLOOR + 1], [back + 0.06, FLOOR + 3.6], '#4d6d7c'], [[back + 0.06, FLOOR + tall + 1], [back + 0.06, FLOOR + tall + 3.6], '#4d6d7c']], 9)
}

/* ---------- Landmarks ---------- */

/** The Biosphere: the steel frame of a ball 76 metres across, which one sees through, with white floors inside. */
function biosphere(site: Site): Span[] {
  const [x, z, r, low] = [-377, -1652, 38, 24]
  const k = kitAt(site, x, z)
  const [n, rows] = [34, 17]
  const p = (a: number, b: number): P3 => {
    const u = -0.68 + (b / rows) * (Math.PI / 2 + 0.68)
    const t = ((a + (b % 2) / 2) / n) * Math.PI * 2
    return [Math.cos(t) * Math.cos(u) * r, low + Math.sin(u) * r, Math.sin(t) * Math.cos(u) * r]
  }
  // Bars of two sides each: nobody gets near enough to see that they have no thickness.
  const bar = (a: P3, b: P3, wide: number, color: string) => {
    const [mx, mz] = [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2]
    const way = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const side = new THREE.Vector3(mx, (a[1] + b[1]) / 2 - low, mz).cross(way).setLength(wide / 2)
    const q = (o: P3, s: number): P3 => [o[0] + side.x * s, o[1] + side.y * s, o[2] + side.z * s]
    k.quad(q(a, -1), q(a, 1), q(b, 1), q(b, -1), color)
  }
  for (let b = 0; b < rows; b++) for (let a = 0; a < n; a++) {
    const color = (a + b) % 3 ? '#b9c0c3' : '#cdd3d5'
    if (b % 3 === 0 || b < rows - 3) bar(p(a, b), p(a + 1, b), 0.5, color)
    bar(p(a, b), p(b % 2 ? a : a - 1, b + 1), 0.45, color)
    bar(p(a, b), p(b % 2 ? a + 1 : a, b + 1), 0.45, color)
  }
  for (const [y, w, d] of [[6, 36, 30], [14, 30, 26], [22, 26, 18], [30, 16, 14]] as const) k.box(2, y, 0, w, 1.2, d, '#dfe2e0')
  k.box(-4, 0, 2, 15, 31, 13, '#8fa0a8', 'glass')
  k.cylinder(12, 0, -6, 3.4, 27, '#d9dbd8')
  return [upright(k, 76, 62)]
}

/** A wall of gold glass between a low and a high edge, both given as x and z, with its white frames. */
function pane(k: Kit, [ax, az]: Pair, [bx, bz]: Pair, [cx, cz]: Pair, [dx, dz]: Pair, low: number, high: number) {
  const [cols, rows] = [18, 10]
  const p = (u: number, v: number, out = 0): P3 => {
    const [x0, z0] = [ax + (bx - ax) * u, az + (bz - az) * u]
    const [x1, z1] = [dx + (cx - dx) * u, dz + (cz - dz) * u]
    const [nx, nz] = [(bz - az) / Math.hypot(bx - ax, bz - az), -(bx - ax) / Math.hypot(bx - ax, bz - az)]
    return [x0 + (x1 - x0) * v + nx * out, low + (high - low) * v, z0 + (z1 - z0) * v + nz * out]
  }
  const tints = ['#8f6a3e', '#9c7546', '#85603a', '#a8804e']
  for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) k.quad(p(i / 6, j / 5), p((i + 1) / 6, j / 5), p((i + 1) / 6, (j + 1) / 5), p(i / 6, (j + 1) / 5), tints[(i * 5 + j * 3 + ((i * j) % 3)) % 4])
  for (let i = 0; i <= cols; i++) k.quad(p((i - 0.035) / cols, 0, 0.06), p((i + 0.035) / cols, 0, 0.06), p((i + 0.035) / cols, 1, 0.06), p((i - 0.035) / cols, 1, 0.06), '#c9bfa9')
  for (let j = 1; j < rows; j++) k.quad(p(0, (j - 0.03) / rows, 0.05), p(1, (j - 0.03) / rows, 0.05), p(1, (j + 0.03) / rows, 0.05), p(0, (j + 0.03) / rows, 0.05), '#4f3d28')
}

/** The two pavilions of 1967 by the lake that are the casino now: a box of gold glass on a narrow foot, and a white drum of leaning fins. */
function casino(site: Site): Span[] {
  const water = site.level(68, -560)
  const white = '#e2e4e3'
  {
    const k = kitAt(site, 68, -600, 0, 1, site.bright, water)
    k.box(0, -3, 0, 54, 4.2, 54, '#b4b0a8', 'concrete')
    k.box(0, 1, 0, 34, 7.2, 34, '#3a474e', 'glass')
    for (const [x, z, w, d] of [[0, 17.5, 14, 2], [0, -17.5, 14, 2], [17.5, 0, 2, 14], [-17.5, 0, 2, 14]] as const) {
      k.box(x, 1, z, w, 3.4, d, '#c2bfb8', 'concrete')
      k.box(x, 4.4, z, w + 1, 3.4, d + 1, '#4d6878', 'glass')
    }
    const [a, b, low, high] = [24.4, 22, 8.2, 28.4]
    k.box(0, low - 0.8, 0, a * 2 + 0.6, 0.9, a * 2 + 0.6, white)
    // The corners are white and narrow towards the top.
    const [e, f] = [a - 2.6, b - 0.5]
    for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const) {
      k.quad([sx * e, low, sz * a], [sx * a, low, sz * a], [sx * b, high, sz * b], [sx * f, high, sz * b], white)
      k.quad([sx * a, low, sz * e], [sx * a, low, sz * a], [sx * b, high, sz * b], [sx * b, high, sz * f], white)
    }
    pane(k, [e, a], [-e, a], [-f, b], [f, b], low, high)
    pane(k, [-e, -a], [e, -a], [f, -b], [-f, -b], low, high)
    pane(k, [a, -e], [a, e], [b, f], [b, -f], low, high)
    pane(k, [-a, e], [-a, -e], [-b, -f], [-b, f], low, high)
    k.box(0, high, 0, b * 2 + 0.6, 0.5, b * 2 + 0.6, WHITE)
    k.box(0, high, 0, 31, 4.6, 31, '#d5d8d7')
    for (let i = -2; i <= 2; i++) for (const [x, z, w, d] of [[i * 5.8, 15.6, 4.8, 0.1], [i * 5.8, -15.6, 4.8, 0.1], [15.6, i * 5.8, 0.1, 4.8], [-15.6, i * 5.8, 0.1, 4.8]] as const) k.box(x, high + 1.4, z, w, 2, d, '#8b9193')
    // The glazed bridge to the other one.
    k.box(0, 6.4, -36, 7, 4, 26, '#c9d2d4', 'glass')
    k.box(0, 10.4, -36, 7.8, 0.5, 26, WHITE)
  }
  const k = kitAt(site, 90, -706, 0, 1, site.bright, site.level(60, -744))
  // Walls of glass that lean out, behind white fins, then floors that step back.
  k.round(0, 0, 0, [[24, -5], [24, 7]], '#c9ccca', 28)
  k.round(0, 7, 0, [[23.4, 0], [25.4, 5], [29, 11], [31, 16]], '#6c7a81', 36, 'bands')
  k.round(0, 23, 0, [[33, 0], [33, 1.4], [27, 1.5]], white, 36)
  k.round(0, 24.5, 0, [[27, 0], [27.4, 5]], '#77868d', 36, 'bands')
  k.round(0, 29.5, 0, [[28.6, 0], [28.6, 1.1], [23, 1.2]], white, 36)
  k.round(0, 30.6, 0, [[23, 0], [23, 4.4]], '#8b979c', 30, 'bands')
  k.round(0, 35, 0, [[24, 0], [24, 1], [0.5, 1.4]], white, 30)
  const fins = 60
  for (let i = 0; i < fins; i++) {
    const t = (i / fins) * Math.PI * 2
    const q = (r: number, y: number, turn = 0): P3 => [Math.cos(t + turn) * r, y, Math.sin(t + turn) * r]
    k.path([q(24.6, 6.4), q(27, 12), q(31, 18.4), q(34.6, 24.6)], 0.62, white)
    if (i % 2) k.beam(q(28, 24.4), q(28.8, 30.6), 0.4, white)
  }
  // Taller fins stand up at the east end, and thin poles round the roof.
  for (let i = 0; i < 9; i++) {
    const t = -0.55 + i * 0.13
    k.beam([Math.cos(t) * 33.4, 24, Math.sin(t) * 33.4], [Math.cos(t) * 32, 37 - Math.abs(i - 4) * 0.9, Math.sin(t) * 32], 0.8, white)
  }
  for (let i = 0; i < 16; i++) k.box(Math.cos(i / 2.55) * 23, 36, Math.sin(i / 2.55) * 23, 0.18, 4.5, 0.18, white)
  k.cylinder(4, 36, 2, 9, 3, '#dfe1e0', 18)
  // White blocks with the stairs and lifts at the west end, and the thin mast.
  k.box(-32, 0, 6, 13, 33, 14, white)
  k.box(-24, 0, 14, 9, 27, 10, '#d6d9d8')
  k.box(-40, 0, 12, 9, 22, 12, '#dcdedd')
  k.box(-33, 33, 8, 6, 5, 6, white)
  k.round(-38, 0, -26, [[2.4, 0], [1.2, 30], [0.25, 58]], '#d9dcdb', 8)
  for (const [x, z, h] of [[-37.6, 3, 15], [-37.6, 9, 20]] as const) k.box(x - 1, 8, z, 0.3, h, 1.6, '#55656d', 'glass')
  // Low wings by the water: terraces on the left, two floors of glass under a tilted roof on the right.
  k.box(-4, -2, 36, 46, 10, 12, white)
  k.box(-4, 3.4, 42.1, 42, 2.8, 0.3, '#56696f', 'glass')
  k.box(-4, 8, 36, 48, 0.5, 14, '#cfd1cf')
  k.quad([14, 8, 42.4], [17, 8, 42.4], [6, 1, 45.4], [3, 1, 45.4], '#c6c9c7')
  k.box(36, -2, 38, 32, 11, 13, '#6f8b97', 'glass')
  for (const y of [1.2, 5]) k.box(36, y, 38, 32.6, 1, 13.6, white)
  k.prism([[18, 29], [56, 29], [56, 47], [18, 47]], 9.4, 0.6, WHITE)
  // The deck over the water, with small white sails along it, and a hedge of white shapes on the bank.
  k.box(84, -2.4, 46, 66, 2.9, 4, '#c9c9c4')
  for (let i = 0; i < 7; i++) {
    const [x, h] = [60 + i * 8, 7.5 - (i % 3) * 1.4]
    k.triangle([x, 0.5, 42], [x + 4.4, 0.5, 43], [x + 3.6, h + 0.5, 42.4], '#e9ebea')
    k.triangle([x + 4.4, 0.5, 43], [x, 0.5, 42], [x + 3.6, h + 0.5, 42.4], '#e9ebea')
  }
  for (let i = 0; i < 22; i++) k.triangle([42 + i * 3.4, 0, 8 - i * 0.5], [45 + i * 3.4, 0, 8 - i * 0.5], [43.6 + i * 3.4, 4.2, 8 - i * 0.5], '#e4e6e5')
  const [p, q] = [k.at([-40, 0, 0]), k.at([34, 0, 0])]
  return [{ a: new THREE.Vector2(p[0], p[2]), b: new THREE.Vector2(q[0], q[2]), wide: 64, low: p[1], high: p[1] + 40 }, { a: new THREE.Vector2(44, -600), b: new THREE.Vector2(92, -600), wide: 48, low: water, high: water + 33 }]
}

/** The old pavilion of Canada: low white rooms under roofs that sweep up to a blunt peak. */
function pavilion(site: Site) {
  const k = kitAt(site, -174, -499, 0, 1)
  k.box(0, -1, 0, 68, 5.6, 76, '#cfd0cc', 'office')
  const n = 12
  const p = (i: number, j: number): P3 => {
    const [x, z] = [(i / n - 0.5) * 76, (j / n - 0.5) * 82]
    const far = Math.hypot(x + 6, z + 4)
    return [x, 5.2 + 13 * Math.exp(-far / 13), z]
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) k.quad(p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j), (i + j) % 2 ? WHITE : '#dfe2e1')
  for (const [x, z, w, d] of [[0, 41, 76, 0.4], [0, -41, 76, 0.4], [38, 0, 0.4, 82], [-38, 0, 0.4, 82]] as const) k.box(x, 4.3, z, w, 1, d, '#d4d7d6')
  k.prism(rect(-6, -4, 15, 9), 5, 15, '#e0e2e1', 'plain', WHITE, rect(-6, -4, 10, 5))
  return upright(k, 76, 20)
}

/** Towers of the city across the river: how far west and south of the pits, how tall, how wide and deep, and their colour. */
const CITY: readonly (readonly [west: number, south: number, tall: number, wide: number, deep: number, color: number, cap?: number])[] = [
  [-3650, -150, 188, 62, 58, 0, 8], [-3420, 190, 205, 46, 46, 1, 16], [-3730, 320, 199, 40, 36, 2, 30], [-3080, -60, 190, 46, 44, 3], [-3830, 10, 187, 34, 34, 4, 10],
  [-3160, -110, 200, 30, 30, 2], [-3740, 380, 184, 30, 32, 5], [-3600, 500, 167, 34, 34, 2], [-3680, 540, 175, 32, 32, 0], [-3540, 440, 168, 30, 30, 5], [-3060, 50, 200, 56, 34, 2, 6],
  [-3560, -390, 193, 34, 34, 2], [-3400, -780, 200, 34, 30, 5], [-3450, -820, 188, 32, 30, 2], [-3240, -840, 152, 52, 42, 3], [-3180, -760, 130, 48, 40, 1], [-3730, -400, 146, 42, 40, 5, 14],
  [-3900, -300, 158, 44, 40, 2, 12], [-3110, -950, 110, 60, 34, 3], [-2230, -1900, 96, 42, 30, 1], [-3560, 280, 139, 48, 30, 4], [-3840, 180, 153, 38, 34, 0], [-4000, -60, 128, 44, 36, 1],
  [-4060, 190, 134, 40, 34, 4], [-3980, -520, 122, 44, 34, 5], [-4080, 420, 120, 40, 36, 1], [-3260, 330, 128, 40, 34, 2], [-3000, 420, 90, 52, 36, 4], [-2860, 250, 74, 60, 34, 1],
  [-2930, 560, 88, 36, 34, 5], [-2740, 740, 72, 44, 30, 4], [-3200, 700, 118, 34, 32, 2], [-3330, 820, 124, 32, 30, 0], [-3060, 900, 92, 36, 30, 5], [-2820, -230, 66, 64, 40, 1], [-2700, -420, 46, 70, 40, 4],
  [-2620, -700, 58, 60, 34, 1], [-2780, -980, 72, 48, 36, 4], [-2940, -1180, 84, 44, 34, 1], [-3000, -1420, 104, 40, 32, 3], [-2680, -1350, 62, 56, 36, 4], [-2500, -1500, 54, 60, 30, 1], [-2380, 330, 42, 80, 36, 4],
  [-2440, 60, 38, 90, 34, 1], [-2560, 520, 52, 60, 34, 5], [-4150, -800, 104, 42, 36, 1], [-3600, -1000, 98, 50, 36, 4], [-3350, -1250, 86, 46, 34, 5],
]
const GLASS = ['#1b2530', '#39424a', '#16202a', '#10151a', '#4d4a45', '#1e3042']

function city(site: Site) {
  const next = random(91)
  const tower = (x: number, z: number) => kitAt(site, x + 333, z - 84, Math.cos(0.5), -Math.sin(0.5), site.bright, 2)
  const skin = (color: number): Layer => (color === 1 || color === 4 ? 'grid' : color === 3 ? 'bands' : 'glass')
  CITY.forEach(([x, z, tall, wide, deep, color, cap = 0], i) => {
    const k = tower(x, z)
    const [layer, hue] = [skin(color), GLASS[color]]
    const shape = i % 5
    if (shape === 1) {
      // Set back twice on its way up.
      k.box(0, -8, 0, wide, tall * 0.62 + 8, deep, hue, layer)
      k.box(wide * 0.06, tall * 0.62, 0, wide * 0.78, tall * 0.24, deep * 0.82, hue, layer)
      k.box(wide * 0.1, tall * 0.86, 0, wide * 0.5, tall * 0.14, deep * 0.6, hue, layer)
    } else if (shape === 3) {
      // Cut off at a slant.
      k.box(0, -8, 0, wide, tall * 0.88 + 8, deep, hue, layer)
      k.prism(rect(0, 0, wide, deep), tall * 0.88, tall * 0.12, hue, layer, undefined, rect(-wide * 0.3, 0, wide * 0.4, deep))
    } else {
      k.box(0, -8, 0, wide, tall + 8, deep, hue, layer)
      if (cap || shape === 2) k.box((next() - 0.5) * wide * 0.3, tall, 0, wide * 0.5, cap || 7, deep * 0.5, '#5a636b')
    }
    if (shape === 4) k.box(0, tall, 0, 1.8, 26, 1.8, '#8b9297')
    // A lower block at its foot, as streets have.
    if (next() < 0.6) k.box((next() - 0.5) * 70, -8, 40 + next() * 20, 50 + next() * 40, 30 + next() * 30, 32, GLASS[1 + Math.floor(next() * 4)], 'grid')
  })
  // The streets between them, tower by tower up to half as high, and the old town along the water.
  for (let i = 0; i < 74; i++) {
    const [x, z, color] = [-2760 - next() * 1300, -1250 + next() * 2050, Math.floor(next() * 6)]
    tower(x, z).box(0, -8, 0, 30 + next() * 30, 50 + next() * 84 * (1 - Math.abs(z + 200) / 1900), 26 + next() * 20, GLASS[color], skin(color))
  }
  for (let i = 0; i < 26; i++) tower(-2560 - next() * 130, -1500 + i * 88).box(0, -8, 0, 40 + next() * 34, 24 + next() * 22, 30, ['#6b635a', '#565b60', '#7a7166', '#494f56'][i % 4], 'grid')
  // The wooded mountain behind it, with a lower one to the south.
  const rise = (v: number) => 205 * Math.exp(-(((v + 620) / 900) ** 2)) + 150 * Math.exp(-(((v - 1150) / 620) ** 2)) + 9 * Math.sin(v / 90) + 6 * Math.sin(v / 37)
  const hill = kitAt(site, -4560, -84, 1, 0, site.bright, 0)
  const q = (i: number, j: number): P3 => [-(-3000 + i * 130), [-10, 0.55, 0.86, 1, 0.7][j] * (j ? rise(-3000 + i * 130) : 1), 520 - j * 260]
  for (let i = 0; i < 46; i++) for (let j = 0; j < 4; j++) hill.quad(q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j), ['#3f5a34', '#47633a', '#3a5430'][(i * 7 + j * 5) % 3], 'gravel')
  // The leaning tower of the Olympic stadium, further off than one can draw and so smaller and nearer.
  const k = kitAt(site, -1560, -4700, 0.3, 0.95, site.bright, 4)
  k.dome(0, 6, 40, 92, 20, '#dfe1df', 20, 'plain', 0.7)
  k.round(0, 0, 40, [[86, 0], [96, 8], [88, 14]], '#cfd1ce', 24, 'plain', 0.7)
  k.path([[0, 0, -60], [0, 62, -48], [0, 112, -22]], 15, '#b7bcbc')
  k.box(0, 104, -24, 30, 12, 20, '#a4abad')
}

/* ---------- What stands by the road ---------- */

/** Names over the road: lap, name, colours. */
const BRIDGES = [[10.55, 'QUILLMOOR', MAROON, [7, 5]], [50.75, 'PELLUNE', '#c9481f', [7, 8]], [55.3, 'CHRONAVEL', GREEN, [7, 9]], [84.95, 'CHRONAVEL', '#dfe2e1', [6, 6]]] as const

function gantry(site: Site, lap: number, name: string, color: string, ink = '#ffffff') {
  const p = at(site.course, lap, 0)
  const e = site.course.edges((((lap / 100) % 1) + 1) % 1)
  const k = kitAt(site, p.x, p.z, -p.dx, -p.dz, site.bright, p.y)
  const [a, b] = [-e.left - 3, e.right + 3]
  for (const x of [a, b]) k.box(x, 0, 0, 0.5, 7.6, 0.5, '#d2d5d6')
  for (const y of [6.1, 7.5]) for (const z of [-0.5, 0.5]) k.beam([a, y, z], [b, y, z], 0.16, '#d2d5d6')
  k.box((a + b) / 2, 6.1, 0, b - a - 2, 1.5, 0.5, color)
  for (const s of [-1, 1]) write(site, name, 0.95, ink, (u, v) => k.at([(a + b) / 2 + u * s, 6.4 + v, s * 0.3]))
  const [q, r] = [k.at([a, 0, 0]), k.at([b, 0, 0])]
  return { a: new THREE.Vector2(q[0], q[2]), b: new THREE.Vector2(r[0], r[2]), wide: 1.4, low: p.y + 6, high: p.y + 7.8 }
}

/** The big screen on a red mast inside the hairpin, with lamps above it. */
function mast(site: Site) {
  const k = facing(site, -62, -1628, -66, -1700)
  k.box(0, 0, 0, 1.5, 6, 1.5, '#b3262c')
  for (const s of [1, -1]) {
    const q = s > 0 ? k : k.part(0, 0, 0, Math.PI)
    q.box(0, 6, 0.9, 9.4, 6.4, 0.5, '#15171a')
    q.quad([-4.4, 6.5, 1.2], [4.4, 6.5, 1.2], [4.4, 11.9, 1.2], [-4.4, 11.9, 1.2], '#ffffff', 'screen', [0, 0, 1, 0, 1, 1, 0, 1])
  }
  for (const x of [-3.6, 3.6]) k.box(x, 12.4, 0, 0.3, 3.2, 0.3, '#2b2e32')
  for (const x of [-3.6, -1.2, 1.2, 3.6]) k.box(x, 15, 0.2, 1.6, 1, 0.9, '#2b2e32')
  k.beam([-4.4, 14.6, 0], [4.4, 14.6, 0], 0.3, '#2b2e32')
  k.box(0, 0, 0, 7, 0.9, 5, '#d8d9d6')
  return upright(k, 9.6, 16)
}

/** The plain white wall at the way out of the last chicane, where champions have ended their race, with its greeting in black. */
function champions(site: Site) {
  const { course } = site
  const [from, to, high] = [90.35, 92.1, 1.85]
  const n = 18
  const q = (lap: number, off: number, up: number): P3 => {
    const e = course.edges(lap / 100)
    const p = course.at(lap / 100, e.right + off)
    return [p.x, p.y + up, p.z]
  }
  const paint = (hex: string) => new THREE.Color(hex).multiplyScalar(site.bright)
  const quad = (a: P3, b: P3, c: P3, d: P3, color: string) => {
    site.out.kind = 0
    site.out.quad(a, b, c, d, paint(color))
  }
  const spot = (f: number) => from + (to - from) * f
  for (let i = 0; i < n; i++) {
    const [a, b] = [spot(i / n), spot((i + 1) / n)]
    quad(q(b, 1.45, -0.2), q(a, 1.45, -0.2), q(a, 1.45, high), q(b, 1.45, high), '#f0efeb')
    quad(q(b, 1.45, high), q(a, 1.45, high), q(a, 2.1, high), q(b, 2.1, high), '#dfdeda')
    quad(q(a, 2.1, -0.2), q(b, 2.1, -0.2), q(b, 2.1, high), q(a, 2.1, high), '#cfceca')
  }
  // Letters lean forward, as written with a brush. Read from the road they run with the cars, on their right.
  const long = ((to - from) / 100) * course.length
  for (const [mid, text, tall] of [[0.3, 'BIENVENUE AU QUÉBEC', 1.5], [0.8, 'BIENVENUE AU QUÉBEC', 1.5]] as const) write(site, text, tall, '#1b1b1d', (u, v) => q(spot(mid - (u + v * 0.3) / long), 1.38, 0.16 + v))
}

/** White tents in rows behind the pits' way out, where smaller series have their garages, and by the stands. */
const TENTS: readonly (readonly [x: number, z: number, turn: number, w: number, d: number, tall: number])[] = [
  [6, -1696, 75, 20, 8, 3.4], [12, -1672, 75, 20, 8, 3.4], [20, -1624, 75, 30, 6, 3.2], [-92, -1502, 0, 8, 8, 3], [-90, -1514, 0, 8, 8, 3], [34, -1561, 10, 12, 6, 3], [251, -240, 75, 22, 14, 4], [247, -134, 75, 32, 18, 5],
  [470, 158, -12, 30, 12, 4], [-90, -541, 0, 30, 16, 6], [-42, -1102, 72, 40, 11, 5],
]

/** Whether people can stand at a place: nothing else is there, and a barrier is between them and the road. */
function behind({ course, shielded, free }: Site, x: number, z: number) {
  if (!free(x, z)) return false
  if (shielded) return shielded(x, z) > 2.8
  const { away, progress } = course.survey(x, z)
  const { left, right } = course.edges(progress)
  return away > Math.max(left, right) + 5
}

/** People on their feet all over a piece of ground, who look more or less the same way. */
function gather(site: Site, area: readonly number[], count: number, [tx, tz]: Pair, seed: number) {
  const next = random(seed)
  const pts = Array.from({ length: area.length / 2 }, (_, i) => new THREE.Vector2(area[i * 2], area[i * 2 + 1]))
  const box = new THREE.Box2().setFromPoints(pts)
  const taken: Pair[] = []
  // The ground is even enough to ask for its height, and whether one may stand there, every few metres.
  const known = <T,>(cell: number, ask: (x: number, z: number) => T) => {
    const all = new Map<number, T>()
    return (x: number, z: number) => {
      const [i, j] = [Math.round(x / cell), Math.round(z / cell)]
      const key = i * 4096 + j
      let v = all.get(key)
      if (v === undefined) all.set(key, (v = ask(i * cell, j * cell)))
      return v
    }
  }
  const [open, level] = [known(2, (x, z) => behind(site, x, z)), known(6, site.level)]
  for (let i = 0; i < count * 4 && taken.length < count; i++) {
    const [x, z] = [box.min.x + (box.max.x - box.min.x) * next(), box.min.y + (box.max.y - box.min.y) * next()]
    const half = (1 + Math.floor(next() * 3)) / 4
    if (!inside(pts, x, z) || taken.some(([u, v]) => Math.hypot(u - x, v - z) < 0.75) || !open(x, z)) continue
    const turn = Math.atan2(tz - z, tx - x) + (next() - 0.5) * 1.3
    const [fx, fz] = [Math.cos(turn), Math.sin(turn)]
    const [a, b]: Pair[] = [[x - fz * half, z + fx * half], [x + fz * half, z - fx * half]]
    taken.push([x, z])
    const y = level(x, z)
    const back = (p: Pair): P3 => [p[0] - fx * 0.45, y + CROWD.tall, p[1] - fz * 0.45]
    addRow(site.seats, [a[0], y, a[1]], [b[0], y, b[1]], back(b), back(a), 0, half * 2, Math.floor(next() * 4096))
  }
}

/** People shoulder to shoulder in one line behind the other across a deck, looking north, with a little room here and there. */
function pack(site: Site, area: readonly number[], seed: number) {
  const next = random(seed)
  const n = area.length / 2
  const zs = area.filter((_, i) => i % 2)
  for (let z = Math.min(...zs) + 0.5; z < Math.max(...zs); z += 0.62) {
    const cuts = Array.from({ length: n }, (_, i) => {
      const [x0, z0, x1, z1] = [area[i * 2], area[i * 2 + 1], area[((i + 1) % n) * 2], area[((i + 1) % n) * 2 + 1]]
      return z0 > z === z1 > z ? NaN : x0 + ((x1 - x0) * (z - z0)) / (z1 - z0)
    }).filter((x) => !Number.isNaN(x)).sort((a, b) => a - b)
    for (let x = cuts[0] + 0.3, long = 0; x + 1 < cuts[1]; x += long + 0.15 + next() * 0.3) {
      long = Math.min(2.5 + next() * 3, cuts[1] - x - 0.2)
      const [a, b, off] = [x, x + long, (next() - 0.5) * 0.4]
      if (long < 0.8 || ![a, b].every((u) => behind(site, u, z + off))) continue
      const y = site.level((a + b) / 2, z)
      // They lean the way they look, so that the stand behind them sees heads and shoulders and not the floor.
      addRow(site.seats, [b, y, z + off], [a, y, z + off], [a, y + CROWD.tall, z + off - 0.6], [b, y + CROWD.tall, z + off - 0.6], 0, long, Math.floor(next() * 4096), { full: 0.97 })
    }
  }
}

function stuff(site: Site): Span[] {
  const spans: Span[] = []
  const turned = (x: number, z: number, turn: number) => kitAt(site, x, z, Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180))
  for (const [x, z, turn, w, d, tall] of TENTS) if (site.free(x, z)) hall(turned(x, z, turn), w, d, tall, d * 0.16, '#e2e4e3', WHITE)
  // One long hall for the smaller series, in bays.
  const [ax, az, bx, bz] = [375, -78, 418, 146]
  const long = Math.hypot(bx - ax, bz - az)
  const row = kitAt(site, (ax + bx) / 2, (az + bz) / 2, (az - bz) / long, (bx - ax) / long)
  row.box(0, -1, 0, long, 5.6, 20, '#d9dbda')
  for (const s of [-1, 1]) {
    row.quad([-long / 2, 4.5, s * 10.5], [long / 2, 4.5, s * 10.5], [long / 2, 8, 0], [-long / 2, 8, 0], s > 0 ? WHITE : '#dfe2e2')
    row.triangle([(s * long) / 2, 4.5, -10.5], [(s * long) / 2, 4.5, 10.5], [(s * long) / 2, 8, 0], '#d9dbda')
  }
  for (let i = 0; i <= 22; i++) for (const s of [-1, 1]) row.box((i / 22 - 0.5) * long, 0, s * 10.1, 0.25, 4.6, 0.1, '#b9bdbd')
  for (let i = 0; i < 22; i++) row.box(((i + 0.5) / 22 - 0.5) * long, 0, 10.05, 5.4, 3.4, 0.1, i % 3 ? '#8f979b' : '#3f464b')
  // The white screen by the basin, and a smaller one on the outside of the way out of the second corner.
  const wide = facing(site, 54, -1558, 0, -1470)
  for (const x of [-9, 0, 9]) wide.box(x, 0, -1, 1, 15, 1, '#9ea4a8', 'truss')
  wide.box(0, 4, 0, 25, 15, 1, '#dfe2e2')
  spans.push(upright(wide, 26, 20))
  for (const [x, z, tx, tz] of [[338, 236, 372, 262], [-20, -1052, -140, -1140], [262, -470, 240, -540]] as const) {
    const k = facing(site, x, z, tx, tz)
    k.box(0, 0, -0.4, 0.6, 5, 0.6, '#8f959a')
    k.box(0, 4, 0, 6.6, 4.2, 0.5, '#1a1c1f')
    k.quad([-3, 4.3, 0.3], [3, 4.3, 0.3], [3, 7.9, 0.3], [-3, 7.9, 0.3], '#ffffff', 'screen', [0, 0, 1, 0, 1, 1, 0, 1])
    spans.push(upright(k, 7, 8.4))
  }
  // Red containers and lorries inside the last corner and behind the pits.
  for (let i = 0; i < 9; i++) if (site.free(262 + i * 0.5, -492 + i * 5)) turned(262 + i * 0.6, -492 + i * 5, 58).box(0, 0, 0, 12, 2.7, 2.5, i % 3 ? '#a5452f' : '#b4523a')
  for (let i = 0; i < 11; i++) if (site.free(358 + i * 2.6, -62 + i * 13)) turned(358 + i * 2.6, -62 + i * 13, 30).box(0, 0.5, 0, 9, 3, 2.5, ['#d9702a', '#3e7a52', '#dfe1df', '#c9502e'][i % 4])
  // The deck in front of the stand between the two roads is full from fence to fence. Elsewhere people stand where they
  // like, alone or a few together: along the fences before the hairpin, and below the stands of the second corner.
  pack(site, [-43, -1484, -11, -1489, -26, -1521, -42, -1521], 3)
  gather(site, [-78, -1517, -69, -1517, -66, -1492, -75, -1492], 70, [-50, -1580], 15)
  gather(site, [-71, -1190, -64, -1190, -48, -1290, -55, -1292], 50, [-100, -1240], 21)
  gather(site, [60, -1390, 76, -1394, 98, -1310, 82, -1304], 80, [40, -1400], 41)
  gather(site, [421, 178, 432, 182, 422, 212, 406, 238, 402, 232, 413, 206], 70, [380, 200], 27)
  gather(site, [332, 235, 378, 250, 384, 256, 334, 241], 60, [360, 215], 33)
  // A white platform for guests, and what the marshals keep ready at the tip of the land.
  suite(site, kitAt(site, -76, -1530, 0.99, -0.12), 20, 9, { floors: 2, storey: 3.2 }, 5)
  for (const [x, z, w, tall, d, color] of [[-37, -1529, 2.2, 2.3, 4.6, '#3f9a4a'], [-32.5, -1527, 2, 1.6, 4.4, '#e6e7e6'], [-41, -1531, 2, 1.5, 4.2, '#d8dadb']] as const) {
    const k = kitAt(site, x, z, 0.3, 1)
    k.box(0, 0.35, 0, w, tall * 0.5, d, color)
    k.box(0, tall * 0.5 + 0.35, -0.3, w * 0.9, tall * 0.5, d * 0.5, '#2a2f33', 'plain', color)
  }
  return spans
}

/** Cranes of concrete by the channel that carry a footbridge on cables. */
function footbridge(site: Site) {
  const k = kitAt(site, -520, -1250, 0.9, 0.3)
  for (const s of [-1, 1]) {
    k.prism(rect(s * 9, 0, 7, 6), 0, 26, '#c6c0b4', 'concrete', undefined, rect(s * 7, 0, 3, 4))
    for (const t of [14, 30, 46]) k.beam([s * 7, 25, 0], [s * 7, 7, t], 0.25, '#b9bcba')
  }
  k.box(0, 22, 0, 40, 2, 4, '#c6c0b4')
}

function build(site: Site): Span[] {
  const spans = [...biosphere(site), ...casino(site), pavilion(site), mast(site), ...stuff(site)]
  for (const [lap, text, color, out] of BRIDGES) spans.push(...crossing(site, lap, { text, color, ink: color === '#dfe2e1' ? '#15573d' : '#f2f0ea', out, low: 5.9, tall: lap < 20 ? 4 : 3.1, roof: lap < 20 ? MAROON : WHITE }))
  spans.push(gantry(site, 92.7, 'MERIDAXA', '#b8262f'), gantry(site, 99.55, 'MERIDAXA', '#b8262f'))
  city(site)
  footbridge(site)
  straightWalls(site)
  champions(site)
  stairs(site)
  chequers(site)
  // Since 2026 the way along the front of the stands of the second corner is painted light blue.
  if (site.course.replay.meta.date >= '2026') site.marks?.push({ color: '#6fc3d4', wide: 5, path: [430, 176, 422, 200, 414, 228, 402, 253, 390, 257.5, 366, 250, 346, 243] })
  groundName(site, 'KYRVANTA', 355, 190, 5, 265, '#eceae6', 0.9)
  groundName(site, 'KYRVANTA', -118, -408, 5, 290, '#eceae6', 0.9)
  groundName(site, 'KYRVANTA', -128, -420, 5, 290, '#eceae6', 0.9)
  groundName(site, 'CHRONAVEL', -66, -1657, 3, 180, GOLD, 0.6, 1.1)
  // Green and yellow behind the kerbs on the way out of the corners.
  for (const [side, from, to] of KERBS) dashes(site, side, from, to, 0.5, 1.25, ['#dfc03a', '#3f9a63', '#dfc03a', '#e9e7df'])
  flags(site, BANKS.filter((b) => b.flags).flatMap(({ line, deep }) => front(line, deep - 0.6, R, 24).map((s): Pair => [s.far.x, s.far.y])), 15, 4.5, ['#c5342c', '#f0efea', '#c5342c'])
  return spans
}

/* ---------- Trees ---------- */

const LEAVES = ['#eefbc0', '#e2f5b8', '#f6ffcc', '#d8efb0'] as const
/** Laps where the road runs between two walls of leaves, which reach down to the fence there. */
const LEAFY = [[20, 26.5], [48, 54.5]] as const
/** Every third tree also has a bush at its foot, which closes the belts below their crowns. */
const trees = (course: Course): Planted[] => planting(course, LINES, COPSES, 71, 9)
  .flatMap(([x, z, size, kind], i): Planted[] => {
    const tint = LEAVES[i % 4]
    const lap = course.survey(x, z).progress * 100
    if (LEAFY.some(([from, to]) => lap > from && lap < to)) {
      // Between this one and the next, and a little nearer to the road, where the light falls on it.
      const p = course.at(lap / 100)
      const far = Math.hypot(p.x - x, p.z - z) || 1
      return [[x, z, size, kind, '#fbffdc'], [x + p.dx * 3.6 + ((p.x - x) / far) * 1.4, z + p.dz * 3.6 + ((p.z - z) / far) * 1.4, size * 0.8, 'broadleaf', '#fbffdc', 3.2]]
    }
    return i % 3 ? [[x, z, size, kind, tint]] : [[x, z, size, kind, tint], [x + 2.6, z + 5.2, size * 0.8, 'broadleaf', tint, 3.4]]
  })
  // A hedge below the tall trees on the shaded side of the third to sixth corner.
  .concat(Array.from({ length: 62 }, (_, i): Planted => {
    const p = at(course, 20 + i * 0.105, 13.5 + ((i * 7) % 5) * 0.7)
    return [p.x, p.z, 0.4 + ((i * 3) % 4) * 0.05, 'broadleaf', '#fbffdc', 1.2]
  }))
  .filter(([x, z, , , , sunk]) => {
    const { away, progress } = course.survey(x, z)
    const { left, right } = course.edges(progress)
    // Low ones may stand nearer than those whose crowns reach out.
    return away > (sunk === 3.2 || sunk === 1.2 ? Math.max(left, right) + 6.3 : 12.5)
  })

/* ---------- The circuit ---------- */

const middle = (b: Block) => b.box.getCenter(new THREE.Vector2())
/** Buildings on the map whose place something of its own takes: the stands at the hairpin, the casino and the pavilion. */
const TAKEN: readonly Pair[] = [[-16, -1650], [-10, -1687], [96, -660], [59, -732], [-177, -499]]

export const MONTREAL: Own = {
  bridged: BRIDGES.map(([lap]) => lap),
  tarmac: TARMAC,
  paint: PAINT,
  bare: [...KERBS.map(([side, from, to]) => band(side, [from, 5, 7.2], [to, 5, 7.2])), band(R, [5.4, 5, 14], [6.4, 5, 30], [7.2, 20, 34], [8.4, 5, 30], [9, 5, 9])],
  stands,
  house: (_, b) => {
    const { x, y } = middle(b)
    return TAKEN.some(([u, v]) => Math.hypot(x - u, y - v) < 26)
  },
  solids: (course) => [solid(course, 68, -600, 0, 1, 50, 50, 34), solid(course, 90, -706, 0, 1, 72, 72, 42), solid(course, -377, -1652, 0, 1, 60, 60, 62), solid(course, -174, -499, 0, 1, 74, 80, 20), block(course, [[-64, -1631], [-58, -1631], [-58, -1624], [-64, -1624]].map(([x, z]) => new THREE.Vector2(x, z)), 16)],
  build,
  trees,
  // From the second corner one looks over the river to the city, with hardly a tree in between.
  uncleared: (x, z) => !(x > 110 && x < 350 && z > 110 && z < 290),
  wall,
  board(lap, side) {
    if (side < 0 && lap > 6.9 && lap < 8.9) return 'tyres'
    if (side < 0 && lap > 16 && lap < 17.8) return 'tyres'
    if (side > 0 && lap > 89.9 && lap < 92.3) return null
    if (lap > 56.5 && lap < 65) return 0
    if (lap < 7) return side < 0 ? 3 : 7
    if (lap < 13) return 12
    if (lap > 92.3) return 3
    return undefined
  },
  cover: [RED, '#e9e7e0'],
  concrete: '#c6c7c5',
  pits,
}
