import * as THREE from 'three'
import { type Kit, oval, type P3, pill, rect, spread } from './landmark-kit'

/** A way to build one kind of landmark. Its size comes from the map, and its look from photographs. */
export type Shape = (k: Kit, paint: string[]) => void

const COPPER = '#6fa595'
const DARK = '#2b2f36'

/** A grand old building: arched ground floor, balconies, a cornice and a mansard roof with dormers. */
const palace: Shape = (k, [stone = '#efe6d2', slate = '#6b7480', trim = '#f6f0e2']) => {
  const { w, d, h } = k.s
  const wall = h * 0.78
  k.box(0, 0, 0, w, wall, d, stone, 'stone')
  k.box(0, wall, 0, w + 1.6, 0.9, d + 1.6, trim)
  k.box(0, wall * 0.27, 0, w + 0.7, 0.5, d + 0.7, trim)
  const top = rect(0, 0, w - 5, d - 5)
  k.prism(rect(0, 0, w, d), wall + 0.9, h - wall - 0.9, slate, 'tiles', '#8d9094', top)
  for (const x of spread(Math.max(3, Math.round(w / 6)), w - 6)) {
    k.box(x, wall + 0.9, d / 2 - 1.2, 1.8, 2.8, 1.6, trim)
    k.opening(x, wall + 1.4, d / 2 - 0.35, 1.1, 1.9)
    k.opening(x, 0.4, d / 2 + 0.08, 3.1, wall * 0.22, '#3a3f47')
  }
  for (const x of [-1, 1]) {
    k.cylinder(x * (w / 2 - 3), wall + 0.9, d / 2 - 3, 3.4, 2.6, trim, 14)
    k.dome(x * (w / 2 - 3), wall + 3.5, d / 2 - 3, 3.4, 4.2, slate, 14)
    k.cylinder(x * (w / 2 - 3), wall + 7.6, d / 2 - 3, 0.16, 2.6, trim, 5)
  }
  k.box(0, 4.2, d / 2 + 2, 9, 0.35, 4, '#4f6f6a')
}

/** The Monte-Carlo casino: twin towers with green copper domes, and a clock between them. */
const casino: Shape = (k) => {
  const { w, d } = k.s
  const [stone, trim] = ['#e6d3ac', '#f3ecdc']
  const wall = 14
  k.box(0, 0, 0, w, wall, d, stone, 'stone')
  k.box(0, wall, 0, w + 1.4, 1, d + 1.4, trim)
  const front = d / 2
  // Tall arched windows between flat columns.
  for (const x of spread(11, w - 6)) {
    if (Math.abs(x) < 10) continue
    k.opening(x, 1, front + 0.1, 3.2, 8.5, '#3d434d')
    k.box(x - 2.7, 0, front + 0.3, 0.8, wall, 0.7, trim)
  }
  for (const x of spread(16, w)) k.box(x, wall + 1, front + 0.4, 0.5, 1.3, 0.5, trim)
  // The middle stands forward, with three arches, a pediment and the clock.
  k.box(0, 0, front + 2, 20, wall + 3, 6, stone)
  for (const x of [-6, 0, 6]) k.opening(x, 1.4, front + 5.1, 4, 9.5, '#39404a')
  k.box(0, wall + 3, front + 2, 21, 0.9, 7, trim)
  k.box(0, wall + 3.9, front + 2, 9, 4.4, 4, stone)
  k.part(0, wall + 6.3, front + 4.1).round(0, 0, 0, [[1.7, 0], [1.7, 0.01]], trim, 4)
  const face = k.part(0, wall + 6.2, front + 4.15)
  for (let i = 0; i < 18; i++) {
    const [a, b] = [(i / 18) * Math.PI * 2, ((i + 1) / 18) * Math.PI * 2]
    face.triangle([0, 0, 0.1], [Math.cos(a) * 1.8, Math.sin(a) * 1.8, 0.1], [Math.cos(b) * 1.8, Math.sin(b) * 1.8, 0.1], '#fbf8ee')
  }
  face.beam([0, 0, 0.2], [0, 1.3, 0.2], 0.18, DARK)
  face.beam([0, 0, 0.2], [0.8, -0.3, 0.2], 0.18, DARK)
  k.roof(0, wall + 8.3, front + 2, 9.6, 1.8, 4.6, trim)
  for (const s of [-1, 1]) {
    const x = s * 14.5
    k.box(x, 0, front + 0.5, 7.5, wall + 7, 7.5, stone)
    for (const y of [wall + 1, wall + 7]) k.box(x, y, front + 0.5, 8.6, 0.8, 8.6, trim)
    k.opening(x, wall + 2.2, front + 4.35, 3, 4.2, '#39404a')
    k.opening(x, 2, front + 4.35, 3, 8, '#39404a')
    k.dome(x, wall + 7.8, front + 0.5, 3.9, 5.4, COPPER, 16)
    k.cylinder(x, wall + 12.8, front + 0.5, 0.9, 1.6, trim, 8)
    k.round(x, wall + 14.4, front + 0.5, [[1, 0], [0.2, 1.6], [0.08, 4.4]], COPPER, 8)
  }
  // Glass and iron over the steps.
  for (let i = 0; i < 9; i++) {
    const [a, b] = [(i / 9) * Math.PI, ((i + 1) / 9) * Math.PI]
    k.triangle([0, 6.6, front + 5], [Math.cos(a) * 9, 5.6, front + 5 + Math.sin(a) * 6], [Math.cos(b) * 9, 5.6, front + 5 + Math.sin(b) * 6], '#5f8f8a')
  }
  for (let i = 0; i < 4; i++) k.box(0, 0, front + 6 + i, 18, 1.4 - i * 0.35, 2, '#d8d0c0')
  k.dome(0, wall + 1, -d * 0.18, 9, 8, COPPER, 22, 'plain', 0.8)
  k.cylinder(0, wall + 8.8, -d * 0.18, 0.7, 2.6, trim, 8)
}

/** A church with a stepped gable, and a bell tower on one side. */
const chapel: Shape = (k, [wall = '#e8dfb8', roof = '#b4694a', spire = '']) => {
  const { w, d, h } = k.s
  const high = h * 0.52
  k.box(0, 0, 0, w, high, d, wall)
  k.part(0, 0, 0, Math.PI / 2).roof(0, high, 0, d + 0.6, h * 0.22, w + 0.8, roof)
  const f = d / 2
  k.prism([[-w / 2, f - 0.2], [w / 2, f - 0.2], [w / 2, f + 0.5], [-w / 2, f + 0.5]], 0, high + 0.6, wall)
  k.box(0, high, f, w * 0.62, h * 0.16, 0.8, wall)
  k.box(0, high + h * 0.16, f, w * 0.3, h * 0.12, 0.8, wall)
  k.beam([0, high + h * 0.28, f], [0, high + h * 0.28 + 2, f], 0.2, '#6a5a40')
  k.beam([-0.6, high + h * 0.28 + 1.3, f], [0.6, high + h * 0.28 + 1.3, f], 0.2, '#6a5a40')
  k.opening(0, 0.2, f + 0.6, w * 0.24, high * 0.62, '#7a5236')
  for (const s of [-1, 1]) k.opening(s * w * 0.32, 0.2, f + 0.6, w * 0.13, high * 0.4, '#7a5236')
  const [tx, side] = [w / 2 - 1.8, 3.8]
  k.box(tx, 0, f - 4, side, h * 0.86, side, wall)
  k.opening(tx, h * 0.68, f - 4 + side / 2 + 0.05, 1.5, h * 0.13, '#3c4048')
  if (spire) k.round(tx, h * 0.86, f - 4, [[side * 0.72, 0], [0.08, h * 0.75]], spire, 4)
  else k.dome(tx, h * 0.86, f - 4, side * 0.55, h * 0.14, roof, 10)
}

