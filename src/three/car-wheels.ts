import * as THREE from 'three'
import type { Tyre } from '../engine/types'
import { drawBrand, TYRE_BRAND } from './car-brands'
import { HANDHELD } from './car-livery'
import { inkOf } from './liveries'

/**
 * Wheels and tyres. What fills a wheel is drawn on a canvas, seen from outside, after photos of the
 * real cars: a cover up to the tyre until 2025, and a painted rim, spokes or an open cone from 2026 on.
 * Lettering is invented.
 */

export const TYRES: Tyre[] = ['S', 'M', 'H', 'I', 'W', '?']
const COMPOUND = ['#e3202b', '#ffc91f', '#f1f1ef', '#2fa84a', '#1c6fe0', '#55585c']
/** Kinds of surface on a wheel, as the shader knows them. */
const KIND = { tyre: 0, face: 1, nut: 2, dark: 3 }
/** Where the tyre ends and the wheel begins, as a share of the tyre's radius. An 18 inch wheel under a low tyre. */
const BEAD = 0.685

// ---------------------------------------------------------------- shape

/** A wheel as wide as the rear ones, spinning round X, with the side you see from outside towards +X. */
export function wheelGeometry(r: number, rearTyre: number, level: 0 | 1 | 2): THREE.BufferGeometry {
  const w = rearTyre / 2
  const segments = [40, 26, 14][level]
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
  const wall: [number, number][] = [[0.895, BEAD - 0.012], [0.95, BEAD + 0.004], [0.985, 0.74], [1, 0.82], [0.992, 0.885], [0.962, 0.935], [0.9, 0.968], [0.8, 0.988], [0.6, 0.997], [0.3, 1]]
  const outer = (level === 2 ? [0, 2, 4, 6, 9] : wall.map((_, i) => i)).map((i): [number, number] => [wall[i][0] * w, wall[i][1] * r])
  // The side facing the car is mostly hidden, so it gets by with fewer rings.
  const inner = outer.filter((_, i) => i % [3, 2, 1][level] === 0)
  lathe([...inner.map(([x, y]): [number, number] => [-x, y]), ...[...outer].reverse()], KIND.tyre)
  const edge = BEAD * r
  lathe([[0, 0.55 * r], [-0.9 * w, 0.6 * r], [-0.9 * w, edge]], KIND.dark, Math.ceil(segments / 2))
  // The lip of the wheel tucks in behind the tyre, then the face: flat to a third of the way in, and a shallow bowl round the nut.
  const face: [number, number][] = [[0.925, 1], [0.9, 0.965], [0.845, 0.93], [0.83, 0.905], [0.875, 0.885], [0.885, 0.84], [0.885, 0.7], [0.88, 0.56], [0.855, 0.47], [0.79, 0.38], [0.7, 0.29], [0.655, 0.2], [0.645, 0.02]]
  lathe((level === 2 ? [0, 3, 5, 7, 10, 12] : level ? [0, 2, 3, 4, 6, 8, 10, 12] : face.map((_, i) => i)).map((i) => [face[i][0] * w, face[i][1] * edge]), KIND.face)
  // The nut on the end of the axle.
  if (level < 2) lathe([[0.64 * w, 0.034], [0.69 * w, 0.03], [0.71 * w, 0.022], [0.83 * w, 0.019], [0.85 * w, 0.011], [0.84 * w, 0.001]], KIND.nut, level ? 8 : 10)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  geometry.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1))
  geometry.setIndex(index)
  return geometry
}

// ---------------------------------------------------------------- faces

/** Draws in the unit circle, with the tyre at 1 and up being up. */
interface Pen {
  disc(color: string, r: number): void
  ring(color: string, from: number, to: number): void
  /** Part of a ring, in turns, clockwise from the top. */
  arc(color: string, from: number, to: number, start: number, end: number): void
  /** The same few pieces of a ring all the way round. `fill` is how much of the way they cover. */
  arcs(colors: string[], from: number, to: number, fill?: number, start?: number, count?: number): void
  /** Bars from one radius to another. They can be wider at one end. */
  bars(color: string, count: number, from: number, to: number, inner: number, outer: number, start?: number): void
  /** Real spokes over the dark behind them, each with a lit edge. */
  spokes(count: number, from: number, to: number, inner: number, outer: number, twin?: number): void
  dots(color: string, count: number, at: number, size: number, start?: number): void
  /** A word bent round the wheel with its top outwards. */
  word(text: string, color: string, middle: number, height: number, at: number, squeeze?: number): void
  /** Colours that run into each other round the ring. */
  rainbow(colors: string[], from: number, to: number, start?: number): void
}

const BLACK = '#0d0e10'
const GLOSS = '#131417'
const NUT = '#d9e021'
type Face = (pen: Pen) => void

