import * as THREE from 'three'
import type { Course } from '../engine/course'
import type { Block } from './env-buildings'
import type { Span } from './env-far'
import { type Point, SHOULDER, STEP, type Strip } from './env-road'
import { adCell, layerOf } from './env-textures'
import type { Builder } from './mesh'

/** Metres from the edge of the road on the bridge to the rail in front of the parapet. */
const RAIL = 1.15
/** The parapet is this wide and this high, and the deck this thick. */
const [WIDE, HIGH, THICK] = [0.35, 1.15, 1.25]
/** Metres between the edge of the lower road and the walls it passes between, and to its rails there. */
const [CLEAR, INNER] = [3.6, 2.8]

/** Where the road passes over itself on a bridge. */
export interface Crossing {
  /** The sections at both ends of the bridge, which already stand on the ground. */
  from: number
  to: number
  /** Metres of the lap where the opening starts and ends, `off` metres right of the middle of the upper road. */
  opening(off: number): [number, number]
  /** Height of the lower road. */
  floor: number
}

/** Finds every place where the road crosses over itself, from the sections marked as bridge. */
export function crossings(course: Course, strip: Strip): Crossing[] {
  const { all } = strip
  const n = all.length
  const out: Crossing[] = []
  for (let i = 0; i < n; i++) {
    if (!all[i].bridge || all[(i + n - 1) % n].bridge) continue
    let last = i
    while (all[(last + 1) % n].bridge) last++
    const [from, to] = [i - 1, last + 1]
    const top = all[((from + to) >> 1) % n].pose
    // The lower road is close to straight for the few metres that matter.
    const under = all.filter((s) => s.pose.y < top.y - 3.5).reduce((a, b) => (Math.hypot(a.pose.x - top.x, a.pose.z - top.z) < Math.hypot(b.pose.x - top.x, b.pose.z - top.z) ? a : b))
    const low = under.pose
    const across = (m: number, off: number) => {
      const p = course.at(m / course.length, off)
      return (p.x - low.x) * -low.dz + (p.z - low.z) * low.dx
    }
    const [m0, m1] = [from * STEP, to * STEP].map((m) => (m * course.length) / (n * STEP))
    out.push({
      from, to, floor: low.y,
      opening: (off) => {
        const way = across(m1, off) > across(m0, off) ? 1 : -1
        const meet = (goal: number) => {
          let [a, b] = [m0, m1]
          for (let k = 0; k < 20; k++) {
            const m = (a + b) / 2
            if ((across(m, off) - goal) * way < 0) a = m
            else b = m
          }
          return (a + b) / 2
        }
        const [a, b] = [meet(-under.left - CLEAR), meet(under.right + CLEAR)]
        return [Math.min(a, b), Math.max(a, b)]
      },
    })
    i = last
  }
  return out
}

/** How far out the barriers may stand near a bridge: along its parapets above, and in front of its walls below. */
export function narrowed(strip: Strip, list: Crossing[]): Map<number, number> {
  const { all } = strip
  const n = all.length
  const out = new Map<number, number>()
  for (const c of list) {
    const reach = Math.max(...[-1, 1].map((s) => (s < 0 ? all[c.from % n].left : all[c.from % n].right) + SHOULDER + WIDE))
    for (let k = c.from; k <= c.to; k++) for (const side of [0, 1]) out.set((k % n) * 2 + side, RAIL)
    // Below, wherever the bridge or the walls it stands on are close overhead.
    all.forEach(({ pose, left, right }, i) => {
      if (Math.abs(pose.y - c.floor) > 2) return
      for (const [side, off] of [[0, -left - CLEAR], [1, right + CLEAR]]) {
        const [x, z] = [pose.x - pose.dz * off, pose.z + pose.dx * off]
        for (let k = c.from; k <= c.to; k++) {
          const p = all[k % n].pose
          if (Math.hypot(p.x - x, p.z - z) < reach + STEP) out.set(i * 2 + side, INNER)
        }
      }
    })
  }
  return out
}

/**
 * Concrete bridges where the road crosses itself: a deck with parapets, and solid ends that stand
 * on the ground beside the lower road. Returns what they hide.
 */
