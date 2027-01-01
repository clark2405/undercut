import type { Brush, Design, Point } from './car-livery'
import { above, badge, BULL_RED, dye, flame, heavy, PAPAYA, plain, scatter, small, WHITE } from './car-sheet-kit'
import {
  ALPINE_24, AMBER_24, CORAL, CREAM_24, FERRARI_24, HAAS_24, HAAS_24_RED, KICK_GREEN, MCLAREN_24, MERCEDES_24, PINK_24, RB_24, RB_24_BLUE, RED_24, RED_BULL_24,
  RED_BULL_24_NAVY, ROYAL, SAUBER_24, SKY_24, STEEL, velmBlock, WILLIAMS_24, WILLIAMS_NAVY, YELLOW_24,
} from './car-sheets-2024'
import { INK } from './car-sheets-2025'
import { CARBON } from './liveries'

/** What was painted on cars of 2024 for one race or a few. See car-sheets.ts. */

const star = (b: Brush, color: string, [a, u]: Point, r: number, turn = 0) =>
  b.shape(color, Array.from({ length: 10 }, (_, i): Point => [a + Math.sin(turn + (i * Math.PI) / 5) * (i % 2 ? r * 0.42 : r), u + Math.cos(turn + (i * Math.PI) / 5) * (i % 2 ? r * 0.42 : r)]))
/** The leaning three-letter name that fills the sidepod and the front wing of the Alpine. */
const plv = (b: Brush, color: string, outline: string) =>
  b.word('pellune', { at: [2.15, 0.43], wide: 0.82, tall: 0.27, color, outline, heavy: 0.13, climb: -4, style: { name: 'PLV', symbol: undefined, line: false, fill: true, weight: 900, lean: 0.1, stretch: 125, upper: true } })
const plvWing = (b: Brush, color: string, outline: string) =>
  b.word('pellune', { at: [2.05, 0.49], wide: 0.6, tall: 1.9, color, outline, heavy: 0.09, style: { name: 'PLV', symbol: undefined, line: false, fill: true, weight: 900, lean: 0.1, stretch: 125, upper: true } })
const alpinePod: Point[] = [[1.42, 0.445], [1.62, 0.545], [1.76, 0.585], [2.38, 0.575], [2.56, 0.47], [2.69, 0.37], [2.64, 0.31], [2.5, 0.265], [2.1, 0.3], [1.9, 0.33], [1.75, 0.4]]
const ruskelbyRed = (b: Brush, at: Point, wide: number, tall: number, outline = '#ffffff') =>
  b.word('ruskelby', { at, wide, tall, color: '#d3202a', outline, heavy: 0.16, style: plain({ upper: false, weight: 800 }) })

// ---------------------------------------------------------------- Alpine

/** At the first races the tail and the rear wing were pink as well. */
const ALPINE_OPENING: Design = {
  ...dye(ALPINE_24, { [SKY_24]: PINK_24 }),
  rearWing: (b) => { b.fill(PINK_24); b.shape(CARBON, [[0.4, -0.1], [0.6, -0.1], [0.6, 0.6], [0.4, 0.6]]); b.shape(ROYAL, [[0.385, -0.1], [0.4, -0.1], [0.4, 0.6], [0.385, 0.6]]) },
}

const [BLOOD, DRIED, CLAW] = ['#cf1228', '#7d0d1c', '#f0b420']
const ALPINE_SPA: Design = {
  ...ALPINE_24,
  tub: (b) => {
    b.fill(CARBON)
    above(b, BLOOD, [[-1.25, 0.24], [-0.9, 0.34], [-0.5, 0.45], [-0.14, 0.545], [0.2, 0.64], [0.5, 0.68], [0.74, 0.72], [0.9, 0.84], [0.94, 1.3]], false)
    b.shape(DRIED, [[-0.4, 0.475], [-0.14, 0.545], [0.2, 0.64], [0.5, 0.68], [0.3, 0.7], [0.0, 0.64], [-0.3, 0.55]])
    b.word('caldrivo', { at: [-0.5, 0.39], wide: 0.34, tall: 0.085, color: '#f1eef0', climb: 13, style: plain({ lean: 0, weight: 600 }) })
    b.word('pellune', { at: [0.84, 0.6], wide: 0.4, tall: 0.085, color: '#f1eef0', style: plain({ lean: 0, weight: 500, upper: true, space: 0.08 }) })
    b.round('#ffffff', [1.69, 0.625], 0.05)
    b.round(CARBON, [1.69, 0.625], 0.02)
    small(b, 'micorva', [1.9, 0.62], 0.24, '#ffffff', { style: plain() })
  },
  cover: (b) => {
    b.fill(CARBON)
    b.fade('#4a0c16', BLOOD, [2.5, 0.7], [2.9, 0.6], [[2.5, 0.66], [2.74, 0.78], [3.05, 0.74], [3.42, 0.66], [3.7, 0.585], [3.86, 0.53], [3.5, 0.44], [3.0, 0.4], [2.66, 0.42]])
    // Four claw marks torn through the paint, yellow in a dark rim.
    for (const [i, l] of [0.44, 0.56, 0.6, 0.44].entries()) {
      const [a, u] = [2.62 + i * 0.05, 0.655 - i * 0.055]
      const cut = (w: number): Point[] => [[a, u], [a + l * 0.22, u + l * 0.13 + w], [a + l * 0.5, u + l * 0.27 + w * 1.5], [a + l * 0.8, u + l * 0.33 + w], [a + l, u + l * 0.33], [a + l * 0.78, u + l * 0.27 - w], [a + l * 0.5, u + l * 0.19 - w * 1.5], [a + l * 0.24, u + l * 0.07 - w]]
      b.shape('#1a0c0e', cut(0.022))
      b.shape(CLAW, cut(0.012))
    }
    b.word('ruskelby', { at: [2.47, 0.79], wide: 0.5, tall: 0.11, color: '#ffffff', style: plain({ upper: false, weight: 700 }) })
    b.word('equivane', { at: [2.4, 1.0], wide: 0.3, tall: 0.07, color: '#ffffff', style: heavy() })
    small(b, 'umbrelis', [2.24, 0.62], 0.34, '#ffffff', { style: { upper: false, weight: 700 } })
  },
  pod: (b) => {
    b.fill(CARBON)
    b.shape(BLOOD, alpinePod)
    for (const [a, u, l] of [[1.5, 0.5, 0.2], [2.5, 0.5, 0.24], [2.0, 0.3, 0.3], [2.56, 0.29, 0.26]]) b.shape(BLOOD, [[a, u + 0.03], [a + l, u - 0.01], [a + l * 0.5, u - 0.04], [a - 0.05, u - 0.02]])
    plv(b, '#f6f3f1', '#14090b')
    for (const [name, a] of [['caldrivo', 2.1], ['wendaroo', 2.34], ['saltquern', 2.58]] as const) small(b, name, [a, 0.185], 0.18, '#e4e6ea', { style: plain() })
  },
  frontWing: (b) => { b.fill(CARBON); b.shape(BLOOD, [[2, 0.12], [4, 0.12], [4, 0.5], [2, 0.62]]); plvWing(b, '#f6f3f1', BLOOD) },
  rearWing: (b) => { b.fill(BLOOD); b.shape(CARBON, [[0.4, -0.1], [0.6, -0.1], [0.6, 0.6], [0.4, 0.6]]) },
  rearEnd: (b) => { b.fill(CARBON); b.word('ruskelby', { at: [0.33, 0.72], wide: 0.42, tall: 0.09, color: '#ffffff', style: plain({ upper: false, weight: 700 }) }) },
  plate: { nose: { along: -0.04, size: 0.11, color: '#ffffff' }, cover: { at: [3.5, 0.55], size: 0.085, color: '#ffffff' } },
}

