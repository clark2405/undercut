import * as THREE from 'three'
import type { Course } from '../../engine/course'
import { addDeck } from '../crowd'
import type { Block } from '../env-buildings'
import type { Point } from '../env-road'
import type { Slice } from '../env-stands'
import { type Layer, layerOf } from '../env-textures'
import type { Builder } from '../mesh'
import { random } from '../textures'
import type { Grandstand } from './own'
import { depthOf, type Tier, topOf } from './terrace'

/** A roof as its cross-section: metres back from the front row and metres up, from the track to the back. */
export interface Roof {
  shape: readonly (readonly [back: number, up: number])[]
  color: string
  /** Its colour from below. */
  under: string
  /** The edge towards the track. */
  edge?: string
  thick?: number
  /** Posts at these metres back from the front row, this far apart. */
  posts?: readonly number[]
  gap?: number
  post?: string
  stout?: number
  /** Steel bars under the roof from post to post. */
  girders?: string
}

export interface Seating {
  tiers: Tier[]
  /** One colour, or the colour at a place: metres along, row from 0 to 1, deck. */
  seats: string | ((along: number, row: number, tier: number) => string)
  /** How many of the seats are taken, from 0 to 1. */
  full: number
  steps?: string
  /** The wall in front of the first row, and the two ends. Without a colour the ends are open steel frames, as on stands put up for a week. */
  front?: string
  ends?: string
  frame?: string
  back?: [color: string, layer: Layer]
  stairs?: string
  pitch?: number
  /** Colours that a share of the people here wear, on top of what the whole circuit wears (`fans` in env-places.ts). */
  shirts?: readonly string[]
  share?: number
  roof?: Roof
  /** Flags along the back row: their colours and metres between them. */
  flags?: [gap: number, ...colors: string[]]
  /** It goes up and down with the land, where the road beside it is on a slope. */
  follow?: boolean
}

export function block(course: Course, pts: THREE.Vector2[], h: number): Block {
  const low = pts.map((p) => course.survey(p.x, p.y))
  return { pts, h, base: Math.min(...low.map((s) => s.y)), away: low.map((s) => s.away), box: new THREE.Box2().setFromPoints(pts) }
}

/** Slices along a line of front rows given as x, z, x, z, with the back row `deep` metres to its left or right. */
export function along(line: readonly number[], deep: number, side: -1 | 1, step = 6): Slice[] {
  const pts = Array.from({ length: line.length / 2 }, (_, i) => new THREE.Vector3(line[i * 2], 0, line[i * 2 + 1]))
  const curve = pts.length > 2 ? new THREE.CatmullRomCurve3(pts) : new THREE.LineCurve3(pts[0], pts[1])
  const n = Math.max(2, Math.round(curve.getLength() / step))
  return Array.from({ length: n + 1 }, (_, i) => {
    const [p, t] = [curve.getPointAt(i / n), curve.getTangentAt(i / n)]
    return { near: new THREE.Vector2(p.x, p.z), far: new THREE.Vector2(p.x - t.z * side * deep, p.z + t.x * side * deep) }
  })
}

/** Slices beside the road, `off` metres from its middle. */
export function beside(course: Course, from: number, to: number, off: number, deep: number, step = 6): Slice[] {
  const line: number[] = []
  for (let lap = from; lap <= to + 1e-6; lap += (to - from) / 12) {
    const p = course.at((((lap / 100) % 1) + 1) % 1, off)
    line.push(p.x, p.z)
  }
  return along(line, deep, off < 0 ? -1 : 1, step)
}

