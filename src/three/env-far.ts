import * as THREE from 'three'
import type { Surroundings } from '../engine/circuit'
import type { Course } from '../engine/course'
import { layerOf, STOREY, BAY } from './env-textures'
import type { Area } from './env-ground'
import type { Place } from './env-places'
import { Builder, inside, outline } from './mesh'
import { random } from './textures'
import type { Theme } from './theme'

/** The square the surroundings cover. */
export const farArea = ({ middle, half }: Surroundings): Area => ({ x0: middle[0] / 10 - half, z0: -middle[1] / 10 - half, w: half * 2, d: half * 2 })

/** The land from the edge of the near map to the edge of the surroundings, as a grid with a hole in it. */
export function farLand(course: Course, far: Surroundings, near: Area, wet: (x: number, z: number) => number | null) {
  const { x0, z0, w } = farArea(far)
  const n = far.grid
  const step = w / (n - 1)
  const position: number[] = []
  const away: number[] = []
  const index: number[] = []
  // A little under the near map where they overlap, so that its edge never shows a gap.
  const over = (x: number, z: number, by: number) => x > near.x0 + by && x < near.x0 + near.w - by && z > near.z0 + by && z < near.z0 + near.d - by
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const [x, z] = [x0 + i * step, z0 + j * step]
      const lake = wet(x, z)
      const y = course.survey(x, z).y - (over(x, z, 0) ? 1.5 : 0)
      position.push(x, lake === null ? y : Math.min(y, lake - 2), z)
      away.push(500)
      if (!i || !j) continue
      // Left out where the near map covers the whole square.
      if (over(x, z, 1) && over(x - step, z - step, 1)) continue
      const k = j * n + i
      index.push(k - n - 1, k - 1, k, k - n - 1, k, k - n)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(position.length).fill(1), 3))
  g.setAttribute('away', new THREE.Float32BufferAttribute(away, 1))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

const pick = <T,>(list: T[], next: () => number) => list[Math.floor(next() * list.length)]

/** The real buildings of the town around, as plain blocks with windows. */
export function addTown(out: Builder, far: Surroundings, course: Course, place: Place, theme: Theme, free: (x: number, z: number) => boolean, room: (pts: THREE.Vector2[]) => THREE.Vector2[][]) {
  const next = random(61)
  const dark = theme.sky === 'night' ? 0.17 : 0.62
  const box = new THREE.Box2()
  const at = new THREE.Vector2()
  far.buildings.forEach(({ p, h, b = 0 }, n) => {
    const whole = outline(p)
    if (whole.length < 3) return
    box.setFromPoints(whole).getCenter(at)
    if (!free(at.x, at.y)) return
    const ground = whole.map((q) => course.survey(q.x, q.y).y)
    const [base, highest] = [Math.min(...ground), Math.max(...ground)]
    // On a slope the map's height is not enough to clear the uphill side.
    const [low, top] = [b ? base + b : base - 6, highest - base > 3 ? Math.max(base + h, highest + Math.min(h, 7)) : base + h]
    const sort = h > 32 ? place.walls.tall : h > 13 ? place.walls.middle : place.walls.low
    const layer = pick(sort, next)
    const shade = new THREE.Color(pick(place.paint, next)).multiplyScalar(dark * (0.85 + next() * 0.25))
    out.kind = layerOf(layer === 'shed' ? 'plain' : layer)
    // Each building has its own stretch of the wall texture, so that its lit windows are its own.
    let u = 64 * (n % 500)
    const parts = room(whole)
    for (const pts of parts) pts.forEach((q, i) => {
      const r = pts[(i + 1) % pts.length]
      const wide = Math.max(1, Math.round((q.distanceTo(r) / BAY) * 4)) / 4
      const [v0, v1] = [(low - base) / STOREY / 2, Math.max(1, Math.round(h / STOREY)) / 2]
      out.quad([r.x, low, r.y], [q.x, low, q.y], [q.x, top, q.y], [r.x, top, r.y], shade, [u + wide, v0, u, v0, u, v1, u + wide, v1])
      u += wide
    })
    out.kind = layerOf('plain')
    const lid = new THREE.Color(place.tiles && h < 16 ? place.tiles : '#8a8b89').multiplyScalar(dark * 0.95)
    for (const pts of parts) for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts, [])) out.triangle([pts[k].x, top, pts[k].y], [pts[j].x, top, pts[j].y], [pts[i].x, top, pts[i].y], lid)
  })
}

