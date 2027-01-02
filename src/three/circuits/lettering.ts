export type Flat = readonly [across: number, up: number]

/**
 * Letters made of straight strokes, each on a grid four wide and six high. They are built as solid
 * shapes, so they stay sharp at any distance and do not depend on which fonts a device has.
 */
const GLYPHS: Record<string, string> = {
  A: '00 04 16 36 44 40|02 42', B: '00 06 36 45 44 33 03|33 42 41 30 00', C: '45 36 16 05 01 10 30 41', D: '00 06 26 44 42 20 00',
  E: '46 06 00 40|03 33', É: '44 04 00 40|02 32|16 37', F: '46 06 00|03 33', G: '45 36 16 05 01 10 30 41 43 23', H: '00 06|40 46|03 43', I: '20 26', J: '46 41 30 10 01', K: '00 06|46 03 40',
  L: '06 00 40', M: '00 06 23 46 40', N: '00 06 40 46', O: '10 01 05 16 36 45 41 30 10', P: '00 06 36 45 44 33 03', Q: '10 01 05 16 36 45 41 30 10|22 40',
  R: '00 06 36 45 44 33 03|23 40', S: '45 36 16 05 04 13 33 42 41 30 10 01', T: '06 46|26 20', U: '06 01 10 30 41 46', V: '06 20 46', W: '06 10 23 30 46', X: '00 46|06 40',
  Y: '06 23 46|23 20', Z: '06 46 00 40', "'": '26 25',
  0: '10 01 05 16 36 45 41 30 10', 1: '05 26 20', 2: '05 16 36 45 44 00 40', 3: '05 16 36 45 44 33 42 41 30 10 01|33 13', 4: '30 36 02 42', 5: '46 06 03 33 42 41 30 10 01', 6: '36 16 05 01 10 30 41 42 33 03', 7: '06 46 10', 8: '13 04 05 16 36 45 44 33 13 02 01 10 30 41 42 33', 9: '10 30 41 45 36 16 05 04 13 43',
}
/** The two characters of Jiading, on a grid of ten by ten. */
const CHARACTERS: Record<string, [x: number, y: number][][]> = {
  嘉: [[[0.5, 9.4], [9.5, 9.4]], [[5, 10.2], [5, 8.2]], [[2, 8.2], [8, 8.2]], [[2.6, 7.2], [7.4, 7.2], [7.4, 5.8], [2.6, 5.8], [2.6, 7.2]], [[3.2, 5.4], [3.8, 4.7]], [[6.8, 5.4], [6.2, 4.7]], [[0.3, 4.4], [9.7, 4.4]], [[0.6, 3], [4.6, 3], [4.3, 0.4], [3.4, 0.4]], [[2.7, 3.9], [2.3, 1.6], [0.6, 0]], [[6, 3], [9, 3], [9, 0.3], [6, 0.3], [6, 3]]],
  定: [[[5, 10.2], [5, 9]], [[0.6, 6.9], [0.6, 8.6], [9.4, 8.6], [9.4, 6.9]], [[2, 6.6], [8, 6.6]], [[5, 6.6], [5, 0.9]], [[5, 4], [8, 4]], [[2.6, 5], [2.2, 2.4], [0.4, 0]], [[1.6, 2.6], [4, 0.8], [9.8, 0.3]]],
}

/** The strokes of a line of text as four-sided shapes. It is `tall` high, starts at 0 and stands on 0. `bold` makes its strokes that much thicker. */
export function lettering(text: string, tall: number, bold = 1): { shapes: Flat[][]; wide: number } {
  const shapes: Flat[][] = []
  let x = 0
  const stroke = (line: readonly Flat[], half: number) => {
    for (let i = 0; i + 1 < line.length; i++) {
      const [[ax, ay], [bx, by]] = [line[i], line[i + 1]]
      const long = Math.hypot(bx - ax, by - ay)
      const [ux, uy] = [((bx - ax) / long) * half, ((by - ay) / long) * half]
      // Strokes run on past their ends, so that corners close.
      shapes.push([[ax - ux + uy, ay - uy - ux], [bx + ux + uy, by + uy - ux], [bx + ux - uy, by + uy + ux], [ax - ux - uy, ay - uy + ux]])
    }
  }
  for (const c of text) {
    const [glyph, character] = [GLYPHS[c], CHARACTERS[c]]
    if (character) {
      const k = tall / 10
      for (const line of character) stroke(line.map(([a, b]) => [x + a * k, b * k]), k * 0.5 * bold)
      x += k * 11.6
    } else if (glyph) {
      const k = tall / 7
      const narrow = c === 'I' || c === "'"
      for (const line of glyph.split('|')) stroke(line.split(' ').map((p) => [x + (Number(p[0]) + 0.5 - (narrow ? 1.5 : 0)) * k, (Number(p[1]) + 0.5) * k]), k * 0.52 * bold)
      x += k * (narrow ? 3 : 6)
    } else x += tall * 0.45
  }
  return { shapes, wide: x }
}
