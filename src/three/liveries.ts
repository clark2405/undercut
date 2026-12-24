/**
 * What each team's car looked like in each season, and the one-off designs.
 *
 * The colours follow written descriptions of the cars, in broad zones and with no logos.
 * Which part carries which colour is a best guess where a report did not say. `source`
 * on a one-off says where it was reported. One-offs whose colours no report gave are left out.
 */

/** `metallic` has flakes under the lacquer, `chrome` is a mirror and `pearl` changes colour with the angle. */
export type Finish = 'matt' | 'gloss' | 'metallic' | 'chrome' | 'pearl'

/** `fade` runs from `a` at the nose to `b` at the tail. The others draw `b` over `a`. */
export type Pattern = 'plain' | 'fade' | 'speckle' | 'check' | 'lines'
/** A finish given here wins over the car's. */
export type Paint = string | { a: string; b: string; pattern: Pattern; finish?: Finish }
/** One paint for both sides, or one for the car's left and one for its right. */
export type Sided = Paint | { left: Paint; right: Paint }

/**
 * A smooth cover, real spokes with the cover behind them, a cover with a thin ring of coloured
 * arcs, or a cover with this many spokes drawn on it.
 */
export type WheelStyle = 'disc' | 'spokes' | 'arcs' | number

export interface Livery {
  /** Everything not listed below. */
  base: Paint
  noseTip?: Paint
  nose?: Paint
  /** The stripe along the top of the nose. */
  noseStripe?: Paint
  /** The sides of the cockpit. */
  chassis?: Sided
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
  /** The wheel covers, or the spokes where they can be seen. Dark when left out. */
  rim?: Paint
  wheel?: WheelStyle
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

const CARBON = '#17181b'
const fade = (a: string, b: string): Paint => ({ a, b, pattern: 'fade' })
const speckle = (a: string, b: string): Paint => ({ a, b, pattern: 'speckle' })
const check = (a: string, b: string): Paint => ({ a, b, pattern: 'check' })
const lines = (a: string, b: string): Paint => ({ a, b, pattern: 'lines' })
const chrome = (a: string): Paint => ({ a, b: a, pattern: 'plain', finish: 'chrome' })

const RED_BULL: Livery = {
  base: '#14213f', noseTip: '#ffc20e', noseStripe: '#c8102e', airbox: '#ffc20e', cover: '#14213f',
  sidepod: '#14213f', sidepodRear: '#c8102e', frontWingEnds: '#c8102e', rearWing: '#c8102e', rearWingEnds: '#14213f',
  halo: '#14213f', number: '#ffffff', finish: 'matt',
}
const MCLAREN: Livery = {
  base: '#ff8000', nose: '#ff8000', chassis: '#ff8000', cover: '#ff8000', coverLow: CARBON, sidepod: CARBON,
  sidepodRear: '#ff8000', halo: CARBON, airbox: CARBON, fin: '#ff8000', frontWing: CARBON, frontWingEnds: '#ff8000',
  rearWing: '#ff8000', rearWingEnds: CARBON, wheel: 'arcs', number: '#17181b',
}
const ALPINE: Livery = {
  base: '#0a4bb5', noseTip: '#ff7fc0', nose: '#ff7fc0', chassis: '#0a4bb5', cover: '#0a4bb5', coverLow: CARBON,
  sidepod: '#ff7fc0', sidepodRear: '#0a4bb5', airbox: '#0a4bb5', halo: CARBON, fin: '#0a4bb5', frontWing: CARBON,
  frontWingEnds: '#ff7fc0', rearWing: '#ff7fc0', rearWingEnds: '#0a4bb5', number: '#ffffff',
}
const ASTON: Livery = {
  base: '#00594f', nose: '#00594f', noseStripe: '#cedc00', cover: '#00594f', coverLow: CARBON, sidepodRear: '#00594f',
  halo: CARBON, airbox: '#00594f', frontWing: '#00594f', frontWingEnds: '#cedc00', rearWing: '#00594f', rearWingEnds: '#00594f',
  floorEdge: '#cedc00', number: '#ffffff',
}
const HAAS: Livery = {
  base: '#f2f3f4', noseTip: '#d8102a', nose: '#f2f3f4', chassis: CARBON, cover: CARBON, coverLow: '#d8102a',
  sidepod: '#f2f3f4', sidepodRear: CARBON, halo: CARBON, airbox: '#d8102a', frontWing: CARBON, frontWingEnds: '#d8102a',
  rearWing: '#f2f3f4', rearWingEnds: CARBON, fin: '#f2f3f4', number: '#17181b',
}
const RACING_BULLS_WHITE: Livery = {
  base: '#f4f5f8', noseTip: '#1634c8', noseStripe: '#d7263d', cover: '#f4f5f8', coverLow: '#1634c8', airbox: '#1634c8',
  halo: '#f4f5f8', sidepod: '#f4f5f8', sidepodRear: '#1634c8', frontWing: '#f4f5f8', frontWingEnds: '#1634c8',
  rearWing: '#1634c8', rearWingEnds: '#f4f5f8', number: '#1634c8',
}

/** Season, then the team name used in the race files. */
export const TEAMS: Record<number, Record<string, Livery>> = {
  2024: {
    // Mostly bare carbon with streaks of blue and pink.
    Alpine: {
      base: CARBON, noseTip: '#ff7fc0', nose: CARBON, noseStripe: '#0a4bb5', chassis: CARBON, cover: CARBON, coverLow: '#0a4bb5', fin: '#0a4bb5',
      airbox: CARBON, halo: CARBON, sidepod: CARBON, sidepodRear: '#0a4bb5', frontWing: CARBON, frontWingEnds: '#ff7fc0', rearWing: '#0a4bb5',
      rearWingEnds: CARBON, number: '#ffffff', finish: 'matt',
    },
    'Aston Martin': ASTON,
    // Red, with yellow and white stripes across nose and engine cover.
    Ferrari: {
      base: '#d6001c', noseStripe: '#fff200', coverLow: '#d6001c', fin: '#ffffff', halo: '#d6001c', airbox: '#d6001c',
      frontWing: CARBON, frontWingEnds: '#d6001c', rearWing: '#d6001c', rearWingEnds: CARBON, number: '#ffffff', finish: 'matt',
    },
    // Mostly bare carbon in 2024.
    'Haas F1 Team': { ...HAAS, base: CARBON, nose: CARBON, sidepod: CARBON, sidepodRear: '#f2f3f4', fin: '#d8102a', number: '#ffffff' },
    'Kick Sauber': {
      base: CARBON, noseTip: '#00e701', nose: CARBON, noseStripe: '#00e701', chassis: CARBON, sidepod: '#00e701', sidepodRear: CARBON,
      cover: CARBON, coverLow: CARBON, airbox: '#00e701', halo: CARBON, frontWing: CARBON, frontWingEnds: '#00e701', rearWing: '#00e701',
      rearWingEnds: CARBON, number: '#ffffff',
    },
    McLaren: MCLAREN,
    // Silver on top at the front, black behind, turquoise along the sides.
    Mercedes: {
      base: CARBON, noseTip: '#c9ced1', nose: '#c9ced1', chassis: fade('#c9ced1', '#4a4e52'), sidepod: CARBON, sidepodRear: CARBON,
      cover: CARBON, airbox: '#a01522', halo: CARBON, frontWing: CARBON, frontWingEnds: '#00d2be', rearWing: CARBON, rearWingEnds: '#c9ced1',
      floorEdge: '#00d2be', number: '#17181b',
    },
    // Blue with white and red, after the 2017 to 2019 Toro Rosso.
    RB: {
      base: '#1b3fc4', noseTip: '#e8e9ee', noseStripe: '#e8e9ee', cover: '#1b3fc4', coverLow: '#e8e9ee', sidepod: '#1b3fc4', sidepodRear: '#e8e9ee',
      airbox: '#d7263d', halo: '#1b3fc4', frontWing: CARBON, frontWingEnds: '#d7263d', rearWing: '#d7263d', rearWingEnds: '#1b3fc4', number: '#ffffff', finish: 'metallic',
    },
    'Red Bull Racing': RED_BULL,
    Williams: {
      base: '#0c2a6b', noseTip: '#0c2a6b', noseStripe: '#4aa8ff', cover: '#0c2a6b', coverLow: '#0c2a6b', sidepodRear: '#1f6fe0', airbox: '#0c2a6b',
      halo: CARBON, frontWing: '#0c2a6b', frontWingEnds: '#4aa8ff', rearWing: '#0c2a6b', rearWingEnds: '#1f6fe0', number: '#ffffff', finish: 'matt',
    },
  },
  2025: {
    Alpine: ALPINE,
    // Green, with far more black than before.
    'Aston Martin': { ...ASTON, sidepod: '#00594f', sidepodRear: CARBON, frontWing: CARBON, rearWingEnds: CARBON },
    // A darker red, with a white band across the engine cover.
    Ferrari: {
      base: '#c8001a', noseStripe: '#c8001a', cover: '#c8001a', coverLow: '#ffffff', fin: '#ffffff', halo: '#c8001a', airbox: '#c8001a',
      frontWing: CARBON, frontWingEnds: '#ffffff', rearWing: '#c8001a', rearWingEnds: CARBON, number: '#ffffff', finish: 'matt',
    },
    'Haas F1 Team': HAAS,
    // Green at the front, pixels breaking up into black at the back.
    'Kick Sauber': {
      base: CARBON, noseTip: '#00e701', nose: '#00e701', chassis: '#00e701', sidepod: check('#00e701', CARBON), sidepodRear: CARBON, cover: CARBON,
      coverLow: check(CARBON, '#00e701'), airbox: CARBON, halo: CARBON, frontWing: CARBON, frontWingEnds: '#00e701', rearWing: '#00e701', rearWingEnds: CARBON, number: '#17181b',
    },
    McLaren: MCLAREN,
    // The silver now reaches back over the flanks and engine cover.
    Mercedes: {
      base: CARBON, noseTip: '#d5dadd', nose: '#d5dadd', chassis: '#d5dadd', sidepod: fade('#b9bfc3', CARBON), sidepodRear: CARBON, cover: fade('#8d9397', CARBON),
      airbox: '#a01522', halo: CARBON, frontWing: CARBON, frontWingEnds: '#00d2be', rearWing: CARBON, rearWingEnds: '#b9bfc3', floorEdge: '#00d2be', number: '#17181b',
    },
    'Racing Bulls': RACING_BULLS_WHITE,
    'Red Bull Racing': RED_BULL,
    // Navy at the front, a brighter blue at the back.
    Williams: {
      base: '#0b2358', noseTip: '#0b2358', noseStripe: '#5cc3ff', cover: '#1868db', coverLow: '#1868db', sidepod: fade('#0b2358', '#1868db'), sidepodRear: '#1868db',
      airbox: '#1868db', fin: '#ffffff', halo: CARBON, frontWing: '#0b2358', frontWingEnds: '#5cc3ff', rearWing: '#1868db', rearWingEnds: '#0b2358', number: '#ffffff',
    },
  },
  // Teams were free to choose their wheels from 2026 on. The number of drawn-on spokes, and who shows
  // the real ones, is from https://www.auto-motor-und-sport.de/formel-1/felgen-design-speichen-f1-raeder/
  2026: {
    Alpine: ALPINE,
    'Aston Martin': { ...ASTON, sidepodRear: CARBON, coverLow: CARBON, rearWingEnds: CARBON, wheel: 6 },
    // Titanium in front, carbon and red behind.
    Audi: {
      base: '#a9adb0', noseTip: '#a9adb0', nose: '#a9adb0', chassis: '#a9adb0', sidepod: '#a9adb0', sidepodRear: CARBON, cover: CARBON, coverLow: '#f50537',
      airbox: CARBON, halo: CARBON, fin: '#f50537', frontWing: CARBON, frontWingEnds: '#f50537', rearWing: '#f50537', rearWingEnds: CARBON, wheel: 10, number: '#17181b', finish: 'gloss',
    },
    // The symmetrical car used from Austria on. The two-sided debut car is a special below.
    Cadillac: {
      base: '#eceded', noseTip: '#eceded', nose: '#eceded', noseStripe: CARBON, chassis: '#eceded', sidepod: '#eceded', sidepodRear: CARBON, cover: '#eceded', coverLow: CARBON,
      airbox: CARBON, fin: CARBON, halo: CARBON, frontWing: CARBON, frontWingEnds: '#c4c7ca', rearWing: '#eceded', rearWingEnds: CARBON, number: '#17181b',
    },
    // White takes most of the engine cover.
    Ferrari: {
      base: '#dc0018', noseStripe: '#dc0018', cover: '#ffffff', coverLow: '#dc0018', fin: '#ffffff', halo: '#ffffff', airbox: '#ffffff', frontWing: CARBON,
      frontWingEnds: '#dc0018', rearWing: '#dc0018', rearWingEnds: CARBON, number: '#ffffff', finish: 'gloss',
    },
    'Haas F1 Team': { ...HAAS, chassis: '#f2f3f4', cover: '#f2f3f4', sidepodRear: '#d8102a', coverLow: CARBON, airbox: CARBON, wheel: 'spokes' },
    McLaren: { ...MCLAREN, wheel: 'spokes' },
    Mercedes: {
      base: CARBON, noseTip: '#cdd2d5', nose: '#cdd2d5', chassis: '#cdd2d5', sidepod: '#cdd2d5', sidepodRear: lines(CARBON, '#00d2be'), cover: lines(CARBON, '#3a3e42'), airbox: CARBON,
      halo: CARBON, frontWing: CARBON, frontWingEnds: '#00d2be', rearWing: CARBON, rearWingEnds: '#cdd2d5', floorEdge: '#00d2be', wheel: 'spokes', number: '#17181b',
    },
    'Racing Bulls': RACING_BULLS_WHITE,
    // Gloss again, and a much brighter blue with white.
    'Red Bull Racing': {
      base: '#1c3f9e', noseTip: '#ffc20e', noseStripe: '#e3122f', cover: '#1c3f9e', coverLow: '#ffffff', sidepodRear: '#e3122f', airbox: '#ffc20e', halo: '#1c3f9e',
      frontWing: '#1c3f9e', frontWingEnds: '#e3122f', rearWing: '#e3122f', rearWingEnds: '#1c3f9e', wheel: 9, number: '#ffffff', finish: 'gloss',
    },
    // Blue, with white on the engine cover and wings.
    Williams: {
      base: '#1255d6', noseTip: CARBON, noseStripe: '#ffffff', cover: '#ffffff', coverLow: '#1255d6', sidepodRear: CARBON, airbox: '#ffffff', fin: '#ffffff', halo: CARBON,
      frontWing: '#ffffff', frontWingEnds: '#1255d6', rearWing: '#ffffff', rearWingEnds: '#1255d6', number: '#ffffff', finish: 'gloss',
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
    livery: { noseStripe: '#ff7fc0', coverLow: '#ff7fc0', fin: '#ff7fc0', sidepodRear: '#ff7fc0', rearWing: '#ff7fc0' },
  },
  {
    races: ['2024-japanese'], team: 'McLaren', note: 'Lettering by the artist Miltz in blue and white',
    source: 'https://www.si.com/onsi/f1/news/f1-news-mclaren-unveils-special-livery-suzuka-collaboration-japanese-artist-sj4',
    livery: { cover: speckle('#ff8000', '#2f7de0'), sidepod: speckle('#2f7de0', '#ffffff'), frontWing: speckle(CARBON, '#2f7de0') },
  },
  {
    races: ['2024-miami'], team: 'Ferrari', note: 'Two historic blues for 70 years in North America',
    source: 'https://www.formula1.com/en/latest/article/in-photos-check-out-the-special-driver-helmets-and-one-off-car-liveries-at.2rwTyWzqc4tkVDKgMNrZ0t',
    livery: { noseStripe: '#8ec5ea', airbox: '#8ec5ea', halo: '#8ec5ea', fin: '#1f4fa3', frontWingEnds: '#8ec5ea', rearWingEnds: '#1f4fa3', rim: '#8ec5ea' },
  },
  {
    races: ['2024-miami'], team: 'RB', note: 'Chameleon: teal, pink and purple',
    source: 'https://www.formula1.com/en/latest/article/rb-reveal-striking-chameleon-livery-for-miami-grand-prix.71eattcBCSx2MHIypoegqu',
    livery: { nose: fade('#ff4fa3', '#7a4dff'), noseTip: '#ffb03a', sidepod: fade('#17c3c9', '#7a4dff'), sidepodRear: fade('#7a4dff', '#ff4fa3'), cover: speckle('#17c3c9', '#ff4fa3'), coverLow: '#7a4dff', rearWing: '#ff4fa3', finish: 'pearl' },
  },
  {
    races: ['2024-monaco'], team: 'McLaren', note: 'Ayrton Senna tribute in yellow, green and blue',
    source: 'https://www.dive-bomb.com/article/the-most-memorable-liveries-of-the-2024-f1-season',
    livery: { ...all('#ffd500'), noseStripe: '#0a3fa8', coverLow: '#009a4e', sidepodRear: '#009a4e', fin: '#0a3fa8', airbox: '#0a3fa8', frontWing: CARBON, frontWingEnds: '#009a4e', rearWingEnds: '#0a3fa8', halo: CARBON },
  },
  {
    races: ['2024-british'], team: 'Red Bull Racing', note: 'Fan design in Stallion Red with a camouflage pattern',
    source: 'https://f1i.com/news/512889-red-bull-unleashes-fan-designed-stallion-red-rb20-for-british-gp.html',
    livery: { ...all(speckle('#c4122f', '#f0f0f2')), noseTip: '#ffc20e', airbox: '#ffc20e', frontWing: '#c4122f', rearWing: '#c4122f', halo: '#14213f', number: '#14213f' },
  },
  {
    races: ['2024-british'], team: 'Williams', note: 'Union Jack made of staff names',
    source: 'https://williamsf1.com/posts/d595537b-c0ab-4786-acd8-4a572fdbde50/staff-tribute-british-gp-williams-silverstone',
    livery: { cover: lines('#0c2a6b', '#e8e9ee'), fin: lines('#c8102e', '#e8e9ee'), coverLow: '#c8102e' },
  },
  {
    races: ['2024-belgian'], team: 'Alpine', note: 'Deadpool red and Wolverine yellow',
    source: 'https://www.planetf1.com/news/alpine-pink-livery-2024-las-vegas-grand-prix',
    livery: { base: '#c4141f', noseTip: '#ffcf00', nose: '#c4141f', chassis: '#c4141f', cover: { left: '#c4141f', right: '#ffcf00' }, fin: { left: '#c4141f', right: '#ffcf00' }, airbox: CARBON, sidepod: { left: '#c4141f', right: '#ffcf00' }, sidepodRear: CARBON, frontWingEnds: '#ffcf00', rearWing: '#ffcf00', rearWingEnds: '#c4141f' },
  },
  {
    races: ['2024-singapore'], team: 'Mercedes', note: 'Petronas green in place of the silver',
    source: 'https://www.racefans.net/2024/09/18/mercedes-rb-reveal-special-liveries-singapore-grand-prix/',
    livery: { noseTip: '#00c7b1', nose: '#00c7b1', chassis: fade('#00c7b1', '#0b5d55'), rearWingEnds: '#00c7b1' },
  },
  {
    races: ['2024-singapore'], team: 'RB', note: 'Denim effect',
    source: 'https://www.racefans.net/2024/09/18/mercedes-rb-reveal-special-liveries-singapore-grand-prix/',
    livery: { base: lines('#2c4a7c', '#4a6da6'), noseStripe: '#d7263d', cover: lines('#2c4a7c', '#4a6da6'), coverLow: lines('#223a63', '#3c5c91'), sidepod: lines('#2c4a7c', '#4a6da6'), sidepodRear: lines('#223a63', '#3c5c91'), finish: 'matt' },
  },
  {
    races: ['2024-singapore'], team: 'McLaren', note: 'Legend Reborn: papaya mixed with the white of the MP4 era',
    source: 'https://www.mclaren.com/racing/formula-1/2024/singapore-grand-prix/mclaren-racing-and-okx-reveal-one-off-legend-reborn-livery-for-the-singapore-grand-prix/',
    livery: { base: '#f6f6f4', nose: fade('#ff6a1a', '#f6f6f4'), chassis: '#f6f6f4', cover: '#f6f6f4', coverLow: '#ff6a1a', sidepod: '#f6f6f4', sidepodRear: '#ff6a1a', airbox: '#f6f6f4', fin: '#ff6a1a' },
  },
  {
    races: ['2024-united-states'], team: 'Alpine', note: 'Sunset orange for a video game launch',
    source: 'https://www.racefans.net/2024/10/15/alpine-turn-orange-mclaren-go-chrome-for-united-states-grand-prix/',
    livery: { base: '#f0761c', noseTip: '#ffb347', nose: fade('#ffb347', '#f0761c'), chassis: '#f0761c', cover: fade('#f0761c', '#a63a12'), airbox: '#f0761c', fin: '#a63a12', sidepod: fade('#f0761c', '#a63a12'), sidepodRear: CARBON, frontWingEnds: '#f0761c', rearWing: '#f0761c', rearWingEnds: '#a63a12' },
  },
  {
    races: ['2024-united-states'], team: 'McLaren', note: 'Chrome',
    source: 'https://www.formula1.com/en/latest/article/mclaren-become-latest-team-to-unveil-austin-livery-as-team-bring-back-chrome.2y7qjuLUGlzKG8O792SDBH',
    livery: { sidepod: chrome('#dfe4e8'), sidepodRear: chrome('#dfe4e8'), coverLow: chrome('#dfe4e8'), chassis: chrome('#dfe4e8') },
  },
  {
    races: ['2024-united-states'], team: 'Haas F1 Team', note: 'Blue shades and a bald eagle',
    source: 'https://www.autoevolution.com/news/formula-1-all-the-special-liveries-at-the-2024-united-states-gp-241419.html',
    livery: { nose: '#1f3a7a', chassis: '#1f3a7a', sidepod: '#1f3a7a', sidepodRear: lines('#f2f3f4', '#d8102a'), cover: '#f2f3f4', airbox: '#1f3a7a' },
  },
  {
    races: ['2024-mexico-city', '2024-sao-paulo', '2024-las-vegas'], team: 'Williams', note: 'Yellow engine cover',
    source: 'https://www.williamsf1.com/posts/415fcc8a-c4b2-43cc-8db1-c2a13acb4f42/keeper-security-and-williams-racing-to-debut-special-livery',
    livery: { cover: '#ffe600', coverLow: '#ffe600', fin: '#ffe600', airbox: '#ffe600' },
  },
  {
    races: ['2024-las-vegas'], team: 'RB', note: 'Glitter in blue and green',
    source: 'https://www.topgear.com/car-news/formula-one/all-glitters-blue-and-green-rb-unveils-bespangled-vegas-gp-livery',
    livery: { base: speckle('#16349c', '#35d6b5'), cover: speckle('#16349c', '#35d6b5'), coverLow: speckle('#0e7f74', '#9ff0e0'), sidepod: speckle('#16349c', '#35d6b5'), sidepodRear: speckle('#0e7f74', '#9ff0e0'), nose: speckle('#16349c', '#7fb0ff'), finish: 'metallic' },
  },
  {
    races: ['2024-las-vegas'], team: 'Kick Sauber', note: 'Green flames',
    source: 'https://www.formula1.com/en/latest/article/gallery-kick-sauber-reveal-striking-livery-for-las-vegas-grand-prix-weekend.6pQTx3C7MOJZUAVzXHNMJO',
    livery: { nose: fade('#00e701', CARBON), chassis: speckle(CARBON, '#00e701'), sidepod: fade('#00e701', '#0d5a10'), sidepodRear: speckle(CARBON, '#00e701'), cover: speckle(CARBON, '#00e701') },
  },
  {
    races: ['2024-las-vegas', '2024-qatar', '2024-abu-dhabi'], team: 'Alpine', note: 'All pink for the last three races',
    source: 'https://www.formula1.com/en/latest/article/gallery-alpine-unveil-all-pink-livery-for-final-three-races-of-2024-season.6SyxZPEenoW32amhmn8w23',
    livery: { ...all('#ff7fc0'), noseStripe: '#0a4bb5', coverLow: '#ff7fc0', frontWing: CARBON, halo: CARBON, rearWingEnds: '#0a4bb5' },
  },

  // 2025
  {
    races: ['2025-japanese'], team: 'Red Bull Racing', note: 'White with red, after the 1965 Honda RA272',
    source: 'https://www.formula1.com/en/latest/article/gallery-red-bull-unveil-special-white-and-red-livery-for-japanese-grand-prix.6ed0ssKwGkFA30a0HpfSVN',
    livery: { ...all('#f5f3ee'), noseStripe: '#d3122a', airbox: '#d3122a', sidepodRear: '#f5f3ee', frontWingEnds: '#d3122a', number: '#17181b', finish: 'gloss' },
  },
  {
    races: ['2025-japanese'], team: 'Haas F1 Team', note: 'Cherry blossom',
    source: 'https://hypebeast.com/2025/4/moneygram-haas-f1-team-japanese-grand-prix-sakura-livery-info',
    livery: { nose: speckle('#f2f3f4', '#f59ac0'), sidepod: speckle('#f2f3f4', '#f59ac0'), sidepodRear: speckle('#f59ac0', '#f2f3f4'), cover: speckle(CARBON, '#f59ac0'), fin: '#f59ac0', rearWing: speckle('#f2f3f4', '#f59ac0') },
  },
  {
    races: ['2025-miami'], team: 'Racing Bulls', note: 'Bright pink',
    source: 'https://www.racefans.net/2025/05/01/racing-bulls-turns-pink-with-one-off-livery-for-miami-grand-prix/',
    livery: { ...all('#f0218a'), noseStripe: '#ffffff', coverLow: '#ff5fb0', sidepodRear: '#ff5fb0', rim: '#b9bec2', number: '#ffffff' },
  },
  {
    races: ['2025-miami'], team: 'Ferrari', note: 'Blue and white over the red',
    source: 'https://racingnews365.com/ferrari-special-miami-gp-livery',
    livery: { cover: '#ffffff', coverLow: '#1d5fd1', fin: '#1d5fd1', airbox: '#ffffff', frontWingEnds: '#1d5fd1', rearWing: '#1d5fd1', halo: '#ffffff' },
  },
  {
    races: ['2025-miami'], team: 'Kick Sauber', note: 'Art car in green and grey',
    source: 'https://www.planetf1.com/news/2025-miami-grand-prix-sauber-livery-revealed',
    livery: { cover: speckle('#6d7276', '#00e701'), coverLow: speckle('#00e701', '#6d7276'), sidepod: speckle('#00e701', CARBON), sidepodRear: speckle('#6d7276', '#00e701') },
  },
  {
    races: ['2025-spanish'], team: 'Kick Sauber', note: 'Black, with a few green pixels',
    source: 'https://www.everythingmotorsport.com/best-and-worst-special-liveries-of-f1-so-far/',
    livery: { nose: check(CARBON, '#00e701'), chassis: CARBON, sidepod: check(CARBON, '#0c7a10'), coverLow: CARBON, number: '#ffffff' },
  },
  {
    races: ['2025-canadian'], team: 'Haas F1 Team', note: 'The grey, black and red of 2016 for a 200th race',
    source: 'https://www.planetf1.com/news/haas-new-livery-for-2025-canadian-grand-prix',
    livery: { base: '#8f9396', nose: '#8f9396', chassis: '#8f9396', cover: '#8f9396', coverLow: CARBON, fin: '#d8102a', airbox: '#d8102a', sidepod: '#8f9396', sidepodRear: '#d8102a', rearWing: '#d8102a' },
  },
  {
    races: ['2025-british'], team: 'McLaren', note: 'Chrome',
    source: 'https://www.formula1.com/en/latest/article/mclaren-reveal-chrome-livery-for-silverstone.205orpMlPrDyyjorzSdh8f',
    livery: { chassis: chrome('#dfe4e8'), sidepod: chrome('#dfe4e8'), sidepodRear: chrome('#dfe4e8'), coverLow: chrome('#dfe4e8') },
  },
  {
    races: ['2025-british'], team: 'Racing Bulls', note: 'Street art by Slawn',
    source: 'https://www.the-race.com/formula-1/all-the-special-liveries-2025-f1-british-grand-prix/',
    livery: { nose: speckle('#f4f5f8', '#17181b'), chassis: speckle('#f4f5f8', '#17181b'), cover: speckle('#f4f5f8', '#17181b'), coverLow: speckle('#f4f5f8', '#1634c8'), sidepod: speckle('#f4f5f8', '#17181b'), sidepodRear: speckle('#f4f5f8', '#d7263d') },
  },
  {
    races: ['2025-british'], team: 'Mercedes', note: 'Orange stars on the engine cover',
    source: 'https://www.the-race.com/formula-1/all-the-special-liveries-2025-f1-british-grand-prix/',
    livery: { cover: speckle('#2a2c2f', '#ff6a13') },
  },
  {
    races: ['2025-british'], team: 'Williams', note: 'Union Jack on the nose',
    source: 'https://www.autoevolution.com/news/f1-all-the-special-liveries-for-the-2025-british-grand-prix-253867.html',
    livery: { noseTip: '#ffffff', noseStripe: '#c8102e' },
  },
  {
    races: ['2025-italian'], team: 'Ferrari', note: "Niki Lauda's 1975 312T: brighter red, white engine cover",
    source: 'https://www.ferrari.com/en-BE/formula1/articles/scuderia-ferrari-hp-celebrates-50th-anniversary-of-niki-lauda-first-world-title-at-monza',
    livery: { base: '#e10a17', cover: '#ffffff', coverLow: '#ffffff', fin: '#ffffff', airbox: '#ffffff', noseStripe: '#e10a17', rearWing: '#c9ced1', wheel: 10, finish: 'gloss' },
  },
  {
    races: ['2025-united-states'], team: 'McLaren', note: 'Iridescent white stripe',
    source: 'https://www.racefans.net/2025/10/15/mclaren-aston-martin-and-racing-bulls-reveal-special-us-gp-liveries/',
    livery: { cover: fade('#ff8000', '#c9d6ff'), noseStripe: '#dfe6ff' },
  },
  {
    races: ['2025-united-states'], team: 'Haas F1 Team', note: 'Stars and stripes on the wings, sidepods and engine cover',
    source: 'https://www.planetf1.com/news/haas-unveil-special-2025-united-states-grand-prix-livery',
    livery: { frontWing: speckle('#1f3a7a', '#ffffff'), sidepod: speckle('#1f3a7a', '#ffffff'), sidepodRear: lines('#f2f3f4', '#d8102a'), cover: lines('#f2f3f4', '#d8102a'), fin: '#1f3a7a', rearWing: lines('#f2f3f4', '#d8102a') },
  },
  {
    races: ['2025-united-states'], team: 'Racing Bulls', note: 'Tortoise shell in black and amber',
    source: 'https://www.racefans.net/2025/10/15/mclaren-aston-martin-and-racing-bulls-reveal-special-us-gp-liveries/',
    livery: { ...all(speckle('#1c120c', '#c9771f')), frontWing: CARBON, rearWing: '#1c120c', number: '#ffffff' },
  },
  {
    races: ['2025-united-states'], team: 'Aston Martin', note: 'Neon yellow highlights and equations',
    source: 'https://speedcafe.com/f1-news-2025-united-states-grand-prix-cota-liveries-photos-mclaren-racing-bulls-aston-martin-williams-haas/',
    livery: { nose: lines('#00594f', '#d9ff1f'), cover: lines('#00594f', '#d9ff1f'), sidepod: lines('#00594f', '#d9ff1f'), halo: '#d9ff1f', rearWingEnds: '#d9ff1f' },
  },
  {
    races: ['2025-united-states'], team: 'Williams', note: 'The white and blue of 2002',
    source: 'https://speedcafe.com/f1-news-2025-united-states-grand-prix-cota-liveries-photos-mclaren-racing-bulls-aston-martin-williams-haas/',
    livery: { base: '#f5f6f8', noseTip: '#f5f6f8', nose: '#f5f6f8', noseStripe: '#12265e', chassis: '#12265e', sidepod: '#f5f6f8', sidepodRear: '#f5f6f8', cover: '#12265e', coverLow: '#f5f6f8', airbox: '#12265e', fin: '#f5f6f8', frontWing: '#f5f6f8', frontWingEnds: '#12265e', rearWing: '#f5f6f8', rearWingEnds: '#12265e', number: '#12265e' },
  },
  {
    races: ['2025-united-states', '2025-mexico-city', '2025-sao-paulo'], team: 'Alpine', note: 'Yellow for Mercado Libre',
    source: 'https://www.alpinef1.com/news/mercado-libre-special-livery',
    livery: { sidepod: '#ffe600', cover: fade('#0a4bb5', '#ffe600'), airbox: '#ffe600', frontWingEnds: '#ffe600' },
  },
  {
    races: ['2025-sao-paulo'], team: 'Williams', note: 'Gulf powder blue and orange',
    source: 'https://www.racefans.net/2025/12/28/which-f1-teams-created-the-best-and-worst-special-livery-design-during-2025/',
    livery: { ...all('#8fd0ee'), noseStripe: '#ff6a13', airbox: '#ff6a13', fin: '#ff6a13', coverLow: '#12265e', frontWingEnds: '#ff6a13', rearWingEnds: '#12265e', halo: CARBON, number: '#12265e' },
  },
  {
    races: ['2025-las-vegas'], team: 'Williams', note: 'Black with rainbow accents',
    source: 'https://www.planetf1.com/news/williams-special-las-vegas-gp-dark-livery',
    livery: { ...all('#0b0b0e'), coverLow: fade('#ff3d7f', '#3d7bff'), noseStripe: fade('#ffd23d', '#ff3d7f'), sidepodRear: fade('#31d58a', '#3d7bff'), frontWingEnds: '#31d58a', rearWingEnds: '#ff3d7f' },
  },
  {
    races: ['2025-las-vegas'], team: 'Racing Bulls', note: 'Holographic',
    source: 'https://www.motorsport.com/f1/news/racing-bulls-unveils-holographic-f1-las-vegas-livery/10777641/',
    livery: { base: speckle('#dfe6f5', '#c3a8ff'), nose: speckle('#dfe6f5', '#a4f0e2'), chassis: speckle('#dfe6f5', '#a4f0e2'), cover: speckle('#d9ccff', '#a4f0e2'), coverLow: speckle('#ffc9ec', '#a8c4ff'), sidepod: speckle('#cfe0ff', '#ffc9ec'), sidepodRear: speckle('#c3a8ff', '#a4f0e2'), finish: 'pearl' },
  },
  {
    races: ['2025-las-vegas', '2025-qatar', '2025-abu-dhabi'], team: 'Alpine', note: 'Pinker for the last races',
    source: 'https://www.the-race.com/formula-1/every-special-f1-livery-2025-vegas-grand-prix/',
    livery: { sidepod: '#ff7fc0', sidepodRear: '#ff7fc0', coverLow: '#ff7fc0', airbox: '#ff7fc0', fin: '#ff7fc0' },
  },

  // 2026
  {
    races: ['2026-australian', '2026-chinese', '2026-japanese', '2026-canadian', '2026-monaco', '2026-barcelona'], team: 'Cadillac', note: 'Debut car: white on its left side, black on its right',
    source: 'https://www.motorsport.com/f1/news/cadillac-reveals-two-sided-2026-livery-for-its-maiden-f1-season/10796105/',
    livery: {
      base: '#eceded', nose: '#c4c7ca', chassis: { left: '#eceded', right: CARBON }, sidepod: { left: '#eceded', right: CARBON }, sidepodRear: { left: fade('#eceded', '#8e9296'), right: fade(CARBON, '#8e9296') },
      cover: { left: '#eceded', right: CARBON }, coverLow: { left: '#eceded', right: CARBON }, fin: { left: '#eceded', right: CARBON }, airbox: '#c4c7ca', rearWing: '#c4c7ca',
    },
  },
  {
    races: ['2026-japanese'], team: 'Haas F1 Team', note: 'Godzilla artwork over white, black and red',
    source: 'https://www.motorsport.com/f1/news/haas-godzilla-livery-f1-japanese-gp/10807718/',
    livery: { cover: speckle('#f2f3f4', '#26292d'), coverLow: speckle(CARBON, '#d8102a'), sidepod: speckle('#f2f3f4', '#26292d'), sidepodRear: speckle('#d8102a', CARBON), fin: speckle(CARBON, '#d8102a') },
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
    livery: { cover: fade('#00594f', '#b8653a'), coverLow: '#b8653a', sidepod: fade('#00594f', '#b8653a'), sidepodRear: speckle('#b8653a', '#7d3a22'), rearWing: '#b8653a', nose: fade('#b8653a', '#00594f'), noseStripe: '#e0a070', finish: 'pearl' },
  },
  {
    races: ['2026-monaco', '2026-barcelona'], team: 'McLaren', note: '1,000th Grand Prix: metallic papaya and anthracite',
    source: 'https://en.wikipedia.org/wiki/McLaren_MCL40',
    livery: { base: '#f07a12', nose: '#f07a12', chassis: '#f07a12', cover: '#f07a12', sidepodRear: '#f07a12', coverLow: '#3b3f44', sidepod: '#3b3f44', airbox: '#3b3f44', finish: 'metallic' },
  },
  {
    races: ['2026-british'], team: 'McLaren', note: 'White and green after the first McLaren, the 1966 M2B',
    source: 'https://speedcafe.com/f1-news-2026-british-grand-prix-silverstone-mclaren-williams-special-liveries-celebration-gallery-pictures/',
    livery: { ...all('#f5f4ee'), noseStripe: '#0b6b3a', frontWing: CARBON, halo: CARBON, coverLow: '#0b6b3a', rearWingEnds: '#0b6b3a', number: '#17181b' },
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
    livery: { base: '#d40000', cover: '#d40000', airbox: '#d40000', halo: '#d40000', fin: '#ffffff', coverLow: '#d40000', rearWing: '#d40000', finish: 'gloss' },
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
    livery: { noseTip: '#00b89f', nose: '#00b89f', noseStripe: '#00b89f', chassis: '#00b89f', sidepod: '#00b89f', sidepodRear: CARBON, rearWingEnds: '#00b89f' },
  },
  {
    races: ['2026-united-states'], team: 'Ferrari', note: 'Design sketches in black on a white engine cover',
    source: 'https://www.ferrari.com/en-EN/formula1/articles/united-states-grand-prix-2026-livery',
    livery: { cover: lines('#ffffff', '#9a9da1'), coverLow: lines('#ffffff', '#9a9da1'), fin: lines('#ffffff', '#9a9da1') },
  },
  {
    races: ['2026-united-states'], team: 'Haas F1 Team', note: 'Second Godzilla design: electric blue on white',
    source: 'https://www.gpfans.com/en/f1-news/1091828/f1-ranking-liveries-2026-us-grand-prix-ferrari-haas-godzilla-mercedes/',
    livery: { cover: speckle('#f2f3f4', '#35b8ff'), coverLow: speckle(CARBON, '#35b8ff'), sidepod: speckle('#f2f3f4', '#35b8ff'), sidepodRear: speckle('#35b8ff', '#f2f3f4'), fin: '#35b8ff', frontWingEnds: '#35b8ff', noseTip: '#35b8ff' },
  },
  {
    races: ['2026-united-states'], team: 'Mercedes', note: 'Chromed blue in place of the silver',
    source: 'https://www.motorsport.com/f1/news/mercedes-f1-unveils-dramatic-new-look-for-united-states-grand-prix/10866765/',
    livery: { noseTip: chrome('#4f94e0'), nose: chrome('#4f94e0'), noseStripe: chrome('#4f94e0'), chassis: chrome('#4f94e0'), sidepod: fade('#3f7fc4', '#1c3f73'), rearWingEnds: chrome('#4f94e0') },
  },
  {
    races: ['2026-united-states'], team: 'Cadillac', note: 'Western stitching and denim',
    source: 'https://speedcafe.com/f1-news-2026-las-vegas-grand-prix-livery-cadillac-gallery-photos-special-lights/',
    livery: { sidepodRear: lines('#2f4a78', '#4f6fa3'), coverLow: lines('#2f4a78', '#4f6fa3') },
  },
  {
    races: ['2026-united-states'], team: 'Aston Martin', note: 'Blue shades at the front',
    source: 'https://sports.yahoo.com/articles/f1-us-grand-prix-2026-122645535.html',
    livery: { noseTip: '#2a6fdb', nose: fade('#2a6fdb', '#00594f'), frontWingEnds: '#2a6fdb' },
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
    livery: { sidepod: '#ff7fc0', sidepodRear: '#ff7fc0', coverLow: '#ff7fc0', airbox: '#ff7fc0', fin: '#ff7fc0' },
  },
]

/** The livery a driver's car wore in a race. Unknown teams get the feed's team colour. */
export function liveryFor(raceId: string, driver: { team: string; code: string; color: string }): Livery {
  const season = Number(raceId.slice(0, 4))
  const base = TEAMS[season]?.[driver.team] ?? {
    base: driver.color, frontWing: CARBON, rearWingEnds: CARBON, halo: CARBON, coverLow: CARBON, number: '#ffffff',
  }
  const special = SPECIALS.find(
    (s) => s.team === driver.team && s.races.includes(raceId) && (!s.drivers || s.drivers.includes(driver.code)),
  )
  return special ? { ...base, ...special.livery } : base
}
