import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import type { Slice } from '../env-stands'
import type { Kit, P3 } from '../landmark-kit'
import { FLOOR, frameAt, type PitTools } from '../pit-building'
import type { Site } from './own'
import { lettering } from './lettering'
import { kitAt, type Pair, upright } from './parts'
import { pitHouse, sheet, solid } from './pieces'

/** The large things of Sakhir: the round tower, the roofs of cloth under wind towers, the cones over the pits and the stands with roofs on masts. */

/** Walls in the colour of sand, the cloth of the roofs, and white steel. */
export const [SAND, CLOTH, STEEL] = ['#d3b887', '#d9d0bb', '#dcdedb']
/** The middle of the round tower on the map. */
export const TOWER = { x: 75.4, z: -684.6, r: 19 }

/** A thin bar, flat and upright, seen from both sides. */
const flat = (k: Kit, a: P3, b: P3, thick: number, color: string) => {
  const q: [P3, P3, P3, P3] = [[a[0], a[1] - thick / 2, a[2]], [b[0], b[1] - thick / 2, b[2]], [b[0], b[1] + thick / 2, b[2]], [a[0], a[1] + thick / 2, a[2]]]
  k.quad(q[0], q[1], q[2], q[3], color)
  k.quad(q[3], q[2], q[1], q[0], color)
}
/** A sheet of cloth seen from both sides, with its lower side in the shade. */
const cloth = (k: Kit, q: readonly [P3, P3, P3, P3], color: string, under: string) => {
  sheet(k, q, color)
  // Starts one corner further on, so that both sides fold along the same diagonal.
  sheet(k, [q[1], q[2], q[3], q[0]].map(([x, y, z]): P3 => [x, y - 0.07, z]) as [P3, P3, P3, P3], under, false)
}

/** How tents rise from their edge to their tip: how far inwards, and how high. Those in the wind towers swell up first and end in a long spike. */
const [TENT, SPIKE]: readonly Pair[][] = [[[0, 0], [0.5, 0.16], [0.82, 0.48], [0.97, 1]], [[0, 0], [0.32, 0.2], [0.66, 0.4], [0.86, 0.6], [0.97, 1]]]

/**
 * Cloth stretched from a rim to a peak: `rim` gives its edge from 0 to 1 all round, `peak` its tip. It falls steeply
 * at first and then sweeps out, as tents do. `tint` colours each ring, from the edge to the tip.
 */
function tent(k: Kit, rim: readonly P3[], peak: P3, tint: readonly string[], under = '#8d7a58', steps: readonly Pair[] = TENT) {
  const p = (j: number, s: number): P3 => {
    const e = rim[j % rim.length]
    const [t, h] = steps[s]
    return [e[0] + (peak[0] - e[0]) * t, e[1] + (peak[1] - e[1]) * h, e[2] + (peak[2] - e[2]) * t]
  }
  for (let s = 0; s < tint.length; s++) for (let j = 0; j < rim.length; j++) {
    const q = [p(j, s), p(j + 1, s), p(j + 1, s + 1), p(j, s + 1)] as const
    if (s < 2) cloth(k, q, tint[s], under)
    else sheet(k, q, tint[s])
  }
}

