import * as THREE from 'three'
import type { Own } from './circuits/own'
import type { Scenery } from '../engine/circuit'
import type { Course } from '../engine/course'
import type { Block } from './env-buildings'
import type { Span } from './env-far'
import type { StandPlan } from './env-stands'
import { beside, type Point, STEP, type Strip } from './env-road'
import { AD_COUNT, adCell, BOARD, boardCell, DISTANCES, curvedFenceTexture, fenceTexture, layerOf } from './env-textures'
import { type Builder, inside, outline } from './mesh'
import { random } from './textures'
import type { Theme } from './theme'

/** Metres from the edge of the road to the barrier, per section and side. NaN where there is none. */
export type Barriers = Float32Array

const FURTHEST = 70
/** Sections in one run of boards: 36 m, or eight boards. */
const BOARD_RUN = 12
/** Metres a concrete wall and its fence need in front of a house. */
const BEHIND = 0.6
const slot = (i: number, side: number) => i * 2 + (side > 0 ? 1 : 0)

/**
 * Tells how many metres a place lies behind the barrier on its side of the road, or in front of it when below 0.
 * Where none stands, or a circuit builds its own, that is no limit.
 */
export function shelter(course: Course, strip: Strip, barriers: Barriers) {
  const n = strip.all.length
  return (x: number, z: number) => {
    const { progress, away } = course.survey(x, z)
    const i = Math.floor(progress * n) % n
    const { pose } = strip.all[i]
    const side = (x - pose.x) * -pose.dz + (z - pose.z) * pose.dx < 0 ? -1 : 1
    // It may stand further back at the next section, and a place can be as near to that one.
    return Math.min(...[i, (i + 1) % n, (i + n - 1) % n].map((j) => {
      const off = barriers[slot(j, side)]
      return Number.isNaN(off) ? Infinity : away - Math.abs(strip.edge(j, side)) - off
    }))
  }
}

/**
 * Puts the barrier behind any gravel or tarmac run-off, and in front of stands and buildings.
 * `most` has the furthest it may stand near a bridge, by section and side. On city streets it stands
 * right by the road, except behind the outlines in `escapes`.
 */
export function placeBarriers(course: Course, strip: Strip, scenery: Scenery, blocks: Block[], lane: THREE.Vector2[], theme: Theme, most: Map<number, number> = new Map(), fan = false, escapes: number[][] = [], wall?: Own['wall']): Barriers {
  const n = strip.all.length
  const raw = new Float32Array(n * 2).fill(NaN)
  const beds = [...scenery.sand, ...(theme.walls ? [] : scenery.paved)].map(outline).filter((p) => p.length > 2)
    .map((pts) => ({ pts, box: new THREE.Box2().setFromPoints(pts) }))
  const ways = theme.walls ? escapes.map(outline).filter((p) => p.length > 2).map((pts) => ({ pts, box: new THREE.Box2().setFromPoints(pts) })) : []
  const at = new THREE.Vector2()
  strip.all.forEach((s, i) => {
    if (s.bridge) return
    for (const side of [-1, 1] as const) {
      const [edge, room] = [strip.edge(i, side), strip.room(i, side)]
      const asked = wall?.((i / n) * 100, side)
      if (asked !== undefined) {
        raw[slot(i, side)] = Math.max(0.6, asked - Math.abs(edge))
        continue
      }
      if (theme.walls) {
        let off = Math.min(1.8, room - 0.5)
        if (off < 0.6) continue
        for (let d = off; d < 40; d += 0.5) {
          const [x, , z] = beside(s, edge + d * side)
          at.set(x, z)
          if (!ways.some((b) => b.box.containsPoint(at) && inside(b.pts, x, z))) break
          off = d
        }
        // In narrow streets the houses begin right behind it, so it moves up to leave them room for its fence.
        const [ax, , az] = beside(s, edge)
        const close = blocks.filter((b) => b.box.distanceToPoint(at.set(ax, az)) < off + 1.2)
        for (let d = 0.8; close.length && d < off + BEHIND; d += 0.1) {
          const [x, , z] = beside(s, edge + d * side)
          if (!close.some((b) => inside(b.pts, x, z))) continue
          off = Math.max(0.3, d - BEHIND)
          break
        }
        raw[slot(i, side)] = off
        continue
      }
      let end = 0
      let free = Math.min(room - 1.5, FURTHEST)
      if (room > 14) {
        free = FURTHEST
        for (let d = 3; d <= FURTHEST; d += d < 12 ? 3 : 4) {
          const [x, , z] = beside(s, edge + d * side)
          at.set(x, z)
          // Another road, or something solid, is as far as it can go.
          if (blocks.some((b) => b.box.containsPoint(at) && inside(b.pts, x, z)) || (d > 14 && course.survey(x, z).away < Math.abs(edge) + d - 2)) {
            free = d - (d > 14 ? 5 : 4)
            break
          }
          if (beds.some((b) => b.box.containsPoint(at) && inside(b.pts, x, z))) end = d + 3
        }
      }
      const off = Math.min(Math.max(11, end), free)
      if (off >= 3) raw[slot(i, side)] = off
    }
  })
  for (const [k, off] of most) raw[k] = Number.isNaN(raw[k]) ? off : Math.min(raw[k], off)
  // Barriers run in smooth lines, so spread each one's distance along the road.
  const out = raw.slice()
  if (theme.walls) {
    for (let k = 0; k < n * 2; k++) if (wall?.(((k >> 1) / n) * 100, k % 2 ? 1 : -1) === undefined) for (const by of [-3, -2, -1, 1, 2, 3]) {
      const next = raw[(k + by * 2 + n * 2) % (n * 2)] + Math.abs(by) * 0.12 - 0.12
      if (next < out[k]) out[k] = next
    }
  }
  if (!theme.walls) {
    for (const side of [-1, 1]) {
      for (const way of [1, -1]) {
        for (let k = 0; k < n * 2; k++) {
          const i = (((way * k) % n) + n) % n
          const [a, b] = [out[slot((i - way + n) % n, side)], out[slot(i, side)]]
          // Round the outside of a hairpin there are many metres of barrier to one of road, so it may turn away faster
          // there, up to the step that still counts as one line.
          const most = fan ? Math.min(3.3, 1.1 + 1.6 * Math.max(0, -strip.all[i].bend * side) * a) : 1.1
          if (a < b - most) out[slot(i, side)] = a + most
        }
      }
    }
  }
  // Every few metres, since the timing only has a point here and there.
  const way = lane.flatMap((p, i) => {
    const q = lane[Math.min(i + 1, lane.length - 1)]
    const n = Math.max(1, Math.ceil(p.distanceTo(q) / 3))
    return Array.from({ length: n }, (_, k) => new THREE.Vector2().lerpVectors(p, q, k / n))
  })
  const near = new THREE.Box2().setFromPoints(lane.length ? lane : [new THREE.Vector2(1e9, 1e9)]).expandByScalar(20)
  strip.all.forEach((s, i) => {
    for (const side of [-1, 1]) {
      const k = slot(i, side)
      if (Number.isNaN(out[k])) continue
      const [x, , z] = beside(s, strip.edge(i, side) + out[k] * side)
      if (!near.containsPoint(at.set(x, z))) continue
      if (way.some((q) => Math.hypot(q.x - x, q.y - z) < 7)) out[k] = NaN
    }
  })
  return out
}

