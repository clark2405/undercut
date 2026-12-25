import * as THREE from 'three'
import type { RaceMeta, Tyre } from '../engine/types'
import { ASPECT, brandTexture, tyreTexture } from './car-brands'
import { type Decal, decalShader, decalTexture, layDecals, MARKS, type Mark, placesFor } from './car-decals'
import { Cockpit, kitOf, type Readout, type Steering } from './car-cockpit'
import { HEAD, RIM } from './cockpit-shape'
import { helmetOf } from './helmets'
import { type Livery, liveryFor, type Paint, pigment, type Sided, type WheelStyle } from './liveries'

export interface CarState {
  x: number
  /** The road surface under the car. */
  y: number
  z: number
  dx: number
  dz: number
  /** Rise per metre forward. */
  slope: number
  visible: boolean
  brake: boolean
  speed: number
  tyre?: Tyre
  /** Front wheel angle in radians, positive to the left. Worked out from the path when left out. */
  steer?: number
  /** Shown on the steering wheel. 0 is neutral. */
  gear?: number
  /** For each wheel, 0 is fitted and 1 is off and hidden. In between it slides out along the axle. */
  wheels?: [fl: number, fr: number, rl: number, rr: number]
  /** How far the jacks hold the car off the road, in metres. */
  lift?: number
}

/**
 * The real sizes that set the two generations apart, in metres. The 2022 to 2025 cars
 * were 2 m wide on a 3.6 m wheelbase. The 2026 rules cut that to 1.9 m and 3.4 m, took
 * 25 and 30 mm off the tyres, 100 mm off the front wing and 150 mm off the floor, and
 * dropped the beam wing, the wheel covers and the winglets over the front wheels.
 */
export const GENERATIONS = {
  2022: { wheelbase: 3.6, width: 2, tyreRadius: 0.36, frontTyre: 0.305, rearTyre: 0.405, frontWing: 2, floor: 1.6 },
  2026: { wheelbase: 3.4, width: 1.9, tyreRadius: 0.354, frontTyre: 0.28, rearTyre: 0.375, frontWing: 1.9, floor: 1.45 },
} as const
export type Generation = keyof typeof GENERATIONS
export const generationOf = (season: number): Generation => (season >= 2026 ? 2026 : 2022)

/** Middle of a wheel in the car's own frame: +x is the car's left, +y up and +z forward, from the road between the axles. */
export interface Hub {
  x: number
  y: number
  z: number
  /** Tyre width. */
  width: number
}

export function carDimensions(season: number) {
  const g = GENERATIONS[generationOf(season)]
  const hub = (side: 1 | -1, front: boolean): Hub => {
    const width = front ? g.frontTyre : g.rearTyre
    return { x: side * (g.width / 2 - width / 2), y: g.tyreRadius, z: (front ? 1 : -1) * (g.wheelbase / 2), width }
  }
  return {
    wheelbase: g.wheelbase, width: g.width, tyreRadius: g.tyreRadius, frontTyre: g.frontTyre, rearTyre: g.rearTyre,
    /** Front left, front right, rear left, rear right. */
    hubs: [hub(1, true), hub(-1, true), hub(1, false), hub(-1, false)] as [Hub, Hub, Hub, Hub],
  }
}

/** Turns the car's own frame into the world: +x is its left, +y up and +z forward. */
export function carFrame(car: { x: number; y: number; z: number; dx: number; dz: number; slope: number; lift?: number }, to: THREE.Matrix4): THREE.Matrix4 {
  const forward = new THREE.Vector3(car.dx, car.slope, car.dz).normalize()
  const left = new THREE.Vector3(car.dz, 0, -car.dx).normalize()
  return to.makeBasis(left, new THREE.Vector3().crossVectors(forward, left), forward).setPosition(car.x, car.y + (car.lift ?? 0), car.z)
}

/** The camera on top of the airbox. It sits a little to the left, so the helmet does not hide the steering wheel. */
export const podOf = (season: number): [left: number, up: number, forward: number] => [0.05, 1.11, GENERATIONS[generationOf(season)].wheelbase / 2 - 2.21]

// ---------------------------------------------------------------- paint

const SINGLE = [
  'carbon', 'inlet', 'foam', 'suit', 'glove', 'metal', 'mirror', 'light', 'visor', 'helmet', 'helmetTrim', 'camera', 'rim', 'hook', 'lip',
  'seam', 'noseTip', 'nose', 'noseStripe', 'frontWing', 'frontWingEnds', 'halo', 'airbox', 'rearWing', 'rearWingEnds', 'floorEdge',
] as const
/** Areas that can differ between the left and right of the car. Each takes two places in the palette. */
const SIDED = ['chassis', 'cover', 'coverLow', 'fin', 'sidepod', 'sidepodRear'] as const
type Zone = (typeof SINGLE)[number] | (typeof SIDED)[number]
const ZONES = SINGLE.length + SIDED.length * 2
const zoneId = (zone: Zone) => {
  const single = (SINGLE as readonly string[]).indexOf(zone)
  return single >= 0 ? single : SINGLE.length + (SIDED as readonly string[]).indexOf(zone) * 2
}

/** How each surface takes the light. The order matches SURFACES in the shader. */
const SURFACE = { matt: 0, gloss: 1, metallic: 2, chrome: 3, pearl: 4, carbon: 5, cloth: 6, metal: 7, glass: 8, light: 9, glazed: 10 }
const PATTERNS = { plain: 0, fade: 1, speckle: 2, check: 3, lines: 4, hem: 5, edge: 6 }
const BARE = '#17181b'

type Coat = { paint: Paint; surface?: keyof typeof SURFACE }

/** The paint of every area of one car, in palette order. `second` is the team's other driver. */
function coatsFor(livery: Livery, second = false): Coat[] {
  const { base } = livery
  const side = (value: Sided | undefined, which: 'left' | 'right'): Paint =>
    value === undefined ? base : typeof value === 'object' && 'left' in value ? value[which] : value
  const plain = (paint: Paint) => (typeof paint === 'string' ? paint : paint.a)
  const trim = [livery.noseStripe, livery.frontWingEnds, livery.noseTip, '#ffffff'].map((p) => plain(p ?? base)).find((c) => c !== plain(base) && c !== BARE) ?? '#ffffff'
  const main = plain(base) === BARE ? trim : plain(base)
  const single: Record<(typeof SINGLE)[number], Coat> = {
    carbon: { paint: BARE }, inlet: { paint: '#050506', surface: 'cloth' }, foam: { paint: '#141518', surface: 'cloth' },
    suit: { paint: main, surface: 'cloth' }, glove: { paint: trim, surface: 'cloth' }, metal: { paint: '#8a8d90', surface: 'metal' },
    mirror: { paint: { a: '#9fb4c6', b: '#2b3138', pattern: 'plain' }, surface: 'glazed' }, light: { paint: '#5a0508', surface: 'light' }, visor: { paint: '#0b0d12', surface: 'glass' },
    helmet: { paint: second ? '#f3f3f0' : main, surface: 'gloss' }, helmetTrim: { paint: second ? main : trim === main ? BARE : trim, surface: 'gloss' },
    // The two cars of a team carry different coloured camera pods.
    camera: { paint: second ? '#e6e800' : '#0c0c0e', surface: 'matt' },
    // Worn or bare trailing edges, which draw the outline of dark parts against each other.
    lip: { paint: '#a3a9af', surface: 'matt' },
    hook: { paint: '#e8372a', surface: 'matt' },
    rim: { paint: livery.rim ?? (livery.wheel === 'spokes' ? SPOKES : DISC), surface: 'matt' },
    // The bare trailing edge of a wing flap. It shows where one flap ends and the next begins.
    seam: { paint: plain(livery.frontWing ?? base) === BARE ? '#565b61' : BARE, surface: 'matt' },
    noseTip: { paint: livery.noseTip ?? livery.nose ?? base }, nose: { paint: livery.nose ?? base }, noseStripe: { paint: livery.noseStripe ?? livery.nose ?? base },
    frontWing: { paint: livery.frontWing ?? base }, frontWingEnds: { paint: livery.frontWingEnds ?? base },
    // Lacquered on every car, also where the rest is matt.
    halo: { paint: livery.halo ?? base, surface: typeof livery.halo === 'object' || (livery.finish && livery.finish !== 'matt') ? undefined : 'gloss' },

    airbox: { paint: livery.airbox ?? base }, rearWing: { paint: livery.rearWing ?? base }, rearWingEnds: { paint: livery.rearWingEnds ?? base },
    floorEdge: { paint: livery.floorEdge ?? BARE },
  }
  const sided: Record<(typeof SIDED)[number], Sided | undefined> = {
    chassis: livery.chassis, cover: livery.cover, coverLow: livery.coverLow, fin: livery.fin ?? livery.cover,
    sidepod: livery.sidepod, sidepodRear: livery.sidepodRear ?? livery.sidepod,
  }
  return [
    ...SINGLE.map((zone) => single[zone]),
    ...SIDED.flatMap((zone) => [{ paint: side(sided[zone], 'left') }, { paint: side(sided[zone], 'right') }]),
  ]
}

export const paintsFor = (livery: Livery): Paint[] => coatsFor(livery).map((c) => c.paint)

/** One row per car and two texels per area: colour and surface, then second colour and pattern. */
function paletteTexture(cars: Coat[][], finishes: Livery['finish'][]): THREE.DataTexture {
  const data = new Float32Array(ZONES * 8 * cars.length)
  const color = new THREE.Color()
  cars.forEach((coats, car) => coats.forEach(({ paint, surface }, zone) => {
    const { a, b, pattern, finish } = typeof paint === 'string' ? { a: paint, b: paint, pattern: 'plain' as const, finish: undefined } : paint
    const at = (car * ZONES + zone) * 8
    // Glass, metal and the like are not in a livery, so they are drawn as given.
    const mix = !surface || surface === 'gloss' ? pigment : (hex: string) => color.set(hex).toArray()
    data.set(mix(a), at)
    data[at + 3] = SURFACE[surface ?? (a === BARE ? 'carbon' : finish ?? finishes[car] ?? 'gloss')]
    data.set(mix(b), at + 4)
    data[at + 7] = PATTERNS[pattern]
  }))
  const texture = new THREE.DataTexture(data, ZONES * 2, cars.length, THREE.RGBAFormat, THREE.FloatType)
  texture.needsUpdate = true
  return texture
}

// ---------------------------------------------------------------- shapes

type V3 = [x: number, y: number, z: number]
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}

/**
 * What a part is painted with. The first zone covers it all. Each further zone shows where its
 * edge value, a rough distance in metres, is above zero, so the borders are smooth lines that do
 * not follow the triangles. `mark` lets the shader add finer detail: race numbers, brands, panel gaps, cooling slots and the helmet design.
 */
interface Look {
  zones: Zone[]
  edges?: (x: number, y: number, z: number, row: number) => number[]
  mark?: Mark
}

/** One cross-section of the bodywork, looking along the car. */
interface Section {
  z: number
  /** Half width. */
  w: number
  lo: number
  hi: number
  /** Sideways position of the middle. */
  x?: number
  /** Where the widest point is, from 0 at the bottom to 1 at the top. */
  mid?: number
  /** Squareness of the top and bottom: 2 is round, 4 is nearly a box. */
  top?: number
  bottom?: number
  /** Width at the bottom compared with the top. On a sidepod this only moves the outer side. */
  foot?: number
}

/** Collects parts into one mesh. Building is plain arithmetic, so it also runs in tests. */
class Parts {
  readonly position: number[] = []
  readonly normal: number[] = []
  readonly zones: number[] = []
  readonly edges: number[] = []
  readonly mark: number[] = []
  readonly index: number[] = []

  /** Adds points and triangles, works out smooth normals and makes them all face outwards. */
  private add(points: V3[], rows: number[], index: number[], look: Look, inside = false) {
    const p = points
    const n = p.map((): V3 => [0, 0, 0])
    let volume = 0
    const mid = p.reduce((m, q) => [m[0] + q[0] / p.length, m[1] + q[1] / p.length, m[2] + q[2] / p.length] as V3, [0, 0, 0] as V3)
    const keep: number[] = []
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [p[index[i]], p[index[i + 1]], p[index[i + 2]]]
      const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]]
      const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
      if (nx * nx + ny * ny + nz * nz < 1e-16) continue
      volume += nx * (a[0] - mid[0]) + ny * (a[1] - mid[1]) + nz * (a[2] - mid[2])
      for (const k of [index[i], index[i + 1], index[i + 2]]) {
        n[k][0] += nx
        n[k][1] += ny
        n[k][2] += nz
      }
      keep.push(index[i], index[i + 1], index[i + 2])
    }
    const flip = volume < 0 !== inside
    const from = this.position.length / 3
    const zones = [0, 1, 2, 3].map((k) => zoneId(look.zones[k] ?? look.zones[0]))
    p.forEach(([x, y, z], i) => {
      const l = (Math.hypot(...n[i]) || 1) * (flip ? -1 : 1)
      const e = look.edges?.(x, y, z, rows[i]) ?? []
      this.position.push(x, y, z)
      this.normal.push(n[i][0] / l, n[i][1] / l, n[i][2] / l)
      this.zones.push(...zones)
      this.edges.push(e[0] ?? -1, e[1] ?? -1, e[2] ?? -1)
      this.mark.push(MARKS[look.mark ?? 'none'])
    })
    for (let i = 0; i < keep.length; i += 3) this.index.push(from + keep[i], from + keep[i + (flip ? 2 : 1)], from + keep[i + (flip ? 1 : 2)])
  }

  /**
   * Stretches a skin over rows of points. `hole` leaves an opening: for a point inside it, it gives
   * the nearest point on the edge. Triangles across the edge are pulled back to it, so it stays smooth.
   */
  skin(lines: V3[][], look: Look, { closed = true, caps = true, inside = false, hole, rows }: {
    closed?: boolean; caps?: boolean; inside?: boolean; hole?: (x: number, y: number, z: number) => V3 | undefined; rows?: number[]
  } = {}) {
    const ring = lines[0].length
    const points = lines.flat()
    const row = lines.flatMap((l, i) => l.map(() => rows?.[i] ?? i))
    const index: number[] = []
    const edge = points.map((p) => hole?.(...p))
    const push = (a: number, b: number, c: number) => {
      const [p, q, r] = [points[a], points[b], points[c]]
      if (edge[a] && edge[b] && edge[c]) return
      if (!edge[a] && !edge[b] && !edge[c] && hole?.((p[0] + q[0] + r[0]) / 3, (p[1] + q[1] + r[1]) / 3, (p[2] + q[2] + r[2]) / 3)) return
      index.push(a, b, c)
    }
    for (let s = 0; s + 1 < lines.length; s++) {
      for (let i = 0; i < (closed ? ring : ring - 1); i++) {
        const [a, b] = [s * ring + i, s * ring + ((i + 1) % ring)]
        push(a, b, a + ring)
        push(b, b + ring, a + ring)
      }
    }
    if (caps) {
      for (const [at, end] of [[0, false], [lines.length - 1, true]] as const) {
        // The ends get points of their own, so they stay flat with a crisp edge.
        const from = points.length
        points.push(...lines[at])
        row.push(...lines[at].map(() => rows?.[at] ?? at))
        for (let i = 1; i + 1 < ring; i++) index.push(from, from + i + (end ? 0 : 1), from + i + (end ? 1 : 0))
      }
    }
    this.add(points.map((p, i) => edge[i] ?? p), row, index, look, inside)
  }

  /** Bodywork through a list of cross-sections, with smooth curves between them. */
  body(keys: Section[], ring: number, step: number, look: Look, hole?: (x: number, y: number, z: number) => V3 | undefined) {
    const { sections, rows } = blend(keys, step)
    const lines = sections.map((s) => Array.from({ length: ring }, (_, i) => outline(s, ((i + 0.5) / ring) * Math.PI * 2)))
    this.skin(lines, look, { hole, rows })
  }

  /** A tube along points, with a half width and half height at each. `up` sets which way is height. */
  tube(path: V3[], size: (t: number) => [number, number], ring: number, look: Look, up: V3 = [0, 1, 0]) {
    const at = path.map((p) => new THREE.Vector3(...p))
    const lines = at.map((p, i) => {
      const along = at[Math.min(i + 1, at.length - 1)].clone().sub(at[Math.max(i - 1, 0)]).normalize()
      const wide = new THREE.Vector3(...up).cross(along).normalize()
      const tall = along.clone().cross(wide)
      const [w, h] = size(i / (at.length - 1))
      return Array.from({ length: ring }, (_, k): V3 => {
        const a = (k / ring) * Math.PI * 2
        return p.clone().addScaledVector(wide, Math.cos(a) * w).addScaledVector(tall, Math.sin(a) * h).toArray() as V3
      })
    })
    this.skin(lines, look)
  }

  /** A streamlined strut, as used for suspension. */
  arm(from: V3, to: V3, chord: number, thick: number, look: Look, ring: number) {
    this.tube([from, [lerp(from[0], to[0], 0.5), lerp(from[1], to[1], 0.5), lerp(from[2], to[2], 0.5)], to], () => [chord / 2, thick / 2], ring, look)
  }

  /** A curved plate of even thickness over a grid from (0, 0) to (1, 1). */
  sheet(nu: number, nv: number, thick: number, at: (u: number, v: number) => V3, look: Look) {
    const middle = Array.from({ length: (nu + 1) * (nv + 1) }, (_, k) => at((k % (nu + 1)) / nu, Math.floor(k / (nu + 1)) / nv))
    const id = (i: number, j: number) => j * (nu + 1) + i
    const normal = middle.map((_, k): V3 => {
      const [i, j] = [k % (nu + 1), Math.floor(k / (nu + 1))]
      const [a, b] = [middle[id(Math.max(i - 1, 0), j)], middle[id(Math.min(i + 1, nu), j)]]
      const [c, d] = [middle[id(i, Math.max(j - 1, 0))], middle[id(i, Math.min(j + 1, nv))]]
      const n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(d[0] - c[0], d[1] - c[1], d[2] - c[2])).normalize()
      return [n.x, n.y, n.z]
    })
    const shift = (s: number) => middle.map(([x, y, z], k): V3 => [x + normal[k][0] * s, y + normal[k][1] * s, z + normal[k][2] * s])
    const [top, low] = [shift(thick / 2), shift(-thick / 2)]
    const loop = [
      ...Array.from({ length: nu }, (_, i) => id(i, 0)), ...Array.from({ length: nv }, (_, j) => id(nu, j)),
      ...Array.from({ length: nu }, (_, i) => id(nu - i, nv)), ...Array.from({ length: nv }, (_, j) => id(0, nv - j)),
    ]
    const points = [...top, ...low, ...loop.map((k) => top[k]), ...loop.map((k) => low[k])]
    const index: number[] = []
    const many = middle.length
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const [a, b, c, d] = [id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)]
        index.push(a, b, c, a, c, d, many + a, many + c, many + b, many + a, many + d, many + c)
      }
    }
    for (let k = 0; k < loop.length; k++) {
      const next = (k + 1) % loop.length
      const [t, l] = [many * 2, many * 2 + loop.length]
      index.push(l + k, l + next, t + next, l + k, t + next, t + k)
    }
    this.add(points, points.map(() => 0), index, look)
  }

  /** A wing element through stations from one tip to the other. Pitch lifts the trailing edge and roll leans the station over. */
  wing(stations: { x: number; y: number; z: number; chord: number; pitch: number; roll?: number }[], points: number, look: Look, thick = 0.09, camber = 0.07) {
    const along = [
      ...Array.from({ length: points }, (_, i) => [1 - i / points, -1]),
      ...Array.from({ length: points + 1 }, (_, i) => [i / points, 1]),
    ].map(([t, side]) => [side < 0 ? t ** 1.5 : t ** 1.5, side])
    const lines = stations.map(({ x, y, z, chord, pitch, roll = 0 }) => along.map(([t, side]): V3 => {
      const half = 5 * thick * (0.2969 * Math.sqrt(t) - 0.126 * t - 0.3516 * t * t + 0.2843 * t ** 3 - 0.1036 * t ** 4)
      const rise = (side * half - camber * 4 * t * (1 - t)) * chord
      const [up, back] = [t * chord * Math.sin(pitch) + rise * Math.cos(pitch), t * chord * Math.cos(pitch) - rise * Math.sin(pitch)]
      return [x - up * Math.sin(roll), y + up * Math.cos(roll), z - back]
    }))
    this.skin(lines, look, { closed: false })
  }

  /** An egg shape. */
  egg(centre: V3, size: V3, ring: number, look: Look, bend: (p: V3) => V3 = (p) => p) {
    const rows = Math.max(3, Math.round(ring * 0.6))
    const lines = Array.from({ length: rows + 1 }, (_, j) => {
      const b = Math.PI * Math.min(0.995, Math.max(0.005, j / rows))
      return Array.from({ length: ring }, (_, i): V3 => {
        const a = (i / ring) * Math.PI * 2
        const p = bend([Math.sin(b) * Math.sin(a), Math.cos(b), Math.sin(b) * Math.cos(a)])
        return [centre[0] + p[0] * size[0], centre[1] + p[1] * size[1], centre[2] + p[2] * size[2]]
      })
    })
    this.skin(lines, look)
  }

  /** Builds something on the car's left, then again mirrored on its right. */
  pair(build: () => void) {
    const [point, tri] = [this.position.length / 3, this.index.length]
    build()
    const added = this.position.length / 3 - point
    for (const [list, size] of [[this.position, 3], [this.normal, 3], [this.zones, 4], [this.edges, 3], [this.mark, 1]] as const) {
      const copy = list.slice(point * size)
      if (size === 3 && list !== this.edges) for (let i = 0; i < copy.length; i += 3) copy[i] *= -1
      for (const v of copy) list.push(v)
    }
    const copy = this.index.slice(tri)
    for (let i = 0; i < copy.length; i += 3) this.index.push(copy[i] + added, copy[i + 2] + added, copy[i + 1] + added)
  }
}

