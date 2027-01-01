import type { BrandId } from './car-brands'
import type { Brush, Design, Point } from './car-livery'
import {
  above, badge, blossom, BULL_RED, BULL_YELLOW, dye, flame, flaps, heavy, over, PAPAYA, PINK, plain, scatter, small, tailBlock, velmBlock, WHITE,
} from './car-sheet-kit'
import {
  ALPINE_25, ASTON_25, BULL_NAVY, DEEP_BLUE, FERRARI_25, FERRARI_RED, HAAS_25, HAAS_RED, INK, MCLAREN_25, MERCEDES_25, RACING_BULLS_25, RB_NAVY, RED_BULL_25, SAUBER_25, SAUBER_GREEN, TEAL_25,
  WILLIAMS_25,
} from './car-sheets-2025'
import { CARBON } from './liveries'

/** What was painted on cars of 2025 for one race or a few. See car-sheets.ts. */

/** The tall short name that fills a sidepod. */
const halv = (b: Brush, color: string, more: { outline?: string; heavy?: number } = {}) =>
  b.word('halveric', { at: [2.09, 0.43], wide: 1.1, tall: 0.28, color, climb: 2, ...more, style: { name: 'HALV', symbol: undefined, line: false, fill: true, weight: 900, stretch: 118, lean: 0.45 } })
const kyrv = (b: Brush, color: string, outline?: string) =>
  b.word('kyrvanta', { at: [1.95, 0.475], wide: 0.82, tall: 0.28, color, climb: -4, outline, heavy: outline ? 0.05 : undefined, style: { name: 'KYRV', symbol: undefined, line: false, fill: true, weight: 900, lean: 0.22, stretch: 110 } })
/** A five-pointed star. */
const star = (b: Brush, color: string, [a, u]: Point, r: number, turn = 0) =>
  b.shape(color, Array.from({ length: 10 }, (_, i): Point => [a + Math.sin(turn + (i * Math.PI) / 5) * (i % 2 ? r * 0.42 : r), u + Math.cos(turn + (i * Math.PI) / 5) * (i % 2 ? r * 0.42 : r)]))

// ---------------------------------------------------------------- Red Bull

const PEARL = '#f3f1ec'
const RED_BULL_SUZUKA: Design = {
  ...dye(RED_BULL_25, { [BULL_NAVY]: PEARL, [BULL_YELLOW]: PEARL, '#ffffff': INK, '#2a3148': '#cbc8c1', '#d9dce2': '#d9dce2' }),
  tub: (b) => {
    b.fill(CARBON)
    above(b, PEARL, [[-1.25, 0.15], [-0.7, 0.33], [-0.2, 0.44], [0.3, 0.42], [1.0, 0.36], [1.5, 0.3], [2.4, 0.3]], false)
    // Two red wedges behind the tip, and a red disc for the number.
    b.shape(BULL_RED, [[-0.74, 0.1], [-0.72, 0.4], [-0.62, 0.5], [-0.5, 0.52], [-0.58, 0.43], [-0.55, 0.3], [-0.58, 0.1]])
    b.shape(BULL_RED, [[0.02, 0.665], [0.08, 0.63], [0.16, 0.617], [0.24, 0.63], [0.3, 0.665], [0.3, 1.2], [0.02, 1.2]])
    b.shape(BULL_RED, [[0.58, 0.565], [0.64, 0.565], [0.64, 0.545], [0.58, 0.545]])
    b.word('umbrelis', { at: [0.86, 0.555], wide: 0.36, tall: 0.08, color: INK, style: { upper: false, space: 0, weight: 600 } })
    b.word('barnaquay', { at: [1.81, 0.64], wide: 0.24, tall: 0.095, color: INK, style: heavy() })
    for (const [i, name] of (['solmarrow', 'copperwhit', 'pondrake'] as const).entries()) small(b, name, [-0.4 + i * 0.2, 0.52 + i * 0.04], 0.17, INK, { style: plain() })
  },
  frontWing: (b) => { b.fill(CARBON); b.word('gliskane', { at: [2.52, 0.54], wide: 0.6, tall: 0.95, color: '#e0201e', style: heavy(0, { split: undefined }) }); b.word('kestruma', { at: [1.5, 0.55], wide: 0.68, tall: 0.9, color: '#e0201e', style: plain({ upper: false, lean: 0 }) }) },
  frontEnd: (b) => { b.fill(CARBON); b.shape('#e0201e', [[-1, 0.02], [-0.4, 0.05], [-0.4, 0.13], [-0.7, 0.11], [-1, 0.08]]); b.word('solmarrow', { at: [-0.66, 0.25], wide: 0.3, tall: 0.1, color: '#ffffff', style: heavy(0.1) }) },
  rearWing: (b) => b.fill(CARBON),
  rearEnd: (b) => { b.fill(CARBON); small(b, 'solmarrow', [0.32, 0.735], 0.42, '#ffffff', { tall: 0.11 }); small(b, 'pondrake', [0.36, 0.6], 0.28, '#c9ccd2') },
  plate: { nose: { along: 0.16, size: 0.085, color: '#ffffff' }, cover: { at: [3.27, 0.755], size: 0.105, color: BULL_RED } },
}

// ---------------------------------------------------------------- Haas

const PETALS = ['#e56fb0', '#f2a9cd', '#c53a88', '#f7cfe2']
const HAAS_SUZUKA = over(dye(HAAS_25, { [WHITE]: '#f4eff3' }), {
  tub: (b) => {
    b.stripe('#e878b4', 0.02, 0.03, [[-1.25, 0.215], [-0.89, 0.275], [-0.45, 0.365], [-0.1, 0.465], [0.22, 0.535], [0.4, 0.505], [0.7, 0.465], [1.17, 0.435], [1.48, 0.335], [2.3, 0.295]])
    scatter(b, PETALS, [-0.3, 0.5], [0.3, 0.6], 9, 0.03, blossom(b))
    scatter(b, PETALS, [0.95, 0.46], [1.5, 0.6], 26, 0.036, blossom(b))
  },
  cover: (b) => void scatter(b, ['#e56fb0', '#8d3a69', '#f2a9cd'], [2.3, 0.42], [3.05, 0.6], 26, 0.034, blossom(b)),
  pod: (b) => {
    b.fade('#f4eff3', '#ee9cc8', [1.6, 0.6], [2.8, 0.3], [[1.2, 1.0], [1.2, 0.45], [1.5, 0.385], [1.8, 0.315], [2.2, 0.265], [2.68, 0.24], [2.83, 0.31], [2.86, 0.42], [2.78, 0.465], [2.6, 0.535], [2.18, 0.655], [1.57, 0.89]])
    scatter(b, PETALS, [1.45, 0.4], [2.7, 0.52], 34, 0.036, blossom(b))
    scatter(b, PETALS, [1.4, 0.55], [2.0, 0.78], 18, 0.036, blossom(b))
    halv(b, INK, { outline: '#f7dcea', heavy: 0.06 })
  },
  frontWing: (b) => { flaps(b, '#f4eff3', 0.5, 0.74, 1.05); b.shape('#f4eff3', [[0.1, 0.2], [0.95, 0.2], [0.95, 1.05], [0.1, 1.05]]); for (const [i, [a, u]] of ([[0.35, 0.36], [0.6, 0.55], [0.45, 0.72], [0.7, 0.9], [1.4, 0.88], [2.5, 0.84], [3.5, 0.9], [0.8, 0.4]] as Point[]).entries()) b.round(PETALS[i % 4], [a, u], 0.075) },
  frontEnd: (b) => void scatter(b, PETALS, [-0.92, 0.12], [-0.45, 0.36], 14, 0.036, blossom(b)),
  rearEnd: (b) => void scatter(b, PETALS, [0.05, 0.32], [0.6, 0.55], 8, 0.036, blossom(b)),
})

const GREY = '#b3b5b7'
const HAAS_200 = over(dye(HAAS_25, { [WHITE]: GREY }), {
  // The dark middle of the nose has a broad red edge that runs to the tip.
  tub: (b) => {
    b.shape(HAAS_RED, [[-1.3, 1.3], [-1.3, 0.2], [-1.1, 0.27], [-0.7, 0.42], [-0.3, 0.55], [0.1, 0.62], [0.45, 0.63], [0.92, 0.695], [1.2, 0.68], [1.2, 1.3]])
    b.shape('#3b3d40', [[-1.0, 1.3], [-0.98, 0.355], [-0.7, 0.47], [-0.3, 0.59], [0.1, 0.655], [0.45, 0.66], [0.92, 0.72], [1.2, 0.71], [1.2, 1.3]])
  },
  cover: (b) => {
    b.fade('#54575a', '#2a2c2e', [2.3, 1.0], [2.5, 0.5])
    b.round(HAAS_RED, [2.32, 0.89], 0.125)
    for (let i = 0; i < 3; i++) b.line('#ffffff', 0.022, [[2.25 + i * 0.05, 0.84], [2.29 + i * 0.05, 0.94]], false)
    b.word('ruskelby', { at: [2.76, 0.79], wide: 0.6, tall: 0.115, color: '#ffffff', climb: -5, style: plain({ upper: false, weight: 600, stretch: 100 }) })
    b.stripe(HAAS_RED, 0.012, 0.014, [[1.8, 0.67], [2.3, 0.69], [2.8, 0.66], [3.3, 0.6]])
  },
  pod: (b) => {
    b.fade(GREY, '#7c7f82', [2.0, 0.6], [2.8, 0.3], [[1.2, 1.0], [1.2, 0.45], [1.5, 0.385], [1.8, 0.315], [2.2, 0.265], [2.68, 0.24], [2.83, 0.31], [2.86, 0.42], [2.78, 0.465], [2.6, 0.535], [2.18, 0.655], [1.57, 0.89]])
    halv(b, HAAS_RED, { outline: '#3a1a1d', heavy: 0.05 })
    b.shape(HAAS_RED, [[1.42, 0.53], [1.72, 0.44], [1.74, 0.4], [1.5, 0.475]])
  },
  frontEnd: (b) => { b.fill(HAAS_RED); b.shape(CARBON, [[-1, 0], [-0.4, 0], [-0.4, 0.08], [-1, 0.055]]); small(b, 'pondrake', [-0.64, 0.25], 0.26, '#ffffff') },
  rearEnd: (b) => { b.fill(CARBON); b.shape(HAAS_RED, [[-0.1, 1.1], [-0.02, 0.5], [0.7, 0.56], [0.7, 1.1]]); small(b, 'pondrake', [0.31, 0.69], 0.36, '#ffffff', { style: heavy(0, { split: undefined }), tall: 0.1 }) },
  plate: { nose: { along: -0.02, size: 0.09, color: '#ffffff' }, cover: { at: [3.33, 0.62], size: 0.095, color: '#ffffff' } },
})

