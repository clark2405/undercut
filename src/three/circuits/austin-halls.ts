import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import type { P3 } from '../landmark-kit'
import { FLOOR, frameAt, type PitTools } from '../pit-building'
import type { Site } from './own'
import { kitAt, marquee, plot, write } from './parts'
import { pitHouse, sheet, solid } from './pieces'

/** What Austin has built: the tower with the open-air stage below it, the pits and the halls beside them. */

const [WHITE, RED, SAND, STEEL] = ['#e4e6e6', '#c5202c', '#cfc2a4', '#8f959a']

/** The tower stands here, and its red tubes run off to the stage, which looks the same way. */
const TOWER = { x: 266, z: -63 }
const WAY = [-0.47, -0.883] as const
const STAGE = { x: 241, z: -108 }
/** The seats lie in rings round this place. */
const BOWL = { x: 224, z: -125 }

/** A frame whose front looks over the stage to the seats. */
const facingSeats = (site: Site, { x, z }: { x: number; z: number }, y?: number) => kitAt(site, x, z, WAY[0], WAY[1], site.bright, y)

/** The way of the tubes, from the tip of the visor over the platform to the front of the stage: metres out, metres up, and how far they spread. */
const TUBES: readonly (readonly [out: number, up: number, spread: number])[] = [
  [-15, 73.6, 1.12], [-10, 75.8, 1.06], [-4, 77.2, 1], [1, 77.4, 1], [4, 76.2, 1], [5.6, 73.4, 1], [6.1, 69, 1], [8, 46, 1], [9.6, 27, 1.02], [11, 22, 1.1], [14.5, 19.6, 1.35], [22, 19.2, 1.9], [34, 20.2, 2.8], [47, 22, 3.7], [60, 22.6, 4.3],
]
const MANY = 14
const LATERAL = 9.6

/** 77 metres of white stairs, a round-ended platform at the top, and red tubes side by side that pour down over it. */
function tower(site: Site) {
  const k = facingSeats(site, TOWER)
  const w = 7.4
  const top = 69.4
  const storeys = 18
  const step = top / storeys
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.box((a * w) / 2, 0, (b * w) / 2, 0.42, top, 0.42, WHITE)
  for (let i = 0; i < storeys; i++) {
    const y = i * step
    for (let f = 0; f < 4; f++) {
      const q = k.part(0, 0, 0, (f * Math.PI) / 2)
      const z = w / 2 + 0.1
      const s = (i + f) % 2 ? 1 : -1
      // A flight behind its white balustrade, and the landing it ends on.
      const flight = [[-s * 3.3, y + 0.2], [s * 3.3, y + step], [s * 3.3, y + step + 1.35], [-s * 3.3, y + 1.55]] as const
      const four = (s > 0 ? flight : [...flight].reverse()).map(([x, h]): P3 => [x, h, z])
      q.quad(four[0], four[1], four[2], four[3], f % 2 ? '#d3d6d6' : WHITE)
      const l = s * (w / 2 - 0.9)
      q.quad([l - 1.1, y + step - 0.1, z + 0.12], [l + 1.1, y + step - 0.1, z + 0.12], [l + 1.1, y + step + 1.35, z + 0.12], [l - 1.1, y + step + 1.35, z + 0.12], '#eceeed')
      q.beam([-w / 2, y, z], [w / 2, y + step, z], 0.1, '#bfc4c6')
    }
    k.box(0, y + step - 0.1, 0, w - 0.4, 0.2, w - 0.4, '#a9aeb0')
  }
  // The core, seen through the stairs.
  k.box(0, 0, 0, 2.4, top, 2.4, '#b4b9bb')

  // The platform reaches out on the far side from the stage, with a round end.
  const deck = (r: number, out: number): [number, number][] => [[r, 5], ...Array.from({ length: 13 }, (_, i): [number, number] => [Math.cos((i / 12) * Math.PI) * r, -out - Math.sin((i / 12) * Math.PI) * r * 0.8]), [-r, 5]]
  k.prism(deck(3.8, 5), top - 1.3, 1.3, '#c3c8ca', 'plain', 'none', deck(6, 8))
  k.prism(deck(6.1, 8), top, 0.5, WHITE, 'plain', '#b9bdbd')
  const rail = deck(6, 8)
  rail.slice(0, -1).forEach(([x, z], i) => {
    const [u, v] = rail[i + 1]
    k.quad([x, top + 0.5, z], [u, top + 0.5, v], [u, top + 1.7, v], [x, top + 1.7, z], '#8fa6ae')
    k.quad([u, top + 0.5, v], [x, top + 0.5, z], [x, top + 1.7, z], [u, top + 1.7, v], '#8fa6ae')
    k.beam([x, top + 1.72, z], [u, top + 1.72, v], 0.12, WHITE)
  })
  k.box(0, top + 0.5, 1.4, 6.4, 5, 5.4, '#d7dada', 'truss')
  for (const x of [-5, 5]) for (const z of [-11, -5.5, 0]) k.box(x, top + 0.5, z, 0.16, 5.4, 0.16, WHITE)

  for (let j = 0; j < MANY; j++) {
    const at = ((j + 0.5) / MANY - 0.5) * LATERAL
    // The outer ones end sooner over the platform, which rounds the edge of the visor.
    const tip = Math.abs(at / LATERAL) ** 2 * 9
    k.path(TUBES.map(([out, up, spread], i): P3 => [at * spread, up, out + (i ? 0 : tip)]), 0.27, j % 2 ? RED : '#a81a25')
  }
  // Arms that hold them off the stairs.
  for (let y = 24; y < 68; y += 7.8) {
    const out = 6 + (70 - y) * 0.082
    k.beam([-LATERAL / 2, y, out], [LATERAL / 2, y, out], 0.2, WHITE)
    for (const x of [-1, 1]) k.beam([(x * w) / 2, y - 1.5, w / 2], [x * 4.4, y, out], 0.18, WHITE)
  }
  // White legs like a V under the part that lies level.
  for (const [z, high, x] of [[17, 19.3, 5], [27, 19.6, 8], [36, 20.4, 11]]) for (const s of [-1, 1]) for (const lean of [-3.2, 3.2]) k.beam([s * x, 0, z], [s * x + lean * 0.5, high, z + lean], 0.5, WHITE)
  // The terrace it stands on: a white tent on a wall the colour of the ground.
  const side = k.part(-15, 0, -5, 0.1)
  side.box(0, 0, 0, 26, 2.6, 11, SAND)
  marquee(side.part(0, 2.6, 0), 24, 9.5, WHITE)
}