const FIELDS = ['z', 'w', 'lo', 'hi', 'x', 'mid', 'top', 'bottom', 'foot'] as const

/** Fills in between the key sections with curves that never overshoot them. */
function blend(keys: Section[], step: number): { sections: Section[]; rows: number[] } {
  const full = keys.map((k): Required<Section> => ({ x: 0, mid: 0.5, top: 2.6, bottom: 2.6, foot: 1, ...k }))
  const at = [0]
  for (let i = 1; i < full.length; i++) at.push(at[i - 1] + Math.hypot(full[i].z - full[i - 1].z, full[i].w - full[i - 1].w, full[i].hi - full[i - 1].hi) + 1e-4)
  const slopes = Object.fromEntries(FIELDS.map((f) => {
    const d = full.slice(1).map((k, i) => (k[f] - full[i][f]) / (at[i + 1] - at[i]))
    return [f, full.map((_, i) => {
      if (i === 0) return d[0]
      if (i === full.length - 1) return d[i - 1]
      return d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])
    })]
  })) as Record<(typeof FIELDS)[number], number[]>
  const sections: Section[] = [full[0]]
  const rows = [0]
  for (let i = 0; i + 1 < full.length; i++) {
    const h = at[i + 1] - at[i]
    const n = Math.max(1, Math.round(h / step))
    for (let k = 1; k <= n; k++) {
      const t = k / n
      const [t2, t3] = [t * t, t * t * t]
      sections.push(Object.fromEntries(FIELDS.map((f) => [f,
        (2 * t3 - 3 * t2 + 1) * full[i][f] + (t3 - 2 * t2 + t) * h * slopes[f][i] + (3 * t2 - 2 * t3) * full[i + 1][f] + (t3 - t2) * h * slopes[f][i + 1],
      ])) as unknown as Section)
      rows.push(i + t)
    }
  }
  return { sections, rows }
}

/** A point on a cross-section, by angle from the car's left. */
function outline(s: Section, angle: number): V3 {
  const { x = 0, mid = 0.5, top = 2.6, bottom = 2.6, foot = 1 } = s
  const [c, v] = [Math.cos(angle), Math.sin(angle)]
  const n = v > 0 ? top : bottom
  const r = (Math.abs(c) ** n + Math.abs(v) ** n) ** (-1 / n)
  const [side, tall] = [c * r, v * r]
  const y0 = lerp(s.lo, s.hi, mid)
  const y = y0 + tall * (tall > 0 ? s.hi - y0 : y0 - s.lo)
  const narrow = x === 0 || side > 0 ? lerp(foot, 1, smooth((y - s.lo) / (s.hi - s.lo))) : 1
  return [x + side * s.w * narrow, y, s.z]
}

/** Evenly spaced numbers, both ends included. */
const spread = (from: number, to: number, count: number) => Array.from({ length: count }, (_, i) => lerp(from, to, i / (count - 1)))

/** Smooth points along a curve through a few. */
const curve = (points: V3[], count: number) =>
  new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal').getPoints(count).map((p) => p.toArray() as V3)

/** Middle of the driver's helmet. */
const helmet = (generation: Generation): V3 => [HEAD.at[0], HEAD.at[1], GENERATIONS[generation].wheelbase / 2 + HEAD.at[2]]

/** How much further the steering wheel turns than the front wheels. */
const GEARING = 8

/** Where the steering wheel is, which way is up along it, and which way it faces: at the driver and a little up. */
function steering(generation: Generation): Steering {
  const lean = 0.42
  return { middle: [0, 0.65, GENERATIONS[generation].wheelbase / 2 - 1.4], up: [0, Math.cos(lean), Math.sin(lean)], face: [0, Math.sin(lean), -Math.cos(lean)] }
}

/** 0 is for close-ups, 1 for the middle distance and 2 for far away. */
export type Level = 0 | 1 | 2

