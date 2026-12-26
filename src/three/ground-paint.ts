import * as THREE from 'three'
import type { Course } from '../engine/course'
import { bandRing, type Paint } from './circuits/own'
import { type GroundLook, groundMaterial } from './env-ground'

/**
 * Paint beside the road as thin sheets cut to the shape of the ground itself. Every piece is clipped against the
 * triangles of the land it lies on, so it lies in the same planes: it cannot sink in, needs no gap to stay clear of
 * them, and its edges are as straight as those of anything built.
 */

type Flat = [x: number, z: number]

/** Paint further than this from the road stays in the picture of the land, where soft edges are never seen close by. */
const NEAR = 75
/** A strip along the road that begins further out than this stays in there as well. */
const BESIDE = 30
/** So does whatever covers more square metres than this: whole yards and car parks, which others lie on. */
const WIDE = 4000
/** Pieces smaller than this many square metres are left out. */
const CRUMB = 0.004
const CELL = 24
/** Squares of the map with paint in them, `SIDE` each way round its middle. */
const SIDE = 1024
const square = (a: number, b: number) => (a + SIDE / 2) * SIDE + b + SIDE / 2

/** Whether paint gets edges of its own: not where it only tints a field, and not far from the road. */
export function crisp(course: Course, p: Paint): boolean {
  if (p.loose) return false
  if (p.soft !== undefined) return !p.soft
  if ((p.strength ?? 1) < 0.95) return false
  if ('band' in p) return p.band.rows.some(([, near]) => near < BESIDE)
  const pts = 'path' in p ? p.path : p.area
  if ('area' in p && Math.abs(area(pieces(course, p, 0)[0])) > WIDE) return false
  const road = milestones(course)
  for (let i = 0; i < pts.length; i += 2) for (let k = 0; k < road.length; k += 2) if ((road[k] - pts[i]) ** 2 + (road[k + 1] - pts[i + 1]) ** 2 < NEAR * NEAR) return true
  return false
}

/** Points on the middle of the road, close enough together to tell what lies near it. */
const milestones = (() => {
  const known = new WeakMap<Course, Float64Array>()
  return (course: Course) => {
    const old = known.get(course)
    if (old) return old
    const n = Math.ceil(course.length / 20)
    const out = new Float64Array(n * 2)
    for (let i = 0; i < n; i++) {
      const p = course.at(i / n)
      out.set([p.x, p.z], i * 2)
    }
    known.set(course, out)
    return out
  }
})()

const area = (p: readonly Flat[]) => p.reduce((sum, [x, z], i) => {
  const [u, w] = p[(i + 1) % p.length]
  return sum + x * w - u * z
}, 0) / 2

/** The part of a shape on the inner side of the line from a to b, for shapes that run the way `area` counts as more than zero. */
function trim(shape: Flat[], [ax, az]: Flat, [bx, bz]: Flat): Flat[] {
  const out: Flat[] = []
  const side = ([x, z]: Flat) => (bx - ax) * (z - az) - (bz - az) * (x - ax)
  let from = shape[shape.length - 1]
  let d = shape.length ? side(from) : 0
  for (const to of shape) {
    const e = side(to)
    if (d >= 0 !== e >= 0) {
      const f = d / (d - e)
      out.push([from[0] + (to[0] - from[0]) * f, from[1] + (to[1] - from[1]) * f])
    }
    if (e >= 0) out.push(to)
    from = to
    d = e
  }
  return out
}

/** What a shape shares with one that has no dents. */
export function shared(a: readonly Flat[], b: readonly Flat[]): Flat[] {
  const [p, q] = [a, b].map((s) => (area(s) < 0 ? [...s].reverse() : [...s])) as [Flat[], Flat[]]
  let out = p
  for (let i = 0; i < q.length && out.length > 2; i++) out = trim(out, q[i], q[(i + 1) % q.length])
  return out.length > 2 ? out : []
}

