import type { Window } from '../facade-look'
import type { Balcony, Look, Row } from '../facade-parts'
import type { Building, Town, Wall } from '../facades'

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
const [APRICOT, CORAL, BRICK, LEMON, SAND] = ['#e8b184', '#dd9277', '#c0714f', '#efd58d', '#d9c49c']
const [TERRACOTTA, SLATE, COPPER] = ['#b0623f', '#6f757b', '#7fa893']

/** A tiled roof as low as they are here. Narrow houses only have room for one that leans in less. */
const tiled = (lean: number, h = 1.9): Look['roof'] => ({ form: 'hip', h, color: TERRACOTTA, finish: 'tiles', lean })
const TILED = tiled(3, 2.2)

/** Hotels and houses from around 1900: rusticated shops, iron balconies, a steep roof with dormers. */
const belle: Look = {
  bay: 3.4, wall: CREAM, trim: '#f7f0dd', frame: '#e9e4d6', finish: 'render', cornice: 0.9, top: undefined, back: 'bare',
  rows: [r('shopArch', 5, rustic), r('hood', 4, { ...iron(2), course: true }), r('rect', 3.7, iron(2)), r('rect', 3.6, iron(3)), r('round', 3.4)],
  roof: { form: 'mansard', h: 3.8, color: SLATE, dormers: 2, lean: 1.7 },
}
/** Flats from the sixties to the eighties: a balcony along every floor. */
const flats: Look = {
  bay: 3.8, wall: WHITE, trim: '#f8f6ef', frame: '#55606a', finish: 'render', cornice: 0.3, top: 'plain', topHigh: 1, back: 'wide', roof: { form: 'flat', color: '#c9b48f' },
  rows: [r('shop', 4.6), r('wide', 3.1, slab()), r('wide', 3.1, long)],
}
/** The same with the balconies set back between walls. */
const loggias: Look = { ...flats, roof: { form: 'flat', color: '#bd8763' }, wall: CREAM, rows: [r('shop', 4.6), r('porch', 3.1), r('porch', 3.1), r('wide', 3.1, slab(1))] }
/** Older houses of the harbour quarter, with shutters and tiled roofs. */
const old: Look = {
  bay: 3.2, wall: BUTTER, trim: '#f5ecd6', frame: '#6f8f86', finish: 'render', cornice: 0.6, back: 'bare', roof: TILED,
  rows: [r('shop', 4.2), r('rect', 3.4, iron(3)), r('rect', 3.3, iron(4)), r('small', 2.8)],
}
/** Slabs and towers up the slope. */
const tower: Look = { ...flats, roof: { form: 'flat', color: '#c4ac88' }, bay: 4, wall: '#e6dccb', rows: [r('shop', 4.6), r('porch', 3.05), r('wide', 3.05, slab(1)), r('porch', 3.05)] }
/** Glass between white floors that bend with the street, as in the new blocks beside the casino. */
const modern: Look = { ...flats, roof: { form: 'flat', color: '#7d8a5a' }, bay: 3.6, wall: '#e4d8c2', trim: '#f3eee2', frame: '#8a7a5e', rows: [r('shop', 5), r('band', 3.4, slab(1.6)), r('curtain', 3.4, slab(1.6))], topHigh: 0.6 }

