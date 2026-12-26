import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Point } from '../env-road'
import { layerOf } from '../env-textures'
import { Ring, tidy } from '../facade-parts'
import type { P3 } from '../landmark-kit'
import { inside } from '../mesh'
import { random } from '../textures'
import type { Site } from './own'
import { at, facing, kitAt, sign } from './street'

/** Single pieces of Monaco: the island in the hairpin, the hotel over the tunnel, the church, the slopes behind the town. */

const STONE = '#dfd0ae'

/** The inside of the hairpin: as far out as a stone rim can stand behind the kerb. */
export function islandRing(course: Course, off = 6.7): THREE.Vector2[] {
  const out: THREE.Vector2[] = []
  for (let lap = 35.8; lap < 38.8; lap += 0.1) {
    const p = at(course, lap, -off)
    if (course.survey(p.x, p.z).away < off - 0.15) continue
    const v = new THREE.Vector2(p.x, p.z)
    if (!out.length || v.distanceTo(out[out.length - 1]) > 0.9) out.push(v)
  }
  return out
}

const middleOf = (pts: readonly THREE.Vector2[]) => pts.reduce((m, p) => m.addScaledVector(p, 1 / pts.length), new THREE.Vector2())

/** A bed that fills the hairpin: a cream stone rim, a mound thick with shrubs and flowers, and a tall mast. */
export function island(site: Site) {
  const ring = new Ring(turned(islandRing(site.course)))
  const { pts } = ring
  const c = (hex: string) => new THREE.Color(hex).multiplyScalar(site.bright)
  const [rim, cap, soil] = [c(STONE), c('#efe4c8'), c('#46582c')]
  site.out.kind = layerOf('plain')
  const m = middleOf(pts)
  const y = pts.map((p) => site.level(p.x, p.y))
  // The rim is level enough to sit on, though the road falls away round it.
  const top = y.map((h, i) => (h + y[(i + 1) % y.length] + y[(i + y.length - 1) % y.length]) / 3 + 1.2)
  const crest = Math.max(...top) + 1.5
  const inner = ring.inset(0.6)
  pts.forEach((p, i) => {
    const j = (i + 1) % pts.length
    const [q, r, s] = [pts[j], inner[i], inner[j]]
    site.out.quad([q.x, y[j] - 0.6, q.y], [p.x, y[i] - 0.6, p.y], [p.x, top[i], p.y], [q.x, top[j], q.y], rim)
    site.out.quad([q.x, top[j], q.y], [p.x, top[i], p.y], [r.x, top[i], r.y], [s.x, top[j], s.y], cap)
    site.out.triangle([s.x, top[j] - 0.1, s.y], [r.x, top[i] - 0.1, r.y], [m.x, crest, m.y], soil)
  })
  const bed = [...ring.inset(1.1)]
  const box = new THREE.Box2().setFromPoints(bed)
  const next = random(5)
  const k = kitAt(site, m.x, m.y, 0, 1, 0)
  for (let i = 0, n = 0; i < 900 && n < 44; i++) {
    const [x, z] = [box.min.x + next() * (box.max.x - box.min.x), box.min.y + next() * (box.max.y - box.min.y)]
    if (!inside(bed, x, z)) continue
    // How far in from the rim it stands, which is how high the mound is there.
    const near = Math.min(...pts.map((p) => Math.hypot(p.x - x, p.y - z)))
    const flower = near < 2.2 || n % 4 === 0
    const foot = site.level(x, z) + 1.25 + Math.min(1, near / 6) * 1.2
    const [wide, tall] = flower ? [0.55 + next() * 0.3, 0.55] : [0.9 + next() * 0.7, 1.4 + next() * 1.2]
    const color = flower ? ['#c8283a', '#f0e9e0', '#d9517a', '#e6a23a'][n % 4] : ['#35602f', '#46763a', '#2a4c24', '#5a7a34'][n % 4]
    k.round(x - m.x, foot, z - m.y, [[wide * 0.7, -0.4], [wide, tall * 0.4], [wide * 0.62, tall * 0.82], [0.05, tall]], color, 7)
    n++
  }
  k.beam([0, crest, 0], [0, crest + 10, 0], 0.12, '#8d9492')
}

/** The outline so that the outside is on the side `Ring` expects. */
const turned = (pts: THREE.Vector2[]) => (THREE.ShapeUtils.isClockWise(pts) ? [...pts].reverse() : pts)

