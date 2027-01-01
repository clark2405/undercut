import type { Brush, Design, Lettering, Point } from './car-livery'
import { above, badge, BULL_RED, flame, flaps, heavy, PAPAYA, plain, small, SPARKLE, WHITE } from './car-sheet-kit'
import { INK } from './car-sheets-2025'
import { CARBON } from './liveries'

/** What is painted on the cars of 2024. See car-sheets.ts. */

/** The big short name on the green and black car, in plain upright capitals. */
export const velmBlock = (b: Brush, at: Point, wide: number, tall: number, more: Partial<Lettering> = {}) =>
  b.word('velmoora', { at, wide, tall, color: '#ffffff', ...more, style: { name: 'VELM', symbol: undefined, line: false, fill: true, weight: 800, stretch: 108, lean: 0, serif: false, upper: true, ...more.style } })

/** The blades of the front wing painted in front and bare towards the back, as on wings with dark slots. */
const blades = (b: Brush, color: string, inner: number, outer: number) => {
  for (const [from, to] of [[1.08, 1.86], [2.12, 2.84], [3.14, 3.86]]) b.shape(color, [[from, inner], [to, inner], [to, outer], [from, outer]])
}

export const [PINK_24, PALE_PINK, SKY_24, ROYAL] = ['#ec5c80', '#f594ad', '#2f93e6', '#2232b0']
export const ALPINE_24: Design = {
  body: (b) => b.fill(CARBON),
  tub: (b) => {
    // A pink band between the bare side and the bare top of the nose, and a pink tip.
    b.shape(PINK_24, [[-1.3, 1.3], [-1.3, 0.22], [-1.13, 0.28], [-0.9, 0.35], [-0.7, 0.4], [-0.5, 0.445], [-0.25, 0.5], [-0.14, 0.545], [0.06, 0.6], [0.2, 0.65], [0.36, 0.7], [0.52, 0.71], [0.66, 0.76], [0.7, 0.9], [0.58, 0.86], [0.4, 0.78], [0.2, 0.72], [0, 0.655], [-0.2, 0.6], [-0.42, 0.55], [-0.62, 0.5], [-0.82, 0.45], [-0.98, 0.415], [-1.04, 0.44], [-1.05, 1.3]])
    b.shape(PALE_PINK, [[-0.4, 0.465], [-0.25, 0.5], [-0.14, 0.545], [0.06, 0.6], [0.06, 0.67], [-0.2, 0.6], [-0.36, 0.565]])
    b.shape('#f8c3cc', [[0.5, 0.64], [0.63, 0.59], [0.86, 0.6], [0.98, 0.78], [0.66, 0.77]])
    b.word('wendaroo', { at: [0.79, 0.69], wide: 0.26, tall: 0.06, color: INK, style: plain({ upper: false, weight: 500, lean: 0.3 }) })
    b.word('caldrivo', { at: [-0.53, 0.385], wide: 0.3, tall: 0.075, color: '#f1eef0', climb: 13, style: plain({ lean: 0, weight: 600 }) })
    b.round('#ffffff', [1.69, 0.625], 0.062)
    b.round(CARBON, [1.69, 0.625], 0.024)
    small(b, 'micorva', [1.9, 0.62], 0.24, '#ffffff', { style: plain() })
  },
  cover: (b) => {
    b.fill(CARBON)
    // Slanted pink patches in two shades, bare between them.
    b.shape(PINK_24, [[2.26, 0.71], [2.44, 0.93], [2.72, 0.925], [2.62, 0.7]])
    b.shape(PALE_PINK, [[2.62, 0.7], [2.72, 0.925], [2.86, 0.9], [2.99, 0.845], [2.86, 0.7]])
    b.shape(PINK_24, [[1.96, 0.62], [2.05, 0.7], [2.34, 0.7], [2.24, 0.635]])
    b.word('ruskelby', { at: [2.47, 0.775], wide: 0.5, tall: 0.115, color: '#d3202a', outline: '#ffffff', heavy: 0.16, style: plain({ upper: false, weight: 800 }) })
    b.word('equivane', { at: [2.4, 1.0], wide: 0.3, tall: 0.07, color: '#ffffff', style: heavy() })
    small(b, 'umbrelis', [2.24, 0.59], 0.28, '#ffffff', { style: { upper: false, weight: 700 } })
    // The tail: pink, then blue, with slanted white bars across it.
    b.shape(PALE_PINK, [[2.72, 0.43], [2.95, 0.52], [3.08, 0.65], [3.2, 0.76], [3.42, 0.66], [3.42, 0.44], [3.0, 0.4]])
    b.shape(SKY_24, [[3.32, 0.49], [3.4, 0.68], [3.55, 0.6], [3.8, 0.59], [3.87, 0.53], [3.6, 0.505]])
    b.shape(PALE_PINK, [[3.0, 0.5], [3.6, 0.505], [3.86, 0.53], [3.72, 0.455], [3.42, 0.44], [3.1, 0.44]])
    for (const [a, w] of [[2.8, 0.17], [3.02, 0.12], [3.19, 0.07]]) b.shape('#f6f3f5', [[a, 0.43], [a + w, 0.43], [a + w + 0.17, 0.645], [a + 0.17 + w * 0.3, 0.645]])
    for (let i = 0; i < 6; i++) b.stripe('#2c3036', 0.006, 0.012, [[2.44 + i * 0.075, 0.66], [2.46 + i * 0.075, 0.6]])
  },
  pod: (b) => {
    b.fill(CARBON)
    b.shape(PINK_24, [[1.42, 0.445], [1.62, 0.545], [1.76, 0.585], [2.38, 0.575], [2.56, 0.47], [2.69, 0.37], [2.64, 0.31], [2.5, 0.265], [2.1, 0.3], [1.9, 0.33], [1.75, 0.4]])
    b.shape(PALE_PINK, [[1.7, 0.565], [1.76, 0.59], [2.38, 0.58], [2.45, 0.53], [2.2, 0.55]])
    b.shape(PALE_PINK, [[1.95, 0.32], [2.4, 0.262], [2.84, 0.235], [2.83, 0.21], [2.4, 0.235], [1.95, 0.295]])
    b.word('pellune', { at: [2.15, 0.43], wide: 0.82, tall: 0.27, color: ROYAL, outline: '#ffffff', heavy: 0.13, climb: -4, style: { name: 'PLV', symbol: undefined, line: false, fill: true, weight: 900, lean: 0.1, stretch: 125, upper: true } })
    small(b, 'gliskane', [1.5, 0.6], 0.14, '#f3b9c8', { style: heavy() })
    small(b, 'umbrelis', [2.78, 0.34], 0.12, '#ffffff')
    for (const [name, a] of [['caldrivo', 2.1], ['wendaroo', 2.34], ['saltquern', 2.58]] as const) small(b, name, [a, 0.185], 0.18, '#e4e6ea', { style: plain() })
  },
  frontWing: (b) => { b.fill(CARBON); b.word('pellune', { at: [2.05, 0.49], wide: 0.6, tall: 1.9, color: ROYAL, outline: '#f6d9e2', heavy: 0.09, style: { name: 'PLV', symbol: undefined, line: false, fill: true, weight: 900, lean: 0.1, stretch: 125, upper: true } }) },
  frontEnd: (b) => { b.fill(CARBON); small(b, 'quillmoor', [-0.6, 0.365], 0.24, '#ffffff'); b.word('umbrelis', { at: [-0.62, 0.225], wide: 0.22, tall: 0.07, color: '#ffffff', style: { upper: false, weight: 700, space: 0 } }) },
  rearWing: (b) => { b.fill(ROYAL); b.shape(CARBON, [[0.4, -0.1], [0.6, -0.1], [0.6, 0.6], [0.4, 0.6]]); b.shape(PINK_24, [[0.385, -0.1], [0.4, -0.1], [0.4, 0.6], [0.385, 0.6]]) },
  rearEnd: (b) => { b.fill(CARBON); b.word('ruskelby', { at: [0.33, 0.72], wide: 0.42, tall: 0.1, color: '#d3202a', outline: '#ffffff', heavy: 0.13, style: plain({ upper: false, weight: 800 }) }) },
  plate: { nose: { along: -0.04, size: 0.11, color: '#ffffff' }, cover: { at: [3.63, 0.55], size: 0.075, color: INK } },
}