/** A black cover with its small fasteners and the ring where it steps down to the nut. */
const cover = (pen: Pen, color = GLOSS, nut = '#7d1a1a') => {
  pen.disc(BLACK, 1)
  pen.ring(color, 0, 0.9)
  pen.dots('#050506', 12, 0.79, 0.018)
  pen.arc('#030304', 0.7, 0.78, 0.36, 0.385)
  hub(pen, nut)
}
const hub = (pen: Pen, color: string) => {
  pen.disc('#08090a', 0.2)
  pen.ring(color, 0.135, 0.17)
  pen.dots('#3b3c3e', 10, 0.108, 0.013)
}
/** The rim of a wheel from 2026 on, with the deep part left dark. */
const open = (pen: Pen, count: number, twin = 0, inner = 0.05, outer = 0.03) => {
  pen.disc('#0b0c0d', 1)
  pen.ring('#1b1c1f', 0.79, 0.95)
  pen.ring('#060607', 0.76, 0.79)
  pen.disc('#040405', 0.76)
  pen.spokes(count, 0.12, 0.78, inner, outer, twin)
}
/** A smooth cone that reaches back into a wide rear wheel. */
const cone = (pen: Pen, count: number, nut = NUT) => {
  pen.disc('#0b0c0d', 1)
  pen.ring('#1b1c1f', 0.79, 0.95)
  pen.disc('#0a0b0c', 0.77)
  pen.bars('#232528', count, 0.22, 0.76, 0.012, 0.035)
  hub(pen, nut)
}

