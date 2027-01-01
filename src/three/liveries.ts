/**
 * What each team's car looked like in each season, and the one-off designs.
 *
 * The colours are read off photos of the cars in daylight, in broad zones and with no logos.
 * Where there was no photo of a one-off, it follows the written report. `source` on a one-off
 * says where it was reported. One-offs whose colours no report gave are left out.
 */

import type { WheelFace } from './car-wheels'

/** `metallic` has flakes under the lacquer, `chrome` is a mirror and `pearl` changes colour with the angle. */
export type Finish = 'matt' | 'gloss' | 'metallic' | 'chrome' | 'pearl'

/**
 * `fade` runs from `a` at the nose to `b` at the tail. `hem` has `b` on the lower half of the bodywork,
 * `edge` a thin line of `b` halfway up with bare carbon under it, and `brow` has `b` on the front of the halo.
 * The others draw `b` over `a`.
 */
export type Pattern = 'plain' | 'fade' | 'speckle' | 'check' | 'lines' | 'hem' | 'edge' | 'brow'
/** A finish given here wins over the car's. */
export type Paint = string | { a: string; b: string; pattern: Pattern; finish?: Finish }
/** One paint for both sides, or one for the car's left and one for its right. */
export type Sided = Paint | { left: Paint; right: Paint }

export interface Livery {
  /** Everything not listed below. */
  base: Paint
  noseTip?: Paint
  nose?: Paint
  /** The stripe along the top of the nose. */
  noseStripe?: Paint
  /** The sides of the cockpit. */
  chassis?: Sided
  /** The housings of the mirrors, where they are not painted like the sides of the cockpit. */
  mirrors?: Sided
  frontWing?: Paint
  /** Outer ends of the front wing. */
  frontWingEnds?: Paint
  halo?: Paint
  /** The air intake above the driver's head. */
  airbox?: Paint
  /** Upper part of the engine cover. */
  cover?: Sided
  /** Lower part of the engine cover. */
  coverLow?: Sided
  fin?: Sided
  sidepod?: Sided
  /** The part of the sidepod behind its middle. */
  sidepodRear?: Sided
  rearWing?: Paint
  rearWingEnds?: Paint
  floorEdge?: Paint
  /** What fills the wheels. A plain black cover when left out. */
  wheel?: WheelFace
  /** Colour of the number on the nose. */
  number?: string
  finish?: Finish
}

export interface Special {
  races: string[]
  team: string
  /** Driver codes, when only some of the team's cars ran it. */
  drivers?: string[]
  note: string
  source: string
  /** Laid over the team's livery for that season. */
  livery: Partial<Livery>
}

export const CARBON = '#17181b'
const fade = (a: string, b: string, finish?: Finish): Paint => ({ a, b, pattern: 'fade', finish })
const speckle = (a: string, b: string): Paint => ({ a, b, pattern: 'speckle' })
const check = (a: string, b: string): Paint => ({ a, b, pattern: 'check' })
const lines = (a: string, b: string): Paint => ({ a, b, pattern: 'lines' })
const hem = (a: string, b = CARBON, finish?: Finish): Paint => ({ a, b, pattern: 'hem', finish })
const edge = (a: string, b: string, finish?: Finish): Paint => ({ a, b, pattern: 'edge', finish })
const brow = (a: string, b: string): Paint => ({ a, b, pattern: 'brow', finish: 'gloss' })
const metallic = (a: string): Paint => ({ a, b: a, pattern: 'plain', finish: 'metallic' })
const chrome = (a: string): Paint => ({ a, b: a, pattern: 'plain', finish: 'chrome' })

const PINK = '#ee86bc'
const ALPINE_BLUE = '#0a62a4'
const PAPAYA = '#fb891c'
const SILVER = '#a9b0b5'
const TURQUOISE = '#1fbcb4'
const WHITE = '#eeeff2'

// Almost black. Only the nose and the engine cover have colour.
const RED_BULL: Livery = {
  base: '#1d2338', noseTip: '#fdb913', airbox: '#fdb913', cover: '#e11b22', halo: '#171b2b', rearWing: CARBON, number: '#ffffff', finish: 'matt',
}
// Papaya in front and at the back, with black from the cockpit to the engine cover.
const MCLAREN: Livery = {
  base: PAPAYA, noseTip: CARBON, nose: hem(PAPAYA), noseStripe: PAPAYA, chassis: hem(PAPAYA), halo: CARBON, cover: CARBON, coverLow: PAPAYA,
  sidepod: hem(PAPAYA), sidepodRear: CARBON, frontWing: CARBON, number: '#17181b',
}
const RACING_BULLS_WHITE: Livery = {
  base: WHITE, noseTip: '#fbae17', nose: hem(WHITE), airbox: '#fbae17', cover: '#e4281f', sidepod: hem(WHITE), sidepodRear: fade(WHITE, '#1c2357'), frontWingEnds: CARBON, rearWingEnds: CARBON, number: '#17181b',
}

/** What the renderer does to light before it reaches the screen, as `filmic` in light.ts, but backwards and for one channel. */
const unfit = (seen: number) => {
  const v = Math.min(seen, 0.97)
  const [a, b, c] = [1 - 0.983729 * v, 0.0245786 - 0.432951 * v, -0.000090537 - 0.238081 * v]
  return (Math.sqrt(b * b - 4 * a * c) - b) / (2 * a)
}
/** How strongly the sun lights a car by day in red, green and blue, once the exposure is counted in. */
const SUNLIT = [2.3, 2.1, 1.95]
/** What the lacquer reflects of the sky on top of that. */
const SHEEN = 0.045

/**
 * The paint, in linear light, that looks like this colour in the sun. The colours in this file are read
 * off photos. Used as they are, strong light and the film-like tones would turn orange to yellow, pink to
 * white and silver to white.
 */
export function pigment(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v < 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  const x = unfit(0.643 * r + 0.3112 * g + 0.0458 * b)
  const y = unfit(0.0593 * r + 0.9314 * g + 0.0093 * b)
  const z = unfit(0.006 * r + 0.0639 * g + 0.9301 * b)
  const light = [1.7647 * x - 0.6758 * y - 0.089 * z, 1.1603 * y - 0.147 * x - 0.0132 * z, 1.1988 * z - 0.0363 * x - 0.1624 * y]
  // Dark paint keeps a little colour of its own, however much of what is seen is sheen.
  return light.map((v, i) => Math.min(1, Math.max(0, v - SHEEN, v * 0.35) / SUNLIT[i])) as [number, number, number]
}

const inks = new Map<string, string>()
/** The same paint as a colour to draw with on a canvas. Bare carbon stays as it is, so that the shader can tell. */
export function inkOf(hex: string): string {
  let ink = hex === CARBON ? hex : inks.get(hex)
  if (!ink) {
    const [r, g, b] = pigment(hex).map((v) => Math.round(255 * (v < 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)))
    inks.set(hex, (ink = `rgb(${r},${g},${b})`))
  }
  return ink
}

