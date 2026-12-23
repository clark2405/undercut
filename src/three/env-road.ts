import * as THREE from 'three'
import { type Course, GRID_GAP, type Pose } from '../engine/course'
import { groundMaterial, type GroundLook } from './env-ground'
import type { Place } from './env-places'
import type { Theme } from './theme'

/** Metres between cross sections of the road. */
export const STEP = 3
/** How far the strip beside the road reaches before the open land takes over. */
export const VERGE = 15

export type Point = [number, number, number]

export interface Section {
  pose: Pose
  left: number
  right: number
  /** Width of the strip beside the road. Shorter where another road is close. */
  roomLeft: number
  roomRight: number
  bridge: boolean
  /** 0 where there is no kerb, 1 where it has its full width. */
  kerbLeft: number
  kerbRight: number
  bend: number
  /** How often cars brake here, from 0 to 1. */
  brake: number
}

/** Where cars brake on a lap: the share of cars on the brakes in each of `n` equal parts of it. */
export function brakingZones(course: Course, n: number): Float32Array {
  const { replay } = course
  const [on, all] = [new Float32Array(n), new Float32Array(n)]
  replay.meta.drivers.slice(0, 8).forEach((d, car) => {
    // Three racing laps each, early on but clear of the start.
    const [from, to] = [d.laps[3]?.end, d.laps[6]?.end]
    if (from === undefined || to === undefined) return
    for (let t = from; t < to; t += 0.2) {
      const p = course.progress(car, t)
      const i = Math.floor((p - Math.floor(p)) * n) % n
      all[i]++
      if (replay.telemetry(car, t).brake) on[i]++
    }
  })
  const reach = Math.max(1, Math.round((12 / course.length) * n))
  return on.map((_, i) => {
    let [a, b] = [0, 0]
    for (let k = -reach; k <= reach; k++) {
      a += on[(i + k + n) % n]
      b += all[(i + k + n) % n]
    }
    return b ? a / b : 0
  })
}

/** Spreads and softens a row of on and off values that runs in a ring. */
function eased(on: boolean[], reach: number) {
  const n = on.length
  return on.map((_, i) => {
    let near = reach
    for (let k = -reach; k <= reach; k++) if (on[(i + k + n) % n]) near = Math.min(near, Math.abs(k))
    return 1 - near / reach
  })
}

export function sections(course: Course): Section[] {
  const n = Math.round(course.length / STEP)
  const brake = brakingZones(course, n)
  const bends = Array.from({ length: n }, (_, i) => course.bend(i / n))
  const bridges = bends.map((_, i) => course.isBridge(i / n))
  // The inside of any corner, and the outside of tight ones where cars run wide.
  const kerb = (side: -1 | 1) => eased(bends.map((k, i) => !bridges[i] && (k * side > 1 / 260 || k * side < -1 / 110)), 4)
  const [kl, kr] = [kerb(-1), kerb(1)]
  return bends.map((bend, i) => {
    const pose = course.at(i / n)
    const { left, right } = course.edges(i / n)
    const bridge = bridges[i]
    // Stop the strip half way to the next road.
    const room = (side: -1 | 1, edge: number) => {
      if (bridge) return 0
      for (let d = 1.5; d <= VERGE; d += 1.5) {
        const off = (edge + d) * side
        if (course.awayBelow(pose.x - pose.dz * off, pose.z + pose.dx * off, pose.y) < edge + d - 1) return d - 1.5
      }
      return VERGE
    }
    return {
      pose, left, right, bridge, bend, brake: brake[i],
      roomLeft: room(-1, left), roomRight: room(1, right),
      kerbLeft: bridge ? 0 : kl[i], kerbRight: bridge ? 0 : kr[i],
    }
  })
}

/** GPS loses the pit lane before it rejoins, so carry both ends on until they meet the road. */
export function joined(course: Course, lane: THREE.Vector2[]): THREE.Vector2[] {
  if (lane.length < 2) return lane
  const end = (from: THREE.Vector2, before: THREE.Vector2) => {
    const s = course.survey(from.x, from.y)
    const c = course.at(s.progress)
    const side = (from.x - c.x) * -c.dz + (from.y - c.z) * c.dx
    const way = (from.x - before.x) * c.dx + (from.y - before.y) * c.dz > 0 ? 1 : -1
    const e = course.edges(s.progress)
    const target = Math.sign(side) * ((side < 0 ? e.left : e.right) - 2)
    const long = Math.min(140, Math.max(30, Math.abs(side - target) * 7))
    return Array.from({ length: 12 }, (_, i) => {
      const f = (i + 1) / 12
      const p = course.at(s.progress + (way * long * f) / course.length, side + (target - side) * f * f * (3 - 2 * f))
      return new THREE.Vector2(p.x, p.z)
    })
  }
  return [...end(lane[0], lane[1]).reverse(), ...lane, ...end(lane[lane.length - 1], lane[lane.length - 2])]
}