const [GOLD, EMBER, TORN, TRAIL] = ['#fab42c', '#ee861c', '#fbeec8', '#b04a14']
/** Coasts, a grid and a red route with stops, as on an old map. */
const chart = (b: Brush, [a0, u0]: Point, [a1, u1]: Point) => {
  const at = (x: number, y: number): Point => [a0 + (a1 - a0) * x, u0 + (u1 - u0) * y]
  for (let i = 1; i < 5; i++) b.line('#c98420', 0.004, [at(i / 5 - 0.06, 0), at(i / 5 + 0.06, 1)], false)
  for (const y of [0.35, 0.72]) b.line('#c98420', 0.004, [at(0, y), at(0.5, y + 0.04), at(1, y - 0.03)])
  for (const [x, y, r] of [[0.16, 0.56, 0.12], [0.46, 0.24, 0.1], [0.66, 0.66, 0.15], [0.9, 0.34, 0.1]])
    b.line('#a8661a', 0.006, Array.from({ length: 10 }, (_, i): Point => at(x + Math.cos(i * 0.7) * r * (1 + 0.45 * Math.sin(i * 2.3 + x * 9)) * 0.7, y + Math.sin(i * 0.7) * r * 2 * (1 + 0.4 * Math.cos(i * 1.9)))))
  const route = ([[0.02, 0.2], [0.3, 0.5], [0.58, 0.3], [0.98, 0.6]] as Point[]).map(([x, y]) => at(x, y))
  b.line(TRAIL, 0.012, route, false)
  for (const stop of route.slice(1, 3)) b.round(TRAIL, stop, 0.02)
}
const ALPINE_AUSTIN: Design = {
  ...ALPINE_24,
  tub: (b) => {
    const rim: Point[] = [[-1.25, 0.24], [-0.92, 0.33], [-0.72, 0.385], [-0.5, 0.45], [-0.3, 0.47], [-0.1, 0.54], [0.1, 0.57], [0.28, 0.64], [0.46, 0.65], [0.6, 0.72], [0.8, 0.7], [1.0, 0.76], [1.2, 0.74]]
    above(b, TORN, rim.map(([a, u]): Point => [a, u - 0.018]), false)
    above(b, GOLD, rim, false)
    b.fade('#f3b94a', EMBER, [-1.1, 0.5], [0.9, 0.9], [[-1.3, 1.3], ...rim, [1.2, 1.3]])
    chart(b, [-0.9, 0.38], [1.0, 0.72])
    b.word('caldrivo', { at: [-0.53, 0.385], wide: 0.3, tall: 0.07, color: '#f1eef0', climb: 13, style: plain({ lean: 0, weight: 600 }) })
    b.word('thalvern', { at: [0.92, 0.57], wide: 0.34, tall: 0.1, color: '#f4c04a', outline: TRAIL, heavy: 0.1, climb: 5, style: { symbol: undefined, serif: true, weight: 800, lean: 0.2, upper: false } })
    b.round('#ffffff', [1.69, 0.625], 0.05)
    b.round(CARBON, [1.69, 0.625], 0.02)
    small(b, 'micorva', [1.9, 0.62], 0.24, '#ffffff', { style: plain() })
  },
  cover: (b) => {
    b.fill(CARBON)
    const sheet: Point[] = [[2.16, 1.3], [2.12, 0.98], [2.2, 0.86], [2.16, 0.8], [2.36, 0.765], [2.5, 0.78], [2.72, 0.735], [2.9, 0.745], [3.08, 0.69], [3.3, 0.7], [3.46, 0.63], [3.66, 0.62], [3.86, 0.57], [4.2, 0.6], [4.2, 1.3]]
    b.shape(TORN, sheet.map(([a, u]): Point => [a - 0.012, u - 0.016]))
    b.shape(GOLD, sheet)
    b.fade('#f2b440', EMBER, [2.3, 0.95], [3.7, 0.7], sheet)
    chart(b, [2.2, 0.78], [3.5, 1.0])
    ruskelbyRed(b, [2.58, 0.87], 0.48, 0.115)
    small(b, 'umbrelis', [2.34, 0.62], 0.36, '#ffffff', { style: { upper: false, weight: 700 } })
    for (const [a, w] of [[2.86, 0.16], [3.06, 0.11], [3.22, 0.06]]) b.shape('#f6f3f5', [[a, 0.45], [a + w, 0.45], [a + w + 0.14, 0.64], [a + 0.14 + w * 0.3, 0.64]])
  },
  pod: (b) => {
    b.fill(CARBON)
    const sheet: Point[] = [[1.38, 0.47], [1.5, 0.58], [1.62, 0.6], [1.76, 0.655], [2.0, 0.635], [2.2, 0.66], [2.4, 0.6], [2.56, 0.54], [2.66, 0.44], [2.8, 0.37], [2.78, 0.29], [2.5, 0.25], [2.1, 0.285], [1.9, 0.315], [1.72, 0.385]]
    b.shape(TORN, sheet.map(([a, u]): Point => [a + (a < 2.1 ? -0.016 : 0.016), u + (u > 0.45 ? 0.014 : -0.014)]))
    b.fade('#f5bb48', EMBER, [1.6, 0.6], [2.7, 0.3], sheet)
    chart(b, [1.5, 0.34], [2.7, 0.6])
    plv(b, ROYAL, '#ffffff')
    for (const [name, a] of [['caldrivo', 2.1], ['wendaroo', 2.34], ['saltquern', 2.58]] as const) small(b, name, [a, 0.185], 0.18, '#e4e6ea', { style: plain() })
  },
  frontWing: (b) => { b.fill(CARBON); b.shape(GOLD, [[2.1, 0.12], [3.9, 0.12], [3.9, 0.9], [2.1, 0.94]]); plvWing(b, '#4a2a92', '#ffffff') },
  rearWing: (b) => { b.fill('#f6eee0'); b.shape('#efb03c', [[-0.1, -0.1], [0.06, -0.1], [0.06, 0.6], [-0.1, 0.6]]); b.shape(CARBON, [[0.4, -0.1], [0.6, -0.1], [0.6, 0.6], [0.4, 0.6]]) },
  rearEnd: (b) => { b.fill(CARBON); ruskelbyRed(b, [0.33, 0.75], 0.42, 0.095); b.word('thalvern', { at: [0.33, 0.62], wide: 0.34, tall: 0.085, color: '#f2c04a', outline: TRAIL, heavy: 0.1, climb: 5, style: { symbol: undefined, serif: true, weight: 800, lean: 0.2, upper: false } }) },
  plate: { nose: { along: -0.04, size: 0.115, color: '#7d2a10' }, cover: { at: [3.5, 0.53], size: 0.075, color: '#f6e04a' } },
}

const [ROSE, DEEP_BLUE] = ['#ee6fb6', '#1c2160']
const ALPINE_ALL_PINK: Design = {
  ...ALPINE_24,
  tub: (b) => {
    b.fill(CARBON)
    above(b, ROSE, [[-1.25, 0.24], [-0.9, 0.335], [-0.5, 0.44], [-0.14, 0.53], [0.2, 0.62], [0.5, 0.63], [0.8, 0.6], [1.1, 0.66], [1.4, 0.7], [2.4, 0.72]], false)
    // Fine darker lines cross the nose.
    for (let i = 0; i < 7; i++) b.line('#f7a6d3', 0.006, [[-0.9 + i * 0.16, 0.4 + i * 0.03], [-0.7 + i * 0.16, 0.56 + i * 0.03]], false)
    b.word('caldrivo', { at: [-0.53, 0.37], wide: 0.3, tall: 0.07, color: '#f1eef0', climb: 13, style: plain({ lean: 0, weight: 600 }) })
    b.word('wendaroo', { at: [0.79, 0.68], wide: 0.26, tall: 0.06, color: INK, style: plain({ upper: false, weight: 500, lean: 0.3 }) })
    b.round('#ffffff', [1.69, 0.625], 0.05)
    b.round(CARBON, [1.69, 0.625], 0.02)
    small(b, 'micorva', [1.9, 0.62], 0.24, '#ffffff', { style: plain() })
  },
  cover: (b) => {
    b.fill(CARBON)
    b.shape(ROSE, [[1.86, 1.3], [1.9, 0.9], [2.1, 0.84], [2.4, 0.72], [2.62, 0.7], [2.9, 0.7], [3.06, 0.78], [3.2, 1.3]])
    b.shape('#f6b3d8', [[2.86, 0.7], [3.02, 0.705], [3.24, 0.8], [3.3, 1.3], [3.08, 1.3], [3.0, 0.82]])
    b.word('ruskelby', { at: [2.62, 0.82], wide: 0.48, tall: 0.11, color: '#d3202a', outline: '#ffffff', heavy: 0.16, climb: -3, style: plain({ upper: false, weight: 800 }) })
    small(b, 'umbrelis', [2.3, 0.62], 0.34, '#ffffff', { style: { upper: false, weight: 700 } })
    b.shape(ROSE, [[2.72, 0.43], [2.95, 0.52], [3.08, 0.65], [3.42, 0.64], [3.6, 0.58], [3.8, 0.58], [3.87, 0.53], [3.6, 0.46], [3.0, 0.4]])
    for (const [a, w] of [[2.8, 0.17], [3.02, 0.12], [3.19, 0.07]]) b.shape('#f6f3f5', [[a, 0.43], [a + w, 0.43], [a + w + 0.17, 0.645], [a + 0.17 + w * 0.3, 0.645]])
  },
  pod: (b) => {
    b.fill(CARBON)
    b.shape(ROSE, [[1.5, 0.46], [1.66, 0.56], [1.78, 0.6], [2.4, 0.6], [2.62, 0.52], [2.84, 0.38], [2.86, 0.28], [2.6, 0.245], [2.1, 0.285], [1.9, 0.315], [1.72, 0.385]])
    b.stripe('#f6b3d8', 0.03, 0.012, [[1.62, 0.6], [1.8, 0.645], [2.3, 0.64], [2.62, 0.56]])
    plv(b, DEEP_BLUE, '#ffffff')
    for (const [name, a] of [['caldrivo', 2.1], ['wendaroo', 2.34], ['saltquern', 2.58]] as const) small(b, name, [a, 0.17], 0.18, '#e4e6ea', { style: plain() })
  },
  frontWing: (b) => { b.fill(CARBON); b.shape(ROSE, [[1.06, 0.14], [4, 0.14], [4, 1.05], [1.06, 1.05]]); plvWing(b, DEEP_BLUE, '#ffffff') },
  frontEnd: (b) => { b.fill(ROSE); b.shape(CARBON, [[-1, 0], [-0.4, 0], [-0.4, 0.1], [-1, 0.08]]); small(b, 'quillmoor', [-0.62, 0.33], 0.24, '#ffffff'); b.word('umbrelis', { at: [-0.64, 0.2], wide: 0.22, tall: 0.07, color: '#ffffff', style: { upper: false, weight: 700, space: 0 } }) },
  rearWing: (b) => { b.fill(ROSE); b.shape(CARBON, [[0.4, -0.1], [0.6, -0.1], [0.6, 0.6], [0.4, 0.6]]) },
  rearEnd: (b) => { b.fill(CARBON); ruskelbyRed(b, [0.33, 0.72], 0.42, 0.1) },
  plate: { nose: { along: -0.04, size: 0.11, color: '#ffffff' }, cover: { at: [3.63, 0.53], size: 0.075, color: INK } },
}

// ---------------------------------------------------------------- McLaren

const INDIGO = '#2c6fe0'
/** A cloud curl of brush strokes, thick at its root. */
const curl = (b: Brush, color: string, [a, u]: Point, r: number, turn: number, wide = 0.3) =>
  b.stripe(color, r * wide, r * 0.06, Array.from({ length: 9 }, (_, i): Point => { const [t, q] = [turn + i * 0.72, r * (1 - i * 0.095)]; return [a + Math.cos(t) * q * 1.25, u + Math.sin(t) * q] }))
