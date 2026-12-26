import * as THREE from 'three'
import type { GroundLook } from './env-ground'
import { random } from './textures'
import type { Theme } from './theme'
import { undersides } from './underside'

/**
 * What the fronts in `facades.ts` are painted with. Every picture is one bay wide and one storey
 * high, so a wall of any size is whole windows and nothing is squashed or cut off. The pictures
 * hold no colours: red is light and shade, green is where the trim goes, blue is where the window
 * frames go, and alpha is glass, or a hole in the ones that are cut out. So one picture serves
 * yellow walls with white trim as well as grey stone.
 */

const SIZE = 256

type Shape = 'flat' | 'round' | 'low' | 'point' | 'ogee' | 'oval'

/** Draws one picture, with x to the right and y down, both from 0 to 256. */
class Brush {
  /** `glazed` is off for what never has a hole, which is quicker to draw. */
  constructor(readonly ctx: CanvasRenderingContext2D, readonly holes: CanvasRenderingContext2D, readonly next: () => number, private readonly glazed = true) {}

  /** Both canvases that a stroke goes to, with the ink for each. */
  private on(ink: string) {
    return (this.glazed ? [[this.ctx, ink], [this.holes, '#000']] : [[this.ctx, ink]]) as [CanvasRenderingContext2D, string][]
  }

  /** Light from 0 to 255, then how much of it is trim and how much is window frame. */
  private ink(light: number, trim = 0, frame = 0) {
    return `rgb(${light},${trim * 255},${frame * 255})`
  }

  private outline(ctx: CanvasRenderingContext2D, shape: Shape, x: number, y: number, w: number, h: number) {
    const [m, r, b] = [x + w / 2, x + w, y + h]
    ctx.beginPath()
    if (shape === 'oval') ctx.ellipse(m, y + h / 2, w / 2, h / 2, 0, 0, 7)
    else {
      const rise = { flat: 0, round: w / 2, low: w * 0.16, point: w * 0.72, ogee: w * 0.72, oval: 0 }[shape]
      ctx.moveTo(x, b)
      ctx.lineTo(x, y + rise)
      if (shape === 'round') ctx.arc(m, y + rise, w / 2, Math.PI, 0)
      else if (shape === 'low') ctx.quadraticCurveTo(m, y - rise, r, y + rise)
      else if (shape === 'point') {
        ctx.quadraticCurveTo(x, y + rise * 0.35, m, y)
        ctx.quadraticCurveTo(r, y + rise * 0.35, r, y + rise)
      } else if (shape === 'ogee') {
        ctx.bezierCurveTo(x - w * 0.08, y + rise * 0.3, m - w * 0.06, y + rise * 0.42, m, y)
        ctx.bezierCurveTo(m + w * 0.06, y + rise * 0.42, r + w * 0.08, y + rise * 0.3, r, y + rise)
      } else {
        ctx.lineTo(x, y)
        ctx.lineTo(r, y)
      }
      ctx.lineTo(r, b)
    }
    ctx.closePath()
  }

  /** A plain patch that also closes any hole or glass under it. */
  box(light: number, x: number, y: number, w: number, h: number, trim = 0, frame = 0) {
    this.shape('flat', light, x, y, w, h, trim, frame)
  }

  shape(shape: Shape, light: number, x: number, y: number, w: number, h: number, trim = 0, frame = 0) {
    for (const [ctx, ink] of this.on(this.ink(light, trim, frame))) {
      this.outline(ctx, shape, x, y, w, h)
      ctx.fillStyle = ink
      ctx.fill()
    }
  }

  /** Shade laid over what is there: below 0 darkens and above 0 lightens. */
  tone(by: number, x: number, y: number, w: number, h: number) {
    const { ctx } = this
    ctx.globalCompositeOperation = by < 0 ? 'multiply' : 'lighter'
    const v = Math.round(by < 0 ? 255 * (1 + by) : 255 * by)
    ctx.fillStyle = by < 0 ? `rgb(${v},255,255)` : `rgb(${v},0,0)`
    ctx.fillRect(x, y, w, h)
    ctx.globalCompositeOperation = 'source-over'
  }

  /** Glass, or a hole in a picture that is cut out. */
  hole(shape: Shape, x: number, y: number, w: number, h: number) {
    this.outline(this.ctx, shape, x, y, w, h)
    this.ctx.fillStyle = this.ink(200)
    this.ctx.fill()
    this.outline(this.holes, shape, x, y, w, h)
    this.holes.fillStyle = '#fff'
    this.holes.fill()
  }

  line(points: [number, number][], thick: number, light: number, trim = 0, frame = 0) {
    for (const [ctx, ink] of this.on(this.ink(light, trim, frame))) {
      ctx.beginPath()
      points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
      ctx.lineWidth = thick
      ctx.lineJoin = 'round'
      ctx.strokeStyle = ink
      ctx.stroke()
    }
  }

  /** A small shape between some points. */
  leaf(points: [number, number][], light: number) {
    for (const [ctx, ink] of this.on(this.ink(light))) {
      ctx.beginPath()
      points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
      ctx.fillStyle = ink
      ctx.fill()
    }
  }

  ring(x: number, y: number, r: number, thick: number, light: number, trim = 0, frame = 0, from = 0, to = 7) {
    for (const [ctx, ink] of this.on(this.ink(light, trim, frame))) {
      ctx.beginPath()
      ctx.arc(x, y, r, from, to)
      ctx.lineWidth = thick
      ctx.strokeStyle = ink
      ctx.stroke()
    }
  }