const FLAG_NAVY = '#12162a'
/** A band that waves like cloth, from one point to another. */
const wave = (b: Brush, color: string, [a, u]: Point, [c, v]: Point, thick: number, swing: number) => {
  const line = Array.from({ length: 9 }, (_, i): Point => [a + ((c - a) * i) / 8, u + ((v - u) * i) / 8 + Math.sin((i / 8) * Math.PI * 2) * swing])
  b.shape(color, [...line, ...line.map(([x, y], i): Point => [x, y - thick * (1 - i / 11)]).reverse()])
}
const HAAS_AUSTIN = over(HAAS_25, {
  tub: (b) => {
    // The red edge of the nose gets broader towards the driver.
    b.shape(HAAS_RED, [[-0.95, 0.235], [-0.45, 0.335], [-0.1, 0.44], [0.22, 0.51], [0.3, 0.57], [0.0, 0.565], [-0.45, 0.43], [-0.95, 0.275]])
    b.shape(HAAS_RED, [[-0.5, 1.3], [-0.32, 0.55], [0.1, 0.6], [0.36, 0.605], [0.92, 0.675], [1.32, 0.61], [1.42, 1.3]])
    b.shape(CARBON, [[-0.36, 1.3], [-0.22, 0.6], [0.14, 0.64], [0.38, 0.64], [0.92, 0.705], [1.28, 0.65], [1.36, 1.3]])
    b.shape(WHITE, [[1.3, 0.62], [1.5, 0.72], [1.5, 1.3], [1.2, 1.3]])
    // A torn flag beside the driver: dark and red bands on the white, and stars.
    wave(b, FLAG_NAVY, [0.9, 0.51], [1.5, 0.43], 0.075, 0.02)
    wave(b, HAAS_RED, [1.02, 0.63], [1.56, 0.53], 0.045, 0.016)
    wave(b, FLAG_NAVY, [1.14, 0.68], [1.6, 0.62], 0.035, 0.012)
    star(b, HAAS_RED, [0.36, 0.55], 0.048, 0.3)
    star(b, FLAG_NAVY, [1.0, 0.57], 0.055, 0.2)
    star(b, FLAG_NAVY, [-0.66, 0.37], 0.032, 0.3)
    // White and red run back under the engine cover.
    b.shape(WHITE, [[1.5, 0.72], [1.6, 0.56], [2.2, 0.5], [2.4, 0.56], [2.1, 0.63]])
    wave(b, HAAS_RED, [1.66, 0.64], [2.3, 0.56], 0.05, 0.012)
    star(b, FLAG_NAVY, [1.74, 0.585], 0.045, 0.2)
  },
  pod: (b) => {
    // Flag bands over the white: red and dark by turns, with corners cut out like torn cloth.
    wave(b, HAAS_RED, [1.3, 0.84], [2.0, 0.69], 0.055, 0.012)
    b.shape(FLAG_NAVY, [[1.5, 0.77], [1.82, 0.7], [1.86, 0.655], [2.02, 0.655], [2.06, 0.6], [2.26, 0.605], [2.3, 0.655], [2.05, 0.74], [1.6, 0.86]])
    b.shape(FLAG_NAVY, [[1.36, 0.46], [1.62, 0.42], [1.66, 0.46], [1.78, 0.44], [1.74, 0.36], [1.9, 0.33], [1.94, 0.37], [2.1, 0.345], [2.06, 0.24], [1.5, 0.34]])
    wave(b, HAAS_RED, [1.4, 0.42], [2.3, 0.27], 0.03, 0.008)
    b.shape(CARBON, [[2.3, 0.68], [2.38, 0.565], [2.5, 0.585], [2.54, 0.52], [2.72, 0.53], [2.7, 0.68]])
    b.shape(CARBON, [[2.2, 0.18], [2.24, 0.31], [2.36, 0.29], [2.4, 0.33], [2.56, 0.3], [2.6, 0.18]])
    wave(b, HAAS_RED, [2.5, 0.53], [2.9, 0.42], 0.05, 0.012)
    wave(b, HAAS_RED, [2.56, 0.3], [2.86, 0.3], 0.045, 0.01)
    star(b, FLAG_NAVY, [2.74, 0.38], 0.055, 0.2)
    // A red and a dark bar between the star and the first letter, and one dark corner over the last.
    b.shape(HAAS_RED, [[1.62, 0.72], [1.74, 0.66], [1.66, 0.5], [1.74, 0.49], [1.66, 0.36], [1.58, 0.4], [1.63, 0.47], [1.56, 0.49]])
    b.shape(FLAG_NAVY, [[2.44, 0.43], [2.6, 0.44], [2.58, 0.39], [2.78, 0.42], [2.72, 0.35], [2.5, 0.33]])
    halv(b, HAAS_RED, { outline: '#ffffff', heavy: 0.16 })
    star(b, '#ffffff', [1.49, 0.58], 0.15, 0.25)
    star(b, HAAS_RED, [1.49, 0.58], 0.122, 0.25)
  },
  cover: (b) => {
    // Behind the black, white with red bands and dark stars round the number.
    wave(b, HAAS_RED, [3.1, 0.69], [3.6, 0.64], 0.035, 0.008)
    wave(b, HAAS_RED, [3.1, 0.52], [3.6, 0.5], 0.03, 0.008)
    star(b, FLAG_NAVY, [3.52, 0.58], 0.04, 0.3)
  },
  frontWing: (b) => {
    b.fill(WHITE)
    for (let i = 0; i < 4; i++) { b.shape(i % 2 ? HAAS_RED : FLAG_NAVY, [[0, 0.16 + i * 0.22], [1, 0.22 + i * 0.22], [1, 0.3 + i * 0.22], [0, 0.26 + i * 0.22]]) }
    flaps(b, HAAS_RED, 1, 0.14)
    b.word('ruskelby', { at: [2.6, 0.55], wide: 0.62, tall: 1.5, color: '#ffffff', style: plain({ symbol: undefined, upper: false, weight: 800, stretch: 112 }) })
  },
  frontEnd: (b) => {
    b.fill(WHITE)
    b.shape(HAAS_RED, [[-1, 0.5], [-1, 0], [-0.95, 0.06], [-0.9, 0.2], [-0.8, 0.5]])
    b.stripe(HAAS_RED, 0.014, 0.014, [[-0.96, 0.05], [-0.4, 0.05]])
    wave(b, FLAG_NAVY, [-0.86, 0.15], [-0.42, 0.19], 0.045, 0.014)
    star(b, HAAS_RED, [-0.52, 0.11], 0.035)
    star(b, FLAG_NAVY, [-0.74, 0.225], 0.034, 0.3)
    small(b, 'pondrake', [-0.62, 0.31], 0.24, HAAS_RED, { second: INK })
  },
  rearEnd: (b) => { b.fill(CARBON); b.shape(WHITE, [[-0.1, 1.1], [-0.02, 0.52], [0.7, 0.6], [0.7, 1.1]]); wave(b, HAAS_RED, [0, 0.63], [0.66, 0.66], 0.045, 0.014); star(b, FLAG_NAVY, [0.55, 0.85], 0.045, 0.3); small(b, 'pondrake', [0.3, 0.76], 0.32, INK, { second: HAAS_RED }) },
  plate: { nose: { along: 0.28, size: 0.1, color: '#ffffff' }, cover: { at: [3.3, 0.595], size: 0.1, color: INK } },
})

// ---------------------------------------------------------------- Racing Bulls