/** White decks one above another with round ends, like a ship: railings, sun sails over the top deck, and masts. */
const decks: Shape = (k, [slab = '#f5f5f2', glass = '#5f7382', wood = '#8b6a48']) => {
  const { w, d, h } = k.s
  const floors = Math.max(2, Math.round(h / 3.8))
  for (let i = 0; i < floors; i++) {
    const [f, y] = [1 - (i / floors) * 0.28, (i * h) / floors]
    k.prism(pill(-(1 - f) * w * 0.3, 0, w * f - 5, d * f - 4), y, h / floors - 0.5, glass, 'office')
    k.prism(pill(-(1 - f) * w * 0.3, 0, w * f, d * f), y + h / floors - 0.5, 0.5, slab, 'plain', wood)
    k.prism(pill(-(1 - f) * w * 0.3, 0, w * f - 0.6, d * f - 0.6), y + h / floors, 1, '#c9d6db', 'plain', 'none')
  }
  // The top deck, from its middle: a cabin, and a row of slightly tilted sails on posts.
  const [mid, long, deep] = [-0.084 * w, 0.72 * w - d * 0.5, d * 0.72 - 4]
  k.box(mid - long * 0.3, h, 0, long * 0.28, 2.8, deep * 0.5, glass, 'office', slab)
  const bays = Math.max(3, Math.round(long / 9))
  for (let i = 0; i < bays; i++) {
    const [a, b] = [mid + (i / bays - 0.5) * long + 0.3, mid + ((i + 1) / bays - 0.5) * long - 0.3]
    const [low, high] = [h + 3.7, h + 4.7]
    const z = deep / 2
    k.quad([a, low, z], [b, high, z], [b, high, -z], [a, low, -z], i % 3 === 1 ? '#7f93a3' : '#eef0ee')
    k.quad([a, low - 0.15, -z], [b, high - 0.15, -z], [b, high - 0.15, z], [a, low - 0.15, z], slab)
    for (const s of [-1, 1]) k.beam([a, h, s * (z - 0.4)], [a, low, s * (z - 0.4)], 0.16, slab)
  }
  for (const x of [-0.3, 0.12]) {
    k.beam([x * w, h, 0], [(x - 0.03) * w, h + 15, 0], 0.32, slab)
    for (const s of [-0.12, 0.1]) k.beam([(x - 0.028) * w, h + 14, 0], [(x + s) * w, h + 4.4, 0], 0.07, slab)
  }
}

/** A long modern hotel of flat balcony bands. */
const bands: Shape = (k, [slab = '#e9e7e2', glass = '#6d7d8b']) => {
  const { w, d, h } = k.s
  const floors = Math.max(2, Math.round(h / 3.4))
  k.box(0, 0, 0, w - 2.4, h, d - 2.4, glass, 'balcony')
  for (let i = 1; i <= floors; i++) k.box(0, (i * h) / floors - 0.4, 0, w, 0.9, d, slab)
}

/** A plain slab or shaft with windows. `paint` gives its walls and its crown. */
const tower: Shape = (k, [wall = '#cfd3d4', crown = '#e4e6e6', layer = 'glass']) => {
  const { w, d, h } = k.s
  k.box(0, 0, 0, w, h, d, wall, layer as 'glass')
  k.box(0, h, 0, w * 0.7, h * 0.03 + 2, d * 0.7, crown)
}

/** The same with curved faces. */
const curved: Shape = (k, [wall = '#a5744c', line = '#f1ece2']) => {
  const { w, d, h } = k.s
  const arc = (bulge: number, z: number) => Array.from({ length: 13 }, (_, i): [number, number] => [(i / 12 - 0.5) * w, z + bulge * Math.cos((i / 12 - 0.5) * Math.PI)])
  const foot = [...arc(d * 0.7, -d * 0.1), ...arc(d * 0.5, -d * 0.55).reverse()]
  k.prism(foot, 0, h, wall, 'glass', '#777')
  for (let y = 12; y < h; y += h / 14) k.prism(foot.map(([x, z]) => [x * 1.004, z * 1.012]), y, 0.7, line, 'plain', 'none')
  k.prism(foot, h, 4, line)
}

/** A big wheel on two pairs of legs, with cabins round its rim. */
const wheel: Shape = (k, [rim = '#f2f3f2', legs = rim, cabin = '#cfe4ee', glow = '']) => {
  const { h, d } = k.s
  const r = h * 0.47
  const hub = h - r
  const n = 28
  const p = (i: number, f: number, z: number): P3 => [Math.cos((i / n) * Math.PI * 2) * r * f, hub + Math.sin((i / n) * Math.PI * 2) * r * f, z]
  const t = Math.max(0.18, r * 0.012)
  for (let i = 0; i < n; i++) {
    for (const z of [-r * 0.02, r * 0.02]) k.beam(p(i, 0.96, z), p(i + 1, 0.96, z), t, rim, k.night && glow ? 'plain' : 'plain')
    if (k.night) k.beam(p(i, 0.975, 0), p(i + 1, 0.975, 0), t * 0.8, glow || '#9fb8ff', 'light')
    if (i % 2 === 0) k.beam([0, hub, 0], p(i, 0.96, 0), t * 0.4, rim)
    const [x, y] = p(i, 1.02, 0)
    k.box(x, y - r * 0.03, 0, r * 0.055, r * 0.05, r * 0.075, cabin, 'plain')
  }
  k.beam([0, hub, -r * 0.13], [0, hub, r * 0.13], r * 0.05, legs)
  for (const s of [-1, 1]) for (const q of [-1, 1]) k.beam([s * r * 0.36, -2, q * Math.max(d * 0.3, r * 0.2)], [0, hub, q * r * 0.1], r * 0.035, legs)
  k.box(0, 0, 0, r * 0.7, Math.min(9, r * 0.12), Math.max(6, d * 0.7), '#c9cdce', 'suite')
}

/** Rings of balconies on a round core, wider towards the top. */
const discs: Shape = (k, [slab = '#e8dfcc', glass = '#5a6a75', roof = slab]) => {
  const { w, h } = k.s
  const r = w / 2
  const floors = Math.max(4, Math.round(h / 5.5))
  for (let i = 0; i < floors; i++) {
    const f = 0.72 + 0.28 * (i / floors)
    const y = (i * h) / floors
    k.cylinder(0, y, 0, r * f * 0.82, h / floors, glass, 24, 'glass')
    k.round(0, y + h / floors - 0.7, 0, [[r * f, 0], [r * f, 0.7]], slab, 24)
  }
  k.round(0, h, 0, [[r * 1.02, 0], [r * 0.5, 2.4], [0.3, 3.6]], roof, 24)
  k.cylinder(0, h + 3, 0, 0.25, h * 0.14, slab, 5)
}

/** A control tower: a slim shaft with a wide glass cab on top. */
const mushroom: Shape = (k, [shaft = '#eceeed', cab = '#40505c']) => {
  const { w, h } = k.s
  k.cylinder(0, 0, 0, w * 0.2, h * 0.8, shaft, 16, 'plain', w * 0.15)
  k.round(0, h * 0.78, 0, [[w * 0.15, 0], [w * 0.42, h * 0.05]], shaft, 20)
  k.round(0, h * 0.83, 0, [[w * 0.42, 0], [w * 0.5, h * 0.1]], cab, 20, 'glass')
  k.round(0, h * 0.93, 0, [[w * 0.56, 0], [w * 0.56, 0.8], [w * 0.2, h * 0.05]], shaft, 20)
}

/** A square tower of glass floors between bands of colour. */
const banded: Shape = (k, [wall = '#f1f1ef', band = '#c8202a', glass = '#46535f']) => {
  const { w, d, h } = k.s
  const floors = Math.max(4, Math.round(h / 3.8))
  for (let i = 0; i < floors; i++) {
    const [y, f] = [(i * h) / floors, h / floors]
    const open = i >= floors - 3
    k.box(0, y, 0, open ? w * 0.94 : w * 0.9, f, open ? d * 0.94 : d * 0.9, open ? glass : wall, open ? 'glass' : 'office')
    k.box(0, y + f - 0.9, 0, w, 0.9, d, i % 2 ? wall : band)
  }
  k.box(0, h, 0, w * 1.14, 0.7, d * 1.14, wall)
  k.cylinder(0, h, 0, 0.16, 8, '#8a8f93', 5)
}

const mast: Shape = (k, [a = '#c5292f', b = '#efefec']) => {
  k.lattice(0, 0, 0, k.s.w, k.s.w * 0.25, k.s.h, a, undefined, b)
}

