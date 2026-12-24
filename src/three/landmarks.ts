import * as THREE from 'three'
import type { Surroundings } from '../engine/circuit'
import type { Course } from '../engine/course'
import { type Block, fit } from './env-buildings'
import type { Moorings } from './env-harbour'
import { Kit, type Stand } from './landmark-kit'
import { SHAPES, type ShapeName } from './landmark-shapes'
import type { Builder } from './mesh'
import { inside, outline } from './mesh'

interface Item {
  shape: ShapeName
  /** A mark in the file of the surroundings, or a place by the track: lap in percent, side, and metres from its edge. */
  mark?: string
  at?: number
  side?: -1 | 1
  away?: number
  w?: number
  d?: number
  h?: number
  paint?: string[]
  /** Its middle in metres on the map, where a map names it but gives no outline. */
  spot?: [x: number, z: number]
  /** Take over the building the map has within this many metres, with its size and direction. */
  snap?: number
  /** Faces this part of the lap instead of the nearest one, in percent. */
  look?: number
  /** The paddock stands inside it, so it may take the same ground. */
  around?: boolean
  /** Its long side is the front, whichever way the road is. */
  broad?: boolean
  /** Turned from facing the track, in degrees. */
  turn?: number
}

const [L, R] = [-1, 1] as const
/** Stands where the map has a building, or on open ground near it. */
const by = (shape: ShapeName, at: number, side: -1 | 1, away: number, w: number, d: number, h: number, paint?: string[], snap = 45, turn = 0): Item => ({ shape, at, side, away, w, d, h, paint, snap, turn })
/** On open ground, wherever the map has nothing. */
const free = (...a: Parameters<typeof by>): Item => ({ ...by(...a), snap: 0, turn: a[9] ?? 0 })
/** Exactly here. */
const place = (shape: ShapeName, spot: [number, number], w: number, d: number, h: number, paint?: string[], snap = 0): Item => ({ shape, spot, w, d, h, paint, snap })
const on = (shape: ShapeName, mark: string, more: Partial<Item> = {}): Item => ({ shape, mark, ...more })

interface Sights {
  items: Item[]
  /** Points in buildings of the map that stand in the way of a landmark, because the map has their outline or height wrong. */
  without?: [x: number, z: number][]
  /** Truss footbridges put up for the race, in percent of the lap. */
  over?: number[]
  boats?: Moorings[]
}

/**
 * What people know each circuit by. The places come from maps where those name them. The rest was
 * measured by eye from onboard and television pictures, so those may be off by some metres.
 */