const clouds = (b: Brush, from: Point, to: Point, count: number, size: number) =>
  void scatter(b, [INDIGO, '#f2f5fa', INDIGO, '#f2f5fa', '#8fb9f4'], from, to, count, size, (color, at, r, turn) => curl(b, color, at, r, turn))
const MCLAREN_SUZUKA: Design = {
  ...MCLAREN_24,
  cover: (b) => {
    MCLAREN_24.cover!(b)
    // A long body winds through the clouds from the intake to the tail.
    for (const [color, lift, wide] of [[INDIGO, 0, 0.085], ['#f2f5fa', 0.02, 0.022]] as const) b.stripe(color, wide, wide * 0.3, [[2.1, 0.66 + lift], [2.3, 0.72 + lift], [2.55, 0.64 + lift], [2.8, 0.69 + lift], [3.05, 0.6 + lift], [3.3, 0.66 + lift]])
    clouds(b, [2.16, 0.9], [2.9, 0.95], 9, 0.05)
    clouds(b, [2.06, 0.6], [3.2, 0.7], 16, 0.055)
    b.word('zephrane', { at: [2.57, 0.81], wide: 0.82, tall: 0.18, color: '#ffffff', second: '#5b8def', climb: -4, style: { weight: 700, lean: 0, stretch: 100 } })
  },
  pod: (b) => {
    MCLAREN_24.pod!(b)
    b.stripe(INDIGO, 0.1, 0.03, [[1.56, 0.4], [1.8, 0.35], [2.05, 0.42], [2.3, 0.36], [2.62, 0.42]])
    b.stripe('#f2f5fa', 0.026, 0.01, [[1.56, 0.425], [1.8, 0.375], [2.05, 0.445], [2.3, 0.385], [2.62, 0.43]])
    clouds(b, [1.56, 0.34], [2.5, 0.58], 20, 0.06)
    b.word('gliskane', { at: [2.0, 0.47], wide: 0.68, tall: 0.18, color: '#ffffff', outline: INK, heavy: 0.14, climb: -3, style: heavy(0, { stretch: 125, split: undefined }) })
  },
  frontWing: (b) => { MCLAREN_24.frontWing!(b); for (const [i, [a, u]] of ([[1.4, 0.72], [2.45, 0.34], [2.5, 0.66], [3.5, 0.28], [3.5, 0.56]] as Point[]).entries()) b.line(i % 2 ? '#f2f5fa' : INDIGO, 0.05, [[a - 0.34, u - 0.1], [a, u + 0.09], [a + 0.26, u], [a + 0.08, u - 0.06]]) },
}

const [CANARY, FLAG_GREEN, FLAG_BLUE] = ['#ffd60f', '#13974a', '#1c2c78']
const MCLAREN_MONACO: Design = {
  ...MCLAREN_24,
  tub: (b) => {
    b.fill(CARBON)
    above(b, CANARY, [[-1.25, 0.24], [-0.84, 0.35], [-0.6, 0.395], [-0.35, 0.445], [-0.1, 0.5], [0.08, 0.53], [0.3, 0.59], [0.5, 0.605], [0.9, 0.6], [1.2, 0.61], [1.6, 0.6], [2.4, 0.6]], false)
    // A blue field with white edges lies over the nose in front of the driver.
    b.shape('#ffffff', [[-0.3, 1.3], [-0.24, 0.66], [-0.08, 0.5], [0.1, 0.52], [0.42, 0.59], [0.66, 0.68], [0.78, 0.86], [0.8, 1.3]])
    b.shape(FLAG_BLUE, [[-0.25, 1.3], [-0.19, 0.67], [-0.05, 0.53], [0.1, 0.545], [0.4, 0.61], [0.61, 0.69], [0.72, 0.86], [0.74, 1.3]])
    b.word('larkspindle', { at: [0.78, 0.655], wide: 0.38, tall: 0.07, color: INK, climb: 2, style: heavy(0.1, { weight: 700 }) })
    b.word('gliskane', { at: [0.72, 0.53], wide: 0.34, tall: 0.08, color: '#ffffff', style: heavy(0, { weight: 700 }) })
    b.word('solmarrow', { at: [-0.6, 0.335], wide: 0.28, tall: 0.07, color: '#ffffff', climb: 9, style: plain({ upper: true, serif: true, weight: 700 }) })
    small(b, 'ombrevik', [1.9, 0.68], 0.22, INK)
  },
  cover: (b) => {
    b.fill(CANARY)
    b.shape('#ffffff', [[3.1, 1.3], [3.08, 0.9], [2.7, 0.62], [2.42, 0.42], [2.42, 0.2], [4.2, 0.2], [4.2, 1.3]])
    b.shape(FLAG_GREEN, [[3.13, 1.3], [3.11, 0.88], [2.73, 0.6], [2.46, 0.41], [2.46, 0.2], [4.2, 0.2], [4.2, 1.3]])
    b.line(INK, 0.007, [[2.06, 1.1], [2.1, 0.975], [2.5, 0.98], [2.72, 0.95]], false)
    b.word('larkspindle', { at: [2.34, 1.02], wide: 0.3, tall: 0.07, color: INK, style: heavy(0.1, { upper: false }) })
    b.word('zephrane', { at: [2.54, 0.845], wide: 0.74, tall: 0.17, color: INK, climb: -3, style: { weight: 600, lean: 0, stretch: 100, split: undefined } })
    b.round('#d9463c', [2.02, 0.8], 0.045)
    b.round(CANARY, [2.02, 0.8], 0.034)
    for (let i = 0; i < 6; i++) b.stripe('#22210f', 0.008, 0.024, [[2.42 + i * 0.07, 0.67], [2.4 + i * 0.07, 0.62], [2.43 + i * 0.07, 0.57]])
    b.word('micorva', { at: [3.24, 0.66], wide: 0.46, tall: 0.07, color: '#ffffff', climb: -6, style: { symbol: undefined, upper: true } })
    b.word('equivane', { at: [2.96, 0.53], wide: 0.26, tall: 0.06, color: '#ffffff', style: plain({ weight: 600 }) })
    b.shape(CARBON, [[3.2, 0.2], [3.34, 0.38], [3.6, 0.48], [4.2, 0.52], [4.2, 0.2]])
  },
  pod: (b) => {
    b.fill(CARBON)
    const flank: Point[] = [[1.3, 0.8], [1.34, 0.5], [1.54, 0.445], [1.74, 0.39], [2.04, 0.33], [2.4, 0.285], [2.74, 0.33], [2.9, 0.42], [2.74, 0.49], [2.4, 0.58], [2.0, 0.64], [1.6, 0.68]]
    b.shape(CANARY, flank)
    b.shape('#ffffff', [[2.66, 0.535], [2.44, 0.4], [2.28, 0.29], [2.4, 0.26], [2.76, 0.32], [2.96, 0.42]])
    b.shape(FLAG_GREEN, [[2.72, 0.515], [2.48, 0.39], [2.33, 0.285], [2.4, 0.26], [2.76, 0.31], [2.98, 0.42]])
    b.shape(FLAG_GREEN, [[2.4, 0.63], [2.9, 0.54], [3.7, 0.45], [3.7, 1.2], [3.0, 1.2]])
    b.line(INK, 0.012, [[1.78, 0.64], [1.72, 0.52], [1.8, 0.37]])
    b.word('larkspindle', { at: [1.56, 0.56], wide: 0.24, tall: 0.1, color: INK, style: heavy(0.1, { upper: false }) })
    b.word('gliskane', { at: [2.08, 0.47], wide: 0.56, tall: 0.18, color: INK, climb: -3, style: heavy(0, { stretch: 125, split: undefined }) })
    for (const [name, a] of [['equivane', 2.72], ['solmarrow', 2.96]] as const) small(b, name, [a, 0.17], 0.16, '#e4e6ea', { style: plain() })
  },
  frontWing: (b) => { b.fill(CARBON); b.shape(CANARY, [[2.06, 0.14], [3.96, 0.14], [3.96, 0.86], [2.06, 0.94]]); b.word('micorva', { at: [2.52, 0.5], wide: 0.6, tall: 0.8, color: FLAG_BLUE, style: plain({ upper: true, weight: 900, stretch: 125 }) }); b.word('gliskane', { at: [1.5, 0.52], wide: 0.4, tall: 0.6, color: '#ffffff', style: plain({ upper: false }) }) },
  frontEnd: (b) => { b.fill(CARBON); b.word('larkspindle', { at: [-0.64, 0.3], wide: 0.3, tall: 0.1, color: '#d5d8db', style: heavy(0.1, { upper: false }) }) },
  rearWing: (b) => b.fill(FLAG_GREEN),
  rearEnd: (b) => { b.fill(FLAG_GREEN); b.shape(CARBON, [[-0.1, 0.66], [0.3, 0.6], [0.7, 0.6], [0.7, 0.2], [-0.1, 0.2]]); small(b, 'solmarrow', [0.33, 0.73], 0.4, '#ffffff', { style: plain({ upper: false }) }) },
  plate: { nose: { along: 0.3, size: 0.1, color: '#ffd60f' }, cover: { at: [3.22, 0.77], size: 0.1, color: CANARY } },
}

