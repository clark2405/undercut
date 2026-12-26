import * as THREE from 'three'
import type { Charge } from '../engine/battery'
import { buttonsFor, DIALS, FACE, LAMPS } from './cockpit-shape'

const FONT = '"Archivo Variable", "Helvetica Neue", Arial, sans-serif'

function canvasOf(width: number, height: number) {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  ;[canvas.width, canvas.height] = [width, height]
  const ctx = canvas.getContext('2d')
  return ctx && { canvas, ctx }
}

function disc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

const SIZE = 1024
/** Notices along the bottom of the picture, six to a row. */
const NOTICE = { top: 752, size: SIZE / 6 }

/**
 * The face of the steering wheel, with everything printed on it and on its buttons, and below it the
 * notices for the cockpit. Where nothing is printed it is clear. Blank without a canvas, as in tests.
 */
export function faceTexture(modern: boolean): THREE.Texture {
  const made = canvasOf(SIZE, SIZE)
  if (!made) return new THREE.DataTexture(new Uint8Array(4), 1, 1)
  const { canvas, ctx } = made
  const k = SIZE / FACE.wide
  const at = ([x, y]: [number, number]): [number, number] => [(x + FACE.wide / 2) * k, (FACE.top - y) * k]
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const write = (text: string, x: number, y: number, size: number, color: string, wide = 1e3) => {
    ctx.font = `800 ${size}px ${FONT}`
    ctx.fillStyle = color
    ctx.fillText(text, x, y + size * 0.06, wide)
  }
  for (const { at: place, r, text, color, ink } of buttonsFor(modern)) {
    const [x, y] = at(place)
    disc(ctx, x, y, r * 1.34 * k, '#08090a')
    disc(ctx, x, y, r * 1.02 * k, '#24272b')
    disc(ctx, x, y, r * 0.84 * k, color)
    const long = text.length > 3
    // A long word stands beside its button, where there is room for it.
    if (long) write(text, x, y - r * 1.95 * k, 15, '#e9ebed')
    else write(text, x, y, r * k * (text.length > 2 ? 0.85 : 1.15), ink ?? '#f4f5f6', r * 1.5 * k)
  }
  for (const { at: place, r, name, steps, colors, turn } of DIALS) {
    const [x, y] = at(place)
    const R = r * k
    disc(ctx, x, y, R * 1.03, '#08090a')
    steps.forEach((step, i) => {
      const [from, to] = [(i - 0.5) / steps.length, (i + 0.5) / steps.length].map((a) => a * Math.PI * 2 - Math.PI / 2)
      const color = colors[i % colors.length]
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.arc(x, y, R * 0.97, from + 0.02, to - 0.02)
      ctx.fill()
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate((i / steps.length) * Math.PI * 2)
      const { r: red, g, b } = new THREE.Color(color)
      write(step, 0, -R * 0.75, R * (step.length > 2 ? 0.24 : 0.34), red * 0.3 + g * 0.6 + b * 0.1 > 0.18 ? '#0b0c0e' : '#f4f5f6', R * 0.7)
      ctx.restore()
    })
    disc(ctx, x, y, R * 0.56, '#0b0c0e')
    disc(ctx, x, y, R * 0.45, '#1d2024')
    // The pointer, on top of the part to hold it by.
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(turn)
    ctx.fillStyle = '#101215'
    ctx.fillRect(-R * 0.14, -R * 0.58, R * 0.28, R * 1.16)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(-R * 0.055, -R * 0.56, R * 0.11, R * 0.5)
    ctx.restore()
    if (r < 0.018) write(name, x, y - R * 1.27, 15, '#e9ebed')
  }
  write('MODE', ...at([-0.0265, -0.0078]), 15, '#e9ebed')
  for (const side of [-1, 1]) {
    // Marks for the thumb wheel on the horn.
    for (const i of [0, 1, 2]) write(`${i + 1}`, ...at([side * (0.1085 + i * 0.0045), 0.0675 - i * 0.0048]), 11, '#e9c51c')
  }

  const { top, size } = NOTICE
  const cell = (i: number, draw: () => void) => {
    ctx.save()
    ctx.translate((i + 0.5) * size, top + size / 2)
    ctx.scale(size / 100, size / 100)
    draw()
    ctx.restore()
  }
  // A warning about the current in the car, and where to pull to put out a fire.
  cell(0, () => {
    ctx.fillStyle = '#f5c518'
    ctx.strokeStyle = '#111'
    ctx.lineWidth = 7
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(0, -38)
    ctx.lineTo(42, 34)
    ctx.lineTo(-42, 34)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#111'
    ctx.beginPath()
    for (const [x, y] of [[6, -20], [-13, 9], [-1, 9], [-7, 28], [14, 0], [2, 0]]) ctx.lineTo(x, y)
    ctx.fill()
  })
  cell(1, () => {
    disc(ctx, 0, 0, 44, '#d3222a')
    disc(ctx, 0, 0, 36, '#f4f5f6')
    write('E', 0, 0, 58, '#d3222a')
  })
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 16
  return map
}
/** Where the notices are, for the shader: the top edge of their row and the size of one, from 0 to 1. */
export const NOTICES = { top: 1 - NOTICE.top / SIZE, size: NOTICE.size / SIZE }