/** One car without its wheels, nose towards +Z, left side towards +X, standing on Y = 0. */
export function buildCar(generation: Generation, level: Level = 0): THREE.BufferGeometry {
  const g = GENERATIONS[generation]
  const old = generation === 2022
  const pick = <T>(...options: [T, T, T]) => options[level]
  const near = level === 0
  const far = level === 2
  const parts = new Parts()
  const front = g.wheelbase / 2
  const rear = -front
  const ring = pick(26, 18, 10)
  const step = pick(0.12, 0.2, 0.45)
  const thin = pick(6, 4, 4)
  /** Small brands are only drawn up close. */
  const small = (mark: Mark): Mark => (far ? 'none' : mark)
  const carbon: Look = { zones: ['carbon'] }

  // Nose and survival cell, back to where the engine cover takes over.
  const tip = front + (old ? 1 : 1.03)
  const slim = old ? 1 : 0.9
  const tub: Section[] = [
    { z: tip, w: 0.05 * slim, lo: 0.17, hi: 0.2, top: 2, bottom: 2 },
    { z: tip - 0.012, w: 0.085 * slim, lo: 0.155, hi: 0.222, top: 2.2, bottom: 2.2 },
    { z: tip - 0.07, w: 0.112 * slim, lo: 0.145, hi: 0.257, top: 2.4, bottom: 2.4 },
    { z: tip - 0.3, w: 0.132 * slim, lo: 0.155, hi: 0.342, top: 2.8 },
    { z: front + 0.3, w: 0.152 * slim, lo: 0.2, hi: 0.47, top: 3 },
    { z: front, w: 0.172 * slim, lo: 0.225, hi: 0.555, top: 3.2, foot: 0.9 },
    { z: front - 0.4, w: 0.2, lo: 0.215, hi: 0.618, top: 3.4, foot: 0.85 },
    { z: front - 0.8, w: 0.246, lo: 0.17, hi: 0.652, top: 3.6, foot: 0.82 },
    { z: front - 1.15, w: 0.305, lo: 0.13, hi: 0.668, top: 3.8, bottom: 3, foot: 0.84 },
    { z: front - 1.45, w: 0.345, lo: 0.11, hi: 0.668, top: 3.8, bottom: 3, foot: 0.88 },
    { z: front - 1.95, w: 0.35, lo: 0.1, hi: 0.67, top: 3.4, bottom: 3, foot: 0.95 },
    { z: front - 2.3, w: 0.31, lo: 0.1, hi: 0.62, top: 3, bottom: 3 },
  ]
  // The cockpit opening, narrower at the front.
  const seat = front + RIM.middle
  const rim = (a: number, inset = 0): [number, number] => {
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const r = (Math.abs(c) ** 2.6 + Math.abs(s) ** 2.6) ** (-1 / 2.6)
    return [(RIM.half - inset) * c * r * (1 - RIM.taper * Math.max(0, s * r) ** 2), seat + (RIM.long - inset) * s * r]
  }
  /** For a point over the opening, the point on its edge straight out from the middle. */
  const opening = (x: number, y: number, z: number): V3 | undefined => {
    if (y <= 0.5) return
    const inside = (k: number) => {
      const s = ((z - seat) * k) / RIM.long
      return Math.abs(s) < 1 && Math.abs(x * k) < RIM.half * (1 - RIM.taper * Math.max(0, s) ** 2) * (1 - Math.abs(s) ** 2.6) ** (1 / 2.6)
    }
    if (!inside(1)) return
    let [lo, hi] = [1, 2]
    while (inside(hi) && hi < 1e4) [lo, hi] = [hi, hi * 2]
    for (let i = 0; i < 20; i++) {
      const k = (lo + hi) / 2
      if (inside(k)) lo = k
      else hi = k
    }
    return [x * hi, y, seat + (z - seat) * hi]
  }
  parts.body(tub, ring, step, {
    zones: ['nose', 'noseStripe', 'noseTip', 'chassis'],
    mark: 'nose',
    edges: (x, y, z) => {
      const back = (tip - z) / 1.7
      return [
        Math.min(lerp(0.03, 0.095, Math.min(1, back)) - Math.abs(x), y - lerp(0.19, 0.42, Math.min(1, back * 1.4))),
        z - (tip - 0.2) - Math.abs(x) * 0.9,
        front - 0.62 - z + (y - 0.45) * 0.9 - Math.abs(x) * 0.6,
      ]
    },
  }, far ? undefined : opening)
  const lip = 0.668
  const round = pick(22, 16, 10)
  const rimAt = (inset: number, y: number) => Array.from({ length: round }, (_, i): V3 => {
    const [x, z] = rim((i / round) * Math.PI * 2, inset)
    return [x, y, z]
  })
  if (far) {
    parts.skin([rimAt(0, lip - 0.01), rimAt(0, lip + 0.012)], { zones: ['foam'] })
  } else {
    // Padding round the edge, then walls and a floor that you look down into.
    parts.skin([rimAt(-0.035, lip - 0.035), rimAt(-0.03, lip - 0.004), rimAt(-0.012, lip + 0.012), rimAt(0.012, lip + 0.008), rimAt(0.026, lip - 0.02)], carbon, { caps: false })
    parts.skin([rimAt(0.024, lip - 0.01), rimAt(0.03, lip - 0.16), rimAt(0.08, lip - 0.34)], { zones: ['foam'] }, { inside: true })
  }

  if (!far) {
    // Camera pods on short stalks beside the nose.
    parts.pair(() => {
      const [y, z] = [0.468, front + 0.17]
      parts.arm([0.12, y - 0.02, z - 0.02], [0.186, y, z], 0.045, 0.012, carbon, thin)
      parts.egg([0.192, y, z], [0.021, 0.019, 0.05], pick(10, 6, 5), { zones: ['camera'] })
    })
  }
  if (near) {
    // The tubes that measure air speed on a small fork, and a thin aerial beside it. Both stand clear of the halo for the camera on the airbox.
    const root = front - 0.06
    parts.tube(curve([[-0.02, 0.545, root], [-0.017, 0.68, root], [0, 0.742, root], [0.017, 0.68, root], [0.02, 0.545, root]], 14), () => [0.0032, 0.0045], 6, { zones: ['metal'] }, [0, 0, 1])
    parts.tube([[0, 0.742, root - 0.01], [0, 0.744, root + 0.085]], () => [0.0045, 0.0045], 6, { zones: ['metal'] })
    parts.tube([[-0.045, 0.55, root - 0.05], [-0.045, 0.81, root - 0.065]], (t) => [lerp(0.0032, 0.0016, t), lerp(0.0032, 0.0016, t)], 5, { zones: ['metal'] }, [0, 0, 1])
    parts.pair(() => parts.arm([0.085, 0.63, front - 0.74], [0.085, 0.672, front - 0.755], 0.016, 0.004, carbon, 6))
  }

  // The driver.
  const head = helmet(generation)
  parts.egg(head, [0.122, 0.138, 0.15], pick(22, 12, 8), { zones: ['helmet', 'helmetTrim', 'visor'], mark: 'helmet' }, ([x, y, z]) => {
    // A chin bar that sticks out in front, a jaw that tucks in and a slight tail at the back.
    const low = Math.max(0, -y)
    return [x * (1 - low * 0.18), y, z > 0 ? z * (1 + 0.1 * low - 0.06 * Math.max(0, y)) : z * (1 + 0.08 * Math.max(0, 0.6 - Math.abs(y)))]
  })
  if (!far) {
    parts.egg([0, 0.54, head[2] - 0.03], [0.215, 0.12, 0.15], pick(14, 8, 6), { zones: ['suit'] })
    const { middle, up: tall, face } = steering(generation)
    /** A point on the steering wheel: to the left, up along it and out towards the driver. */
    const onWheel = (x: number, y: number, out = 0): V3 => [x, middle[1] + y * tall[1] + out * face[1], middle[2] + y * tall[2] + out * face[2]]
    const hands = onWheel(0.134, 0.004, 0.012)
    parts.pair(() => {
      const wrist = onWheel(0.152, -0.034, 0.078)
      parts.tube(curve([[0.18, 0.56, head[2] + 0.02], [0.212, 0.5, head[2] + 0.18], near ? wrist : hands], pick(8, 3, 2)), (t) => [lerp(0.054, near ? 0.03 : 0.036, t), lerp(0.054, near ? 0.03 : 0.036, t)], pick(10, 5, 4), { zones: ['suit'], mark: near ? 'sleeve' : 'none' })
      if (near) parts.tube(curve([wrist, onWheel(0.154, -0.016, 0.05), onWheel(0.15, 0.004, 0.026), onWheel(0.142, 0.012, 0.006)], 8), (t) => [lerp(0.033, 0.024, t), 0.036 + 0.008 * Math.sin(t * 3)], 12, { zones: ['glove'], mark: 'grip' })
      else parts.egg(hands, [0.036, 0.046, 0.05], 6, { zones: ['glove'] })
      if (near) {
        // Four fingers round the grip and a thumb on the face.
        for (const k of [0, 1, 2, 3]) parts.tube(curve([onWheel(0.15, 0.042 - k * 0.02, 0.026), onWheel(0.157, 0.042 - k * 0.02, -0.004), onWheel(0.136, 0.04 - k * 0.02, -0.022)], 4), () => [0.0108, 0.0108], 7, { zones: ['glove'], mark: 'grip' })
        parts.tube(curve([onWheel(0.136, 0.018, 0.034), onWheel(0.118, 0.034, 0.028), onWheel(0.1, 0.042, 0.018)], 4), () => [0.0105, 0.0095], 7, { zones: ['glove'], mark: 'grip' })
        parts.tube(curve([onWheel(0.092, 0.066), onWheel(0.118, 0.058), onWheel(0.135, 0.03), onWheel(0.135, -0.022), onWheel(0.115, -0.058), onWheel(0.09, -0.066)], 12), () => [0.0135, 0.0155], 9, { zones: ['foam'], mark: 'grip' })
      }
    })
    parts.sheet(pick(12, 2, 1), pick(6, 2, 2), 0.022, (u, v) => {
      const y = lerp(-0.072, 0.076, v)
      // Narrower at the foot, with a flat top.
      return onWheel(lerp(-1, 1, u) * (0.104 - 0.022 * smooth(-y / 0.07)), y - 0.01 * Math.abs(u * 2 - 1) ** 3 * Math.sign(y))
    }, { zones: ['carbon'], mark: small('dash') })
    if (near) {
      // The cowl over the dials, with a bolt on each side, and what the wheel is fixed to.
      parts.sheet(12, 4, 0.008, (u, v) => {
        const x = lerp(-1, 1, u)
        return [x * lerp(0.17, 0.13, v), lerp(0.678, 0.716, smooth(v)) - 0.05 * x ** 4, lerp(front - 1.2, front - 1.325, v)]
      }, { zones: ['carbon'], mark: 'inside' })
      parts.pair(() => parts.egg([0.07, 0.71, front - 1.29], [0.0055, 0.004, 0.0055], 6, { zones: ['metal'], mark: 'inside' }))
      parts.tube([onWheel(0, 0, -0.01), onWheel(0, -0.005, -0.09)], () => [0.032, 0.032], 10, { zones: ['carbon'], mark: 'inside' })
    }
    // A padded collar round the back of the helmet, and the shoulder belts.
    parts.tube(curve([[0.178, 0.69, head[2] + 0.16], [0.176, 0.715, head[2] - 0.01], [0.11, 0.735, head[2] - 0.16], [0, 0.74, head[2] - 0.19], [-0.11, 0.735, head[2] - 0.16], [-0.176, 0.715, head[2] - 0.01], [-0.178, 0.69, head[2] + 0.16]], pick(16, 8, 4)), () => [0.036, 0.045], pick(10, 6, 4), { zones: ['foam'], mark: 'inside' })
    if (near) parts.pair(() => parts.sheet(5, 1, 0.006, (u, v) => [0.055 + 0.055 * v + 0.012 * u, 0.655 - 0.055 * u * u + 0.006 * Math.sin(u * 3), head[2] + 0.02 + u * 0.11], { zones: ['helmetTrim'], mark: 'inside' }))
  }

  // Raised cockpit sides, which meet behind the helmet.
  const intake = front - 2.06
  parts.pair(() => {
    parts.body([
      { z: front - 1.26, x: 0.255, w: 0.006, lo: 0.6, hi: 0.63 },
      { z: front - 1.4, x: 0.262, w: 0.022, lo: 0.59, hi: 0.674, top: 2.2 },
      { z: front - 1.6, x: 0.263, w: 0.036, lo: 0.58, hi: 0.712, top: 2.2 },
      { z: front - 1.86, x: 0.246, w: 0.05, lo: 0.56, hi: 0.786, top: 2.2 },
      { z: front - 2.08, x: 0.2, w: 0.078, lo: 0.5, hi: 0.828, top: 2.2 },
      { z: front - 2.46, x: 0.06, w: 0.06, lo: 0.5, hi: 0.76, top: 2 },
    ], pick(14, 8, 6), step, { zones: ['chassis', 'foam'], mark: small('side'), edges: (x, y, z) => [Math.min(lerp(0.26, 0.198, smooth((front - 1.6 - z) / 0.5)) - x, front - 1.45 - z, z - (front - 2.2), y - 0.6)] })
  })

  // Halo: a flattened hoop round the head and the blade in front of the driver.
  const hoop: V3[] = [[0.165, 0.715, front - 2.26], [0.228, 0.772, front - 2.13], [0.26, 0.824, front - 1.92], [0.258, 0.865, front - 1.68], [0.207, 0.889, front - 1.47], [0.113, 0.898, front - 1.355], [0, 0.9, front - 1.32]]
  // Its top leans in towards the driver, so the names on it face the camera on the airbox.
  const sides = pick(16, 8, 5)
  const bar = Array.from({ length: sides }, (_, i): [number, number] => {
    const a = (i / sides) * Math.PI * 2
    const r = (Math.abs(Math.cos(a)) ** 2.7 + Math.abs(Math.sin(a)) ** 2.7) ** (-1 / 2.7)
    return [Math.cos(a) * r, Math.sin(a) * r]
  })
  const path = curve([...hoop, ...hoop.slice(0, -1).reverse().map(([x, y, z]): V3 => [-x, y, z])], pick(40, 20, 12))
  parts.skin(path.map((p, i): V3[] => {
    const [a, b] = [path[Math.max(i - 1, 0)], path[Math.min(i + 1, path.length - 1)]]
    const long = Math.hypot(b[0] - a[0], b[2] - a[2])
    const [ox, oz] = [-(b[2] - a[2]) / long, (b[0] - a[0]) / long]
    // Slimmer where it runs down to its feet.
    const size = lerp(0.72, 1, smooth((p[1] - 0.74) / 0.12))
    return bar.map(([out, up]) => [p[0] - ox * out * 0.044 * size, p[1] + (up * 0.035 + out * 0.012) * size, p[2] - oz * out * 0.044 * size])
  }), { zones: ['halo'], mark: small('halo') })
  parts.tube(curve([[0, 0.893, front - 1.33], [0, 0.81, front - 1.215], [0, 0.72, front - 1.07], [0, 0.635, front - 0.945]], pick(8, 4, 2)), (t) => [0.013, lerp(0.024, 0.044, t)], pick(10, 6, 5), { zones: ['halo'] }, [0, 0, 1])

  // Airbox and engine cover. The first sections go back inside, which makes the intake hollow.
  const taper = (t: number) => lerp(intake - 0.3, rear + 0.28, t)
  const spine: Section[] = [
    { z: intake - 0.16, w: 0.055, lo: 0.82, hi: 0.915, top: 2.4, bottom: 2.6 },
    { z: intake, w: 0.086, lo: 0.79, hi: 0.938, top: 2.4, bottom: 2.8 },
    { z: intake + 0.012, w: 0.094, lo: 0.782, hi: 0.948, top: 2.4, bottom: 2.8 },
    { z: intake - 0.006, w: 0.103, lo: 0.765, hi: 0.957, top: 2.4, bottom: 2.8 },
    { z: intake - 0.1, w: 0.115, lo: 0.62, hi: 0.968, top: 2.2, foot: 1.5 },
    { z: intake - 0.3, w: 0.12, lo: 0.34, hi: 0.965, top: 2, foot: 2.75 },
    { z: taper(0.37), w: 0.108, lo: 0.24, hi: 0.925, top: 2, foot: old ? 3.35 : 3.1 },
    { z: taper(0.76), w: 0.088, lo: 0.2, hi: 0.835, top: 2, foot: old ? 3.5 : 3 },
    { z: rear + 0.28, w: 0.07, lo: 0.2, hi: 0.7, top: 2, foot: old ? 3 : 2.6 },
    { z: rear - 0.02, w: 0.058, lo: 0.21, hi: 0.575, top: 2, foot: 2.2 },
    { z: rear - 0.3, w: 0.05, lo: 0.24, hi: 0.47, top: 2.2, foot: 1.6 },
    { z: rear - 0.46, w: 0.046, lo: 0.27, hi: 0.42, top: 2.4, foot: 1.3 },
  ]
  const sweep = (z: number) => lerp(0.35, 0.68, smooth((z - rear + 0.1) / (intake - rear)))
  parts.body(spine, pick(26, 18, 10), step, {
    zones: ['cover', 'coverLow', 'airbox', 'inlet'],
    mark: 'cover',
    edges: (_, y, z, row) => [sweep(z) - y, Math.min(z - (intake - 0.26) + (y - 0.86) * 1.1, y - 0.72), (1.5 - row) * 0.03],
  })
  // Fin along the spine.
  parts.sheet(pick(10, 4, 1), pick(3, 1, 1), 0.007, (u, v) => {
    const z = lerp(intake - 0.42, rear - 0.1, u)
    const top = old ? lerp(0.955, 0.87, u ** 1.6) - 0.14 * smooth((u - 0.86) / 0.14) : lerp(0.95, 0.8, u ** 1.5) - 0.12 * smooth((u - 0.8) / 0.2)
    return [0, lerp(lerp(0.9, 0.5, u), Math.max(top, lerp(0.9, 0.5, u) + 0.01), v), z - v * u * 0.06]
  }, { zones: ['fin'], mark: small('fin') })
  // Camera pod on top of the airbox.
  if (!far) {
    parts.tube(curve([[-0.105, 0.996, intake - 0.16], [0, 0.99, intake - 0.15], [0.105, 0.996, intake - 0.16]], 6), (t) => {
      const s = Math.sqrt(Math.max(0.3, 1 - (2 * t - 1) ** 8))
      return [0.046 * s, 0.018 * s]
    }, pick(12, 8, 4), { zones: ['camera'] })
    parts.arm([0, 0.94, intake - 0.16], [0, 0.99, intake - 0.16], 0.075, 0.034, { zones: ['camera'] }, 6)
    if (near) {
      parts.pair(() => parts.egg([0.062, 0.994, intake - 0.112], [0.012, 0.01, 0.008], 8, { zones: ['visor'] }))
      parts.arm([0, 0.955, intake - 0.36], [0, 1.012, intake - 0.385], 0.034, 0.005, carbon, 6)
      // A divider inside the intake.
      parts.sheet(1, 1, 0.007, (u, v) => [0, lerp(0.79, 0.94, v), intake - 0.01 - u * 0.12], carbon)
    }
  }

  // Sidepods. The 2022 cars slope down to the floor. The 2026 ones are slimmer with a deep undercut.
  const mouth = front - 1.4
  const pod: Section[] = old
    ? [
        { z: mouth - 0.3, x: 0.44, w: 0.12, lo: 0.46, hi: 0.57, top: 3, bottom: 3 },
        { z: mouth, x: 0.505, w: 0.205, lo: 0.442, hi: 0.6, top: 4, bottom: 4 },
        { z: mouth + 0.014, x: 0.505, w: 0.214, lo: 0.433, hi: 0.609, top: 4, bottom: 4 },
        { z: mouth - 0.008, x: 0.505, w: 0.224, lo: 0.415, hi: 0.622, top: 3.8, bottom: 3.6 },
        { z: mouth - 0.16, x: 0.5, w: 0.246, lo: 0.29, hi: 0.636, top: 3.4, bottom: 2.6, foot: 0.84, mid: 0.6 },
        { z: mouth - 0.45, x: 0.49, w: 0.262, lo: 0.14, hi: 0.625, top: 3, bottom: 2.4, foot: 0.72, mid: 0.62 },
        { z: mouth - 0.85, x: 0.455, w: 0.275, lo: 0.08, hi: 0.565, top: 2.6, bottom: 2.6, foot: 0.8, mid: 0.55 },
        { z: mouth - 1.25, x: 0.4, w: 0.27, lo: 0.07, hi: 0.45, top: 2.4, bottom: 3, foot: 0.92, mid: 0.45 },
        { z: mouth - 1.6, x: 0.335, w: 0.23, lo: 0.065, hi: 0.32, top: 2.3, bottom: 3 },
        { z: mouth - 1.9, x: 0.28, w: 0.17, lo: 0.065, hi: 0.215, top: 2.2, bottom: 3 },
        { z: mouth - 2.12, x: 0.24, w: 0.11, lo: 0.06, hi: 0.13, top: 2.2, bottom: 3 },
      ]
    : [
        { z: mouth - 0.34, x: 0.42, w: 0.1, lo: 0.49, hi: 0.575, top: 3, bottom: 3 },
        { z: mouth - 0.06, x: 0.475, w: 0.176, lo: 0.468, hi: 0.603, top: 4, bottom: 4 },
        { z: mouth - 0.046, x: 0.475, w: 0.185, lo: 0.459, hi: 0.612, top: 4, bottom: 4 },
        { z: mouth - 0.068, x: 0.475, w: 0.194, lo: 0.442, hi: 0.625, top: 3.6, bottom: 3.4 },
        { z: mouth - 0.24, x: 0.465, w: 0.212, lo: 0.32, hi: 0.638, top: 3.2, bottom: 2.4, foot: 0.72, mid: 0.68 },
        { z: mouth - 0.52, x: 0.445, w: 0.225, lo: 0.15, hi: 0.622, top: 2.8, bottom: 2.1, foot: 0.52, mid: 0.7 },
        { z: mouth - 0.9, x: 0.395, w: 0.222, lo: 0.08, hi: 0.552, top: 2.5, bottom: 2.2, foot: 0.6, mid: 0.64 },
        { z: mouth - 1.25, x: 0.33, w: 0.2, lo: 0.07, hi: 0.45, top: 2.3, bottom: 2.6, foot: 0.8, mid: 0.52 },
        { z: mouth - 1.55, x: 0.27, w: 0.16, lo: 0.065, hi: 0.34, top: 2.2, bottom: 3 },
        { z: mouth - 1.85, x: 0.22, w: 0.11, lo: 0.065, hi: 0.23, top: 2.2, bottom: 3 },
      ]
  parts.pair(() => {
    parts.body(pod, pick(26, 18, 10), step, {
      zones: ['sidepod', 'sidepodRear', 'inlet'],
      mark: 'pod',
      edges: (_, y, z, row) => [mouth - 0.92 - z + (y - 0.32) * 1.1, (1.5 - row) * 0.03],
    })
    if (!far) {
      // The top of the pod reaches forward over the intake like a shelf.
      const { x: cx = 0, w, hi } = pod[2]
      parts.sheet(pick(12, 4, 1), pick(6, 2, 1), 0.024, (u, v) => {
        const side = Math.abs(u * 2 - 1)
        return [cx + (u * 2 - 1) * w * lerp(0.985, 0.88, v), hi - 0.012 - 0.022 * v * v - 0.03 * side ** 5, pod[2].z - 0.05 + v * 0.2 * (1 - 0.4 * side ** 3)]
      }, { zones: ['sidepod'], mark: 'pod' })
    }
    // Mirror on two thin stalks, level with the front of the halo.
    const glass = front - 1.21
    parts.body([
      { z: glass + 0.1, x: 0.565, w: 0.012, lo: 0.735, hi: 0.75, top: 2, bottom: 2 },
      { z: glass + 0.09, x: 0.565, w: 0.05, lo: 0.717, hi: 0.768, top: 2.2, bottom: 2.2 },
      { z: glass + 0.06, x: 0.565, w: 0.085, lo: 0.7, hi: 0.782, top: 2.6 },
      { z: glass, x: 0.565, w: 0.104, lo: 0.69, hi: 0.79, top: 4, bottom: 4 },
      // The rim turns in round the glass.
      ...(near ? [{ z: glass - 0.006, x: 0.565, w: 0.1, lo: 0.694, hi: 0.786, top: 4, bottom: 4 }, { z: glass - 0.001, x: 0.565, w: 0.094, lo: 0.7, hi: 0.78, top: 4, bottom: 4 }] : []),
    ], pick(20, 8, 5), near ? 0.03 : 1, { zones: ['chassis', 'carbon'], mark: small('mirror'), edges: (_x, _y, z) => [near ? glass + 0.012 - z : -1] })
    if (!far) {
      parts.sheet(1, 1, 0.003, (u, v) => [0.565 + lerp(-0.09, 0.09, u), lerp(0.704, 0.776, v), glass - 0.002], { zones: ['mirror'] })
      parts.arm([0.24, 0.625, glass + 0.03], [0.51, 0.722, glass + 0.045], pick(0.05, 0.035, 0.035), pick(0.014, 0.009, 0.009), carbon, thin)
      parts.arm([0.56, 0.6, mouth - 0.05], [0.565, 0.7, glass + 0.03], 0.035, 0.009, carbon, thin)
    }
    if (near) {
      // A vane that splits the air going into the sidepod.
      const [low, side] = old ? [0.522, 0.505] : [0.536, 0.475]
      parts.sheet(4, 1, 0.006, (u, v) => [side + (u - 0.5) * (old ? 0.38 : 0.33), low + 0.012 * Math.sin(u * 3), mouth - (old ? 0.03 : 0.09) - v * 0.12], carbon)
    }
  })

  // Floor: raised at the front corners, then flat, then narrowing between the rear wheels.
  const half = g.floor / 2
  const lead = front - (old ? 0.7 : 0.78)
  const tail = rear + 0.32
  const width = (z: number) => {
    const inn = smooth((lead - z) / 0.42)
    const out = smooth((z - (rear + (old ? 0.42 : 0.44))) / 0.34)
    return lerp(lerp(0.36, half, Math.sqrt(inn)), half, inn) * lerp(0.53 / half, 1, out)
  }
  const deck = (x: number, z: number) => 0.052 + 0.15 * smooth((z - (lead - 0.5)) / 0.5) * smooth((Math.abs(x) - 0.12) / 0.4)
  parts.sheet(pick(12, 10, 6), pick(24, 13, 7), 0.014, (u, v) => {
    const z = lerp(lead, tail, v ** 1.7)
    const x = (u * 2 - 1) * width(z)
    return [x, deck(x, z), z]
  }, { zones: ['carbon', 'floorEdge'], edges: (x, _, z) => [Math.min(Math.abs(x) - (width(z) - 0.022), lead - 0.4 - z, z - rear - 0.75)] })
  parts.sheet(2, pick(6, 2, 1), 0.03, (u, v) => [(u - 0.5) * 0.3, 0.028, lerp(front - 0.75, rear + 0.1, v)], carbon)
  if (!far) {
    parts.pair(() => {
      // A second blade that curls up along the outer edge.
      parts.sheet(2, pick(8, 4, 1), 0.007, (u, v) => {
        const z = lerp(lead - 0.62, rear + 0.92, v)
        return [width(z) - 0.1 + u * 0.1, 0.085 + 0.045 * u * u + 0.03 * smooth(v * 5 - 4), z]
      }, carbon)
      if (near) {
        // Small fins that turn the air outwards along the edge, and the wires that hold the floor up.
        for (const k of old ? [0, 1, 2, 3, 4] : [0, 1, 2, 3]) {
          const z = lerp(lead - 0.8, rear + 1.05, k / (old ? 4 : 3))
          parts.sheet(3, 1, 0.005, (u, v) => [width(z) - 0.075 + 0.06 * u, lerp(0.055, 0.1 + 0.035 * u, v), z - u * 0.13], carbon)
        }
        for (const z of [mouth - 0.62, rear + 0.72]) parts.tube([[width(z) - 0.05, 0.06, z], [old ? 0.6 : 0.52, 0.31, z + 0.03]], () => [0.0032, 0.0032], 5, carbon)
      }
      if (old) {
        // Fences that split the air going under the floor.
        for (const [x, turn] of [[0.27, 0.05], [0.4, 0.09], [0.52, 0.13]]) {
          parts.sheet(pick(6, 3, 1), 2, 0.008, (u, v) => [x + turn * u * u, lerp(0.035, deck(x, lead - u * 0.42), v), lerp(lead + 0.03, lead - 0.42, u)], carbon)
        }
      } else {
        // Upright boards behind the front wheels, new in 2026.
        for (const [x, z, long, tall] of [[half - 0.02, lead + 0.06, 0.52, 0.3], [half - 0.13, lead + 0.16, 0.36, 0.25]]) {
          parts.sheet(pick(8, 4, 1), pick(4, 2, 1), 0.009, (u, v) => [x - 0.09 * (1 - u) ** 2 + 0.02 * v, lerp(0.05, tall - 0.1 * u + 0.05 * Math.sin(u * 3), v), z - u * long - v * 0.05], { zones: ['carbon'], mark: x > half - 0.05 ? small('board') : 'none' })
        }
        parts.sheet(4, 2, 0.007, (u, v) => [half - 0.03 - v * 0.1, 0.22 - u * 0.04, lead - 0.02 - u * 0.36], carbon)
      }
    })
  }

  // Diffuser and its fences.
  const kick = old ? 0.31 : 0.26
  const ramp = (v: number) => 0.05 + kick * v ** 1.8
  const exit = rear - (old ? 0.36 : 0.32)
  parts.sheet(pick(10, 6, 4), pick(8, 4, 2), 0.012, (u, v) => {
    const s = u * 2 - 1
    return [s * lerp(0.53, 0.51, v), ramp(v) - 0.05 * v * s ** 6, lerp(tail + 0.02, exit, v)]
    // A worn metal lip along the trailing edge.
  }, { zones: ['carbon', 'lip'], edges: (_x, _y, z) => [exit + 0.02 - z] })
  parts.pair(() => {
    // The outer wall, then strakes that stick out behind the roof, with a worn edge that catches the light.
    for (const x of far ? [0.51] : near ? [0.515, 0.41, 0.3, 0.19, 0.08] : [0.515, 0.3, 0.12]) {
      const wall = x > 0.5
      const end = exit - (wall ? 0.02 : 0.055)
      parts.sheet(pick(8, 4, 1), 1, wall ? 0.012 : 0.009, (u, v) => [x * lerp(1, wall ? 1 : 1.04, u), lerp(Math.max(0.035, ramp(u) - (wall ? 0.21 : 0.15)), ramp(u) - (wall ? 0.045 * u : 0.004), v), lerp(tail, end, u) + 0.03 * (1 - v) * u], { zones: ['carbon', 'lip'], edges: (_x, _y, z) => [far ? -1 : end + 0.02 - z] })
    }
    if (near) {
      // A lip across the top of the exit, held off the roof.
      parts.sheet(8, 1, 0.007, (u, v) => [0.09 + 0.41 * u, ramp(1) + 0.03 + 0.022 * v - 0.045 * u ** 6, exit - 0.004 - 0.028 * v], { zones: ['carbon', 'lip'], edges: (_x, y) => [y - ramp(1) - 0.044] })
    }
  })

  // Front wing.
  const span = g.frontWing / 2
  const nose = front + (old ? 1.08 : 1.1)
  const across = spread(-1, 1, pick(17, 11, 7))
  const elements = old
    ? [[0, 0, 0.215, 0.05], [0.158, 0.036, 0.145, 0.26], [0.262, 0.079, 0.13, 0.46], [0.348, 0.134, 0.115, 0.66]]
    : [[0, 0, 0.255, 0.05], [0.198, 0.044, 0.185, 0.3], [0.334, 0.102, 0.165, 0.5]]
  elements.forEach(([back, lift, chord, pitch], e) => {
    if (far && e % 2) return
    const sweepBack = (out: number) => (old ? 0.24 : 0.19) * out ** 1.9
    const deep = (out: number) => chord * lerp(1.12, 0.84, out) * (far ? 1.6 : 1)
    parts.wing(across.map((u) => {
      const out = Math.abs(u)
      const middle = 1 - smooth((out - 0.1) / 0.3)
      return {
        x: u * (span - 0.026 - (old ? 0.16 * lift : 0)), z: nose - back - sweepBack(out),
        y: 0.082 + lift * (1 - 0.18 * out) + middle * 0.05 + 0.012 * out + (old ? 0.022 * e * out ** 3 : 0),
        chord: deep(out), pitch: pitch * lerp(1, 0.82, out),
      }
    }), pick(5, 3, 2), {
      zones: ['frontWing', 'frontWingEnds', 'seam'], mark: e === 1 ? small('frontWing') : 'none',
      edges: (x, _, z) => {
        const out = Math.min(1, Math.abs(x) / (span - 0.026))
        return [Math.abs(x) - span * 0.7 + (z - nose + 0.3) * 0.35, far ? -1 : nose - back - sweepBack(out) - z - deep(out) * Math.cos(pitch * lerp(1, 0.82, out)) + 0.0055]
      },
    })
  })
  parts.pair(() => {
    const [a, b] = [nose - (old ? 0.2 : 0.17), nose - (old ? 0.66 : 0.63)]
    parts.sheet(pick(6, 3, 1), pick(4, 2, 1), 0.01, (u, v) => [
      span - 0.014 - (old ? 0.03 * v * (1 - u) + 0.02 * v * v : 0.012 * v), lerp(0.045, lerp(0.15, old ? 0.315 : 0.29, smooth(u * 1.5)), v), lerp(a, b, u) - v * 0.04,
    ], { zones: ['frontWingEnds'], mark: small('frontEnd') })
    if (!far) {
      // A foot along the bottom of the endplate, and a small vane on its side.
      parts.sheet(pick(8, 4, 1), 2, 0.008, (u, v) => [span - 0.012 - v * (old ? 0.05 : 0.12), 0.047 + 0.02 * Math.sin(v * Math.PI) * u, lerp(a - 0.02, b, u)], carbon)
      // A small wing on the outside of the endplate.
      parts.sheet(pick(6, 3, 1), 1, 0.007, (u, v) => [span - 0.012 - (old ? 0.02 : 0) + v * (old ? 0.012 : 0.004) - v * 0.07 * (old ? 0 : 1) * u, 0.078 + 0.028 * u * u, lerp(a - 0.06, b + 0.05, u) - v * 0.02], { zones: ['frontWingEnds'] })
      if (near) {
        for (const x of [0.2, 0.72]) parts.sheet(4, 1, 0.005, (u, v) => [span * (x + 0.02), 0.115 + u * 0.09 + v * 0.045, nose - 0.17 - u * 0.24], carbon)
        // What moves the flaps: a rod in a slim housing on each side of the nose.
        const lie = old ? 0.36 : 0.4
        parts.tube(curve([[0.15, 0.2, nose - lie + 0.12], [0.152, 0.225, nose - lie], [0.15, 0.255, nose - lie - 0.1]], 5), (t) => [0.013 * Math.sin(0.4 + t * 2.3), 0.016 * Math.sin(0.4 + t * 2.3)], 8, carbon)
        for (const x of [0.34, 0.5, 0.86]) parts.egg([span * x, (old ? 0.165 : 0.17) - 0.02 * x, nose - (old ? 0.24 : 0.19) * x ** 1.9 - (old ? 0.3 : 0.34)], [0.006, 0.013, 0.026], 6, { zones: ['metal'] })
      }
    }
  })

  // Rear wing.
  const post = rear - 0.24
  const reach = 0.5
  if (old) {
    // The blades roll over into the sides, so there is no corner at the tip.
    for (const [back, lift, chord, pitch, bend] of [[0, 0, 0.27, 0.16, 0.11], [0.235, 0.104, 0.19, 0.84, 0.07]]) {
      const turn = spread(0, Math.PI / 2, pick(8, 4, 2)).slice(1)
      const flat = spread(bend - reach, reach - bend, pick(7, 5, 3))
      const y = 0.762 + lift
      parts.wing([
        ...[...turn].reverse().map((a) => ({ x: -(reach - bend) - bend * Math.sin(a), y: y - bend * (1 - Math.cos(a)), z: post - back, chord, pitch: pitch * Math.cos(a), roll: a })),
        ...flat.map((x) => ({ x, y: y - 0.022 * (1 - (x / reach) ** 2), z: post - back, chord, pitch })),
        ...turn.map((a) => ({ x: reach - bend + bend * Math.sin(a), y: y - bend * (1 - Math.cos(a)), z: post - back, chord, pitch: pitch * Math.cos(a), roll: -a })),
      ], pick(6, 4, 2), { zones: ['rearWing', 'rearWingEnds', 'seam'], mark: lift ? 'rearWing' : 'none', edges: (x, _, z) => [Math.abs(x) - 0.445, lift || far ? -1 : post - 0.247 - z] }, 0.1, 0.08)
    }
    parts.pair(() => parts.sheet(pick(10, 4, 1), pick(8, 4, 1), 0.012, (u, v) => {
      const y = lerp(0.3, 0.8, v)
      return [reach - 0.05 * (1 - v) ** 2, y - 0.03 * u * (1 - v), lerp(post + 0.03 - 0.1 * (1 - v), post - lerp(0.2, 0.38, smooth(v * 3.2 - 1.1)), u)]
    }, { zones: ['rearWingEnds'], mark: small('rearEnd') }))
    // The beam wing, two small blades above the gearbox.
    for (const [back, lift, pitch] of [[0, 0, 0.35], [0.1, 0.075, 0.72]]) {
      const end = post - 0.05 - back - 0.15 * Math.cos(pitch)
      parts.wing([-1, -0.5, 0, 0.5, 1].map((u) => ({ x: u * 0.468, y: 0.375 + lift - 0.02 * (1 - u * u), z: post - 0.05 - back, chord: 0.15, pitch })), pick(6, 3, 2), { zones: ['carbon', 'lip'], edges: (_x, _y, z) => [far ? -1 : end + 0.009 - z] })
    }
  } else {
    // Three straight blades between square endplates.
    for (const [back, lift, chord, pitch] of [[0, 0, 0.215, 0.1], [0.185, 0.042, 0.155, 0.4], [0.33, 0.112, 0.17, 0.86]]) {
      parts.wing([-1, -0.6, -0.2, 0.2, 0.6, 1].map((u) => ({ x: u * (reach - 0.004), y: 0.742 + lift - 0.015 * (1 - u * u), z: post - back, chord, pitch })), pick(8, 4, 2), { zones: ['rearWing', 'rearWingEnds', 'seam'], mark: back > 0.3 ? 'rearWing' : 'none', edges: (x, _, z) => [Math.abs(x) - 0.462, back > 0.3 || far ? -1 : post - back - chord * Math.cos(pitch) + 0.012 - z] }, 0.1, 0.08)
    }
    parts.pair(() => {
      parts.sheet(pick(8, 4, 1), pick(8, 4, 1), 0.012, (u, v) => {
        const y = lerp(0.42, 0.9, v)
        return [reach, y + 0.05 * u * (1 - v), lerp(post + 0.05 - 0.05 * (1 - v), post - lerp(0.33, 0.47, smooth(v * 6 - 0.9)), u)]
      }, { zones: ['rearWingEnds'], mark: small('rearEnd') })
      parts.sheet(1, 1, 0.022, (u, v) => [reach - 0.003, lerp(0.56, 0.84, v), post - 0.468 - u * 0.012], { zones: ['light'], mark: 'lamp' })
    })
  }
  // Swan-neck mounts over the front of the wing, and the flap actuator between them.
  parts.pair(() => parts.sheet(pick(10, 4, 1), 1, 0.011, (u, v) => {
    const [y, z] = [lerp(0.42, 0.825, Math.sin(u * 1.45)), post + 0.09 - 0.05 * Math.sin(u * 3.1) - 0.15 * smooth((u - 0.55) / 0.45)]
    return [0.075, y - v * 0.02 * u, z - v * lerp(0.12, 0.075, u)]
  }, carbon))
  if (!far) parts.egg([0, 0.835, post - 0.2], [0.024, 0.03, 0.12], pick(12, 8, 4), carbon)
  if (near) {
    // The rod that opens the flap, and the hinges it turns on.
    parts.tube([[0, 0.845, post - 0.24], [0, old ? 0.895 : 0.875, post - (old ? 0.31 : 0.36)]], () => [0.006, 0.006], 6, { zones: ['metal'] })
    parts.pair(() => {
      for (const x of old ? [0.462] : [0.2, 0.476]) parts.egg([x, old ? 0.862 : 0.86, post - (old ? 0.24 : 0.335)], [0.007, 0.016, 0.034], 8, { zones: ['metal'] })
    })
  }

  // Crash structure, rain light and exhaust.
  parts.body([
    { z: rear + 0.12, w: 0.13, lo: 0.17, hi: 0.4, top: 3.4, bottom: 3 }, { z: rear - 0.14, w: 0.112, lo: 0.2, hi: 0.405, top: 3.6, bottom: 3 },
    { z: rear - 0.4, w: 0.078, lo: 0.255, hi: 0.395, top: 4, bottom: 4 }, { z: rear - 0.62, w: 0.06, lo: 0.272, hi: 0.392, top: 5, bottom: 5 },
  ], pick(16, 10, 6), pick(0.12, 0.3, 1), carbon)
  if (near) {
    // Where the crash structure bolts onto the gearbox, and the loop a recovery truck hooks onto.
    parts.tube([[0, 0.303, rear - 0.128], [0, 0.303, rear - 0.15]], () => [0.121, 0.111], 16, { zones: ['metal'] })
    parts.pair(() => parts.egg([0.093, 0.3, rear - 0.16], [0.012, 0.012, 0.018], 6, { zones: ['metal'] }))
    parts.tube(Array.from({ length: 11 }, (_, i): V3 => [0.026 * Math.cos(Math.PI * (1 + i / 10)), 0.262 + 0.036 * Math.sin(Math.PI * (1 + i / 10)), rear - 0.6]), () => [0.006, 0.006], 6, { zones: ['hook'] }, [0, 0, 1])
  }
  // The rain light: rows of small lamps in a dark frame.
  parts.sheet(1, 1, 0.012, (u, v) => [lerp(-0.056, 0.056, u), lerp(0.269, 0.4, v), rear - 0.624], carbon)
  parts.sheet(1, 1, 0.012, (u, v) => [lerp(-0.0454, 0.0454, u), lerp(0.28, 0.3935, v), rear - 0.628], { zones: ['light'], mark: 'lamp' })
  if (!far) {
    parts.tube([[0, 0.45, rear - 0.28], [0, 0.462, rear - 0.44], [0, 0.468, rear - 0.52]], () => [0.054, 0.054], pick(18, 10, 6), { zones: ['metal'] })
    // Two small pipes from the wastegate beside the big one.
    if (near) parts.pair(() => {
      parts.tube([[0.074, 0.43, rear - 0.3], [0.072, 0.442, rear - 0.49]], () => [0.017, 0.017], 8, { zones: ['metal'] })
      parts.tube([[0.072, 0.442, rear - 0.488], [0.072, 0.442, rear - 0.493]], () => [0.013, 0.013], 8, { zones: ['inlet'] })
    })
    parts.tube([[0, 0.467, rear - 0.515], [0, 0.468, rear - 0.522]], () => [0.046, 0.046], pick(18, 10, 6), { zones: ['inlet'] })
  }

  // Suspension, brake ducts and the ends of the axles.
  const { hubs } = carDimensions(generation)
  parts.pair(() => {
    for (const hub of [hubs[0], hubs[2]]) {
      const [ahead, r, z] = [hub.z > 0, hub.y, hub.z]
      const end = hub.x - hub.width * 0.42
      const root = ahead ? 0.15 : 0.12
      if (!far) {
        const [high, low] = ahead ? [0.17, -0.14] : [0.15, -0.13]
        for (const [from, to, chord] of [
          [[root - 0.02, r + high - (ahead ? 0.1 : 0.02), z + 0.2], [end, r + high - 0.03, z + 0.03], 0.055], [[root, r + high - (ahead ? 0.05 : 0.02), z - 0.32], [end, r + high - 0.03, z - 0.03], 0.055],
          [[root, r + low + 0.06, z + 0.24], [end, r + low, z + 0.03], 0.06], [[root + 0.02, r + low + 0.04, z - 0.3], [end, r + low, z - 0.03], 0.06],
          [[root - 0.02, r + 0.02, z + (ahead ? 0.13 : -0.2)], [end, r + 0.03, z + (ahead ? 0.11 : -0.12)], 0.04],
          [[root - 0.02, r + (ahead ? 0.13 : 0.12), z - 0.06], [end - 0.04, r + low + 0.03, z], 0.04],
        ] as [V3, V3, number][]) parts.arm(from, to, chord * 1.15, 0.021, carbon, thin)
        if (!ahead) {
          parts.tube([[0.1, r - 0.01, z], [end, r, z]], () => [0.024, 0.024], thin, { zones: ['metal'] })
          // The stack of small winglets on the inside of each rear wheel.
          for (const up of near ? [-0.2, -0.12, -0.04, 0.04, 0.12, 0.2] : [-0.16, -0.06, 0.05, 0.16]) {
            const wide = 0.135 - Math.abs(up) * 0.18
            parts.sheet(pick(3, 1, 1), pick(3, 1, 1), 0.006, (u, v) => [end - 0.015 - u * wide, r + up + 0.06 * v * v + 0.015 * u, z - 0.13 - v * 0.14], { zones: ['carbon', 'lip'], edges: (_x, _y, zz) => [z - 0.261 - zz] })
          }
          // The plate that carries them, and the drum round the brake disc.
          if (near) {
            parts.sheet(2, 5, 0.007, (u, v) => [end - 0.01, r + lerp(-0.22, 0.26, v), z - 0.1 - u * 0.15 * Math.sin(Math.PI * lerp(0.2, 0.8, v))], carbon)
            parts.tube([[end - 0.035, r, z], [end + 0.03, r, z]], () => [0.205, 0.205], 22, { zones: ['carbon', 'metal'], edges: (x) => [end - 0.03 - x] })
          }
        }
        // A duct that scoops air for the brakes.
        parts.body([
          { z: z + 0.2, x: end - 0.03, w: 0.03, lo: r - 0.1, hi: r + 0.12, top: 3 }, { z: z + 0.08, x: end - 0.02, w: 0.035, lo: r - 0.17, hi: r + 0.17, top: 2.4 },
          { z: z - 0.17, x: end - 0.005, w: 0.02, lo: r - 0.12, hi: r + 0.12, top: 2.4 },
        ], pick(12, 8, 5), pick(0.1, 0.2, 1), { zones: ['carbon', 'inlet'], edges: (_x, _y, zz) => [zz - (z + 0.198)] })
      }
      parts.tube([[end - 0.02, r, z], [hub.x + hub.width * 0.18, r, z]], () => [0.185, 0.185], pick(18, 10, 6), carbon)
      if (!far) parts.tube([[hub.x, r, z], [hub.x + hub.width * 0.34, r, z]], () => [0.034, 0.034], pick(12, 8, 5), { zones: ['metal'] })
      if (old && ahead && !far) {
        // A fin that stands up on the inside of the tyre and curls over its top.
        const inner = hub.x - hub.width * 0.5 - 0.032
        parts.sheet(pick(12, 4, 1), pick(6, 2, 2), 0.006, (u, v) => {
          const a = lerp(0.85, 2.05, u) + 0.12 * (1 - v)
          const reach = r + lerp(-0.13 + 0.1 * Math.abs(u * 2 - 1) ** 2, 0.052, Math.min(1, v * 1.35))
          return [inner + 0.105 * smooth(v * 2.2 - 1.2) - 0.012 * (1 - v), r + Math.sin(a) * reach, z + Math.cos(a) * reach]
        }, { zones: ['carbon'], mark: small('lid') })
        parts.arm([end - 0.02, r + 0.13, z], [inner - 0.005, r * 2 - 0.09, z - 0.03], 0.09, 0.012, carbon, thin)
      }
    }
  })

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(parts.position, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(parts.normal, 3))
  geometry.setAttribute('zones', new THREE.Float32BufferAttribute(parts.zones, 4))
  geometry.setAttribute('edges', new THREE.Float32BufferAttribute(parts.edges, 3))
  const shade = occlusion(parts, hubs)
  geometry.setAttribute('bake', new THREE.Float32BufferAttribute(shade.flatMap((s, i) => [s, parts.mark[i]]), 2))
  geometry.setIndex(parts.index)
  return geometry
}

