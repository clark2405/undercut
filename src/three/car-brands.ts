import * as THREE from 'three'

/**
 * The partners on the cars. Every name and mark here is made up. A quick web search found no
 * company with any of these names, and no real sponsor appears. What follows the real cars is only
 * how the space is shared out: one title partner in the biggest places and a handful of smaller ones.
 */

/** A symbol to draw in a unit square. `accent` switches to the second colour. */
type Pen = { ctx: CanvasRenderingContext2D; accent: (on?: boolean) => void }
type Symbol = keyof typeof SYMBOLS

const shape = (ctx: CanvasRenderingContext2D, points: [number, number][]) => {
  ctx.beginPath()
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.closePath()
  ctx.fill()
}
const ring = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, width: number, from = 0, to = Math.PI * 2) => {
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.arc(x, y, r, from, to)
  ctx.stroke()
}
const dot = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

const SYMBOLS = {
  /** A broken ring with a small body escaping through the gap. */
  orbit: ({ ctx, accent }: Pen) => { ring(ctx, 0.45, 0.55, 0.34, 0.15, 0.1, 5.1); accent(); dot(ctx, 0.84, 0.18, 0.13) },
  kite: ({ ctx, accent }: Pen) => { shape(ctx, [[0.5, 0], [0.5, 1], [0.08, 0.38]]); accent(); shape(ctx, [[0.58, 0.08], [0.92, 0.38], [0.58, 0.88]]) },
  ribbon: ({ ctx, accent }: Pen) => { shape(ctx, [[0, 0.1], [0.55, 0.1], [0.98, 0.5], [0.43, 0.5]]); accent(); shape(ctx, [[0.43, 0.56], [0.98, 0.56], [0.55, 0.94], [0, 0.94]]) },
  leaves: ({ ctx, accent }: Pen) => {
    for (const turn of [0, 1]) {
      if (turn) accent()
      ctx.beginPath()
      ctx.moveTo(0.5, 1 - turn)
      ctx.quadraticCurveTo(turn ? 1.15 : -0.15, turn ? 0.4 : 0.6, 0.5, turn ? 0.94 : 0.06)
      ctx.fill()
    }
  },
  arch: ({ ctx, accent }: Pen) => { ring(ctx, 0.5, 0.62, 0.4, 0.17, Math.PI, 0); ctx.fillRect(0.015, 0.62, 0.17, 0.3); ctx.fillRect(0.815, 0.62, 0.17, 0.3); accent(); dot(ctx, 0.5, 0.74, 0.16) },
  dawn: ({ ctx, accent }: Pen) => {
    ctx.fillRect(0, 0.78, 1, 0.15)
    ctx.beginPath(); ctx.arc(0.5, 0.7, 0.24, Math.PI, 0); ctx.fill()
    accent()
    for (const a of [-1.15, -0.58, 0, 0.58, 1.15]) { ctx.save(); ctx.translate(0.5, 0.7); ctx.rotate(a); ctx.fillRect(-0.045, -0.62, 0.09, 0.27); ctx.restore() }
  },
  ridge: ({ ctx, accent }: Pen) => { shape(ctx, [[0, 0.92], [0.38, 0.14], [0.6, 0.6], [0.42, 0.92]]); accent(); shape(ctx, [[0.52, 0.92], [0.74, 0.46], [1, 0.92]]) },
  reeds: ({ ctx, accent }: Pen) => { for (const [x, top] of [[0.02, 0.45], [0.28, 0.08], [0.54, 0.3]]) ctx.fillRect(x, top, 0.16, 0.92 - top); accent(); ctx.fillRect(0.82, 0.6, 0.16, 0.32) },
  drop: ({ ctx, accent }: Pen) => { ctx.beginPath(); ctx.moveTo(0.5, 0); ctx.bezierCurveTo(1.15, 0.6, 0.85, 1, 0.5, 1); ctx.bezierCurveTo(0.15, 1, -0.15, 0.6, 0.5, 0); ctx.fill(); accent(); dot(ctx, 0.5, 0.68, 0.17) },
  tiles: ({ ctx, accent }: Pen) => { ctx.fillRect(0, 0.36, 0.58, 0.58); accent(); ctx.fillRect(0.66, 0.06, 0.32, 0.32) },
  tide: ({ ctx, accent }: Pen) => {
    ctx.lineWidth = 0.15
    for (const y of [0.32, 0.7]) {
      if (y > 0.5) accent()
      ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(0.35, y - 0.42, 0.65, y + 0.42, 1, y); ctx.stroke()
    }
  },
  /** Two stacks of slanted bars that lean on each other. */
  gable: ({ ctx, accent }: Pen) => {
    for (const [i, y] of [0, 0.34, 0.68].entries()) {
      if (i) accent()
      shape(ctx, [[0.47, y], [0.47, y + 0.2], [0.02 + i * 0.13, y + 0.46 - i * 0.07], [0.02 + i * 0.13, y + 0.26 - i * 0.07]])
      shape(ctx, [[0.53, y], [0.53, y + 0.2], [0.98 - i * 0.13, y + 0.46 - i * 0.07], [0.98 - i * 0.13, y + 0.26 - i * 0.07]])
    }
  },
  /** Four small diamonds that make up a big one. */
  facets: ({ ctx, accent }: Pen) => {
    for (const [i, [x, y]] of [[0.5, 0.24], [0.24, 0.5], [0.76, 0.5], [0.5, 0.76]].entries()) {
      if (i === 3) accent()
      shape(ctx, [[x, y - 0.22], [x + 0.22, y], [x, y + 0.22], [x - 0.22, y]])
    }
  },
  gate: ({ ctx, accent }: Pen) => { ctx.fillRect(0.02, 0.06, 0.2, 0.88); ctx.fillRect(0.78, 0.06, 0.2, 0.88); accent(); shape(ctx, [[0.3, 0.3], [0.7, 0.56], [0.7, 0.82], [0.3, 0.56]]) },
}

