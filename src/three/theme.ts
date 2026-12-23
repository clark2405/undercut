/** The setting of each circuit: what the land is, how close the walls are, and the time of day. */
export interface Theme {
  ground: string
  /** Colour of the strip beside the road. */
  verge: string
  /** Walls right beside the road, as on city streets. */
  walls: boolean
  sky: 'day' | 'dusk' | 'night'
  trees: string
  palms?: boolean
}

const GRASS: Theme = { ground: '#536b32', verge: '#5b7538', walls: false, sky: 'day', trees: '#33502a' }
const WOODLAND: Theme = { ...GRASS, ground: '#4a6230', verge: '#557036', trees: '#28472a' }
const DESERT: Theme = { ground: '#a98e66', verge: '#94866c', walls: false, sky: 'day', trees: '#6b8a4a', palms: true }
const CITY: Theme = { ground: '#8d8f8c', verge: '#77797b', walls: true, sky: 'day', trees: '#36522d' }

const THEMES: Record<string, Theme> = {
  sakhir: { ...DESERT, sky: 'night' },
  jeddah: { ...DESERT, verge: '#77797b', walls: true, sky: 'night' },
  lusail: { ...DESERT, sky: 'night' },
  'yas-marina-circuit': { ...DESERT, verge: '#7f8486', sky: 'dusk' },
  'monte-carlo': CITY,
  baku: CITY,
  singapore: { ...CITY, sky: 'night' },
  'las-vegas': { ...CITY, sky: 'night' },
  miami: { ...CITY, ground: '#66784a', palms: true },
  madring: { ...CITY, ground: '#a39f7f' },
  montreal: { ...GRASS, walls: true },
  'spa-francorchamps': WOODLAND,
  suzuka: WOODLAND,
  spielberg: WOODLAND,
  monza: WOODLAND,
  sepang: { ...GRASS, palms: true },
}

export const themeOf = (slug: string): Theme => THEMES[slug] ?? GRASS

/**
 * How each time of day is lit. `turn` and `high` place the sun, or the main bank of floodlights,
 * in degrees. `key` and `strength` are its light, `dimmed` is how much of it rain takes away,
 * `ambient` scales the light from the sky and `bounce` the light off the ground. `rayleigh`,
 * `mie` and `clouds` shape the daytime sky.
 */
export const SKY = {
  day: { turn: 55, high: 50, key: '#fff1de', strength: 8.5, dimmed: 0.9, ambient: 0.42, bounce: 1.4, haze: 0.00022, exposure: 0.55, rayleigh: 0.65, mie: 0.007, clouds: 0.38 },
  dusk: { turn: 250, high: 9, key: '#ffc48f', strength: 5, dimmed: 0.8, ambient: 0.9, bounce: 0.5, haze: 0.0003, exposure: 0.95, rayleigh: 2, mie: 0.006, clouds: 0.3 },
  night: { turn: 35, high: 62, key: '#f4f6ff', strength: 3.4, dimmed: 0.3, ambient: 0.8, bounce: 0.12, haze: 0.0005, exposure: 0.9, rayleigh: 0, mie: 0, clouds: 0 },
}