/** The painted part of the sidepod, above bare carbon. */
const FLANK_RB: Point[] = [[1.2, 1.1], [1.2, 0.36], [1.45, 0.4], [1.62, 0.33], [1.9, 0.28], [2.4, 0.22], [3.05, 0.21], [2.96, 0.32], [2.8, 0.44], [2.98, 0.52], [3.2, 0.5], [3.7, 0.4], [3.7, 1.1]]
const [HOT_PINK, PALE_PINK] = ['#e4479c', '#f4d3e3']
const RB_MIAMI: Design = {
  ...dye(RACING_BULLS_25, { [WHITE]: HOT_PINK, [BULL_YELLOW]: HOT_PINK, [BULL_RED]: PALE_PINK, '#f8cf1c': HOT_PINK, '#ffffff': HOT_PINK, [RB_NAVY]: '#ef8dbd', '#dd2c35': '#ffffff' }),
  tub: (b) => {
    b.fill(CARBON)
    above(b, '#f5f1f4', [[-1.25, 0.2], [-0.51, 0.35], [-0.19, 0.44], [0.2, 0.52], [0.4, 0.48], [0.59, 0.44], [0.97, 0.4], [1.2, 0.36], [1.57, 0.27], [2.4, 0.25]], false)
    // Watery pink over the front, and a pink lower edge.
    for (const [a, u, l] of [[-1.05, 0.36, 0.2], [-0.8, 0.45, 0.17], [-0.62, 0.4, 0.14], [-0.5, 0.56, 0.2], [-0.3, 0.5, 0.12]]) b.fade('#efa4c9', '#f5dbe8', [a, u], [a + l, u + 0.1], [[a, u - 0.06], [a + l, u - 0.01], [a + l * 1.1, u + 0.09], [a + 0.03, u + 0.05]])
    b.stripe(HOT_PINK, 0.05, 0.05, [[-1.1, 0.26], [-0.51, 0.375], [-0.19, 0.46], [0.2, 0.54], [0.4, 0.5], [0.59, 0.46]])
    b.shape(HOT_PINK, [[1.05, 0.66], [1.25, 0.42], [1.6, 0.27], [2.4, 0.25], [2.4, 0.72], [1.6, 0.76]])
    b.word('wendaroo', { at: [0.72, 0.585], wide: 0.38, tall: 0.11, color: INK, style: heavy(0, { stretch: 92 }) })
    small(b, 'larkspindle', [1.86, 0.645], 0.32, '#ffffff', { tall: 0.095 })
  },
  pod: (b) => {
    b.fill(CARBON)
    b.shape(HOT_PINK, FLANK_RB)
    kyrv(b, '#fbf3f7')
  },
  frontWing: (b) => { b.fill(CARBON); flaps(b, '#f5f1f4', 2, 0.2); b.shape(HOT_PINK, [[1, 0.2], [2, 0.2], [2, 1.05], [1, 1.05]]); b.word('wendaroo', { at: [2.52, 0.52], wide: 0.4, tall: 0.72, color: '#d9365a', style: heavy(0, { stretch: 95 }) }); b.word('kestruma', { at: [1.5, 0.55], wide: 0.42, tall: 0.6, color: '#fbf3f7', style: plain({ lean: 0 }) }) },
  frontEnd: (b) => { b.fade('#b43a7c', '#e57fb3', [-0.95, 0.1], [-0.45, 0.4]); b.shape(PALE_PINK, [[-0.72, 0.18], [-0.5, 0.18], [-0.5, 0.32], [-0.7, 0.33]]) },
  rearWing: (b) => b.fill('#f5f1f4'),
  plate: { nose: { along: 0.12, size: 0.1, color: '#d86a5a' }, cover: { at: [3.24, 0.735], size: 0.13, color: '#ffffff' } },
}

/** Loops and hooks drawn with a broad black pen. */
const doodles = (b: Brush, from: Point, to: Point, count: number, size: number) => scatter(b, [INK], from, to, count, size, (color, [a, u], r, turn) => {
  const p = (x: number, y: number): Point => [a + (x * Math.cos(turn) - y * Math.sin(turn)) * r, u + (x * Math.sin(turn) + y * Math.cos(turn)) * r]
  b.line(color, 0.0095, [p(-1, 0.5), p(-0.9, -0.5), p(0, -1), p(0.9, -0.5), p(0.7, 0.45), p(0.1, 0.4)])
})
const RB_SILVERSTONE: Design = {
  ...RACING_BULLS_25,
  tub: (b) => {
    b.fill(CARBON)
    above(b, WHITE, [[-1.25, 0.2], [-0.51, 0.35], [-0.19, 0.44], [0.2, 0.52], [0.4, 0.48], [0.59, 0.44], [0.97, 0.4], [1.2, 0.36], [1.57, 0.27], [2.4, 0.25]], false)
    doodles(b, [-0.35, 0.56], [0.5, 0.66], 16, 0.034)
    doodles(b, [0.52, 0.45], [1.5, 0.53], 32, 0.036)
    doodles(b, [0.95, 0.53], [1.55, 0.72], 20, 0.036)
    b.shape(BULL_YELLOW, [[-1.3, 1.3], [-1.3, 0.1], [-0.8, 0.28], [-0.5, 0.36], [-0.44, 0.48], [-0.5, 0.62], [-0.45, 1.3]])
    flame(b, [-0.86, 0.4], 0.5, 0.17, -0.1)
    b.shape(CARBON, [[0.9, 0], [0.9, 0.36], [1.2, 0.33], [1.6, 0.22], [1.6, 0]])
    b.word('wendaroo', { at: [0.72, 0.585], wide: 0.38, tall: 0.11, color: BULL_RED, outline: WHITE, heavy: 0.2, style: heavy(0, { stretch: 92 }) })
    b.word('larkspindle', { at: [1.86, 0.645], wide: 0.32, tall: 0.095, color: INK })
  },
  cover: (b) => {
    b.fill(WHITE)
    doodles(b, [2.2, 0.34], [3.95, 0.7], 105, 0.036)
    doodles(b, [2.9, 0.68], [3.7, 0.9], 18, 0.036)
    b.shape(BULL_YELLOW, [[1.7, 1.3], [1.7, 0.74], [1.95, 0.75], [2.25, 0.72], [2.28, 0.85], [2.2, 1.3]])
    flame(b, [2.08, 0.75], 0.98, 0.32, 0.08, '#ffffff')
    b.word('kestruma', { at: [2.62, 0.575], wide: 0.4, tall: 0.1, color: BULL_RED, outline: WHITE, heavy: 0.2, style: plain({ weight: 900, lean: 0, stretch: 125 }) })
  },
  pod: (b) => {
    b.fill(CARBON)
    b.shape(WHITE, FLANK_RB)
    doodles(b, [1.36, 0.3], [2.95, 0.68], 105, 0.04)
    b.shape(CARBON, [[1.2, 0], [1.2, 0.36], [1.45, 0.4], [1.62, 0.33], [1.9, 0.28], [2.4, 0.22], [3.05, 0.21], [3.05, 0]])
    b.stripe(RB_NAVY, 0.02, 0.03, [[1.36, 0.41], [1.62, 0.335], [1.9, 0.29], [2.4, 0.235]])
    kyrv(b, RB_NAVY, WHITE)
  },
  frontEnd: (b) => { b.fill(WHITE); doodles(b, [-0.92, 0.12], [-0.45, 0.4], 16, 0.036); b.word('larkspindle', { at: [-0.64, 0.27], wide: 0.34, tall: 0.095, color: INK, outline: WHITE, heavy: 0.2 }) },
  plate: { nose: { along: 0.12, size: 0.1, color: RB_NAVY }, cover: { at: [3.24, 0.735], size: 0.13, color: '#dd2c35' } },
}

const [SHELL, AMBER] = ['#1d130d', '#e5832a']
/** Tortoise shell: ragged blots, longer than they are high, with a darker rim. */
const shell = (b: Brush, from: Point, to: Point, count: number, size = 0.05, colors = [AMBER, AMBER, '#f09a3c']) => {
  const blot = (grow: number, rim?: string) => (color: string, [a, u]: Point, r: number, turn: number) => b.shape(rim ?? color, Array.from({ length: 18 }, (_, k): Point => {
    const t = (k / 18) * Math.PI * 2
    const out = r * grow * (1 + 0.34 * Math.sin(t * 2 + turn) + 0.3 * Math.sin(t * 3 + turn * 2.3) + 0.16 * Math.sin(t * 5 + turn * 4.1))
    return [a + Math.cos(t) * out * 1.25, u + Math.sin(t) * out * 0.8]
  }))
  scatter(b, colors, from, to, count, size, blot(1.16, '#8f4416'))
  scatter(b, colors, from, to, count, size, blot(1))
}
const RB_AUSTIN: Design = {
  ...RACING_BULLS_25,
  tub: (b) => {
    RACING_BULLS_25.tub!(b)
    b.shape(WHITE, [[0.3, 0.63], [0.32, 0.52], [0.6, 0.46], [0.96, 0.42], [0.96, 0.66]])
    b.shape(WHITE, [[0.92, 0.7], [0.96, 0.4], [1.2, 0.36], [1.57, 0.27], [2.4, 0.25], [2.4, 0.76], [1.5, 0.8]])
    b.shape(CARBON, [[0.9, 0], [0.9, 0.38], [1.2, 0.33], [1.6, 0.22], [1.6, 0]])
    // Blots on the top of the nose, a clean flank with the name, and the shell closing up towards the back.
    shell(b, [-0.3, 0.6], [0.9, 0.74], 24, 0.032, [AMBER, SHELL, FLAG_NAVY])
    shell(b, [0.98, 0.5], [1.5, 0.74], 18, 0.04, [SHELL, AMBER, SHELL])
    b.shape(SHELL, [[2.4, 0.2], [1.62, 0.24], [1.46, 0.4], [1.6, 0.5], [1.54, 0.6], [1.74, 0.72], [2.4, 0.8]])
    shell(b, [1.5, 0.3], [2.35, 0.74], 22, 0.042)
    b.word('wendaroo', { at: [0.66, 0.565], wide: 0.42, tall: 0.12, color: INK, style: heavy(0, { stretch: 92 }) })
  },
  cover: (b) => {
    b.fill(SHELL)
    shell(b, [1.8, 0.3], [3.95, 0.74], 54, 0.047)
    shell(b, [2.95, 0.7], [3.7, 0.95], 14, 0.05)
    b.shape(WHITE, [[2.2, 0.72], [2.7, 0.68], [3.1, 0.7], [3.05, 0.78], [2.6, 0.9], [2.2, 0.9]])
    b.shape(BULL_YELLOW, [[1.7, 1.3], [1.7, 0.74], [1.95, 0.75], [2.25, 0.72], [2.28, 0.85], [2.2, 1.3]])
    flame(b, [2.08, 0.75], 0.98, 0.32, 0.08, WHITE)
    b.word('kestruma', { at: [2.62, 0.575], wide: 0.42, tall: 0.105, color: '#f7f2ea', outline: SHELL, heavy: 0.3, style: plain({ weight: 900, lean: 0, stretch: 125 }) })
  },
  pod: (b) => {
    b.fill(CARBON)
    b.shape(SHELL, FLANK_RB)
    shell(b, [1.4, 0.28], [2.98, 0.74], 50, 0.052)
    b.shape(CARBON, [[1.2, 0], [1.2, 0.36], [1.45, 0.4], [1.62, 0.33], [1.9, 0.28], [2.4, 0.22], [3.05, 0.21], [3.05, 0]])
    kyrv(b, '#b08a35', SHELL)
  },
  frontEnd: (b) => { b.fill(SHELL); shell(b, [-0.92, 0.1], [-0.45, 0.38], 14, 0.045); b.shape(WHITE, [[-0.76, 0.16], [-0.48, 0.17], [-0.48, 0.32], [-0.74, 0.33]]); small(b, 'larkspindle', [-0.62, 0.245], 0.24, INK) },
  plate: { nose: { along: 0.28, size: 0.1, color: INK }, cover: { at: [3.24, 0.735], size: 0.13, color: '#f7f2ea' } },
}

