import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import type { Slice } from '../env-stands'
import type { Kit, P3 } from '../landmark-kit'
import type { PitTools } from '../pit-building'
import type { Site } from './own'
import { front, kitAt, type Pair, R, write } from './parts'
import { people, pitHouse, sheet, solid } from './pieces'

/** What Sepang has built: the roofs of leaves over the main stand, the great flower at its tip, the vaults of steel and the pits. */

const [WHITE, STEEL, GREY] = ['#e4e6e6', '#7f8482', '#b3b8ba']
/** The cloth of the roofs seen from below, and the steel that carries it. */
const [SHADE, DARK] = ['#6b6250', '#3d4244']

/** The middle of the flower. */
export const FLOWER = { x: 429, z: 111 }

const spanOver = (run: readonly Slice[], from: number, to: number, low: number, high: number): Span => {
  const [a, b] = [run[0], run[run.length - 1]]
  return { a: a.near.clone().lerp(a.far, (from + to) / 2), b: b.near.clone().lerp(b.far, (from + to) / 2), wide: a.near.distanceTo(a.far) * (to - from), low, high }
}

/** Leaves of cloth side by side over a straight stand: each is an arch between two white ribs whose tips reach out over the seats, below a row of white masts. */
export function leaves(site: Site, run: readonly Slice[], bays: number, { front: high, back: low, out = 0.06, to = 1.14 }: { front: number; back: number; out?: number; to?: number }): Span {
  const [a, b] = [run[0], run[run.length - 1]]
  const base = site.course.survey((a.near.x + b.near.x) / 2, (a.near.y + b.near.y) / 2).y
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  const p = (u: number, f: number, up = 0, arch = 0): P3 => {
    const g = -out + (to + out) * f + (1 - f) * arch * 0.1
    const [nx, nz] = [a.near.x + (b.near.x - a.near.x) * u, a.near.y + (b.near.y - a.near.y) * u]
    const [fx, fz] = [a.far.x + (b.far.x - a.far.x) * u, a.far.y + (b.far.y - a.far.y) * u]
    return [nx + (fx - nx) * g, base + high + (low - high) * Math.max(0, f) ** 0.8 + up + arch * 1.9 * (1 - f * 0.45), nz + (fz - nz) * g]
  }
  const [parts, deep] = [4, 3]
  for (let i = 0; i < bays; i++) {
    const at = (j: number, f: number, up = 0) => p((i + j / parts) / bays, f, up, Math.sin((j / parts) * Math.PI))
    for (let j = 0; j < parts; j++) for (let e = 0; e < deep; e++) {
      const [f, g] = [e / deep, (e + 1) / deep]
      sheet(k, [at(j, f), at(j + 1, f), at(j + 1, g), at(j, g)], j === 0 || j === 3 ? '#d5d8d7' : WHITE)
      sheet(k, [at(j, f, -0.15), at(j + 1, f, -0.15), at(j + 1, g, -0.15), at(j, g, -0.15)], j === 0 || j === 3 ? '#5b5344' : SHADE, false)
    }
  }
  for (let i = 0; i <= bays; i++) {
    const u = i / bays
    // Dark steel under each rib: a bar below it and struts between the two.
    for (let e = 0; e < 4; e++) {
      const [f, g] = [0.04 + e * 0.2, 0.24 + e * 0.2]
      const low = (x: number) => -0.5 - 1.5 * Math.sin(((x - 0.04) / 0.8) * Math.PI)
      flat(k, p(u, f, low(f)), p(u, g, low(g)), 0.26, DARK)
      flat(k, p(u, f, low(f)), p(u, (f + g) / 2, -0.3), 0.16, DARK)
      flat(k, p(u, (f + g) / 2, -0.3), p(u, g, low(g)), 0.16, DARK)
    }
    // The rib, a strut from the wall behind the seats, and a mast with its stays, which cross from bay to bay.
    k.beam(p(u, -0.03, 0.1), p(u, 1, -0.3), 0.5, WHITE)
    k.beam([p(u, 0.8)[0], base + 10.5, p(u, 0.8)[2]], p(u, 0.97, -0.5), 0.5, WHITE)
    const top = p(u, 0.74, 7.4)
    k.beam(p(u, 0.8), top, 0.75, WHITE)
    k.beam(p(u, 0.99, -0.3), top, 0.5, WHITE)
    k.beam(p(u, 0.26, 0.2), top, 0.42, WHITE)
    if (i < bays) {
      k.beam(top, p((i + 1) / bays, 0.74, 7.4), 0.34, WHITE)
      k.beam(top, p((i + 1) / bays, 0.96), 0.3, WHITE)
    }
    // Long banners hang between the struts, towards the square.
    if (i < bays && i % 2) {
      const [x0, x1] = [(i + 0.2) / bays, (i + 0.5) / bays]
      const four = [p(x0, 1.1, -7), p(x1, 1.1, -7), p(x1, 1.07, -1.6), p(x0, 1.07, -1.6)] as const
      const color = ['#12857a', '#e4e6e6', '#1f5fa8'][(i >> 1) % 3]
      k.quad(four[0], four[1], four[2], four[3], color)
      k.quad(four[3], four[2], four[1], four[0], color)
    }
  }
  return spanOver(run, -out, to, base + low - 1, base + high + 8)
}