/** A hotel in white floors that step back one after another, with a terrace on each step. */
function stepped(site: Site, pts: THREE.Vector2[], base: number, steps: readonly number[], storey = 3.25) {
  const ring = new Ring(turned(pts))
  const c = (hex: string, by = 1) => new THREE.Color(hex).multiplyScalar(site.bright * by)
  const [white, shade, glass, fin, deck, green] = [c('#f4f2ec', 1.06), c('#cfccc4'), c('#8fa0ab'), c('#e9e6de'), c('#c9bca4'), c('#4d6b36')]
  const next = random(17)
  steps.forEach((by, f) => {
    const y = base + f * storey
    const [edge, wall] = [ring.inset(by), ring.inset(by + 1.2)]
    const step = f ? by - steps[f - 1] : 0
    edge.forEach((p, i) => {
      const j = (i + 1) % edge.length
      const [q, r, s] = [edge[j], wall[i], wall[j]]
      const long = p.distanceTo(q)
      site.out.kind = layerOf('office')
      site.out.quad([s.x, y, s.y], [r.x, y, r.y], [r.x, y + storey, r.y], [s.x, y + storey, s.y], glass, [0, 0, long / 12, 0, long / 12, 0.5, 0, 0.5])
      site.out.kind = layerOf('plain')
      // A deep white parapet, its underside, and the floor behind it.
      site.out.quad([q.x, y - 0.5, q.y], [p.x, y - 0.5, p.y], [p.x, y + 1.25, p.y], [q.x, y + 1.25, q.y], white)
      site.out.quad([s.x, y - 0.35, s.y], [r.x, y - 0.35, r.y], [p.x, y - 0.35, p.y], [q.x, y - 0.35, q.y], shade)
      site.out.quad([q.x, y + 1.25, q.y], [p.x, y + 1.25, p.y], [p.x + (r.x - p.x) * 0.3, y + 1.25, p.y + (r.y - p.y) * 0.3], [q.x + (s.x - q.x) * 0.3, y + 1.25, q.y + (s.y - q.y) * 0.3], step > 1 ? green : white)
      const n = Math.round(long / 5)
      for (let k = 1; k < n; k++) {
        const g = k / n
        const [a, b] = [[p.x + (q.x - p.x) * g, p.y + (q.y - p.y) * g], [r.x + (s.x - r.x) * g, r.y + (s.y - r.y) * g]]
        site.out.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + storey - 0.35, b[1]], [a[0], y + storey - 0.35, a[1]], fin)
      }
    })
    // The roof of the floor below shows wherever this one stands back.
    const lid = f + 1 === steps.length || steps[f + 1] - by > 1 ? wall : null
    if (lid) for (const t of THREE.ShapeUtils.triangulateShape(lid, [])) {
      const [a, b, d] = t.map((v): Point => [lid[v].x, y + storey - 0.02, lid[v].y])
      site.out.triangle(d, b, a, deck)
    }
    if (step > 1) {
      const k = kitAt(site, 0, 0, 0, 1, y)
      edge.forEach((p, i) => {
        const q = edge[(i + 1) % edge.length]
        if (p.distanceTo(q) < 14) return
        const g = 0.2 + next() * 0.6
        const o = ring.out[i]
        parasol(k, p.x + (q.x - p.x) * g - o.x * 1.1, 0, p.y + (q.y - p.y) * g - o.y * 1.1, '#f3efe4')
      })
    }
  })
  // A garden on the topmost roof, with a pool in it.
  const top = base + steps.length * storey
  const garden = ring.inset(steps[steps.length - 1] + 4.5)
  if (garden !== ring.pts) for (const t of THREE.ShapeUtils.triangulateShape(garden, [])) {
    const [a, b, d] = t.map((v): Point => [garden[v].x, top + 0.05, garden[v].y])
    site.out.triangle(d, b, a, green)
  }
  return top
}

type KitOf = ReturnType<typeof kitAt>

export function parasol(k: KitOf, x: number, y: number, z: number, color: string, wide = 1.5) {
  k.beam([x, y, z], [x, y + 2.5, z], 0.07, '#d8d4c8')
  k.round(x, y + 2.05, z, [[wide, 0], [0.05, 0.62]], color, 6)
  k.round(x, y + 2.04, z, [[0.05, 0.55], [wide, 0]], color, 6)
}