const [ICE, LILAC, AQUA] = ['#f1f3f8', '#d0b6f2', '#9adcf1']
/** Long streaks of light in several colours that lean back. */
const streaks = (b: Brush, lines: [string, number, number, number, number, number][]) => { for (const [color, a, u, long, drop, thick] of lines) b.stripe(color, thick, thick * 0.35, [[a, u], [a + long * 0.4, u - drop * 0.25], [a + long, u - drop]]) }
const RB_VEGAS: Design = {
  ...dye(RACING_BULLS_25, { [WHITE]: ICE, [BULL_YELLOW]: '#f5c566' }),
  tub: (b) => {
    dye(RACING_BULLS_25, { [WHITE]: ICE, [BULL_YELLOW]: '#f5c566', [BULL_RED]: '#dc2a24', [RB_NAVY]: '#8d63d8' }).tub!(b)
    streaks(b, [[LILAC, 0.98, 0.7, 0.9, 0.2, 0.03], [AQUA, 1.05, 0.62, 0.8, 0.22, 0.02], ['#8d63d8', -0.3, 0.6, 0.9, 0.04, 0.012]])
    b.word('wendaroo', { at: [0.72, 0.585], wide: 0.38, tall: 0.11, color: INK, style: heavy(0, { stretch: 92 }) })
  },
  cover: (b) => {
    b.fill(ICE)
    b.fade('#f2b25c', '#a06fe0', [3.05, 0.5], [3.5, 0.8], [[2.95, 0.3], [3.1, 0.55], [3.42, 0.95], [4.2, 1.2], [4.2, 0.3]])
    b.fade(AQUA, ICE, [2.3, 0.4], [2.9, 0.66], [[2.1, 0.3], [2.3, 0.62], [2.9, 0.68], [2.9, 0.3]])
    b.shape('#f5c566', [[1.7, 1.3], [1.7, 0.74], [1.95, 0.75], [2.25, 0.72], [2.28, 0.85], [2.2, 1.3]])
    flame(b, [2.08, 0.75], 0.98, 0.32, 0.08, '#ffffff')
    b.word('kestruma', { at: [2.8, 0.605], wide: 0.4, tall: 0.09, color: INK, style: plain({ weight: 900, lean: 0, stretch: 125 }) })
    small(b, 'larkspindle', [2.28, 0.655], 0.3, INK)
  },
  pod: (b) => {
    b.fill(CARBON)
    b.shape(ICE, FLANK_RB)
    b.fade('#c3e8f8', '#e2dcf9', [2.0, 0.3], [2.6, 0.6], [[1.7, 0.3], [2.0, 0.6], [2.95, 0.52], [2.96, 0.3], [2.4, 0.22]])
    streaks(b, [[LILAC, 1.5, 0.76, 1.3, 0.24, 0.035], ['#4f86e0', 1.6, 0.7, 1.2, 0.26, 0.022], [AQUA, 1.4, 0.68, 1.5, 0.32, 0.03], ['#8d63d8', 1.7, 0.33, 1.1, 0.07, 0.03], ['#ffffff', 1.5, 0.5, 1.4, 0.18, 0.03]])
    kyrv(b, '#16182c')
  },
  frontEnd: (b) => { b.fade('#d9b0f0', '#a3a6f0', [-0.95, 0.35], [-0.45, 0.12]); b.shape('#dfe4ee', [[-0.72, 0.18], [-0.5, 0.18], [-0.5, 0.32], [-0.7, 0.33]]) },
  rearEnd: (b) => { b.fade('#4cc7d6', '#8be0e6', [0, 0.9], [0.6, 0.5]); small(b, 'quillmoor', [0.33, 0.73], 0.34, INK); b.shape(CARBON, [[-0.1, 0.2], [-0.1, 0.5], [0.7, 0.54], [0.7, 0.2]]) },
  plate: { nose: { along: 0.12, size: 0.1, color: INK }, cover: { at: [3.24, 0.735], size: 0.13, color: INK } },
}

// ---------------------------------------------------------------- Ferrari

const AZURE = '#2a52cc'
const FERRARI_MIAMI: Design = {
  ...FERRARI_25,
  cover: (b) => {
    b.fill('#f1f1ef')
    // Red as far as a line that leans back behind the intake, then blue in blocks on the white.
    b.shape(FERRARI_RED, [[1.7, 1.3], [2.0, 1.3], [2.06, 0.98], [2.2, 0.64], [2.6, 0.5], [2.6, 0.2], [1.7, 0.2]])
    b.fade('#1e44bd', '#3f6ee8', [2.2, 0.9], [2.9, 0.7], [[2.13, 0.84], [2.78, 0.86], [2.92, 0.67], [2.2, 0.64]])
    b.shape(AZURE, [[3.05, 0.95], [3.13, 0.72], [3.52, 0.71], [3.42, 0.92]])
    b.shape(FERRARI_RED, [[2.2, 0.66], [3.0, 0.62], [3.6, 0.52], [3.6, 0.2], [2.2, 0.2]])
    b.shape(CARBON, [[2.26, 0.5], [2.4, 0.61], [2.9, 0.6], [3.2, 0.5], [3.2, 0.3], [2.26, 0.3]])
    b.round('#1a72c8', [2.38, 0.92], 0.13)
    b.word('astrubel', { at: [2.38, 0.92], wide: 0.23, tall: 0.09, color: '#ffffff', style: plain() })
    b.word('norrabex', { at: [3.2, 0.625], wide: 0.5, tall: 0.1, color: INK, second: '#d5232a', style: { upper: false, weight: 700 } })
    badge(b, [1.93, 0.88], 0.045)
  },
  frontWing: (b) => { FERRARI_25.frontWing!(b); b.shape(AZURE, [[3, 0.74], [4, 0.74], [4, 1.05], [3, 1.05]]) },
  frontEnd: (b) => { b.fill('#f1f1ef'); b.shape(CARBON, [[-1, 0], [-0.4, 0], [-0.4, 0.09], [-1, 0.07]]); b.word('norrabex', { at: [-0.68, 0.23], wide: 0.34, tall: 0.09, color: INK, second: '#d5232a', style: { upper: false } }) },
  rearEnd: (b) => { b.fade('#1e44bd', '#3f6ee8', [0, 0.5], [0.6, 0.9]); badge(b, [0.13, 0.735], 0.04); b.word('caldrivo', { at: [0.39, 0.735], wide: 0.38, tall: 0.085, color: '#ffffff', style: plain({ upper: false }) }); b.word('gliskane', { at: [0.33, 0.62], wide: 0.4, tall: 0.09, color: '#e8eaec', style: heavy(0.1) }) },
  plate: { nose: { along: 0.16, size: 0.11, color: '#ffffff' }, cover: { at: [3.28, 0.815], size: 0.1, color: '#ffffff' } },
}

