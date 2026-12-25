import type { Design, Point } from './car-livery'
import { above, badge, BULL_RED, BULL_YELLOW, flame, flaps, heavy, NAVY, PAPAYA, PINK, plain, small, SPARKLE, tailBlock, TURQUOISE, WHITE } from './car-sheet-kit'
import { CARBON } from './liveries'

/** What is painted on the cars of 2025. See car-sheets.ts. */

export const INK = '#1a1b1d'

const ALPINE_BLUE = '#0a5f9e'
export const ALPINE_25: Design = {
  body: (b) => b.fill(CARBON),
  tub: (b) => {
    // Pink along the top of the nose, a strip of blue under it and bare below.
    above(b, ALPINE_BLUE, [[-1.25, 0.18], [-0.99, 0.27], [-0.61, 0.42], [-0.18, 0.57], [0.09, 0.63], [0.49, 0.64], [0.94, 0.55], [1.2, 0.52], [1.5, 0.6], [2.4, 0.56]], false)
    b.shape(PINK, [[-1.3, 1.3], [-1.3, 0.22], [-1.01, 0.32], [-0.76, 0.44], [-0.36, 0.575], [-0.05, 0.655], [0.24, 0.7], [0.59, 0.77], [0.93, 0.8], [1.05, 1.3]])
    b.word('pellune', { at: [0.72, 0.655], wide: 0.3, tall: 0.07, color: '#ffffff', style: heavy() })
    b.word('caldrivo', { at: [-0.5, 0.37], wide: 0.34, tall: 0.09, color: '#ffffff', climb: 14, style: plain({ lean: 0 }) })
    small(b, 'umbrelis', [1.66, 0.67], 0.22, '#ffffff')
    small(b, 'ruskelby', [1.95, 0.645], 0.24, '#ffffff', { style: plain({ upper: false }) })
  },
  cover: (b) => {
    b.fill(ALPINE_BLUE)
    b.shape(CARBON, [[1.7, 1.3], [1.7, 0.86], [1.88, 0.86], [1.9, 1.3]])
    b.fade('#2f8fcf', ALPINE_BLUE, [2.3, 0.95], [2.3, 0.78], [[1.92, 0.78], [2.7, 0.76], [2.9, 0.86], [2.6, 1.0], [1.92, 1.02]])
    // Bare round the cooling slots and at the tail.
    b.shape(CARBON, [[2.3, 0.6], [2.5, 0.69], [2.95, 0.72], [3.1, 0.82], [3.2, 1.3], [4.2, 1.3], [4.2, 0.2], [2.3, 0.2]])
    for (let i = 0; i < 7; i++) b.stripe('#2c3036', 0.006, 0.014, [[2.42 + i * 0.075, 0.68], [2.47 + i * 0.075, 0.53]])
    tailBlock(b, [2.88, 0.39], 0.4, 0.38, 0.17, PINK, '#f4f4f6')
    b.word('plovique', { at: [2.44, 0.875], wide: 0.6, tall: 0.12, color: '#ffffff', style: { symbol: undefined, weight: 600 } })
    small(b, 'ruskelby', [2.24, 0.62], 0.24, '#ffffff', { style: plain({ upper: false }) })
  },
  pod: (b) => {
    // A blue leaf on the bare side.
    b.shape(ALPINE_BLUE, [[1.2, 0.86], [1.28, 0.6], [1.5, 0.45], [1.85, 0.34], [2.28, 0.265], [2.77, 0.225], [3.24, 0.24], [2.81, 0.42], [2.25, 0.57], [1.53, 0.7]], true)
    b.word('quillmoor', { at: [1.56, 0.6], wide: 0.36, tall: 0.15, color: '#ffffff', style: { weight: 700, serif: true, symbol: undefined, upper: true } })
    b.word('pellune', { at: [2.17, 0.415], wide: 0.82, tall: 0.25, color: '#fb7ab4', style: { name: 'PLV', symbol: undefined, line: false, fill: true, weight: 900, lean: 0.12, stretch: 125, upper: true } })
    small(b, 'umbrelis', [2.7, 0.41], 0.17, '#ffffff')
    small(b, 'wendaroo', [2.74, 0.32], 0.17, '#ffffff')
    for (const [name, a] of [['caldrivo', 2.0], ['wendaroo', 2.28], ['umbrelis', 2.56]] as const) small(b, name, [a, 0.19], 0.2, '#e4e6ea')
  },
  frontWing: (b) => { b.fill(CARBON); flaps(b, PINK, 2, 0.2); b.word('pellune', { at: [2.95, 0.5], wide: 0.62, tall: 1.5, color: NAVY, outline: '#ffffff', heavy: 0.06, style: { name: 'PLV', symbol: undefined, line: false, fill: true, weight: 900, lean: 0.15, stretch: 125, upper: true } }) },
  frontEnd: (b) => { b.fill(PINK); b.shape(CARBON, [[-1, 0], [-0.4, 0], [-0.4, 0.1], [-1, 0.075]]); b.word('ruskelby', { at: [-0.62, 0.27], wide: 0.24, tall: 0.07, color: NAVY, style: plain() }); small(b, 'umbrelis', [-0.62, 0.17], 0.22, NAVY) },
  rearWing: (b) => { b.fill(PINK); b.shape(NAVY, [[0.24, -0.1], [0.6, -0.1], [0.6, 0.6], [0.24, 0.6]]) },
  rearEnd: (b) => { b.fill(CARBON); b.shape(PINK, [[-0.1, 1.1], [-0.02, 0.67], [0.7, 0.67], [0.7, 1.1]]); small(b, 'plovique', [0.3, 0.735], 0.36, INK, { style: { symbol: undefined, weight: 700 } }); small(b, 'ruskelby', [0.33, 0.6], 0.3, '#b9bcc2') },
  plate: { nose: { along: 0.24, size: 0.1, color: INK }, cover: { at: [3.56, 0.62], size: 0.085, color: '#ffffff' } },
}