/** Austin's tower: a white frame under a sheet of red pipes that sweeps down behind it. */
const pipes: Shape = (k) => {
  const { h } = k.s
  const [red, white] = ['#c4212b', '#f0f1f0']
  k.lattice(0, 0, 0, 6, 4.6, h * 0.94, white, 12)
  k.box(0, h * 0.94, 3, 11, 0.7, 14, white)
  k.box(0, h * 0.94 + 0.7, 3, 10.4, 1.1, 13.4, '#b9d3dc')
  for (let i = 0; i < 18; i++) {
    const x = (i / 17 - 0.5) * 15
    const fan = 1 + 1.4 * (i / 17)
    const pts = Array.from({ length: 13 }, (_, j): P3 => {
      const f = j / 12
      return [x * (0.55 + f * fan), 1.5 + (h - 2) * (1 - f) ** 2.1 + 8 * f * (1 - f) * 2, -3 - f * 46]
    })
    k.path(pts, 0.42, red)
    k.beam([x * 0.55, h - 0.5, -3], [x * 0.55, h + 1.5, 7], 0.42, red)
  }
}

/**
 * Three towers shaped like flames, in a ring: each stands almost upright on the side away from the
 * others, and its other side swells out, then bends right over to meet it at a blunt tip.
 */
const flames: Shape = (k, [glass = '#4f7cab', pale = '#a9c4dd', edge = '#e8eef2']) => {
  const { h, fx, fz } = k.s
  // Metres east and south of the middle of the three, by their outlines on the map, and the share of the full height.
  const spots = [[16, -82, 0.89], [35, 85, 1], [-50, -4, 0.91]]
  const [floors, sides] = [28, 14]
  const [low, high, rim] = [glass, pale, edge].map((c) => new THREE.Color(c))
  for (const [x, z, f] of spots) {
    const far = Math.hypot(x, z)
    const turn = Math.atan2(-x / far, z / far) - Math.atan2(fz, fx)
    const t = k.part(x * fz - z * fx, 0, x * fx + z * fz, turn)
    const ring = (g: number): [number, number][] => {
      const bent = 29 + 8 * Math.sin(Math.min(1, g * 1.25) * Math.PI) - 47 * g ** 3.1
      const upright = -27 - 4.5 * Math.sin(g * Math.PI * 0.9) - 1.5 * g
      const deep = 21 * (1 + 0.1 * Math.sin(g * Math.PI)) * (1 - g ** 3.4) ** 0.75 + 1
      // Round where it stands upright, and sharp along the edge that bends.
      return Array.from({ length: sides }, (_, i) => {
        const a = (i / sides) * Math.PI * 2
        const c = Math.cos(a)
        return [(bent + upright) / 2 + (c * (bent - upright)) / 2, Math.sin(a) * deep * (c > 0 ? 1 - c * 0.3 : 1)]
      })
    }
    for (let i = 0; i < floors; i++) {
      const [a, b] = [i / floors, (i + 1) / floors]
      const [p, q] = [ring(a), ring(b)]
      for (let j = 0; j < sides; j++) {
        const m = (j + 1) % sides
        const side = (j + 0.5) / sides
        // The sky shows in the glass by day, more of it higher up, so it is as bright on the side away from the sun. The edge that bends is clad in white metal.
        const color = low.clone().lerp(high, THREE.MathUtils.smoothstep(a, 0.3, 0.95) * 0.75 + 0.2 * Math.sin(side * Math.PI * 4) ** 2)
        if (j === 0 || j === sides - 1) color.lerp(rim, 0.85)
        else color.multiplyScalar(i % 2 ? 1 : 0.9)
        t.quad([p[j][0], a * h * f, p[j][1]], [p[m][0], a * h * f, p[m][1]], [q[m][0], b * h * f, q[m][1]], [q[j][0], b * h * f, q[j][1]], `#${color.getHexString()}`, k.night ? 'plain' : 'light')
      }
      if (k.night && i % 3 === 0) for (let j = 0; j < sides; j += 2) {
        const top = Math.min(1, b + 2 / floors)
        const [p0, p1] = [p[j], ring(top)[j]]
        t.beam([p0[0] * 1.02, a * h * f, p0[1] * 1.02], [p1[0] * 1.02, top * h * f, p1[1] * 1.02], 0.9, ['#ff7a1e', '#ffb03a', '#ff4a1a'][(j >> 1) % 3], 'light')
      }
    }
  }
}

const maiden: Shape = (k, [stone = '#c4a878']) => {
  const { h } = k.s
  k.cylinder(0, 0, 0, 8.2, h, stone, 26, 'stone')
  for (let y = 1; y < h; y += 1.5) k.round(0, y, 0, [[8.45, 0], [8.45, 0.6]], stone, 26)
  k.box(12, 0, 0, 11, h, 5, stone)
}

/** Stone arcades with small domed towers at the corners. */
const arcades: Shape = (k, [stone = '#d9c69c', dome = '#8f7c5c']) => {
  const { w, d, h } = k.s
  k.box(0, 0, 0, w, h * 0.8, d, stone, 'stone')
  k.box(0, h * 0.8, 0, w + 1.2, 0.8, d + 1.2, stone)
  for (const x of spread(Math.max(5, Math.round(w / 5)), w - 4)) {
    k.opening(x, 0.3, d / 2 + 0.1, 3.2, h * 0.34)
    k.opening(x, h * 0.42, d / 2 + 0.1, 2.2, h * 0.28)
  }
  for (const s of [-1, 1]) {
    k.cylinder(s * (w / 2 - 2.5), 0, d / 2 - 2.5, 3.3, h * 0.9, stone, 14)
    k.dome(s * (w / 2 - 2.5), h * 0.9, d / 2 - 2.5, 3.4, h * 0.2, dome, 14)
  }
}

/** The old city's double gate: two pointed archways between battlements. */
const gate: Shape = (k, [stone = '#c9ae80']) => {
  const { w, d, h } = k.s
  k.box(0, 0, 0, w, h * 0.86, d, stone, 'stone')
  for (const x of spread(Math.round(w / 1.6), w)) k.box(x, h * 0.86, 0, 0.9, h * 0.14, d, stone)
  for (const s of [-1, 1]) k.opening(s * w * 0.22, 0, d / 2 + 0.06, 4.6, h * 0.6, '#3a3226')
}

/** A temple front: a row of giant columns, a pediment, and a dome if `paint` gives it a colour. */
const columns: Shape = (k, [stone = '#d5d0c4', dome = '']) => {
  const { w, d, h } = k.s
  const wall = dome ? h * 0.62 : h * 0.84
  k.box(0, 0, 0, w, wall, d - 4, stone, 'stone')
  k.box(0, wall, 0, w + 1.4, 2, d - 2, stone)
  for (const x of spread(Math.max(6, Math.round(w / 6)), w - 4)) k.cylinder(x, 0, d / 2 - 0.8, 1.05, wall, stone, 10, 'plain', 0.88)
  k.prism([[-w * 0.16, d / 2 - 3], [w * 0.16, d / 2 - 3], [w * 0.16, d / 2 + 0.4], [-w * 0.16, d / 2 + 0.4]], wall + 2, h * 0.14, stone, 'plain', stone, [[-0.3, d / 2 - 3], [0.3, d / 2 - 3], [0.3, d / 2 + 0.4], [-0.3, d / 2 + 0.4]])
  if (!dome) return
  k.cylinder(0, wall + 2, 0, Math.min(w * 0.09, 9), h * 0.16, stone, 20, 'stone')
  k.dome(0, wall + 2 + h * 0.16, 0, Math.min(w * 0.09, 9), h * 0.18, dome, 20)
}

/** A square clock or bell tower with a pointed cap. */
const campanile: Shape = (k, [brick = '#a85c42', white = '#eee7d8', cap = '#5f8f7c']) => {
  const { h } = k.s
  const w = Math.min(k.s.w, 12)
  k.box(0, 0, 0, w, h * 0.68, w, brick)
  for (const s of [-0.3, 0, 0.3]) k.box(s * w, 0, w / 2 + 0.1, w * 0.06, h * 0.66, 0.3, '#8d4a35')
  k.box(0, h * 0.68, 0, w * 1.12, h * 0.13, w * 1.12, white)
  for (const x of spread(4, w)) k.opening(x, h * 0.69, w * 0.565, w * 0.17, h * 0.1)
  k.box(0, h * 0.81, 0, w * 0.96, h * 0.05, w * 0.96, brick)
  k.round(0, h * 0.86, 0, [[w * 0.68, 0], [0.1, h * 0.14]], cap, 4)
}

