import type { Brush, Design, Point } from './car-livery'
import { above, badge, BULL_RED, BULL_YELLOW, dye, flame, flaps, heavy, NAVY, NOWHERE, over, PAPAYA, PINK, plain, recolored, SILVER, small, SPARKLE, tailBlock, TURQUOISE, WHITE } from './car-sheet-kit'
import { CARBON } from './liveries'

/** What is painted on the cars of 2026. See car-sheets.ts. */

const MCLAREN_26: Design = {
  body: (b) => b.fill(CARBON),
  tub: (b) => {
    above(b, PAPAYA, [[-1.25, 0.24], [-0.95, 0.35], [-0.47, 0.46], [-0.06, 0.525], [0.22, 0.555], [0.8, 0.565], [1.0, 0.6]], false)
    b.shape(PAPAYA, [[0.98, 0.6], [1.12, 0.73], [1.3, 0.73], [1.32, 0.56], [1.36, 0.42], [1.7, 0.45], [2.3, 0.62], [2.3, 1.1], [0.98, 1.1]])
    // Teal round the driver.
    b.shape('#17616f', [[0.98, 0.62], [1.12, 0.6], [1.5, 0.62], [1.62, 0.78], [1.5, 1.1], [1.02, 1.1]])
    b.shape(NAVY, [[0.28, 0.542], [0.86, 0.548], [0.77, 0.45], [0.36, 0.45]])
    small(b, 'gliskane', [0.55, 0.495], 0.36, '#ffffff', { style: heavy(0.1) })
    small(b, 'equivane', [0.95, 0.5], 0.14, '#ffffff')
    small(b, 'larkspindle', [0.67, 0.61], 0.42, '#1a1a1c', { style: plain({ upper: true }) })
    small(b, 'solmarrow', [-0.62, 0.36], 0.32, '#ffffff', { climb: 10 })
    small(b, 'ombrevik', [1.77, 0.68], 0.3, '#1a1a1c')
    b.shape(CARBON, [[1.94, 0.4], [2.02, 0.7], [2.2, 0.86], [2.4, 0.9], [2.4, 0.4]])
  },
  cover: (b) => {
    // Teal round the intake, papaya under it, a broad black band and papaya again to the tail.
    b.shape(PAPAYA, [[1.7, 0.2], [1.7, 0.86], [2.06, 0.85], [1.98, 0.66], [1.95, 0.5]])
    b.shape('#1f6f80', [[1.7, 0.82], [2.06, 0.83], [2.2, 0.85], [2.28, 1.2], [1.7, 1.2]])
    b.shape(PAPAYA, [[3.12, 1.2], [3.02, 0.92], [2.88, 0.64], [2.72, 0.42], [2.62, 0.2], [3.52, 0.2], [3.44, 0.5], [3.36, 0.66], [3.42, 0.88], [3.4, 1.2]])
    b.word('zephrane', { at: [2.6, 0.775], wide: 0.62, tall: 0.125, color: '#ffffff', second: '#5b8def', style: { weight: 600, lean: 0, stretch: 100 } })
    b.word('solmarrow', { at: [2.03, 0.925], wide: 0.28, tall: 0.09, color: '#ffffff', style: heavy() })
    b.word('micorva', { at: [3.08, 0.5], wide: 0.27, tall: 0.085, color: '#1a1a1c' })
  },
  pod: (b) => {
    b.shape(PAPAYA, [[1.3, 1.2], [1.3, 0.34], [1.53, 0.45], [1.6, 0.53], [1.66, 0.66], [1.78, 0.8], [2.0, 1.2]])
    b.shape(PAPAYA, [[2.72, 1.2], [2.6, 0.66], [2.46, 0.54], [2.31, 0.45], [2.17, 0.27], [2.5, 0.28], [2.85, 0.32], [3.3, 0.33], [3.6, 0.3], [3.6, 1.2]])
    small(b, 'wendaroo', [1.56, 0.6], 0.15, '#1a1a1c')
    b.word('gliskane', { at: [1.84, 0.46], wide: 0.36, tall: 0.12, color: '#ffffff', style: heavy(0, { stretch: 120 }) })
    b.word('equivane', { at: [2.1, 0.36], wide: 0.2, tall: 0.075, color: '#ffffff', second: '#ffb03a' })
  },
  frontWing: (b) => { b.fill(CARBON); flaps(b, PAPAYA, 2, 0.62); b.word('zephrane', { at: [1.45, 0.48], wide: 0.42, tall: 0.62, color: '#ffffff', style: plain() }) },
  frontEnd: (b) => { b.fill(CARBON); b.shape(PAPAYA, [[-0.9, 0.13], [-0.78, 0.4], [-0.5, 0.4], [-0.62, 0.16], [-0.72, 0.09]]); small(b, 'larkspindle', [-0.72, 0.18], 0.24, '#1a1a1c') },
  rearWing: (b) => { b.fill(PAPAYA); b.shape(CARBON, [[0.18, -0.1], [0.34, -0.1], [0.34, 0.6], [0.18, 0.6]]) },
  rearEnd: (b) => { b.fill(CARBON); b.shape(PAPAYA, [[-0.1, 1.1], [-0.1, 0.7], [0.12, 0.62], [0.8, 0.76], [0.8, 1.1]]); small(b, 'micorva', [0.34, 0.8], 0.4, '#1a1a1c') },
  plate: { nose: { along: -0.2, size: 0.1, color: '#1a1a1c' }, cover: { at: [3.2, 0.72], size: 0.075, color: '#1a1a1c' } },
}

const MERCEDES_26: Design = {
  body: (b) => b.fill('#0d0f11'),
  tub: (b) => {
    b.fill('#0d0f11')
    const line: Point[] = [[-1.25, 0.235], [-0.93, 0.325], [-0.44, 0.475], [-0.05, 0.585], [0.27, 0.64], [0.6, 0.66], [0.95, 0.65]]
    above(b, SILVER, line, false)
    b.fade(SILVER, '#4a5157', [0.7, 0.6], [1.35, 0.7], [[0.7, 0.655], [1.0, 0.645], [1.4, 0.68], [1.4, 1.1], [0.7, 1.1]])
    // The turquoise line widens towards the cockpit and ends there.
    b.stripe(TURQUOISE, 0.02, 0.062, [[-1.18, 0.265], [-0.93, 0.33], [-0.44, 0.49], [-0.05, 0.6], [0.27, 0.655], [0.6, 0.675], [0.87, 0.665]])
    b.fade('#7d848a', '#33383c', [0.45, 0.55], [1.0, 0.55], [[0.42, 0.62], [0.97, 0.615], [0.93, 0.5], [0.58, 0.5], [0.42, 0.55]])
    small(b, 'thalvern', [0.67, 0.56], 0.36, '#15171a', { style: heavy(0.25) })
    small(b, 'umbrelis', [0.75, 0.455], 0.34, '#f3f4f5', { style: { weight: 700, space: 0 } })
    small(b, 'fennimarsh', [-0.62, 0.35], 0.3, '#d6dadd', { climb: 12 })
    b.stripe(TURQUOISE, 0.03, 0.05, [[1.12, 0.79], [1.3, 0.77], [1.45, 0.72]])
    small(b, 'micorva', [1.72, 0.615], 0.36, '#ffffff', { style: { weight: 700 } })
  },
  cover: (b) => {
    b.fill('#0d0f11')
    b.word('umbrelis', { at: [2.2, 0.945], wide: 0.42, tall: 0.1, color: '#ffffff', second: '#f0b429', style: { upper: false, weight: 600, space: 0 } })
    b.word('norrabex', { at: [2.42, 0.785], wide: 0.42, tall: 0.09, color: '#ffffff', style: plain({ stretch: 118 }) })
    // Small silver sparks in slanted rows, fewer and smaller towards the tail.
    for (let column = 0; column < 7; column++) for (let row = 0; row < 5 - Math.floor(column * 0.7); row++) {
      SPARKLE(b, '#b9c0c4', [2.56 + column * 0.115 + (row % 2) * 0.05, 0.86 - row * 0.075 - column * 0.022], 0.036 - column * 0.0032)
    }
  },
  pod: (b) => {
    b.fill('#0d0f11')
    b.fade('#6d747a', '#22262a', [1.3, 0.7], [1.75, 0.9], [[1.3, 0.6], [1.5, 0.62], [1.6, 0.8], [1.8, 1.2], [1.3, 1.2]])
    // Four silver slashes over a turquoise wave.
    for (const [a, c, w, v] of [[1.52, 1.62, 0.2, 0.23], [1.76, 1.88, 0.18, 0.22], [2.02, 2.15, 0.16, 0.2], [2.27, 2.4, 0.13, 0.16]]) {
      b.fade('#e4e8ea', '#9aa2a7', [a, 0.8], [c, 0.42], [[a, 0.78], [a + w, 0.76], [c + v, 0.44], [c, 0.42]])
    }
    b.shape(TURQUOISE, [[1.36, 0.53], [1.44, 0.61], [1.5, 0.52], [1.62, 0.475], [1.8, 0.452], [2.0, 0.43], [2.25, 0.408], [2.72, 0.385], [2.3, 0.375], [2.0, 0.382], [1.78, 0.398], [1.6, 0.42], [1.47, 0.47]], true)
    b.word('tessalume', { at: [2.18, 0.325], wide: 0.66, tall: 0.105, color: '#e9ecee', style: heavy(0.16) })
  },
  frontWing: (b) => { b.fill(CARBON); b.word('fennimarsh', { at: [1.45, 0.5], wide: 0.5, tall: 0.62, color: '#ffffff', style: plain({ upper: true, serif: true }) }) },
  frontEnd: (b) => { b.fill('#0d0f11'); small(b, 'umbrelis', [-0.7, 0.16], 0.36, '#ffffff', { second: '#f0b429', style: { upper: false, weight: 600, space: 0 } }) },
  rearWing: (b) => b.fill('#0d0f11'),
  rearEnd: (b) => { b.fill('#0d0f11'); b.round(TURQUOISE, [0.02, 0.75], 0.055); b.round('#0d0f11', [0.02, 0.75], 0.03); small(b, 'plovique', [0.36, 0.84], 0.42, '#ffffff', { style: heavy(0.15) }) },
  plate: { nose: { along: -0.2, size: 0.1, color: '#15171a' }, cover: { at: [3.35, 0.66], size: 0.07, color: '#ffffff' } },
}

