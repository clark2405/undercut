import { Color } from 'three'
import type { Fans } from './crowd'
import type { Layer } from './env-textures'
import type { Theme } from './theme'

/** Trees of the world: the four usual ones, and others that a circuit can ask for by name. */
export type Species = 'broadleaf' | 'conifer' | 'pine' | 'palm' | 'gum' | 'fig' | 'cypress' | 'date' | 'umbrella' | 'oak' | 'scrub' | 'bare'

export interface Place {
  /** Its pavements are laid in slabs, in line with streets that are turned this far, in radians. */
  slabs?: number
  /** What open land is made of. */
  land: 'grass' | 'sand' | 'city'
  /** Colours of the land, and of the strip beside the road. They stand in for the theme's. */
  ground: string
  verge: string
  /** Colour of the gravel, where it is not the usual sandy one. */
  stones?: string
  /** Its grass is mown in stripes a long way from the road, and its gravel raked in furrows. */
  groomed?: boolean
  /** Tint over the satellite picture further out, for places greener or darker than it shows. */
  seen?: string
  /** Kerb colours in turn. */
  kerb: string[]
  /** Where kerbs have three long stripes in green, white and red instead, while the others get short blocks behind a blue line: between these places on the lap, on one side of the road. */
  flags?: [from: number, to: number, side: -1 | 1][]
  /** A painted line between the white one and the kerb. */
  lip?: string
  /** Tree species and their share. */
  trees: [Species, number][]
  /** The two colours tarmac run-off is painted in, where it is. */
  runoff?: [string, string]
  /** Wall styles for low, middling and tall buildings, and the colours they are painted. */
  walls: { low: Layer[]; middle: Layer[]; tall: Layer[] }
  paint: string[]
  /** How bright that paint is by day, where walls are paler than the usual 0.62. */
  pale?: number
  /** Tall buildings within this many metres of the road have a smaller top floor or a room for the lifts on the roof. */
  tops?: number
  /** How bright its flat roofs are, where no light falls on them from above. */
  roofs?: number
  /** Small houses have pitched tile roofs. */
  tiles: string | null
  /** The small houses of the town around have pitched roofs too. */
  gables?: boolean
  /** Hills on the horizon: compass bearing they peak at, how wide in degrees, metres high. */
  hills: [bearing: number, wide: number, high: number][]
  /** Colour of the road, where it is darker or lighter than most. */
  tar?: string
  /** Its road was laid in one go and has no repaired patches. */
  whole?: boolean
  /** Part of the lap, from 0 to 1, whose kerbs have two colours of their own. */
  odd?: { laps: readonly [from: number, to: number]; colors: readonly [string, string] }
  /** Colour of still water. */
  water?: string
  /** The land slopes down into its lakes, so that the shore follows the map closely. */
  slope?: boolean
  /** Its ponds have shores without corners. */
  ponds?: boolean
  /** Water meets the land at upright walls. */
  quay?: boolean
  /** Palms in rows beside the road and along the water, as on a seafront boulevard, this many metres apart. */
  avenue?: number
  /** Between which places on the lap, from 0 to 1, the lane lines of the public road still show. */
  lanes?: [from: number, to: number][]
  /** Colour of a building the road runs under. */
  over?: string
  /** What grows on the slopes beyond the town, where the picture from above is burnt by the sun. */
  wild?: string
  /** Colour of the scrub and gardens on hills that the picture from above shows too bare. */
  woods?: string
  /** How big the trees on the map grow, where they stay low. */
  crowns?: number
  /** What the red, green and blue of the leaves near the circuit are multiplied by. */
  leaves?: readonly [number, number, number]
  /** The dark grey in the colours laid over its land is asphalt, with the seams and tyre marks of a road. */
  tarred?: boolean
  /** How much light slopes beyond the lamps of a night race catch where they face the circuit, for each metre they fall. */
  afar?: number
  /** What the ground on high land further off is multiplied by, where woods cover it. */
  slopes?: string
  /** Colour of far hills. */
  far: string
  /** How much of the country beyond the map is forest, from 0 to 1. */
  wooded: number
  /** Grass banks where people stand: from one corner number to another, and which side if that is known. */
  banks?: [from: number, to: number, side?: 'outside'][]
  /** What many of the people there wear. */
  fans?: Fans
  /** Towers on the horizon: bearing, spread in degrees, metres away, tallest in metres, how many. */
  skyline?: [bearing: number, spread: number, away: number, high: number, count: number]
}