const build = (run: Slice[], base: readonly number[], s: Seating, seed: number) => (out: Builder, crowd: Builder, bright: number) => {
  const next = random(seed)
  const c = (hex: string, by = 1) => new THREE.Color(hex).multiplyScalar(bright * by)
  const { tiers, full, roof, pitch = 1.05, share = 0.35 } = s
  const [step, front, stairs] = [c(s.steps ?? '#8f8a80'), c(s.front ?? '#b9bbb8'), c(s.stairs ?? '#a5a198')]
  const [back, layer] = s.back ?? ['#8b9094', 'truss']
  const hollow = c(s.steps ?? '#8f8a80', 0.35)
  const fans = s.shirts?.map((hex) => new THREE.Color(hex))
  const deep = depthOf(tiers)
  /** `d` metres back from the front row and `h` up, on the slice `i`, which may lie between two. */
  const at = (i: number, d: number, h: number): Point => {
    const [j, g] = [Math.floor(i), i % 1]
    const { near, far } = run[j]
    const long = near.distanceTo(far)
    const [x, y, z] = [near.x + ((far.x - near.x) * d) / long, base[j] + h, near.y + ((far.y - near.y) * d) / long]
    if (g < 1e-6) return [x, y, z]
    const [p, e, q] = at(j + 1, d, h)
    return [x + (p - x) * g, y + (e - y) * g, z + (q - z) * g]
  }
  const paints = new Map<string, THREE.Color>()
  const paint = (hex: string, by: number) => paints.get(hex + by) ?? paints.set(hex + by, c(hex, by)).get(hex + by)!
  let u = 0
  const ways = [0]
  for (let i = 0; i + 1 < run.length; i++) {
    const long = (run[i].near.distanceTo(run[i + 1].near) + run[i].far.distanceTo(run[i + 1].far)) / 2
    let [d, h] = [0, 0]
    tiers.forEach((t, k) => {
      out.kind = layerOf('plain')
      out.quad(at(i, d, k ? h : -1.5), at(i + 1, d, k ? h : -1.5), at(i + 1, d, h + t.lift), at(i, d, h + t.lift), front)
      h += t.lift
      if (t.walk) out.quad(at(i, d, h), at(i + 1, d, h), at(i + 1, d + t.walk, h), at(i, d + t.walk, h), step)
      d += t.walk
      d += t.deep
      h += t.rise
    })
    // A rail along the top, and what holds it all up behind.
    out.kind = layerOf('plain')
    out.quad(at(i, d, h), at(i + 1, d, h), at(i + 1, d, h + 1.1), at(i, d, h + 1.1), front)
    out.kind = layerOf(layer)
    const tall = Math.max(1, Math.round(h / 3.3)) / 2
    out.quad(at(i + 1, d + 0.1, -1.5), at(i, d + 0.1, -1.5), at(i, d + 0.1, h + 1.1), at(i + 1, d + 0.1, h + 1.1), c(back), [(u + long) / 12, 0, u / 12, 0, u / 12, tall, (u + long) / 12, tall])
    u += long
    ways.push(u)
  }
  const way = (i: number) => ways[Math.floor(i)] + (i % 1 ? (ways[Math.floor(i) + 1] - ways[Math.floor(i)]) * (i % 1) : 0)
  let [d0, h0] = [0, 0]
  tiers.forEach((t, k) => {
    const [first, floor] = [d0 + t.walk, h0 + t.lift]
    const rows = Math.max(3, Math.round(t.deep / pitch))
    addDeck(out, crowd, {
      slices: run.length - 1, along: way, rows, step: t.deep / rows, stairs: 3, stair: stairs, next,
      at: (i, back, up) => at(i, first + back, floor + up),
      rise: (r) => (r * t.rise) / rows,
      seat: (m, row) => paint(typeof s.seats === 'string' ? s.seats : s.seats(m, row, k), 1.1),
      floor: hollow,
      people: () => ({ full, ...(fans?.length && { fans: fans[Math.floor(next() * fans.length)], share }) }),
    })
    d0 = first + t.deep
    h0 = floor + t.rise
  })
  out.kind = layerOf('plain')
  /** How high the rows stand above the ground `d` metres back. */
  const slope = (d: number) => {
    let [from, h] = [0, 0]
    for (const t of tiers) {
      h += t.lift
      if (d <= from + t.walk + t.deep + 1e-6) return h + (Math.max(0, d - from - t.walk) / t.deep) * t.rise
      from += t.walk + t.deep
      h += t.rise
    }
    return h
  }
  for (const i of [0, run.length - 1]) {
    if (s.ends) {
      let [d, h] = [0, 0]
      for (const t of tiers) {
        h += t.lift
        const e = d + t.walk + t.deep
        out.quad(at(i, d, -1.5), at(i, e, -1.5), at(i, e, h + t.rise + 1.1), at(i, d + t.walk, h + 0.9), c(s.ends))
        d = e
        h += t.rise
      }
      continue
    }
    // Posts under the rows, braces between them, and a railing beside the last seats. All flat, as an end is seen from the side.
    const steel = c(s.frame ?? '#a2a8ab')
    const strut = (d0: number, h0: number, d1: number, h1: number, wide: number) => {
      const long = Math.hypot(d1 - d0, h1 - h0) || 1
      const [u, v] = [((h0 - h1) / long) * (wide / 2), ((d1 - d0) / long) * (wide / 2)]
      out.quad(at(i, d0 - u, h0 - v), at(i, d1 - u, h1 - v), at(i, d1 + u, h1 + v), at(i, d0 + u, h0 + v), steel)
    }
    const n = Math.max(2, Math.round(deep / 3.4))
    for (let k = 0; k <= n; k++) {
      const [d, e] = [(deep * k) / n, (deep * (k + 1)) / n]
      const [low, high] = [slope(d), slope(e)]
      strut(d, -1.5, d, low + 1.1, 0.13)
      if (k === n) break
      strut(d, low - 0.12, e, high - 0.12, 0.32)
      strut(d, low + 1.05, e, high + 1.05, 0.1)
      if (high > 1.8) strut(d, k % 2 ? low - 0.2 : 0.1, e, k % 2 ? 0.1 : high - 0.2, 0.09)
    }
  }
  const bar = (a: Point, b: Point, wide: number, color: THREE.Color) => {
    const way = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const p = new THREE.Vector3(0, 1, 0).cross(way)
    if (p.length() < 1e-3 * way.length()) p.set(1, 0, 0)
    p.setLength(wide / 2)
    const q = way.clone().cross(p).setLength(wide / 2)
    for (const w of [p, q]) out.quad([a[0] - w.x, a[1] - w.y, a[2] - w.z], [a[0] + w.x, a[1] + w.y, a[2] + w.z], [b[0] + w.x, b[1] + w.y, b[2] + w.z], [b[0] - w.x, b[1] - w.y, b[2] - w.z], color)
  }
  const mark = (gap: number, each: (i: number) => void) => {
    const n = Math.max(1, Math.round((run.length - 1) / Math.max(1, Math.round(gap / (u / (run.length - 1))))))
    for (let k = 0; k <= n; k++) each(Math.round(((run.length - 1) * k) / n))
  }
  if (roof) {
    const { shape, thick = 0.3 } = roof
    const [top, under, edge, steel] = [c(roof.color), c(roof.under), c(roof.edge ?? roof.color), c(roof.post ?? '#8b9196')]
    const heightAt = (d: number) => {
      const j = Math.max(1, shape.findIndex(([x]) => x >= d))
      const [[x0, y0], [x1, y1]] = [shape[j - 1], shape[j]]
      return y0 + ((y1 - y0) * (d - x0)) / (x1 - x0)
    }
    const [first, last] = [shape[0], shape[shape.length - 1]]
    for (let i = 0; i + 1 < run.length; i++) {
      for (let j = 0; j + 1 < shape.length; j++) {
        const [[x0, y0], [x1, y1]] = [shape[j], shape[j + 1]]
        out.quad(at(i, x0, y0), at(i + 1, x0, y0), at(i + 1, x1, y1), at(i, x1, y1), top)
        out.quad(at(i, x0, y0 - thick), at(i + 1, x0, y0 - thick), at(i + 1, x1, y1 - thick), at(i, x1, y1 - thick), under)
      }
      for (const [x, y] of [first, last]) out.quad(at(i, x, y - thick - 0.15), at(i + 1, x, y - thick - 0.15), at(i + 1, x, y + 0.03), at(i, x, y + 0.03), edge)
    }
    for (const i of [0, run.length - 1]) for (let j = 0; j + 1 < shape.length; j++) {
      const [[x0, y0], [x1, y1]] = [shape[j], shape[j + 1]]
      out.quad(at(i, x0, y0 - thick - 0.1), at(i, x1, y1 - thick - 0.1), at(i, x1, y1 + 0.03), at(i, x0, y0 + 0.03), edge)
    }
    const wide = roof.stout ?? 0.16
    mark(roof.gap ?? 6, (i) => {
      for (const d of roof.posts ?? []) bar(at(i, d, -0.5), at(i, d, heightAt(d) - thick), wide, steel)
      if (!roof.girders) return
      const g = c(roof.girders)
      const low = Math.min(first[1], last[1]) - thick - 0.25
      bar(at(i, first[0] + 0.1, low), at(i, last[0] - 0.1, low), 0.14, g)
      for (let j = 1; j + 1 < shape.length; j++) {
        const [x, y] = shape[j]
        bar(at(i, x, low), at(i, x, y - thick), 0.12, g)
      }
    })
  }
  if (s.flags) {
    const [gap, ...colors] = s.flags
    const h = topOf(tiers) + 1
    let k = 0
    mark(gap, (i) => {
      const [a, b] = [at(i, deep, h), at(i, deep, h + 5.2)]
      bar(a, b, 0.1, c('#e8e8e6'))
      const w = i + 1 < run.length ? run[i + 1].near.clone().sub(run[i].near).setLength(1) : run[i].near.clone().sub(run[i - 1].near).setLength(1)
      out.quad([b[0], b[1] - 3.4, b[2]], [b[0] + w.x, b[1] - 3.5, b[2] + w.y], [b[0] + w.x * 1.1, b[1] - 0.1, b[2] + w.y * 1.1], b, c(colors[k++ % colors.length]))
    })
  }
}

/** A grandstand along these slices, from its front row to its back row. */
export function grandstand(course: Course, run: Slice[], s: Seating, seed = 7): Grandstand {
  // Seats keep their own depth, whatever the outline on the map says.
  const deep = depthOf(s.tiers)
  const fitted = run.map(({ near, far }) => ({ near, far: near.clone().add(far.clone().sub(near).setLength(deep)) }))
  const pts = [...fitted.map((r) => r.near), ...fitted.map((r) => r.far).reverse()]
  const tall = topOf(s.tiers)
  const b = block(course, pts, Math.max(tall + 1, ...(s.roof?.shape ?? []).map(([, h]) => h)))
  const feet = fitted.map(({ near, far }) => (s.follow ? Math.min(course.survey(near.x, near.y).y, course.survey(far.x, far.y).y) : b.base))
  const climb = Math.max(...feet) - b.base
  b.h += climb
  return { block: b, plan: { runs: [fitted], base: b.base, tall: tall + climb, roofed: !!s.roof, own: build(fitted, feet, s, seed) } }
}

/** Decks of seats `deep` metres deep that rise `rise` metres behind a front wall. */
export const deck = (deep: number, rise: number, lift = 1.2, walk = 0.8): Tier => ({ lift, walk, deep, rise })