/** Height of a catch fence, with the barrier under it. */
export const FENCE = 4.6
/** The side of a tall curved fence: metres in over the road and up, and how far up its picture that is. */
const CURVE: readonly [inward: number, up: number, v: number][] = [[0, 1.02, 0], [0, 3.7, 0.59], [0.45, 4.6, 0.81], [1.2, 5.05, 1]]

/** A length of catch fence, for what it veils: the two ends of its foot. */
export interface Rail {
  a: Point
  b: Point
  /** Metres to its top, where that is not the usual height. */
  high?: number
}

/** How high rails, walls and tyres stand. */
const SOLID = 1.05
/** Metres to a side of the squares that barriers are looked up by. A length of barrier is shorter than this. */
const SQUARE = 12

/** Everything solid that lines the road, for what it hides of the cars. */
export class Guards {
  private squares = new Map<number, Rail[]>()

  constructor(rails: readonly Rail[]) {
    for (const rail of rails) {
      const key = this.key(Math.floor((rail.a[0] + rail.b[0]) / 2 / SQUARE), Math.floor((rail.a[2] + rail.b[2]) / 2 / SQUARE))
      const list = this.squares.get(key)
      if (list) list.push(rail)
      else this.squares.set(key, [rail])
    }
  }

  private key = (i: number, j: number) => i * 8192 + j

  /** True when one of them covers what is at `to`, seen from `from`. */
  covers(from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }): boolean {
    const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z]
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / SQUARE))
    let [li, lj] = [Infinity, Infinity]
    for (let k = 0; k <= steps; k++) {
      const [i, j] = [Math.floor((from.x + (dx * k) / steps) / SQUARE), Math.floor((from.z + (dz * k) / steps) / SQUARE)]
      for (let u = i - 1; u <= i + 1; u++) for (let v = j - 1; v <= j + 1; v++) {
        // Those round the last step have been looked at.
        if (Math.abs(u - li) <= 1 && Math.abs(v - lj) <= 1) continue
        for (const { a, b, high = SOLID } of this.squares.get(this.key(u, v)) ?? []) {
          const [ex, ez] = [b[0] - a[0], b[2] - a[2]]
          const cross = dx * ez - dz * ex
          if (!cross) continue
          const f = ((a[0] - from.x) * ez - (a[2] - from.z) * ex) / cross
          const g = ((a[0] - from.x) * dz - (a[2] - from.z) * dx) / cross
          if (f > 0 && f < 1 && g >= 0 && g <= 1 && from.y + dy * f < a[1] + (b[1] - a[1]) * g + high) return true
        }
      }
      ;[li, lj] = [i, j]
    }
    return false
  }
}

