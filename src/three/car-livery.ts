import * as THREE from 'three'
import { type Brand, type BrandId, drawBrand, PARTNERS, TITLES } from './car-brands'
import { CARBON, inkOf } from './liveries'

/**
 * The painted livery of the cars near the camera: one drawn sheet for each design in a race.
 *
 * A sheet holds the car's flanks as seen from its side. Along runs in metres back from the front axle and
 * up in metres from the road. Where a part rounds over to its top, "up" simply goes on towards the middle of
 * the car, so a stripe that climbs the side carries on over the top without a seam. The upper half of a sheet
 * is the car's left and the lower half its right.
 */

export const SHEET = 1024
/** Parts of the car with a place on the sheet. */
export type Chart = 'tub' | 'cover' | 'pod' | 'frontWing' | 'frontEnd' | 'rearWing' | 'rearEnd'
export const FLANK = ['tub', 'cover', 'pod'] as const

/**
 * Where each part lies on the upper half, in pixels, and which stretch of it, in metres. For the flanks `up`
 * is height. On the wings it is the distance out from the middle. Along runs over the blades there: the first
 * blade of the front wing goes from 0 at its front to 1 at its back, the next from 1 to 2 and so on.
 */
export const LAYOUT: Record<Chart, { x: number; y: number; w: number; h: number; along: [number, number]; up: [low: number, high: number] }> = {
  tub: { x: 0, y: 0, w: 736, h: 204, along: [-1.21, 2.3], up: [0.1, 1.03] },
  frontWing: { x: 740, y: 0, w: 152, h: 224, along: [0, 4], up: [-0.01, 1.02] },
  rearEnd: { x: 896, y: 0, w: 128, h: 128, along: [0, 0.66], up: [0.29, 0.95] },
  rearWing: { x: 896, y: 132, w: 128, h: 90, along: [0, 0.52], up: [-0.01, 0.51] },
  pod: { x: 0, y: 208, w: 484, h: 236, along: [1.34, 3.55], up: [0.05, 1.13] },
  cover: { x: 488, y: 228, w: 454, h: 190, along: [1.77, 4.08], up: [0.25, 1.12] },
  frontEnd: { x: 490, y: 422, w: 150, h: 86, along: [-0.97, -0.42], up: [0.03, 0.43] },
}

/** Turns a point on a part into its place on the sheet, on the car's left, from 0 to 1. */
export function placeOn(chart: Chart, along: number, up: number): [u: number, v: number] {
  const { x, y, w, h, along: [from, to], up: [low, high] } = LAYOUT[chart]
  const inside = (t: number) => Math.min(1, Math.max(0, t))
  return [(x + inside((along - from) / (to - from)) * w) / SHEET, (y + inside((high - up) / (high - low)) * h) / SHEET]
}

export type Point = [along: number, up: number]

export interface Lettering {
  /** The middle of the word. */
  at: Point
  /** Length in metres. */
  wide: number
  /** Height in metres of the box round it, or in blades on the front wing. Letters fill most of it. */
  tall: number
  color: string
  second?: string
  outline?: string
  /** How thick the outline is, in letter heights. */
  heavy?: number
  /** Degrees the line climbs towards the back of the car, seen from the side. */
  climb?: number
  /** Changes to how the name is set. */
  style?: Partial<Brand>
}

/** Draws on one part, in metres. The same drawing goes on both sides, and only words are turned round. */
export interface Brush {
  part: Chart
  /** 1 on the car's left and -1 on its right. */
  side: 1 | -1
  fill(color: string): void
  /** A closed shape. A smooth one runs in curves through its points. */
  shape(color: string, points: Point[], smooth?: boolean): void
  line(color: string, width: number, points: Point[], smooth?: boolean): void
  /** A line that tapers from one width to another. */
  stripe(color: string, from: number, to: number, points: Point[]): void
  /** Runs from one colour to another between two points, over everything or inside a shape. */
  fade(from: string, to: string, start: Point, end: Point, points?: Point[], smooth?: boolean): void
  round(color: string, at: Point, radius: number): void
  word(name: BrandId, how: Lettering): void
  /** Repeats a drawing over a grid of places, for patterns. */
  tile(from: Point, to: Point, step: Point, draw: (at: Point, column: number, row: number) => void): void
}