/** The stage under a white sail with a red rim, and in front of it two rings of dark red seats and a lawn. */
function stage(site: Site) {
  const k = facingSeats(site, STAGE)
  const y = 19.6
  // The black house of the stage, open to the seats.
  k.box(0, 0, -6, 34, 15, 1, '#24272b')
  for (const x of [-15, 15]) k.box(x, 0, 0, 5, 16.5, 12, '#2c2f33', 'truss')
  k.box(0, 15, 0, 35, 2.2, 13, '#1f2226')
  k.box(0, 0, 3, 25, 1.6, 15, '#3a3d41')
  k.quad([-12.5, 1.6, -5.3], [12.5, 1.6, -5.3], [12.5, 15, -5.3], [-12.5, 15, -5.3], '#0f1114')
  // The sail: wider and round towards the seats.
  const n = 14
  const back = (i: number): P3 => [((i / n) * 2 - 1) * 15, y + 0.3, -13]
  const mid = (i: number): P3 => [((i / n) * 2 - 1) * 18.5, y + 2.2, -1]
  const fore = (i: number): P3 => {
    const u = (i / n) * 2 - 1
    return [u * 21, y + 1.6 + (1 - u * u) * 0.8, 11 - u * u * 7]
  }
  for (let i = 0; i < n; i++) {
    for (const [a, b] of [[back, mid], [mid, fore]] as const) {
      sheet(k, [a(i), a(i + 1), b(i + 1), b(i)], WHITE)
      const drop = ([x, h, z]: P3): P3 => [x, h - 0.4, z]
      sheet(k, [drop(a(i)), drop(a(i + 1)), drop(b(i + 1)), drop(b(i))], '#b9bcbc', false)
    }
    k.beam(fore(i), fore(i + 1), 0.6, RED)
    k.beam(back(i), back(i + 1), 0.5, RED)
  }
  for (const s of [0, n]) k.path([back(s), mid(s), fore(s)], 0.6, RED)
  for (const x of [-19, 19]) for (const z of [-10, 3]) k.box(x, 0, z, 0.6, y, 0.6, WHITE)

  const b = facingSeats(site, BOWL)
  const p = (r: number, a: number, h: number): P3 => [Math.sin(a) * r, h, Math.cos(a) * r]
  const REACH = 1.45
  const [maroon, dark, path] = ['#7a2329', '#641c22', '#c9bda2']
  const up = (r: number) => 0.4 + Math.max(0, r - 15) * 0.13
  const flat = (r0: number, r1: number, a0: number, a1: number, h0: number, h1: number, color: string) => sheet(b, [p(r0, a0, h0), p(r0, a1, h0), p(r1, a1, h1), p(r1, a0, h1)], color)
  const [bays, cuts] = [8, 2]
  for (let i = 0; i < bays; i++) {
    const [a0, a1] = [(i / bays) * 2 - 1, ((i + 1) / bays) * 2 - 1].map((f) => f * REACH)
    for (let c = 0; c < cuts; c++) {
      const [s, t] = [a0 + 0.03 + ((a1 - a0 - 0.06) * c) / cuts, a0 + 0.03 + ((a1 - a0 - 0.06) * (c + 1)) / cuts]
      for (const [r0, r1] of [[17, 30], [35, 54]]) for (let r = r0; r < r1; r += 1) flat(r, r + 1, s, t, up(r) + 0.12, up(r + 1) - 0.05 + 0.12, Math.round(r) % 2 ? maroon : dark)
      flat(30, 35, s, t, up(30), up(35), path)
    }
    for (const [r0, r1] of [[17, 30], [30, 35], [35, 54]]) for (const [s, t] of [[a0, a0 + 0.03], [a1 - 0.03, a1]]) flat(r0, r1, s, t, up(r0), up(r1), '#d8cdb4')
    // The rim, and the bank it stands on.
    for (let c = 0; c < cuts; c++) {
      const [s, t] = [a0 + ((a1 - a0) * c) / cuts, a0 + ((a1 - a0) * (c + 1)) / cuts]
      flat(54, 56, s, t, up(54), up(54), path)
      // Grass at the height of the rim behind the middle bays, a slope of bare earth behind the others.
      const lawn = Math.max(Math.abs(s), Math.abs(t)) < 0.8
      if (lawn) flat(56, 62, s, t, up(54) + 0.05, up(54), '#5f6c36')
      else flat(56, 66, s, t, up(54) + 0.05, -2, '#8a7049')
      b.quad(p(55.6, t, up(54)), p(55.6, s, up(54)), p(55.6, s, up(54) + 0.9), p(55.6, t, up(54) + 0.9), '#d8cdb4')
    }
  }
  for (const s of [-1, 1]) b.quad(p(s < 0 ? 56 : 17, s * REACH, -3), p(s < 0 ? 17 : 56, s * REACH, -3), p(s < 0 ? 17 : 56, s * REACH, up(s < 0 ? 17 : 54)), p(s < 0 ? 56 : 17, s * REACH, up(s < 0 ? 54 : 17)), '#cdbf9f')
  // The lawn goes on behind the rim to the benches, high above the field, with earth falling away on both sides.
  const [high, end, half] = [up(54), 95, 41]
  const lawn = '#5f6c36'
  const rim = Array.from({ length: 9 }, (_, i): P3 => p(61, (i / 4 - 1) * 0.73, high))
  rim.slice(1).forEach((q, i) => sheet(b, [rim[i], q, [(((i + 1) / 4 - 1) * half), high - 1.2, end], [((i / 4 - 1) * half), high - 1.2, end]], i % 2 ? lawn : '#5b6833'))
  for (const [f, s] of [[rim[0], -1], [rim[8], 1]] as const) {
    const side: [P3, P3, P3, P3] = [f, [s * half, high - 1.2, end], [s * (half + 9), -2, end + 4], [f[0] + s * 11, -2, f[2] - 2]]
    sheet(b, s > 0 ? side : [side[1], side[0], side[3], side[2]], '#8f744b')
  }
  sheet(b, [[-half, high - 1.2, end], [half, high - 1.2, end], [half + 9, -2, end + 8], [-half - 9, -2, end + 8]], '#8f744b')
  // The desk for sound and light between the rings.
  b.box(0, up(32), 33, 9, 3.4, 6, '#33373b')
}