const [ASTON, ASTON_DARK, LIME] = ['#07807a', '#055a58', '#c6dc2c']
export const ASTON_25: Design = {
  body: (b) => b.fill(ASTON),
  tub: (b) => {
    b.fill(CARBON)
    const line: Point[] = [[-1.25, 0.29], [-0.81, 0.385], [-0.45, 0.46], [-0.07, 0.485], [0.38, 0.47], [0.83, 0.43], [1.31, 0.35], [1.7, 0.3], [2.4, 0.3]]
    above(b, ASTON, line, false)
    b.stripe(LIME, 0.012, 0.02, line)
    b.fade('#13a096', ASTON, [0, 0.7], [0, 0.58], [[-0.5, 0.58], [0.3, 0.66], [1.0, 0.7], [1.0, 0.8], [0.2, 0.74], [-0.5, 0.64]])
    // A flat pale lozenge where the emblem sits.
    b.shape('#d6dedd', [[0.52, 0.565], [0.62, 0.59], [0.82, 0.59], [0.92, 0.565], [0.82, 0.54], [0.62, 0.54]])
    small(b, 'thalvern', [0.73, 0.68], 0.32, '#ffffff', { style: plain({ upper: false, weight: 600, serif: false, space: 0 }) })
    small(b, 'copperwhit', [-0.55, 0.42], 0.34, '#d8e4e2', { climb: 6, style: plain({ upper: true, serif: false, weight: 500 }) })
    small(b, 'equivane', [1.62, 0.69], 0.3, '#ffffff')
  },
  cover: (b) => {
    b.fade('#0c9189', ASTON, [2.3, 0.95], [2.3, 0.72])
    b.shape(CARBON, [[1.7, 1.3], [1.7, 0.8], [1.85, 0.8], [1.95, 0.95], [2.05, 1.3]])
    b.round('#f1f3f3', [2.03, 0.985], 0.065)
    b.round('#f1f3f3', [2.33, 0.985], 0.065)
    b.shape('#f1f3f3', [[2.03, 1.05], [2.33, 1.05], [2.33, 0.92], [2.03, 0.92]])
    b.word('saltquern', { at: [2.18, 0.985], wide: 0.3, tall: 0.085, color: INK, style: { upper: false } })
    b.word('mossvane', { at: [2.47, 0.86], wide: 0.46, tall: 0.115, color: '#e9f1f0', style: { upper: true, weight: 600 } })
    b.word('thalvern', { at: [3.02, 0.605], wide: 0.42, tall: 0.09, color: '#e3eeec', style: { upper: false, serif: false, space: 0 } })
    for (let i = 0; i < 8; i++) b.stripe(ASTON_DARK, 0.008, 0.02, [[2.3 + i * 0.073, 0.735 + i * 0.002], [2.27 + i * 0.075, 0.66], [2.34 + i * 0.075, 0.575]])
    b.shape(CARBON, [[2.95, 0.2], [2.95, 0.5], [3.3, 0.5], [3.6, 0.47], [4.2, 0.4], [4.2, 0.2]])
    b.stripe(LIME, 0.012, 0.01, [[2.3, 0.49], [2.95, 0.5], [3.3, 0.505], [3.65, 0.47]])
  },
  pod: (b) => {
    b.fill(ASTON)
    // Black under a second lime line that comes back from the inlet.
    b.shape(CARBON, [[1.2, 0], [1.2, 0.44], [1.42, 0.42], [1.56, 0.46], [1.64, 0.68], [1.96, 0.7], [2.4, 0.705], [2.8, 0.66], [3.2, 0.52], [3.7, 0.45], [3.7, 0]])
    b.stripe(LIME, 0.016, 0.012, [[1.86, 0.715], [2.4, 0.72], [2.8, 0.675], [3.2, 0.54], [3.6, 0.47]])
    b.stripe(LIME, 0.016, 0.012, [[1.2, 0.36], [1.42, 0.4], [1.66, 0.4]])
    b.word('equivane', { at: [1.45, 0.61], wide: 0.24, tall: 0.12, color: '#ffffff', style: heavy() })
    b.word('mossvane', { at: [2.12, 0.51], wide: 0.86, tall: 0.215, color: '#ffffff', style: { upper: false, symbol: undefined, weight: 800, stretch: 122 } })
    b.word('norrabex', { at: [2.78, 0.51], wide: 0.38, tall: 0.09, color: '#ffffff', second: '#e8412f', style: { upper: false } })
    small(b, 'lumbraxa', [2.7, 0.24], 0.18, '#c8cccd', { style: plain() })
  },
  frontWing: (b) => { b.fill(CARBON); b.word('mossvane', { at: [2.5, 0.5], wide: 0.5, tall: 1.1, color: '#ffffff', style: { symbol: undefined, weight: 800, stretch: 118 } }) },
  frontEnd: (b) => { b.fill(CARBON); b.word('thalvern', { at: [-0.7, 0.19], wide: 0.36, tall: 0.09, color: '#ffffff', style: { upper: false, space: 0 } }); b.shape('#ffffff', [[-0.72, 0.315], [-0.66, 0.265], [-0.6, 0.315], [-0.66, 0.365]]) },
  rearWing: (b) => { b.fill(CARBON); b.fade('#58c23c', '#17b0b0', [0.3, 0.45], [0.3, 0], [[0.24, -0.1], [0.6, -0.1], [0.6, 0.6], [0.24, 0.6]]) },
  rearEnd: (b) => { b.fill(CARBON); b.word('equivane', { at: [0.33, 0.72], wide: 0.42, tall: 0.095, color: '#ffffff', style: { symbol: undefined, upper: false, stretch: 115 } }) },
  plate: { nose: { along: 0.2, size: 0.11, color: LIME }, cover: { at: [3.42, 0.72], size: 0.09, color: LIME } },
}