/** Houses of the coast in strong colours: pairs of shuttered windows under hoods, bands between the floors, a tiled roof that hangs over. */
const riviera: Look = {
  bay: 3.6, wall: CORAL, trim: '#fbf3e2', frame: '#5f7f78', finish: 'render', cornice: 0.8, back: 'bare', roof: TILED,
  rows: [r('shopLow', 4.4, { course: true, wall: '#f0e6d2' }), r('hood', 3.7, { ...iron(2), course: true }), r('pair', 3.5, { course: true }), r('pair', 3.4, iron(3)), r('small', 2.7)],
}
/** Grand flats of the twenties: glazed bays that stand out, round windows on top and arches at the foot. */
const deco: Look = {
  bay: 3.8, wall: OCHRE, trim: '#f8ecd0', frame: '#7a5a3c', finish: 'ashlar', cornice: 1.1, top: 'posts', topHigh: 1, back: 'bare', roof: { form: 'flat', color: '#b87f5c' },
  rows: [r('shopArch', 5, rustic), r('arch', 4.2, { balcony: { sort: 'stone', out: 0.9, every: 3 }, course: true }), r('triple', 3.7, { balcony: { sort: 'glazed', every: 4, wide: 1 } }), r('triple', 3.6, { balcony: { sort: 'glazed', every: 4, wide: 1 } }), r('bull', 3, { course: true })],
}
/** Flats in brown and brick red with deep white balconies, as they went up in the seventies. */
const terra: Look = { ...flats, roof: { form: 'flat', color: '#a8623f' }, wall: BRICK, trim: '#f4eadb', frame: '#3f3a35', topHigh: 1.1, rows: [r('shop', 4.8), r('porch', 3.1, slab(1.5)), r('wide', 3.1, slab(1.5))] }
/** New flats of glass and pale stone with fins from floor to floor. */
const fins: Look = { ...flats, roof: { form: 'flat', color: '#cfc6b4' }, bay: 3, wall: '#dfe0da', trim: '#ffffff', frame: '#6c7d86', rows: [r('shop', 5), r('fins', 3.3, { balcony: { sort: 'glazed', out: 1.3 } }), r('curtain', 3.3, slab(1.2))], topHigh: 0.7 }

const looks: Record<string, Look> = {
  belle, flats, loggias, old, tower, modern, riviera, deco, terra, fins,
  /** Old walls of rough stone that hold the hill up, with a railing on turned posts. */
  bank: { bay: 5, wall: '#cdbd9b', trim: '#e2d6bc', frame: '#55504a', finish: 'lime', cornice: 0.35, top: 'posts', topHigh: 1, roof: { form: 'flat', color: '#6f7a4c' }, rows: [r('blank', 4.6)] },
  /** Plain walls that hold up the street above, with arches at the foot. */
  quay: { ...flats, wall: '#d9ccb0', bay: 4.2, rows: [r('shopArch', 5, { finish: 'ashlar', course: true }), r('wide', 3.2, slab(1)), r('porch', 3.2)] },
  villa: { ...old, wall: ROSE, rows: [r('rect', 4), r('hood', 3.8, iron(3)), r('small', 3)] },
}

/** The hotel on the casino square: cream stone, seven floors, dormers. Its wings are separate outlines on the map. */
const paris: Partial<Look> & { like: string } = { like: 'belle', wall: '#ecdcb8', trim: '#f8efd9', bay: 3.6, cornice: 1.1, rows: [r('shopArch', 5.6, rustic), r('arch', 4.6, { ...iron(3), course: true }), r('hood', 4, iron(2)), r('rect', 3.8, iron(2)), r('rect', 3.7, { ...iron(3), course: true }), r('round', 3.5)] }
const parisInside: typeof paris = { ...paris, roof: { form: 'flat', color: '#c8b592' }, cornice: 0.3 }

const casino = { stone: '#e2cd9e', trim: '#ecdcb6', roof: COPPER }

