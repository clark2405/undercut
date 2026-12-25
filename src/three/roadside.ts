import * as THREE from 'three'
import type { Course } from '../engine/course'
import { Kit, type P3 } from './landmark-kit'
import { type Builder, inside } from './mesh'

/** Sights that follow the road or stand over it, so they have no box of their own. */

/** Baku's old town, where nothing is taller than the wall round it. */
const OLD_TOWN: [x: number, z: number][] = [[-1150, 425], [-1085, 600], [-1100, 770], [-1250, 900], [-1430, 720], [-1410, 440], [-1240, 425]]

/** Height of the hotel in Abu Dhabi below its net. */
const HOTEL = 27

/** Makes the buildings that the map has too tall as low as they are. */
export function lower(slug: string, blocks: { pts: THREE.Vector2[]; h: number }[], hotel?: THREE.Vector2[]) {
  if (hotel && slug === 'yas-marina-circuit') {
    for (const b of blocks) if (b.pts.some((p) => inside(hotel, p.x, p.y))) b.h = Math.min(b.h, HOTEL)
  }
  if (slug !== 'baku') return
  const town = OLD_TOWN.map(([x, z]) => new THREE.Vector2(x, z))
  for (const b of blocks) {
    const [x, z] = [b.pts.reduce((m, p) => m + p.x, 0) / b.pts.length, b.pts.reduce((m, p) => m + p.y, 0) / b.pts.length]
    if (inside(town, x, z)) b.h = Math.min(b.h, 8.5)
  }
}

/**
 * The hotel in Abu Dhabi: a bridge from one wing to the other across the track, and one net of
 * steel and glass diamonds over the whole of it. `pts` is its outline on the map.
 */
function net(k: Kit, course: Course, pts: THREE.Vector2[], ground: number, lit: boolean, wings: THREE.Vector2[][]) {
  const [x0, x1] = [Math.min(...pts.map((p) => p.x)) - 5, Math.max(...pts.map((p) => p.x)) + 5]
  const n = Math.round((x1 - x0) / 4.5)
  const m = 20
  /** The outline cut across at x: the first and last z in it. */
  const cut = (x: number): [number, number] => {
    const hits = pts.flatMap((p, i) => {
      const q = pts[(i + 1) % pts.length]
      return (p.x <= x) !== (q.x <= x) ? [p.y + ((q.y - p.y) * (x - p.x)) / (q.x - p.x)] : []
    })
    return hits.length ? [Math.min(...hits), Math.max(...hits)] : [NaN, NaN]
  }
  const raw = Array.from({ length: n + 1 }, (_, i) => cut(Math.min(Math.max(x0 + 6 + ((x1 - x0 - 12) * i) / n, x0 + 6), x1 - 6)))
  // The net is one soft shape, so it swings where the walls below turn a corner.
  const soft = raw.map((_, i) => [0, 1].map((e) => {
    let [sum, all] = [0, 0]
    for (let j = -4; j <= 4; j++) {
      const v = raw[Math.max(0, Math.min(n, i + j))][e]
      if (Number.isFinite(v)) [sum, all] = [sum + v * (5 - Math.abs(j)), all + 5 - Math.abs(j)]
    }
    return sum / all
  }))
  const at = (i: number, j: number): P3 => {
    const f = Math.max(0, Math.min(1, i / n))
    const [a, b] = soft[Math.round(f * n)]
    const x = x0 + (x1 - x0) * f
    const t = Math.max(0, Math.min(1, j / m)) * Math.PI
    const [mid, half] = [(a + b) / 2, (b - a) / 2 + 9]
    const z = mid - Math.cos(t) * half
    const crown = 38 + 5 * Math.sin(f * 7 + 0.6) + 2.5 * Math.sin(f * 15)
    let y = Math.max(4.5, crown * Math.min(1, f * 9 + 0.35, (1 - f) * 9 + 0.35) * Math.sin(t) ** 0.5)
    if (wings.some((w) => inside(w, x, z) || w.some((p) => Math.hypot(p.x - x, p.y - z) < 3))) y = Math.max(y, HOTEL + 3 + 4 * Math.sin(t))
    const s = course.survey(x, z)
    const e = course.edges(s.progress)
    if (s.away < Math.max(e.left, e.right) + 9) y = Math.max(y, 15)
    return [x, ground + y, z]
  }
  const colors = ['#7a5cff', '#4f7bff', '#b45cff', '#5fb4ff']
  const bar = (a: P3, b: P3, i: number, j: number) => {
    // By day it is white steel. Its lights come on at sunset.
    const on = lit && (i + j * 3) % 5 < 2
    k.beam(a, b, 0.34, on ? colors[(i >> 2) % 4] : '#e4ecee', on ? 'light' : 'plain')
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    if ((i + j) % 2) bar(at(i, j), at(i + 1, j + 1), i, j)
    else bar(at(i + 1, j), at(i, j + 1), i, j)
    if (j === 0 || i === 0) k.beam(j === 0 ? at(i, 0) : at(0, j), j === 0 ? at(i + 1, 0) : at(0, j + 1), 0.5, '#dfe5e6')
    if (i % 4 === 0 && (j === 0 || j === m - 1)) {
      const [x, y, z] = at(i, j === 0 ? 0 : m)
      if (y - ground < 6) k.beam([x, ground - 3, z], [x, y, z], 0.6, '#dfe5e6')
    }
  }
}