const [OLD_RED, IVORY] = ['#ab1220', '#efeeea']
const FERRARI_MONZA: Design = {
  ...dye(FERRARI_25, { [FERRARI_RED]: OLD_RED }),
  tub: (b) => {
    dye(FERRARI_25, { [FERRARI_RED]: OLD_RED }).tub!(b)
    // Two thin white lines along the nose, and white from the cockpit back.
    for (const up of [0, 0.024]) b.line(IVORY, 0.006, [[-0.2, 0.505 + up * 0.4], [0.05, 0.575 + up], [0.4, 0.655 + up], [0.95, 0.695 + up]])
    b.shape(IVORY, [[1.05, 1.3], [1.15, 0.735], [1.4, 0.7], [2.4, 0.68], [2.4, 1.3]])
    b.line(IVORY, 0.006, [[1.2, 0.665], [1.6, 0.655], [2.3, 0.645]])
    b.word('ombrevik', { at: [1.87, 0.735], wide: 0.24, tall: 0.09, color: INK, style: plain({ upper: true, weight: 500 }) })
  },
  cover: (b) => {
    b.fill(IVORY)
    b.shape(OLD_RED, [[1.7, 0.65], [2.4, 0.64], [2.9, 0.6], [3.3, 0.52], [3.9, 0.42], [3.9, 0.2], [1.7, 0.2]])
    b.line(IVORY, 0.006, [[1.75, 0.625], [2.4, 0.615], [2.9, 0.575], [3.3, 0.495], [3.8, 0.41]])
    b.shape(CARBON, [[2.32, 0.5], [2.36, 0.585], [2.62, 0.575], [2.95, 0.52], [3.1, 0.44], [2.9, 0.36], [2.32, 0.38]])
    b.round('#1a72c8', [2.38, 0.89], 0.13)
    b.word('astrubel', { at: [2.38, 0.89], wide: 0.23, tall: 0.09, color: '#ffffff', style: plain() })
    badge(b, [1.93, 0.88], 0.045)
    // The number stands in a white box with a red rim.
    const box = (color: string, r: number) => b.shape(color, [[3.17 - r, 0.87 + r], [3.42 + r, 0.83 + r], [3.38 + r, 0.67 - r], [3.13 - r, 0.7 - r]])
    box('#c0202a', 0.014)
    box('#ffffff', 0)
    b.word('norrabex', { at: [3.12, 0.6], wide: 0.46, tall: 0.095, color: INK, second: '#d5232a', climb: -7, style: { upper: false, weight: 700 } })
  },
  pod: (b) => {
    dye(FERRARI_25, { [FERRARI_RED]: OLD_RED }).pod!(b)
    for (const up of [0, 0.022]) b.line(IVORY, 0.006, [[1.45, 0.655 + up], [1.9, 0.635 + up], [2.4, 0.55 + up], [2.9, 0.44 + up]])
  },
  frontWing: (b) => { b.fill(CARBON); b.word('caldrivo', { at: [1.5, 0.6], wide: 0.36, tall: 0.6, color: '#ffffff', style: plain() }); b.word('astrubel', { at: [3.5, 0.47], wide: 0.3, tall: 0.5, color: '#4a8fd6', style: plain() }) },
  frontEnd: (b) => { b.fill(CARBON); b.word('norrabex', { at: [-0.68, 0.23], wide: 0.34, tall: 0.09, color: '#ffffff', second: '#d5232a', style: { upper: false } }) },
  rearWing: (b) => b.fill(CARBON),
  rearEnd: (b) => { b.fill(CARBON); b.shape(OLD_RED, [[-0.1, 1.1], [-0.1, 0.52], [0.7, 0.57], [0.7, 1.1]]); badge(b, [0.13, 0.735], 0.04); b.word('caldrivo', { at: [0.39, 0.735], wide: 0.38, tall: 0.085, color: '#ffffff', style: plain({ upper: false }) }); b.word('gliskane', { at: [0.33, 0.635], wide: 0.4, tall: 0.085, color: '#ffffff', second: '#f0d23a', style: heavy(0.1, { split: 4 }) }) },
  plate: { nose: { along: 0.16, size: 0.1, color: '#ffffff' }, cover: { at: [3.275, 0.768], size: 0.08, color: INK } },
}

// ---------------------------------------------------------------- Sauber

const LIME_GREEN = '#22c81f'
const SAUBER_MIAMI: Design = {
  ...dye(SAUBER_25, { [SAUBER_GREEN]: LIME_GREEN }),
  tub: (b) => {
    b.fill(CARBON)
    above(b, LIME_GREEN, [[-1.25, 0.2], [-0.81, 0.31], [-0.38, 0.43], [-0.03, 0.52], [0.3, 0.5], [0.62, 0.45], [0.96, 0.44], [1.21, 0.49], [1.36, 0.6], [1.45, 0.72], [2.4, 0.74]], false)
    // Dark patches with ragged edges, as if the green had been poured over.
    b.shape('#3a3d42', [[-0.94, 1.3], [-0.93, 0.36], [-0.84, 0.34], [-0.74, 0.39], [-0.62, 0.4], [-0.5, 0.45], [-0.38, 0.47], [-0.3, 0.54], [-0.22, 0.55], [-0.24, 0.66], [-0.16, 1.3]])
    b.shape('#3a3d42', [[0.52, 1.3], [0.55, 0.74], [0.62, 0.66], [0.72, 0.7], [0.8, 0.6], [0.92, 0.64], [0.99, 0.72], [1.08, 0.7], [1.1, 1.3]], true)
    for (const [a, u, r] of [[-0.12, 0.62, 0.022], [0.42, 0.62, 0.03], [0.32, 0.56, 0.016], [1.16, 0.58, 0.026], [-0.96, 0.4, 0.018], [1.0, 0.52, 0.018]]) b.round('#3a3d42', [a, u], r)
    for (const [a, u, l] of [[0.2, 0.52, 0.07], [0.5, 0.48, 0.09], [0.86, 0.45, 0.06], [-0.2, 0.48, 0.06]]) b.stripe(LIME_GREEN, 0.03, 0.012, [[a, u], [a + 0.01, u - l * 0.5], [a + 0.015, u - l]])
    b.word('hobbenscale', { at: [0.77, 0.535], wide: 0.3, tall: 0.09, color: INK, style: heavy() })
    small(b, 'fennimarsh', [-0.6, 0.4], 0.22, INK, { climb: 14 })
  },
  cover: (b) => {
    b.fill(CARBON)
    velmBlock(b, [2.6, 0.875], 0.42, 0.145)
    for (let i = 0; i < 6; i++) b.stripe('#4b4f55', 0.006, 0.024, [[2.5 + i * 0.075, 0.72], [2.48 + i * 0.075, 0.64], [2.55 + i * 0.075, 0.55]])
    small(b, 'ombrevik', [1.98, 0.7], 0.34, '#e4e6ea', { style: { symbol: undefined, upper: false } })
    b.shape('#e2b32c', [[3.1, 0.53], [3.18, 0.59], [3.26, 0.53], [3.18, 0.47]])
  },
  pod: (b) => {
    b.fill(CARBON)
    velmBlock(b, [2.2, 0.47], 0.6, 0.21)
    for (const [i, name] of (['cindreva', 'equivane', 'fennimarsh', 'umbrelis'] as const).entries()) small(b, name, [2.3 + i * 0.18, 0.22], 0.14, '#e4e6ea')
  },
  frontWing: (b) => { b.fill(CARBON); b.shape(LIME_GREEN, [[2.55, 0.1], [4, 0.1], [4, 0.98], [2.75, 0.98]]); b.shape('#3a3d42', [[2.4, 0.3], [2.9, 0.42], [3.2, 0.62], [2.8, 0.7], [2.4, 0.6]], true); b.word('hobbenscale', { at: [1.5, 0.6], wide: 0.42, tall: 0.8, color: '#ffffff', style: heavy() }) },
}

/** Square pixels along a border, thinning out behind it. */
const pixels = (b: Brush, color: string, from: Point, to: Point, size: number, share: number) => {
  const dice = (i: number, k: number) => Math.abs(Math.sin(i * 91.7 + k * 37.3 + 4.1) * 43758.5453) % 1
  b.tile(from, to, [size, size], ([a, u], i, k) => { if (dice(i, k) < share * (1 - (0.75 * (a - from[0])) / (to[0] - from[0] || 1))) b.shape(color, [[a, u], [a + size, u], [a + size, u + size], [a, u + size]]) })
}
const SAUBER_SPAIN: Design = {
  ...SAUBER_25,
  tub: (b) => {
    b.fill(CARBON)
    // Green on top of the nose only, which breaks up into squares behind the number.
    above(b, SAUBER_GREEN, [[-1.25, 0.2], [-0.9, 0.36], [-0.5, 0.49], [-0.1, 0.59], [0.2, 0.645], [0.26, 0.66], [0.27, 1.3]], false)
    pixels(b, SAUBER_GREEN, [-0.45, 0.44], [0.6, 0.62], 0.026, 0.34)
    pixels(b, SAUBER_GREEN, [0.27, 0.62], [1.1, 0.95], 0.05, 0.95)
    pixels(b, SAUBER_GREEN, [0.55, 0.47], [1.7, 0.64], 0.04, 0.55)
    b.shape(CARBON, [[0.6, 0.62], [0.6, 0.53], [0.96, 0.53], [0.96, 0.62]])
    b.word('hobbenscale', { at: [0.78, 0.575], wide: 0.32, tall: 0.09, color: '#ffffff', style: heavy() })
    small(b, 'fennimarsh', [-0.55, 0.55], 0.22, INK, { climb: 14 })
  },
  cover: (b) => {
    b.fill(CARBON)
    pixels(b, SAUBER_GREEN, [1.8, 0.62], [2.6, 0.78], 0.04, 0.34)
    b.word('ruskelby', { at: [2.62, 0.87], wide: 0.4, tall: 0.15, color: '#f4f5f6', style: heavy(0.1, { name: 'RUSK' }) })
    small(b, 'ombrevik', [2.02, 0.7], 0.3, '#e4e6ea', { style: { symbol: undefined, upper: false } })
  },
  pod: (b) => {
    b.fill(CARBON)
    b.word('ruskelby', { at: [2.12, 0.47], wide: 0.56, tall: 0.21, color: '#f4f5f6', style: heavy(0.1, { name: 'RUSK' }) })
    for (const [i, name] of (['cindreva', 'equivane', 'fennimarsh', 'umbrelis'] as const).entries()) small(b, name, [2.3 + i * 0.18, 0.22], 0.14, '#e4e6ea')
  },
  frontWing: (b) => { b.fill(CARBON); b.tile([2.5, 0.12], [3.99, 0.9], [0.5, 0.075], ([a, u], i, k) => { if ((i + k) % 2) b.shape(SAUBER_GREEN, [[a, u], [a + 0.5, u], [a + 0.5, u + 0.075], [a, u + 0.075]]) }); b.word('hobbenscale', { at: [1.5, 0.6], wide: 0.42, tall: 0.8, color: '#ffffff', style: heavy() }) },
  frontEnd: (b) => { b.fill(CARBON); pixels(b, SAUBER_GREEN, [-0.93, 0.06], [-0.5, 0.18], 0.045, 0.8); b.word('ruskelby', { at: [-0.66, 0.28], wide: 0.3, tall: 0.12, color: '#f4f5f6', style: heavy(0.1, { name: 'RUSK' }) }) },
  rearEnd: (b) => { b.fill(CARBON); pixels(b, SAUBER_GREEN, [0.02, 0.36], [0.6, 0.5], 0.05, 0.7); small(b, 'larkspindle', [0.33, 0.735], 0.42, '#d5d8db'); small(b, 'pondrake', [0.36, 0.62], 0.3, '#a9adb1') },
}