/** A straight piece of a bridge, for what it hides. */
export interface Span {
  a: THREE.Vector2
  b: THREE.Vector2
  wide: number
  low: number
  high: number
}

/** The bridges that really cross the track: a deck with railings, held up at both ends. */
export function addBridges(out: Builder, far: Surroundings, course: Course, skip: (progress: number) => boolean): Span[] {
  const spans: Span[] = []
  const [concrete, steel, dark] = ['#8f908c', '#a9adb0', '#3a3d40'].map((c) => new THREE.Color(c).multiplyScalar(0.6))
  const spots: number[] = []
  for (const [wide, ...line] of far.bridges) {
    const pts: THREE.Vector2[] = []
    for (let i = 0; i < line.length; i += 2) pts.push(new THREE.Vector2(line[i] / 10, -line[i + 1] / 10))
    // Where it meets the road, and how high it has to be there.
    const meets = pts.slice(1).flatMap((q, i) => Array.from({ length: 12 }, (_, k) => new THREE.Vector2().lerpVectors(pts[i], q, k / 11)))
      .map((q) => course.survey(q.x, q.y)).reduce((a, b) => (b.away < a.away ? b : a))
    if (skip(meets.progress) || spots.some((p) => Math.abs(p - meets.progress) * course.length < 12)) continue
    spots.push(meets.progress)
    const floor = course.at(meets.progress).y + 5.6
    const thick = wide > 8 ? 1.5 : 0.7
    const slab = (a: THREE.Vector2, b: THREE.Vector2) => {
      const long = a.distanceTo(b)
      if (long < 0.3) return
      const [dx, dz] = [(b.x - a.x) / long, (b.y - a.y) / long]
      const [x, z] = [(a.x + b.x) / 2, (a.y + b.y) / 2]
      spans.push({ a, b, wide, low: floor, high: floor + thick + (wide > 8 ? 1 : 2.3) })
      out.kind = layerOf('plain')
      out.box(x, floor, z, wide, thick, long + 0.3, dx, dz, concrete)
      for (const s of [-1, 1]) {
        const [ox, oz] = [-dz * s * (wide / 2 - 0.1), dx * s * (wide / 2 - 0.1)]
        if (wide > 8) out.box(x + ox, floor + thick, z + oz, 0.3, 1, long + 0.3, dx, dz, concrete)
        else {
          // Footbridges have a mesh side and a handrail.
          out.kind = layerOf('truss')
          const v = (f: number, up: number): [number, number, number] => [x + ox + dx * f * long / 2, floor + thick + up, z + oz + dz * f * long / 2]
          out.quad(v(-1, 0), v(1, 0), v(1, 2.2), v(-1, 2.2), steel, [0, 0, long / 2.4, 0, long / 2.4, 1, 0, 1])
          out.kind = layerOf('plain')
          out.box(x + ox, floor + thick + 2.2, z + oz, 0.12, 0.12, long, dx, dz, dark)
        }
      }
      // Piers, wherever the deck is clear of the road and well above the land.
      out.kind = layerOf('plain')
      for (let m = 4; m < long; m += 24) {
        const [px, pz] = [a.x + dx * m, a.y + dz * m]
        const s = course.survey(px, pz)
        const e = course.edges(s.progress)
        if (s.away < Math.max(e.left, e.right) + 3.5 || floor - s.y < 1) continue
        out.box(px, s.y - 3, pz, wide > 8 ? wide * 0.7 : 0.7, floor - s.y + 3.1, wide > 8 ? 1.4 : 0.7, dx, dz, concrete)
      }
    }
    pts.slice(1).forEach((q, i) => slab(pts[i], q))
  }
  return spans
}

export const wetAt = (lakes: { pts: THREE.Vector2[]; level: number }[]) => {
  const boxes = lakes.map((l) => new THREE.Box2().setFromPoints(l.pts))
  const at = new THREE.Vector2()
  return (x: number, z: number) => {
    at.set(x, z)
    for (let i = 0; i < lakes.length; i++) if (boxes[i].containsPoint(at) && inside(lakes[i].pts, x, z)) return lakes[i].level
    return null
  }
}