/** Season, then the team name used in the race files. */
export const TEAMS: Record<number, Record<string, Livery>> = {
  2024: {
    // Mostly bare carbon, with pink and a little blue on nose, sidepods and tail.
    Alpine: {
      wheel: 'alpine24',
      base: CARBON, noseTip: '#f0719d', nose: edge(CARBON, '#f2708f'), noseStripe: CARBON, cover: '#f2708f', coverLow: CARBON, fin: '#2f8fd8', sidepodRear: '#f2708f',
      airbox: CARBON, rearWing: '#2a3fb0', number: '#ffffff', finish: 'matt',
    },
    // A deep green that is almost blue, with thin lime lines. The wings are bare.
    'Aston Martin': {
      wheel: 'aston24',
      base: '#07495a', nose: edge('#07495a', '#c6dc2c'), chassis: edge('#07495a', '#c6dc2c'), halo: CARBON, mirrors: CARBON, airbox: CARBON, sidepod: hem('#07495a'), fin: CARBON, frontWing: CARBON, frontWingEnds: CARBON,
      rearWing: CARBON, rearWingEnds: CARBON, number: '#ffffff',
    },
    // Red all over, with a thin yellow line along the sidepods.
    Ferrari: {
      wheel: 'ferrari24',
      base: '#d92b25', nose: hem('#d92b25'), chassis: hem('#d92b25'), sidepod: edge('#d92b25', '#f6e04a'), rearWing: CARBON, rearWingEnds: CARBON, number: '#ffffff', finish: 'matt',
    },
    // Black, but white round the driver and down the nose.
    'Haas F1 Team': {
      wheel: 'haas24',
      base: CARBON, noseTip: WHITE, nose: hem(WHITE), noseStripe: CARBON, halo: WHITE, cover: CARBON, sidepodRear: '#c9cbce', frontWing: '#cf1a24', frontWingEnds: WHITE,
      rearWing: '#cf1a24', rearWingEnds: WHITE, number: '#ffffff',
    },
    // Black, with a bright green on the wings, the nose and the engine cover.
    'Kick Sauber': {
      wheel: 'sauber24',
      base: CARBON, noseTip: '#17d436', nose: '#17d436', noseStripe: CARBON, sidepod: edge(CARBON, '#17d436'), sidepodRear: edge(CARBON, '#17d436'), cover: '#17d436',
      frontWing: '#17d436', frontWingEnds: '#17d436', rearWing: '#17d436', rearWingEnds: '#17d436', number: '#ffffff',
    },
    McLaren: { ...MCLAREN, halo: PAPAYA, mirrors: CARBON, rearWing: PAPAYA, wheel: 'mclaren' },
    // Silver down the nose only, with a turquoise line under it that runs on past the cockpit.
    Mercedes: {
      wheel: 'mercedes24',
      base: CARBON, noseTip: SILVER, nose: edge(SILVER, TURQUOISE, 'metallic'), noseStripe: metallic(SILVER), chassis: edge('#55595d', TURQUOISE), mirrors: CARBON, airbox: '#8c1620', number: '#17181b',
    },
    // A deep blue, with white and thin red between the nose and the cockpit.
    RB: {
      wheel: 'rb24',
      base: '#1c2ba6', nose: '#1c2ba6', chassis: edge('#f1f1f5', '#d7263d'), halo: brow('#1c26ae', '#d9302f'), mirrors: CARBON, sidepod: hem('#1c2ba6'), cover: '#8c98ab', coverLow: '#1c2ba6', fin: '#1c2ba6', airbox: CARBON, frontWing: '#f1f1f5', frontWingEnds: CARBON,
      rearWing: '#f1f1f5', rearWingEnds: CARBON, number: '#ffffff', finish: 'metallic',
    },
    'Red Bull Racing': { ...RED_BULL, wheel: 'redbull24' },
    // Blue that darkens to navy, over bare carbon.
    Williams: {
      wheel: 'williams24',
      base: '#152670', nose: hem('#1d3bb6'), noseStripe: '#1d3bb6', chassis: hem('#152670'), sidepod: hem('#1d3bb6'), coverLow: '#1d3bb6', airbox: '#b3561f', halo: CARBON, mirrors: CARBON,
      frontWing: CARBON, frontWingEnds: '#10193a', rearWing: CARBON, number: '#ffffff',
    },
  },
  2025: {
    // Metallic blue with a pink nose and halo.
    Alpine: {
      wheel: 'alpine25',
      base: ALPINE_BLUE, noseTip: PINK, nose: hem(PINK, ALPINE_BLUE), noseStripe: PINK, chassis: hem(ALPINE_BLUE), halo: PINK, airbox: CARBON, fin: PINK, sidepod: hem(ALPINE_BLUE),
      frontWing: CARBON, frontWingEnds: PINK, rearWing: CARBON, rearWingEnds: PINK, number: '#ffffff', finish: 'metallic',
    },
    // Metallic green on top and bare below a lime line.
    'Aston Martin': {
      wheel: 'aston25',
      base: '#07807a', nose: edge('#07807a', '#c6dc2c'), chassis: edge('#07807a', '#c6dc2c'), sidepod: CARBON, sidepodRear: CARBON, coverLow: edge('#07807a', '#c6dc2c'),
      frontWing: CARBON, frontWingEnds: CARBON, rearWing: '#58b947', rearWingEnds: CARBON, number: '#ffffff', finish: 'metallic',
    },
    // A darker red, with a broad white band across the engine cover and white wings.
    Ferrari: {
      wheel: 'ferrari25',
      base: '#c41621', chassis: hem('#c41621'), cover: '#f1f1ef', sidepod: hem('#c41621'), frontWing: '#f1f1ef', frontWingEnds: CARBON, rearWing: '#f1f1ef', rearWingEnds: CARBON,
      number: '#ffffff', finish: 'matt',
    },
    // White, with a black engine cover and red wings.
    'Haas F1 Team': {
      wheel: 'haas25',
      base: WHITE, noseTip: '#c81a24', nose: edge(WHITE, '#c81a24'), chassis: hem(WHITE), airbox: CARBON, cover: CARBON, sidepod: hem(WHITE), frontWing: '#c81a24', fin: CARBON,
      rearWing: '#c81a24', number: '#17181b',
    },
    // Green from the nose to just behind the driver, then black.
    'Kick Sauber': {
      wheel: 'sauber25',
      base: CARBON, noseTip: '#0fae1c', nose: '#0fae1c', noseStripe: '#0fae1c', chassis: '#0fae1c', halo: '#0fae1c', airbox: '#0fae1c', frontWing: '#0fae1c', frontWingEnds: CARBON, number: '#17181b',
    },
    McLaren: { ...MCLAREN, wheel: 'mclaren' },
    // The silver now reaches back past the cockpit, and the turquoise line with it.
    Mercedes: {
      wheel: 'mercedes25',
      base: CARBON, noseTip: SILVER, nose: edge(SILVER, TURQUOISE, 'metallic'), noseStripe: metallic(SILVER), chassis: edge(SILVER, TURQUOISE, 'metallic'), airbox: metallic('#6e7478'),
      sidepod: edge('#3a3d41', TURQUOISE), number: '#17181b',
    },
    // White, with yellow and red on the nose and the engine cover.
    'Racing Bulls': { ...RACING_BULLS_WHITE, wheel: 'racingbulls25' },
    'Red Bull Racing': { ...RED_BULL, wheel: 'redbull25' },
    // Nearly black at the front, and a brighter blue the further back.
    Williams: {
      wheel: 'williams25',
      base: '#0f63cd', noseTip: '#0c1a48', nose: hem('#0c1a48'), noseStripe: '#0c1a48', chassis: hem('#123a94'), sidepod: hem('#1250b4'), airbox: '#a8542a', halo: CARBON,
      frontWing: CARBON, frontWingEnds: CARBON, rearWing: CARBON, rearWingEnds: '#141f52', number: '#ffffff',
    },
  },
  2026: {
    // Pink along the top and on the sidepods, a metallic blue between them.
    Alpine: {
      wheel: 'alpine26',
      base: ALPINE_BLUE, noseTip: ALPINE_BLUE, nose: hem(PINK, ALPINE_BLUE), noseStripe: PINK, chassis: hem(ALPINE_BLUE), halo: PINK, airbox: CARBON,
      cover: ALPINE_BLUE, coverLow: ALPINE_BLUE, fin: CARBON, sidepod: PINK, sidepodRear: PINK, frontWing: CARBON, frontWingEnds: PINK,
      rearWing: PINK, rearWingEnds: PINK, number: '#ffffff', finish: 'metallic',
    },
    // A brighter, metallic green, and bare below a lime line. The rear wing is blue.
    'Aston Martin': {
      wheel: 'aston26',
      base: '#077a79', noseTip: CARBON, nose: edge('#077a79', '#b9d63a'), noseStripe: '#077a79', chassis: edge('#077a79', '#b9d63a'), halo: '#077a79', airbox: CARBON,
      cover: '#077a79', coverLow: '#077a79', fin: '#077a79', sidepod: hem('#077a79'), sidepodRear: hem('#077a79'), frontWing: CARBON, frontWingEnds: '#077a79',
      rearWing: '#2388bd', rearWingEnds: '#077a79', number: '#ffffff', finish: 'metallic',
    },
    // Titanium in front, a red block at the back of the sidepods, and bare carbon above and behind it.
    Audi: {
      wheel: 'audi26',
      base: metallic('#b6b2ae'), noseTip: metallic('#b6b2ae'), nose: metallic('#b6b2ae'), noseStripe: metallic('#b6b2ae'), chassis: metallic('#b6b2ae'), halo: metallic('#b6b2ae'), airbox: metallic('#b6b2ae'),
      cover: CARBON, coverLow: '#f3260f', fin: CARBON, sidepod: metallic('#b6b2ae'), sidepodRear: '#f3260f', frontWing: CARBON, frontWingEnds: CARBON, rearWing: CARBON, rearWingEnds: CARBON,
      number: '#f3260f', finish: 'metallic',
    },
    // The symmetrical car used from Austria on. The two-sided debut car is a special below.
    Cadillac: {
      wheel: 'cadillac26',
      base: WHITE, noseTip: WHITE, nose: hem(WHITE), noseStripe: WHITE, chassis: CARBON, halo: WHITE, airbox: WHITE, cover: WHITE, coverLow: WHITE,
      fin: CARBON, sidepod: hem(CARBON, WHITE), sidepodRear: WHITE, frontWing: CARBON, frontWingEnds: WHITE, rearWing: CARBON, rearWingEnds: WHITE, number: '#17181b',
    },
    // White round the driver and on the front of the engine cover, red again behind it. The wings are black.
    Ferrari: {
      wheel: 'ferrari26',
      base: '#d3141b', noseTip: '#d3141b', nose: '#d3141b', noseStripe: '#d3141b', chassis: hem('#d3141b'), halo: CARBON, airbox: '#f1f1ef', cover: '#f1f1ef', coverLow: '#d3141b', fin: '#d3141b',
      sidepod: '#d3141b', sidepodRear: '#d3141b', frontWing: CARBON, frontWingEnds: CARBON, rearWing: CARBON, rearWingEnds: CARBON, number: '#ffffff', finish: 'gloss',
    },
    // White, with a red nose and a red line along the engine cover.
    'Haas F1 Team': {
      wheel: 'haas26',
      base: '#eeeff1', noseTip: '#c00d1c', nose: edge('#eeeff1', '#c00d1c'), noseStripe: '#c00d1c', chassis: hem('#eeeff1'), halo: '#eeeff1', airbox: '#c00d1c', cover: '#eeeff1', coverLow: '#c00d1c',
      fin: '#eeeff1', sidepod: '#eeeff1', sidepodRear: '#eeeff1', frontWing: CARBON, frontWingEnds: '#eeeff1', rearWing: '#c00d1c', rearWingEnds: '#eeeff1', number: '#17181b',
    },
    // Papaya in front and in a broad band before the rear wheels, black between them.
    McLaren: { ...MCLAREN, airbox: '#1f6f80', wheel: 'mclaren26' },
    // Black, with a silver nose, a turquoise line along it and silver slashes on the sides.
    Mercedes: {
      wheel: 'mercedes26',
      base: CARBON, noseTip: CARBON, nose: edge(SILVER, TURQUOISE, 'metallic'), noseStripe: metallic(SILVER), chassis: edge('#80878d', TURQUOISE, 'metallic'), halo: CARBON, airbox: CARBON,
      cover: CARBON, coverLow: lines(CARBON, '#c9ced1'), fin: CARBON, sidepod: fade('#80878d', CARBON, 'metallic'), sidepodRear: edge(CARBON, TURQUOISE), frontWing: CARBON, frontWingEnds: CARBON,
      rearWing: CARBON, rearWingEnds: CARBON, number: '#17181b', finish: 'metallic',
    },
    // As before, with the lower half bare and a black halo.
    'Racing Bulls': { ...RACING_BULLS_WHITE, chassis: hem(WHITE), halo: CARBON, sidepod: hem(CARBON, WHITE), frontWingEnds: WHITE, wheel: 'racingbulls26' },
    // Gloss again, and more blue than black.
    'Red Bull Racing': { ...RED_BULL, base: '#132a62', sidepod: hem('#132a62'), frontWing: CARBON, rearWingEnds: '#132a62', halo: '#0f1428', finish: 'gloss', wheel: 'redbull26' },
    // A light metallic blue over black, white low on the sidepods and a violet panel on the rear wing.
    Williams: {
      wheel: 'williams26',
      base: '#0c6fbb', noseTip: '#e9ebee', nose: hem('#0c6fbb'), noseStripe: '#0c6fbb', chassis: hem('#0c6fbb'), halo: CARBON, airbox: CARBON, cover: '#0c6fbb', coverLow: '#0c6fbb', fin: '#0c6fbb',
      sidepod: hem('#0c6fbb'), sidepodRear: '#e9ebee', frontWing: CARBON, frontWingEnds: CARBON, rearWing: CARBON, rearWingEnds: '#231f86', number: '#ffffff', finish: 'gloss',
    },
  },
}

