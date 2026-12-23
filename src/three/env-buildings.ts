import * as THREE from 'three'
import type { Point } from './env-road'
import type { Place } from './env-places'
import { nightFade } from './env-ground'
import { BAY, facadeTexture, layerOf, STOREY } from './env-textures'
import { Builder } from './mesh'
import { random } from './textures'
import type { Theme } from './theme'

export interface Block {
  pts: THREE.Vector2[]
  h: number
  /** Height of the land under it, and the distance from the track to each corner. */
  base: number
  away: number[]
  box: THREE.Box2
}

/** One material for everything that is built. `kind` picks the surface, and glass reflects or lights up. */
export function builtMaterial(theme: Theme, wet: { value: number }) {
  const layers = { value: facadeTexture() }
  const lamps = { value: { day: 0, dusk: 1.1, night: 2.6 }[theme.sky] }
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { layers, lamps, wet })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float kind;\nvarying float vLayer;\nvarying vec2 vWall;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLayer = kind;\nvWall = uv;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vLayer;
        varying vec2 vWall;
        uniform highp sampler2DArray layers;
        uniform float lamps;
        uniform float wet;
        float pane = 0.0;
        float roll(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `
        float which = floor(vLayer + 0.5);
        vec4 wall = texture(layers, vec3(vWall, which));
        pane = 1.0 - wall.a;
        float homes = step(0.5, which) * max(step(which, 7.5), step(15.5, which));
        // Paint colours the walls and not the glass, and walls are darker near the ground.
        diffuseColor.rgb = wall.rgb * mix(vColor.rgb, vec3(1.0), pane * homes);
        diffuseColor.rgb *= mix(1.0, 0.6 + 0.4 * smoothstep(-0.05, 0.4, vWall.y), homes);
        diffuseColor.rgb *= 1.0 - 0.22 * wet;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(0.86, 0.5, wet), 0.09, pane);\nif (which == 8.0) roughnessFactor = 0.46;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = pane * homes * 0.55;\nif (which == 8.0) metalnessFactor = 0.55;')
      .replace('#include <emissivemap_fragment>', `
        vec2 room = floor(vWall * vec2(4.0, 2.0));
        float on = roll(room + which);
        vec3 lamp = mix(vec3(1.0, 0.72, 0.38), vec3(0.8, 0.9, 1.0), step(0.72, roll(room.yx + 3.0)));
        // Far off, single windows blur into an even glow.
        float blur = smoothstep(0.08, 0.45, fwidth(vWall.x) * 4.0);
        float share = mix(step(0.7, on) * (0.35 + 0.9 * roll(room + 9.0)), 0.24, blur);
        totalEmissiveRadiance += pane * homes * lamp * share * lamps * 0.3;
        if (which == 14.0) totalEmissiveRadiance += wall.rgb * pane * 1.3;`)
  }
  material.customProgramCacheKey = () => 'built'
  return { material, texture: layers.value }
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
export function addBuilding(out: Builder, b: Block, place: Place, theme: Theme, next: () => number) {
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
  const shade = new THREE.Color(pick(place.paint, next)).multiplyScalar(0.62 * nightFade(theme, near))
  const top = b.base + h
  const box = fit(b.pts)
  const pitched = place.tiles !== null && (layer === 'house' || (small && next() < 0.7)) && h < 16 && size < 700 && box.fills > 0.86
  const rim = pitched || h < 4 ? 0.15 : 0.7
  const seed = Math.floor(next() * 8) / 4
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
  if (pitched) roof(out, box, top, new THREE.Color(place.tiles!).multiplyScalar(0.8 * nightFade(theme, near)), shade)
  else {
    out.kind = layerOf('gravel')
    const tint = new THREE.Color(pick(['#83878a', '#6c7175', '#96938c'], next)).multiplyScalar(0.7 * nightFade(theme, near))
    const v = (i: number): Point => [b.pts[i].x, top + 0.02, b.pts[i].y]
    const w = (i: number) => [b.pts[i].x / 8, b.pts[i].y / 8]
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(b.pts, [])) out.triangle(v(k), v(j), v(i), tint, [...w(k), ...w(j), ...w(i)])
    // Plant rooms and ducts, kept inside the walls.
    if (size > 260 && box.fills > 0.7) {
      const count = Math.min(7, 1 + Math.floor(size / 700))
      for (let i = 0; i < count; i++) {
        const [f, g] = [(next() - 0.5) * box.long * 0.66, (next() - 0.5) * box.wide * 0.5]
        out.kind = layerOf(next() > 0.5 ? 'shed' : 'plain')
        out.box(box.x + box.ux * f - box.uz * g, top, box.z + box.uz * f + box.ux * g, 1.6 + next() * 2.6, 1.1 + next() * 1.5, 2 + next() * 5, box.ux, box.uz, tint.clone().multiplyScalar(1.15))
      }
    }
  }
}

/** A gabled roof over a rectangle, with eaves. */
function roof(out: Builder, box: ReturnType<typeof fit>, y: number, tiles: THREE.Color, wall: THREE.Color) {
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
    ring.forEach(([s, f], k) => {
      const [t, g] = ring[(k + 1) % 4]
      const [wide, tall] = [Math.round(((k % 2 ? d : w) / BAY) * 4) / 4, Math.round(h / STOREY) / 2]
      out.quad(at(s, f, 0), at(t, g, 0), at(t, g, h), at(s, f, h), shade, [k * 3, 0, k * 3 + wide, 0, k * 3 + wide, tall, k * 3, tall])
    })
    out.kind = layerOf('plain')
    out.quad(at(-1, -1, h), at(1, -1, h), at(1, 1, h), at(-1, 1, h), shade)
  }
}

/** The half size Eiffel Tower on the Strip: four legs that lean together, and two decks. */
export function addLatticeTower(out: Builder, b: Block) {
  const gold = new THREE.Color('#d9a441')
  const [cx, cz] = [b.box.getCenter(new THREE.Vector2()).x, b.box.getCenter(new THREE.Vector2()).y]
  const half = (f: number) => 26 * (1 - f) ** 2.1 + 1.6
  out.kind = layerOf('truss')
  const steps = 14
  for (let i = 0; i < steps; i++) {
    const [f, g] = [i / steps, (i + 1) / steps]
    const [y0, y1] = [b.base + f * b.h, b.base + g * b.h]
    const [w0, w1] = [half(f), half(g)]
    // Each leg is a square column until they join a third of the way up.
    const thick = (w: number, k: number) => (k < 0.36 ? Math.max(0.42 * w, 2.4) : w)
    for (const [sx, sz] of k4) {
      const leg = (w: number, t: number, a: number, c: number, y: number): Point => [cx + sx * (w - t * a), y, cz + sz * (w - t * c)]
      const [t0, t1] = [thick(w0, f), thick(w1, g)]
      for (const [[a, c], [d, e]] of [[[0, 0], [1, 0]], [[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 1], [1, 1]]]) {
        out.quad(leg(w0, t0, a, c, y0), leg(w0, t0, d, e, y0), leg(w1, t1, d, e, y1), leg(w1, t1, a, c, y1), gold, [0, 0, t0 / 5, 0, t1 / 5, 1, 0, 1])
      }
    }
  }
  out.kind = layerOf('plain')
  for (const f of [0.19, 0.38, 0.9]) out.box(cx, b.base + f * b.h, cz, half(f) * 2 + 3, 3, half(f) * 2 + 3, 1, 0, gold)
}
const k4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]]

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