/** The half size Eiffel Tower on the Strip: four legs on stone feet that lean together, arches between them, and three decks. */
const eiffel: Shape = (k, [iron = '#c98f35', stone = '#cfc3a8', glow = '#ffb545']) => {
  const { h } = k.s
  const wide = Math.min(k.s.w, k.s.d, 63)
  // Half the width at a height, and how thick a leg is there, from the real tower's drawings.
  const bends: [number, number, number][] = [[0, 0.5, 0.2], [0.09, 0.37, 0.165], [0.18, 0.28, 0.13], [0.265, 0.21, 0.108], [0.36, 0.15, 0.1], [0.45, 0.11, 0.11], [0.56, 0.077, 0.077], [0.7, 0.05, 0.05], [0.85, 0.032, 0.032], [0.9, 0.028, 0.028]]
  const corner = (i: number, sx: number, sz: number, a: number, c: number): P3 => {
    const [f, half, leg] = bends[i]
    const t = Math.min(leg, half)
    return [sx * wide * (half - a * t), 3 + f * (h - 3), sz * wide * (half - c * t)]
  }
  const sides = [[0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 0, 0]]
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const [, half, leg] = bends[0]
    const foot = wide * (half - leg / 2)
    k.box(sx * foot, 0, sz * foot, wide * leg + 2.4, 3, wide * leg + 2.4, stone, 'stone')
    for (let i = 0; i + 1 < bends.length; i++) {
      for (const [a, c, d, e] of sides) {
        const [p, q, r, s] = [corner(i, sx, sz, a, c), corner(i, sx, sz, d, e), corner(i + 1, sx, sz, d, e), corner(i + 1, sx, sz, a, c)]
        const [w0, w1] = [Math.hypot(p[0] - q[0], p[2] - q[2]) / 4, Math.hypot(r[0] - s[0], r[2] - s[2]) / 4]
        k.quad(p, q, r, s, iron, 'truss', [0, 0, w0, 0, w1, (s[1] - p[1]) / 4, 0, (s[1] - p[1]) / 4])
        k.beam(p, s, 0.55 - i * 0.03, iron)
      }
      // Lamps up the outer edge after dark.
      if (k.night) k.beam(corner(i, sx, sz, -0.01, -0.01), corner(i + 1, sx, sz, -0.01, -0.01), 0.45, glow, 'light')
    }
  }
  // Great arches that spring from leg to leg under the first deck.
  const span = wide * 0.62
  for (const turn of [0, 1, 2, 3]) {
    const face = k.part(0, 0, 0, (turn * Math.PI) / 2)
    const rib = (f: number) => Array.from({ length: 15 }, (_, i): P3 => {
      const a = (i / 14) * Math.PI
      const y = 3 + h * (0.045 + 0.105 * f * Math.sin(a))
      return [-Math.cos(a) * (span / 2) * f, y, wide * (0.5 - 1.25 * ((y - 3) / h))]
    })
    const [low, high] = [rib(0.92), rib(1)]
    face.path(low, 0.4, iron)
    face.path(high, 0.5, k.night ? glow : iron, k.night ? 'light' : 'plain')
    low.forEach((p, i) => face.beam(p, high[(i + 1) % 15], i < 14 ? 0.22 : 0.01, iron))
  }
  const deck = (f: number, half: number, high: number) => {
    const [y, w] = [3 + f * (h - 3), wide * half * 2]
    k.box(0, y, 0, w + 2, 1, w + 2, iron)
    k.box(0, y + 1, 0, w - 1, high, w - 1, '#5b5140', 'suite')
    k.box(0, y + 1 + high, 0, w + 1, 0.6, w + 1, iron)
    if (k.night) for (const s of [-1, 1]) {
      k.box(0, y + 0.3, s * (w / 2 + 1.05), w + 2, 0.5, 0.15, glow, 'light')
      k.box(s * (w / 2 + 1.05), y + 0.3, 0, 0.15, 0.5, w + 2, glow, 'light')
    }
  }
  deck(0.175, 0.29, 3)
  deck(0.352, 0.158, 2.6)
  deck(0.9, 0.05, 3)
  k.dome(0, 3 + 0.9 * (h - 3) + 4.6, 0, wide * 0.034, 3.4, iron, 10)
  k.beam([0, h * 0.94, 0], [0, h * 1.02, 0], 0.4, k.night ? glow : iron, k.night ? 'light' : 'plain')
}

/** The Marina Bay hotel: three leaning towers under one long deck. */
const skypark: Shape = (k, [wall = '#c9d6dc', deck = '#eef0ee']) => {
  const { w, d, h } = k.s
  for (const x of [-0.31, 0, 0.31]) {
    const t = w * 0.19
    k.prism(rect(x * w, 0, t, d), 0, h * 0.9, wall, 'glass', '#999', rect(x * w, -d * 0.1, t * 0.9, d * 0.42))
  }
  const hull = (f: number) => pill(w * 0.03, -d * 0.1, w * 1.08 * f, Math.max(24, d * 0.48) * f, 6)
  k.prism(hull(0.86), h * 0.9, h * 0.035, deck, 'plain', 'none', hull(1))
  k.prism(hull(1), h * 0.935, h * 0.03, deck, 'plain', '#4f7a4a')
  k.box(-w * 0.1, h * 0.965, -d * 0.1, w * 0.6, 0.8, 7, '#3fa7c8')
}

/** Two halves of a spiky fruit. */
const durian: Shape = (k, [shell = '#b8b5a2', glass = '#4d5d63']) => {
  const { w, d, h } = k.s
  const n = 30
  const squash = Math.min(d / w, 1)
  k.dome(0, 0, 0, w / 2, h * 0.94, glass, n, 'plain', squash)
  const p = (a: number, b: number, f: number): P3 => {
    const [t, u] = [(a / n) * Math.PI * 2, (b / 12) * (Math.PI / 2)]
    return [Math.cos(t) * Math.cos(u) * (w / 2) * f, Math.sin(u) * h * 0.94 * f, Math.sin(t) * Math.cos(u) * (w / 2) * squash * f]
  }
  for (let b = 0; b < 11; b++) for (let a = 0; a < n; a++) {
    const s = (b % 2) / 2
    k.triangle(p(a + s, b, 1.01), p(a + 1 + s, b, 1.01), p(a + 0.5 + s, b + 0.5, 1.1), shell)
    k.triangle(p(a + s, b, 1.01), p(a + 0.5 + s, b + 0.5, 1.1), p(a + 0.5 + s, b + 1, 1.01), shell)
  }
}

/** White petals opening round a middle. */
const lotus: Shape = (k, [white = '#f0f0ee']) => {
  const { h } = k.s
  const r = Math.max(k.s.w, 60) / 2
  for (let i = 0; i < 10; i++) {
    const [a, tall] = [(i / 10) * Math.PI * 2, h * (0.55 + 0.45 * (0.5 + 0.5 * Math.cos((i / 10) * Math.PI * 2)))]
    const out = (f: number, side: number): P3 => {
      const [away, wide] = [r * (0.18 + 0.82 * f ** 0.8), r * 0.2 * Math.sin(Math.min(1, 0.25 + f) * Math.PI * 0.62)]
      return [Math.cos(a) * away - Math.sin(a) * side * wide, 3 + tall * f ** 1.6, Math.sin(a) * away + Math.cos(a) * side * wide]
    }
    for (let j = 0; j < 6; j++) {
      const [f, g] = [j / 6, (j + 1) / 6]
      k.quad(out(f, -1), out(f, 1), out(g, 1), out(g, -1), white)
      const lift = (p: P3): P3 => [p[0] * 0.93, p[1] + 3.4, p[2] * 0.93]
      k.quad(lift(out(f, -1)), lift(out(f, 1)), lift(out(g, 1)), lift(out(g, -1)), '#d9dcdb')
      for (const s of [-1, 1]) k.quad(out(f, s), out(g, s), lift(out(g, s)), lift(out(f, s)), white)
    }
    k.quad(out(1, -1), out(1, 1), [out(1, 1)[0] * 0.93, out(1, 1)[1] + 3.4, out(1, 1)[2] * 0.93], [out(1, -1)[0] * 0.93, out(1, -1)[1] + 3.4, out(1, -1)[2] * 0.93], '#6d8794')
  }
  k.cylinder(0, 0, 0, r * 0.3, 8, '#7b8c94', 20, 'glass')
}