export interface Brand {
  name: string
  symbol?: Symbol
  /** The symbol over the name on the nose, for a brand that has none beside its name. */
  crest?: Symbol
  weight?: number
  /** Width of the letters in percent. */
  stretch?: number
  /** Lean to the right. */
  lean?: number
  /** Space between letters, in letter heights. */
  space?: number
  serif?: boolean
  upper?: boolean
  /** Letters from here on take the second colour. */
  split?: number
  /** A line under the name in the second colour. */
  line?: boolean
  /** Widens the letters until they fill the space, however far that is. */
  fill?: boolean
}

/** Partners big enough to give a team its name. They get twice the detail in the texture. */
export const TITLES = {
  velmoora: { name: 'Velmoora', symbol: 'tide', weight: 700, stretch: 110 },
  kyrvanta: { name: 'Kyrvanta', symbol: 'kite', weight: 800, stretch: 100, lean: 0.2, upper: true },
  halveric: { name: 'Halveric', crest: 'facets', weight: 900, stretch: 120, upper: true, line: true },
  tessalume: { name: 'tessalume', symbol: 'tiles', weight: 600, stretch: 105 },
  zephrane: { name: 'Zephrane', symbol: 'ribbon', weight: 800, stretch: 112, lean: 0.24 },
  ilvarro: { name: 'Ilvarro', symbol: 'arch', weight: 700, serif: true },
  meridaxa: { name: 'Meridaxa', symbol: 'orbit', weight: 700, stretch: 115 },
  pellune: { name: 'pellune', symbol: 'drop', weight: 800, stretch: 118 },
  kestruma: { name: 'Kestruma', crest: 'gable', weight: 900, stretch: 108, lean: 0.18, upper: true, split: 5 },
  tormelund: { name: 'Tormelund', symbol: 'ridge', weight: 700, stretch: 100, upper: true, space: 0.05 },
  mossvane: { name: 'Mossvane', symbol: 'leaves', weight: 600, stretch: 112 },
  astrubel: { name: 'Astrubel', symbol: 'dawn', weight: 800, stretch: 108, upper: true },
} satisfies Record<string, Brand>

