import type { Balcony, Look, Row } from '../facade-parts'
import type { Window } from '../facade-look'
import type { Building, Town } from '../facades'

/**
 * Baku, walked round the lap. What the buildings look like comes from photographs of each of them
 * on Wikimedia Commons, race pictures and onboard film. House numbers follow the street signs in
 * those photographs. Where no picture was found a building has the look of its street, and `sure`
 * says so. The number in front of a record is its place on the lap in percent, and its side.
 */

const r = (w: Window, h: number, more: Partial<Row> = {}): Row => ({ w, h, ...more })
const iron = (every?: number, wide = 1, from?: number): { balcony: Balcony } => ({ balcony: { every, wide: every ? wide : undefined, from } })
const long = { balcony: {} }
const rail: { balcony: Balcony } = { balcony: { sort: 'stone' } }
const rustic = { finish: 'rustic', course: true } as const

const [GOLD, SAND, CREAM, PALE, GREY, BROWN] = ['#cfae78', '#d3bd92', '#e2d2ab', '#ddd3bd', '#c6bda8', '#b29a74']
const [SLATE, COPPER, WOOD, WHITE] = ['#767d84', '#6fae9f', '#6d4630', '#ebe6da']

const stone: Look = {
  bay: 3.5, wall: SAND, trim: '#ddcba4', frame: '#5b4a3c', finish: 'ashlar', cornice: 0.7, top: 'blocks', topHigh: 1.1, roof: { form: 'flat' },
  rows: [r('shopArch', 4.8, rustic), r('wreath', 4.3, { ...iron(3), course: true }), r('round', 4.1, { posts: 'slim', ...iron(3) })], back: 'bare', flanks: true,
}
const flats: Look = { ...stone, bay: 3.5, wall: PALE, trim: '#e4dcc6', frame: '#e3e0d8', cornice: 1, top: undefined, rows: [r('pillars', 4.6, rustic), r('hood', 3.5, { course: true, ...iron(4) }), r('rect', 3.4, { ...iron(4), course: true }), r('pair', 3.4, { posts: 'slim', ...iron(4) }), r('under', 3.2)] }
const tower: Look = { bay: 3.6, rows: [r('shop', 4.6), r('wide', 3.15), r('porch', 3.15), r('wide', 3.15)], wall: '#d6c7a8', trim: '#e6dcc6', frame: '#4a4b4c', finish: 'render', cornice: 0.5, roof: { form: 'flat' }, back: 'bare' }
const glass: Look = { bay: 4, rows: [r('shop', 5), r('curtain', 3.5)], wall: '#6f8ea8', trim: '#c9d3da', frame: '#45688c', finish: 'panels', cornice: 0, top: 'plain', roof: { form: 'flat' } }
const old: Look = { bay: 3.6, rows: [r('shopLow', 3.6), r('bare', 3.3, { ...iron(3) }), r('round', 3.3)], wall: '#c9ad7b', trim: '#d8c396', frame: '#5b4431', finish: 'lime', cornice: 0.3, roof: { form: 'flat' }, back: 'bare' }
const wall: Look = { bay: 4.8, rows: [r('blank', 6.4), r('slits', 3)], wall: '#c9a872', trim: '#c2a16c', frame: '#3a3026', finish: 'lime', cornice: 0, top: 'merlons', topHigh: 1.35, roof: { form: 'flat', color: '#9b8560' } }

const looks: Record<string, Look> = {
  stone, flats, tower, glass, old, wall,
  /** Two and three storey houses of the oil years. */
  low: { ...stone, wall: '#c9b088', rows: [r('stalls', 4.4, { course: true }), r('wreath', 4.2, { posts: 'slim', ...iron(4) })], topHigh: 0.9 },
  three: { ...stone, wall: '#d0b688', rows: [r('pillars', 4.6, rustic), r('gable', 4.3, { ...iron(4), course: true }), r('rect', 4, { posts: 'slim', ...iron(2) })] },
  mansard: { ...stone, wall: CREAM, top: undefined, cornice: 0.8, roof: { form: 'mansard', h: 3.6, color: SLATE, dormers: 1.5, lean: 1.8, deck: true } },
  /** Broad pillars with leaves at their heads, and between them two arches to a bay. */
  palace: { ...stone, bay: 4.8, trim: '#e6d9b6', cornice: 1.1, top: 'posts', topHigh: 0.9, rows: [r('fan', 5, rustic), r('twin', 4.4, { posts: 'broad', course: true, balcony: { every: 4, sort: 'stone' } }), r('twin', 4.2, { posts: 'broad' })] },
  /** Closed wooden balconies one above the other, as over many streets of the centre. */
  bays: { ...stone, bay: 3.4, wall: '#d0b688', frame: WOOD, cornice: 0.9, top: undefined, rows: [r('stalls', 4.5, rustic), r('hood', 4, { course: true, balcony: { every: 4, sort: 'glazed' } }), r('rect', 3.9, { course: true, balcony: { every: 4, sort: 'glazed' } }), r('round', 3.6, iron(4))] },
  /** Balconies on every floor in the same bays, and carving over the windows between them. */
  rich: { ...stone, bay: 3.3, wall: GOLD, trim: '#e2cd9c', cornice: 1, top: 'blocks', rows: [r('fan', 4.8, rustic), r('wreath', 4.1, { course: true, ...iron(2) }), r('arch', 4, { posts: 'slim', course: true, ...iron(4) }), r('triple', 3.6)] },
  /** Built after the war: a loggia in every third bay, belts between the floors, and a deep cornice. */
  loggias: { ...stone, bay: 3.6, wall: PALE, trim: '#ece4d0', cornice: 1.3, top: undefined, rows: [r('pillars', 4.8, rustic), r('rect', 3.5, { course: true, every: [3, 'arch'], balcony: { every: 3, sort: 'stone' } }), r('pair', 3.4, { every: [3, 'arch'], balcony: { every: 3, sort: 'stone' } }), r('rect', 3.4, { course: true, every: [3, 'arch'], balcony: { every: 3, sort: 'stone' } }), r('triple', 3.3)] },
  /** Tall blocks of the last twenty years that were given old clothes. */
  dressed: { ...tower, wall: CREAM, rows: [r('fan', 5, rustic), r('rect', 3.3, { course: true }), r('wide', 3.2, iron(3)), r('pair', 3.2, { course: true, ...iron(3) }), r('round', 3.3)], cornice: 0.9, finish: 'ashlar', roof: { form: 'mansard', h: 3.4, color: SLATE, dormers: 2, lean: 1.6, deck: true } },
}