/** The front of the upper deck, which hangs over the rows below it, and the wall to the square behind the stand: panels, stairs and open floors. */
export function gallery(site: Site, run: readonly Slice[], edge: number, inner: number, floor: number, bays: number) {
  const [a, b] = [run[0], run[run.length - 1]]
  const base = run.reduce((sum, s) => sum + site.course.survey(s.near.x, s.near.y).y, 0) / run.length
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  const p = (u: number, f: number, y: number): P3 => {
    const on = (q: 'x' | 'y') => {
      const [n, e] = [a.near[q] + (b.near[q] - a.near[q]) * u, a.far[q] + (b.far[q] - a.far[q]) * u]
      return n + (e - n) * f
    }
    return [on('x'), base + y, on('y')]
  }
  const wall = (u: number, v: number, f: number, y0: number, y1: number, color: string, out: 1 | -1) => {
    // Seen from the road, or from behind.
    const four = [p(u, f, y0), p(v, f, y0), p(v, f, y1), p(u, f, y1)] as const
    const way = a.near.clone().sub(a.far)
    const facing = (b.near.x - a.near.x) * way.y - (b.near.y - a.near.y) * way.x > 0 === out > 0
    if (facing) k.quad(four[0], four[1], four[2], four[3], color)
    else k.quad(four[1], four[0], four[3], four[2], color)
  }
  const n = Math.round(bays / 4)
  for (let i = 0; i < n; i++) {
    const [u, v] = [i / n, (i + 1) / n]
    // A slim edge with people right behind its rail, which hides none of them, and dark concrete under it.
    wall(u, v, edge, floor - 0.45, floor + 0.3, '#b4b9b6', 1)
    for (const up of [0.65, 1.05]) flat(k, p(u, edge, floor + up), p(v, edge, floor + up), 0.07, '#2b3033')
    sheet(k, [p(u, edge, floor - 0.55), p(v, edge, floor - 0.55), p(v, inner, floor - 0.5), p(u, inner, floor - 0.5)], '#34393b', false)
    for (const [y0, y1, color, f] of [[-1, 4.3, '#bcc0be', 1.02], [4.3, 5.2, '#dcdedc', 1.025], [5.2, 9.9, '#33383a', 1.02], [9.9, 11.4, '#dcdedc', 1.03], [11.4, 17, '#4a4e4e', 1.02]] as const) wall(u, v, f, y0, y1, color, -1)
    for (const [back, up] of [[0.015, 0.3], [0.05, 0.7], [0.085, 1.15]] as const) people(site, p(u, edge + back, floor + up), p(v, edge + back, floor + up), i * 5 + Math.round(back * 100), undefined, 0.9)
    const m = (u + v) / 2
    wall(m - 0.1 / n, m + 0.1 / n, 1.027, 0, 3, '#43494b', -1)
    k.beam(p(m - 0.3 / n, 1.12, 0), p(m + 0.08 / n, 1.06, 5), 1.1, '#c8cbc9')
  }
  // The ends under the upper deck lie in the dark.
  for (const [u, s] of [[0.0006, -1], [0.9994, 1]] as const) for (const t of [s, -s]) {
    const four = [p(u, edge, floor - 0.5), p(u, 0.42, -1), p(u, 1, -1), p(u, 1, floor - 0.5)] as const
    if (t > 0) k.quad(four[0], four[1], four[2], four[3], '#24292b')
    else k.quad(four[3], four[2], four[1], four[0], '#24292b')
  }
  for (let i = 0; i <= bays; i++) k.beam(p(i / bays, 1.035, -1), p(i / bays, 1.035, 10), 0.5, '#d3d6d4')
}

