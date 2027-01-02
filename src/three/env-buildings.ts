import * as THREE from 'three'
import type { Point } from './env-road'
import type { Place } from './env-places'
import { nightFade } from './env-ground'
import { AD_COUNT, adCell, BAY, facadeTexture, layerOf, STOREY } from './env-textures'
import { Builder, inside } from './mesh'
import { random } from './textures'
import type { Theme } from './theme'
import { undersides } from './underside'

export interface Block {
  pts: THREE.Vector2[]
  h: number
  /** Height of the land under it, and the distance from the track to each corner. */
  base: number
  away: number[]
  box: THREE.Box2
  /** Height it starts at, for one that stands over the road on a tunnel. */
  from?: number
}

/** The first board comes after the last wall. */
const BOARDS = (layerOf('ads0') - 0.5).toFixed(1)

/** One material for everything that is built. `kind` picks the surface, and glass reflects or lights up. */
export function builtMaterial(theme: Theme, wet: { value: number }) {
  const layers = { value: facadeTexture() }
  const lamps = { value: { day: 0, dusk: 1.1, night: 2.6 }[theme.sky] }
  const even = { value: theme.spill ? 0.1 : 0.4 }
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { layers, lamps, even, wet })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float kind;\nvarying float vLayer;\nvarying vec2 vWall;\nvarying float vHigh;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLayer = kind;\nvWall = uv;\nvHigh = (modelMatrix * vec4(position, 1.0)).y;')
    shader.fragmentShader = undersides(shader.fragmentShader)
      .replace('#include <common>', `#include <common>
        varying float vLayer;
        varying vec2 vWall;
        varying float vHigh;
        uniform highp sampler2DArray layers;
        uniform float lamps;
        uniform float even;
        uniform float wet;
        float pane = 0.0;
        float roll(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `
        float which = floor(vLayer + 0.5);
        vec4 wall = texture(layers, vec3(vWall, which));
        pane = 1.0 - wall.a;
        float homes = step(0.5, which) * max(step(which, 7.5), step(15.5, which) * step(which, ${BOARDS}));
        // Paint colours the walls and not the glass, and walls are darker near the ground.
        diffuseColor.rgb = wall.rgb * mix(vColor.rgb, vec3(1.0), pane * homes);
        diffuseColor.rgb *= mix(1.0, 0.6 + 0.4 * smoothstep(-0.05, 0.4, vWall.y), homes);
        // Lamps that only light the road leave the upper floors in the dark.
        if (even < 0.2) diffuseColor.rgb *= mix(1.0, mix(1.0, 0.5, smoothstep(8.0, 36.0, vHigh)), homes);
        // At night a big screen shows a lit road and a car under a black sky.
        if (which == 14.0 && lamps > 2.0 && pane > 0.5) {
          vec2 shown = vWall - vec2(0.55, 0.2);
          float road2 = step(abs(wall.r - wall.g), 0.03);
          wall.rgb = vWall.y > 0.56 ? mix(vec3(0.012, 0.01, 0.03), vec3(0.9, 0.85, 0.7), step(0.88, roll(floor(vWall * vec2(34.0, 30.0)))) * step(vWall.y, 0.7)) * vec3(0.3, 0.27, 0.22) : road2 > 0.5 ? vec3(0.085, 0.088, 0.098) * (0.8 + 0.5 * vWall.y) : vec3(0.008, 0.016, 0.012);
          if (abs(shown.x) < 0.085 && abs(shown.y) < 0.055) wall.rgb = shown.y > 0.015 ? vec3(0.006) : vec3(0.3, 0.012, 0.01);
          diffuseColor.rgb = wall.rgb;
        }
        // From behind, a board is bare metal and not a name in mirror writing.
        vec2 across = dFdx(vWall), upward = dFdy(vWall);
        float board = step(${BOARDS}, which) * step(0.0, across.x * upward.y - across.y * upward.x);
        if (which > ${BOARDS}) diffuseColor.rgb = mix(vec3(0.2, 0.21, 0.22), diffuseColor.rgb, board);
        diffuseColor.rgb *= 1.0 - 0.22 * wet;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(0.86, 0.5, wet), 0.09, pane);\nif (which == 8.0) roughnessFactor = 0.46;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = pane * homes * 0.55;\nif (which == 8.0) metalnessFactor = 0.55;')
      .replace('#include <emissivemap_fragment>', `
        vec2 room = floor(vWall * vec2(4.0, 2.0));
        float on = roll(mod(room, 512.0) + which);
        // Every building has numbers of its own, from the stretch of the wall texture it was given.
        float own = floor(vWall.x / ${OWN.toFixed(1)});
        float level2 = roll(vec2(own, room.y));
        float office = step(3.5, which);
        // Far off, single windows blur into an even glow.
        float blur = smoothstep(0.08, 0.45, fwidth(vWall.x) * 4.0);
        // Offices light whole floors, with a few stretches dark. Homes light a window here and there.
        float floors2 = step(0.86 - 0.36 * roll(vec2(own, 5.0)), level2);
        float stretch = step(0.24, roll(vec2(floor(room.x / 3.0 + level2 * 3.0), room.y + own)));
        float rows2 = floors2 * mix(stretch, 0.76, smoothstep(0.1, 0.5, fwidth(vWall.x) * 1.4)) * (0.3 + 0.7 * level2) * (0.55 + 0.45 * mix(roll(mod(room, 512.0) + 9.0), 0.5, blur));
        vec3 lamp = mix(vec3(1.0, 0.68, 0.34), vec3(0.62, 0.82, 1.0), office * step(even < 0.2 ? 0.3 : 0.62, roll(vec2(own, 9.0))));
        lamp = mix(lamp, vec3(1.0, 0.84, 0.62), 0.5 * roll(vec2(own, room.y + 3.0)));
        // Ceilings are lit and floors are not, and blinds hang at different heights.
        vec2 inside2 = fract(vWall * vec2(4.0, 2.0));
        float blind = step(inside2.y, 0.42 + 0.5 * roll(room + 5.0));
        float share0 = mix((0.35 + 0.75 * inside2.y) * mix(0.45, 1.0, blind) * (0.8 + 0.2 * step(0.5, fract(inside2.x * 3.0))), 1.0, blur);
        float homely = mix(step(0.74, on) * (0.35 + 0.9 * roll(mod(room, 512.0) + 9.0)), min(0.2, even), blur);
        // Only when a whole floor is thinner than a pixel do the rows run together.
        float share = share0 * mix(homely, mix(rows2 + (1.0 - floors2) * step(0.93, on) * 0.4, even, smoothstep(0.35, 1.0, fwidth(vWall.y) * 2.0)), office);
        // In a city that leaves the light to the road, some towers are nearly dark.
        if (even < 0.2) share *= 0.25 + 0.75 * roll(vec2(own, 3.0));
        totalEmissiveRadiance += pane * homes * lamp * share * lamps * mix(0.3, 0.26, office);
        // Boards at night races are lit from within.
        totalEmissiveRadiance += wall.rgb * vColor.rgb * board * lamps * 0.09;
        if (which == 14.0) totalEmissiveRadiance += wall.rgb * pane * 1.3;`)
  }
  material.customProgramCacheKey = () => 'built'
  return { material, texture: layers.value }
}