/** Every design, with the front wheel first. A second one is for the rear when it differs, and `deep` is how far the rear's middle sinks in. */
const FACES = {
  plain: { front: (p) => cover(p) },
  // 2024 and 2025
  alpine24: {
    front: (p) => { cover(p, GLOSS, '#c03a2c'); p.rainbow(['#4aa6f0', '#3f86ea', '#2b45c8', '#2f62dc'], 0.44, 0.59, 0.1); p.disc('#1a0c0b', 0.24); hub(p, '#d0402e') },
    rear: (p) => { cover(p); p.arc('#f2759b', 0.46, 0.6, 0.12, 1.09) },
  },
  alpine25: { front: (p) => { cover(p, GLOSS, '#c3222a'); p.ring('#24262a', 0.44, 0.455) } },
  aston24: { front: (p) => { cover(p, GLOSS, '#8b7b3c'); p.bars('#cfe04a', 8, 0.47, 0.67, 0.015, 0.025, 0.02) } },
  aston25: { front: (p) => { cover(p, GLOSS, '#8b7b3c'); p.bars('#d7ee2f', 7, 0.5, 0.8, 0.008, 0.034, 0.01); p.dots('#d7ee2f', 6, 0.17, 0.012) } },
  ferrari24: { front: (p) => { cover(p, '#d92b25', '#c9b23a'); p.ring('#0b0c0d', 0.82, 0.9); p.ring('#f0b43c', 0.385, 0.415); p.ring('#d92b25', 0.37, 0.385); p.ring('#f2efe6', 0.34, 0.37); p.disc('#101113', 0.34); hub(p, '#c9b23a'); p.dots('#5c0c0c', 12, 0.76, 0.02) } },
  ferrari25: { front: (p) => { cover(p, '#a3141d', '#c9b23a'); p.ring('#0b0c0d', 0.83, 0.9); p.ring('#ecc22c', 0.355, 0.38); p.disc('#101113', 0.355); hub(p, '#8c7a30'); p.dots('#4a0a0d', 12, 0.74, 0.02) } },
  haas24: { front: (p) => { cover(p, GLOSS, '#a89a4a'); p.ring('#f6ebe6', 0.43, 0.505); p.ring('#1a1b1d', 0.505, 0.53); p.ring('#e9d9d2', 0.53, 0.545); p.dots('#d32a22', 4, 0.495, 0.028, 0.06) } },
  haas25: { front: (p) => { cover(p, GLOSS, '#8d9440'); p.ring('#ecdcd5', 0.46, 0.545); p.ring('#b3262b', 0.545, 0.556); p.ring('#e6e2dd', 0.255, 0.285); p.dots('#d32a22', 4, 0.5, 0.034, 0.02) } },
  // Four broad quarters round a bright yellow bowl.
  mclaren: { front: (p) => { cover(p, GLOSS, '#4a4b45'); p.arcs(['#e0483a', '#f0a53a', '#3f7fe0', '#2c9f56'], 0.42, 0.66, 0.9, 0.77, 8); p.ring('#101113', 0.39, 0.42); p.arc('#d4ee35', 0.24, 0.36, 0, 1); p.ring('#101113', 0.2, 0.25) } },
  mercedes24: { front: (p) => { cover(p, '#111214', '#1fae5f'); p.arc('#2fd07c', 0.16, 0.19, 0, 0.6) } },
  mercedes25: { front: (p) => { cover(p, '#111214', '#2bd653'); p.ring('#2bd653', 0.19, 0.225) }, rear: (p) => { cover(p, '#111214', '#111214'); p.arcs(['#2bd653'], 0.14, 0.24, 0.42, 0, 5); p.ring('#2bd653', 0.13, 0.16) } },
  rb24: { front: (p) => { cover(p, GLOSS, '#c0352c'); p.ring('#e0463e', 0.86, 0.905) } },
  racingbulls25: { front: (p) => { cover(p, GLOSS, '#7c1e1e'); p.ring('#24408e', 0.925, 0.955) } },
  redbull24: { front: (p) => { cover(p, GLOSS, '#d6d23c'); p.ring('#cf3a36', 0.855, 0.905); p.ring('#d6d23c', 0.19, 0.225) } },
  redbull25: { front: (p) => { cover(p, GLOSS, '#cfd638'); p.ring('#dc2a2e', 0.9, 0.93); p.ring('#dcea35', 0.225, 0.262) } },
  // Green blocks round the edge, and a dashed ring inside them.
  sauber24: { front: (p) => { cover(p, GLOSS, '#d8d3cf'); green(p, '#0fd033'); p.disc('#101113', 0.36); p.ring('#d8d3cf', 0.19, 0.215); hub(p, '#5a3a36') } },
  sauber25: { front: (p) => { cover(p, GLOSS, '#d8322c'); green(p, '#2b9a3c'); p.ring('#d8322c', 0.17, 0.2) }, rear: (p) => { cover(p, GLOSS, '#d8322c') } },
  williams24: { front: (p) => { cover(p, GLOSS, '#d8452c'); p.ring('#f3eef0', 0.53, 0.572); p.disc('#150a09', 0.23); hub(p, '#d8452c') } },
  williams25: { front: (p) => { cover(p, GLOSS, '#d92a1f'); p.ring('#dc2f23', 0.2, 0.27); beads(p, 16, 0.44, 0.6, ['#f1eef6']); p.word('YONDERLITH', '#f1eef6', 0.73, 0.13, 0, 0.62); p.word('YONDERLITH', '#f1eef6', 0.73, 0.13, 0.5, 0.62) } },
  // 2026
  alpine26: { front: (p) => { open(p, 7, 0, 0.055, 0.1); p.ring('#f394cd', 0.72, 0.86); hub(p, '#c6d42c') }, deep: 0.3 },
  aston26: {
    front: (p) => { cover(p, '#0f1112', '#b9322a'); p.bars('#c8dc3c', 8, 0.22, 0.4, 0.01, 0.018); p.word('WENDAROO.', '#e9ece9', 0.68, 0.17, 0.84, 0.78); p.word('QUILLMOOR', '#e9ece9', 0.68, 0.17, 0.17, 0.78); p.word('QUILLMOOR', '#e9ece9', 0.68, 0.17, 0.52, 0.78) },
    rear: (p) => { cone(p, 6, '#c8dc3c'); p.word('WENDAROO.', '#e9ece9', 0.72, 0.15, 0.1, 0.8); p.word('QUILLMOOR', '#e9ece9', 0.72, 0.15, 0.43, 0.8); p.word('QUILLMOOR', '#e9ece9', 0.72, 0.15, 0.78, 0.8) }, deep: 0.9,
  },
  audi26: { front: (p) => { open(p, 10, 0, 0.035, 0.07); hub(p, '#8d2a22') }, rear: (p) => { open(p, 9, 0, 0.03, 0.045); hub(p, '#8d2a22') }, deep: 0.7 },
  // A broad white band round a dark cone.
  cadillac26: { front: (p) => { cover(p, '#191a17', '#d6e02c'); p.ring('#eef0f2', 0.55, 0.88); p.ring('#c3c6c9', 0.55, 0.58); p.ring('#d6e02c', 0.2, 0.25) }, rear: (p) => { cone(p, 6, '#d6e02c'); p.ring('#eef0f2', 0.66, 0.88); p.ring('#c3c6c9', 0.66, 0.69); p.ring('#d6e02c', 0.2, 0.25) }, deep: 0.9 },
  ferrari26: { front: (p) => { open(p, 10, 0, 0.03, 0.035); hub(p, '#c9b23a') }, rear: (p) => cone(p, 10, '#8c7a30'), deep: 0.8 },
  haas26: { front: (p) => { open(p, 10, 0.32); hub(p, '#a4aa2c') }, rear: (p) => { open(p, 10, 0, 0.03, 0.04); hub(p, '#a4aa2c') }, deep: 0.5 },
  mclaren26: { front: (p) => { open(p, 6, 0, 0.04, 0.12); bow(p, 0.55) ; hub(p, '#dcea35'); p.ring('#dcea35', 0.22, 0.27) }, rear: (p) => { open(p, 6, 0, 0.04, 0.09); bow(p, 0.1); hub(p, '#dcea35'); p.ring('#dcea35', 0.22, 0.27) }, deep: 0.5 },
  mercedes26: { front: (p) => { open(p, 8, 0, 0.05, 0.1); hub(p, '#b9b23a') }, rear: (p) => { open(p, 8, 0, 0.045, 0.1); hub(p, '#b9b23a') }, deep: 0.6 },
  racingbulls26: { front: (p) => { cover(p, '#8a97ae', '#d8c93a'); p.ring('#f0f2f6', 0.77, 0.93); p.ring('#24408e', 0.945, 0.97); hub(p, '#d8322c') }, rear: (p) => { cone(p, 7, '#d8c93a'); p.ring('#96a2b6', 0.24, 0.77); p.ring('#f0f2f6', 0.77, 0.93); p.ring('#24408e', 0.945, 0.97) }, deep: 0.7 },
  redbull26: { front: (p) => { open(p, 9, 0, 0.035, 0.05); p.ring('#35308e', 0.955, 0.98); p.ring('#45421f', 0.6, 0.625); hub(p, '#dfe23a'); p.ring('#dfe23a', 0.2, 0.25) }, rear: (p) => { cone(p, 9, '#dfe23a'); p.ring('#35308e', 0.955, 0.98) }, deep: 0.9 },
  williams26: {
    front: (p) => { cover(p, '#29281a', '#e2532a'); violet(p, 0.82); p.ring('#e2532a', 0.2, 0.25) },
    rear: (p) => { cone(p, 7, '#e2532a'); violet(p, 0.82) }, deep: 0.9,
  },
  // One-offs
  // Four broad gold arms over black.
  gold: { front: (p) => { cover(p, '#101113', '#c9b23a'); p.ring('#b9913f', 0.2, 0.52); p.bars('#b9913f', 4, 0.3, 0.8, 0.3, 0.38, 0.125); p.ring('#0b0c0d', 0.8, 0.9); p.ring('#b9913f', 0.9, 0.93); p.disc('#101113', 0.24); hub(p, '#c9b23a') } },
  skyblue: { front: (p) => { cover(p, '#7fc3d6', '#c9b23a'); p.ring('#0b0c0d', 0.86, 0.9); p.ring('#f3df4a', 0.375, 0.395); p.disc('#101113', 0.34); hub(p, '#c9b23a') } },
  crimson: { front: (p) => { cover(p, '#1a0e11', '#c03a2c'); p.ring('#5c1220', 0.44, 0.59); p.disc('#120809', 0.24); hub(p, '#d0402e') } },
  // A burnt orange cover that darkens inwards, with pale rings.
  amber: { front: (p) => { cover(p, '#c8741c', '#8d5a1c'); p.ring('#e9a53a', 0.46, 0.62); p.ring('#f4e3bd', 0.84, 0.88); p.disc('#1b1009', 0.42); hub(p, '#8d5a1c') } },
  rose: { front: (p) => { cover(p, GLOSS, '#c03a2c'); p.ring('#c02a33', 0.4, 0.68); p.word('WENDAROO', '#f1dfe2', 0.54, 0.13, 0, 0.5); p.word('WENDAROO', '#f1dfe2', 0.54, 0.13, 0.5, 0.5); p.disc('#1a0c0b', 0.24); hub(p, '#d0402e') } },
  // Green out to the rim, broken by dark slots.
  blaze: { front: (p) => { cover(p, GLOSS, '#5a3a36'); green(p, '#0fd033'); p.ring('#0fd033', 0.73, 0.89); p.arcs(['#101113'], 0.79, 0.85, 0.22, 0.05, 10); p.disc('#101113', 0.38); hub(p, '#5a3a36') } },
  pink: { front: (p) => { cover(p, '#efc9da', '#d9365a'); p.ring('#c9869f', 0.88, 0.92); p.dots('#8c4a6a', 12, 0.79, 0.018); p.ring('#e0607f', 0.2, 0.3) } },
  azure: { front: (p) => { cover(p, '#f1f1ef', '#c9b23a'); p.ring('#2a52cc', 0.8, 0.9); p.ring('#2a52cc', 0.36, 0.44); p.disc('#101113', 0.36); hub(p, '#c9b23a') } },
  silver: { front: (p) => { cover(p, '#e3e8f0', '#d9365a'); p.rainbow(['#8fd6ee', '#c4a3ee', '#f0c3dc', '#8fd6ee'], 0.86, 0.94); p.ring('#16181c', 0.2, 0.34); p.ring('#d9365a', 0.17, 0.2) } },
  rainbow: { front: (p) => { cover(p, GLOSS, '#4a4b45'); p.rainbow(['#e8412f', '#f2a53a', '#e8d84a', '#36b85a', '#3f86e6', '#8f5be0', '#e8412f'], 0.5, 0.78); p.ring('#dcea35', 0.2, 0.24) } },
  // Amber patches on brown-black.
  tortoise: { front: (p) => { cover(p, '#1d130d', '#7c1e1e'); tortoise(p) } },
  pixel: { front: (p) => { cover(p, GLOSS, '#d8322c'); p.ring('#2fae2c', 0.42, 0.74); p.arcs(['#101113'], 0.66, 0.74, 0.5, 0, 14); p.arcs(['#101113'], 0.42, 0.48, 0.5, 0.03, 14); p.ring('#d8322c', 0.17, 0.2) } },
} satisfies Record<string, { front: Face; rear?: Face; deep?: number }>
export type WheelFace = keyof typeof FACES

