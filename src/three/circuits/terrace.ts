import * as THREE from 'three'
import type { Point } from '../env-road'
import type { Slice } from '../env-stands'
import { CROWD, layerOf } from '../env-textures'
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
  concrete?: string
  /** Share of the rows that are drawn full of people, for a stand on race day. The rest are seats with a row of people here and there. */
  packed?: number
  /** Who sits there: rows take turns between these. */
  folk?: readonly ('people' | 'fans')[]
  /** Tints of the people's clothes. Red, black and white where it is left out. */
  shirts?: readonly string[]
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
export function terrace(out: Builder, crowd: Builder, { run, base, tiers, pitch = 1.1, seats, full, concrete = '#b9b2a4', stairs = 3, bright, next, shirts: worn, scaffold, foot = 2, packed = 0, folk = ['people'], open = false }: Terrace) {
  const c = (hex: string, by = 1) => new THREE.Color(hex).multiplyScalar(bright * by)
  const [step, wall, dark, stair] = [c(concrete, 0.8), c(concrete), c('#3b3d40'), c('#d2ccbf')]
  const total = depthOf(tiers)
  const deep = run.map((s) => s.near.distanceTo(s.far))
  // `d` is metres back from the front wall, squeezed where the ground is short of them.
  const at = (i: number, d: number, h: number): Point => {
    const { near, far } = run[i]
    const f = d / Math.max(total, deep[i])
    return [near.x + (far.x - near.x) * f, (typeof base === 'number' ? base : base[i]) + h, near.y + (far.y - near.y) * f]
  }
  // People come in the colours of the race: red, black and white most of all.
  const shirts = (worn ?? ['#ff9d94', '#ff8a80', '#ffb3a6', '#8f8d94', '#a5a3aa', '#ffffff', '#ffffff', '#ffc890', '#a8d0cc']).map((hex) => new THREE.Color(hex).multiplyScalar(worn ? 1.5 : 1))
  const paints = new Map<string, THREE.Color>()
  const seat = (hex: string, by = 1) => paints.get(hex + by) ?? paints.set(hex + by, c(hex, 1.15 * by)).get(hex + by)!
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
      const rows = Math.max(3, Math.round(t.deep / pitch))
      const [run0, up0] = [t.deep / rows, t.rise / rows]
      for (let r = 0; r < rows; r++) {
        const [f, y] = [d + r * run0, h + r * up0]
        const color = seats(along + long / 2, r / rows, k)
        // Seats hide the steps they stand on, from the front and from above.
        const people = packed > 0 && next() < packed
        out.kind = layerOf(people ? folk[(r * 5 + i * 3 + ((r * i) % 4)) % folk.length] : 'plain')
        // The picture carries on from row to row, and starts elsewhere in each so that it does not show where it repeats.
        const [s0, s1, v2, v3, v4] = [along / 6 + r * 0.417, (along + long) / 6 + r * 0.417, (r * (run0 + up0)) / 6, (r * (run0 + up0) + run0) / 6, ((r + 1) * (run0 + up0)) / 6]
        out.quad(at(i, f, y), at(i + 1, f, y), at(i + 1, f + run0, y), at(i, f + run0, y), seat(color, 0.8), people ? [s0, v2, s1, v2, s1, v3, s0, v3] : undefined)
        out.quad(at(i, f + run0, y), at(i + 1, f + run0, y), at(i + 1, f + run0, y + up0), at(i, f + run0, y + up0), seat(color), people ? [s0, v3, s1, v3, s1, v4, s0, v4] : undefined)
        if (next() > full) continue
        const row = Math.floor(next() * CROWD.rows)
        const u = along / CROWD.metres + (r % 2) * 0.5
        const [v0, v1] = [1 - (row + 1) / CROWD.rows, 1 - row / CROWD.rows - 0.004]
        const m = f + run0 * 0.55
        crowd.quad(at(i, m, y), at(i + 1, m, y), at(i + 1, m, y + CROWD.tall), at(i, m, y + CROWD.tall), shirts[Math.floor(next() * shirts.length)], [u, v0, u + long / CROWD.metres, v0, u + long / CROWD.metres, v1, u, v1])
      }
      out.kind = layerOf('plain')
      if (i % stairs === 0) {
        // A flight of stairs up through the rows.
        const g = Math.min(0.5, 0.75 / long)
        const mix = (a: Point, b: Point): Point => [a[0] + (b[0] - a[0]) * g * 2, a[1] + (b[1] - a[1]) * g * 2, a[2] + (b[2] - a[2]) * g * 2]
        const [a, b, e, f] = [at(i, d, h + 0.5), at(i + 1, d, h + 0.5), at(i, d + t.deep, h + t.rise + 0.5), at(i + 1, d + t.deep, h + t.rise + 0.5)]
        out.quad(a, mix(a, b), mix(e, f), e, stair)
      }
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
