import * as THREE from 'three'
import type { Course } from '../engine/course'
import { type Block, fit } from './env-buildings'
import type { Point } from './env-road'
import { CROWD, crowdTexture, layerOf } from './env-textures'
import { Builder, inside } from './mesh'
import { random } from './textures'
import type { Theme } from './theme'

/** One slice through a stand: where the front row and the back row are. */
export interface Slice {
  near: THREE.Vector2
  far: THREE.Vector2
}

const ALONG = 6
/** Slices to each side that the front and back rows are evened out over, since maps draw bays and buttresses too. */
const EVEN = 4

/**
 * Cuts a stand into slices that run from the track to the back row. A rectangle keeps its own
 * sides. Anything else, such as a stand that curves with the track or has seats on both sides,
 * is cut square to the nearest road.
 */
export function slices(course: Course, pts: THREE.Vector2[]): Slice[][] {
  const box = fit(pts)
  if (box.fills > 0.82 && box.long < 260) {
    const { ux, uz } = box
    const at = (f: number, s: number) => new THREE.Vector2(box.x + ux * f - uz * s, box.z + uz * f + ux * s)
    const [l, w] = [box.long / 2, box.wide / 2]
    const road = (v: THREE.Vector2) => course.survey(v.x, v.y).away
    // The front is the side nearest the track, and a long side unless the shape is close to square.
    const faces = [[0, w], [0, -w], ...(box.long < box.wide * 1.35 ? [[l, 0], [-l, 0]] : [])]
    const [f, s] = faces.sort((a, b) => road(at(a[0], a[1])) - road(at(b[0], b[1])))[0]
    const [across, deep] = f ? [w, l] : [l, w]
    const n = Math.max(2, Math.round((across * 2) / ALONG))
    const run = Array.from({ length: n + 1 }, (_, i) => {
      const k = -across + (across * 2 * i) / n
      return f ? { near: at(Math.sign(f) * deep, k), far: at(-Math.sign(f) * deep, k) } : { near: at(k, Math.sign(s) * deep), far: at(k, -Math.sign(s) * deep) }
    })
    return [run]
  }

  const bounds = new THREE.Box2().setFromPoints(pts)
  const n = Math.round(course.length / ALONG)
  const runs: Slice[][] = []
  for (const side of [-1, 1]) {
    const slice = (i: number, a: number, b: number): Slice => {
      const p = course.at(i / n)
      return { near: new THREE.Vector2(p.x - p.dz * a * side, p.z + p.dx * a * side), far: new THREE.Vector2(p.x - p.dz * b * side, p.z + p.dx * b * side) }
    }
    let run: { i: number; a: number; b: number; slice: Slice }[] = []
    const close = () => {
      if (run.length > 1) {
        runs.push(run.map(({ i }, k) => {
          const reach = Math.min(EVEN, k, run.length - 1 - k)
          const near = run.slice(k - reach, k + reach + 1)
          const mean = (of: (s: (typeof run)[number]) => number) => near.reduce((sum, s) => sum + of(s), 0) / near.length
          return slice(i, mean((s) => s.a), mean((s) => s.b))
        }))
      }
      run = []
    }
    for (let i = 0; i <= n; i++) {
      const p = course.at(i / n)
      if (bounds.distanceToPoint(new THREE.Vector2(p.x, p.z)) > 130) {
        close()
        continue
      }
      let [a, b] = [0, 0]
      for (let d = 6; d < 150; d += 1) {
        const [x, z] = [p.x - p.dz * d * side, p.z + p.dx * d * side]
        const hit = inside(pts, x, z) && ((d % 3 !== 0 && a > 0) || course.survey(x, z).away > d - 1.6)
        if (hit) {
          if (!a) a = d
          b = d
        } else if (a) break
      }
      const last = run[run.length - 1]
      const next = slice(i, a, b)
      if (!a || b - a < 4) close()
      else {
        if (last && (last.slice.near.distanceTo(next.near) > ALONG * 2.2 || last.slice.far.distanceTo(next.far) > ALONG * 3.5)) close()
        run.push({ i, a, b, slice: next })
      }
    }
    close()
  }
  return runs
}

/** Height of the back row. The file only knows a few, so deep stands rise at a usual rake. */
export const rise = (h: number, deep: number) => Math.max(Math.min(h, deep * 0.75), Math.min(deep * 0.42, 17), 3)

export interface StandPlan {
  runs: Slice[][]
  base: number
  tall: number
  roofed: boolean
  /** Builds it, where a circuit has a stand of its own. */
  own?: (out: Builder, crowd: Builder, bright: number) => void
}