/** What each part of the road mesh shows. */
const KIND = { road: 0, kerb: 1, plain: 2, paint: 3 }

/** A mesh with the extra numbers the road shader needs at each corner. */
class Surface {
  private position: number[] = []
  private road: number[] = []
  private kind: number[] = []
  private color: number[] = []
  private index: number[] = []

  /** `road` is metres right of the centre line, metres along, then the road's width to each side. */
  point(p: Point, road: [number, number, number, number], kind: number, brake = 0, color = WHITE) {
    this.position.push(...p)
    this.road.push(...road)
    this.kind.push(kind, brake)
    this.color.push(color.r, color.g, color.b)
    return this.kind.length / 2 - 1
  }

  face(a: number, b: number, c: number, d: number) {
    this.index.push(a, b, c, a, c, d)
  }

  /** A flat patch of its own. */
  patch(points: [Point, Point, Point, Point], kind: number, color: THREE.Color) {
    const [a, b, c, d] = points.map((p) => this.point(p, [0, 0, 6, 6], kind, 0, color))
    this.face(a, b, c, d)
  }

  build() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3))
    g.setAttribute('road', new THREE.Float32BufferAttribute(this.road, 4))
    g.setAttribute('kind', new THREE.Float32BufferAttribute(this.kind, 2))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3))
    g.setIndex(this.index)
    g.computeVertexNormals()
    return g
  }
}

const WHITE = new THREE.Color('#ffffff')
const mix = (a: Point, b: Point, f: number): Point => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]

/** The point `off` metres to the right of the centre line, `up` metres above the road. */
export const beside = (s: Section, off: number, up = 0): Point =>
  [s.pose.x - s.pose.dz * off, s.pose.y + up, s.pose.z + s.pose.dx * off]

/** Height of the ground `off` metres to the side, on the strip or on the open land beyond it. */
export class Strip {
  private outer: Float32Array

  constructor(private course: Course, readonly all: Section[]) {
    this.outer = new Float32Array(all.length * 2)
    all.forEach((s, i) => {
      if (s.bridge) return
      for (const side of [-1, 1] as const) {
        const [x, , z] = beside(s, this.edge(i, side) + this.room(i, side) * side)
        this.outer[i * 2 + (side > 0 ? 1 : 0)] = course.survey(x, z).y
      }
    })
  }

  edge = (i: number, side: number) => (side < 0 ? -this.all[i].left : this.all[i].right)
  room = (i: number, side: number) => (side < 0 ? this.all[i].roomLeft : this.all[i].roomRight)

  /** `d` is metres beyond the edge of the road. */
  ground(i: number, side: -1 | 1, d: number): Point {
    const s = this.all[i]
    const room = this.room(i, side)
    const [x, , z] = beside(s, this.edge(i, side) + d * side)
    if (d > room) return [x, this.course.survey(x, z).y, z]
    const inner = s.pose.y - 0.02
    return [x, inner + (this.outer[i * 2 + (side > 0 ? 1 : 0)] - inner) * (d / Math.max(room, 0.1)), z]
  }
}

