import * as THREE from 'three'
import type { Course } from '../../engine/course'
import type { Block } from '../env-buildings'
import type { Span } from '../env-far'
import type { Species } from '../env-places'
import type { StandPlan } from '../env-stands'
import type { Ledge } from '../facade-parts'
import type { Builder } from '../mesh'
import type { Crests, Range } from '../mountains'
import type { Wild } from '../wild'
import type { PitTools } from '../pit-building'
import { AUSTIN } from './austin'
import { BAKU } from './baku'
import { CATALUNYA } from './catalunya'
import { MELBOURNE } from './melbourne'
import { MIAMI } from './miami'
import { MONTE_CARLO } from './monte-carlo'
import { MONTREAL } from './montreal'
import { IMOLA } from './imola'
import { MONZA } from './monza'
import { SAKHIR } from './sakhir'
import { SEPANG } from './sepang'
import { SHANGHAI } from './shanghai'
import { HUNGARORING } from './hungaroring'
import { SPA } from './spa-francorchamps'
import { SINGAPORE } from './singapore'
import { SILVERSTONE } from './silverstone'
import { SPIELBERG } from './spielberg'
import { SUZUKA } from './suzuka'
import { YAS_MARINA } from './yas-marina'
import { ZANDVOORT } from './zandvoort'

/** A strip of ground beside the road: rows of [lap in percent, from, to], in metres from the middle of the road. Left is -1. */
export type Row = readonly [lap: number, near: number, far: number]
export interface Band {
  side: -1 | 1
  rows: readonly Row[]
}

/**
 * Colour laid over the land, as a strip beside the road, as a path of `wide` metres, or as an outline, both in metres on
 * the map. Near the road it has sharp edges and hides what is under it. With a `strength` below 1, far from the road, or where
 * `soft` says so, it goes into a picture of the land instead, as fields and distant car parks should. A `loose` outline or
 * strip is always soft and has no edge of its own: it frays over that many metres, with tufts of grass in it, as blown sand does.
 */
export type Paint = { color: string; strength?: number; soft?: boolean; loose?: number } & ({ band: Band } | { path: readonly number[]; wide: number } | { area: readonly number[] })

/**
 * A tree: where, how big, what kind, and the colour its leaves are tinted with, which also makes them brighter.
 * `sunk` hides that many metres of the trunk in the ground, which makes a bush of a tree.
 */
export type Planted = [x: number, z: number, size: number, kind?: Species, tint?: string | THREE.Color, sunk?: number]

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
  /** Paint that `build` adds to the land, such as names. */
  marks?: Paint[]
  /** Banks of lamps with a glow round them. */
  glows?: (readonly [x: number, y: number, z: number])[]
  /** Cladding that no floodlight reaches, which goes dark at nightfall, and small coloured lamps that come on then. */
  shell?: Builder
  beads?: (readonly [x: number, y: number, z: number, color: string])[]
  bright: number
  night: boolean
  /** Height of the land at a place, and whether anything stands there already. */
  level: (x: number, z: number) => number
  free: (x: number, z: number) => boolean
  /** Whether a place lies in a gravel trap, where nobody may sit. */
  gravel?: (x: number, z: number) => boolean
  /** How many metres a place lies behind the barrier beside the road, where people may watch. */
  shielded?: (x: number, z: number) => number
  /** Balconies and roofs of the houses with real fronts, for people to stand on. */
  ledges?: readonly Ledge[]
  /** The same for something small, which may stand right beside a wall. */
  clear?: (x: number, z: number) => boolean
}

