import * as THREE from 'three'
import type { Course } from '../engine/course'
import type { Span } from './env-far'
import type { Lake } from './env-ground'
import { layerOf } from './env-textures'
import { Kit } from './landmark-kit'
import { yacht } from './landmark-shapes'
import { type Builder, inside } from './mesh'
import { random } from './textures'

/** Where boats lie along the quay: a stretch of the lap, the furthest from the road, and their lengths. */
export interface Moorings {
  from: number
  to: number
  away: number
  long: [number, number]
}

/** How far from the track shores are still built up. */
const NEAR = 520

/** Metres from the edge of the road to the water at least, which leaves room for the barrier and the edge of the quay. */
const DRY = 2.6

/** Upright walls along the water, with a stone edge on top. */
export function addQuays(out: Builder, water: Lake[], course: Course) {
  const [stone, edge] = ['#a89f8d', '#c9c2b2'].map((c) => new THREE.Color(c).multiplyScalar(0.66))
  // A map that is a few metres off would put the quay on the road, so it is kept beside it.
  const beside = (p: THREE.Vector2) => {
    const { progress, away } = course.survey(p.x, p.y)
    const { left, right } = course.edges(progress)
    if (away > Math.max(left, right) + DRY) return p
    const c = course.at(progress)
    const side = (p.x - c.x) * -c.dz + (p.y - c.z) * c.dx < 0 ? -1 : 1
    const off = (side < 0 ? left : right) + DRY
    return away > off ? p : new THREE.Vector2(c.x - c.dz * side * off, c.z + c.dx * side * off)
  }
  for (const { pts, level } of water) {
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length]
      const whole = p.distanceTo(q)
      if (whole < 0.2) return
      const parts = Math.min(60, Math.max(1, Math.round(whole / 12)))
      for (let k = 0; k < parts; k++) {
        const [a, b] = [beside(p.clone().lerp(q, k / parts)), beside(p.clone().lerp(q, (k + 1) / parts))]
        const long = a.distanceTo(b)
        if (long < 0.05) continue
        const [s, t] = [course.survey(a.x, a.y), course.survey(b.x, b.y)]
        if (Math.min(s.away, t.away) > NEAR) continue
        // Outlines all run the same way round, so the land is always on the same side.
        const [nx, nz] = [(b.y - a.y) / long, -(b.x - a.x) / long]
        const [y0, y1] = [s.y + 0.12, t.y + 0.12]
        out.kind = layerOf('concrete')
        out.quad([a.x, level - 2, a.y], [b.x, level - 2, b.y], [b.x, y1, b.y], [a.x, y0, a.y], stone, [0, 0, 3, 0, 3, 1, 0, 1])
        out.kind = layerOf('plain')
        out.quad([a.x, y0, a.y], [b.x, y1, b.y], [b.x + nx * 1.3, y1, b.y + nz * 1.3], [a.x + nx * 1.3, y0, a.y + nz * 1.3], edge)
      }
    })
  }
}

/** Yachts side by side with their sterns to the quay, and a few at anchor. Returns them for what they hide. */
export function addYachts(out: Builder, lamps: Builder, water: Lake[], course: Course, where: Moorings[], bright: number, night: boolean, stands: THREE.Vector2[][]): Span[] {
  const hulls: Span[] = []
  const next = random(303)
  const taken: { x: number; z: number; r: number }[] = []
  const wet = (x: number, z: number) => water.some((w) => inside(w.pts, x, z)) && !stands.some((pts) => inside(pts, x, z))
  const moor = (x: number, z: number, fx: number, fz: number, long: number, level: number) => {
    const clear = [0.15, 0.4, 0.7, 1, 1.25].every((f) => [-0.12, 0.12].every((s) => wet(x + fx * long * f - fz * long * s, z + fz * long * f + fx * long * s)))
    const middle = { x: x + fx * long * 0.5, z: z + fz * long * 0.5, r: long * 0.5 }
    if (!clear || taken.some((t) => {
      // Neighbours may lie side by side, but not on top of each other.
      const [dx, dz] = [middle.x - t.x, middle.z - t.z]
      const across = Math.abs(dx * -fz + dz * fx)
      const along = Math.abs(dx * fx + dz * fz)
      return across < (t.r + middle.r) * 0.25 + 0.6 && along < t.r + middle.r
    })) return false
    taken.push(middle)
    hulls.push({ a: new THREE.Vector2(x, z), b: new THREE.Vector2(x + fx * long, z + fz * long), wide: long * 0.22, low: level, high: level + long * 0.28 })
    yacht(new Kit(out, lamps, { x, y: level, z, fx: -fx, fz: -fz, w: 0, d: 0, h: 0 }, bright, night), long)
    return true
  }
  for (const { from, to, away, long: [least, most] } of where) {
    for (const { pts, level } of water) {
      pts.forEach((p, i) => {
        const q = pts[(i + 1) % pts.length]
        const long = p.distanceTo(q)
        const [fx, fz] = [-(q.y - p.y) / long, (q.x - p.x) / long]
        for (let m = 3; m < long && taken.length < 90; m += 2.5) {
          const [x, z] = [p.x + ((q.x - p.x) * m) / long, p.y + ((q.y - p.y) * m) / long]
          const s = course.survey(x, z)
          if (s.away > away || s.progress < from || s.progress > to) continue
          const size = least + (most - least) * next() ** 1.6
          if (moor(x + fx * 2.5, z + fz * 2.5, fx, fz, size, level)) m += size * 0.2
        }
      })
    }
  }
  return hulls
}