const buildings: Building[] = [
  // The square in front of Government House, and the pit straight.
  // 1.4R Government House: stepped golden sandstone, with arcaded towers at its corners.
  {
    at: [208, -112], like: 'stone', sure: 'photo', wall: '#c2a679', trim: '#d3ba8c', frame: '#4c3b2c', bay: 4.4, cornice: 0.6, top: 'spikes', topHigh: 1.5,
    rows: [r('shopArch', 5.5, rustic), r('rect', 3.7), r('rect', 3.7), r('rect', 3.7, { course: true }), r('round', 3.9), r('rect', 3.7), r('small', 3.4, { course: true }), r('triple', 4.6)],
    parts: ([[114, -103], [217, -97], [132, -65], [191, -159]] as const).map((on) => ({
      on, wide: 21, deep: 21, out: 1.4, bay: 5.2, top: 'spikes' as const, topHigh: 2.6, cornice: 0.8,
      rows: [r('shopArch', 5.5, rustic), r('rect', 3.7), r('rect', 3.7), r('rect', 3.7, { course: true }), r('rect', 3.9), r('rect', 3.7), r('openArch', 8, { deep: 2.5, behind: 'round', posts: 'flat', ...rail }), r('openArch', 8, { deep: 3, behind: 'round', posts: 'flat', ...rail }), r('triple', 3.8)],
    })),
  },
  // 96.9L The big hotel: a flat slab of blue glass with a round core that stands above it.
  {
    at: [-101, 66], like: 'glass', sure: 'photo', wall: '#4f80b8', frame: '#35608f', trim: '#dfe5ea', bay: 3.6, rows: [r('shop', 6), ...Array.from({ length: 21 }, () => r('curtain', 3.4)), r('fringe', 3)], topHigh: 2.5,
    parts: [{ on: [-84, 90], wide: 17, sides: 14, out: 3, rows: [r('shop', 6), ...Array.from({ length: 23 }, () => r('curtain', 3.4))], top: 'plain' }],
  },
  // 96.0L Its low wings.
  { at: [-125, 80], like: 'glass', sure: 'part', wall: '#a9b2b8', rows: [r('shop', 5), r('band', 4.2)] },
  { at: [-114, 109], like: 'glass', sure: 'part', wall: '#a9b2b8', rows: [r('shop', 5), r('band', 3.6)] },
  // 94.9L A hotel of nine storeys, cream with bands of windows.
  { at: [-155, 132], like: 'tower', sure: 'photo', wall: '#d9ccb0', bay: 3.6, rows: [r('shop', 5), ...Array.from({ length: 7 }, () => r('pair', 3.3)), r('band', 3.6)], cornice: 0.4, top: 'plain' },
  // 97.4R The shopping hall on the boulevard, low under a silver roof.
  { at: [-75, 214], like: 'glass', sure: 'photo', wall: '#aeb6ba', frame: '#5f7f88', bay: 5, rows: [r('shop', 5.5), r('curtain', 4.6), r('curtain', 4.6)], roof: { form: 'hip', h: 6, color: '#a4abb0', lean: 14 } },

  // Turn one and Pushkin Street.
  // 7.1R Sixteen storeys of flats round a yard, dressed in stone.
  { at: [433, -242], like: 'dressed', sure: 'photo', wall: '#c9b38c', rows: [r('shopArch', 5, rustic), r('rect', 3.4), ...Array.from({ length: 11 }, (_, i) => r(i % 3 === 1 ? 'porch' : 'wide', 3.15)), r('round', 3.6)], top: 'blocks', roof: { form: 'flat' } },
  // 8.5R
  { at: [382, -298], like: 'tower', sure: 'street', rows: [r('shop', 4.6), ...Array.from({ length: 7 }, (_, i) => r(i % 2 ? 'porch' : 'wide', 3.15))] },
  // 9.2R, 10.5R Long blocks of the fifties, five storeys of pale stone over shops.
  { at: [275, -349], like: 'flats', sure: 'photo', wall: '#d6c8a9' },
  { at: [327, -420], like: 'flats', sure: 'photo', wall: '#cfc0a0', rows: [r('shopArch', 4.8, rustic), r('rect', 3.4, iron(4)), r('hood', 3.4), r('rect', 3.4, iron(3)), r('under', 2.6)] },
  // 9.6L
  { at: [204, -283], like: 'tower', sure: 'part', wall: '#cdb994', rows: [r('shop', 4.8), ...Array.from({ length: 7 }, (_, i) => r(i % 3 ? 'wide' : 'porch', 3.15))] },

  // Khagani Street.
  // 10.6L, 11.0L
  { at: [239, -334], like: 'loggias', sure: 'part', wall: '#d2c19c', rows: [r('pillars', 4.4, rustic), r('hood', 3.4, { course: true, ...iron(3) }), r('rect', 3.3, { posts: 'slim', ...iron(3) }), r('small', 3)] },
  { at: [176, -330], like: 'flats', sure: 'part', wall: CREAM },
  // 11.5R, 11.6R
  { at: [201, -379], like: 'bays', sure: 'street', rows: [r('stalls', 4.4, rustic), r('hood', 4.2, { balcony: { every: 4, sort: 'glazed' } })] },
  { at: [75, -373], like: 'three', sure: 'part', wall: '#c4ae86', rows: [r('stalls', 4.6, rustic), r('wreath', 4, { course: true, ...iron(3) }), r('round', 3.7, { posts: 'slim', ...iron(3) })] },
  // 12.8L Slabs of twelve storeys behind shops of three.
  { at: [116, -307], like: 'palace', sure: 'street', wall: PALE },
  { at: [124, -278], like: 'tower', sure: 'part', rows: [r('shop', 4.6), ...Array.from({ length: 11 }, (_, i) => r(i % 2 ? 'porch' : 'strip', 3.1))] },
  { at: [47, -280], like: 'bays', sure: 'street', wall: '#cdbb98', rows: [r('fan', 4.6, rustic), r('hood', 4.3, { course: true, balcony: { every: 4, sort: 'glazed' } }), r('rect', 4, { balcony: { every: 4, sort: 'glazed' } })] },
  { at: [66, -258], like: 'tower', sure: 'part', wall: '#cfc6b4', rows: [r('shop', 4.6), ...Array.from({ length: 11 }, (_, i) => r(i % 2 ? 'porch' : 'strip', 3.1))] },
  // 14.2L
  { at: [-8, -256], like: 'tower', sure: 'part', wall: '#cbb792', rows: [r('shop', 4.8, rustic), ...Array.from({ length: 7 }, (_, i) => r(i % 3 ? 'wide' : 'porch', 3.15))] },
  { at: [13, -206], like: 'tower', sure: 'street', rows: [r('shop', 4.8), ...Array.from({ length: 7 }, (_, i) => r(i % 3 ? 'wide' : 'porch', 3.15))] },
  // 14.4R Number 47: four storeys of grey-beige stone, with a small dome on its corner turret.
  {
    at: [48, -326], like: 'stone', sure: 'photo', wall: '#c8b996', trim: '#d8ccae', frame: '#6b4a34', bay: 3.3, rows: [r('shop', 4.6, rustic), r('rect', 4, { ...iron(3), course: true }), r('hood', 3.9), r('round', 3.6)], topHigh: 0.9,
    parts: [{ on: [30, -306], wide: 6, sides: 10, out: 1.6, rows: [r('shop', 4.6), r('round', 4), r('round', 3.9), r('round', 3.6), r('round', 3.2)], roof: { form: 'dome', h: 3.2, color: '#6d7c8c', spike: 2 } }],
  },
  // 14.4R The office tower behind it: a grid of white frames with dark glass.
  { at: [25, -360], like: 'glass', sure: 'photo', wall: '#dfe2e2', trim: '#e9ebea', frame: '#2f4257', bay: 3.4, rows: [r('shop', 5), ...Array.from({ length: 17 }, () => r('office', 3.5)), r('curtain', 4)] },
  // 14.4R, 15.6R The low houses in front of it.
  { at: [13, -322], like: 'rich', sure: 'part', rows: [r('stalls', 4.2, rustic), r('wreath', 3.6, { course: true, ...iron(3) }), r('round', 3.4)] },
  { at: [-19, -298], like: 'low', sure: 'photo', wall: '#c7b591', rows: [r('shopArch', 4.5, rustic), r('arch', 4.6, iron(4))] },
  { at: [-21, -337], like: 'three', sure: 'part', rows: [r('fan', 4.6, rustic), r('arch', 4.2, { posts: 'slim' })] },
  { at: [-50, -320], like: 'low', sure: 'part' },
  // 16.6R A school of the thirties.
  { at: [-118, -282], like: 'flats', sure: 'photo', wall: '#d5c7a8', bay: 3.8, rows: [r('rect', 3.8, rustic), r('wide', 3.7), r('wide', 3.7), r('wide', 3.6)] },
  // 17.1R to 18.9R Old houses with wooden balconies.
  { at: [-148, -247], like: 'low', sure: 'photo', wall: '#bfa680', rows: [r('shop', 4.2), r('gable', 4.2, { balcony: { every: 4, wide: 2, sort: 'glazed' } })], frame: WOOD },
  { at: [-189, -230], like: 'low', sure: 'part', wall: '#cbb48b', frame: WOOD },
  { at: [-219, -217], like: 'three', sure: 'photo', wall: '#c2ab84', frame: WOOD, rows: [r('shop', 4), r('rect', 3.7, { balcony: { every: 3, sort: 'glazed' } }), r('rect', 3.6, iron(3))] },
  { at: [-246, -203], like: 'low', sure: 'part', wall: '#c8b48c' },
  // 17.2L to 20L Houses across from the garden.
  { at: [-88, -211], like: 'low', sure: 'part', wall: '#cdb88f', rows: [r('fan', 4.4, rustic), r('wreath', 4.4, { posts: 'slim', ...iron(3) })] },
  { at: [-168, -174], like: 'bays', sure: 'street', rows: [r('shopArch', 4.4, rustic), r('gable', 4.2, { balcony: { every: 3, sort: 'glazed' } })] },
  { at: [-200, -183], like: 'low', sure: 'part', wall: '#d4c19a' },
  { at: [-259, -155], like: 'palace', sure: 'street', wall: '#c9b58f', rows: [r('fan', 4.6, rustic), r('twin', 4.2, { posts: 'broad' })] },
  { at: [-293, -113], like: 'low', sure: 'street' },
  // 19.5R Number 33: ochre, with arched loggias, little columns and a curved pediment.
  {
    at: [-275, -197], like: 'stone', sure: 'photo', wall: '#c99e58', trim: '#d9b67a', frame: WOOD, bay: 3.4, rows: [r('shopArch', 4.6, rustic), r('arch', 4, iron(3)), r('arch', 3.9, { posts: 'round' }), r('arches', 3.5)],
    parts: [{ on: [-267, -185], wide: 9, from: 4, out: 0.3, gable: ['arch', 3.4] }],
  },
  // 20.1R Number 31: two storeys, its corner cut off under a peaked gable.
  {
    at: [-314, -184], like: 'low', sure: 'photo', wall: '#b59c77', trim: '#c9b48e', rows: [r('shop', 4.8, rustic), r('gable', 4.7, iron(4))], topHigh: 1.1,
    parts: [{ on: [-292, -174], wide: 7, from: 2, out: 0.3, gable: ['peak', 2.8] }],
  },
  // 19.9R The song theatre: four columns under a gable.
  {
    at: [-316, -219], like: 'stone', sure: 'photo', wall: '#c4bba4', bay: 3.6, rows: [r('door', 5.4, rustic), r('round', 5)],
    parts: [{ on: [-298, -225], wide: 15, deep: 3, out: 2.4, bay: 3.6, rows: [r('openPosts', 10.4, { behind: 'round', deep: 2.6 })], gable: ['peak', 3.4] }],
  },
  // 21.1R The national library: tall pointed loggias over a plain base, a wide eave above.
  {
    at: [-382, -163], like: 'flats', sure: 'photo', wall: '#cdbb93', trim: '#dccda8', bay: 4.2, cornice: 1.3, top: undefined, rows: [r('rect', 4.6, rustic), r('hood', 4.2, { course: true }), r('openMoor', 7.4, { deep: 2.2, behind: 'pair', posts: 'round' })], roof: { form: 'hip', h: 2, lean: 7, color: '#9a8f80', finish: 'tiles' },
    parts: [{ on: [-372, -133], wide: 17, deep: 8, out: 2.2, bay: 5.4, rows: [r('door', 5.4), r('openMoor', 10.4, { deep: 3, behind: 'moor' }), r('small', 3)], cornice: 1.3 }],
  },
  // 22.4R The corner of the writers, the composers and the flats beside them.
  {
    at: [-481, -102], like: 'mansard', sure: 'photo', wall: '#dcc083', trim: WHITE, frame: WOOD, bay: 3.6, rows: [r('shopArch', 5, rustic), r('arch', 4.4, iron(3)), r('pair', 4.2, iron(3)), r('rect', 3.8)], roof: { form: 'mansard', h: 3.8, color: '#7c4038', dormers: 1.5, lean: 2 },
    parts: [
      { on: [-440, -107], wide: 15, deep: 3, out: 1.6, bay: 3.75, rows: [r('shopArch', 5, rustic), r('openPosts', 8.6, { deep: 1.5, behind: 'pair' }), r('rect', 3.8)], wall: '#e0c274', gable: ['peak', 3.2] },
      { on: [-498, -83], wide: 7, sides: 12, out: 1.5, rows: [r('shopArch', 5), r('openThree', 4.4), r('openThree', 4.2), r('round', 3.8), r('round', 3)], roof: { form: 'dome', h: 3, color: '#7c4038', spike: 2 } },
      { on: [-540, -66], wide: 8, out: 1, deep: 4, rows: [r('shopArch', 5), r('glazed', 4.4), r('glazed', 4.2), r('rect', 3.8)] },
    ],
  },

  // Turn three and Bulbul Avenue.
  // 25.1R The artists' union: five storeys that turn the corner in one curve, open balconies all round.
  { at: [-589, -69], like: 'flats', sure: 'photo', wall: '#a99c84', trim: '#e6e1d4', bay: 3.8, cornice: 1.3, rows: [r('shop', 4.6), r('openPosts', 3.4, { deep: 1.7, behind: 'wide', ...rail }), r('openPosts', 3.4, { deep: 1.7, behind: 'wide', ...rail }), r('openPosts', 3.4, { deep: 1.7, behind: 'wide', ...rail }), r('strip', 3, { wall: '#e3ddcd' })] },
  { at: [-615, -40], like: 'flats', sure: 'photo', wall: '#a99c84', trim: '#e6e1d4', rows: [r('shop', 4.6), r('wide', 3.4, iron(2)), r('wide', 3.4, iron(2)), r('wide', 3.4, iron(2)), r('strip', 3, { wall: '#e3ddcd' })] },
  { at: [-622, -89], like: 'flats', sure: 'photo', wall: '#cbb37e', cornice: 1.1, rows: [r('shop', 4.6, { posts: 'flat' }), r('rect', 3.4, iron(2)), r('rect', 3.4, iron(2)), r('rect', 3.4, iron(2)), r('rect', 3.4)] },
  // 25.2R Number 14: golden stone, an attic over the cut corner, balconies on every floor.
  ...([[-569, 6], [-606, 12]] as [number, number][]).map((at, i): Building => ({
    at, like: 'three', sure: 'photo', wall: GOLD, trim: '#dfc89a', frame: WOOD, rows: [r('shop', 4.6, rustic), r('hood', 4, { ...iron(3), course: true }), r('gable', 3.9, iron(3))],
    parts: i ? [] : [{ on: [-571, -20], wide: 8, from: 3, out: 0.2, gable: ['steps', 2.6] }],
  })),
  // 26.6R Number 10: round gables on the roof and a grey bell over the turret.
  {
    at: [-584, 58], like: 'three', sure: 'photo', wall: '#d2bb8c', rows: [r('shop', 4.5, rustic), r('gable', 4, { ...iron(4), course: true }), r('rect', 3.8, iron(3))], topHigh: 0.8,
    parts: [
      { on: [-545, 52], wide: 7, from: 3, out: 0.2, gable: ['arch', 3.2] }, { on: [-540, 80], wide: 6, from: 3, out: 0.2, gable: ['arch', 3] },
      { on: [-552, 35], wide: 5, sides: 8, from: 3, out: -2, rows: [r('round', 3)], roof: { form: 'bell', h: 3.6, color: SLATE, spike: 2 } },
    ],
  },
  // 26.9L Number 8: two storeys of brown stone, a gable over the gate and an arched attic at the corner.
  {
    at: [-494, 89], like: 'low', sure: 'photo', wall: '#a98f6c', trim: '#bfa682', bay: 3.4, rows: [r('rect', 4.8, rustic), r('arch', 5, iron(5))], topHigh: 0.9,
    parts: [
      { on: [-499, 92], wide: 7.5, deep: 2, out: 0.8, bay: 3.7, rows: [r('door', 4.8), r('openArch', 5, { deep: 1.2, behind: 'round', ...rail })], gable: ['peak', 2.4] },
      { on: [-515, 56], wide: 7, from: 2, out: 0.1, gable: ['arch', 2.8] },
    ],
  },
  // 27.0R Number 11: four pale storeys full of iron balconies.
  { at: [-609, 116], like: 'flats', sure: 'photo', wall: '#d8c79f', bay: 3.3, cornice: 1, rows: [r('shopArch', 4.8, rustic), r('rect', 3.8, iron(2)), r('hood', 3.7, iron(2)), r('round', 3.6, iron(2))] },
  // 28.2L The white hotel with a great ring for a window, and its cream neighbour with rounded gables.
  {
    at: [-465, 73], like: 'dressed', sure: 'photo', wall: '#e6e8ea', trim: '#f0f1f1', frame: '#5e7f9f', bay: 3.4, finish: 'render', rows: [r('shopArch', 5), r('arches', 3.6), ...Array.from({ length: 6 }, (_, i) => r(i % 2 ? 'round' : 'wide', 3.3)), r('bull', 3.2)], roof: { form: 'mansard', h: 3, color: '#8fa0ae', lean: 1.6 },
    parts: [{ on: [-492, 60], wide: 13, from: 9, out: 0.4, gable: ['arch', 6.5] }],
  },
  {
    at: [-451, 134], like: 'dressed', sure: 'photo', wall: '#e0cfa2', trim: '#ecdfbd', frame: '#7a4d36', bay: 3.3, cornice: 1,
    rows: [r('shopArch', 5.2, rustic), r('rect', 3.6, { course: true, ...rail }), r('rect', 3.3, { posts: 'flat' }), r('rect', 3.3, { posts: 'flat' }), r('rect', 3.3, { posts: 'flat' }), r('rect', 3.3, { posts: 'flat' }), r('rect', 3.3, { posts: 'flat', course: true }), r('under', 3)],
    roof: { form: 'mansard', h: 3.2, color: COPPER, dormers: 3, lean: 2 },
    parts: [{ on: [-476, 145], wide: 15, deep: 5, out: 0.9, from: 1, bay: 3.75, gable: ['arch', 6] }, { on: [-444, 150], wide: 14, deep: 4, out: 0.8, from: 1, bay: 3.5, gable: ['arch', 5.6] }],
  },

  // Zarifa Aliyeva Avenue.
  // 28.2L The ministry: thirteen bays of pale stone with little round gables.
  { at: [-389, 71], like: 'flats', sure: 'photo', wall: '#cfc7b4', rows: [r('rect', 4.4, rustic), r('hood', 4, { course: true }), r('rect', 3.8), r('round', 3.6)], top: 'blocks' },
  { at: [-420, 116], like: 'flats', sure: 'photo', wall: '#cbc5b6', rows: [r('rect', 4.4, rustic), r('hood', 4, { course: true }), r('rect', 3.8), r('round', 3.6)], parts: [{ on: [-431, 109], wide: 8, from: 4, out: 0.2, gable: ['arch', 2.8] }] },
  // 28.9R Number 31: balconies one above the other on the cut corner.
  {
    at: [-508, 164], like: 'flats', sure: 'photo', wall: '#d4c59f', bay: 3.4, cornice: 0.9, rows: [r('shop', 4.6, rustic), r('rect', 3.6, iron(4)), r('rect', 3.5, iron(3)), r('hood', 3.5, iron(4)), r('small', 3)],
    parts: [{ on: [-494, 169], wide: 5.5, out: 1.2, deep: 3, bay: 2.6, rows: [r('door', 4.6), r('rect', 3.6, long), r('rect', 3.5, long), r('rect', 3.5, long), r('rect', 3, long)], gable: ['steps', 2.2] }],
  },
  // 29.6L, 30.8L Neftchilar 127: plain stone and many iron balconies.
  { at: [-504, 253], like: 'flats', sure: 'photo', wall: '#cdb98f', rows: [r('shop', 4.6, rustic), r('rect', 3.6, iron(3)), r('rect', 3.5, iron(2)), r('rect', 3.5, iron(3)), r('small', 2.8)] },
  { at: [-550, 241], like: 'flats', sure: 'photo', wall: '#c9b68f', rows: [r('shop', 4.6, rustic), r('rect', 3.6, iron(2)), r('hood', 3.5, iron(3)), r('rect', 3.5, iron(2))] },
  // 30.6R Number 29: pale yellow, with an attic over the corner.
  {
    at: [-601, 201], like: 'three', sure: 'photo', wall: '#dccb9c', rows: [r('shop', 4.5, rustic), r('hood', 3.9, { ...iron(3), course: true }), r('rect', 3.8, iron(3))],
    parts: [{ on: [-586, 221], wide: 6, out: 1, deep: 3, bay: 2.8, rows: [r('door', 4.5), r('rect', 3.9, long), r('rect', 3.8, long)], gable: ['steps', 2.8] }],
  },
  // 31.6L The marine academy: big arched windows on two floors, pairs of columns at its corners.
  { at: [-600, 260], like: 'stone', sure: 'photo', wall: '#c8b793', trim: '#d9cbaa', bay: 3.9, cornice: 0.9, top: 'plain', topHigh: 0.8, rows: [r('wide', 4.5, rustic), r('arch', 4.6, { posts: 'round', ends: ['arch'] }), r('arch', 4.4, { course: true, ...iron(4) }), r('rect', 3.6)] },
  // 31.9R, 32.5R Number 23: five pale storeys over arched shops.
  ...([[-664, 210], [-681, 249]] as [number, number][]).map((at): Building => ({ at, like: 'flats', sure: 'photo', wall: '#ddd2b8', trim: WHITE, rows: [r('shopArch', 4.8, rustic), r('hood', 3.7, iron(3)), r('rect', 3.6, { balcony: { every: 3, sort: 'stone' } }), r('rect', 3.5, iron(3)), r('rect', 3.2)], top: 'posts', topHigh: 0.9 })),
  // 32.9L The museum centre: long and low, behind eight white columns.
  {
    at: [-700, 327], like: 'stone', sure: 'photo', wall: '#d5c6a1', trim: '#e8dfc9', bay: 4.2, cornice: 1, top: 'plain', topHigh: 1.2, rows: [r('rect', 4.4, rustic), r('hood', 4.6), r('rect', 4.2)],
    parts: [{ on: [-712, 302], wide: 28, deep: 4, out: 3.4, bay: 4, rows: [r('rect', 4.4, rustic), r('openPosts', 8.8, { deep: 3, behind: 'round' })], gable: ['peak', 3.6] }, { on: [-690, 352], wide: 28, deep: 4, out: 3.4, bay: 4, rows: [r('rect', 4.4, rustic), r('openPosts', 8.8, { deep: 3, behind: 'round' })] }],
  },
  // 32.9R, 33.0R Number 21: five storeys, small balconies, a balustrade on top.
  ...([[-700, 230], [-703, 260]] as [number, number][]).map((at): Building => ({ at, like: 'flats', sure: 'photo', wall: '#d9ceb6', rows: [r('shop', 4.6, rustic), r('hood', 3.7, { course: true }), r('rect', 3.5, iron(3)), r('rect', 3.5, iron(2)), r('rect', 3.3)], top: 'posts', topHigh: 1 })),
  // 33.5R Number 19: a dark dome over the corner, grey roofs along both streets.
  ...([[-725, 274], [-749, 289], [-760, 271]] as [number, number][]).map((at, i): Building => ({
    at, like: 'mansard', sure: 'photo', wall: '#d8cbae', rows: [r('shop', 4.6, rustic), r('rect', 3.8, iron(3)), r('arch', 3.8, iron(4)), r('round', 3.6)], roof: { form: 'mansard', h: 3.2, color: '#596069', dormers: 1.5, lean: 1.8 },
    parts: i ? [] : [{ on: [-716, 283], wide: 7.5, sides: 10, out: 1.8, rows: [r('shop', 4.6), r('round', 3.8), r('round', 3.8), r('round', 3.6), r('arch', 3.8)], roof: { form: 'dome', h: 3.8, color: '#3f4b63', spike: 2.4 } }],
  })),
  // 34.0R Number 17.
  { at: [-813, 297], like: 'rich', sure: 'part', wall: '#cdb98f', rows: [r('fan', 4.6, rustic), r('wreath', 4.3, { course: true, ...iron(3) }), r('round', 4, { posts: 'slim', ...iron(3) })] },
  // 35.4R, 36.5R Neftchilar 121: cream, a curved attic over the corner, then a long lower wing.
  {
    at: [-791, 387], like: 'stone', sure: 'photo', wall: CREAM, trim: '#efe5cb', rows: [r('shopArch', 4.6, rustic), r('hood', 3.9, iron(3)), r('gable', 3.8, { course: true }), r('rect', 3.4)],
    parts: [{ on: [-776, 392], wide: 8, from: 4, out: 0.3, gable: ['scroll', 3.6] }],
  },
  { at: [-817, 397], like: 'stone', sure: 'photo', wall: CREAM, trim: '#efe5cb', rows: [r('shopArch', 4.6, rustic), r('hood', 3.9, iron(3)), r('round', 3.6)] },
  { at: [-847, 430], like: 'stone', sure: 'photo', wall: '#dfcfa8', rows: [r('shopArch', 4.6, rustic), r('hood', 3.9, iron(3)), r('rect', 3.5)] },
  // 37.5R The musical theatre: pale stone, tall flat pillars, a small dome over its cut corner.
  {
    at: [-898, 460], like: 'stone', sure: 'photo', wall: '#d2cbbb', trim: '#e0dacb', frame: '#5a5f63', bay: 4, cornice: 1, rows: [r('round', 5.2, { ...rustic, every: [4, 'door'] }), r('gable', 4.4, { posts: 'flat', ...iron(3) }), r('arch', 4.4, { posts: 'flat', course: true }), r('bull', 3)], top: 'posts', topHigh: 1,
    parts: [{ on: [-868, 463], wide: 8, sides: 8, out: 1, rows: [r('door', 5.2), r('arch', 4.4), r('arch', 4.4), r('bull', 3), r('round', 2.6)], roof: { form: 'dome', h: 3.8, color: '#8a9298', spike: 2.6 } }],
  },
  // 38.9R, 40.2R Neftchilar 111 to 113: golden stone, round corner turrets, a big arched gable amid grey roofs.
  { at: [-952, 510], like: 'stone', sure: 'part', wall: '#cdb384', rows: [r('shopArch', 4.6, rustic), r('wreath', 4, { posts: 'slim', ...iron(3) })] },
  {
    at: [-982, 534], like: 'mansard', sure: 'photo', wall: GOLD, trim: '#ddc592', bay: 3.4, rows: [r('shopArch', 5, rustic), r('arch', 4.1, { posts: 'flat', ...iron(3) }), r('hood', 3.9, { posts: 'flat' }), r('round', 3.6, { posts: 'flat' })], roof: { form: 'mansard', h: 3.8, color: SLATE, dormers: 1.2, lean: 2 },
    parts: [
      { on: [-971, 541], wide: 5.5, sides: 10, out: 1.6, roof: { form: 'cone', h: 4.5, color: SLATE, spike: 2 }, rows: [r('shopArch', 5), r('round', 4.1), r('round', 3.9), r('round', 3.6), r('small', 2.6)] },
      { on: [-989, 552], wide: 9, from: 4, out: 0.4, gable: ['arch', 6] },
    ],
  },
  { at: [-1015, 517], like: 'mansard', sure: 'photo', wall: GOLD, trim: '#ddc592', bay: 3.4, rows: [r('shopArch', 5, rustic), r('arch', 4.1, iron(3)), r('hood', 3.9), r('round', 3.6)] },
  { at: [-978, 489], like: 'mansard', sure: 'part', wall: '#cbb283' },

  // The climb: Aziz Aliyev Street and the old wall.
  // 42.5L Number 1: a round corner with a loggia of columns, bull's eyes in a metal roof.
  {
    at: [-1095, 632], like: 'mansard', sure: 'photo', wall: GOLD, trim: '#dfc99a', frame: WOOD, bay: 3.6, rows: [r('shop', 4.6, rustic), r('arch', 4.2, { ...long, course: true }), r('arch', 4), r('rect', 3.5)], roof: { form: 'mansard', h: 3.2, color: '#707880', dormers: 1.4, lean: 1.8 },
    parts: [{ on: [-1090, 618], wide: 10, sides: 14, out: 2.6, bay: 2.3, rows: [r('door', 4.6), r('openPosts', 8.2, { deep: 1.4, behind: 'round' }), r('round', 3.5)], roof: { form: 'dome', h: 3, color: '#707880' } }],
  },
  // 42.5L Number 3: cream, with two brown wooden bays that are two storeys high.
  {
    at: [-1113, 594], like: 'three', sure: 'photo', wall: CREAM, trim: '#efe4c6', frame: '#7a4a2e', bay: 3.3, rows: [r('shopArch', 4.8, rustic), r('hood', 4, { course: true }), r('arch', 3.9)], topHigh: 0.8,
    parts: ([[-1101, 600], [-1107, 582]] as const).map((on) => ({ on, wide: 4.4, from: 1, out: 1.2, deep: 2, bay: 2.2, rows: [r('glazed', 3.9), r('glazed', 3.5)], cornice: 0.3 })),
  },
  // 43.0L, 43.6L
  { at: [-1117, 570], like: 'three', sure: 'photo', wall: '#d8c190', rows: [r('shop', 4.6, rustic), r('hood', 3.9, iron(2)), r('round', 3.8)] },
  { at: [-1125, 556], like: 'three', sure: 'photo', wall: '#d9c8a2', frame: WOOD, rows: [r('shopArch', 4.6, rustic), r('gable', 3.9, { balcony: { every: 3, sort: 'glazed' } }), r('rect', 3.7, iron(2))] },
  // 45.2L Numbers 9 to 19: a base of big stones with a fan of glass over each shop and lamps on iron arms,
  // then arched windows in pairs over sunk panels, between broad pillars with leaves at their heads.
  {
    at: [-1136, 505], like: 'stone', sure: 'photo', wall: '#cbb488', trim: '#ebdfbf', frame: '#4a3a2e', bay: 4.7, cornice: 1.2,
    rows: [r('fan', 5.2, { ...rustic, posts: 'flat', lamps: 2, middle: 'portal' }), r('twin', 4.6, { posts: 'broad', course: true, balcony: { every: 5, sort: 'stone', people: true } }), r('twin', 4.4, { posts: 'broad' })], top: 'posts', topHigh: 0.9,
    parts: [{ on: [-1137, 527], wide: 5, out: 0.5, deep: 3, bay: 2.5, gable: ['arch', 2.6] }, { on: [-1129, 487], wide: 5, out: 0.5, deep: 3, bay: 2.5, gable: ['arch', 2.6] }],
  },
  // 43.4R The house at the tip: a round tower ringed by balconies, with a white bell turret.
  {
    at: [-1101, 525], like: 'stone', sure: 'photo', wall: '#d6c08f', trim: '#e6d8b4', bay: 3.3, rows: [r('shop', 4.6, rustic), r('hood', 3.8, iron(3)), r('rect', 3.7, iron(3)), r('round', 3.5)],
    parts: [{ on: [-1100, 551], wide: 8, sides: 14, out: 1.6, bay: 2.5, rows: [r('shop', 4.6), r('round', 3.8, { balcony: { people: true } }), r('round', 3.7, { balcony: { people: true } }), r('round', 3.5, long), r('openArch', 2.6, { behind: 'blank', deep: 1 })], roof: { form: 'bell', h: 3.8, color: '#dcd8cd', spike: 2.6 } }],
  },
  { at: [-1075, 525], like: 'stone', sure: 'part', wall: '#d6c08f', rows: [r('shop', 4.6, rustic), r('hood', 3.8, iron(3)), r('rect', 3.7, iron(3)), r('round', 3.5)] },
  // 44.9R Number 6: pale, with groups of balconies that are brown underneath.
  { at: [-1109, 496], like: 'stone', sure: 'photo', wall: '#ddd2ba', frame: '#5c4433', bay: 3.2, rows: [r('shop', 4.6, rustic), r('rect', 3.7, { balcony: { every: 4, wide: 3, people: true } }), r('rect', 3.6, { balcony: { every: 4, wide: 3, people: true } }), r('rect', 3.4)] },
  { at: [-1084, 482], like: 'loggias', sure: 'street', wall: '#d3c39d' },
  // 45.2R The old cinema: blunt battlements, brown louvres in tall windows.
  ...([[-1133, 415], [-1137, 409]] as [number, number][]).map((at): Building => ({ at, like: 'stone', sure: 'photo', wall: '#cfb98c', trim: '#d8c69c', frame: '#6a4630', bay: 3.8, cornice: 0.5, top: 'teeth', topHigh: 1.5, rows: [r('door', 4.6, rustic), r('fins', 4.6, { posts: 'flat' }), r('small', 3.2, { posts: 'flat' })] })),
  // 46.0R Numbers 23 to 27: arched upper windows, small balconies with people on them, and creeper round the narrow end.
  {
    at: [-1170, 394], like: 'stone', sure: 'photo', wall: '#d8d0bd', trim: '#e6e0d0', bay: 3.2, cornice: 0.8,
    rows: [r('shopArch', 4.6, rustic), r('rect', 3.7, { balcony: { every: 3, wide: 2, people: true } }), r('arch', 3.8, { balcony: { every: 3, wide: 2, people: true } }), r('round', 3.6, { balcony: { every: 3, people: true } })],
    creeper: { from: [-1169, 417], to: [-1156, 404], high: 13.2, greens: ['#4c6b33', '#567739', '#43602d', '#5f8140'] },
  },
  // 46.9R The constitutional court: five storeys, tall arches under a row of small windows.
  { at: [-1210, 389], like: 'stone', sure: 'photo', wall: '#d3c49c', trim: '#dfd3b2', frame: '#4d4a46', bay: 3.8, cornice: 0.9, top: 'plain', topHigh: 0.8, rows: [r('wide', 4.6, { ...rustic, middle: 'door' }), r('rect', 3.6, { course: true, balcony: { every: 6, wide: 3, people: true } }), r('rect', 3.5), r('arch', 4.4), r('small', 2.9)] },

  // 48R The trade unions. No clear picture was found.
  { at: [-1222, 358], like: 'flats', sure: 'street', wall: '#cdbd97', rows: [r('rect', 4.6, { ...rustic, middle: 'door' }), r('hood', 3.9, { posts: 'broad', course: true }), r('pair', 3.7, { posts: 'broad' }), r('round', 3.6, { posts: 'broad' })], bay: 4, cornice: 1.1, top: 'posts' },
  // 48.0R The literature museum: tiles, six tall pointed niches with statues, and an open gallery above.
  ...([[-1231, 301], [-1202, 299]] as [number, number][]).map((at): Building => ({
    at, like: 'stone', sure: 'photo', wall: '#c5bc9c', trim: '#7fa9a8', frame: '#3b4b50', bay: 5, cornice: 0.8, top: 'spikes', topHigh: 1.2,
    rows: [r('shop', 4.8, { finish: 'ashlar' }), r('openMoor', 7.2, { deep: 1.4, behind: 'blank', finish: 'tiles' }), r('openThree', 4, { deep: 1.6, behind: 'bare' })],
  })),

  // Istiglaliyyat Street.
  // 51.4R Seven storeys with three arches at the door and five rows of loggias over them.
  {
    at: [-1389, 372], like: 'flats', sure: 'photo', wall: '#d6bfa0', trim: '#e3d1b4', bay: 3.6, cornice: 1.3, rows: [r('shopArch', 5, rustic), r('rect', 3.6, iron(4)), r('rect', 3.5), r('wide', 3.5, iron(3)), r('rect', 3.5), r('wide', 3.5, iron(3)), r('small', 3)],
    parts: [{ on: [-1411, 392], wide: 16, deep: 5, out: 1.6, bay: 5.3, rows: [r('openArch', 6.4, { deep: 3, behind: 'door' }), ...Array.from({ length: 5 }, () => r('openPosts', 3.45, { deep: 1.6, behind: 'pair', ...rail })), r('triple', 3.4)] }],
  },
  // 51.4R, 52.2R
  { at: [-1485, 395], like: 'low', sure: 'part', wall: '#cdb88f', rows: [r('stalls', 4.6, rustic), r('wreath', 4, { course: true, ...iron(3) }), r('round', 3.6, { posts: 'slim' })] },
  { at: [-1508, 403], like: 'bays', sure: 'street', rows: [r('fan', 4.4, rustic), r('hood', 4.2, { balcony: { every: 4, sort: 'glazed' } })] },
  // 52.0L The Ismailiyya palace: Venetian gothic in golden stone.
  {
    at: [-1442, 467], like: 'stone', sure: 'photo', wall: '#cfb27c', trim: '#dcc392', frame: '#5b4430', bay: 5, cornice: 0.9, top: 'spikes', topHigh: 2.2,
    rows: [r('shopArch', 5.6, rustic), r('gothic', 7.2, { course: true, ...rail }), r('leaf', 3.6)],
    parts: ([[-1470, 443], [-1440, 430]] as const).map((on) => ({ on, wide: 10, deep: 5, out: 1.3, bay: 5, rows: [r('shopArch', 5.6, rustic), r('gothic', 7.2, rail), r('gothic', 4.4)], gable: ['peak', 4.2] as ['peak', number] })),
  },
  // 52.6L The institute of manuscripts: striped stone, five tall arches in the middle.
  {
    at: [-1518, 498], like: 'stone', sure: 'photo', wall: '#cfae70', trim: '#dcc48f', finish: 'striped', bay: 4.2, cornice: 0.8, top: 'teeth', topHigh: 0.8, rows: [r('rect', 5.4, { finish: 'striped', course: true }), r('moor', 6.2, { finish: 'striped' })],
    parts: [{ on: [-1509, 470], wide: 20, deep: 6, out: 1.8, bay: 4, rows: [r('rect', 5.4, { finish: 'striped', middle: 'portal' }), r('arch', 7, rail)] }],
  },
  // 52.6R to 53.4R Numbers 45, 43: cream, with wooden verandas at the corner.
  {
    at: [-1532, 436], like: 'three', sure: 'photo', wall: '#d2bf97', frame: WOOD, rows: [r('shop', 4.5, rustic), r('hood', 4, iron(3)), r('rect', 3.8)],
    parts: [{ on: [-1524, 455], wide: 5, from: 1, out: 1.2, deep: 2, bay: 2.5, rows: [r('glazed', 4), r('glazed', 3.4)], gable: ['steps', 2.4] }],
  },
  { at: [-1550, 452], like: 'three', sure: 'photo', wall: CREAM, rows: [r('shop', 4.5, rustic), r('hood', 4, iron(2)), r('rect', 3.8, iron(2))] },
  { at: [-1563, 457], like: 'three', sure: 'photo', wall: CREAM, rows: [r('shop', 4.5, rustic), r('hood', 4, iron(2)), r('rect', 3.8, iron(2))] },
  // 53.5L The university of economics: a round corner with five great arches, two spikes on its attic.
  {
    at: [-1593, 543], like: 'stone', sure: 'photo', wall: '#d2c7ac', trim: '#e2dac5', bay: 3.9, cornice: 1, top: 'posts', topHigh: 1, rows: [r('rect', 4.8, rustic), r('hood', 4.4, { course: true }), r('round', 4.6, { posts: 'flat' })],
    parts: [{ on: [-1609, 532], wide: 14, sides: 12, out: 1.8, bay: 3.6, rows: [r('door', 4.8, rustic), r('hood', 4.4, rail), r('arch', 5.4, { posts: 'round' })], top: 'spikes', topHigh: 1.8 }],
  },
  // 54.1R Number 41: pale blue with white trim.
  ...([[-1596, 479], [-1582, 470]] as [number, number][]).map((at): Building => ({ at, like: 'three', sure: 'photo', wall: '#cfd8dc', trim: '#f0f0ec', finish: 'render', rows: [r('shop', 4.4, { course: true }), r('arch', 4, iron(3)), r('rect', 3.7)] })),
  // 54.6R Number 39: two tall storeys, red-brown chimneys, a gabled bay at the corner.
  {
    at: [-1614, 483], like: 'low', sure: 'photo', wall: '#bfb295', trim: '#cfc4a8', rows: [r('round', 5.4, rustic), r('arch', 5.6, { posts: 'round' })],
    parts: [{ on: [-1620, 503], wide: 7, out: 1.2, deep: 4, bay: 3.5, gable: ['peak', 3.4] }, { on: [-1606, 497], wide: 1.4, deep: 1, from: 2, out: -1.5, rows: [r('blank', 2.6)], wall: '#8a4a38', cornice: 0.2 }],
  },
  // 54.9R Number 37: a grey dome with a spike, balconies one above the other.
  {
    at: [-1650, 474], like: 'stone', sure: 'photo', wall: '#cfbb8f', trim: '#dfd0a8', bay: 3.4, cornice: 0.9, rows: [r('shopArch', 5, rustic), r('rect', 3.7, iron(3)), r('hood', 3.6, iron(3)), r('rect', 3.6, iron(3)), r('round', 3.6, { course: true })],
    parts: [{ on: [-1645, 520], wide: 8, sides: 12, out: 1.8, bay: 2.6, rows: [r('door', 5), r('round', 3.7, long), r('round', 3.6, long), r('round', 3.6, long), r('arch', 3.6), r('small', 2.4)], roof: { form: 'dome', h: 4.6, color: '#868d92', spike: 4 } }],
  },
  // 56.0R Number 35: scrolled gables in a grey roof.
  {
    at: [-1662, 559], like: 'mansard', sure: 'photo', wall: '#d2bf98', rows: [r('shop', 4.5, rustic), r('hood', 4, iron(3)), r('rect', 3.8, { course: true })], roof: { form: 'mansard', h: 3.6, color: SLATE, dormers: 1.6, lean: 2 },
    parts: [{ on: [-1658, 562], wide: 7, from: 3, out: 0.3, gable: ['scroll', 4.4] }, { on: [-1652, 545], wide: 6, from: 3, out: 0.3, gable: ['scroll', 4] }],
  },
  // 56.4R A school: nineteen bays of cream under a grey roof.
  {
    at: [-1692, 635], like: 'mansard', sure: 'photo', wall: '#e0d0a2', trim: '#f0e6c8', bay: 5, rows: [r('pair', 4.6, rustic), r('pair', 4.2, { course: true }), r('pair', 4)], roof: { form: 'mansard', h: 3.2, color: SLATE, dormers: 1, lean: 1.8 },
    parts: [{ on: [-1685, 654], wide: 16, out: 0.9, deep: 4, bay: 4, rows: [r('door', 4.6, rustic), r('round', 4.2, { posts: 'flat' }), r('round', 4, { posts: 'flat' })], gable: ['peak', 3.4] }],
  },
  // 56.5L City hall: dark red brick between pale stone, a clock tower amid grey roofs.
  {
    at: [-1630, 640], like: 'mansard', sure: 'photo', wall: '#9c5a42', trim: '#e0d2ae', frame: '#ded8c8', bay: 3.8, cornice: 1.1, finish: 'ashlar',
    rows: [r('round', 5, { finish: 'rustic', wall: '#d8c69c', course: true }), r('gable', 4.6, { posts: 'flat', ...iron(4) }), r('arch', 4.4, { posts: 'flat' })], roof: { form: 'mansard', h: 5, color: '#7b8389', dormers: 1.5, lean: 2.6 },
    parts: [
      { on: [-1649, 641], wide: 9, out: 1.2, deep: 9, bay: 4.5, wall: '#d8c69c', rows: [r('portal', 5), r('arch', 4.6, rail), r('arch', 4.4), r('blank', 2.4), r('openArch', 6, { deep: 1.6, behind: 'round', posts: 'round' }), r('bull', 3.4)], roof: { form: 'mansard', h: 6, color: '#7b8389', lean: 2.6, spike: 5 } },
      ...([[-1632, 594], [-1650, 668]] as const).map((on) => ({ on, wide: 9, deep: 9, out: 0.8, bay: 4.5, roof: { form: 'dome' as const, h: 6, color: '#7b8389', spike: 2.5 } })),
    ],
  },
  // 58.1L The glass pyramid over the metro station.
  { at: [-1627, 748], like: 'glass', sure: 'photo', wall: '#8fb0b8', frame: '#5d7f8a', bay: 3, rows: [r('curtain', 1.4)], top: undefined, roof: { form: 'cone', h: 8, color: '#8fb3bd' } },
  // 59.0R Number 31: eight storeys, new and beige.
  ...([[-1713, 744], [-1710, 788]] as [number, number][]).map((at): Building => ({ at, like: 'tower', sure: 'photo', wall: '#d4c3a0', finish: 'ashlar', rows: [r('shop', 5, rustic), ...Array.from({ length: 6 }, (_, i) => r(i % 2 ? 'wide' : 'pair', 3.3)), r('round', 3.4)], cornice: 0.8 })),
  { at: [-1744, 803], like: 'loggias', sure: 'street' },
  // 60.4R Number 27: ten bays of grey-beige stone.
  { at: [-1753, 833], like: 'three', sure: 'photo', wall: '#c4b797', bay: 3.6, rows: [r('round', 4.6, rustic), r('gable', 4.2, { ...iron(3), course: true }), r('hood', 4)], top: 'posts' },
  { at: [-1738, 865], like: 'flats', sure: 'street', wall: '#d3c5a5' },
  // 61.1R Number 25: bays and a steep roof.
  {
    at: [-1706, 864], like: 'mansard', sure: 'photo', wall: '#d0c09c', rows: [r('shopArch', 4.6, rustic), r('hood', 3.9, iron(3)), r('arch', 3.8, iron(3))],
    parts: [{ on: [-1692, 858], wide: 5, from: 1, out: 1, deep: 3, bay: 2.5, rows: [r('round', 3.9), r('round', 3.8)], gable: ['scroll', 3.4] }],
  },
  // 61.6R Number 23.
  { at: [-1703, 900], like: 'stone', sure: 'photo', wall: '#d2bf96', rows: [r('shopArch', 4.8, { ...rustic, middle: 'door' }), r('hood', 3.7, iron(3)), r('rect', 3.6, iron(2)), r('round', 3.5)] },
  // 62.0R The pink house: white bands, Moorish windows, dark red wooden bays and a crested lookout at its tip.
  {
    at: [-1710, 925], like: 'stone', sure: 'photo', wall: '#d58a82', trim: '#f1e6de', frame: '#7a2f2a', finish: 'render', bay: 3.4, cornice: 0.8, top: 'teeth', topHigh: 1,
    rows: [r('shopArch', 4.6, { course: true }), r('moor', 4, { ...iron(3), course: true }), r('moor', 3.9, { course: true }), r('arches', 3.6)],
    parts: [
      { on: [-1694, 930], wide: 4.6, from: 1, out: 1.2, deep: 2, bay: 2.3, rows: [r('glazed', 4), r('glazed', 3.9)] },
      { on: [-1696, 949], wide: 8, sides: 8, out: 1.4, bay: 3, rows: [r('shopArch', 4.6), r('moor', 4), r('moor', 3.9), r('arches', 3.6), r('openMoor', 4.2, { deep: 1.2, behind: 'blank' })], top: 'teeth', topHigh: 1.4 },
    ],
  },
  // 62R The president's offices above it: a white slab of twelve storeys.
  { at: [-1760, 983], like: 'tower', sure: 'photo', wall: '#e4e3dc', trim: '#efeeea', frame: '#58636b', bay: 3.4, rows: [r('band', 5), ...Array.from({ length: 11 }, () => r('office', 3.4))], cornice: 0, top: 'plain', topHigh: 1.4 },
  // 62.6L The concert hall: yellow and white, two bell towers and a wooden veranda.
  {
    at: [-1631, 941], like: 'stone', sure: 'photo', wall: '#e3bf68', trim: '#f4eedd', frame: '#7a4c2f', finish: 'render', bay: 4, cornice: 0.8, top: 'posts', topHigh: 1, rows: [r('round', 5.2, { course: true }), r('arch', 5.4, { posts: 'round' })],
    parts: [
      ...([[-1660, 957], [-1624, 981]] as const).map((on) => ({ on, wide: 7, out: 0.6, deep: 7, bay: 3.5, rows: [r('door', 5.2), r('arch', 5.4), r('bull', 2.6), r('openArch', 4.4, { deep: 1.2, behind: 'blank' as Window })], roof: { form: 'dome' as const, h: 3, color: '#d9d5c8', spike: 2 } })),
      { on: [-1642, 971], wide: 24, from: 1, out: 2, deep: 3, bay: 3, rows: [r('glazed', 4.6)] },
      { on: [-1669, 934], wide: 18, sides: 16, out: 1, bay: 3.5, rows: [r('arch', 5.2), r('triple', 5.4)], roof: { form: 'dome', h: 4.5, color: '#b9b8b0' } },
    ],
  },
  // 62.9R to 63.8R The art museum: a palace with a dark lantern roof, and the former girls' school.
  {
    at: [-1659, 1027], like: 'stone', sure: 'photo', wall: '#c9b184', bay: 3.8, cornice: 1, top: 'posts', rows: [r('rect', 5, rustic), r('round', 5.4, { posts: 'flat' })],
    parts: [{ on: [-1645, 1010], wide: 16, out: 2.4, deep: 4, bay: 4, rows: [r('openPosts', 5, { deep: 2, behind: 'door' }), r('arch', 5.4, { posts: 'round', ...rail })], gable: ['peak', 2.8] }],
  },
  { at: [-1635, 1047], like: 'stone', sure: 'photo', wall: '#cfba8d', bay: 3.8, rows: [r('rect', 4.6, rustic), r('round', 4.4, { posts: 'flat' }), r('rect', 3.8)] },
  { at: [-1613, 1051], like: 'stone', sure: 'photo', wall: '#cfba8d', bay: 3.8, rows: [r('rect', 4.6, rustic), r('round', 4.4, { posts: 'flat' }), r('rect', 3.8)] },

  // Azneft Square.
  // 66.0R
  { at: [-1520, 1129], like: 'flats', sure: 'part', wall: '#d6c7a4', rows: [r('fan', 4.8, rustic), r('wreath', 3.6, { course: true, ...iron(3) }), r('pair', 3.4, { posts: 'slim', ...iron(3) }), r('rect', 3.4, { posts: 'slim', course: true }), r('under', 3)] },
  // 67.4R Eight storeys of golden stone, tall flat pillars and a grey cupola on the round corner.
  {
    at: [-1457, 1128], like: 'stone', sure: 'photo', wall: '#c7a870', trim: '#d9bf8c', frame: '#4d3f33', bay: 3.5, cornice: 1.2, rows: [r('shopArch', 5.4, rustic), r('rect', 3.6, { course: true }), r('rect', 3.4, { posts: 'flat' }), r('hood', 3.4, { posts: 'flat' }), r('rect', 3.4, { posts: 'flat' }), r('round', 3.6, { posts: 'flat', course: true }), r('small', 3)], top: 'posts',
    parts: [{ on: [-1467, 1101], wide: 12, sides: 14, out: 2.2, bay: 2.9, rows: [r('door', 5.4), r('rect', 3.6), r('rect', 3.4, iron(2)), r('rect', 3.4, iron(2)), r('rect', 3.4, iron(2)), r('round', 3.6), r('small', 3), r('round', 3.4)], roof: { form: 'dome', h: 5.5, color: '#8b9397', spike: 4 } }],
  },
  // 67.8R The palace of the Mirbabayevs: three high storeys, a grey dome over the corner and a round attic.
  {
    at: [-1357, 1159], like: 'stone', sure: 'photo', wall: '#c8b28a', trim: '#d8c6a0', frame: '#5a4636', bay: 3.6, cornice: 1, rows: [r('shopArch', 5.2, rustic), r('arch', 5, { ...iron(3), course: true }), r('hood', 4.4, { posts: 'flat' })], topHigh: 1.8,
    parts: [
      { on: [-1401, 1123], wide: 9, out: 1.2, deep: 9, bay: 4.5, rows: [r('door', 5.2), r('arch', 5, long), r('arch', 4.4), r('bull', 2.6)], roof: { form: 'dome', h: 5.5, color: '#8b949a', spike: 3 } },
      { on: [-1346, 1155], wide: 6.5, out: 1, deep: 6.5, bay: 3.2, rows: [r('shopArch', 5.2), r('arch', 5), r('hood', 4.4), r('bull', 2)], roof: { form: 'dome', h: 4, color: '#8b949a', spike: 2 } },
      { on: [-1372, 1140], wide: 11, from: 3, out: 0.4, gable: ['arch', 3.8] },
    ],
  },
  // 70.5L The grand hotel: an arcade along the street, eight storeys and a green copper roof.
  {
    at: [-1355, 1023], like: 'dressed', sure: 'photo', wall: '#d2bd90', trim: '#e2d2ab', frame: '#4a4038', bay: 4.4, cornice: 1, finish: 'ashlar',
    rows: [r('openArch', 6.6, { deep: 3.4, behind: 'shop', finish: 'rustic', course: true }), r('pair', 3.7, { course: true, ...rail }), r('pair', 3.4), r('pair', 3.4, iron(2)), r('pair', 3.4), r('pair', 3.4, iron(2)), r('round', 3.6, { course: true })],
    roof: { form: 'mansard', h: 4.4, color: COPPER, dormers: 1, lean: 3.4 },
    parts: ([[-1311, 986], [-1321, 1002], [-1346, 1057], [-1348, 957]] as const).map((on) => ({ on, wide: 11, out: 0.9, deep: 10, bay: 3.7, rows: [r('openArch', 6.6, { deep: 2, behind: 'shop' }), r('pair', 3.7, rail), r('pair', 3.4), r('pair', 3.4, iron(2)), r('pair', 3.4), r('pair', 3.4), r('round', 3.6), r('triple', 3.6)], roof: { form: 'dome' as const, h: 4.6, color: COPPER, spike: 3 } })),
  },

  // Neftchilar Avenue along the old town, from Azneft to the Maiden Tower.
  // 71.0L Number 83: grey roof with dormers, a dark wooden bay.
  {
    at: [-1334, 930], like: 'mansard', sure: 'photo', wall: '#d3bf95', rows: [r('shopArch', 4.8, rustic), r('hood', 4, iron(3)), r('rect', 3.8, iron(2)), r('round', 3.5)], roof: { form: 'mansard', h: 3.6, color: SLATE, dormers: 1.2, lean: 1.9 },
    parts: [{ on: [-1311, 950], wide: 5, from: 1, out: 1.3, deep: 2, bay: 2.5, rows: [r('glazed', 4), r('glazed', 3.8)], frame: '#54331f' }],
  },
  // 72.5L Number 85: seven storeys, five great loggia arches in the middle.
  {
    at: [-1258, 894], like: 'flats', sure: 'photo', wall: '#d0bd95', trim: '#e0d1ad', bay: 3.4, cornice: 1, rows: [r('shopArch', 5, rustic), r('rect', 3.6, iron(4)), r('rect', 3.4, iron(3)), r('wide', 3.4), r('rect', 3.4, iron(3)), r('rect', 3.4), r('round', 3.3)],
    parts: [{ on: [-1250, 906], wide: 19, out: 1.2, deep: 4, bay: 3.8, rows: [r('shopArch', 5, rustic), r('rect', 3.6), r('openArch', 6.8, { deep: 1.8, behind: 'pair', posts: 'round', ...rail }), r('openArch', 6.8, { deep: 1.8, behind: 'pair', posts: 'round', ...rail }), r('triple', 3.4)] }],
  },
  // 73.4L Number 89.
  {
    at: [-1231, 856], like: 'stone', sure: 'photo', wall: '#d5c49c', bay: 3.6, rows: [r('shopArch', 4.8, rustic), r('arch', 4.2, iron(3)), r('round', 4)], top: 'posts',
    parts: [{ on: [-1217, 869], wide: 7, out: 0.8, deep: 3, bay: 7, rows: [r('door', 4.8), r('gothic', 8.2)], gable: ['arch', 2.6] }],
  },
  // 74.2L The house of scientists: Moorish loggias, and a higher block with round turrets.
  {
    at: [-1195, 826], like: 'stone', sure: 'photo', wall: '#cda968', trim: '#dcc188', bay: 3.8, cornice: 1, top: 'teeth', topHigh: 0.9, rows: [r('shopArch', 4.8, rustic), r('openMoor', 4, { deep: 1.5, behind: 'pair', ...rail }), r('triple', 3.8, iron(3)), r('openThree', 3.8, { deep: 1.5, behind: 'bare' }), r('arches', 3.4)],
    parts: [{ on: [-1202, 852], wide: 13, out: 1, deep: 9, bay: 4.3, rows: [r('shopArch', 4.8, rustic), r('openMoor', 4, { deep: 1.5, behind: 'pair', ...rail }), r('triple', 3.8, long), r('triple', 3.8, long), r('arches', 3.4), r('openMoor', 4, { deep: 1.5, behind: 'bare' })], top: 'teeth', topHigh: 1.2 }],
  },
  // 75.0L Number 93.
  { at: [-1158, 794], like: 'stone', sure: 'part', wall: '#d2be92', rows: [r('shopArch', 4.6, rustic), r('wreath', 4, { course: true, ...iron(2) }), r('round', 3.7, { posts: 'slim' })] },
  // 76.6L Number 103: gothic gable with spikes, a lantern over the round corner.
  {
    at: [-1107, 706], like: 'stone', sure: 'photo', wall: '#d6ccb2', trim: '#e6dec8', bay: 3.3, cornice: 0.8, top: 'spikes', topHigh: 1.4, rows: [r('shopArch', 4.8, rustic), r('arches', 3.8, iron(3)), r('moor', 3.7, { ...iron(2), course: true }), r('arches', 3.6), r('triple', 3.3)],
    parts: [
      { on: [-1096, 709], wide: 7, from: 5, out: 0.4, gable: ['scroll', 6] },
      { on: [-1090, 695], wide: 6, sides: 12, out: 1.6, bay: 2.2, rows: [r('door', 4.8), r('round', 3.8, long), r('round', 3.7, long), r('round', 3.6), r('triple', 3.3), r('openArch', 3.4, { deep: 0.8, behind: 'blank' })], roof: { form: 'dome', h: 2.8, color: '#a7a69c', spike: 3 } },
    ],
  },
  // 77.0L Number 105: long balconies, windows in pairs, bull's eyes in a grey roof.
  { at: [-1093, 684], like: 'mansard', sure: 'photo', wall: CREAM, rows: [r('shop', 4.6, rustic), r('pair', 3.9, long), r('pair', 3.8, long), r('pair', 3.5)], roof: { form: 'mansard', h: 3.4, color: SLATE, dormers: 1, lean: 1.9 } },

  // The boulevard straight.
  // 78.8R The puppet theatre: cream and white, two grey bells with long spikes.
  {
    at: [-993, 633], like: 'stone', sure: 'photo', wall: '#e6d9b2', trim: '#f5f0e2', finish: 'render', bay: 3.6, cornice: 0.8, top: 'posts', topHigh: 1, rows: [r('round', 5, { posts: 'flat', course: true }), r('hood', 4, { posts: 'flat' })],
    parts: ([[-1010, 618], [-992, 607]] as const).map((on) => ({ on, wide: 6.5, out: 0.8, deep: 6.5, bay: 3.2, rows: [r('door', 5), r('round', 4), r('bull', 2.4)], roof: { form: 'bell' as const, h: 5, color: '#80888e', spike: 5 } })),
  },
  // 88.1R A business centre on the sea side.
  { at: [-511, 417], like: 'glass', sure: 'photo', wall: '#b9ae9a', frame: '#4f8fa8', rows: [r('blank', 4.6), r('curtain', 4), r('curtain', 4)] },
  { at: [-438, 344], like: 'low', sure: 'street', wall: PALE },
  // 88.0L
  { at: [-591, 303], like: 'rich', sure: 'part', wall: '#cfbd94', rows: [r('stalls', 4.6, rustic), r('wreath', 4.3, { course: true, ...iron(2) }), r('arch', 4, { posts: 'slim' })] },
  { at: [-444, 204], like: 'loggias', sure: 'street', wall: '#cbb891' },
  // 91.0L Number 129: columns on the corner under a blue-grey dome.
  {
    at: [-417, 241], like: 'mansard', sure: 'part', wall: '#dccfae', trim: '#efe7d0', rows: [r('shopArch', 4.8, rustic), r('hood', 4, iron(3)), r('arch', 3.9, { posts: 'round' }), r('rect', 3.4)], roof: { form: 'mansard', h: 3.6, color: '#66717c', dormers: 1.4, lean: 1.9 },
    parts: [{ on: [-420, 262], wide: 9, sides: 12, out: 1.4, bay: 2.5, rows: [r('door', 4.8), r('openPosts', 7.9, { deep: 1.2, behind: 'round' }), r('round', 3.4), r('small', 2.4)], roof: { form: 'dome', h: 4.6, color: '#5d6d80', spike: 3 } }],
  },
  { at: [-397, 232], like: 'mansard', sure: 'part', wall: '#dccfae', trim: '#efe7d0', rows: [r('shopArch', 4.8, rustic), r('hood', 4, iron(3)), r('arch', 3.9), r('rect', 3.4)] },
  // 91.1L Number 131.
  { at: [-341, 217], like: 'stone', sure: 'part', wall: '#c6b695', bay: 3.6, cornice: 1.1, rows: [r('shop', 4.8, rustic), r('arch', 4.2, { ...iron(4), course: true }), r('gable', 4), r('rect', 3.6)] },
  // 93.1L, 93.6L The border service: three tall storeys of pinkish stone, a row of round gables along the roof.
  ...([[-279, 144], [-237, 134]] as [number, number][]).map((at, i): Building => ({
    at, like: 'stone', sure: 'photo', wall: '#c9b198', trim: '#d8c5ae', frame: '#2f2b29', bay: 4, cornice: 1, top: 'plain', topHigh: 0.7, rows: [r('round', 5.2, rustic), r('hood', 4.8, { posts: 'flat' }), r('arch', 4.6, { posts: 'flat', course: true })],
    parts: (i ? [[-246, 181], [-233, 176], [-220, 170], [-209, 160]] : [[-275, 194], [-262, 189]]).map(([x, z]) => ({ on: [x, z] as const, wide: 5, from: 3, out: 0.3, gable: ['arch', 3.4] as ['arch', number] })),
  })),
]