/** A thin bar of steel, flat and upright, seen from both sides. */
export const flat = (k: Kit, a: P3, b: P3, thick: number, color: string) => {
  const q: [P3, P3, P3, P3] = [[a[0], a[1] - thick / 2, a[2]], [b[0], b[1] - thick / 2, b[2]], [b[0], b[1] + thick / 2, b[2]], [a[0], a[1] + thick / 2, a[2]]]
  k.quad(q[0], q[1], q[2], q[3], color)
  k.quad(q[3], q[2], q[1], q[0], color)
}

/** White vaults on a grid of steel: each bay is an arch along the stand, between posts like trees behind the seats and thin ones before them, with masts on top. */
export function vaults(site: Site, run: readonly Slice[], bays: number, { front: high, back: low, top, lift = 0, out = 0.12, to = 1.06, rise = 4, thick = 2.9, masts = 9, color = WHITE, under = '#5f6466', posts = true, open = false }: { front: number; back: number; /** Height of the back row, where the posts stand. */ top: number; lift?: number; out?: number; to?: number; rise?: number; thick?: number; masts?: number; color?: string; under?: string; posts?: boolean; /** Whether the steel under the skin is seen. */ open?: boolean }): Span[] {
  const n = run.length - 1
  const base = run.reduce((sum, s) => sum + site.course.survey(s.near.x, s.near.y).y, 0) / run.length + lift
  const k = kitAt(site, 0, 0, 0, 1, site.bright, 0)
  const p = (u: number, f: number, up: number): P3 => {
    const [i, r] = [Math.min(n - 1, Math.floor(u * n)), 0]
    const g = u * n - i + r
    const d = -out + (to + out) * f
    const [s, t] = [run[i], run[i + 1]]
    const on = (q: 'x' | 'y') => {
      const [m, e] = [s.near[q] + (t.near[q] - s.near[q]) * g, s.far[q] + (t.far[q] - s.far[q]) * g]
      return m + (e - m) * d
    }
    return [on('x'), base + up, on('y')]
  }
  const arch = (j: number) => Math.sin((j / 6) * Math.PI)
  const skin = (i: number, j: number, f: number) => p((i + j / 6) / bays, f, high + (low - high) * f + arch(j) * rise + Math.sin(f * Math.PI) * 1.1)
  const belly = (i: number, j: number, f: number) => p((i + j / 6) / bays, f, high + (low - high) * f + arch(j) * (rise - thick) - 0.25 + Math.sin(f * Math.PI) * 0.4)
  for (let i = 0; i < bays; i++) {
    for (let j = 0; j < 6; j++) {
      for (const [f, g] of [[0, 0.5], [0.5, 1]]) {
        sheet(k, [skin(i, j, f), skin(i, j + 1, f), skin(i, j + 1, g), skin(i, j, g)], color)
        // Over the stands the steel hangs open under the dark skin; over the pits it is closed.
        if (open) sheet(k, [skin(i, j, f), skin(i, j + 1, f), skin(i, j + 1, g), skin(i, j, g)].map(([x, y, z]): P3 => [x, y - 0.12, z]) as [P3, P3, P3, P3], j % 2 ? '#4d5254' : '#565b5d', false)
        else sheet(k, [belly(i, j, f), belly(i, j + 1, f), belly(i, j + 1, g), belly(i, j, g)], j % 2 ? under : '#555a5c', false)
        if (open && j) for (const [q, r] of [[belly(i, j, f), skin(i, j, (f + g) / 2)], [skin(i, j, (f + g) / 2), belly(i, j, g)]]) flat(k, q, r, 0.2, '#a4a9a8')
      }
      if (open && j < 5) for (const f of [0.25, 0.5, 0.75, 1]) flat(k, j % 2 ? skin(i, j, f) : belly(i, j, f), j % 2 ? belly(i, j + 1, f) : skin(i, j + 1, f), 0.2, '#a4a9a8')
      // The lens of steel at the front edge.
      k.beam(belly(i, j, 0), belly(i, j + 1, 0), 0.24, STEEL)
      k.beam(skin(i, j, 0), skin(i, j + 1, 0), 0.3, '#d3d6d5')
      if (j < 5) k.beam(j % 2 ? skin(i, j + 1, 0) : belly(i, j, 0.004), j % 2 ? belly(i, j + 2 > 6 ? 6 : j + 1, 0) : skin(i, j + 1, 0), 0.14, STEEL)
      if (j) k.beam(belly(i, j, 0), belly(i, j, 1), 0.2, '#9a9e9d')
    }
    k.beam(belly(i, 0, 0.5), belly(i, 6, 0.5), 0.22, '#9a9e9d')
  }
  for (let i = 0; i <= bays; i++) {
    const u = i / bays
    const rib = (f: number, up = 0) => p(u, f, high + (low - high) * f + up)
    k.beam(rib(0), rib(1), 0.5, '#9a9e9d')
    if (posts) {
      for (const [f, g] of [[0.72, 0.55], [0.84, 0.95]]) {
        k.beam(p(u, f, top * (f - 0.1)), rib(g), 0.5, STEEL)
        k.beam(p(Math.min(1, u + 0.012), f, top * (f - 0.1)), rib(g), 0.3, STEEL)
      }
      k.beam(p(u, 0.09, 0), rib(0.09), 0.3, WHITE)
    }
    if (!masts) continue
    const tip = rib(0.72, masts)
    if (masts > 5) for (let j = 1; j < 4; j++) {
      // Rungs between the two legs.
      const on = (s: number): P3 => {
        const q = p(Math.min(1, Math.max(0, u + s)), 0.74, high + (low - high) * 0.74)
        return [q[0] + ((tip[0] - q[0]) * j) / 4, q[1] + ((tip[1] - q[1]) * j) / 4, q[2] + ((tip[2] - q[2]) * j) / 4]
      }
      flat(k, on(-0.012), on(0.012), 0.2, WHITE)
    }
    for (const s of [-0.012, 0.012]) k.beam(p(Math.min(1, Math.max(0, u + s)), 0.74, high + (low - high) * 0.74), tip, 0.46, WHITE)
    for (const [f, du] of [[0.08, -0.35], [0.08, 0.35], [0.98, 0]] as const) {
      const v = u + du / bays
      if (v >= 0 && v <= 1) k.beam(tip, p(v, f, high + (low - high) * f + (du ? rise * 0.9 : 0)), 0.2, WHITE)
    }
  }
  const spans: Span[] = []
  for (let i = 0; i < n; i += 4) spans.push(spanOver(run.slice(i, i + 5), -out, to, base + Math.min(high, low) - 1, base + Math.max(high, low) + rise + 1))
  return spans
}