const merlion: Shape = (k, [white = '#eeeeea']) => {
  const h = Math.max(k.s.h, 8.6)
  k.round(0, 0, 0, [[h * 0.4, -3], [h * 0.4, 0.8], [h * 0.3, 1.2]], '#7d8f93', 14)
  k.round(0, 1, 0, [[h * 0.2, 0], [h * 0.27, h * 0.2], [h * 0.17, h * 0.5], [h * 0.2, h * 0.62]], white, 14)
  k.round(0, h * 0.68, 0.2, [[h * 0.16, 0], [h * 0.26, h * 0.1], [h * 0.24, h * 0.22], [h * 0.1, h * 0.31]], white, 12)
  k.box(0, h * 0.74, h * 0.24, h * 0.16, h * 0.12, h * 0.14, white)
  const jet = Array.from({ length: 9 }, (_, i): P3 => [0, h * 0.78 - (i / 8) ** 2 * h * 0.8, h * 0.3 + (i / 8) * h * 1.3])
  k.path(jet, 0.45, '#dff0f5')
}

/** Seats all round a pitch, with a roof if `paint` names one. `far` sides stay open in a horseshoe. */
const bowl = (open: boolean): Shape => (k, [seats = '#c9ced0', wall = '#e7e7e2', roof = '', floor = '#3f7a3a', masts = '']) => {
  const { w, d, h } = k.s
  const n = 36
  const [high, deep] = [roof ? h * 0.62 : h, Math.min(w, d) * 0.24]
  const [out, inn] = [oval(0, 0, w, d, n, 0.62), oval(0, 0, w - deep * 2, d - deep * 2, n, 0.7)]
  k.prism(oval(0, 0, w - deep * 2, d - deep * 2, n, 0.7), 0.15, 0.1, floor)
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    if (open && Math.abs(i - n / 4) < 4) continue
    const [a, b, c, e] = [out[i], out[j], inn[j], inn[i]]
    k.quad([a[0], -4, a[1]], [b[0], -4, b[1]], [b[0], high, b[1]], [a[0], high, a[1]], wall, 'suite', [i, 0, i + 1, 0, i + 1, high / 7, i, high / 7])
    // Two tiers, so that the slope reads as rows of seats.
    const mid = (p: number[], q: number[], f: number): [number, number] => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]
    const [m0, m1] = [mid(a, e, 0.52), mid(b, c, 0.52)]
    k.quad([a[0], high, a[1]], [b[0], high, b[1]], [m1[0], high * 0.5, m1[1]], [m0[0], high * 0.5, m0[1]], seats)
    k.quad([m0[0], high * 0.5, m0[1]], [m1[0], high * 0.5, m1[1]], [m1[0], high * 0.38, m1[1]], [m0[0], high * 0.38, m0[1]], wall)
    k.quad([m0[0], high * 0.38, m0[1]], [m1[0], high * 0.38, m1[1]], [c[0], 1.4, c[1]], [e[0], 1.4, e[1]], seats)
    if (roof) {
      const [r0, r1] = [mid(a, e, 0.86), mid(b, c, 0.86)]
      const lip = (p: number[]): [number, number] => [p[0] * 1.03, p[1] * 1.03]
      const [l0, l1] = [lip(a), lip(b)]
      k.quad([l0[0], h * 0.86, l0[1]], [l1[0], h * 0.86, l1[1]], [r1[0], h * 0.78, r1[1]], [r0[0], h * 0.78, r0[1]], roof)
      if (i % 3 === 0) k.beam([a[0], high, a[1]], [l0[0], h * 0.86, l0[1]], 0.9, wall)
    }
  }
  if (!masts) return
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const foot: P3 = [sx * w * 0.44, 0, sz * d * 0.44]
    const tip: P3 = [sx * w * 0.47, h * 1.3, sz * d * 0.47]
    k.beam(foot, tip, 2.4, masts)
    for (const f of [0.2, 0.5, 0.8]) {
      k.beam(tip, [sx * w * 0.3 * f, h * 0.8, sz * d * 0.34], 0.4, masts)
      k.beam(tip, [sx * w * 0.34, h * 0.8, sz * d * 0.3 * f], 0.4, masts)
    }
  }
}

/** A low round roof of diamond facets over a ring of windows. */
const facets: Shape = (k, [metal = '#8a5f45', wall = '#b9a48c']) => {
  const { w, h } = k.s
  const [r, n] = [w / 2, 36]
  k.cylinder(0, 0, 0, r * 0.97, h * 0.25, wall, n, 'office')
  const p = (a: number, b: number, f: number): P3 => {
    const [t, u] = [(a / n) * Math.PI * 2, (b / 9) * (Math.PI / 2)]
    return [Math.cos(t) * Math.cos(u) * r * f, h * 0.25 + Math.sin(u) * h * 0.75 * f, Math.sin(t) * Math.cos(u) * r * f]
  }
  for (let b = 0; b < 9; b++) for (let a = 0; a < n; a++) {
    const tip = p(a + 0.5, b + 0.5, 1.03)
    const c = [p(a, b, 1), p(a + 1, b, 1), p(a + 1, b + 1, 1), p(a, b + 1, 1)]
    c.forEach((q, i) => k.triangle(q, c[(i + 1) % 4], tip, metal))
  }
}

/** A see-through ball of steel rods. */
const geodesic: Shape = (k, [steel = '#c3c9cc']) => {
  const { h } = k.s
  const r = h * 0.6
  const [n, rows] = [24, 11]
  const p = (a: number, b: number): P3 => {
    const u = -0.72 + (b / rows) * (Math.PI / 2 + 0.72)
    const t = ((a + (b % 2) / 2) / n) * Math.PI * 2
    return [Math.cos(t) * Math.cos(u) * r, h - r + Math.sin(u) * r, Math.sin(t) * Math.cos(u) * r]
  }
  for (let b = 0; b < rows; b++) for (let a = 0; a < n; a++) {
    k.beam(p(a, b), p(a + 1, b), 0.34, steel)
    k.beam(p(a, b), p(b % 2 ? a : a - 1, b + 1), 0.3, steel)
    k.beam(p(a, b), p(b % 2 ? a + 1 : a, b + 1), 0.3, steel)
  }
  for (const [y, w] of [[8, 34], [18, 26], [28, 18]]) k.box(0, y, 0, w, 1, w * 0.8, '#ecebe6')
  k.box(0, 0, 0, 14, 29, 12, '#b9c4c9', 'glass')
}

/** Concrete boxes piled up at random. */
const habitat: Shape = (k, [concrete = '#c9bfa9']) => {
  const { w, d, h } = k.s
  for (let i = 0; i < 90; i++) {
    const r = (s: number) => { const v = Math.sin(i * s) * 43758.5; return v - Math.floor(v) }
    const x = (r(12.9) - 0.5) * w * 0.9
    const tall = h * (0.45 + 0.55 * Math.abs(Math.sin((x / w) * 9)))
    const f = r(78.2)
    k.box(x, Math.floor((f * tall) / 3.6) * 3.6 + 0.01, (r(37.7) - 0.5) * d * (1.1 - f * 0.7), 11.5, 3.4, 5.5, concrete, 'house')
  }
}

/** A steel cantilever bridge along x, with two humps. */
const cantilever: Shape = (k, [steel = '#5f7f72', stone = '#a59c8c']) => {
  const { w, h } = k.s
  const deck = h * 0.46
  const top = (x: number) => deck + 9 + (h - deck - 9) * Math.max(0, 1 - Math.abs(Math.abs(x) - w * 0.17) / (w * 0.13)) ** 1.3
  const n = 44
  k.box(0, deck, 0, w, 2, 20, '#6f7476')
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n - 0.5) * w, ((i + 1) / n - 0.5) * w]
    for (const z of [-9, 9]) {
      k.beam([a, top(a), z], [b, top(b), z], 1.1, steel)
      k.beam([a, deck, z], [a, top(a), z], 0.7, steel)
      k.beam([a, i % 2 ? deck : top(a), z], [b, i % 2 ? top(b) : deck, z], 0.7, steel)
    }
  }
  for (const f of [-0.45, -0.32, -0.17, 0.17, 0.32, 0.45]) k.prism(rect(f * w, 0, 12, 24), 0, deck, stone, 'stone', stone, rect(f * w, 0, 7, 20))
}