const buildings: Building[] = [
  // The start straight, along the boulevard above the harbour. Blocks of eight to ten floors.
  { at: [-786, 621], like: 'loggias', sure: 'part', wall: BUTTER, rows: [r('shop', 4.6), ...times(7, (i) => r(i % 2 ? 'porch' : 'wide', 3.1, i % 2 ? {} : slab(1)))] },
  { at: [-792, 616], like: 'flats', sure: 'part', wall: WHITE, rows: [r('shop', 4.6), ...times(9, () => r('wide', 3.1, slab()))] },
  { at: [-785, 557], like: 'flats', sure: 'part', wall: '#e9e1d0', rows: [r('shop', 5), ...times(9, (i) => r('wide', 3.1, i % 3 ? long : slab()))], topHigh: 1.4 },
  { at: [-778, 539], like: 'riviera', sure: 'street', wall: APRICOT, rows: [r('shopLow', 4.4), r('hood', 3.6, iron(2)), r('pair', 3.4)], roof: tiled(2.4) },
  { at: [-769, 510], like: 'flats', sure: 'photo', wall: WHITE, rows: [r('shop', 4.6), ...times(8, () => r('porch', 3.1))] },
  { at: [-799, 478], like: 'tower', sure: 'part', wall: '#e0cdb2', rows: [r('shop', 5), ...times(9, (i) => r(i % 2 ? 'wide' : 'porch', 3.1, i % 2 ? slab(1) : {}))] },
  // 99.2L to 92L
  { at: [-784, 664], like: 'belle', sure: 'photo', wall: OCHRE, trim: '#f3e3c2', rows: [r('shopArch', 5, rustic), r('hood', 4, iron(2)), r('arch', 3.9, iron(3)), r('rect', 3.6, iron(2)), r('rect', 3.5, iron(3)), r('round', 3.3)] },
  { at: [-799, 702], like: 'tower', sure: 'part', wall: '#d9c8ae', rows: [r('shop', 5), ...times(15, (i) => r(i % 2 ? 'wide' : 'porch', 3.1, i % 2 ? slab(1) : {}))] },
  { at: [-782, 697], like: 'riviera', sure: 'street', wall: SALMON, rows: [r('shopLow', 4.2), r('pair', 3.4, iron(2)), r('small', 3)], roof: tiled(0.95, 1) },
  { at: [-779, 727], like: 'deco', sure: 'part', wall: '#ecd3a0' },
  { at: [-820, 734], like: 'terra', sure: 'street', wall: '#cf9470', rows: [r('shop', 4.6), ...times(6, () => r('porch', 3.1, slab()))] },
  // 97.2L The long brown block behind the pits, with a balcony along every floor.
  { at: [-780, 786], like: 'flats', sure: 'photo', wall: BROWN, trim: '#d9cdb8', frame: '#3d3a36', rows: [r('shop', 5), ...times(8, () => r('wide', 3.1, slab(1.5)))], topHigh: 1.2 },
  { at: [-756, 823], like: 'riviera', sure: 'street', wall: LEMON, rows: [r('shopLow', 4.2), r('hood', 3.4, iron(2)), r('pair', 3.4, iron(2)), r('small', 3)] },
  { at: [-780, 835], like: 'loggias', sure: 'part', wall: CREAM, rows: [r('shop', 4.6), ...times(7, (i) => r(i % 3 ? 'porch' : 'wide', 3.1, i % 3 ? {} : slab(1)))] },
  { at: [-758, 858], like: 'deco', sure: 'part', wall: ROSE },
  // 91.9L The hotel with round corners opposite the end of the pit lane.
  { at: [-743, 911], like: 'flats', sure: 'part', wall: '#efe6d2', rows: [r('shop', 5), ...times(7, () => r('wide', 3.2, slab(1.4)))], topHigh: 1.3 },
  { at: [-738, 1000], like: 'loggias', sure: 'part', wall: '#e8d9b8', rows: [r('shopArch', 5, rustic), ...times(5, () => r('porch', 3.2)), r('small', 2.8)] },
  { at: [-719, 956], like: 'riviera', sure: 'street', wall: OCHRE, rows: [r('shopLow', 4), r('pair', 3.4)] },

  // 87.8L The long terracotta-roofed house under the rock, with arcades on the quay.
  { at: [-480, 950], like: 'old', sure: 'photo', wall: '#f0c39c', trim: '#f3e0c8', bay: 4, rows: [r('openArch', 5.2, { deep: 3, behind: 'shop', course: true }), r('rect', 3.5, iron(2)), r('rect', 3.4, iron(3)), r('small', 2.9)], roof: { form: 'hip', h: 3, color: TERRACOTTA, finish: 'tiles', lean: 9 } },
  // Low houses with tiled roofs beside the last bends and between the two straights.
  ...([[-557, 948, SALMON, 2.9], [-703, 881, BUTTER, 2.9], [-746, 723, OCHRE, 1.9], [-741, 740, CREAM, 3.4], [-709, 487, '#ead2ae', 1.9]] as const).map(([x, z, wall, lean]): Building => ({ at: [x, z], like: 'old', sure: 'street', wall, rows: [r('shopLow', 3.6)], roof: tiled(lean, 1.7), cornice: 0.4 })),
  // Under the terraces of the casino: a long low front with gardens on its roof.
  { at: [-138, 314], like: 'flats', round: true, sure: 'part', wall: '#e8dfcd', bay: 4.4, rows: [r('shop', 5), r('band', 3.4, slab(1.5)), r('wide', 3.2, slab(1.5)), r('band', 3.2, slab(1.5))], roof: { form: 'flat', color: '#6f8450' }, top: 'posts', topHigh: 1 },

  // Up the hill, on the left.
  { at: [-723, 427], like: 'riviera', sure: 'photo', wall: CORAL, rows: [r('shopLow', 4.4), r('hood', 3.6, iron(2)), ...times(2, () => r('pair', 3.4, iron(3))), r('small', 2.8)] },
  { at: [-706, 424], like: 'riviera', sure: 'photo', wall: LEMON, frame: '#4f7a5a', rows: [r('shopLow', 4.2), r('hood', 3.5, iron(2)), r('pair', 3.4), r('small', 2.7)], roof: tiled(2.8) },
  { at: [-692, 433], like: 'belle', sure: 'part', wall: '#f1e4c4' },
  { at: [-660, 425], like: 'terra', sure: 'part', wall: '#c98563', rows: [r('shop', 4.6), ...times(6, (i) => r(i % 2 ? 'wide' : 'porch', 3.1, slab(1.4)))] },
  { at: [-634, 432], like: 'deco', sure: 'part', wall: '#ecc886' },
  { at: [-536, 398], like: 'fins', sure: 'part', rows: [r('shop', 5), ...times(6, (i) => r(i % 2 ? 'curtain' : 'fins', 3.2, { balcony: i % 2 ? { sort: 'stone', out: 1.2 } : { sort: 'glazed', out: 1.3 } }))] },
  { at: [-474, 389], like: 'riviera', sure: 'part', wall: '#e39d7c', bay: 3.8, rows: [r('shopArch', 5, { finish: 'rustic', course: true, wall: '#efe2c8' }), r('hood', 4, iron(2)), ...times(3, (i) => r('pair', 3.6, iron(i + 2))), r('round', 3.2)] },
  { at: [-432, 382], like: 'belle', sure: 'part', wall: CREAM },
  // 16.6L The old hotel above the bend, with its long cream front to the sea.
  { at: [-372, 314], like: 'belle', sure: 'photo', wall: '#efe0bd', trim: '#fbf4e2', cornice: 1.1, rows: [r('shopArch', 5.4, rustic), r('arch', 4.4, { ...iron(2), course: true }), ...times(4, () => r('rect', 3.7, iron(2))), r('round', 3.4)] },
  { at: [-380, 352], like: 'terra', sure: 'part', wall: '#d99a78', rows: [r('shop', 4.6), ...times(5, () => r('porch', 3.1, slab(1.2)))] },
  { at: [-402, 358], like: 'riviera', sure: 'street', wall: LEMON },
  { at: [-352, 330], like: 'deco', sure: 'part', wall: '#eed9ab' },

  // Between the hill and the quay: they stand on the lower road and end at the upper one.
  { at: [-632, 461], like: 'quay', low: true, sure: 'part', rows: [r('shopArch', 5, { finish: 'ashlar' }), r('blank', 3.4)], top: undefined, roof: tiled(1.4, 1.2) },
  { at: [-673, 466], like: 'quay', low: true, sure: 'part', rows: [r('blank', 4.4)], top: undefined, roof: tiled(0.95, 0.9) },
  { at: [-531, 442], like: 'riviera', low: true, sure: 'part', wall: '#eac48e', bay: 4, rows: [r('shopArch', 5, { finish: 'ashlar', course: true, wall: SAND }), r('hood', 3.6, iron(2)), ...times(3, () => r('pair', 3.3, iron(3)))] },
  { at: [-494, 432], like: 'terra', low: true, sure: 'part', wall: '#c77f5c', bay: 4.4, rows: [r('shop', 5.2, { wall: '#e8dcc4' }), ...times(5, () => r('porch', 3.2, slab(1.5)))] },
  { at: [-462, 434], like: 'flats', low: true, sure: 'photo', wall: WHITE, rows: [r('shop', 5), ...times(7, () => r('wide', 3.1, slab(1.5)))] },
  { at: [-424, 430], like: 'quay', low: true, sure: 'part', wall: '#a9764f', rows: [r('shopArch', 5.4, { finish: 'ashlar', course: true }), r('arches', 3.4, { finish: 'ashlar' })], top: 'posts', topHigh: 1 },
  { at: [-385, 402], like: 'flats', low: true, sure: 'photo', wall: WHITE, trim: '#ffffff', rows: [r('shop', 5), ...times(9, () => r('porch', 3.1))] },
  { at: [-323, 403], like: 'fins', low: true, sure: 'photo', wall: '#efe0c6', bay: 3.4, rows: [r('shop', 5), ...times(9, (i) => r(i % 3 ? 'wide' : 'band', 3.2, i % 3 ? slab(1.4) : { balcony: { sort: 'glazed', out: 1.3 } }))] },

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
  // The tan slab over the beach, and the pair of blue glass towers behind it.
  { at: [92, 44], like: 'terra', round: true, sure: 'photo', wall: '#c9a27c', trim: '#ead9c2', bay: 3.8, rows: [r('shop', 5), ...times(17, () => r('wide', 3.1, slab(1.3)))] },
  { at: [-3, -276], like: 'fins', round: true, sure: 'photo', wall: '#5f8fb4', trim: '#a9c3d2', rows: [r('shop', 6), ...times(46, () => r('curtain', 3.4))], top: 'plain', topHigh: 2 },
  { at: [19, -286], like: 'fins', round: true, sure: 'photo', wall: '#5788ae', trim: '#a9c3d2', rows: [r('shop', 6), ...times(36, () => r('curtain', 3.4))], top: 'plain', topHigh: 2 },
  { at: [-59, 132], like: 'flats', sure: 'part', wall: '#e9e5da', rows: [r('shop', 4.6), r('wide', 3.2, slab())] },
]