/** Ragged amber blots on a dark cover, each built from short pieces of ring that do not line up. */
function tortoise(p: Pen) {
  for (let i = 0; i < 11; i++) {
    const [at, from] = [i / 11 + (i % 3) * 0.012, i % 2 ? 0.58 : 0.36]
    for (let k = 0; k < 5; k++) {
      const shift = Math.sin(i * 5.3 + k * 2.1) * 0.018
      p.arc(k === 2 ? '#f09a3c' : '#e08a2c', from + k * 0.05, from + 0.056 + k * 0.05, at + shift, at + shift + 0.03 + 0.028 * Math.sin(1 + k * 0.75 + (i % 4) * 0.3))
    }
  }
}
function green(p: Pen, color: string) {
  p.ring(color, 0.42, 0.74)
  p.arcs(['#101113'], 0.62, 0.7, 0.42, 0.03, 10)
  p.ring('#101113', 0.44, 0.54)
  p.arcs([color], 0.465, 0.515, 0.6, 0, 16)
}
function beads(p: Pen, count: number, from: number, to: number, colors: string[]) {
  p.arcs(Array.from({ length: count }, (_, i) => colors[i % colors.length]), from, to, 0.62)
  p.arcs(['#1b1c20'], from + 0.05, to - 0.05, 0.22, 0.31 / count, count)
}
/** White and violet blocks, broken by a word above and below. */
function violet(p: Pen, edge: number) {
  for (const half of [0, 0.5]) {
    for (let i = 0; i < 9; i++) p.arc(i % 2 ? '#9a4fd0' : '#efeaf6', edge - 0.15, edge, half + 0.14 + i * 0.025, half + 0.14 + (i + 0.86) * 0.025)
    p.word('YONDERLITH', '#efeaf6', edge - 0.075, 0.13, half, 0.62)
  }
}
/** The colours of a rainbow round the rim. */
function bow(p: Pen, start: number) {
  p.rainbow(['#3d8fe0', '#3d8fe0', '#3f86e6', '#e0523c', '#e8c431', '#36a85a', '#2f9fd0'], 0.72, 0.9, start)
}