/** A steep roof is metal on its slopes alone. From the air a pale deck lies between them, on the hotel as on all others. */
const decked = (b: Building): Building => (b.roof?.form === 'mansard' ? { ...b, roof: { deck: true, ...b.roof } } : b)

export const baku: Town = {
  looks,
  buildings: buildings.map(decked),
  walls: [
    // 64R A yard between the museum and the square, which the picture from above shows without a building. How its wall looks is not known.
    { like: 'stone', thick: 0.6, sure: 'street', wall: '#cbb88f', bay: 4, cornice: 0.25, top: 'blocks', topHigh: 0.5, rows: [r('blank', 2.9, { posts: 'flat' })], path: [[-1596, 1018.5], [-1586, 1023.5], [-1576, 1028.5], [-1566, 1033.5], [-1556, 1039], [-1546, 1044.5], [-1536, 1050.5]] },
    // The wall of the old town, with its double gate between two towers. Small towers stand along it up the hill.
    {
      like: 'wall', thick: 2.6, sure: 'photo',
      path: [[-1167, 446], [-1176, 441], [-1187, 429.6], [-1204, 429], [-1219, 429], [-1232, 429], [-1246, 428.6], [-1257, 428.8], [-1275, 428.6], [-1291, 432], [-1305, 435.5], [-1317, 442], [-1329, 448], [-1342, 455], [-1354.5, 461], [-1368, 467], [-1380.5, 471.5], [-1402, 478.6]],
      parts: [
        ...([[-1218.4, 426], [-1247.5, 425.6]] as const).map((on) => ({ on, wide: 6.6, sides: 16, out: 1.6, bay: 4, rows: [r('blank', 6), r('blank', 3.4), r('niche', 2.2), r('fringe', 1.8)], top: 'merlons' as const, flag: ['#19b5dd', '#f4263f', '#2bc97e'] })),
        // Two arches, each with a row of small ones on brackets above, to pour things from.
        ...[-1225.6, -1239.6].flatMap((x) => [{ on: [x, 426] as const, wide: 6, out: 0.12, deep: 0.8, bay: 6, rows: [r('gate', 6)], top: undefined }, { on: [x, 426] as const, wide: 5.2, from: 1, out: 0.8, deep: 1.2, bay: 5.2, rows: [r('fringe', 2.1)], top: undefined }]),
        ...([[-1170, 441], [-1276, 424], [-1305.6, 432], [-1329.5, 445], [-1354, 458], [-1380.8, 468.8]] as const).map((on) => ({ on, wide: 5, sides: 12, out: 1.2, bay: 4, rows: [r('blank', 6.4), r('niche', 3), r('fringe', 1.8)], top: 'merlons' as const })),
      ],
    },
  ],
  /** Outlines on the map that `walls` or the landmarks stand in for. */
  without: [[111, 845], [-1181, 435], [-1238, 428], [-1340, 454], [648, 116], [604, -70]],
  /** Sheet metal in greys, some of it painted red or gone green, as pictures from the air show. */
  roofs: [null, null, ...(['#6f7679', '#7d4a3c', '#4d5258', '#6f9a8a', '#85898a', '#8a5a48'].map((color) => ({ form: 'hip' as const, h: 2.6, lean: 5, color })))],
  streets: [
    { from: 0, to: 8, side: 1, looks: ['tower', 'dressed', 'loggias'], walls: ['#d6c7a8', '#cdbb98', '#dcd3bf'] },
    { from: 0, to: 9, looks: ['low', 'bays'], walls: [PALE] },
    { from: 9, to: 14.4, looks: ['three', 'loggias', 'rich', 'bays', 'flats'], walls: [SAND, '#c9b28a', PALE, '#d0bf9b'] },
    { from: 14.4, to: 25, looks: ['low', 'bays', 'three', 'rich'], walls: [SAND, '#c4ad84', BROWN, '#d3c19b', GREY] },
    { from: 25, to: 28.6, looks: ['rich', 'three', 'loggias', 'palace', 'stone'], walls: [GOLD, SAND, '#d8c79f', '#bfa980'] },
    { from: 28.6, to: 42, looks: ['stone', 'loggias', 'mansard', 'palace', 'rich', 'bays'], walls: [CREAM, SAND, '#d9ceb6', '#cdb98f', GOLD] },
    { from: 42, to: 53, side: -1, looks: ['old'], walls: ['#c9ad7b', '#bfa372', '#d4bd90', '#d9c7a2'] },
    { from: 42, to: 48, side: 1, looks: ['stone', 'rich', 'loggias', 'palace'], walls: [SAND, '#d6c08f', PALE] },
    { from: 48, to: 62.6, looks: ['three', 'mansard', 'rich', 'palace', 'bays', 'loggias'], walls: [CREAM, SAND, '#d2c7ac', '#cbb78e', '#d8d0bd'] },
    { from: 62.6, to: 70, looks: ['palace', 'rich', 'mansard', 'loggias'], walls: ['#c9b184', SAND, PALE] },
    { from: 70, to: 78.5, side: -1, looks: ['old'], walls: ['#c9ad7b', '#bfa372', '#d4bd90', '#d9c7a2'] },
    { from: 70, to: 100, side: 1, looks: ['low'], walls: [WHITE, PALE] },
    { from: 78.5, to: 100, looks: ['stone', 'loggias', 'mansard', 'palace', 'rich', 'three'], walls: [CREAM, SAND, '#cbb891', '#d9ceb6'] },
  ],
}
