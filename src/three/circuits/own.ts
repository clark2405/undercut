import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import type { Species } from '../env-places'
import type { StandPlan } from '../env-stands'
import type { Builder } from '../mesh'
import type { PitTools } from '../pit-building'
import { BAKU } from './baku'
import { MELBOURNE } from './melbourne'
import { MIAMI } from './miami'
import { MONTE_CARLO } from './monte-carlo'
import { SHANGHAI } from './shanghai'
import { HUNGARORING } from './hungaroring'
import { SILVERSTONE } from './silverstone'
import { SPIELBERG } from './spielberg'
import { YAS_MARINA } from './yas-marina'
import { ZANDVOORT } from './zandvoort'

/** A strip of ground beside the road: rows of [lap in percent, from, to], in metres from the middle of the road. Left is -1. */
export type Row = readonly [lap: number, near: number, far: number]
export interface Band {
  side: -1 | 1
  rows: readonly Row[]
}

/** Colour laid over the land, as a strip beside the road, as a path of `wide` metres, or as an outline, both in metres on the map. */
export type Paint = { color: string; strength?: number } & ({ band: Band } | { path: readonly number[]; wide: number } | { area: readonly number[] })

/**
 * A tree: where, how big, what kind, and the colour its leaves are tinted with, which also makes them brighter.
 * `sunk` hides that many metres of the trunk in the ground, which makes a bush of a tree.
 */
export type Planted = [x: number, z: number, size: number, kind?: Species, tint?: string, sunk?: number]

export interface Grandstand {
  block: Block
  plan: StandPlan
}

/** What a circuit builds with: walls, lamps, people, and how bright paint is at this time of day. */
export interface Site {
  course: Course
  out: Builder
  lamps: Builder
  seats: Builder
  bright: number
  night: boolean
  /** Height of the land at a place, and whether anything stands there already. */
  level: (x: number, z: number) => number
  /** Height of the ground close to the road, which lies higher beside a banked corner. */
  top?: (x: number, z: number) => number
  free: (x: number, z: number) => boolean
}

/** What one circuit has that no other has. Whatever is left out is built the usual way. */
export interface Own {
  /** Its walls beside the road are steel rails, where no board hangs on them. */
  steel?: boolean
  /** Beds of gravel and tarmac run-off that the map does not have. */
  gravel?: readonly Band[]
  tarmac?: readonly Band[]
  paint?: readonly Paint[]
  /** Painted strips by the road, where no grass grows. */
  bare?: readonly Band[]
  /** Its grandstands, in place of those on the map, which it is given. */
  stands?(course: Course, map: Block[]): Grandstand[]
  /** Draws one building of the map, or says it has nothing special for it. */
  house?(site: Site, block: Block): boolean
  /** Everything else that stands there, and what of it hangs in the air where cameras have to look past. */
  build?(site: Site): Span[]
  /** Solid things it builds that the map does not have, which trees and barriers keep clear of. */
  solids?(course: Course): Block[]
  /** Metres the land rises above what the map gives, as in dunes, `away` metres from the road. */
  dunes?(x: number, z: number, away: number): number
  /** Trees the map leaves out: where they stand, how big they are and what kind. */
  trees?(course: Course): Planted[]
  /** Which board stands at a place by the road: a number from the list, null for a bare barrier, tyres, or undefined for the usual mix. */
  board?(lap: number, side: -1 | 1): number | 'tyres' | null | undefined
  /** Metres from the middle of the road to the barrier, where it does not stand at the usual distance. */
  wall?(lap: number, side: -1 | 1): number | undefined
  /** Laps where a bridge on the map crosses the road and `build` puts up the real one. */
  bridged?: readonly number[]
  /** Colour of its walls where no board hangs on them. */
  concrete?: string
  /** The furthest the barrier may stand from the edge of the road here, in metres, where it is nearer than usual. */
  verge?(lap: number, side: -1 | 1): number | undefined
  /** Whether a catch fence stands here, beside those the usual rules put up. */
  fenced?(lap: number, side: -1 | 1): boolean
  /** Its catch fences are tall and curve in over the road, with close posts of this colour round the lap. */
  curved?(lap: number, side: -1 | 1): string
  /** An island that the map shows as open water, where trees may stand: its middle, and half its width and length. */
  island?: readonly [x: number, z: number, wide: number, long: number]
  /** Colour of the covers over its walls of tyres, or the two that take turns there. */
  cover?: string | readonly [string, string]
  /** The floors over the garages. Leaves the garages themselves alone. */
  pits?(tools: PitTools): void
}

