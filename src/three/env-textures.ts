import * as THREE from 'three'
import { PARTNERS, TITLES, TYRE_BRAND } from './car-brands'
import { canvasTexture, random } from './textures'

/** Everything here is drawn by code when a race opens, so nothing is downloaded. */

const SIZE = 512
const wrap = (v: number) => v & (SIZE - 1)

/** Smooth noise that repeats, from 0 to 1. */
function clouds(seed: number): Float32Array {
  const next = random(seed)
  const out = new Float32Array(SIZE * SIZE)
  let weight = 1
  let total = 0
  for (let cells = 4; cells <= 64; cells *= 2) {
    const grid = Float32Array.from({ length: cells * cells }, () => next())
    const step = SIZE / cells
    const ease = Float32Array.from({ length: step }, (_, i) => (i / step) ** 2 * (3 - (2 * i) / step))
    for (let y = 0; y < SIZE; y++) {
      const [r, q] = [Math.floor(y / step), ease[y % step]]
      const [top, low] = [r * cells, ((r + 1) % cells) * cells]
      for (let x = 0; x < SIZE; x++) {
        const c = Math.floor(x / step)
        const d = (c + 1) % cells
        const p = ease[x % step]
        const a = grid[top + c] + (grid[top + d] - grid[top + c]) * p
        const b = grid[low + c] + (grid[low + d] - grid[low + c]) * p
        out[y * SIZE + x] += (a + (b - a) * q) * weight
      }
    }
    total += weight
    weight *= 0.55
  }
  for (let i = 0; i < out.length; i++) out[i] = Math.min(1, Math.max(0, (out[i] / total - 0.5) * 1.9 + 0.5))
  return out
}

/** Round stones of mixed sizes, packed together: their height, and a tone for each. */
function stones(seed: number, count: number, small: number, big: number) {
  const next = random(seed)
  const height = new Float32Array(SIZE * SIZE)
  const tone = new Float32Array(SIZE * SIZE).fill(0.35)
  for (let n = 0; n < count; n++) {
    const [x, y] = [Math.floor(next() * SIZE), Math.floor(next() * SIZE)]
    const r = small + next() ** 2 * (big - small)
    const shade = 0.3 + next() * 0.7
    const lift = 0.5 + next() * 0.5
    const reach = Math.ceil(r)
    for (let j = -reach; j <= reach; j++) {
      for (let i = -reach; i <= reach; i++) {
        const d = (i * i + j * j) / (r * r)
        if (d >= 1) continue
        const at = wrap(y + j) * SIZE + wrap(x + i)
        const h = Math.sqrt(1 - d) * lift
        if (h <= height[at]) continue
        height[at] = h
        tone[at] = shade * (0.75 + 0.25 * h)
      }
    }
  }
  return { height, tone }
}

/** Blades of grass seen from above. */
function blades(seed: number) {
  const next = random(seed)
  const tone = new Float32Array(SIZE * SIZE).fill(0.12)
  for (let n = 0; n < 15000; n++) {
    let [x, y] = [next() * SIZE, next() * SIZE]
    const a = next() * Math.PI * 2
    const [dx, dy] = [Math.cos(a), Math.sin(a)]
    const long = 7 + next() * 15
    const shade = 0.35 + next() * 0.65
    for (let i = 0; i < long; i++) {
      const v = shade * (0.35 + (0.65 * i) / long)
      const at = wrap(Math.floor(y)) * SIZE + wrap(Math.floor(x))
      tone[at] = v
      tone[wrap(Math.floor(y)) * SIZE + wrap(Math.floor(x) + 1)] = v * 0.9
      x += dx
      y += dy
    }
  }
  return tone
}

/**
 * Turf seen from above: tussocks of blades that lean out from their middles, lit at the tips and
 * dark at the roots. Red is brightness, green and blue are slopes and alpha marks dry blades.
 */