/** Steel rail or concrete, tyres where cars run wide, and catch fencing in front of people. Returns where the fences stand, and adds every barrier to `solid`. */
export function addBarriers(out: Builder, wire: Builder, strip: Strip, barriers: Barriers, stands: Block[], start: number, theme: Theme, own?: Own, solid: Rail[] = []): Rail[] {
  const rails: Rail[] = []
  const { all } = strip
  const n = all.length
  const paint = new THREE.Color(own?.concrete ?? (theme.walls ? '#a9aaa8' : '#ffffff')).multiplyScalar(theme.walls ? 0.72 : 0.9)
  const white = new THREE.Color('#ffffff')
  const grey = new THREE.Color('#9aa0a4')
  const tyre = new THREE.Color('#e8e8e8')
  const pair = typeof own?.cover === 'string' ? undefined : own?.cover?.map((c) => new THREE.Color(c))
  const cover = pair ? pair[0] : own?.cover && new THREE.Color(own.cover as string)
  const foot = (i: number, side: -1 | 1, d: number, h: number): Point => {
    const p = strip.ground(i, side, d)
    return [p[0], p[1] + h, p[2]]
  }
  // Fences stand between the road and the people watching.
  const watched = (i: number, side: -1 | 1, d: number) => {
    const m = Math.abs(((i * STEP - start + (n * STEP) / 2) % (n * STEP) + n * STEP) % (n * STEP) - (n * STEP) / 2)
    if (m < 260) return true
    const [x, , z] = beside(all[i], strip.edge(i, side) + (d + 9) * side)
    return stands.some((b) => x > b.box.min.x - 22 && x < b.box.max.x + 22 && z > b.box.min.y - 22 && z < b.box.max.y + 22)
  }
  // Elsewhere they stand along the outside of corners, and here and there on straights.
  const fenced = (i: number, side: -1 | 1, d: number) =>
    d < 45 && (all[i].bend * side < -1 / 400 || random(Math.floor(i / 60) * 2 + (side > 0 ? 1 : 0) + 900)() < 0.3)
  // Boards come in runs of one name. They line the start, and stretches all round the lap.
  const banner = (i: number, side: number, d: number): number | null => {
    const run = Math.floor(i / BOARD_RUN)
    const roll = random(run * 2 + (side > 0 ? 1 : 0) + 700)
    const m = Math.abs(((i * STEP - start + (n * STEP) / 2) % (n * STEP) + n * STEP) % (n * STEP) - (n * STEP) / 2)
    const share = m < 320 ? 1 : d > 32 ? 0.2 : theme.walls ? 0.6 : 0.4
    return roll() < share ? Math.floor(roll() * AD_COUNT) : null
  }
  const board = new THREE.Color('#ffffff').multiplyScalar(0.82)
  const pad = new THREE.Color('#e0641a').multiplyScalar(0.8)
  const gaps = new Set(postSpots(n * STEP, all).map(({ i, side }) => ((i + 2) % n) * side))
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    for (const side of [-1, 1] as const) {
      let [a, b] = [barriers[slot(i, side)], barriers[slot(j, side)]]
      if (Number.isNaN(a) || Number.isNaN(b) || Math.abs(a - b) > 3.5) continue
      // On a bridge the parapet leaves no room for one.
      if (!theme.walls && gaps.has(i * side) && a > 2.5) {
        // A way through for marshals: this length of rail stands back, with orange pads at both ends.
        out.kind = layerOf('plain')
        for (const [k, d] of [[i, a], [j, b]]) {
          const [x, y, z] = strip.ground(k, side, d + 0.45)
          out.box(x, y, z, 1.1, 1.12, 0.22, all[k].pose.dx, all[k].pose.dz, pad)
        }
        a += 1
        b += 1
      }
      solid.push({ a: foot(i, side, a, 0), b: foot(j, side, b, 0) })
      const m = (i * STEP) / 4
      const uv = (low: number, high: number) => [m, low, m + STEP / 4, low, m + STEP / 4, high, m, high]
      // Two names are three steps long, and are asked for as one so that none is cut in half.
      const asked = own?.board?.(((i - (i % 3)) / n) * 100, side)
      const tyres = (asked === 'tyres' || (asked === undefined && all[i].bend * side < -1 / 150)) && !theme.walls && a > 6
      const ad = tyres || asked === 'tyres' ? null : asked === undefined ? banner(i, side, a) : asked
      // The names read left to right from the road, whichever side they are on.
      const [layer, base] = adCell(ad ?? 0)
      const [from, to] = side < 0 ? [i / 1.5, (i + 1) / 1.5] : [-i / 1.5, -(i + 1) / 1.5]
      const adUv = (low: number) => [from, base + low / 2, to, base + low / 2, to, base + 0.496, from, base + 0.496]
      if (theme.walls) {
        const steel = own?.steel && ad === null
        out.kind = ad === null ? layerOf(steel ? 'armco' : 'concrete') : layer
        out.quad(foot(i, side, a, steel ? 0.06 : -0.6), foot(j, side, b, steel ? 0.06 : -0.6), foot(j, side, b, 1.05), foot(i, side, a, 1.05), steel ? white : ad === null ? paint : board, ad === null ? uv(steel ? 0 : -0.5, 1) : adUv(-0.57))
        out.kind = layerOf('plain')
        out.quad(foot(i, side, a, 1.05), foot(j, side, b, 1.05), foot(j, side, b + 0.35, 1.05), foot(i, side, a + 0.35, 1.05), grey)
        out.quad(foot(i, side, a + 0.35, -0.6), foot(j, side, b + 0.35, -0.6), foot(j, side, b + 0.35, 1.05), foot(i, side, a + 0.35, 1.05), grey)
      } else {
        // Steel rails, or low white walls.
        const wall = ad === null && !!own?.walled
        out.kind = ad === null ? layerOf(wall ? 'concrete' : 'armco') : layer
        out.quad(foot(i, side, a, 0.08), foot(j, side, b, 0.08), foot(j, side, b, 1.02), foot(i, side, a, 1.02), ad === null ? (wall ? paint : white) : board, ad === null ? uv(0, 1) : adUv(0.008))
        out.kind = layerOf('plain')
        out.quad(foot(i, side, a, -0.9), foot(j, side, b, -0.9), foot(j, side, b, 0.08), foot(i, side, a, 0.08), new THREE.Color('#4a4d47'))
      }
      if (tyres) {
        // Tyres on the outside of slow corners.
        out.kind = layerOf(own?.cover ? 'plain' : 'tyres')
        out.quad(foot(i, side, a - 0.95, -0.3), foot(j, side, b - 0.95, -0.3), foot(j, side, b - 0.95, 1.05), foot(i, side, a - 0.95, 1.05), pair ? pair[i % 2] : cover ? (i % 5 ? cover : white) : tyre, uv(-0.28, 1).map((v, k) => (k % 2 ? v : v * 1.6)))
        out.kind = layerOf('plain')
        out.quad(foot(i, side, a - 0.95, 1.05), foot(j, side, b - 0.95, 1.05), foot(j, side, b, 1.05), foot(i, side, a, 1.05), cover || new THREE.Color('#1a1b1c'))
      }
      if (theme.walls || own?.fenced?.((i / n) * 100, side) || watched(i, side, a) || fenced(i, side, a)) {
        rails.push({ a: foot(i, side, a, 0), b: foot(j, side, b, 0), high: own?.curved && CURVE[3][1] })
        if (own?.curved) {
          const tint = new THREE.Color(own.curved((i / n) * 100, side))
          for (let k = 0; k < 3; k++) {
            const [[in0, up0, v0], [in1, up1, v1]] = [CURVE[k], CURVE[k + 1]]
            wire.quad(foot(i, side, a + 0.3 - in0, up0), foot(j, side, b + 0.3 - in0, up0), foot(j, side, b + 0.3 - in1, up1), foot(i, side, a + 0.3 - in1, up1), tint, [i, v0, i + 1, v0, i + 1, v1, i, v1])
          }
          continue
        }
        const back = theme.walls ? 0.2 : 0.7
        const [low, high] = [theme.walls ? 1.05 : 0, theme.walls ? 4.1 : 4]
        wire.quad(foot(i, side, a + back, low), foot(j, side, b + back, low), foot(j, side, b + back, high), foot(i, side, a + back, high), white, uv(0, 1))
        // The top leans in over the track.
        wire.quad(foot(i, side, a + back, high), foot(j, side, b + back, high), foot(j, side, b + back - 0.55, high + 0.5), foot(i, side, a + back - 0.55, high + 0.5), white, uv(0, 0.17))
      }
    }
  }
  return rails
}