export function buildCrossings(out: Builder, course: Course, strip: Strip, list: Crossing[]): { spans: Span[]; blocks: Block[] } {
  const [spans, blocks]: [Span[], Block[]] = [[], []]
  const [wall, pale, dark] = ['#a3a49f', '#c3c4bf', '#5d5f5e'].map((c) => new THREE.Color(c).multiplyScalar(0.62))
  const board = new THREE.Color('#ffffff').multiplyScalar(0.82)
  const n = strip.all.length
  list.forEach((c, number) => {
    const metre = course.length / n
    const [start, end] = [c.from * metre, c.to * metre]
    const spot = (m: number, side: -1 | 1, off: number, up: number): Point => {
      const e = course.edges(m / course.length)
      const p = course.at(m / course.length, side * ((side < 0 ? e.left : e.right) + off))
      return [p.x, p.y + up, p.z]
    }
    const [inner, outer] = [SHOULDER, SHOULDER + WIDE]
    const down = (p: Point): Point => [p[0], c.floor - 1.5, p[2]]
    const gate = ([-1, 1] as const).map((side) => {
      const e = course.edges((start + end) / 2 / course.length)
      return c.opening(side * ((side < 0 ? e.left : e.right) + outer))
    })
    ;([-1, 1] as const).forEach((side, s) => {
      const [a, b] = gate[s]
      const steps = [start]
      for (let m = start + metre; m < end - 0.5; m += metre) if ([a, b].every((v) => Math.abs(m - v) > 0.8)) steps.push(m)
      steps.push(a, b, end)
      steps.sort((p, q) => p - q)
      const face = (m0: number, m1: number, [d0, u0]: number[], [d1, u1]: number[], color: THREE.Color) => out.quad(spot(m0, side, d0, u0), spot(m1, side, d0, u0), spot(m1, side, d1, u1), spot(m0, side, d1, u1), color)
      for (let k = 0; k + 1 < steps.length; k++) {
        const [m0, m1] = [steps[k], steps[k + 1]]
        out.kind = layerOf('plain')
        face(m0, m1, [inner, 0], [inner, HIGH], pale)
        face(m0, m1, [inner, HIGH], [outer + 0.12, HIGH], pale)
        face(m0, m1, [outer + 0.12, HIGH], [outer + 0.12, HIGH - 0.3], pale)
        face(m0, m1, [outer + 0.12, HIGH - 0.3], [outer, HIGH - 0.3], dark)
        if (m0 >= a - 0.01 && m1 <= b + 0.01) face(m0, m1, [outer, HIGH - 0.3], [outer, -THICK], wall)
        else {
          // The ends reach the ground, cast in panels.
          out.kind = layerOf('concrete')
          const [p, q] = [spot(m0, side, outer, HIGH - 0.3), spot(m1, side, outer, HIGH - 0.3)]
          const [u, v, low] = [m0 / 6, m1 / 6, (c.floor - 1.5 - p[1]) / 6]
          out.quad(down(p), down(q), q, p, wall, [u, 1 + low, v, 1 + low, v, 1, u, 1])
        }
      }
      // The name of a partner hangs over the lower road, as on every bridge.
      const [layer, low] = adCell(number * 2 + s)
      out.kind = layer
      const [m0, m1] = side > 0 ? [a + 0.6, b - 0.6] : [b - 0.6, a + 0.6]
      const names = Math.max(1, Math.round((b - a) / 6))
      out.quad(spot(m0, side, outer + 0.1, -THICK + 0.1), spot(m1, side, outer + 0.1, -THICK + 0.1), spot(m1, side, outer + 0.1, HIGH - 0.4), spot(m0, side, outer + 0.1, HIGH - 0.4), board, [0, low, names, low, names, low + 0.496, 0, low + 0.496])
    })
    // The walls on both sides of the lower road, and the ceiling between them.
    const corner = (s: 0 | 1, k: 0 | 1) => spot(gate[s][k], s ? 1 : -1, outer, -THICK)
    for (const k of [0, 1] as const) {
      const [p, q] = [corner(0, k), corner(1, k)]
      const long = Math.hypot(p[0] - q[0], p[2] - q[2]) / 6
      out.kind = layerOf('concrete')
      out.quad(down(p), down(q), q, p, wall, [0, 0, long, 0, long, 1, 0, 1])
    }
    out.kind = layerOf('plain')
    out.quad(corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1), dark)
    // Beams along the ceiling, from wall to wall.
    for (const f of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      const [p, q] = ([0, 1] as const).map((k) => new THREE.Vector3(...corner(0, k)).lerp(new THREE.Vector3(...corner(1, k)), f))
      const way = q.clone().sub(p)
      const long = way.length()
      out.box((p.x + q.x) / 2, p.y - 0.35, (p.z + q.z) / 2, 0.7, 0.36, long, way.x / long, way.z / long, wall)
    }

    const top = spot((start + end) / 2, 1, 0, 0)[1]
    const flat = (m: number, s: 0 | 1) => {
      const [x, , z] = spot(m, s ? 1 : -1, outer, 0)
      return new THREE.Vector2(x, z)
    }
    const wide = flat(start, 0).distanceTo(flat(start, 1))
    // A view of the cars on the bridge starts just above the deck.
    spans.push({ a: flat(gate[0][0], 0).lerp(flat(gate[1][0], 1), 0.5), b: flat(gate[0][1], 0).lerp(flat(gate[1][1], 1), 0.5), wide: wide - 2, low: top - THICK, high: top - 0.6 })
    for (const pts of [[flat(start, 0), flat(start, 1), flat(gate[1][0], 1), flat(gate[0][0], 0)], [flat(gate[0][1], 0), flat(gate[1][1], 1), flat(end, 1), flat(end, 0)]]) {
      const base = c.floor - 1.5
      blocks.push({ pts, base, h: top - 0.1 - base, away: pts.map((p) => course.survey(p.x, p.y).away), box: new THREE.Box2().setFromPoints(pts) })
    }
  })
  return { spans, blocks }
}