function turfPixels(seed: number) {
  const next = random(seed)
  const [tone, height] = [new Float32Array(SIZE * SIZE).fill(0.16), new Float32Array(SIZE * SIZE)]
  const dry = new Float32Array(SIZE * SIZE)
  const blade = (x: number, y: number, a: number, long: number, shade: number, old: number) => {
    const [dx, dy] = [Math.cos(a), Math.sin(a)]
    const curl = (next() - 0.5) * 0.5
    for (let i = 0; i < long; i++) {
      const f = i / long
      const at = wrap(Math.floor(y + dy * i + dx * curl * i * f)) * SIZE + wrap(Math.floor(x + dx * i - dy * curl * i * f))
      const h = 0.25 + 0.75 * Math.sin(f * 2.4)
      if (h < height[at] * 0.8) continue
      height[at] = h
      tone[at] = shade * (0.4 + 0.6 * f)
      dry[at] = old
    }
  }
  // Short grass everywhere, then the tussocks over it.
  for (let n = 0; n < 9000; n++) blade(next() * SIZE, next() * SIZE, next() * 6.28, 5 + next() * 9, 0.3 + next() * 0.35, next() < 0.1 ? 1 : 0)
  for (let n = 0; n < 640; n++) {
    const [x, y] = [next() * SIZE, next() * SIZE]
    const [size, shade, old] = [8 + next() * 17, 0.45 + next() * 0.4, next() < 0.16 ? 0.8 : 0]
    for (let k = 0; k < 34; k++) {
      const a = next() * 6.28
      const r = next() * size * 0.5
      blade(x + Math.cos(a) * r, y + Math.sin(a) * r, a + (next() - 0.5) * 0.8, size * (0.5 + next() * 0.6), shade * (0.7 + next() * 0.6), next() < 0.12 ? 1 : old)
    }
  }
  const out = new Uint8Array(SIZE * SIZE * 4)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x
      out[i * 4] = Math.min(255, tone[i] * 255)
      out[i * 4 + 1] = 128 + (height[i] - height[y * SIZE + wrap(x + 2)]) * 110
      out[i * 4 + 2] = 128 + (height[i] - height[wrap(y + 2) * SIZE + x]) * 110
      out[i * 4 + 3] = dry[i] * 255
    }
  }
  return out
}

function dataTexture(data: Uint8Array) {
  const texture = new THREE.DataTexture(data as Uint8Array<ArrayBuffer>, SIZE, SIZE, THREE.RGBAFormat)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

let ground: { tone: Uint8Array; bump: Uint8Array; turf: Uint8Array } | null = null

/**
 * Textures shared by the road and the land. `tone` holds road stone, grass, gravel and
 * soft noise in its four channels. `bump` holds the slopes of road stone, then of gravel.
 */
export function groundTextures() {
  if (!ground) {
    const [road, gravel, grass, soft] = [stones(1, 26000, 1.1, 3.6), stones(2, 5200, 3, 9), blades(3), clouds(4)]
    const [tone, bump] = [new Uint8Array(SIZE * SIZE * 4), new Uint8Array(SIZE * SIZE * 4)]
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const i = y * SIZE + x
        const [r, d] = [y * SIZE + wrap(x + 1), wrap(y + 1) * SIZE + x]
        tone[i * 4] = road.tone[i] * 255
        tone[i * 4 + 1] = grass[i] * 255
        tone[i * 4 + 2] = gravel.tone[i] * 255
        tone[i * 4 + 3] = soft[i] * 255
        bump[i * 4] = 128 + (road.height[i] - road.height[r]) * 120
        bump[i * 4 + 1] = 128 + (road.height[i] - road.height[d]) * 120
        bump[i * 4 + 2] = 128 + (gravel.height[i] - gravel.height[r]) * 120
        bump[i * 4 + 3] = 128 + (gravel.height[i] - gravel.height[d]) * 120
      }
    }
    ground = { tone, bump, turf: turfPixels(6) }
  }
  return { tone: dataTexture(ground.tone), bump: dataTexture(ground.bump), turf: dataTexture(ground.turf) }
}

/** What each layer of the building texture is. The order matches PAINT below. */
export const LAYERS = [
  'plain', 'house', 'stone', 'balcony', 'office', 'glass', 'shed', 'suite', 'armco', 'tyres', 'concrete', 'gravel', 'tiles', 'truss', 'screen', 'seats', 'hut', 'door', 'bands', 'grid', 'ads0', 'ads1', 'ads2', 'ads3', 'ads4', 'ads5', 'ads6', 'ads7', 'ads8',
] as const
export type Layer = (typeof LAYERS)[number]
export const layerOf = (l: Layer) => LAYERS.indexOf(l)
/** Metres covered by one repeat of a wall layer: four windows across, two storeys up. */
export const BAY = 12
export const STOREY = 3.3