/** How open each point is to the sky, from 0 to 1. Rays step through a coarse block model of the car. */
function occlusion({ position: p, normal: n, index }: Parts, hubs: Hub[]): number[] {
  const cell = 0.045
  const [nx, ny, nz] = [50, 26, 140]
  const solid = new Uint8Array(nx * ny * nz)
  const at = (x: number, y: number, z: number) => {
    const [i, j, k] = [Math.floor(x / cell + nx / 2), Math.floor(y / cell), Math.floor(z / cell + nz / 2)]
    return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? -1 : (k * ny + j) * nx + i
  }
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3]
    const long = Math.max(Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]), Math.hypot(p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]))
    const steps = Math.ceil(long / (cell * 0.7))
    for (let i = 0; i <= steps; i++) {
      for (let j = 0; j <= steps - i; j++) {
        const [u, v] = [i / (steps || 1), j / (steps || 1)]
        const cellAt = at(p[a] + (p[b] - p[a]) * u + (p[c] - p[a]) * v, p[a + 1] + (p[b + 1] - p[a + 1]) * u + (p[c + 1] - p[a + 1]) * v, p[a + 2] + (p[b + 2] - p[a + 2]) * u + (p[c + 2] - p[a + 2]) * v)
        if (cellAt >= 0) solid[cellAt] = 1
      }
    }
  }
  const inWheel = (x: number, y: number, z: number) => hubs.some((h) => Math.abs(x - h.x) < h.width / 2 && (y - h.y) ** 2 + (z - h.z) ** 2 < h.y ** 2)
  const rays = Array.from({ length: 26 }, (_, i): V3 => {
    const y = 1 - ((i + 0.5) / 26) * 2
    const a = i * 2.39996
    return [Math.sqrt(1 - y * y) * Math.cos(a), y, Math.sqrt(1 - y * y) * Math.sin(a)]
  })
  return Array.from({ length: p.length / 3 }, (_, i) => {
    const [x, y, z, ax, ay, az] = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2], n[i * 3], n[i * 3 + 1], n[i * 3 + 2]]
    let [open, total] = [0, 0]
    for (const [dx, dy, dz] of rays) {
      const facing = dx * ax + dy * ay + dz * az
      if (facing < 0.12) continue
      total += facing
      let light = 1
      for (let far = 0.075; far < 0.75; far *= 1.32) {
        const [qx, qy, qz] = [x + ax * 0.035 + dx * far, y + ay * 0.035 + dy * far, z + az * 0.035 + dz * far]
        if (qy < 0) {
          // The road blocks the sky but still throws some light back.
          light = Math.min(1, 0.45 + far * 0.5)
          break
        }
        const c = at(qx, qy, qz)
        if ((c >= 0 && solid[c]) || inWheel(qx, qy, qz)) {
          light = far * 0.7
          break
        }
      }
      open += light * facing
    }
    return total ? Math.min(1, (open / total) * 1.12) : 1
  })
}