/** The round tower beside turn 1: nine floors of dark glass, each with a balcony behind white slats, a crown of white tents and the flag on top. */
export function tower(site: Site): Span[] {
  const k = kitAt(site, TOWER.x, TOWER.z)
  const n = 32
  const p = (r: number, y: number, i: number): P3 => [Math.cos((i / n) * Math.PI * 2) * r, y, Math.sin((i / n) * Math.PI * 2) * r]
  const ring = (r0: number, y0: number, r1: number, y1: number, color: string, from = 0, to = n) => {
    for (let i = from; i < to; i++) k.quad(p(r0, y0, i + 1), p(r0, y0, i), p(r1, y1, i), p(r1, y1, i + 1), color)
  }
  const level = (r0: number, r1: number, y: number, color: string, up: boolean) => {
    for (let i = 0; i < n; i++) sheet(k, [p(r0, y, i), p(r0, y, i + 1), p(r1, y, i + 1), p(r1, y, i)], color, up)
  }
  const [floors, storey, foot] = [9, 3.75, 4.2]
  ring(14.6, -2, 14.6, foot, '#2a2f31')
  for (let f = 0; f < floors; f++) {
    // It gets wider from floor to floor.
    const r = 16.6 + f * 0.28
    const y = foot + f * storey
    ring(r - 2.2, y, r - 1.9, y + storey, f % 2 ? '#1a2024' : '#1f262a')
    level(r - 2.3, r, y + 0.1, '#6d6a62', true)
    level(r - 2.3, r, y - 0.1, '#4b4a47', false)
    // White slats under the edge of each floor, and the rail over it.
    ring(r - 0.5, y - 0.95, r + 0.35, y - 0.12, site.night ? '#5b5a57' : '#b9b6ab')
    ring(r, y - 0.12, r, y + 0.16, site.night ? '#77756f' : '#d8d4c8')
    ring(r, y + 1.02, r, y + 1.16, '#a9a69c')
    ring(r - 0.02, y + 0.16, r - 0.02, y + 1.02, '#3a3c3b')
    // At night blinds of light hang over the glass, some up and some down, from floor to floor by turns.
    if (site.night && f > 0) for (let i = 0; i < n; i += 4) {
      const s = i + (f % 2) * 2 + ((f * 5 + i) % 3) * 0.4
      const q = (at: number, up: number): P3 => p(r + 0.1, y + 0.7 + up, at)
      const lean = (f + i / 4) % 3 ? 0.7 : -0.5
      for (let j = 0; j < 2; j++) k.quad(q(s + j + 1.1, 0), q(s + j, 0), q(s + j + lean, 2.1), q(s + j + 1.1 + lean, 2.1), (f * 3 + i) % 5 ? '#b9bcd6' : '#8f92cf', 'light')
    }
  }
  const top = foot + floors * storey
  level(0.1, 19.3, top + 0.1, '#8f8a7c', true)
  ring(18.6, top - 0.95, 19.5, top - 0.1, '#cfccc1')
  ring(19.4, top - 0.1, 19.4, top + 1.1, '#77756d')
  ring(8.6, top, 8.6, top + 4, '#77746b')
  level(0.1, 8.6, top + 4, '#8c897f', true)
  // Twelve tents side by side round the edge of the roof, each with a mast through its tip.
  const tents = 12
  for (let i = 0; i < tents; i++) {
    const q = (r: number, a: number, y: number): P3 => {
      const t = ((i + a) / tents) * Math.PI * 2
      return [Math.cos(t) * r, y, Math.sin(t) * r]
    }
    const rim = [q(21.6, 0, top + 4.2), q(20.4, 0.5, top + 5.4), q(21.6, 1, top + 4.2), q(15, 1, top + 5.6), q(9.4, 1, top + 5.2), q(9.6, 0.5, top + 5.4), q(9.4, 0, top + 5.2), q(15, 0, top + 5.6)]
    tent(k, rim, q(16, 0.5, top + 10.2), ['#e0ddd2', '#e4e6e4', '#e4e6e6'], '#a3977c')
    k.beam(q(16, 0.5, top), q(16, 0.5, top + 14.4), 0.3, '#e4e6e6')
    k.beam(q(18.6, 0, top), q(21.4, 0, top + 4.1), 0.2, STEEL)
  }
  // The flag of Bahrain, white at the pole with five teeth.
  const pole = top + 22
  k.beam([0, top + 4, 0], [0, pole, 0], 0.34, '#e4e6e6')
  const wave = (u: number, v: number): P3 => [u * 8.2, pole - 5.6 + v * 5 - u * 0.9, Math.sin(u * 5) * 0.55]
  const both = (q: readonly [P3, P3, P3, P3], color: string) => {
    k.quad(q[0], q[1], q[2], q[3], color)
    k.quad(q[3], q[2], q[1], q[0], color)
  }
  for (let j = 0; j < 5; j++) {
    const [a, m, b] = [j / 5, (j + 0.5) / 5, (j + 1) / 5]
    both([wave(0, a), wave(0.26, a), wave(0.42, m), wave(0, m)], '#e4e6e6')
    both([wave(0, m), wave(0.42, m), wave(0.26, b), wave(0, b)], '#e4e6e6')
    both([wave(0.26, a), wave(0.7, a), wave(0.7, m), wave(0.42, m)], '#c01a2c')
    both([wave(0.42, m), wave(0.7, m), wave(0.7, b), wave(0.26, b)], '#c01a2c')
  }
  both([wave(0.7, 0), wave(1, 0), wave(1, 1), wave(0.7, 1)], '#b01727')
  // The tent with two tips over its door, on the side of the pits.
  const d = k.part(0, 0, 0)
  const rim = ([[-13, 5.2, 15], [0, 6.6, 14.2], [13, 5.2, 15], [14.5, 4.9, 24], [0, 5.9, 25], [-14.5, 4.9, 24]] as const).map((v) => [...v] as unknown as P3)
  const [a, b, c, e, g, h] = rim
  const mid: P3 = [0, 6.7, 19.5]
  tent(d, [a, b, mid, g, h], [-7, 14.4, 19.5], ['#dedbd0', '#e4e6e4', '#e4e6e6'])
  tent(d, [b, c, e, g, mid], [7, 14.4, 19.5], ['#dedbd0', '#e4e6e4', '#e4e6e6'])
  for (const x of [-7, 7]) d.beam([x, 0, 19.5], [x, 15.6, 19.5], 0.4, '#e4e6e6')
  for (const x of [-14.5, 14.5]) for (const z of [15, 24]) d.beam([x, 4.9, z], [x * 1.16, 0, z + (z > 20 ? 2 : -0.5)], 0.22, STEEL)
  d.quad([-6, 0, 14.75], [6, 0, 14.75], [6, 3.6, 14.75], [-6, 3.6, 14.75], '#b02a30')
  d.quad([-4.6, 0, 14.8], [4.6, 0, 14.8], [4.6, 3, 14.8], [-4.6, 3, 14.8], '#1a2024')
  return [upright(k, 44, pole)]
}