/** The flower at the tip of the stand: petals of cloth on white ribs, like an umbrella blown inside out, over rings of seats, with a ball of hoops and the flag of Malaysia on top. */
export function flower(site: Site): Span[] {
  const k = kitAt(site, FLOWER.x, FLOWER.z)
  const many = 20
  const polar = (a: number, r: number, y: number): P3 => [Math.cos(a) * r, y, Math.sin(a) * r]
  const rim = 42
  // They rise steeply from the stem, level out and droop a little at the rim.
  const height = (r: number) => 24 + 8.6 * Math.sin((r / rim) * 1.95)
  const petal = (i: number, j: number, e: number, up = 0) => {
    const arch = Math.sin((j / 4) * Math.PI)
    const f = [0.1, 0.4, 0.72, 1][e]
    const r = rim * f - arch * f * f * 3.4
    return polar(((i + j / 4) / many) * Math.PI * 2, r, height(rim * f) + arch * f * 1.9 + up)
  }
  for (let i = 0; i < many; i++) {
    for (let j = 0; j < 4; j++) for (let e = 0; e < 3; e++) {
      const four = (up: number) => [petal(i, j, e, up), petal(i, j + 1, e, up), petal(i, j + 1, e + 1, up), petal(i, j, e + 1, up)] as const
      sheet(k, four(0), j === 0 || j === 3 ? '#d5d8d7' : WHITE)
      sheet(k, four(-0.15), j === 0 || j === 3 ? '#5b5344' : SHADE, false)
    }
    const a = (i / many) * Math.PI * 2
    for (const [r0, r1] of [[6, 18], [18, 30], [30, 41]] as const) flat(k, polar(a, r0, height(r0) - 1.1), polar(a, r1, height(r1) - (r1 > 40 ? 0.4 : 1.1)), 0.5, DARK)
    k.beam(polar(a, 4.6, 23.6), polar(a, rim + 1, height(rim) + 0.1), 0.62, '#dcdedd')
    k.beam(polar(a, 2, 38.5), polar(a, rim * 0.62, height(rim * 0.62) + 0.3), 0.34, WHITE)
  }
  // A second, smaller ring of petals below, between the lookout and the upper seats.
  const [few, low] = [16, (r: number) => 18.6 + 3.4 * Math.sin((r / 29) * 1.8)]
  for (let i = 0; i < few; i++) {
    for (let j = 0; j < 4; j++) for (const [r0, r1] of [[7, 19], [19, 29]] as const) {
      const q = (jj: number, r: number, up: number): P3 => {
        const arch = Math.sin((jj / 4) * Math.PI)
        const f = r / 29
        return polar(((i + jj / 4) / few) * Math.PI * 2 + 0.1, r - arch * f * f * 2.6, low(r) + arch * f * 1.4 + up)
      }
      const four = (up: number) => [q(j, r0, up), q(j + 1, r0, up), q(j + 1, r1, up), q(j, r1, up)] as const
      sheet(k, four(0), WHITE)
      sheet(k, four(-0.15), j === 0 || j === 3 ? '#5b5344' : SHADE, false)
    }
    const a = (i / few) * Math.PI * 2 + 0.1
    k.beam(polar(a, 5, 17.6), polar(a, 29.6, low(29)), 0.5, '#dcdedd')
  }
  // The stem, which spreads to carry the lookout.
  k.cylinder(0, 0, 0, 5.2, 25, '#d9dbd8', 20)
  k.round(0, 10.2, 0, [[5.2, 0], [12, 2.6]], '#4b5052', 24)
  // Both decks stand out to the sides about as far as the long stand, with a flatter front at the tip, packed with people up to the rail.
  for (const [wide, nose, y, deep] of [[19.5, 15, 13.1, 5], [26.5, 21, 7.3, 7]] as const) {
    const on = (a: number, back: number, up: number): P3 => polar(a, Math.min(wide, nose / Math.max(0.1, Math.cos(a + 0.11))) - back, y + up)
    const n = Math.round(wide * 1.5)
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2]
      sheet(k, [on(a, 0, 0), on(b, 0, 0), on(b, 9, -0.25), on(a, 9, -0.25)], '#2c3134', false)
      k.quad(on(b, 0, 0), on(a, 0, 0), on(a, 0, 0.6), on(b, 0, 0.6), '#8f9492')
      const back = deep * 1.05 + 0.3
      sheet(k, [on(a, 0, 0.6), on(b, 0, 0.6), on(b, back, 0.6 + back * 0.42), on(a, back, 0.6 + back * 0.42)], '#3b4042')
      k.quad(on(b, back, 0.6 + back * 0.42), on(a, back, 0.6 + back * 0.42), polar(a, 5.2, y + 0.6 + back * 0.42), polar(b, 5.2, y + 0.6 + back * 0.42), '#3b4042')
      // A dark wall closes the gap between the ring of seats and the floor above it.
      if (deep > 5) k.quad(polar(b, 19.1, 5.5), polar(a, 19.1, 5.5), polar(a, 19.1, y), polar(b, 19.1, y), '#24292b')
      for (let row = 0; row < deep; row++) people(site, k.at(on(b, 0.4 + row * 1.05, 0.66 + row * 0.45)), k.at(on(a, 0.4 + row * 1.05, 0.66 + row * 0.45)), i * 3 + row * 11, undefined, 0.95)
      for (const up of [1.1, 1.65]) flat(k, on(b, 0.1, up), on(a, 0.1, up), 0.07, '#2b3033')
      if (i % 9 < 2) k.quad(on(b, -0.05, 0.5), on(a, -0.05, 0.5), on(a, -0.05, 1.6), on(b, -0.05, 1.6), '#b3202b')
    }
  }
  k.cylinder(0, 30, 0, 3, 6, WHITE, 14, 'plain', 2.2)
  k.cylinder(0, 36, 0, 2.2, 4, '#aeb6ba', 14, 'plain', 1)
  const [ball, mid] = [2.5, 42.4]
  for (let i = 0; i < 5; i++) {
    const turn = (i / 5) * Math.PI
    k.path(Array.from({ length: 13 }, (_, j): P3 => {
      const t = (j / 12) * Math.PI * 2
      return [Math.cos(t) * ball * Math.cos(turn), mid + Math.sin(t) * ball, Math.cos(t) * ball * Math.sin(turn)]
    }), 0.13, '#c9cecf')
  }
  for (const h of [-1.4, 0, 1.4]) k.path(Array.from({ length: 13 }, (_, j) => polar((j / 12) * Math.PI * 2, Math.sqrt(ball * ball - h * h), mid + h)), 0.13, '#c9cecf')
  k.box(0, 40, 0, 0.3, 14, 0.3, WHITE)
  banner(site, k.at([0, 0, 0]), 50.4, 6, 3.4)
  const spot = (x: number) => new THREE.Vector2(FLOWER.x + x, FLOWER.z)
  return [
    { a: spot(-rim), b: spot(rim), wide: rim * 2, low: k.s.y + 23, high: k.s.y + 36 },
    { a: spot(-16), b: spot(16), wide: 32, low: k.s.y, high: k.s.y + 20 },
    { a: spot(-22), b: spot(22), wide: 44, low: k.s.y + 5.4, high: k.s.y + 20 },
    { a: spot(-4), b: spot(4), wide: 8, low: k.s.y + 20, high: k.s.y + 54 },
  ]
}

