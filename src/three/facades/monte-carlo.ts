import type { Window } from '../facade-look'
import type { Balcony, Look, Row } from '../facade-parts'
import type { Building, Town } from '../facades'

/**
 * Monaco, walked round the lap in race pictures, onboard film and walks through the town. The map
 * gives most houses three storeys, so the storeys here are counted in those pictures. `sure` says
 * which buildings were seen well, and which only have the look of their street. The number in front
 * of a record is its place on the lap in percent, and its side.
 */

const r = (w: Window, h: number, more: Partial<Row> = {}): Row => ({ w, h, ...more })
const times = (n: number, make: (i: number) => Row) => Array.from({ length: n }, (_, i) => make(i))
const iron = (every?: number, wide = 1, from?: number): { balcony: Balcony } => ({ balcony: { every, wide: every ? wide : undefined, from } })
/** A slab from end to end of the front, with a parapet. */
const slab = (out = 1.3): { balcony: Balcony } => ({ balcony: { sort: 'stone', out } })
const long: { balcony: Balcony } = { balcony: { out: 1.2 } }
const rustic = { finish: 'rustic', course: true } as const

const [CREAM, BUTTER, OCHRE, SALMON, ROSE, WHITE, BROWN] = ['#ecdfc2', '#ecd9a8', '#e6c795', '#e9b698', '#e6c4ae', '#f0ede4', '#8d6f58']
const [TERRACOTTA, SLATE, COPPER] = ['#b0623f', '#6f757b', '#7fa893']

/** Hotels and houses from around 1900: rusticated shops, iron balconies, a steep roof with dormers. */
const belle: Look = {
  bay: 3.4, wall: CREAM, trim: '#f7f0dd', frame: '#e9e4d6', finish: 'render', cornice: 0.9, top: undefined, back: 'bare',
  rows: [r('shopArch', 5, rustic), r('hood', 4, { ...iron(2), course: true }), r('rect', 3.7, iron(2)), r('rect', 3.6, iron(3)), r('round', 3.4)],
  roof: { form: 'mansard', h: 3.8, color: SLATE, dormers: 2, lean: 1.7 },
}
/** Flats from the sixties to the eighties: a balcony along every floor. */
const flats: Look = {
  bay: 3.8, wall: WHITE, trim: '#f8f6ef', frame: '#55606a', finish: 'render', cornice: 0.3, top: 'plain', topHigh: 1, back: 'wide', roof: { form: 'flat' },
  rows: [r('shop', 4.6), r('wide', 3.1, slab()), r('wide', 3.1, long)],
}
/** The same with the balconies set back between walls. */
const loggias: Look = { ...flats, wall: CREAM, rows: [r('shop', 4.6), r('porch', 3.1), r('porch', 3.1), r('wide', 3.1, slab(1))] }
/** Older houses of the harbour quarter, with shutters and tiled roofs. */
const old: Look = {
  bay: 3.2, wall: BUTTER, trim: '#f5ecd6', frame: '#6f8f86', finish: 'render', cornice: 0.6, back: 'bare', roof: { form: 'hip', h: 2.4, color: TERRACOTTA, finish: 'tiles', lean: 6 },
  rows: [r('shop', 4.2), r('rect', 3.4, iron(3)), r('rect', 3.3, iron(4)), r('small', 2.8)],
}
/** Slabs and towers up the slope. */
const tower: Look = { ...flats, bay: 4, wall: '#e6dccb', rows: [r('shop', 4.6), r('porch', 3.05), r('wide', 3.05, slab(1)), r('porch', 3.05)] }
/** Glass between white floors that bend with the street, as in the new blocks beside the casino. */
const modern: Look = { ...flats, bay: 3.6, wall: '#e4d8c2', trim: '#f3eee2', frame: '#8a7a5e', rows: [r('shop', 5), r('band', 3.4, slab(1.6)), r('curtain', 3.4, slab(1.6))], topHigh: 0.6 }

const looks: Record<string, Look> = {
  belle, flats, loggias, old, tower, modern,
  /** Plain walls that hold up the street above, with arches at the foot. */
  quay: { ...flats, wall: '#d9ccb0', bay: 4.2, rows: [r('shopArch', 5, { finish: 'ashlar', course: true }), r('wide', 3.2, slab(1)), r('porch', 3.2)] },
  villa: { ...old, wall: ROSE, rows: [r('rect', 4), r('hood', 3.8, iron(3)), r('small', 3)] },
}