/** The designs a wheel shows from the side where the camera is. */
const SIZE = HANDHELD ? 192 : 256
const ACROSS = 8
/** Rings of the blurred version, from the middle to the tyre. */
const RINGS = 64

/** Every design that the cars of one race need, in one texture, and next to it what each looks like when it spins too fast to see. */
export class WheelFaces {
  readonly map: THREE.Texture
  readonly rings: THREE.DataTexture
  /** How many cells the texture is wide and tall. */
  readonly grid: [number, number]
  private readonly cells: { name: WheelFace; rear: boolean }[] = []
  private users = 1
  private static readonly made = new Map<string, WheelFaces>()

  /** The faces for these cars. The cars on the track and the crews in the pits share one set. */
  static of(names: WheelFace[]): WheelFaces {
    const key = [...new Set(names)].sort().join()
    const there = this.made.get(key)
    if (there) {
      there.users++
      return there
    }
    const faces = new WheelFaces(names, key)
    this.made.set(key, faces)
    return faces
  }

  private constructor(names: WheelFace[], private readonly key: string) {
    for (const name of new Set<WheelFace>(['plain', ...names])) {
      this.cells.push({ name, rear: false })
      if ('rear' in FACES[name]) this.cells.push({ name, rear: true })
    }
    this.grid = [ACROSS, Math.ceil(this.cells.length / ACROSS)]
    const rings = new Uint8Array(RINGS * 4 * (this.cells.length + 1)).fill(12)
    const canvas = typeof document === 'undefined' ? null : document.createElement('canvas')
    if (canvas) [canvas.width, canvas.height] = [SIZE * ACROSS, SIZE * this.grid[1]]
    const ctx = canvas?.getContext('2d', { willReadFrequently: true })
    if (canvas && ctx) {
      this.cells.forEach(({ name, rear }, i) => {
        const [x, y] = [(i % ACROSS) * SIZE, Math.floor(i / ACROSS) * SIZE]
        ctx.save()
        ctx.translate(x + SIZE / 2, y + SIZE / 2)
        ctx.scale(SIZE / 2 - 3, SIZE / 2 - 3)
        const design: { front: Face; rear?: Face } = FACES[name]
        ;((rear && design.rear) || design.front)(penOn(ctx))
        ctx.restore()
        smear(ctx.getImageData(x, y, SIZE, SIZE).data, rings, i)
      })
      this.map = new THREE.CanvasTexture(canvas)
      this.map.anisotropy = 8
    } else this.map = new THREE.DataTexture(new Uint8Array(4), 1, 1)
    this.map.colorSpace = THREE.SRGBColorSpace
    this.rings = new THREE.DataTexture(rings, RINGS, this.cells.length + 1)
    this.rings.colorSpace = THREE.SRGBColorSpace
    this.rings.magFilter = this.rings.minFilter = THREE.LinearFilter
    this.rings.needsUpdate = true
  }

  /** Which cell a wheel shows, and how far its middle sinks in. */
  at(name: WheelFace = 'plain', rear: boolean): [cell: number, deep: number] {
    const own = this.cells.findIndex((c) => c.name === name && c.rear === rear)
    const design: { front: Face; deep?: number } = FACES[name]
    return [own < 0 ? Math.max(0, this.cells.findIndex((c) => c.name === name)) : own, rear ? design.deep ?? 0 : 0]
  }

  dispose() {
    if (--this.users) return
    WheelFaces.made.delete(this.key)
    this.map.dispose()
    this.rings.dispose()
  }
}

/** Averages a picture over each ring, which is what the eye sees when it spins. */
function smear(from: Uint8ClampedArray, to: Uint8Array, row: number) {
  const sum = new Float64Array(RINGS * 4)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const ring = Math.floor((Math.hypot(x - SIZE / 2 + 0.5, y - SIZE / 2 + 0.5) / (SIZE / 2 - 3)) * RINGS)
      if (ring >= RINGS) continue
      // Light adds up, not the numbers that stand for it.
      for (let k = 0; k < 3; k++) sum[ring * 4 + k] += (from[(y * SIZE + x) * 4 + k] / 255) ** 2.2
      sum[ring * 4 + 3]++
    }
  }
  for (let i = 0; i < RINGS; i++) for (let k = 0; k < 4; k++) to[(row * RINGS + i) * 4 + k] = k < 3 ? 255 * (sum[i * 4 + k] / (sum[i * 4 + 3] || 1)) ** (1 / 2.2) : 255
}

