import * as THREE from 'three'
import type { Course } from '../engine/course'
import type { Block } from './env-buildings'
import { beside, type Point, STEP, type Strip } from './env-road'
import { layerOf, STOREY } from './env-textures'
import { type Builder, inside } from './mesh'

export interface Tunnel {
  /** Shares of a lap. */
  from: number
  to: number
  /** The side that lets in daylight between pillars, and where. */
  open?: { side: -1 | 1; from: number; to: number }
  /** A white building with balconies on top of the way in, as far as `to` and so many storeys high. */
  hotel?: { to: number; floors: number }
  /** Bare concrete without lamps, lit only by the day at both ends. */
  bare?: boolean
}

/** From maps and onboard film: Monaco goes under the hotel and along the sea, Madrid twice under a road, Monza under the old oval. */
const TUNNELS: Record<string, Tunnel[]> = {
  'monte-carlo': [{ from: 0.433, to: 0.558, open: { side: -1, from: 0.492, to: 0.552 }, hotel: { to: 0.452, floors: 5 } }],
  madring: [{ from: 0.292, to: 0.316 }, { from: 0.75, to: 0.774 }],
  monza: [{ from: 0.6146, to: 0.6198, bare: true }],
}

/** Metres from the edge of the road to the wall, up to the ceiling, and from there to the top. */
const [ASIDE, HIGH, THICK] = [1.5, 5.4, 1.5]

const WALL = '#e8c68c'

/** The tunnels of a circuit: what they cover, and how to draw them. */
export class Tunnels {
  readonly list: Tunnel[]

  constructor(private course: Course, slug: string) {
    this.list = TUNNELS[slug] ?? []
  }

  /** 1 under a roof, easing to 0 over `reach` metres before and after it. */
  cover(progress: number, reach = 0): number {
    const p = progress - Math.floor(progress)
    let best = 0
    for (const { from, to } of this.list) {
      const gap = Math.max(from - p, p - to) * this.course.length
      best = Math.max(best, gap <= 0 ? 1 : reach ? 1 - gap / reach : 0)
    }
    return Math.max(0, best)
  }

  /** Whether a spot is in the tube itself. */
  within(x: number, y: number, z: number): boolean {
    if (!this.list.length) return false
    const s = this.course.survey(x, z)
    if (!this.cover(s.progress)) return false
    const e = this.course.edges(s.progress)
    return s.away < Math.max(e.left, e.right) + ASIDE + 0.4 && y < s.y + HIGH + 0.2
  }

  /** Metres a line may still be from the mouth and count as going through it. */
  mouth(x: number, z: number): boolean {
    const p = this.course.survey(x, z).progress
    return this.list.some(({ from, to }) => Math.min(Math.abs(p - from), Math.abs(p - to)) * this.course.length < 5)
  }

  /** Height of the roof over the road. */
  top = (progress: number) => this.course.at(progress).y + HIGH + THICK