export const FERRARI_RED = '#a51220'
export const FERRARI_25: Design = {
  body: (b) => b.fill(FERRARI_RED),
  tub: (b) => {
    b.fill(CARBON)
    above(b, FERRARI_RED, [[-1.25, 0.2], [-0.7, 0.34], [-0.3, 0.44], [0.04, 0.55], [0.43, 0.57], [0.8, 0.53], [1.15, 0.5], [1.39, 0.42], [2.4, 0.4]], false)
    b.word('caldrivo', { at: [0.66, 0.61], wide: 0.42, tall: 0.085, color: '#ffffff', style: plain({ lean: 0, weight: 600, stretch: 95 }) })
    b.word('norrabex', { at: [-0.52, 0.41], wide: 0.32, tall: 0.09, color: '#ffffff', climb: 11, style: { upper: false } })
    badge(b, [-0.12, 0.6], 0.06)
    badge(b, [1.0, 0.64], 0.055)
    small(b, 'umbrelis', [0.74, 0.46], 0.22, '#e8eaec', { style: heavy() })
    small(b, 'lumbraxa', [1.6, 0.645], 0.16, '#ffffff', { style: heavy() })
    b.word('ombrevik', { at: [1.87, 0.63], wide: 0.24, tall: 0.1, color: '#ffffff', style: plain({ upper: true, weight: 500 }) })
  },
  cover: (b) => {
    b.fill(FERRARI_RED)
    // A broad white band leans back over the cover, behind a thin one.
    b.shape('#f1f1ef', [[1.98, 1.3], [2.04, 1.06], [2.15, 0.78], [2.26, 0.64], [3.02, 0.44], [2.86, 0.6], [2.73, 0.73], [2.6, 0.96], [2.5, 1.3]])
    b.stripe('#f1f1ef', 0.012, 0.014, [[1.97, 1.05], [2.08, 0.79], [2.2, 0.64], [2.3, 0.56]])
    b.shape(CARBON, [[2.32, 0.5], [2.36, 0.6], [2.62, 0.62], [2.86, 0.56], [3.0, 0.44], [2.9, 0.36], [2.32, 0.38]])
    b.round('#1a72c8', [2.38, 0.86], 0.13)
    b.word('astrubel', { at: [2.38, 0.86], wide: 0.23, tall: 0.09, color: '#ffffff', style: plain() })
    badge(b, [1.93, 0.88], 0.045)
    b.word('norrabex', { at: [3.24, 0.56], wide: 0.52, tall: 0.115, color: '#ffffff', style: { upper: false, weight: 700 } })
  },
  pod: (b) => {
    b.shape(CARBON, [[1.2, 0], [1.2, 0.44], [1.42, 0.4], [1.58, 0.4], [1.94, 0.32], [2.47, 0.255], [2.84, 0.25], [3.12, 0.28], [3.4, 0.36], [3.7, 0.4], [3.7, 0]])
    small(b, 'gliskane', [1.4, 0.62], 0.12, '#ffffff', { style: heavy(0.3) })
    badge(b, [1.72, 0.505], 0.135)
    b.word('plovique', { at: [2.11, 0.54], wide: 0.28, tall: 0.09, color: '#ffffff', style: heavy() })
    b.word('copperwhit', { at: [2.12, 0.395], wide: 0.28, tall: 0.09, color: '#ffffff', style: { upper: true } })
    b.word('cindreva', { at: [2.62, 0.42], wide: 0.52, tall: 0.17, color: '#ffffff', climb: 4, style: { lean: 0.3, weight: 700 } })
    for (const [name, a] of [['fennimarsh', 1.9], ['umbrelis', 2.18], ['larkspindle', 2.46], ['wendaroo', 2.74]] as const) small(b, name, [a, 0.215], 0.19, '#e4e6ea', { style: plain() })
  },
  frontWing: (b) => { b.fill(CARBON); flaps(b, '#f1f1ef', 3, 0.16); b.shape('#1a72c8', [[3.1, 0.38], [3.9, 0.38], [3.98, 0.47], [3.9, 0.56], [3.1, 0.56], [3.02, 0.47]], true); b.word('astrubel', { at: [3.5, 0.47], wide: 0.16, tall: 0.5, color: '#ffffff', style: plain() }); b.word('caldrivo', { at: [1.5, 0.6], wide: 0.36, tall: 0.6, color: '#ffffff', style: plain() }) },
  frontEnd: (b) => { b.fill(FERRARI_RED); b.shape(CARBON, [[-1, 0], [-0.4, 0], [-0.4, 0.09], [-1, 0.07]]); b.word('norrabex', { at: [-0.68, 0.2], wide: 0.34, tall: 0.09, color: '#ffffff', style: { upper: false } }) },
  rearWing: (b) => b.fill('#f1f1ef'),
  rearEnd: (b) => { b.fill(CARBON); badge(b, [0.13, 0.735], 0.04); b.word('caldrivo', { at: [0.39, 0.735], wide: 0.38, tall: 0.085, color: '#ffffff', style: plain({ upper: false }) }); b.word('gliskane', { at: [0.33, 0.62], wide: 0.4, tall: 0.09, color: '#e8eaec', second: '#c8b23a', style: heavy(0.1, { split: 4 }) }) },
  plate: { nose: { along: 0.16, size: 0.11, color: '#ffffff' }, cover: { at: [3.28, 0.75], size: 0.11, color: '#ffffff' } },
}