export const PARTNERS = {
  caldrivo: { name: 'Caldrivo', weight: 800, lean: 0.2, upper: true },
  ombrevik: { name: 'Ombrevik', symbol: 'gate', weight: 600 },
  solmarrow: { name: 'solmarrow', weight: 700, stretch: 110, split: 3 },
  umbrelis: { name: 'Umbrelis', symbol: 'arch', weight: 500, upper: true, space: 0.08 },
  wendaroo: { name: 'wendaroo', weight: 900, stretch: 115 },
  cindreva: { name: 'Cindreva', weight: 700, serif: true },
  plovique: { name: 'Plovique', symbol: 'drop', weight: 600, stretch: 110 },
  lumbraxa: { name: 'Lumbraxa', weight: 800, stretch: 90, upper: true, line: true },
  equivane: { name: 'Equivane', symbol: 'reeds', weight: 700 },
  gliskane: { name: 'Gliskane', weight: 900, lean: 0.25, upper: true, split: 4 },
  micorva: { name: 'micorva', symbol: 'orbit', weight: 700, stretch: 115 },
  thalvern: { name: 'Thalvern', weight: 600, serif: true, upper: true, space: 0.06 },
  quillmoor: { name: 'Quillmoor', symbol: 'leaves', weight: 600 },
  pondrake: { name: 'Pondrake', weight: 800, stretch: 112, split: 4 },
  saltquern: { name: 'Saltquern', symbol: 'tiles', weight: 700, upper: true },
  barnaquay: { name: 'Barnaquay', weight: 800, stretch: 95, upper: true, line: true },
  larkspindle: { name: 'larkspindle', weight: 700, stretch: 95 },
  yonderlith: { name: 'Yonderlith', symbol: 'ridge', weight: 600, stretch: 95 },
  ruskelby: { name: 'Ruskelby', weight: 900, stretch: 105, upper: true },
  hobbenscale: { name: 'Hobbenscale', symbol: 'reeds', weight: 700, stretch: 85 },
  fennimarsh: { name: 'Fennimarsh', symbol: 'tide', weight: 600, stretch: 90 },
  copperwhit: { name: 'Copperwhit', weight: 700, serif: true },
  norrabex: { name: 'Norrabex', symbol: 'kite', weight: 800, upper: true },
  /** Keeps the time, so every car carries it. */
  chronavel: { name: 'Chronavel', symbol: 'gate', weight: 600, stretch: 105, upper: true, space: 0.06 },
} satisfies Record<string, Brand>

/** Makes everyone's tyres. */
export const TYRE_BRAND: Brand = { name: 'Grivanto', weight: 900, stretch: 118, upper: true }

export type BrandId = keyof typeof TITLES | keyof typeof PARTNERS
export const SERIES_PARTNER = 'chronavel' satisfies BrandId

/** Its badge in the middle of every halo. */
export const BADGE = 'badge'
type TitleId = keyof typeof TITLES
/** Everything in the texture: the names, each title once more with its symbol above it, and the badge. */
export type CellId = BrandId | `${TitleId} crest` | typeof BADGE
export const crestOf = (id: TitleId): CellId => `${id} crest`
export const isTall = (id: CellId) => id === BADGE || id.endsWith(' crest')
export const isBig = (id: CellId) => id in TITLES

export interface Sponsors {
  title: keyof typeof TITLES
  partners: (keyof typeof PARTNERS)[]
  /** Which of the two biggest places the title takes. The first partner gets the other one. */
  big: 'cover' | 'pod'
}

/** From the biggest space to the smallest. */
const TEAMS: Record<string, Sponsors> = {
  Alpine: { title: 'pellune', big: 'cover', partners: ['plovique', 'caldrivo', 'quillmoor', 'wendaroo', 'umbrelis', 'ruskelby'] },
  'Aston Martin': { title: 'mossvane', big: 'pod', partners: ['thalvern', 'equivane', 'copperwhit', 'micorva', 'saltquern', 'lumbraxa'] },
  Audi: { title: 'meridaxa', big: 'pod', partners: ['gliskane', 'norrabex', 'hobbenscale', 'solmarrow', 'ombrevik', 'barnaquay'] },
  Cadillac: { title: 'ilvarro', big: 'cover', partners: ['barnaquay', 'cindreva', 'yonderlith', 'pondrake', 'ruskelby', 'larkspindle'] },
  Ferrari: { title: 'astrubel', big: 'cover', partners: ['cindreva', 'lumbraxa', 'norrabex', 'plovique', 'caldrivo', 'fennimarsh'] },
  Haas: { title: 'halveric', big: 'pod', partners: ['ruskelby', 'pondrake', 'saltquern', 'yonderlith', 'hobbenscale'] },
  McLaren: { title: 'zephrane', big: 'cover', partners: ['micorva', 'solmarrow', 'gliskane', 'equivane', 'larkspindle', 'ombrevik', 'wendaroo'] },
  Mercedes: { title: 'tessalume', big: 'pod', partners: ['umbrelis', 'micorva', 'thalvern', 'fennimarsh', 'norrabex', 'plovique'] },
  'Racing Bulls': { title: 'kyrvanta', big: 'pod', partners: ['wendaroo', 'gliskane', 'larkspindle', 'caldrivo', 'quillmoor'] },
  'Red Bull': { title: 'kestruma', big: 'pod', partners: ['lumbraxa', 'barnaquay', 'solmarrow', 'saltquern', 'pondrake', 'copperwhit'] },
  Sauber: { title: 'velmoora', big: 'cover', partners: ['hobbenscale', 'fennimarsh', 'ombrevik', 'cindreva', 'equivane'] },
  Williams: { title: 'tormelund', big: 'cover', partners: ['yonderlith', 'copperwhit', 'umbrelis', 'thalvern', 'quillmoor', 'fennimarsh'] },
}
/** Teams whose name in the race files is not the key above. */
const ALSO: Record<string, string> = { 'Haas F1 Team': 'Haas', 'Kick Sauber': 'Sauber', RB: 'Racing Bulls', 'Red Bull Racing': 'Red Bull' }