  build(out: Builder, lamps: Builder, strip: Strip, night: boolean) {
    const n = strip.all.length
    const c = (hex: string, f = 0.7) => new THREE.Color(hex).multiplyScalar(f)
    const [tiles, stone, rail, roof] = [c('#e6dcc2', 0.62), c('#b9b2a3'), c('#d8dadb'), c('#8b8a86')]
    const lamp = c(night ? '#ffd9a0' : '#ffe2b4', 2.2)
    for (const { from, to, open, hotel, bare } of this.list) {
      if (hotel) this.addHotel(out, strip, Math.round(from * n), Math.round(hotel.to * n), hotel.floors, night)
      const [first, last] = [Math.round(from * n), Math.round(to * n)]
      const at = (i: number, side: -1 | 1, d: number, up: number): Point => beside(strip.all[i % n], strip.edge(i % n, side) + d * side, up)
      const band = (i: number, side: -1 | 1, [d0, u0]: number[], [d1, u1]: number[], color: THREE.Color, layer: 'plain' | 'armco' | 'stone' | 'gravel' = 'plain') => {
        out.kind = layerOf(layer)
        const m = (i * STEP) / 4
        out.quad(at(i, side, d0, u0), at(i + 1, side, d0, u0), at(i + 1, side, d1, u1), at(i, side, d1, u1), color, [m, 0, m + STEP / 4, 0, m + STEP / 4, 1, m, 1])
      }
      // What the lamps shine on, painted as bright as they make it: day comes in at both ends.
      const glow = (i: number, side: -1 | 1, [d0, u0]: number[], [d1, u1]: number[], hex: string, low: number, high = low) => {
        const [a, b] = [i, i + 1].map((k) => {
          const deep = Math.min(1, Math.min(k - first, last - k) / 6)
          return (f: number) => new THREE.Color(hex).lerp(new THREE.Color('#ffffff'), 0.25 * (1 - deep)).multiplyScalar(f * (0.55 + 0.45 * deep))
        })
        const mid = (u0 + u1) / 2
        const half = (d0 + d1) / 2
        // Two bands, so that the light can fade across the wall.
        lamps.quad(at(i, side, d0, u0), at(i, side, half, mid), at(i + 1, side, half, mid), at(i + 1, side, d0, u0), a(low), undefined, b((low + high) / 2))
        lamps.quad(at(i, side, half, mid), at(i, side, d1, u1), at(i + 1, side, d1, u1), at(i + 1, side, half, mid), a((low + high) / 2), undefined, b(high))
      }
      for (let i = first; i < last; i++) {
        const lap = i / n
        for (const side of [-1, 1] as const) {
          const airy = open?.side === side && lap > open.from && lap < open.to
          // A walkway, and a rail at the foot of the wall.
          band(i, side, [0, 0.02], [ASIDE, 0.12], c('#77756f', 0.5))
          band(i, side, [ASIDE - 0.25, 0.2], [ASIDE - 0.25, 1.05], rail, 'armco')
          if (airy) {
            band(i, side, [ASIDE, 0], [ASIDE, 1.15], tiles)
            band(i, side, [ASIDE, 1.15], [ASIDE + 0.8, 1.15], stone)
            glow(i, side, [ASIDE, HIGH - 0.7], [ASIDE, HIGH], WALL, 0.8)
            if (i % 2 === 0) {
              const [x, y, z] = at(i, side, ASIDE + 0.45, 0)
              const { dx, dz } = strip.all[i % n].pose
              out.kind = layerOf('plain')
              out.box(x, y, z, 0.8, HIGH, 0.9, dx, dz, tiles)
            }
          } else {
            glow(i, side, [ASIDE, 1], [ASIDE, HIGH], bare ? '#a3a097' : WALL, bare ? 0.36 : 0.42, bare ? 0.24 : 0.8)
            if (!bare) glow(i, side, [ASIDE - 0.02, 2.5], [ASIDE - 0.02, 2.72], '#a87a30', 0.5)
          }
          band(i, side, [ASIDE + 0.9, -4], [ASIDE + 0.9, airy ? 1.15 : HIGH + THICK], stone, 'stone')
          band(i, side, [ASIDE + 0.9, HIGH - 0.7], [ASIDE + 0.9, HIGH + THICK + 0.9], stone)
          // Ceiling to the middle of the road, with a line of lamps down each side.
          const half = side < 0 ? strip.all[i % n].left : strip.all[i % n].right
          glow(i, side, [ASIDE + 0.9, HIGH], [-half, HIGH], bare ? '#6f6c66' : '#c9a873', bare ? 0.2 : 0.5, bare ? 0.16 : 0.34)
          band(i, side, [ASIDE + 0.9, HIGH + THICK], [-half, HIGH + THICK], roof, 'gravel')
          if (!bare && i % 3 !== 2) lamps.quad(at(i, side, -1.2, HIGH - 0.06), at(i + 1, side, -1.2, HIGH - 0.06), at(i + 1, side, -1.75, HIGH - 0.06), at(i, side, -1.75, HIGH - 0.06), lamp)
        }
      }
      // The faces at both ends.
      out.kind = layerOf('plain')
      for (const i of [first, last]) {
        const [l, r] = [-1, 1].map((s) => s as -1 | 1)
        out.quad(at(i, l, ASIDE + 0.9, HIGH - 0.35), at(i, r, ASIDE + 0.9, HIGH - 0.35), at(i, r, ASIDE + 0.9, HIGH + THICK + 0.9), at(i, l, ASIDE + 0.9, HIGH + THICK + 0.9), stone)
        for (const s of [l, r]) out.quad(at(i, s, ASIDE, -1), at(i, s, ASIDE + 6, -3), at(i, s, ASIDE + 6, HIGH + THICK), at(i, s, ASIDE, HIGH + THICK + 0.9), stone)
      }
    }
  }

  /** Whether a building stands between the open side of a tunnel and the view. */
  walls(pts: THREE.Vector2[]): boolean {
    const { course } = this
    return this.list.some(({ open }) => {
      if (!open) return false
      const steps = Math.round(((open.to - open.from) * course.length) / 4)
      return Array.from({ length: steps }).some((_, k) => {
        const at = open.from + ((k + 0.5) / steps) * (open.to - open.from)
        const { left, right } = course.edges(at)
        return [4, 9, 14].some((d) => {
          const p = course.at(at, open.side * ((open.side < 0 ? left : right) + ASIDE + d))
          return inside(pts, p.x, p.z)
        })
      })
    })
  }

