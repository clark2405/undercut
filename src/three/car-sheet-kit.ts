import type { Brand, BrandId } from './car-brands'
import type { Brush, Design, Lettering, Point } from './car-livery'

/** What the drawings of several cars have in common. */

export const [WHITE, SILVER, TURQUOISE, PINK] = ['#eeeff2', '#a9b0b5', '#1fbcb4', '#ee86bc']
export const [PAPAYA, NAVY] = ['#fb891c', '#141d4c']

export const [BULL_YELLOW, BULL_RED] = ['#f6b51e', '#dc2a24']

/** Letters without the symbol beside them, heavy and leaning as many of the biggest names do. */
export const plain = (more: Partial<Brand> = {}): Partial<Brand> => ({ symbol: undefined, line: false, split: undefined, ...more })
export const heavy = (lean = 0, more: Partial<Brand> = {}) => plain({ weight: 900, lean, upper: true, ...more })

/** A name in a row of small ones. */
export const small = (b: Brush, name: BrandId, at: Point, wide: number, color: string, more: Partial<Lettering> = {}) =>
  b.word(name, { at, wide, tall: Math.min(0.09, wide * 0.26), color, ...more })

/** Everything on the nose and cockpit above a line that runs from the tip to `end`. The line dips and rises with the points. */
export const above = (b: Brush, color: string, points: Point[], smooth = true) => {
  if (smooth) {
    // The far corners stay outside the part, so that only the line itself is curved.
    const [first, last] = [points[0], points[points.length - 1]]
    b.shape(color, [[first[0] - 0.5, first[1] - 0.05], ...points, [last[0], 1.4], [first[0] - 0.5, 1.4]], false)
    b.line(color, 0.004, points)
  } else b.shape(color, [[points[0][0], 1.4], ...points, [points[points.length - 1][0], 1.4]])
}

/** The blades of the front wing from this one on, counted from 0. */
export const flaps = (b: Brush, color: string, from = 1, inner = 0, outer = 1.05) => b.shape(color, [[from, inner], [4, inner], [4, outer], [from, outer]])

/** The big short name on the green and black car, in plain upright capitals. */
export const velmBlock = (b: Brush, at: Point, wide: number, tall: number, more: Partial<Lettering> = {}) =>
  b.word('velmoora', { at, wide, tall, color: '#ffffff', ...more, style: { name: 'VELM', symbol: undefined, line: false, fill: true, weight: 800, stretch: 108, lean: 0, serif: false, upper: true, ...more.style } })

/** For a car without a number on its engine cover. */
export const NOWHERE = { at: [9, 0] as Point, size: 0.05 }

/** A small four-pointed spark. */
export const SPARKLE = (b: Brush, color: string, [a, u]: Point, r: number) =>
  b.shape(color, Array.from({ length: 8 }, (_, i): Point => [a + Math.sin((i * Math.PI) / 4) * (i % 2 ? r * 0.24 : r), u + Math.cos((i * Math.PI) / 4) * (i % 2 ? r * 0.24 : r)]))

/** A yellow disc with a white rim and three red strokes. Kept round, so that it is nobody's crest. */
export const badge = (b: Brush, at: Point, r: number, yellow = '#f8cf1c') => {
  b.round('#ffffff', at, r * 0.95)
  b.round(yellow, at, r * 0.87)
  for (const [x, tall] of [[-0.34, 0.36], [0, 0.55], [0.34, 0.36]]) b.line('#d5232a', r * 0.14, [[at[0] + (x - 0.08) * r, at[1] - r * tall], [at[0] + (x + 0.08) * r, at[1] + r * tall]], false)
}

/** An invented sign: a square on its corner with a ring in it. */
export const gem = (b: Brush, color: string, [a, u]: Point, r: number, ink = '#ffffff') => {
  b.shape(color, [[a - r, u], [a, u + r], [a + r, u], [a, u - r]])
  b.round(ink, [a, u], r * 0.42)
  b.round(color, [a, u], r * 0.24)
}

/** A block near the tail that leans back by `rake`, with slanted bars across it. */
export const tailBlock = (b: Brush, [a, u]: Point, wide: number, tall: number, rake: number, field: string, bars: string) => {
  const at = (x: number, y: number): Point => [a + x * wide + y * rake, u + y * tall]
  b.shape(field, [at(0, 0), at(1, 0), at(1, 0.72), at(0.74, 1), at(0.1, 1)])
  for (const [x, w] of [[0.06, 0.24], [0.42, 0.18], [0.7, 0.1]]) b.shape(bars, [at(x, 0.08), at(x + w, 0.08), at(x + w + 0.12, 0.8), at(x + 0.12 + w * 0.3, 0.8)])
}