  /** A window: trim round it, set back into the wall, with a frame and bars. `edge` is how wide the trim is. */
  window(shape: Shape, x: number, y: number, w: number, h: number, { edge = 9, sill = true, bars = 1, cross = 0.3, dark = 0 } = {}) {
    if (edge) {
      this.shape(shape, 120, x - edge + 4, y - edge + 5, w + edge * 2, h + edge, 0.2)
      this.shape(shape, 244, x - edge, y - edge, w + edge * 2, h + edge, 1)
      this.shape(shape, 205, x - 3, y - 3, w + 6, h + 3, 1)
    }
    this.shape(shape, 60 - dark, x, y, w, h)
    this.shape(shape, 205, x + 3, y + 5, w - 5, h - 5, 0, 1)
    this.hole(shape, x + 7, y + 9, w - 13, h - 13)
    for (let i = 1; i <= bars; i++) this.box(215, x + (w * i) / (bars + 1) - 2, y + 7, 5, h - 9, 0, 1)
    if (cross) this.box(215, x + 4, y + h * cross, w - 7, 5, 0, 1)
    // The arch cuts the bars off at the top.
    if (shape !== 'flat' && shape !== 'oval') this.clip(shape, x, y, w, h, edge)
    if (sill) {
      this.box(250, x - edge - 4, y + h - 1, w + edge * 2 + 8, 8, 1)
      this.tone(-0.45, x - edge - 2, y + h + 7, w + edge * 2 + 6, 6)
    }
  }

  private clip(shape: Shape, x: number, y: number, w: number, h: number, edge: number) {
    for (const [ctx, ink] of this.on(this.ink(edge ? 236 : 226, edge ? 1 : 0))) {
      ctx.save()
      this.outline(ctx, shape, x, y, w, h)
      ctx.lineWidth = 5
      ctx.strokeStyle = ink
      ctx.stroke()
      ctx.restore()
    }
  }

  /** A moulding across the bay with a shadow under it. */
  course(y: number, high = 10, light = 246, x = 0, w = SIZE) {
    this.box(light, x, y, w, high, 1)
    this.tone(-0.18, x, y + high * 0.55, w, high * 0.45)
    this.tone(-0.4, x, y + high, w, 5)
    this.tone(-0.18, x, y + high + 5, w, 6)
  }

  gable(x: number, y: number, w: number, h: number) {
    for (const [by, light, trim] of [[5, 130, 0.2], [0, 246, 1]] as const) this.line([[x, y + h + by], [x + w / 2, y + by], [x + w, y + h + by], [x, y + h + by]], 9, light, trim)
  }

  speckle(count: number, by: number, big = 3) {
    for (let i = 0; i < count; i++) this.tone((this.next() - 0.6) * by, this.next() * SIZE, this.next() * SIZE, 1 + this.next() * big, 1 + this.next() * big)
  }

  /** Stones in rows, each with its own tone and a joint round it. */
  stones(rows: number, least: number, most: number, joint: number, deep: number, vary: number, uneven = 0) {
    let y = 0
    for (let r = 0; r < rows; r++) {
      const high = r === rows - 1 ? SIZE - y : Math.round((SIZE / rows) * (1 + (this.next() - 0.5) * uneven))
      const shift = this.next() * most
      const cuts: number[] = []
      for (let x = 0; x < SIZE - least * 0.6;) {
        cuts.push(x)
        x += least + this.next() * (most - least)
      }
      cuts.forEach((c, i) => {
        const w = (cuts[i + 1] ?? SIZE) - c
        const light = 238 - this.next() * vary
        // The picture repeats, so a stone over the edge carries on at the other side.
        for (const o of [0, -SIZE]) {
          this.box(light, c + shift + o, y, w, high)
          this.tone(-deep, c + shift + o, y, joint, high)
          this.tone(deep * 0.25, c + shift + o + joint, y + joint, w - joint, 1.5)
        }
      })
      this.tone(-deep, 0, y, SIZE, joint)
      y += high
    }
  }
}

const wall = (b: Brush) => b.box(236, 0, 0, SIZE, SIZE)