/** Dark squares in the big name, as on the checked lettering of the real one. */
const checks = (b: Brush, color: string, [a, u]: Point, size: number, columns: number) => {
  for (let i = 0; i < columns; i++) for (let k = 0; k < 3; k++) if ((i + k) % 2 === 0) b.shape(color, [[a + i * size, u + k * size], [a + (i + 1) * size, u + k * size], [a + (i + 1) * size, u + (k + 1) * size], [a + i * size, u + (k + 1) * size]])
}
const MCLAREN_SINGAPORE: Design = {
  ...MCLAREN_24,
  cover: (b) => {
    b.fill(WHITE)
    b.shape(PAPAYA, [[1.95, 1.3], [1.98, 0.935], [2.46, 0.95], [2.56, 1.02], [2.6, 1.3]])
    b.shape(PAPAYA, [[2.4, 0.2], [2.5, 0.42], [2.78, 0.62], [3.06, 0.86], [3.12, 1.3], [4.2, 1.3], [4.2, 0.2]])
    b.shape(CARBON, [[1.7, 1.3], [1.7, 0.66], [1.88, 0.66], [1.94, 1.3]])
    // The cooling slots lie in a dark field.
    b.shape(CARBON, [[2.0, 0.55], [2.1, 0.69], [2.56, 0.695], [2.66, 0.61], [2.56, 0.5], [2.3, 0.44], [2.0, 0.44]])
    b.shape(CARBON, [[3.1, 0.2], [3.26, 0.36], [3.5, 0.46], [3.66, 0.47], [3.7, 0.58], [4.2, 0.56], [4.2, 0.2]])
    b.word('larkspindle', { at: [2.2, 1.02], wide: 0.24, tall: 0.08, color: INK, style: heavy(0, { upper: false }) })
    b.round('#d9463c', [2.04, 0.8], 0.06)
    b.round('#8a2a26', [2.04, 0.8], 0.046)
    b.word('zephrane', { at: [2.5, 0.825], wide: 0.72, tall: 0.18, color: INK, second: '#3f86e6', climb: -4, style: { weight: 700, lean: 0, stretch: 100 } })
    b.word('micorva', { at: [3.1, 0.64], wide: 0.34, tall: 0.07, color: INK, climb: -4, style: { symbol: undefined, upper: true } })
    b.word('equivane', { at: [2.76, 0.47], wide: 0.2, tall: 0.06, color: INK, style: plain({ weight: 600 }) })
  },
  pod: (b) => {
    b.fill(CARBON)
    b.shape(PAPAYA, [[1.2, 0.9], [1.2, 0.5], [1.4, 0.44], [1.54, 0.47], [1.7, 0.6], [1.66, 0.64], [1.4, 0.72]])
    b.shape(INK, [[1.38, 0.62], [1.38, 0.5], [1.6, 0.5], [1.6, 0.62]])
    small(b, 'ruskelby', [1.49, 0.56], 0.18, PAPAYA, { style: heavy() })
    b.shape(WHITE, [[1.58, 0.47], [1.72, 0.6], [2.1, 0.58], [2.36, 0.52], [2.46, 0.44], [2.3, 0.3], [2.06, 0.315], [1.76, 0.38]])
    b.shape(PAPAYA, [[2.36, 0.52], [2.46, 0.44], [2.3, 0.3], [2.5, 0.28], [2.76, 0.32], [2.92, 0.4], [2.76, 0.49]])
    b.shape(WHITE, [[2.34, 0.6], [2.5, 0.58], [2.9, 0.9], [2.7, 1.2], [2.2, 0.8]])
    b.shape(PAPAYA, [[2.48, 0.575], [2.8, 0.52], [2.94, 0.43], [3.2, 0.47], [3.7, 0.55], [3.7, 1.2], [2.9, 1.2]])
    b.word('gliskane', { at: [1.96, 0.465], wide: 0.42, tall: 0.15, color: INK, climb: -3, style: heavy(0, { stretch: 125, split: undefined }) })
    checks(b, INK, [2.2, 0.4], 0.043, 4)
    for (const [name, a] of [['equivane', 2.72], ['solmarrow', 2.96]] as const) small(b, name, [a, 0.17], 0.16, '#e4e6ea', { style: plain() })
  },
  frontWing: (b) => { b.fill(CARBON); b.shape(WHITE, [[2.06, 0.14], [3.96, 0.14], [3.96, 0.8], [2.06, 0.84]]); checks(b, INK, [2.1, 0.3], 0.13, 12); b.word('gliskane', { at: [1.5, 0.52], wide: 0.4, tall: 0.6, color: '#ffffff', style: plain() }) },
  rearWing: (b) => { b.fill(WHITE); b.shape(PAPAYA, [[-0.1, -0.1], [0.14, -0.1], [0.14, 0.6], [-0.1, 0.6]]) },
  plate: { nose: { along: -0.03, size: 0.1, color: '#ffffff' }, cover: { at: [3.42, 0.69], size: 0.1, color: '#ffffff' } },
}

const MIRROR = '#dfe4e8'
const MCLAREN_CHROME: Design = {
  ...MCLAREN_24,
  tub: (b) => { MCLAREN_24.tub!(b); b.shape(MIRROR, [[1.5, 0.72], [1.74, 0.7], [2.4, 0.7], [2.4, 0.78], [1.5, 0.78]]) },
  cover: (b) => {
    b.fade('#c3c9cd', MIRROR, [2.4, 0.6], [2.4, 0.95])
    b.shape(PAPAYA, [[1.86, 1.3], [1.88, 0.93], [2.46, 0.95], [2.56, 1.02], [2.6, 1.3]])
    b.shape(CARBON, [[1.7, 0.72], [2.1, 0.705], [2.7, 0.69], [2.9, 0.63], [2.9, 0.5], [2.5, 0.47], [2.2, 0.48], [1.7, 0.4]])
    b.shape(PAPAYA, [[2.9, 0.2], [2.94, 0.5], [3.1, 0.68], [3.3, 0.74], [3.42, 0.73], [3.56, 0.635], [3.7, 0.585], [3.72, 0.45], [3.5, 0.4], [3.3, 0.3], [3.3, 0.2]])
    b.word('larkspindle', { at: [2.2, 1.02], wide: 0.24, tall: 0.08, color: INK, style: heavy(0, { upper: false }) })
    b.word('zephrane', { at: [2.56, 0.82], wide: 0.8, tall: 0.19, color: '#1b1d20', second: '#3f86e6', climb: -4, style: { weight: 700, lean: 0, stretch: 100 } })
    small(b, 'ombrevik', [2.5, 0.6], 0.34, '#dfe4e8', { style: heavy(0.1) })
    b.word('micorva', { at: [3.28, 0.585], wide: 0.42, tall: 0.07, color: INK, climb: -4, style: { symbol: undefined, upper: true } })
  },
  pod: (b) => {
    b.fill(CARBON)
    b.shape(PAPAYA, [[1.2, 0.9], [1.2, 0.5], [1.4, 0.44], [1.54, 0.47], [1.72, 0.6], [1.68, 0.64], [1.4, 0.72]])
    b.fade('#eef1f3', '#a4abb0', [2.0, 0.6], [2.2, 0.28], [[1.56, 0.47], [1.74, 0.6], [2.2, 0.6], [2.6, 0.51], [2.9, 0.41], [2.74, 0.32], [2.4, 0.27], [2.06, 0.31], [1.76, 0.38]])
    b.shape(MIRROR, [[2.3, 0.62], [2.8, 0.55], [3.7, 0.5], [3.7, 1.2], [2.6, 1.2]])
    b.word('gliskane', { at: [2.06, 0.46], wide: 0.66, tall: 0.18, color: INK, climb: -3, style: heavy(0, { stretch: 125, split: undefined }) })
    for (const [name, a] of [['equivane', 2.72], ['solmarrow', 2.96]] as const) small(b, name, [a, 0.17], 0.16, '#e4e6ea', { style: plain() })
  },
}

// ---------------------------------------------------------------- Ferrari

const [PALE_BLUE, RACE_BLUE, FROST] = ['#86c0d6', '#1f4b8f', '#e3eef2']
const FERRARI_BLUE = dye(FERRARI_24, { [AMBER_24]: FROST, [CREAM_24]: PALE_BLUE })
const FERRARI_MIAMI: Design = {
  ...FERRARI_BLUE,
  tub: (b) => {
    dye(FERRARI_24, { [AMBER_24]: RED_24, [CREAM_24]: RED_24 }).tub!(b)
    b.shape(PALE_BLUE, [[0.95, 1.3], [1.02, 0.8], [1.2, 0.755], [1.5, 0.735], [2.0, 0.76], [2.4, 0.77], [2.4, 1.3]])
    b.stripe(FROST, 0.014, 0.014, [[1.0, 0.8], [1.2, 0.755], [1.5, 0.735], [2.0, 0.76]])
  },
  cover: (b) => {
    dye(FERRARI_24, { [AMBER_24]: RED_24, [CREAM_24]: PALE_BLUE }).cover!(b)
    b.shape(PALE_BLUE, [[2.06, 0.64], [2.14, 0.7], [2.3, 0.66], [2.3, 0.55], [2.1, 0.57]])
  },
  pod: (b) => {
    // A broad pale blue sweep with a white edge above and a darker one below runs down over the shoulder.
    dye(FERRARI_24, { [AMBER_24]: FROST, [CREAM_24]: PALE_BLUE }).pod!(b)
    b.stripe('#4f86b4', 0.02, 0.02, [[1.72, 0.625], [1.9, 0.63], [2.16, 0.625], [2.5, 0.7]])
    b.shape(FROST, [[1.4, 0.6], [1.54, 0.74], [1.76, 0.72], [2.06, 0.6], [1.96, 0.585], [1.7, 0.52], [1.46, 0.46]])
    b.shape(PALE_BLUE, [[1.4, 0.57], [1.54, 0.71], [1.74, 0.69], [1.98, 0.6], [1.7, 0.5], [1.46, 0.45]])
    b.stripe('#4f86b4', 0.03, 0.014, [[1.44, 0.445], [1.7, 0.465], [1.98, 0.585]])
    b.shape(RED_24, [[1.62, 0.44], [1.72, 0.5], [1.96, 0.58], [2.1, 0.6], [2.0, 0.36], [1.7, 0.38]])
    badge(b, [1.86, 0.485], 0.14)
    b.shape(CARBON, [[1.2, 0], [1.2, 0.4], [1.42, 0.42], [1.7, 0.36], [2.0, 0.3], [2.0, 0]])
  },
  frontWing: (b) => {
    b.fill(CARBON)
    b.shape(RED_24, [[0.9, 1.05], [1.02, 0.84], [4, 0.74], [4, 1.05]])
    b.shape(FROST, [[2.06, 0.14], [3.96, 0.14], [3.96, 0.66], [2.06, 0.72]])
    b.shape(PALE_BLUE, [[3.1, 0.14], [3.96, 0.14], [3.96, 0.7], [3.1, 0.72]])
    b.shape(PALE_BLUE, [[1.06, 0.14], [1.9, 0.14], [1.9, 0.72], [1.06, 0.76]])
    b.round('#1a72d0', [2.5, 0.25], 0.055)
    b.word('caldrivo', { at: [1.46, 0.5], wide: 0.4, tall: 0.6, color: '#ffffff', style: plain() })
  },
  rearWing: (b) => { b.fade('#2c62b0', PALE_BLUE, [0, 0.2], [0.24, 0.2]); b.shape(FROST, [[-0.1, -0.1], [0.3, -0.1], [0.3, 0.2], [-0.1, 0.2]]) },
  rearEnd: (b) => { b.fade('#173763', RACE_BLUE, [0, 0.9], [0.5, 0.5]); badge(b, [0.13, 0.735], 0.036); b.word('caldrivo', { at: [0.36, 0.735], wide: 0.34, tall: 0.07, color: '#ffffff', style: plain({ upper: false }) }); b.word('gliskane', { at: [0.35, 0.64], wide: 0.34, tall: 0.07, color: '#e8eaec', style: heavy(0.1) }); b.round('#1a72d0', [0.2, 0.5], 0.05) },
  plate: { nose: { along: -0.04, size: 0.12, color: '#ffffff' }, cover: { at: [3.27, 0.74], size: 0.125, color: '#ffffff' } },
}