const TYRES: Tyre[] = ['S', 'M', 'H', 'I', 'W', '?']
const COMPOUND = ['#e3202b', '#ffc91f', '#f1f1ef', '#2fa84a', '#1c6fe0', '#55585c']
/** Kinds of surface on a wheel, as the shader knows them. */
const WHEEL = { tyre: 0, rim: 1, metal: 2, dark: 3, blur: 4, cover: 5 }

/** A wheel as wide as the rear ones, spinning round X, with the side you see from outside towards +X. */
export function buildWheel(generation: Generation, level: Level = 0): THREE.BufferGeometry {
  const { tyreRadius: r, rearTyre } = GENERATIONS[generation]
  const covered = generation === 2022
  const w = rearTyre / 2
  const segments = [38, 24, 12][level]
  const position: number[] = []
  const normal: number[] = []
  const kind: number[] = []
  const index: number[] = []
  /** Turns a profile of [across, radius] points round the axle. It runs from the inside of the car outwards. */
  const lathe = (profile: [number, number][], what: number, count = segments) => {
    const from = position.length / 3
    profile.forEach(([x, y], i) => {
      const [a, b] = [profile[Math.max(i - 1, 0)], profile[Math.min(i + 1, profile.length - 1)]]
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const [ax, ar] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]
      for (let k = 0; k <= count; k++) {
        const t = (k / count) * Math.PI * 2
        position.push(x, y * Math.cos(t), y * Math.sin(t))
        normal.push(ax, ar * Math.cos(t), ar * Math.sin(t))
        kind.push(what)
      }
    })
    for (let i = 0; i + 1 < profile.length; i++) {
      for (let k = 0; k < count; k++) {
        const [a, b] = [from + i * (count + 1) + k, from + (i + 1) * (count + 1) + k]
        index.push(a, a + 1, b, a + 1, b + 1, b)
      }
    }
  }
  const wall: [number, number][] = [[0.9, 0.665], [0.965, 0.7], [1, 0.79], [0.996, 0.86], [0.968, 0.918], [0.91, 0.958], [0.81, 0.983], [0.62, 0.996], [0.3, 1]]
  const outer = (level === 2 ? [0, 2, 4, 7] : wall.map((_, i) => i)).map((i): [number, number] => [wall[i][0] * w, wall[i][1] * r])
  // The side facing the car is mostly hidden, so it gets by with fewer rings.
  const inner = [...outer].reverse().filter((_, i) => level === 2 || i % 2 === 0).reverse()
  lathe([...inner.map(([x, y]): [number, number] => [-x, y]), ...[...outer].reverse()], WHEEL.tyre)
  const edge = 0.665 * r
  lathe([[0, 0.55 * r], [-0.9 * w, 0.6 * r], [-0.9 * w, edge]], WHEEL.dark, Math.ceil(segments / 2))
  lathe([[0.93 * w, edge + 0.004], [0.955 * w, edge - 0.006], [0.9 * w, edge - 0.016]], WHEEL.metal)
  lathe([[0.9 * w, edge - 0.014], [0.93 * w, edge * 0.86], [0.9 * w, edge * 0.6], [0.83 * w, edge * 0.34], [0.8 * w, edge * 0.24]], WHEEL.cover)
  if (!covered) {
    // Since 2026 a team may show its spokes. The shader folds them away on the others, and on these it moves the cover in behind them.
    lathe([[0.9 * w, edge - 0.014], [0.32 * w, edge - 0.024]], WHEEL.dark, Math.ceil(segments / 2))
    if (level < 2) {
      const count = 10
      const steps = level ? 1 : 3
      for (let s = 0; s < count; s++) {
        const turn = (s / count) * Math.PI * 2
        const from = position.length / 3
        for (let i = 0; i <= steps; i++) {
          const t = i / steps
          const radius = lerp(0.045, edge - 0.01, t)
          const a = turn + 0.05 * Math.sin(t * Math.PI)
          const across = lerp(0.012, 0.0085, t) + 0.006 * t ** 6
          const face = w * (0.74 + 0.16 * t * t)
          for (const [side, up] of [[-1, -0.03], [-0.7, 0], [0.7, 0], [1, -0.03]]) {
            const [c, n] = [Math.cos(a), Math.sin(a)]
            position.push(face + up, radius * c - side * across * n, radius * n + side * across * c)
            const [nx, ns] = Math.abs(side) === 1 ? [0.25, side] : [1, side * 0.3]
            const l = Math.hypot(nx, ns)
            normal.push(nx / l, (-ns * n) / l, (ns * c) / l)
            kind.push(WHEEL.rim)
          }
        }
        for (let i = 0; i < steps; i++) {
          for (let k = 0; k < 3; k++) {
            const [a, b] = [from + i * 4 + k, from + (i + 1) * 4 + k]
            index.push(a, b, a + 1, a + 1, b, b + 1)
          }
        }
      }
    }
    // Spokes smear into a disc at speed.
    lathe([[0.925 * w, edge - 0.012], [0.79 * w, 0.05]], WHEEL.blur, Math.ceil(segments / 2))
  }
  // Hub and wheel nut.
  if (level < 2) lathe([[0.7 * w, 0.056], [0.76 * w, 0.05], [0.79 * w, 0.034], [0.9 * w, 0.031], [0.91 * w, 0.02], [0.88 * w, 0.001]], WHEEL.metal, level ? 8 : 18)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  geometry.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1))
  geometry.setIndex(index)
  return geometry
}

// ---------------------------------------------------------------- materials

const NOISE = /* glsl */ `
  float hash31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  float noise31(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x), mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x), mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y), f.z);
  }`

/** Sideways and forward places where a race number is drawn: the middle and half the size. */
const plates = (generation: Generation) => {
  const front = GENERATIONS[generation].wheelbase / 2
  return { nose: [0, front + 0.24, 0.115], cover: [front - 2.44, 0.835, 0.098] }
}

