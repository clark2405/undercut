import * as THREE from 'three'
import type { Scenery } from '../engine/circuit'
import type { Course } from '../engine/course'
import type { Block } from './env-buildings'
import type { StandPlan } from './env-stands'
import { beside, type Point, STEP, type Strip } from './env-road'
import { BOARD, boardCell, DISTANCES, fenceTexture, layerOf } from './env-textures'
import { type Builder, inside, outline } from './mesh'
import { random } from './textures'
import type { Theme } from './theme'

/** Metres from the edge of the road to the barrier, per section and side. NaN where there is none. */
export type Barriers = Float32Array

const FURTHEST = 70
const slot = (i: number, side: number) => i * 2 + (side > 0 ? 1 : 0)

/** Puts the barrier behind any gravel or tarmac run-off, and in front of stands and buildings. */
export function placeBarriers(course: Course, strip: Strip, scenery: Scenery, blocks: Block[], lane: THREE.Vector2[], theme: Theme): Barriers {
  const n = strip.all.length
  const raw = new Float32Array(n * 2).fill(NaN)
  const beds = [...scenery.sand, ...(theme.walls ? [] : scenery.paved)].map(outline).filter((p) => p.length > 2)
    .map((pts) => ({ pts, box: new THREE.Box2().setFromPoints(pts) }))
  const at = new THREE.Vector2()
  strip.all.forEach((s, i) => {
    if (s.bridge) return
    for (const side of [-1, 1] as const) {
      const [edge, room] = [strip.edge(i, side), strip.room(i, side)]
      if (theme.walls) {
        const off = Math.min(1.8, room - 0.5)
        if (off >= 0.6) raw[slot(i, side)] = off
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
  // Barriers run in smooth lines, so spread each one's distance along the road.
  const out = raw.slice()
  if (!theme.walls) {
    for (const side of [-1, 1]) {
      for (const way of [1, -1]) {
        for (let k = 0; k < n * 2; k++) {
          const i = (((way * k) % n) + n) % n
          const [a, b] = [out[slot((i - way + n) % n, side)], out[slot(i, side)]]
          if (a < b - 1.1) out[slot(i, side)] = a + 1.1
        }
      }
    }
  }
  const near = new THREE.Box2().setFromPoints(lane.length ? lane : [new THREE.Vector2(1e9, 1e9)]).expandByScalar(20)
  strip.all.forEach((s, i) => {
    for (const side of [-1, 1]) {
      const k = slot(i, side)
      if (Number.isNaN(out[k])) continue
      const [x, , z] = beside(s, strip.edge(i, side) + out[k] * side)
      if (!near.containsPoint(at.set(x, z))) continue
      if (lane.some((q) => Math.hypot(q.x - x, q.y - z) < 7)) out[k] = NaN
    }
  })
  return out
}

/** Steel rail or concrete, tyres where cars run wide, and catch fencing in front of people. */
export function addBarriers(out: Builder, wire: Builder, strip: Strip, barriers: Barriers, stands: Block[], start: number, theme: Theme) {
  const { all } = strip
  const n = all.length
  const paint = new THREE.Color(theme.walls ? '#a9aaa8' : '#ffffff').multiplyScalar(theme.walls ? 0.72 : 0.9)
  const white = new THREE.Color('#ffffff')
  const grey = new THREE.Color('#9aa0a4')
  const tyre = new THREE.Color('#e8e8e8')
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
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    for (const side of [-1, 1] as const) {
      const [a, b] = [barriers[slot(i, side)], barriers[slot(j, side)]]
      if (Number.isNaN(a) || Number.isNaN(b) || Math.abs(a - b) > 3.5) continue
      const m = (i * STEP) / 4
      const uv = (low: number, high: number) => [m, low, m + STEP / 4, low, m + STEP / 4, high, m, high]
      if (theme.walls) {
        out.kind = layerOf('concrete')
        out.quad(foot(i, side, a, -0.6), foot(j, side, b, -0.6), foot(j, side, b, 1.05), foot(i, side, a, 1.05), paint, uv(-0.5, 1))
        out.kind = layerOf('plain')
        out.quad(foot(i, side, a, 1.05), foot(j, side, b, 1.05), foot(j, side, b + 0.35, 1.05), foot(i, side, a + 0.35, 1.05), grey)
        out.quad(foot(i, side, a + 0.35, -0.6), foot(j, side, b + 0.35, -0.6), foot(j, side, b + 0.35, 1.05), foot(i, side, a + 0.35, 1.05), grey)
      } else {
        out.kind = layerOf('armco')
        out.quad(foot(i, side, a, 0.08), foot(j, side, b, 0.08), foot(j, side, b, 1.02), foot(i, side, a, 1.02), white, uv(0, 1))
        out.kind = layerOf('plain')
        out.quad(foot(i, side, a, -0.9), foot(j, side, b, -0.9), foot(j, side, b, 0.08), foot(i, side, a, 0.08), new THREE.Color('#4a4d47'))
      }
      const bend = all[i].bend * side
      if (bend < -1 / 115 && !theme.walls && a > 6) {
        // Tyres on the outside of slow corners.
        out.kind = layerOf('tyres')
        out.quad(foot(i, side, a - 0.95, -0.3), foot(j, side, b - 0.95, -0.3), foot(j, side, b - 0.95, 1.05), foot(i, side, a - 0.95, 1.05), tyre, uv(-0.28, 1).map((v, k) => (k % 2 ? v : v * 1.6)))
        out.kind = layerOf('plain')
        out.quad(foot(i, side, a - 0.95, 1.05), foot(j, side, b - 0.95, 1.05), foot(j, side, b, 1.05), foot(i, side, a, 1.05), new THREE.Color('#1a1b1c'))
      }
      if (theme.walls || watched(i, side, a)) {
        const back = theme.walls ? 0.2 : 0.7
        const [low, high] = [theme.walls ? 1.05 : 0, theme.walls ? 4.1 : 4]
        wire.quad(foot(i, side, a + back, low), foot(j, side, b + back, low), foot(j, side, b + back, high), foot(i, side, a + back, high), white, uv(0, 1))
        // The top leans in over the track.
        wire.quad(foot(i, side, a + back, high), foot(j, side, b + back, high), foot(j, side, b + back - 0.55, high + 0.5), foot(i, side, a + back - 0.55, high + 0.5), white, uv(0, 0.17))
      }
    }
  }
}

export function fenceMesh(wire: Builder, theme: Theme) {
  const material = new THREE.MeshStandardMaterial({
    map: fenceTexture(), side: THREE.DoubleSide, transparent: true, depthWrite: false, roughness: 0.6, color: theme.sky === 'night' ? '#8a8f92' : '#aab0b3',
  })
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
}

const barrierAt = (site: Site, i: number, side: number) => site.barriers[slot(i, side)]

/** Corner numbers, and 150, 100 and 50 m boards before corners where cars really brake. */
export function addBoards(site: Site, faces: Builder, posts: Builder) {
  const { course, strip, theme } = site
  const n = strip.all.length
  const { corners } = course.replay.meta
  const white = new THREE.Color('#ffffff')
  const grey = new THREE.Color('#70767b')
  posts.kind = layerOf('plain')
  const board = (m: number, side: -1 | 1, cell: number, size: number, low: number) => {
    const i = ((Math.round(m / STEP) % n) + n) % n
    const s = strip.all[i]
    if (s.bridge || strip.room(i, side) < 2) return
    const wall = barrierAt(site, i, side)
    const d = theme.walls ? 1.6 : Math.min(5, Number.isNaN(wall) ? 5 : wall - 1.4)
    const [x, y, z] = strip.ground(i, side, d)
    if (site.blocked(x, z)) return
    const { dx, dz } = s.pose
    // On streets the boards hang over the wall.
    const up = theme.walls ? 1.2 : low
    const v = (k: number, h: number): Point => [x - dz * k * size * 0.5, y + h, z + dx * k * size * 0.5]
    const [u, w] = boardCell(cell)
    const [du, dv] = [1 / BOARD.across, 1 / BOARD.down]
    faces.quad(v(-1, up), v(1, up), v(1, up + size), v(-1, up + size), white, [u, w - dv, u + du, w - dv, u + du, w, u, w])
    posts.box(x + dx * 0.05, y + up, z + dz * 0.05, size, size, 0.06, dx, dz, grey)
    if (!theme.walls) for (const k of [-0.32, 0.32]) posts.box(x - dz * k * size + dx * 0.06, y - 0.6, z + dx * k * size + dz * 0.06, 0.09, up + 0.7, 0.07, dx, dz, grey)
  }
  let last = -1e9
  corners.slice(0, 32).forEach((c, i) => {
    const corner = course.survey(c.x / 10, -c.y / 10).progress * course.length
    const outside = course.bend(corner / course.length) > 0 ? -1 : 1
    board(corner - 25, outside, i, 1.1, 1.5)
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

/** Marshal posts, big screens, flags, tents, lorries and, at night races, the floodlight masts. */
export function addFurniture(site: Site, out: Builder, lamps: Builder, stands: { block: Block; plan: StandPlan }[], clear: (x: number, z: number, gap: number) => boolean, paddock: THREE.Vector2[]) {
  const { course, strip, theme } = site
  const n = strip.all.length
  const next = random(91)
  const plain = layerOf('plain')
  const c = (hex: string, k = 0.8) => new THREE.Color(hex).multiplyScalar(k)
  const [white, orange, steel, dark] = [c('#ffffff', 0.85), c('#d8611a'), c('#9ba2a6', 0.7), c('#24282c')]

  // A post about every 300 m, behind the barrier: a hut on legs with a light panel.
  const posts = Math.round(course.length / 300)
  for (let k = 0; k < posts; k++) {
    const i = Math.floor(((k + 0.5) / posts) * n)
    const side = strip.all[i].bend > 0 ? -1 : 1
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
      if (i % 3) return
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

  if (theme.sky !== 'day') {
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
      const [ix, iz] = [dz * side, -dx * side]
      out.box(x + ix * 1.1, y + 14, z + iz * 1.1, 2.6, 0.2, 0.3, dx, dz, steel)
      for (const k of [-1.3, 0, 1.3]) {
        const [lx, lz] = [x + ix * 1.8 + dx * k, z + iz * 1.8 + dz * k]
        out.box(lx, y + 14.05, lz, 0.7, 0.35, 1.05, dx, dz, dark)
        lamps.box(lx, y + 13.98, lz, 0.6, 0.07, 0.95, dx, dz, lamp)
      }
    }
  }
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

/** The start lights, on a truss across the road just past the start line. */
export function addGantry(course: Course, out: Builder, lamps: Builder) {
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
  for (const off of [from, to]) {
    for (const [a, b] of [[-0.4, -0.4], [0.4, -0.4], [0.4, 0.4], [-0.4, 0.4]]) {
      const [x, z] = at(off + a, b)
      out.box(x, p.y - 2, z, 0.11, 9.9, 0.11, p.dx, p.dz, steel)
    }
    for (let h = 0; h < 8; h += 0.8) for (const b of [-0.4, 0.4]) {
      const [x, z] = at(off, b)
      out.box(x, p.y + h, z, 0.8, 0.07, 0.07, p.dx, p.dz, steel)
    }
  }
  const [mx, mz] = at((from + to) / 2)
  for (const up of [6.7, 7.8]) for (const b of [-0.4, 0.4]) {
    const [x, z] = at((from + to) / 2, b)
    out.box(x, p.y + up, z, to - from + 0.8, 0.12, 0.12, p.dx, p.dz, steel)
  }
  for (let off = from; off < to; off += 0.75) for (const b of [-0.4, 0.4]) {
    const [x, z] = at(off, b)
    out.box(x, p.y + 6.7, z, 0.06, 1.1, 0.06, p.dx, p.dz, steel)
  }
  void mx
  void mz
  for (let i = -2; i <= 2; i++) {
    const [x, z] = at((right - left) / 2 + i * 1.3)
    out.box(x, p.y + 5.2, z, 0.8, 1.5, 0.4, p.dx, p.dz, dark)
    for (const h of [5.4, 6]) lamps.box(x - p.dx * 0.22, p.y + h, z - p.dz * 0.22, 0.5, 0.45, 0.1, p.dx, p.dz, red)
  }
}