export interface Sails {
  bays: number
  /** Metres its edges stand above the front row, at the front and at the back. */
  front: number
  back: number
  /** How far it reaches, as shares of the depth of the stand. */
  from: number
  to: number
}

/** A spot of a stand: `u` along it, `f` from the front row to the back one. */
function spots(site: Site, run: readonly Slice[]) {
  const [a, b] = [run[0], run[run.length - 1]]
  const base = run.reduce((sum, s) => sum + site.course.survey(s.near.x, s.near.y).y, 0) / run.length
  return (u: number, f: number, up: number): P3 => {
    const on = (q: 'x' | 'y') => {
      const [n, e] = [a.near[q] + (b.near[q] - a.near[q]) * u, a.far[q] + (b.far[q] - a.far[q]) * u]
      return n + (e - n) * f
    }
    return [on('x'), base + up, on('y')]
  }
}

/** Roofs of cloth in a row over a stand, each hung in a white wind tower with arches behind the back row, and the halls in the colour of sand under them. */
export function sails(site: Site, run: readonly Slice[], { bays, front, back, from, to }: Sails): Span[] {
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  const p = spots(site, run)
  const long = run[0].near.distanceTo(run[run.length - 1].near)
  const deep = run[0].near.distanceTo(run[0].far)
  const bay = long / bays
  const night = site.night
  for (let i = 0; i < bays; i++) {
    const [u, v, m] = [i / bays, (i + 1) / bays, (i + 0.5) / bays]
    const g = from + (to - from) * 0.68
    const on = (a: number) => u + (v - u) * a
    // The edge swings up over the seats in each bay, and down to the masts between them.
    const rim = [
      p(on(0), from, front - 2.4), p(on(0.25), from + 0.05, front + 0.6), p(on(0.5), from + 0.07, front + 1.5), p(on(0.75), from + 0.05, front + 0.6), p(on(1), from, front - 2.4),
      p(on(1), (from + g) / 2, (front + back) / 2 - 2.6), p(on(1), g, back - 2.8), p(on(1), to, back - 2.6),
      p(on(0.75), to - 0.06, back + 0.5), p(on(0.5), to - 0.08, back + 0.8), p(on(0.25), to - 0.06, back + 0.5), p(on(0), to, back - 2.6),
      p(on(0), g, back - 2.8), p(on(0), (from + g) / 2, (front + back) / 2 - 2.6),
    ]
    const tip = p(m, g, back + 14)
    // Lamps at the foot of each tower make the cloth glow orange round its tip.
    tent(k, rim, tip, night ? ['#a5793f', '#cf8034', '#ee9440', '#c99a62'] : [CLOTH, CLOTH, '#ddd5c2', '#e2dccb'], night ? '#a98d66' : '#b7a888', SPIKE)
    // The steel that carries the cloth, seen from the seats.
    for (const j of [1, 2, 3, 5, 13]) flat(k, [rim[j][0], rim[j][1] - 0.5, rim[j][2]], [p(m, g, back + 0.5)[0], p(m, g, back + 0.5)[1], p(m, g, back + 0.5)[2]], 0.3, '#c9c4b6')
    for (let j = 0; j < 4; j++) k.beam([rim[j][0], rim[j][1] - 0.15, rim[j][2]], [rim[j + 1][0], rim[j + 1][1] - 0.15, rim[j + 1][2]], 0.3, STEEL)
    // The wind tower: four posts, arches between them at the top, and thin bars below.
    const half = [4 / long, 4 / deep] as const
    const q = (j: number, y: number, a = 0): P3 => {
      const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
      const [s, t] = [c[j % 4], c[(j + 1) % 4]]
      return p(m + (s[0] + (t[0] - s[0]) * a) * half[0], g + (s[1] + (t[1] - s[1]) * a) * half[1], back + y)
    }
    const high = 15.5
    const white = night ? '#cfc4d6' : '#e4e6e4'
    for (let j = 0; j < 4; j++) {
      k.beam(q(j, 1.4), q(j, high), 0.62, white)
      for (const y of [high - 0.25, 9.2]) k.beam(q(j, y), q(j + 1, y), 0.44, white)
      k.beam(q(j, 9.2, 0.5), q(j, high, 0.5), 0.26, white)
      for (const w of [0, 1]) {
        // Pointed arches, two on each side.
        const [x0, x1] = [w / 2, (w + 1) / 2]
        const arch: P3[] = [q(j, high - 3.4, x0), q(j, high - 1.5, x0 + 0.08), q(j, high - 0.5, (x0 + x1) / 2), q(j, high - 1.5, x1 - 0.08), q(j, high - 3.4, x1)]
        for (let s = 0; s < 4; s++) flat(k, arch[s], arch[s + 1], 0.42, white)
      }
      for (const y of [4.2, 6.7, 11.4]) flat(k, q(j, y), q(j + 1, y), 0.2, white)
      if (night && j < 2) k.beam(q(j * 2, high - 0.9, 0.3), q(j * 2, high - 0.9, 0.7), 0.24, '#b79be0', 'light')
    }
    // Halls behind the seats: pillars, two floors of balconies and pointed doors.
    const wall = (a: number, b: number, f: number, y0: number, y1: number, color: string) => {
      const four = [p(a, f, y0), p(b, f, y0), p(b, f, y1), p(a, f, y1)] as const
      k.quad(four[0], four[1], four[2], four[3], color)
      k.quad(four[3], four[2], four[1], four[0], color)
    }
    const end = to - 0.1
    wall(u, v, end - 0.06, -2, back - 1.6, '#b99d6f')
    for (const y of [4.6, 9.2]) {
      wall(u, v, end + 0.02, y - 0.5, y + 0.9, SAND)
      sheet(k, [p(u, end - 0.08, y), p(v, end - 0.08, y), p(v, end + 0.02, y), p(u, end + 0.02, y)], '#c8b288')
      sheet(k, [p(u, end - 0.08, y - 0.5), p(v, end - 0.08, y - 0.5), p(v, end + 0.02, y - 0.5), p(u, end + 0.02, y - 0.5)], '#77674a', false)
    }
    for (let j = 0; j < 4; j++) {
      const x = on((j + 0.5) / 4)
      const half = 1.6 / long
      k.beam(p(on(j / 4), end + 0.01, -2), p(on(j / 4), end + 0.01, back - 1.4), 1, SAND)
      for (const y of [0, 5.5]) {
        const door: [P3, P3, P3, P3] = [p(x - half, end - 0.055, y), p(x + half, end - 0.055, y), p(x + half * 0.5, end - 0.055, y + 3.1), p(x - half * 0.5, end - 0.055, y + 3.1)]
        k.quad(door[0], door[1], door[2], door[3], '#40372a')
        k.quad(door[3], door[2], door[1], door[0], '#40372a')
      }
    }
    if (bay > 30) k.beam(p(on(0.04), end + 0.16, 0), p(on(0.3), end + 0.06, 4.6), 1.3, '#c2a878')
  }
  // Slanting masts at the corners of the cloth, with cables to the ground.
  for (let i = 0; i <= bays; i++) {
    const u = i / bays
    k.beam(p(u, 0.52, back - 6), p(u, from, front - 2.4), 0.34, STEEL)
    k.beam(p(u, to - 0.1, -1), p(u, to, back - 2.6), 0.4, STEEL)
  }
  const spans: Span[] = []
  for (let i = 0; i < bays; i++) {
    const [a, b] = [p(i / bays, (from + to) / 2, 0), p((i + 1) / bays, (from + to) / 2, 0)]
    spans.push({ a: new THREE.Vector2(a[0], a[2]), b: new THREE.Vector2(b[0], b[2]), wide: deep * (to - from), low: a[1] + Math.min(front, back) - 3.2, high: a[1] + back + 16 })
  }
  return spans
}