const FERRARI_RED = '#d3141b'
const FERRARI_26: Design = {
  body: (b) => b.fill(FERRARI_RED),
  tub: (b) => {
    b.fill(CARBON)
    above(b, FERRARI_RED, [[-1.25, 0.2], [-1.1, 0.245], [-0.57, 0.395], [-0.04, 0.45], [0.3, 0.4], [0.75, 0.34], [1.2, 0.22], [2.4, 0.2]], false)
    // White round the driver, with a thin white line under it.
    b.shape('#f1f1ef', [[1.02, 0.76], [1.3, 0.72], [1.6, 0.665], [1.95, 0.62], [2.4, 0.6], [2.4, 1.1], [1.02, 1.1]])
    b.stripe('#f1f1ef', 0.006, 0.014, [[0.9, 0.74], [1.3, 0.67], [1.65, 0.62], [2.0, 0.58], [2.35, 0.57]])
    b.word('caldrivo', { at: [0.52, 0.61], wide: 0.44, tall: 0.075, color: '#ffffff', style: plain({ lean: 0, weight: 600, stretch: 95 }) })
    b.word('lumbraxa', { at: [0.62, 0.5], wide: 0.3, tall: 0.08, color: '#ffffff' })
    b.word('norrabex', { at: [-0.5, 0.45], wide: 0.32, tall: 0.085, color: '#ffffff', climb: 12 })
    for (const [i, name] of (['plovique', 'quillmoor', 'ombrevik'] as const).entries()) small(b, name, [-0.16 + i * 0.03, 0.455 - i * 0.05], 0.2, '#ffffff', { climb: 9 })
    badge(b, [-0.02, 0.64], 0.055)
    small(b, 'cindreva', [1.55, 0.45], 0.2, '#ffffff')
  },
  cover: (b) => {
    b.shape('#f1f1ef', [[1.7, 0.6], [2.05, 0.6], [2.26, 0.65], [2.36, 0.76], [2.4, 0.9], [2.44, 1.2], [1.7, 1.2]], true)
    b.shape('#f1f1ef', [[1.7, 0.62], [2.14, 0.64], [2.33, 0.8], [2.38, 1.2], [1.7, 1.2]])
    b.stripe('#f1f1ef', 0.012, 0.012, [[1.7, 0.565], [2.12, 0.58], [2.34, 0.655], [2.43, 0.8], [2.475, 1.0], [2.49, 1.2]])
    b.round('#1a63c4', [2.17, 0.855], 0.115)
    b.word('astrubel', { at: [2.17, 0.855], wide: 0.2, tall: 0.08, color: '#ffffff', style: plain() })
    b.word('astrubel', { at: [2.98, 0.585], wide: 0.7, tall: 0.14, color: '#ffffff', style: { weight: 700, upper: false } })
  },
  pod: (b) => {
    b.shape(CARBON, [[1.3, 0], [1.3, 0.3], [1.55, 0.33], [1.72, 0.27], [1.95, 0.22], [2.4, 0.2], [2.9, 0.22], [3.6, 0.2], [3.6, 0]])
    small(b, 'cindreva', [1.63, 0.61], 0.13, '#ffffff', { style: heavy(0.1) })
    badge(b, [1.93, 0.46], 0.125)
    b.word('lumbraxa', { at: [2.4, 0.4], wide: 0.36, tall: 0.105, color: '#ffffff', style: { stretch: 110 } })
  },
  frontWing: (b) => { b.fill(CARBON); b.shape('#1a63c4', [[2.1, 0.36], [2.9, 0.36], [2.98, 0.45], [2.9, 0.54], [2.1, 0.54], [2.02, 0.45]], true); b.word('astrubel', { at: [2.5, 0.45], wide: 0.15, tall: 0.5, color: '#ffffff', style: plain() }); b.word('caldrivo', { at: [1.45, 0.68], wide: 0.3, tall: 0.42, color: '#ffffff', style: plain() }) },
  frontEnd: (b) => { b.fill(CARBON); small(b, 'norrabex', [-0.72, 0.2], 0.28, '#ffffff', { second: '#e8262d' }); b.shape('#1f8f4a', [[-0.86, 0.06], [-0.76, 0.06], [-0.76, 0.09], [-0.86, 0.09]]); b.shape('#d3141b', [[-0.68, 0.06], [-0.58, 0.06], [-0.58, 0.09], [-0.68, 0.09]]); b.shape('#ffffff', [[-0.76, 0.06], [-0.68, 0.06], [-0.68, 0.09], [-0.76, 0.09]]) },
  rearWing: (b) => b.fill(CARBON),
  rearEnd: (b) => { b.fill(CARBON); badge(b, [0.12, 0.84], 0.04); b.word('caldrivo', { at: [0.38, 0.84], wide: 0.36, tall: 0.09, color: '#ffffff', style: plain({ upper: false }) }); small(b, 'plovique', [0.36, 0.7], 0.32, '#b9bcc0') },
  plate: { nose: { along: 0.32, size: 0.09 }, cover: { at: [2.66, 0.81], size: 0.16 } },
}

const ALPINE_BLUE = '#0a62a4'
const ALPINE_26: Design = {
  body: (b) => b.fill(CARBON),
  tub: (b) => {
    // Blue low on the nose, black further down, pink along the whole top.
    b.shape(ALPINE_BLUE, [[-1.3, 0.1], [-1.0, 0.2], [-0.7, 0.315], [-0.15, 0.42], [0.34, 0.47], [0.95, 0.46], [1.2, 0.5], [2.4, 0.5], [2.4, 1.2], [-1.3, 1.2]])
    b.shape(PINK, [[-0.99, 1.2], [-0.99, 0.5], [-0.9, 0.42], [-0.73, 0.4], [-0.44, 0.485], [-0.06, 0.585], [0.25, 0.65], [0.56, 0.69], [0.93, 0.7], [1.1, 0.76], [1.12, 1.2]])
    b.stripe('#2d9ad6', 0.02, 0.0, [[-1.15, 0.24], [-0.7, 0.35], [-0.15, 0.47], [0.3, 0.53]])
    b.shape(PINK, [[1.05, 0.36], [1.2, 0.5], [1.4, 0.58], [1.7, 0.58], [1.7, 0.2], [1.45, 0.28], [1.25, 0.35]], true)
    b.word('pellune', { at: [0.72, 0.595], wide: 0.3, tall: 0.07, color: '#ffffff', style: heavy() })
    b.word('caldrivo', { at: [-0.5, 0.35], wide: 0.3, tall: 0.085, color: '#ffffff', climb: 11, style: plain({ upper: false }) })
    small(b, 'umbrelis', [1.7, 0.665], 0.22, '#ffffff')
    small(b, 'ruskelby', [2.0, 0.66], 0.24, '#ffffff', { style: plain({ upper: false }) })
      },
  cover: (b) => {
    b.fill(ALPINE_BLUE)
    b.shape(CARBON, [[2.66, 1.2], [2.8, 0.92], [2.97, 0.8], [3.2, 0.62], [3.05, 0.48], [2.9, 0.3], [4.2, 0.2], [4.2, 1.2]])
    b.fade('#2f9bd8', ALPINE_BLUE, [2.3, 0.9], [2.3, 0.7], [[1.95, 0.72], [2.75, 0.72], [2.78, 0.9], [2.6, 1.0], [1.95, 1.0]])
    tailBlock(b, [2.66, 0.44], 0.4, 0.36, 0.17, PINK, '#f4f4f6')
    b.word('plovique', { at: [2.4, 0.845], wide: 0.56, tall: 0.115, color: '#ffffff', style: { symbol: undefined, weight: 600 } })
    b.word('ruskelby', { at: [2.34, 0.65], wide: 0.26, tall: 0.075, color: '#ffffff', style: plain({ upper: false }) })
    b.round('#f6b51e', [2.62, 0.655], 0.035)
  },
  pod: (b) => {
    // Pink, with a rounded foot over bare carbon.
    b.shape(PINK, [[1.2, 1.3], [1.2, 0.32], [1.5, 0.3], [1.75, 0.235], [2.05, 0.215], [2.35, 0.225], [2.62, 0.25], [2.78, 0.31], [2.72, 0.42], [2.5, 0.52], [2.2, 0.6], [1.9, 0.68], [1.6, 0.92], [1.5, 1.3]], false)
    small(b, 'umbrelis', [1.58, 0.52], 0.2, NAVY)
    b.word('pellune', { at: [2.12, 0.385], wide: 0.76, tall: 0.31, color: NAVY, outline: '#ffffff', heavy: 0.055, style: { name: 'PLV', symbol: undefined, line: false, fill: true, weight: 900, lean: 0.2, stretch: 120, upper: true } })
    small(b, 'quillmoor', [2.58, 0.4], 0.12, NAVY)
    for (const [name, a] of [['caldrivo', 1.85], ['wendaroo', 2.12], ['umbrelis', 2.38]] as const) small(b, name, [a, 0.165], 0.2, '#ffffff')
  },
  frontWing: (b) => { b.fill(CARBON); flaps(b, PINK, 2, 0.2); b.word('pellune', { at: [1.45, 0.48], wide: 0.4, tall: 0.62, color: '#ffffff', style: heavy(0.1) }) },
  frontEnd: (b) => { b.fill(CARBON); b.shape(PINK, [[-1, 0.08], [-0.78, 0.08], [-0.72, 0.4], [-1, 0.4]]); b.shape(PINK, [[-0.62, 0.1], [-0.4, 0.1], [-0.4, 0.4], [-0.62, 0.4]]); b.shape(NAVY, [[-0.78, 0.18], [-0.62, 0.18], [-0.62, 0.4], [-0.72, 0.4]]) },
  rearWing: (b) => { b.fill(PINK); b.shape(NAVY, [[0.28, -0.1], [0.6, -0.1], [0.6, 0.4], [0.28, 0.32]]) },
  rearEnd: (b) => { b.fill(CARBON); b.shape(PINK, [[0.0, 1.1], [-0.02, 0.66], [0.5, 0.68], [0.56, 0.8], [0.6, 1.1]]); small(b, 'plovique', [0.27, 0.81], 0.36, '#17181d', { style: { symbol: undefined, weight: 600 } }); small(b, 'ruskelby', [0.36, 0.63], 0.3, '#c8cacd') },
  plate: { nose: { along: 0.18, size: 0.1, color: NAVY }, cover: { at: [3.2, 0.79], size: 0.085, color: '#ffffff' } },
}