// The hotel's outline without the yards inside it, from its corner over the mouth of the tunnel.
const HOTEL = [-31, 107, -37, 169, -43, 192, -50, 212, -63, 245, -67, 234, -101, 228, -104, 185, -92, 154, -84, 141, -62, 141]
/** Metres each floor stands back: a block at the foot, then terrace over terrace. */
const STEPS = [0, 0, 0.6, 0.6, 1.2, 1.2, 4.2, 7.2, 10.2, 13.2]

export function hotel(site: Site) {
  const pts = Array.from({ length: HOTEL.length / 2 }, (_, i) => new THREE.Vector2(HOTEL[i * 2], HOTEL[i * 2 + 1]))
  const top = stepped(site, pts, 6.5, STEPS)
  // Its name on a dark board on the roof, out to sea. From the bends behind it one sees the steel that holds it.
  const board = kitAt(site, -52, 178, 0.96, 0.2, top - 1)
  board.box(0, 0.5, 0, 19, 2.9, 0.3, '#20252b')
  sign(site, board, 'MIRAVELLE', 1.9, '#f6f2ea', 0, 1, 0.2)
  board.quad([9.3, 0.6, -0.2], [-9.3, 0.6, -0.2], [-9.3, 3.3, -0.2], [9.3, 3.3, -0.2], '#b9bfc3')
  for (const u of [-9, -4.5, 0, 4.5, 9]) {
    board.beam([u, 0, -0.35], [u, 3.4, -0.35], 0.16, '#80878c')
    board.beam([u, -1, -2.2], [u, 2.6, -0.35], 0.12, '#80878c')
  }
  // More floors over the mouth of the tunnel, each further back than the last.
  const p = site.course.at(0.4325)
  const k = kitAt(site, p.x, p.z, -p.dx, -p.dz, p.y + 6.9)
  k.box(0, 9, 1.95, 17, 3, 0.4, '#20252b')
  sign(site, k, 'MIRAVELLE', 1.8, '#f6f2ea', 0, 9.55, 2.2)
}

/** The white house with a curved front of ribs beside the way into the tunnel, over a row of shop windows. */
export function ribs(site: Site, b: Block) {
  const ring = new Ring(tidy(turned(b.pts), 0.6))
  const c = (hex: string) => new THREE.Color(hex).multiplyScalar(site.bright)
  const [glass, white, rib] = [c('#32404a'), c('#eceae4'), c('#c9c8c3')]
  const curve = [[0, -1], [0, 4], [0.25, 7], [1.1, 9.8], [2.6, 12.2], [4.6, 13.8]] as const
  curve.slice(1).forEach(([in1, y1], k) => {
    const [in0, y0] = curve[k]
    const [low, high] = [ring.inset(in0), ring.inset(in1)]
    low.forEach((p, i) => {
      const j = (i + 1) % low.length
      const long = ring.pts[i].distanceTo(ring.pts[j])
      const n = k ? Math.max(1, Math.round(long / 1.7)) : 1
      const on = (from: THREE.Vector2, to: THREE.Vector2, f: number, y: number): Point => [from.x + (to.x - from.x) * f, b.base + y, from.y + (to.y - from.y) * f]
      site.out.kind = layerOf(k ? 'plain' : 'office')
      for (let u = 0; u < n; u++) {
        const [f0, f1, f2] = [u / n, (u + (k ? 0.72 : 1)) / n, (u + 1) / n]
        site.out.quad(on(p, low[j], f1, y0), on(p, low[j], f0, y0), on(high[i], high[j], f0, y1), on(high[i], high[j], f1, y1), k ? white : glass, k ? undefined : [0, 0, long / 12, 0, long / 12, 0.5, 0, 0.5])
        if (k) site.out.quad(on(p, low[j], f2, y0), on(p, low[j], f1, y0), on(high[i], high[j], f1, y1), on(high[i], high[j], f2, y1), rib)
      }
    })
  })
  const lid = ring.inset(curve[curve.length - 1][0])
  site.out.kind = layerOf('plain')
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(lid, [])) site.out.triangle(...([k, j, i].map((v): Point => [lid[v].x, b.base + 13.8, lid[v].y]) as [Point, Point, Point]), white)
}