/** Curved floors stepped back, with thin fins: the old French pavilion. */
const drum: Shape = (k, [white = '#e6e6e2', glass = '#8f9ea6', gold = '#c9a24a']) => {
  const { h } = k.s
  const w = Math.max(k.s.w, 80)
  const floors = 7
  for (let i = 0; i < floors; i++) {
    const [r, y] = [(w / 2) * (1 - 0.07 * i), (i * h) / floors]
    k.round(0, y, 0, [[r * 0.94, 0], [r * 0.94, h / floors]], glass, 30, 'glass', 0.75)
    k.round(0, y + h / floors - 1.2, 0, [[r, 0], [r, 1.2]], i % 3 === 2 ? gold : white, 30, 'plain', 0.75)
    for (let a = 0; a < 60; a++) {
      const t = (a / 60) * Math.PI * 2
      k.beam([Math.cos(t) * r, y, Math.sin(t) * r * 0.75], [Math.cos(t) * r * 0.98, y + h / floors, Math.sin(t) * r * 0.735], 0.35, white)
    }
  }
}

/** A huge low roof with three long arms. */
const redroof: Shape = (k, [red = '#c0161f']) => {
  const r = Math.max(k.s.w, 330) / 2
  const h = Math.max(k.s.h, 38)
  const n = 60
  const reach = (a: number) => r * (0.52 + 0.48 * Math.max(0, Math.cos(a * 1.5)) ** 2)
  for (const [f, g] of [[0.12, 0.4], [0.4, 0.7], [0.7, 0.9], [0.9, 1]]) for (let i = 0; i < n; i++) {
    const p = (q: number, v: number): P3 => {
      const a = (q / n) * Math.PI * 2
      return [Math.cos(a) * reach(a) * v, h * Math.sqrt(Math.max(0, 1 - v ** 2.4)), Math.sin(a) * reach(a) * v]
    }
    k.quad(p(i, f), p(i + 1, f), p(i + 1, g), p(i, g), red)
  }
  k.round(0, h * 0.7, 0, [[r * 0.06, 0], [r * 0.13, h * 0.42]], '#d6e2e6', 24, 'glass')
}

/** A bull leaping through a ring. */
const bull: Shape = (k, [rust = '#8a4a2c', gold = '#c89a3a']) => {
  const h = k.s.h
  for (let i = 0; i < 24; i++) {
    const p = (q: number): P3 => {
      const a = -0.7 + (q / 24) * (Math.PI + 1.4)
      return [Math.cos(a) * h * 0.52, h * 0.5 + Math.sin(a) * h * 0.5, Math.sin(a) * h * 0.1]
    }
    k.beam(p(i), p(i + 1), h * 0.07, gold)
  }
  const b = k.part(0, h * 0.5, 0, Math.PI / 2)
  // Body, neck and head as fat bars, all in one plane, seen from the side.
  b.beam([0, -h * 0.05, -h * 0.3], [0, h * 0.02, h * 0.1], h * 0.2, rust)
  b.beam([0, 0, h * 0.02], [0, h * 0.12, h * 0.3], h * 0.27, rust)
  b.beam([0, h * 0.12, h * 0.3], [0, h * 0.02, h * 0.48], h * 0.14, rust)
  for (const s of [-1, 1]) {
    b.path([[s * h * 0.05, h * 0.12, h * 0.4], [s * h * 0.16, h * 0.2, h * 0.44], [s * h * 0.15, h * 0.28, h * 0.5]], h * 0.035, '#e8dcc0')
    b.path([[s * h * 0.09, -h * 0.02, h * 0.22], [s * h * 0.09, -h * 0.12, h * 0.42], [s * h * 0.09, -h * 0.26, h * 0.4]], h * 0.06, rust)
    b.path([[s * h * 0.08, -h * 0.08, -h * 0.28], [s * h * 0.08, -h * 0.22, -h * 0.4], [s * h * 0.08, -h * 0.36, -h * 0.5]], h * 0.065, rust)
  }
  b.path([[0, h * 0.02, -h * 0.38], [0, h * 0.16, -h * 0.48], [0, h * 0.24, -h * 0.4]], h * 0.03, rust)
  k.box(0, 0, 0, h * 1.1, 1, h * 0.45, '#9b9b96')
}
/** A pointed or stepped glass tower with something on top: '#gold' caps, or a needle. */
const spire: Shape = (k, [wall = '#9fb0b8', cap = '#d7dcdc', needle = '0.12']) => {
  const { w, d, h } = k.s
  const n = Number(needle)
  k.prism(rect(0, 0, w, d), 0, h * (0.9 - n) * 0.72, wall, 'glass', cap, rect(0, 0, w * 0.96, d * 0.96))
  k.prism(rect(0, 0, w * 0.86, d * 0.86), h * (0.9 - n) * 0.72, h * (0.9 - n) * 0.28, wall, 'glass', cap)
  k.prism(rect(0, 0, w * 0.7, d * 0.7), h * (0.9 - n), h * 0.1, cap, 'glass')
  if (n) k.round(0, h * (1 - n), 0, [[w * 0.08, 0], [0.3, h * n]], cap, 8)
}

/** The Shrine: a stepped stone pyramid behind two porches. */
const shrine: Shape = (k, [stone = '#b3ad9c']) => {
  const { w, d, h } = k.s
  k.box(0, 0, 0, w, h * 0.42, d, stone, 'plain')
  for (let i = 0; i < 8; i++) k.box(0, h * (0.42 + i * 0.07), 0, w * (0.86 - i * 0.09), h * 0.07, d * (0.86 - i * 0.09), stone)
  for (const x of spread(8, w * 0.7)) k.cylinder(x, 0, d / 2 + 4, 0.8, h * 0.32, stone, 10)
  k.box(0, h * 0.32, d / 2 + 3, w * 0.76, 1.6, 7, stone)
  k.prism(rect(0, d / 2 + 3, w * 0.76, 7), h * 0.32 + 1.6, h * 0.12, stone, 'plain', stone, rect(0, d / 2 + 3, 1, 7))
}

/** The very tall observation tower in Las Vegas: three legs, a pod and a needle. */
const needle: Shape = (k, [white = '#ded8ca', pod = '#8f5f3c']) => {
  const { h } = k.s
  k.round(0, 0, 0, [[13, -4], [6, h * 0.22], [4.6, h * 0.7]], white, 12)
  k.round(0, h * 0.7, 0, [[4.6, 0], [18, h * 0.045], [18, h * 0.085], [11, h * 0.12], [6, h * 0.16]], pod, 24, 'glass')
  k.round(0, h * 0.86, 0, [[1.6, 0], [0.3, h * 0.14]], white, 8)
  if (k.night) k.round(0, h * 0.745, 0, [[18.4, 0], [18.4, 2]], '#ff5a7a', 24, 'light')
}

const balloon: Shape = (k) => {
  const { h } = k.s
  const r = h * 0.24
  k.cylinder(0, 0, 0, 1.4, h * 0.44, '#c8a24a', 8)
  const side = [[0.24, -1.3], [0.5, -1], [0.86, -0.5], [1, 0], [0.92, 0.42], [0.7, 0.75], [0.36, 0.95], [0.02, 1]] as const
  k.round(0, h - r, 0, side.map(([a, b]) => [a * r, b * r] as const), '#2c4fa8', 24)
  for (const y of [-0.45, 0.35]) k.round(0, h - r + y * r, 0, [[r * 1.0, 0], [r * 1.0, r * 0.08]], k.night ? '#ffcf5a' : '#e3b64c', 24, k.night ? 'light' : 'plain')
  k.box(0, h * 0.42, 0, r * 0.4, r * 0.3, r * 0.4, '#7a4f2c')
}

/** A flat oval disc on one leaning mast. */
const cloud: Shape = (k, [metal = '#c9ccd0']) => {
  const { w, d, h } = k.s
  // A thick, round-edged disc on four legs.
  k.prism(oval(0, 0, w * 0.86, d * 0.82, 40), h - 8, 2.2, '#8f9398')
  k.prism(oval(0, 0, w, d, 40), h - 6, 4, metal)
  k.prism(oval(0, 0, w * 0.88, d * 0.84, 40), h - 2, 1.6, metal)
  for (const [x, z] of [[-0.24, -0.2], [0.24, -0.2], [-0.24, 0.2], [0.24, 0.2]]) k.beam([x * w * 1.15, 0, z * d * 1.15], [x * w, h - 7, z * d], 2.6, '#8f9398')
  k.box(0, 0, -d * 0.7, w * 1.1, h * 0.4, d * 0.6, '#b9bcc0', 'suite')
  k.box(0, 4, -d * 0.39, w * 0.7, h * 0.28, 0.6, '#ffffff', 'screen')
}