function paintMaterial(palette: THREE.Texture, numbers: THREE.Texture, brands: { ink: THREE.Texture; use: THREE.Texture; decals: Decal[] }, grid: [number, number], generation: Generation) {
  const material = new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.05, shadowSide: THREE.FrontSide })
  const front = GENERATIONS[generation].wheelbase / 2
  const { nose, cover } = plates(generation)
  const mouth = front - 1.4
  const f = (v: number) => v.toFixed(4)
  const vec = (v: V3) => `vec3(${v.map(f).join(', ')})`
  const wheel = steering(generation)
  material.onBeforeCompile = (shader) => {
    shader.uniforms.palette = { value: palette }
    shader.uniforms.numbers = { value: numbers }
    shader.uniforms.brandInk = { value: brands.ink }
    shader.uniforms.brandUse = { value: brands.use }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 zones; attribute vec3 edges; attribute vec2 bake; attribute vec4 car;
        flat varying vec4 vZones; flat varying vec4 vCar; varying vec4 vEdges; varying vec3 vPlace; varying vec3 vShape;
        flat varying vec3 vAxisX; flat varying vec3 vAxisZ;
        // The steering wheel turns with the gloves on it, and the sleeves follow the hands.
        vec3 steered(vec3 at) {
          if (bake.y < ${MARKS.dash - 0.5} || bake.y > ${MARKS.sleeve + 0.5}) return at;
          float turn = car.z * (bake.y > ${MARKS.sleeve - 0.5} ? smoothstep(${f(wheel.middle[2] - 0.24)}, ${f(wheel.middle[2] - 0.05)}, position.z) : 1.0);
          vec3 axis = ${vec(wheel.face)};
          return at * cos(turn) + cross(axis, at) * sin(turn) + axis * dot(axis, at) * (1.0 - cos(turn));
        }`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = steered(objectNormal);')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        if (bake.y > ${MARKS.dash - 0.5} && bake.y < ${MARKS.sleeve + 0.5}) transformed = steered(position - ${vec(wheel.middle)}) + ${vec(wheel.middle)};
        // In the car with the camera on board a finer cockpit takes the place of these.
        if (car.w < 0.0 && (abs(bake.y - ${MARKS.helmet}.0) < 0.5 || (bake.y > ${MARKS.dash - 0.5} && bake.y < ${MARKS.sleeve + 0.5}) || bake.y > ${MARKS.inside - 0.5})) transformed = vec3(0.0);
        vZones = zones; vCar = vec4(car.xy, bake.y, car.w); vEdges = vec4(edges, bake.x); vPlace = position; vShape = normal;
        vAxisX = normalize((modelViewMatrix * instanceMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
        vAxisZ = normalize((modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform highp sampler2D palette; uniform sampler2D numbers;
        flat varying vec4 vZones; flat varying vec4 vCar; varying vec4 vEdges; varying vec3 vPlace; varying vec3 vShape;
        flat varying vec3 vAxisX; flat varying vec3 vAxisZ;
        ${NOISE}
        // Roughness, metalness, clearcoat and carbon weave of each kind of surface.
        const vec4 SURFACES[11] = vec4[11](
          vec4(0.5, 0.0, 0.12, 0.0), vec4(0.6, 0.0, 1.0, 0.0), vec4(0.36, 0.55, 1.0, 0.0), vec4(0.07, 1.0, 0.0, 0.0), vec4(0.32, 0.45, 1.0, 0.0),
          vec4(0.52, 0.0, 0.14, 1.0), vec4(0.95, 0.0, 0.0, 0.0), vec4(0.36, 0.9, 0.0, 0.0), vec4(0.08, 0.4, 1.0, 0.0), vec4(0.3, 0.0, 0.6, 0.0), vec4(0.5, 0.0, 0.3, 0.0));
        struct Skin { vec3 color; vec4 feel; float pearl; float glow; };
        // The middle of the bodywork climbs along the nose and runs level from the cockpit back. Above zero is under it.
        float belowMiddle(vec3 p) { return clamp(0.2 + (${f(front + 0.95)} - p.z) * 0.16, 0.2, 0.4) - p.y; }
        // How much of the second colour shows. Fine detail settles to its average with distance.
        float patternMix(float kind, vec3 p, float blur) {
          if (kind < 0.5) return 0.0;
          if (kind < 1.5) return smoothstep(0.9, -1.3, p.z);
          if (kind < 2.5) { float n = noise31(p * 9.0) * 0.62 + noise31(p * 23.0) * 0.28 + noise31(p * 61.0) * 0.1; return mix(smoothstep(0.545 - blur * 5.0, 0.555 + blur * 5.0, n), 0.35, clamp(blur * 9.0 - 0.6, 0.0, 1.0)); }
          if (kind < 3.5) { float n = hash31(floor(vec3(abs(p.x) * 3.0, p.y * 18.0, p.z * 18.0)) + 7.0); return mix(step(0.62, n), 0.38, clamp(blur * 18.0 - 0.6, 0.0, 1.0)); }
          if (kind > 4.5) return smoothstep(-blur, blur, belowMiddle(p));
          float d = abs(fract((p.z * 0.8 + p.y) * 6.0) - 0.5) * 2.0;
          return mix(smoothstep(0.6 - blur * 8.0, 0.6 + blur * 8.0, d), 0.4, clamp(blur * 9.0 - 0.6, 0.0, 1.0));
        }
        Skin skinOf(float zone, float blur) {
          int i = int(zone + 0.5);
          if (i >= ${SINGLE.length} && vPlace.x < 0.0) i += 1;
          int row = int(vCar.x + 0.5);
          vec4 a = texelFetch(palette, ivec2(i * 2, row), 0), b = texelFetch(palette, ivec2(i * 2 + 1, row), 0);
          vec3 color = mix(a.rgb, b.rgb, patternMix(b.a, vPlace, blur));
          // Under an edge the bodywork is bare.
          if (b.a > 5.5) color = mix(color, vec3(0.0085, 0.009, 0.01), smoothstep(-blur, blur, belowMiddle(vPlace) - 0.032));
          return Skin(color, SURFACES[int(a.a + 0.5)], a.a > 3.5 && a.a < 4.5 ? 1.0 : 0.0, a.a > 8.5 && a.a < 9.5 ? 1.0 : 0.0);
        }
        Skin over(Skin a, Skin b, float t) { return Skin(mix(a.color, b.color, t), mix(a.feel, b.feel, t), mix(a.pearl, b.pearl, t), mix(a.glow, b.glow, t)); }
        float gap(float d, float blur) { return (1.0 - smoothstep(0.0022, 0.0022 + blur, abs(d))) * 0.004 / (0.004 + blur); }
        /** Heads of the screws along a joint: 'off' is the distance from their line and 'along' runs down it. */
        float screws(float off, float along, float every, float blur) {
          return (1.0 - smoothstep(0.0034, 0.0034 + blur, length(vec2(off, (fract(along / every) - 0.5) * every)))) * clamp(1.5 - blur * 260.0, 0.0, 1.0) * 0.7;
        }
        /** The gap round a hatch with round corners. */
        float hatch(vec2 at, vec2 size, float blur) {
          vec2 d = abs(at) - size + 0.02;
          return gap(length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - 0.02, blur);
        }
        float number(float which, vec2 at) {
          if (abs(at.x) > 1.0 || abs(at.y) > 1.0) return 0.0;
          vec2 cell = vec2(mod(which, ${f(grid[0])}), floor(which / ${f(grid[0])}));
          return texture2D(numbers, vec2((cell.x + at.x * 0.5 + 0.5) / ${f(grid[0])}, 1.0 - (cell.y + 0.5 - at.y * 0.5) / ${f(grid[1])})).a;
        }
        ${decalShader(brands.decals)}`)
      .replace('#include <color_fragment>', `
        float blur = max(length(fwidth(vPlace)), 1e-5);
        vec3 edge = vEdges.xyz;
        if (vCar.z > 2.5 && vCar.z < 3.5) {
          // The visor, and one of three designs in the trim colour.
          vec3 h = vPlace - ${vec(helmet(generation))};
          float design = mod(vCar.x, 5.0), low = 0.011 - abs(h.y + 0.055 + h.z * 0.15);
          float mark = design < 0.5 ? min(0.016 - abs(abs(h.x) - 0.05), h.y - 0.035)
            : design < 1.5 ? max(0.01 - abs(h.y - 0.075 - h.z * 0.2), 0.045 - length(h.xz + vec2(0.0, 0.02)))
            : design < 2.5 ? 0.017 - abs(h.x)
            : design < 3.5 ? min(0.011 - abs(fract((h.y - abs(h.x) * 0.8) * 14.0) - 0.5) * 0.05, h.y - 0.03)
            : max(0.03 - length(vec2(h.z + 0.03, h.y - 0.05)), 0.012 - abs(abs(h.x) - 0.075 - h.z * 0.25));
          edge = vec3(max(mark, low), min(0.033 - abs(h.y - 0.004 - h.z * 0.05), h.z - 0.005), -1.0);
        }
        vec3 soft = max(fwidth(edge), vec3(1e-5));
        vec3 cut = smoothstep(-soft * 0.7, soft * 0.7, edge);
        Skin skin = skinOf(vZones.x, blur);
        if (cut.x > 0.0) skin = over(skin, skinOf(vZones.y, blur), cut.x);
        if (cut.y > 0.0) skin = over(skin, skinOf(vZones.z, blur), cut.y);
        if (cut.z > 0.0) skin = over(skin, skinOf(vZones.w, blur), cut.z);
        vec3 facing = normalize(vShape);
        if (vCar.z > 1.5 && vCar.z < 4.5 && abs(vCar.z - 3.0) > 0.5) {
          // A thin echo of the second colour runs beside the line where the two meet.
          float echo = smoothstep(-soft.x, soft.x, 0.007 - abs(edge.x + 0.024)) * step(-0.5, edge.x);
          if (echo > 0.0) skin = over(skin, skinOf(vZones.y, blur), echo);
          // Low down the paint is left off to save weight.
          float low = vCar.z > 3.5 ? 0.15 + 0.05 * smoothstep(${f(mouth - 0.7)}, ${f(mouth - 0.1)}, vPlace.z) - vPlace.y : -1.0;
          if (low > -0.05) skin = over(skin, skinOf(0.0, blur), smoothstep(-blur, blur, low));
        }
        if (vCar.z > 0.5 && vCar.z < 2.5) {
          bool onNose = vCar.z < 1.5;
          vec2 plate = onNose ? vec2(vPlace.x, ${f(nose[1])} - vPlace.z) / ${f(nose[2])}
            : vec2(sign(vPlace.x) * (${f(cover[0])} - vPlace.z), vPlace.y - ${f(cover[1])}) / ${f(cover[2])};
          float ink = number(vCar.x, plate) * (onNose ? step(0.4, facing.y) : 1.0);
          // Text that would vanish into its background turns dark or light.
          vec3 inkColor = texelFetch(palette, ivec2(${zoneId('camera') * 2 + 1}, int(vCar.x + 0.5)), 0).rgb;
          if (abs(dot(inkColor - skin.color, vec3(0.3, 0.6, 0.1))) < 0.16) inkColor = dot(skin.color, vec3(0.3, 0.6, 0.1)) > 0.3 ? vec3(0.01) : vec3(0.9);
          skin.color = mix(skin.color, inkColor, ink);
          float line, wide = abs(vPlace.x);
          if (onNose) {
            // Where the nose cone comes off, its tip, a cover over the pedals and one over the wiring on each side.
            float cone = vPlace.z - ${f(front - 0.03)}, round = vPlace.y + wide;
            line = gap(cone, blur) + gap(vPlace.z - ${f(front + 0.62)}, blur) * 0.7 + screws(cone - 0.016, round, 0.065, blur) + screws(cone + 0.016, round, 0.065, blur);
            if (facing.y > 0.6) line += hatch(vec2(vPlace.x, vPlace.z - ${f(front - 0.72)}), vec2(0.13, 0.1), blur);
            else if (abs(facing.x) > 0.6) line += hatch(vec2(vPlace.z - ${f(front - 0.36)}, vPlace.y - 0.44), vec2(0.13, 0.065), blur)
              + gap(vPlace.y - 0.27 - (${f(front)} - vPlace.z) * -0.06, blur) * step(vPlace.z, ${f(front - 0.03)});
          } else {
            float split = vPlace.z - ${f(front - 2.6)} - (vPlace.y - 0.7) * 0.5, foot = vPlace.y - 0.44 - (vPlace.z + 0.6) * 0.1;
            float back_ = vPlace.z - ${f(-front + 0.5)} - (vPlace.y - 0.7) * 0.35;
            line = gap(split, blur) + gap(foot, blur) + gap(back_, blur) + screws(foot - 0.014, vPlace.z, 0.085, blur) + screws(split - 0.015, vPlace.y, 0.06, blur) + screws(back_ + 0.015, vPlace.y, 0.06, blur);
            // Gills on both sides of the spine, for the camera that follows the car.
            float along = (${f(-front + 0.98)} - vPlace.z) / 0.46, each = blur * 20.0;
            float gill = fract(along * 9.0 + wide * 5.0);
            float where = step(0.0, along) * step(along, 1.0) * smoothstep(0.012, 0.012 + blur, wide) * smoothstep(0.7, 0.72, facing.y + blur) * step(0.6, vPlace.y);
            skin.color *= 1.0 - 0.88 * where * mix(smoothstep(0.0, each, gill) * (1.0 - smoothstep(0.45, 0.45 + each, gill)), 0.45, clamp(each - 0.4, 0.0, 1.0));
          }
          skin.color *= 1.0 - 0.75 * min(line, 1.0);
        }
        if (vCar.z > 3.5 && vCar.z < 4.5) {
          // Slots in the top of the sidepod that let the hot air out.
          float along = (${f(mouth - 0.5)} - vPlace.z) / 0.4, wide = (abs(vPlace.x) - 0.5 + along * 0.05) / (0.095 - along * 0.03);
          float slot = fract(along * 8.0), each = blur * 20.0;
          float inside = step(0.0, along) * step(along, 1.0) * smoothstep(0.5, 0.6, facing.y) * (1.0 - smoothstep(1.0 - blur * 12.0, 1.0 + blur * 12.0, abs(wide)));
          skin.color *= 1.0 - 0.9 * inside * mix(smoothstep(0.0, each, slot) * (1.0 - smoothstep(0.42, 0.42 + each, slot)), 0.42, clamp(each - 0.4, 0.0, 1.0));
          // Joints between the panels, with a row of fasteners along the front one.
          float joint = vPlace.z - ${f(mouth - 0.1)}, tail = vPlace.z - ${f(mouth - 0.98)} - (vPlace.y - 0.3) * 0.25;
          vec2 bolt = vec2(joint + 0.014, (fract((vPlace.y + abs(vPlace.x)) / 0.07) - 0.5) * 0.07);
          float bolts = (1.0 - smoothstep(0.0035, 0.0035 + blur, length(bolt))) * clamp(1.5 - blur * 300.0, 0.0, 1.0);
          skin.color *= 1.0 - 0.7 * min(gap(joint, blur) + gap(tail, blur) + bolts * 0.7, 1.0);
        }
        if (vCar.z > 14.5 && vCar.z < 15.5 && dot(facing, ${vec(wheel.face)}) > 0.5) {
          // The face of the steering wheel. Right is where the driver has it.
          vec3 from = vPlace - ${vec(wheel.middle)};
          vec2 at = vec2(-from.x, dot(from, ${vec(wheel.up)}));
          skin = Skin(vec3(0.009), vec4(0.85, 0.0, 0.05, 0.0), 0.0, 0.0);
          // The screen: the gear in the middle, a bar for the battery and a few figures too small to read.
          vec2 in_ = at - vec2(0.0, 0.017);
          if (max(abs(in_.x) - 0.043, abs(in_.y) - 0.026) < 0.0) {
            vec3 lit = vec3(0.004, 0.008, 0.016);
            vec2 row = vec2((abs(in_.x) - 0.018) / 0.021, fract((in_.y + 0.026) / 0.0104));
            float line = floor((in_.y + 0.026) / 0.0104);
            vec3 hue = in_.x > 0.0 ? (line < 1.0 ? vec3(0.9, 0.12, 0.5) : vec3(0.1, 0.75, 0.3)) : (line > 3.0 ? vec3(0.9, 0.7, 0.05) : vec3(0.1, 0.5, 0.9));
            if (row.x > 0.0 && row.x < 0.4 + 0.5 * hash31(vec3(line, sign(in_.x), 2.0)) && line < 5.0) lit = mix(lit, hue, step(0.25, row.y) * step(row.y, 0.75) * 0.6);
            lit = mix(lit, vec3(1.0), number(vCar.w, in_ / 0.027));
            skin = Skin(lit, vec4(0.3, 0.0, 0.6, 0.0), 0.0, 1.0);
          }
          // Lamps along the top that say when to change up.
          float lamp = at.x / 0.0078 + 5.5, bulb = floor(lamp + 0.5);
          if (bulb > -0.5 && bulb < 11.5) {
            float on = 1.0 - smoothstep(0.0024, 0.0024 + blur, length(vec2((lamp - bulb) * 0.0078, at.y - 0.05)));
            vec3 hue = bulb < 4.0 ? vec3(0.05, 0.9, 0.15) : bulb < 8.0 ? vec3(1.0, 0.05, 0.03) : vec3(0.08, 0.14, 0.5);
            skin = over(skin, Skin(hue, vec4(0.4, 0.0, 0.3, 0.0), 0.0, 1.0), on);
          }
          // Buttons with a dark ring round them, and three dials with a white mark.
          const vec4 KEYS[8] = vec4[8](vec4(0.058, 0.046, 0.0062, 0.0), vec4(0.078, 0.034, 0.0055, 1.0), vec4(0.056, 0.024, 0.0055, 2.0), vec4(0.074, 0.011, 0.0062, 3.0),
            vec4(0.056, 0.0, 0.0055, 4.0), vec4(0.072, -0.016, 0.0055, 5.0), vec4(0.022, -0.024, 0.0045, 6.0), vec4(0.0, -0.022, 0.0045, 7.0));
          const vec3 HUES[7] = vec3[7](vec3(0.03, 0.42, 0.12), vec3(0.75, 0.75, 0.75), vec3(0.72, 0.03, 0.03), vec3(0.85, 0.55, 0.02), vec3(0.03, 0.2, 0.75), vec3(0.75, 0.75, 0.75), vec3(0.62, 0.05, 0.4));
          for (int i = 0; i < 8; i++) {
            float off = length(vec2(abs(at.x), at.y) - KEYS[i].xy), size = KEYS[i].z;
            skin = over(skin, Skin(vec3(0.05), vec4(0.4, 0.5, 0.0, 0.0), 0.0, 0.0), 1.0 - smoothstep(size + 0.002, size + 0.002 + blur, off));
            skin = over(skin, Skin(HUES[int(mod(KEYS[i].w + (at.x < 0.0 && KEYS[i].x > 0.0 ? 2.0 : 0.0), 7.0))], vec4(0.45, 0.0, 0.2, 0.0), 0.0, 0.0), 1.0 - smoothstep(size, size + blur, off));
          }
          for (int i = -1; i <= 1; i++) {
            vec2 dial = at - vec2(float(i) * 0.042, i == 0 ? -0.047 : -0.042);
            float off = length(dial), tick = step(0.72, fract(atan(dial.y, dial.x) * 1.9099)) * step(0.0128, off);
            vec3 hue = i == 0 ? vec3(0.72, 0.03, 0.03) : vec3(0.85, 0.55, 0.02);
            float mark = step(abs(dial.x * 0.8 + dial.y * 0.6), 0.0013) * step(0.0, dial.x * -0.6 + dial.y * 0.8);
            skin = over(skin, Skin(off > 0.0105 ? mix(vec3(0.02), vec3(0.7), tick) : mix(hue * 0.45, vec3(0.9), mark), vec4(0.5, 0.0, 0.1, 0.0), 0.0, 0.0), 1.0 - smoothstep(0.0155, 0.0155 + blur, off));
          }
        } else if (vCar.z > 12.5 && vCar.z < 13.5) {
          // Rows of square lamps with dark gaps. They are large enough to tell apart from the camera behind the car.
          vec2 lamp = vec2(abs(vPlace.x) > 0.3 ? (abs(vPlace.x) - 0.497) / 0.0227 : fract(vPlace.x / 0.0227) - 0.5, fract((vPlace.y - 0.28) / 0.0227) - 0.5);
          float rim = max(abs(lamp.x), abs(lamp.y)), feather = blur * 22.0;
          float lit = mix(1.0 - smoothstep(0.34 - feather, 0.34 + feather, rim), 0.46, clamp(blur * 50.0 - 0.8, 0.0, 1.0));
          skin.color *= mix(0.12, 1.0, lit); skin.glow *= mix(0.02, 1.7, lit);
        }
        if (abs(vZones.x - ${f(zoneId('mirror'))}) < 0.5) {
          // What is behind: sky, a dark line of trees, the road, and close to the car its own flank and rear tyre.
          vec2 at = vec2((abs(vPlace.x) - 0.565) / 0.09, (vPlace.y - 0.74) / 0.036);
          vec3 sky = skin.color, road = texelFetch(palette, ivec2(${zoneId('mirror') * 2 + 1}, int(vCar.x + 0.5)), 0).rgb;
          float line = at.y - 0.12;
          skin.color = mix(mix(road * 0.6, road * 1.5, smoothstep(-1.1, 0.0, line)), mix(sky * 1.15, sky * 0.7, smoothstep(0.0, 1.0, line)), smoothstep(-0.03, 0.03, line));
          skin.color = mix(skin.color, road * 0.35, smoothstep(0.2 + 0.1 * sin(at.x * 9.0), 0.0, line) * step(0.0, line));
          float flank = -0.25 - at.x + (at.y + 1.0) * -0.24, tyre = 0.3 - length((at - vec2(0.0, -0.45)) * vec2(1.3, 0.8));
          skin = over(skin, Skin(vec3(0.012), vec4(0.7, 0.0, 0.0, 0.0), 0.0, 0.0), smoothstep(-0.03, 0.03, tyre));
          Skin pod = skinOf(${f(zoneId('sidepod'))}, blur);
          pod.color *= 0.45;
          skin = over(skin, pod, smoothstep(-0.03, 0.03, flank) * smoothstep(0.35, 0.25, at.y));
        }
        decals(vCar.z);
        if (decalShow > 0.0) {
          // Where a word runs onto another colour it turns light or dark, so it can always be read.
          float under = dot(skin.color, vec3(0.2126, 0.7152, 0.0722)), over_ = dot(decalInk, vec3(0.2126, 0.7152, 0.0722));
          if (decalKeep < 0.5 && (max(under, over_) + 0.05) / (min(under, over_) + 0.05) < 1.7) decalInk = under > 0.2 ? vec3(0.012) : vec3(0.88);
          skin.color = mix(skin.color, decalInk, decalShow);
          skin.feel = mix(skin.feel, vec4(0.5, 0.0, max(skin.feel.z, 0.4), 0.0), decalShow);
          skin.pearl *= 1.0 - decalShow;
        }
        // Rubber and dust from the road settle low down and behind the front wheels.
        float grime = noise31(vPlace * vec3(9.0, 14.0, 3.5)) * 0.6 + noise31(vPlace * 31.0) * 0.4;
        grime *= (1.0 - smoothstep(0.06, 0.42, vPlace.y)) * 0.5 + 0.05;
        skin.color = mix(skin.color, vec3(0.045, 0.042, 0.038), grime * (1.0 - skin.glow));
        skin.feel.x = mix(skin.feel.x, 0.85, grime); skin.feel.z *= 1.0 - grime * 0.8;
        // Two by two twill: bundles of fibre that pass over and under each other.
        vec3 lean = vec3(0.0);
        if (skin.feel.w > 0.01) {
          vec3 a = abs(facing);
          vec2 at = (a.y > a.x && a.y > a.z ? vPlace.xz : a.x > a.z ? vPlace.zy : vPlace.xy) / 0.0042;
          float show = (1.0 - smoothstep(0.2, 0.75, length(fwidth(at)))) * skin.feel.w;
          vec2 cell = floor(at), in1 = fract(at) - 0.5;
          float warp = step(1.5, mod(cell.x + cell.y, 4.0));
          float tilt = (warp > 0.5 ? in1.x : in1.y) * 0.55 * show;
          lean = a.y > a.x && a.y > a.z ? (warp > 0.5 ? vec3(tilt, 0, 0) : vec3(0, 0, tilt)) : a.x > a.z ? (warp > 0.5 ? vec3(0, 0, tilt) : vec3(0, tilt, 0)) : (warp > 0.5 ? vec3(tilt, 0, 0) : vec3(0, tilt, 0));
          skin.color *= mix(1.0, mix(0.72, 1.45, warp), show);
          // The sheets it is laid up from never match exactly.
          vec3 ply = floor(vPlace * vec3(5.0, 6.0, 3.6) + vec3(0.0, 0.0, vPlace.x * 1.5) + 20.0);
          skin.color *= 1.0 + 0.3 * (hash31(ply) - 0.4) * skin.feel.w; skin.feel.x += (hash31(ply + 5.0) - 0.5) * 0.16 * skin.feel.w;
        }
        if (skin.pearl > 0.0) {
          float turn = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
          vec3 sheen = 0.5 + 0.5 * cos(6.2832 * (turn * 1.3 + vPlace.z * 0.18 + vec3(0.0, 0.33, 0.67)));
          skin.color = mix(skin.color, skin.color * 0.35 + sheen * 0.65, skin.pearl * 0.26);
        }
        diffuseColor.rgb = skin.color;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = skin.feel.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = skin.feel.y;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + vAxisX * lean.x + cross(vAxisZ, vAxisX) * lean.y + vAxisZ * lean.z);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += (vCar.z > 14.5 ? skin.color * 0.85 : vec3(1.0, 0.02, 0.02) * (0.12 + vCar.y * 3.5)) * skin.glow;`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        material.clearcoat = skin.feel.z; material.clearcoatRoughness = skin.feel.z < 0.5 ? 0.35 : 0.06; material.specularF90 *= 1.0 - 0.7 * skin.feel.w; material.specularColor *= 1.0 - 0.6 * skin.feel.w; material.specularColorBlended *= 1.0 - 0.6 * skin.feel.w;
        // Plain paint, glossy or matt, keeps a tight highlight, but the broad sheen of the sky is held back so that red stays red.
        float lacquer = (1.0 - skin.feel.y) * (1.0 - skin.feel.w);
        // The halo is all curves, where the sheen shows its shape.
        if (abs(vCar.z - ${MARKS.halo}.0) < 0.5) lacquer *= 0.55;
        material.clearcoatF90 = 1.0 - 0.85 * lacquer; material.clearcoatRoughness *= 1.0 - 0.3 * lacquer;
        material.specularF90 *= 1.0 - 0.9 * lacquer; material.specularColor *= 1.0 - 0.6 * lacquer; material.specularColorBlended *= 1.0 - 0.6 * lacquer;`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        float open = vEdges.w, shine = smoothstep(0.05, 0.75, open), seat = smoothstep(0.08, 0.6, open);
        // Deep gaps, such as the one between the sidepod and the floor, go nearly black and tie the parts together.
        open *= mix(0.35, 1.0, seat);
        // The back of the rear wing always faces away from the sky. Light from the road and the car behind it lifts it, so the name can be read.
        if (vCar.z > 6.5 && vCar.z < 7.5 && facing.y < 0.0) open = 2.4;
        // A mirror shows the bright sky behind, not the shade it sits in.
        if (abs(vZones.x - ${f(zoneId('mirror'))}) < 0.5) open = 2.0;
        reflectedLight.indirectDiffuse *= open; reflectedLight.indirectSpecular *= shine; clearcoatSpecularIndirect *= shine;
        reflectedLight.directDiffuse *= mix(0.4, 1.0, shine); reflectedLight.directSpecular *= mix(0.3, 1.0, seat);
        // A floodlight mirrored in the lacquer is many times brighter than white, and at night it would glow like a lamp.
        clearcoatSpecularDirect = min(clearcoatSpecularDirect, vec3(1.6)); reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(1.6));`)
  }
  // Sizes are written into the shader, so the two generations cannot share one.
  material.customProgramCacheKey = () => `paint-${generation}`
  return material
}