/** The church in the ravine: a cream front with a stepped gable, a round window, a pointed turret and a low tiled roof. */
export function church(site: Site) {
  const k = kitAt(site, -780, 409, 0.52, 0.855, site.level(-776, 416) - 0.3).sized(1.4)
  const [wall, trim, tiles, dark] = ['#fff3d8', '#fffaf0', '#c26d46', '#4b3a30']
  k.box(0, 0, -9, 9, 8.4, 17, wall)
  k.part(0, 0, -9, Math.PI / 2).roof(0, 8.4, 0, 17.6, 3.6, 10, tiles)
  // The front stands higher than the roof behind it, with shoulders on both sides.
  k.prism([[-5.2, -0.4], [5.2, -0.4], [5.2, 0.6], [-5.2, 0.6]], 0, 9, wall, 'plain', trim)
  k.quad([-3.9, 9, 0.6], [3.9, 9, 0.6], [1.1, 13, 0.6], [-1.1, 13, 0.6], wall)
  k.quad([3.9, 9, -0.4], [-3.9, 9, -0.4], [-1.1, 13, -0.4], [1.1, 13, -0.4], wall)
  for (const s of [-1, 1]) {
    k.beam([s * 4, 9, 0.1], [s * 1, 13.1, 0.1], 0.55, trim)
    k.box(s * 4.7, 9, 0.1, 1, 1.9, 1, trim)
    k.round(s * 4.7, 10.9, 0.1, [[0.62, 0], [0.04, 1.6]], trim, 6)
    k.box(s * 4.8, 0, 0.75, 0.9, 9, 0.5, trim)
    k.opening(s * 3.1, 0.3, 0.68, 1.5, 3.2, dark)
  }
  for (const y of [5.4, 8.7]) k.box(0, y, 0.7, 10.6, 0.4, 0.5, trim)
  k.opening(0, 0.3, 0.68, 2.6, 4.6, dark)
  k.arch(0, 2.9, 0.8, 3.2, 2, 0.35, trim)
  for (let i = 0; i < 12; i++) {
    const [a, b] = [i, i + 1].map((v) => (v / 12) * Math.PI * 2)
    k.triangle([0, 7.3, 0.75], [Math.cos(a) * 1.1, 7.3 + Math.sin(a) * 1.1, 0.75], [Math.cos(b) * 1.1, 7.3 + Math.sin(b) * 1.1, 0.75], '#5b7d92')
  }
  // The turret beside it: open arches under a pointed cap.
  const [x, z] = [6.6, -3]
  k.box(x, 0, z, 3.4, 11.4, 3.4, wall, 'plain', trim)
  k.box(x, 11.4, z, 4, 0.5, 4, trim)
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.box(x + u * 1.35, 11.9, z + v * 1.35, 0.6, 3, 0.6, wall)
  k.box(x, 11.9, z, 1.6, 3, 1.6, dark)
  k.box(x, 14.9, z, 3.8, 0.45, 3.8, trim)
  k.round(x, 15.3, z, [[1.75, 0], [1.2, 2.2], [0.05, 6.4]], '#8b9592', 8)
  k.beam([x, 21.6, z], [x, 23.2, z], 0.14, '#d9c98f')
  k.beam([x - 0.5, 22.6, z], [x + 0.5, 22.6, z], 0.14, '#d9c98f')
  // Steps down to the road.
  for (let i = 0; i < 4; i++) k.box(0, 0, 2 + i * 0.8, 9 + i, 0.8 - i * 0.2, 1, '#d8cbb0')
}

/** Paint on the road: a crossing for people on foot, `lap` percent round. */
export function crossing(site: Site, lap: number, long = 3) {
  const { course } = site
  const p = lap / 100
  const { left, right } = course.edges(p)
  const half = long / 2 / course.length
  site.out.kind = layerOf('plain')
  const white = new THREE.Color('#d8d6cf').multiplyScalar(site.bright)
  for (let off = -left + 0.5; off < right - 0.6; off += 1.05) {
    const four = [[p - half, off], [p - half, off + 0.55], [p + half, off + 0.55], [p + half, off]].map(([a, o]): Point => {
      const q = course.at(a, o)
      return [q.x, q.y + 0.045, q.z]
    })
    site.out.quad(four[0], four[1], four[2], four[3], white)
  }
}

/** A white arrow on the road that points along it, `off` metres from its middle. */
export function arrow(site: Site, lap: number, off: number, turn = 0) {
  const { course } = site
  site.out.kind = layerOf('plain')
  const white = new THREE.Color('#d2d0c8').multiplyScalar(site.bright)
  const p = (m: number, o: number): Point => {
    const q = course.at(lap / 100 + m / course.length, off + o)
    return [q.x, q.y + 0.045, q.z]
  }
  site.out.quad(p(0, -0.09), p(0, 0.09), p(3.4, 0.09), p(3.4, -0.09), white)
  if (turn) site.out.quad(p(3.2, 0), p(3.4, 0), p(4, turn * 0.8), p(3.7, turn * 0.8), white)
  const [m, o] = turn ? [3.3, turn * 0.7] : [3.4, 0]
  site.out.triangle(p(m, o - 0.42), p(m, o + 0.42), p(m + 1.7, o + turn * 0.3), white)
}