/** Long and cream, three floors of terraces that step out over the garages, white sails on its front, and machines along a flat roof. */
export function pits(tools: PitTools) {
  const { layout: l, shell, sweep } = tools
  const cream = '#d9d2c0'
  const top = pitHouse(tools, { floors: [{ tall: 4.4, out: 3.4 }, { tall: 4.4, out: 1.6 }], wall: cream, slab: '#e2dfd5', sill: '#cfc8b6', glass: '#2a353a', roof: '#a5a49d', porch: 4.2, full: 0.9, eave: 2.6 })
  const long = l.to - l.from
  // Blocks with the stairs behind, and what cools the rooms.
  for (const f of [0.03, 0.25, 0.5, 0.75, 0.97]) shell.in(frameAt(l, l.from + long * f, l.back - 3, top)).box([0, 1.7, 0], [9, 3.4, 6], '#dedbd1')
  for (const f of [0.1, 0.18, 0.33, 0.42, 0.58, 0.67, 0.83, 0.91]) for (const [u, o] of [[-6, 0], [0, 0.6], [5, -0.4], [-2, 5]]) shell.in(frameAt(l, l.from + long * f + u, (l.front + l.back) / 2 + o + 1, top)).box([0, 0.9, 0], [3.6, 1.8, 2.6], '#8e938f')
  // The wall to the paddock: a closed door behind each garage, windows over it, and stairs.
  for (let u = l.from + 5; u < l.to - 4; u += 8) {
    const k = shell.in(frameAt(l, u, l.back + 0.08))
    k.box([0, 1.9, 0], [5.6, 3.6, 0.16], '#8f959a')
  }
  for (let u = l.from + 9; u < l.to - 8; u += 16) for (const y of [6.3, 10.7]) shell.in(frameAt(l, u, l.back + 0.08)).box([0, y, 0], [14.2, 1.7, 0.16], '#2f3a40')
  for (const f of [0.14, 0.38, 0.62, 0.86]) {
    const k = shell.in(frameAt(l, l.from + long * f, l.back + 1.7))
    k.box([0, top / 2 + 1, 0], [7, top + 2, 3.4], '#cbc4b2')
    for (const y of [3, 7, 11]) k.box([0, y, 1.72], [4.6, 1.5, 0.1], '#3a444a')
  }
  shell.in(new THREE.Matrix4())
  // Where the building goes on past the garages in use.
  sweep(shell, l, l.from, l.to, [[[l.front - 0.1, FLOOR + 0.5], [l.front - 0.1, FLOOR - 0.5], '#cfc8b6']], 12)
}