const [ASTON, ASTON_DARK, LIME] = ['#067f82', '#06474c', '#c6dc2c']
const ASTON_26: Design = {
  body: (b) => b.fill(ASTON),
  tub: (b) => {
    b.fill(CARBON)
    above(b, ASTON, [[-1.25, 0.24], [-1.18, 0.29], [-0.91, 0.325], [-0.56, 0.405], [-0.17, 0.45], [0.14, 0.46], [0.4, 0.45], [0.85, 0.4], [1.26, 0.32], [1.6, 0.27], [2.4, 0.26]], false)
    b.fade('#0a9a92', ASTON, [0, 0.62], [0, 0.5], [[-0.6, 0.45], [0, 0.55], [0.9, 0.58], [1.1, 0.62], [0.9, 0.7], [0, 0.63], [-0.6, 0.5]])
    b.stripe(LIME, 0.006, 0.02, [[-0.95, 0.318], [-0.43, 0.42], [-0.05, 0.458], [0.4, 0.455], [0.85, 0.4]])
    b.stripe(LIME, 0.02, 0.004, [[0.85, 0.4], [1.26, 0.32], [1.65, 0.262]])
    small(b, 'thalvern', [0.65, 0.61], 0.33, '#ffffff', { style: plain({ upper: false, weight: 700, serif: false, space: 0 }) })
    b.shape('#c9ced1', [[0.46, 0.535], [0.6, 0.51], [0.7, 0.51], [0.84, 0.535], [0.7, 0.535], [0.65, 0.545], [0.6, 0.535]])
    small(b, 'copperwhit', [1.38, 0.5], 0.22, '#ffffff', { style: heavy() })
    small(b, 'equivane', [1.8, 0.645], 0.36, '#ffffff')
    small(b, 'micorva', [-0.62, 0.35], 0.3, '#ffffff', { climb: 9 })
  },
  cover: (b) => {
    b.fade('#0b9089', ASTON, [2.3, 0.95], [2.3, 0.7])
    // Bare round the intake, running out along the spine.
    b.shape(CARBON, [[1.7, 1.3], [1.7, 0.8], [2.12, 0.8], [2.3, 0.91], [2.46, 0.99], [2.6, 1.3]])
    b.word('saltquern', { at: [2.12, 0.91], wide: 0.36, tall: 0.095, color: '#ffffff', style: { upper: false } })
    b.word('mossvane', { at: [2.42, 0.785], wide: 0.42, tall: 0.12, color: '#ffffff', style: { upper: true, weight: 600 } })
    b.word('thalvern', { at: [2.98, 0.745], wide: 0.46, tall: 0.09, color: '#ffffff', style: { upper: false, serif: false, space: 0, symbol: 'facets' } })
    b.word('lumbraxa', { at: [2.98, 0.635], wide: 0.46, tall: 0.1, color: '#ffffff', style: plain({ stretch: 125, weight: 700 }) })
    b.word('norrabex', { at: [2.98, 0.52], wide: 0.42, tall: 0.09, color: '#ffffff', second: '#e8412f', style: { lean: 0.15, upper: false } })
    // Ribs over the cooling outlets.
    for (let i = 0; i < 7; i++) b.stripe(ASTON_DARK, 0.004, 0.012, [[2.12 + i * 0.075, 0.72], [2.16 + i * 0.075, 0.62], [2.23 + i * 0.075, 0.5]])
    b.stripe(CARBON, 0.03, 0.05, [[2.66, 0.74], [2.69, 0.62], [2.74, 0.46]])
  },
  pod: (b) => {
    b.fill(ASTON)
    b.shape(CARBON, [[1.4, 0.53], [1.53, 0.505], [1.62, 0.6], [1.9, 0.56], [2.36, 0.49], [2.85, 0.42], [3.0, 0.36], [2.9, 0.27], [2.52, 0.29], [2.02, 0.33], [1.63, 0.41], [1.5, 0.46]])
    // Lime strokes in two rows on the shoulder.
    for (let i = 0; i < 26; i++) for (const row of [0, 1]) b.line(LIME, 0.007, [[1.66 + i * 0.024 + row * 0.03, 0.66 + row * 0.045 - i * 0.0055], [1.69 + i * 0.024 + row * 0.03, 0.695 + row * 0.045 - i * 0.0055]], false)
    b.word('mossvane', { at: [2.09, 0.43], wide: 0.8, tall: 0.165, color: '#ffffff', style: { symbol: undefined, weight: 800, stretch: 125, upper: false } })
    small(b, 'mossvane', [2.62, 0.38], 0.24, '#ffffff', { style: heavy(0.15) })
    for (const [i, name] of (['equivane', 'saltquern', 'copperwhit', 'lumbraxa'] as const).entries()) small(b, name, [1.72 + i * 0.26, 0.2], 0.17, '#b8d4d2')
  },
  frontWing: (b) => b.fill(CARBON),
  frontEnd: (b) => { b.fill(CARBON); b.shape(ASTON, [[-1, 0.1], [-0.4, 0.12], [-0.4, 0.4], [-1, 0.4]]); small(b, 'thalvern', [-0.7, 0.075], 0.36, '#ffffff', { style: heavy() }); b.shape('#b9c4c4', [[-0.72, 0.2], [-0.6, 0.24], [-0.5, 0.23], [-0.62, 0.17]]) },
  rearWing: (b) => { b.fill(CARBON); b.shape('#2388bd', [[0.31, -0.1], [0.6, -0.1], [0.6, 0.6], [0.31, 0.6]]) },
  rearEnd: (b) => { b.fade(ASTON, '#0a5f5e', [0.3, 0.9], [0.3, 0.5]); b.shape(CARBON, [[-0.1, 0.52], [0.7, 0.46], [0.7, 0.2], [-0.1, 0.2]]); small(b, 'equivane', [0.34, 0.83], 0.44, '#ffffff', { style: { symbol: undefined, stretch: 115 } }); small(b, 'quillmoor', [0.36, 0.71], 0.34, '#8fb9b7', { style: plain() }) },
  plate: { nose: { along: -0.12, size: 0.105, color: LIME }, cover: { at: [3.36, 0.68], size: 0.06, color: LIME } },
}

const [TITANIUM, AUDI_RED] = ['#a09c9a', '#fb3a10']
const AUDI_26: Design = {
  tub: (b) => {
    b.fill(TITANIUM)
    b.shape(CARBON, [[-1.3, 0], [-1.3, 0.2], [-0.77, 0.225], [-0.17, 0.27], [0.4, 0.33], [1.1, 0.35], [1.3, 0.3], [1.5, 0.12], [1.5, 0]])
    small(b, 'ombrevik', [-0.6, 0.35], 0.27, '#1a1b1d', { climb: 9 })
    b.word('norrabex', { at: [1.74, 0.655], wide: 0.38, tall: 0.095, color: '#1a1b1d', style: { upper: false } })
  },
  cover: (b) => {
    b.fill(CARBON)
    // Titanium ends in a clean cut behind the intake.
    b.shape(TITANIUM, [[1.7, 1.3], [1.7, 0.2], [2.06, 0.5], [2.1, 0.74], [2.1, 0.88], [2.1, 1.3]])
    b.shape(AUDI_RED, [[2.06, 0.2], [2.08, 0.655], [2.5, 0.615], [2.74, 0.59], [2.82, 0.2]])
    b.word('hobbenscale', { at: [1.96, 0.9], wide: 0.2, tall: 0.1, color: '#1a1b1d', style: plain({ upper: true }) })
    // A long red loop with a bar through it.
    b.line(AUDI_RED, 0.016, [[2.26, 0.935], [2.5, 0.935], [2.53, 0.89], [2.5, 0.845], [2.26, 0.845], [2.23, 0.89], [2.26, 0.935], [2.5, 0.935]])
    b.line(AUDI_RED, 0.016, [[2.3, 0.89], [2.46, 0.89]], false)
    b.word('quillmoor', { at: [3.16, 0.81], wide: 0.3, tall: 0.11, color: '#2fb457', second: '#d9e03a' })
  },
  pod: (b) => {
    b.fill(TITANIUM)
    b.shape(AUDI_RED, [[2.03, 1.3], [2.05, 0.66], [2.1, 0.54], [2.17, 0], [2.86, 0], [2.86, 0.22], [2.78, 0.46], [2.62, 0.62], [2.55, 1.3]])
    b.shape(CARBON, [[2.55, 1.3], [2.62, 0.62], [2.78, 0.46], [2.86, 0.22], [2.86, 0], [3.7, 0], [3.7, 1.3]])
    // Dark slits where the air leaves.
    for (let i = 0; i < 8; i++) b.shape('#7d1208', [[2.22 + i * 0.045, 0.66 - i * 0.008], [2.245 + i * 0.045, 0.7 - i * 0.008], [2.25 + i * 0.045, 0.62 - i * 0.008]])
    b.word('meridaxa', { at: [1.83, 0.435], wide: 0.52, tall: 0.165, color: '#1a1b1d', style: { symbol: undefined, weight: 700, stretch: 105 } })
    b.stripe(CARBON, 0.02, 0.03, [[1.4, 0.1], [2, 0.09], [2.9, 0.1]])
  },
  frontWing: (b) => { b.fill(CARBON); b.word('hobbenscale', { at: [1.45, 0.5], wide: 0.5, tall: 0.62, color: '#ffffff', style: plain() }) },
  frontEnd: (b) => { b.fill(CARBON); small(b, 'hobbenscale', [-0.7, 0.17], 0.34, '#ffffff', { tall: 0.1, style: plain({ upper: true }) }) },
  rearWing: (b) => b.fill(CARBON),
  rearEnd: (b) => b.fill(CARBON),
  plate: { nose: { along: -0.1, size: 0.1, color: AUDI_RED }, cover: NOWHERE },
}