/** The hotel on the casino square: cream stone, seven floors, dormers. Its wings are separate outlines on the map. */
const paris: Partial<Look> & { like: string } = { like: 'belle', wall: '#ecdcb8', trim: '#f8efd9', bay: 3.6, cornice: 1.1, rows: [r('shopArch', 5.6, rustic), r('arch', 4.6, { ...iron(3), course: true }), r('hood', 4, iron(2)), r('rect', 3.8, iron(2)), r('rect', 3.7, { ...iron(3), course: true }), r('round', 3.5)] }
const parisInside: typeof paris = { ...paris, roof: { form: 'flat', color: '#8f938f' }, cornice: 0.3 }

const casino = { stone: '#e2cd9e', trim: '#ecdcb6', roof: COPPER }

const buildings: Building[] = [
  // The start straight, along the boulevard above the harbour. Blocks of eight to ten floors.
  { at: [-786, 621], like: 'loggias', sure: 'part', wall: BUTTER, rows: [r('shop', 4.6), ...times(7, (i) => r(i % 2 ? 'porch' : 'wide', 3.1, i % 2 ? {} : slab(1)))] },
  { at: [-792, 616], like: 'flats', sure: 'part', wall: WHITE, rows: [r('shop', 4.6), ...times(9, () => r('wide', 3.1, slab()))] },
  { at: [-785, 557], like: 'flats', sure: 'part', wall: '#e9e1d0', rows: [r('shop', 5), ...times(9, (i) => r('wide', 3.1, i % 3 ? long : slab()))], topHigh: 1.4 },
  { at: [-778, 539], like: 'belle', sure: 'street', wall: OCHRE, rows: [r('shop', 4.4), r('hood', 3.6, iron(2)), r('rect', 3.4, iron(2)), r('small', 2.8)], roof: { form: 'hip', h: 2.4, color: TERRACOTTA, finish: 'tiles', lean: 5 } },
  { at: [-769, 510], like: 'flats', sure: 'photo', wall: WHITE, rows: [r('shop', 4.6), ...times(8, () => r('porch', 3.1))] },
  { at: [-799, 478], like: 'tower', sure: 'part', wall: '#e0cdb2', rows: [r('shop', 5), ...times(9, (i) => r(i % 2 ? 'wide' : 'porch', 3.1, i % 2 ? slab(1) : {}))] },
  // 99.2L to 92L
  { at: [-784, 664], like: 'belle', sure: 'photo', wall: OCHRE, trim: '#f3e3c2', rows: [r('shopArch', 5, rustic), r('hood', 4, iron(2)), r('arch', 3.9, iron(3)), r('rect', 3.6, iron(2)), r('rect', 3.5, iron(3)), r('round', 3.3)] },
  { at: [-799, 702], like: 'tower', sure: 'part', wall: '#d9c8ae', rows: [r('shop', 5), ...times(15, (i) => r(i % 2 ? 'wide' : 'porch', 3.1, i % 2 ? slab(1) : {}))] },
  { at: [-782, 697], like: 'old', sure: 'street', wall: SALMON, rows: [r('shop', 4.2), r('rect', 3.4, iron(2)), r('rect', 3.2)] },
  { at: [-779, 727], like: 'belle', sure: 'part', wall: CREAM, rows: [r('shop', 4.6, rustic), ...times(6, (i) => r(i % 2 ? 'rect' : 'hood', 3.4, iron(2)))] },
  { at: [-820, 734], like: 'loggias', sure: 'street', rows: [r('shop', 4.6), ...times(6, () => r('porch', 3.1))] },
  // 97.2L The long brown block behind the pits, with a balcony along every floor.
  { at: [-780, 786], like: 'flats', sure: 'photo', wall: BROWN, trim: '#d9cdb8', frame: '#3d3a36', rows: [r('shop', 5), ...times(8, () => r('wide', 3.1, slab(1.5)))], topHigh: 1.2 },
  { at: [-756, 823], like: 'old', sure: 'street', wall: BUTTER, rows: [r('shop', 4.2), r('rect', 3.4, iron(2)), r('rect', 3.4, iron(2)), r('small', 3)] },
  { at: [-780, 835], like: 'loggias', sure: 'part', wall: CREAM, rows: [r('shop', 4.6), ...times(7, (i) => r(i % 3 ? 'porch' : 'wide', 3.1, i % 3 ? {} : slab(1)))] },
  { at: [-758, 858], like: 'belle', sure: 'part', wall: ROSE, rows: [r('shop', 4.6, rustic), r('hood', 3.8, iron(2)), ...times(3, () => r('rect', 3.5, iron(2))), r('small', 2.8)] },
  // 91.9L The hotel with round corners opposite the end of the pit lane.
  { at: [-743, 911], like: 'flats', sure: 'part', wall: '#efe6d2', rows: [r('shop', 5), ...times(7, () => r('wide', 3.2, slab(1.4)))], topHigh: 1.3 },
  { at: [-738, 1000], like: 'loggias', sure: 'part', wall: '#e8d9b8', rows: [r('shopArch', 5, rustic), ...times(5, () => r('porch', 3.2)), r('small', 2.8)] },
  { at: [-719, 956], like: 'old', sure: 'street', wall: OCHRE, rows: [r('shop', 4), r('rect', 3.4)] },

  // 87.8L The long terracotta-roofed house under the rock, with arcades on the quay.
  { at: [-480, 950], like: 'old', sure: 'photo', wall: '#f0c39c', trim: '#f3e0c8', bay: 4, rows: [r('openArch', 5.2, { deep: 3, behind: 'shop', course: true }), r('rect', 3.5, iron(2)), r('rect', 3.4, iron(3)), r('small', 2.9)], roof: { form: 'hip', h: 3, color: TERRACOTTA, finish: 'tiles', lean: 9 } },
  // 87.5R The restaurant inside the bend it gave its name to.
  { at: [-617, 958], like: 'old', sure: 'part', wall: '#ece2cd', trim: '#a8322c', frame: '#7a2a26', rows: [r('shop', 3.8), r('wide', 3.1, long)], roof: { form: 'flat' }, top: 'plain', topHigh: 0.9 },

  // Up the hill, on the left.
  { at: [-722, 430], like: 'old', sure: 'street', wall: BUTTER, rows: [r('shop', 4.2), ...times(3, () => r('rect', 3.4, iron(2)))] },
  { at: [-692, 433], like: 'belle', sure: 'part', wall: CREAM },
  { at: [-660, 425], like: 'flats', sure: 'part', wall: '#efe3cb', rows: [r('shop', 4.6), ...times(6, () => r('wide', 3.1, slab()))] },
  { at: [-634, 432], like: 'belle', sure: 'part', wall: '#ead7ac', rows: [r('shopArch', 4.8, rustic), ...times(4, (i) => r(i % 2 ? 'rect' : 'hood', 3.6, iron(2))), r('round', 3.3)] },
  { at: [-536, 398], like: 'flats', sure: 'part', wall: WHITE, rows: [r('shop', 4.6), ...times(6, () => r('wide', 3.1, slab()))] },
  { at: [-474, 389], like: 'belle', sure: 'part', wall: OCHRE, rows: [r('shopArch', 5, rustic), r('hood', 4, iron(2)), ...times(3, () => r('rect', 3.6, iron(2))), r('round', 3.3)] },
  { at: [-432, 382], like: 'belle', sure: 'part', wall: CREAM },
  // 16.6L The old hotel above the bend, with its long cream front to the sea.
  { at: [-372, 314], like: 'belle', sure: 'photo', wall: '#efe0bd', trim: '#fbf4e2', cornice: 1.1, rows: [r('shopArch', 5.4, rustic), r('arch', 4.4, { ...iron(2), course: true }), ...times(4, () => r('rect', 3.7, iron(2))), r('round', 3.4)] },
  { at: [-380, 352], like: 'loggias', sure: 'part', wall: ROSE, rows: [r('shop', 4.6), ...times(5, () => r('porch', 3.1))] },
  { at: [-402, 358], like: 'flats', sure: 'street', rows: [r('shop', 4.6), ...times(4, () => r('wide', 3.1, slab()))] },
  { at: [-352, 330], like: 'belle', sure: 'part', wall: BUTTER, rows: [r('shopArch', 5, rustic), r('hood', 4, iron(2)), r('rect', 3.7, iron(2)), r('rect', 3.6, iron(3)), r('round', 3.4)] },

  // Between the hill and the quay: they stand on the lower road and end at the upper one.
  { at: [-632, 461], like: 'quay', low: true, sure: 'part', rows: [r('shopArch', 5, { finish: 'ashlar' }), r('blank', 3.4)], top: 'posts', topHigh: 1 },
  { at: [-673, 466], like: 'quay', low: true, sure: 'part', rows: [r('blank', 4.4)], top: 'posts', topHigh: 1 },
  { at: [-531, 442], like: 'quay', low: true, sure: 'part', wall: CREAM, rows: [r('shop', 5), ...times(4, () => r('wide', 3.2, slab()))] },
  { at: [-494, 432], like: 'quay', low: true, sure: 'part', wall: '#e3d3b0', rows: [r('shop', 5), ...times(5, (i) => r(i % 2 ? 'porch' : 'wide', 3.2, i % 2 ? {} : slab()))] },
  { at: [-462, 434], like: 'flats', low: true, sure: 'photo', wall: WHITE, rows: [r('shop', 5), ...times(7, () => r('wide', 3.1, slab(1.5)))] },
  { at: [-424, 430], like: 'quay', low: true, sure: 'part', rows: [r('shopArch', 5, { finish: 'ashlar' }), r('blank', 3)], top: 'posts', topHigh: 1 },
  { at: [-385, 402], like: 'flats', low: true, sure: 'photo', wall: WHITE, trim: '#ffffff', rows: [r('shop', 5), ...times(9, () => r('porch', 3.1))] },
  { at: [-323, 403], like: 'flats', low: true, sure: 'photo', wall: '#ece4d2', rows: [r('shop', 5), ...times(9, (i) => r(i % 4 ? 'porch' : 'wide', 3.2, i % 4 ? {} : slab()))] },

  // The casino square.
  { at: [-253, 273], ...paris, sure: 'photo', parts: [{ on: [-262, 236], wide: 12, sides: 14, out: 2, roof: { form: 'dome', h: 6.5, color: SLATE, spike: 3 } }] },
  { at: [-285, 235], ...paris, sure: 'photo', parts: [{ on: [-279, 206], wide: 14, out: 0.4, from: 6, gable: ['scroll', 4] }] },
  { at: [[-268, 256], [-297, 223], [-309, 268]], ...parisInside, sure: 'part' },
  // 27R The casino: ochre stone, a green copper roof, and two small towers over the way in.
  {
    at: [-170, 215], like: 'belle', sure: 'photo', wall: casino.stone, trim: casino.trim, frame: '#5a4a35', finish: 'ashlar', bay: 4.6, cornice: 1.2, top: 'posts', topHigh: 1.3, back: 'arch',
    rows: [r('door', 6.4, { posts: 'flat', course: true }), r('arch', 7, { posts: 'round', course: true, balcony: { sort: 'stone', out: 0.8 } }), r('bull', 3, { course: true })],
    roof: { form: 'mansard', h: 4.2, color: casino.roof, lean: 4, finish: 'metal' },
  },
  // 29.9R The café, with its glass front and round corner.
  { at: [-212, 146], like: 'belle', sure: 'photo', wall: '#efe4cc', trim: '#fbf6ea', frame: '#8c6b3f', bay: 4, cornice: 0.9, top: 'posts', topHigh: 1, rows: [r('shopArch', 5.4, { course: true }), r('triple', 4, { course: true })], roof: { form: 'mansard', h: 3, color: '#7d9a90', lean: 3, finish: 'metal' } },
  { at: [-263, 133], like: 'villa', sure: 'street', wall: WHITE, rows: [r('shop', 3.6), r('small', 2.6)] },

  // Down to the hairpin.
  { at: [-216, 62], like: 'loggias', sure: 'part', wall: '#e9d6b4', rows: [r('shop', 5), ...times(7, (i) => r(i % 3 ? 'porch' : 'wide', 3.1, i % 3 ? {} : slab()))] },
  { at: [-208, 10], like: 'flats', sure: 'part', wall: WHITE, rows: [r('shop', 5), ...times(8, () => r('wide', 3.1, slab()))] },
  { at: [-154, -31], like: 'loggias', sure: 'part', wall: CREAM, rows: [r('shop', 5), ...times(7, () => r('porch', 3.1))] },
  { at: [-103, -7], like: 'tower', sure: 'part', wall: '#ddcfb8', bay: 3.8, rows: [r('shop', 5), ...times(24, (i) => r(i % 2 ? 'wide' : 'porch', 3.05, i % 2 ? slab(1) : {}))] },
  // 38.1R The flats inside the bends after the hairpin: tiled in a pale pink, with balconies all round.
  { at: [-80, 54], like: 'flats', sure: 'photo', wall: '#ebe2dc', trim: '#f5f1ec', frame: '#56708a', bay: 3.6, rows: [r('shop', 4.6), ...times(8, () => r('wide', 3, slab(1.3)))], topHigh: 1.1 },
  { at: [-37, 43], like: 'loggias', sure: 'part', wall: WHITE, rows: [r('shop', 4.6), ...times(4, () => r('porch', 3.1))] },
  { at: [-33, -22], like: 'flats', sure: 'part', wall: CREAM, rows: [r('shop', 4.6), ...times(5, () => r('wide', 3.1, slab()))] },
  // 45R to 52R The hotel over the tunnel: white floors in steps, a balcony along each.
  { at: [-52, 153], like: 'flats', round: true, sure: 'photo', wall: '#efece4', trim: '#ffffff', frame: '#4b5a66', bay: 4, rows: [r('shop', 5), ...times(8, () => r('wide', 3.2, slab(1.6)))], topHigh: 1.2 },
  { at: [-95, 274], like: 'flats', sure: 'photo', wall: '#efece4', trim: '#ffffff', frame: '#4b5a66', bay: 4, rows: [r('shop', 5), ...times(5, () => r('wide', 3.2, slab(1.6)))] },
  { at: [-59, 132], like: 'flats', sure: 'part', wall: '#e9e5da', rows: [r('shop', 4.6), r('wide', 3.2, slab())] },
]

