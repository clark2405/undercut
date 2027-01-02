import * as THREE from 'three'
import type { Course } from '../../engine/course'
import { addDeck } from '../crowd'
import type { Slice } from '../env-stands'
import { layerOf } from '../env-textures'
import type { Builder } from '../mesh'
import { random } from '../textures'
import type { Grandstand } from './own'
import { block, front, type Pair, patches, R } from './parts'

/** The stands of Montreal: benches of bare aluminium on open scaffolding, which is put up for the race and can be seen through. */
export interface Bank {
  /** The front row, with the seats climbing away to the left of that way. */
  line: Pair[]
  /** The two ends of the back row, where it is not as long as the front. */
  back?: readonly [Pair, Pair]
  deep: number
  rise: number
  seats?: readonly string[]
  /** Metres from the ground to the first row. */
  lift?: number
  flags?: boolean
}

type Point = [number, number, number]

/** A pole with three sides, which are enough for something this thin. */
function pole(out: Builder, a: Point, b: Point, thick: number, color: THREE.Color) {
  const [x, z] = [b[0] - a[0], b[2] - a[2]]
  const flat = Math.sqrt(x * x + z * z)
  const h = thick / 2
  // Upright ones have their corners round them on the level, and all others beside and above them.
  const up = flat < 0.01
  const [u, v] = up ? [h, 0] : [(z / flat) * h, (-x / flat) * h]
  const at = (p: Point, side: number, top: number): Point => (up ? [p[0] + side * h, p[1], p[2] - top * h] : [p[0] + u * side, p[1] + top * h, p[2] + v * side])
  const [p, q, r] = [at(a, -1, -1), at(a, 1, -1), at(a, 0, 1)]
  const [s, t, w] = [at(b, -1, -1), at(b, 1, -1), at(b, 0, 1)]
  out.quad(p, q, t, s, color)
  out.quad(q, r, w, t, color)
  out.quad(r, p, s, w, color)
}

const STEEL = ['#b9bdc0', '#b2b7bb', '#c2c6c8'] as const
const SHIRTS = ['#c4262b', '#d9402c', '#ee7a22', '#2b3a63', '#f0efea', '#2a2c30'].map((hex) => new THREE.Color(hex))
/** Metres from one row to the next. */
const PITCH = 0.84

export function slicesOf({ line, back, deep }: Bank): Slice[] {
  if (!back) return front(line, deep, R)
  const [[ax, az], [bx, bz]] = line
  const [[cx, cz], [dx, dz]] = back
  const n = Math.max(2, Math.round(Math.hypot(dx - cx, dz - cz) / 6))
  return Array.from({ length: n + 1 }, (_, i) => {
    const f = i / n
    return { near: new THREE.Vector2(ax + (bx - ax) * f, az + (bz - az) * f), far: new THREE.Vector2(cx + (dx - cx) * f, cz + (dz - cz) * f) }
  })
}