/** Repeats of the wall texture set aside for each building, so the shader can tell them apart. */
const OWN = 64

/** How much of the first outline lies inside the second, from 0 to 1. */
function share(a: Block, b: Block | ((x: number, z: number) => boolean)) {
  if (typeof b !== 'function' && !a.box.intersectsBox(b.box)) return 0
  const { min, max } = a.box
  let [all, both] = [0, 0]
  for (let i = 0; i < 100; i++) {
    const [x, z] = [min.x + ((max.x - min.x) * ((i % 10) + 0.5)) / 10, min.y + ((max.y - min.y) * (Math.floor(i / 10) + 0.5)) / 10]
    if (!inside(a.pts, x, z)) continue
    all++
    if (typeof b === 'function' ? b(x, z) : inside(b.pts, x, z)) both++
  }
  return all ? both / all : 0
}

/**
 * The map draws some buildings over each other. Leaves out the ones that stand mostly inside a
 * bigger one no lower than they are, in a grandstand or in the pits, and keeps two flat roofs from sharing a height.
 */
export function untangled(houses: Block[], stands: Block[], pits: (x: number, z: number) => boolean): Block[] {
  const area = new Map(houses.map((b) => [b, Math.abs(THREE.ShapeUtils.area(b.pts))]))
  const kept: Block[] = []
  for (const b of [...houses].sort((p, q) => area.get(q)! - area.get(p)!)) {
    if (stands.some((s) => share(b, s) > 0.25) || share(b, pits) > 0.15) continue
    const over = kept.filter((k) => share(b, k) > 0.02)
    if (over.some((k) => b.base + b.h <= k.base + k.h + 0.6 && share(b, k) > 0.45)) continue
    while (over.some((k) => Math.abs(k.base + k.h - b.base - b.h) < 0.5)) b.h -= 0.6
    kept.push(b)
  }
  return houses.filter((b) => kept.includes(b))
}