export const [ASTON_24_GREEN, LIME_24] = ['#07505a', '#c9dc4a']
export const ASTON_24: Design = {
  body: (b) => b.fill(ASTON_24_GREEN),
  tub: (b) => {
    b.fill(CARBON)
    above(b, ASTON_24_GREEN, [[-1.25, 0.24], [-0.9, 0.32], [-0.76, 0.37], [-0.3, 0.455], [0.0, 0.5], [0.3, 0.6], [0.8, 0.65], [1.1, 0.64], [1.5, 0.605], [2.4, 0.6]], false)
    b.fade('#0c7078', ASTON_24_GREEN, [0, 0.5], [0, 0.62], [[-0.7, 0.39], [-0.3, 0.46], [0, 0.505], [0.3, 0.61], [0.3, 0.72], [0, 0.62], [-0.7, 0.45]])
    b.stripe(LIME_24, 0.014, 0.022, [[-0.77, 0.368], [-0.52, 0.41], [-0.3, 0.44], [-0.04, 0.465], [0.24, 0.475]])
    b.stripe(LIME_24, 0.014, 0.012, [[1.08, 0.395], [1.4, 0.345], [1.74, 0.27], [1.78, 0.32], [2.3, 0.31]])
    b.stripe(LIME_24, 0.012, 0.012, [[0.5, 0.705], [0.62, 0.735], [0.72, 0.75]])
    b.word('copperwhit', { at: [-0.54, 0.38], wide: 0.32, tall: 0.05, color: '#d8e4e2', climb: 7, style: { upper: true, weight: 500 } })
    small(b, 'equivane', [1.44, 0.665], 0.2, '#ffffff', { style: heavy() })
    small(b, 'micorva', [1.84, 0.665], 0.32, '#ffffff', { style: plain() })
  },
  cover: (b) => {
    b.fill(ASTON_24_GREEN)
    b.fade('#0b6770', ASTON_24_GREEN, [2.3, 0.62], [2.3, 0.72], [[1.9, 0.5], [2.9, 0.5], [2.9, 0.72], [1.9, 0.72]])
    b.shape(CARBON, [[1.7, 1.3], [1.7, 0.85], [1.86, 0.85], [1.88, 1.3]])
    // Bare over the spine and round the tail, with a lime line along the spine.
    b.shape(CARBON, [[2.6, 1.3], [2.66, 1.0], [2.9, 0.93], [3.12, 0.86], [3.36, 0.785], [3.45, 0.68], [3.68, 0.6], [3.66, 0.5], [3.4, 0.42], [3.1, 0.3], [3.1, 0.2], [4.2, 0.2], [4.2, 1.3]])
    b.stripe(LIME_24, 0.03, 0.014, [[2.5, 1.03], [2.68, 0.985], [2.9, 0.925], [3.12, 0.855], [3.36, 0.785]])
    b.word('thalvern', { at: [2.46, 0.86], wide: 0.66, tall: 0.1, color: '#ffffff', climb: 1, style: { serif: false, weight: 500, lean: 0.12, space: 0.02, upper: true } })
    small(b, 'umbrelis', [2.07, 1.0], 0.3, '#ffffff', { style: { upper: false, weight: 700, space: 0 } })
    small(b, 'hobbenscale', [2.13, 0.75], 0.18, '#ffffff', { style: plain() })
    b.word('norrabex', { at: [2.77, 0.53], wide: 0.44, tall: 0.08, color: '#ffffff', second: '#e8412f', style: { upper: false, lean: 0.15 } })
    for (let i = 0; i < 3; i++) b.stripe('#063c44', 0.005, 0.02, [[2.25 + i * 0.3, 0.72], [2.42 + i * 0.3, 0.71], [2.56 + i * 0.3, 0.7]])
  },
  pod: (b) => {
    b.fill(ASTON_24_GREEN)
    b.shape(CARBON, [[1.2, 0], [1.2, 0.47], [1.44, 0.44], [1.75, 0.375], [2.05, 0.325], [2.3, 0.33], [2.48, 0.42], [2.66, 0.53], [2.95, 0.58], [3.3, 0.5], [3.7, 0.4], [3.7, 0]])
    b.stripe(LIME_24, 0.012, 0.014, [[1.8, 0.3], [2.25, 0.27], [2.65, 0.235], [2.95, 0.23]])
    b.word('equivane', { at: [1.64, 0.575], wide: 0.34, tall: 0.12, color: '#ffffff', style: heavy() })
    b.word('mossvane', { at: [2.08, 0.435], wide: 0.76, tall: 0.18, color: '#ffffff', climb: -3, style: { upper: false, symbol: undefined, weight: 800, stretch: 122 } })
    small(b, 'lumbraxa', [2.63, 0.35], 0.12, '#c8cccd', { style: plain() })
    small(b, 'fennimarsh', [2.78, 0.29], 0.16, '#c8cccd', { style: plain() })
  },
  frontWing: (b) => { b.fill(CARBON); b.word('mossvane', { at: [2.5, 0.5], wide: 0.54, tall: 1.2, color: '#ffffff', style: { symbol: undefined, weight: 800, stretch: 118 } }) },
  frontEnd: (b) => { b.fill(CARBON); b.word('halveric', { at: [-0.61, 0.355], wide: 0.24, tall: 0.085, color: '#ffffff', style: heavy(0, { name: 'EQV', stretch: 125 }) }) },
  rearWing: (b) => { b.fill(CARBON); b.shape('#3f9d8c', [[0.495, 0.3], [0.6, 0.3], [0.6, 0.6], [0.495, 0.6]]) },
  rearEnd: (b) => { b.fill(CARBON); b.shape('#c9cfb4', [[0.08, 0.675], [0.15, 0.675], [0.21, 0.765], [0.14, 0.765]]); b.word('saltquern', { at: [0.36, 0.72], wide: 0.32, tall: 0.075, color: '#c9cfb4', style: heavy(0.2, { weight: 700 }) }) },
  plate: { nose: { along: 0.28, size: 0.115, color: '#ffffff' }, cover: { at: [3.5, 0.58], size: 0.115, color: '#ffffff' } },
}