/** The wide link between the wings, high enough for the cars to pass below. */
function link(k: Kit, course: Course, at: number, ground: number) {
  const p = course.at(at)
  const e = course.edges(at)
  const [a, b] = [-e.left - 9, e.right + 9]
  const spot = (s: number, f: number, up: number): P3 => [p.x - p.dz * s + p.dx * f, ground + up, p.z + p.dx * s + p.dz * f]
  const [half, low, high] = [11, 8.5, 17]
  for (const f of [-half, half]) k.quad(spot(a, f, low), spot(b, f, low), spot(b, f, high), spot(a, f, high), '#4d606c', 'glass', [0, 0, 3, 0, 3, 1.25, 0, 1.25])
  k.quad(spot(a, -half, low), spot(b, -half, low), spot(b, half, low), spot(a, half, low), '#c9ced0')
  k.quad(spot(a, -half, high), spot(b, -half, high), spot(b, half, high), spot(a, half, high), '#d5d9da')
  for (const f of [-half, half]) k.beam(spot(a, f * 1.02, low), spot(b, f * 1.02, low), 0.7, '#e6eaeb')
}

/** `built` is set where the circuit's own file builds the hotel. */
export function addRoadside(out: Builder, lamps: Builder, slug: string, course: Course, marks: { kind: string; pts: THREE.Vector2[] }[], bright: number, sky: string, blocks: { pts: THREE.Vector2[] }[], built = false) {
  // Everything here is given in metres on the map.
  const k = new Kit(out, lamps, { x: 0, y: 0, z: 0, fx: 0, fz: 1, w: 1, d: 1, h: 1 }, bright, sky === 'night')
  const hotel = !built && slug === 'yas-marina-circuit' && marks.find((m) => m.kind === 'shell')
  if (hotel) {
    const over = Array.from({ length: 800 }, (_, i) => i / 800).filter((f) => {
      const p = course.at(f)
      return inside(hotel.pts, p.x, p.z)
    })
    if (!over.length) return
    const at = over[over.length >> 1]
    const p = course.at(at)
    const ground = course.survey(p.x, p.z).y
    link(k, course, at, ground)
    net(k, course, hotel.pts, ground, sky !== 'day', blocks.map((b) => b.pts).filter((w) => w.some((q) => inside(hotel.pts, q.x, q.y))))
  }
}
