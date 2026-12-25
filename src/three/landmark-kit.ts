import * as THREE from 'three'
import { AD_COUNT, adCell, BAY, type Layer, layerOf, STOREY } from './env-textures'
import { type Builder, hue } from './mesh'

export type P3 = readonly [number, number, number]

/** Where a landmark stands: the middle of its foot, the way its front faces, and its size in metres. */
export interface Stand {
  x: number
  y: number
  z: number
  /** Unit vector out of the front door. */
  fx: number
  fz: number
  w: number
  d: number
  h: number
  /** How far walls carry on below the ground at the front, for land that slopes. */
  foot?: number
}

/**
 * Builds one landmark out of simple solids. In its frame x runs along the front, y is up from the
 * ground, and +z points out of the front.
 */
export class Kit {
  constructor(private readonly walls: Builder, private readonly lamps: Builder, readonly s: Stand, private readonly bright: number, readonly night: boolean) {}

  private get foot() {
    return this.s.foot ?? 5
  }

  /** The same kit, moved and turned, for a part that is easier to build in its own frame. */
  part(x: number, y: number, z: number, turn = 0): Kit {
    const [wx, wy, wz] = this.at([x, y, z])
    const [c, n] = [Math.cos(turn), Math.sin(turn)]
    const { fx, fz } = this.s
    const k = new Kit(this.walls, this.lamps, { ...this.s, x: wx, y: wy, z: wz, fx: fx * c - fz * n, fz: fx * n + fz * c }, this.bright, this.night)
    k.scale = this.scale
    return k
  }

  /** The same kit with everything drawn that many times as big. */
  sized(by: number): Kit {
    const k = new Kit(this.walls, this.lamps, this.s, this.bright, this.night)
    k.scale = this.scale * by
    return k
  }

  private scale = 1

  at([a, b, c]: P3): P3 {
    const { s } = this
    const [x, y, z] = this.scale === 1 ? [a, b, c] : [a * this.scale, b * this.scale, c * this.scale]
    return [s.x + s.fz * x + s.fx * z, s.y + y, s.z - s.fx * x + s.fz * z]
  }

  private paint(color: string, layer: Layer | 'light') {
    const c = new THREE.Color().copy(hue(color))
    if (layer === 'light') return c
    this.walls.kind = layerOf(layer)
    return c.multiplyScalar(this.bright)
  }

  quad(a: P3, b: P3, c: P3, d: P3, color: string, layer: Layer | 'light' = 'plain', uv?: readonly number[]) {
    const paint = this.paint(color, layer)
    ;(layer === 'light' ? this.lamps : this.walls).quad(this.at(a), this.at(b), this.at(c), this.at(d), paint, uv)
  }

  triangle(a: P3, b: P3, c: P3, color: string, layer: Layer | 'light' = 'plain') {
    const paint = this.paint(color, layer)
    ;(layer === 'light' ? this.lamps : this.walls).triangle(this.at(a), this.at(b), this.at(c), paint)
  }