const ORANGE = ['#f07818', '#ea6a10', '#f58a26', '#e8751c']
const SCARLET = ['#c4161c', '#b3141a', '#d2222a', '#c4161c']

const RED_WHITE = ['#c0221f', '#e9e9e6']

const PARK: Place = {
  land: 'grass',
  ground: '#4c5f2c',
  verge: '#526931',
  kerb: RED_WHITE,
  trees: [['broadleaf', 1]],
  walls: { low: ['shed', 'suite', 'office'], middle: ['suite', 'office'], tall: ['glass', 'office'] },
  paint: ['#d8dad8', '#c4c8c9', '#e4e2dc', '#aab1b5', '#8f999f'],
  tiles: null,
  hills: [[0, 360, 35]],
  far: '#3d4f30',
  wooded: 0.1,
}
const ITALY: Place = { ...PARK, walls: { ...PARK.walls, low: ['house', 'shed', 'suite'] }, paint: ['#e2cfa6', '#d9b98c', '#e8dcc4', '#cfa67f', '#dedad0'], tiles: '#a5583a' }
const DESERT: Place = {
  ...PARK,
  land: 'sand',
  ground: '#a68a62',
  verge: '#98825f',
  trees: [['palm', 1]],
  paint: ['#d9cdb6', '#cbbd9f', '#e3dccb', '#bfb29b'],
  hills: [[0, 360, 14]],
  far: '#8f7a5a',
  wooded: 0,
}
const CITY: Place = {
  ...PARK,
  land: 'city',
  ground: '#57595a',
  verge: '#4f5153',
  walls: { low: ['house', 'office'], middle: ['office', 'balcony'], tall: ['glass', 'office'] },
  paint: ['#d3cfc5', '#c2c4c4', '#dcd5c6', '#b3b4b0'],
  wooded: 0,
}

/**
 * What stands round each circuit. Everything placed exactly comes from the circuit file. This
 * says what it is made of, and what lies beyond the edge of the file.
 */