/** One bay by one storey each. */
export const WINDOWS = {
  blank: wall,
  trim: (b: Brush) => b.box(240, 0, 0, SIZE, SIZE, 1),
  /** An upright window in a flat surround. */
  rect: (b: Brush) => {
    wall(b)
    b.window('flat', 80, 62, 96, 146)
  },
  /** The same without any trim, for backs and plain houses. */
  bare: (b: Brush) => {
    wall(b)
    b.window('flat', 82, 66, 92, 138, { edge: 0 })
  },
  /** A shelf on brackets over the window. */
  hood: (b: Brush) => {
    wall(b)
    b.window('flat', 82, 66, 92, 146)
    b.course(38, 13, 250, 58, 140)
    for (const x of [64, 180]) b.box(238, x, 51, 12, 24, 1)
    b.box(226, 74, 226, 108, 24, 1)
  },
  /** A small gable over the window. */
  gable: (b: Brush) => {
    wall(b)
    b.window('flat', 82, 72, 92, 142)
    b.gable(60, 28, 136, 28)
    b.box(226, 74, 226, 108, 24, 1)
  },
  round: (b: Brush) => {
    wall(b)
    b.window('round', 78, 40, 100, 170, { edge: 12, cross: 0.32 })
    b.shape('flat', 252, 119, 20, 18, 24, 1)
  },
  /** A round arch on half columns, under a hood that follows it. */
  arch: (b: Brush) => {
    wall(b)
    b.ring(128, 92, 76, 13, 150, 0.2, 0, Math.PI, 7)
    b.ring(128, 89, 74, 13, 248, 1, 0, Math.PI, 7)
    b.window('round', 80, 42, 96, 172, { edge: 9, cross: 0.29 })
    for (const x of [42, 198]) {
      b.box(232, x, 92, 16, 122, 1)
      b.tone(-0.22, x + 11, 92, 5, 122)
      b.box(250, x - 4, 84, 24, 10, 1)
    }
    b.box(252, 118, 6, 20, 32, 1)
  },
  /** Two narrow arches side by side. */
  arches: (b: Brush) => {
    wall(b)
    for (const x of [42, 134]) b.window('round', x, 56, 78, 152, { bars: 1, cross: 0.27, edge: 8 })
    b.box(240, 121, 98, 12, 112, 1)
    b.box(250, 116, 92, 22, 9, 1)
  },
  /** Three narrow arches. */
  triple: (b: Brush) => {
    wall(b)
    for (const x of [22, 98, 174]) b.window('round', x, 62, 60, 148, { bars: 0, cross: 0.24, edge: 7 })
  },
  /** An arch that comes to a point, in a square frame, as on the buildings in the Moorish manner. */
  moor: (b: Brush) => {
    wall(b)
    b.box(222, 48, 18, 160, 204, 1)
    b.tone(-0.25, 56, 26, 144, 190)
    b.window('ogee', 80, 44, 96, 170, { edge: 8, cross: 0.42 })
  },
  /** Two tall windows with a narrow pier between them. */
  pair: (b: Brush) => {
    wall(b)
    for (const x of [36, 138]) b.window('flat', x, 62, 82, 142, { edge: 7 })
  },
  /** A broad window in three parts, as the flats of the fifties have. */
  wide: (b: Brush) => {
    wall(b)
    b.window('flat', 48, 74, 160, 122, { edge: 5, bars: 2, cross: 0.28 })
  },
  /** Low windows of an attic or under the eaves. */
  small: (b: Brush) => {
    wall(b)
    b.window('flat', 84, 84, 88, 96, { edge: 8, cross: 0 })
  },
  /** Two or three low windows close together. */
  strip: (b: Brush) => {
    wall(b)
    for (const x of [24, 98, 172]) b.window('flat', x, 80, 60, 104, { edge: 5, bars: 0, cross: 0.3 })
  },
  bull: (b: Brush) => {
    wall(b)
    b.window('oval', 80, 72, 96, 112, { edge: 14, sill: false, cross: 0.5 })
  },
  /** Two arches with keystones over a sunk panel each, as wide as the wall between two broad pillars. */
  twin: (b: Brush) => {
    wall(b)
    for (const x of [36, 138]) {
      b.window('round', x, 36, 82, 146, { edge: 11, cross: 0.34 })
      b.shape('flat', 120, x + 33, 12, 18, 34, 1)
      b.shape('flat', 253, x + 31, 9, 18, 34, 1)
      b.tone(-0.34, x - 8, 204, 98, 40)
      b.box(232, x - 4, 209, 92, 35)
    }
    b.course(188, 8)
  },
  /** A curved hood on brackets with carving under it, and slim pillars at both sides of the window. */
  wreath: (b: Brush) => {
    wall(b)
    b.window('flat', 86, 84, 84, 134, { edge: 8, cross: 0.28 })
    for (const x of [54, 184]) {
      b.box(246, x, 78, 18, 142, 1)
      b.tone(-0.3, x + 13, 78, 5, 142)
      b.box(252, x - 4, 74, 26, 9, 1)
    }
    for (const [by, light, trim] of [[7, 120, 0.2], [0, 250, 1]] as const) b.ring(128, 128 + by, 104, 12, light, trim, 0, 3.99, 5.43)
    b.course(54, 10, 250, 44, 168)
    for (let i = 0; i < 7; i++) b.shape('oval', i % 2 ? 250 : 176, 88 + i * 11.4, 34 + Math.abs(i - 3) * 3, 13, 15, 1)
    b.box(228, 70, 230, 116, 20, 1)
  },
  /** The head of a pillar: two rows of leaves under scrolls and a slab. */
  capital: (b: Brush) => {
    b.box(172, 0, 0, SIZE, SIZE, 1)
    for (const [y, n, wide, high] of [[92, 4, 74, 120], [150, 5, 62, 106]]) for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n) * SIZE - wide / 2
      b.shape('point', 104, x - 3, y - 4, wide + 6, high + 4, 1)
      b.shape('point', 246, x + 4, y + 6, wide - 8, high, 1)
      b.line([[x + wide / 2, y + 20], [x + wide / 2, y + high]], 5, 150, 1)
      for (const side of [-1, 1]) for (let k = 1; k < 4; k++) b.line([[x + wide / 2, y + 24 + k * 22], [x + wide / 2 + side * wide * 0.34, y + 8 + k * 22]], 4, 168, 1)
    }
    for (const x of [44, 212]) {
      b.ring(x, 66, 27, 13, 250, 1)
      b.ring(x, 66, 10, 9, 236, 1)
    }
    b.box(252, 0, 0, SIZE, 26, 1)
    b.tone(-0.4, 0, 26, SIZE, 9)
  },
  /** A shop in a square opening: glass to the ground and a fascia over it. */
  shop: (b: Brush) => {
    wall(b)
    b.box(90, 30, 52, 196, 204)
    b.box(196, 34, 56, 188, 26, 0, 1)
    b.hole('flat', 40, 90, 176, 156)
    b.box(190, 126, 88, 5, 168, 0, 1)
    b.box(150, 34, 244, 188, 12, 0, 1)
    b.course(30, 12)
  },
  /** A shop under a striped awning that hangs out over the pavement. */
  awning: (b: Brush) => {
    wall(b)
    b.box(90, 26, 60, 204, 196)
    b.hole('flat', 36, 118, 184, 126)
    for (const x of [92, 160]) b.box(190, x, 112, 5, 140, 0, 1)
    b.box(150, 30, 242, 196, 14, 0, 1)
    b.box(60, 24, 118, 208, 10)
    for (let i = 0; i < 9; i++) {
      const x = 18 + i * 24.4
      b.box(i % 2 ? 236 : 214, x, 54, 24.5, 58, i % 2, 1 - (i % 2))
      b.shape('oval', i % 2 ? 214 : 190, x, 104, 24.5, 18, i % 2, 1 - (i % 2))
    }
    b.tone(-0.12, 18, 88, 220, 24)
    b.course(30, 12)
  },
  /** The way into the flats: a pair of wooden doors between flat pillars, under a shelf. */
  entry: (b: Brush) => {
    wall(b)
    for (const x of [40, 192]) {
      b.box(246, x, 62, 24, 194, 1)
      b.tone(-0.25, x + 18, 74, 6, 182)
      b.box(252, x - 5, 58, 34, 14, 1)
    }
    b.box(70, 64, 72, 128, 184)
    b.hole('flat', 74, 80, 108, 40)
    b.box(200, 125, 78, 5, 44, 0, 1)
    b.box(168, 70, 126, 116, 130, 0, 1)
    for (const x of [76, 131]) for (const y of [134, 194]) {
      b.box(120, x, y, 49, 52, 0, 1)
      b.box(190, x + 6, y + 6, 37, 40, 0, 1)
    }
    b.box(50, 126, 126, 3, 130, 0, 1)
    b.course(36, 16)
  },
  /** A closed shop behind a roller shutter. */
  shutter: (b: Brush) => {
    wall(b)
    b.box(90, 34, 58, 188, 198)
    b.box(214, 40, 62, 176, 190, 0.6)
    for (let y = 66; y < 250; y += 8) b.tone(-0.26, 40, y, 176, 3)
    b.box(175, 36, 58, 184, 14, 0, 1)
    b.course(30, 12)
  },
  /** Two windows over a base of big stones, where there is no shop. */
  plinth: (b: Brush) => {
    wall(b)
    for (const x of [34, 142]) {
      b.window('low', x, 62, 78, 112, { edge: 8, bars: 1, cross: 0.32 })
      for (let i = 1; i < 6; i++) b.box(120, x + i * 13, 70, 2.5, 100, 0, 1)
    }
    b.course(196, 10)
    for (const y of [214, 236]) b.tone(-0.24, 0, y, SIZE, 3)
    for (const x of [30, 118, 206]) b.tone(-0.24, x, 206, 3, 50)
  },
  /** An arch with a panelled door in it and a fan of glass above. */
  archDoor: (b: Brush) => {
    wall(b)
    b.window('round', 52, 34, 152, 222, { edge: 16, sill: false, cross: 0.36, bars: 3 })
    b.box(232, 58, 116, 26, 140, 1)
    b.box(232, 172, 116, 26, 140, 1)
    b.box(160, 84, 116, 88, 140, 0, 1)
    for (const x of [90, 131]) for (const y of [126, 190]) b.box(112, x, y, 35, 54, 0, 1)
    b.box(50, 127, 116, 3, 140, 0, 1)
    b.box(252, 116, 8, 24, 34, 1)
  },
  /** An arched shop window with a small round awning. */
  archAwning: (b: Brush) => {
    wall(b)
    b.window('round', 40, 32, 176, 224, { edge: 14, sill: false, cross: 0, bars: 2 })
    for (let i = 0; i < 8; i++) b.box(i % 2 ? 236 : 205, 40 + i * 22, 104, 22, 34, i % 2, 1 - (i % 2))
    b.box(50, 44, 138, 168, 9)
    b.box(252, 116, 8, 24, 34, 1)
  },
  /** A square shop under a heavy beam, with a fan of glass in the arch above. */
  fan: (b: Brush) => {
    wall(b)
    b.window('round', 38, 14, 180, 112, { edge: 13, sill: false, cross: 0, bars: 0 })
    for (const turn of [0.55, 1.1, 1.57, 2.04, 2.59]) b.line([[128 - Math.cos(turn) * 34, 118 - Math.sin(turn) * 34], [128 - Math.cos(turn) * 88, 118 - Math.sin(turn) * 88]], 5, 205, 0, 1)
    b.ring(128, 118, 34, 6, 205, 0, 1, Math.PI, 7)
    b.box(110, 38, 134, 180, 122)
    b.hole('flat', 48, 148, 160, 108)
    for (const x of [98, 152]) b.box(196, x, 146, 6, 110, 0, 1)
    b.course(118, 15, 250, 20, 216)
    b.shape('flat', 253, 112, 2, 32, 34, 1)
  },
  /** Three narrow doors side by side, each with a round head. */
  stalls: (b: Brush) => {
    wall(b)
    for (const x of [16, 96, 176]) b.window('round', x, 52, 64, 204, { edge: 9, sill: false, cross: 0.24, bars: 1 })
    for (const x of [82, 162]) b.box(250, x, 82, 12, 8, 1)
    b.course(20, 14)
  },
  /** A shop behind half columns that carry a plain beam. */
  pillars: (b: Brush) => {
    wall(b)
    b.box(90, 14, 74, 228, 182)
    for (const [x, w] of [[24, 62], [170, 62]]) {
      b.hole('flat', x, 84, w, 128)
      b.box(176, x, 216, w, 40, 0, 1)
      b.box(196, x, 116, w, 5, 0, 1)
    }
    b.hole('flat', 104, 84, 48, 34)
    b.box(158, 102, 122, 52, 134, 0, 1)
    b.box(60, 127, 122, 3, 134, 0, 1)
    for (const x of [-10, 84, 154, 246]) {
      b.box(248, x, 74, 18, 182, 1)
      b.tone(-0.3, x + 12, 74, 6, 182)
      b.box(253, x - 4, 70, 26, 10, 1)
    }
    b.box(240, 0, 44, SIZE, 26, 1)
    b.course(30, 13)
  },
  /** A shop in a round arch. */
  shopArch: (b: Brush) => {
    wall(b)
    b.window('round', 40, 32, 176, 224, { edge: 14, sill: false, cross: 0.4, bars: 2 })
    b.box(252, 116, 8, 24, 34, 1)
  },
  /** A low arch over a cellar shop or a yard door. */
  shopLow: (b: Brush) => {
    wall(b)
    b.window('low', 44, 66, 168, 190, { edge: 11, sill: false, cross: 0.32, bars: 3 })
  },
  /** A tall wooden door in an arch. */
  door: (b: Brush) => {
    wall(b)
    b.window('round', 68, 30, 120, 226, { edge: 14, sill: false, cross: 0.33 })
    b.box(140, 76, 112, 104, 144, 0, 1)
    for (const x of [82, 132]) for (const y of [122, 192]) b.box(105, x, y, 42, 54, 0, 1)
    b.box(60, 126, 112, 3, 144, 0, 1)
  },
  /** A carved door in a tall square frame with an arch that comes to a point. */
  portal: (b: Brush) => {
    wall(b)
    b.box(150, 24, 8, 212, 248, 0.2)
    b.box(244, 20, 4, 212, 252, 1)
    for (let i = 0; i < 26; i++) for (const x of [28, 206]) b.tone(i % 2 ? -0.2 : 0.05, x, 14 + i * 9.4, 18, 7)
    b.shape('point', 110, 56, 30, 144, 226)
    b.box(120, 74, 126, 108, 130, 0, 1)
    b.box(60, 126, 126, 4, 130, 0, 1)
    b.hole('point', 78, 62, 100, 60)
  },
  /** A tall gothic window with stone tracery. */
  gothic: (b: Brush) => {
    wall(b)
    b.shape('point', 120, 36, 8, 192, 244, 0.2)
    b.shape('point', 246, 32, 4, 192, 244, 1)
    b.shape('point', 70, 48, 22, 160, 226)
    for (const x of [54, 107, 160]) b.hole('point', x, 96, 44, 148)
    b.shape('oval', 238, 92, 36, 72, 66, 1)
    b.hole('oval', 100, 44, 56, 50)
    b.line([[128, 40], [128, 98]], 6, 238, 1)
    b.line([[98, 69], [158, 69]], 6, 238, 1)
    b.box(250, 28, 244, 200, 12, 1)
  },
  /** A round window with four leaves, over a pair of pointed lights. */
  leaf: (b: Brush) => {
    wall(b)
    b.shape('oval', 130, 62, 6, 140, 124, 0.2)
    b.shape('oval', 246, 58, 2, 140, 124, 1)
    for (const [x, y] of [[-22, 0], [22, 0], [0, -20], [0, 20]]) b.hole('oval', 128 + x - 24, 64 + y - 22, 48, 44)
    for (const x of [34, 134]) b.window('point', x, 118, 88, 138, { edge: 7, sill: false, bars: 1, cross: 0 })
  },
  /** Low arched windows in a row right under the cornice. */
  under: (b: Brush) => {
    wall(b)
    for (const x of [16, 78, 140, 202]) b.window('round', x + 2, 92, 34, 96, { edge: 5, sill: false, bars: 0, cross: 0 })
    b.course(196, 8)
  },
  /** Small arches on brackets, as under the cornice of a tower. */
  fringe: (b: Brush) => {
    wall(b)
    for (let x = 0; x < 256; x += 32) {
      b.shape('round', 120, x + 5, 70, 22, 150)
      b.box(246, x - 5, 160, 10, 60, 1)
    }
    b.course(28, 22)
  },
  /** Pairs of small square holes high up in a castle wall. */
  slits: (b: Brush) => {
    wall(b)
    for (const x of [58, 96, 186, 224]) {
      b.box(120, x - 2, 40, 22, 26)
      b.box(26, x, 44, 16, 20)
    }
  },
  /** One round-headed opening in the top of a tower. */
  niche: (b: Brush) => {
    wall(b)
    b.shape('low', 130, 92, 40, 72, 150)
    b.shape('low', 24, 100, 56, 58, 130)
  },
  /** A gateway in a castle wall, with an arch that only just comes to a point. */
  gate: (b: Brush) => {
    wall(b)
    b.shape('point', 205, 26, 8, 204, 250)
    b.shape('point', 120, 40, 26, 176, 232)
    b.shape('point', 34, 50, 40, 156, 218)
  },
  /** Flats with a deep balcony between two walls. */
  porch: (b: Brush) => {
    wall(b)
    b.box(105, 34, 34, 188, 204)
    b.tone(-0.4, 34, 34, 188, 40)
    b.window('flat', 60, 70, 60, 150, { edge: 0, sill: false, bars: 0 })
    b.window('flat', 134, 70, 62, 110, { edge: 0, sill: false, bars: 1 })
    b.box(246, 30, 160, 196, 10, 1)
    for (let x = 38; x < 220; x += 13) b.box(226, x, 170, 6, 56, 1)
    b.box(240, 30, 226, 196, 12, 1)
  },
  /** A wooden balcony closed in with glass, over a panelled front. */
  glazed: (b: Brush) => {
    b.box(170, 0, 0, SIZE, SIZE, 0, 1)
    b.box(205, 0, 0, SIZE, 14, 0, 1)
    for (let i = 0; i < 5; i++) {
      const x = i * 51.2 + 5
      b.hole('flat', x, 24, 42, 30)
      b.hole('flat', x, 62, 42, 96)
      b.box(196, x + 19, 24, 4, 134, 0, 1)
      b.box(135, x + 2, 172, 38, 64, 0, 1)
      b.box(185, x + 8, 180, 26, 48, 0, 1)
    }
    b.box(215, 0, 158, SIZE, 7, 0, 1)
    b.box(110, 0, 244, SIZE, 12, 0, 1)
  },
  /** Office windows in a grid of thin piers. */
  office: (b: Brush) => {
    wall(b)
    for (const x of [14, 134]) {
      b.box(110, x, 50, 110, 152)
      b.box(200, x + 3, 53, 104, 146, 0, 1)
      b.hole('flat', x + 8, 58, 94, 136)
      b.box(200, x + 52, 56, 5, 140, 0, 1)
    }
    b.box(214, 0, 212, SIZE, 10)
  },
  /** A curtain wall: glass from edge to edge. */
  curtain: (b: Brush) => {
    b.box(120, 0, 0, SIZE, SIZE, 0, 1)
    for (let x = 0; x < 4; x++) {
      b.hole('flat', x * 64 + 3, 8, 58, 176)
      b.box(74 + (x % 2) * 8, x * 64 + 3, 192, 58, 58, 0, 0.3)
    }
  },
  /** Bands of windows between bands of wall. */
  band: (b: Brush) => {
    wall(b)
    b.box(70, 0, 66, SIZE, 116)
    for (const x of [2, 66, 130, 194]) b.hole('flat', x, 72, 58, 104)
    b.tone(-0.35, 0, 182, SIZE, 6)
  },
  /** A louvred screen of upright fins, or blinds over tall windows. */
  fins: (b: Brush) => {
    wall(b)
    b.box(70, 60, 30, 136, 200)
    for (let y = 34; y < 226; y += 9) b.box(150, 64, y, 128, 5, 0, 1)
    b.box(246, 124, 30, 8, 200, 1)
  },
  /** A dormer: a low window with a curved hood that fills the picture. */
  dormer: (b: Brush) => {
    b.box(226, 0, 0, SIZE, SIZE, 1)
    b.window('round', 58, 44, 140, 190, { edge: 16, cross: 0.35, bars: 1 })
    b.course(236, 14)
  },
  // What follows is cut out: the holes in these are open.
  /** An arch of an arcade or a loggia, on square piers. */
  openArch: (b: Brush) => {
    wall(b)
    b.shape('round', 246, 22, 14, 212, 242, 1)
    b.box(236, 0, 118, 40, 138)
    b.box(236, 216, 118, 40, 138)
    b.box(248, 0, 108, 44, 12, 1)
    b.box(248, 212, 108, 44, 12, 1)
    b.box(252, 116, 2, 24, 30, 1)
    b.hole('round', 40, 32, 176, 224)
  },
  /** The same with an arch that comes to a point. */
  openMoor: (b: Brush) => {
    wall(b)
    b.box(214, 18, 6, 220, 140, 1)
    b.shape('ogee', 250, 26, 16, 204, 240, 1)
    b.box(236, 0, 140, 38, 116)
    b.box(236, 218, 140, 38, 116)
    b.box(250, 0, 132, 44, 10, 1)
    b.box(250, 212, 132, 44, 10, 1)
    b.hole('ogee', 42, 32, 172, 224)
  },
  /** Slim arches, three to a bay, over a rail. */
  openThree: (b: Brush) => {
    wall(b)
    for (let i = 0; i < 3; i++) {
      const x = i * 85.3 + 9
      b.shape('round', 248, x - 5, 42, 77, 214, 1)
      b.hole('round', x + 4, 52, 59, 204)
    }
    b.box(246, 0, 196, SIZE, 9, 1)
    for (let x = 3; x < 256; x += 16) b.box(225, x, 205, 8, 41, 1)
    b.box(240, 0, 246, SIZE, 10, 1)
  },
  /** A ragged tuft of leaves that thins out to nothing before it reaches the edge of the picture. */
  ivy: (b: Brush) => {
    b.hole('flat', 0, 0, SIZE, SIZE)
    for (let i = 0; i < 900; i++) {
      const a = b.next() * 6.3
      // Shoots hang out below and at the sides, further than leaves grow between them.
      const reach = 76 + 26 * Math.sin(a * 3 + 1) + 16 * Math.sin(a * 7)
      const far = Math.pow(b.next(), 0.6) * Math.min(114, reach)
      const [x, y, size] = [128 + Math.cos(a) * far, 128 + Math.sin(a) * far, 9 + b.next() * 9]
      const light = 80 + b.next() * 165 * (i < 400 ? 0.7 : 1)
      const turn = b.next() * 6.3
      const at = (t: number, r: number): [number, number] => [x + Math.cos(turn + t) * r, y + Math.sin(turn + t) * r]
      b.leaf([at(0, size), at(1.2, size * 0.5), at(2.2, size * 0.75), at(4.1, size * 0.75), at(5.1, size * 0.5)], light)
    }
  },
  /** Columns under a beam. */
  openPosts: (b: Brush) => {
    b.hole('flat', 0, 0, SIZE, SIZE)
    b.box(244, 0, 0, SIZE, 34, 1)
    b.tone(-0.35, 0, 26, SIZE, 8)
    for (const x of [-20, 236]) {
      b.box(240, x, 34, 40, 222, 1)
      b.tone(-0.28, x + 28, 46, 12, 200)
    }
    b.box(252, -26, 34, 52, 14, 1)
    b.box(252, 230, 34, 52, 14, 1)
  },
  /** An iron rail, two metres of it. */
  rail: (b: Brush) => {
    b.hole('flat', 0, 0, SIZE, SIZE)
    b.box(200, 0, 4, SIZE, 16, 0, 1)
    b.box(200, 0, 224, SIZE, 14, 0, 1)
    b.box(180, 0, 60, SIZE, 9, 0, 1)
    for (let x = 10; x < 256; x += 32) {
      b.box(185, x, 18, 11, 210, 0, 1)
      b.ring(x + 21, 118, 13, 7, 175, 0, 1)
      b.ring(x + 21, 158, 13, 7, 175, 0, 1)
    }
  },
  /** A stone rail of small round posts, two metres of it. */
  posts: (b: Brush) => {
    b.hole('flat', 0, 0, SIZE, SIZE)
    b.box(250, 0, 0, SIZE, 38, 1)
    b.tone(-0.35, 0, 30, SIZE, 8)
    b.box(236, 0, 210, SIZE, 46, 1)
    for (let x = 0; x < 256; x += 42.67) {
      b.box(238, x + 12, 38, 18, 174, 1)
      b.shape('oval', 246, x + 6, 100, 30, 84, 1)
    }
  },
} satisfies Record<string, (b: Brush) => void>