/** The flag of Malaysia: `p` gives the place of a point across and up, from 0 to 1. */
export function malaysia(quad: (a: P3, b: P3, c: P3, d: P3, color: string) => void, p: (u: number, v: number, lift: number) => P3, wave = 1) {
  const patch = (u0: number, v0: number, u1: number, v1: number, color: string, lift: number) => {
    for (let i = 0; i < wave; i++) {
      const [a, b] = [u0 + ((u1 - u0) * i) / wave, u0 + ((u1 - u0) * (i + 1)) / wave]
      quad(p(a, v0, lift), p(b, v0, lift), p(b, v1, lift), p(a, v1, lift), color)
    }
  }
  for (let i = 0; i < 14; i++) {
    const v = 1 - (i + 1) / 14
    patch(i < 8 ? 0.5 : 0, v, 1, v + 1 / 14, i % 2 ? '#ecebe6' : '#c3202c', 0)
  }
  patch(0, 6 / 14, 0.5, 1, '#1d2c70', 0)
  // The moon and the sun with its fourteen points.
  const disc = (cu: number, cv: number, r: number, color: string, lift: number, points = 0) => {
    const n = points ? points * 2 : 18
    const q = (j: number): P3 => {
      const [t, s] = [(j / n) * Math.PI * 2, points && j % 2 ? r * 0.55 : r]
      return p(cu + (Math.cos(t) * s) / 2, cv + Math.sin(t) * s, lift)
    }
    for (let j = 0; j < n; j++) quad(p(cu, cv, lift), q(j), q(j + 1), p(cu, cv, lift), color)
  }
  disc(0.2, 0.715, 0.21, '#e6c52c', 0.05)
  disc(0.23, 0.715, 0.18, '#1d2c70', 0.1)
  disc(0.31, 0.715, 0.15, '#e6c52c', 0.15, 14)
}