/** Uses instance data in the fleet. A loose wheel takes the same values from uniforms. */
function wheelMaterial(generation: Generation, loose?: { tyre: Tyre; rim: string; style: WheelStyle }) {
  const { tyreRadius: r, rearTyre } = GENERATIONS[generation]
  // Shadows come from the lit side. From the far side, a tyre's shadow would come loose from the tyre.
  const material = new THREE.MeshStandardMaterial({ shadowSide: THREE.FrontSide })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.compounds = { value: COMPOUND.map((c) => new THREE.Color(c)) }
    shader.uniforms.uWheel = { value: new THREE.Vector2(TYRES.indexOf(loose?.tyre ?? '?'), 0) }
    shader.uniforms.uRim = { value: new THREE.Color(loose?.rim ?? DISC) }
    shader.uniforms.uStyle = { value: styleCode(loose?.style) }
    shader.uniforms.tyreInk = { value: (tyreInk ??= tyreTexture()) }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float kind; varying vec3 vPlace; flat varying float vKind; flat varying vec2 vWheel; flat varying vec3 vRim; flat varying float vStyle;
        #ifdef USE_INSTANCING
          attribute vec2 wheel; attribute vec3 rim; attribute float style;
        #else
          uniform vec2 uWheel; uniform vec3 uRim; uniform float uStyle;
        #endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vPlace = position; vKind = kind;
        #ifdef USE_INSTANCING
          vWheel = wheel; vRim = rim; vStyle = style;
        #else
          vWheel = uWheel; vRim = uRim; vStyle = uStyle;
        #endif
        bool bare = vStyle > 0.5 && vStyle < 1.5;
        if (bare && kind > ${WHEEL.cover - 0.5}) transformed.x -= ${(rearTyre * 0.26).toFixed(4)};
        if (!bare && (abs(kind - ${WHEEL.rim}.0) < 0.5 || abs(kind - ${WHEEL.blur}.0) < 0.5)) transformed = vec3(0.0);`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 compounds[6]; uniform sampler2D tyreInk;
        varying vec3 vPlace; flat varying float vKind; flat varying vec2 vWheel; flat varying vec3 vRim; flat varying float vStyle;
        ${NOISE}
        float band(float v, float from, float to, float soft) { return smoothstep(from - soft, from + soft, v) * (1.0 - smoothstep(to - soft, to + soft, v)); }`)
      .replace('#include <color_fragment>', `
        float kind = floor(vKind + 0.5), smear = vWheel.y, open = 1.0;
        float far = length(vPlace.yz), turn = atan(vPlace.z, vPlace.y) / 6.28318530718 + 0.5;
        float soft = max(fwidth(far), 1e-4) * 0.7, wide = max(length(fwidth(vPlace)), 1e-4);
        float across = vPlace.x / ${(rearTyre / 2).toFixed(4)};
        vec3 paint; float rough = 0.5, metal = 0.0;
        if (kind < 0.5) {
          // Tread in the middle, a smoother shoulder, then the sidewall.
          float tread = smoothstep(0.95, 0.972, far / ${r.toFixed(4)});
          // The middle is polished by the road and the shoulders are scrubbed grey, with a crisp line where the wear stops.
          float off = abs(across), worn = smoothstep(0.3, 0.52, off) * (1.0 - smoothstep(0.8, 0.84, off));
          float grain = noise31(vec3(vPlace.x * 60.0, turn * 26.0 * (1.0 - smear), 1.0)) * 0.6 + noise31(vec3(vPlace.x * 210.0, turn * 300.0 * (1.0 - smear), 4.0)) * 0.4;
          paint = mix(vec3(0.0125), mix(vec3(0.017), vec3(0.04, 0.0375, 0.035), grain) * (1.0 + 1.3 * worn), tread);
          rough = mix(0.62, mix(0.6, 0.92, worn) + (grain - 0.5) * 0.12, tread);
          int compound = int(vWheel.x + 0.5);
          if (compound == 3 || compound == 4) {
            // Grooves for rain: slanted cuts, plus rings round the tyre on the full wet.
            float slant = abs(across) * (compound == 4 ? 1.1 : 0.7);
            float cuts = abs(fract(turn * (compound == 4 ? 34.0 : 40.0) + slant) - 0.5);
            float groove = 1.0 - smoothstep(0.06, 0.06 + wide * 14.0, cuts);
            float rings = compound == 4 ? min(abs(abs(across) - 0.28), abs(abs(across) - 0.62)) : abs(abs(across) - 0.42);
            groove = max(groove * mix(1.0, 0.5, smear), 1.0 - smoothstep(0.025, 0.025 + wide * 8.0, rings));
            groove *= smoothstep(0.92, 0.95, far / ${r.toFixed(4)}) * (compound == 4 ? 1.0 : 1.0 - smoothstep(0.75, 0.95, abs(across)));
            paint *= 1.0 - groove * 0.85; open -= groove * 0.7;
          }
          // Both sidewalls: the maker's name twice, a coloured band between the names and a thin line outside them.
          float side = smoothstep(0.86, 0.9, abs(across)), rim_ = smoothstep(0.93, 0.945, abs(across));
          float at = far / ${r.toFixed(4)};
          float half_ = fract(turn * 2.0) - 0.5, arc = abs(half_) * 2.0;
          float arcs = mix(1.0 - smoothstep(0.46, 0.47 + wide * 2.0, arc), 0.46, smear);
          // The names sit where the band stops. Seen from outside, they read with their tops towards the tread.
          vec2 word = vec2((half_ - sign(half_) * 0.5) * -sign(across) * 3.14159265 * 0.83 * ${r.toFixed(4)} / ${(0.036 * ASPECT).toFixed(4)}, (at - 0.834) * ${(r / 0.036).toFixed(4)});
          float name = abs(word.x) < 0.5 && abs(word.y) < 0.5 ? textureGrad(tyreInk, word + 0.5, vec2(wide * ${(1 / (0.036 * ASPECT)).toFixed(3)}, 0.0), vec2(0.0, wide * ${(1 / 0.036).toFixed(3)})).r : 0.0;
          name = mix(name, 0.16 * (1.0 - smoothstep(0.25, 0.45, abs(word.y))), smear);
          float mark = max(max(band(at, 0.805, 0.85, soft * 3.0) * arcs * side, band(at, 0.904, 0.93, soft * 2.0) * rim_), name * side);
          paint = mix(paint, compounds[compound] * 0.82, mark);
          rough = mix(rough, 0.55, mark);
          // Moulded ribs in the sidewall, and a row of small raised letters that only shows up close.
          float ribs = band(at, 0.745, 0.775, soft * 3.0) * (0.5 + 0.5 * sin(at * ${(r * 2100).toFixed(1)})) * clamp(1.3 - wide * 500.0, 0.0, 1.0);
          float tiny = band(at, 0.872, 0.886, soft * 3.0) * step(0.35, hash31(vec3(floor(turn * 420.0), 1.0, 2.0))) * step(abs(fract(turn * 4.0) - 0.5), 0.3) * clamp(1.3 - wide * 500.0, 0.0, 1.0);
          paint += (ribs * 0.02 + tiny * 0.09) * side * (1.0 - smear);
        } else if (kind < 1.5) {
          // Real spokes, with the drum in the dark behind them.
          paint = vRim; rough = 0.34; metal = 0.55;
          open *= smoothstep(0.1, 0.8, across);
        } else if (kind < 2.5) {
          paint = vec3(0.5); rough = 0.3; metal = 0.9;
          // The nut: six flats round a red anodised collar.
          if (far < 0.04) paint = far > 0.021 ? vec3(0.55, 0.03, 0.02) * (0.75 + 0.5 * step(0.5, fract(turn * 6.0 * (1.0 - smear)))) : vec3(0.35);
        }
        else if (kind < 3.5) { paint = vec3(0.006); rough = 0.9; open = 0.35; }
        else if (kind < 4.5) {
          float dots = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (dots >= smear * 0.8) discard;
          paint = vRim * 0.35; rough = 0.45; metal = 0.25;
        } else if (vStyle > 0.5 && vStyle < 1.5) {
          paint = vec3(0.01); rough = 0.7; open = 0.5;
        } else {
          // A smooth carbon disc that hides the rim, with a pressed ring and a few small fasteners.
          paint = vRim; rough = 0.42; metal = 0.1;
          paint *= 1.0 - 0.45 * band(far, 0.0885, 0.0905, soft) - 0.55 * band(far, 0.2165, 0.219, soft);
          float bolt = abs(fract(turn * 8.0) - 0.5) * 0.785398 * far;
          paint *= 1.0 - 0.6 * (1.0 - smear) * (1.0 - smoothstep(0.0035, 0.0035 + wide, length(vec2(bolt, far - 0.198))));
          if (vStyle > 4.5) {
            // Spokes that are only drawn on.
            float spoke = abs(fract(turn * vStyle) - 0.5) / vStyle * 6.2831853 * far;
            float drawn = mix(1.0 - smoothstep(0.0075, 0.0075 + wide, spoke), 0.2, smear) * band(far, 0.06, 0.2, soft);
            paint = mix(paint * 0.55, vRim * 2.6 + 0.02, drawn);
          } else if (vStyle > 1.5) {
            // A thin ring of short arcs in red, yellow, green and blue.
            float piece = turn * 8.0;
            vec3 hue = vec3[4](vec3(0.72, 0.03, 0.03), vec3(0.86, 0.53, 0.01), vec3(0.03, 0.4, 0.09), vec3(0.03, 0.16, 0.72))[int(mod(floor(piece), 4.0))];
            float fill = band(fract(piece), 0.14, 0.86, wide * 5.0);
            paint = mix(paint, mix(hue, vec3(0.4, 0.28, 0.21), smear), mix(fill, 0.7, smear) * band(far, 0.2, 0.2095, soft));
          }
        }
        // The top of the arch and the road both shade a wheel's face a little towards the hub.
        open *= mix(0.55, 1.0, smoothstep(0.0, 0.2, far));
        diffuseColor.rgb = paint;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectDiffuse *= open; reflectedLight.indirectSpecular *= open;')
  }
  material.customProgramCacheKey = () => `wheel-${generation}`
  return material
}

/** Plain dark carbon. */
const DISC = '#1d1f22'
/** The bare metal of spokes that can be seen. */
const SPOKES = '#6b6e72'
/** What the shader calls each kind of wheel. Above four it is a number of drawn-on spokes. */
const styleCode = (style: WheelStyle = 'disc') => (typeof style === 'number' ? style : { disc: 0, spokes: 1, arcs: 2 }[style])
let tyreInk: THREE.Texture | undefined

/** The colour and kind of a car's wheels, as the wheel material takes them. */
export function wheelLook(livery: Livery): { color: THREE.Color; style: number } {
  return { color: new THREE.Color(coatsFor(livery, false)[zoneId('rim')].paint as string), style: styleCode(livery.wheel) }
}

const loose = new Map<string, { geometry: THREE.BufferGeometry; material: THREE.Material }>()

/**
 * A wheel on its own, for a crew to carry. It turns round X, and the side seen from outside the
 * car faces +X. Wheels of the same kind share their geometry and material.
 */
export function createWheel(season: number, tyre: Tyre, axle: 'front' | 'rear' = 'rear', rim = DISC, style: WheelStyle = 'disc'): THREE.Mesh {
  const generation = generationOf(season)
  const key = `${generation} ${tyre} ${rim} ${style}`
  let made = loose.get(key)
  if (!made) loose.set(key, (made = { geometry: buildWheel(generation, 1), material: wheelMaterial(generation, { tyre, rim, style }) }))
  const mesh = new THREE.Mesh(made.geometry, made.material)
  const { frontTyre, rearTyre } = GENERATIONS[generation]
  mesh.scale.x = axle === 'front' ? frontTyre / rearTyre : 1
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

/** What the steering wheel shows for each gear. */
const GEARS = ['N', '1', '2', '3', '4', '5', '6', '7', '8']

/** Every race number and gear in one texture. Blank without a canvas. */
function numberTexture(numbers: string[], across: number, rows: number): THREE.Texture {
  const cell = 128
  const canvas = typeof document === 'undefined' ? null : document.createElement('canvas')
  if (canvas) [canvas.width, canvas.height] = [cell * across, cell * rows]
  const ctx = canvas?.getContext('2d')
  if (!canvas || !ctx) return new THREE.DataTexture(new Uint8Array(4), 1, 1)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  if ('fontStretch' in ctx) ctx.fontStretch = 'semi-expanded'
  ctx.font = '900 88px "Archivo Variable", sans-serif'
  ctx.fillStyle = '#fff'
  numbers.forEach((text, i) => {
    // Square on its feet with a slight lean, so it reads at a glance.
    ctx.setTransform(1, 0, -0.14, 1, ((i % across) + 0.5) * cell, (Math.floor(i / across) + 0.54) * cell)
    ctx.fillText(text, 0, 0, cell - 18)
  })
  const map = new THREE.CanvasTexture(canvas)
  map.anisotropy = 8
  return map
}

/**
 * The soft dark patch that ties a car to the road, even without shadow maps. It is darkest under the
 * floor and round each tyre, and it reaches back under the rear wing, so the wing's own shadow joins on.
 */
function groundShade(generation: Generation, count: number): THREE.InstancedMesh {
  const { wheelbase, width, floor } = GENERATIONS[generation]
  const { hubs } = carDimensions(generation)
  const [wide, long] = [width + 1, wheelbase + 2.9]
  const plane = new THREE.PlaneGeometry(wide, long).rotateX(-Math.PI / 2).translate(0, 0.022, 0)
  const f = (v: number) => v.toFixed(4)
  const box = (x: number, z: number, w: number, l: number, soft: number, dark: number) => `box(p - vec2(${f(x)}, ${f(z)}), vec2(${f(w)}, ${f(l)}), ${f(soft)}) * ${f(dark)}`
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 p;
      float box(vec2 at, vec2 size, float soft) { vec2 d = abs(at) - size; return 1.0 - smoothstep(-soft * 0.4, soft, length(max(d, 0.0)) + min(max(d.x, d.y), 0.0)); }
      void main() {
        float light = 1.0 - ${box(0, -0.25, floor / 2 - 0.05, wheelbase / 2 - 0.35, 0.34, 0.82)};
        light *= 1.0 - ${box(0, -wheelbase / 2 - 0.2, 0.44, 0.36, 0.45, 0.72)};
        light *= 1.0 - ${box(0, wheelbase / 2 + 0.72, width / 2 - 0.15, 0.2, 0.28, 0.5)};
        ${hubs.map((h) => `light *= 1.0 - ${box(h.x, h.z, h.width / 2, 0.1, 0.24, 0.75)};`).join('\n        ')}
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0 - light);
      }`,
  })
  return new THREE.InstancedMesh(plane, material, count)
}