const PLACES: Record<string, Partial<Place> & { like: Place }> = {
  // In the Ardennes: spruce planted among beech and oak. The kerbs have been yellow and red since 2017.
  'spa-francorchamps': {
    like: PARK, ground: '#465a29', verge: '#4b612d', kerb: ['#c4231f', '#e8b90e'], trees: [['conifer', 0.6], ['broadleaf', 0.4]],
    hills: [[0, 360, 60], [150, 150, 110], [330, 90, 80]], far: '#2f4228', tiles: '#4b4f55',
    // The ridges on the horizon and the people on the slopes are drawn with the circuit.
    wooded: 0.9, slopes: '#7f9a7c',
  },
  // A valley floor at 660 m with the Seckau Alps to the north and the Seetal Alps to the south west.
  spielberg: {
    fans: { colors: ORANGE, share: 0.5 },
    like: PARK, wooded: 0.6, slopes: '#6d8f7c', ground: '#4c7a2c', verge: '#528032', trees: [['conifer', 0.8], ['broadleaf', 0.2]],
    walls: { low: ['house'], middle: ['house'], tall: ['house'] }, whole: true, gables: true,
    // The mountains themselves are drawn with the circuit, range by range.
    hills: [[0, 360, 90], [345, 130, 200]], far: '#33552f', tiles: '#7d4633',
  },
  // Wooded hills by Ise Bay, with the Suzuka Mountains to the west.
  suzuka: {
    like: PARK, wooded: 0.5, ground: '#686a3c', verge: '#7b784a', trees: [['broadleaf', 0.5], ['conifer', 0.24], ['bare', 0.26]], groomed: true, ponds: true, slope: true,
    stones: '#a5907d', hills: [[0, 360, 25]], far: '#36492f', water: '#3d4a44', tiles: '#6f7579', gables: true,
    walls: { ...PARK.walls, low: ['house', 'shed', 'house', 'suite'] }, paint: ['#e4e2dc', '#d8d4c8', '#c9cac6', '#e9e8e4', '#b9b3a6'],
    fans: { colors: ['#c4161c', '#f1efe9', '#ea6a10', '#24304a'], share: 0.35 },
  },
  silverstone: { fans: { colors: ['#e8792a', '#1f8f86', '#b4202a', '#24304a'], share: 0.3 }, like: PARK, wooded: 0.15, ground: '#666f3b', verge: '#63713a', kerb: ['#3b3e42', '#ececea'], hills: [[0, 360, 18]] },
  monza: { fans: { colors: SCARLET, share: 0.55 }, like: ITALY, wooded: 0.5, trees: [['broadleaf', 1]], ground: '#5d6a38', verge: '#5f6c3a', kerb: ['#2a8a4f', '#e9e9e6', '#c0221f', '#e9e9e6'] },
  imola: {
    fans: { colors: SCARLET, share: 0.5 }, like: ITALY, wooded: 0.12, trees: [['broadleaf', 0.85], ['umbrella', 0.15]], ground: '#526b2f', verge: '#587232', seen: '#dcefc0', hills: [[0, 360, 25], [205, 150, 130]],
    kerb: ['#c0272d', '#e9e9e6'], flags: [[36.5, 42, -1], [41.6, 46, 1], [86.5, 92.6, -1], [50, 53.4, -1], [71.4, 72.6, 1], [72.6, 73.8, -1], [96, 99.5, -1]],
  },
  hungaroring: { fans: { colors: ORANGE, share: 0.3 }, tiles: '#a5452f', gables: true, paint: ['#e9e2d0', '#efe9dc', '#e3cfa6', '#d9d6cc', '#e6dcc4'], like: PARK, whole: true, wooded: 0.4, ground: '#77753f', verge: '#7b7943', stones: '#d8c49a', hills: [[0, 360, 110], [35, 100, 280], [120, 80, 190], [250, 60, 170]] },
  zandvoort: { fans: { colors: ORANGE, share: 0.7 }, like: PARK, whole: true, crowns: 0.55, water: '#4f7a96', ground: '#86804a', verge: '#7f8244', kerb: ['#e2621b', '#e9e9e6'], paint: ['#a9694c', '#b87a58', '#d9cfbd', '#96583f', '#c9b79c'], tiles: '#8f5340', gables: true, walls: { low: ['house'], middle: ['house', 'balcony'], tall: ['balcony'] }, trees: [['broadleaf', 0.6], ['pine', 0.4]], hills: [[0, 360, 16]] },
  catalunya: { like: PARK, wooded: 0.55, seen: '#a9ab86', woods: '#34472a', slopes: '#5d6f52', stones: '#938a7a', ground: '#696c3a', verge: '#667038', crowns: 0.72, trees: [['pine', 0.5], ['broadleaf', 0.5]], hills: [[0, 360, 14]], tiles: '#a86444', paint: ITALY.paint },
  melbourne: { like: PARK, tar: '#454547', ground: '#696a3f', trees: [['gum', 0.45], ['fig', 0.35], ['cypress', 0.2]], paint: ['#f0ede5', '#dfe2e2', '#f6f4ee', '#e4ddd0', '#ffffff', '#efe6d6', '#a9b2b6', '#fbf8f0'], pale: 1.15, tops: 700, slope: true, verge: '#4e6d2b', tiles: '#8a5d50', walls: { low: ['house', 'shed', 'suite'], middle: ['bands', 'grid', 'bands', 'balcony', 'grid', 'office'], tall: ['bands', 'balcony', 'grid', 'glass', 'bands', 'grid'] }, water: '#3f5450', kerb: ['#1f8a45', '#f0c814', '#e9e9e6', '#1f8a45'], hills: [[0, 360, 8]], skyline: [345, 44, 3300, 120, 60] },
  'mexico-city': { like: PARK, ground: '#5b6a36', walls: { low: ['house', 'office', 'shed'], middle: ['office', 'suite'], tall: ['glass', 'office'] }, hills: [[0, 360, 60], [225, 120, 300]] },
  // The one circuit here whose kerbs are known to be white, green and yellow.
  interlagos: { like: PARK, wooded: 0.2, kerb: ['#e9e9e6', '#1f7a3d', '#e8c21a'], walls: { low: ['house', 'office'], middle: ['balcony', 'office'], tall: ['balcony', 'glass'] }, paint: ITALY.paint, tiles: '#9a5638', hills: [[0, 360, 55]], trees: [['broadleaf', 0.8], ['palm', 0.2]] },
  // Dry ranch land in October: straw and bare earth, with low oaks and cedars to a flat horizon.
  austin: {
    like: PARK, tar: '#4d4c4d', ground: '#7a6640', verge: '#7f6c43', trees: [['oak', 0.6], ['broadleaf', 0.4]], crowns: 0.6, seen: '#7f8a55', wooded: 1, far: '#4c5836', hills: [[0, 360, 16]],
    fans: { colors: ['#c4161c', '#16181c', '#1f2f5c', '#f0efeb', '#b8bcc0'], share: 0.5 },
  },
  shanghai: { fans: { colors: ['#b4202a', '#c42a30', '#1d1f22', '#ecebe7'], share: 0.3 }, like: PARK, wooded: 0.25, ground: '#857d61', verge: '#7e785c', far: '#6d6c4c', tar: '#29292c', whole: true, water: '#33524f', walls: { low: ['shed', 'shed', 'house'], middle: ['house', 'balcony'], tall: ['balcony', 'office'] }, paint: ['#d7dadd', '#cfcdc6', '#dcd6ca'], hills: [[0, 360, 4]] },
  // Oil palms and jungle round the airport of Kuala Lumpur, with blue hills far off. The kerbs were painted teal and white for 2026.
  sepang: {
    like: PARK, tar: '#59595a', wooded: 1, seen: '#86a063', ground: '#4b672a', verge: '#527030', stones: '#cfc8ba', kerb: ['#1bbab4', '#f0f2f1'], lip: '#1b56a6', trees: [['palm', 0.75], ['broadleaf', 0.25]], hills: [[0, 360, 30], [60, 120, 90]], far: '#35502c',
    fans: { colors: ['#c4161c', '#8f1c20', '#1c1e22', '#2a2c31', '#e07a20', '#ecebe7'], share: 0.6 },
  },
  // An island park in the St Lawrence, with the city centre and Mount Royal across the water.
  montreal: { like: PARK, wooded: 0.3, crowns: 0.6, leaves: [1.55, 1.7, 1.05], slope: true, ground: '#48692b', verge: '#49702c', water: '#2c5064', seen: '#b4c49c', hills: [[0, 360, 6]] },
  // Steep hills behind the town, open sea in front.
  'monte-carlo': {
    quay: true, lanes: [[0, 0.055], [0.075, 0.23], [0.57, 0.7], [0.93, 1]],
    like: CITY, trees: [['broadleaf', 0.4], ['palm', 0.35], ['pine', 0.25]], ground: '#66635c', verge: '#525456',
    walls: { low: ['house', 'balcony', 'stone'], middle: ['balcony', 'house', 'balcony'], tall: ['balcony', 'balcony', 'office'] },
    paint: ['#e6cfa4', '#ecdcc0', '#e2bd95', '#f0e8d8', '#dcae8a', '#e9d8b5'], tiles: '#b0623f', hills: [[0, 360, 20], [315, 170, 480]], far: '#43523a', wild: '#263d1a',
  },
  // Pale limestone fronts in the centre.
  baku: { quay: true, slabs: 0.38, woods: '#3a4929',
    like: CITY, trees: [['broadleaf', 1]], ground: '#6a665c', walls: { low: ['stone', 'stone', 'house'], middle: ['stone'], tall: ['glass', 'balcony'] },
    lanes: [[0, 0.05], [0.11, 0.25], [0.75, 1]], tar: '#414246',
    paint: ['#dccba6', '#e8e4d8', '#cfba92', '#e3d6b9', '#efece4', '#c9c3b6', '#d8c8a8'], hills: [[0, 360, 25], [250, 110, 110]], far: '#4c5838',
  },
  singapore: { like: CITY, quay: true, tar: '#4d5056', seen: '#62676d', odd: { laps: [0.072, 0.114], colors: ['#e2557c', '#ecebe7'] }, trees: [['broadleaf', 0.75], ['palm', 0.25]], ground: '#35383a', verge: '#4a4c4d', roofs: 0.13, walls: { low: ['office', 'glass'], middle: ['glass', 'office'], tall: ['glass'] }, hills: [[0, 360, 5]], skyline: [225, 70, 1500, 270, 70] },
  // A flat desert valley ringed by bare mountains.
  'las-vegas': { like: CITY, trees: [['palm', 1]], ground: '#54524e', walls: { low: ['office', 'shed', 'suite'], middle: ['office', 'glass'], tall: ['glass', 'balcony', 'glass'] }, hills: [[0, 360, 40], [280, 130, 420], [90, 110, 260]], far: '#6b5a48' },
  miami: { fans: { colors: ['#3fb8c2', '#e58fae', '#e8792a', '#f0eee9'], share: 0.3 }, like: CITY, land: 'grass', kerb: ['#e9e9e6', '#d8622a'], trees: [['palm', 0.35], ['broadleaf', 0.65]], ground: '#5f6e38', verge: '#66705a', seen: '#a9b892', walls: { low: ['house'], middle: ['suite', 'office'], tall: ['balcony', 'office'] }, paint: ['#e2dccf', '#d8cfbd', '#ece8df', '#cfc6b6'], tiles: '#8f7362', hills: [[0, 360, 3]], far: '#4e6244' },
  madring: { like: CITY, ground: '#77715e', verge: '#5d5c57', trees: [['pine', 0.5], ['broadleaf', 0.5]], hills: [[0, 360, 20], [330, 100, 120]] },
  // A paved promenade between the lagoon and the Red Sea, not open desert.
  jeddah: { like: CITY, quay: true, avenue: 15, trees: [['palm', 1]], ground: '#7b7061', verge: '#5b5a57', walls: PARK.walls, paint: DESERT.paint, hills: [[0, 360, 4]], far: DESERT.far },
  sakhir: { like: DESERT, tar: '#302f31', tarred: true, afar: 1.3, seen: '#b8946a', ground: '#7e6645', verge: '#756043', trees: [['broadleaf', 0.68], ['date', 0.32]], crowns: 0.46, leaves: [1.05, 0.82, 0.62], far: '#6d5636', fans: { colors: ['#f1efe9'], share: 0.25 } },
  lusail: { like: DESERT },
  // Many men wear the long white shirt of the Gulf.
  'yas-marina-circuit': { fans: { colors: ['#f1efe9'], share: 0.3 }, quay: true, like: DESERT, runoff: ['#1c5f96', '#5d8fb0'], hills: [[0, 360, 4]] },
}

/** Brightness of the track where nothing else is said, and of the road through the pits where that is as light as such a track. */
const [TAR, LANE] = [new Color('#575656'), new Color('#8f8d8a')]

/** Colour of the road through the pits, which goes along with the track of each circuit. */
export function pitTar(slug: string): string {
  const { tar } = PLACES[slug] ?? {}
  const share = tar ? Math.min(1, Math.max(0.38, new Color(tar).g / TAR.g)) : 1
  return `#${LANE.clone().multiplyScalar(share).getHexString()}`
}

export function placeOf(slug: string, theme: Theme): Place {
  const known = PLACES[slug]
  if (known) {
    const { like, ...own } = known
    return { ...like, ...own }
  }
  return { ...PARK, ground: theme.ground, verge: theme.verge }
}

/** Metres the horizon stands above the plain at a compass bearing, before the ridge line is roughened. */
export function hillAt(place: Place, bearing: number): number {
  let high = 0
  for (const [peak, wide, h] of place.hills) {
    const off = Math.abs(((bearing - peak + 540) % 360) - 180)
    const f = wide >= 360 ? 1 : Math.max(0, 1 - (off / (wide / 2)) ** 2)
    high = Math.max(high, h * f)
  }
  return high
}