/** Boards along the barriers, two to a layer. The names are the made-up partners from the cars. */
const ADS: [name: string, back: string, ink: string, accent: string][] = [
  [PARTNERS.chronavel.name.toUpperCase(), '#0f5c3f', '#f4f4ef', '#e0b83c'],
  [TYRE_BRAND.name.toUpperCase(), '#14161a', '#f2c230', '#d8262c'],
  [TITLES.velmoora.name, '#f1f1ec', '#0d4f8f', '#18a3c7'],
  [TITLES.halveric.name.toUpperCase(), '#b51f2b', '#ffffff', '#ffffff'],
  [TITLES.tormelund.name.toUpperCase(), '#123a7c', '#ffffff', '#f08a24'],
  [TITLES.pellune.name, '#e9471f', '#ffffff', '#1d1f24'],
  [TITLES.meridaxa.name, '#f4f4f0', '#20242a', '#d8262c'],
  [TITLES.kyrvanta.name.toUpperCase(), '#1b1240', '#7ff0dc', '#ff4f9a'],
  // From here on only where a circuit asks for them by number.
  [PARTNERS.caldrivo.name.toUpperCase(), '#ffc800', '#cf1020', '#ffc800'],
  [PARTNERS.gliskane.name.toUpperCase(), '#00a650', '#ffffff', '#00a650'],
  [PARTNERS.barnaquay.name.toUpperCase(), '#0a5fc4', '#ffffff', '#0a5fc4'],
  ['SHANGHAI', '#111215', '#ffffff', '#c81e2b'],
  [PARTNERS.quillmoor.name.toUpperCase(), '#7a1f45', '#ffffff', '#7a1f45'],
  // The brick wall has no name.
  ['', '#8a5a46', '#8a5a46', '#8a5a46'],
  ['MELBOURNE', '#1f1a3d', '#ffffff', '#1f1a3d'],
  // A painted wall without a name.
  ['', '#3aae78', '#3aae78', '#3aae78'],
  [PARTNERS.ombrevik.name.toUpperCase(), '#17a7a0', '#ffffff', '#17a7a0'],
]
/** How many boards the usual mix draws from. */
export const AD_COUNT = 8
/** Boards in one colour from end to end. Two carry the name of the city, for that circuit alone. */
export const AD = { black: 1, white: 2, red: 3, navy: 4, yellow: 8, green: 9, blue: 10, shanghai: 11, maroon: 12, brick: 13, melbourne: 14, bareGreen: 15, teal: 16 }
/** The layer a board is on, and how far up that layer it starts. */
export const adCell = (i: number): [layer: number, low: number] => [layerOf('ads0') + (i >> 1), i % 2 ? 0 : 0.5]
const ads = (first: number) => (ctx: CanvasRenderingContext2D) => {
  for (const k of [0, 1]) {
    if (!ADS[first + k]) continue
    const [name, back, ink, accent] = ADS[first + k]
    const y = k * 128
    box(ctx, back, 0, y, 256, 128)
    box(ctx, accent, 0, y + 110, 256, 7)
    ctx.fillStyle = ink
    ctx.font = '800 66px "Archivo Variable", "Helvetica Neue", Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    // Boards are 4.5 m long and 1 m tall, so letters are drawn narrow here to look right there.
    ctx.save()
    ctx.translate(128, y + 58)
    ctx.scale(Math.min(0.62, 226 / (ctx.measureText(name).width || 226)), 1.18)
    ctx.fillText(name, 0, 0)
    ctx.restore()
    box(ctx, 'rgba(0,0,0,.35)', 0, y, 2, 128)
    box(ctx, 'rgba(0,0,0,.22)', 0, y + 122, 256, 6)
  }
}

const TILE = 256
type Pane = (x: number, y: number, w: number, h: number, color?: string) => void