export const [RED_24, AMBER_24, CREAM_24] = ['#d92b25', '#f0ac38', '#f6efe6']
export const FERRARI_24: Design = {
  body: (b) => b.fill(RED_24),
  tub: (b) => {
    b.fill(CARBON)
    above(b, RED_24, [[-1.25, 0.2], [-0.95, 0.29], [-0.66, 0.355], [-0.34, 0.45], [-0.1, 0.5], [0.2, 0.54], [0.5, 0.52], [0.9, 0.52], [1.18, 0.545], [1.38, 0.5], [1.58, 0.4], [1.9, 0.34], [2.4, 0.3]], false)
    // A yellow and a white band round the nose, and again on the shoulder of the sidepod.
    b.stripe(AMBER_24, 0.05, 0.06, [[0.42, 0.62], [0.49, 0.74], [0.53, 0.86], [0.55, 1.02]])
    b.stripe(CREAM_24, 0.045, 0.06, [[0.49, 0.61], [0.56, 0.74], [0.6, 0.86], [0.62, 1.02]])
    b.word('norrabex', { at: [-0.51, 0.425], wide: 0.32, tall: 0.085, color: '#ffffff', climb: 9, style: { upper: false } })
    b.word('caldrivo', { at: [0.66, 0.585], wide: 0.26, tall: 0.06, color: '#ffffff', style: plain({ lean: 0, weight: 600 }) })
    badge(b, [0.85, 0.61], 0.058)
    badge(b, [-0.34, 0.515], 0.05)
    b.word('umbrelis', { at: [1.79, 0.74], wide: 0.16, tall: 0.07, color: '#ffffff', style: heavy(0, { upper: false }) })
    small(b, 'wendaroo', [1.44, 0.5], 0.13, '#ffffff', { style: heavy() })
  },
  cover: (b) => {
    b.fill(RED_24)
    b.shape(CARBON, [[1.92, 0.8], [1.94, 0.9], [2.06, 0.93], [2.12, 0.9], [2.09, 0.8]])
    b.round('#ffffff', [2.32, 0.85], 0.15)
    b.round('#1a72d0', [2.32, 0.85], 0.134)
    b.word('astrubel', { at: [2.32, 0.85], wide: 0.24, tall: 0.09, color: '#ffffff', style: plain() })
    badge(b, [2.03, 0.76], 0.04)
    small(b, 'solmarrow', [1.95, 1.02], 0.17, '#ffffff', { style: heavy() })
    b.word('norrabex', { at: [3.25, 0.565], wide: 0.7, tall: 0.12, color: '#ffffff', style: { upper: false, weight: 700 } })
    for (let i = 0; i < 6; i++) b.stripe('#8f1412', 0.005, 0.014, [[2.4 + i * 0.085, 0.645], [2.38 + i * 0.085, 0.6], [2.43 + i * 0.085, 0.56]])
    b.shape(CARBON, [[2.76, 0.2], [2.76, 0.46], [3.1, 0.455], [3.55, 0.44], [3.7, 0.5], [3.72, 0.62], [4.2, 0.62], [4.2, 0.2]])
    b.stripe(CREAM_24, 0.026, 0.01, [[2.15, 0.555], [2.4, 0.525], [2.8, 0.49], [3.2, 0.462], [3.58, 0.445]])
    b.stripe(AMBER_24, 0.02, 0.006, [[2.15, 0.58], [2.4, 0.548], [2.8, 0.51], [3.2, 0.478], [3.5, 0.455]])
  },
  pod: (b) => {
    // Bare under the pod and behind it.
    b.shape(CARBON, [[1.2, 0], [1.2, 0.4], [1.42, 0.42], [1.7, 0.36], [2.0, 0.3], [2.4, 0.245], [2.9, 0.225], [3.02, 0.29], [2.9, 0.41], [2.66, 0.54], [2.36, 0.625], [2.56, 0.7], [2.9, 0.62], [3.7, 0.45], [3.7, 0]])
    b.stripe(AMBER_24, 0.05, 0.03, [[1.38, 0.5], [1.5, 0.61], [1.64, 0.7], [1.82, 0.7], [2.1, 0.7], [2.42, 0.8]])
    b.stripe(CREAM_24, 0.05, 0.035, [[1.43, 0.455], [1.54, 0.57], [1.67, 0.655], [1.86, 0.66], [2.14, 0.655], [2.5, 0.73]])
    badge(b, [1.8, 0.515], 0.145)
    b.word('plovique', { at: [2.17, 0.485], wide: 0.3, tall: 0.09, color: '#ffffff', climb: -3, style: heavy() })
    b.word('copperwhit', { at: [2.15, 0.355], wide: 0.27, tall: 0.085, color: '#ffffff', climb: -3, style: { upper: true } })
    b.word('cindreva', { at: [2.62, 0.4], wide: 0.5, tall: 0.18, color: '#ffffff', climb: 4, style: { lean: 0.3, weight: 700 } })
    for (const [name, a] of [['fennimarsh', 2.0], ['umbrelis', 2.26], ['larkspindle', 2.5], ['wendaroo', 2.74], ['saltquern', 2.98]] as const) small(b, name, [a, 0.19], 0.18, '#e4e6ea', { style: plain() })
  },
  frontWing: (b) => {
    b.fill(CARBON)
    b.shape(RED_24, [[1.02, 0.14], [1.92, 0.14], [1.98, 0.7], [4, 0.66], [4, 1.05], [0.9, 1.05], [1.02, 0.8]])
    b.shape(CREAM_24, [[2.08, 0.14], [2.86, 0.14], [2.86, 0.62], [2.08, 0.66]])
    b.shape(CREAM_24, [[3.12, 0.14], [3.72, 0.14], [3.72, 0.54], [3.12, 0.56]])
    b.round('#1a72d0', [2.5, 0.25], 0.055)
    b.round('#1a72d0', [3.4, 0.25], 0.055)
    b.word('caldrivo', { at: [1.46, 0.5], wide: 0.4, tall: 0.6, color: '#ffffff', style: plain() })
  },
  frontEnd: (b) => { b.fill(RED_24); b.shape(CARBON, [[-1, 0], [-0.4, 0], [-0.4, 0.2], [-1, 0.205]]); b.stripe(CARBON, 0.02, 0.02, [[-0.88, 0.25], [-0.7, 0.27], [-0.5, 0.325]]); b.word('norrabex', { at: [-0.64, 0.345], wide: 0.24, tall: 0.08, color: '#ffffff', style: { upper: false } }) },
  rearWing: (b) => { b.fill(CARBON); b.shape(RED_24, [[-0.1, -0.1], [0.24, -0.1], [0.24, 0.6], [-0.1, 0.6]]) },
  rearEnd: (b) => { b.fill(CARBON); b.shape('#b51c1a', [[-0.1, 1.1], [-0.1, 0.665], [0.7, 0.665], [0.7, 1.1]]); badge(b, [0.13, 0.715], 0.036); b.word('caldrivo', { at: [0.36, 0.715], wide: 0.34, tall: 0.07, color: '#ffffff', style: plain({ upper: false }) }); b.word('gliskane', { at: [0.35, 0.62], wide: 0.34, tall: 0.07, color: '#e8eaec', second: '#c8b23a', style: heavy(0.1, { split: 4 }) }) },
  plate: { nose: { along: -0.04, size: 0.12, color: '#fff3d0' }, cover: { at: [3.27, 0.74], size: 0.125, color: '#fdf0c4' } },
}

export const HAAS_24_RED = '#e02420'
const halvBlock = (b: Brush, at: Point, wide: number, tall: number, color: string, more: Partial<Lettering> = {}) =>
  b.word('halveric', { at, wide, tall, color, ...more, style: { name: 'HALV', symbol: undefined, line: false, fill: true, weight: 900, stretch: 118, lean: 0.4 } })