/** A white roof over a stand that hangs on small masts: shallow waves along it, and a beam of open steel along its front edge. */
export function plates(site: Site, run: readonly Slice[], bays: number, high = 12.4): Span[] {
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  const p = spots(site, run)
  const [from, to] = [-0.1, 1.05]
  const y = (f: number) => high - 1.3 * f
  const wave = (j: number) => Math.sin((j / 4) * Math.PI) * 0.9
  for (let i = 0; i < bays; i++) {
    const at = (j: number, f: number, up = 0): P3 => p((i + j / 4) / bays, f, y(f) + wave(j) + up)
    for (let j = 0; j < 4; j++) {
      cloth(k, [at(j, from), at(j + 1, from), at(j + 1, to), at(j, to)], '#d9dbd8', '#9a9c99')
      k.beam(at(j, from), at(j + 1, from), 0.22, '#e1e3e2')
      k.beam(at(j, from, -1.25), at(j + 1, from, -1.25), 0.2, '#e1e3e2')
      flat(k, at(j, from, -1.25), at(j + 0.5, from), 0.14, '#e1e3e2')
      flat(k, at(j + 0.5, from), at(j + 1, from, -1.25), 0.14, '#e1e3e2')
      if (site.night && j % 2) k.box(...at(j, from + 0.02, -1.5), 0.7, 0.14, 0.5, '#fff3da', 'light')
    }
  }
  for (let i = 0; i <= bays; i++) {
    const u = i / bays
    const edge = (f: number, up = 0) => p(u, f, y(f) + up)
    k.beam(p(u, 0.9, 0), edge(0.9), 0.44, '#c9ccca')
    k.beam(p(u, from + 0.05, 0), edge(from + 0.05), 0.16, '#c9ccca')
    k.beam(edge(from, -0.3), edge(to, -0.3), 0.3, '#c9ccca')
    // Masts of two legs, with ties to the edges of the roof.
    const tip = p(u, 0.62, high + 5.4)
    for (const s of [-1, 1]) k.beam(p(Math.min(1, Math.max(0, u + (s * 0.12) / bays)), 0.72, y(0.72)), tip, 0.22, '#e1e3e2')
    for (const f of [0, 0.34, 1.02]) flat(k, tip, edge(f), 0.1, '#dfe1e0')
  }
  const spans: Span[] = []
  for (let i = 0; i < bays; i += 2) {
    const [a, b] = [p(i / bays, 0.5, 0), p(Math.min(1, (i + 2) / bays), 0.5, 0)]
    spans.push({ a: new THREE.Vector2(a[0], a[2]), b: new THREE.Vector2(b[0], b[2]), wide: 24, low: a[1] + high - 3, high: a[1] + high + 5.6 })
  }
  return spans
}