// ---------------------------------------------------------------- fleet

/** three.js hands an LOD the camera just before it draws the children, which is when we sort cars by size on screen. */
class Levels extends THREE.LOD {
  constructor(private arrange: (camera: THREE.Camera) => void) {
    super()
  }
  override update(camera: THREE.Camera) {
    this.arrange(camera)
  }
}

/** A car up to this far away gets the level, on a lens as wide as the chase camera's, and at most this many cars do. */
const REACH = [{ far: 26, most: 3 }, { far: 80, most: 7 }]

/** Every car in the race, in at most seven draw calls. */
export class CarFleet {
  readonly object = new THREE.Group()
  private readonly palette: THREE.DataTexture
  private readonly numbers: THREE.Texture
  private readonly bodies: THREE.InstancedMesh[]
  private readonly wheels: THREE.InstancedMesh[]
  private readonly shade: THREE.InstancedMesh
  private readonly rims: { color: THREE.Color; style: number }[]
  private readonly brandInk = brandTexture()
  private readonly brandUse: THREE.DataTexture
  private readonly size: ReturnType<typeof carDimensions>
  private states: CarState[] = []
  /** The full cockpit of the car that carries the camera. Kept out of `object`, as it is drawn for that camera alone. */
  readonly cockpit: Cockpit
  private boarded = -1
  /** The car whose colours the cockpit has on. */
  private dressed = -1
  private readonly dress: (car: number) => Parameters<Cockpit['dress']>[0]
  /** Per car: how far the wheels have turned, how far they and the steering wheel steer, and where the car was last. */
  private readonly rolled: { turn: number; steer: number; hands: number; x: number; z: number; dx: number; dz: number }[] = []
  private readonly car: THREE.Matrix4[]
  private readonly hub: THREE.Matrix4[]
  private readonly at = new THREE.Vector3()
  private readonly eye = new THREE.Vector3()
  private readonly flat = new THREE.Matrix4()

  constructor(meta: RaceMeta) {
    const season = Number(meta.date.slice(0, 4))
    const generation = generationOf(season)
    const count = meta.drivers.length
    const liveries = meta.drivers.map((d) => liveryFor(meta.id, d))
    const coats = meta.drivers.map((d, i) => coatsFor(liveries[i], meta.drivers.findIndex((o) => o.team === d.team) !== i))
    const plain = (paint: Paint) => (typeof paint === 'string' ? paint : paint.a)
    const people = meta.drivers.map((d, i) => {
      const [main, trim] = [plain(coats[i][zoneId('suit')].paint), plain(coats[i][zoneId('glove')].paint)]
      return { kit: kitOf(d.team, main, trim), helmet: helmetOf(d.code, main, trim) }
    })
    people.forEach(({ kit, helmet }, i) => {
      for (const [zone, paint] of [['suit', kit[0]], ['glove', kit[1]], ['helmet', helmet.colors[0]], ['helmetTrim', helmet.colors[1]]] as [Zone, string][]) coats[i][zoneId(zone)] = { ...coats[i][zoneId(zone)], paint }
    })
    // The camera pod is plain, so its second colour carries the race number's.
    const pod = zoneId('camera')
    coats.forEach((c, i) => (c[pod] = { ...c[pod], paint: { a: c[pod].paint as string, b: liveries[i].number ?? '#ffffff', pattern: 'plain' } }))
    this.palette = paletteTexture(coats, liveries.map((l) => l.finish))
    this.rims = liveries.map(wheelLook)
    this.size = carDimensions(season)
    this.car = meta.drivers.map(() => new THREE.Matrix4())
    this.hub = meta.drivers.flatMap(() => this.size.hubs.map(() => new THREE.Matrix4()))

    const grid: [number, number] = [8, Math.ceil((count + GEARS.length) / 8)]
    this.numbers = numberTexture([...meta.drivers.map((d) => d.number), ...GEARS], ...grid)
    const models = ([0, 1, 2] as const).map((level) => buildCar(generation, level))
    const decals = layDecals(models[0], placesFor(generation === 2022, GENERATIONS[generation].wheelbase / 2))
    const average = (paint: Paint) => (typeof paint === 'string' ? new THREE.Color(paint) : new THREE.Color(paint.a).lerp(new THREE.Color(paint.b), 0.4))
    const under = (car: number, zone: string, side: 0 | 1) => average(coats[car][zoneId(zone as Zone) + ((SIDED as readonly string[]).includes(zone) ? side : 0)].paint)
    const trims = (['noseTip', 'noseStripe', 'frontWingEnds', 'sidepodRear', 'coverLow', 'airbox', 'fin', 'floorEdge'] as Zone[])
    this.brandUse = decalTexture(decals, meta.drivers.map((d) => d.team), under, (car) => trims.map((zone) => under(car, zone, 0)))
    const paint = paintMaterial(this.palette, this.numbers, { ink: this.brandInk, use: this.brandUse, decals }, grid, generation)
    const rubber = wheelMaterial(generation)
    this.cockpit = new Cockpit(season, GENERATIONS[generation].wheelbase / 2, steering(generation), this.brandInk)
    this.dress = (car) => ({ team: meta.drivers[car].team, ...people[car], sides: new THREE.Color(plain(coats[car][zoneId('chassis')].paint)), trims: trims.map((zone) => under(car, zone, 0)) })
    const instanced = (geometry: THREE.BufferGeometry, material: THREE.Material, many: number, data: Record<string, number>) => {
      for (const [name, size] of Object.entries(data)) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(many * size), size).setUsage(THREE.DynamicDrawUsage))
      const mesh = new THREE.InstancedMesh(geometry, material, many)
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      mesh.castShadow = mesh.receiveShadow = true
      return mesh
    }
    this.bodies = ([0, 1, 2] as const).map((level) => instanced(models[level], paint, count, { car: 4 }))
    this.wheels = ([0, 1, 2] as const).map((level) => instanced(buildWheel(generation, level), rubber, count * 4, { wheel: 2, rim: 3, style: 1 }))
    this.shade = groundShade(generation, count)
    const levels = new Levels((camera) => this.arrange(camera))
    for (const mesh of [this.shade, ...this.bodies, ...this.wheels]) {
      mesh.frustumCulled = false // the cars are spread round the whole circuit
      mesh.count = 0
      levels.add(mesh)
    }
    this.object.add(levels)
    this.object.name = 'cars'
  }

  update(states: CarState[]): void {
    this.states = states
    const [turned, part] = [new THREE.Matrix4(), new THREE.Matrix4()]
    const { hubs, wheelbase, tyreRadius, rearTyre } = this.size
    states.forEach((s, i) => {
      if (!s.visible) return
      carFrame(s, this.car[i])

      // Wheels turn with the ground covered, so they stay right at any replay speed or in reverse.
      const last = (this.rolled[i] ??= { turn: 0, steer: 0, hands: 0, x: s.x, z: s.z, dx: s.dx, dz: s.dz })
      const moved = (s.x - last.x) * s.dx + (s.z - last.z) * s.dz
      if (Math.abs(moved) < 25) {
        last.turn = (last.turn + moved / tyreRadius) % (Math.PI * 2)
        if (Math.abs(moved) > 0.02) {
          const bend = Math.atan2(last.dz * s.dx - last.dx * s.dz, last.dx * s.dx + last.dz * s.dz) / moved
          const aim = Math.max(-0.35, Math.min(0.35, Math.atan(bend * wheelbase)))
          last.steer = lerp(last.steer, aim, 1 - Math.exp(-Math.abs(moved) / 3))
        }
      }
      // Hands move more calmly than the path says.
      const hands = Math.max(-2.4, Math.min(2.4, (s.steer ?? last.steer) * GEARING))
      last.hands = Math.abs(moved) < 25 ? lerp(last.hands, hands, 1 - Math.exp(-Math.abs(moved) / 9)) : hands
      Object.assign(last, { x: s.x, z: s.z, dx: s.dx, dz: s.dz })

      hubs.forEach((hub, k) => {
        const off = s.wheels?.[k] ?? 0
        const side = Math.sign(hub.x)
        const m = this.hub[i * 4 + k]
        if (off >= 1) return void m.makeScale(0, 0, 0)
        turned.makeRotationY((k < 2 ? (s.steer ?? last.steer) : 0) + (side < 0 ? Math.PI : 0))
        m.makeTranslation(hub.x + side * off * 0.55, hub.y, hub.z).multiply(turned)
        m.multiply(part.makeRotationX(last.turn * side)).multiply(part.makeScale(hub.width / rearTyre, 1, 1)).premultiply(this.car[i])
      })
    })
  }

  /** Shows the inside of one car for the camera on board, or of none. Call it after `update`. */
  board(car: number, read?: Readout) {
    this.boarded = read && this.states[car]?.visible ? car : -1
    this.cockpit.object.visible = this.boarded >= 0
    if (!read || this.boarded < 0) return
    if (this.dressed !== car) this.cockpit.dress(this.dress(car))
    this.dressed = car
    this.cockpit.update(this.car[car], this.rolled[car].hands, read)
  }

  /** Draws one car in plain white as the camera sees it, to tell it from the scenery. */
  silhouette(renderer: THREE.WebGLRenderer, camera: THREE.Camera, car: number, to: THREE.WebGLRenderTarget) {
    const { states, object: { parent } } = this
    const alone = new THREE.Scene()
    alone.overrideMaterial = new THREE.MeshBasicMaterial({ toneMapped: false })
    alone.add(this.object)
    this.states = states.map((s, i) => ({ ...s, visible: i === car }))
    this.shade.layers.disable(0)
    const before = renderer.getRenderTarget()
    renderer.setRenderTarget(to)
    renderer.render(alone, camera)
    renderer.setRenderTarget(before)
    this.shade.layers.enable(0)
    this.states = states
    parent?.add(this.object)
    alone.overrideMaterial.dispose()
  }

  /** Gives each car the detail its size on screen deserves, and packs every level's instances. */
  private arrange(camera: THREE.Camera) {
    camera.getWorldPosition(this.eye)
    // Zooming in counts as coming closer. 1.66 is this value for a 62 degree lens.
    const zoom = camera instanceof THREE.PerspectiveCamera ? camera.projectionMatrix.elements[5] / 1.66 : 1
    const order = this.states
      .map((s, i) => ({ s, i, far: this.eye.distanceTo(this.at.set(s.x, s.y, s.z)) / zoom }))
      .filter(({ s }) => s.visible)
      .sort((a, b) => a.far - b.far)
    const used = [0, 0, 0]
    order.forEach(({ s, i, far }, n) => {
      const found = REACH.findIndex((r, level) => far < r.far && used[level] < r.most)
      const level = found < 0 ? 2 : found
      const slot = used[level]++
      const [body, wheels] = [this.bodies[level], this.wheels[level]]
      body.setMatrixAt(slot, this.car[i])
      ;(body.geometry.getAttribute('car') as THREE.InstancedBufferAttribute).setXYZW(slot, i, s.brake ? 1 : 0, this.rolled[i].hands, i === this.boarded ? -1 : this.states.length + Math.min(s.gear ?? 0, GEARS.length - 1))
      const compound = TYRES.indexOf(s.tyre ?? '?')
      const smear = Math.min(1, Math.max(0, (s.speed - 40) / 120))
      for (let k = 0; k < 4; k++) {
        wheels.setMatrixAt(slot * 4 + k, this.hub[i * 4 + k])
        ;(wheels.geometry.getAttribute('wheel') as THREE.InstancedBufferAttribute).setXY(slot * 4 + k, compound, smear)
        ;(wheels.geometry.getAttribute('rim') as THREE.InstancedBufferAttribute).setXYZ(slot * 4 + k, this.rims[i].color.r, this.rims[i].color.g, this.rims[i].color.b)
        ;(wheels.geometry.getAttribute('style') as THREE.InstancedBufferAttribute).setX(slot * 4 + k, this.rims[i].style)
      }
      // The jacks lift the car, not its shade.
      this.flat.copy(this.car[i]).elements[13] = s.y
      this.shade.setMatrixAt(n, this.flat)
    })
    this.shade.count = order.length
    this.bodies.forEach((mesh, level) => (mesh.count = used[level]))
    this.wheels.forEach((mesh, level) => (mesh.count = used[level] * 4))
    for (const mesh of [this.shade, ...this.bodies, ...this.wheels]) {
      mesh.visible = mesh.count > 0
      mesh.instanceMatrix.needsUpdate = true
      for (const a of Object.values(mesh.geometry.attributes)) if (a instanceof THREE.InstancedBufferAttribute) a.needsUpdate = true
    }
  }

  dispose(): void {
    for (const mesh of [this.shade, ...this.bodies, ...this.wheels]) {
      mesh.geometry.dispose()
      ;(mesh.material as THREE.Material).dispose()
      mesh.dispose()
    }
    this.palette.dispose()
    this.numbers.dispose()
    this.brandInk.dispose()
    this.cockpit.dispose()
    this.brandUse.dispose()
    this.object.clear()
  }
}