export const HAAS_24: Design = {
  body: (b) => b.fill(CARBON),
  tub: (b) => {
    b.fill(CARBON)
    // A white band along the nose that ends in the white rim of the cockpit.
    b.shape(WHITE, [[-1.3, 0.2], [-1.12, 0.23], [-0.95, 0.31], [-0.72, 0.415], [-0.45, 0.49], [-0.2, 0.555], [0.02, 0.61], [0.18, 0.67], [0.32, 0.73], [0.46, 0.79], [0.62, 0.825], [0.94, 0.82], [1.04, 0.7], [1.12, 0.66], [1.2, 0.7], [1.1, 0.86], [1.1, 1.3], [0.5, 1.3], [0.5, 0.8], [0.4, 0.755], [0.2, 0.7], [0.02, 0.645], [-0.2, 0.585], [-0.45, 0.518], [-0.72, 0.442], [-0.95, 0.36], [-1.04, 0.38], [-1.08, 1.3], [-1.3, 1.3]])
    b.shape(HAAS_24_RED, [[-1.12, 0.4], [-1.02, 0.4], [-0.74, 0.485], [-0.74, 0.6], [-1.12, 0.6]])
    b.stripe(HAAS_24_RED, 0.01, 0.012, [[-1.15, 0.22], [-0.95, 0.3], [-0.72, 0.405], [-0.45, 0.48]])
    b.shape(WHITE, [[0.5, 0.685], [0.62, 0.72], [0.78, 0.71], [0.62, 0.68]])
    // A pale line low on the side.
    b.stripe('#d4d8da', 0.014, 0.028, [[-0.66, 0.375], [-0.42, 0.41], [-0.12, 0.42], [0.08, 0.42]])
    b.stripe('#9aa0a3', 0.03, 0.012, [[0.84, 0.42], [1.08, 0.4], [1.4, 0.35], [1.74, 0.275], [1.78, 0.335], [2.2, 0.315]])
    b.shape(WHITE, [[1.72, 0.9], [1.78, 0.74], [2.4, 0.72], [2.4, 0.9]])
    b.stripe(WHITE, 0.012, 0.012, [[1.45, 0.625], [1.73, 0.62], [1.8, 0.59], [2.2, 0.6]])
    b.stripe(HAAS_24_RED, 0.006, 0.006, [[1.45, 0.614], [1.73, 0.608], [1.8, 0.578], [2.2, 0.588]])
    b.word('barnaquay', { at: [1.81, 0.66], wide: 0.34, tall: 0.07, color: '#ffffff', outline: '#a3232a', heavy: 0.22, style: heavy() })
    small(b, 'larkspindle', [-0.34, 0.48], 0.16, '#b9c0c6')
  },
  cover: (b) => {
    b.fill(CARBON)
    b.shape(WHITE, [[1.7, 0.92], [1.9, 0.86], [1.99, 0.75], [2.1, 0.72], [2.32, 0.715], [2.32, 0.7], [1.98, 0.69], [1.7, 0.7]])
    b.round(HAAS_24_RED, [2.33, 0.9], 0.172)
    // Three plain bars on the red disc.
    for (let i = 0; i < 3; i++) b.line('#ffffff', 0.03, [[2.23 + i * 0.07, 0.83], [2.285 + i * 0.07, 0.97]], false)
    b.round('#8e2023', [2.0, 0.825], 0.055)
    b.round(CARBON, [2.0, 0.825], 0.045)
    b.word('ruskelby', { at: [2.84, 0.795], wide: 0.66, tall: 0.12, color: '#ffffff', climb: -9, style: plain({ upper: false, weight: 600, stretch: 100 }) })
    for (let i = 0; i < 6; i++) b.stripe('#303338', 0.006, 0.012, [[2.52 + i * 0.075, 0.655 - i * 0.012], [2.5 + i * 0.075, 0.61 - i * 0.014]])
    for (const [name, a] of [['saltquern', 3.0], ['yonderlith', 3.14]] as const) small(b, name, [a, 0.43], 0.1, '#c8ccd0')
  },
  pod: (b) => {
    b.fill(CARBON)
    b.stripe('#d9a5a4', 0.016, 0.01, [[1.5, 0.8], [1.68, 0.755], [1.95, 0.73], [2.3, 0.66]])
    halvBlock(b, [2.14, 0.475], 1.36, 0.38, '#f1f2f3', { climb: -8 })
  },
  frontWing: (b) => {
    b.fill(CARBON)
    b.shape(HAAS_24_RED, [[1.04, 0.16], [4, 0.16], [4, 0.7], [2.2, 0.76], [1.04, 1.05]])
    b.shape(WHITE, [[2.1, 1.05], [2.2, 0.78], [4, 0.68], [4, 1.05]])
    halvBlock(b, [2.2, 0.46], 0.5, 1.7, '#ffffff')
  },
  frontEnd: (b) => { b.fill(CARBON); b.shape(WHITE, [[-1, 0.24], [-0.86, 0.255], [-0.66, 0.295], [-0.55, 0.335], [-0.4, 0.35], [-0.4, 0.5], [-1, 0.5]]); b.stripe(HAAS_24_RED, 0.022, 0.014, [[-0.94, 0.225], [-0.86, 0.222], [-0.74, 0.235], [-0.62, 0.265]]); small(b, 'pondrake', [-0.62, 0.385], 0.18, HAAS_24_RED, { second: INK }) },
  rearWing: (b) => b.fill(HAAS_24_RED),
  rearEnd: (b) => { b.fill(CARBON); b.shape(WHITE, [[-0.05, 0.665], [0.55, 0.755], [0.7, 0.77], [0.7, 0.66], [0.3, 0.64]]); b.shape(HAAS_24_RED, [[0.28, 0.61], [0.36, 0.665], [0.7, 0.68], [0.7, 0.6]]) },
  plate: { nose: { along: -0.12, size: 0.1, color: '#ffffff' }, cover: { at: [3.36, 0.56], size: 0.12, color: '#ffffff' } },
}

export const MCLAREN_24: Design = {
  body: (b) => b.fill(CARBON),
  tub: (b) => {
    b.fill(CARBON)
    above(b, PAPAYA, [[-0.99, 0.4], [-0.84, 0.355], [-0.6, 0.395], [-0.35, 0.445], [-0.1, 0.5], [0.08, 0.53], [0.3, 0.59], [0.5, 0.605], [0.56, 0.61], [0.64, 0.7], [0.72, 0.79], [0.88, 0.88], [0.95, 1.3]], false)
    b.shape(CARBON, [[-1.4, 1.3], [-1.4, 0.1], [-1.0, 0.2], [-0.9, 0.36], [-0.96, 1.3]])
    b.shape('#1a2a72', [[0.52, 0.48], [0.56, 0.6], [0.92, 0.605], [0.9, 0.49]])
    b.word('gliskane', { at: [0.74, 0.545], wide: 0.32, tall: 0.085, color: '#ffffff', style: heavy(0, { weight: 700 }) })
    b.word('larkspindle', { at: [0.74, 0.645], wide: 0.36, tall: 0.07, color: '#ffffff', climb: 3, style: heavy(0.15, { weight: 700 }) })
    b.word('solmarrow', { at: [-0.6, 0.345], wide: 0.28, tall: 0.07, color: '#ffffff', climb: 9, style: plain({ upper: true, serif: true, weight: 700 }) })
    small(b, 'ombrevik', [1.92, 0.625], 0.2, '#ffffff')
    small(b, 'equivane', [1.04, 0.63], 0.13, '#ffffff')
  },
  cover: (b) => {
    b.fill(CARBON)
    b.shape(PAPAYA, [[1.95, 1.3], [1.98, 0.935], [2.46, 0.945], [2.56, 1.02], [2.6, 1.3]])
    b.word('larkspindle', { at: [2.17, 1.02], wide: 0.24, tall: 0.08, color: INK, style: heavy(0, { upper: false }) })
    b.round('#d9463c', [2.04, 0.79], 0.06)
    b.round(CARBON, [2.04, 0.79], 0.046)
    b.word('zephrane', { at: [2.57, 0.81], wide: 0.82, tall: 0.18, color: '#ffffff', second: '#5b8def', climb: -4, style: { weight: 700, lean: 0, stretch: 100 } })
    // Papaya rises in a wedge towards the tail.
    b.shape(PAPAYA, [[2.62, 0.2], [2.7, 0.44], [2.86, 0.51], [3.0, 0.61], [3.13, 0.78], [3.28, 0.79], [3.42, 0.76], [3.54, 0.635], [3.7, 0.585], [3.72, 0.45], [3.5, 0.4], [3.3, 0.3], [3.3, 0.2]])
    b.shape(CARBON, [[3.31, 0.745], [3.4, 0.76], [3.41, 0.69], [3.31, 0.7]])
    b.word('micorva', { at: [3.28, 0.585], wide: 0.42, tall: 0.07, color: INK, climb: -4, style: { symbol: undefined, upper: true } })
    b.word('equivane', { at: [2.93, 0.49], wide: 0.26, tall: 0.06, color: INK, style: plain({ weight: 600 }) })
    for (let i = 0; i < 6; i++) b.stripe('#3c3f43', 0.008, 0.022, [[2.42 + i * 0.09, 0.66], [2.4 + i * 0.09, 0.61], [2.43 + i * 0.09, 0.56]])
  },
  pod: (b) => {
    b.fill(CARBON)
    b.shape(PAPAYA, [[1.2, 0.9], [1.2, 0.5], [1.4, 0.44], [1.54, 0.47], [1.72, 0.59], [1.68, 0.64], [1.4, 0.72]])
    b.shape(INK, [[1.38, 0.62], [1.38, 0.5], [1.6, 0.5], [1.6, 0.62]])
    small(b, 'ruskelby', [1.49, 0.56], 0.18, PAPAYA, { style: heavy() })
    b.word('gliskane', { at: [2.0, 0.47], wide: 0.68, tall: 0.18, color: '#ffffff', climb: -3, style: heavy(0, { stretch: 125, split: undefined }) })
    // The wedge from the cover comes down over the pod, split by a dark channel.
    b.shape(PAPAYA, [[2.26, 0.355], [2.6, 0.35], [2.9, 0.4], [2.76, 0.49], [2.5, 0.505], [2.42, 0.42]])
    b.shape(PAPAYA, [[2.34, 0.565], [2.56, 0.555], [2.8, 0.515], [2.94, 0.43], [3.2, 0.47], [3.7, 0.55], [3.7, 1.2], [2.9, 1.2], [2.54, 0.73]])
    for (const [name, a] of [['equivane', 2.72], ['solmarrow', 2.96]] as const) small(b, name, [a, 0.17], 0.16, '#e4e6ea', { style: plain() })
  },
  frontWing: (b) => { b.fill(CARBON); blades(b, PAPAYA, 0.17, 0.79); b.shape(PAPAYA, [[1.0, 0.86], [2.0, 0.8], [2.2, 0.8], [4, 0.75], [4, 1.05], [1.0, 1.05]]); b.word('micorva', { at: [1.46, 0.48], wide: 0.42, tall: 0.42, color: INK, style: plain({ upper: true }) }) },
  frontEnd: (b) => { b.fill(CARBON); b.shape(PAPAYA, [[-1, 0.18], [-0.88, 0.205], [-0.7, 0.235], [-0.4, 0.262], [-0.4, 0.5], [-1, 0.5]]); b.stripe(CARBON, 0.026, 0.022, [[-0.94, 0.25], [-0.84, 0.262], [-0.7, 0.275], [-0.5, 0.33]]); b.shape(INK, [[-0.72, 0.4], [-0.72, 0.325], [-0.52, 0.355], [-0.52, 0.42]]); small(b, 'ruskelby', [-0.62, 0.375], 0.17, PAPAYA, { climb: 8, style: heavy() }) },
  rearWing: (b) => b.fill(PAPAYA),
  rearEnd: (b) => { b.fill(PAPAYA); b.shape(CARBON, [[-0.1, 0.68], [0.06, 0.655], [0.3, 0.605], [0.7, 0.61], [0.7, 0.2], [-0.1, 0.2]]); small(b, 'solmarrow', [0.32, 0.715], 0.36, INK, { style: plain() }) },
  plate: { nose: { along: -0.03, size: 0.1, color: INK }, cover: { at: [3.6, 0.52], size: 0.05, color: INK } },
}