/** A wall that holds the land up, as high as it stands over the ground in front, along its corners. */
const bank = (high: number, line: number[]): Wall => ({ path: Array.from({ length: line.length / 2 }, (_, i) => [line[i * 2], line[i * 2 + 1]] as const), thick: 0.9, like: 'bank', sure: 'part', rows: [r('blank', high)] })

/** Along the inside of the road by the harbour, from the chicane to the bend. */
const HARBOUR = [-461, 451, -475, 450, -487, 451, -498, 453, -509, 454, -519, 456, -530, 458, -541, 459, -552, 460, -563, 462, -574, 463, -584, 464, -595, 465, -606, 466, -617, 467, -627, 468, -639, 469, -650, 469, -661, 471, -674, 475, -685, 481]

/** What flat roofs are laid with, seen from above: tiles for a terrace, pale slabs, and red clay. */
const FLOORS = ['#b98462', '#cdb48e', '#a8623f', '#c9bfa9', '#b5704c', '#d6c4a0']
/** The same buildings, with a floor on every flat roof that has no colour of its own. */
const laid = buildings.map((b, i): Building => {
  const roof = b.roof ?? looks[b.like].roof
  return roof.form === 'flat' && !b.roof?.color ? { ...b, roof: { ...roof, color: FLOORS[i % FLOORS.length] } } : b
})