/** A bay of the pits is this long, and every fourth one is a block of stone without a cone. */
const CONE = 17.5
/** The pits: a floor of dark glass behind terraces over the garages, blocks of sandy stone with yellow fronts, and a row of cones of cloth in between. */
export function pits(tools: PitTools) {
  const { layout: l, shell } = tools
  const top = pitHouse(tools, { floors: [{ tall: 4.9, out: 1.4 }], wall: '#c7ab79', slab: '#cdb07c', sill: '#d79b14', glass: '#1a1f21', post: '#cdb07c', roof: '#b9a27a', porch: 4.2, full: 0.9, eave: -4 })
  const bays = Math.max(4, Math.round((l.to - l.from) / CONE))
  const wide = (l.to - l.from) / bays
  const spot = (u: number, out: number, up: number): P3 => {
    const q = l.at(u, out)
    return [q.x, q.y + up, q.z]
  }
  shell.in(new THREE.Matrix4())
  const kit = { quad: (a: P3, b: P3, c: P3, d: P3, color: string) => void shell.patch([[...a], [...b], [...c], [...d]], color) } as unknown as Kit
  const deep = l.back - l.front
  // Navy boards along the whole pit wall, towards the road, with a name over and over.
  tools.sweep(shell, l, l.from - 4, l.to + 4, [[[l.wall - 0.34, 1.06], [l.wall - 0.34, 0.06], '#1a2342']], 6)
  const { shapes, wide: long } = lettering('TORMELUND', 0.6)
  for (let u = l.from + 6; u < l.to - 4; u += 13) {
    shell.in(frameAt(l, u, l.wall - 0.37))
    for (const four of shapes) shell.patch(four.map(([a, b]) => [long / 2 - a, b + 0.26, 0]) as unknown as Parameters<typeof shell.patch>[0], '#eef0f2')
  }
  // The yellow band over the garages has its name in red.
  const name = lettering('CALDRIVO', 0.52)
  for (let u = l.from + 5; u < l.to - 4; u += 8.7) {
    shell.in(frameAt(l, u, l.front - 1.43, FLOOR))
    for (const four of name.shapes) shell.patch(four.map(([a, b]) => [name.wide / 2 - a, b - 0.26, 0]) as unknown as Parameters<typeof shell.patch>[0], '#b5202a')
  }
  shell.in(new THREE.Matrix4())
  for (let i = 0; i < bays; i++) {
    const u0 = l.from + i * wide
    if (blockAt(i, bays)) {
      // Blocks of stone over the garages, with a yellow front and a flat top above the eaves.
      const [low, high] = [FLOOR - 0.2, top + 2.2]
      const block = frameAt(l, u0 + wide / 2, l.front + deep / 2 - 0.9, 0)
      shell.in(block).box([0, (low + high) / 2, 0], [wide * 0.72, high - low, deep + 1.4], SAND)
      shell.in(block).box([0, high + 0.2, 0], [wide * 0.78, 0.5, deep + 2], '#e0cba2')
      shell.in(frameAt(l, u0 + wide / 2, l.front - 1.72, 0)).box([0, (low + top) / 2 - 0.2, 0], [wide * 0.56, top - low - 1, 0.16], '#e2a812')
      // Two of the blocks carry a screen that leans towards the stand.
      if (i === 4 || i === 12) {
        shell.in(frameAt(l, u0 + wide / 2, l.front - 0.6, 0)).box([0, high + 3.1, 0.3], [7.6, 4.6, 0.3], '#17191c').box([0, high + 3.1, 0.08], [7.1, 4.1, 0.16], '#58b6ef')
        shell.box([0, high + 2.2, -0.02], [5.4, 0.7, 0.08], '#dfeef7').box([-2.6, high + 3.7, -0.02], [1.2, 2, 0.08], '#1c4f86')
      }
      shell.in(new THREE.Matrix4())
      continue
    }
    const on = (a: number, f: number, up: number) => spot(u0 + a * wide, l.front - 4.6 + f * (deep + 6), top + up)
    // The cloth arches up over the terrace in front and behind, and comes down between the cones.
    const arch = (a: number) => 0.1 + 2 * Math.sin(a * Math.PI)
    const rim = [...[0, 0.2, 0.5, 0.8].map((a) => on(a, 0.03 * Math.sin(a * Math.PI), arch(a))), on(1, 0, 0.1), on(1, 0.5, 0.9), ...[1, 0.8, 0.5, 0.2].map((a) => on(a, 1, arch(a))), on(0, 1, 0.1), on(0, 0.5, 0.9)]
    tent(kit, rim, on(0.5, 0.5, 8.6), ['#d6ccb6', '#dccfb2', '#e3c08a'])
    shell.bar([...on(0.5, 0.5, 6)], [...on(0.5, 0.5, 11.6)], 0.16, '#e1e3e2')
    for (let j = 0; j < 4; j++) shell.bar([...rim[j]], [...rim[j + 1]], 0.14, '#e1ddd0')
  }
}
/** Whether a bay of the pits is a block of stone. */
const blockAt = (i: number, bays: number) => i === 0 || i === bays - 1 || i % 4 === 0