// ---------------------------------------------------------------- McLaren

const [STEEL, BURNT] = ['#c3c8cc', '#f2691f']
const zeph = (b: Brush, color: string) => b.word('zephrane', { at: [2.62, 0.805], wide: 0.78, tall: 0.18, color, second: '#5b8def', style: { weight: 700, lean: 0, stretch: 100 } })
const MCLAREN_CHROME: Design = {
  ...dye(MCLAREN_25, { [PAPAYA]: BURNT, [TEAL_25]: STEEL }),
  cover: (b) => {
    b.fade('#8f959a', '#d9dde0', [2.4, 0.6], [2.4, 0.95])
    b.shape(BURNT, [[1.86, 0.9], [2.3, 0.935], [2.75, 0.94], [3.0, 1.0], [3.0, 1.3], [1.86, 1.3]])
    // A dark band with the cooling slots runs along under the big name.
    b.shape(CARBON, [[1.7, 0.72], [2.2, 0.715], [3.05, 0.69], [3.05, 0.55], [2.5, 0.49], [2.2, 0.5], [1.7, 0.4]])
    b.shape(CARBON, [[3.2, 0.2], [3.35, 0.52], [3.9, 0.6], [4.2, 0.6], [4.2, 0.2]])
    b.word('larkspindle', { at: [2.1, 0.975], wide: 0.34, tall: 0.09, color: INK, style: heavy(0, { upper: false }) })
    zeph(b, '#2a2c2f')
    b.word('micorva', { at: [2.88, 0.625], wide: 0.25, tall: 0.09, color: '#ffffff', style: { symbol: undefined, upper: true } })
    small(b, 'equivane', [2.08, 0.63], 0.18, '#ffffff')
  },
  pod: (b) => {
    b.fill(CARBON)
    b.shape(BURNT, [[1.2, 0.8], [1.24, 0.45], [1.5, 0.36], [1.8, 0.31], [2.15, 0.36], [2.5, 0.47], [2.2, 0.545], [1.8, 0.62], [1.5, 0.67]])
    b.fade('#e3e6e8', '#83898e', [2.6, 0.55], [2.8, 0.25], [[1.95, 0.6], [2.2, 0.57], [2.52, 0.475], [2.2, 0.35], [1.9, 0.29], [2.4, 0.25], [3.0, 0.3], [3.3, 0.42], [2.9, 0.5], [2.4, 0.6]])
    b.word('gliskane', { at: [1.82, 0.47], wide: 0.6, tall: 0.18, color: INK, style: heavy(0, { stretch: 125, split: undefined }) })
    small(b, 'ruskelby', [1.5, 0.215], 0.2, '#f0c22c', { style: heavy() })
    for (const [name, a] of [['equivane', 2.72], ['solmarrow', 2.94]] as const) small(b, name, [a, 0.16], 0.16, '#e4e6ea', { style: plain() })
  },
  frontWing: (b) => { b.fade('#e3e6e8', '#8f959a', [2, 0.2], [2.6, 0.9]); b.shape(CARBON, [[0, -0.1], [1, -0.1], [1, 1.1], [0, 1.1]]); b.word('larkspindle', { at: [2.5, 0.5], wide: 0.42, tall: 0.62, color: INK, style: plain({ lean: 0.2 }) }) },
  frontEnd: (b) => { b.fade('#dfe2e4', '#9ba0a4', [-0.9, 0.4], [-0.5, 0.1]); b.shape(BURNT, [[-1, 0.36], [-0.4, 0.38], [-0.4, 0.5], [-1, 0.5]]); b.round('#4f86e0', [-0.64, 0.24], 0.04) },
}
const MCLAREN_AUSTIN: Design = {
  ...dye(MCLAREN_25, { [TEAL_25]: '#b9d7ea' }),
  cover: (b) => {
    // White that turns to pale blue and rose with the light.
    b.fade('#eef3f7', '#b4d6ec', [2.1, 1.0], [2.7, 0.5])
    b.fade('#b4d6ec', '#f3d3cf', [2.7, 0.7], [3.4, 0.7], [[2.7, 1.3], [2.7, 0.2], [4.2, 0.2], [4.2, 1.3]])
    b.shape(PAPAYA, [[1.86, 0.95], [2.34, 0.97], [2.6, 1.02], [2.6, 1.3], [1.86, 1.3]])
    b.shape(PAPAYA, [[3.05, 0.2], [3.12, 0.55], [3.42, 0.72], [3.9, 0.8], [4.2, 0.8], [4.2, 0.2]])
    b.shape(CARBON, [[1.7, 0.72], [2.1, 0.7], [2.36, 0.58], [2.5, 0.3], [1.7, 0.3]])
    b.word('zephrane', { at: [2.55, 0.845], wide: 0.78, tall: 0.17, color: '#2a2c2f', second: '#5b8def', style: { weight: 600, lean: 0, stretch: 100 } })
    b.word('micorva', { at: [2.25, 0.645], wide: 0.24, tall: 0.07, color: INK, style: { symbol: undefined, upper: true } })
    b.word('larkspindle', { at: [2.1, 1.0], wide: 0.3, tall: 0.07, color: INK, style: heavy(0, { upper: false }) })
  },
  pod: (b) => {
    b.fill(CARBON)
    b.shape(PAPAYA, [[1.2, 0.9], [1.24, 0.46], [1.52, 0.44], [1.68, 0.655], [1.5, 0.72]])
    b.word('gliskane', { at: [1.98, 0.455], wide: 0.58, tall: 0.18, color: '#ffffff', style: heavy(0, { stretch: 125, split: undefined }) })
    b.shape('#cfe2ef', [[1.8, 0.67], [2.2, 0.6], [2.6, 0.42], [2.9, 0.27], [3.4, 0.3], [3.7, 0.5], [3.7, 1.2], [1.9, 1.2]])
    b.shape(PAPAYA, [[2.18, 0.6], [2.42, 0.555], [2.6, 0.42], [2.78, 0.27], [2.95, 0.32], [2.75, 0.5], [2.5, 0.605]])
    b.word('micorva', { at: [2.3, 0.3], wide: 0.24, tall: 0.09, color: '#ffffff' })
  },
}

// ---------------------------------------------------------------- Mercedes, Aston Martin

const MERCEDES_SILVERSTONE: Design = { ...MERCEDES_25, cover: dye(MERCEDES_25, { '#a9b1b5': '#ff8a24' }).cover }

const NEON = '#d3ee28'
/** Rows of small signs like a sum on a blackboard. */
const sums = (b: Brush, color: string, [a, u]: Point, rows: number, wide: number, size = 0.022) => {
  for (let row = 0; row < rows; row++) for (let x = 0, i = row * 5; x < wide - row * 0.05; i++) {
    const [px, py] = [a + x + row * 0.03, u - row * size * 1.9]
    const w = size * [0.8, 0.5, 1.1, 0.7, 0.4][i % 5]
    if (i % 5 === 0) for (const k of [-0.18, 0.18]) b.line(color, 0.0045, [[px, py + k * size], [px + w, py + k * size]], false)
    else if (i % 5 === 1) b.line(color, 0.0045, [[px + w, py + size * 0.7], [px, py + size * 0.3], [px, py - size * 0.4], [px + w, py - size * 0.7]])
    else if (i % 5 === 2) { b.line(color, 0.0045, [[px, py], [px + w, py]], false); b.line(color, 0.0045, [[px + w * 0.3, py + size * 0.6], [px + w * 0.7, py + size * 0.35]], false); b.line(color, 0.0045, [[px + w * 0.2, py - size * 0.6], [px + w * 0.8, py - size * 0.35]], false) }
    else if (i % 5 === 3) b.line(color, 0.0045, [[px, py + size * 0.4], [px + w, py - size * 0.5]], false)
    else b.line(color, 0.0045, [[px, py + size * 0.5], [px + w, py + size * 0.5], [px + w * 0.4, py - size * 0.6]], false)
    x += w + size * 0.45
  }
}
/** The team's biggest name turns neon yellow. */
const lit = (draw?: (b: Brush) => void) => (b: Brush) => draw?.({ ...b, word: (name, how) => b.word(name, name === 'mossvane' ? { ...how, color: NEON } : how) })
const ASTON_AUSTIN = over({ ...ASTON_25, cover: lit(ASTON_25.cover), pod: lit(ASTON_25.pod), frontWing: lit(ASTON_25.frontWing), rearWing: (b) => b.fill(CARBON) }, {
  tub: (b) => sums(b, '#d8f0ea', [-0.2, 0.42], 1, 0.5),
  cover: (b) => {
    // Small dark cells over the lower part of the green.
    for (let i = 0; i < 90; i++) { const [a, u] = [2.55 + (i % 15) * 0.075, 0.5 + Math.floor(i / 15) * 0.034]; if ((i * 7) % 5 < 3 && u < 0.52 + (a - 2.5) * 0.16) b.shape('#0a5c57', [[a, u], [a + 0.03, u + 0.012], [a + 0.045, u + 0.004], [a + 0.015, u - 0.01]]) }
  },
  pod: (b) => sums(b, '#c9d6d3', [2.32, 0.42], 4, 0.42),
  frontWing: (b) => b.shape(NEON, [[3.86, 0.1], [4, 0.1], [4, 1], [3.86, 1]]),
  frontEnd: (b) => sums(b, '#e8efec', [-0.86, 0.36], 2, 0.36, 0.02),
})