// ---------------------------------------------------------------- RB

/** The same outline of paint on the sidepod for all three, in front of bare carbon. */
const flank: Point[] = [[1.2, 1.1], [1.2, 0.47], [1.5, 0.435], [1.9, 0.35], [2.4, 0.3], [2.62, 0.41], [2.82, 0.43], [2.96, 0.55], [3.3, 0.5], [3.7, 0.4], [3.7, 1.1]]
const kyrvBig = (b: Brush, color: string) =>
  b.word('kyrvanta', { at: [2.02, 0.455], wide: 0.86, tall: 0.29, color, climb: -9, style: { name: 'KYRV', symbol: undefined, line: false, fill: true, weight: 900, lean: 0.08, stretch: 105 } })
const [VIOLET, LILAC, MAGENTA, PLUM] = ['#4a36a8', '#e48fd0', '#d62f93', '#3b2c86']
const RB_CHAMELEON: Design = {
  ...dye(RB_24, { [RB_24_BLUE]: PLUM, [STEEL]: '#e6b8e2', [CORAL]: '#3f86dc' }),
  tub: (b) => {
    dye(RB_24, { [RB_24_BLUE]: LILAC, [STEEL]: '#e0a9df', [CORAL]: '#3f86dc' }).tub!(b)
    b.fade('#9b62c6', PLUM, [1.1, 0.6], [1.7, 0.6], [[1.0, 1.3], [1.02, 0.6], [1.3, 0.515], [1.7, 0.5], [2.4, 0.455], [2.4, 1.3]])
    b.word('larkspindle', { at: [2.0, 0.64], wide: 0.3, tall: 0.085, color: '#c9cff0', style: { weight: 600 } })
  },
  cover: (b) => { dye(RB_24, { [RB_24_BLUE]: PLUM, [CORAL]: '#3f86dc' }).cover!(b); b.fade(PLUM, '#9a2f8e', [3.1, 0.7], [3.7, 0.6], [[3.06, 1.3], [3.1, 0.86], [3.12, 0.56], [3.5, 0.535], [3.72, 0.56], [3.9, 0.6], [3.9, 1.3]]) },
  pod: (b) => {
    b.fill(CARBON)
    b.fade('#2f8de0', MAGENTA, [1.55, 0.6], [2.16, 0.36], flank)
    b.fade(VIOLET, '#8a2f9c', [2.2, 0.7], [3.3, 0.6], [[1.9, 1.1], [2.1, 0.72], [2.4, 0.62], [2.96, 0.56], [3.7, 0.42], [3.7, 1.1]])
    b.shape('#f3eef6', [[1.7, 0.78], [2.05, 0.64], [2.3, 0.64], [2.4, 0.72], [2.2, 0.9]])
    b.stripe('#8fd2f4', 0.02, 0.006, [[1.5, 0.66], [1.8, 0.63], [2.2, 0.56], [2.6, 0.46]])
    kyrvBig(b, '#f4d6ea')
  },
  frontEnd: (b) => { b.fade('#2b6fd6', '#d23a5e', [-0.56, 0.36], [-0.86, 0.12]); b.shape('#ffffff', [[-0.78, 0.33], [-0.71, 0.33], [-0.71, 0.26], [-0.78, 0.26]]); b.word('larkspindle', { at: [-0.58, 0.295], wide: 0.23, tall: 0.075, color: '#ffffff' }) },
  rearEnd: (b) => { b.fade('#2c2a66', '#7a2f86', [0, 0.9], [0.5, 0.5]); b.word('kyrvanta', { at: [0.34, 0.715], wide: 0.2, tall: 0.09, color: '#e3d4ee', style: { name: 'KYRV', symbol: undefined, line: false, weight: 800 } }) },
  plate: { nose: { along: -0.04, size: 0.11, color: '#ffffff' }, cover: { at: [3.28, 0.72], size: 0.14, color: '#f4a8c8' } },
}

const [DARK_DENIM, MID_DENIM, WASHED, BRASS] = ['#26344a', '#435873', '#97aabb', '#b8954a']
/** Short slanted threads, as in twill. */
const twill = (b: Brush, color: string, [a0, u0]: Point, [a1, u1]: Point, step: number) => {
  for (let a = a0; a < a1; a += step) b.line(color, 0.0045, [[a, u0], [a + (u1 - u0) * 0.5, u1]], false)
}
/** A seam with two rows of stitches. */
const seam = (b: Brush, color: string, points: Point[]) => {
  for (const lift of [0, 0.016]) for (let i = 1; i < points.length; i++) {
    const [[a, u], [c, v]] = [points[i - 1], points[i]]
    const n = Math.max(1, Math.round(Math.hypot(c - a, v - u) / 0.035))
    for (let k = 0; k < n; k++) b.line(color, 0.005, [[a + ((c - a) * k) / n, u + ((v - u) * k) / n + lift], [a + ((c - a) * (k + 0.6)) / n, u + ((v - u) * (k + 0.6)) / n + lift]], false)
  }
}
const RB_DENIM: Design = {
  ...RB_24,
  tub: (b) => {
    b.fill(CARBON)
    const edge: Point[] = [[-1.25, 0.2], [-0.92, 0.29], [-0.6, 0.43], [-0.38, 0.475], [-0.18, 0.54], [0.05, 0.59], [0.3, 0.62], [0.9, 0.5], [1.3, 0.47], [1.7, 0.44], [2.4, 0.42]]
    above(b, WASHED, edge, false)
    twill(b, '#a2b3c3', [-1.1, 0.3], [0.2, 0.75], 0.03)
    b.fade(MID_DENIM, DARK_DENIM, [0.16, 0.7], [0.6, 0.7], [[0.14, 1.3], [0.18, 0.61], [0.3, 0.62], [0.9, 0.5], [1.3, 0.47], [1.54, 0.455], [1.5, 1.3]])
    twill(b, '#4a5f7c', [0.2, 0.52], [1.3, 0.9], 0.05)
    seam(b, '#c9b184', [[0.19, 0.6], [0.17, 0.72], [0.16, 0.84]])
    // Ragged dark prints near the front.
    for (const [a, l] of [[-0.72, 0.26], [-0.56, 0.3]]) b.shape('#2c3f63', [[a, 0.42 + (a + 0.72) * 0.25], [a + l * 0.5, 0.5 + (a + 0.72) * 0.25], [a + l, 0.55 + (a + 0.72) * 0.25], [a + l * 0.42, 0.52 + (a + 0.72) * 0.25]])
    b.shape(RB_24_BLUE, [[0.74, 1.3], [0.76, 0.84], [0.9, 0.7], [1.16, 0.64], [1.46, 0.63], [1.7, 0.62], [2.4, 0.6], [2.4, 1.3]])
    b.word('wendaroo', { at: [0.66, 0.6], wide: 0.38, tall: 0.1, color: '#e9ecef', style: heavy(0, { stretch: 92 }) })
    b.word('larkspindle', { at: [2.02, 0.66], wide: 0.3, tall: 0.085, color: '#9db4de', style: { weight: 600 } })
  },
  cover: (b) => {
    dye(RB_24, { [CORAL]: DARK_DENIM, [WHITE]: DARK_DENIM }).cover!(b)
    // The zip: brass teeth on dark tape.
    b.stripe('#131a26', 0.07, 0.05, [[2.1, 0.6], [2.4, 0.585], [2.9, 0.555], [3.4, 0.52]])
    for (let i = 0; i < 32; i++) b.line(BRASS, 0.016, [[2.12 + i * 0.039, 0.585 - i * 0.0026], [2.12 + i * 0.039, 0.617 - i * 0.0026]], false)
    b.word('kestruma', { at: [3.1, 0.47], wide: 0.34, tall: 0.06, color: '#e9ecef', style: plain({ weight: 900, lean: 0, stretch: 125 }) })
  },
  pod: (b) => {
    b.fill(CARBON)
    b.fade('#8ea2b5', MID_DENIM, [1.6, 0.8], [2.9, 0.6], flank)
    twill(b, '#9db0c0', [1.3, 0.35], [2.6, 0.8], 0.04)
    b.fade('#a9b9c7', '#7f93a8', [1.7, 0.6], [2.7, 0.35], [[1.42, 0.46], [1.5, 0.6], [1.66, 0.66], [2.1, 0.64], [2.5, 0.56], [2.84, 0.47], [2.78, 0.44], [2.64, 0.42], [2.42, 0.31], [1.9, 0.355], [1.6, 0.42]])
    twill(b, '#b9c7d3', [1.5, 0.4], [2.5, 0.6], 0.045)
    seam(b, '#d8c59a', [[1.5, 0.605], [1.66, 0.665], [2.1, 0.645], [2.5, 0.565], [2.84, 0.475]])
    kyrvBig(b, '#1b2b52')
  },
  frontWing: (b) => { b.fill(DARK_DENIM); b.shape(WASHED, [[2.1, 0.12], [2.88, 0.12], [2.88, 0.72], [2.05, 0.74]]); b.shape(WASHED, [[3.1, 0.14], [3.88, 0.14], [3.8, 0.68], [3.1, 0.7]]); b.word('wendaroo', { at: [2.52, 0.48], wide: 0.42, tall: 0.6, color: CORAL, style: heavy(0, { stretch: 95 }) }) },
  frontEnd: (b) => { b.fill(DARK_DENIM); twill(b, '#34465f', [-1.1, 0.03], [-0.4, 0.45], 0.05); seam(b, '#8fa0b2', [[-0.9, 0.24], [-0.68, 0.38], [-0.48, 0.385]]); b.shape('#ffffff', [[-0.78, 0.335], [-0.71, 0.335], [-0.71, 0.265], [-0.78, 0.265]]); b.word('larkspindle', { at: [-0.58, 0.3], wide: 0.23, tall: 0.075, color: '#ffffff' }) },
  rearEnd: (b) => { b.fill(DARK_DENIM); b.word('kyrvanta', { at: [0.34, 0.715], wide: 0.2, tall: 0.09, color: '#b9bec6', style: { name: 'KYRV', symbol: undefined, line: false, weight: 800 } }); small(b, 'gliskane', [0.34, 0.635], 0.2, '#b9bec6', { style: heavy() }) },
  plate: { nose: { along: -0.04, size: 0.11, color: '#1b2b52' }, cover: { at: [3.28, 0.72], size: 0.14, color: '#f0565a' } },
}