function banner(site: Site, [x, y, z]: P3, up: number, wide: number, tall: number) {
  const k = kitAt(site, x, z, 0.3, 0.95, site.bright * 1.2, y)
  for (const s of [1, -1]) {
    malaysia((a, b, c, d, color) => (s > 0 ? k.quad(a, b, c, d, color) : k.quad(d, c, b, a, color)),
      (u, v, lift) => [0.2 + u * wide, up + v * tall - u * u * 0.9, Math.sin(u * 6) * 0.5 * u + lift * s], 3)
  }
}

/** The pits: a low band over the garages, a floor of dark glass between grey panels, and terraces above it. */
export function pits(tools: PitTools) {
  pitHouse(tools, { floors: [{ tall: 4.3, out: 1.2 }, { tall: 4.4, out: 2.8 }], wall: GREY, slab: '#c3c8ca', sill: '#1f3566', glass: '#1d262b', post: '#8e9497', roof: '#9a9fa0', porch: 3.4, full: 0.85, eave: 0 })
}

/** Dark vaults in a row over the top terrace of the pits. */
export const pitRoofs = (site: Site): Span[] => vaults(site, front([[92, 79.5], [-196, 101]], 25, R), 18, { front: 16.4, back: 17.4, top: 13, out: 0.14, to: 0.9, rise: 1.3, thick: 1, masts: 3.2, color: '#8f979b', under: '#3f4447', posts: false })