/** Metres that points may lie off the straight line between their neighbours without being missed, and how many stretches make one at most. */
const TRUE = 0.025
const LONGEST = 16
const off = ([x, z]: Flat, [ax, az]: Flat, [bx, bz]: Flat) => Math.abs((bx - ax) * (z - az) - (bz - az) * (x - ax)) / (Math.hypot(bx - ax, bz - az) || 1)
const straight = (line: readonly Flat[], from: number, to: number) => {
  for (let i = from + 1; i < to; i++) if (off(line[i], line[from], line[to]) > TRUE) return false
  return true
}

/** Where the lines from a to b and from c to d cross, if they do. */
function meet([ax, az]: Flat, [bx, bz]: Flat, [cx, cz]: Flat, [dx, dz]: Flat): Flat | null {
  const [ux, uz, vx, vz] = [bx - ax, bz - az, dx - cx, dz - cz]
  const cross = ux * vz - uz * vx
  if (!cross) return null
  const f = ((cx - ax) * vz - (cz - az) * vx) / cross
  const g = ((cx - ax) * uz - (cz - az) * ux) / cross
  return f > 0 && f < 1 && g > 0 && g < 1 ? [ax + ux * f, az + uz * f] : null
}

/** Paint as simple shapes. `sections` is how many the ground beside the road has: cuts at the same places leave fewer pieces. */
export function pieces(course: Course, p: Paint, sections: number): Flat[][] {
  if ('band' in p) {
    const ring = bandRing(course, p.band, sections)
    const n = ring.length / 2
    const [near, far] = [ring.slice(0, n), ring.slice(n).reverse()].map((line) => line.map((v): Flat => [v.x, v.y]))
    // One piece goes on for as long as both its edges run straight. Further in than the middle of a tight bend its two ends
    // cross, and what lies beyond belongs to the pieces next to it.
    const out: Flat[][] = []
    for (let i = 0, j = 1; i < n - 1; i = j) {
      for (j = i + 1; j < n - 1 && j - i < LONGEST && straight(near, i, j + 1) && straight(far, i, j + 1);) j++
      const x = meet(near[i], far[i], near[j], far[j])
      out.push(x ? [near[i], near[j], x] : [near[i], near[j], far[j], far[i]])
    }
    return out
  }
  if ('path' in p) {
    const pts: Flat[] = []
    for (let i = 0; i < p.path.length; i += 2) pts.push([p.path[i], p.path[i + 1]])
    const closed = pts.length > 3 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.2
    const n = pts.length
    const way = (i: number): Flat => {
      const [a, b] = [pts[i], pts[i + 1]]
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      return [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
    }
    // Both edges at each point, where those of the two stretches that meet there cross.
    const edge = pts.map(([x, z], i): [Flat, Flat] => {
      const [d, e] = [i ? way(i - 1) : closed ? way(n - 2) : way(0), i < n - 1 ? way(i) : closed ? way(0) : way(n - 2)]
      let [mx, mz] = [-(d[1] + e[1]), d[0] + e[0]]
      const long = Math.hypot(mx, mz) || 1
      mx /= long
      mz /= long
      const k = p.wide / 2 / Math.max(0.5, -mx * e[1] + mz * e[0])
      return [[x + mx * k, z + mz * k], [x - mx * k, z - mz * k]]
    })
    return edge.slice(1).map(([c, d], i) => [edge[i][0], c, d, edge[i][1]])
  }
  const pts: Flat[] = []
  for (let i = 0; i < p.area.length; i += 2) pts.push([p.area[i], p.area[i + 1]])
  return [pts]
}

/** Metres the land may be out of flat for two triangles to count as one piece, which is also how far paint lies above it. */
const FLAT = 0.005
/** Metres by which pieces of paint lap over each other, a little more than their edges may lie off (`TRUE`). */
const SEAM = 0.028

/** A piece of the land that paint may lie on, and which places of it something else covers. */
export interface Surface {
  g: THREE.BufferGeometry
  hidden?: (x: number, y: number, z: number) => boolean
}

/** Pieces of the land by squares of the map, each with three or four corners, those that something else covers left out. */
class Ground {
  private cells = new Map<number, Face[]>()

  /** `where` are the squares of the map with paint in them. */
  constructor(surfaces: readonly Surface[], where: Uint8Array) {
    for (const { g, hidden } of surfaces) {
      const [p, away, index] = [g.getAttribute('position').array, g.getAttribute('away').array, g.getIndex()!.array]
      const point = (k: number): Corner => [p[k * 3], p[k * 3 + 1], p[k * 3 + 2], away[k]]
      /** The strip beside the road is laid piece after piece along it. Those that go straight on become one: these are not ended yet, by the edge they end in. */
      const open = new Map<number, Stretch>()
      const edge = (a: Corner, b: Corner) => a[0] * 7919 + a[2] * 104729.3 + b[0] * 15485.17 + b[2] * 32452.843
      const close = ({ left, right }: Stretch) => this.keep([left[0], right[0], right[right.length - 1], left[left.length - 1]], hidden)
      for (let i = 0; i < index.length; i += 3) {
        const t = [index[i], index[i + 1], index[i + 2]]
        if (Math.min(away[t[0]], away[t[1]], away[t[2]]) > NEAR * 2) continue
        // Nearly all of the land has no paint on it.
        const [x0, x1] = [Math.min(p[t[0] * 3], p[t[1] * 3], p[t[2] * 3]), Math.max(p[t[0] * 3], p[t[1] * 3], p[t[2] * 3])]
        const [z0, z1] = [Math.min(p[t[0] * 3 + 2], p[t[1] * 3 + 2], p[t[2] * 3 + 2]), Math.max(p[t[0] * 3 + 2], p[t[1] * 3 + 2], p[t[2] * 3 + 2])]
        let near = false
        for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) for (let b = Math.floor(z0 / CELL); b <= Math.floor(z1 / CELL); b++) near ||= where[square(a, b)] === 1
        if (!near) continue
        const corners = t.map(point)
        const plane = planeOf(corners)
        if (!plane) continue
        // Two triangles that lie in one plane are one piece with four corners.
        const next = [index[i + 3], index[i + 4], index[i + 5]]
        const fresh = next.filter((k) => !t.includes(k))
        const d = i + 5 < index.length && fresh.length === 1 ? point(fresh[0]) : null
        const after = ((t.findIndex((k) => !next.includes(k)) + 1) % 3) + 1
        const quad = d && [...corners.slice(0, after), d, ...corners.slice(after)]
        if (!d || !quad || Math.abs(plane(d[0], d[2]) - d[1]) > FLAT || !round(quad)) {
          this.keep(corners, hidden)
          continue
        }
        i += 3
        const key = edge(quad[0], quad[1])
        const long = open.get(key)
        open.delete(key)
        if (long && long.left.length <= LONGEST && level([...long.left, quad[3]]) && level([...long.right, quad[2]]) && Math.abs(planeOf([long.left[0], long.right[0], quad[3]])!(quad[2][0], quad[2][2]) - quad[2][1]) < FLAT) {
          long.left.push(quad[3])
          long.right.push(quad[2])
          open.set(edge(quad[3], quad[2]), long)
        } else {
          if (long) close(long)
          open.set(edge(quad[3], quad[2]), { left: [quad[0], quad[3]], right: [quad[1], quad[2]] })
        }
      }
      for (const s of open.values()) close(s)
    }
  }

  private keep(corners: Corner[], hidden: Surface['hidden']) {
    const [xs, zs] = [corners.map((c) => c[0]), corners.map((c) => c[2])]
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
    const face: Face = { all: corners, hidden, x0, x1, z0, z1 }
    for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) for (let b = Math.floor(z0 / CELL); b <= Math.floor(z1 / CELL); b++) {
      const key = square(a, b)
      const list = this.cells.get(key)
      if (list) list.push(face)
      else this.cells.set(key, [face])
    }
  }

  /** Lays one shape on the land and hands over each piece of it, as x, y, z and metres from the road. */
  lay(shape: Flat[], piece: (corners: Corner[]) => void) {
    let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity]
    for (const [x, z] of shape) {
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      z0 = Math.min(z0, z)
      z1 = Math.max(z1, z)
    }
    const seen = new Set<Face>()
    for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) for (let b = Math.floor(z0 / CELL); b <= Math.floor(z1 / CELL); b++) for (const f of this.cells.get(square(a, b)) ?? []) {
      if (f.x1 < x0 || f.x0 > x1 || f.z1 < z0 || f.z0 > z1 || seen.has(f)) continue
      seen.add(f)
      const top = f.top === undefined ? (f.top = topOf(f)) : f.top
      if (!top) continue
      const cut = shared(shape, top.corners)
      if (cut.length && Math.abs(area(cut)) > CRUMB) piece(grown(cut).map(([x, z]) => [x, top.plane(x, z) + FLAT, z, top.away(x, z)]))
    }
  }
}