const [NIGHT_BLUE, SEA, GLINT] = ['#1c35a8', '#2f8f92', '#6fb0c8']
const sparkle = (b: Brush, colors: string[], from: Point, to: Point, count: number) => void scatter(b, colors, from, to, count, 0.007, (color, at, r) => b.round(color, at, r))
const RB_GLITTER: Design = {
  ...dye(RB_24, { [RB_24_BLUE]: NIGHT_BLUE }),
  tub: (b) => {
    b.fill(CARBON)
    const edge: Point[] = [[-1.25, 0.2], [-0.92, 0.29], [-0.6, 0.43], [-0.38, 0.475], [-0.18, 0.54], [0.05, 0.59], [0.3, 0.62], [0.9, 0.5], [1.3, 0.51], [1.7, 0.495], [2.4, 0.45]]
    above(b, NIGHT_BLUE, edge, false)
    b.fade('#4f9fb4', '#2a62b8', [-0.9, 0.5], [0.5, 0.7], [[-1.3, 1.3], ...edge.slice(0, 7), [0.5, 0.58], [0.5, 1.3]])
    b.fade('#2a62b8', NIGHT_BLUE, [0.5, 0.7], [1.1, 0.7], [[0.48, 1.3], [0.48, 0.58], [0.9, 0.5], [1.14, 0.505], [1.14, 1.3]])
    for (const [a, l] of [[-0.68, 0.3], [-0.5, 0.3]]) b.shape('#d5dfe8', [[a, 0.44 + (a + 0.68) * 0.25], [a + l * 0.5, 0.51 + (a + 0.68) * 0.25], [a + l, 0.56 + (a + 0.68) * 0.25], [a + l * 0.42, 0.54 + (a + 0.68) * 0.25]])
    sparkle(b, ['#bfe3ee', '#8fc6dc', '#3a7ad0'], [-0.9, 0.42], [1.2, 0.72], 120)
    b.word('wendaroo', { at: [0.66, 0.6], wide: 0.34, tall: 0.095, color: '#eef3f7', style: heavy(0, { stretch: 92 }) })
    b.word('larkspindle', { at: [2.06, 0.64], wide: 0.3, tall: 0.085, color: '#cfe0f0', style: { weight: 600 } })
  },
  cover: (b) => {
    dye(RB_24, { [RB_24_BLUE]: NIGHT_BLUE, [CORAL]: NIGHT_BLUE, [WHITE]: NIGHT_BLUE }).cover!(b)
    b.fade(NIGHT_BLUE, SEA, [2.5, 0.62], [3.3, 0.45], [[2.1, 0.66], [3.0, 0.64], [3.6, 0.58], [3.62, 0.47], [3.5, 0.47], [3.2, 0.36], [3.05, 0.2], [2.1, 0.2]])
    sparkle(b, ['#9fd6dc', GLINT, '#3f6fd8'], [2.2, 0.36], [3.5, 0.9], 130)
    b.word('kestruma', { at: [3.0, 0.53], wide: 0.34, tall: 0.06, color: '#eef3f7', style: plain({ weight: 900, lean: 0, stretch: 125 }) })
  },
  pod: (b) => {
    b.fill(CARBON)
    b.fade('#2443b8', SEA, [1.8, 0.62], [2.3, 0.34], flank)
    sparkle(b, ['#9fd6dc', GLINT, '#3f6fd8', '#c9ecee'], [1.4, 0.34], [3.3, 0.72], 170)
    kyrvBig(b, '#c3cdda')
  },
  frontEnd: (b) => { b.fade('#2b6aa6', '#3aa08c', [-0.5, 0.4], [-0.9, 0.12]); sparkle(b, ['#9fd6dc', '#c9ecee'], [-0.92, 0.08], [-0.46, 0.4], 34); b.word('larkspindle', { at: [-0.64, 0.28], wide: 0.3, tall: 0.09, color: '#eaf3f6' }) },
  rearEnd: (b) => { b.fade('#1d3f8c', SEA, [0, 0.9], [0.5, 0.5]); b.word('kyrvanta', { at: [0.34, 0.715], wide: 0.2, tall: 0.09, color: '#dfe8ee', style: { name: 'KYRV', symbol: undefined, line: false, weight: 800 } }) },
  plate: { nose: { along: -0.04, size: 0.11, color: '#ffffff' }, cover: { at: [3.28, 0.74], size: 0.13, color: '#f0565a' } },
}

// ---------------------------------------------------------------- Red Bull

const STALLION = '#c41c26'
/** Ragged blots of two reds, thinning out towards `to`. */
const blots = (b: Brush, from: Point, to: Point, count: number, size: number, colors = [STALLION, '#8f141f', STALLION]) =>
  void scatter(b, colors, from, to, count, size, (color, [a, u], r, turn) => b.shape(color, Array.from({ length: 9 }, (_, i): Point => { const q = r * (i % 2 ? 0.55 : 1.15) * (1 + 0.35 * Math.sin(i * 2.9 + turn)); return [a + Math.cos(turn + i * 0.698) * q * 1.5, u + Math.sin(turn + i * 0.698) * q] })))