/** The road with its kerbs, painted lines and pit lane, and the strip of land on either side. */
export function buildRoad(course: Course, strip: Strip, gpsLane: THREE.Vector2[]) {
  const { all } = strip
  const road = new Surface()
  const n = all.length
  const rows: number[][] = []
  for (let i = 0; i <= n; i++) {
    const s = all[i % n]
    const along = (i / n) * course.length
    rows.push([-s.left, 0, s.right].map((off) => road.point(beside(s, off), [off, along, s.left, s.right], KIND.road, s.brake)))
  }
  const deck = new THREE.Color('#8b8f92')
  const verge = { position: [] as number[], away: [] as number[], index: [] as number[] }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const [a, b] = [all[i], all[j]]
    const [p, q] = [rows[i], rows[i + 1]]
    for (const k of [0, 1]) road.face(p[k], p[k + 1], q[k + 1], q[k])
    for (const side of [-1, 1] as const) {
      const [ea, eb] = [Math.abs(strip.edge(i, side)), Math.abs(strip.edge(j, side))]
      const [ka, kb] = side < 0 ? [a.kerbLeft, b.kerbLeft] : [a.kerbRight, b.kerbRight]
      const facing = (into: Surface, w: [number, number, number, number]) => (side > 0 ? into.face(...w) : into.face(w[1], w[0], w[3], w[2]))
      if (ka + kb > 0 && !a.bridge && !b.bridge && Math.min(strip.room(i, side), strip.room(j, side)) > 1.5) {
        // A raised kerb: a lip, a flat top that climbs, and a drop on the far side.
        const row = (s: Section, e: number, k: number, m: number) =>
          [[-0.04, 0.012], [0.12, 0.045], [1.25, 0.085], [1.45, -0.1]].map(([d, up]) =>
            road.point(beside(s, (e + d * (0.25 + 0.75 * k)) * side, up * Math.min(1, 0.15 + k)), [d, m, 6, 6], KIND.kerb))
        const [ra, rb] = [row(a, ea, ka, i * STEP), row(b, eb, kb, (i + 1) * STEP)]
        for (const k of [0, 1, 2]) facing(road, [ra[k], ra[k + 1], rb[k + 1], rb[k]])
      }
      if (a.bridge || b.bridge) {
        const [oa, ob] = [(ea + 0.4) * side, (eb + 0.4) * side]
        const pts = [beside(a, ea * side), beside(a, oa), beside(b, ob), beside(b, eb * side)] as [Point, Point, Point, Point]
        road.patch(side > 0 ? pts : [pts[1], pts[0], pts[3], pts[2]], KIND.plain, deck)
        continue
      }
      const [wa, wb] = [strip.room(i, side), strip.room(j, side)]
      const row = (k: number, w: number, e: number) => {
        const s = all[k]
        const outer = strip.ground(k, side, w)
        const low = strip.ground(k, side, w + 5)
        const points = [0, 0.33, 0.66, 1].map((f) => mix(beside(s, e * side, -0.02), outer, f))
        points.push([low[0], low[1] - 2, low[2]])
        const first = verge.away.length
        points.forEach((v, f) => {
          verge.position.push(...v)
          verge.away.push(e + (w * Math.min(f, 3)) / 3)
        })
        return first
      }
      const [ra, rb] = [row(i, wa, ea), row(j, wb, eb)]
      for (let k = 0; k < 4; k++) {
        const quad = side > 0 ? [ra + k, ra + k + 1, rb + k + 1, rb + k] : [ra + k + 1, ra + k, rb + k, rb + k + 1]
        verge.index.push(quad[0], quad[1], quad[2], quad[0], quad[2], quad[3])
      }
    }
  }
  startLine(course, road)
  pitRoad(course, gpsLane, road)

  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(verge.position, 3))
  g.setAttribute('away', new THREE.Float32BufferAttribute(verge.away, 1))
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(verge.position.length).fill(1), 3))
  g.setIndex(verge.index)
  g.computeVertexNormals()
  return { road: road.build(), verge: g }
}

/** The finish line at the start of the lap, then the start line with a grid place behind it for each car. */
function startLine(course: Course, road: Surface) {
  const white = new THREE.Color('#e9eae8')
  const yellow = new THREE.Color('#d9b62a')
  const start = course.startLine()
  const paint = (from: number, long: number, x0: number, x1: number, color = white) => {
    const p = (m: number, off: number): Point => {
      const q = course.at(m / course.length, off)
      return [q.x, q.y + 0.03, q.z]
    }
    road.patch([p(from, x0), p(from, x1), p(from + long, x1), p(from + long, x0)], KIND.paint, color)
  }
  for (const m of [0, start]) {
    const { left, right } = course.edges(m / course.length)
    paint(m, 0.8, -left + 0.3, right - 0.3)
  }
  course.replay.cars.forEach((_, i) => {
    const front = start - 1 - i * GRID_GAP
    const { left, right } = course.edges(front / course.length)
    const middle = (i % 2 ? 1 : -1) * Math.min(left, right) * 0.45
    paint(front, 0.2, middle - 1.35, middle + 1.35)
    paint(front - 1, 1, middle - 1.35, middle - 1.2)
    paint(front - 1, 1, middle + 1.2, middle + 1.35)
    // The line drivers aim their front wheels at.
    paint(front - 1.1, 0.12, middle + 1.35, middle + 2.1, yellow)
  })
}