/**
 * A shape a hair larger all round. Pieces next to each other do not share all their corners, and without this the
 * tarmac glints through where they meet.
 */
function grown(p: readonly Flat[]): Flat[] {
  const out = Math.sign(area(p)) * SEAM
  return p.map(([x, z], i) => {
    const [[ax, az], [bx, bz]] = [p[(i + p.length - 1) % p.length], p[(i + 1) % p.length]]
    const [l, m] = [Math.hypot(x - ax, z - az) || 1, Math.hypot(bx - x, bz - z) || 1]
    // Out of both edges, and no further than twice that where a corner is sharp.
    const [nx, nz] = [(z - az) / l + (bz - z) / m, -(x - ax) / l - (bx - x) / m]
    const by = (out * 2) / Math.max(1, nx * nx + nz * nz)
    return [x + nx * by, z + nz * by]
  })
}

type Corner = [x: number, y: number, z: number, away: number]
interface Stretch {
  left: Corner[]
  right: Corner[]
}
interface Top {
  corners: Flat[]
  plane: (x: number, z: number) => number
  away: (x: number, z: number) => number
}
interface Face {
  all: Corner[]
  hidden: Surface['hidden']
  /** Worked out when the first paint comes near it, which is never for most, and nothing where something covers it. */
  top?: Top | null
  x0: number
  x1: number
  z0: number
  z1: number
}