/** Houses among the trees on the slopes behind the town, thinner the higher they stand. */
export function villas(site: Site, count = 140) {
  const next = random(91)
  const walls = ['#ecdcc0', '#e6cfa4', '#f0e8d8', '#e2b48c', '#e9d8b5', '#dc9f80']
  for (let i = 0, n = 0; i < 4000 && n < count; i++) {
    const [x, z] = [-1950 + next() * 1650, -1050 + next() * 2000]
    const y = site.level(x, z)
    // The map has the houses below, and nobody lives on the cliffs.
    if (y < 95 || y > 330 || next() < (y - 95) / 260 || !site.free(x, z)) continue
    n++
    const c = site.course.at(site.course.survey(x, z).progress)
    const k = kitAt(site, x, z, c.x - x + (next() - 0.5) * 500, c.z - z + (next() - 0.5) * 500, y)
    const [w, d, floors] = next() < 0.3 ? [22 + next() * 22, 13, 4 + Math.floor(next() * 5)] : [11 + next() * 8, 10, 2 + Math.floor(next() * 2)]
    k.box(0, 0, 0, w, floors * 3.1, d, walls[Math.floor(next() * walls.length)], floors > 3 ? 'balcony' : 'house', floors > 3 ? '#b9b3a8' : '#b0623f')
  }
}

/** How the land really rises where the heights on the map are too smooth: the sheer sides of the Rock, and the cliff on top of the mountain. */
export function heights(x: number, z: number, away: number, h = 0): number {
  const { smoothstep } = THREE.MathUtils
  if (away < 45) return 0
  if (x > -940 && x < -330 && z > 1000 && z < 1260) {
    const ends = smoothstep(x, -940, -880) * smoothstep(x, -330, -400)
    return Math.max(0, 60 - h * 0.55) * smoothstep(h, 13, 24) * ends * 0.9
  }
  if (x < -1250 && h > 330) return 95 * smoothstep(h, 385, 415) + 0.1 * (h - 330)
  return 0
}

/** The slab with its long glass front on the lower road under the upper one, seen from the harbour. */
export const restaurantTerrace = (site: Site, lap: number, side: -1 | 1, away: number, wide: number, color: string) => {
  const k = facing(site, lap, side, away)
  k.box(0, 0, -2.6, wide, 0.3, 5.4, '#c9bca4')
  for (let u = -wide / 2 + 1.6; u < wide / 2; u += 3.4) parasol(k, u, 0.3, -2.4, color)
  const rail: P3[] = [[-wide / 2, 1.2, 0], [wide / 2, 1.2, 0]]
  k.beam(rail[0], rail[1], 0.08, '#e9e6de')
}

/** Flights of steel stairs up the end of a stand, `tall` metres in all. */
export function stairs(site: Site, lap: number, side: -1 | 1, away: number, tall: number) {
  const k = facing(site, lap, side, away)
  const steel = '#aeb4b8'
  const n = Math.max(1, Math.round(tall / 2.4))
  const rise = tall / n
  for (let i = 0; i < n; i++) {
    const [z0, z1] = i % 2 ? [-7, -1.5] : [-1.5, -7]
    const x = i % 2 ? 0.75 : -0.75
    for (let s = 0; s < 7; s++) k.box(x, i * rise + ((s + 1) * rise) / 7 - 0.12, z0 + ((z1 - z0) * (s + 0.5)) / 7, 1.2, 0.1, 0.8, '#8f969b')
    for (const u of [-0.6, 0.6]) k.beam([x + u, i * rise + 1, z0], [x + u, (i + 1) * rise + 1, z1], 0.08, steel)
    k.box(0, (i + 1) * rise - 0.1, z1 + Math.sign(z1 - z0) * 0.7, 2.9, 0.12, 1.4, '#8f969b')
  }
  for (const u of [-1.45, 1.45]) for (const z of [-8.3, -4.2, -0.3]) k.beam([u, -0.5, z], [u, tall + 1, z], 0.12, steel)
}