function pitRoad(course: Course, lane: THREE.Vector2[], road: Surface) {
  const tar = new THREE.Color('#585b5f')
  const line = new THREE.Color('#dfe2e0')
  const rows = lane.map((p, i) => {
    const [a, b] = [lane[Math.max(i - 1, 0)], lane[Math.min(i + 1, lane.length - 1)]]
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const [dx, dz] = [(b.x - a.x) / len, (b.y - a.y) / len]
    const y = course.survey(p.x, p.y).y + 0.07
    return (off: number, up = 0): Point => [p.x - dz * off, y + up, p.y + dx * off]
  })
  // The ends run into the road itself, where the lane has no lines of its own.
  const away = lane.map((p) => course.survey(p.x, p.y).away)
  for (let i = 0; i + 1 < rows.length; i++) {
    const near = Math.min(away[i], away[i + 1])
    if (near < 5) continue
    const [a, b] = [rows[i], rows[i + 1]]
    road.patch([a(-3.6), a(3.6), b(3.6), b(-3.6)], KIND.plain, tar)
    if (near > 11) {
      for (const s of [-3.6, 3.45]) road.patch([a(s, 0.03), a(s + 0.15, 0.03), b(s + 0.15, 0.03), b(s, 0.03)], KIND.paint, line)
    }
  }
}