const all = (paint: Paint): Partial<Livery> => ({
  base: paint, noseTip: paint, nose: paint, noseStripe: paint, chassis: paint, cover: paint, coverLow: paint, fin: paint,
  airbox: paint, sidepod: paint, sidepodRear: paint, frontWing: paint, frontWingEnds: paint, rearWing: paint, rearWingEnds: paint, halo: paint,
})

export const SPECIALS: Special[] = [
  // 2024
  {
    races: ['2024-bahrain', '2024-saudi-arabian', '2024-australian'], team: 'Alpine', note: 'Pink accents in place of the blue for the opening races',
    source: 'https://www.autoevolution.com/news/all-the-special-f1-liveries-you-may-have-missed-in-2024-238098.html',
    livery: { fin: '#f0719d', rearWing: '#ec5c80' },
  },
  {
    races: ['2024-japanese'], team: 'McLaren', note: 'Lettering by the artist Miltz in blue and white',
    source: 'https://www.si.com/onsi/f1/news/f1-news-mclaren-unveils-special-livery-suzuka-collaboration-japanese-artist-sj4',
    livery: { cover: speckle(CARBON, '#2f7de0'), sidepod: speckle('#2f7de0', '#ffffff'), frontWing: speckle(CARBON, '#2f7de0') },
  },
  {
    races: ['2024-miami'], team: 'Ferrari', note: 'Two historic blues for 70 years in North America',
    source: 'https://www.formula1.com/en/latest/article/in-photos-check-out-the-special-driver-helmets-and-one-off-car-liveries-at.2rwTyWzqc4tkVDKgMNrZ0t',
    livery: { halo: '#86c0d6', sidepod: edge('#d92b25', '#86c0d6'), frontWing: '#86c0d6', rearWing: '#2c62b0', rearWingEnds: '#1f4b8f', wheel: 'skyblue' },
  },
  {
    races: ['2024-miami'], team: 'RB', note: 'Chameleon: teal, pink and purple',
    source: 'https://www.formula1.com/en/latest/article/rb-reveal-striking-chameleon-livery-for-miami-grand-prix.71eattcBCSx2MHIypoegqu',
    livery: { nose: '#e48fd0', noseTip: '#e48fd0', noseStripe: '#e48fd0', sidepod: fade('#2f8de0', '#c9318d'), sidepodRear: '#c9318d', cover: '#3b2c86', coverLow: '#3b2c86', fin: '#9a2f8e', halo: brow('#3b2c86', '#d9302f'), frontWingEnds: '#8a4a9c', finish: 'pearl' },
  },
  {
    races: ['2024-monaco'], team: 'McLaren', note: 'Ayrton Senna tribute in yellow, green and blue',
    source: 'https://www.dive-bomb.com/article/the-most-memorable-liveries-of-the-2024-f1-season',
    livery: {
      ...all('#ffd60f'), chassis: hem('#ffd60f'), noseStripe: '#1c2c78', coverLow: '#ffd60f', sidepodRear: '#13974a', fin: '#13974a', mirrors: CARBON, frontWing: '#ffd60f', frontWingEnds: CARBON, rearWing: '#13974a', rearWingEnds: '#13974a',
    },
  },
  {
    races: ['2024-british'], team: 'Red Bull Racing', note: 'Fan design in Stallion Red with a camouflage pattern',
    source: 'https://f1i.com/news/512889-red-bull-unleashes-fan-designed-stallion-red-rb20-for-british-gp.html',
    livery: { nose: speckle('#c41c26', '#10142a'), noseTip: '#f5c81c', noseStripe: '#c41c26', airbox: '#f5c81c', cover: speckle('#c41c26', '#10142a'), coverLow: speckle('#10142a', '#c41c26'), sidepod: speckle('#10142a', '#c41c26'), sidepodRear: speckle('#10142a', '#c41c26'), frontWingEnds: '#c41c26' },
  },
  {
    races: ['2024-british'], team: 'Williams', note: 'Union Jack made of staff names',
    source: 'https://williamsf1.com/posts/d595537b-c0ab-4786-acd8-4a572fdbde50/staff-tribute-british-gp-williams-silverstone',
    livery: { cover: lines('#0c2a6b', '#e8e9ee'), fin: lines('#c8102e', '#e8e9ee'), coverLow: '#c8102e' },
  },
  {
    races: ['2024-belgian'], team: 'Alpine', note: 'Deadpool red and Wolverine yellow',
    source: 'https://www.planetf1.com/news/alpine-pink-livery-2024-las-vegas-grand-prix',
    livery: {
      base: CARBON, noseTip: '#cf1228', nose: edge(CARBON, '#cf1228'), noseStripe: CARBON, cover: CARBON, coverLow: CARBON, fin: '#cf1228', sidepodRear: '#cf1228', rearWing: '#cf1228', wheel: 'crimson',
    },
  },
  {
    races: ['2024-singapore'], team: 'Mercedes', note: 'Petronas green in place of the silver',
    source: 'https://www.racefans.net/2024/09/18/mercedes-rb-reveal-special-liveries-singapore-grand-prix/',
    livery: { noseTip: '#17a79c', nose: '#17a79c', noseStripe: '#17a79c' },
  },
  {
    races: ['2024-singapore'], team: 'RB', note: 'Denim effect',
    source: 'https://www.racefans.net/2024/09/18/mercedes-rb-reveal-special-liveries-singapore-grand-prix/',
    livery: {
      noseTip: '#97aabb', nose: '#97aabb', noseStripe: '#97aabb', chassis: lines('#26344a', '#435873'), sidepod: '#97aabb', sidepodRear: '#26344a', frontWing: '#97aabb', frontWingEnds: '#26344a', rearWingEnds: '#26344a', finish: 'matt',
    },
  },
  {
    races: ['2024-singapore'], team: 'McLaren', note: 'Legend Reborn: papaya mixed with the white of the MP4 era',
    source: 'https://www.mclaren.com/racing/formula-1/2024/singapore-grand-prix/mclaren-racing-and-okx-reveal-one-off-legend-reborn-livery-for-the-singapore-grand-prix/',
    livery: { cover: '#f3f3f1', coverLow: PAPAYA, sidepod: '#f3f3f1', sidepodRear: PAPAYA, airbox: PAPAYA, fin: PAPAYA, halo: CARBON, frontWing: '#f3f3f1', rearWing: '#f3f3f1' },
  },
  {
    races: ['2024-united-states'], team: 'Alpine', note: 'Sunset orange for a video game launch',
    source: 'https://www.racefans.net/2024/10/15/alpine-turn-orange-mclaren-go-chrome-for-united-states-grand-prix/',
    livery: {
      base: CARBON, noseTip: '#eda52c', nose: fade('#eda52c', '#d9701a'), noseStripe: '#eda52c', cover: fade('#eda52c', '#d9701a'), coverLow: CARBON, fin: '#d9701a', sidepod: fade('#eda52c', '#d9701a'), sidepodRear: '#d9701a', frontWing: '#eda52c',
      rearWing: '#f6eee0', wheel: 'amber',
    },
  },
  {
    races: ['2024-united-states'], team: 'McLaren', note: 'Chrome',
    source: 'https://www.formula1.com/en/latest/article/mclaren-become-latest-team-to-unveil-austin-livery-as-team-bring-back-chrome.2y7qjuLUGlzKG8O792SDBH',
    livery: { cover: chrome('#dfe4e8'), coverLow: CARBON, sidepodRear: chrome('#dfe4e8') },
  },
  {
    races: ['2024-united-states'], team: 'Haas F1 Team', note: 'Blue shades and a bald eagle',
    source: 'https://www.autoevolution.com/news/formula-1-all-the-special-liveries-at-the-2024-united-states-gp-241419.html',
    livery: { chassis: fade('#20397c', CARBON), frontWing: lines('#f2f3f4', '#d8102a') },
  },
  {
    races: ['2024-mexico-city', '2024-sao-paulo', '2024-las-vegas'], team: 'Williams', note: 'Yellow engine cover',
    source: 'https://www.williamsf1.com/posts/415fcc8a-c4b2-43cc-8db1-c2a13acb4f42/keeper-security-and-williams-racing-to-debut-special-livery',
    livery: { cover: '#ffdd10', fin: '#ffdd10' },
  },
  {
    races: ['2024-las-vegas'], team: 'RB', note: 'Glitter in blue and green',
    source: 'https://www.topgear.com/car-news/formula-one/all-glitters-blue-and-green-rb-unveils-bespangled-vegas-gp-livery',
    livery: {
      base: '#1c35a8', halo: brow('#1c35a8', '#d9302f'), noseTip: '#4f9fb4', nose: fade('#4f9fb4', '#2a62b8'), noseStripe: '#4f9fb4', chassis: '#1c35a8', coverLow: fade('#1c35a8', '#2f8f92'), sidepod: fade('#2443b8', '#2f8f92'), sidepodRear: '#2f8f92', frontWingEnds: '#2f8f92',
      rearWingEnds: '#2f8f92', finish: 'metallic',
    },
  },
  {
    races: ['2024-las-vegas'], team: 'Kick Sauber', note: 'Green flames',
    source: 'https://www.formula1.com/en/latest/article/gallery-kick-sauber-reveal-striking-livery-for-las-vegas-grand-prix-weekend.6pQTx3C7MOJZUAVzXHNMJO',
    livery: { nose: fade('#17d436', CARBON), sidepod: speckle('#17d436', CARBON), sidepodRear: speckle('#17d436', CARBON), cover: speckle(CARBON, '#17d436'), rearWing: speckle(CARBON, '#17d436'), frontWingEnds: speckle(CARBON, '#17d436'), wheel: 'blaze' },
  },
  {
    races: ['2024-las-vegas', '2024-qatar', '2024-abu-dhabi'], team: 'Alpine', note: 'All pink for the last three races',
    source: 'https://www.formula1.com/en/latest/article/gallery-alpine-unveil-all-pink-livery-for-final-three-races-of-2024-season.6SyxZPEenoW32amhmn8w23',
    livery: { ...all('#ee6fb6'), chassis: hem('#ee6fb6'), sidepod: hem('#ee6fb6'), coverLow: CARBON, frontWing: '#ee6fb6', frontWingEnds: '#ee6fb6', rearWing: '#ee6fb6', rearWingEnds: CARBON, mirrors: CARBON, wheel: 'rose' },
  },

  // 2025
  {
    races: ['2025-japanese'], team: 'Red Bull Racing', note: 'White with red, after the 1965 Honda RA272',
    source: 'https://www.formula1.com/en/latest/article/gallery-red-bull-unveil-special-white-and-red-livery-for-japanese-grand-prix.6ed0ssKwGkFA30a0HpfSVN',
    livery: { ...all('#f5f3ee'), chassis: hem('#f5f3ee'), sidepod: hem('#f5f3ee'), noseStripe: '#f5f3ee', cover: '#d3122a', airbox: '#f5f3ee', halo: '#171b2b', frontWing: CARBON, frontWingEnds: CARBON, rearWing: CARBON, rearWingEnds: CARBON, number: '#ffffff', finish: 'gloss' },
  },
  {
    races: ['2025-japanese'], team: 'Haas F1 Team', note: 'Cherry blossom',
    source: 'https://hypebeast.com/2025/4/moneygram-haas-f1-team-japanese-grand-prix-sakura-livery-info',
    livery: { nose: speckle('#f2f3f4', '#f59ac0'), sidepod: speckle('#f2f3f4', '#f59ac0'), sidepodRear: speckle('#f59ac0', '#f2f3f4'), cover: speckle(CARBON, '#f59ac0'), fin: '#f59ac0', rearWing: speckle('#f2f3f4', '#f59ac0') },
  },
  {
    races: ['2025-miami'], team: 'Racing Bulls', note: 'Bright pink',
    source: 'https://www.racefans.net/2025/05/01/racing-bulls-turns-pink-with-one-off-livery-for-miami-grand-prix/',
    livery: {
      ...all('#e4479c'), noseTip: '#f5f1f4', nose: hem('#f5f1f4'), noseStripe: '#f5f1f4', chassis: '#f5f1f4', halo: '#f5f1f4', cover: speckle('#e4479c', '#f7b3d2'), sidepod: hem('#e4479c'),
      frontWingEnds: '#b43a7c', rearWing: '#f5f1f4', rearWingEnds: CARBON, wheel: 'pink', number: '#17181b',
    },
  },
  {
    races: ['2025-miami'], team: 'Ferrari', note: 'Blue and white over the red',
    source: 'https://racingnews365.com/ferrari-special-miami-gp-livery',
    livery: { cover: '#f1f1ef', coverLow: '#2a52cc', fin: '#f1f1ef', airbox: '#c41621', frontWingEnds: '#f1f1ef', rearWing: '#f1f1ef', rearWingEnds: '#2a52cc', wheel: 'azure' },
  },
  {
    races: ['2025-miami'], team: 'Kick Sauber', note: 'Art car in green and grey',
    source: 'https://www.planetf1.com/news/2025-miami-grand-prix-sauber-livery-revealed',
    livery: {
      noseTip: '#22c81f', nose: '#22c81f', noseStripe: speckle('#22c81f', '#3a3d42'), chassis: '#22c81f', halo: '#22c81f', airbox: CARBON, frontWing: '#22c81f', frontWingEnds: CARBON,
    },
  },
  {
    races: ['2025-spanish'], team: 'Kick Sauber', note: 'Black, with a few green pixels',
    source: 'https://www.everythingmotorsport.com/best-and-worst-special-liveries-of-f1-so-far/',
    livery: { nose: check('#0fae1c', CARBON), chassis: check(CARBON, '#0fae1c'), airbox: CARBON, frontWing: check(CARBON, '#0fae1c'), number: '#ffffff', wheel: 'pixel' },
  },
  {
    races: ['2025-canadian'], team: 'Haas F1 Team', note: 'The grey, black and red of 2016 for a 200th race',
    source: 'https://www.planetf1.com/news/haas-new-livery-for-2025-canadian-grand-prix',
    livery: {
      base: '#b3b5b7', noseTip: '#c81a24', nose: hem('#c81a24', '#b3b5b7'), noseStripe: '#3b3d40', chassis: '#b3b5b7', halo: '#b3b5b7', cover: '#3c3f42', coverLow: CARBON, fin: '#3c3f42', airbox: '#3c3f42', sidepod: hem('#b3b5b7'),
      sidepodRear: '#3c3f42', frontWing: '#c81a24', frontWingEnds: '#c81a24', rearWing: '#c81a24', rearWingEnds: '#c81a24', number: '#ffffff',
    },
  },
  {
    races: ['2025-british'], team: 'McLaren', note: 'Chrome',
    source: 'https://www.formula1.com/en/latest/article/mclaren-reveal-chrome-livery-for-silverstone.205orpMlPrDyyjorzSdh8f',
    livery: { base: '#c3c8cc', nose: hem('#f2691f'), noseTip: '#f2691f', noseStripe: '#f2691f', chassis: hem('#f2691f'), airbox: '#f2691f', cover: chrome('#dfe4e8'), coverLow: CARBON, sidepod: hem('#f2691f'), sidepodRear: chrome('#dfe4e8'), frontWing: chrome('#dfe4e8'), frontWingEnds: '#c3c8cc', rearWing: '#f2691f', rearWingEnds: '#f2691f', halo: CARBON, finish: 'metallic' },
  },
  {
    races: ['2025-british'], team: 'Racing Bulls', note: 'Street art by Slawn',
    source: 'https://www.the-race.com/formula-1/all-the-special-liveries-2025-f1-british-grand-prix/',
    livery: { nose: speckle(WHITE, '#17181b'), chassis: speckle(WHITE, '#17181b'), coverLow: speckle(WHITE, '#17181b'), sidepod: speckle(WHITE, '#17181b'), sidepodRear: speckle(WHITE, '#17181b') },
  },
  {
    races: ['2025-british'], team: 'Mercedes', note: 'Orange stars on the engine cover',
    source: 'https://www.the-race.com/formula-1/all-the-special-liveries-2025-f1-british-grand-prix/',
    livery: { cover: speckle(CARBON, '#ff6a13') },
  },
  {
    races: ['2025-british'], team: 'Williams', note: 'Union Jack on the nose',
    source: 'https://www.autoevolution.com/news/f1-all-the-special-liveries-for-the-2025-british-grand-prix-253867.html',
    livery: { noseTip: '#ffffff', noseStripe: '#c8102e' },
  },
  {
    races: ['2025-italian'], team: 'Ferrari', note: "Niki Lauda's 1975 312T: brighter red, white engine cover",
    source: 'https://www.ferrari.com/en-BE/formula1/articles/scuderia-ferrari-hp-celebrates-50th-anniversary-of-niki-lauda-first-world-title-at-monza',
    livery: {
      base: '#c21725', chassis: hem('#c21725'), sidepod: hem('#c21725'), cover: '#efeeea', coverLow: '#c21725', fin: '#efeeea', airbox: '#efeeea', frontWing: CARBON, rearWing: CARBON, rearWingEnds: '#c21725',
      wheel: 'gold', finish: 'gloss',
    },
  },
  {
    races: ['2025-united-states'], team: 'McLaren', note: 'Iridescent white stripe',
    source: 'https://www.racefans.net/2025/10/15/mclaren-aston-martin-and-racing-bulls-reveal-special-us-gp-liveries/',
    livery: { cover: '#dbe8f1', coverLow: CARBON, sidepod: CARBON, sidepodRear: '#cfe2ef', airbox: PAPAYA, wheel: 'rainbow' },
  },
  {
    races: ['2025-united-states'], team: 'Haas F1 Team', note: 'Stars and stripes on the wings, sidepods and engine cover',
    source: 'https://www.planetf1.com/news/haas-unveil-special-2025-united-states-grand-prix-livery',
    livery: { nose: lines(WHITE, '#c81a24'), frontWing: lines('#ffffff', '#c81a24'), sidepod: lines(WHITE, '#c81a24'), sidepodRear: speckle('#1c2340', '#ffffff'), rearWingEnds: WHITE },
  },
  {
    races: ['2025-united-states'], team: 'Racing Bulls', note: 'Tortoise shell in black and amber',
    source: 'https://www.racefans.net/2025/10/15/mclaren-aston-martin-and-racing-bulls-reveal-special-us-gp-liveries/',
    livery: {
      chassis: speckle(WHITE, '#c9661f'), coverLow: speckle('#1d130d', '#e08a2c'), sidepod: speckle('#1d130d', '#e08a2c'), sidepodRear: speckle('#1d130d', '#e08a2c'), frontWingEnds: speckle('#1d130d', '#e08a2c'), wheel: 'tortoise',
    },
  },
  {
    races: ['2025-united-states'], team: 'Aston Martin', note: 'Neon yellow highlights and equations',
    source: 'https://speedcafe.com/f1-news-2025-united-states-grand-prix-cota-liveries-photos-mclaren-racing-bulls-aston-martin-williams-haas/',
    livery: { frontWing: CARBON, rearWing: CARBON, rearWingEnds: CARBON },
  },
  {
    races: ['2025-united-states'], team: 'Williams', note: 'The white and blue of 2002',
    source: 'https://speedcafe.com/f1-news-2025-united-states-grand-prix-cota-liveries-photos-mclaren-racing-bulls-aston-martin-williams-haas/',
    livery: {
      base: '#262a86', noseTip: '#f1f2f5', nose: hem('#f1f2f5'), noseStripe: '#f1f2f5', chassis: hem('#262a86'), sidepod: hem('#262a86'), fin: '#f1f2f5', halo: CARBON,
      frontWingEnds: '#262a86', rearWing: '#262a86', rearWingEnds: '#f1f2f5', number: '#262a86',
    },
  },
  {
    races: ['2025-united-states', '2025-mexico-city', '2025-sao-paulo'], team: 'Alpine', note: 'Yellow for Mercado Libre',
    source: 'https://www.alpinef1.com/news/mercado-libre-special-livery',
    livery: { coverLow: fade(ALPINE_BLUE, '#ffe11a'), fin: '#ffe11a', rearWing: '#ffe11a', rearWingEnds: '#ffe11a' },
  },
  {
    races: ['2025-sao-paulo'], team: 'Williams', note: 'Gulf powder blue and orange',
    source: 'https://www.racefans.net/2025/12/28/which-f1-teams-created-the-best-and-worst-special-livery-design-during-2025/',
    livery: { ...all('#bfe0ee'), noseTip: '#f5721f', nose: hem('#bfe0ee'), noseStripe: '#f5721f', chassis: hem('#bfe0ee'), sidepod: hem('#bfe0ee'), sidepodRear: '#3230c4', airbox: '#a8542a', fin: '#f5721f', frontWing: CARBON, frontWingEnds: CARBON, rearWing: CARBON, rearWingEnds: '#3230c4', halo: '#f5721f', number: '#ffffff' },
  },
  {
    races: ['2025-las-vegas'], team: 'Williams', note: 'Black with rainbow accents',
    source: 'https://www.planetf1.com/news/williams-special-las-vegas-gp-dark-livery',
    livery: { ...all('#121318'), noseStripe: lines('#121318', '#c24be0'), airbox: '#a8542a', coverLow: '#121318', sidepodRear: '#2c22c0', frontWing: CARBON, frontWingEnds: CARBON, rearWing: '#2a5fd0', rearWingEnds: '#2c22c0', number: '#ffffff' },
  },
  {
    races: ['2025-las-vegas'], team: 'Racing Bulls', note: 'Holographic',
    source: 'https://www.motorsport.com/f1/news/racing-bulls-unveils-holographic-f1-las-vegas-livery/10777641/',
    livery: {
      base: speckle('#eef1f6', '#c4a3ee'), chassis: speckle('#eef1f6', '#c4a3ee'), coverLow: speckle('#eef1f6', '#7fd0ec'), sidepod: speckle('#eef1f6', '#7fd0ec'), sidepodRear: speckle('#c4a3ee', '#7fd0ec'),
      frontWingEnds: '#a57fe6', rearWingEnds: '#4cc7d6', finish: 'pearl', wheel: 'silver',
    },
  },
  {
    races: ['2025-las-vegas', '2025-qatar', '2025-abu-dhabi'], team: 'Alpine', note: 'Pinker for the last races',
    source: 'https://www.the-race.com/formula-1/every-special-f1-livery-2025-vegas-grand-prix/',
    livery: { sidepod: PINK, sidepodRear: PINK, coverLow: PINK },
  },

  // 2026
  {
    races: ['2026-australian', '2026-chinese', '2026-japanese', '2026-canadian', '2026-monaco', '2026-barcelona'], team: 'Cadillac', note: 'Debut car: white on its left side, black on its right',
    source: 'https://www.motorsport.com/f1/news/cadillac-reveals-two-sided-2026-livery-for-its-maiden-f1-season/10796105/',
    livery: {
      base: '#eceded', nose: hem('#eceded'), chassis: { left: hem('#eceded'), right: CARBON }, sidepod: { left: '#eceded', right: CARBON }, sidepodRear: { left: fade('#eceded', '#8e9296'), right: fade(CARBON, '#8e9296') },
      cover: { left: '#eceded', right: CARBON }, coverLow: { left: '#eceded', right: CARBON }, fin: { left: '#eceded', right: CARBON }, airbox: '#c4c7ca',
    },
  },
  {
    races: ['2026-japanese'], team: 'Haas F1 Team', note: 'Godzilla artwork over white, black and red',
    source: 'https://www.motorsport.com/f1/news/haas-godzilla-livery-f1-japanese-gp/10807718/',
    livery: { cover: speckle(WHITE, '#26292d'), coverLow: speckle(CARBON, '#d8102a'), sidepod: speckle(WHITE, '#26292d'), sidepodRear: speckle('#d8102a', CARBON), fin: speckle(CARBON, '#d8102a') },
  },
  {
    races: ['2026-japanese'], team: 'Racing Bulls', note: 'Cherry blossom calligraphy in white, red and silver',
    source: 'https://www.racefans.net/2026/03/21/racing-bulls-reveal-special-livery-for-japanese-grand-prix/',
    livery: { noseTip: '#d5173a', noseStripe: '#d5173a', cover: speckle('#f4f5f8', '#d5173a'), coverLow: '#d5173a', airbox: '#d5173a', sidepod: speckle('#f4f5f8', '#d5173a'), sidepodRear: '#c4c7ca', frontWingEnds: '#d5173a', rearWing: '#d5173a', number: '#d5173a' },
  },
  {
    races: ['2026-miami'], team: 'Racing Bulls', note: 'Citrus yellow with silver and white',
    source: 'https://f1chronicle.com/racing-bulls-launch-yellow-livery-for-miami/',
    livery: { ...all('#ffe03a'), chassis: speckle('#ffe03a', '#ffffff'), cover: speckle('#ffe03a', '#ffffff'), coverLow: '#c9ced1', sidepodRear: speckle('#ffe03a', '#c9d64a'), noseStripe: '#ffffff', number: '#17181b' },
  },
  {
    races: ['2026-miami'], team: 'Cadillac', note: 'Stars and stripes in black and white',
    source: 'https://en.wikipedia.org/wiki/Cadillac_MAC-26',
    livery: { frontWing: speckle(CARBON, '#ffffff'), cover: lines('#eceded', CARBON), fin: lines('#eceded', CARBON), sidepodRear: lines(CARBON, '#eceded') },
  },
  {
    races: ['2026-miami'], team: 'Alpine', note: 'Yellow for Mercado Libre',
    source: 'https://www.formula1.com/en/latest/article/from-a-michael-schumacher-special-to-a-godzilla-takeover-the-best-special-liveries-of-the-2026-f1-season.oYPKeDlmd3VRDbW0s0uUk',
    livery: { sidepodRear: '#ffe600', airbox: '#ffe600', fin: '#ffe600' },
  },
  {
    races: ['2026-monaco'], team: 'Audi', note: 'Tazio Nuvolari yellow in place of the red',
    source: 'https://www.racefans.net/2026/06/04/audi-pays-tribute-to-nuvolari-with-part-yellow-monaco-grand-prix-livery/',
    livery: { coverLow: '#ffe11a', fin: '#ffe11a', sidepodRear: '#ffe11a', frontWingEnds: '#ffe11a', rearWing: '#ffe11a' },
  },
  {
    races: ['2026-monaco'], team: 'Aston Martin', note: 'Iridescent copper',
    source: 'https://www.formula1.com/en/latest/article/from-a-michael-schumacher-special-to-a-godzilla-takeover-the-best-special-liveries-of-the-2026-f1-season.oYPKeDlmd3VRDbW0s0uUk',
    livery: { noseTip: '#b8743a', nose: edge('#b8743a', '#077a79'), noseStripe: '#b8743a', chassis: fade('#b8743a', '#077a79'), cover: '#b8743a', sidepod: hem('#077a79'), sidepodRear: CARBON, finish: 'metallic' },
  },
  {
    races: ['2026-monaco', '2026-barcelona'], team: 'McLaren', note: '1,000th Grand Prix: metallic papaya and anthracite',
    source: 'https://en.wikipedia.org/wiki/McLaren_MCL40',
    livery: {
      base: '#e8541a', nose: check('#e8541a', '#2b2e32'), noseTip: '#e8541a', noseStripe: '#e8541a', chassis: check('#e8541a', '#2b2e32'), cover: check('#2b2e32', '#e8541a'), coverLow: check('#e8541a', '#2b2e32'), fin: '#e8541a',
      sidepod: check('#e8541a', '#2b2e32'), sidepodRear: check('#2b2e32', '#e8541a'), airbox: '#2b2e32', frontWing: '#e8541a', frontWingEnds: '#e8541a', rearWing: '#e8541a', rearWingEnds: '#e8541a', finish: 'metallic',
    },
  },
  {
    races: ['2026-british'], team: 'McLaren', note: 'White and green after the first McLaren, the 1966 M2B',
    source: 'https://speedcafe.com/f1-news-2026-british-grand-prix-silverstone-mclaren-williams-special-liveries-celebration-gallery-pictures/',
    livery: { ...all('#f1f2f2'), noseStripe: '#0b6b3a', chassis: hem('#f1f2f2'), sidepod: hem('#f1f2f2'), frontWing: CARBON, halo: CARBON, rearWing: CARBON, rearWingEnds: CARBON, number: '#17181b' },
  },
  {
    races: ['2026-british'], team: 'Williams', note: 'Union Jack on nose and sidepods',
    source: 'https://www.formula1.com/en/latest/article/williams-reveal-special-livery-for-home-race-at-silverstone.6FxNnNqJ3D4OTcBqb6oRe6',
    livery: { noseTip: '#c8102e', noseStripe: '#c8102e', nose: '#ffffff', sidepod: lines('#1255d6', '#ffffff'), sidepodRear: lines('#c8102e', '#ffffff'), number: '#1255d6' },
  },
  {
    races: ['2026-british'], team: 'Cadillac', note: '250 years of independence in red, white and blue',
    source: 'https://en.wikipedia.org/wiki/Cadillac_MAC-26',
    livery: { sidepodRear: lines('#ffffff', '#c8102e'), coverLow: lines('#ffffff', '#c8102e'), fin: speckle('#1f3a7a', '#ffffff'), airbox: '#1f3a7a', nose: '#ffffff', noseStripe: '#1f3a7a' },
  },
  {
    races: ['2026-italian'], team: 'Ferrari', note: "Michael Schumacher's 1996 car: classic Rosso Corsa",
    source: 'https://www.formula1.com/en/latest/article/from-a-michael-schumacher-special-to-a-godzilla-takeover-the-best-special-liveries-of-the-2026-f1-season.oYPKeDlmd3VRDbW0s0uUk',
    livery: { base: '#c0101a', noseTip: '#c0101a', nose: '#c0101a', noseStripe: '#c0101a', chassis: hem('#c0101a'), cover: '#c0101a', coverLow: '#c0101a', airbox: '#c0101a', halo: '#c0101a', fin: '#c0101a', sidepod: '#c0101a', sidepodRear: '#c0101a', frontWing: '#f1f1ef', rearWing: '#f1f1ef' },
  },
  {
    races: ['2026-spanish'], team: 'Williams', note: 'White, green and navy after the 1981 FW07C',
    source: 'https://www.formula1.com/en/latest/article/gallery-williams-reveal-1981-inspired-special-edition-livery-ahead-of-spanish-gp-in-madrid.vJj60otd7GvQvPZpvPRLJ',
    livery: { ...all('#f5f6f4'), noseStripe: '#12265e', noseTip: '#0b7a45', coverLow: '#0b7a45', sidepodRear: '#0b7a45', airbox: '#12265e', fin: '#12265e', halo: CARBON, frontWingEnds: '#0b7a45', rearWingEnds: '#12265e', number: '#12265e' },
  },
  {
    races: ['2026-singapore'], team: 'Audi', note: 'Titanium with blue and purple Peranakan motifs',
    source: 'https://www.pitdebrief.com/post/all-the-special-liveries-for-the-2026-f1-season/',
    livery: { sidepod: speckle('#a9adb0', '#5a4bd1'), sidepodRear: speckle('#5a4bd1', '#2f8fe0'), coverLow: '#5a4bd1', fin: '#2f8fe0', frontWingEnds: '#5a4bd1', rearWing: speckle('#5a4bd1', '#2f8fe0') },
  },
  {
    races: ['2026-malaysian'], team: 'Mercedes', note: "Petronas green and black for Malaysia's return",
    source: 'https://www.malaymail.com/news/sports/2026/10/01/mercedes-unveil-petronasgreen-w17-livery-as-f1-roars-back-to-sepang/237245',
    livery: { noseTip: '#12a594', nose: edge('#12a594', '#d9e3e4'), noseStripe: '#12a594', chassis: edge('#12a594', '#d9e3e4'), sidepod: hem('#12a594'), coverLow: lines(CARBON, '#12a594') },
  },
  {
    races: ['2026-united-states'], team: 'Ferrari', note: 'Design sketches in black on a white engine cover',
    source: 'https://www.ferrari.com/en-EN/formula1/articles/united-states-grand-prix-2026-livery',
    livery: { cover: lines('#f1f1ef', '#9a9da1'), coverLow: lines('#f1f1ef', '#9a9da1'), fin: lines('#f1f1ef', '#9a9da1') },
  },
  {
    races: ['2026-united-states'], team: 'Haas F1 Team', note: 'Second Godzilla design: electric blue on white',
    source: 'https://www.gpfans.com/en/f1-news/1091828/f1-ranking-liveries-2026-us-grand-prix-ferrari-haas-godzilla-mercedes/',
    livery: { cover: speckle(WHITE, '#35c2e0'), coverLow: speckle(CARBON, '#35c2e0'), sidepod: speckle(WHITE, '#35c2e0'), sidepodRear: speckle('#35c2e0', WHITE), fin: '#35c2e0', frontWingEnds: '#35c2e0', noseTip: '#35c2e0', nose: edge(WHITE, '#35c2e0'), noseStripe: '#35c2e0', airbox: WHITE, rearWing: '#35c2e0' },
  },
  {
    races: ['2026-united-states'], team: 'Mercedes', note: 'Chromed blue in place of the silver',
    source: 'https://www.motorsport.com/f1/news/mercedes-f1-unveils-dramatic-new-look-for-united-states-grand-prix/10866765/',
    livery: { noseTip: metallic('#4f7fb4'), nose: edge('#4f7fb4', TURQUOISE, 'metallic'), noseStripe: metallic('#4f7fb4'), chassis: metallic('#4f7fb4'), sidepod: fade('#4f7fb4', '#1c3f63', 'metallic'), sidepodRear: metallic('#2b4d72'), cover: speckle('#1d2f44', '#7f9dbb') },
  },
  {
    races: ['2026-united-states'], team: 'Cadillac', note: 'Western stitching and denim',
    source: 'https://speedcafe.com/f1-news-2026-las-vegas-grand-prix-livery-cadillac-gallery-photos-special-lights/',
    livery: { sidepodRear: lines('#2f4a78', '#4f6fa3'), coverLow: lines('#2f4a78', '#4f6fa3') },
  },
  {
    races: ['2026-united-states'], team: 'Aston Martin', note: 'Blue shades at the front',
    source: 'https://sports.yahoo.com/articles/f1-us-grand-prix-2026-122645535.html',
    livery: { noseTip: '#2a6fdb', nose: fade('#2a6fdb', '#077a79'), frontWingEnds: '#2a6fdb' },
  },
  {
    races: ['2026-mexico-city'], team: 'McLaren', note: 'Fan artwork on blue sidepods',
    source: 'https://sports.yahoo.com/articles/mclaren-unveils-fan-designed-special-130100465.html',
    livery: { sidepod: speckle('#1b57d8', '#ffffff') },
  },
  {
    races: ['2026-sao-paulo'], team: 'Audi', note: 'Dark green and gold with the São Paulo pavement pattern',
    source: 'https://contenthub.audif1.com/en/releases/sao-paulos-soul-takes-to-the-track-audi-revolut-f1-team-unveils-special-revolut-designed-livery-359',
    livery: { base: '#0d4a34', noseTip: '#d9a93a', nose: '#0d4a34', chassis: '#0d4a34', sidepod: check('#0d4a34', '#d9a93a'), cover: check('#0d4a34', '#d9a93a'), coverLow: '#d9a93a', fin: '#d9a93a', sidepodRear: '#0d4a34', frontWingEnds: '#d9a93a', rearWing: '#d9a93a', rearWingEnds: '#0d4a34', number: '#ffffff' },
  },
  {
    races: ['2026-las-vegas'], team: 'Williams', note: 'Blue chrome and bare carbon',
    source: 'https://speedcafe.com/f1-news-2026-las-vegas-grand-prix-williams-aston-martin-livery-new-gallery-pictures-updated/',
    livery: { ...all('#2b6bff'), coverLow: CARBON, sidepodRear: CARBON, airbox: CARBON, halo: CARBON, frontWing: CARBON, finish: 'chrome' },
  },
  {
    races: ['2026-las-vegas'], team: 'Aston Martin', note: 'Sweeping white over the green',
    source: 'https://speedcafe.com/f1-news-2026-las-vegas-grand-prix-williams-aston-martin-livery-new-gallery-pictures-updated/',
    livery: { sidepodRear: '#ffffff', coverLow: '#ffffff', noseStripe: '#ffffff', rearWingEnds: '#ffffff', frontWingEnds: '#ffffff' },
  },
  {
    races: ['2026-las-vegas'], team: 'Cadillac', note: 'Translucent look with a rainbow sheen',
    source: 'https://www.planetf1.com/news/cadillac-las-vegas-grand-prix-2026-livery',
    livery: { chassis: speckle('#eceded', '#d8c8f0'), cover: speckle('#eceded', '#bfe6ee'), sidepod: speckle('#eceded', '#f0cfe2'), coverLow: lines(CARBON, '#7f8fa8'), sidepodRear: lines(CARBON, '#7f8fa8'), finish: 'pearl' },
  },
  {
    races: ['2026-las-vegas', '2026-qatar', '2026-abu-dhabi'], team: 'Alpine', note: 'Extra pink for the last races',
    source: 'https://www.racefans.net/2026/12/20/which-team-produced-the-best-and-worst-special-livery-design-of-2026/',
    livery: { coverLow: PINK, airbox: PINK, fin: PINK },
  },
]

/** The one-off design a driver's car wore in a race, if it did. */
export const specialFor = (raceId: string, driver: { team: string; code: string }) =>
  SPECIALS.find((s) => s.team === driver.team && s.races.includes(raceId) && (!s.drivers || s.drivers.includes(driver.code)))

/** The livery a driver's car wore in a race. Unknown teams get the feed's team colour. */
export function liveryFor(raceId: string, driver: { team: string; code: string; color: string }): Livery {
  const season = Number(raceId.slice(0, 4))
  const base = TEAMS[season]?.[driver.team] ?? {
    base: driver.color, frontWing: CARBON, rearWingEnds: CARBON, halo: CARBON, coverLow: CARBON, number: '#ffffff',
  }
  const special = specialFor(raceId, driver)
  return special ? { ...base, ...special.livery } : base
}
