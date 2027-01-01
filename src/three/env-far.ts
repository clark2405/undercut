import * as THREE from 'three'
import type { Surroundings } from '../engine/circuit'
import type { Course } from '../engine/course'
import { layerOf, STOREY, BAY } from './env-textures'
import { fit, roof } from './env-buildings'
import type { Area } from './env-ground'
import type { Place } from './env-places'
import { Builder, inside, nearLine, outline } from './mesh'
import { random } from './textures'
import type { Theme } from './theme'

/** The square the surroundings cover. */
export const farArea = ({ middle, half }: Surroundings): Area => ({ x0: middle[0] / 10 - half, z0: -middle[1] / 10 - half, w: half * 2, d: half * 2 })

/** The land from the edge of the near map to the edge of the surroundings, as a grid with a hole in it. */
export function farLand(course: Course, far: Surroundings, near: Area, wet: (x: number, z: number) => number | null, slopes?: THREE.Color) {
  const { x0, z0, w } = farArea(far)
  const [low, plain] = [course.at(0).y, new THREE.Color(1, 1, 1)]
  const color: number[] = []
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
      // Woods darken what rises above the valley.
      const c = slopes ? plain.clone().lerp(slopes, THREE.MathUtils.smoothstep(y - low, 25, 120) * 0.95) : plain
      color.push(c.r, c.g, c.b)
      if (!i || !j) continue
      // Left out where the near map covers the whole square.
      if (over(x, z, 1) && over(x - step, z - step, 1)) continue
      const k = j * n + i
      index.push(k - n - 1, k - 1, k, k - n - 1, k, k - n)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  g.setAttribute('away', new THREE.Float32BufferAttribute(away, 1))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

const pick = <T,>(list: T[], next: () => number) => list[Math.floor(next() * list.length)]

/** The real buildings of the town around, as plain blocks with windows. */
export function addTown(out: Builder, far: Surroundings, course: Course, place: Place, theme: Theme, free: (x: number, z: number) => boolean, room: (pts: THREE.Vector2[]) => THREE.Vector2[][]) {
  const next = random(61)
  const dark = theme.sky === 'night' ? 0.17 * (theme.spill ?? 1) : place.pale ?? 0.62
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
    const drawn = pick(sort, next)
    // Where tall ones stand in one row, neighbours never look the same.
    const layer = place.tops && h > 13 ? sort[n % sort.length] : drawn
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
    if (place.gables && h < 11 && parts.length === 1) {
      const box = fit(whole)
      if (box.fills > 0.86 && box.long * box.wide < 900) return roof(out, box, top, new THREE.Color(place.tiles!).multiplyScalar(dark * (0.85 + next() * 0.25)), shade)
    }
    out.kind = layerOf('plain')
    const lid = new THREE.Color(place.tiles && h < 16 ? place.tiles : '#8a8b89').multiplyScalar(dark * 0.95)
    const flat = (pts: THREE.Vector2[], y: number, color: THREE.Color) => {
      for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts, [])) out.triangle([pts[k].x, y, pts[k].y], [pts[j].x, y, pts[j].y], [pts[i].x, y, pts[i].y], color)
    }
    for (const pts of parts) flat(pts, top, lid)
    if (!place.tops || h < 20 || parts.length > 1 || course.survey(at.x, at.y).away > place.tops) return
    // What stands back from the edge above: a top floor behind a terrace, or a room for the lifts.
    const [size, up, color] = [[0.8, 3.4, shade], [0.45, 4.2, lid.clone().multiplyScalar(1.2)], [0.55, 2.8, shade.clone().multiplyScalar(0.7)]][n % 3] as [number, number, THREE.Color]
    const ring = whole.filter((_, i) => i % Math.ceil(whole.length / 6) === 0).map((q) => new THREE.Vector2(at.x + (q.x - at.x) * size, at.y + (q.y - at.y) * size))
    if (!ring.every((q) => inside(whole, q.x, q.y))) return
    ring.forEach((q, i) => {
      const r = ring[(i + 1) % ring.length]
      out.quad([r.x, top, r.y], [q.x, top, q.y], [q.x, top + up, q.y], [r.x, top + up, r.y], color)
    })
    flat(ring, top + up, lid)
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

/** How steep a road comes down from a bridge: as a rule, and at most where there is little room. */
const [GENTLE, STEEP] = [0.075, 0.13]