/** A plain hall with the kit of its plot: pale walls, flat roof with a rim, and some machines on it. */
function box(site: Site, b: Block, wall: string, roof: string, tall: number, band?: string) {
  const { k, w, d } = plot(site, b)
  k.box(0, 0, 0, w, tall, d, wall, 'plain', roof)
  for (const s of [-1, 1]) {
    k.box(0, tall, (s * d) / 2, w, 0.7, 0.4, wall)
    k.box((s * w) / 2, tall, 0, 0.4, 0.7, d, wall)
    if (band) k.quad([(-w / 2 + 1) * s, tall * 0.42, (d / 2 + 0.05) * s], [(w / 2 - 1) * s, tall * 0.42, (d / 2 + 0.05) * s], [(w / 2 - 1) * s, tall * 0.8, (d / 2 + 0.05) * s], [(-w / 2 + 1) * s, tall * 0.8, (d / 2 + 0.05) * s], band)
  }
  // Joints between its panels, and doors or windows between every other pair.
  for (const [q, long, deep] of [[k, w, d], [k.part(0, 0, 0, Math.PI), w, d], [k.part(0, 0, 0, Math.PI / 2), d, w], [k.part(0, 0, 0, -Math.PI / 2), d, w]] as const) {
    const n = Math.max(2, Math.round(long / 6))
    const flat = (x: number, y: number, wide: number, high: number, color: string, out = 0.05) => q.quad([x - wide / 2, y, deep / 2 + out], [x + wide / 2, y, deep / 2 + out], [x + wide / 2, y + high, deep / 2 + out], [x - wide / 2, y + high, deep / 2 + out], color)
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * long
      if (i && tall > 5) flat(x - long / n / 2, 0, 0.3, tall, '#aaa595', 0.07)
      if (tall > 5 && !band) flat(x, 0, 4, i % 2 ? 3.9 : 2.4, i % 2 ? '#8b9196' : '#56606a')
      if (!band) flat(x, tall - 1.9, 3.4, 0.9, '#39454c')
    }
  }
  for (let i = 0; i < Math.min(6, w / 12); i++) k.box((i - 2) * w * 0.15, tall, ((i % 3) - 1) * d * 0.25, 3, 1.6, 2.4, STEEL)
}

/** The hall by the pit entry, whose roof lies in two halves: cream along the front, pale grey above. */
export const garageHall = (site: Site, b: Block) => box(site, b, '#ded8c4', '#b9b8b2', 9.4)
/** The medical centre: limestone with dark windows. */
export const clinic = (site: Site, b: Block) => box(site, b, '#cbbb98', '#aeada6', 8.6, '#3a4247')
export const plain = (site: Site, b: Block, wall = '#d5d1c6') => box(site, b, wall, '#a9a8a1', Math.max(3.4, b.h))