export const HAAS_RED = '#cf1522'
export const HAAS_25: Design = {
  body: (b) => b.fill(WHITE),
  tub: (b) => {
    b.fill(CARBON)
    const line: Point[] = [[-1.25, 0.2], [-0.89, 0.26], [-0.45, 0.35], [-0.1, 0.45], [0.22, 0.52], [0.4, 0.49], [0.7, 0.45], [1.17, 0.42], [1.48, 0.32], [2.4, 0.28]]
    above(b, WHITE, line, false)
    b.stripe(HAAS_RED, 0.012, 0.018, line)
    // Black over the top of the nose with a red edge.
    b.shape(HAAS_RED, [[-0.05, 1.3], [0.1, 0.63], [0.36, 0.635], [0.92, 0.695], [1.32, 0.63], [1.42, 1.3]])
    b.shape(CARBON, [[0.0, 1.3], [0.14, 0.655], [0.38, 0.655], [0.92, 0.715], [1.28, 0.66], [1.36, 1.3]])
    b.shape(WHITE, [[1.3, 0.62], [1.5, 0.72], [1.5, 1.3], [1.2, 1.3]])
    b.word('hobbenscale', { at: [0.66, 0.565], wide: 0.38, tall: 0.1, color: INK, second: HAAS_RED, style: plain({ upper: true, weight: 700 }) })
    small(b, 'yonderlith', [-0.5, 0.41], 0.3, INK, { climb: 12 })
    small(b, 'pondrake', [-0.68, 0.46], 0.2, HAAS_RED, { climb: 14 })
    // The black of the engine cover reaches forward along the cockpit.
    b.shape(CARBON, [[1.52, 1.3], [1.6, 0.7], [1.9, 0.62], [2.4, 0.56], [2.4, 1.3]])
  },
  cover: (b) => {
    b.fill(CARBON)
    b.round(HAAS_RED, [2.32, 0.89], 0.125)
    // Three plain bars on the red disc.
    for (let i = 0; i < 3; i++) b.line('#ffffff', 0.022, [[2.25 + i * 0.05, 0.84], [2.29 + i * 0.05, 0.94]], false)
    b.word('ruskelby', { at: [2.76, 0.79], wide: 0.6, tall: 0.115, color: '#ffffff', climb: -5, style: plain({ upper: false, weight: 600, stretch: 100 }) })
    b.shape(HAAS_RED, [[3.06, 0.48], [3.14, 0.735], [3.5, 0.7], [3.64, 0.58], [3.6, 0.45]])
    b.shape(WHITE, [[3.09, 0.5], [3.16, 0.715], [3.48, 0.68], [3.6, 0.575], [3.565, 0.47]])
    for (let i = 0; i < 8; i++) b.stripe('#2c2f33', 0.006, 0.018, [[2.38 + i * 0.07, 0.72], [2.35 + i * 0.07, 0.65], [2.42 + i * 0.07, 0.57]])
  },
  pod: (b) => {
    b.fill(CARBON)
    // A white leaf with a thin red edge.
    b.shape(HAAS_RED, [[1.2, 1.0], [1.2, 0.42], [1.5, 0.36], [1.8, 0.29], [2.2, 0.24], [2.7, 0.215], [2.86, 0.3], [2.89, 0.43], [2.8, 0.49], [2.6, 0.56], [2.18, 0.68], [1.57, 0.92]])
    b.shape(WHITE, [[1.2, 1.0], [1.2, 0.45], [1.5, 0.385], [1.8, 0.315], [2.2, 0.265], [2.68, 0.24], [2.83, 0.31], [2.86, 0.42], [2.78, 0.465], [2.6, 0.535], [2.18, 0.655], [1.57, 0.89]])
    b.word('halveric', { at: [2.09, 0.43], wide: 1.1, tall: 0.28, color: INK, climb: 2, style: { name: 'HALV', symbol: undefined, line: false, fill: true, weight: 900, stretch: 118, lean: 0.45 } })
    b.shape(INK, [[1.42, 0.53], [1.78, 0.42], [1.8, 0.375], [1.5, 0.475]])
    b.round(INK, [1.5, 0.6], 0.03)
    b.round(WHITE, [1.5, 0.6], 0.024)
    for (const [name, a] of [['saltquern', 2.75], ['yonderlith', 2.95], ['umbrelis', 3.15]] as const) small(b, name, [a, 0.6 - (a - 2.75) * 0.12], 0.13, '#e4e6ea')
  },
  frontWing: (b) => { b.fill(CARBON); flaps(b, HAAS_RED, 1.6, 0.16); b.word('halveric', { at: [2.8, 0.55], wide: 0.6, tall: 1.2, color: '#ffffff', style: { name: 'HALV', symbol: undefined, line: false, fill: true, weight: 900, stretch: 118, lean: 0.35 } }) },
  frontEnd: (b) => { b.fill(WHITE); b.shape(HAAS_RED, [[-1, 0], [-0.94, 0.09], [-0.8, 0.42], [-1, 0.42]]); b.shape(CARBON, [[-1, 0], [-0.4, 0], [-0.4, 0.08], [-1, 0.055]]); b.stripe(HAAS_RED, 0.012, 0.012, [[-0.96, 0.08], [-0.4, 0.1]]); small(b, 'pondrake', [-0.62, 0.25], 0.24, HAAS_RED, { second: INK }) },
  rearWing: (b) => b.fill(HAAS_RED),
  rearEnd: (b) => { b.fill(CARBON); b.shape(HAAS_RED, [[-0.1, 1.1], [-0.02, 0.6], [0.7, 0.68], [0.7, 1.1]]); b.shape(CARBON, [[0.0, 0.86], [0.04, 0.62], [0.62, 0.66], [0.62, 0.86]]); b.shape('#2f8fd0', [[0.12, 0.775], [0.5, 0.78], [0.5, 0.69], [0.12, 0.68]]); small(b, 'pondrake', [0.31, 0.73], 0.32, '#ffffff', { second: '#f04a2a', style: heavy(0, { split: 4 }) }) },
  plate: { nose: { along: -0.02, size: 0.1, color: INK }, cover: { at: [3.33, 0.595], size: 0.095, color: INK } },
}

export const TEAL_25 = '#1c6170'
export const MCLAREN_25: Design = {
  body: (b) => b.fill(CARBON),
  tub: (b) => {
    b.fill(CARBON)
    above(b, PAPAYA, [[-1.05, 0.42], [-0.93, 0.44], [-0.63, 0.46], [-0.15, 0.52], [0.27, 0.6], [0.81, 0.645], [1.08, 0.7], [1.12, 1.3]], false)
    b.shape(CARBON, [[-1.4, 1.3], [-1.4, 0.1], [-1.06, 0.2], [-1.04, 1.3]])
    b.shape(NAVY, [[0.36, 0.445], [0.4, 0.55], [0.92, 0.605], [0.9, 0.495]])
    b.shape(TEAL_25, [[1.08, 1.3], [1.06, 0.74], [1.2, 0.7], [1.4, 0.74], [1.5, 1.3]])
    b.word('gliskane', { at: [0.66, 0.525], wide: 0.42, tall: 0.09, color: '#ffffff', climb: 4, style: heavy(0, { weight: 700 }) })
    b.word('larkspindle', { at: [0.66, 0.665], wide: 0.4, tall: 0.075, color: INK, climb: 3, style: plain({ upper: true }) })
    small(b, 'solmarrow', [-0.48, 0.41], 0.28, '#ffffff', { climb: 5, style: plain({ upper: true, serif: true }) })
    small(b, 'ombrevik', [1.94, 0.62], 0.22, '#ffffff')
    small(b, 'equivane', [1.72, 0.78], 0.12, '#ffffff')
  },
  cover: (b) => {
    b.fill(CARBON)
    b.shape(PAPAYA, [[1.86, 0.9], [2.34, 0.91], [2.3, 1.02], [2.2, 1.3], [1.86, 1.3]])
    // Papaya rises in a wedge towards the tail.
    b.shape(PAPAYA, [[2.5, 0.2], [2.6, 0.44], [2.86, 0.6], [3.14, 0.85], [3.2, 0.78], [3.42, 0.68], [3.62, 0.6], [3.7, 0.5], [3.3, 0.4], [3.2, 0.2]])
    b.word('larkspindle', { at: [2.1, 0.965], wide: 0.34, tall: 0.1, color: INK, style: heavy(0, { upper: false }) })
    b.word('zephrane', { at: [2.6, 0.805], wide: 0.8, tall: 0.18, color: '#ffffff', second: '#5b8def', style: { weight: 700, lean: 0, stretch: 100 } })
    b.word('micorva', { at: [3.02, 0.595], wide: 0.27, tall: 0.09, color: INK, style: { symbol: undefined, upper: true } })
    b.round('#e8412f', [2.13, 0.78], 0.045)
    b.round(CARBON, [2.13, 0.78], 0.033)
  },
  pod: (b) => {
    b.fill(CARBON)
    // A slanted patch in front with a small boxed name, white blocks, then the wedge.
    b.shape(PAPAYA, [[1.2, 0.9], [1.24, 0.46], [1.52, 0.44], [1.68, 0.655], [1.5, 0.72]])
    b.shape(INK, [[1.33, 0.66], [1.33, 0.52], [1.49, 0.52], [1.49, 0.66]])
    small(b, 'ruskelby', [1.41, 0.59], 0.13, '#ffffff', { style: heavy() })
    b.word('gliskane', { at: [1.98, 0.495], wide: 0.66, tall: 0.2, color: '#ffffff', style: heavy(0, { stretch: 125, split: undefined }) })
    b.shape(PAPAYA, [[2.18, 0.325], [2.4, 0.345], [2.66, 0.36], [2.95, 0.42], [3.2, 0.52], [3.7, 0.6], [3.7, 1.2], [3.0, 1.2], [2.82, 0.64], [2.6, 0.52], [2.42, 0.4]])
    for (const [name, a] of [['equivane', 2.72], ['solmarrow', 2.94]] as const) small(b, name, [a, 0.16], 0.16, '#e4e6ea', { style: plain() })
  },
  frontWing: (b) => { b.fill(CARBON); b.shape(PAPAYA, [[1.6, 0.78], [4, 0.74], [4, 1.05], [1.3, 1.05]]); b.shape('#d5232a', [[2.1, 0.4], [2.9, 0.4], [2.9, 0.62], [2.1, 0.62]]); b.word('larkspindle', { at: [1.45, 0.5], wide: 0.42, tall: 0.62, color: '#ffffff', style: plain({ lean: 0.2 }) }) },
  frontEnd: (b) => { b.fill(PAPAYA); b.shape(CARBON, [[-1, 0], [-0.4, 0], [-0.4, 0.1], [-0.72, 0.13], [-0.92, 0.36], [-1, 0.42]]); small(b, 'larkspindle', [-0.6, 0.24], 0.24, INK) },
  rearWing: (b) => { b.fill(PAPAYA); b.shape(CARBON, [[0.26, 0.12], [0.5, 0.12], [0.5, 0.42], [0.26, 0.42]]) },
  rearEnd: (b) => { b.fill(PAPAYA); b.shape(CARBON, [[-0.1, 0.62], [0.2, 0.55], [0.7, 0.58], [0.7, 0.2], [-0.1, 0.2]]); small(b, 'micorva', [0.36, 0.74], 0.36, INK, { style: { symbol: undefined } }); small(b, 'solmarrow', [0.36, 0.655], 0.28, INK, { style: plain() }) },
  plate: { nose: { along: 0.0, size: 0.1, color: INK }, cover: { at: [3.36, 0.63], size: 0.085, color: INK } },
}