/** The height of the plane through three corners, or nothing where they stand upright. */
function planeOf([[ax, ay, az], [bx, by, bz], [cx, cy, cz]]: Corner[]) {
  const [ux, uz, vx, vz] = [bx - ax, bz - az, cx - ax, cz - az]
  const det = ux * vz - uz * vx
  if (Math.abs(det) < 1e-6) return null
  const [kx, kz] = [((by - ay) * vz - (cy - ay) * uz) / det, ((cy - ay) * ux - (by - ay) * vx) / det]
  return (x: number, z: number) => ay + (x - ax) * kx + (z - az) * kz
}

function topOf({ all, hidden }: Face): Top | null {
  if (hidden && all.every(([x, y, z]) => hidden(x, y, z))) return null
  const [plane, away] = [planeOf(all), planeOf(all.map(([x, , z, d]): Corner => [x, d, z, 0]))]
  return plane && away && { corners: all.map((c): Flat => [c[0], c[2]]), plane, away }
}

/** Whether a line of corners runs straight, both on the map and in height. */
function level(line: readonly Corner[]) {
  const [a, b] = [line[0], line[line.length - 1]]
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1
  return line.every((c) => off([c[0], c[2]], [a[0], a[2]], [b[0], b[2]]) < TRUE && Math.abs(a[1] + ((b[1] - a[1]) * Math.hypot(c[0] - a[0], c[2] - a[2])) / long - c[1]) < FLAT)
}