/** A house of two floors in sandy stone, with bands of dark glass between pillars and machines on its flat roof. */
export function villa(k: Kit, w: number, d: number) {
  k.box(0, 0, 0, w, 8, d, SAND, 'plain', '#c9bda2')
  for (const y of [0.6, 4.6]) k.box(0, y, 0, w + 0.24, 2.6, d + 0.24, '#20272a', 'suite')
  for (const y of [3.7, 7.7]) k.box(0, y, 0, w + 1.6, 0.4, d + 1.6, '#e0cba2', 'plain', '#cfc3a8')
  for (let i = 0; i <= 6; i++) k.box(-w / 2 + (i * w) / 6, 0, 0, 0.7, 7.8, d + 0.9, SAND)
  for (const x of [-0.3, 0, 0.3]) k.box(x * w, 8.1, 0, 3.4, 1.1, 2.6, '#b9bbb6')
}

/** Race control at the end of the pits: three floors of sandy stone with bands of glass, under one tall cone of cloth. */
export function control(site: Site): Span[] {
  const k = kitAt(site, 6, -109, -0.9993, -0.0385)
  const [w, d] = [54, 22]
  k.box(0, 0, 0, w, 13.4, d, SAND)
  for (const y of [4.9, 9.2]) {
    k.box(0, y, 0, w + 0.3, 2.5, d + 0.3, '#1d2326', 'suite')
    k.box(0, y + 2.5, 0, w + 1, 0.4, d + 1, '#e0cba2')
  }
  for (let i = 0; i <= 9; i++) k.box(-w / 2 + (i * w) / 9, 0, d / 2 + 0.3, 1.1, 13.4, 0.8, SAND)
  k.quad([-8, 0.4, d / 2 + 0.75], [8, 0.4, d / 2 + 0.75], [8, 4.2, d / 2 + 0.75], [-8, 4.2, d / 2 + 0.75], '#e2a812')
  for (const [x, half, rise] of [[-12, 14, 9.5], [14, 11, 7]] as const) {
    const rim = [[-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0]].map(([a, b]): P3 => [x + a * half, a && b ? 14 : 15.6, b * (d / 2 + 1.5)])
    tent(k, rim, [x, 14 + rise, 0], ['#e0ddd2', '#e4e6e4', '#e4e6e6'], '#a3977c')
    k.beam([x, 12, 0], [x, 17 + rise, 0], 0.32, '#e1e3e2')
  }
  return [upright(k, w, 27)]
}