/** What the wall itself is made of. Drawn at a fixed size, so stones are the same on every building. */
const FINISHES = {
  /** Paint on plaster, a little uneven. */
  render: [6, (b: Brush) => {
    wall(b)
    b.speckle(500, 0.05, 26)
    for (let i = 0; i < 16; i++) b.tone(-0.05, b.next() * 256, b.next() * 120, 3 + b.next() * 12, 60 + b.next() * 130)
  }],
  /** Sawn stone in even courses of about 35 cm. */
  ashlar: [3.3, (b: Brush) => {
    b.stones(12, 30, 62, 1.4, 0.1, 22)
    b.speckle(700, 0.09)
  }],
  /** Heavy blocks with deep joints, as on ground floors. */
  rustic: [3.5, (b: Brush) => {
    b.stones(8, 56, 88, 3.4, 0.24, 14)
    b.speckle(700, 0.09)
  }],
  /** The old walls: small stones in uneven courses, worn and stained. */
  lime: [3.4, (b: Brush) => {
    b.stones(17, 16, 44, 1.8, 0.3, 74, 0.6)
    b.speckle(1500, 0.3, 5)
  }],
  /** Courses of two kinds of stone, one darker. */
  striped: [4, (b: Brush) => {
    b.stones(8, 44, 74, 1.6, 0.25, 14)
    for (let y = 0; y < 256; y += 64) b.tone(-0.22, 0, y, 256, 32)
  }],
  panels: [6, (b: Brush) => {
    wall(b)
    for (const x of [0, 128]) b.tone(-0.35, x, 0, 2, 256)
    for (const y of [0, 128]) b.tone(-0.35, 0, y, 256, 2)
    b.speckle(400, 0.05, 20)
  }],
  /** Sheet metal with standing seams. */
  metal: [3, (b: Brush) => {
    wall(b)
    for (let x = 0; x < 256; x += 43) {
      b.tone(-0.4, x + 4, 0, 4, 256)
      b.tone(0.08, x, 0, 4, 256)
    }
    b.speckle(300, 0.06, 20)
  }],
  tiles: [3, (b: Brush) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) b.box(236 - b.next() * 44, x * 16, y * 16, 16, 16)
    for (let y = 0; y < 16; y++) b.tone(-0.45, 0, y * 16, 256, 3)
    for (let x = 0; x < 16; x++) b.tone(-0.2, x * 16, 0, 2, 256)
  }],
  /** Creeper that covers a wall from top to bottom. */
  leaves: [3.2, (b: Brush) => {
    b.box(96, 0, 0, SIZE, SIZE)
    for (let i = 0; i < 1100; i++) {
      const [x, y, big] = [b.next() * 256, b.next() * 256, 7 + b.next() * 10]
      const light = 70 + b.next() * 175 * (1 - (i % 3) * 0.2)
      for (const o of [0, -SIZE]) b.shape('oval', light, x + o, y, big, big * 0.8)
    }
  }],
  gravel: [5, (b: Brush) => {
    wall(b)
    b.speckle(1500, 0.4, 5)
  }],
} satisfies Record<string, [metres: number, paint: (b: Brush) => void]>