export function addStand(out: Builder, crowd: Builder, plan: StandPlan, next: () => number, ground: string) {
  const { base, tall } = plan
  const step = new THREE.Color('#8b9094')
  const side = new THREE.Color('#a4abaf')
  const front = new THREE.Color(['#22406f', '#e3e4e2', '#a82a2a', '#2c3136'][Math.floor(next() * 4)]).multiplyScalar(0.8)
  const steel = new THREE.Color('#d9dbdc')
  // Only light off the ground gets under a roof, in the colour of the ground. The lining is grey there, not green or pink.
  const under = new THREE.Color(ground)
  under.setRGB(0.36 / Math.max(under.r, 0.03), 0.4 / Math.max(under.g, 0.03), 0.34 / Math.max(under.b, 0.03))
  const white = new THREE.Color('#ffffff')
  const low = 1.5
  for (const run of plan.runs) {
    const deep = run.reduce((m, s) => m + s.near.distanceTo(s.far), 0) / run.length
    const rows = Math.max(4, Math.min(20, Math.round(deep / 1.05)))
    const at = (s: Slice, f: number, h: number): Point => [s.near.x + (s.far.x - s.near.x) * f, base + h, s.near.y + (s.far.y - s.near.y) * f]
    // Seats bend gently upwards, as they do on real stands.
    const height = (r: number) => low + (tall - low) * (0.8 * (r / rows) + 0.2 * (r / rows) ** 2)
    const tiers = Array.from({ length: rows }, () => [Math.floor(next() * CROWD.rows), Math.floor(next() * 2) * 0.5])
    let along = 0
    for (let i = 0; i + 1 < run.length; i++) {
      const [a, b] = [run[i], run[i + 1]]
      const long = (a.near.distanceTo(b.near) + a.far.distanceTo(b.far)) / 2
      const [u, v] = [along / CROWD.metres, (along + long) / CROWD.metres]
      along += long
      for (let r = 0; r < rows; r++) {
        const [f, g] = [r / rows, (r + 1) / rows]
        const [h, up] = [height(r), height(r + 1)]
        out.kind = layerOf('planks')
        out.quad(at(a, f, h), at(b, f, h), at(b, g, h), at(a, g, h), step, [u * 4, 0, v * 4, 0, v * 4, 0.35, u * 4, 0.35])
        out.quad(at(a, g, h), at(b, g, h), at(b, g, up), at(a, g, up), step, [u * 4, 0.35, v * 4, 0.35, v * 4, 0.7, u * 4, 0.7])
        const [row] = tiers[r]
        const [v0, v1] = [1 - (row + 1) / CROWD.rows, 1 - row / CROWD.rows - 0.004]
        const m = f + (g - f) * 0.45
        crowd.quad(at(a, m, h), at(b, m, h), at(b, m, h + CROWD.tall), at(a, m, h + CROWD.tall), white, [u, v0, v, v0, v, v1, u, v1])
      }
      out.kind = layerOf('plain')
      out.quad(at(a, 0, -2), at(b, 0, -2), at(b, 0, low + 0.9), at(a, 0, low + 0.9), front)
      out.kind = layerOf('truss')
      const top = tall + 1.3
      out.quad(at(b, 1, -2), at(a, 1, -2), at(a, 1, top), at(b, 1, top), side, [v * 3, 0, u * 3, 0, u * 3, top / 4, v * 3, top / 4])
      if (plan.roofed) {
        // A thin roof that lifts towards the track, on slim posts at the back and part way down.
        const lift = (f: number) => tall + 4.2 + (1 - f) * 1.8
        out.kind = layerOf('plain')
        out.quad(at(a, 0.08, lift(0.08)), at(b, 0.08, lift(0.08)), at(b, 1.04, lift(1.04)), at(a, 1.04, lift(1.04)), white)
        out.quad(at(a, 0.08, lift(0.08) - 0.5), at(b, 0.08, lift(0.08) - 0.5), at(b, 1.04, lift(1.04) - 0.3), at(a, 1.04, lift(1.04) - 0.3), under)
        out.quad(at(a, 0.08, lift(0.08) - 0.5), at(b, 0.08, lift(0.08) - 0.5), at(b, 0.08, lift(0.08)), at(a, 0.08, lift(0.08)), white)
        if (i % 2 === 0) {
          const len = Math.hypot(b.near.x - a.near.x, b.near.y - a.near.y) || 1
          const [dx, dz] = [(b.near.x - a.near.x) / len, (b.near.y - a.near.y) / len]
          for (const f of [0.55, 1]) {
            const [x, , z] = at(a, f, 0)
            out.box(x, base, z, 0.28, lift(f) - 0.3, 0.28, dx, dz, steel)
          }
        }
      }
    }
    // The ends.
    out.kind = layerOf('truss')
    for (const s of [run[0], run[run.length - 1]]) {
      const w = deep / 4
      out.quad(at(s, 0, -2), at(s, 1, -2), at(s, 1, tall), at(s, 0, low), side, [0, 0, w, 0, w, tall / 4, 0, low / 4])
    }
  }
}

/** People standing on a grass bank behind the fence: a few loose rows, higher towards the back. */
export function addBankCrowd(crowd: Builder, at: (d: number, up: number) => Point, to: (d: number, up: number) => Point, u: number, next: () => number) {
  const white = new THREE.Color('#ffffff')
  for (const [d, up] of BANK.rows) {
    if (next() < 0.3) continue
    const row = Math.floor(next() * CROWD.rows)
    const [v0, v1] = [1 - (row + 1) / CROWD.rows, 1 - row / CROWD.rows - 0.004]
    const m = d + (next() - 0.5) * 1.4
    const v = u + 0.25
    crowd.quad(at(m, up - 0.05), to(m, up - 0.05), to(m, up + 1.75), at(m, up + 1.75), white, [u, v0, v, v0, v, v1, u, v1])
  }
}

/** The shape of a bank, as metres behind the barrier and metres up, and where the rows of people stand. */
export const BANK = {
  shape: [[2.5, -0.4], [5, 0.7], [15, 3.1], [18, 3.2], [24, -0.6]],
  rows: [[5.5, 0.75], [8, 1.35], [10.5, 1.95], [13, 2.55], [16, 3.1]],
}

export function crowdMaterial(theme: Theme) {
  return new THREE.MeshStandardMaterial({
    map: crowdTexture(), side: THREE.DoubleSide, alphaTest: 0.45, alphaToCoverage: true, roughness: 0.95,
    color: theme.sky === 'night' ? '#9a9a9a' : '#c8c8c8',
  })
}

/** Whether a stand has a roof: the main straight's do, and the tallest ones. */
export const roofed = (b: Block, toStart: number) => b.h > 11 || toStart < 320

export const standSeed = () => random(61)