/** Race control at the start line: grey panels and dark glass on four floors, with a dark roof on one end and a tower behind it, and the diamond that frames the rostrum. */
export function control(site: Site): Span[] {
  const k = kitAt(site, 121, 64, 0.088, 0.996)
  const [w, d] = [42, 27]
  const floor = (y: number, h: number, wall: string, layer: 'plain' | 'suite' = 'plain', out = 0, from = -w / 2, to = w / 2) => k.box((from + to) / 2, y, out / 2, to - from, h, d + out, wall, layer, '#a4a9aa')
  floor(0, 4.4, '#1f3566')
  floor(4.4, 3.6, '#232c31', 'suite', 0.4, -w / 2, 4)
  floor(4.4, 4.2, '#a9aeb0', 'plain', 0, 4, w / 2)
  for (let i = 0; i < 4; i++) k.quad([7 + i * 3.6, 5.6, d / 2 + 0.06], [9.6 + i * 3.6, 5.6, d / 2 + 0.06], [9.6 + i * 3.6, 7.4, d / 2 + 0.06], [7 + i * 3.6, 7.4, d / 2 + 0.06], '#2b363c')
  floor(8, 1.3, '#c3c8ca', 'plain', 1.6)
  floor(9.3, 3.5, '#3a4247', 'suite', -2.4)
  floor(12.8, 1, '#c3c8ca', 'plain', 2)
  for (let i = 0; i <= 10; i++) k.box(-w / 2 + 0.3 + i * (w / 10.15), 9.3, d / 2 + 0.6, 0.25, 3.5, 0.25, '#9ba1a3')
  // Its roof on one end, an arch of dark steel on posts, and the tower with its aerials.
  const run: readonly Pair[] = [[103, 80.5], [121, 79]]
  const roof = vaults(site, front(run, 24, -1), 1, { front: 18.2, back: 20.4, top: 13, out: 0.16, to: 1, rise: 3, thick: 1.6, masts: 0, color: '#575d60', under: '#33383b', posts: false })
  for (const [x, z] of [[-17, 8], [-1, 8], [-17, -8], [-1, -8]]) k.box(x, 13.8, z, 0.5, 6, 0.5, '#6d7376')
  k.box(-9, 0, -9, 6.4, 27, 6.4, '#b9bcba')
  for (const y of [20.5, 23.2]) k.box(-9, y, -9, 8.6, 0.5, 8.6, '#8f9597')
  for (const s of [-1, 1]) k.quad([-9 - 2.4 * s, 21.4, -9 + 3.26 * s], [-9 + 2.4 * s, 21.4, -9 + 3.26 * s], [-9 + 2.4 * s, 25.8, -9 + 3.26 * s], [-9 - 2.4 * s, 25.8, -9 + 3.26 * s], '#1b2126', 'screen')
  for (const [x, z, h] of [[-11, -11, 6], [-7, -11, 7.5], [-11, -7, 5], [-7, -7, 8], [-9, -9, 9]]) k.box(x, 27, z, 0.16, h, 0.16, '#8f9597')
  const diamond = (x: number, y: number, r: number, z: number, color: string, layer: 'plain' | 'screen' = 'plain') => k.quad([x, y - r, z], [x + r, y, z], [x, y + r, z], [x - r, y, z], color, layer)
  const face = d / 2 + 2.4
  k.box(-22, 4.6, d / 2 + 0.9, 14, 9.4, 1.4, '#1a1d20')
  diamond(-19.6, 11.8, 5.2, face + 0.4 - 1.2, '#26365f')
  diamond(-22, 9.6, 5.6, face + 0.4 - 1, '#d9452f')
  diamond(-22, 9.6, 4.9, face + 0.4 - 0.9, '#e9e6e0')
  diamond(-22, 9.6, 4.5, face + 0.4 - 0.8, '#15181c')
  write(site, 'SEPANG', 1.5, '#f0efe9', (u, v) => k.at([-22 + u, 9 + v, face + 0.4 - 0.7]))
  const [p, q] = [k.at([-w / 2, 0, 0]), k.at([w / 2, 0, 0])]
  return [...roof, { a: new THREE.Vector2(p[0], p[2]), b: new THREE.Vector2(q[0], q[2]), wide: d, low: k.s.y, high: k.s.y + 15 }]
}