/** Draws one layer. `pane` marks glass, which reflects by day and may light up at night. */
const PAINT: Record<Layer, (ctx: CanvasRenderingContext2D, pane: Pane, next: () => number) => void> = {
  plain: (ctx) => fill(ctx, '#ffffff'),
  // Rendered walls with shuttered windows and a string course.
  house: (ctx, pane) => {
    fill(ctx, '#ffffff')
    grime(ctx, 1)
    for (const y of [0, 128]) {
      box(ctx, '#d9d4ca', 0, y + 122, 256, 6)
      for (let x = 0; x < 4; x++) {
        const left = x * 64 + 20
        box(ctx, '#b8b2a8', left - 3, y + 26, 30, 72)
        pane(left, y + 30, 24, 64)
        box(ctx, '#e8e6e0', left + 11, y + 30, 2, 64)
        box(ctx, '#e8e6e0', left, y + 58, 24, 2)
        box(ctx, '#7f8d86', left - 14, y + 28, 11, 68)
        box(ctx, '#7f8d86', left + 27, y + 28, 11, 68)
        for (let s = 0; s < 11; s++) for (const o of [-14, 27]) box(ctx, 'rgba(0,0,0,.22)', left + o + 1, y + 31 + s * 6, 9, 2)
        box(ctx, '#cbc6bc', left - 6, y + 96, 36, 5)
      }
    }
  },
  // Pale cut stone with tall windows, pilasters and a cornice.
  stone: (ctx, pane) => {
    fill(ctx, '#ffffff')
    grime(ctx, 2)
    for (let y = 0; y < 256; y += 16) box(ctx, 'rgba(70,55,35,.13)', 0, y, 256, 1.5)
    for (const y of [0, 128]) {
      box(ctx, '#d6ccb8', 0, y, 256, 9)
      box(ctx, 'rgba(50,40,25,.35)', 0, y + 9, 256, 3)
      for (let x = 0; x < 4; x++) {
        const left = x * 64 + 18
        box(ctx, '#ece5d6', x * 64 - 5, y + 12, 10, 116)
        box(ctx, 'rgba(60,45,30,.25)', x * 64 + 5, y + 12, 2, 116)
        box(ctx, '#efe9dc', left - 5, y + 28, 38, 88)
        pane(left, y + 40, 28, 72)
        ctx.beginPath()
        ctx.fillStyle = '#efe9dc'
        ctx.ellipse(left + 14, y + 36, 19, 10, 0, Math.PI, 0)
        ctx.fill()
        box(ctx, '#7a6a55', left + 13, y + 40, 2, 72)
      }
    }
  },
  // Flats with long balconies: a bright slab, a rail, and shade behind.
  balcony: (ctx, pane) => {
    fill(ctx, '#efefec')
    for (const y of [0, 128]) {
      box(ctx, '#8f9390', 0, y + 14, 256, 78)
      box(ctx, 'rgba(0,0,0,.35)', 0, y + 14, 256, 22)
      for (let x = 0; x < 4; x++) {
        pane(x * 64 + 6, y + 24, 44, 70)
        box(ctx, '#e4e4e0', x * 64 + 27, y + 24, 2, 70)
        box(ctx, '#f4f4f1', x * 64 + 56, y + 10, 6, 100)
      }
      box(ctx, '#ffffff', 0, y + 112, 256, 16)
      box(ctx, '#aab4b8', 0, y + 82, 256, 30)
      for (let x = 0; x < 256; x += 8) box(ctx, '#dfe4e5', x, y + 82, 2, 30)
      box(ctx, '#f6f6f3', 0, y + 80, 256, 4)
    }
  },
  // Modern flats and offices: long white bands with a ribbon of light glass between them.
  bands: (ctx, pane) => {
    fill(ctx, '#ffffff')
    for (const y of [0, 128]) {
      for (let x = 0; x < 4; x++) pane(x * 64 + 2, y + 34, 60, 50, x % 3 ? '#7d92a0' : '#92a5b0')
      box(ctx, 'rgba(0,0,0,.22)', 0, y + 30, 256, 6)
      box(ctx, '#dde1e2', 0, y + 84, 256, 3)
      box(ctx, 'rgba(0,0,0,.08)', 0, y + 122, 256, 3)
    }
  },
  // A pale wall with one square window to each bay, set in a deep frame.
  grid: (ctx, pane) => {
    fill(ctx, '#ffffff')
    grime(ctx, 9)
    for (const y of [0, 128]) for (let x = 0; x < 4; x++) {
      box(ctx, '#c9ccca', x * 64 + 13, y + 28, 38, 66)
      pane(x * 64 + 17, y + 34, 31, 58, '#5f7482')
      box(ctx, '#eef0ef', x * 64 + 31, y + 34, 2, 58)
    }
  },
  // Concrete frames with bands of windows.
  office: (ctx, pane) => {
    fill(ctx, '#ffffff')
    grime(ctx, 4)
    for (const y of [0, 128]) {
      box(ctx, 'rgba(0,0,0,.3)', 0, y + 28, 256, 5)
      for (let x = 0; x < 4; x++) {
        pane(x * 64 + 3, y + 33, 58, 62)
        box(ctx, '#bfc3c5', x * 64 + 31, y + 33, 2, 62)
      }
      box(ctx, '#cfd1d0', 0, y + 95, 256, 4)
    }
  },
  glass: (ctx, pane, next) => {
    fill(ctx, '#8d979d')
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 8; x++) pane(x * 32 + 2, y * 64 + 2, 29, y % 2 ? 60 : 58, ['#40525f', '#4a5f6d', '#384955'][Math.floor(next() * 3)])
      if (y % 2) box(ctx, '#6d777d', 0, y * 64 + 52, 256, 12)
    }
  },
  // Ribbed metal, as on sheds and halls.
  shed: (ctx) => {
    fill(ctx, '#f3f4f4')
    for (let x = 0; x < 256; x += 16) {
      box(ctx, 'rgba(0,0,0,.2)', x, 0, 3, 256)
      box(ctx, 'rgba(255,255,255,.7)', x + 3, 0, 3, 256)
      box(ctx, 'rgba(0,0,0,.06)', x + 9, 0, 7, 256)
    }
    grime(ctx, 6)
  },
  // Race buildings: white floors with long glazing.
  suite: (ctx, pane) => {
    fill(ctx, '#f4f5f4')
    for (const y of [0, 128]) {
      box(ctx, '#7d868b', 0, y + 20, 256, 88)
      for (let x = 0; x < 8; x++) pane(x * 32 + 2, y + 22, 28, 80, '#33434e')
      box(ctx, 'rgba(0,0,0,.3)', 0, y + 20, 256, 9)
      box(ctx, '#c9cecf', 0, y + 74, 256, 3)
      box(ctx, '#ffffff', 0, y + 108, 256, 12)
      box(ctx, 'rgba(0,0,0,.2)', 0, y + 120, 256, 4)
    }
  },
  // Steel guardrail: three W-shaped rails on posts.
  armco: (ctx) => {
    fill(ctx, '#3a3f42')
    for (let r = 0; r < 3; r++) {
      const y = r * 82 + 6
      const g = ctx.createLinearGradient(0, y, 0, y + 78)
      const stops: [number, string][] = [[0, '#8f989d'], [0.12, '#dfe5e8'], [0.27, '#a5aeb3'], [0.42, '#5f686d'], [0.5, '#737c81'], [0.58, '#c3cbcf'], [0.72, '#e6ebed'], [0.88, '#8a9398'], [1, '#4d5559']]
      for (const [at, c] of stops) g.addColorStop(at, c)
      ctx.fillStyle = g
      ctx.fillRect(0, y, 256, 76)
      for (const x of [58, 66, 186, 194]) for (const o of [22, 52]) box(ctx, 'rgba(30,34,36,.75)', x, y + o, 3, 3)
      for (const x of [62, 190]) box(ctx, 'rgba(0,0,0,.3)', x, y, 1.5, 76)
    }
    grime(ctx, 8)
  },
  // Tyre stacks behind a belt.
  tyres: (ctx) => {
    fill(ctx, '#0c0d0e')
    for (let x = 0; x < 4; x++) {
      for (let y = 0; y < 5; y++) {
        const g = ctx.createLinearGradient(x * 64, 0, x * 64 + 64, 0)
        g.addColorStop(0, '#0e0f10')
        g.addColorStop(0.4, '#3b3d3f')
        g.addColorStop(1, '#101112')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.roundRect(x * 64 + 1, y * 51 + 3, 62, 46, 15)
        ctx.fill()
        box(ctx, 'rgba(0,0,0,.45)', x * 64 + 3, y * 51 + 25, 58, 3)
      }
    }
    box(ctx, '#e9eaea', 0, 78, 256, 76)
    grime(ctx, 9)
  },
  // Precast concrete blocks.
  concrete: (ctx) => {
    fill(ctx, '#e6e5e1')
    grime(ctx, 10)
    for (const x of [0, 128]) {
      box(ctx, 'rgba(0,0,0,.5)', x, 0, 3, 256)
      box(ctx, 'rgba(255,255,255,.35)', x + 3, 0, 2, 256)
      for (const o of [30, 92]) box(ctx, 'rgba(0,0,0,.35)', x + o, 208, 10, 6)
    }
    const g = ctx.createLinearGradient(0, 130, 0, 256)
    g.addColorStop(0, 'rgba(30,28,24,0)')
    g.addColorStop(1, 'rgba(30,28,24,.5)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 256, 256)
  },
  gravel: (ctx, _, next) => {
    fill(ctx, '#d8d8d6')
    for (let i = 0; i < 5000; i++) box(ctx, next() > 0.5 ? 'rgba(255,255,255,.25)' : 'rgba(0,0,0,.16)', next() * 256, next() * 256, 2, 2)
    for (const x of [0, 128]) box(ctx, 'rgba(0,0,0,.14)', x, 0, 2, 256)
    grime(ctx, 11)
  },
  tiles: (ctx, _, next) => {
    fill(ctx, '#ffffff')
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) box(ctx, `rgba(${next() > 0.5 ? '255,240,225' : '40,15,5'},${next() * 0.25})`, x * 16, y * 16, 16, 16)
      box(ctx, 'rgba(0,0,0,.38)', 0, y * 16, 256, 3)
    }
    for (let x = 0; x < 32; x++) box(ctx, 'rgba(0,0,0,.14)', x * 8, 0, 2, 256)
  },
  // Scaffolding and sheeting on the back of a stand.
  truss: (ctx) => {
    fill(ctx, '#8d959a')
    ctx.strokeStyle = '#e3e7e9'
    ctx.lineWidth = 5
    for (const x of [0, 128]) {
      for (const y of [0, 128]) {
        ctx.strokeRect(x, y, 128, 128)
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + 128, y + 128)
        ctx.stroke()
      }
    }
  },
  // A big screen: a road running to a horizon.
  screen: (ctx, pane) => {
    fill(ctx, '#101214')
    pane(8, 8, 240, 240, '#6fa8cf')
    box(ctx, '#4f7a3c', 8, 110, 240, 138)
    ctx.fillStyle = '#5b5f63'
    ctx.beginPath()
    ctx.moveTo(118, 110)
    ctx.lineTo(140, 110)
    ctx.lineTo(236, 248)
    ctx.lineTo(40, 248)
    ctx.fill()
  },
  // A small hut: rendered blocks, a door, a shutter and one high window.
  hut: (ctx, pane) => {
    fill(ctx, '#ffffff')
    for (let y = 0; y < 256; y += 26) box(ctx, 'rgba(0,0,0,.1)', 0, y, 256, 2)
    grime(ctx, 14)
    box(ctx, '#5d6a72', 22, 78, 38, 178)
    box(ctx, 'rgba(0,0,0,.3)', 20, 76, 42, 3)
    box(ctx, '#c9ccc9', 54, 164, 4, 9)
    pane(92, 66, 52, 44)
    box(ctx, '#dddcd6', 116, 66, 4, 44)
    box(ctx, '#9aa1a3', 166, 70, 76, 186)
    for (let y = 72; y < 256; y += 9) box(ctx, 'rgba(0,0,0,.24)', 166, y, 76, 2)
    box(ctx, 'rgba(60,50,35,.3)', 0, 236, 256, 20)
  },
  // A hall: ribbed metal with a wide door that lifts, a small one beside it, and a strip of light at the top.
  door: (ctx, pane) => {
    PAINT.shed(ctx, pane, () => 0.5)
    pane(0, 18, 256, 26, '#8fa3ad')
    for (let x = 0; x < 256; x += 32) box(ctx, '#dfe2e2', x, 18, 4, 26)
    box(ctx, '#7d868b', 40, 104, 104, 152)
    for (let y = 106; y < 256; y += 13) box(ctx, 'rgba(0,0,0,.28)', 40, y, 104, 3)
    box(ctx, '#4f5a61', 176, 168, 30, 88)
    box(ctx, 'rgba(0,0,0,.25)', 174, 165, 34, 3)
  },
  ads0: ads(0),
  ads1: ads(2),
  ads2: ads(4),
  ads3: ads(6),
  ads4: ads(8),
  ads5: ads(10),
  ads6: (ctx, _pane, next) => {
    ads(12)(ctx)
    // The lower half is no board but a low wall of red brick, with a cap of pale stone.
    box(ctx, '#6d4a3c', 0, 128, 256, 128)
    for (let y = 0; y < 9; y++) for (let x = -1; x < 17; x++) box(ctx, ['#8a5a46', '#93624c', '#7f513f', '#9a6b54'][Math.floor(next() * 4)], x * 16 + (y % 2) * 8 + 1, 146 + y * 12.4, 14.5, 10.6)
    box(ctx, '#b9a27f', 0, 128, 256, 17)
    box(ctx, 'rgba(0,0,0,.35)', 0, 145, 256, 3)
  },
  ads7: ads(14),
  ads8: ads(16),
  // One row of seats, four in two metres, each as wide as the texture's quarter. White takes the colour of the seats.
  seats: (ctx) => {
    fill(ctx, '#3a3b3d')
    for (let i = 0; i < 4; i++) {
      const x = i * (TILE / 4) + 5
      ctx.fillStyle = '#f4f4f4'
      ctx.beginPath()
      ctx.roundRect(x, 4, TILE / 4 - 10, 150, 14)
      ctx.fill()
      ctx.fillStyle = '#c9c9c9'
      ctx.fillRect(x + 4, 120, TILE / 4 - 18, 30)
      ctx.fillStyle = '#8f9092'
      ctx.fillRect(x + 6, 160, TILE / 4 - 22, 24)
    }
  },
}