function penOn(ctx: CanvasRenderingContext2D): Pen {
  const top = -Math.PI / 2
  const turn = (t: number) => t * Math.PI * 2 + top
  const pen: Pen = {
    disc: (color, r) => pen.ring(color, 0, r),
    ring: (color, from, to) => pen.arc(color, from, to, 0, 1),
    arc(color, from, to, start, end) {
      ctx.fillStyle = inkOf(color)
      ctx.beginPath()
      ctx.arc(0, 0, to, turn(start), turn(end))
      if (from > 0) ctx.arc(0, 0, from, turn(end), turn(start), true)
      ctx.closePath()
      ctx.fill()
    },
    arcs(colors, from, to, fill = 1, start = 0, count = colors.length) {
      for (let i = 0; i < count; i++) pen.arc(colors[i % colors.length], from, to, start + i / count, start + (i + fill) / count)
    },
    bars(color, count, from, to, inner, outer, start = 0) {
      ctx.fillStyle = inkOf(color)
      for (let i = 0; i < count; i++) {
        ctx.save()
        ctx.rotate((start + i / count) * Math.PI * 2)
        ctx.beginPath()
        ctx.moveTo(-inner, -from)
        ctx.lineTo(-outer, -to)
        ctx.lineTo(outer, -to)
        ctx.lineTo(inner, -from)
        ctx.fill()
        ctx.restore()
      }
    },
    spokes(count, from, to, inner, outer, twin = 0) {
      for (const shift of twin ? [0, twin / count] : [0]) {
        pen.bars('#2b2d30', count, from, to, inner, outer, shift)
        // The edge that catches the light from above.
        for (let i = 0; i < count; i++) {
          ctx.save()
          ctx.rotate((shift + i / count) * Math.PI * 2)
          ctx.strokeStyle = inkOf('#6a6e74')
          ctx.lineWidth = 0.014
          ctx.beginPath()
          ctx.moveTo(-inner, -from)
          ctx.quadraticCurveTo(-lerp(inner, outer, 0.5) * 0.92, -lerp(from, to, 0.6), -outer, -to)
          ctx.stroke()
          ctx.restore()
        }
      }
    },
    dots(color, count, at, size, start = 0) {
      ctx.fillStyle = inkOf(color)
      for (let i = 0; i < count; i++) {
        ctx.beginPath()
        ctx.arc(Math.cos(turn(start + i / count)) * at, Math.sin(turn(start + i / count)) * at, size, 0, Math.PI * 2)
        ctx.fill()
      }
    },
    word(text, color, middle, height, at, squeeze = 1) {
      ctx.fillStyle = inkOf(color)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'alphabetic'
      // Canvas text comes out rough below a pixel in size, so it is drawn large and scaled down.
      ctx.font = '900 100px "Archivo Variable", "Helvetica Neue", Arial, sans-serif'
      const scale = height / 72
      const widths = [...text].map((c) => ctx.measureText(c).width * scale * squeeze)
      let along = -widths.reduce((a, b) => a + b, 0) / 2
      ;[...text].forEach((c, i) => {
        ctx.save()
        ctx.rotate(at * Math.PI * 2 + (along + widths[i] / 2) / middle)
        ctx.translate(0, -middle + height / 2)
        ctx.scale(scale * squeeze, scale)
        ctx.fillText(c, 0, 0)
        ctx.restore()
        along += widths[i]
      })
    },
    rainbow(colors, from, to, start = 0) {
      if (!('createConicGradient' in ctx)) return pen.arcs(colors, from, to, 1, start)
      const blend = ctx.createConicGradient(turn(start), 0, 0)
      colors.forEach((c, i) => blend.addColorStop(i / colors.length, inkOf(c)))
      blend.addColorStop(1, inkOf(colors[0]))
      ctx.fillStyle = blend
      ctx.beginPath()
      ctx.arc(0, 0, to, 0, Math.PI * 2)
      ctx.arc(0, 0, from, Math.PI * 2, 0, true)
      ctx.fill()
    },
  }
  return pen
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

// ---------------------------------------------------------------- tyre

/** The band of the sidewall that carries print, as shares of the tyre's radius. */
const PRINT = { from: 0.755, to: 0.915 }
const STRIP = { width: 2048, height: 72 }

/**
 * What is printed on a tyre, unrolled: once round from left to right, with the tread at the top. Red is what
 * takes the colour of the compound and green a few pale labels. The last pixels of each row hold its average.
 */
function tyrePrint(old: boolean): THREE.Texture {
  const { width, height } = STRIP
  const canvas = typeof document === 'undefined' ? null : document.createElement('canvas')
  if (canvas) [canvas.width, canvas.height] = [width, height]
  const ctx = canvas?.getContext('2d', { willReadFrequently: true })
  if (!canvas || !ctx) return new THREE.DataTexture(new Uint8Array(4), 1, 1)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, width, height)
  const round = width / 360
  const box = (from: number, to: number, y0: number, y1: number, lean = 0) => {
    ctx.beginPath()
    ctx.moveTo(from * round + lean, y0 * height)
    ctx.lineTo(to * round + lean, y0 * height)
    ctx.lineTo(to * round, y1 * height)
    ctx.lineTo(from * round, y1 * height)
    ctx.fill()
  }
  ctx.fillStyle = '#f00'
  // The maker's name, a long band, a small name in a box and another long band.
  for (const [from, to] of [[42, 122], [180, 262]]) {
    if (old) {
      box(from, to, 0.3, 0.66)
      box(to + 1.6, to + 3.4, 0.3, 0.66)
    } else {
      // Since 2026 the band breaks up into slanted flags towards its end.
      const steps = 15
      for (let i = 0; i < steps; i++) {
        const [a, b] = [lerp(from, to, i / steps), lerp(from, to, (i + 1) / steps)]
        const gone = i / steps
        box(a, b, 0.6 - 0.28 * (1 - gone), 0.62 - 0.02 * gone)
        box(a, lerp(a, b, 0.62), 0.16, lerp(0.62, 0.5, gone), 14)
        if (gone > 0.45) box(lerp(a, b, 0.5), lerp(a, b, 1.05), 0.55, 0.84, 9)
      }
    }
  }
  drawBrand(ctx, { ...TYRE_BRAND, lean: 0.24 }, 312 * round, 0.04 * height, 70 * round, 0.92 * height)
  drawBrand(ctx, { ...TYRE_BRAND, lean: 0.24 }, -48 * round, 0.04 * height, 70 * round, 0.92 * height)
  ctx.fillStyle = '#f00'
  box(134, 168, 0.14, 0.86)
  ctx.globalCompositeOperation = 'destination-out'
  drawBrand(ctx, { ...TYRE_BRAND, lean: 0 }, 135 * round, 0.2 * height, 32 * round, 0.6 * height)
  ctx.globalCompositeOperation = 'destination-over'
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, width, height)
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = '#0f0'
  box(29, 33, 0.34, 0.7)
  box(271, 276, 0.3, 0.68)
  const map = new THREE.CanvasTexture(canvas)
  map.wrapS = THREE.RepeatWrapping
  map.anisotropy = 8
  // Mips of a strip this long would blur it across, not only along.
  map.generateMipmaps = true
  return map
}