/** Where a race number goes and how it looks. */
export interface Plate {
  /** On the nose: the middle, metres behind the front axle, and half its height. */
  nose?: { along: number; size: number; color?: string }
  /** On the engine cover, seen from the side. */
  cover?: { at: Point; size: number; color?: string }
}

/** What to draw on each part. A part left out is bare carbon. `body` is drawn first, the same over nose, cover and sidepods. */
export type Design = Partial<Record<Chart | 'body', (b: Brush) => void>> & { plate?: Plate }

/** Everything about one half of the sheet. */
function brush(ctx: CanvasRenderingContext2D, part: Chart, side: 1 | -1): Brush {
  const { w, h, along: [from, to], up: [low, high] } = LAYOUT[part]
  const [sx, sy] = [w / (to - from), h / (high - low)]
  const px = ([a, u]: Point): Point => [(a - from) * sx, (high - u) * sy]
  const trace = (points: Point[], smooth: boolean, closed: boolean) => {
    const p = points.map(px)
    ctx.beginPath()
    ctx.moveTo(...p[0])
    if (!smooth) for (const q of p.slice(1)) ctx.lineTo(...q)
    else {
      const at = (i: number) => (closed ? p[(i + p.length) % p.length] : p[Math.min(p.length - 1, Math.max(0, i))])
      for (let i = 0; i < (closed ? p.length : p.length - 1); i++) {
        const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
        ctx.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1])
      }
    }
    if (closed) ctx.closePath()
  }
  const b: Brush = {
    part, side,
    fill(color) {
      ctx.fillStyle = inkOf(color)
      ctx.fillRect(-4, -4, w + 8, h + 8)
    },
    shape(color, points, smooth = false) {
      ctx.fillStyle = inkOf(color)
      trace(points, smooth, true)
      ctx.fill()
    },
    line(color, width, points, smooth = true) {
      ctx.strokeStyle = inkOf(color)
      ctx.lineWidth = width * sy
      ctx.lineJoin = 'round'
      trace(points, smooth, false)
      ctx.stroke()
    },
    stripe(color, thick, thin, points) {
      const curve = new THREE.CatmullRomCurve3(points.map(([a, u]) => new THREE.Vector3(a, u, 0)), false, 'centripetal')
      const many = points.length * 8
      const [upper, lower]: Point[][] = [[], []]
      for (let i = 0; i <= many; i++) {
        const [p, t] = [curve.getPoint(i / many), curve.getTangent(i / many)]
        const half = (thick + (thin - thick) * (i / many)) / 2
        upper.push([p.x - t.y * half, p.y + t.x * half])
        lower.unshift([p.x + t.y * half, p.y - t.x * half])
      }
      b.shape(color, [...upper, ...lower])
    },
    fade(one, two, start, end, points, smooth = false) {
      const blend = ctx.createLinearGradient(...px(start), ...px(end))
      blend.addColorStop(0, inkOf(one))
      blend.addColorStop(1, inkOf(two))
      ctx.fillStyle = blend
      if (!points) return ctx.fillRect(-4, -4, w + 8, h + 8)
      trace(points, smooth, true)
      ctx.fill()
    },
    round(color, at, radius) {
      ctx.fillStyle = inkOf(color)
      ctx.beginPath()
      ctx.ellipse(...px(at), radius * sx, radius * sy, 0, 0, Math.PI * 2)
      ctx.fill()
    },
    word(name, { at, wide, tall, color, second = color, outline, heavy = 0.06, climb = 0, style }) {
      const all: Record<string, Brand> = { ...TITLES, ...PARTNERS }
      ctx.save()
      ctx.translate(...px(at))
      // On the right the nose points the other way, so the sheet lies there as in a mirror. Words are turned back.
      const wing = part === 'frontWing' || part === 'rearWing'
      ctx.scale(wing ? 1 : side, wing ? -side : 1)
      ctx.rotate(wing ? Math.PI / 2 : (-climb * side * Math.PI) / 180)
      const [sx, sy] = wing ? [h / (high - low), w / (to - from)] : [w / (to - from), h / (high - low)]
      drawBrand(ctx, { ...(all[name] ?? { name, weight: 800 }), ...style }, (-wide / 2) * sx, (-tall / 2) * sy, wide * sx, tall * sy, inkOf(color), inkOf(second), outline ? { color: inkOf(outline), width: heavy } : undefined)
      ctx.restore()
    },
    tile([a0, u0], [a1, u1], [da, du], draw) {
      for (let row = 0; u0 + row * du <= u1; row++) for (let column = 0; a0 + column * da <= a1; column++) draw([a0 + column * da, u0 + row * du], column, row)
    },
  }
  return b
}