const SIGHTS: Record<string, Sights> = {
  'monte-carlo': {
    items: [
      on('casino', 'casino', { w: 62, d: 44, h: 26, snap: 45, look: 28 }),
      by('palace', 25.5, L, 10, 60, 45, 28),
      by('bar', 28, L, 25, 40, 30, 10, ['#e9dfc8', '#8a2f2f']),
      on('chapel', 'chapel', { h: 20 }),
      on('arcades', 'palace', { paint: ['#e6cfa6', '#b08a62'] }),
      on('columns', 'museum', { paint: ['#e2d8c2'] }),
      by('decks', 57, L, 12, 100, 25, 14),
      on('pool', 'pool', { at: 78 }),
      by('bar', 85.5, R, 4, 18, 12, 6),
      by('bar', 71, R, 5, 6, 5, 4, ['#2f6b3a', '#d8d2c2'], 0),
    ],
    over: [2, 73, 93],
    boats: [{ from: 0.585, to: 0.9, away: 260, long: [16, 46] }],
  },
  austin: { items: [by('pipes', 84.5, R, 58, 14, 14, 77, undefined, 90), free('coaster', 94.8, R, 90, 200, 120, 38)], without: [[273, -57]], over: [20.4, 38.9, 81.4] },
  baku: {
    items: [on('flames', 'flames'), on('maiden', 'maiden'), on('arcades', 'palace'), by('gate', 48.5, L, 10, 30, 6, 12), by('arcades', 63, L, 6, 55, 45, 22, ['#e0c48e', '#b8794a']), by('palace', 69, L, 18, 80, 35, 28, ['#d6c196', '#7a6f5c'])],
    over: [20, 57, 92],
  },
  catalunya: { items: [by('banded', 7.1, R, 30, 22, 22, 28, ['#d9dcdd', '#b0272d'])], over: [34.8, 49.4, 72] },
  hungaroring: { items: [free('mast', 6, L, 120, 5, 5, 50), free('slides', 47.6, L, 90, 160, 90, 18)], over: [6, 22] },
  imola: { items: [by('banded', 9, R, 11, 14, 14, 30), free('statue', 20, L, 40, 3, 3, 3), by('bowl', 15.5, L, 40, 150, 90, 6, ['#b0462f', '#d8d5cc'], 0)] },
  interlagos: { items: [by('mural', 7, L, 30, 12, 10, 32, undefined, 0), by('tower', 60, R, 800, 30, 30, 110, ['#e4e0d4', '#cfc9ba', 'balcony'], 120)], over: [7] },
  jeddah: {
    items: [by('spire', 32.8, R, 40, 40, 40, 220, ['#8fa3ad', '#c9cfd0', '0.1'], 90), by('bands', 40, R, 67, 70, 45, 30)],
    over: [20.4, 32.1, 87.6, 93.6],
    boats: [{ from: 0.36, to: 0.45, away: 260, long: [14, 34] }],
  },
  'las-vegas': {
    items: [
      on('eiffel', 'eiffel'), { ...place('wheel', [-355, -885], 160, 20, 168, ['#e9eaec', '#dfe1e3', '#bcd8e6', '#4fd0ff']), look: 70 },
      on('campanile', 'campanile'), on('needle', 'needle'), on('forum', 'arc', { w: 80 }), on('fountains', 'fountains', { w: 160 }),
      place('curved', [-120, -1910], 180, 45, 187, ['#a5744c', '#f1ece2'], 60), by('cloud', 52.5, R, 40, 110, 60, 38, undefined, 0),
      by('feathers', 70.5, L, 14, 34, 10, 20, undefined, 0), place('balloon', [-719, -209], 22, 22, 45), by('shards', 84.8, R, 70, 150, 90, 60),
      by('columns', 70, R, 90, 90, 30, 30, ['#efe7d3'], 0),
    ],
    over: [51.1, 57.5, 72, 73.9, 83, 85.5],
  },
  lusail: { items: [by('discs', 9, R, 40, 55, 40, 25, ['#e8dfcc', '#54646e', '#f1efe8'])] },
  madring: { items: [by('halls', 85, R, 9, 400, 130, 18)], over: [22.5] },
  melbourne: {
    items: [on('spire', 'eureka', { paint: ['#5d7f95', '#d8a93a', '0'] }), on('spire', 'spire', { paint: ['#a9b7bd', '#d9dddd', '0.18'] }), on('shrine', 'shrine'), place('bowl', [-449, -938], 185, 120, 14, ['#8fa3b5', '#d8d8d3']), by('halls', 18, L, 45, 200, 100, 16)],
    over: [3],
  },
  'mexico-city': { items: [on('facets', 'copper'), by('bowl', 24.5, R, 20, 190, 180, 40, ['#b9bec2', '#e9e9e4', '#f2f2ef'], 60)], over: [11.4, 20.6, 36, 43.2] },
  miami: {
    items: [
      on('bowl', 'stadium', { h: 66, around: true, paint: ['#2aa3a8', '#eceeed', '#f6f7f6', '#3f8a3f', '#f1f2f1'] }), free('seaside', 30, L, 30, 110, 60, 8),
      free('gondola', 32, L, 24, 120, 4, 13), by('bowl', 38.5, R, 30, 80, 75, 18, ['#3a6fb0', '#e8e8e4', '', '#2f6fb0']), free('tennis', 36, L, 14, 120, 30, 1), free('pool', 60, R, 45, 40, 18, 1),
    ],
    over: [26.4, 31.9],
  },
  montreal: { items: [on('drum', 'casino2'), on('geodesic', 'geodesic', { h: 62 }), on('habitat', 'habitat'), on('cantilever', 'cantilever')] },
  monza: { items: [free('banking', 61.7, R, 34, 260, 24, 9.5), by('mushroom', 10, L, 35, 11, 11, 28, ['#e6e8e8', '#4b5b66'], 25)] },
  sakhir: { items: [on('discs', 'sakhir', { h: 55 })] },
  sepang: { items: [by('banded', 5, R, 25, 16, 16, 35, ['#cfd1cf', '#e9e9e6'], 30), by('discs', 95.5, L, 30, 40, 40, 38, ['#e6e4da', '#57666f', '#f4f4f1'], 0)] },
  shanghai: { items: [by('drumTower', 99.6, R, 30, 20, 20, 40, undefined, 0), by('drumTower', 5.8, R, 30, 20, 20, 40, undefined, 0)] },
  silverstone: { items: [], over: [2.2] },
  singapore: {
    items: [
      on('skypark', 'skypark', { broad: true }), on('wheel', 'wheel', { h: 165, w: 150, d: 30, paint: ['#eef1f3', '#e4e8ea', '#d5e6ee', '#7fa8ff'] }), on('durian', 'durian'), on('durian', 'durian#1'), on('lotus', 'lotus', { h: 50 }), on('merlion', 'merlion'),
      on('columns', 'dome', { paint: ['#d3cfc2', '#6f9a86'] }), place('chapel', [-1245, -148], 28, 60, 34, ['#f3f3ee', '#8d9094', '#f3f3ee'], 40), by('columns', 61, R, 30, 100, 60, 37, ['#c9c2b0']), by('campanile', 55, R, 34, 12, 12, 54, ['#efe6cf', '#f6f1e2', '#8f8a7c'], 0),
    ],
    over: [72],
  },
  spielberg: { items: [on('bull', 'bull', { h: 18, snap: 0 }), by('chapel', 45, L, 185, 14, 26, 30, ['#f3f1ea', '#5c4a3c', '#39363a'], 0)] },
  'spa-francorchamps': { items: [by('chalet', 14.6, R, 30, 18, 10, 11, undefined, 40)] },
  suzuka: {
    items: [free('wheel', 98.5, L, 180, 45, 10, 50, ['#f4f4f2', '#d1383a', '#e8a63c']), by('discs', 6, R, 40, 30, 25, 20, ['#f2f3f1', '#3d4a54'], 0)],
    // The map has the main grandstand as halls. The real one is in race-stands.ts.
    without: [[256, 112], [347, 213], [233, 111], [241, 135], [208, 82], [397, 273], [435, 334]],
  },
  'yas-marina-circuit': {
    items: [on('redroof', 'redroof'), by('mushroom', 7.5, R, 56, 18, 18, 60, undefined, 40)],
    over: [54.4, 90],
    boats: [{ from: 0.78, to: 0.95, away: 220, long: [16, 38] }],
  },
  zandvoort: { items: [by('decks', 9, R, 18, 90, 32, 15), free('mast', 8.4, L, 60, 7, 7, 40, ['#b9bfc2', '#b9bfc2']), free('wheel', 15, L, 150, 25, 6, 30, ['#f4f4f2', '#e6e6e4', '#d8583a'])], over: [94] },
}