/** What the driver sees on the screen. */
export interface Readout {
  gear: number
  speed: number
  lap: number
  laps: number
  leads: boolean
  /** Seconds behind the car in front, or null when that cannot be told, as right after the start. */
  gap: number | null
  brake: boolean
  throttle: number
  tyreAge: number
  /** Only for cars whose battery is worked out. */
  charge?: Pick<Charge, 'level' | 'power' | 'mode'>
}

/** The screen in the steering wheel. It is drawn again only when a number on it changes, and at most a few times a second. */
export class Screen {
  readonly map: THREE.Texture
  private readonly made = canvasOf(512, 288)
  private shown = ''
  private at = 0

  constructor() {
    this.map = this.made ? new THREE.CanvasTexture(this.made.canvas) : new THREE.DataTexture(new Uint8Array(4), 1, 1)
    this.map.colorSpace = THREE.SRGBColorSpace
    this.map.anisotropy = 8
  }

  draw(r: Readout, now = performance.now()) {
    const speed = Math.round(r.speed)
    // Worked out from what the race data does have, so it moves believably: the tyres warm up over a stint and with the brakes.
    const heat = 84 + Math.min(14, r.tyreAge * 0.9) + (r.brake ? 4 : 0)
    const tyres = [0, 3, -4, -2].map((d) => Math.round(heat + d))
    const { charge: real } = r
    const kw = real ? Math.round(real.power / 10) * 10 : 0
    const charge = real ? Math.round(14 * real.level) : Math.round(12 * (0.35 + 0.5 * (1 - Math.min(1, r.speed / 330)) + (r.brake ? 0.15 : 0)))
    const key = [r.gear, speed, r.lap, r.leads, r.gap?.toFixed(1), tyres, charge, kw, real?.mode, r.throttle > 95].join()
    const gear = `${r.gear},`
    if (!this.made || key === this.shown || (this.shown.startsWith(gear) && Math.abs(now - this.at) < 110)) return
    ;[this.shown, this.at] = [key, now]
    const { ctx } = this.made
    const [w, h] = [512, 288]
    ctx.fillStyle = '#04070b'
    ctx.fillRect(0, 0, w, h)
    ctx.textBaseline = 'middle'
    const box = (x: number, y: number, bw: number, bh: number, text: string, color: string, size: number, label = '') => {
      ctx.strokeStyle = '#2c3a47'
      ctx.lineWidth = 3
      ctx.strokeRect(x + 1.5, y + 1.5, bw - 3, bh - 3)
      ctx.textAlign = 'center'
      ctx.fillStyle = color
      ctx.font = `700 ${size}px ${FONT}`
      ctx.fillText(text, x + bw / 2, y + bh / 2 + size * 0.05 + (label ? 9 : 0), bw - 10)
      if (!label) return
      ctx.fillStyle = '#8fa3b3'
      ctx.font = `700 17px ${FONT}`
      ctx.fillText(label, x + bw / 2, y + 14)
    }
    box(4, 4, 166, 92, `${speed}`, '#ffffff', 60, 'KM/H')
    box(342, 4, 166, 92, r.leads ? 'LEAD' : r.gap === null ? '–' : `+${r.gap.toFixed(1)}`, r.gap !== null && r.gap < 1 ? '#39e07a' : '#ffd23c', 50, 'GAP')
    box(4, 98, 166, 66, r.laps ? `L${r.lap}/${r.laps}` : `L${r.lap}`, '#e8edf1', 40)
    const blue = '#3cc4f5'
    const yellow = '#ffc22e'
    const hue = real && { recharge: blue, deploy: yellow, overtake: '#b98cff', idle: '#8fa3b3' }[real.mode]
    if (hue) box(342, 98, 166, 66, `${kw > 0 ? '+' : kw < 0 ? '−' : ''}${Math.abs(kw)}`, hue, 34, 'KW')
    else box(342, 98, 166, 66, r.brake ? 'BRAKE' : r.throttle > 95 ? 'FULL' : 'PART', r.brake ? '#ff4b45' : r.throttle > 95 ? '#39e07a' : '#59c4ff', 36)
    box(172, 4, 168, 160, r.gear ? `${r.gear}` : 'N', '#ffffff', 172)
    tyres.forEach((t, i) => {
      const warm = t < 88 ? '#59c4ff' : t < 101 ? '#39e07a' : '#ffb02e'
      const x = 4 + i * 127
      ctx.fillStyle = warm
      ctx.fillRect(x + 3, 170, 9, 60)
      box(x, 167, 123, 66, `${t}`, warm, 42)
    })
    // The battery, a bar of cells.
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = i < charge ? (i < (real ? 2 : 4) ? '#ff4b45' : hue && real?.mode !== 'idle' ? hue : '#2fd3a0') : '#16202a'
      ctx.fillRect(6 + i * 36, 242, 31, 40)
    }
    this.map.needsUpdate = true
  }

  dispose() {
    this.map.dispose()
  }
}

/** The fastest each gear goes, in kilometres an hour, roughly. The same for all cars, as the lamps only need to look right. */
const TOP = [1, 98, 134, 170, 206, 244, 282, 316, 346]
/** How many of the lamps that say when to change up are lit. */
export function lampsLit(gear: number, speed: number): number {
  const top = TOP[Math.min(gear, 8)]
  return gear ? Math.round(LAMPS * Math.min(1, Math.max(0, (speed / top - 0.74) / 0.25))) : 0
}