/** Draws a sheet part by part, so that the work can be spread over several frames. */
export function* drawSheet(ctx: CanvasRenderingContext2D, design: Design): Generator<void, void> {
  ctx.fillStyle = CARBON
  ctx.fillRect(0, 0, SHEET, SHEET)
  for (const side of [1, -1] as const) {
    for (const [part, { x, y, w, h }] of Object.entries(LAYOUT) as [Chart, (typeof LAYOUT)[Chart]][]) {
      const paint = [(FLANK as readonly string[]).includes(part) ? design.body : undefined, design[part]]
      ctx.save()
      ctx.translate(x, y + (side < 0 ? SHEET / 2 : 0))
      // A little over the edge, so that a smaller copy does not pull in its neighbour.
      ctx.beginPath()
      ctx.rect(-2, -2, w + 4, h + 4)
      ctx.clip()
      for (const draw of paint) draw?.(brush(ctx, part, side))
      ctx.restore()
      yield
    }
  }
}

/** Phones and tablets have less memory to give. */
export const HANDHELD = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
/** Sheets in full size that there is room for at once. */
const LARGE = HANDHELD ? 2 : 3
/** How long a step may draw, in milliseconds. */
const SLICE = 3
/** Steps that a car has to stay close before it gets a large sheet, and without any close car until the large ones are let go. */
const [SETTLE, LINGER] = [20, 900]

const room = (size: number, layers: number) => {
  const map = new THREE.DataArrayTexture(size > 1 ? null : new Uint8Array(4), size, size, layers)
  map.colorSpace = THREE.SRGBColorSpace
  if (size > 1) {
    map.minFilter = THREE.LinearMipmapLinearFilter
    map.magFilter = THREE.LinearFilter
    map.generateMipmaps = true
    map.anisotropy = 8
    // Only the room for it is made now. The layers follow.
    map.source.dataReady = false
  }
  map.needsUpdate = true
  return map
}

/**
 * The sheets of one race on the graphics card. Every design is there in half size, and the few cars right in
 * front of the camera have theirs in full size too. They are drawn a part at a time, the nearest cars first.
 */
export class LiverySheets {
  /** The textures as the shader reads them. The large one is only there while a car is close. */
  readonly small: { value: THREE.DataArrayTexture }
  readonly large: { value: THREE.DataArrayTexture }
  /** For each car the layers that hold its livery, the small and the large one, or -1 where there is none. */
  readonly layerOf: Float32Array
  private readonly designs: Design[]
  private readonly wanted: number[]
  private readonly done = new Set<number>()
  /** The design in each layer of the large texture. */
  private held: number[] = []
  private readonly seats: number
  private readonly waited = new Map<number, number>()
  private idle = 0
  private canvas?: HTMLCanvasElement
  private half?: HTMLCanvasElement
  private job?: { design: number; seat: number; rest: number; work: Generator<void, void> }

  constructor(designs: (Design | undefined)[]) {
    this.designs = typeof document === 'undefined' ? [] : [...new Set(designs.filter((d) => d !== undefined))]
    this.wanted = designs.map((d) => (d ? this.designs.indexOf(d) : -1))
    this.layerOf = new Float32Array(Math.max(1, designs.length) * 2).fill(-1)
    this.seats = Math.min(LARGE, this.designs.length)
    this.small = { value: this.designs.length ? room(SHEET / 2, this.designs.length) : room(1, 1) }
    this.large = { value: room(1, 1) }
  }