/** The part of an outline on one side of the line through `a` and `b`: left of it, or right for `side` -1. */
function half(pts: THREE.Vector2[], a: THREE.Vector2, b: THREE.Vector2, side: number) {
  const off = (p: THREE.Vector2) => side * ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x))
  const out: THREE.Vector2[] = []
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length]
    const [f, g] = [off(p), off(q)]
    if (f >= 0) out.push(p)
    if ((f > 0 && g < 0) || (f < 0 && g > 0)) out.push(p.clone().lerp(q, f / (f - g)))
  })
  return out
}

/**
 * What is left of a building once a landmark has taken the ground it stands on, in pieces. Nothing
 * is left of one that loses more than half, since the landmark is then the building itself.
 */
export function carved(pts: THREE.Vector2[], holes: THREE.Vector2[][], gap = 2.5): THREE.Vector2[][] {
  const size = (p: THREE.Vector2[]) => (p.length > 2 ? Math.abs(THREE.ShapeUtils.area(p)) : 0)
  const whole = size(pts)
  const box = new THREE.Box2().setFromPoints(pts).expandByScalar(gap)
  let pieces = [pts]
  for (const hole of holes) {
    if (!box.intersectsBox(new THREE.Box2().setFromPoints(hole))) continue
    const middle = hole.reduce((m, p) => m.addScaledVector(p, 1 / hole.length), new THREE.Vector2())
    const wide = hole.map((p) => p.clone().add(p.clone().sub(middle).setLength(gap * Math.SQRT2)))
    const way = THREE.ShapeUtils.area(wide) > 0 ? 1 : -1
    pieces = pieces.flatMap((piece) => {
      const left: THREE.Vector2[][] = []
      let rest = piece
      wide.forEach((a, i) => {
        const b = wide[(i + 1) % wide.length]
        left.push(half(rest, a, b, -way))
        rest = half(rest, a, b, way)
      })
      return size(rest) < 1 ? [piece] : left
    })
  }
  if (pieces.length === 1 && pieces[0] === pts) return pieces
  pieces = pieces.filter((p) => size(p) > 30)
  return pieces.reduce((sum, p) => sum + size(p), 0) < whole * 0.5 ? [] : pieces
}

const pick = <T,>(list: T[], next: () => number) => list[Math.floor(next() * list.length)]

/** The rectangle that fits round an outline most tightly, and how much of it the outline fills. */
export function fit(pts: THREE.Vector2[]) {
  let best = { area: Infinity, x: 0, z: 0, ux: 1, uz: 0, long: 0, wide: 0 }
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length]
    const len = p.distanceTo(q)
    if (len < 0.5) return
    const [ux, uz] = [(q.x - p.x) / len, (q.y - p.y) / len]
    const [u, v] = [pts.map((r) => r.x * ux + r.y * uz), pts.map((r) => -r.x * uz + r.y * ux)]
    const [u0, u1, v0, v1] = [Math.min(...u), Math.max(...u), Math.min(...v), Math.max(...v)]
    const area = (u1 - u0) * (v1 - v0)
    if (area >= best.area) return
    const [cu, cv] = [(u0 + u1) / 2, (v0 + v1) / 2]
    best = { area, x: cu * ux - cv * uz, z: cu * uz + cv * ux, ux, uz, long: u1 - u0, wide: v1 - v0 }
  })
  if (best.wide > best.long) {
    best = { ...best, ux: -best.uz, uz: best.ux, long: best.wide, wide: best.long }
  }
  return { ...best, fills: best.area > 0 && best.area < Infinity ? Math.abs(THREE.ShapeUtils.area(pts)) / best.area : 0 }
}