export const monteCarlo: Town = {
  looks,
  buildings,
  streets: [
    { from: 0, to: 6.4, deep: 170, looks: ['flats', 'loggias', 'belle', 'old', 'loggias'], walls: [CREAM, BUTTER, WHITE, OCHRE, ROSE], least: [19, 31] },
    { from: 0, to: 6.4, looks: ['tower', 'loggias', 'old', 'flats'], walls: [CREAM, '#e2cfb0', WHITE, SALMON, ROSE], least: [14, 34] },
    { from: 6.4, to: 23, side: -1, deep: 150, looks: ['belle', 'flats', 'loggias', 'modern'], walls: [CREAM, WHITE, BUTTER, ROSE], least: [20, 34] },
    { from: 6.4, to: 23, looks: ['tower', 'loggias', 'flats', 'old'], walls: [CREAM, '#e2cfb0', WHITE, OCHRE], least: [16, 46] },
    // The seven curved blocks in the gardens behind the hotel.
    { from: 23, to: 30, side: -1, deep: 190, looks: ['modern'], walls: ['#e4d8c2', '#d8ccb6'] },
    { from: 23, to: 43, looks: ['loggias', 'flats', 'tower', 'belle'], walls: [CREAM, WHITE, '#e2cfb0', ROSE], least: [18, 40] },
    { from: 43, to: 66, looks: ['flats', 'loggias'], walls: [WHITE, CREAM], least: [12, 20] },
    // The old town on the rock, and the houses of the harbour quarter.
    { from: 82, to: 90.4, looks: ['old', 'villa'], walls: [BUTTER, SALMON, OCHRE, ROSE, CREAM] },
    { from: 90.4, to: 100, deep: 170, looks: ['old', 'belle', 'loggias', 'flats'], walls: [BUTTER, SALMON, OCHRE, CREAM, ROSE, WHITE], least: [16, 27] },
    { from: 90.4, to: 100, looks: ['old', 'loggias', 'old', 'flats'], walls: [BUTTER, SALMON, OCHRE, CREAM, ROSE], least: [13, 24] },
  ],
}
