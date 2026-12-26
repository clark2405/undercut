import type { Kit, P3 } from './landmark-kit'
import { yacht } from './landmark-shapes'

/**
 * Boats of a harbour full of money. Each lies with its stern at the middle of the frame and its bow
 * away from it, like `yacht` in landmark-shapes.ts, and gives back the rails that guests stand at.
 */

/** Half as wide as the rail, metres forward of the stern, and over the water. */
export type Rail = readonly [half: number, along: number, up: number]

const WHITE = '#fbfbf9'
const GLASS = '#2a3b4c'
const TEAK = '#d3b98c'

/** A hull with a pointed bow that rises `sheer` metres towards it, and its deck. */
function hull(k: Kit, long: number, beam: number, side: number, color: string, deck = TEAK, sheer = 0) {
  // Nobody sees the bend halfway along a small one.
  const spots = long < 30 ? [[0, 0.44], [0.5, 0.48], [0.84, 0.25], [1, 0]] : [[0, 0.43], [0.34, 0.5], [0.68, 0.42], [0.88, 0.2], [1, 0]]
  const ring = (f: number, y: number, rise: number) => spots.map(([z, x]): [P3, P3] => [-1, 1].map((s): P3 => [s * x * beam * f, y + rise * z * z, -z * long * (0.92 + 0.08 * f)]) as [P3, P3])
  const [low, top] = [ring(0.78, -0.5, 0), ring(1, side, sheer)]
  for (let i = 0; i + 1 < spots.length; i++) {
    for (const s of [0, 1]) k.quad(low[i][s], low[i + 1][s], top[i + 1][s], top[i][s], color)
    k.quad(top[i][0], top[i][1], top[i + 1][1], top[i + 1][0], deck)
  }
  k.quad(low[0][0], low[0][1], top[0][1], top[0][0], color)
}

/** A cabin from `a` to `b` metres forward of the stern whose front leans back: dark glass under a white roof. */
function cabin(k: Kit, a: number, b: number, half: number, y: number, high: number, lean: number, roof = WHITE) {
  const at = (z: number, x: number, up: number): P3 => [x * half, y + up, -z]
  const [sill, glass] = [high * 0.26, high * 0.68]
  for (const s of [-1, 1]) {
    k.quad(at(a, s, 0), at(b, s * 0.8, 0), at(b - lean * 0.26, s * 0.78, sill), at(a, s * 0.98, sill), roof)
    k.quad(at(a, s * 0.98, sill), at(b - lean * 0.26, s * 0.78, sill), at(b - lean * 0.68, s * 0.76, glass), at(a, s * 0.94, glass), GLASS)
  }
  k.quad(at(b, -0.8, 0), at(b, 0.8, 0), at(b - lean * 0.68, 0.76, glass), at(b - lean * 0.68, -0.76, glass), GLASS)
  k.quad(at(a, -1, 0), at(a, 1, 0), at(a, 0.94, glass), at(a, -0.94, glass), GLASS)
  k.box(0, y + glass, -(a - 1.2 + b - lean) / 2, half * 1.94, high - glass, b - lean - a + 2.4, roof)
}

/** An open sports boat, low and sharp. */
function cruiser(k: Kit, long: number, color: string): Rail[] {
  const [beam, side] = [long * 0.25, 0.75 + long * 0.035]
  hull(k, long, beam, side, color, '#e9e6de', long * 0.03)
  cabin(k, long * 0.3, long * 0.66, beam * 0.36, side, 1 + long * 0.035, long * 0.16, color)
  k.box(0, side, -long * 0.14, beam * 0.6, 0.5, long * 0.1, '#efeadf')
  if (long > 14) k.box(0, 0.35, 0.5, beam * 0.7, 0.15, 1.3, TEAK)
  return [[beam * 0.32, long * 0.2, side]]
}

/** A sailing yacht: a slim hull, a low cabin, and a mast higher than she is long. */
function sail(k: Kit, long: number, color: string): Rail[] {
  const [beam, side, tall] = [long * 0.22, 0.8 + long * 0.025, long * 1.28]
  hull(k, long, beam, side, color, TEAK, long * 0.02)
  k.box(0, side, -long * 0.46, beam * 0.5, 0.55, long * 0.3, '#f2f0ea')
  const [foot, top] = [long * 0.56, side + tall]
  k.beam([0, side, -foot], [0, top, -foot], 0.1 + long * 0.006, '#e9ebec')
  k.beam([0, side + 1.7, -foot], [0, side + 1.6, -long * 0.18], 0.3, ['#27436b', '#e8e4d8', '#7c2a2f'][Math.round(long * 7) % 3])
  k.beam([-beam * 0.36, side + tall * 0.6, -foot], [beam * 0.36, side + tall * 0.6, -foot], 0.07, '#e9ebec')
  // Too thin for anyone to see that they are flat.
  for (const [y, z] of [[side + long * 0.02, -long * 0.98], [side, -0.3]]) k.quad([-0.03, top, -foot], [0.03, top, -foot], [0.03, y, z], [-0.03, y, z], '#c9cdd0')
  return [[beam * 0.3, long * 0.12, side]]
}