/** Who pays for a team's car. A team we do not know shares the series partner and gets the first title. */
export const sponsorsOf = (team: string): Sponsors =>
  TEAMS[ALSO[team] ?? team] ?? { title: 'velmoora', big: 'cover', partners: ['ombrevik', 'equivane', 'yonderlith', 'saltquern', 'umbrelis'] }

// ---------------------------------------------------------------- texture

/** Every mark is this many times as wide as it is tall. */
export const ASPECT = 6
const WIDTH = 2048
const [BIG, SMALL, TALL] = [{ w: WIDTH / 2, h: 170 }, { w: WIDTH / 4, h: 85 }, { w: 340, h: 142 }]

const [titles, partners] = [Object.keys(TITLES) as TitleId[], Object.keys(PARTNERS) as (keyof typeof PARTNERS)[]]
const below = Math.ceil(titles.length / 2) * BIG.h
const last = below + Math.ceil(partners.length / 4) * SMALL.h
const cells: { id: CellId; x: number; y: number; w: number; h: number }[] = [
  ...titles.map((id, i) => ({ id, x: (i % 2) * BIG.w, y: Math.floor(i / 2) * BIG.h, ...BIG })),
  ...partners.map((id, i) => ({ id, x: (i % 4) * SMALL.w, y: below + Math.floor(i / 4) * SMALL.h, ...SMALL })),
  ...[...titles.map(crestOf), BADGE as CellId].map((id, i) => ({ id, x: (i % 6) * TALL.w, y: last + Math.floor(i / 6) * TALL.h, ...TALL })),
]
const HEIGHT = Math.max(...cells.map((c) => c.y + c.h))
export const BRAND_SHEET = { width: WIDTH, height: HEIGHT }

/** Where a brand sits in the texture: middle and half size, from 0 to 1 with up being up. */
export function cellOf(id: CellId): [u: number, v: number, halfU: number, halfV: number] {
  const c = cells.find((o) => o.id === id)!
  return [(c.x + c.w / 2) / WIDTH, 1 - (c.y + c.h / 2) / HEIGHT, c.w / 2 / WIDTH, c.h / 2 / HEIGHT]
}

/**
 * Draws one brand into a box. Left as they are, the colours fit the texture below: red says how much ink
 * there is and green how much of it is the second colour. An outline goes round the letters.
 */