const [BLACK_24, SILVER_24, TEAL_24, MAROON] = ['#0d0f11', '#8693ad', '#2fc0c4', '#9c2420']
export const MERCEDES_24: Design = {
  body: (b) => b.fill(BLACK_24),
  tub: (b) => {
    b.fill(BLACK_24)
    // Turquoise shows between the silver on top and the black side, broader towards the cockpit.
    b.shape(TEAL_24, [[-0.72, 0.425], [-0.5, 0.46], [-0.3, 0.53], [-0.18, 0.565], [0.0, 0.59], [0.14, 0.605], [0.32, 0.6], [0.5, 0.65], [0.64, 0.65], [0.82, 0.66], [0.94, 0.625], [1.04, 0.665], [1.0, 0.75], [0.85, 0.79], [0.62, 0.81], [0.4, 0.8], [0.0, 0.7], [-0.4, 0.57]])
    above(b, SILVER_24, [[-1.25, 0.2], [-1.08, 0.28], [-0.9, 0.35], [-0.72, 0.43], [-0.5, 0.49], [-0.3, 0.55], [0.0, 0.64], [0.2, 0.68], [0.45, 0.715], [0.6, 0.735], [0.72, 0.8], [0.78, 1.3]], false)
    b.fade(SILVER_24, '#4c5058', [0.2, 0.9], [0.75, 0.9], [[0.2, 1.3], [0.2, 0.685], [0.45, 0.72], [0.6, 0.74], [0.72, 0.805], [0.78, 1.3]])
    b.shape('#b32a26', [[-0.44, 0.44], [-0.3, 0.485], [-0.28, 0.455], [-0.42, 0.415]])
    b.shape('#b32a26', [[-0.12, 0.505], [-0.06, 0.525], [0.05, 0.525], [0.05, 0.49], [-0.06, 0.485]])
    b.word('fennimarsh', { at: [-0.59, 0.392], wide: 0.29, tall: 0.07, color: '#ffffff', climb: 14, style: heavy(0, { upper: false }) })
    small(b, 'umbrelis', [1.45, 0.665], 0.17, '#ffffff', { style: heavy() })
  },
  cover: (b) => {
    b.fill(BLACK_24)
    // The intake is a deep red that ends in a soft edge.
    b.shape(MAROON, [[1.7, 1.3], [1.7, 0.84], [2.42, 0.84], [2.46, 1.3]])
    b.fade(MAROON, BLACK_24, [2.34, 0.95], [2.62, 0.93], [[2.32, 1.3], [2.32, 0.84], [2.66, 0.84], [2.66, 1.3]])
    b.word('thalvern', { at: [2.31, 0.95], wide: 0.44, tall: 0.13, color: '#f3f1f1', climb: 2, style: { serif: false, weight: 500, space: 0, stretch: 80, upper: true } })
    b.word('saltquern', { at: [2.46, 0.785], wide: 0.42, tall: 0.065, color: '#ffffff', style: { stretch: 120 } })
    b.word('micorva', { at: [2.22, 0.645], wide: 0.48, tall: 0.095, color: '#ffffff', style: { weight: 700 } })
    // Dim four-pointed stars over the tail.
    for (const [a, u, r] of [[3.0, 0.545, 0.1], [3.05, 0.68, 0.085], [3.24, 0.59, 0.1], [3.27, 0.47, 0.075], [3.45, 0.57, 0.095], [3.62, 0.55, 0.07], [2.84, 0.66, 0.05]]) SPARKLE(b, '#828d96', [a, u], r)
  },
  pod: (b) => {
    b.fill(BLACK_24)
    b.shape(TEAL_24, [[2.1, 0.505], [2.36, 0.475], [2.66, 0.355], [2.5, 0.39], [2.28, 0.43], [2.1, 0.445]])
    b.word('tessalume', { at: [1.9, 0.525], wide: 0.86, tall: 0.14, color: '#f1f3f4', outline: '#2aaeb2', heavy: 0.1, climb: -5, style: heavy(0, { upper: true, weight: 800 }) })
    b.word('micorva', { at: [2.9, 0.2], wide: 0.3, tall: 0.06, color: '#e6e9eb', style: { weight: 700 } })
  },
  frontWing: (b) => { b.fill(CARBON); b.word('tessalume', { at: [1.46, 0.66], wide: 0.32, tall: 0.5, color: '#ffffff', style: plain({ upper: true }) }); b.word('fennimarsh', { at: [0.5, 0.66], wide: 0.32, tall: 0.4, color: '#ffffff', style: plain() }) },
  frontEnd: (b) => { b.fill(CARBON); b.word('ilvarro', { at: [-0.62, 0.36], wide: 0.17, tall: 0.095, color: '#f0e4ea', style: plain({ name: 'ILV', upper: true, serif: true, weight: 600 }) }) },
  rearWing: (b) => { b.fill(BLACK_24); b.shape(TEAL_24, [[0.49, 0.36], [0.6, 0.36], [0.6, 0.6], [0.49, 0.6]]) },
  rearEnd: (b) => { b.fill(BLACK_24); small(b, 'quillmoor', [0.34, 0.735], 0.42, '#dfe3e6') },
  plate: { nose: { along: 0.28, size: 0.11, color: '#ffffff' }, cover: { at: [3.3, 0.735], size: 0.125, color: '#4f9fae' } },
}