function fill(ctx: CanvasRenderingContext2D, color: string) {
  box(ctx, color, 0, 0, TILE, TILE)
}

function box(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}

function grime(ctx: CanvasRenderingContext2D, seed: number) {
  const next = random(seed)
  for (let i = 0; i < 60; i++) {
    const [x, w] = [next() * TILE, 2 + next() * 16]
    box(ctx, `rgba(60,55,45,${next() * 0.05})`, x, next() * 200, w, 30 + next() * 120)
  }
  for (let i = 0; i < 900; i++) box(ctx, `rgba(50,45,40,${next() * 0.1})`, next() * TILE, next() * TILE, 2, 2)
}

let facades: Uint8Array | null = null

/** Every wall and roof surface in one texture array, so all buildings take one draw call. */
export function facadeTexture() {
  if (!facades) {
    facades = new Uint8Array(TILE * TILE * 4 * LAYERS.length)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = TILE
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    LAYERS.forEach((name, layer) => {
      const panes: number[][] = []
      const next = random(layer + 40)
      // The first row of a texture array is its bottom, so draw upside down.
      ctx.setTransform(1, 0, 0, -1, 0, TILE)
      PAINT[name](ctx, (x, y, w, h, color = '#3d4b55') => {
        box(ctx, color, x, y, w, h)
        panes.push([x, y, w, h])
      }, next)
      const { data } = ctx.getImageData(0, 0, TILE, TILE)
      for (const [x, y, w, h] of panes) {
        for (let j = Math.floor(TILE - y - h); j < TILE - y; j++) {
          for (let i = Math.floor(x); i < x + w && i < TILE; i++) if (j >= 0) data[(j * TILE + i) * 4 + 3] = 0
        }
      }
      facades!.set(data, layer * TILE * TILE * 4)
    })
  }
  const texture = new THREE.DataArrayTexture(facades as Uint8Array<ArrayBuffer>, TILE, TILE, LAYERS.length)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

/** People in rows: how many different rows there are, metres along until they repeat, and metres from the floor to over their heads. */
export const CROWD = { rows: 4, metres: 12, tall: 1.5 }

/**
 * Four rows of people side by side, two to a metre, some of them standing. The colours say what a part is and not how
 * it looks: red is clothes, green is skin and blue is hair, trousers and shoes. crowd.ts gives everybody colours of their own.
 */
export function crowdTexture() {
  const texture = canvasTexture(2048, 1024, (ctx) => {
    const next = random(17)
    const seat = 2048 / (CROWD.metres * 2)
    const M = 256 / CROWD.tall
    const part = (channel: 0 | 1 | 2, light: number) => `rgb(${[0, 1, 2].map((c) => (c === channel ? Math.round(255 * light) : 0)).join()})`
    const [cloth, skin, dark] = ([0, 1, 2] as const).map((c) => (light: number) => part(c, light))
    const round = (x: number, y: number, rx: number, ry: number, from = 0, to = 7) => {
      ctx.beginPath()
      ctx.ellipse(x, y, rx, ry, 0, from, to)
      ctx.fill()
    }
    const limb = (color: string, wide: number, ...pts: number[]) => {
      ctx.strokeStyle = color
      ctx.lineWidth = wide
      ctx.beginPath()
      for (let i = 0; i < pts.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](pts[i], pts[i + 1])
      ctx.stroke()
    }
    ctx.lineCap = ctx.lineJoin = 'round'
    for (let r = 0; r < CROWD.rows; r++) {
      const floor = (r + 1) * 256
      for (let i = 0; i < CROWD.metres * 2; i++) {
        const x = (i + 0.5) * seat + (next() - 0.5) * 9
        const stands = next() < 0.16
        const size = 0.93 + next() * 0.1
        // From the feet up, in metres. Whoever stands is taller, and the row in front hides the difference.
        const head = floor - (stands ? 1.36 : 1.12) * size * M
        const hip = floor - (stands ? 0.7 : 0.42) * M
        const half = (0.2 + next() * 0.035) * M
        const shoulder = head + 0.2 * M
        const pale = 0.75 + next() * 0.25
        // Seats and the legs of the people behind show between them as something dark.
        ctx.fillStyle = dark(0.5)
        ctx.fillRect(i * seat - 1, floor - 0.62 * M, seat + 2, 0.62 * M)
        ctx.fillStyle = dark(0.9)
        for (const s of [-1, 1]) {
          ctx.beginPath()
          ctx.roundRect(x + s * half * 0.5 - half * 0.42, hip - 4, half * 0.84, floor - hip + 4, 8)
          ctx.fill()
        }
        if (!stands && next() < 0.5) for (const s of [-1, 1]) {
          ctx.fillStyle = skin(0.8)
          ctx.fillRect(x + s * half * 0.5 - half * 0.3, hip + 0.1 * M, half * 0.6, 0.2 * M)
        }
        // The body, a little darker to its sides and at the waist.
        for (const [k, light] of [[1, 0.72], [0.8, 0.9], [0.52, 1]] as const) {
          ctx.fillStyle = cloth(light * pale)
          ctx.beginPath()
          ctx.roundRect(x - half * k, shoulder, half * 2 * k, hip - shoulder, 14 * k)
          ctx.fill()
        }
        ctx.fillStyle = cloth(0.6 * pale)
        ctx.fillRect(x - half * 0.9, hip - 0.08 * M, half * 1.8, 0.06 * M)
        const pose = next()
        const bare = next() < 0.6
        for (const s of [-1, 1]) {
          const [sx, sy] = [x + s * half * 0.86, shoulder + 0.07 * M]
          const [ex, ey, hx, hy] = pose < 0.12 ? [x + s * half * 1.1, shoulder - 0.04 * M, x + s * half * 0.95, head - 0.16 * M]
            : pose < 0.26 ? [x + s * half * 1.02, shoulder + 0.26 * M, x + s * half * 0.22, head + 0.03 * M]
            : pose < 0.4 ? [x + s * half * 1.05, shoulder + 0.28 * M, x + s * half * 0.1, shoulder + 0.22 * M]
            : [x + s * half * 1.05, shoulder + 0.3 * M, x + s * half * 0.6, hip + 2]
          limb(cloth(0.8 * pale), 0.1 * M, sx, sy, (sx + ex) / 2, (sy + ey) / 2)
          limb(bare ? skin(0.9) : cloth(0.75 * pale), 0.075 * M, (sx + ex) / 2, (sy + ey) / 2, ex, ey, hx, hy)
          ctx.fillStyle = skin(1)
          round(hx, hy, 0.042 * M, 0.045 * M)
        }
        if (pose >= 0.26 && pose < 0.34) {
          // A telephone or a paper cup.
          ctx.fillStyle = dark(0.8)
          ctx.fillRect(x - 0.05 * M, shoulder + 0.13 * M, 0.1 * M, 0.12 * M)
        }
        ctx.fillStyle = skin(0.8)
        ctx.fillRect(x - 0.045 * M, head + 0.06 * M, 0.09 * M, 0.15 * M)
        ctx.fillStyle = skin(1)
        round(x, head, 0.085 * M, 0.115 * M)
        if (next() < 0.4) {
          ctx.fillStyle = dark(0.5)
          ctx.fillRect(x - 0.075 * M, head - 0.03 * M, 0.15 * M, 0.035 * M)
        }
        const hat = next()
        ctx.fillStyle = hat < 0.42 ? cloth(1) : dark(1)
        round(x, head - 0.03 * M, 0.098 * M, 0.1 * M, Math.PI, 0)
        if (hat < 0.42) ctx.fillRect(x - 0.1 * M, head - 0.045 * M, 0.2 * M, 0.035 * M)
        else if (hat > 0.78) for (const s of [-1, 1]) ctx.fillRect(x + s * 0.085 * M - 4, head - 0.03 * M, 8, 0.17 * M)
      }
    }
  })
  texture.wrapS = THREE.RepeatWrapping
  // Shares of a colour and not colours, so they are taken as they are.
  texture.colorSpace = THREE.NoColorSpace
  return texture
}

/** Wire mesh between posts: 4 m along and the full height of the fence. */
export function fenceTexture() {
  const texture = canvasTexture(512, 512, (ctx) => {
    ctx.strokeStyle = 'rgba(178,186,190,.8)'
    ctx.lineWidth = 1.6
    for (let i = 0; i <= 512; i += 16) {
      ctx.beginPath()
      ctx.moveTo(i, 0)
      ctx.lineTo(i, 512)
      ctx.moveTo(0, i)
      ctx.lineTo(512, i)
      ctx.stroke()
    }
    ctx.strokeStyle = 'rgba(150,158,162,1)'
    ctx.lineWidth = 5
    for (const y of [3, 172, 341]) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(512, y)
      ctx.stroke()
    }
    ctx.fillStyle = '#7d868b'
    ctx.fillRect(0, 0, 12, 512)
  })
  texture.wrapS = THREE.RepeatWrapping
  return texture
}