/** What one circuit has that no other has. Whatever is left out is built the usual way. */
export interface Own {
  /** Its walls beside the road are steel rails, where no board hangs on them. */
  steel?: boolean
  /** Beds of gravel and tarmac run-off that the map does not have. */
  gravel?: readonly Band[]
  tarmac?: readonly Band[]
  paint?: readonly Paint[]
  /** Lies under the paint. */
  mosaic?: Mosaic
  /** Painted strips by the road, where no grass grows. */
  bare?: readonly Band[]
  /** Its grandstands, in place of those on the map, which it is given. */
  stands?(course: Course, map: Block[]): Grandstand[]
  /** Draws one building of the map, or says it has nothing special for it. */
  house?(site: Site, block: Block): boolean
  /** Mountains round the horizon, and how high they are at a compass bearing, from 0 to 1. */
  mountains?: { list: readonly Range[]; share: ((bearing: number, range?: number) => number) | Crests; hazy?: boolean }
  /** Everything else that stands there, and what of it hangs in the air where cameras have to look past. */
  build?(site: Site): Span[]
  /** Solid things it builds that the map does not have, which trees and barriers keep clear of. */
  solids?(course: Course): Block[]
  /** Banks with a dense crowd on them, which cameras have to look past. */
  mounds?(course: Course): Block[]
  /** Metres the land rises above what the map gives, as in dunes, `away` metres from the road. `height` is what the map gives. */
  dunes?(x: number, z: number, away: number, height: number): number
  /** Trees the map leaves out: where they stand, how big they are and what kind. */
  trees?(course: Course): Planted[]
  /** Grass, flowers and thorn that grow wild beside the road. */
  wild?(site: Site): Wild[]
  /** Whether the woods of the map grow at a place, where the land has been cleared since. */
  uncleared?(x: number, z: number): boolean
  /** Which board stands at a place by the road: a number from the list, null for a bare barrier, tyres, or undefined for the usual mix. */
  board?(lap: number, side: -1 | 1): number | 'tyres' | null | undefined
  /** Metres from the middle of the road to the barrier, where it does not stand at the usual distance. */
  wall?(lap: number, side: -1 | 1): number | undefined
  /** Laps where a bridge on the map crosses the road and `build` puts up the real one. */
  bridged?: readonly number[]
  /** Low walls of concrete stand by an open road in place of its steel rails. */
  walled?: boolean
  /** Colour of its walls where no board hangs on them. */
  concrete?: string
  /** The furthest the barrier may stand from the edge of the road here, in metres, where it is nearer than usual. */
  verge?(lap: number, side: -1 | 1): number | undefined
  /** Whether a catch fence stands here, beside those the usual rules put up. */
  fenced?(lap: number, side: -1 | 1): boolean
  /** Its catch fences are tall and curve in over the road, with close posts of this colour round the lap. */
  curved?(lap: number, side: -1 | 1): string
  /** The side its start lights reach over the road from, where they hang on one arm and not on a truss. */
  arm?: -1 | 1
  /** It hangs up its own lamps over the road, so no floodlight masts stand there. */
  hung?: boolean
  /** Its lamps hang as high as the helicopter flies, and must not dazzle it when it passes close to one. */
  lofty?: boolean
  /** An island that the map shows as open water, where trees may stand: its middle, and half its width and length. */
  island?: readonly [x: number, z: number, wide: number, long: number]
  /** Colour of the covers over its walls of tyres, or the two that take turns there. */
  cover?: string | readonly [string, string]
  /** The floors over the garages. Leaves the garages themselves alone. */
  pits?(tools: PitTools): void
}

const OWN: Record<string, Own> = { austin: AUSTIN, baku: BAKU, catalunya: CATALUNYA, melbourne: MELBOURNE, miami: MIAMI, 'monte-carlo': MONTE_CARLO, montreal: MONTREAL, monza: MONZA, sakhir: SAKHIR, sepang: SEPANG, shanghai: SHANGHAI, silverstone: SILVERSTONE, singapore: SINGAPORE, 'spa-francorchamps': SPA, spielberg: SPIELBERG, suzuka: SUZUKA, 'yas-marina-circuit': YAS_MARINA, hungaroring: HUNGARORING, imola: IMOLA, zandvoort: ZANDVOORT }

export const ownOf = (slug: string): Own | undefined => OWN[slug]

const AT = 0.15

/** The outline of a strip beside the road. With `cuts` it has its corners at as many even places round the lap, and at its rows. */
export function bandRing(course: Course, { side, rows }: Band, cuts = 0): THREE.Vector2[] {
  const near: THREE.Vector2[] = []
  const far: THREE.Vector2[] = []
  for (let i = 0; i + 1 < rows.length; i++) {
    const [[a, n0, f0], [b, n1, f1]] = [rows[i], rows[i + 1]]
    const n = Math.max(1, Math.ceil((b - a) / AT))
    const steps = cuts ? [0] : Array.from({ length: n + 1 }, (_, k) => k / n)
    if (cuts) {
      for (let k = Math.floor((a / 100) * cuts + 0.02) + 1; k < (b / 100) * cuts - 0.02; k++) steps.push(((k / cuts) * 100 - a) / (b - a))
      steps.push(1)
    }
    for (const f of i ? steps.slice(1) : steps) {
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

/** Smooth random patches about one unit across, from 0 to 1. */
function mottle(x: number, z: number) {
  const at = (i: number, j: number) => {
    const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453
    return s - Math.floor(s)
  }
  const [i, j] = [Math.floor(x), Math.floor(z)]
  const [u, v] = [x - i, z - j].map((f) => f * f * (3 - 2 * f))
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v
}

/** How much of a loose patch covers the ground at a place, from 0 to 1. `pts` is its outline. */
export function looseCover(pts: readonly number[], loose: number, x: number, z: number): number {
  let [inside, near] = [false, Infinity]
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
    const [ax, az, bx, bz] = [pts[j], pts[j + 1], pts[i], pts[i + 1]]
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside
    const f = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)))
    near = Math.min(near, (x - ax - (bx - ax) * f) ** 2 + (z - az - (bz - az) * f) ** 2)
  }
  const deep = Math.sqrt(near) * (inside ? 1 : -1)
  const rough = mottle(x / 7.3, z / 7.3) * 0.6 + mottle(x / 2.7 + 9, z / 2.7) * 0.4 - 0.5
  const cover = Math.min(1, Math.max(0, 0.45 + deep / (loose * 2) + rough * 2.4))
  return cover * cover * (3 - 2 * cover)
}