export function scaffoldStand(course: Course, bank: Bank, seed: number): Grandstand {
  const { rise, lift = 1.8, seats = STEEL } = bank
  const run = slicesOf(bank)
  const last = run.length - 1
  const deep = run.reduce((sum, s) => sum + s.near.distanceTo(s.far), 0) / run.length
  const tall = lift + rise
  const b = block(course, [...run.map((s) => s.near), ...run.map((s) => s.far).reverse()], tall + 2)
  const base = run.reduce((sum, s) => sum + course.survey(s.near.x, s.near.y).y, 0) / run.length
  const own = (out: Builder, crowd: Builder, bright: number) => {
    const c = (hex: string, by = 1) => new THREE.Color(hex).multiplyScalar(bright * by)
    const [steel, rail, dark, fascia, tread] = [c('#a3a9ad'), c('#d3d7d9'), c('#8b9297'), c('#8b9195'), c('#c9cdcf')]
    const next = random(seed)
    /** A place at slice `i`, `f` of the way to the back row and `up` metres over the ground. */
    const at = (i: number, f: number, up: number): Point => {
      const j = Math.min(Math.floor(i), last - 1)
      const g = i - j
      const [{ near: a, far: b }, { near: p, far: q }] = [run[j], run[j + 1]]
      const [x, z] = [a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f]
      return [x + (p.x + (q.x - p.x) * f - x) * g, base + up, z + (p.y + (q.y - p.y) * f - z) * g]
    }
    const ways = [0]
    for (let i = 0; i < last; i++) ways.push(ways[i] + (run[i].near.distanceTo(run[i + 1].near) + run[i].far.distanceTo(run[i + 1].far)) / 2)
    const along = (i: number) => {
      const j = Math.min(Math.floor(i), last - 1)
      return ways[j] + (ways[j + 1] - ways[j]) * (i - j)
    }
    // A walkway in front of the first row, and then the rows.
    const walk = 1.3
    const rows = Math.round((deep - walk) / PITCH)
    const step = (deep - walk) / rows
    const bench = patches(seats, seed, 9)
    const paints = new Map(seats.map((hex) => [hex, c(hex, 1.1)]))
    addDeck(out, crowd, {
      slices: last, along, rows, step, stairs: 3, stair: tread, next, floor: dark,
      at: (i, back, up) => at(i, (walk + back) / deep, lift + up),
      rise: (r) => (r * rise) / rows,
      seat: (m, row) => paints.get(bench(m, row, 0))!,
      people: () => ({ full: 0.96, fans: SHIRTS[Math.floor(next() * SHIRTS.length)], share: 0.3 }),
    })
    out.kind = layerOf('plain')
    const both = (p: Point, q: Point, r: Point, s: Point, color: THREE.Color) => {
      out.quad(p, q, r, s, color)
      out.quad(q, p, s, r, color)
    }
    const top = (f: number) => lift + (rise * Math.max(0, f * deep - walk)) / (deep - walk)
    for (let i = 0; i < last; i++) {
      both(at(i, 0, lift), at(i + 1, 0, lift), at(i + 1, walk / deep, lift), at(i, walk / deep, lift), fascia)
      both(at(i, 0, lift - 0.45), at(i + 1, 0, lift - 0.45), at(i + 1, 0, lift + 0.12), at(i, 0, lift + 0.12), fascia)
      // The underside, which is all one sees of the benches from behind.
      out.quad(at(i, walk / deep, lift - 0.1), at(i, 1, tall - 0.1), at(i + 1, 1, tall - 0.1), at(i + 1, walk / deep, lift - 0.1), dark)
      // Rails with pickets along the front, and plain ones at the top.
      for (const [f, h] of [[0, lift], [1, tall]] as const) {
        pole(out, at(i, f, h + 1.1), at(i + 1, f, h + 1.1), 0.09, rail)
        if (f) pole(out, at(i, f, h + 0.55), at(i + 1, f, h + 0.55), 0.06, rail)
        else for (let u = 0; u < 1; u += 0.5) pole(out, at(i + u, 0, h), at(i + u, 0, h + 1.1), 0.07, rail)
      }
    }
    // The scaffolding: a frame at the back, one under the middle of the rows, and one at either end.
    const ground = -1.2
    const frame = (p: (u: number, up: number) => Point, n: number, height: (u: number) => number, brace: boolean, every = n) => {
      for (let j = 0; j <= n; j++) pole(out, p(j / n, ground), p(j / n, height(j / n)), 0.13, steel)
      for (let up = 2.1; up < tall - 0.6; up += 2.1) {
        // Each level reaches only as far as the rows are over it.
        const first = Array.from({ length: n + 1 }, (_, j) => j).find((j) => height(j / n) >= up)
        if (first === undefined) continue
        for (let j = first; j < n; j += every) pole(out, p(j / n, up), p(Math.min(j + every, n) / n, up), 0.1, steel)
      }
      if (brace) for (let j = 0; j < n; j++) for (let up = 0; up + 2.1 < height(j / n); up += 4.2) {
        const s = (j + Math.round(up / 4.2)) % 2
        pole(out, p((j + s) / n, up), p((j + 1 - s) / n, Math.min(up + 4.2, height(j / n))), 0.08, steel)
      }
    }
    const bays = last * 2
    // A beam is as long as the stand, or as one bay where it goes round a corner.
    const bent = bank.line.length > 2 ? 2 : bays
    frame((u, up) => at(u * last, 1, up), bays, () => tall - 0.1, true, bent)
    for (const i of [0, last]) {
      const n = Math.max(2, Math.round(deep / 3))
      frame((u, up) => at(i, u, up), n, (u) => top(u) - 0.1, true)
      for (const up of [0.6, 1.1]) pole(out, at(i, walk / deep, lift + up), at(i, 1, tall + up), 0.07, rail)
      // The steel beam that carries the benches at the end.
      both(at(i, walk / deep, lift - 0.3), at(i, 1, tall - 0.3), at(i, 1, tall + 0.1), at(i, walk / deep, lift + 0.1), fascia)
    }
  }
  return { block: { ...b, h: base + tall + 2 - b.base }, plan: { runs: [run], base, tall, roofed: false, own } }
}