  /** A solid with the outline `foot` at height y, whose top may be smaller or shifted. */
  prism(foot: readonly (readonly [number, number])[], y: number, h: number, color: string, layer: Layer | 'light' = 'plain', lid = color, top = foot) {
    const low = y === 0 ? -this.foot : y
    let u = 0
    foot.forEach(([x0, z0], i) => {
      const k = (i + 1) % foot.length
      const [x1, z1] = foot[k]
      const wide = Math.max(1, Math.round((Math.hypot(x1 - x0, z1 - z0) / BAY) * 4)) / 4
      const [v0, v1] = [(low - y) / STOREY / 2, Math.max(1, Math.round(h / STOREY)) / 2]
      this.quad([x0, low, z0], [x1, low, z1], [top[k][0], y + h, top[k][1]], [top[i][0], y + h, top[i][1]], color, layer, [u, v0, u + wide, v0, u + wide, v1, u, v1])
      u += wide
    })
    if (lid === 'none') return
    const shape = top.map(([x, z]) => new THREE.Vector2(x, z))
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(shape, [])) this.triangle([top[a][0], y + h, top[a][1]], [top[b][0], y + h, top[b][1]], [top[c][0], y + h, top[c][1]], lid, layer === 'light' ? 'light' : 'plain')
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, color: string, layer: Layer | 'light' = 'plain', lid = color) {
    this.prism(rect(x, z, w, d), y, h, color, layer, lid)
    // Seen from below when it hangs in the air.
    if (y > 0) this.quad([x - w / 2, y, z - d / 2], [x + w / 2, y, z - d / 2], [x + w / 2, y, z + d / 2], [x - w / 2, y, z + d / 2], color, layer === 'light' ? 'light' : 'plain')
  }

  /** Something round: `side` lists its radius at each height, from the bottom up. */
  round(x: number, y: number, z: number, side: readonly (readonly [r: number, y: number])[], color: string, n = 20, layer: Layer | 'light' = 'plain', squash = 1) {
    const p = (r: number, up: number, k: number): P3 => {
      const a = (k / n) * Math.PI * 2
      return [x + Math.cos(a) * r, y + up, z + Math.sin(a) * r * squash]
    }
    for (let i = 0; i + 1 < side.length; i++) {
      const [[r0, y0], [r1, y1]] = [side[i], side[i + 1]]
      const round = Math.max(1, Math.round((Math.max(r0, r1) * 2 * Math.PI) / BAY))
      for (let k = 0; k < n; k++) {
        const [u, v] = [(k / n) * round, ((k + 1) / n) * round]
        this.quad(p(r0, y0, k), p(r0, y0, k + 1), p(r1, y1, k + 1), p(r1, y1, k), color, layer, [u, y0 / STOREY / 2, v, y0 / STOREY / 2, v, y1 / STOREY / 2, u, y1 / STOREY / 2])
      }
    }
    const [r, up] = side[side.length - 1]
    if (r > 0.05) for (let k = 0; k < n; k++) this.triangle([x, y + up, z], p(r, up, k), p(r, up, k + 1), color, layer === 'light' ? 'light' : 'plain')
  }

  cylinder(x: number, y: number, z: number, r: number, h: number, color: string, n = 16, layer: Layer | 'light' = 'plain', top = r) {
    this.round(x, y, z, [[r, y === 0 ? -this.foot : 0], [r, 0], [top, h]], color, n, layer)
  }

  /** Half an egg. `lean` below 1 makes it pointed, as an onion is. */
  dome(x: number, y: number, z: number, r: number, h: number, color: string, n = 20, layer: Layer | 'light' = 'plain', squash = 1) {
    this.round(x, y, z, [0, 0.2, 0.4, 0.58, 0.74, 0.87, 0.96, 1].map((f) => [r * Math.cos((f * Math.PI) / 2), h * Math.sin((f * Math.PI) / 2)] as const), color, n, layer, squash)
  }

  /** A pitched roof with its ridge along x, or a hipped one when `hip` is above 0. */
  roof(x: number, y: number, z: number, w: number, h: number, d: number, color: string, hip = 0) {
    const [l, r, b, f] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2]
    const [a, c]: P3[] = [[l + hip, y + h, z], [r - hip, y + h, z]]
    const uv = [0, 0, w / 4, 0, w / 4, d / 8, 0, d / 8]
    this.quad([l, y, f], [r, y, f], c, a, color, 'tiles', uv)
    this.quad([r, y, b], [l, y, b], a, c, color, 'tiles', uv)
    this.triangle([l, y, b], [l, y, f], a, color)
    this.triangle([r, y, f], [r, y, b], c, color)
  }

  /** A straight bar between two points. */
  beam(a: P3, b: P3, thick: number, color: string, layer: Layer | 'light' = 'plain') {
    const way = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    if (way.length() < 0.01) return
    const side = new THREE.Vector3(0, 1, 0).cross(way)
    if (side.length() < 1e-3 * way.length()) side.set(1, 0, 0)
    side.setLength(thick / 2)
    const up = way.clone().cross(side).setLength(thick / 2)
    const p = (o: P3, s: number, t: number): P3 => [o[0] + side.x * s + up.x * t, o[1] + side.y * s + up.y * t, o[2] + side.z * s + up.z * t]
    const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
    ring.forEach(([s, t], i) => {
      const [q, r] = ring[(i + 1) % 4]
      this.quad(p(a, s, t), p(a, q, r), p(b, q, r), p(b, s, t), color, layer)
    })
  }

  /** Bars along a row of points. */
  path(points: readonly P3[], thick: number, color: string, layer: Layer | 'light' = 'plain') {
    for (let i = 0; i + 1 < points.length; i++) this.beam(points[i], points[i + 1], thick, color, layer)
  }

  /** A round arch in the plane of the front. */
  arch(x: number, y: number, z: number, wide: number, high: number, thick: number, color: string, n = 10) {
    this.path(Array.from({ length: n + 1 }, (_, i) => [x - Math.cos((i / n) * Math.PI) * wide / 2, y + Math.sin((i / n) * Math.PI) * high, z] as const), thick, color)
  }

  /** A dark arched opening on a wall at depth z. */
  opening(x: number, y: number, z: number, w: number, h: number, color = '#2b2f36', n = 6) {
    const r = w / 2
    const straight = Math.max(0, h - r)
    this.quad([x - r, y, z], [x + r, y, z], [x + r, y + straight, z], [x - r, y + straight, z], color)
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * Math.PI, ((i + 1) / n) * Math.PI]
      this.triangle([x, y + straight, z], [x + Math.cos(a) * r, y + straight + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + straight + Math.sin(b) * r, z], color)
    }
  }

  /** A mast or tower of open steelwork that gets narrower towards the top. */
  lattice(x: number, y: number, z: number, low: number, high: number, h: number, color: string, stages = Math.max(3, Math.round(h / 7)), other = color) {
    const r = (f: number) => (low + (high - low) * f) / 2
    const corner = (f: number, k: number): P3 => [x + [-1, 1, 1, -1][k % 4] * r(f), y + f * h, z + [-1, -1, 1, 1][k % 4] * r(f)]
    const thick = Math.max(0.16, low * 0.06)
    for (let i = 0; i < stages; i++) {
      const [f, g] = [i / stages, (i + 1) / stages]
      const c = i % 2 ? other : color
      for (let k = 0; k < 4; k++) {
        this.beam(corner(f, k), corner(g, k), thick, c)
        this.beam(corner(f, k), corner(g, k + 1), thick * 0.6, c)
        this.beam(corner(g, k), corner(g, k + 1), thick * 0.6, c)
      }
    }
  }

  /** A board with one of the made-up names on it, facing the front, or both ways. */
  board(x: number, y: number, z: number, w: number, h: number, ad: number, both = false) {
    const [layer, low] = adCell(ad % AD_COUNT)
    const names = Math.max(1, Math.round(w / (h * 2)))
    const c = new THREE.Color('#ffffff').multiplyScalar(0.82)
    this.walls.kind = layer
    const face = (s: number) => this.walls.quad(this.at([x - (s * w) / 2, y, z]), this.at([x + (s * w) / 2, y, z]), this.at([x + (s * w) / 2, y + h, z]), this.at([x - (s * w) / 2, y + h, z]), c, [0, low, names, low, names, low + 0.496, 0, low + 0.496])
    face(1)
    if (both) {
      const back = this.part(x, y, z - 0.6, Math.PI)
      back.board(0, 0, 0, w, h, ad)
    }
  }
}

export const rect = (x: number, z: number, w: number, d: number): [number, number][] => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]]
/** A rectangle with round ends, as a running track has. */
export const pill = (x: number, z: number, w: number, d: number, n = 8): [number, number][] => {
  const [r, half] = [d / 2, Math.max(0, w / 2 - d / 2)]
  const end = (cx: number, from: number) => Array.from({ length: n + 1 }, (_, i): [number, number] => {
    const a = from + (i / n) * Math.PI
    return [cx + Math.cos(a) * r, z + Math.sin(a) * r]
  })
  return [...end(x + half, -Math.PI / 2), ...end(x - half, Math.PI / 2)]
}
export const oval = (x: number, z: number, w: number, d: number, n = 28, power = 1): [number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const [c, s] = [Math.cos((i / n) * Math.PI * 2), Math.sin((i / n) * Math.PI * 2)]
    // A power below 1 squares the corners off.
    return [x + (Math.sign(c) * Math.abs(c) ** power * w) / 2, z + (Math.sign(s) * Math.abs(s) ** power * d) / 2]
  })
/** `n` places spread evenly over `w`, from the middle out. */
export const spread = (n: number, w: number) => Array.from({ length: n }, (_, i) => ((i + 0.5) / n - 0.5) * w)