const OWN: Record<string, Own> = { baku: BAKU, melbourne: MELBOURNE, miami: MIAMI, 'monte-carlo': MONTE_CARLO, shanghai: SHANGHAI, silverstone: SILVERSTONE, spielberg: SPIELBERG, 'yas-marina-circuit': YAS_MARINA, hungaroring: HUNGARORING, zandvoort: ZANDVOORT }

export const ownOf = (slug: string): Own | undefined => OWN[slug]

const AT = 0.15

/** The outline of a strip beside the road. */
export function bandRing(course: Course, { side, rows }: Band): THREE.Vector2[] {
  const near: THREE.Vector2[] = []
  const far: THREE.Vector2[] = []
  for (let i = 0; i + 1 < rows.length; i++) {
    const [[a, n0, f0], [b, n1, f1]] = [rows[i], rows[i + 1]]
    const n = Math.max(1, Math.ceil((b - a) / AT))
    for (let k = i ? 1 : 0; k <= n; k++) {
      const f = k / n
      const lap = (((a + (b - a) * f) / 100) % 1 + 1) % 1
      for (const [list, d] of [[near, n0 + (n1 - n0) * f], [far, f0 + (f1 - f0) * f]] as const) {
        const p = course.at(lap, d * side)
        list.push(new THREE.Vector2(p.x, p.z))
      }
    }
  }
  return [...near, ...far.reverse()]
}

/** Outlines as the circuit file has them: decimetres, with north up. */
export const asMap = (course: Course, bands: readonly Band[] = []) => bands.map((b) => bandRing(course, b).flatMap((p) => [p.x * 10, -p.y * 10]))

/** Metres of land round the track that paint can lie on, and pixels across it all: paint needs sharper edges than the plan gives. */
const ROUND = 330
const PIXELS = 2048

export interface Painted {
  texture: THREE.Texture
  area: THREE.Vector4
}

/** The colours laid over the land, seen from above. */
export function paintTexture(course: Course, list: readonly Paint[]): Painted {
  const b = course.bounds()
  const [x0, z0] = [b.x0 - ROUND, b.z0 - ROUND]
  const wide = Math.max(b.x1 - b.x0, b.z1 - b.z0) + ROUND * 2
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = PIXELS
  const ctx = canvas.getContext('2d')!
  const k = PIXELS / wide
  ctx.setTransform(k, 0, 0, k, -x0 * k, -z0 * k)
  ctx.lineCap = ctx.lineJoin = 'round'
  for (const p of list) {
    ctx.fillStyle = ctx.strokeStyle = p.color
    ctx.globalAlpha = p.strength ?? 1
    ctx.beginPath()
    const pts = 'band' in p ? bandRing(course, p.band).flatMap((v) => [v.x, v.y]) : 'path' in p ? p.path : p.area
    for (let i = 0; i < pts.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](pts[i], pts[i + 1])
    if ('path' in p) {
      ctx.lineWidth = p.wide
      ctx.stroke()
    } else ctx.fill()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.anisotropy = 8
  // Colours fade out towards bare land, and must not turn dark there.
  texture.premultiplyAlpha = true
  return { texture, area: new THREE.Vector4(x0, z0, wide, wide) }
}
