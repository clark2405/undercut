import type { Circuit, Ring } from '../engine/circuit'
import { texture } from './map-texture'

export type Point = [number, number]
export type Box = { x: number; y: number; w: number; h: number }

export const SECTOR_COLORS = ['#e8443a', '#2f7de1', '#f0b400']

const LAND = {
  light: { water: '#8ec5ea', woods: '#7fa877', sand: '#e3cd9c', paved: '#d9d9d6', buildings: '#a89f98', stands: '#d3302f', trees: '#6b9a63' },
  dark: { water: '#1f4a68', woods: '#26482e', sand: '#5d5138', paved: '#2b2f31', buildings: '#55504b', stands: '#a8352f', trees: '#3a6b3d' },
}

/** Low to high. The same steps as matplotlib's plasma. */
const HEIGHTS = [[13, 8, 135], [84, 2, 163], [139, 10, 165], [185, 50, 137], [219, 92, 104], [244, 136, 73], [254, 188, 43], [240, 249, 33]]

export function heightColor(f: number) {
  const at = Math.min(Math.max(f, 0), 1) * (HEIGHTS.length - 1)
  const i = Math.min(Math.floor(at), HEIGHTS.length - 2)
  return `rgb(${HEIGHTS[i].map((v, c) => Math.round(v + (HEIGHTS[i + 1][c] - v) * (at - i))).join(' ')})`
}

/** Which sector a track point belongs to: 0, 1 or 2. */
export const sectorOf = (sectors: readonly number[], point: number) => sectors.filter((s) => point >= s).length

/** The land around the track, fading out with distance because the data stops there too. */
export function paintLand(paper: CanvasRenderingContext2D, circuit: Circuit, to: (p: Point) => Point, k: number, dark: boolean) {
  const { scenery } = circuit
  const colors = LAND[dark ? 'dark' : 'light']
  const land = document.createElement('canvas')
  land.width = paper.canvas.width
  land.height = paper.canvas.height
  const c = land.getContext('2d')!
  c.setTransform(paper.getTransform())

  const fill = (rings: Ring[], color: string | CanvasPattern) => {
    c.fillStyle = color
    // One at a time: as a single path, overlapping outlines could cancel each other out.
    for (const ring of rings) {
      c.beginPath()
      for (let i = 0; i < ring.length; i += 2) c.lineTo(...to([ring[i], ring[i + 1]]))
      c.fill()
    }
  }
  /** A soft shadow to the lower right, for things that stand up from the ground. */
  const raised = (rings: Ring[], color: string, high: number) => {
    c.shadowColor = `rgb(0 0 0 / ${dark ? 0.4 : 0.28})`
    c.shadowBlur = high
    c.shadowOffsetX = high * 0.6
    c.shadowOffsetY = high * 0.8
    fill(rings, color)
    c.shadowColor = 'transparent'
  }
  fill(scenery.water, colors.water)
  fill(scenery.water, texture(c, 'water'))
  fill(scenery.sand, colors.sand)
  fill(scenery.paved, colors.paved)
  fill(scenery.paved, texture(c, 'grain'))
  raised(scenery.woods, colors.woods, 3)
  // Again on top, or each wood would throw its shadow on the one before it.
  fill(scenery.woods, colors.woods)
  // Neighbouring woods share an edge, which would show as a hairline.
  c.strokeStyle = colors.woods
  c.lineWidth = 1.2
  for (const ring of scenery.woods) {
    c.beginPath()
    for (let i = 0; i < ring.length; i += 2) c.lineTo(...to([ring[i], ring[i + 1]]))
    c.closePath()
    c.stroke()
  }
  raised(scenery.buildings.map((b) => b.p), colors.buildings, 3)
  raised(scenery.stands.map((b) => b.p), colors.stands, 3)
  c.fillStyle = colors.trees
  const r = Math.max(0.7, 30 * k)
  for (let i = 0; i < scenery.trees.length; i += 2) {
    const [x, y] = to([scenery.trees[i], scenery.trees[i + 1]])
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fill()
  }

  const fade = document.createElement('canvas')
  fade.width = land.width
  fade.height = land.height
  const f = fade.getContext('2d')!
  f.setTransform(paper.getTransform())
  f.lineJoin = f.lineCap = 'round'
  const loop = new Path2D()
  circuit.track.forEach((p) => loop.lineTo(...to(p)))
  loop.closePath()
  const steps = 60
  for (let i = 0; i <= steps; i++) {
    const metres = 480 - (300 * i) / steps
    f.lineWidth = metres * 20 * k
    f.strokeStyle = `rgb(0 0 0 / ${i === steps ? 1 : 0.055})`
    f.stroke(loop)
  }
  // Inside the loop is never far from the track, so it is kept whole.
  f.fill(loop)
  c.save()
  c.resetTransform()
  c.globalCompositeOperation = 'destination-in'
  c.drawImage(fade, 0, 0)
  c.restore()

  paper.save()
  paper.resetTransform()
  paper.drawImage(land, 0, 0)
  paper.restore()
}

export interface CornerLabel {
  text: string
  at: Point
  box: Box
  /** The number alone, for when the name would cover something. */
  short: boolean
}

const overlap = (a: Box, b: Box, gap = 3) =>
  a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap

/** Corners that share a name, such as a chicane, become one entry. */
export function groupCorners(corners: Circuit['corners']) {
  const groups: { first: number; last: number; points: number[]; name?: string }[] = []
  for (const [n, point, name] of corners) {
    const g = groups.at(-1)
    if (name && g?.name === name && g.last === n - 1) {
      g.last = n
      g.points.push(point)
    } else groups.push({ first: n, last: n, points: [point], name })
  }
  return groups
}

/** Puts a label beside every corner, clear of the road, the edges and the other labels. */
export function placeCorners(
  corners: Circuit['corners'], road: Point[], area: Box, blocked: Box[], width: (text: string) => number,
): CornerLabel[] {
  const taken = [...blocked]
  const placed: CornerLabel[] = []
  const clear = (b: Box) =>
    b.x >= area.x && b.y >= area.y && b.x + b.w <= area.x + area.w && b.y + b.h <= area.y + area.h &&
    !taken.some((t) => overlap(t, b)) &&
    !road.some(([x, y]) => x > b.x - 7 && x < b.x + b.w + 7 && y > b.y - 7 && y < b.y + b.h + 7)
  const put = (text: string, at: Point, short: boolean, reach: number[]) => {
    const [w, h] = [Math.max(width(text) + 12, 20), 20]
    for (const d of reach) {
      for (let i = 0; i < 24; i++) {
        const [cx, cy] = [Math.cos((i / 24) * Math.PI * 2), Math.sin((i / 24) * Math.PI * 2)]
        const box = { x: at[0] + cx * (d + w / 2) - w / 2, y: at[1] + cy * (d + h / 2) - h / 2, w, h }
        if (!clear(box)) continue
        taken.push(box)
        placed.push({ text, at, box, short })
        return true
      }
    }
    return false
  }
  const groups = groupCorners(corners).map((g) => ({
    ...g,
    number: g.first === g.last ? `${g.first}` : `${g.first}–${g.last}`,
    at: road[g.points[Math.floor((g.points.length - 1) / 2)]],
  }))
  // Numbers go in after the names, so a corner whose name has no room still gets its number.
  const left = groups.filter((g) => !g.name || !put(`${g.number} ${g.name}`, g.at, false, [10, 16, 24, 34, 46, 58]))
  for (const g of left) put(g.number, g.at, true, [9, 13, 18, 25, 34, 45, 58, 72])
  return placed
}