const CADILLAC_26: Design = {
  body: (b) => b.fill(WHITE),
  tub: (b) => {
    b.fill(CARBON)
    above(b, WHITE, [[-1.25, 0.22], [-0.94, 0.265], [-0.52, 0.405], [-0.16, 0.51], [0.15, 0.57], [0.43, 0.59], [0.92, 0.58], [1.0, 0.7], [1.35, 0.7], [1.6, 0.6], [2.4, 0.58]], false)
    // A black panel on top in front of the screen.
    b.shape(CARBON, [[0.3, 1.2], [0.36, 0.77], [0.62, 0.755], [0.98, 0.73], [1.05, 1.2]])
    b.word('ilvarro', { at: [0.66, 0.655], wide: 0.42, tall: 0.115, color: '#1a1b1d', style: { symbol: undefined, serif: true, weight: 800, lean: 0.35 } })
    b.word('barnaquay', { at: [0.75, 0.46], wide: 0.24, tall: 0.085, color: '#ffffff', style: plain({ upper: false, weight: 600 }) })
    small(b, 'yonderlith', [1.84, 0.665], 0.38, '#1a1b1d', { style: { upper: true, weight: 500 } })
  },
  cover: (b) => {
    b.fill(WHITE)
    // Four slanted bars that get shorter.
    for (let i = 0; i < 4; i++) b.shape('#1a1b1d', [[2.06 + i * 0.09, 0.985], [2.11 + i * 0.09, 0.985], [2.075 + i * 0.09, 0.855 + i * 0.022], [2.025 + i * 0.09, 0.855 + i * 0.022]])
    // Fine black lines that grow into a chequered band at the tail.
    b.shape(CARBON, [[2.62, 1.3], [2.72, 0.98], [3.1, 0.8], [3.4, 0.74], [3.6, 0.7], [4.2, 0.6], [4.2, 1.3]])
    for (let row = 0; row < 7; row++) {
      const u = 0.74 - row * 0.043
      b.fade(WHITE, '#1a1b1d', [2.66, 0], [2.95, 0], [[2.7 - row * 0.012, u + 0.008], [3.0, u + 0.017], [3.0, u - 0.017], [2.7 - row * 0.012, u + 0.002]])
      for (let i = 0; i < 4; i++) if ((i + row) % 2) b.shape('#1a1b1d', [[2.96 + i * 0.13, u + 0.0215], [3.09 + i * 0.13, u + 0.0215], [3.09 + i * 0.13, u - 0.0215], [2.96 + i * 0.13, u - 0.0215]])
    }
    b.shape('#1a1b1d', [[3.45, 0.62], [4.2, 0.55], [4.2, 0.2], [3.3, 0.2], [3.4, 0.45]])
  },
  pod: (b) => {
    b.fill(CARBON)
    // White along the side, pointed at the back, with a black band above it.
    b.shape(WHITE, [[1.2, 0.72], [1.2, 0.34], [1.45, 0.38], [1.65, 0.31], [2.0, 0.265], [2.35, 0.27], [2.62, 0.31], [2.85, 0.4], [2.5, 0.445], [2.15, 0.49], [1.83, 0.55], [1.6, 0.65], [1.44, 0.8], [1.35, 1.3], [1.2, 1.3]], false)
    b.shape(WHITE, [[1.62, 1.3], [1.72, 0.98], [1.95, 0.76], [2.3, 0.62], [2.75, 0.43], [3.0, 0.38], [3.6, 0.9], [3.6, 1.3]])
    b.shape(CARBON, [[2.62, 1.3], [2.62, 0.7], [2.86, 0.5], [3.1, 0.35], [3.7, 0.2], [3.7, 1.3]])
    b.word('ilvarro', { at: [1.99, 0.41], wide: 0.6, tall: 0.215, color: '#1a1b1d', style: { name: 'ILV', symbol: undefined, line: false, fill: true, serif: true, weight: 900, lean: 0.04 } })
    b.shape('#1a1b1d', [[2.32, 0.45], [2.5, 0.44], [2.42, 0.32]])
    b.shape(WHITE, [[2.36, 0.425], [2.46, 0.42], [2.415, 0.355]])
  },
  frontWing: (b) => { b.fill(CARBON); b.word('yonderlith', { at: [1.45, 0.5], wide: 0.46, tall: 0.62, color: '#ffffff' }) },
  frontEnd: (b) => { b.fill('#dfe1e4'); b.shape(CARBON, [[-1, 0], [-0.4, 0], [-0.4, 0.08], [-1, 0.07]]) },
  rearWing: (b) => { b.fill(CARBON); b.shape(WHITE, [[0.34, -0.1], [0.6, -0.1], [0.6, 0.6], [0.34, 0.6]]) },
  rearEnd: (b) => { b.fill(CARBON); b.fade(WHITE, '#a7abaf', [0.3, 0.8], [0.3, 0.5], [[0.02, 1.1], [0.02, 0.6], [0.2, 0.54], [0.5, 0.5], [0.58, 0.72], [0.62, 1.1]]); small(b, 'larkspindle', [0.33, 0.82], 0.32, '#1a1b1d', { style: heavy(), tall: 0.1 }) },
  plate: { nose: { along: 0.02, size: 0.095, color: '#17181d' }, cover: { at: [2.52, 0.75], size: 0.07, color: '#17181d' } },
}

const HAAS_RED = '#d0101f'
const HAAS_26: Design = {
  body: (b) => b.fill(WHITE),
  tub: (b) => {
    b.fill(CARBON)
    const line: Point[] = [[-1.25, 0.2], [-1.0, 0.255], [-0.62, 0.395], [-0.19, 0.52], [0.2, 0.6], [0.51, 0.635], [0.9, 0.62]]
    above(b, WHITE, line, false)
    // The red line under the white grows into a wedge that ends in front of the intake.
    b.stripe(HAAS_RED, 0.02, 0.03, [[-1.2, 0.222], [-1.0, 0.27], [-0.62, 0.405], [-0.19, 0.53], [0.2, 0.61]])
    b.shape(HAAS_RED, [[0.05, 0.6], [0.3, 0.645], [0.6, 0.68], [0.9, 0.67], [0.83, 0.57], [0.5, 0.55], [0.2, 0.57]])
    b.shape(WHITE, [[0.5, 0.58], [0.9, 0.585], [0.94, 0.44], [1.02, 0.42], [1.25, 0.34], [1.6, 0.25], [2.4, 0.3], [2.4, 1.2], [0.95, 1.2], [0.94, 0.62], [0.62, 0.5]])
    b.shape(WHITE, [[0.52, 0.575], [0.92, 0.585], [0.97, 0.42], [0.6, 0.48]])
    // Black on top in front of the driver, edged in red.
    b.shape(HAAS_RED, [[0.24, 1.2], [0.28, 0.75], [0.7, 0.765], [1.02, 0.79], [1.02, 1.2]])
    b.shape(CARBON, [[0.32, 1.2], [0.36, 0.785], [0.7, 0.795], [1.02, 0.82], [1.02, 1.2]])
    b.word('hobbenscale', { at: [0.74, 0.535], wide: 0.34, tall: 0.09, color: '#1a1b1d', second: HAAS_RED, style: { symbol: undefined, upper: true, split: 6, weight: 600, stretch: 115 } })
    small(b, 'ruskelby', [1.33, 0.49], 0.17, '#1a1b1d', { style: heavy() })
    b.word('halveric', { at: [-0.32, 0.55], wide: 0.2, tall: 0.05, color: HAAS_RED, climb: 12, style: heavy(0.2) })
    small(b, 'yonderlith', [-0.55, 0.35], 0.22, '#d8dadd', { climb: 11 })
  },
  cover: (b) => {
    b.fill(WHITE)
    b.shape(HAAS_RED, [[1.7, 1.3], [1.7, 0.81], [2.08, 0.81], [2.14, 0.92], [2.17, 1.3]])
    b.shape(CARBON, [[1.7, 0.83], [2.09, 0.83], [2.1, 0.78], [1.7, 0.7]])
    b.word('ruskelby', { at: [2.0, 0.92], wide: 0.22, tall: 0.08, color: '#ffffff', style: heavy() })
    // A wedge in red over black, which climbs towards the tail.
    b.shape(CARBON, [[2.6, 0.2], [2.72, 0.47], [2.83, 0.56], [3.15, 0.59], [3.45, 0.62], [4.2, 0.62], [4.2, 0.2]])
    b.shape(HAAS_RED, [[1.95, 0.585], [2.45, 0.615], [2.89, 0.625], [3.3, 0.635], [3.1, 0.575], [2.84, 0.54], [2.74, 0.44], [2.6, 0.38], [2.4, 0.4], [2.35, 0.5], [2.1, 0.54]])
    b.word('halveric', { at: [2.72, 0.795], wide: 1.2, tall: 0.23, color: '#1a1b1d', second: HAAS_RED, style: { name: 'HV', symbol: undefined, line: false, fill: true, weight: 900, stretch: 125, lean: 0.35, split: 1 } })
  },
  pod: (b) => {
    b.fill(WHITE)
    b.shape(CARBON, [[1.2, 0], [1.2, 0.24], [1.5, 0.24], [1.8, 0.2], [2.25, 0.2], [2.55, 0.22], [2.68, 0.3], [2.7, 0.42], [2.62, 0.55], [2.7, 1.3], [3.7, 1.3], [3.7, 0]])
    b.shape(HAAS_RED, [[1.56, 0.98], [1.9, 0.84], [2.2, 0.76], [2.62, 0.62], [2.62, 1.3], [1.5, 1.3]])
    b.shape(WHITE, [[1.6, 1.3], [1.75, 0.98], [2.1, 0.86], [2.4, 0.84], [2.5, 1.3]])
    b.word('halveric', { at: [2.09, 0.405], wide: 0.86, tall: 0.235, color: '#1a1b1d', style: { name: 'HALV', symbol: undefined, line: false, fill: true, weight: 900, stretch: 118, lean: 0.55 } })
    b.shape('#1a1b1d', [[1.52, 0.4], [1.78, 0.345], [1.8, 0.31], [1.6, 0.35]])
  },
  frontWing: (b) => { b.fill(CARBON); flaps(b, HAAS_RED, 2, 0.16); b.word('pondrake', { at: [1.45, 0.5], wide: 0.5, tall: 0.62, color: '#ffffff', style: plain() }) },
  frontEnd: (b) => { b.fill(WHITE); b.shape(HAAS_RED, [[-0.6, 0.4], [-0.52, 0.16], [-0.4, 0.13], [-0.4, 0.4]]); b.shape(CARBON, [[-1, 0], [-0.4, 0], [-0.4, 0.14], [-0.62, 0.09], [-1, 0.07]]); small(b, 'halveric', [-0.76, 0.16], 0.22, HAAS_RED, { style: heavy(0.2) }) },
  rearWing: (b) => b.fill(HAAS_RED),
  rearEnd: (b) => {
    b.fill(CARBON)
    b.shape(WHITE, [[0.0, 1.1], [0.0, 0.56], [0.5, 0.48], [0.56, 0.7], [0.62, 1.1]])
    b.shape('#2f8fd0', [[0.1, 0.87], [0.5, 0.88], [0.5, 0.8], [0.1, 0.79]])
    small(b, 'pondrake', [0.3, 0.835], 0.34, '#ffffff', { second: '#f04a2a', style: heavy(0, { split: 4 }) })
    small(b, 'saltquern', [0.32, 0.64], 0.28, '#1a1b1d', { style: { symbol: 'gable' } })
  },
  plate: { nose: { along: 0.06, size: 0.095, color: '#1a1b1d' }, cover: NOWHERE },
}