/** The block at the start of the pits: dark glass on four floors between a cream wall and a cream roof. */
export function controlBlock(site: Site) {
  const k = kitAt(site, -112, -13, -0.605, 0.796)
  k.box(0, 0, 0, 24, 15.4, 27, '#2f3a40', 'glass', '#6d706f')
  k.box(12.4, 0, 0, 0.8, 16, 27.6, '#ddd5c0')
  k.box(0, 15.4, 0, 25.4, 0.9, 28.4, '#e2dfd5', 'plain', '#85877f')
  for (const y of [4.6, 8.4, 12]) k.box(0, y, 14, 24.6, 0.5, 2.4, '#e2dfd5')
}

/** The back of the main stand: white blocks with stairs, a wide terrace, and the name of the place on a dark wall. */
export function standBack(site: Site, x: number, z: number, fx: number, fz: number, long: number, deep: number) {
  const k = kitAt(site, x, z, fx, fz)
  const y = 21.2
  for (const s of [-1, 1]) {
    k.box(s * (long / 2 + 3.6), 0, -deep + 4, 7, y + 3.4, 17, WHITE, 'shed')
    // On the outer side of each: ribs, a name from foot to head on dark cloth, and doors to the stairs.
    const end = k.part(s * (long / 2 + 7.15), 0, -deep + 4, (-s * Math.PI) / 2)
    for (let x = -8; x <= 8; x += 2) end.box(x, 0, 0, 0.22, y + 3.2, 0.2, '#c3c7c7')
    end.box(-1, 5.4, 0.1, 5.2, y - 4.4, 0.2, '#23262b')
    for (const x of [-4.1, 2.1]) end.box(x, 5.4, 0.16, 0.9, y - 4.4, 0.2, RED)
    write(site, 'TORMELUND', 2.1, '#eceeed', (u, v) => end.at([0.05 - v, y / 2 + 3.2 + u, 0.32]))
    for (const x of [-6, 4.5]) end.box(x, 0, 0.06, 2.6, 3, 0.2, '#3a4248')
    for (const y of [5, 9.4, 13.8, 18.2]) k.box(s * (long / 2 + 3.6), y, 12.6 - deep, 5.4, 2.2, 0.2, '#2f383e')
    k.box(s * long * 0.2, 0, -deep - 7, 9, y - 2, 6, '#d8dbda', 'truss')
  }
  k.box(0, 0, -deep - 9, long, 7.4, 16, '#d3cfc3', 'office', '#c9c7bf')
  k.box(0, 7.4, -deep - 4, long, 4, 7, '#4a555b', 'glass', '#d9dad5')
  k.box(-long * 0.2, 7.4, -deep - 12, 46, 11.5, 1.2, '#1d2024')
  const back = k.part(-long * 0.2, 0, -deep - 12.7, Math.PI)
  write(site, 'AUSTIN TEXAS', 4.4, '#eceeed', (u, v) => back.at([u, 11 + v, 0]))
  k.box(-long * 0.2, 7.4, -deep - 11.3, 48, 1.4, 0.5, RED)
}

export function show(site: Site): Span[] {
  tower(site)
  stage(site)
  controlBlock(site)
  const k = facingSeats(site, TOWER)
  const span = (from: P3, to: P3, wide: number, low: number, high: number): Span => {
    const [a, b] = [k.at(from), k.at(to)]
    return { a: new THREE.Vector2(a[0], a[2]), b: new THREE.Vector2(b[0], b[2]), wide, low: k.s.y + low, high: k.s.y + high }
  }
  return [span([0, 0, -4.5], [0, 0, 6.5], 10, 0, 78), span([0, 0, -15], [0, 0, 7], 13, 68, 78), span([0, 0, 8], [0, 0, 62], 32, 17, 24)]
}

export const showSolids = (course: Course): Block[] => [
  solid(course, TOWER.x, TOWER.z, WAY[0], WAY[1], 11, 13, 78),
  solid(course, STAGE.x, STAGE.z, WAY[0], WAY[1], 40, 24, 22),
  solid(course, BOWL.x + WAY[0] * 26, BOWL.z + WAY[1] * 26, WAY[0], WAY[1], 100, 50, 7),
  solid(course, -112, -13, -0.605, 0.796, 25, 28, 16),
]