export const [RB_24_BLUE, STEEL, CORAL] = ['#1c26ae', '#7f90b0', '#df3f42']
export const RB_24: Design = {
  body: (b) => b.fill(RB_24_BLUE),
  tub: (b) => {
    b.fill(CARBON)
    above(b, RB_24_BLUE, [[-1.25, 0.2], [-0.92, 0.29], [-0.6, 0.43], [-0.38, 0.475], [-0.18, 0.54], [0.05, 0.59], [0.3, 0.62], [0.9, 0.5], [1.3, 0.51], [1.7, 0.495], [2.4, 0.45]], false)
    // Steel wisps over the nose, then white round the driver with a red edge.
    for (const [a, l] of [[-0.68, 0.3], [-0.56, 0.34], [-0.42, 0.2]]) b.shape(STEEL, [[a, 0.43 + (a + 0.68) * 0.25], [a + l * 0.5, 0.505 + (a + 0.68) * 0.25], [a + l, 0.555 + (a + 0.68) * 0.25], [a + l * 0.42, 0.53 + (a + 0.68) * 0.25]])
    b.shape(CORAL, [[-0.68, 0.52], [-0.5, 0.57], [-0.5, 0.64], [-0.68, 0.6]])
    b.shape(CORAL, [[0.2, 0.75], [0.3, 0.73], [0.42, 0.62], [0.72, 0.5], [0.88, 0.385], [0.96, 0.39], [0.99, 0.55], [0.88, 0.62], [0.83, 0.7], [0.8, 0.8], [0.8, 1.3], [0.2, 1.3]])
    b.shape(WHITE, [[0.22, 0.79], [0.34, 0.75], [0.44, 0.64], [0.72, 0.52], [0.88, 0.4], [0.93, 0.4], [0.955, 0.55], [0.85, 0.61], [0.79, 0.69], [0.765, 0.8], [0.765, 1.3], [0.22, 1.3]])
    b.shape(CORAL, [[0.93, 0.565], [1.2, 0.465], [1.54, 0.278], [1.4, 0.3], [1.1, 0.375], [0.93, 0.39]])
    b.shape('#c9ccd0', [[0.945, 0.535], [1.2, 0.44], [1.46, 0.29], [1.1, 0.365], [0.945, 0.39]])
    b.word('wendaroo', { at: [0.64, 0.605], wide: 0.34, tall: 0.095, color: CORAL, style: heavy(0, { stretch: 92 }) })
    b.stripe(WHITE, 0.016, 0.018, [[1.34, 0.62], [1.64, 0.605], [2.2, 0.595]])
    b.shape('#8fa8d6', [[1.8, 0.685], [1.89, 0.68], [1.89, 0.605], [1.8, 0.61]])
    b.word('larkspindle', { at: [2.06, 0.64], wide: 0.3, tall: 0.085, color: '#9db4de', style: { weight: 600 } })
  },
  cover: (b) => {
    b.fill(RB_24_BLUE)
    b.shape(CARBON, [[1.7, 1.3], [1.7, 0.85], [1.86, 0.85], [1.88, 1.3]])
    // A big steel shape sweeps back from the intake, with ragged lower edges.
    b.fade('#b6c0d0', '#8593a8', [2.4, 1.0], [2.4, 0.76], [[1.94, 0.755], [2.06, 0.8], [2.12, 0.9], [2.18, 1.04], [2.2, 1.3], [2.62, 1.3], [2.74, 0.98], [2.88, 0.875], [3.02, 0.835], [3.05, 0.795], [2.98, 0.755], [2.9, 0.78], [2.88, 0.7], [2.74, 0.69], [2.68, 0.74], [2.66, 0.695], [2.4, 0.71], [2.36, 0.75], [2.3, 0.7], [2.12, 0.735]])
    for (const [a, u, l] of [[2.27, 0.8, 0.1], [2.42, 0.76, 0.06], [2.66, 0.82, 0.12], [2.33, 1.06, 0.07]]) b.stripe(RB_24_BLUE, 0.026, 0.006, [[a, u], [a - 0.012, u - l * 0.5], [a - 0.03, u - l]])
    b.shape(CORAL, [[2.12, 0.575], [2.35, 0.578], [3.0, 0.558], [3.5, 0.532], [3.24, 0.455], [3.1, 0.435], [2.64, 0.448], [2.36, 0.49]])
    b.shape(WHITE, [[2.2, 0.56], [2.36, 0.563], [3.0, 0.543], [3.4, 0.523], [3.2, 0.472], [3.09, 0.452], [2.66, 0.464], [2.4, 0.5]])
    b.word('kestruma', { at: [2.95, 0.503], wide: 0.38, tall: 0.065, color: CORAL, style: plain({ weight: 900, lean: 0, stretch: 125 }) })
    b.shape(CARBON, [[3.05, 0.2], [3.2, 0.36], [3.5, 0.47], [3.66, 0.46], [3.72, 0.56], [4.2, 0.5], [4.2, 0.2]])
  },
  pod: (b) => {
    b.fill(RB_24_BLUE)
    b.shape(CARBON, [[1.2, 0], [1.2, 0.47], [1.5, 0.435], [1.9, 0.35], [2.4, 0.3], [2.62, 0.41], [2.82, 0.43], [2.96, 0.55], [3.3, 0.5], [3.7, 0.4], [3.7, 0]])
    b.shape(CORAL, [[1.72, 0.745], [2.08, 0.57], [2.4, 0.585], [2.62, 0.67], [2.68, 0.76], [2.4, 0.95], [2.1, 0.86]])
    b.shape(WHITE, [[1.8, 0.735], [2.1, 0.592], [2.38, 0.607], [2.56, 0.68], [2.6, 0.74], [2.38, 0.9], [2.1, 0.82]])
    b.stripe('#b8c0ea', 0.01, 0.008, [[1.78, 0.69], [2.05, 0.565], [2.35, 0.48], [2.7, 0.39]])
    b.word('kyrvanta', { at: [2.02, 0.455], wide: 0.86, tall: 0.29, color: '#a7b0bf', climb: -9, style: { name: 'KYRV', symbol: undefined, line: false, fill: true, weight: 900, lean: 0.08, stretch: 105 } })
  },
  frontWing: (b) => { b.fill(CARBON); b.shape(WHITE, [[2.1, 0.12], [2.88, 0.12], [2.88, 0.72], [2.05, 0.74]]); b.shape(WHITE, [[3.1, 0.14], [3.88, 0.14], [3.8, 0.68], [3.1, 0.7]]); b.word('wendaroo', { at: [2.52, 0.48], wide: 0.42, tall: 0.6, color: CORAL, style: heavy(0, { stretch: 95 }) }) },
  frontEnd: (b) => { b.fill(CARBON); b.shape('#23c552', [[-0.78, 0.395], [-0.71, 0.395], [-0.71, 0.32], [-0.78, 0.32]]); b.word('larkspindle', { at: [-0.58, 0.355], wide: 0.23, tall: 0.075, color: '#ffffff' }) },
  rearWing: (b) => { b.fill(WHITE); b.shape(CARBON, [[0.47, -0.1], [0.6, -0.1], [0.6, 0.6], [0.47, 0.6]]) },
  rearEnd: (b) => { b.fill(CARBON); b.word('kyrvanta', { at: [0.34, 0.715], wide: 0.2, tall: 0.09, color: '#b9bec6', style: { name: 'KYRV', symbol: undefined, line: false, weight: 800 } }); small(b, 'gliskane', [0.34, 0.635], 0.2, '#b9bec6', { style: heavy() }) },
  plate: { nose: { along: -0.04, size: 0.11, color: '#fb9092' }, cover: { at: [3.28, 0.72], size: 0.14, color: '#f0565a' } },
}