/** The big wheel of race week, with spokes of violet and blue light. */
export function wheel(site: Site, x: number, z: number, fx: number, fz: number): Span[] {
  const k = kitAt(site, x, z, fx, fz)
  const [r, hub, n] = [17, 19.5, 24]
  const p = (a: number, far: number, side = 0): P3 => [Math.cos(a) * far, hub + Math.sin(a) * far, side]
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2]
    const color = ['#9a50e6', '#4b6df0', '#7a48ea'][i % 3]
    k.beam(p(a, 1.4), p(a, r), 0.2, color, 'light')
    k.beam(p(a, r), p(b, r), 0.26, '#a45af0', 'light')
    k.beam(p(a, r * 0.62), p(b, r * 0.62), 0.12, '#5a7af5', 'light')
    k.box(Math.cos(a) * (r + 0.4), hub + Math.sin(a) * (r + 0.4) - 1.7, 0, 1.3, 1.5, 1.3, '#e1e3e4')
  }
  for (const s of [-1, 1]) for (const t of [-1, 1]) k.beam([t * 7.5, 0, s * 4], [0, hub, s * 1.2], 0.5, '#e1e3e2')
  k.beam([0, hub, -1.4], [0, hub, 1.4], 1.4, '#e0507a', 'light')
  return [upright(k, 2 * r + 4, hub + r + 2)]
}

export const hallSolids = (course: Course): Block[] => [solid(course, TOWER.x, TOWER.z, 0, 1, 40, 40, 38), solid(course, TOWER.x, TOWER.z + 20, 0, 1, 32, 14, 6), solid(course, 6, -109, -1, 0, 54, 22, 14)]