/** A launch or a small open boat. */
function launch(k: Kit, long: number, color: string): Rail[] {
  const beam = long * 0.33
  hull(k, long, beam, 0.7, color, '#e4ddcc', 0.25)
  k.box(0, 0.7, -long * 0.42, beam * 0.4, 0.8, 0.9, WHITE)
  return []
}

/** A yacht for long voyages: a dark hull with a high bow, the house well forward, and a landing deck behind it. */
function explorer(k: Kit, long: number, color: string): Rail[] {
  const [beam, side] = [long * 0.2, 1.4 + long * 0.075]
  hull(k, long, beam, side, color, TEAK, long * 0.05)
  let y = side
  for (const [a, b, w] of [[0.3, 0.8, 0.43], [0.36, 0.76, 0.4], [0.46, 0.7, 0.34]]) {
    cabin(k, long * a, long * b, beam * w, y, 2.7, 2.2)
    y += 2.7
  }
  k.round(0, side + 0.05, -long * 0.15, [[beam * 0.4, 0.12], [0.05, 0.12]], '#5d6469', 10)
  k.beam([0, y, -long * 0.56], [0, y + long * 0.13, -long * 0.54], 0.4, WHITE)
  for (const s of [-1, 1]) k.round(s * beam * 0.18, y, -long * 0.5, [[0.9, 0], [0.75, 0.75], [0.05, 1.2]], WHITE, 6)
  return [[beam * 0.36, long * 0.05, side], [beam * 0.36, long * 0.31, side + 2.7]]
}

/** A long low yacht whose decks go down to the water in steps at the stern, under one raked line from the bow. */
function stepped(k: Kit, long: number, color: string): Rail[] {
  const [beam, side] = [long * 0.19, 1.1 + long * 0.05]
  hull(k, long, beam, side, color, TEAK, long * 0.03)
  const rails: Rail[] = [[beam * 0.36, long * 0.06, side]]
  let y = side
  for (const [a, b, w] of long > 34 ? [[0.2, 0.84, 0.45], [0.3, 0.74, 0.41], [0.42, 0.62, 0.34]] : [[0.24, 0.8, 0.45], [0.36, 0.66, 0.38]]) {
    cabin(k, long * a, long * b, beam * w, y, 2.6, long * 0.09)
    // The deck over it reaches out behind.
    y += 2.6
    k.box(0, y - 0.3, -long * (a - 0.03), beam * w * 2, 0.3, long * 0.1, WHITE)
    rails.push([beam * w * 0.8, long * (a - 0.05), y])
  }
  k.beam([0, y, -long * 0.46], [0, y + 3 + long * 0.04, -long * 0.42], 0.5, WHITE)
  k.box(0, 0.3, 0.9, beam * 0.7, 0.2, 2, TEAK)
  return rails.slice(0, 3)
}

/** One of the boats that are that long, by a roll from 0 to 1. */
export function boat(k: Kit, long: number, roll: number): Rail[] {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(roll * 97) % list.length]
  const hulls = pick([WHITE, WHITE, WHITE, '#25344c', '#f1ead9', '#8d9aa3'])
  if (long < 11) return roll < 0.55 ? launch(k, long, pick([WHITE, WHITE, '#6b3f25', '#27436b'])) : cruiser(k, long, WHITE)
  if (long < 23) return roll < 0.45 ? sail(k, long, hulls) : cruiser(k, long, hulls)
  if (roll < 0.16) return sail(k, long, hulls)
  if (roll < 0.36) return explorer(k, long, pick(['#1f2d42', '#3b4046', '#f3f1ea', '#5c6a76']))
  if (roll < 0.74) return stepped(k, long, hulls)
  yacht(k, long)
  const [half, side] = [long * 0.21 * 0.36, long * 0.07 + 0.8]
  return [[half, long * 0.05, side], [half, long * 0.17, side + 2.1 + long * 0.01]]
}
