/** The setting of each circuit: what the land is, how close the walls are, and the time of day. */
export interface Theme {
  ground: string
  /** Colour of the strip beside the road. */
  verge: string
  /** Walls right beside the road, as on city streets. */
  walls: boolean
  sky: 'day' | 'dusk' | 'night'
  /** The sun goes down during the race: see `evening.ts`. */
  evening?: boolean
  trees: string
  palms?: boolean
  /** Red, green and blue of the night sky over the horizon. */
  glow?: readonly number[]
  /** The part of a usual night's light that gets to land and houses away from the road, where the road itself is lit far brighter. */
  spill?: number
  /** Metres from the road at which its lamps light nothing any more, where `spill` is set and it is not the usual 52. */
  reach?: number
  /** Weather of the season, and where the sun stands during the race, where they differ from a usual day. */
  air?: Partial<Record<'haze' | 'mie' | 'clouds' | 'dense' | 'veil' | 'turn' | 'high', number>>
}

const GRASS: Theme = { ground: '#536b32', verge: '#5b7538', walls: false, sky: 'day', trees: '#33502a' }
const WOODLAND: Theme = { ...GRASS, ground: '#4a6230', verge: '#557036', trees: '#28472a' }
const DESERT: Theme = { ground: '#a98e66', verge: '#94866c', walls: false, sky: 'day', trees: '#6b8a4a', palms: true }
const CITY: Theme = { ground: '#8d8f8c', verge: '#77797b', walls: true, sky: 'day', trees: '#36522d' }

const THEMES: Record<string, Theme> = {
  // Dust in the air over the desert, brown in the light of the lamps, and dark land as soon as they end.
  sakhir: { ...DESERT, sky: 'night', glow: [0.088, 0.062, 0.036], spill: 0.8, reach: 105 },
  jeddah: { ...DESERT, verge: '#77797b', walls: true, sky: 'night' },
  lusail: { ...DESERT, sky: 'night' },
  'yas-marina-circuit': { ...DESERT, verge: '#7f8486', sky: 'dusk', evening: true },
  // Half past three at the end of May: high in the south west.
  'monte-carlo': { ...CITY, air: { turn: 322, high: 54 } },
  // Three in the afternoon in late September: the sun stands in the south west.
  baku: { ...CITY, air: { turn: 303, high: 34 } },
  singapore: { ...CITY, sky: 'night', glow: [0.07, 0.04, 0.095], spill: 0.36, air: { haze: 0.0002 } },
  'las-vegas': { ...CITY, sky: 'night' },
  miami: { ...CITY, ground: '#66784a', palms: true, air: { haze: 0.00016, clouds: 0.5 } },
  madring: { ...CITY, ground: '#a39f7f' },
  montreal: { ...GRASS, walls: true, air: { haze: 0.00012 } },
  // Grey cloud over most of the sky, as in most pictures of the race.
  'spa-francorchamps': { ...WOODLAND, air: { clouds: 0.66, dense: 0.74 } },
  catalunya: { ...GRASS, air: { haze: 0.00013 } },
  suzuka: WOODLAND,
  spielberg: { ...WOODLAND, air: { haze: 0.00015 } },
  monza: WOODLAND,
  sepang: { ...GRASS, palms: true },
  melbourne: { ...GRASS, ground: '#7d7343', verge: '#4e6d2b' },
  // Three in the afternoon at the end of March, in the haze of the Yangtze delta. The sun stands so far round that the main stand leaves the road in the light.
  shanghai: { ...GRASS, ground: '#857d61', verge: '#7e785c', air: { turn: 296, high: 38, haze: 0.0003, mie: 0.01, clouds: 0.3, veil: 3.2 } },
}

export const themeOf = (slug: string): Theme => THEMES[slug] ?? GRASS

/**
 * How each time of day is lit. `turn` and `high` place the sun, or the main bank of floodlights,
 * in degrees. `key` and `strength` are its light, `dimmed` is how much of it rain takes away,
 * `ambient` scales the light from the sky and `bounce` the light off the ground. `rayleigh`,
 * `mie` and `clouds` shape the daytime sky, `dense` makes its clouds thicker and greyer, and `veil` is how
 * quickly the haze at the horizon thins out higher up.
 */
export const SKY = {
  day: { turn: 55, high: 38, key: '#ffe6c6', strength: 9.6, dimmed: 0.9, ambient: 0.4, bounce: 1.4, haze: 0.00022, exposure: 0.55, rayleigh: 0.8, mie: 0.006, clouds: 0.33, dense: 0.4, veil: 20 },
  dusk: { turn: 247, high: 6, key: '#ffb173', strength: 6.8, dimmed: 0.8, ambient: 0.9, bounce: 0.5, haze: 0.0003, exposure: 0.95, rayleigh: 2.6, mie: 0.014, clouds: 0.3, dense: 0.4, veil: 20 },
  night: { turn: 35, high: 62, key: '#f4f6ff', strength: 3.9, dimmed: 0.3, ambient: 0.8, bounce: 0.12, haze: 0.0005, exposure: 0.9, rayleigh: 0, mie: 0, clouds: 0, dense: 0.4, veil: 20 },
}

export const skyOf = (theme: Theme) => ({ ...SKY[theme.sky], ...theme.air })