export const monteCarlo: Town = {
  looks,
  buildings: laid,
  walls: [
    // The terraces below the casino, one above another down to the road by the harbour.
    bank(4.4, [-272, 393, -261, 388, -250, 383, -240, 378, -230, 372]),
    bank(5, [-272, 387, -262, 382, -252, 378, -242, 372, -232, 366, -221, 358, -210, 349, -201, 340, -194, 333, -187, 326, -180, 317]),
    bank(5, [-272, 382, -262, 378, -252, 373, -243, 368, -234, 362, -224, 355, -213, 345, -205, 337, -199, 329, -194, 322, -187, 313, -183, 304, -178, 295, -174, 286, -171, 274]),
    bank(3.4, [-126, 229, -132, 242, -135, 255, -142, 267, -148, 279]),
    // Under the bank between the two arms of the hairpin.
    bank(2.8, [-110, 47, -108, 40, -103, 34, -98, 29, -92, 25]),
    // The stone wall on the inside of the road along the harbour, up to Tabac.
    bank(5, HARBOUR),
    // Round the garden in the bend before the square.
    bank(2.6, [-327, 362, -314, 360, -303, 358, -291, 356, -280, 352, -270, 348, -260, 342, -252, 335, -245, 327, -240, 318, -237, 307, -236, 297]),
    // Behind the first corner, where the ravine comes down to the church.
    bank(2.4, [-763, 478, -760, 468, -750, 457, -738, 449, -729, 446]),
  ],
  streets: [
    // The lower houses at the foot of the rock, which leave the palace in sight of the harbour.
    { from: 82, to: 100, within: [-880, 895, -770, 1012], looks: ['old', 'riviera'], walls: [BUTTER, SALMON, OCHRE, CREAM], least: [9, 13] },
    // Beside the palace, and the low houses of the old town on the rock.
    { from: 0, to: 100, within: [-860, 1030, -755, 1110], looks: ['old'], walls: ['#f3e6c4', '#f0dfb6'] },
    { from: 0, to: 100, within: [-1000, 1040, -250, 1500], looks: ['old', 'villa'], walls: [BUTTER, SALMON, OCHRE, ROSE, CREAM], least: [8, 13] },
    { from: 0, to: 6.4, deep: 170, looks: ['flats', 'riviera', 'deco', 'terra', 'loggias'], walls: [CREAM, LEMON, CORAL, OCHRE, APRICOT], least: [19, 31] },
    { from: 0, to: 6.4, looks: ['tower', 'terra', 'riviera', 'flats', 'loggias'], walls: [CREAM, '#dcb48c', WHITE, SALMON, LEMON], least: [14, 34] },
    { from: 6.4, to: 23, side: -1, deep: 150, looks: ['deco', 'riviera', 'terra', 'fins', 'belle'], walls: [CREAM, LEMON, APRICOT, CORAL, '#e7c79a'], least: [20, 34] },
    { from: 6.4, to: 23, looks: ['tower', 'terra', 'flats', 'riviera', 'loggias'], walls: [CREAM, '#dfb78f', WHITE, OCHRE, SALMON], least: [16, 46] },
    // The seven curved blocks in the gardens behind the hotel.
    { from: 23, to: 30, side: -1, deep: 190, looks: ['modern'], walls: ['#e4d8c2', '#d8ccb6'] },
    { from: 23, to: 43, looks: ['loggias', 'terra', 'tower', 'belle', 'fins'], walls: [CREAM, WHITE, '#dfb78f', ROSE], least: [18, 40] },
    { from: 43, to: 66, looks: ['flats', 'loggias'], walls: [WHITE, CREAM], least: [12, 20] },
    // The houses of the harbour quarter.
    { from: 82, to: 90.4, looks: ['old', 'villa'], walls: [BUTTER, SALMON, OCHRE, ROSE, CREAM] },
    { from: 90.4, to: 100, deep: 170, looks: ['old', 'belle', 'loggias', 'flats'], walls: [BUTTER, SALMON, OCHRE, CREAM, ROSE, WHITE], least: [16, 27] },
    { from: 90.4, to: 100, looks: ['old', 'loggias', 'riviera', 'flats'], walls: [BUTTER, SALMON, APRICOT, CREAM, CORAL], least: [13, 24] },
  ],
}