/** A triumphal gate with arches, columns and screens, as shop fronts in Las Vegas have. */
const forum: Shape = (k, [stone = '#e6d9bd']) => {
  const { w, h } = k.s
  k.box(0, 0, -4, w, h * 0.86, 8, stone, 'stone')
  k.box(0, h * 0.86, -3, w + 2, h * 0.14, 11, stone)
  for (const x of spread(Math.max(3, Math.round(w / 14)), w)) {
    k.opening(x, 0, 0.1, 7, h * 0.62, '#4a3f33')
    k.quad([x - 3, h * 0.2, 0.3], [x + 3, h * 0.2, 0.3], [x + 3, h * 0.48, 0.3], [x - 3, h * 0.48, 0.3], '#ffffff', 'screen')
  }
  for (const x of spread(Math.max(3, Math.round(w / 14)) + 1, w * 1.05)) k.cylinder(x, 0, 1.2, 1.1, h * 0.86, stone, 10)
}

/** Feathers of neon over a front door. */
const feathers: Shape = (k) => {
  const { w, h } = k.s
  k.box(0, 0, -3, w, h * 0.4, 6, '#8f3a5c', 'suite')
  for (let i = 0; i < 26; i++) {
    const a = 0.12 + (i / 25) * (Math.PI - 0.24)
    const long = h * (0.7 + 0.3 * Math.sin(a))
    const tip: P3 = [Math.cos(a) * long * 1.4, Math.sin(a) * long, 0.6 + (i % 2) * 0.5]
    k.beam([Math.cos(a) * 3, h * 0.06, 0.6], tip, 1.1, ['#ff4f9a', '#ff7a3c', '#ff2f7a'][i % 3], k.night ? 'light' : 'plain')
  }
}

/** Rows of water jets in arcs. */
const fountains: Shape = (k) => {
  const { w } = k.s
  const r = Math.min(Math.max(w, 80), 180) / 2
  for (let i = 0; i < 44; i++) {
    const a = (i / 43) * Math.PI * 1.5 - 0.4
    const h = 14 + 16 * Math.abs(Math.sin(i * 0.9))
    k.round(Math.cos(a) * r, 0.2, Math.sin(a) * r * 0.45, [[0.9, 0], [0.4, h * 0.7], [0.9, h * 0.94], [0.1, h]], k.night ? '#e6ecff' : '#eef6fa', 5, k.night ? 'light' : 'plain')
  }
}

/** Shards of glass and steel leaning over each other. */
const shards: Shape = (k, [metal = '#b9bfc4']) => {
  const { w, d, h } = k.s
  for (const [x, z, a, f, t] of [[-0.3, 0, 0.5, 1, 0.1], [0, 0.12, 0.6, 0.8, -0.14], [0.3, -0.06, 0.46, 0.94, 0.2]]) {
    k.prism(rect(x * w, z * d, w * a, d * 0.7), 0, h * f, metal, 'glass', '#d5d9dc', rect((x + t) * w, z * d, w * a * 0.4, d * 0.45))
  }
}

/** Wide halls with low white roofs. */
const halls: Shape = (k, [wall = '#dcdedd', roof = '#eceeed']) => {
  const { w, d, h } = k.s
  const n = Math.max(1, Math.round(w / 110))
  for (const x of spread(n, w)) {
    const s = w / n - 4
    k.box(x, 0, 0, s, h * 0.86, d, wall, 'shed')
    k.quad([x - s / 2, h * 0.86, d / 2], [x + s / 2, h * 0.86, d / 2], [x + s / 2, h, 0], [x - s / 2, h, 0], roof)
    k.quad([x - s / 2, h * 0.86, -d / 2], [x + s / 2, h * 0.86, -d / 2], [x + s / 2, h, 0], [x - s / 2, h, 0], roof)
  }
}

/** Curling slides on towers over blue pools. */
const slides: Shape = (k) => {
  const { w, d, h } = k.s
  k.prism(oval(0, d * 0.15, w * 0.6, d * 0.4), 0.2, 0.15, '#3fb6d8')
  ;['#e8c22a', '#d8372c', '#2f8fd0', '#3fa552'].forEach((c, i) => {
    const x = ((i + 0.5) / 4 - 0.5) * w * 0.7
    k.lattice(x, 0, -d * 0.2, 4, 4, h, '#c7ccce', 4)
    k.path(Array.from({ length: 26 }, (_, j): P3 => {
      const f = j / 25
      return [x + Math.sin(f * 12 + i) * 6, h * (1 - f) + 0.8, -d * 0.2 + f * d * 0.36 + Math.cos(f * 12 + i) * 6]
    }), 1.5, c)
  })
}

/** A bather's delight: lanes, a white deck, parasols, and a diving tower with a slide. */
const pool: Shape = (k) => {
  const { w, d } = k.s
  k.box(0, 0, 0, w + 14, 0.5, d + 12, '#f2f0ea')
  k.box(0, 0.5, 0, w, 0.06, d, '#35c4e0')
  for (const z of spread(8, d)) k.box(0, 0.57, z, w - 2, 0.03, 0.25, '#1c6f9c')
  for (const x of spread(12, w + 8)) for (const s of [-1, 1]) {
    k.cylinder(x, 0.5, s * (d / 2 + 3.4), 0.05, 2.1, '#dddddd', 4)
    k.round(x, 2.4, s * (d / 2 + 3.4), [[1.5, 0], [0.05, 0.6]], '#f2c531', 8)
  }
  const t = w / 2 + 3
  k.box(t, 0, 0, 1.4, 12, 1.6, '#cfcac0')
  for (const [y, long] of [[3.4, 4], [5.6, 5], [8, 5], [10.6, 6]]) k.box(t - long / 2, y, 0, long, 0.35, 1.8, '#cfcac0')
  k.path(Array.from({ length: 20 }, (_, j): P3 => [t + Math.cos(j * 0.6) * 3.2, 9.4 - j * 0.44, 7 + Math.sin(j * 0.6) * 3.2]), 1, '#2a7fd0')
}

/** Steep old concrete, 300 m of it, leaning towards the front. */
const banking: Shape = (k, [concrete = '#7b776d']) => {
  const { w, h } = k.s
  const n = Math.round(w / 5)
  const at = (i: number): [number, number] => [(i / n - 0.5) * w, -((i / n - 0.5) ** 2) * w * 0.3]
  // Old slabs, no two alike, with weeds in the joints and earth heaped against the back.
  const old = (i: number, j: number) => '#' + new THREE.Color(concrete).multiplyScalar(0.8 + 0.3 * (((i * 37 + j * 61) % 17) / 17)).getHexString()
  for (let i = 0; i < n; i++) {
    const [[a, p], [b, q]] = [at(i), at(i + 1)]
    const row = (x: number, z: number): P3[] => [[x, 0.15, z + 3], [x, 0.7, z], [x, h * 0.2, z - 3.5], [x, h * 0.5, z - 6.6], [x, h * 0.86, z - 9], [x, h, z - 9.8]]
    const [r, s] = [row(a, p), row(b, q)]
    for (let j = 0; j < 5; j++) {
      k.quad(r[j], s[j], s[j + 1], r[j + 1], old(i, j))
      if (j && (i + j) % 3) k.beam([r[j][0], r[j][1] + 0.05, r[j][2] + 0.05], [s[j][0], s[j][1] + 0.05, s[j][2] + 0.05], 0.14, (i * j) % 2 ? '#4f5a37' : '#4a483f')
    }
    if (i % 2 === 0) k.beam([a, 0.75, p + 0.05], [a, h * 0.5, p - 6.5], 0.12, '#4a483f')
    k.quad([a, h, p - 9.8], [b, h, q - 9.8], [b, h - 0.2, q - 11.4], [a, h - 0.2, p - 11.4], '#6e7a4a')
    k.quad([a, h - 0.2, p - 11.4], [b, h - 0.2, q - 11.4], [b, -2, q - 22], [a, -2, p - 22], '#566a35')
    // The rail along the top.
    k.beam([a, h + 0.7, p - 10.1], [b, h + 0.7, q - 10.1], 0.28, '#9a9a92')
    k.beam([a, h - 0.2, p - 10.1], [a, h + 0.8, p - 10.1], 0.16, '#6f6d66')
  }
}