export function fenceMesh(wire: Builder, theme: Theme, curved = false) {
  const material = new THREE.MeshStandardMaterial({
    map: curved ? curvedFenceTexture() : fenceTexture(), vertexColors: curved, side: THREE.DoubleSide, transparent: true, depthWrite: false, roughness: 0.6, color: curved ? '#ffffff' : theme.sky === 'night' ? '#8a8f92' : '#aab0b3',
  })
  // A fence right in front of the lens goes soft and out of the way, as it does on television.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= smoothstep(4.0, 12.0, length(vViewPosition));')
  }
  material.customProgramCacheKey = () => `fence ${curved}`
  const mesh = new THREE.Mesh(wire.build(), material)
  // Before the labels and the rain, which are see-through as well.
  mesh.renderOrder = -0.5
  return mesh
}

interface Site {
  course: Course
  strip: Strip
  barriers: Barriers
  theme: Theme
  blocked: (x: number, z: number) => boolean
  /** The circuit hangs up its own lamps. */
  hung?: boolean
}

const barrierAt = (site: Site, i: number, side: number) => site.barriers[slot(i, side)]

/** Corner numbers, and 150, 100 and 50 m boards before corners where cars really brake. */
export function addBoards(site: Site, faces: Builder, posts: Builder) {
  const { course, strip, theme } = site
  const n = strip.all.length
  const { corners } = course.replay.meta
  const white = new THREE.Color('#ffffff')
  const [grey, steel] = ['#70767b', '#c3c8ca'].map((c) => new THREE.Color(c))
  posts.kind = layerOf('plain')
  /** `off` is how many metres from the road it stands at most. */
  const board = (m: number, side: -1 | 1, cell: number, size: number, low: number, off = 5) => {
    const i = ((Math.round(m / STEP) % n) + n) % n
    const s = strip.all[i]
    if (s.bridge || strip.room(i, side) < 2) return
    const wall = barrierAt(site, i, side)
    // On streets the boards stand on top of the wall.
    const on = theme.walls && !Number.isNaN(wall)
    const d = on ? wall + 0.17 : theme.walls ? 1.6 : Number.isNaN(wall) ? 5 : Math.min(off, wall - 1.4)
    const [x, y, z] = strip.ground(i, side, d)
    if (site.blocked(x, z)) return
    const { dx, dz } = s.pose
    const up = theme.walls ? 1.3 : low
    const v = (k: number, h: number): Point => [x - dz * k * size * 0.5, y + h, z + dx * k * size * 0.5]
    const [u, w] = boardCell(cell)
    const [du, dv] = [1 / BOARD.across, 1 / BOARD.down]
    faces.quad(v(-1, up), v(1, up), v(1, up + size), v(-1, up + size), white, [u, w - dv, u + du, w - dv, u + du, w, u, w])
    posts.box(x + dx * 0.05, y + up, z + dz * 0.05, size, size, 0.06, dx, dz, grey)
    if (on) {
      // A post on a plate that is bolted to the wall, and two rails across the back of the board.
      posts.box(x + dx * 0.12, y + 1.03, z + dz * 0.12, 0.34, 0.05, 0.34, dx, dz, steel)
      posts.box(x + dx * 0.12, y + 1.03, z + dz * 0.12, 0.1, up + size - 1.03, 0.1, dx, dz, steel)
      for (const h of [0.16, 0.76]) posts.box(x + dx * 0.1, y + up + size * h, z + dz * 0.1, size * 0.94, 0.08, 0.06, dx, dz, steel)
    } else for (const k of [-0.32, 0.32]) posts.box(x - dz * k * size + dx * 0.06, y - 0.6, z + dx * k * size + dz * 0.06, 0.09, up + 0.7, 0.07, dx, dz, grey)
  }
  let last = -1e9
  corners.slice(0, 32).forEach((c, i) => {
    const corner = course.survey(c.x / 10, -c.y / 10).progress * course.length
    const outside = course.bend(corner / course.length) > 0 ? -1 : 1
    // At the barrier, clear of whatever run-off there is.
    board(corner - 25, outside, i, theme.walls ? 1.1 : 1.3, 1.5, 60)
    // Where the brakes go on before this corner, and how long the run up to it is.
    const back = Array.from({ length: 60 }, (_, k) => strip.all[((Math.round(corner / STEP) - k) % n + n) % n])
    const zone = back.filter((s) => s.brake > 0.5).length * STEP
    const straight = back.slice(12, 50).every((s) => Math.abs(s.bend) < 1 / 330)
    if (zone < 45 || !straight || corner - last < 260) return
    last = corner
    const turn = back.findIndex((s) => Math.abs(s.bend) < 1 / 330) * STEP
    DISTANCES.forEach((d, k) => board(corner - turn - d, outside, 32 + k, 0.95, 0.5))
  })
}