const [BLACK, BRIGHT_SILVER] = ['#0d0f11', '#bcc1c5']
export const MERCEDES_25: Design = {
  body: (b) => b.fill(BLACK),
  tub: (b) => {
    b.fill(BLACK)
    above(b, BRIGHT_SILVER, [[-1.25, 0.25], [-0.93, 0.36], [-0.65, 0.45], [-0.07, 0.56], [0.47, 0.55], [0.85, 0.54], [1.0, 0.56], [1.02, 1.3]], false)
    b.fade(BRIGHT_SILVER, BLACK, [0.45, 0.55], [1.15, 0.55], [[0.42, 1.0], [0.42, 0.535], [1.2, 0.5], [1.3, 0.68], [1.3, 1.0]])
    b.stripe(TURQUOISE, 0.02, 0.05, [[-1.1, 0.33], [-0.7, 0.48], [-0.34, 0.565], [0.0, 0.64], [0.34, 0.665], [0.65, 0.675], [0.93, 0.665], [1.2, 0.61], [1.45, 0.55]])
    small(b, 'thalvern', [0.72, 0.6], 0.34, INK, { style: heavy(0.25) })
    small(b, 'fennimarsh', [-0.5, 0.42], 0.3, '#eef0f1', { climb: 12, style: plain({ weight: 700 }) })
    small(b, 'umbrelis', [1.7, 0.785], 0.16, '#ffffff', { style: heavy() })
  },
  cover: (b) => {
    b.fill(BLACK)
    b.fade('#868d92', BLACK, [1.95, 0.9], [2.45, 0.84], [[1.84, 1.3], [1.84, 0.84], [2.2, 0.8], [2.6, 0.8], [2.6, 1.3]])
    b.word('norrabex', { at: [2.34, 0.79], wide: 0.42, tall: 0.09, color: '#ffffff', style: plain({ stretch: 118 }) })
    b.word('micorva', { at: [2.3, 0.655], wide: 0.42, tall: 0.1, color: '#ffffff', style: { weight: 700 } })
    // Silver sparks over the tail, larger towards the back.
    for (let column = 0; column < 9; column++) for (let row = 0; row < 6; row++) {
      const [a, u] = [2.58 + column * 0.115 + (row % 2) * 0.055, 0.93 - row * 0.078 - column * 0.018]
      if (u > 0.44 && a + (u - 0.6) * 0.8 > 2.6) SPARKLE(b, '#a9b1b5', [a, u], 0.03 + column * 0.0015)
    }
  },
  pod: (b) => {
    b.fill(BLACK)
    b.shape(TURQUOISE, [[1.2, 0.62], [1.38, 0.79], [1.61, 0.625], [1.96, 0.565], [2.3, 0.53], [2.95, 0.4], [2.3, 0.49], [1.96, 0.525], [1.61, 0.58], [1.38, 0.7], [1.2, 0.56]])
    b.word('tessalume', { at: [1.9, 0.47], wide: 0.78, tall: 0.135, color: '#f1f3f4', style: heavy(0.14, { upper: true }) })
  },
  frontWing: (b) => { b.fill(CARBON); b.word('fennimarsh', { at: [1.5, 0.5], wide: 0.44, tall: 0.62, color: '#ffffff', style: plain() }) },
  frontEnd: (b) => { b.fill(BLACK); b.word('copperwhit', { at: [-0.68, 0.2], wide: 0.26, tall: 0.11, color: '#ffffff', style: { upper: true } }) },
  rearWing: (b) => { b.fill(BLACK); b.fade(BLACK, TURQUOISE, [0.3, 0.38], [0.3, 0.5], [[-0.1, 0.36], [0.6, 0.36], [0.6, 0.6], [-0.1, 0.6]]) },
  rearEnd: (b) => { b.fill(BLACK); b.fade(BLACK, TURQUOISE, [0.12, 0.7], [-0.05, 0.8], [[-0.1, 1], [-0.1, 0.4], [0.12, 0.6], [0.12, 1]]); small(b, 'quillmoor', [0.36, 0.735], 0.4, '#ffffff'); small(b, 'plovique', [0.4, 0.61], 0.28, '#ffffff', { style: heavy() }) },
  plate: { nose: { along: -0.14, size: 0.1, color: INK }, cover: { at: [3.36, 0.735], size: 0.09, color: '#e6eaec' } },
}