const BULL_BLUE = '#132a62'
const RED_BULL_26: Design = {
  body: (b) => b.fill(BULL_BLUE),
  tub: (b) => {
    b.fill(CARBON)
    above(b, BULL_BLUE, [[-1.25, 0.15], [-0.7, 0.33], [-0.2, 0.5], [0.12, 0.56], [0.65, 0.555], [0.95, 0.55], [1.3, 0.5], [1.4, 0.3], [2.4, 0.3]], false)
    b.fade('#1f3f8c', BULL_BLUE, [0, 0.62], [0, 0.55], [[-0.3, 0.52], [0.2, 0.575], [1.0, 0.6], [1.0, 0.66], [0.2, 0.63], [-0.3, 0.57]])
    // Yellow at the tip of the nose, with red behind it.
    b.shape(BULL_YELLOW, [[-1.3, 1.2], [-1.3, 0.1], [-1.0, 0.24], [-0.9, 0.3], [-0.74, 0.36], [-0.6, 0.48], [-0.52, 1.2]])
    flame(b, [-0.84, 0.33], 0.5, 0.16, -0.05)
    b.word('thalvern', { at: [0.73, 0.525], wide: 0.34, tall: 0.075, color: '#ffffff', style: plain({ serif: false }) })
    small(b, 'umbrelis', [0.73, 0.43], 0.34, '#e6e8ec', { style: { upper: false, space: 0 } })
    b.word('barnaquay', { at: [1.68, 0.665], wide: 0.22, tall: 0.085, color: '#ffffff', style: heavy() })
    small(b, 'copperwhit', [1.24, 0.6], 0.2, '#e6e8ec')
  },
  cover: (b) => {
    b.fill(BULL_BLUE)
    b.shape(BULL_YELLOW, [[1.7, 1.3], [1.7, 0.66], [2.0, 0.68], [2.3, 0.645], [2.26, 0.8], [2.2, 1.3]])
    flame(b, [2.04, 0.7], 1.14, 0.32, 0.11, '#ffffff')
    b.word('copperwhit', { at: [3.42, 0.5], wide: 0.2, tall: 0.07, color: '#ffffff', style: plain({ lean: 0.2 }) })
    for (let i = 0; i < 5; i++) b.line('#8b93a5', 0.007, [[2.24 + i * 0.045, 0.62], [2.27 + i * 0.045, 0.53]], false)
  },
  pod: (b) => {
    b.fill(BULL_BLUE)
    b.shape(CARBON, [[1.2, 0], [1.2, 0.42], [1.51, 0.38], [1.75, 0.34], [2.0, 0.3], [2.55, 0.25], [3.7, 0.24], [3.7, 0]])
    b.word('kestruma', { at: [2.08, 0.41], wide: 1.0, tall: 0.185, color: '#ffffff', climb: -3, style: plain({ weight: 700, stretch: 125, lean: 0 }) })
    b.word('kestruma', { at: [2.68, 0.56], wide: 0.6, tall: 0.185, color: BULL_RED, outline: '#ffffff', style: plain({ upper: false, weight: 900, lean: 0 }) })
    for (const [name, a] of [['lumbraxa', 2.0], ['saltquern', 2.26], ['solmarrow', 2.5]] as const) small(b, name, [a, 0.19], 0.18, '#d9dce2', { style: plain() })
  },
  frontWing: (b) => { b.fill(CARBON); flaps(b, BULL_BLUE, 2, 0.6); b.word('kestruma', { at: [1.45, 0.48], wide: 0.46, tall: 0.62, color: BULL_RED, outline: '#ffffff', style: plain({ upper: false, lean: 0 }) }) },
  frontEnd: (b) => { b.fill(BULL_BLUE); b.shape(CARBON, [[-1, 0], [-0.4, 0], [-0.4, 0.09], [-1, 0.07]]); small(b, 'solmarrow', [-0.7, 0.17], 0.32, '#ffffff', { second: BULL_RED, tall: 0.09 }) },
  rearWing: (b) => { b.fill(CARBON); b.shape(BULL_BLUE, [[0.42, -0.1], [0.6, -0.1], [0.6, 0.6], [0.42, 0.6]]) },
  rearEnd: (b) => { b.fade(BULL_BLUE, '#3a0f1c', [0.3, 0.75], [0.3, 0.55]); small(b, 'solmarrow', [0.32, 0.84], 0.44, '#ffffff', { second: BULL_RED, tall: 0.11 }); small(b, 'pondrake', [0.36, 0.64], 0.28, '#b08f98') },
  plate: { nose: { along: 0.02, size: 0.095, color: '#ffffff' }, cover: { at: [3.22, 0.785], size: 0.1, color: '#ffffff' } },
}

const RB_NAVY = '#1b2a7a'
const RACING_BULLS_26: Design = {
  body: (b) => b.fill(WHITE),
  tub: (b) => {
    b.fill(CARBON)
    above(b, WHITE, [[-1.25, 0.2], [-0.9, 0.27], [-0.5, 0.4], [-0.1, 0.51], [0.2, 0.565], [0.36, 0.56], [0.46, 0.47], [0.86, 0.475], [1.0, 0.6], [1.25, 0.61], [2.4, 0.56]], false)
    b.stripe(RB_NAVY, 0.05, 0.03, [[-0.6, 0.385], [-0.3, 0.465], [0.0, 0.54], [0.3, 0.592]])
    b.shape(BULL_YELLOW, [[-1.12, 1.2], [-1.12, 0.1], [-0.9, 0.25], [-0.62, 0.38], [-0.66, 0.5], [-0.58, 1.2]])
    b.shape(CARBON, [[-1.4, 1.2], [-1.4, 0.1], [-1.12, 0.1], [-1.12, 1.2]])
    flame(b, [-0.84, 0.32], 0.36, 0.17, -0.1)
    b.word('wendaroo', { at: [0.68, 0.565], wide: 0.36, tall: 0.12, color: BULL_RED, style: heavy(0, { stretch: 90 }) })
    small(b, 'gliskane', [0.78, 0.42], 0.24, '#ffffff', { style: heavy(0, { split: 3 }), second: '#e8412f' })
    small(b, 'larkspindle', [1.75, 0.655], 0.3, '#22252c')
    b.shape('#1fc455', [[1.52, 0.68], [1.58, 0.68], [1.58, 0.625], [1.52, 0.625]])
  },
  cover: (b) => {
    b.fill(CARBON)
    // Navy closes off the white towards the tail.
    b.shape(RB_NAVY, [[1.7, 0.5], [2.4, 0.53], [2.8, 0.52], [3.1, 0.58], [3.38, 0.76], [3.3, 1.3], [1.7, 1.3]])
    b.shape(WHITE, [[1.7, 0.56], [2.4, 0.575], [2.7, 0.6], [2.92, 0.69], [3.08, 0.8], [3.12, 1.3], [1.7, 1.3]])
    b.shape(BULL_YELLOW, [[1.7, 1.3], [1.7, 0.72], [2.0, 0.73], [2.3, 0.72], [2.46, 0.79], [2.3, 1.3]])
    flame(b, [2.04, 0.74], 0.94, 0.28, 0.06, '#f8b51e')
    b.word('kestruma', { at: [2.62, 0.655], wide: 0.46, tall: 0.12, color: BULL_RED, style: plain({ upper: false, weight: 900, lean: 0 }) })
    b.round('#274aa8', [3.0, 0.5], 0.045)
    small(b, 'cindreva', [3.0, 0.425], 0.18, '#ffffff')
  },
  pod: (b) => {
    b.fill(CARBON)
    // A white leaf that comes down from the driver, with navy along both of its edges.
    b.shape(RB_NAVY, [[1.2, 1.3], [1.2, 0.64], [1.42, 0.5], [1.52, 0.34], [1.72, 0.19], [2.1, 0.13], [2.6, 0.16], [2.95, 0.22], [2.86, 0.44], [2.5, 0.54], [2.05, 0.6], [1.75, 0.78], [1.6, 1.3]])
    b.shape(WHITE, [[1.2, 1.3], [1.28, 0.66], [1.48, 0.52], [1.6, 0.37], [1.8, 0.24], [2.1, 0.175], [2.4, 0.18], [2.68, 0.24], [2.4, 0.4], [2.1, 0.505], [1.8, 0.585], [1.62, 0.74], [1.5, 1.3]])
    // Three white slashes across the navy at the back, each shorter than the last.
    for (let i = 0; i < 3; i++) b.shape(WHITE, [[2.46 + i * 0.13, 0.44 - i * 0.03], [2.52 + i * 0.13, 0.425 - i * 0.03], [2.76 + i * 0.07, 0.235 + i * 0.006], [2.7 + i * 0.07, 0.235 + i * 0.006]])
    b.word('kyrvanta', { at: [2.02, 0.345], wide: 0.74, tall: 0.235, color: RB_NAVY, climb: -5, style: { name: 'KYRV', symbol: undefined, line: false, fill: true, weight: 900, lean: 0.2, stretch: 115 } })
  },
  frontWing: (b) => {
    b.fill(CARBON)
    flaps(b, RB_NAVY, 0.72)
    flaps(b, WHITE, 1.1)
    b.word('wendaroo', { at: [2.5, 0.55], wide: 0.36, tall: 0.5, color: '#e2492a', style: heavy() })
    b.word('kestruma', { at: [1.5, 0.55], wide: 0.38, tall: 0.46, color: '#e2492a', style: plain({ upper: false, lean: 0 }) })
    b.word('larkspindle', { at: [0.38, 0.6], wide: 0.34, tall: 0.36, color: '#ffffff' })
  },
  frontEnd: (b) => { b.fill(WHITE); b.shape(RB_NAVY, [[-1, 0.23], [-0.74, 0.262], [-0.4, 0.262], [-0.4, 0.5], [-1, 0.5]]); b.shape(CARBON, [[-1, 0], [-0.4, 0], [-0.4, 0.07], [-1, 0.07]]); small(b, 'larkspindle', [-0.68, 0.18], 0.32, '#22252c') },
  rearWing: (b) => b.fill(WHITE),
  rearEnd: (b) => { b.fill(CARBON); b.shape(RB_NAVY, [[-0.1, 1.1], [-0.1, 0.885], [0.7, 0.885], [0.7, 1.1]]); small(b, 'quillmoor', [0.32, 0.81], 0.34, '#ffffff'); small(b, 'gliskane', [0.34, 0.66], 0.28, '#ffffff') },
  plate: { nose: { along: 0.1, size: 0.095, color: RB_NAVY }, cover: { at: [3.24, 0.8], size: 0.085, color: BULL_RED } },
}

