import type { Band, Paint, Planted } from './own'

/**
 * Ground and trees traced from above, packed small: every coordinate is two characters, in metres
 * on the map. An area starts with the number of its colour.
 */
export interface Land {
  colors: readonly string[]
  areas: string
  /** Where tarmac lies right beside the road: side, and from and to in percent of a lap. */
  strips: readonly (readonly number[])[]
  trees: string
}

const LETTERS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_'
const MIDDLE = 2048

function metres(text: string, from: number): number[] {
  const out: number[] = []
  for (let i = from; i + 1 < text.length; i += 2) out.push(LETTERS.indexOf(text[i]) * 64 + LETTERS.indexOf(text[i + 1]) - MIDDLE)
  return out
}

export const areasOf = ({ areas, colors }: Land): Paint[] => areas.split(' ').map((a) => ({ color: colors[LETTERS.indexOf(a[0])], soft: true, area: metres(a, 1) }))

/** Single trees, whose size and kind `grow` decides. */
export function treesOf({ trees }: Land, grow: (x: number, z: number, i: number) => Planted): Planted[] {
  const all = metres(trees, 0)
  return Array.from({ length: all.length / 2 }, (_, i) => grow(all[i * 2], all[i * 2 + 1], i))
}

/** The strips of tarmac beside the road, where no grass grows. */
export const stripsOf = ({ strips }: Land): Band[] => strips.map(([side, from, to]) => ({ side: side < 0 ? -1 : 1, rows: [[from, 7.4, 16], [to, 7.4, 16]] }))