export const RB_NAVY = '#1b2a7a'
export const RACING_BULLS_25: Design = {
  body: (b) => b.fill(WHITE),
  tub: (b) => {
    b.fill(CARBON)
    above(b, WHITE, [[-1.25, 0.2], [-0.51, 0.35], [-0.19, 0.44], [0.2, 0.52], [0.4, 0.48], [0.59, 0.44], [0.97, 0.4], [1.2, 0.36], [1.57, 0.27], [2.4, 0.25]], false)
    b.shape(BULL_YELLOW, [[-1.3, 1.3], [-1.3, 0.1], [-0.8, 0.28], [-0.5, 0.36], [-0.44, 0.48], [-0.5, 0.62], [-0.45, 1.3]])
    flame(b, [-0.86, 0.4], 0.5, 0.17, -0.1)
    b.stripe(RB_NAVY, 0.02, 0.09, [[0.96, 0.6], [1.1, 0.56], [1.25, 0.48], [1.43, 0.36], [1.66, 0.26]])
    b.shape(CARBON, [[0.9, 0], [0.9, 0.42], [1.05, 0.5], [1.2, 0.46], [1.38, 0.33], [1.6, 0.22], [1.6, 0]])
    b.word('wendaroo', { at: [0.72, 0.585], wide: 0.38, tall: 0.11, color: BULL_RED, style: heavy(0, { stretch: 92 }) })
    b.shape('#1fc455', [[1.56, 0.7], [1.64, 0.7], [1.64, 0.615], [1.56, 0.615]])
    small(b, 'larkspindle', [1.86, 0.645], 0.32, INK, { tall: 0.095 })
  },
  cover: (b) => {
    b.fill(WHITE)
    b.shape(BULL_YELLOW, [[1.7, 1.3], [1.7, 0.74], [1.95, 0.75], [2.25, 0.72], [2.28, 0.85], [2.2, 1.3]])
    flame(b, [2.08, 0.75], 0.98, 0.32, 0.08, '#ffffff')
    // Small navy marks that get denser until the tail is all navy.
    b.shape(RB_NAVY, [[4.2, 0.2], [2.95, 0.2], [3.1, 0.4], [3.42, 0.5], [3.68, 0.62], [3.8, 1.3], [4.2, 1.3]])
    b.tile([2.72, 0.36], [3.74, 0.84], [0.1, 0.064], ([a, u], _, row) => {
      const [x, y] = [a + (row % 2) * 0.05, u]
      const depth = (x - 2.9) * 0.9 - (y - 0.48)
      if (depth > 0.02 && y < 0.68) b.shape(RB_NAVY, [[x, y], [x + 0.03, y + 0.034], [x + 0.075, y + 0.03], [x + 0.095, y + 0.05], [x + 0.085, y + 0.008], [x + 0.055, y + 0.004], [x + 0.045, y - 0.014], [x + 0.03, y + 0.004]])
    })
    b.word('kestruma', { at: [2.62, 0.575], wide: 0.4, tall: 0.1, color: BULL_RED, style: plain({ weight: 900, lean: 0, stretch: 125 }) })
    small(b, 'cindreva', [2.94, 0.565], 0.13, RB_NAVY)
  },
  pod: (b) => {
    b.fill(CARBON)
    b.shape(WHITE, [[1.2, 1.1], [1.2, 0.36], [1.45, 0.4], [1.62, 0.33], [1.9, 0.28], [2.4, 0.22], [3.05, 0.21], [2.96, 0.32], [2.8, 0.44], [2.98, 0.52], [3.2, 0.5], [3.7, 0.4], [3.7, 1.1]])
    // A navy sweep under the big name, from the inlet to the tail.
    b.shape(RB_NAVY, [[1.2, 0.5], [1.36, 0.42], [1.6, 0.33], [1.95, 0.275], [2.4, 0.225], [2.1, 0.225], [1.7, 0.24], [1.4, 0.24], [1.2, 0.3]])
    b.shape(RB_NAVY, [[2.28, 0.56], [2.6, 0.5], [2.9, 0.36], [3.05, 0.215], [3.5, 0.24], [3.7, 0.4], [3.05, 0.42], [2.7, 0.55]])
    b.word('kyrvanta', { at: [1.95, 0.475], wide: 0.82, tall: 0.28, color: RB_NAVY, climb: -4, style: { name: 'KYRV', symbol: undefined, line: false, fill: true, weight: 900, lean: 0.22, stretch: 110 } })
  },
  frontWing: (b) => { b.fill(CARBON); flaps(b, WHITE, 2, 0.2); b.word('wendaroo', { at: [2.52, 0.52], wide: 0.4, tall: 0.72, color: BULL_RED, style: heavy(0, { stretch: 95 }) }); b.word('kestruma', { at: [1.5, 0.55], wide: 0.42, tall: 0.6, color: BULL_RED, style: plain({ upper: false, lean: 0 }) }) },
  frontEnd: (b) => { b.fill(WHITE); b.shape(CARBON, [[-1, 0], [-0.4, 0], [-0.4, 0.09], [-1, 0.07]]); b.word('larkspindle', { at: [-0.64, 0.24], wide: 0.32, tall: 0.095, color: INK }) },
  rearWing: (b) => b.fill(WHITE),
  rearEnd: (b) => { b.fill(CARBON); small(b, 'gliskane', [0.32, 0.745], 0.24, '#ffffff', { style: heavy(0.2) }); small(b, 'quillmoor', [0.33, 0.66], 0.22, '#ffffff'); small(b, 'wendaroo', [0.33, 0.56], 0.22, '#ffffff', { style: heavy() }) },
  plate: { nose: { along: 0.12, size: 0.1, color: RB_NAVY }, cover: { at: [3.24, 0.735], size: 0.13, color: '#dd2c35' } },
}