/** Where marshals stand: about every 200 m, on the outside of the road. */
export function postSpots(length: number, all: { bend: number }[]): { i: number; side: -1 | 1 }[] {
  const count = Math.round(length / 200)
  return Array.from({ length: count }, (_, k) => {
    const i = Math.floor(((k + 0.5) / count) * all.length)
    return { i, side: all[i].bend > 0 ? -1 : 1 }
  })
}

/** Marshal posts, big screens, flags, tents, lorries and, at night races, the floodlight masts. */
export function addFurniture(site: Site, out: Builder, lamps: Builder, stands: { block: Block; plan: StandPlan }[], clear: (x: number, z: number, gap: number) => boolean, paddock: THREE.Vector2[]): THREE.Vector2[] {
  const posts: THREE.Vector2[] = []
  const { course, strip, theme } = site
  const n = strip.all.length
  const next = random(91)
  const plain = layerOf('plain')
  const c = (hex: string, k = 0.8) => new THREE.Color(hex).multiplyScalar(k)
  const [white, orange, steel, dark] = [c('#ffffff', 0.85), c('#d8611a'), c('#9ba2a6', 0.7), c('#24282c')]
  const [yellow, navy, skin, glass] = [c('#e0b21e'), c('#262f42'), c('#b98a68'), c('#2c3840')]

  const person = (x: number, y: number, z: number, dx: number, dz: number, coat: THREE.Color) => {
    out.box(x, y, z, 0.34, 0.8, 0.26, dx, dz, navy)
    out.box(x, y + 0.8, z, 0.5, 0.64, 0.3, dx, dz, coat)
    out.box(x, y + 1.46, z, 0.2, 0.26, 0.22, dx, dz, skin)
  }
  // Posts behind the barrier: a hut on legs with a light panel, and marshals in orange.
  for (const { i, side } of postSpots(course.length, strip.all)) {
    const wall = barrierAt(site, i, side)
    if (Number.isNaN(wall) || strip.room(i, side) < (theme.walls ? 2 : 10)) continue
    const [x, y, z] = strip.ground(i, side, wall + (theme.walls ? 1.6 : 2.4))
    if (site.blocked(x, z)) continue
    const { dx, dz } = strip.all[i].pose
    out.kind = plain
    out.box(x, y - 0.5, z, 1.7, 1.5, 2.2, dx, dz, steel)
    for (const [a, b] of [[-0.75, -1], [0.75, -1], [0.75, 1], [-0.75, 1]]) out.box(x - dz * a + dx * b, y + 1, z + dx * a + dz * b, 0.08, 2.1, 0.08, dx, dz, steel)
    out.box(x, y + 3.1, z, 2.1, 0.14, 2.6, dx, dz, orange)
    out.box(x - dx * 1.6, y + 1.6, z - dz * 1.6, 1.05, 0.8, 0.14, dx, dz, dark)
    person(x + dx * 2.1, y, z + dz * 2.1, dx, dz, orange)
    if (next() < 0.6) person(x + dx * 3 - dz * 0.5, y, z + dz * 3 + dx * 0.5, dx, dz, orange)
    if (theme.walls) continue
    // The light panel by the rail, on a pole with a yellow and black edge.
    const [px, py, pz] = strip.ground(i, side, wall + 0.7)
    const [bx, bz] = [px - dx * 5, pz - dz * 5]
    out.box(bx, py - 0.5, bz, 0.12, 2.6, 0.12, dx, dz, steel)
    out.box(bx, py + 1.9, bz, 1.5, 1.1, 0.12, dx, dz, yellow)
    out.box(bx - dx * 0.06, py + 2, bz - dz * 0.06, 1.3, 0.9, 0.08, dx, dz, dark)
  }

  if (!theme.walls) {
    // Camera towers on the outside of every second corner or so.
    let last = -1e9
    for (let i = 0; i < n; i++) {
      const { bend, pose, bridge } = strip.all[i]
      if (bridge || Math.abs(bend) < 1 / 140 || (i - last) * STEP < 420) continue
      const side = bend > 0 ? -1 : 1
      const wall = barrierAt(site, i, side)
      if (Number.isNaN(wall)) continue
      const [x, y, z] = strip.ground(i, side, wall + 4.5)
      if (!clear(x, z, 2)) continue
      last = i
      const { dx, dz } = pose
      const high = 4.5 + next() * 2.5
      out.kind = plain
      for (const [a, b] of [[-0.9, -0.9], [0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]]) {
        const [lx, lz] = [x - dz * a + dx * b, z + dx * a + dz * b]
        out.box(lx, y - 1, lz, 0.08, high + 2, 0.08, dx, dz, steel)
      }
      for (let h = 1; h < high; h += 1.6) for (const k of [-0.9, 0.9]) {
        out.box(x + dx * k, y + h, z + dz * k, 1.8, 0.06, 0.06, dx, dz, steel)
        out.box(x - dz * k, y + h + 0.8, z + dx * k, 0.06, 0.06, 1.8, dx, dz, steel)
      }
      out.box(x, y + high - 0.1, z, 2, 0.12, 2, dx, dz, dark)
      for (const k of [-0.9, 0.9]) out.box(x + dx * k, y + high + 0.95, z + dz * k, 1.8, 0.06, 0.06, dx, dz, steel)
      person(x - dz * side * 0.4, y + high, z + dx * side * 0.4, dx, dz, navy)
      // The camera looks back up the road.
      const [cx, cz] = [x + dz * side * 0.4 - dx * 0.2, z - dx * side * 0.4 - dz * 0.2]
      out.box(cx, y + high, cz, 0.12, 1.2, 0.12, dx, dz, dark)
      out.box(cx, y + high + 1.2, cz, 0.34, 0.36, 0.9, dx, dz, dark)
    }
    // Cars, vans and tractors that stand ready behind the rail.
    for (let m = 210; m < course.length; m += 520) {
      const i = Math.floor(((m + next() * 160) / course.length) * n) % n
      const side = strip.all[i].bend > 0 ? -1 : 1
      const wall = barrierAt(site, i, side)
      if (Number.isNaN(wall) || strip.all[i].bridge) continue
      const [x, y, z] = strip.ground(i, side, wall + 5)
      if (!clear(x, z, 3)) continue
      const { dx, dz } = strip.all[i].pose
      const part = (f: number, up: number, wide: number, tall: number, long: number, color: THREE.Color) => out.box(x + dx * f, y + up, z + dz * f, wide, tall, long, dx, dz, color)
      const sort = next()
      out.kind = plain
      if (sort < 0.4) {
        // A tractor with a lifting arm, to take cars away.
        part(-0.2, 0.7, 1.9, 1, 4.2, yellow)
        part(-0.5, 1.7, 1.4, 1.2, 1.5, glass)
        part(-0.5, 2.9, 1.6, 0.12, 1.7, yellow)
        part(2.6, 2.4, 0.3, 0.3, 4.4, dark)
        for (const f of [-1.5, 1.2]) part(f, 0, 2.3, 1.2, 1.2, dark)
      } else {
        const van = sort > 0.7
        const paint = van ? white : c('#b3bcc2')
        part(0, 0.35, 1.9, van ? 1.2 : 0.65, van ? 5.4 : 4.5, paint)
        part(van ? -0.5 : -0.3, van ? 1.55 : 1, 1.7, van ? 0.85 : 0.5, van ? 4.2 : 2.4, van ? paint : glass)
        part(van ? 1.75 : -0.3, van ? 1.5 : 1.5, 1.66, van ? 0.6 : 0.05, van ? 0.5 : 2, van ? glass : paint)
        part(-0.4, van ? 2.4 : 1.55, 1.2, 0.14, 0.3, orange)
        part(0, 0.7, 1.93, 0.16, van ? 5 : 4.2, orange)
        for (const f of [-1.5, 1.5]) part(f, 0, 1.94, 0.66, 0.66, dark)
      }
    }
  }

  for (const { block, plan } of stands) {
    const run = plan.runs[0]
    if (!run) continue
    const middle = run[run.length >> 1]
    const [ox, oz] = [middle.far.x - middle.near.x, middle.far.y - middle.near.y]
    const deep = Math.hypot(ox, oz) || 1
    const [nx, nz] = [ox / deep, oz / deep]
    // Flags along the back.
    run.forEach((s, i) => {
      if (i % 3 || plan.own) return
      const [x, z] = [s.far.x + nx * 0.4, s.far.y + nz * 0.4]
      const y = block.base + plan.tall + (plan.roofed ? 4 : 1)
      out.kind = plain
      out.box(x, y, z, 0.07, 3.2, 0.07, 1, 0, steel)
      const cloth = c(['#c0262b', '#e9e9e6', '#2a55a0', '#e2b21c', '#2f7f4f'][Math.floor(next() * 5)])
      const w = 0.5 + next() * 0.3
      out.quad([x, y + 2.2, z], [x + 1.4, y + 2.1, z + w], [x + 1.4, y + 3, z + w], [x, y + 3.1, z], cloth)
    })
    // Tents where people buy food, behind the stand if there is room.
    for (let i = 1; i < run.length; i += 2) {
      const s = run[i]
      const [x, z] = [s.far.x + nx * 9, s.far.y + nz * 9]
      if (next() > 0.75 || !clear(x, z, 6)) continue
      const y = course.survey(x, z).y
      tent(out, x, y, z, 4.6, nx, nz, white)
    }
    // A screen across the track, facing the seats.
    const s = course.survey(middle.near.x, middle.near.y)
    const i = Math.floor(s.progress * n) % n
    const pose = strip.all[i].pose
    const side = (middle.near.x - pose.x) * -pose.dz + (middle.near.y - pose.z) * pose.dx > 0 ? -1 : 1
    const wall = barrierAt(site, i, side)
    if (theme.walls || Number.isNaN(wall) || s.away > 60 || run.length < 9) continue
    const [x, y, z] = strip.ground(i, side, wall + 6)
    if (!clear(x, z, 7)) continue
    const [fx, fz] = [-pose.dz * -side, pose.dx * -side]
    const v = (a: number, h: number, f = 0): Point => [x - fz * a + fx * f, y + h, z + fx * a + fz * f]
    out.kind = plain
    for (const a of [-3.4, 3.4]) out.box(x - fz * a, y - 1, z + fx * a, 0.35, 5, 0.35, fx, fz, steel)
    out.box(x - fx * 0.35, y + 3.8, z - fz * 0.35, 9, 5.2, 0.6, fx, fz, dark)
    out.kind = layerOf('screen')
    out.quad(v(4.3, 3.95), v(-4.3, 3.95), v(-4.3, 8.85), v(4.3, 8.85), white, [0, 0, 1, 0, 1, 1, 0, 1])
  }

  // Lorries and motorhomes parked behind the pits.
  if (paddock.length > 1) {
    const [a, b] = [paddock[0], paddock[paddock.length - 1]]
    const len = a.distanceTo(b)
    const [dx, dz] = [(b.x - a.x) / len, (b.y - a.y) / len]
    const colours = ['#e6e7e6', '#c9cdd0', '#2a2e33', '#e6e7e6', '#8d959b', '#394654']
    for (let m = 4; m < len; m += 6.4) {
      for (const row of [0, 24]) {
        const [x, z] = [a.x + dx * m - dz * row, a.y + dz * m + dx * row]
        if (!clear(x, z, 8) || next() < 0.12) continue
        const y = course.survey(x, z).y
        const body = c(colours[Math.floor(next() * colours.length)], 0.75)
        out.kind = plain
        out.box(x, y + 0.9, z, 2.6, 3.1, 12, -dz, dx, body)
        out.box(x, y + 0.35, z, 2.3, 0.6, 11, -dz, dx, dark)
        const [cx, cz] = [x - -dz * 7.2, z - dx * 7.2]
        out.box(cx, y + 0.4, cz, 2.4, 2.9, 1.9, -dz, dx, body)
        out.box(cx - -dz * 0.98, y + 1.9, cz - dx * 0.98, 2.1, 1.1, 0.06, -dz, dx, dark)
      }
    }
  }

  if (theme.sky !== 'day' && !site.hung) {
    const gap = Math.round(48 / STEP)
    const lamp = new THREE.Color('#fff1d8').multiplyScalar(theme.sky === 'night' ? 5 : 3)
    for (let i = 0; i < n; i += gap) {
      const side = (i / gap) % 2 ? 1 : -1
      const wall = barrierAt(site, i, side)
      if (Number.isNaN(wall) || strip.all[i].bridge) continue
      const [x, y, z] = strip.ground(i, side, wall + 1.5)
      if (site.blocked(x, z) || course.survey(x, z).away < Math.abs(strip.edge(i, side)) + 1) continue
      const { dx, dz } = strip.all[i].pose
      out.kind = plain
      out.box(x, y - 1, z, 0.34, 15.5, 0.34, dx, dz, steel)
      posts.push(new THREE.Vector2(x, z))
      const [ix, iz] = [dz * side, -dx * side]
      out.box(x + ix * 1.1, y + 14, z + iz * 1.1, 2.6, 0.2, 0.3, dx, dz, steel)
      for (const k of [-1.3, 0, 1.3]) {
        const [lx, lz] = [x + ix * 1.8 + dx * k, z + iz * 1.8 + dz * k]
        out.box(lx, y + 14.05, lz, 0.7, 0.35, 1.05, dx, dz, dark)
        lamps.box(lx, y + 13.98, lz, 0.6, 0.07, 0.95, dx, dz, lamp)
      }
    }
  }
  return posts
}