export function roadMaterial(look: GroundLook, place: Place, theme: Theme) {
  const kerb = [0, 1, 2, 3].map((i) => new THREE.Color(place.kerb[i % place.kerb.length]))
  const uniforms = {
    kerbs: { value: kerb },
    tints: { value: place.kerb.length },
    // City streets are older and lighter than race tracks.
    tar: { value: new THREE.Color(theme.walls ? '#504d49' : '#484643') },
  }
  return groundMaterial(look, 'road', {
    vertexHead: 'attribute vec4 road;\nattribute vec2 kind;\nvarying vec4 vRoad;\nvarying vec2 vKind;',
    vertex: 'vRoad = road;\nvKind = kind;',
    head: `
      varying vec4 vRoad;
      varying vec2 vKind;
      uniform vec3 kerbs[4];
      uniform float tints;
      uniform vec3 tar;
      float chance(float n) { return fract(sin(n * 91.345) * 47453.5453); }
      // How much of this pixel a painted line covers.
      float stripe(float at, float middle, float wide, float px) {
        return clamp((wide * 0.5 + px * 0.5 - abs(at - middle)) / px, 0.0, 1.0) * min(1.0, wide / px + 0.15);
      }
      vec3 tooth(float i) { return kerbs[int(mod(i, tints) + 0.5)]; }`,
    paint: `
      vec2 at = vWorld.xz;
      float off = vRoad.x, along = vRoad.y;
      vec4 near1 = texture2D(tone, at / 1.35);
      vec4 near2 = texture2D(tone, at.yx / 6.1);
      float broad = texture2D(tone, at / 43.0).a;
      // Pale stones in the tar, seen only from close by.
      float stone = texture2D(tone, at.yx / 0.62 + 0.17).r;
      vec3 face = tar * (0.34 + 0.78 * near1.r + 0.36 * stone + 0.35 * smoothstep(0.78, 0.95, stone)) * (0.86 + 0.28 * near2.a) * (0.84 + 0.32 * broad);
      slopes = (texture2D(bump, at / 1.35).rg * 2.0 - 1.0) * 0.55;
      gloss = 0.9 - 0.12 * near1.r;
      float dry = 1.0;
      if (vKind.x < 0.5) {
        float brake = vKind.y;
        // Rubber: a broad dark band where the cars run, darker again under the wheels.
        float wheels = exp(-pow((abs(off) - 0.82) / 0.42, 2.0));
        float band = exp(-pow(off / (2.3 + broad), 4.0));
        float rubber = band * 0.3 + wheels * 0.24 * band + brake * band * 0.16;
        // Tyre marks where cars brake, long and thin.
        float mark = texture2D(tone, vec2(off / 5.3, along / 210.0)).a;
        float mark2 = texture2D(tone, vec2(off / 2.1 + 0.37, along / 95.0)).a;
        rubber += smoothstep(0.55, 0.8, mark * 0.5 + mark2 * 0.5) * brake * 0.42 * exp(-pow(off / 3.4, 4.0));
        face *= 1.0 - min(rubber, 0.68);
        gloss -= rubber * 0.3;
        dry = 1.0 - band * 0.75 * smoothstep(1.0, 0.35, wet);
        // Bits of rubber thrown off line.
        float litter = smoothstep(2.4, 3.2, abs(off)) * smoothstep(5.6, 4.2, abs(off));
        face *= 1.0 - 0.55 * litter * step(0.7, texture2D(tone, at / 0.93).b * texture2D(tone, at / 1.37).b * 1.35) * smoothstep(40.0, 12.0, length(vViewPosition));
        // Joints between the strips the road was laid in, and across it where work stopped.
        float px = max(fwidth(off), 0.0005);
        float seam = stripe(off, 1.9 - vRoad.z * 0.5 + 1.0, 0.035, px) + stripe(off, vRoad.w * 0.5 + 0.7, 0.035, px);
        float day = floor(along / 173.0);
        float line = fract(along / 173.0) * 173.0;
        seam += stripe(line, 40.0 + 90.0 * chance(day), 0.05, max(fwidth(along), 0.0005));
        face *= 1.0 - 0.2 * min(seam, 1.0);
        face *= 0.94 + 0.12 * chance(day + 7.0);
        // A few repaired patches with sealed edges.
        float lot = floor(along / 61.0);
        if (chance(lot + 3.0) > 0.72) {
          vec2 mid = vec2((chance(lot) - 0.5) * 7.0, 61.0 * (0.3 + 0.4 * chance(lot + 1.0)));
          vec2 half2 = vec2(0.8 + 1.3 * chance(lot + 2.0), 2.0 + 9.0 * chance(lot + 4.0));
          vec2 gap = half2 - abs(vec2(off, fract(along / 61.0) * 61.0) - mid);
          float inner = min(gap.x, gap.y);
          face *= 1.0 - 0.16 * step(0.0, inner) - 0.3 * stripe(inner, 0.0, 0.05, max(fwidth(inner), 0.0005));
        }
        // White lines at both edges.
        float rim = min(off + vRoad.z, vRoad.w - off);
        float paint2 = stripe(rim, 0.09, 0.17, px) * (0.9 - 0.45 * smoothstep(0.55, 0.85, near2.a));
        face = mix(face, vec3(0.78, 0.79, 0.77) * (0.8 + 0.25 * near1.r), paint2);
        gloss = mix(gloss, 0.62, paint2);
      } else if (vKind.x < 1.5) {
        // Kerb: blocks of colour with ribs across them, dirty where the tyres climb on.
        float count = along / 1.5;
        float soft = max(fwidth(count), 0.001);
        float part = fract(count);
        vec3 block = mix(tooth(floor(count)), tooth(floor(count) + 1.0), smoothstep(1.0 - min(soft, 0.5), 1.0, part));
        vec3 blend = (tints > 2.5 ? (kerbs[0] + kerbs[1] + kerbs[2]) / 3.0 : (kerbs[0] + kerbs[1]) * 0.5);
        block = mix(block, blend, smoothstep(0.6, 1.6, soft));
        float worn = 0.62 + 0.3 * near1.r + 0.2 * near2.a;
        float black = exp(-pow((off - 0.45) / 0.5, 2.0)) * (0.3 + 0.4 * smoothstep(0.35, 0.75, broad));
        face = block * worn * (1.0 - black);
        slopes = vec2(0.0);
        if (soft < 0.16) face *= 0.86 + 0.14 * smoothstep(0.1, 0.35, abs(fract(along / 0.25) - 0.5) * 2.0);
        gloss = 0.72;
        dry = 0.3;
      } else if (vKind.x < 2.5) {
        face = vColor.rgb * vColor.rgb * 1.25 * (0.55 + 0.75 * near1.r) * (0.85 + 0.3 * near2.a);
      } else {
        face = vColor.rgb * 0.86 * (0.76 + 0.3 * near1.r) * (0.9 + 0.2 * near2.a);
        gloss = 0.66;
      }
      // Wet tarmac is darker and shines, and stands in puddles off the racing line.
      face *= 1.0 - 0.45 * wet * mix(1.0, dry, 0.5);
      gloss = mix(gloss, 0.3, wet * mix(0.75, 1.0, dry));
      slopes *= 1.0 - 0.6 * wet;
      still = pools(dry);
      diffuseColor.rgb = face;`,
  }, uniforms, { vertexColors: true })
}