/** Walls with windows, a roof, and what stands on it. */
export function addBuilding(out: Builder, lamps: Builder, b: Block, place: Place, theme: Theme, next: () => number) {
  const size = Math.abs(THREE.ShapeUtils.area(b.pts))
  const near = Math.min(...b.away)
  const sort = b.h > 32 ? place.walls.tall : b.h > 13 ? place.walls.middle : place.walls.low
  let layer = pick(sort, next)
  // Big low halls are sheds, and small huts have no long glazing.
  const small = size < 170 && b.h <= 6.6
  if (small) layer = 'hut'
  else if (b.h <= 13 && place.land !== 'city') layer = size > 2500 ? pick(['door', 'suite'], next) : layer
  if (layer === 'shed') layer = 'door'
  // Low buildings by a track are one storey: the file gives most of them the same guessed height.
  const h = small ? Math.min(b.h, 3.1 + next() * 0.7) : b.h
  const shade = new THREE.Color(pick(place.paint, next)).multiplyScalar((theme.sky === 'night' ? 0.27 : place.pale ?? 0.62) * nightFade(theme, near))
  const top = b.base + h
  const box = fit(b.pts)
  const pitched = place.tiles !== null && (layer === 'house' || (small && next() < 0.7)) && h < 16 && size < 700 && box.fills > 0.86
  const rim = pitched || h < 4 ? 0.15 : 0.7
  const seed = Math.floor(next() * 8) / 4 + OWN * Math.floor(next() * 60)
  out.kind = layerOf(layer)
  let u = seed
  b.pts.forEach((p, i) => {
    const q = b.pts[(i + 1) % b.pts.length]
    const long = p.distanceTo(q)
    // Whole windows on every wall.
    const wide = Math.max(1, Math.round((long / BAY) * 4)) / 4
    const floors = layer === 'hut' || layer === 'door' ? 1 : Math.max(1, Math.round(h / STOREY)) / 2
    const low = layer === 'hut' || layer === 'door' ? 0 : (-3 / h) * floors
    // Doors reach the ground, so the footing under them is plain.
    const foot = low === 0 ? 0 : 3
    if (!foot) {
      out.kind = layerOf('plain')
      out.quad([q.x, b.base - 3, q.y], [p.x, b.base - 3, p.y], [p.x, b.base, p.y], [q.x, b.base, q.y], shade)
      out.kind = layerOf(layer)
    }
    out.quad([q.x, b.base - foot, q.y], [p.x, b.base - foot, p.y], [p.x, top, p.y], [q.x, top, q.y], shade, [u + wide, low, u, low, u, floors, u + wide, floors])
    u += wide
  })
  if (rim) {
    out.kind = layerOf('plain')
    const edge = shade.clone().multiplyScalar(0.8)
    b.pts.forEach((p, i) => {
      const q = b.pts[(i + 1) % b.pts.length]
      out.quad([q.x, top, q.y], [p.x, top, p.y], [p.x, top + rim, p.y], [q.x, top + rim, q.y], edge)
    })
  }
  if (theme.walls && theme.sky === 'night' && near < 420) crown(out, lamps, b, top, near, next)
  if (pitched) roof(out, box, top, new THREE.Color(place.tiles!).multiplyScalar(0.8 * nightFade(theme, near)), shade)
  else {
    out.kind = layerOf('gravel')
    const tint = new THREE.Color(pick(['#83878a', '#6c7175', '#96938c'], next)).multiplyScalar((place.roofs ?? 0.7) * nightFade(theme, near))
    const v = (i: number): Point => [b.pts[i].x, top + 0.02, b.pts[i].y]
    const w = (i: number) => [b.pts[i].x / 8, b.pts[i].y / 8]
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(b.pts, [])) out.triangle(v(k), v(j), v(i), tint, [...w(k), ...w(j), ...w(i)])
    // Plant rooms and ducts, kept inside the walls.
    if (size > 260 && box.fills > 0.7) {
      const count = Math.min(7, 1 + Math.floor(size / 700))
      const placed: { f: number; g: number; r: number }[] = []
      for (let i = 0; i < count * 3 && placed.length < count; i++) {
        const [f, g] = [(next() - 0.5) * box.long * 0.6, (next() - 0.5) * box.wide * 0.45]
        const [wide, tall, long] = [1.6 + next() * 2.6, 1 + next() * 0.9, 2 + next() * 4]
        const spot = (df: number, dg: number) => [box.x + box.ux * (f + df) - box.uz * (g + dg), box.z + box.uz * (f + df) + box.ux * (g + dg)] as const
        // All four corners stay well back from the edge, whatever shape the roof is, and clear of the others.
        const [l, w] = [long / 2 + 1.6, wide / 2 + 1.6]
        if (![[-l, -w], [l, -w], [l, w], [-l, w], [0, -w], [0, w]].every(([a, c]) => inside(b.pts, ...spot(a, c)))) continue
        if (placed.some((q) => Math.hypot(q.f - f, q.g - g) < q.r + l)) continue
        placed.push({ f, g, r: l })
        const [x, z] = spot(0, 0)
        out.kind = layerOf(next() > 0.5 ? 'shed' : 'plain')
        out.box(x, top, z, wide, tall, long, box.ux, box.uz, tint.clone().multiplyScalar(1.15))
      }
    }
  }
}