  /** Draws the next bit, if anything is missing. Called about once a frame with the cars drawn in detail and those right in front, nearest first. */
  step(renderer: THREE.WebGLRenderer, near: number[] = [], close: number[] = []): boolean {
    if (!this.designs.length) return false
    const of = (cars: number[]) => [...new Set(cars.map((car) => this.wanted[car]).filter((d) => d >= 0))]
    const front = of(close).slice(0, this.seats)
    this.keep(front)
    this.job ??= this.next(of(near), front)
    if (!this.job) return false
    if (this.job.rest-- > 0) return true
    const until = performance.now() + SLICE
    do {
      if (!this.job.work.next().done) continue
      this.put(renderer, this.job)
      this.job = undefined
    } while (this.job && performance.now() < until)
    return true
  }

  /** What to draw next: small sheets for the cars in view, so that none has to wait for its colours, then large ones, then the rest. */
  private next(near: number[], front: number[]) {
    const missing = (list: Iterable<number>) => [...list].find((d) => !this.done.has(d))
    const first = missing(near)
    const large = first === undefined ? front.find((d) => !this.held.includes(d) && this.waited.get(d)! >= SETTLE) : undefined
    const small = first ?? (large === undefined ? missing(this.designs.keys()) : undefined)
    const design = small ?? large
    if (design === undefined) return
    const free = Array.from({ length: this.seats }, (_, seat) => seat).find((seat) => !front.includes(this.held[seat]))
    this.canvas ??= Object.assign(document.createElement('canvas'), { width: SHEET, height: SHEET })
    const ctx = this.canvas.getContext('2d')
    if (!ctx || (small === undefined && free === undefined)) return
    if (small === undefined) {
      // Whoever had the place goes back to a small sheet, a frame or more before the picture changes.
      this.held[free!] = -1
      this.seat()
    }
    return { design, seat: small === undefined ? free! : -1, rest: small === undefined ? 3 : 0, work: drawSheet(ctx, this.designs[design]) }
  }

  private put(renderer: THREE.WebGLRenderer, { design, seat }: { design: number; seat: number }) {
    let picture = this.canvas!
    if (seat < 0) {
      picture = this.half ??= Object.assign(document.createElement('canvas'), { width: SHEET / 2, height: SHEET / 2 })
      const ctx = picture.getContext('2d')!
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(this.canvas!, 0, 0, SHEET / 2, SHEET / 2)
    } else if (this.large.value.image.width === 1) {
      this.large.value.dispose()
      this.large.value = room(SHEET, this.seats)
    }
    // A new texture each time, as one that is already on the card would be copied from there.
    const from = new THREE.Texture(picture)
    renderer.copyTextureToTexture(from, seat < 0 ? this.small.value : this.large.value, null, new THREE.Vector3(0, 0, seat < 0 ? design : seat))
    from.dispose()
    if (seat < 0) this.done.add(design)
    else this.held[seat] = design
    this.seat()
    if (this.done.size === this.designs.length) this.half = undefined
  }

  /** Tells the shader where the livery of each car is. */
  private seat() {
    this.wanted.forEach((d, car) => {
      if (d < 0) return
      if (this.done.has(d)) this.layerOf[car * 2] = d
      this.layerOf[car * 2 + 1] = this.held.indexOf(d)
    })
  }

  /** Counts how long cars have been close, and lets go of the large sheets when none has been for a while. */
  private keep(front: number[]) {
    for (const d of this.waited.keys()) if (!front.includes(d)) this.waited.delete(d)
    for (const d of front) this.waited.set(d, (this.waited.get(d) ?? 0) + 1)
    this.idle = front.length ? 0 : this.idle + 1
    if (this.idle < LINGER || !this.held.length || this.job) return
    this.large.value.dispose()
    this.large.value = room(1, 1)
    this.held = []
    this.canvas = undefined
    this.seat()
  }

  /** Draws all that is missing at once, for a still picture. */
  finish(renderer: THREE.WebGLRenderer, near: number[], close: number[]) {
    for (let i = 0; i < SETTLE; i++) this.keep([...new Set(close.map((car) => this.wanted[car]).filter((d) => d >= 0))].slice(0, this.seats))
    while (this.step(renderer, near, close));
  }

  dispose() {
    this.small.value.dispose()
    this.large.value.dispose()
    this.canvas = this.half = this.job = undefined
  }
}