export const BULL_NAVY = '#141a30'
export const RED_BULL_25: Design = {
  body: (b) => b.fill(BULL_NAVY),
  tub: (b) => {
    b.fill(CARBON)
    above(b, BULL_NAVY, [[-1.25, 0.15], [-0.7, 0.33], [-0.2, 0.44], [0.3, 0.42], [1.0, 0.36], [1.5, 0.3], [2.4, 0.3]], false)
    b.shape(BULL_YELLOW, [[-1.3, 1.3], [-1.3, 0.1], [-1.0, 0.25], [-0.62, 0.37], [-0.5, 0.47], [-0.56, 0.58], [-0.5, 1.3]])
    flame(b, [-0.86, 0.4], 0.56, 0.16, -0.08)
    b.stripe(BULL_RED, 0.016, 0.018, [[0.0, 0.52], [0.26, 0.565], [0.53, 0.56], [0.98, 0.565], [1.22, 0.55]])
    b.shape(BULL_NAVY, [[0.5, 0.63], [0.5, 0.52], [1.0, 0.52], [1.0, 0.63]])
    b.word('umbrelis', { at: [0.75, 0.575], wide: 0.38, tall: 0.085, color: '#ffffff', style: { upper: false, space: 0, weight: 600 } })
    b.word('barnaquay', { at: [1.81, 0.64], wide: 0.24, tall: 0.095, color: '#ffffff', style: heavy() })
  },
  cover: (b) => {
    b.fill(BULL_NAVY)
    b.shape(BULL_YELLOW, [[1.7, 1.3], [1.7, 0.68], [2.1, 0.69], [2.34, 0.68], [2.3, 0.84], [2.2, 1.3]])
    flame(b, [2.05, 0.73], 1.04, 0.32, 0.08, BULL_YELLOW)
    b.word('lumbraxa', { at: [3.22, 0.6], wide: 0.5, tall: 0.11, color: '#ffffff', style: heavy(0, { stretch: 120 }) })
    for (let i = 0; i < 7; i++) b.stripe('#2a3148', 0.006, 0.016, [[2.4 + i * 0.075, 0.66], [2.37 + i * 0.075, 0.61], [2.44 + i * 0.075, 0.54]])
  },
  pod: (b) => {
    b.shape(CARBON, [[1.2, 0], [1.2, 0.4], [1.5, 0.36], [1.8, 0.32], [2.4, 0.26], [3.7, 0.24], [3.7, 0]])
    b.stripe(BULL_RED, 0.016, 0.014, [[1.36, 0.76], [1.53, 0.715], [2.0, 0.68], [2.2, 0.65]])
    b.word('kestruma', { at: [1.88, 0.535], wide: 0.98, tall: 0.205, color: '#ffffff', climb: -2, style: plain({ weight: 700, stretch: 125, lean: 0 }) })
    b.word('kestruma', { at: [2.65, 0.545], wide: 0.48, tall: 0.18, color: BULL_RED, climb: -5, style: plain({ upper: false, weight: 900, lean: 0 }) })
    for (const [name, a] of [['solmarrow', 2.1], ['saltquern', 2.36], ['copperwhit', 2.62]] as const) small(b, name, [a, 0.35 - (a - 2.1) * 0.08], 0.17, '#d9dce2', { style: plain({ upper: true }) })
  },
  frontWing: (b) => { b.fill(CARBON); flaps(b, BULL_NAVY, 2, 0.5); b.word('gliskane', { at: [2.52, 0.54], wide: 0.38, tall: 0.72, color: '#ffffff', style: heavy(0.2, { split: undefined }) }); b.word('kestruma', { at: [1.5, 0.55], wide: 0.46, tall: 0.66, color: BULL_RED, style: plain({ upper: false, lean: 0 }) }) },
  frontEnd: (b) => { b.fill(BULL_NAVY); b.shape(CARBON, [[-1, 0], [-0.4, 0], [-0.4, 0.09], [-1, 0.07]]); b.word('solmarrow', { at: [-0.66, 0.22], wide: 0.3, tall: 0.1, color: '#ffffff', style: heavy(0.1) }) },
  rearWing: (b) => b.fill(BULL_NAVY),
  rearEnd: (b) => { b.fill(CARBON); b.shape(BULL_NAVY, [[-0.1, 1.1], [-0.1, 0.66], [0.7, 0.68], [0.7, 1.1]]); small(b, 'solmarrow', [0.32, 0.735], 0.42, '#ffffff', { second: BULL_RED, tall: 0.11 }); small(b, 'pondrake', [0.36, 0.6], 0.28, '#c9ccd2') },
  plate: { nose: { along: 0.16, size: 0.1, color: BULL_RED }, cover: { at: [3.27, 0.755], size: 0.105, color: BULL_RED } },
}

export const SAUBER_GREEN = '#17b51f'
export const SAUBER_25: Design = {
  body: (b) => b.fill(CARBON),
  tub: (b) => {
    b.fill(CARBON)
    above(b, SAUBER_GREEN, [[-1.25, 0.2], [-0.81, 0.31], [-0.38, 0.43], [-0.03, 0.52], [0.3, 0.5], [0.62, 0.45], [0.96, 0.44], [1.21, 0.49], [1.5, 0.56], [2.4, 0.56]], false)
    b.word('hobbenscale', { at: [0.77, 0.575], wide: 0.32, tall: 0.1, color: '#ffffff', style: heavy() })
    small(b, 'equivane', [0.48, 0.575], 0.2, INK)
    small(b, 'fennimarsh', [-0.55, 0.48], 0.24, INK, { climb: 14 })
    b.word('ombrevik', { at: [1.8, 0.67], wide: 0.36, tall: 0.095, color: INK, style: { symbol: undefined, upper: false } })
  },
  cover: (b) => {
    // Green from the intake to a soft edge behind the driver.
    b.fill(CARBON)
    b.fade(SAUBER_GREEN, CARBON, [2.16, 0.8], [2.34, 0.8], [[1.88, 1.3], [1.88, 0.2], [2.4, 0.2], [2.4, 1.3]])
    b.word('velmoora', { at: [2.64, 0.885], wide: 0.42, tall: 0.18, color: '#ffffff', style: { name: 'Velm', symbol: undefined, weight: 700, lean: 0.3, serif: true, fill: true } })
    for (let i = 0; i < 6; i++) b.stripe('#33363a', 0.006, 0.02, [[2.5 + i * 0.075, 0.72], [2.48 + i * 0.075, 0.64], [2.55 + i * 0.075, 0.55]])
  },
  pod: (b) => {
    b.fill(CARBON)
    b.fade(SAUBER_GREEN, CARBON, [1.8, 1.0], [1.95, 0.75], [[1.2, 1.3], [1.42, 0.86], [1.73, 0.9], [2.2, 0.76], [2.2, 1.3]])
    b.word('velmoora', { at: [1.82, 0.5], wide: 0.66, tall: 0.29, color: '#ffffff', style: { name: 'Velm', symbol: undefined, weight: 700, lean: 0.3, serif: true, fill: true } })
    for (const [name, a] of [['cindreva', 2.2], ['equivane', 2.38], ['fennimarsh', 2.56], ['umbrelis', 2.74], ['ruskelby', 2.92]] as const) small(b, name, [a, 0.23], 0.14, '#e4e6ea')
  },
  frontWing: (b) => { b.fill(CARBON); b.shape(SAUBER_GREEN, [[1.4, 0.1], [4, 0.1], [4, 0.36], [1.6, 0.5]]); b.word('hobbenscale', { at: [2.6, 0.66], wide: 0.42, tall: 1.0, color: '#ffffff', style: heavy() }) },
  frontEnd: (b) => { b.fill(CARBON); b.word('velmoora', { at: [-0.68, 0.24], wide: 0.3, tall: 0.13, color: '#ffffff', style: { name: 'Velm', symbol: undefined, weight: 700, lean: 0.3, serif: true, fill: true } }) },
  rearWing: (b) => b.fill(CARBON),
  rearEnd: (b) => { b.fill(CARBON); small(b, 'larkspindle', [0.33, 0.735], 0.42, '#d5d8db'); small(b, 'pondrake', [0.36, 0.62], 0.3, '#a9adb1') },
  plate: { nose: { along: 0.16, size: 0.1, color: INK }, cover: { at: [3.32, 0.75], size: 0.12, color: '#22b52a' } },
}