const [WILLIAMS, WILLIAMS_INK, VIOLET] = ['#0c6fbb', '#e9ebee', '#2a23a0']
const WILLIAMS_26: Design = {
  body: (b) => b.fill(WILLIAMS),
  tub: (b) => {
    b.fill(CARBON)
    const line: Point[] = [[-1.25, 0.215], [-0.97, 0.265], [-0.61, 0.375], [-0.27, 0.48], [0.04, 0.54], [0.37, 0.555], [0.69, 0.585], [1.0, 0.63]]
    above(b, WILLIAMS, line, false)
    b.stripe(WILLIAMS_INK, 0.008, 0.012, line.map(([a, u]): Point => [a, u - 0.004]))
    b.stripe('#c9356f', 0.004, 0.006, line.map(([a, u]): Point => [a, u - 0.014]))
    b.shape(WILLIAMS, [[1.0, 0.62], [1.18, 0.6], [1.18, 0.52], [1.26, 0.45], [1.36, 0.36], [1.7, 0.28], [2.4, 0.3], [2.4, 1.2], [1.0, 1.2]])
    b.word('thalvern', { at: [0.7, 0.475], wide: 0.42, tall: 0.115, color: '#ffffff', style: { upper: false, weight: 700, space: 0 } })
    b.word('plovique', { at: [0.78, 0.625], wide: 0.17, tall: 0.07, color: '#ffffff', style: plain() })
    small(b, 'fennimarsh', [-0.32, 0.41], 0.2, '#ffffff', { climb: 9, style: heavy(0.2) })
    small(b, 'umbrelis', [-0.62, 0.315], 0.22, '#c8cbd0', { climb: 11 })
    small(b, 'solmarrow', [1.73, 0.65], 0.32, '#ffffff', { second: '#ff7a3c' })
  },
  cover: (b) => {
    b.fill(WILLIAMS)
    // Ribbed copper round the intake, then a black patch.
    b.shape(CARBON, [[1.7, 1.3], [1.7, 0.74], [2.12, 0.76], [2.28, 0.8], [2.37, 0.92], [2.4, 1.3]])
    b.shape('#a8722a', [[1.7, 1.3], [1.7, 0.8], [2.06, 0.81], [2.07, 1.3]])
    for (let i = 0; i < 9; i++) b.line('#5e3a12', 0.006, [[1.9 + i * 0.018, 0.8], [1.9 + i * 0.018, 1.2]], false)
    b.word('copperwhit', { at: [2.2, 0.91], wide: 0.23, tall: 0.07, color: '#ffffff', style: heavy() })
    // A white sail over the big name.
    b.shape('#ffffff', [[2.64, 0.77], [2.75, 0.9], [2.83, 0.765], [2.76, 0.79]])
    b.shape('#ffffff', [[2.77, 0.88], [2.91, 0.755], [2.85, 0.765]])
    b.word('tormelund', { at: [2.78, 0.655], wide: 0.72, tall: 0.128, color: '#ffffff', style: { symbol: undefined, weight: 800, space: 0, stretch: 100 } })
    b.word('quillmoor', { at: [3.12, 0.85], wide: 0.2, tall: 0.07, color: '#cfe0ef' })
    b.shape(CARBON, [[2.7, 0.2], [2.76, 0.46], [2.86, 0.54], [3.2, 0.56], [3.44, 0.58], [4.2, 0.5], [4.2, 0.2]])
    b.stripe(WILLIAMS_INK, 0.008, 0.008, [[2.8, 0.52], [2.9, 0.548], [3.2, 0.565], [3.46, 0.586]])
    badge(b, [2.98, 0.45], 0.075, '#f08a24')
  },
  pod: (b) => {
    b.shape(CARBON, [[1.2, 0], [1.2, 0.4], [1.42, 0.35], [1.65, 0.29], [1.85, 0.33], [2.0, 0.22], [2.4, 0.18], [3.7, 0.2], [3.7, 0]])
    b.shape(CARBON, [[2.6, 1.3], [2.72, 0.5], [2.86, 0.34], [2.8, 0.18], [3.7, 0.1], [3.7, 1.3]])
    // The white swoosh low on the side.
    b.shape(CARBON, [[1.72, 0.34], [2.0, 0.54], [2.4, 0.5], [2.72, 0.46], [2.86, 0.32], [2.78, 0.19], [2.4, 0.18], [2.0, 0.24]])
    b.shape(WILLIAMS_INK, [[1.76, 0.335], [1.92, 0.42], [2.05, 0.505], [2.3, 0.485], [2.69, 0.42], [2.82, 0.31], [2.74, 0.21], [2.42, 0.205], [2.02, 0.26]])
    b.line('#c9356f', 0.006, [[1.8, 0.31], [2.02, 0.25], [2.42, 0.195], [2.74, 0.2]])
    b.word('umbrelis', { at: [2.35, 0.335], wide: 0.68, tall: 0.14, color: VIOLET, style: heavy(0.15, { space: 0, stretch: 118 }) })
    b.word('thalvern', { at: [1.78, 0.47], wide: 0.36, tall: 0.115, color: '#ffffff', style: { weight: 600, space: 0.02 } })
    b.stripe(CARBON, 0.008, 0.012, [[1.3, 0.62], [1.45, 0.7], [1.8, 0.62], [2.3, 0.56], [2.75, 0.45]])
  },
  frontWing: (b) => { b.fill(CARBON); b.word('norrabex', { at: [1.45, 0.5], wide: 0.42, tall: 0.62, color: '#ffffff', second: '#f0b429', style: { upper: false } }) },
  frontEnd: (b) => { b.fill(CARBON); small(b, 'quillmoor', [-0.7, 0.2], 0.24, '#ffffff', { style: plain({ weight: 800 }) }); small(b, 'copperwhit', [-0.7, 0.1], 0.32, '#ffffff', { style: plain({ upper: true, serif: false }) }) },
  rearWing: (b) => b.fill(CARBON),
  rearEnd: (b) => {
    b.fill(CARBON)
    b.shape('#d9dbe0', [[-0.05, 0.72], [-0.05, 0.6], [0.2, 0.55], [0.5, 0.52], [0.56, 0.72]])
    b.shape(VIOLET, [[-0.1, 1.1], [-0.05, 0.72], [0.3, 0.755], [0.6, 0.73], [0.7, 1.1]])
    small(b, 'umbrelis', [0.31, 0.835], 0.44, '#ffffff', { tall: 0.1, style: heavy(0.15, { space: 0 }) })
    small(b, 'cindreva', [0.33, 0.64], 0.3, '#5a6b3a')
  },
  plate: { nose: { along: 0.0, size: 0.1, color: '#ffffff' }, cover: { at: [3.3, 0.76], size: 0.06, color: '#ffffff' } },
}

export const DESIGNS_26: Record<string, Design> = {
  Alpine: ALPINE_26, 'Aston Martin': ASTON_26, Audi: AUDI_26, Cadillac: CADILLAC_26, Ferrari: FERRARI_26, 'Haas F1 Team': HAAS_26, McLaren: MCLAREN_26, Mercedes: MERCEDES_26,
  'Racing Bulls': RACING_BULLS_26, 'Red Bull Racing': RED_BULL_26, Williams: WILLIAMS_26,
}