/** How much of each ring of the print is inked, for a tyre that spins. */
const PRINT_BLUR = { old: 0.44, now: 0.4 }

// ---------------------------------------------------------------- material

const prints = new Map<boolean, THREE.Texture>()

/** Uses instance data in the fleet. A loose wheel takes the same values from uniforms. */
export function wheelMaterial(r: number, rearTyre: number, old: boolean, faces: WheelFaces, noise: string, loose?: Tyre) {
  const w = rearTyre / 2
  const f = (v: number) => v.toFixed(4)
  let print = prints.get(old)
  if (!print) prints.set(old, (print = tyrePrint(old)))
  // Shadows come from the lit side. From the far side, a tyre's shadow would come loose from the tyre.
  const material = new THREE.MeshStandardMaterial({ shadowSide: THREE.FrontSide })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.compounds = { value: COMPOUND.map((c) => new THREE.Color(c)) }
    shader.uniforms.uWheel = { value: new THREE.Vector2(TYRES.indexOf(loose ?? '?'), 0) }
    shader.uniforms.faces = { value: faces.map }
    shader.uniforms.faceRings = { value: faces.rings }
    shader.uniforms.faceGrid = { value: new THREE.Vector2(...faces.grid) }
    shader.uniforms.tyrePrint = { value: print }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float kind; varying vec3 vPlace; flat varying float vKind; flat varying vec2 vWheel; flat varying vec2 vFace;
        #ifdef USE_INSTANCING
          attribute vec2 wheel; attribute vec2 face;
        #else
          uniform vec2 uWheel;
          const vec2 face = vec2(0.0);
        #endif
        // A wide rear wheel can have its middle far inside.
        float sunk(float at) { return face.y * ${f(w * 0.62)} * (1.0 - smoothstep(0.16, 0.8, at / ${f(BEAD * r)})); }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        if (kind > 0.5 && kind < 1.5 && face.y > 0.0) {
          float far_ = length(position.yz), slope = (sunk(far_ + 0.01) - sunk(far_ - 0.01)) / 0.02;
          objectNormal = normalize(objectNormal + vec3(0.0, position.yz / max(far_, 0.001) * slope));
        }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vPlace = position; vKind = kind; vFace = face;
        #ifdef USE_INSTANCING
          vWheel = wheel;
        #else
          vWheel = uWheel;
        #endif
        if (kind > 0.5 && kind < 2.5) transformed.x -= sunk(length(position.yz));`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 compounds[6]; uniform sampler2D tyrePrint, faces, faceRings; uniform vec2 faceGrid;
        varying vec3 vPlace; flat varying float vKind; flat varying vec2 vWheel; flat varying vec2 vFace;
        ${noise}`)
      .replace('#include <color_fragment>', `
        float kind = floor(vKind + 0.5), smear = vWheel.y, open = 1.0;
        float far = length(vPlace.yz), turn = atan(vPlace.z, vPlace.y) / 6.28318530718 + 0.5;
        float wide = max(length(fwidth(vPlace)), 1e-4);
        float across = vPlace.x / ${f(w)};
        vec3 paint; float rough = 0.5, metal = 0.0;
        if (kind < 0.5) {
          // Tread in the middle, a smoother shoulder, then the sidewall.
          float at = far / ${f(r)}, tread = smoothstep(0.965, 0.985, at);
          // The middle is polished by the road and the shoulders are scrubbed grey, with a crisp line where the wear stops.
          float off = abs(across), worn = smoothstep(0.3, 0.52, off) * (1.0 - smoothstep(0.76, 0.8, off));
          float grain = noise31(vec3(vPlace.x * 60.0, turn * 26.0 * (1.0 - smear), 1.0)) * 0.6 + noise31(vec3(vPlace.x * 210.0, turn * 300.0 * (1.0 - smear), 4.0)) * 0.4;
          paint = mix(vec3(0.0105), mix(vec3(0.012), vec3(0.023, 0.0222, 0.0215), grain) * (1.0 + 0.7 * worn), tread);
          rough = mix(0.6, mix(0.6, 0.92, worn) + (grain - 0.5) * 0.12, tread);
          int compound = int(vWheel.x + 0.5);
          if (compound == 3 || compound == 4) {
            // Grooves for rain: slanted cuts, plus rings round the tyre on the full wet.
            float slant = abs(across) * (compound == 4 ? 1.1 : 0.7);
            float cuts = abs(fract(turn * (compound == 4 ? 34.0 : 40.0) + slant) - 0.5);
            float groove = 1.0 - smoothstep(0.06, 0.06 + wide * 14.0, cuts);
            float rings = compound == 4 ? min(abs(abs(across) - 0.28), abs(abs(across) - 0.62)) : abs(abs(across) - 0.42);
            groove = max(groove * mix(1.0, 0.5, smear), 1.0 - smoothstep(0.025, 0.025 + wide * 8.0, rings));
            groove *= smoothstep(0.92, 0.95, at) * (compound == 4 ? 1.0 : 1.0 - smoothstep(0.75, 0.95, abs(across)));
            paint *= 1.0 - groove * 0.85; open -= groove * 0.7;
          }
          // Both sidewalls carry the same print. Seen from outside it reads with its top towards the tread.
          float up = (at - ${f(PRINT.from)}) / ${f(PRINT.to - PRINT.from)};
          if (up > 0.0 && up < 1.0 && off > 0.8) {
            // Worked out from the place, as the angle jumps where the strip starts.
            vec2 spin = vec2(-vPlace.z, vPlace.y) / (6.28318530718 * far * far);
            vec2 dx = vec2(dot(dFdx(vPlace.yz), spin), dFdx(up)), dy = vec2(dot(dFdy(vPlace.yz), spin), dFdy(up));
            // At speed the letters melt into a pale band.
            vec2 ink = mix(textureGrad(tyrePrint, vec2(across > 0.0 ? 0.5 - turn : turn - 0.5, up), dx * vec2(across > 0.0 ? -1.0 : 1.0, 1.0), dy * vec2(across > 0.0 ? -1.0 : 1.0, 1.0)).rg,
              vec2(${f(old ? PRINT_BLUR.old : PRINT_BLUR.now)}, 0.0) * smoothstep(0.1, 0.32, up) * (1.0 - smoothstep(0.62, 0.92, up)), smear);
            paint = mix(paint, compounds[compound] * 0.72, ink.r);
            paint = mix(paint, vec3(0.5, 0.47, 0.36), ink.g * 0.8);
            rough = mix(rough, 0.6, ink.r);
          }
          // Moulded ribs in the sidewall.
          float ribs = smoothstep(0.705, 0.715, at) * (1.0 - smoothstep(0.735, 0.745, at)) * (0.5 + 0.5 * sin(at * ${f(r * 2100)})) * clamp(1.3 - wide * 500.0, 0.0, 1.0);
          paint += ribs * 0.012 * step(0.8, off);
        } else if (kind < 1.5) {
          // What fills the wheel. Spinning, it melts into rings.
          float cell = vFace.x, at = min(far / ${f(BEAD * r)}, 0.995);
          vec2 place = vec2(-vPlace.z, vPlace.y) / ${f(BEAD * r)} * ${f(1 - 6 / SIZE)};
          place /= max(1.0, length(place));
          vec2 uv = vec2((mod(cell, faceGrid.x) + 0.5 + place.x * 0.5) / faceGrid.x, 1.0 - (floor(cell / faceGrid.x) + 0.5 - place.y * 0.5) / faceGrid.y);
          paint = texture2D(faces, uv).rgb;
          if (smear > 0.0) paint = mix(paint, texture2D(faceRings, vec2(at, (cell + 0.5) / float(textureSize(faceRings, 0).y))).rgb, smear);
          rough = 0.36;
          // It sits a little inside the tyre, which shades the edge.
          open = mix(0.35, 1.0, 1.0 - smoothstep(0.88, 0.97, at)) * mix(1.0, mix(0.35, 1.0, smoothstep(0.2, 0.85, at)), vFace.y);
        } else if (kind < 2.5) {
          // Steel with six flats.
          rough = 0.42; metal = 0.8;
          paint = vec3(0.13, 0.125, 0.11) * (0.7 + 0.6 * step(0.5, fract(turn * 6.0 * (1.0 - smear))));
          open = mix(1.0, 0.45, vFace.y);
        } else { paint = vec3(0.006); rough = 0.9; open = 0.35; }
        diffuseColor.rgb = paint;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= open; reflectedLight.indirectSpecular *= open * (kind < 1.5 && kind > 0.5 ? 0.55 : 1.0); reflectedLight.directDiffuse *= mix(1.0, open, 0.6);`)
  }
  material.customProgramCacheKey = () => `wheel-${old}`
  return material
}