/** The points of a line every `step` metres, with its corners. */
function walked(line: THREE.Vector2[], step: number): THREE.Vector2[] {
  const out = [line[0]]
  for (let i = 1; i < line.length; i++) {
    const n = Math.max(1, Math.ceil(line[i].distanceTo(line[i - 1]) / step))
    for (let k = 1; k <= n; k++) out.push(new THREE.Vector2().lerpVectors(line[i - 1], line[i], k / n))
  }
  return out
}

/**
 * The bridges that really cross the track: a deck with railings, held up at both ends. A road bridge comes down
 * to the land along the road the map has there, where `free` says that there is room, and stays a deck over water.
 * `behind` tells what lies behind the barriers, where piers stand if they can.
 */
export function addBridges(out: Builder, far: Surroundings, course: Course, skip: (progress: number) => boolean, free: (x: number, z: number, gap: number) => boolean, wet: (x: number, z: number) => boolean, behind: (x: number, z: number) => boolean = () => true): Span[] {
  const spans: Span[] = []
  const [concrete, pale, steel, tar] = ['#8f908c', '#d2d0c8', '#a9adb0', '#55565a'].map((c) => new THREE.Color(c).multiplyScalar(0.6))
  const points = ([, ...line]: number[]) => Array.from({ length: line.length / 2 }, (_, i) => new THREE.Vector2(line[i * 2] / 10, -line[i * 2 + 1] / 10))
  const spots: number[] = []
  const kept: { wide: number; pts: THREE.Vector2[]; floor: number }[] = []
  for (const line of far.bridges) {
    const pts = points(line)
    // Where it meets the road, and how high it has to be there.
    const meets = pts.slice(1).flatMap((q, i) => Array.from({ length: 12 }, (_, k) => new THREE.Vector2().lerpVectors(pts[i], q, k / 11)))
      .map((q) => course.survey(q.x, q.y)).reduce((a, b) => (b.away < a.away ? b : a))
    if (skip(meets.progress) || spots.some((p) => Math.abs(p - meets.progress) * course.length < 12)) continue
    spots.push(meets.progress)
    kept.push({ wide: line[0], pts, floor: course.at(meets.progress).y + 5.6 })
  }
  /** Whether there is room for a pier beside the road here. */
  const roomy = (x: number, z: number) => {
    const s = course.survey(x, z)
    const e = course.edges(s.progress)
    return s.away >= Math.max(e.left, e.right) + 3.5
  }
  /** Piers, wherever the deck is clear of the road and well above the land. `ends` are the metres along it where one stands in any case. */
  const piers = (a: THREE.Vector2, b: THREE.Vector2, wide: number, floor: number, ends: number[] = []) => {
    const long = a.distanceTo(b)
    const [dx, dz] = [(b.x - a.x) / long, (b.y - a.y) / long]
    out.kind = layerOf('plain')
    const spots = [...ends]
    for (let m = 4; m < long; m += 24) if (!ends.some((e) => Math.abs(e - m) < 9) && (!ends.length || behind(a.x + dx * m, a.y + dz * m))) spots.push(m)
    for (const m of spots) {
      const [px, pz] = [a.x + dx * m, a.y + dz * m]
      const { y } = course.survey(px, pz)
      if (!roomy(px, pz) || floor - y < 1) continue
      const [broad, thick] = wide > 8 ? [wide * 0.7, 1.4] : [0.7, 0.7]
      out.box(px, y - 3, pz, broad, floor - y + 3.1, thick, dx, dz, concrete)
      const end = (side: number) => new THREE.Vector2(px - dz * side * (broad / 2), pz + dx * side * (broad / 2))
      spans.push({ a: end(-1), b: end(1), wide: thick, low: y, high: floor })
    }
  }
  /** Metres from the end of a bridge for people to its last pier. */
  const END = 0.8
  /** One stretch of a bridge for people. `first` and `last` tell whether it ends here, where it reaches out until a pier has room. */
  const footbridge = (from: THREE.Vector2, to: THREE.Vector2, wide: number, floor: number, first: boolean, last: boolean) => {
    if (from.distanceTo(to) < 0.3) return
    const way = to.clone().sub(from).normalize()
    const stretch = (p: THREE.Vector2, by: number) => {
      for (const fits of [(x: number, z: number) => roomy(x, z) && behind(x, z), roomy]) {
        for (let m = 0; m <= 14; m++) if (fits(p.x + way.x * by * (m - END), p.y + way.y * by * (m - END))) return p.clone().addScaledVector(way, by * m)
      }
      return p
    }
    const [a, b] = [first ? stretch(from, -1) : from, last ? stretch(to, 1) : to]
    const long = a.distanceTo(b)
    const [dx, dz] = [way.x, way.y]
    const [x, z] = [(a.x + b.x) / 2, (a.y + b.y) / 2]
    const thick = 0.7
    spans.push({ a, b, wide, low: floor, high: floor + thick + 2.3 })
    out.kind = layerOf('plain')
    out.box(x, floor, z, wide, thick, long + 0.3, dx, dz, concrete)
    const n = Math.max(2, Math.round(long / 3.4))
    for (const s of [-1, 1]) {
      const [ox, oz] = [-dz * s * (wide / 2 - 0.1), dx * s * (wide / 2 - 0.1)]
      const v = (f: number, up: number): [number, number, number] => [x + ox + dx * f * long / 2, floor + thick + up, z + oz + dz * f * long / 2]
      // A pale parapet, and open railings above it so that the sky shows through.
      out.quad(v(-1, 0), v(1, 0), v(1, 0.95), v(-1, 0.95), pale)
      for (const [up, thin] of [[1.5, 0.06], [2.2, 0.12]]) out.box(x + ox, floor + thick + up, z + oz, thin, thin, long, dx, dz, steel)
      for (let i = 0; i <= n; i++) {
        const f = ((2 * i) / n - 1) * 0.995
        out.box(x + ox + dx * f * long / 2, floor + thick, z + oz + dz * f * long / 2, 0.1, 2.25, 0.1, dx, dz, steel)
      }
    }
    piers(a, b, wide, floor, [...(first ? [END] : []), ...(last ? [long - END] : [])])
  }
  /** A road on a deck, or on solid ground where `solid` says so. `tops` is its height at each point. */
  const flyover = (pts: THREE.Vector2[], tops: number[], solid: boolean[], wide: number, walls: number[]) => {
    const DEEP = 1.5
    // Its pieces share their corners, so a bend has no gaps.
    const edge = (i: number, off: number, y: number): [number, number, number] => {
      const [before, after] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]]
      const [p, q] = [pts[i].clone().sub(before).normalize(), after.clone().sub(pts[i]).normalize()]
      const way = p.clone().add(q).normalize()
      const cut = 1 / Math.max(0.6, i > 0 && i < pts.length - 1 ? way.dot(q) : 1)
      return [pts[i].x - way.y * off * cut, y, pts[i].y + way.x * off * cut]
    }
    const half = wide / 2
    const under = (i: number, off: number) => {
      const [x, , z] = edge(i, off, 0)
      return course.survey(x, z).y - 1.5
    }
    for (let i = 0; i + 1 < pts.length; i++) {
      const j = i + 1
      const ground = solid[i]
      const low = (k: number, off: number) => (ground ? Math.min(tops[k] - 0.2, under(k, off)) : tops[k] - DEEP)
      out.kind = layerOf('plain')
      out.quad(edge(i, half, tops[i]), edge(j, half, tops[j]), edge(j, -half, tops[j]), edge(i, -half, tops[i]), tar)
      if (!ground) out.quad(edge(i, -half, low(i, 0)), edge(j, -half, low(j, 0)), edge(j, half, low(j, 0)), edge(i, half, low(i, 0)), concrete)
      for (const s of [-1, 1]) {
        const [a, b] = s > 0 ? [i, j] : [j, i]
        const [outer, inner] = [s * half, s * (half - 0.3)]
        out.kind = layerOf('concrete')
        const u = pts[i].distanceTo(pts[j]) / 4
        out.quad(edge(b, outer, low(b, outer)), edge(a, outer, low(a, outer)), edge(a, outer, tops[a] + 1), edge(b, outer, tops[b] + 1), pale, [0, 0, u, 0, u, 1, 0, 1])
        out.kind = layerOf('plain')
        out.quad(edge(a, inner, tops[a]), edge(b, inner, tops[b]), edge(b, inner, tops[b] + 1), edge(a, inner, tops[a] + 1), pale)
        out.quad(edge(a, inner, tops[a] + 1), edge(b, inner, tops[b] + 1), edge(b, outer, tops[b] + 1), edge(a, outer, tops[a] + 1), pale)
      }
      const high = Math.max(tops[i], tops[j]) + 1
      spans.push({ a: pts[i], b: pts[j], wide, low: ground ? high - 12 : high - 1 - DEEP, high })
      if (!ground) piers(pts[i], pts[j], wide, Math.min(tops[i], tops[j]) - DEEP)
    }
    // Walls under the ends of the deck: where solid ground takes over, and where there was no room to come down.
    out.kind = layerOf('concrete')
    const faces = [...walls.map((i) => [i, i ? -1 : 1]), ...solid.flatMap((on, i) => (i && on !== solid[i - 1] ? [[i, on ? 1 : -1]] : []))]
    for (const [i, way] of faces) {
      const [r, l] = [half * way, -half * way]
      out.quad(edge(i, l, under(i, l)), edge(i, r, under(i, r)), edge(i, r, tops[i]), edge(i, l, tops[i]), pale, [0, 0, wide / 4, 0, wide / 4, 1, 0, 1])
    }
  }
  /** Whether another road bridge goes on from the end of one. */
  const joined = (at: THREE.Vector2) => kept.some((k) => k.wide > 8 && !k.pts.includes(at) && walked(k.pts, 4).some((p) => p.distanceTo(at) < k.wide / 2 + 3))
  const wall = (at: THREE.Vector2) => {
    const s = course.survey(at.x, at.y)
    const e = course.edges(s.progress)
    return !joined(at) && s.away > Math.max(e.left, e.right) + 12
  }
  /** The way down from the end of a bridge. Empty where the land is as high, or there is no room. */
  const down = (at: THREE.Vector2, way: THREE.Vector2, top: number, wide: number) => {
    const rise = top - course.survey(at.x, at.y).y
    if (rise < 1 || joined(at)) return []
    // Maps do not always join a bridge to the road it carries.
    const on = far.roads.map(points).flatMap((r) => [r, [...r].reverse()]).map((r) => {
      const begins = r[0].clone().sub(at)
      if (begins.length() > 3 && begins.length() < 18 && begins.normalize().dot(way) > 0.9) return r
      const i = r.findIndex((q, k) => k > 0 && nearLine(r[k - 1].x, r[k - 1].y, q.x, q.y, at).gap < 3)
      return i < 0 ? [] : r.slice(i)
    }).find((r) => r.length && r[Math.min(1, r.length - 1)].clone().sub(at).normalize().dot(way) > 0.5)
    const ends = [at, ...(on ?? [at.clone().addScaledVector(way, 160)])]
    const last = ends[ends.length - 1]
    const line = walked([...ends, last.clone().add(last.clone().sub(ends[ends.length - 2]).setLength(160))], 8)
    const tight = line.map((p) => {
      const s = course.survey(p.x, p.y)
      const e = course.edges(s.progress)
      return s.away < Math.max(e.left, e.right) + wide / 2 + 2
    })
    // Level until it is clear of the track it crosses, and never back to it.
    const start = Math.max(0, tight.indexOf(false) - 1)
    const stop = line.findIndex((p, i) => i > start && (tight[i] || !free(p.x, p.y, wide / 2)))
    const clear = line.slice(1, stop < 0 ? undefined : stop)
    for (let slope = GENTLE; slope <= STEEP; slope += 0.01) {
      const ramp: { p: THREE.Vector2; y: number; solid: boolean }[] = []
      let [gone, last] = [0, at]
      for (const [i, p] of clear.entries()) {
        // Level over water too.
        const over = wet(p.x, p.y)
        if (i + 1 > start && !over) gone += p.distanceTo(last)
        last = p
        const land = course.survey(p.x, p.y).y + 0.05
        const y = top - gone * slope
        if (over && y < land + 2) break
        ramp.push({ p, y: Math.max(y, land), solid: gone > 0 && !over })
        if (y <= land) return ramp
      }
    }
    return []
  }
  for (const { wide, pts, floor } of kept) {
    if (wide <= 8) {
      pts.slice(1).forEach((q, i) => footbridge(pts[i], q, wide, floor, i === 0, i === pts.length - 2))
      continue
    }
    const top = floor + 1.5
    const n = pts.length
    const first = down(pts[0], pts[0].clone().sub(pts[1]).normalize(), top, wide).reverse()
    const last = down(pts[n - 1], pts[n - 1].clone().sub(pts[n - 2]).normalize(), top, wide)
    flyover(
      [...first.map((r) => r.p), ...pts, ...last.map((r) => r.p)],
      [...first.map((r) => r.y), ...pts.map(() => top), ...last.map((r) => r.y)],
      [...first.map((r) => r.solid), ...pts.slice(1).map(() => false), ...last.map((r) => r.solid)],
      wide,
      [...(first.length || !wall(pts[0]) ? [] : [0]), ...(last.length || !wall(pts[n - 1]) ? [] : [first.length + n - 1])],
    )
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