const [SMOKE, GLOSS_BLACK, FLAG_RED, FLAG_BLUE] = ['#1a1b1d', '#141518', '#c8102e', '#1f3a7a']
/** White on the left and black on the right, as in the first races. The black side has a silver tail. */
const CADILLAC_DEBUT = recolored(CADILLAC_26, (color, side) => (side > 0 ? color : color === WHITE || color === '#dfe1e4' ? GLOSS_BLACK : color === SMOKE ? '#d9dbde' : color))
/** A pattern of small shapes scattered over a field, the same each time. */
const scatter = (b: Brush, colors: string[], [a0, u0]: Point, [a1, u1]: Point, count: number, size: number, draw: (color: string, at: Point, size: number, turn: number) => void) => {
  const dice = (i: number) => Math.abs(Math.sin(i * 127.1 + 11.7) * 43758.5453) % 1
  for (let i = 0; i < count; i++) draw(colors[i % colors.length], [a0 + dice(i) * (a1 - a0), u0 + dice(i + 500) * (u1 - u0)], size * (0.6 + dice(i + 900) * 0.8), dice(i + 300) * Math.PI * 2)
  return b
}
/** Five round petals. */
const blossom = (b: Brush) => (color: string, [a, u]: Point, size: number, turn: number) => {
  for (let k = 0; k < 5; k++) b.round(color, [a + Math.cos(turn + k * 1.257) * size * 0.6, u + Math.sin(turn + k * 1.257) * size * 0.6], size * 0.42)
}
/** Ragged scales or splinters. */
const splinter = (b: Brush) => (color: string, [a, u]: Point, size: number, turn: number) =>
  b.shape(color, [0, 1, 2, 3].map((k): Point => [a + Math.cos(turn + k * 1.7) * size * (k % 2 ? 0.45 : 1.3), u + Math.sin(turn + k * 1.7) * size * (k % 2 ? 0.45 : 1)]))

const MCLAREN_1000 = over(dye(MCLAREN_26, { [PAPAYA]: '#e8541a', '#17616f': '#3a3e43', '#1f6f80': '#3a3e43' }), {
  pod: (b) => b.tile([2.3, 0.2], [2.9, 0.75], [0.11, 0.075], ([a, u], i, k) => (i + k) % 2 && b.shape('#33373c', [[a, u], [a + 0.11, u], [a + 0.11, u + 0.075], [a, u + 0.075]])),
})
const GREEN_66 = '#0b6b3a'
const MCLAREN_66: Design = {
  ...dye(MCLAREN_26, { [PAPAYA]: '#dfe2e4', '#17616f': GREEN_66, '#1f6f80': GREEN_66 }),
  tub: (b) => {
    b.fill(CARBON)
    above(b, '#dfe2e4', [[-1.25, 0.24], [-0.95, 0.35], [-0.47, 0.46], [-0.06, 0.525], [0.22, 0.555], [0.8, 0.565], [1.0, 0.6], [1.3, 0.6], [1.4, 0.45], [2.4, 0.5]], false)
    b.shape(GREEN_66, [[-1.3, 1.2], [-1.3, 0.1], [-1.0, 0.3], [-0.8, 0.44], [-0.4, 0.56], [0.1, 0.68], [0.8, 0.74], [1.02, 0.78], [1.02, 1.2]])
    b.word('larkspindle', { at: [0.67, 0.61], wide: 0.42, tall: 0.09, color: SMOKE, style: plain({ upper: true }) })
    small(b, 'ombrevik', [1.77, 0.68], 0.3, SMOKE)
  },
  cover: (b) => {
    b.fill('#dfe2e4')
    b.shape(GREEN_66, [[1.7, 0.83], [2.16, 0.84], [2.28, 0.86], [2.36, 1.2], [1.7, 1.2]])
    b.shape(CARBON, [[3.1, 0.2], [3.2, 0.5], [3.35, 0.66], [3.5, 0.9], [3.6, 1.2], [4.2, 1.2], [4.2, 0.2]])
    b.word('zephrane', { at: [2.6, 0.775], wide: 0.62, tall: 0.125, color: SMOKE, second: '#5b8def', style: { weight: 600, lean: 0, stretch: 100 } })
    b.word('micorva', { at: [3.0, 0.5], wide: 0.27, tall: 0.085, color: SMOKE })
  },
  pod: (b) => {
    b.fill('#dfe2e4')
    b.shape(CARBON, [[1.2, 0], [1.2, 0.5], [1.5, 0.42], [1.75, 0.28], [2.2, 0.2], [2.9, 0.22], [3.6, 0.3], [3.6, 0]])
    b.word('gliskane', { at: [1.92, 0.46], wide: 0.44, tall: 0.13, color: SMOKE, style: heavy(0, { stretch: 120 }) })
    b.round('#e8412f', [2.55, 0.42], 0.05)
    b.round('#f0a02c', [2.63, 0.42], 0.05)
  },
  rearWing: (b) => b.fill(CARBON),
  rearEnd: (b) => { b.fill(CARBON); small(b, 'micorva', [0.34, 0.8], 0.4, '#ffffff') },
}

/** Godzilla-sized scales over the tail and the sidepods, in the colours given. */
const scaled = (colors: string[], trim?: string) => over(trim ? dye(HAAS_26, { [HAAS_RED]: trim }) : HAAS_26, {
  cover: (b) => void scatter(b, colors, [2.75, 0.45], [3.7, 0.95], 60, 0.05, splinter(b)),
  pod: (b) => void scatter(b, colors, [2.45, 0.2], [2.8, 0.7], 34, 0.045, splinter(b)),
})
const stitched = (b: Brush, color: string, points: Point[]) => {
  for (let i = 0; i + 1 < points.length; i++) for (let t = 0; t < 1; t += 0.12) {
    const [p, q] = [points[i], points[i + 1]]
    b.line(color, 0.006, [[p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], [p[0] + (q[0] - p[0]) * (t + 0.07), p[1] + (q[1] - p[1]) * (t + 0.07)]], false)
  }
}
const ALPINE_PINK = over(ALPINE_26, {
  cover: (b) => {
    b.shape(PINK, [[1.7, 0.2], [1.7, 0.74], [2.3, 0.73], [2.66, 0.66], [2.8, 0.44], [2.9, 0.2]])
    b.word('ruskelby', { at: [2.34, 0.62], wide: 0.3, tall: 0.085, color: NAVY, style: plain({ upper: false }) })
  },
})