export const [RED_BULL_24_NAVY, YELLOW_24] = ['#10142a', '#f3a72e']
export const RED_BULL_24: Design = {
  body: (b) => b.fill(RED_BULL_24_NAVY),
  tub: (b) => {
    b.fill(CARBON)
    above(b, RED_BULL_24_NAVY, [[-1.25, 0.15], [-0.7, 0.33], [-0.2, 0.42], [0.3, 0.42], [1.0, 0.36], [1.5, 0.3], [2.4, 0.3]], false)
    b.shape(YELLOW_24, [[-1.3, 1.3], [-1.3, 0.22], [-1.08, 0.255], [-0.88, 0.295], [-0.66, 0.305], [-0.56, 0.42], [-0.5, 0.52], [-0.52, 1.3]])
    flame(b, [-0.74, 0.31], 0.5, 0.2, -0.03, YELLOW_24)
    b.shape(BULL_RED, [[0.72, 0.565], [0.72, 0.545], [0.78, 0.535], [1.12, 0.54], [1.12, 0.56]])
    b.stripe('#cfd6ea', 0.012, 0.008, [[1.12, 0.592], [1.3, 0.582], [1.52, 0.56]])
    b.word('barnaquay', { at: [1.88, 0.655], wide: 0.3, tall: 0.09, color: '#ffffff', style: heavy() })
  },
  cover: (b) => {
    b.fill(RED_BULL_24_NAVY)
    b.shape(YELLOW_24, [[1.86, 1.3], [1.8, 0.78], [2.0, 0.76], [2.5, 0.765], [2.6, 0.82], [2.4, 1.3]])
    flame(b, [2.06, 0.79], 1.1, 0.33, 0.02, YELLOW_24)
    b.word('kestruma', { at: [2.8, 0.545], wide: 0.62, tall: 0.15, color: '#ec3b38', climb: -3, style: plain({ upper: false, weight: 900, lean: 0.1 }) })
    b.word('lumbraxa', { at: [3.52, 0.565], wide: 0.42, tall: 0.07, color: '#ffffff', style: heavy(0.1, { stretch: 125 }) })
    b.shape('#1b2036', [[2.5, 0.7], [2.82, 0.69], [2.82, 0.615], [2.5, 0.62]])
  },
  pod: (b) => {
    b.shape(CARBON, [[1.2, 0], [1.2, 0.4], [1.5, 0.4], [1.8, 0.35], [2.4, 0.28], [2.66, 0.42], [3.7, 0.36], [3.7, 0]])
    b.word('kestruma', { at: [1.96, 0.535], wide: 0.98, tall: 0.19, color: '#ffffff', climb: -4, style: plain({ weight: 700, stretch: 125, lean: 0 }) })
    for (const [name, a] of [['saltquern', 2.16], ['copperwhit', 2.38]] as const) small(b, name, [a, 0.335], 0.17, '#d9dce2', { style: plain({ upper: true }) })
  },
  frontWing: (b) => { b.fill(CARBON); b.shape(BULL_RED, [[0.55, 0.2], [0.95, 0.2], [0.95, 0.42], [0.55, 0.42]]); flaps(b, RED_BULL_24_NAVY, 2, 0.5); b.word('gliskane', { at: [2.5, 0.52], wide: 0.4, tall: 0.86, color: '#ffffff', style: heavy(0.1, { split: 5 }), second: YELLOW_24 }) },
  frontEnd: (b) => { b.fill(CARBON); b.shape('#ffffff', [[-0.74, 0.355], [-0.68, 0.405], [-0.56, 0.405], [-0.5, 0.355], [-0.56, 0.305], [-0.68, 0.305]], true); b.shape(RED_BULL_24_NAVY, [[-0.72, 0.355], [-0.67, 0.393], [-0.57, 0.393], [-0.52, 0.355], [-0.57, 0.317], [-0.67, 0.317]], true); b.word('solmarrow', { at: [-0.62, 0.355], wide: 0.17, tall: 0.06, color: '#ffffff', style: heavy() }) },
  rearWing: (b) => b.fill(RED_BULL_24_NAVY),
  rearEnd: (b) => { b.fill(CARBON); b.word('solmarrow', { at: [0.33, 0.735], wide: 0.44, tall: 0.1, color: '#dfe2e6', second: '#c22a30', style: { weight: 800 } }) },
  plate: { nose: { along: 0.28, size: 0.11, color: '#ec3b38' }, cover: { at: [3.36, 0.755], size: 0.07, color: '#ec3b38' } },
}

export const [KICK_GREEN, DEEP_GREEN] = ['#04cf32', '#0b7f2a']
export const SAUBER_24: Design = {
  body: (b) => b.fill(CARBON),
  tub: (b) => {
    b.fill(CARBON)
    // A bright band along the nose under a bare top, and a block beside the cockpit.
    b.shape(KICK_GREEN, [[-1.3, 1.3], [-1.3, 0.2], [-1.12, 0.22], [-0.9, 0.295], [-0.7, 0.36], [-0.5, 0.42], [-0.3, 0.47], [-0.18, 0.505], [0.03, 0.515], [0.06, 0.6], [0.16, 0.61], [0.3, 0.68], [0.36, 0.74], [0.24, 0.755], [0.1, 0.7], [-0.1, 0.62], [-0.3, 0.575], [-0.5, 0.525], [-0.7, 0.465], [-0.86, 0.42], [-1.0, 0.44], [-1.06, 1.3]])
    b.shape(KICK_GREEN, [[0.42, 0.645], [0.6, 0.585], [1.08, 0.59], [1.1, 0.66], [1.34, 0.7], [1.56, 0.745], [1.56, 0.8], [1.2, 0.74], [1.06, 0.8], [1.02, 1.3], [0.82, 1.3], [0.8, 0.8], [0.56, 0.755]])
    b.stripe(KICK_GREEN, 0.012, 0.03, [[-0.92, 0.275], [-0.7, 0.34], [-0.5, 0.38], [-0.26, 0.393], [0.06, 0.393]])
    b.stripe(KICK_GREEN, 0.045, 0.04, [[0.78, 0.42], [0.96, 0.4], [1.12, 0.375]])
    b.stripe(DEEP_GREEN, 0.045, 0.04, [[1.08, 0.38], [1.36, 0.33], [1.7, 0.265], [1.77, 0.305], [2.2, 0.295]])
    b.word('hobbenscale', { at: [0.81, 0.69], wide: 0.3, tall: 0.07, color: '#0c4a1c', style: heavy(0, { weight: 700 }) })
    b.word('equivane', { at: [0.76, 0.54], wide: 0.24, tall: 0.07, color: '#ffffff', style: plain({ weight: 600 }) })
    b.word('ombrevik', { at: [1.86, 0.665], wide: 0.36, tall: 0.075, color: '#ffffff', style: { symbol: undefined, upper: false } })
  },
  cover: (b) => {
    b.fill(CARBON)
    // One green path: down from the spine, back along the side and down again towards the floor.
    b.shape(KICK_GREEN, [[2.26, 1.3], [2.26, 1.05], [2.245, 0.93], [2.2, 0.82], [2.13, 0.735], [2.15, 0.705], [2.24, 0.69], [2.26, 0.61], [2.33, 0.557], [2.7, 0.55], [2.715, 0.475], [2.78, 0.425], [2.98, 0.33], [2.92, 0.43], [2.94, 0.51], [3.04, 0.585], [3.075, 0.64], [3.05, 0.68], [2.94, 0.712], [2.7, 0.73], [2.42, 0.748], [2.45, 0.86], [2.5, 0.98], [2.53, 1.08], [2.52, 1.3]])
    velmBlock(b, [2.7, 0.845], 0.44, 0.15, { climb: -4 })
    for (let i = 0; i < 6; i++) b.stripe(DEEP_GREEN, 0.006, 0.012, [[2.6 + i * 0.065, 0.655], [2.63 + i * 0.065, 0.645]])
    b.shape(KICK_GREEN, [[3.2, 0.705], [3.24, 0.765], [3.42, 0.775], [3.42, 0.72], [3.28, 0.7]])
    b.shape(DEEP_GREEN, [[3.3, 1.3], [3.34, 0.88], [3.44, 0.72], [3.62, 0.61], [4.2, 0.58], [4.2, 1.3]])
    b.word('pondrake', { at: [3.2, 0.53], wide: 0.3, tall: 0.07, color: '#e8eaec', style: plain({ upper: false, lean: 0.1 }) })
  },
  pod: (b) => {
    b.fill(CARBON)
    b.shape(KICK_GREEN, [[2.37, 0.52], [2.44, 0.63], [2.56, 0.73], [2.74, 0.63], [2.66, 0.55], [2.6, 0.455]])
    b.shape(KICK_GREEN, [[2.02, 0.755], [2.2, 0.79], [2.25, 0.85], [2.18, 0.95], [2.1, 0.86]])
    b.stripe(DEEP_GREEN, 0.035, 0.04, [[1.5, 0.36], [1.9, 0.305], [2.3, 0.255], [2.74, 0.225]])
    b.shape(KICK_GREEN, [[2.75, 0.39], [2.88, 0.345], [2.99, 0.27], [2.98, 0.215], [2.9, 0.195], [2.6, 0.21], [2.5, 0.235], [2.72, 0.25], [2.78, 0.3]], true)
    velmBlock(b, [1.9, 0.465], 0.64, 0.21, { climb: -7 })
    for (const [name, a] of [['cindreva', 2.16], ['equivane', 2.36], ['fennimarsh', 2.56], ['umbrelis', 2.76], ['ruskelby', 2.96]] as const) small(b, name, [a, 0.165], 0.14, '#e4e6ea')
  },
  frontWing: (b) => { b.fill(CARBON); blades(b, KICK_GREEN, 0.15, 0.8); b.shape(KICK_GREEN, [[0.2, 0.92], [0.98, 0.78], [0.98, 0.84], [0.4, 1.05]]) },
  frontEnd: (b) => { b.fill(CARBON); velmBlock(b, [-0.61, 0.36], 0.22, 0.075); b.stripe(KICK_GREEN, 0.012, 0.024, [[-0.9, 0.205], [-0.72, 0.232], [-0.42, 0.262]]); b.shape(KICK_GREEN, [[-1, 0.42], [-1, 0.23], [-0.88, 0.235], [-0.82, 0.28]]) },
  rearWing: (b) => b.fill(KICK_GREEN),
  rearEnd: (b) => { b.fill(CARBON); b.shape(KICK_GREEN, [[-0.1, 1.1], [-0.1, 0.69], [0.06, 0.667], [0.3, 0.612], [0.42, 0.6], [0.46, 0.5], [0.7, 0.45], [0.7, 1.1]]) },
  plate: { nose: { along: -0.02, size: 0.085, color: KICK_GREEN }, cover: { at: [3.52, 0.5], size: 0.055, color: '#ffffff' } },
}