const RED_BULL_STALLION: Design = {
  ...dye(RED_BULL_24, { [YELLOW_24]: '#f5c81c' }),
  tub: (b) => {
    b.fill(CARBON)
    above(b, RED_BULL_24_NAVY, [[-1.25, 0.15], [-0.7, 0.33], [-0.2, 0.42], [0.3, 0.42], [1.0, 0.36], [1.5, 0.3], [2.4, 0.3]], false)
    b.shape(STALLION, [[-1.3, 1.3], [-1.3, 0.2], [-0.7, 0.33], [-0.3, 0.41], [0.0, 0.46], [0.1, 0.6], [0.3, 0.62], [0.46, 0.74], [0.42, 1.3]])
    blots(b, [-0.5, 0.42], [0.3, 0.5], 14, 0.04, [RED_BULL_24_NAVY, '#8f141f'])
    blots(b, [0.2, 0.5], [1.5, 0.66], 30, 0.035)
    b.shape('#f5c81c', [[-1.3, 1.3], [-1.3, 0.22], [-1.08, 0.255], [-0.88, 0.295], [-0.72, 0.305], [-0.62, 0.42], [-0.56, 0.52], [-0.58, 1.3]])
    b.stripe(BULL_RED, 0.02, 0.01, [[0.72, 0.55], [1.12, 0.55]])
    b.word('gliskane', { at: [1.0, 0.56], wide: 0.34, tall: 0.1, color: '#ffffff', style: heavy(0.1) })
    b.word('barnaquay', { at: [1.88, 0.655], wide: 0.3, tall: 0.09, color: '#ffffff', style: heavy() })
  },
  cover: (b) => {
    b.fill(RED_BULL_24_NAVY)
    b.shape(STALLION, [[2.0, 1.3], [2.06, 0.79], [2.5, 0.78], [2.9, 0.75], [3.3, 0.72], [3.55, 0.62], [3.7, 0.8], [3.4, 1.3]])
    b.shape('#f5c81c', [[1.86, 1.3], [1.8, 0.78], [2.0, 0.76], [2.4, 0.765], [2.5, 0.82], [2.34, 1.3]])
    flame(b, [2.1, 0.8], 1.0, 0.3, 0.02, '#f5c81c')
    blots(b, [2.0, 0.44], [2.56, 0.64], 18, 0.045)
    b.word('kestruma', { at: [2.8, 0.56], wide: 0.62, tall: 0.15, color: '#e8333a', climb: -3, style: plain({ upper: false, weight: 900, lean: 0.1 }) })
    b.word('lumbraxa', { at: [3.5, 0.55], wide: 0.4, tall: 0.07, color: '#ffffff', style: heavy(0.1, { stretch: 125 }) })
  },
  pod: (b) => {
    blots(b, [1.4, 0.4], [2.7, 0.7], 46, 0.05)
    b.shape(CARBON, [[1.2, 0], [1.2, 0.4], [1.5, 0.4], [1.8, 0.35], [2.4, 0.28], [2.66, 0.42], [3.7, 0.36], [3.7, 0]])
    b.word('kestruma', { at: [1.96, 0.535], wide: 0.98, tall: 0.19, color: '#ffffff', climb: -4, style: plain({ weight: 700, stretch: 125, lean: 0 }) })
    for (const [name, a] of [['saltquern', 2.16], ['copperwhit', 2.38]] as const) small(b, name, [a, 0.335], 0.17, '#d9dce2', { style: plain({ upper: true }) })
  },
  frontWing: (b) => { RED_BULL_24.frontWing!(b); b.shape(STALLION, [[3.04, 0.14], [3.96, 0.14], [3.96, 1.05], [3.04, 1.05]]) },
  frontEnd: (b) => { b.fill(STALLION); blots(b, [-0.95, 0.05], [-0.5, 0.2], 10, 0.05, [RED_BULL_24_NAVY]); b.shape('#ffffff', [[-0.74, 0.3], [-0.68, 0.35], [-0.56, 0.35], [-0.5, 0.3], [-0.56, 0.25], [-0.68, 0.25]], true); b.shape(STALLION, [[-0.72, 0.3], [-0.67, 0.338], [-0.57, 0.338], [-0.52, 0.3], [-0.57, 0.262], [-0.67, 0.262]], true); b.word('solmarrow', { at: [-0.62, 0.3], wide: 0.17, tall: 0.06, color: '#ffffff', style: heavy() }) },
  rearWing: (b) => { b.fill(RED_BULL_24_NAVY); blots(b, [0.04, 0.08], [0.5, 0.48], 12, 0.05) },
  plate: { nose: { along: 0.28, size: 0.11, color: '#ffffff' }, cover: { at: [3.3, 0.83], size: 0.07, color: '#ffffff' } },
}

// ---------------------------------------------------------------- Williams

/** Red, white and blue bars cross over the engine cover, all of it set in rows of tiny print. */
const WILLIAMS_UNION: Design = {
  ...WILLIAMS_24,
  cover: (b) => {
    b.fill('#14245e')
    const mid: Point = [2.86, 0.66]
    const bar = (color: string, width: number, [x, y]: Point) => b.line(color, width, [[mid[0] - x, mid[1] - y], [mid[0] + x, mid[1] + y]], false)
    for (const [x, y] of [[1.3, 0.62], [1.3, -0.62]] as Point[]) { bar('#eef0f2', 0.15, [x, y]); bar('#c5202c', 0.055, [x, y]) }
    bar('#eef0f2', 0.24, [0, 0.9]); bar('#eef0f2', 0.24, [1.5, -0.12])
    bar('#c5202c', 0.14, [0, 0.9]); bar('#c5202c', 0.14, [1.5, -0.12])
    // Dashes of the tone below stand for the names, which cannot be read from any distance.
    for (let row = 0; row < 24; row++) for (let i = 0; i < 20; i++) { const l = 0.045 + 0.035 * Math.abs(Math.sin(row * 7.1 + i * 3.7)); b.line('#8f97ad', 0.0035, [[2.2 + i * 0.095, 0.34 + row * 0.03], [2.2 + i * 0.095 + l, 0.34 + row * 0.03]], false) }
    b.shape(CARBON, [[1.7, 1.3], [1.7, 0.74], [2.02, 0.735], [2.28, 0.815], [2.52, 0.92], [2.72, 0.94], [2.8, 1.3]])
    b.stripe('#ffffff', 0.016, 0.014, [[2.02, 0.735], [2.28, 0.815], [2.52, 0.92], [2.62, 0.935], [2.74, 0.94]])
    b.shape('#b4563a', [[1.7, 1.3], [1.7, 0.82], [1.94, 0.83], [2.06, 0.93], [2.09, 1.3]])
    b.word('copperwhit', { at: [2.31, 0.955], wide: 0.32, tall: 0.08, color: '#ffffff', style: heavy(0.1) })
    b.shape(CARBON, [[3.16, 0.2], [3.3, 0.36], [3.5, 0.48], [3.7, 0.5], [3.7, 0.66], [4.2, 0.66], [4.2, 0.2]])
  },
}

const LEMON = '#ffdd10'
const WILLIAMS_YELLOW: Design = {
  ...WILLIAMS_24,
  cover: (b) => {
    WILLIAMS_24.cover!(b)
    // Yellow from the dark intake to the tail, above a line that follows the shoulder.
    b.shape(LEMON, [[1.98, 0.66], [2.04, 0.74], [2.3, 0.825], [2.54, 0.925], [2.72, 0.945], [2.8, 1.3], [3.5, 1.3], [3.62, 0.7], [3.68, 0.62], [3.4, 0.545], [3.0, 0.575], [2.6, 0.615], [2.3, 0.635]])
    for (let i = 0; i < 5; i++) b.shape('#1d1c10', [[2.34 + i * 0.1, 0.68], [2.385 + i * 0.1, 0.68], [2.385 + i * 0.1, 0.72], [2.34 + i * 0.1, 0.72]])
    b.shape('#e9eef6', [[2.74, 0.83], [2.8, 0.865], [2.88, 0.865], [2.94, 0.83], [2.88, 0.795], [2.8, 0.795]], true)
    b.stripe(WILLIAMS_NAVY, 0.012, 0.012, [[2.76, 0.83], [2.84, 0.82], [2.92, 0.84]])
    b.word('saltquern', { at: [2.9, 0.735], wide: 0.34, tall: 0.085, color: WILLIAMS_NAVY, climb: -6, style: plain({ upper: false, lean: 0, weight: 600 }) })
  },
  plate: { ...WILLIAMS_24.plate, cover: { at: [3.34, 0.66], size: 0.1, color: '#1f3cc8' } },
}

// ---------------------------------------------------------------- Mercedes

const PETROL = '#17a79c'
const MERCEDES_TEAL: Design = {
  ...MERCEDES_24,
  tub: (b) => {
    const teal = dye(MERCEDES_24, { '#8693ad': PETROL, '#2fc0c4': PETROL, '#b32a26': PETROL, '#4c5058': '#0c6e68' })
    teal.tub!(b)
  },
  rearEnd: (b) => { b.fill('#0d0f11'); b.shape(PETROL, [[0.12, 0.72], [0.17, 0.78], [0.22, 0.72], [0.17, 0.66]]); small(b, 'quillmoor', [0.4, 0.72], 0.3, '#dfe3e6') },
  plate: { nose: { along: 0.28, size: 0.11, color: '#000000' }, cover: { at: [3.3, 0.735], size: 0.125, color: '#4f9fae' } },
}

// ---------------------------------------------------------------- Haas

const STAR_BLUE = '#20397c'
const HAAS_AUSTIN: Design = {
  ...HAAS_24,
  tub: (b) => {
    HAAS_24.tub!(b)
    b.shape(STAR_BLUE, [[0.52, 0.66], [0.64, 0.56], [0.98, 0.5], [1.3, 0.45], [1.3, 0.6], [1.02, 0.66], [0.9, 0.78], [0.62, 0.78]])
    for (const [a, u, r] of [[0.68, 0.66, 0.045], [0.84, 0.62, 0.036], [1.0, 0.57, 0.036], [1.15, 0.53, 0.028]]) star(b, '#ffffff', [a, u], r)
    // Stripes and a starred corner low on the side of the nose.
    for (let i = 0; i < 4; i++) b.stripe(i % 2 ? '#ffffff' : HAAS_24_RED, 0.014, 0.014, [[-0.32, 0.435 + i * 0.014], [-0.04, 0.475 + i * 0.014]])
    b.shape(STAR_BLUE, [[-0.34, 0.455], [-0.22, 0.472], [-0.22, 0.51], [-0.34, 0.49]])
  },
  pod: (b) => {
    b.fill(CARBON)
    b.stripe('#d9a5a4', 0.016, 0.01, [[1.5, 0.8], [1.68, 0.755], [1.95, 0.73], [2.3, 0.66]])
    // A spread wing in front of the name: blue feathers under grey and white ones, all from one shoulder.
    for (const [color, reach, lift] of [[STAR_BLUE, 1, 0], ['#b9c2d6', 0.72, 0.012], ['#ffffff', 0.46, 0.02]] as const) for (let i = 0; i < 6; i++) {
      const [turn, l] = [0.02 + i * 0.17, reach * (0.46 - i * 0.05)]
      const tip = (t: number, r: number): Point => [1.84 - Math.cos(t) * r, 0.41 + lift + Math.sin(t) * r * 0.95]
      b.shape(color, [tip(turn - 0.5, 0.03), tip(turn - 0.13, l * 0.8), tip(turn, l), tip(turn + 0.12, l * 0.86), tip(turn + 0.5, 0.03)])
    }
    for (const [a, u, r, c] of [[2.86, 0.4, 0.05, '#ffffff'], [2.99, 0.33, 0.036, HAAS_24_RED], [2.02, 0.665, 0.034, '#ffffff'], [2.16, 0.655, 0.028, HAAS_24_RED]] as const) star(b, c, [a, u], r)
    b.word('halveric', { at: [2.28, 0.45], wide: 1.06, tall: 0.3, color: '#f1f2f3', outline: INK, heavy: 0.1, climb: -8, style: { name: 'HALV', symbol: undefined, line: false, fill: true, weight: 900, stretch: 118, lean: 0.4 } })
  },
  cover: (b) => { HAAS_24.cover!(b); for (const [a, u, r] of [[2.62, 0.56, 0.036], [2.78, 0.545, 0.03], [2.92, 0.53, 0.024]]) star(b, '#6f8fd8', [a, u], r) },
  frontWing: (b) => {
    // Red and white stripes, with stars on blue at the outer ends.
    b.fill('#f2f3f4')
    for (let i = 0; i < 6; i++) b.shape(HAAS_24_RED, [[0, 0.16 + i * 0.12], [4, 0.16 + i * 0.12], [4, 0.22 + i * 0.12], [0, 0.22 + i * 0.12]])
    b.shape(STAR_BLUE, [[0, 0.72], [4, 0.66], [4, 1.05], [0, 1.05]])
    for (const [a, u] of [[1.5, 0.84], [2.5, 0.8], [3.5, 0.78], [0.5, 0.88]]) b.shape('#ffffff', Array.from({ length: 10 }, (_, i): Point => [a + Math.sin((i * Math.PI) / 5) * (i % 2 ? 0.14 : 0.34), u + Math.cos((i * Math.PI) / 5) * (i % 2 ? 0.02 : 0.05)]))
    b.word('halveric', { at: [2.3, 0.42], wide: 0.42, tall: 1.4, color: INK, outline: '#ffffff', heavy: 0.1, style: { name: 'HALV', symbol: undefined, line: false, fill: true, weight: 900, stretch: 118, lean: 0.4 } })
  },
  frontEnd: (b) => { HAAS_24.frontEnd!(b); star(b, STAR_BLUE, [-0.8, 0.33], 0.036) },
}

