import * as THREE from 'three'
import { addDeck } from '../crowd'
import type { Point } from '../env-road'
import type { Slice } from '../env-stands'
import { layerOf } from '../env-textures'
import type { Builder } from '../mesh'

/** One deck of seats: metres deep and metres from its first row to its last, and the wall that lifts it above the one in front. */
export interface Tier {
  deep: number
  rise: number
  lift: number
  /** Metres of walkway before its first row. */
  walk: number
}

export interface Terrace {
  run: Slice[]
  /** Height of the ground it stands on, the same all along or one for each slice where it follows a slope. */
  base: number | readonly number[]
  /** Metres its walls go down below that. */
  foot?: number
  tiers: Tier[]
  /** Metres between rows as drawn, each standing for one or two real ones. */
  pitch?: number
  /** Colour of the seats at `along` metres from the start, for a row counted from the front, from 0 to 1. */
  seats: (along: number, row: number, tier: number) => string
  /** How many of the seats are taken, from 0 to 1. */
  full: number
  /** Whether a stretch of seats stays empty: metres from the start, and how far up its deck, from 0 to 1. */
  empty?: (along: number, row: number, tier: number) => boolean
  concrete?: string
  /** Colours that a share of the people on this stand wear, on top of what the whole circuit wears (`fans` in env-places.ts). */
  shirts?: readonly string[]
  /** How many of them, from 0 to 1. */
  share?: number
  /** Open scaffolding at the back and the ends, as stands have that only go up for the race. */
  scaffold?: boolean
  /** One slope from bottom to top, with plain concrete between its decks and no dark gap. */
  open?: boolean
  /** Slices between two flights of stairs. */
  stairs?: number
  bright: number
  next: () => number
}

/** Height of the back row above the ground. */
export const topOf = (tiers: Tier[]) => tiers.reduce((h, t) => h + t.lift + t.rise, 0)
export const depthOf = (tiers: Tier[]) => tiers.reduce((d, t) => d + t.walk + t.deep, 0)

/** Slices of even width along a straight line, with the back row to its left or right. */
export function straight(from: readonly [number, number], to: readonly [number, number], deep: number, side: -1 | 1, step = 6): Slice[] {
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]]
  const long = Math.hypot(dx, dz)
  const n = Math.round(long / step)
  const [ox, oz] = [(-dz / long) * side * deep, (dx / long) * side * deep]
  return Array.from({ length: n + 1 }, (_, i) => {
    const near = new THREE.Vector2(from[0] + (dx * i) / n, from[1] + (dz * i) / n)
    return { near, far: new THREE.Vector2(near.x + ox, near.y + oz) }
  })
}