export const [WILLIAMS_BLUE, WILLIAMS_NAVY] = ['#1a34d6', '#10164e']
export const WILLIAMS_24: Design = {
  body: (b) => b.fill(WILLIAMS_NAVY),
  tub: (b) => {
    b.fill(CARBON)
    // Bright blue nose, edged in white and red, that darkens round the cockpit.
    const line: Point[] = [[-1.3, 0.24], [-1.06, 0.245], [-0.88, 0.29], [-0.64, 0.375], [-0.4, 0.455], [-0.18, 0.515], [0.02, 0.56], [0.24, 0.61], [0.44, 0.635], [0.7, 0.645], [1.06, 0.65]]
    above(b, WILLIAMS_BLUE, line, false)
    b.fade(WILLIAMS_BLUE, WILLIAMS_NAVY, [0.4, 0.8], [1.0, 0.8], [[0.4, 1.3], [0.4, 0.635], [0.7, 0.65], [1.08, 0.655], [1.3, 0.7], [1.3, 1.3]])
    b.stripe('#d3222c', 0.012, 0.012, line.map(([a, u]): Point => [a, u - 0.012]))
    b.stripe('#ffffff', 0.012, 0.012, line)
    b.shape(WILLIAMS_NAVY, [[1.32, 0.485], [1.42, 0.56], [2.4, 0.575], [2.4, 0.4], [1.6, 0.445]])
    b.shape(WILLIAMS_NAVY, [[1.5, 0.64], [1.64, 0.665], [1.8, 0.78], [2.4, 0.78], [2.4, 0.62], [1.6, 0.615]])
    b.round('#ffffff', [-0.24, 0.57], 0.04)
    b.round('#e8672c', [-0.24, 0.57], 0.033)
  },
  cover: (b) => {
    b.fade('#16228a', WILLIAMS_NAVY, [2.1, 0.9], [2.9, 0.62])
    b.fade(WILLIAMS_NAVY, '#0c1030', [3.0, 0.5], [3.5, 0.5], [[3.0, 1.3], [3.0, 0.2], [4.2, 0.2], [4.2, 1.3]])
    b.shape(CARBON, [[1.7, 1.3], [1.7, 0.74], [2.02, 0.735], [2.28, 0.815], [2.52, 0.92], [2.72, 0.94], [2.8, 1.3]])
    b.stripe('#ffffff', 0.016, 0.014, [[2.02, 0.735], [2.28, 0.815], [2.52, 0.92], [2.62, 0.935], [2.74, 0.94]])
    b.shape('#b4563a', [[1.7, 1.3], [1.7, 0.82], [1.94, 0.83], [2.06, 0.93], [2.09, 1.3]])
    for (let i = 0; i < 8; i++) b.line('#8a3f28', 0.005, [[1.84 + i * 0.028, 0.83], [1.86 + i * 0.028, 1.25]], false)
    b.word('copperwhit', { at: [2.31, 0.955], wide: 0.32, tall: 0.08, color: '#ffffff', style: heavy(0.1) })
    b.round('#ffffff', [3.1, 0.455], 0.112)
    b.round('#e8672c', [3.1, 0.455], 0.096)
    b.shape(CARBON, [[3.16, 0.2], [3.3, 0.36], [3.5, 0.48], [3.7, 0.5], [3.7, 0.66], [4.2, 0.66], [4.2, 0.2]])
  },
  pod: (b) => {
    b.fill(WILLIAMS_NAVY)
    b.shape(WILLIAMS_BLUE, [[1.62, 0.43], [1.86, 0.5], [2.05, 0.605], [2.3, 0.54], [2.55, 0.46], [2.74, 0.37], [2.9, 0.285], [2.7, 0.235], [2.3, 0.265], [1.95, 0.33]])
    b.shape(CARBON, [[1.2, 0], [1.2, 0.47], [1.42, 0.44], [1.7, 0.37], [2.0, 0.305], [2.4, 0.24], [2.7, 0.215], [3.04, 0.25], [2.86, 0.31], [2.74, 0.43], [2.72, 0.52], [2.96, 0.54], [3.7, 0.4], [3.7, 0]])
    b.stripe('#d3222c', 0.012, 0.03, [[2.45, 0.235], [2.72, 0.222], [3.03, 0.255]])
    b.stripe('#ffffff', 0.012, 0.012, [[2.72, 0.47], [2.76, 0.4], [2.86, 0.3], [2.93, 0.27], [2.8, 0.243], [2.5, 0.248]])
    b.word('norrabex', { at: [1.76, 0.565], wide: 0.62, tall: 0.09, color: '#ffffff', second: '#ef5a44', climb: -2, style: { weight: 800, lean: 0 } })
    b.word('umbrelis', { at: [2.17, 0.415], wide: 0.68, tall: 0.12, color: '#ffffff', climb: -5, style: heavy(0, { space: 0, stretch: 118 }) })
  },
  frontWing: (b) => { b.fill(CARBON); b.stripe('#ffffff', 0.016, 0.016, [[0.6, 0.905], [2, 0.86], [4, 0.8]]); b.stripe('#d3222c', 0.012, 0.012, [[0.6, 0.925], [2, 0.88], [4, 0.82]]) },
  frontEnd: (b) => { b.fill(CARBON); b.stripe('#ffffff', 0.012, 0.012, [[-0.93, 0.1], [-0.9, 0.2], [-0.82, 0.29], [-0.66, 0.4]]); b.stripe('#d3222c', 0.008, 0.008, [[-0.915, 0.1], [-0.885, 0.195], [-0.805, 0.285], [-0.645, 0.395]]); small(b, 'solmarrow', [-0.62, 0.15], 0.14, '#c9ccd0', { style: plain() }) },
  rearWing: (b) => b.fill(CARBON),
  rearEnd: (b) => { b.fill(CARBON); b.shape('#15208e', [[-0.1, 1.1], [-0.1, 0.68], [0.2, 0.655], [0.42, 0.62], [0.55, 0.58], [0.7, 0.56], [0.7, 1.1]]); b.word('umbrelis', { at: [0.32, 0.735], wide: 0.44, tall: 0.085, color: '#ffffff', style: heavy(0, { space: 0 }) }) },
  plate: { nose: { along: -0.04, size: 0.11, color: '#ffffff' }, cover: { at: [3.48, 0.59], size: 0.12, color: '#ffffff' } },
}

export const DESIGNS_24: Record<string, Design> = {
  Alpine: ALPINE_24, 'Aston Martin': ASTON_24, Ferrari: FERRARI_24, 'Haas F1 Team': HAAS_24, 'Kick Sauber': SAUBER_24, McLaren: MCLAREN_24, Mercedes: MERCEDES_24,
  RB: RB_24, 'Red Bull Racing': RED_BULL_24, Williams: WILLIAMS_24,
}