  private addHotel(out: Builder, strip: Strip, first: number, last: number, floors: number, night: boolean) {
    const n = strip.all.length
    const white = new THREE.Color('#efece4').multiplyScalar(night ? 0.35 : 0.68)
    const slab = white.clone().multiplyScalar(1.2)
    const wide = 5
    const at = (i: number, side: -1 | 1, d: number, up: number): Point => beside(strip.all[i % n], strip.edge(i % n, side) + (ASIDE + 0.95 + d) * side, up)
    const low = HIGH + THICK
    const top = low + floors * STOREY
    const wall = (a: (up: number, out: number) => Point, b: (up: number, out: number) => Point, u0: number, u1: number) => {
      out.kind = layerOf('balcony')
      out.quad(a(low, 0), b(low, 0), b(top, 0), a(top, 0), white, [u0, 0, u1, 0, u1, floors / 2, u0, floors / 2])
      out.kind = layerOf('plain')
      // Balconies in long bands over the way in.
      for (let f = 0; f <= floors; f++) {
        const y = low + f * STOREY
        out.quad(a(y - 0.3, 1.3), b(y - 0.3, 1.3), b(y + (f < floors ? 0.75 : 0.3), 1.3), a(y + (f < floors ? 0.75 : 0.3), 1.3), slab)
        out.quad(a(y - 0.3, 0), b(y - 0.3, 0), b(y - 0.3, 1.3), a(y - 0.3, 1.3), white)
        out.quad(a(y + 0.02, 1.3), b(y + 0.02, 1.3), b(y + 0.02, 0), a(y + 0.02, 0), white)
      }
    }
    for (let i = first; i < last; i++) {
      for (const side of [-1, 1] as const) {
        wall((up, o) => at(i, side, wide + o, up), (up, o) => at(i + 1, side, wide + o, up), (i * STEP) / 12, ((i + 1) * STEP) / 12)
        // It rests on the ground beside the tunnel.
        out.quad(at(i, side, wide, -4), at(i + 1, side, wide, -4), at(i + 1, side, wide, low), at(i, side, wide, low), white)
      }
      out.kind = layerOf('gravel')
      out.quad(at(i, -1, wide, top), at(i, 1, wide, top), at(i + 1, 1, wide, top), at(i + 1, -1, wide, top), white)
    }
    for (const [i, way] of [[first, -1], [last, 1]] as const) {
      const { dx, dz } = strip.all[i % n].pose
      const end = (side: -1 | 1) => (up: number, o: number): Point => {
        const [x, y, z] = at(i, side, wide, up)
        return [x + dx * way * (o + 0.05), y, z + dz * way * (o + 0.05)]
      }
      const long = strip.all[i % n].left + strip.all[i % n].right + 2 * (ASIDE + wide)
      wall(end(-1), end(1), 0, Math.round(long / 3) / 4)
      out.kind = layerOf('plain')
      for (const side of [-1, 1] as const) out.quad(end(side)(-4, 0), at(i, side, 0.05, -4), at(i, side, 0.05, low), end(side)(low, 0), white)
    }
  }

  /** A building the road runs under. Its walls reach the ground, but stop at the roof where the tunnel is. */
  addOver(out: Builder, b: Block, shade: THREE.Color) {
    const { course } = this
    const floors = Math.max(2, Math.round(b.h / STOREY))
    const top = b.base + b.h
    const slab = shade.clone().multiplyScalar(1.25)
    b.pts.forEach((p, i) => {
      const q = b.pts[(i + 1) % b.pts.length]
      const long = p.distanceTo(q)
      const parts = Math.max(1, Math.round(long / 4))
      for (let k = 0; k < parts; k++) {
        const [u, v] = [k / parts, (k + 1) / parts]
        const [x0, z0, x1, z1] = [p.x + (q.x - p.x) * u, p.y + (q.y - p.y) * u, p.x + (q.x - p.x) * v, p.y + (q.y - p.y) * v]
        const s = course.survey((x0 + x1) / 2, (z0 + z1) / 2)
        const e = course.edges(s.progress)
        const low = s.away < Math.max(e.left, e.right) + 7 ? this.top(s.progress) : s.y - 4
        if (low >= top) continue
        out.kind = layerOf('balcony')
        const [m0, m1, f0] = [(u * long) / 12, (v * long) / 12, ((low - b.base) / STOREY) / 2]
        out.quad([x0, low, z0], [x1, low, z1], [x1, top, z1], [x0, top, z0], shade, [m0, f0, m1, f0, m1, floors / 2, m0, floors / 2])
        out.kind = layerOf('plain')
        // Balcony bands stand out from the wall.
        const [nx, nz] = [((q.y - p.y) / long) * 1.1, (-(q.x - p.x) / long) * 1.1]
        for (let f = 1; f <= floors; f++) {
          const y = b.base + (f / floors) * b.h
          if (y < low + 2) continue
          out.quad([x0 + nx, y - 0.9, z0 + nz], [x1 + nx, y - 0.9, z1 + nz], [x1 + nx, y + 0.2, z1 + nz], [x0 + nx, y + 0.2, z0 + nz], slab)
          out.quad([x0, y + 0.2, z0], [x1, y + 0.2, z1], [x1 + nx, y + 0.2, z1 + nz], [x0 + nx, y + 0.2, z0 + nz], slab)
        }
      }
    })
    out.kind = layerOf('gravel')
    const lid = new THREE.Color('#a3a09a').multiplyScalar(0.7)
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(b.pts, [])) out.triangle(...([k, j, i].map((m) => [b.pts[m].x, top, b.pts[m].y]) as [Point, Point, Point]), lid)
  }
}