/** Whether two outlines share any ground. */
function meet(a: THREE.Vector2[], b: THREE.Vector2[]) {
  const along = (pts: THREE.Vector2[]) => pts.flatMap((p, i) => {
    const q = pts[(i + 1) % pts.length]
    const n = Math.max(1, Math.ceil(p.distanceTo(q) / 4))
    return Array.from({ length: n }, (_, k) => p.clone().lerp(q, k / n))
  })
  return along(a).some((p) => inside(b, p.x, p.y)) || along(b).some((p) => inside(a, p.x, p.y))
}

export interface Placed {
  item: Item
  stand: Stand
  /** Its outline on the ground. */
  pts: THREE.Vector2[]
}

/** Finds the spot, size and direction for every landmark of a circuit. */
export function placeLandmarks(slug: string, course: Course, far: Surroundings | undefined, blocks: Block[], blocked: (x: number, z: number) => boolean, stands: THREE.Vector2[][] = []): Placed[] {
  const out: Placed[] = []
  const town = (far?.buildings ?? []).map(({ p, h }) => ({ pts: outline(p), h })).filter((b) => b.pts.length > 2)
  const all = [...blocks.map(({ pts, h }) => ({ pts, h })), ...town].map((b) => ({ ...b, middle: new THREE.Box2().setFromPoints(b.pts).getCenter(new THREE.Vector2()) }))
  for (const item of SIGHTS[slug]?.items ?? []) {
    let [x, z, h] = [0, 0, item.h ?? 0]
    let shape: THREE.Vector2[] | null = null
    if (item.mark) {
      const [kind, nth = '0'] = item.mark.split('#')
      const c = course.at((item.at ?? 0) / 100)
      const beside = (p: number[]) => Math.hypot(p[0] / 10 - c.x, -p[1] / 10 - c.z)
      const mark = kind === 'pool'
        ? far?.pools.map((p) => ({ x: p[0], y: p[1], h: 1, p })).sort((a, b) => beside(a.p) - beside(b.p))[0]
        : far?.landmarks.filter((l) => l.kind === kind)[Number(nth)]
      if (!mark) continue
      ;[x, z] = [mark.x / 10, -mark.y / 10]
      h ||= mark.h
      if (mark.p) shape = outline(mark.p)
    } else if (item.spot) [x, z] = item.spot
    else {
      const p = course.at(item.at! / 100)
      const e = course.edges(item.at! / 100)
      const off = item.side! * ((item.side! < 0 ? e.left : e.right) + item.away! + item.d! / 2)
      ;[x, z] = [p.x - p.dz * off, p.z + p.dx * off]
    }
    if (!shape && item.snap) {
      const wanted = (item.w ?? 40) * (item.d ?? 40)
      const near = all.map((b) => ({ b, far: inside(b.pts, x, z) ? 0 : Math.min(...b.pts.map((q) => Math.hypot(q.x - x, q.y - z))), size: Math.abs(THREE.ShapeUtils.area(b.pts)) }))
        .filter((c) => c.far < item.snap! && c.size > wanted * 0.3 && c.size < wanted * 3.5).sort((a, b) => a.far + Math.abs(Math.log(a.size / wanted)) * 14 - b.far - Math.abs(Math.log(b.size / wanted)) * 14)[0]
      if (near) shape = near.b.pts
    }
    // The front looks at the nearest piece of road.
    const nearest = (px: number, pz: number) => {
      const q = course.at(item.look === undefined ? course.survey(px, pz).progress : item.look / 100)
      const long = Math.hypot(q.x - px, q.z - pz) || 1
      return [(q.x - px) / long, (q.z - pz) / long]
    }
    let [w, d] = [item.w ?? 40, item.d ?? 30]
    let front = nearest(x, z)
    if (shape) {
      const f = fit(shape)
      ;[x, z] = [f.x, f.z]
      const to = nearest(x, z)
      const ways = [[f.ux, f.uz, f.wide, f.long], [-f.ux, -f.uz, f.wide, f.long], [-f.uz, f.ux, f.long, f.wide], [f.uz, -f.ux, f.long, f.wide]]
      const best = ways.filter((v) => !item.broad || v[2] >= v[3]).reduce((a, b) => (b[0] * to[0] + b[1] * to[1] > a[0] * to[0] + a[1] * to[1] ? b : a))
      front = [best[0], best[1]]
      ;[w, d] = [best[2], best[3]]
    }
    if (item.turn) {
      const a = THREE.MathUtils.degToRad(item.turn)
      front = [front[0] * Math.cos(a) - front[1] * Math.sin(a), front[0] * Math.sin(a) + front[1] * Math.cos(a)]
    }
    const [fx, fz] = front
    const corners = () => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => new THREE.Vector2(x + (fz * s * w) / 2 + (fx * t * d) / 2, z - (fx * s * w) / 2 + (fz * t * d) / 2))
    // Things measured by eye step back until they are clear of the road and the pits.
    const clear = () => Array.from({ length: 49 }, (_, i) => {
      const [s, t] = [((i % 7) / 6 - 0.5) * w, (Math.floor(i / 7) / 6 - 0.5) * d]
      return new THREE.Vector2(x + fz * s + fx * t, z - fx * s + fz * t)
    }).every((q) => {
      const s = course.survey(q.x, q.y)
      const e = course.edges(s.progress)
      return s.away > Math.max(e.left, e.right) + 2.5 && (item.around || !blocked(q.x, q.y))
    })
    if (shape) {
      for (let k = 0; k < 50 && !clear(); k++) {
        x -= fx * 2
        z -= fz * 2
      }
    } else {
      // Placed by eye, it takes the nearest spot that is clear of the stands and the other landmarks too.
      const others = [...(item.spot ? [] : stands), ...out.filter((o) => o.stand.h > 0).map((o) => o.pts)]
      const spot = () => {
        const mine = corners()
        const box = new THREE.Box2().setFromPoints(mine)
        return clear() && !others.some((o) => box.intersectsBox(new THREE.Box2().setFromPoints(o)) && meet(mine, o))
      }
      const [x0, z0] = [x, z]
      search: for (let r = 0; r <= 120; r += 4) {
        const n = Math.max(1, Math.round(r / 1.5))
        for (let k = 0; k < n; k++) {
          // Back first, then round to the sides.
          const a = ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI * 2) / n
          const [c, e] = [Math.cos(a) * r, Math.sin(a) * r]
          x = x0 - fx * c + fz * e
          z = z0 - fz * c - fx * e
          if (spot()) break search
        }
      }
    }
    if (!clear()) continue
    // It stands at the height of its front door, and its walls go down as far as the land falls away behind.
    const y = course.survey(x + (fx * d) / 2, z + (fz * d) / 2).y
    const foot = y - Math.min(...corners().map((q) => course.survey(q.x, q.y).y)) + 4
    out.push({ item, stand: { x, y, z, fx, fz, w, d, h, foot }, pts: corners() })
  }
  return out
}