// ---------------------------------------------------------------- Williams

/** The big names of the season in one colour, for the cars that keep only those. */
const wordsWilliams = (b: Brush, color: string, onPod = color, disc = true) => {
  if (b.part === 'cover') {
    b.shape(color, [[2.57, 0.86], [2.68, 0.95], [2.79, 0.86], [2.68, 0.77]])
    b.word('tormelund', { at: [2.69, 0.685], wide: 0.94, tall: 0.165, color, style: { symbol: undefined, weight: 800, space: 0, stretch: 100 } })
    if (disc) { b.round('#ffffff', [3.03, 0.485], 0.085); b.round('#f0862a', [3.03, 0.485], 0.076) }
  } else {
    b.word('norrabex', { at: [1.76, 0.565], wide: 0.6, tall: 0.115, color, second: color, style: { weight: 800 } })
    b.word('umbrelis', { at: [2.36, 0.4], wide: 0.6, tall: 0.15, color: onPod, style: heavy(0.15, { space: 0, stretch: 118 }) })
  }
}
/** The copper intake with a black patch behind it. */
const copper = (b: Brush) => {
  b.shape(CARBON, [[1.7, 1.3], [1.7, 0.76], [2.1, 0.77], [2.28, 0.83], [2.42, 0.93], [2.52, 1.04], [2.56, 1.3]])
  b.shape('#a8542a', [[1.7, 1.3], [1.7, 0.83], [2.05, 0.85], [2.07, 1.3]])
  for (let i = 0; i < 10; i++) b.line('#5a2510', 0.006, [[1.86 + i * 0.02, 0.83], [1.86 + i * 0.02, 1.25]], false)
  b.word('copperwhit', { at: [2.25, 0.945], wide: 0.28, tall: 0.08, color: '#ffffff', style: heavy() })
}
const LOW_WILLIAMS: Point[] = [[1.2, 0], [1.2, 0.5], [1.4, 0.55], [1.51, 0.48], [1.83, 0.35], [2.2, 0.29], [2.5, 0.255], [3.23, 0.27], [3.7, 0.3], [3.7, 0]]
const EDGE_WILLIAMS: Point[] = [[-1.3, 0], [-1.3, 0.16], [-0.8, 0.29], [-0.1, 0.45], [0.55, 0.42], [1.28, 0.39], [1.5, 0.36], [2.4, 0.3], [2.4, 0]]

const FLAG_RED = '#c8142c'
const WILLIAMS_SILVERSTONE = over(WILLIAMS_25, {
  // White and red bands of the flag run down the front of the nose.
  tub: (b) => {
    b.shape('#ffffff', [[-1.3, 1.2], [-1.3, 0.22], [-0.9, 0.37], [-0.55, 0.49], [-0.3, 0.6], [-0.26, 1.2]])
    b.shape(DEEP_BLUE, [[-0.98, 0.35], [-0.7, 0.45], [-0.72, 0.52], [-0.86, 0.47]])
    b.shape(DEEP_BLUE, [[-0.62, 0.48], [-0.42, 0.56], [-0.44, 0.62], [-0.58, 0.57]])
    b.shape(FLAG_RED, [[-1.3, 1.2], [-1.3, 0.34], [-0.9, 0.49], [-0.55, 0.58], [-0.3, 0.665], [-0.28, 1.2]])
    b.shape(FLAG_RED, [[-0.72, 0.38], [-0.66, 0.4], [-0.62, 0.7], [-0.68, 0.7]])
  },
})

const NIGHT_NAVY = '#262a86'
const WILLIAMS_2002: Design = {
  ...WILLIAMS_25,
  body: (b) => b.fill(NIGHT_NAVY),
  tub: (b) => {
    b.fill(CARBON)
    above(b, '#f1f2f5', [[-1.25, 0.18], [-0.8, 0.31], [-0.1, 0.47], [0.3, 0.52], [0.7, 0.6], [1.05, 0.68], [2.4, 0.7]], false)
    b.shape(NIGHT_NAVY, [[0.62, 0.42], [0.72, 0.6], [1.05, 0.68], [1.3, 0.72], [2.4, 0.76], [2.4, 0.3], [1.5, 0.36], [1.28, 0.39]])
    b.word('copperwhit', { at: [0.88, 0.5], wide: 0.36, tall: 0.1, color: '#dfe2ec', style: { upper: false, space: 0, weight: 600 } })
    b.round('#f08a24', [-0.13, 0.6], 0.045)
    b.word('quillmoor', { at: [1.72, 0.665], wide: 0.34, tall: 0.095, color: '#ffffff', style: { weight: 700 } })
    small(b, 'solmarrow', [-0.66, 0.42], 0.24, INK, { climb: 14 })
  },
  cover: (b) => {
    b.fill(NIGHT_NAVY)
    // Two white bands sweep up to the spine, and the tail is white.
    b.shape('#f1f2f5', [[2.55, 0.6], [2.78, 0.62], [2.98, 0.8], [3.08, 1.3], [2.86, 1.3], [2.78, 0.86]], false)
    b.shape('#f1f2f5', [[2.88, 0.62], [3.02, 0.63], [3.16, 0.8], [3.24, 1.3], [3.14, 1.3], [3.06, 0.82]], false)
    b.shape('#f1f2f5', [[2.9, 0.2], [3.05, 0.46], [3.5, 0.62], [4.2, 0.7], [4.2, 0.2]])
    copper(b)
    b.word('norrabex', { at: [2.2, 0.66], wide: 0.42, tall: 0.09, color: '#ffffff', second: '#ffffff' })
  },
  pod: (b) => {
    b.fade(NIGHT_NAVY, '#3436a2', [1.4, 0], [2.8, 0])
    b.shape('#f1f2f5', [[2.9, 0.2], [3.02, 0.46], [3.3, 0.6], [3.7, 0.7], [3.7, 0.2]])
    b.shape(CARBON, LOW_WILLIAMS)
    wordsWilliams(b, '#ffffff')
  },
  frontEnd: (b) => { b.fill(NIGHT_NAVY); small(b, 'solmarrow', [-0.66, 0.285], 0.26, '#ffffff', { style: heavy(0, { upper: false }) }); small(b, 'copperwhit', [-0.68, 0.17], 0.34, '#ffffff', { style: plain({ upper: true, serif: false }) }) },
  frontWing: (b) => { WILLIAMS_25.frontWing!(b); b.shape(NIGHT_NAVY, [[0, 0], [1, 0], [1, 1.05], [0, 1.05]]); b.word('norrabex', { at: [0.5, 0.55], wide: 0.5, tall: 0.6, color: '#ffffff', second: '#ffffff' }) },
  rearWing: (b) => b.fill(NIGHT_NAVY),
  rearEnd: (b) => { b.fill('#f1f2f5'); b.word('umbrelis', { at: [0.32, 0.735], wide: 0.42, tall: 0.1, color: NIGHT_NAVY, style: heavy(0.15, { space: 0 }) }); small(b, 'larkspindle', [0.36, 0.64], 0.26, NIGHT_NAVY) },
  plate: { nose: { along: 0.1, size: 0.1, color: NIGHT_NAVY }, cover: { at: [3.4, 0.79], size: 0.075, color: '#ffffff' } },
}