const NEON = ['#ffd9a0', '#dfeaff', '#38c6ff', '#ff4fa3', '#9a6bff', '#ffb23e', '#42e8c0', '#ff5b4a']

/** What a tower shows at night: a lit edge along the roof, sometimes strips down the corners, and a big sign. */
function crown(out: Builder, lamps: Builder, b: Block, top: number, near: number, next: () => number) {
  if (b.h < 16 || (b.h < 32 && next() < 0.55)) return
  const color = new THREE.Color(NEON[Math.floor(next() ** 1.4 * NEON.length)]).multiplyScalar(1.3)
  const strips = next() < 0.4 && b.h > 32
  let face: { p: THREE.Vector2; q: THREE.Vector2; long: number; away: number } | null = null
  b.pts.forEach((p, i) => {
    const j = (i + 1) % b.pts.length
    const q = b.pts[j]
    const long = p.distanceTo(q)
    if (long < 4) return
    // The outline runs one way round, so the outside is always on the same side.
    const [ox, oz] = [((q.y - p.y) / long) * 0.15, (-(q.x - p.x) / long) * 0.15]
    const at = (v: THREE.Vector2, y: number, out2 = 1): Point => [v.x + ox * out2, y, v.y + oz * out2]
    lamps.quad(at(q, top - 0.1), at(p, top - 0.1), at(p, top + 0.45), at(q, top + 0.45), color)
    if (strips && long > 10) {
      const foot = new THREE.Vector2().lerpVectors(p, q, 0.4 / long)
      lamps.quad(at(foot, b.base + 6), at(p, b.base + 6), at(p, top), at(foot, top), color)
    }
    const away = (b.away[i] + b.away[j]) / 2
    if (long > 12 && (!face || away < face.away)) face = { p, q, long, away }
  })
  if (!face || near > 300 || next() < 0.35) return
  // A name near the top of the wall that faces the road.
  const { p, q, long } = face as { p: THREE.Vector2; q: THREE.Vector2; long: number }
  const wide = Math.min(long * 0.8, 30)
  const tall = wide / 4.4
  if (tall > b.h * 0.4) return
  const [ux, uz] = [(q.x - p.x) / long, (q.y - p.y) / long]
  const [cx, cz] = [(p.x + q.x) / 2 + uz * 0.4, (p.y + q.y) / 2 - ux * 0.4]
  const [layer, low] = adCell(Math.floor(next() * AD_COUNT))
  const v = (s: number, y: number): Point => [cx + ux * s * wide * 0.5, y, cz + uz * s * wide * 0.5]
  const y = top - tall - 1.5
  out.kind = layer
  // Bright enough to read from the road.
  out.quad(v(1, y), v(-1, y), v(-1, y + tall), v(1, y + tall), new THREE.Color(3, 3, 3), [0, low, 1, low, 1, low + 0.496, 0, low + 0.496])
}

/** A gabled roof over a rectangle, with eaves. */
export function roof(out: Builder, box: ReturnType<typeof fit>, y: number, tiles: THREE.Color, wall: THREE.Color) {
  const { ux, uz } = box
  const [l, w] = [box.long / 2 + 0.4, box.wide / 2 + 0.4]
  const rise = Math.min(4.5, box.wide * 0.32)
  const at = (f: number, s: number, h: number): Point => [box.x + ux * f - uz * s, y + h, box.z + uz * f + ux * s]
  out.kind = layerOf('tiles')
  const [u, v] = [box.long / 4, Math.hypot(w, rise) / 4]
  out.quad(at(-l, -w, -0.15), at(l, -w, -0.15), at(l, 0, rise), at(-l, 0, rise), tiles, [0, 0, u, 0, u, v, 0, v])
  out.quad(at(l, w, -0.15), at(-l, w, -0.15), at(-l, 0, rise), at(l, 0, rise), tiles, [0, 0, u, 0, u, v, 0, v])
  out.kind = layerOf('plain')
  for (const s of [-1, 1]) {
    out.triangle(at(s * (l - 0.4), -w + 0.4, 0), at(s * (l - 0.4), w - 0.4, 0), at(s * (l - 0.4), 0, rise - 0.15), wall)
  }
}