export function addLandmarks(out: Builder, lamps: Builder, placed: Placed[], bright: number, night: boolean) {
  for (const { item, stand } of placed) SHAPES[item.shape](new Kit(out, lamps, stand, bright, night), item.paint ?? [])
}

/** Whether a building of the map is left out. */
export const unwanted = (slug: string, pts: THREE.Vector2[]) => (SIGHTS[slug]?.without ?? []).some(([x, z]) => inside(pts, x, z))

export const mooringsOf = (slug: string) => SIGHTS[slug]?.boats ?? []

/** A footbridge over the road, for what it hides: its middle at road height, the way of the road, and half its length. */
export interface Deck {
  x: number
  y: number
  z: number
  dx: number
  dz: number
  half: number
}

/** The footbridges that are only there for the race: a box of steel tubes with boards on both sides. */
export function addFootbridges(out: Builder, lamps: Builder, slug: string, course: Course, bright: number, skip: (progress: number) => boolean): Deck[] {
  const decks: Deck[] = []
  const steel = '#b9bec2'
  for (const [n, percent] of (SIGHTS[slug]?.over ?? []).entries()) {
    const at = percent / 100
    if (skip(at)) continue
    const p = course.at(at)
    const { left, right } = course.edges(at)
    const [from, to] = [-left - 4.5, right + 4.5]
    const mid = course.at(at, (from + to) / 2)
    const w = to - from
    decks.push({ x: mid.x, y: p.y, z: mid.z, dx: p.dx, dz: p.dz, half: w / 2 })
    const k = new Kit(out, lamps, { x: mid.x, y: p.y, z: mid.z, fx: -p.dx, fz: -p.dz, w, d: 3, h: 9 }, bright, false)
    for (const s of [-1, 1]) {
      k.lattice(s * (w / 2 - 1), -1, 0, 2, 2, 9.4, steel, 5)
      k.box(s * (w / 2 + 1), 0, -1.4, 1.6, 6, 2.6, '#8f9599', 'truss')
    }
    k.box(0, 5.9, 0, w, 0.35, 2.6, '#6f7579')
    for (const z of [-1.3, 1.3]) {
      k.beam([-w / 2, 8.4, z], [w / 2, 8.4, z], 0.16, steel)
      const parts = Math.round(w / 2.2)
      for (let i = 0; i < parts; i++) k.beam([(i / parts - 0.5) * w, i % 2 ? 6.2 : 8.4, z], [((i + 1) / parts - 0.5) * w, i % 2 ? 8.4 : 6.2, z], 0.09, steel)
    }
    k.board(0, 6, 1.42, w - 2.4, 2.1, n * 3 + slug.length)
    k.part(0, 0, 0, Math.PI).board(0, 6, 1.42, w - 2.4, 2.1, n * 3 + slug.length)
  }
  return decks
}