/**
 * What grows on the land and where it lies bare, too fine to give as outlines. `at` writes the colour of a place into
 * `out` as red, green, blue and cover, from 0 to 255. `away` is how far the road is.
 */
export interface Mosaic {
  /** The land it lies on: west, north, east and south. */
  within: readonly [number, number, number, number]
  at(x: number, z: number, away: number, out: [number, number, number, number]): void
}

/** Metres to a dot of a mosaic, and between the places where the distance to the road is asked for. */
const [DOT, ASK] = [3, 18]

function mosaicPicture(course: Course, { within: [x0, z0, x1, z1], at }: Mosaic) {
  const canvas = document.createElement('canvas')
  const [n, m] = [canvas.width, canvas.height] = [Math.ceil((x1 - x0) / DOT), Math.ceil((z1 - z0) / DOT)]
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(n, m)
  const wide = Math.ceil((n * DOT) / ASK) + 2
  const away = Array.from({ length: wide * (Math.ceil((m * DOT) / ASK) + 2) }, (_, k) => course.survey(x0 + (k % wide) * ASK, z0 + Math.floor(k / wide) * ASK).away)
  const out: [number, number, number, number] = [0, 0, 0, 0]
  for (let j = 0, k = 0; j < m; j++) for (let i = 0; i < n; i++, k += 4) {
    const [u, v] = [((i + 0.5) * DOT) / ASK, ((j + 0.5) * DOT) / ASK]
    const [a, b] = [Math.floor(u), Math.floor(v)]
    const [f, g, c] = [u - a, v - b, a + b * wide]
    out[3] = 0
    at(x0 + (i + 0.5) * DOT, z0 + (j + 0.5) * DOT, (away[c] * (1 - f) + away[c + 1] * f) * (1 - g) + (away[c + wide] * (1 - f) + away[c + wide + 1] * f) * g, out)
    for (let e = 0; e < 4; e++) image.data[k + e] = out[e]
  }
  ctx.putImageData(image, 0, 0)
  return canvas
}

/** The colours laid over the land, seen from above. */
export function paintTexture(course: Course, list: readonly Paint[], mosaic?: Mosaic): Painted {
  const b = course.bounds()
  const [x0, z0] = [b.x0 - ROUND, b.z0 - ROUND]
  const wide = Math.max(b.x1 - b.x0, b.z1 - b.z0) + ROUND * 2
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = PIXELS
  const ctx = canvas.getContext('2d')!
  const k = PIXELS / wide
  ctx.setTransform(k, 0, 0, k, -x0 * k, -z0 * k)
  ctx.lineCap = ctx.lineJoin = 'round'
  if (mosaic) {
    const picture = mosaicPicture(course, mosaic)
    ctx.drawImage(picture, mosaic.within[0], mosaic.within[1], picture.width * DOT, picture.height * DOT)
  }
  for (const p of list) {
    ctx.fillStyle = ctx.strokeStyle = p.color
    ctx.globalAlpha = p.strength ?? 1
    ctx.beginPath()
    const pts = 'band' in p ? bandRing(course, p.band).flatMap((v) => [v.x, v.y]) : 'path' in p ? p.path : p.area
    if (p.loose) {
      const [xs, zs] = [pts.filter((_, i) => i % 2 === 0), pts.filter((_, i) => i % 2 === 1)]
      const [left, top] = [Math.min(...xs) - p.loose, Math.min(...zs) - p.loose]
      const patch = document.createElement('canvas')
      patch.width = Math.ceil((Math.max(...xs) + p.loose - left) * k)
      patch.height = Math.ceil((Math.max(...zs) + p.loose - top) * k)
      const brush = patch.getContext('2d')!
      const image = brush.createImageData(patch.width, patch.height)
      const { r, g, b: blue } = new THREE.Color(p.color).convertLinearToSRGB()
      for (let j = 0, n = 0; j < patch.height; j++) for (let i = 0; i < patch.width; i++, n += 4) {
        image.data.set([r * 255, g * 255, blue * 255, looseCover(pts, p.loose, left + (i + 0.5) / k, top + (j + 0.5) / k) * 255], n)
      }
      brush.putImageData(image, 0, 0)
      ctx.drawImage(patch, left, top, patch.width / k, patch.height / k)
      continue
    }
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