/** The house by the gate: white floors with glass under a great sloping roof on posts. */
export function gateHouse(site: Site) {
  const k = kitAt(site, -604, 251, 0.14, 0.99)
  k.box(0, 0, 0, 46, 8.4, 34, '#dadddc', 'office', '#b6babb')
  k.box(12, 8.4, 2, 18, 3.6, 20, '#dadddc', 'suite', '#b6babb')
  const p = (x: number, z: number): P3 => [x, 16.4 + z * 0.1 + x * 0.05, z]
  for (const s of [true, false]) sheet(k, [p(-29, -23), p(29, -23), p(29, 23), p(-29, 23)].map(([x, y, z]): P3 => [x, y - (s ? 0 : 0.7), z]) as unknown as [P3, P3, P3, P3], s ? WHITE : '#b9bdbd', s)
  k.path([p(-29, -23), p(29, -23), p(29, 23), p(-29, 23), p(-29, -23)].map(([x, y, z]): P3 => [x, y - 0.35, z]), 0.8, '#d3d6d5')
  for (const x of [-26, 0, 26]) for (const z of [-20, 20]) k.box(x, 0, z, 0.7, 16 + z * 0.1 + x * 0.05, 0.7, '#cdd1d1')
}

export const hallSolids = (course: Course): Block[] => [
  solid(course, FLOWER.x, FLOWER.z, 0, 1, 24, 24, 26),
  solid(course, 121, 64, 0.088, 0.996, 42, 27, 14),
  solid(course, -604, 251, 0.14, 0.99, 48, 36, 16),
]