/** Decks of coloured seats on concrete steps, with stairs between the blocks, walkways between the decks and people on it. */
export function terrace(out: Builder, crowd: Builder, { run, base, tiers, pitch = 1.1, seats, full, empty, concrete = '#b9b2a4', stairs = 3, bright, next, shirts, share = 0.35, scaffold, foot = 2, open = false }: Terrace) {
  const c = (hex: string, by = 1) => new THREE.Color(hex).multiplyScalar(bright * by)
  // Under the seats it is always dark.
  const [step, wall, dark, stair, hollow] = [c(concrete, 0.8), c(concrete), c('#3b3d40'), c('#d2ccbf'), c(concrete, 0.3)]
  const total = depthOf(tiers)
  const deep = run.map((s) => s.near.distanceTo(s.far))
  const land = (i: number) => (typeof base === 'number' ? base : base[i])
  // `d` is metres back from the front wall, squeezed where the ground is short of them. A place may lie between two slices.
  const at = (i: number, d: number, h: number): Point => {
    const [j, g] = [Math.floor(i), i % 1]
    const { near, far } = run[j]
    const f = d / Math.max(total, deep[j])
    const [x, y, z] = [near.x + (far.x - near.x) * f, land(j) + h, near.y + (far.y - near.y) * f]
    if (g < 1e-6) return [x, y, z]
    const [p, q, r] = at(j + 1, d, h)
    return [x + (p - x) * g, y + (q - y) * g, z + (r - z) * g]
  }
  const ways = [0]
  for (let i = 0; i + 1 < run.length; i++) ways.push(ways[i] + (run[i].near.distanceTo(run[i + 1].near) + run[i].far.distanceTo(run[i + 1].far)) / 2)
  const way = (i: number) => ways[Math.floor(i)] + (i % 1 ? (ways[Math.floor(i) + 1] - ways[Math.floor(i)]) * (i % 1) : 0)
  const fans = shirts?.map((hex) => new THREE.Color(hex))
  const paints = new Map<string, THREE.Color>()
  const seat = (hex: string) => paints.get(hex) ?? paints.set(hex, c(hex, 1.15)).get(hex)!
  let along = 0
  for (let i = 0; i + 1 < run.length; i++) {
    const long = (run[i].near.distanceTo(run[i + 1].near) + run[i].far.distanceTo(run[i + 1].far)) / 2
    let [d, h] = [0, 0]
    tiers.forEach((t, k) => {
      // The wall in front of the deck, with a dark gap under the rail behind it.
      out.kind = layerOf(k ? 'plain' : 'concrete')
      out.quad(at(i, d, k ? h : -foot), at(i + 1, d, k ? h : -foot), at(i + 1, d, h + t.lift), at(i, d, h + t.lift), k && !open ? dark : wall, [along / 6, 0, (along + long) / 6, 0, (along + long) / 6, 1, along / 6, 1])
      h += t.lift
      out.kind = layerOf('plain')
      out.quad(at(i, d, h), at(i + 1, d, h), at(i + 1, d, h + 0.95), at(i, d, h + 0.95), wall)
      if (t.walk) out.quad(at(i, d, h), at(i + 1, d, h), at(i + 1, d + t.walk, h), at(i, d + t.walk, h), step)
      d += t.walk
      d += t.deep
      h += t.rise
    })
    // A rail along the top, and the back.
    out.kind = layerOf('plain')
    out.quad(at(i, d, h), at(i + 1, d, h), at(i + 1, d, h + 1.2), at(i, d, h + 1.2), wall)
    out.kind = layerOf(scaffold ? 'truss' : 'office')
    const [u0, u1, up] = scaffold ? [along / 4, (along + long) / 4, (h + foot + 1) / 4] : [along / 12, (along + long) / 12, Math.round(h / 3.3) / 2]
    out.quad(at(i + 1, d + 0.1, -foot), at(i, d + 0.1, -foot), at(i, d + 0.1, h + 1.2), at(i + 1, d + 0.1, h + 1.2), wall, [u1, 0, u0, 0, u0, up, u1, up])
    along += long
  }
  let [d0, h0] = [0, 0]
  tiers.forEach((t, k) => {
    const [front, floor] = [d0 + t.walk, h0 + t.lift]
    const rows = Math.max(3, Math.round(t.deep / pitch))
    addDeck(out, crowd, {
      slices: run.length - 1, along: way, rows, step: t.deep / rows, stairs, stair, next,
      at: (i, back, up) => at(i, front + back, floor + up),
      rise: (r) => (r * t.rise) / rows,
      seat: (m, row) => seat(seats(m, row, k)),
      floor: hollow,
      people: (r, m) => ({ full: empty?.(m, r / rows, k) ? 0.03 : full, ...(fans?.length && { fans: fans[Math.floor(next() * fans.length)], share }) }),
    })
    d0 = front + t.deep
    h0 = floor + t.rise
  })
  // The ends: concrete up to the rows.
  out.kind = layerOf(scaffold ? 'truss' : 'plain')
  for (const i of [0, run.length - 1]) {
    let [d, h] = [0, 0]
    for (const t of tiers) {
      h += t.lift
      const e = d + t.walk + t.deep
      out.quad(at(i, d, -foot), at(i, e, -foot), at(i, e, h + t.rise + 0.6), at(i, d + t.walk, h + 0.6), wall, scaffold ? [d / 4, 0, e / 4, 0, e / 4, (h + t.rise) / 4, d / 4, h / 4] : undefined)
      d = e
      h += t.rise
    }
  }
}