export type Window = keyof typeof WINDOWS
export type Finish = keyof typeof FINISHES
const NAMES = Object.keys(WINDOWS) as Window[]
const WALLS = Object.keys(FINISHES) as Finish[]
const FIRST_OPEN = NAMES.indexOf('openArch')
/** Whether a picture has open holes instead of glass. */
export const isOpen = (w: Window) => NAMES.indexOf(w) >= FIRST_OPEN
/** Added to the number of a picture: a moulding between its storeys, and a flat roof. */
export const [BANDED, ROOFED] = [1024, 2048]
/** One number for a picture and what the wall round it is made of. */
export const surfaceOf = (w: Window, finish: Finish) => NAMES.indexOf(w) + 64 * WALLS.indexOf(finish)

/** Everything painted so far. Each picture is painted once, and only if a building wants it. */
let pictures: Uint8Array | null = null
const painted = new Set<number>()

function paint(wanted: Iterable<number>) {
  const all = [...NAMES.map((n) => WINDOWS[n]), ...WALLS.map((n) => FINISHES[n][1])]
  pictures ??= new Uint8Array(SIZE * SIZE * 4 * all.length)
  const out = pictures
  const layers = new Set<number>()
  for (const s of wanted) layers.add(s % 64).add(NAMES.length + Math.floor(s / 64))
  let [ctx, holes]: (CanvasRenderingContext2D | null)[] = [null, null]
  for (const layer of layers) {
    if (painted.has(layer)) continue
    painted.add(layer)
    if (!ctx || !holes) [ctx, holes] = [0, 1].map(() => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = SIZE
      return canvas.getContext('2d', { willReadFrequently: true })!
    })
    const glazed = layer < NAMES.length
    holes.fillStyle = '#000'
    holes.fillRect(0, 0, SIZE, SIZE)
    all[layer](new Brush(ctx, holes, random(layer + 7), glazed))
    const from = new Uint32Array(ctx.getImageData(0, 0, SIZE, SIZE).data.buffer)
    const cut = glazed ? new Uint32Array(holes.getImageData(0, 0, SIZE, SIZE).data.buffer) : null
    const to = new Uint32Array(out.buffer, layer * SIZE * SIZE * 4, SIZE * SIZE)
    // The first row of a texture array is its bottom.
    for (let y = 0; y < SIZE; y++) {
      const [row, at] = [y * SIZE, (SIZE - 1 - y) * SIZE]
      if (cut) for (let x = 0; x < SIZE; x++) to[at + x] = (from[row + x] & 0xffffff) | ((255 - (cut[row + x] & 255)) << 24)
      else to.set(from.subarray(row, row + SIZE), at)
    }
  }
  return out
}