const tennis: Shape = (k, [court = '#2f6fb0']) => {
  const { w, d } = k.s
  const n = Math.max(1, Math.round(w / 20))
  for (const x of spread(n, w)) {
    k.box(x, 0, 0, w / n - 1.5, 0.12, d, '#3d7f56')
    k.box(x, 0.12, 0, 10.97, 0.03, 23.8, court)
    k.box(x, 0.12, 0, 11, 0.9, 0.08, '#e9e9e6')
  }
}

/** Steel tracks with a loop. */
const coaster: Shape = (k, [red = '#c4212b', post = '#d5d8d9']) => {
  const { w, d, h } = k.s
  const n = 90
  const p = (i: number): P3 => {
    const a = (i / n) * Math.PI * 2
    return [Math.cos(a) * w * 0.45, 3 + (h - 3) * (0.5 + 0.5 * Math.sin(a * 3)) * (0.5 + 0.5 * Math.sin(a + 1)), Math.sin(a) * d * 0.45]
  }
  for (let i = 0; i < n; i++) {
    k.beam(p(i), p(i + 1), 0.9, red)
    if (i % 3 === 0) k.beam([p(i)[0], -1, p(i)[2]], p(i), 0.5, post)
  }
  k.path(Array.from({ length: 25 }, (_, i): P3 => [Math.sin((i / 24) * Math.PI * 2) * h * 0.24, h * 0.26 - Math.cos((i / 24) * Math.PI * 2) * h * 0.24, (i / 24) * 6]), 0.9, red)
}

/** Cabins on a cable between slim poles. */
const gondola: Shape = (k) => {
  const { w, h } = k.s
  const n = Math.max(2, Math.round(w / 32))
  for (let i = 0; i <= n; i++) k.cylinder((i / n - 0.5) * w, 0, 0, 0.4, h, '#e3e5e5', 8)
  for (const z of [-1.4, 1.4]) k.beam([-w / 2, h - 0.4, z], [w / 2, h - 0.4, z], 0.12, DARK)
  for (const [i, x] of spread(n * 2, w).entries()) k.box(x, h - 4, i % 2 ? 1.4 : -1.4, 1.8, 2.2, 1.8, '#22303a')
}

/** A floor painted like the sea, with boats that never sail. */
const seaside: Shape = (k) => {
  const { w, d } = k.s
  k.box(0, 0, 0, w, 0.25, d, '#2fb7c4')
  for (const z of spread(7, d)) k.path(Array.from({ length: 14 }, (_, i): P3 => [(i / 13 - 0.5) * w * 0.92, 0.3, z + Math.sin(i * 1.7) * 1.4]), 0.3, '#eaf7f7')
  for (const x of spread(Math.max(3, Math.round(w / 13)), w * 0.9)) yacht(k.part(x, 0.2, d * 0.18), 22 + Math.abs((x * 7.3) % 8), 1)
}

const bar: Shape = (k, [wall = '#e8e2d6', awning = '#a32020']) => {
  const { w, d, h } = k.s
  k.box(0, 0, 0, w, h * 0.76, d, wall, 'suite')
  k.box(0, h * 0.76, 0, w + 1.4, 0.5, d + 1.4, '#f0eee8')
  for (const x of spread(Math.max(2, Math.round(w / 4)), w)) k.quad([x - 1.8, h * 0.5, d / 2], [x + 1.8, h * 0.5, d / 2], [x + 1.8, h * 0.36, d / 2 + 2], [x - 1.8, h * 0.36, d / 2 + 2], awning)
  k.beam([-w / 2, h, d / 2], [w / 2, h, d / 2], 0.1, '#dddddd')
}

/** A house with steep gables. */
const chalet: Shape = (k, [wall = '#f0efe9', slate = '#3f464d']) => {
  const { w, d, h } = k.s
  k.box(0, 0, 0, w, h * 0.55, d, wall, 'house')
  k.roof(0, h * 0.55, 0, w + 1, h * 0.45, d + 1.4, slate)
  for (const x of [-0.28, 0.28]) k.part(x * w, 0, d * 0.18, Math.PI / 2).roof(0, h * 0.5, 0, d * 0.72, h * 0.38, w * 0.26, slate)
}

/** A driver's wall: a tall slab of colour blocks, like a mural seen from far away. */
const mural: Shape = (k, [wall = '#d9d6cc']) => {
  const { w, d, h } = k.s
  k.box(0, 0, 0, w, h, d, wall)
  const z = d / 2 + 0.06
  const q = (x: number, y: number, a: number, b: number, c: string) => k.quad([x * w - (a * w) / 2, y * h, z], [x * w + (a * w) / 2, y * h, z], [x * w + (a * w) / 2, (y + b) * h, z], [x * w - (a * w) / 2, (y + b) * h, z], c)
  q(0, 0.02, 0.94, 0.96, '#2f8a4f')
  q(0, 0.02, 0.94, 0.3, '#e8c92f')
  q(0, 0.06, 0.5, 0.56, '#c8202a')
  q(0, 0.6, 0.62, 0.06, '#c8202a')
  q(0, 0.67, 0.3, 0.16, '#f0d43a')
  q(0, 0.735, 0.24, 0.05, '#1f2a36')
}

const statue: Shape = (k, [bronze = '#6a5236', stone = '#b9b4a8']) => {
  k.box(0, 0, 0, 2.4, 1.4, 2.4, stone)
  k.round(0, 1.4, 0, [[0.6, 0], [0.5, 0.9], [0.32, 1.4]], bronze, 8)
  k.dome(0, 2.7, 0.2, 0.26, 0.4, bronze, 8)
}

/** A white motor yacht `long` metres long, its stern at the middle of the frame and its bow away from it. */
export function yacht(k: Kit, long: number, decks = Math.max(1, Math.min(4, Math.round(long / 13)))) {
  const b = long * 0.21
  const [low, side] = [0.6, long * 0.07 + 0.8]
  const hull = (f: number, y: number): [P3, P3][] => {
    const outline = [[0, 0.44], [0.3, 0.5], [0.62, 0.46], [0.85, 0.24], [1, 0]]
    return outline.map(([z, x]) => [[-x * b * f, y, -z * long * (0.94 + 0.06 * f)], [x * b * f, y, -z * long * (0.94 + 0.06 * f)]])
  }
  const [wl, deck] = [hull(0.8, -0.6), hull(1, side)]
  for (let i = 0; i + 1 < wl.length; i++) {
    for (const s of [0, 1]) k.quad(wl[i][s], wl[i + 1][s], deck[i + 1][s], deck[i][s], '#fbfbf9')
    k.quad(deck[i][0], deck[i][1], deck[i + 1][1], deck[i + 1][0], '#d9c7a4')
  }
  k.quad(wl[0][0], wl[0][1], deck[0][1], deck[0][0], '#fbfbf9')
  let y = side
  for (let i = 0; i < decks; i++) {
    const [f, high] = [1 - i * 0.2, 2.1 + long * 0.01]
    const [l, w, z] = [long * 0.52 * f, b * 0.78 * (1 - i * 0.1), -long * (0.42 - i * 0.02)]
    k.box(0, y, z, w * 0.96, high * 0.62, l, '#1c2a3a')
    k.box(0, y + high * 0.62, z + long * 0.03, w, high * 0.38, l * 1.1, '#fbfbf9')
    y += high
  }
  k.beam([0, y, -long * 0.36], [0, y + long * 0.1, -long * 0.33], 0.25, '#f1f1ef')
  k.beam([-b * 0.2, y + long * 0.06, -long * 0.34], [b * 0.2, y + long * 0.06, -long * 0.34], 0.3, '#f1f1ef')
  k.box(0, low, 1.1, b * 0.7, 0.2, 2.2, '#caa876')
}

export const SHAPES = {
  palace, casino, chapel, decks, bands, tower, curved, wheel, discs, mushroom, banded, mast, pipes, flames, maiden, arcades, gate, columns,
  campanile, eiffel, skypark, durian, lotus, merlion, bowl: bowl(false), horseshoe: bowl(true), facets, geodesic, habitat, cantilever, drum, redroof,
  bull, spire, shrine, needle, balloon, cloud, forum, feathers, fountains, shards, halls, slides, pool, banking, tennis, coaster,
  gondola, seaside, bar, chalet, mural, statue,
} satisfies Record<string, Shape>
export type ShapeName = keyof typeof SHAPES