/** One length of a tall fence between two posts: wires one above the other, a rail along the top, and a few thin uprights. White, to be tinted. */
export function curvedFenceTexture() {
  const texture = canvasTexture(512, 512, (ctx) => {
    ctx.fillStyle = 'rgba(255,255,255,.4)'
    for (let x = 64; x < 512; x += 64) ctx.fillRect(x, 0, 1.6, 512)
    ctx.fillStyle = 'rgba(255,255,255,.78)'
    for (let y = 14; y < 512; y += 16) ctx.fillRect(0, y, 512, 2.6)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, 512, 7)
    // The post, lit on one side.
    ctx.fillRect(0, 0, 17, 512)
    ctx.fillStyle = 'rgba(0,0,0,.35)'
    ctx.fillRect(11, 0, 6, 512)
  })
  texture.wrapS = THREE.RepeatWrapping
  return texture
}

/** Numbers for the boards beside the road: corners first, then the distances 150, 100 and 50. */
export const BOARD = { across: 8, down: 5 }
export const DISTANCES = [150, 100, 50]
export const boardCell = (i: number): [number, number] => [(i % BOARD.across) / BOARD.across, 1 - Math.floor(i / BOARD.across) / BOARD.down]
export const signTexture = (corners: number[]) =>
  canvasTexture(1024, 640, (ctx) => {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const cell = (i: number, text: string, back: string, ink: string, size: number) => {
      const [x, y] = [(i % 8) * 128, Math.floor(i / 8) * 128]
      ctx.fillStyle = back
      ctx.fillRect(x, y, 128, 128)
      ctx.fillStyle = ink
      ctx.font = `700 ${size}px "Archivo Variable", sans-serif`
      ctx.fillText(text, x + 64, y + 70)
    }
    corners.slice(0, 32).forEach((n, i) => cell(i, String(n), '#1d2226', '#ffffff', 84))
    DISTANCES.forEach((d, i) => cell(32 + i, String(d), '#f6f6f3', '#101214', d > 99 ? 58 : 76))
  })