export const [DEEP_BLUE, BRIGHT_BLUE] = ['#0f1838', '#1268d4']
export const WILLIAMS_25: Design = {
  body: (b) => b.fade(DEEP_BLUE, BRIGHT_BLUE, [0.7, 0], [2.9, 0]),
  tub: (b) => {
    b.fade(DEEP_BLUE, '#1350b0', [0.6, 0], [2.3, 0])
    b.shape(CARBON, [[-1.3, 0], [-1.3, 0.16], [-0.8, 0.29], [-0.1, 0.45], [0.55, 0.42], [1.28, 0.39], [1.5, 0.36], [2.4, 0.3], [2.4, 0]])
    b.stripe('#e6ecf6', 0.01, 0.012, [[-1.15, 0.24], [-0.83, 0.34], [-0.48, 0.45], [-0.06, 0.575], [0.33, 0.615], [0.65, 0.665], [0.99, 0.685], [1.3, 0.66], [1.44, 0.64]])
    b.word('copperwhit', { at: [0.7, 0.52], wide: 0.4, tall: 0.11, color: '#ffffff', style: { upper: false, space: 0, weight: 600 } })
    b.round('#f08a24', [-0.13, 0.62], 0.05)
    b.word('quillmoor', { at: [1.72, 0.665], wide: 0.34, tall: 0.095, color: '#ffffff', style: { weight: 700 } })
    small(b, 'solmarrow', [-0.66, 0.47], 0.24, '#ffffff', { climb: 14 })
  },
  cover: (b) => {
    b.fade('#1350b0', BRIGHT_BLUE, [1.8, 0], [2.9, 0])
    b.shape(CARBON, [[1.7, 1.3], [1.7, 0.76], [2.1, 0.77], [2.28, 0.83], [2.42, 0.93], [2.52, 1.04], [2.56, 1.3]])
    b.shape('#a8542a', [[1.7, 1.3], [1.7, 0.83], [2.05, 0.85], [2.07, 1.3]])
    for (let i = 0; i < 10; i++) b.line('#5a2510', 0.006, [[1.86 + i * 0.02, 0.83], [1.86 + i * 0.02, 1.25]], false)
    b.word('copperwhit', { at: [2.25, 0.945], wide: 0.28, tall: 0.08, color: '#ffffff', style: heavy() })
    // A white diamond over the big name.
    b.shape('#ffffff', [[2.57, 0.86], [2.68, 0.95], [2.79, 0.86], [2.68, 0.77]])
    b.word('tormelund', { at: [2.69, 0.685], wide: 0.94, tall: 0.165, color: '#ffffff', style: { symbol: undefined, weight: 800, space: 0, stretch: 100 } })
    b.round('#ffffff', [3.03, 0.485], 0.085)
    b.round('#f0862a', [3.03, 0.485], 0.076)
    b.stripe('#e6ecf6', 0.012, 0.01, [[2.95, 0.36], [3.2, 0.35], [3.5, 0.3]])
  },
  pod: (b) => {
    b.fade('#1450b4', BRIGHT_BLUE, [1.4, 0], [2.8, 0])
    b.shape(CARBON, [[1.2, 0], [1.2, 0.5], [1.4, 0.55], [1.51, 0.48], [1.83, 0.35], [2.2, 0.29], [2.5, 0.255], [3.23, 0.27], [3.7, 0.3], [3.7, 0]])
    b.stripe('#e6ecf6', 0.012, 0.01, [[1.4, 0.98], [1.86, 0.84], [2.18, 0.74], [2.47, 0.6], [2.75, 0.47], [2.95, 0.41], [3.3, 0.39]])
    b.word('norrabex', { at: [1.76, 0.565], wide: 0.6, tall: 0.115, color: '#ffffff', second: '#ffffff', style: { weight: 800 } })
    b.word('umbrelis', { at: [2.36, 0.4], wide: 0.6, tall: 0.15, color: '#ffffff', style: heavy(0.15, { space: 0, stretch: 118 }) })
  },
  frontWing: (b) => { b.fill(CARBON); b.word('tormelund', { at: [2.5, 0.52], wide: 0.5, tall: 1.1, color: '#ffffff', style: { weight: 800, space: 0 } }); b.stripe('#4f8fe0', 0.05, 0.05, [[0.1, 0], [0.1, 0.5], [0.1, 1]]) },
  frontEnd: (b) => { b.fill(CARBON); small(b, 'solmarrow', [-0.66, 0.285], 0.26, '#ffffff', { style: heavy(0, { upper: false }) }); small(b, 'copperwhit', [-0.68, 0.17], 0.34, '#ffffff', { style: plain({ upper: true, serif: false }) }) },
  rearWing: (b) => b.fill(CARBON),
  rearEnd: (b) => { b.fill('#16235e'); b.word('umbrelis', { at: [0.32, 0.735], wide: 0.42, tall: 0.1, color: '#ffffff', style: heavy(0.15, { space: 0 }) }); small(b, 'larkspindle', [0.36, 0.64], 0.26, '#aeb9e2') },
  plate: { nose: { along: 0.1, size: 0.1, color: '#ffffff' }, cover: { at: [3.32, 0.755], size: 0.09, color: '#ffffff' } },
}

export const DESIGNS_25: Record<string, Design> = {
  Alpine: ALPINE_25, 'Aston Martin': ASTON_25, Ferrari: FERRARI_25, 'Haas F1 Team': HAAS_25, 'Kick Sauber': SAUBER_25, McLaren: MCLAREN_25, Mercedes: MERCEDES_25,
  'Racing Bulls': RACING_BULLS_25, 'Red Bull Racing': RED_BULL_25, Williams: WILLIAMS_25,
}