function tent(out: Builder, x: number, y: number, z: number, wide: number, dx: number, dz: number, color: THREE.Color) {
  out.kind = layerOf('plain')
  const h = wide / 2
  const at = (a: number, b: number, up: number): Point => [x - dz * a + dx * b, y + up, z + dx * a + dz * b]
  const ring = [[-h, -h], [h, -h], [h, h], [-h, h]]
  ring.forEach(([a, b], i) => {
    const [c, d] = ring[(i + 1) % 4]
    out.quad(at(a, b, 2.3), at(c, d, 2.3), at(c * 0.12, d * 0.12, 4.1), at(a * 0.12, b * 0.12, 4.1), color)
    if (i !== 2) out.quad(at(a, b, 0), at(c, d, 0), at(c, d, 2.3), at(a, b, 2.3), color)
    else out.quad(at(a, b, 1.95), at(c, d, 1.95), at(c, d, 2.3), at(a, b, 2.3), color)
  })
}

/** The start lights, on a truss across the road just past the start line, or on one arm from a side: where its lamps are, two for each light, and what it spans. */
export function addGantry(course: Course, out: Builder, lamps: Builder, arm?: -1 | 1): { signals: THREE.Matrix4[]; span: Span } {
  const places: THREE.Matrix4[] = []
  const line = (course.startLine() + 12) / course.length
  const p = course.at(line)
  const { left, right } = course.edges(line)
  const dark = new THREE.Color('#2b2f34')
  const steel = new THREE.Color('#8f979c').multiplyScalar(0.6)
  const red = new THREE.Color('#5c1414')
  const at = (off: number, ahead = 0) => [p.x - p.dz * off + p.dx * ahead, p.z + p.dx * off + p.dz * ahead]
  const from = -left - 1.2
  const to = right + 1.2
  out.kind = layerOf('plain')
  if (arm) {
    const foot = arm < 0 ? from - 0.8 : to + 0.8
    const end = (right - left) / 2 - arm * 3.6
    const [x, z] = at(foot)
    out.box(x, p.y - 2, z, 0.5, 11, 0.5, p.dx, p.dz, dark)
    const [u, v] = at((foot + end) / 2)
    out.box(u, p.y + 7.9, v, Math.abs(foot - end) + 0.5, 0.45, 0.45, p.dx, p.dz, dark)
    const [s, t] = at((right - left) / 2)
    out.box(s, p.y + 6.7, t, 6.4, 1.1, 0.34, p.dx, p.dz, dark)
  } else for (const off of [from, to]) {
    for (const [a, b] of [[-0.4, -0.4], [0.4, -0.4], [0.4, 0.4], [-0.4, 0.4]]) {
      const [x, z] = at(off + a, b)
      out.box(x, p.y - 2, z, 0.11, 9.9, 0.11, p.dx, p.dz, steel)
    }
    for (let h = 0; h < 8; h += 0.8) for (const b of [-0.4, 0.4]) {
      const [x, z] = at(off, b)
      out.box(x, p.y + h, z, 0.8, 0.07, 0.07, p.dx, p.dz, steel)
    }
  }
  if (!arm) for (const up of [6.7, 7.8]) for (const b of [-0.4, 0.4]) {
    const [x, z] = at((from + to) / 2, b)
    out.box(x, p.y + up, z, to - from + 0.8, 0.12, 0.12, p.dx, p.dz, steel)
  }
  if (!arm) for (let off = from; off < to; off += 0.75) for (const b of [-0.4, 0.4]) {
    const [x, z] = at(off, b)
    out.box(x, p.y + 6.7, z, 0.06, 1.1, 0.06, p.dx, p.dz, steel)
  }
  for (let i = -2; i <= 2; i++) {
    const [x, z] = at((right - left) / 2 + i * 1.3)
    out.box(x, p.y + 5.2, z, 0.8, 1.5, 0.4, p.dx, p.dz, dark)
    for (const h of [5.4, 6]) {
      lamps.box(x - p.dx * 0.22, p.y + h, z - p.dz * 0.22, 0.5, 0.45, 0.1, p.dx, p.dz, red)
      places.push(new THREE.Matrix4().makeRotationY(Math.atan2(-p.dx, -p.dz)).setPosition(x - p.dx * 0.29, p.y + h + 0.22, z - p.dz * 0.29))
    }
  }
  const [a, b] = [at(from), at(to)].map(([x, z]) => new THREE.Vector2(x, z))
  return { signals: places, span: { a, b, wide: 0.8, low: p.y + 5.2, high: p.y + 7.9 } }
}