/** A red flame blown backwards, edged in white: broad at `from`, in ragged tongues at `to`. */
export const flame = (b: Brush, [a, u]: Point, long: number, tall: number, drop = 0, edge?: string) => {
  const p = (x: number, y: number): Point => [a + x * long, u + y * tall - x * drop]
  const body: Point[] = [p(0, 0.3), p(0.1, 0.8), p(0.24, 1), p(0.5, 0.92), p(0.74, 0.7), p(1, 0.3), p(0.8, 0.34), p(0.93, 0.02), p(0.7, 0.24), p(0.62, -0.02), p(0.5, 0.26), p(0.4, -0.12), p(0.3, 0.24), p(0.16, 0.08)]
  if (edge) b.line(edge, 0.028, [...body, body[0]], false)
  b.shape(BULL_RED, body, false)
  b.shape(edge ?? '#f8cf1c', [p(0.2, 0.62), p(0.44, 0.7), p(0.66, 0.5), p(0.42, 0.58)])
}


/** The same drawing in other colours. `swap` gets each colour and which side of the car it is for, 1 for the left. */
export function recolored(design: Design, swap: (color: string, side: 1 | -1) => string): Design {
  const dyed = (b: Brush): Brush => {
    const c = (color: string) => swap(color, b.side)
    return {
      ...b,
      fill: (color) => b.fill(c(color)),
      shape: (color, ...more) => b.shape(c(color), ...more),
      line: (color, ...more) => b.line(c(color), ...more),
      stripe: (color, ...more) => b.stripe(c(color), ...more),
      fade: (one, two, ...more) => b.fade(c(one), c(two), ...more),
      round: (color, ...more) => b.round(c(color), ...more),
      word: (name, how) => b.word(name, { ...how, color: c(how.color), second: how.second && c(how.second), outline: how.outline && c(how.outline) }),
    }
  }
  const { plate, ...parts } = design
  const ink = (color?: string) => color && swap(color, 1)
  return {
    ...Object.fromEntries(Object.entries(parts).map(([part, draw]) => [part, (b: Brush) => draw(dyed(b))])),
    plate: plate && { nose: plate.nose && { ...plate.nose, color: ink(plate.nose.color) }, cover: plate.cover && { ...plate.cover, color: ink(plate.cover.color) } },
  }
}

/** Some colours of a design changed for others. */
export const dye = (design: Design, colors: Record<string, string>) => recolored(design, (color) => colors[color] ?? color)

/** More paint over some parts of a design. */
export const over = (design: Design, more: Design): Design => ({
  ...design, ...Object.fromEntries((['tub', 'cover', 'pod', 'frontWing', 'frontEnd', 'rearWing', 'rearEnd'] as const).filter((part) => more[part]).map((part) => [part, (b: Brush) => { design[part]?.(b); more[part]!(b) }])),
  plate: { ...design.plate, ...more.plate },
})

/** A pattern of small shapes scattered over a field, the same each time. */
export const scatter = (b: Brush, colors: string[], [a0, u0]: Point, [a1, u1]: Point, count: number, size: number, draw: (color: string, at: Point, size: number, turn: number) => void) => {
  const dice = (i: number) => Math.abs(Math.sin(i * 127.1 + 11.7) * 43758.5453) % 1
  for (let i = 0; i < count; i++) draw(colors[i % colors.length], [a0 + dice(i) * (a1 - a0), u0 + dice(i + 500) * (u1 - u0)], size * (0.6 + dice(i + 900) * 0.8), dice(i + 300) * Math.PI * 2)
  return b
}
/** Five round petals. */
export const blossom = (b: Brush) => (color: string, [a, u]: Point, size: number, turn: number) => {
  for (let k = 0; k < 5; k++) b.round(color, [a + Math.cos(turn + k * 1.257) * size * 0.6, u + Math.sin(turn + k * 1.257) * size * 0.6], size * 0.42)
}
/** Ragged scales or splinters. */
export const splinter = (b: Brush) => (color: string, [a, u]: Point, size: number, turn: number) =>
  b.shape(color, [0, 1, 2, 3].map((k): Point => [a + Math.cos(turn + k * 1.7) * size * (k % 2 ? 0.45 : 1.3), u + Math.sin(turn + k * 1.7) * size * (k % 2 ? 0.45 : 1)]))