const [POWDER, TANGERINE, ROYAL] = ['#bfe0ee', '#f5721f', '#3230c4']
const WILLIAMS_POWDER: Design = {
  ...WILLIAMS_25,
  body: (b) => b.fill(POWDER),
  tub: (b) => {
    b.fill(POWDER)
    b.shape(CARBON, EDGE_WILLIAMS)
    // Orange over the top of the nose with a thin dark line at its edge.
    const line: Point[] = [[-1.3, 0.24], [-0.9, 0.41], [-0.5, 0.54], [-0.1, 0.635], [0.4, 0.67], [0.95, 0.71], [1.2, 0.72]]
    b.line(DEEP_BLUE, 0.022, line, false)
    b.shape(TANGERINE, [...line, [1.25, 1.3], [-1.3, 1.3]])
    b.word('copperwhit', { at: [0.7, 0.545], wide: 0.4, tall: 0.11, color: DEEP_BLUE, style: { upper: false, space: 0, weight: 600 } })
    b.word('quillmoor', { at: [1.72, 0.665], wide: 0.34, tall: 0.095, color: INK, style: { weight: 700 } })
    small(b, 'solmarrow', [-0.4, 0.47], 0.22, INK, { climb: 14 })
  },
  cover: (b) => {
    b.fill(POWDER)
    // Rows of faint words over the blue.
    for (let row = 0; row < 6; row++) for (let i = 0; i < 7; i++) small(b, (['umbrelis', 'larkspindle', 'solmarrow', 'cindreva', 'equivane'] as BrandId[])[(row * 2 + i) % 5], [2.2 + i * 0.28 + (row % 2) * 0.1, 0.44 + row * 0.066], 0.24, '#8fc0d9', { tall: 0.055, style: plain({ upper: true }) })
    b.shape(DEEP_BLUE, [[2.1, 0.79], [2.4, 0.9], [2.8, 0.94], [3.3, 0.79], [3.8, 0.66], [4.2, 0.6], [4.2, 1.3], [2.1, 1.3]])
    b.shape(TANGERINE, [[2.1, 0.81], [2.4, 0.92], [2.8, 0.965], [3.3, 0.81], [3.8, 0.68], [4.2, 0.62], [4.2, 1.3], [2.1, 1.3]])
    copper(b)
    wordsWilliams(b, INK, INK, false)
  },
  pod: (b) => {
    b.fill(POWDER)
    b.shape(ROYAL, [[1.75, 0.36], [2.0, 0.45], [2.35, 0.5], [2.7, 0.46], [3.0, 0.42], [3.4, 0.36], [3.4, 0.2], [2.0, 0.2]])
    b.shape(CARBON, LOW_WILLIAMS)
    b.stripe(ROYAL, 0.03, 0.02, [[1.36, 0.62], [1.5, 0.52], [1.8, 0.4], [2.1, 0.36]])
    wordsWilliams(b, INK, '#ffffff')
  },
  frontWing: (b) => { WILLIAMS_25.frontWing!(b); b.shape(CARBON, [[0, -0.1], [0.3, -0.1], [0.3, 1.1], [0, 1.1]]); b.shape(TANGERINE, [[0.02, 0], [0.14, 0], [0.14, 1.05], [0.02, 1.05]]) },
  frontEnd: (b) => { WILLIAMS_25.frontEnd!(b); b.line(TANGERINE, 0.014, [[-0.94, 0.06], [-0.76, 0.38], [-0.44, 0.4]], false) },
  rearEnd: (b) => { b.fade('#3d3adb', '#2523a0', [0.1, 0.9], [0.5, 0.4]); b.word('umbrelis', { at: [0.32, 0.735], wide: 0.42, tall: 0.1, color: '#ffffff', style: heavy(0.15, { space: 0 }) }); small(b, 'larkspindle', [0.36, 0.6], 0.3, '#ffffff', { style: { upper: false } }) },
  plate: { nose: { along: 0.1, size: 0.1, color: '#ffffff' }, cover: { at: [3.42, 0.7], size: 0.075, color: TANGERINE } },
}

const COAL = '#121318'
/** Thin lines side by side in the colours of a rainbow. */
const beam = (b: Brush, points: Point[], colors = ['#3fc6e8', '#6d5cf0', '#c24be0', '#f2a53a', '#6fd06a'], gap = 0.011) => { for (const [i, color] of colors.entries()) b.stripe(color, 0.009, 0.006, points.map(([a, u]) => [a, u - i * gap])) }
const WILLIAMS_NIGHT: Design = {
  ...WILLIAMS_25,
  body: (b) => b.fill(COAL),
  tub: (b) => {
    b.fill(COAL)
    b.shape(CARBON, EDGE_WILLIAMS)
    beam(b, [[-1.05, 0.4], [-0.7, 0.52], [-0.3, 0.63], [0.1, 0.69], [0.5, 0.71]], ['#c24be0', '#f2a53a', '#e8d84a'])
    beam(b, [[0.6, 0.66], [1.0, 0.62], [1.5, 0.6], [2.2, 0.6]], ['#3fc6e8', '#6fd06a'])
    b.word('copperwhit', { at: [0.7, 0.52], wide: 0.4, tall: 0.11, color: '#e8eaef', style: { upper: false, space: 0, weight: 600 } })
    b.round('#f08a24', [-0.13, 0.57], 0.045)
    b.word('quillmoor', { at: [1.72, 0.675], wide: 0.34, tall: 0.095, color: '#e8eaef', style: { weight: 700 } })
    small(b, 'solmarrow', [-0.66, 0.42], 0.24, '#e8eaef', { climb: 14 })
  },
  cover: (b) => {
    b.fill(COAL)
    beam(b, [[1.8, 0.61], [2.3, 0.6], [2.8, 0.56], [3.4, 0.47]])
    beam(b, [[3.0, 0.86], [3.3, 0.79], [3.8, 0.65]], ['#3fc6e8', '#6fd06a'])
    copper(b)
    wordsWilliams(b, '#f1f2f5')
  },
  pod: (b) => {
    b.fill(COAL)
    beam(b, [[1.4, 0.7], [1.9, 0.67], [2.4, 0.56], [2.9, 0.42]], ['#3fc6e8', '#6d5cf0', '#6fd06a'])
    b.fade('#2c22c0', '#4a3ae8', [2.0, 0.3], [2.8, 0.45], [[1.95, 0.32], [2.15, 0.47], [2.6, 0.49], [2.95, 0.4], [3.4, 0.34], [3.4, 0.2], [2.2, 0.2]])
    b.shape(CARBON, LOW_WILLIAMS)
    wordsWilliams(b, '#ffffff')
  },
  frontEnd: (b) => { WILLIAMS_25.frontEnd!(b); b.line('#4f7be8', 0.012, [[-0.94, 0.06], [-0.76, 0.38], [-0.44, 0.4]], false) },
  rearWing: (b) => { b.fill(CARBON); b.fade('#2a5fd0', '#5aa0ee', [0.3, 0], [0.3, 0.5], [[0.26, -0.1], [0.6, -0.1], [0.6, 0.6], [0.26, 0.6]]) },
  rearEnd: (b) => { b.fade('#3b2fd8', '#241c9a', [0.1, 0.9], [0.5, 0.4]); b.word('umbrelis', { at: [0.32, 0.735], wide: 0.42, tall: 0.1, color: '#ffffff', style: heavy(0.15, { space: 0 }) }); small(b, 'larkspindle', [0.36, 0.6], 0.3, '#ffffff', { style: { upper: false } }) },
}

// ---------------------------------------------------------------- Alpine

const YELLOW = '#ffe11a'
const ALPINE_YELLOW = over(ALPINE_25, {
  cover: (b) => {
    b.shape(YELLOW, [[2.62, 0.2], [2.78, 0.5], [2.95, 0.72], [3.2, 1.3], [4.2, 1.3], [4.2, 0.2]])
    b.stripe('#ffffff', 0.03, 0.012, [[3.13, 1.2], [2.9, 0.72], [2.74, 0.5], [2.6, 0.34]])
    b.word('hobbenscale', { at: [3.24, 0.62], wide: 0.4, tall: 0.12, color: '#23366e', style: plain({ upper: false, weight: 700 }) })
  },
  rearWing: (b) => b.fill(YELLOW),
  rearEnd: (b) => { b.fill(YELLOW); small(b, 'hobbenscale', [0.33, 0.72], 0.42, '#23366e', { tall: 0.11 }); b.shape(CARBON, [[-0.1, 0.2], [-0.1, 0.48], [0.7, 0.54], [0.7, 0.2]]) },
})
const ALPINE_PINKER = over(ALPINE_25, {
  tub: (b) => b.shape(PINK, [[0.98, 0.2], [1.12, 0.62], [1.34, 0.72], [2.4, 0.66], [2.4, 0.2]]),
  cover: (b) => {
    b.shape(PINK, [[1.7, 0.2], [1.7, 0.64], [2.2, 0.66], [2.6, 0.68], [2.95, 0.64], [3.3, 0.55], [3.9, 0.45], [3.9, 0.2]])
    tailBlock(b, [2.88, 0.39], 0.4, 0.38, 0.17, PINK, '#f4f4f6')
    for (let i = 0; i < 7; i++) b.stripe('#b45a8c', 0.006, 0.014, [[2.42 + i * 0.075, 0.64], [2.47 + i * 0.075, 0.53]])
  },
  pod: (b) => {
    b.fill(CARBON)
    b.shape(PINK, [[1.2, 1.2], [1.2, 0.44], [1.5, 0.37], [1.85, 0.31], [2.4, 0.26], [3.0, 0.27], [3.7, 0.36], [3.7, 1.2]])
    b.word('pellune', { at: [2.1, 0.485], wide: 0.86, tall: 0.26, color: '#1d3bb0', climb: 3, style: { name: 'PLV', symbol: undefined, line: false, fill: true, weight: 900, lean: 0.12, stretch: 125, upper: true } })
  },
})

export const ONE_OFFS_25: Record<string, Record<string, Design>> = {
  '2025-japanese': { 'Red Bull Racing': RED_BULL_SUZUKA, 'Haas F1 Team': HAAS_SUZUKA },
  '2025-miami': { 'Racing Bulls': RB_MIAMI, Ferrari: FERRARI_MIAMI, 'Kick Sauber': SAUBER_MIAMI },
  '2025-spanish': { 'Kick Sauber': SAUBER_SPAIN },
  '2025-canadian': { 'Haas F1 Team': HAAS_200 },
  '2025-british': { McLaren: MCLAREN_CHROME, 'Racing Bulls': RB_SILVERSTONE, Mercedes: MERCEDES_SILVERSTONE, Williams: WILLIAMS_SILVERSTONE },
  '2025-italian': { Ferrari: FERRARI_MONZA },
  '2025-united-states': { McLaren: MCLAREN_AUSTIN, 'Haas F1 Team': HAAS_AUSTIN, 'Racing Bulls': RB_AUSTIN, 'Aston Martin': ASTON_AUSTIN, Williams: WILLIAMS_2002, Alpine: ALPINE_YELLOW },
  '2025-mexico-city': { Alpine: ALPINE_YELLOW },
  '2025-sao-paulo': { Alpine: ALPINE_YELLOW, Williams: WILLIAMS_POWDER },
  '2025-las-vegas': { Williams: WILLIAMS_NIGHT, 'Racing Bulls': RB_VEGAS, Alpine: ALPINE_PINKER },
  '2025-qatar': { Alpine: ALPINE_PINKER },
  '2025-abu-dhabi': { Alpine: ALPINE_PINKER },
}