/** Whether a shape has no dents, seen from above. */
const round = (p: readonly Corner[]) => {
  const turns = p.map(([x, , z], i) => {
    const [[u, , w], [s, , t]] = [p[(i + 1) % p.length], p[(i + 2) % p.length]]
    return (u - x) * (t - w) - (w - z) * (s - u)
  })
  return turns.every((v) => v > 0) || turns.every((v) => v < 0)
}

/** All the crisp paint of a circuit as one mesh. What comes later in the list lies on top. */
export function paintGeometry(course: Course, list: readonly Paint[], surfaces: readonly Surface[], sections: number): THREE.BufferGeometry | null {
  const shapes = list.map((p) => ({ color: new THREE.Color(p.color), parts: pieces(course, p, sections).filter((s) => Math.abs(area(s)) > CRUMB) }))
  const where = new Uint8Array(SIDE * SIDE)
  for (const { parts } of shapes) for (const s of parts) {
    const [xs, zs] = [s.map((c) => Math.floor(c[0] / CELL)), s.map((c) => Math.floor(c[1] / CELL))]
    for (let a = Math.min(...xs); a <= Math.max(...xs); a++) for (let b = Math.min(...zs); b <= Math.max(...zs); b++) where[square(a, b)] = 1
  }
  const land = new Ground(surfaces, where)
  const [position, away, color, index]: number[][] = [[], [], [], []]
  for (const { color: c, parts } of shapes) for (const s of parts) land.lay(s, (corners) => {
    const first = away.length
    for (const [x, y, z, off] of corners) {
      position.push(x, y, z)
      away.push(off)
      color.push(c.r, c.g, c.b)
    }
    // Seen from above, the way `shared` hands shapes over runs clockwise.
    if (corners.length < 4 || round(corners)) for (let k = 1; k + 1 < corners.length; k++) index.push(first, first + k + 1, first + k)
    else for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(corners.map(([x, , z]) => new THREE.Vector2(x, z)), [])) index.push(first + a, first + c, first + b)
  })
  if (!index.length) return null
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('away', new THREE.Float32BufferAttribute(away, 1))
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  g.setIndex(index)
  return g
}

/**
 * Paint takes the shade and the wet of the land it lies on, and is drawn after everything solid, in the order of the
 * list, without a depth of its own. So sheets that lie on each other never fight over which one shows.
 */
export function paintMaterial(look: GroundLook) {
  // Such paint is rough and hardly shines. With the gloss of tarmac the pale sky lay over it, and navy looked purple.
  return groundMaterial(look, 'paint', {
    sheen: 0.12,
    vertexHead: 'attribute float away;\nvarying float vAway;',
    vertex: 'vAway = away;',
    head: 'varying float vAway;',
    paint: `
      vec2 at = vWorld.xz;
      float grain = texture2D(tone, at / 1.9).r;
      float broad = texture2D(tone, at / 57.0).a;
      float scuffs = texture2D(tone, at.yx / 9.7).a;
      vec3 coat = vColor.rgb * (0.74 + 0.36 * grain) * (0.88 + 0.24 * broad);
      // Dust lies on it in places, and tyres have worn it a little.
      coat = mix(coat, vec3(0.15, 0.145, 0.135), 0.03 + 0.05 * smoothstep(0.5, 0.75, scuffs));
      slopes = (texture2D(bump, at / 1.9).rg * 2.0 - 1.0) * 0.22;
      gloss = mix(0.86, 0.34, wet);
      still = pools(1.0) * 0.8;
      coat *= 1.0 - 0.34 * wet;
      diffuseColor.rgb = coat * mix(1.0, mix(0.045, 1.0, smoothstep(105.0, 22.0, vAway)), night);`,
  }, {}, { vertexColors: true, transparent: true, depthWrite: false })
}