// ---------------------------------------------------------------- Sauber

/** Tongues of fire that start at `from` and lick backwards, each one leaning a little more. */
const tongues = (b: Brush, color: string, [a, u]: Point, long: number, tall: number, count: number, drop = 0) => {
  for (let i = 0; i < count; i++) {
    const [v, l] = [u + (tall * (i + 0.5)) / count - tall / 2, long * (0.7 + 0.3 * Math.abs(Math.sin(i * 2.1 + 0.6)))]
    const w = (tall / count) * 0.62
    b.shape(color, [[a, v + w], [a + l * 0.3, v + w * 1.2 - drop * 0.3], [a + l * 0.62, v + w * 0.3 - drop * 0.5], [a + l, v + w * 1.1 - drop], [a + l * 0.7, v - w * 0.7 - drop * 0.6], [a + l * 0.36, v - w * 0.5 - drop * 0.3], [a, v - w]], true)
  }
}
const SAUBER_FLAMES: Design = {
  ...SAUBER_24,
  tub: (b) => {
    b.fill(CARBON)
    above(b, KICK_GREEN, [[-1.25, 0.2], [-1.0, 0.27], [-0.7, 0.36], [-0.4, 0.45], [-0.1, 0.53], [0.1, 0.62], [0.24, 0.78], [0.26, 1.3]], false)
    tongues(b, CARBON, [-0.5, 0.56], -0.5, 0.16, 3, 0.16)
    tongues(b, KICK_GREEN, [0.0, 0.66], 0.62, 0.16, 3, -0.06)
    b.shape(CARBON, [[0.14, 1.3], [0.16, 0.8], [0.5, 0.82], [0.8, 0.8], [0.8, 1.3]])
    b.stripe(KICK_GREEN, 0.012, 0.03, [[-0.92, 0.275], [-0.7, 0.34], [-0.4, 0.395], [0.06, 0.4], [0.6, 0.42]])
    b.stripe(KICK_GREEN, 0.03, 0.06, [[0.6, 0.42], [0.96, 0.4], [1.36, 0.34], [1.7, 0.27], [1.9, 0.29]])
    b.word('hobbenscale', { at: [0.84, 0.62], wide: 0.26, tall: 0.07, color: '#ffffff', style: heavy(0, { weight: 700 }) })
    b.word('ombrevik', { at: [1.86, 0.665], wide: 0.36, tall: 0.075, color: '#ffffff', style: { symbol: undefined, upper: false } })
  },
  cover: (b) => {
    b.fill(CARBON)
    b.shape(KICK_GREEN, [[2.22, 1.3], [2.2, 0.9], [2.14, 0.76], [2.3, 0.72], [2.6, 0.72], [2.7, 0.8], [2.66, 1.3]])
    tongues(b, KICK_GREEN, [2.5, 0.78], 0.72, 0.34, 4, 0.14)
    tongues(b, KICK_GREEN, [2.3, 0.6], 0.84, 0.09, 2, 0.08)
    tongues(b, KICK_GREEN, [2.9, 0.47], 0.56, 0.12, 2, -0.02)
    velmBlock(b, [2.5, 0.86], 0.4, 0.15, { climb: -4, outline: INK, heavy: 0.1 })
    b.word('pondrake', { at: [3.24, 0.57], wide: 0.22, tall: 0.07, color: '#e8eaec', style: plain({ upper: false, lean: 0.1 }) })
  },
  pod: (b) => {
    b.fill(CARBON)
    b.shape(KICK_GREEN, [[1.62, 0.5], [1.76, 0.58], [2.1, 0.6], [2.5, 0.58], [2.76, 0.52], [2.92, 0.42], [2.96, 0.3], [2.8, 0.245], [2.4, 0.26], [2.0, 0.315], [1.72, 0.38]], true)
    tongues(b, CARBON, [2.96, 0.42], -0.62, 0.26, 4, 0.02)
    b.stripe(KICK_GREEN, 0.05, 0.05, [[1.3, 0.4], [1.6, 0.35], [2.0, 0.285], [2.5, 0.235], [2.95, 0.235]])
    velmBlock(b, [2.06, 0.45], 0.64, 0.21, { climb: -5, outline: '#15331a', heavy: 0.1 })
    for (const [name, a] of [['cindreva', 2.16], ['equivane', 2.36], ['fennimarsh', 2.56], ['umbrelis', 2.76], ['ruskelby', 2.96]] as const) small(b, name, [a, 0.165], 0.14, '#e4e6ea')
  },
  frontWing: (b) => { b.fill(KICK_GREEN); for (const [a, u] of [[1.5, 0.3], [1.5, 0.62], [2.5, 0.46], [2.5, 0.78], [3.5, 0.3], [3.5, 0.64]]) b.shape(CARBON, [[a - 0.4, u - 0.1], [a, u + 0.02], [a + 0.4, u - 0.02], [a + 0.1, u + 0.1], [a - 0.3, u + 0.05]], true); b.shape(CARBON, [[0, -0.1], [0.9, -0.1], [0.9, 1.1], [0, 1.1]]) },
  frontEnd: (b) => { b.fill(CARBON); tongues(b, KICK_GREEN, [-0.98, 0.22], 0.46, 0.24, 3, -0.08); velmBlock(b, [-0.64, 0.3], 0.24, 0.085, { outline: INK, heavy: 0.1 }) },
  rearWing: (b) => { b.fill(CARBON); b.shape(KICK_GREEN, [[0.2, 0.14], [0.42, 0.2], [0.3, 0.27], [0.5, 0.34], [0.34, 0.4], [0.6, 0.6], [-0.1, 0.6], [0.06, 0.4], [-0.02, 0.3], [0.14, 0.24]]) },
  rearEnd: (b) => { b.fill(CARBON); tongues(b, KICK_GREEN, [0.0, 0.74], 0.6, 0.3, 4, 0.06); small(b, 'pondrake', [0.34, 0.56], 0.26, '#e8eaec') },
  plate: { nose: { along: -0.02, size: 0.1, color: INK }, cover: { at: [3.56, 0.5], size: 0.055, color: '#ffffff' } },
}

export const ONE_OFFS_24: Record<string, Record<string, Design>> = {
  '2024-bahrain': { Alpine: ALPINE_OPENING },
  '2024-saudi-arabian': { Alpine: ALPINE_OPENING },
  '2024-australian': { Alpine: ALPINE_OPENING },
  '2024-japanese': { McLaren: MCLAREN_SUZUKA },
  '2024-miami': { Ferrari: FERRARI_MIAMI, RB: RB_CHAMELEON },
  '2024-monaco': { McLaren: MCLAREN_MONACO },
  '2024-british': { 'Red Bull Racing': RED_BULL_STALLION, Williams: WILLIAMS_UNION },
  '2024-belgian': { Alpine: ALPINE_SPA },
  '2024-singapore': { Mercedes: MERCEDES_TEAL, RB: RB_DENIM, McLaren: MCLAREN_SINGAPORE },
  '2024-united-states': { Alpine: ALPINE_AUSTIN, McLaren: MCLAREN_CHROME, 'Haas F1 Team': HAAS_AUSTIN },
  '2024-mexico-city': { Williams: WILLIAMS_YELLOW },
  '2024-sao-paulo': { Williams: WILLIAMS_YELLOW },
  '2024-las-vegas': { Williams: WILLIAMS_YELLOW, RB: RB_GLITTER, 'Kick Sauber': SAUBER_FLAMES, Alpine: ALPINE_ALL_PINK },
  '2024-qatar': { Alpine: ALPINE_ALL_PINK },
  '2024-abu-dhabi': { Alpine: ALPINE_ALL_PINK },
}