/** Towers of a city on the horizon. They are generic: only where they stand is taken from the map. */
export function addSkyline(out: Builder, place: Place, theme: Theme, cx: number, cz: number, ground: (x: number, z: number) => number) {
  if (!place.skyline) return
  const [bearing, spread, away, high, count] = place.skyline
  const next = random(55)
  const dark = theme.sky === 'night' ? 0.25 : 0.7
  for (let i = 0; i < count; i++) {
    const a = THREE.MathUtils.degToRad(bearing + (next() + next() - 1) * spread * 0.6)
    const r = away * (0.9 + next() * 0.45)
    const [x, z] = [cx + Math.sin(a) * r, cz - Math.cos(a) * r]
    const h = high * (0.22 + 0.78 * next() ** 2.2)
    const [w, d] = [24 + next() * 26, 24 + next() * 26]
    const turn = Math.floor(next() * 3) * 0.4
    const [dx, dz] = [Math.cos(turn), Math.sin(turn)]
    const y = ground(x, z) - 8
    const shade = new THREE.Color(pick(['#a9b2b8', '#8d98a0', '#c0bdb4', '#77838c'], next)).multiplyScalar(dark)
    out.kind = layerOf(pick(['glass', 'office', 'glass', 'balcony'], next))
    const at = (s: number, f: number, t: number): Point => [x - (dz * s * w) / 2 + (dx * f * d) / 2, y + t, z + (dx * s * w) / 2 + (dz * f * d) / 2]
    const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
    const o = OWN * (i + 60)
    ring.forEach(([s, f], k) => {
      const [t, g] = ring[(k + 1) % 4]
      const [wide, tall] = [Math.round(((k % 2 ? d : w) / BAY) * 4) / 4, Math.round(h / STOREY) / 2]
      out.quad(at(s, f, 0), at(t, g, 0), at(t, g, h), at(s, f, h), shade, [o + k * 3, 0, o + k * 3 + wide, 0, o + k * 3 + wide, tall, o + k * 3, tall])
    })
    out.kind = layerOf('plain')
    out.quad(at(-1, -1, h), at(1, -1, h), at(1, 1, h), at(-1, 1, h), shade)
  }
}

/** The Sphere in Las Vegas, 112 m tall and 157 m wide, with its outside lit as one big screen. */
export function sphereMesh(b: Block, clock: { value: number }) {
  const r = 78.5
  const middle = b.box.getCenter(new THREE.Vector2())
  const geometry = new THREE.SphereGeometry(r, 64, 40)
  const material = new THREE.ShaderMaterial({
    uniforms: { clock },
    vertexShader: 'varying vec3 p; varying vec3 n; varying vec3 e; void main() { p = position / 78.5; n = normalMatrix * normal; vec4 m = modelViewMatrix * vec4(position, 1.0); e = -m.xyz; gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec3 p; varying vec3 n; varying vec3 e; uniform float clock;
      void main() {
        // Slow bands of colour, seen through the grid of lamps.
        float a = atan(p.z, p.x);
        float w = sin(p.y * 5.0 + sin(a * 2.0 + clock * 0.12) * 1.4 + clock * 0.2) * 0.5 + 0.5;
        vec3 c = mix(vec3(0.05, 0.16, 0.75), vec3(0.75, 0.12, 0.6), w);
        c = mix(c, vec3(0.1, 0.65, 0.8), smoothstep(0.6, 1.0, sin(a * 3.0 - clock * 0.1 + p.y * 4.0)));
        vec2 g = abs(fract(vec2(a * 34.0, asin(clamp(p.y, -1.0, 1.0)) * 34.0)) - 0.5);
        float lit = mix(0.7, 1.0, smoothstep(0.47, 0.38, max(g.x, g.y)));
        gl_FragColor = vec4(c * lit * (0.55 + 0.45 * max(dot(normalize(n), normalize(e)), 0.0)) * 0.9, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(middle.x, b.base + 112 - r, middle.y)
  return mesh
}