/** `used` says which pictures the buildings have, as `surfaceOf` numbers them. */
export function frontMaterials(theme: Theme, wet: { value: number }, used: Iterable<number>, land?: Pick<GroundLook, 'photo' | 'photoArea'>) {
  const texture = new THREE.DataArrayTexture(paint(used) as Uint8Array<ArrayBuffer>, SIZE, SIZE, NAMES.length + WALLS.length)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 8
  texture.needsUpdate = true
  const lamps = { day: 0, dusk: 1.1, night: 2.4 }[theme.sky]
  const make = (open: boolean) => {
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 })
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { fronts: { value: texture }, wet }, land && { photo: land.photo, photoArea: land.photoArea })
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec3 kind;
          attribute vec3 spot;
          flat varying vec3 vKind;
          varying vec2 vCell;
          varying vec3 vSpot;`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = kind;\nvCell = uv;\nvSpot = spot;')
      shader.fragmentShader = undersides(shader.fragmentShader, 0.55)
        .replace('#include <common>', `#include <common>
          flat varying vec3 vKind;
          varying vec2 vCell;
          varying vec3 vSpot;
          uniform highp sampler2DArray fronts;
          uniform float wet;
          float pane = 0.0;
          ${land ? 'uniform sampler2D photo;\n          uniform vec4 photoArea;' : ''}
          const float across[${WALLS.length}] = float[](${WALLS.map((w) => FINISHES[w][0].toFixed(2)).join(', ')});
          float dice(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
          vec3 unpack(float c) { vec3 v = floor(mod(vec3(c / 65536.0, c / 256.0, c), 256.0)) / 255.0; return v * v; }`)
        .replace('#include <color_fragment>', `
          int code = int(vKind.x + 0.5);
          bool roofTop = code >= ${ROOFED};
          bool banded = !roofTop && code >= ${BANDED};
          code = code % ${BANDED};
          int made = code / 64;
          int which = code % 64;
          vec4 cell = texture(fronts, vec3(vCell, float(which)));
          ${open ? 'if (cell.a < 0.5) discard;' : 'pane = 1.0 - cell.a;'}
          float stone = texture(fronts, vec3(vSpot.xy / across[made], float(${NAMES.length} + made))).r;
          stone = mix(stone, 0.93, cell.g * 0.75);
          // Walls are darker and dirtier near the ground, and no two stretches are quite the same.
          float foot = smoothstep(-0.5, 2.6, vSpot.y);
          stone *= 0.97 + 0.03 * sin(vSpot.x * 0.41 + 2.0 * sin(vSpot.y * 0.33));
          float light = cell.r * stone;
          vec3 trim = unpack(vKind.y);
          vec3 frame = unpack(vKind.z);
          ${open ? '' : `// What stands out from the wall throws a shadow on what is below it, and windows lie deep in it.
          vec4 above = texture(fronts, vec3(vCell + vec2(0.012, 0.03), float(which)));
          float lip = pane * above.a;
          light *= 1.0 - 0.3 * smoothstep(0.5, 0.9, above.g) * (1.0 - smoothstep(0.1, 0.5, cell.g)) * cell.a;
          if (banded) {
            float up = fract(vCell.y);
            float soft = min(fwidth(vCell.y), 0.05);
            float ledge = smoothstep(0.952 - soft, 0.952, up);
            cell.g = mix(cell.g, 1.0, ledge);
            light *= mix(1.0 - 0.38 * smoothstep(0.9, 0.95, up) * (1.0 - ledge), 1.07, ledge);
          }`}
          diffuseColor.rgb = mix(mix(vColor.rgb, trim, cell.g), frame, cell.b) * light * light * 1.32 * mix(0.8, 1.0, foot) * vSpot.z;
          vec2 room = floor(vCell);
          float own = dice(mod(room, 311.0) + vKind.x);
          // Behind some windows hang curtains or blinds, to different heights.
          float cloth = step(0.45, own) * smoothstep(0.0, 0.02, fract(vCell.y) - (0.8 - 0.75 * dice(mod(room, 311.0) + 4.0)));
          vec3 inside2 = mix(vec3(0.05, 0.064, 0.078), vec3(0.24, 0.225, 0.2), cloth * 0.75) * (0.7 + 0.6 * own) * min(1.0, vSpot.z * 1.6);
          ${open ? '' : `// Shops have goods in the window, on shelves and stands, under warm lamps.
          if (which >= ${NAMES.indexOf('shop')} && which <= ${NAMES.indexOf('shopArch')}) {
            vec2 shelf = floor(fract(vCell) * vec2(11.0, 9.0));
            float ware = dice(shelf + mod(room, 311.0) * 7.0);
            vec3 goods = mix(vec3(0.3, 0.22, 0.13), mix(vec3(0.34, 0.1, 0.07), vec3(0.09, 0.16, 0.22), step(0.5, own)), step(0.72, ware));
            inside2 = mix(inside2, goods * (0.35 + 0.6 * ware), 0.55 * smoothstep(0.62, 0.3, fract(vCell.y)) + 0.12);
          }
          inside2 *= 1.0 - 0.55 * lip;`}
          // Whole walls of glass have the colour of the building.
          bool mirror = which == ${NAMES.indexOf('curtain')};
          if (mirror) inside2 = mix(inside2, vColor.rgb * vSpot.z * 1.25, 0.9);
          diffuseColor.rgb = mix(diffuseColor.rgb, inside2, pane);
          ${land ? `if (roofTop) {
            // Flat roofs have the colours they have from above, with seams, patches and pale edges of their own.
            vec2 seen = (vec2(vSpot.x, vSpot.y - 3000.0) - photoArea.xy) / photoArea.z;
            vec3 real = photoArea.w > 0.5 ? min(texture2D(photo, vec2(seen.x, 1.0 - seen.y)).rgb, vec3(0.62, 0.58, 0.52)) : vColor.rgb;
            vec2 sheet = abs(fract(vSpot.xy / vec2(5.5, 9.0)) - 0.5);
            float patch2 = dice(floor(vSpot.xy / vec2(5.5, 9.0)));
            diffuseColor.rgb = real * (0.5 + 0.5 * stone) * (0.82 + 0.3 * patch2) * (1.0 - 0.25 * smoothstep(0.47, 0.49, max(sheet.x, sheet.y))) * vSpot.z * 1.5;
          }` : ''}
          diffuseColor.rgb *= 1.0 - 0.22 * wet;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(0.9, 0.55, wet), 0.1, pane);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = pane * 0.35;')
        .replace('#include <emissivemap_fragment>', lamps ? `
          float on = step(0.62, dice(mod(room, 311.0) + vKind.x + 9.0));
          totalEmissiveRadiance += pane * on * mix(vec3(1.0, 0.68, 0.34), vec3(1.0, 0.86, 0.66), own) * (0.3 + 0.7 * own) * ${(lamps * 0.4).toFixed(2)};` : `
          // Light that streets throw back into their shaded side.
          totalEmissiveRadiance += diffuseColor.rgb * (mirror ? 0.9 : 1.0 - pane) * ${theme.sky === 'day' ? '0.4' : '0.16'};`)
    }
    material.customProgramCacheKey = () => `front${open}${lamps}${!!land}`
    return material
  }
  return { solid: make(false), open: make(true), texture }
}