export function drawBrand(ctx: CanvasRenderingContext2D, brand: Brand, x: number, y: number, w: number, h: number, ink = '#f00', second = '#ff0', outline?: { color: string; width: number }) {
  const pad = h * 0.09
  const tall = h - pad * 2
  const text = brand.upper ? brand.name.toUpperCase() : brand.name
  const size = tall * (brand.line ? 1.08 : brand.upper ? 1.24 : 1.1)
  // Not every browser knows these two. The scaling below makes the name fit either way.
  if ('fontStretch' in ctx) ctx.fontStretch = (brand.stretch ?? 100) > 106 ? 'expanded' : (brand.stretch ?? 100) < 96 ? 'semi-condensed' : 'normal'
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${((brand.space ?? 0) * size).toFixed(1)}px`
  ctx.font = `${brand.weight ?? 700} ${size}px ${brand.serif ? 'Georgia, "Times New Roman", serif' : '"Archivo Variable", "Helvetica Neue", Arial, sans-serif'}`
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  const lean = brand.lean ?? 0
  const before = brand.symbol ? tall * 1.2 : 0
  const room = w - pad * 3 - before - lean * size * 0.72
  const natural = ctx.measureText(text).width
  const wide = brand.fill ? room / natural : Math.min(1.25, room / natural)
  const left = x + pad * 1.5 + (room - natural * wide) / 2

  ctx.save()
  ctx.fillStyle = ctx.strokeStyle = ink
  if (brand.symbol) {
    ctx.save()
    ctx.translate(left, y + pad)
    ctx.scale(tall, tall)
    SYMBOLS[brand.symbol]({ ctx, accent: () => (ctx.fillStyle = ctx.strokeStyle = second) })
    ctx.restore()
  }
  // Capitals stand on the bottom edge. Small letters leave room for their tails.
  const base = y + pad + tall * (brand.line ? 0.77 : brand.upper ? 0.94 : /[gjpqy]/.test(text) ? 0.78 : 0.9)
  ctx.transform(wide, 0, -lean, 1, left + before, base)
  const cut = brand.split ?? text.length
  if (outline) {
    ctx.save()
    ctx.strokeStyle = outline.color
    ctx.lineWidth = outline.width * size * 2
    ctx.lineJoin = 'round'
    ctx.strokeText(text, 0, 0)
    ctx.restore()
  }
  ctx.fillText(text.slice(0, cut), 0, 0)
  if (brand.split) {
    ctx.fillStyle = second
    ctx.fillText(text.slice(cut), ctx.measureText(text.slice(0, cut)).width, 0)
  }
  ctx.fillStyle = second
  if (brand.line) ctx.fillRect(0, tall * 0.08, natural, tall * 0.12)
  ctx.restore()
}

/** Draws a title's symbol over its name. */
function drawCrest(ctx: CanvasRenderingContext2D, brand: Brand, x: number, y: number, w: number, h: number) {
  const [size, name] = [h * 0.52, h * 0.38]
  ctx.save()
  // The place it goes to is seen at a low angle, which would leave a square symbol looking thin.
  ctx.translate(x + w / 2 - size * 1.1, y + h * 0.04)
  ctx.scale(size * 2.2, size)
  ctx.fillStyle = ctx.strokeStyle = '#f00'
  SYMBOLS[brand.symbol ?? brand.crest ?? 'facets']({ ctx, accent: () => (ctx.fillStyle = ctx.strokeStyle = '#ff0') })
  ctx.restore()
  drawBrand(ctx, { ...brand, symbol: undefined, line: false }, x + w * 0.02, y + h * 0.59, w * 0.96, name)
}

/** Draws the badge: a six-sided plaque with a border, and in it the symbol and name of the timing partner. */
function drawBadge(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const plaque = (inset: number, color: string) => {
    ctx.fillStyle = color
    const [l, r, t, b, cut] = [x + w * 0.02 + inset * 1.5, x + w * 0.98 - inset * 1.5, y + h * 0.03 + inset, y + h * 0.97 - inset, h * 0.36]
    shape(ctx, [[l, y + h / 2], [l + cut, t], [r - cut, t], [r, y + h / 2], [r - cut, b], [l + cut, b]])
  }
  plaque(0, '#f00')
  plaque(h * 0.07, '#ff0')
  ctx.save()
  ctx.fillStyle = '#f00'
  if ('fontStretch' in ctx) ctx.fontStretch = 'expanded'
  ctx.font = `800 ${h * 0.3}px "Archivo Variable", "Helvetica Neue", Arial, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(PARTNERS[SERIES_PARTNER].name.toUpperCase(), x + w / 2, y + h * 0.63, w * 0.66)
  ctx.translate(x + w / 2 - h * 0.24, y + h * 0.15)
  ctx.scale(h * 0.48, h * 0.29)
  SYMBOLS[PARTNERS[SERIES_PARTNER].symbol]({ ctx, accent: () => {} })
  ctx.restore()
}

/** A texture drawn on a canvas in two channels: ink and second colour. Blank where there is no canvas. */
function inkTexture(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void): THREE.Texture {
  const canvas = typeof document === 'undefined' ? null : document.createElement('canvas')
  if (canvas) [canvas.width, canvas.height] = [width, height]
  const ctx = canvas?.getContext('2d')
  if (!canvas || !ctx) return new THREE.DataTexture(new Uint8Array(4), 1, 1)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, width, height)
  paint(ctx)
  const map = new THREE.CanvasTexture(canvas)
  // Two bytes a pixel instead of four keeps it light on a phone.
  map.format = THREE.RGFormat
  map.anisotropy = 8
  return map
}

/** Every brand in one texture for the whole field. */
export const brandTexture = (): THREE.Texture => inkTexture(WIDTH, HEIGHT, (ctx) => {
  const all: Record<string, Brand> = { ...TITLES, ...PARTNERS }
  for (const { id, x, y, w, h } of cells) {
    if (id === BADGE) drawBadge(ctx, x, y, w, h)
    else if (isTall(id)) drawCrest(ctx, all[id.split(' ')[0]], x, y, w, h)
    else drawBrand(ctx, all[id], x, y, w, h)
  }
})