/** The one-off designs of the year, by race and then team. */
export const ONE_OFFS_26: Record<string, Record<string, Design>> = {
  '2026-australian': { Cadillac: CADILLAC_DEBUT },
  '2026-chinese': { Cadillac: CADILLAC_DEBUT },
  '2026-japanese': {
    Cadillac: CADILLAC_DEBUT,
    'Haas F1 Team': scaled(['#26292d', '#26292d', '#d8102a']),
    'Racing Bulls': over(dye(RACING_BULLS_26, { [RB_NAVY]: '#c4c7ca', [BULL_YELLOW]: '#d5173a', '#f8b51e': '#ffffff', '#274aa8': '#d5173a' }), {
      pod: (b) => b.word('kyrvanta', { at: [2.02, 0.345], wide: 0.74, tall: 0.235, color: '#d5173a', climb: -5, style: { name: 'KYRV', symbol: undefined, line: false, fill: true, weight: 900, lean: 0.2, stretch: 115 } }),
      cover: (b) => void scatter(b, ['#d5173a', '#e8808f', '#ffffff'], [2.7, 0.5], [3.6, 0.95], 26, 0.045, blossom(b)),
    }),
  },
  '2026-miami': {
    'Racing Bulls': over(dye(RACING_BULLS_26, { [WHITE]: '#ffe03a', [BULL_YELLOW]: '#ffffff', [RB_NAVY]: '#c9ced1' }), {
      pod: (b) => b.word('kyrvanta', { at: [2.02, 0.345], wide: 0.74, tall: 0.235, color: SMOKE, climb: -5, style: { name: 'KYRV', symbol: undefined, line: false, fill: true, weight: 900, lean: 0.2, stretch: 115 } }),
      cover: (b) => { for (const [a, u, r] of [[2.86, 0.72, 0.07], [3.1, 0.62, 0.06], [3.3, 0.76, 0.055]]) { b.round('#ffffff', [a, u], r); for (let k = 0; k < 7; k++) b.shape('#d8c91c', [[a, u], [a + Math.cos(k * 0.898) * r * 0.85, u + Math.sin(k * 0.898) * r * 0.85], [a + Math.cos(k * 0.898 + 0.62) * r * 0.85, u + Math.sin(k * 0.898 + 0.62) * r * 0.85]]) } },
    }),
    Cadillac: over(CADILLAC_26, {
      cover: (b) => { for (let i = 0; i < 5; i++) b.stripe(SMOKE, 0.016, 0.03, [[2.5, 0.71 - i * 0.055], [2.9, 0.7 - i * 0.05], [3.5, 0.66 - i * 0.045]]) },
      frontWing: (b) => b.tile([1.2, 0.2], [2.9, 1], [0.5, 0.12], (at) => SPARKLE(b, '#ffffff', at, 0.05)),
    }),
    Alpine: over(ALPINE_26, {
      cover: (b) => { tailBlock(b, [2.66, 0.44], 0.4, 0.36, 0.17, '#ffe600', '#ffffff'); b.shape('#ffe600', [[1.8, 1.3], [1.8, 0.9], [2.1, 0.94], [2.2, 1.3]]) },
      pod: (b) => b.shape('#ffe600', [[2.62, 0.2], [2.85, 0.28], [2.78, 0.45], [2.55, 0.54]]),
    }),
  },
  '2026-canadian': { Cadillac: CADILLAC_DEBUT },
  '2026-monaco': {
    Cadillac: CADILLAC_DEBUT,
    McLaren: MCLAREN_1000,
    Audi: over(dye(AUDI_26, { [AUDI_RED]: '#ffe11a', '#7d1208': '#a08600' }), { rearWing: (b) => b.fill('#ffe11a') }),
    'Aston Martin': over(ASTON_26, {
      tub: (b) => { b.fade('#b8743a', ASTON, [0.2, 0.5], [1.2, 0.5], [[-1.3, 1.2], [-1.3, 0.24], [-0.91, 0.335], [-0.17, 0.46], [0.4, 0.46], [0.85, 0.41], [1.26, 0.33], [1.26, 1.2]]); small(b, 'thalvern', [0.65, 0.61], 0.33, '#ffffff', { style: plain({ upper: false, weight: 700, serif: false, space: 0 }) }) },
      cover: (b) => b.fade('#b8743a', '#7f8f5e', [2.7, 0.9], [3.6, 0.6], [[2.72, 1.2], [2.72, 0.2], [4.2, 0.2], [4.2, 1.2]]),
    }),
  },
  '2026-barcelona': { Cadillac: CADILLAC_DEBUT, McLaren: MCLAREN_1000 },
  '2026-british': {
    McLaren: MCLAREN_66,
    Williams: over(WILLIAMS_26, {
      // Red and white bands that run down the nose, and again behind the big name.
      tub: (b) => {
        b.shape('#ffffff', [[-1.3, 1.2], [-1.3, 0.3], [-0.9, 0.43], [-0.3, 0.58], [0.3, 0.68], [0.3, 1.2]])
        b.shape(FLAG_RED, [[-1.3, 1.2], [-1.3, 0.34], [-0.9, 0.47], [-0.3, 0.63], [0.3, 0.74], [0.3, 1.2]])
      },
      pod: (b) => { for (const [k, color] of ['#ffffff', FLAG_RED, '#ffffff'].entries()) b.stripe(color, 0.035, 0.02, [[1.7, 0.72 - k * 0.035], [2.2, 0.6 - k * 0.03], [2.75, 0.52 - k * 0.025]]) },
    }),
    Cadillac: over(CADILLAC_26, {
      cover: (b) => { b.shape(WHITE, [[2.6, 0.2], [2.6, 0.765], [3.5, 0.765], [3.5, 0.2]]); for (let i = 0; i < 6; i++) b.fade(WHITE, FLAG_RED, [2.55, 0], [3.0, 0], [[2.55, 0.75 - i * 0.075], [3.6, 0.79 - i * 0.075], [3.6, 0.745 - i * 0.075], [2.55, 0.735 - i * 0.075]]) },
      pod: (b) => { for (let i = 0; i < 4; i++) b.fade(WHITE, FLAG_RED, [2.4, 0], [2.75, 0], [[2.45, 0.44 - i * 0.05], [2.85, 0.42 - i * 0.045], [2.85, 0.395 - i * 0.045], [2.45, 0.43 - i * 0.05]]) },
      frontEnd: (b) => { b.fill(FLAG_BLUE); small(b, 'larkspindle', [-0.7, 0.17], 0.3, '#ffffff', { style: heavy() }) },
      rearEnd: (b) => { b.fill(FLAG_RED); small(b, 'larkspindle', [0.33, 0.8], 0.34, '#ffffff', { style: heavy(), tall: 0.1 }) },
    }),
  },
  '2026-italian': {
    Ferrari: { ...dye(FERRARI_26, { [FERRARI_RED]: '#c0101a', '#f1f1ef': '#c0101a' }), rearWing: (b) => b.fill('#f1f1ef'), frontWing: (b) => { b.fill('#f1f1ef'); b.word('caldrivo', { at: [1.45, 0.55], wide: 0.4, tall: 0.6, color: '#c0101a', style: plain() }) } },
  },
  '2026-spanish': {
    Williams: { ...dye(WILLIAMS_26, { [WILLIAMS]: '#f5f6f4', '#ffffff': '#12265e', [VIOLET]: '#0b7a45', '#c9356f': '#0b7a45', '#a8722a': '#12265e', '#5e3a12': '#0b7a45' }), plate: { nose: { along: 0, size: 0.1, color: '#12265e' }, cover: { at: [3.3, 0.76], size: 0.06, color: '#12265e' } } },
  },
  '2026-singapore': {
    Audi: over(dye(AUDI_26, { [AUDI_RED]: '#5a4bd1', '#7d1208': '#2b2170' }), {
      pod: (b) => void scatter(b, ['#2f8fe0', '#c9d7f2', '#8f7cf0'], [2.12, 0.18], [2.72, 0.72], 30, 0.055, blossom(b)),
      cover: (b) => void scatter(b, ['#2f8fe0', '#5a4bd1'], [2.7, 0.62], [3.6, 0.9], 20, 0.045, blossom(b)),
    }),
  },
  '2026-malaysian': { Mercedes: dye(MERCEDES_26, { [SILVER]: '#12a594', '#4a5157': '#0b5f58', '#7d848a': '#0f8a7d', '#33383c': '#0a4a45', '#6d747a': '#0f8a7d', '#22262a': '#0d0f11', [TURQUOISE]: '#d9e3e4', '#e4e8ea': '#12a594', '#9aa2a7': '#0d7f74' }) },
  '2026-united-states': {
    Ferrari: over(FERRARI_26, {
      cover: (b) => {
        b.shape('#f1f1ef', [[2.3, 0.65], [2.3, 1.2], [3.34, 1.2], [3.12, 0.9], [2.94, 0.7], [2.6, 0.665]])
        for (let i = 0; i < 6; i++) b.line('#7d8084', 0.005, [[2.8 + i * 0.06, 0.95 - i * 0.012], [2.86 + i * 0.055, 0.85], [2.82 + i * 0.035, 0.75], [2.86 + i * 0.02, 0.7]], false)
      },
    }),
    'Haas F1 Team': scaled(['#35c2e0', '#1784b5', '#bfeaf4'], '#35c2e0'),
    Mercedes: dye(MERCEDES_26, { [SILVER]: '#4f7fb4', '#4a5157': '#1c3f63', '#7d848a': '#3c699c', '#33383c': '#1c3f63', '#6d747a': '#4f7fb4', '#e4e8ea': '#7fa8d6', '#9aa2a7': '#2b5688', '#b9c0c4': '#7f9dbb' }),
    Cadillac: over(CADILLAC_26, {
      cover: (b) => { b.shape('#2f4a78', [[2.62, 0.2], [2.7, 0.76], [3.5, 0.72], [3.6, 0.2]]); stitched(b, '#d9a860', [[2.66, 0.3], [2.73, 0.735], [3.45, 0.7]]); stitched(b, '#d9a860', [[2.7, 0.3], [2.77, 0.705], [3.45, 0.67]]) },
      pod: (b) => { b.shape('#2f4a78', [[2.4, 0.2], [2.5, 0.52], [2.85, 0.45], [2.85, 0.2]]); stitched(b, '#d9a860', [[2.43, 0.22], [2.53, 0.49], [2.85, 0.42]]) },
    }),
    'Aston Martin': over(ASTON_26, {
      tub: (b) => { b.fade('#2a6fdb', ASTON, [-0.6, 0.5], [0.9, 0.5], [[-1.3, 1.2], [-1.3, 0.24], [-0.91, 0.335], [-0.17, 0.46], [0.4, 0.46], [0.9, 0.41], [0.9, 1.2]]); small(b, 'thalvern', [0.65, 0.61], 0.33, '#ffffff', { style: plain({ upper: false, weight: 700, serif: false, space: 0 }) }) },
      frontEnd: (b) => b.shape('#2a6fdb', [[-1, 0.12], [-0.4, 0.12], [-0.4, 0.4], [-1, 0.4]]),
    }),
  },
  '2026-mexico-city': {
    McLaren: over(MCLAREN_26, {
      pod: (b) => {
        b.shape('#1b57d8', [[1.3, 1.2], [1.3, 0.34], [1.6, 0.3], [2.1, 0.24], [2.6, 0.28], [2.85, 0.32], [2.6, 0.62], [2.3, 1.2]])
        scatter(b, ['#ffffff', '#ffd23a', '#ee5fa0', '#ffffff'], [1.75, 0.3], [2.65, 0.68], 26, 0.045, blossom(b))
        b.word('gliskane', { at: [1.95, 0.45], wide: 0.5, tall: 0.15, color: '#ffffff', outline: '#1b57d8', heavy: 0.14, style: heavy(0, { stretch: 120, split: undefined }) })
      },
    }),
  },
  '2026-sao-paulo': {
    Audi: over(dye(AUDI_26, { [TITANIUM]: '#0d4a34', [AUDI_RED]: '#d9a93a', '#1a1b1d': '#ffffff', '#7d1208': '#7a5b12' }), {
      // Waves in light and dark, like the pavements of the city.
      cover: (b) => { for (let k = 0; k < 6; k++) b.line(k % 2 ? '#d9a93a' : '#0d4a34', 0.028, [0, 1, 2, 3, 4, 5].map((i): Point => [2.6 + i * 0.2, 0.9 - k * 0.055 + (i % 2 ? 0.025 : -0.025)])) },
    }),
  },
  '2026-las-vegas': {
    Alpine: ALPINE_PINK,
    Williams: {
      ...dye(WILLIAMS_26, { [WILLIAMS]: '#2b6bff', [WILLIAMS_INK]: CARBON, [VIOLET]: '#e9ebee', '#c9356f': '#2b6bff' }),
      rearEnd: (b) => { b.fill(CARBON); small(b, 'umbrelis', [0.31, 0.835], 0.44, '#ffffff', { tall: 0.1, style: heavy(0.15, { space: 0 }) }); small(b, 'cindreva', [0.33, 0.64], 0.3, '#ffffff') },
    },
    'Aston Martin': over(ASTON_26, {
      cover: (b) => { b.stripe('#f4f6f6', 0.02, 0.14, [[2.2, 0.5], [2.6, 0.5], [3.0, 0.62], [3.5, 0.85]]); b.stripe('#f4f6f6', 0.01, 0.07, [[2.3, 0.44], [2.7, 0.41], [3.1, 0.48], [3.6, 0.66]]) },
      tub: (b) => b.stripe('#f4f6f6', 0.01, 0.045, [[-0.9, 0.42], [-0.3, 0.56], [0.3, 0.655], [1.0, 0.7]]),
      rearEnd: (b) => b.shape('#f4f6f6', [[-0.1, 0.52], [0.7, 0.6], [0.7, 0.66], [-0.1, 0.55]]),
    }),
    Cadillac: over(CADILLAC_26, {
      cover: (b) => { for (const [i, color] of ['#d8c8f0', '#bfe6ee', '#f0cfe2'].entries()) b.fade(WHITE, color, [2.2 + i * 0.2, 0.6], [2.6 + i * 0.2, 0.8], [[2.2 + i * 0.22, 0.56], [2.42 + i * 0.22, 0.56], [2.62 + i * 0.22, 0.86], [2.4 + i * 0.22, 0.86]]) },
    }),
  },
  '2026-qatar': { Alpine: ALPINE_PINK },
  '2026-abu-dhabi': { Alpine: ALPINE_PINK },
}
