import * as THREE from 'three'
import type { Scenery } from '../engine/circuit'
import type { Course } from '../engine/course'
import type { Place } from './env-places'
import { groundTextures } from './env-textures'
import { hillAt } from './env-places'
import { Builder, inside, outline } from './mesh'
import { random } from './textures'
import { SKY, type Theme } from './theme'

export interface Area {
  x0: number
  z0: number
  w: number
  d: number
}

export interface Lake {
  pts: THREE.Vector2[]
  level: number
}

/** Something that throws a shadow on the land, drawn once for the places real shadows do not reach. */
export interface Shade {
  pts: THREE.Vector2[]
  h: number
}

const CELLS = 190
const MAP = 2048
const LIT = { day: 1, dusk: 1, night: 0.35 }

/** Uniforms shared by everything on the ground. */
export interface GroundLook {
  tone: { value: THREE.Texture }
  bump: { value: THREE.Texture }
  /** Red is gravel, green is tarmac and blue is shade. */
  plan: { value: THREE.Texture }
  area: { value: THREE.Vector4 }
  wet: { value: number }
  shade: { value: number }
  night: { value: number }
}

/** The way the sun or main floodlights shine, as light.ts sets it. */
export function sunAt(theme: Theme) {
  const { turn, high } = SKY[theme.sky]
  const [a, h] = [THREE.MathUtils.degToRad(turn), THREE.MathUtils.degToRad(high)]
  return new THREE.Vector3(Math.cos(h) * Math.sin(a), Math.sin(h), Math.cos(h) * Math.cos(a))
}

export function groundLook(plan: THREE.Texture, area: Area, theme: Theme): GroundLook {
  const { tone, bump } = groundTextures()
  return {
    tone: { value: tone },
    bump: { value: bump },
    plan: { value: plan },
    area: { value: new THREE.Vector4(area.x0, area.z0, area.w, area.d) },
    wet: { value: 0 },
    shade: { value: theme.sky === 'night' ? 0.25 : 0.86 },
    night: { value: theme.sky === 'night' ? 1 : 0 },
  }
}

const SHARED = `
varying vec3 vWorld;
uniform sampler2D tone;
uniform sampler2D bump;
uniform sampler2D plan;
uniform vec4 area;
uniform float wet;
uniform float shade;
uniform float night;
float gloss = 1.0;
float still = 0.0;
vec2 slopes = vec2(0.0);
vec4 planAt() {
  vec2 at = (vWorld.xz - area.xy) / area.zw;
  vec2 in2 = step(vec2(0.0), at) * step(at, vec2(1.0));
  return texture2D(plan, vec2(at.x, 1.0 - at.y)) * in2.x * in2.y;
}
// Water gathers in the low places first.
float pools(float dry) {
  float low = texture2D(tone, vWorld.xz / 19.0).a * 0.6 + texture2D(tone, vWorld.xz / 5.3).a * 0.4;
  return smoothstep(0.64 - 0.2 * wet, 0.74 - 0.16 * wet, low) * smoothstep(0.15, 0.7, wet) * dry;
}
`

/** Adds the shared ground shading to a material. `paint` sets diffuseColor, gloss, still and slopes. */
export function groundMaterial(look: GroundLook, key: string, own: { vertexHead?: string; vertex?: string; head?: string; paint: string }, uniforms: Record<string, { value: unknown }> = {}, options: THREE.MeshStandardMaterialParameters = {}) {
  const material = new THREE.MeshStandardMaterial({ roughness: 1, ...options })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, look, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\n${own.vertexHead ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvWorld = (modelMatrix * vec4(position, 1.0)).xyz;\n${own.vertex ?? ''}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${SHARED}\n${own.head ?? ''}`)
      .replace('#include <color_fragment>', `vec4 zone = planAt();\n${own.paint}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(gloss, 0.05, still);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(slopes.x, 0.0, slopes.y, 0.0)).xyz * (1.0 - still));')
      // Real shadows only reach a little way from the car. Beyond them, use the drawn ones.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float sunlit = 1.0 - zone.b * shade;
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vec2 rim = abs(vDirectionalShadowCoord[0].xy / vDirectionalShadowCoord[0].w - 0.5) * 2.0;
          sunlit = mix(1.0, sunlit, smoothstep(0.86, 0.98, max(rim.x, rim.y)));
        #endif
        reflectedLight.directDiffuse *= sunlit;
        reflectedLight.directSpecular *= sunlit;
        reflectedLight.indirectDiffuse *= 1.0 - zone.b * 0.3;`)
  }
  material.customProgramCacheKey = () => `ground ${key}`
  return material
}

export function landMaterial(look: GroundLook, place: Place) {
  const c = (hex: string) => ({ value: new THREE.Color(hex) })
  return groundMaterial(look, `land ${place.land}`, {
    vertexHead: 'attribute float away;\nvarying float vAway;',
    vertex: 'vAway = away;',
    head: 'varying float vAway;\nuniform vec3 open;\nuniform vec3 strip;\nuniform vec3 stony;',
    paint: `
      vec2 at = vWorld.xz;
      vec4 near1 = texture2D(tone, at / 2.6);
      vec4 near2 = texture2D(tone, at.yx / 9.7);
      float broad = texture2D(tone, at / 57.0).a;
      float vast = texture2D(tone, at / 390.0).a;
      vec3 land = mix(strip, open, smoothstep(12.0, 34.0, vAway));
      ${place.land === 'grass' ? `
        float blades = near1.g * 0.62 + near2.g * 0.38;
        // Single blades close by, which blur into the rest further off.
        float blade = texture2D(tone, at.yx / 0.95 + 0.31).g;
        land *= 0.3 + 1.2 * blades + 0.42 * blade;
        // Clumps you can still make out thirty metres away, some dry and some lush.
        float clump = texture2D(tone, at / 4.3 + 0.43).a;
        float tuft = texture2D(tone, at.yx / 1.55 + 0.71).a;
        land *= 0.5 + 0.62 * clump + 0.42 * tuft;
        land = mix(land, land * vec3(1.6, 1.25, 0.8), smoothstep(0.55, 0.85, clump * 0.5 + tuft * 0.5) * 0.6);
        // Bands left by the mower beside the road, and longer grass beyond them.
        float band = sin(vAway * 1.05 + (broad - 0.5) * 1.6);
        land *= 1.0 + 0.16 * smoothstep(-0.35, 0.35, band) * smoothstep(26.0, 14.0, vAway) - 0.06;
        // Bare, dusty earth where cars cut the edge of the road.
        float dust = smoothstep(9.6, 7.2, vAway + (near2.a - 0.5) * 3.4) * smoothstep(0.42, 0.68, broad * 0.6 + near2.a * 0.4);
        land = mix(land, vec3(0.17, 0.125, 0.075) * (0.5 + 0.9 * near1.b), dust * 0.75);
        land *= 0.5 + 0.78 * mix(broad, near2.a, 0.4);
        // Dry and worn patches, and clover.
        land = mix(land, land * vec3(1.42, 1.18, 0.72), smoothstep(0.52, 0.82, vast * 0.55 + broad * 0.45) * 0.55);
        land = mix(land, land * vec3(0.72, 0.92, 0.66), smoothstep(0.58, 0.8, near2.a * 0.5 + broad * 0.5) * 0.6);
        gloss = 0.96;` : place.land === 'sand' ? `
        land *= 0.62 + 0.5 * near1.b * 0.6 + 0.35 * near2.a;
        land *= 0.8 + 0.4 * vast;
        slopes = (texture2D(bump, at / 4.0).ba * 2.0 - 1.0) * 0.5;` : `
        // Paving, darker along its joints, with a few resurfaced areas.
        land *= 0.68 + 0.36 * near1.r + 0.22 * near2.a;
        land *= 0.78 + 0.44 * mix(vast, broad, 0.5);
        vec2 slab = abs(fract(at / 3.0) - 0.5) * 3.0;
        float fine2 = fwidth(at.x) + fwidth(at.y);
        land *= 1.0 - 0.22 * smoothstep(1.46 - fine2, 1.49, max(slab.x, slab.y)) * smoothstep(0.35, 0.05, fine2) * step(0.45, broad);
        slopes = (texture2D(bump, at / 1.7).rg * 2.0 - 1.0) * 0.35;
        gloss = mix(0.92, 0.36, wet);
        still = pools(1.0) * 0.8;`}
      float edge = (near2.a - 0.5) * 0.24 + (near1.b - 0.5) * 0.12;
      float bed = smoothstep(0.42, 0.56, zone.r + edge);
      vec3 pebbles = ${place.land === 'city'
        ? 'vec3(0.052, 0.078, 0.02) * (0.42 + 1.25 * (near1.g * 0.62 + near2.g * 0.38)) * (0.7 + 0.6 * broad)'
        : 'stony * (0.38 + 0.95 * near1.b) * (0.82 + 0.36 * broad)'};
      land = mix(land, pebbles, bed);
      slopes = mix(slopes, (texture2D(bump, at / 2.6).ba * 2.0 - 1.0) * 0.9, bed);
      float tar = smoothstep(0.46, 0.54, zone.g) * (1.0 - bed);
      vec3 apron = vec3(0.085, 0.088, 0.092) * (0.62 + 0.6 * texture2D(tone, at / 1.9).r) * (0.8 + 0.4 * broad);
      land = mix(land, apron, tar);
      slopes = mix(slopes, (texture2D(bump, at / 1.9).rg * 2.0 - 1.0) * 0.45, tar);
      gloss = mix(gloss, mix(0.9, 0.34, wet), tar);
      still = max(still, pools(1.0) * tar);
      // Leaf litter under the trees shows through where it is always shaded.
      land *= 1.0 - 0.34 * wet;
      diffuseColor.rgb = land * vColor.rgb * mix(1.0, mix(0.045, 1.0, smoothstep(105.0, 22.0, vAway)), night);`,
  }, { open: c(place.ground), strip: c(place.verge), stony: c(place.land === 'grass' ? '#a89878' : '#a08a66') }, { vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
}

/** The plan of the land seen from above: gravel in red, tarmac in green and shade in blue. */
export function planTexture(area: Area, scenery: Scenery, theme: Theme, place: Place, solid: Shade[], trees: { x: number; z: number; r: number; h: number }[]) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = MAP
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, MAP, MAP)
  ctx.setTransform(MAP / area.w, 0, 0, MAP / area.d, (-area.x0 * MAP) / area.w, (-area.z0 * MAP) / area.d)
  const ring = (pts: THREE.Vector2[], dx = 0, dz = 0) => {
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x + dx, p.y + dz) : ctx.moveTo(p.x + dx, p.y + dz)))
    ctx.closePath()
  }
  // Each channel is painted on its own and added to the rest.
  ctx.globalCompositeOperation = 'lighter'
  const flat = (rings: number[][], color: string) => {
    ctx.fillStyle = color
    ctx.beginPath()
    rings.map(outline).forEach((p) => ring(p))
    ctx.fill()
  }
  // Cities have no gravel, so there red marks the parks instead.
  flat(place.land === 'city' ? scenery.woods : scenery.sand, '#f00')
  if (place.land !== 'city') flat(scenery.paved, '#0f0')

  const sun = sunAt(theme)
  const [sx, sz] = [-sun.x / sun.y, -sun.z / sun.y]
  ctx.globalCompositeOperation = 'lighten'
  ctx.fillStyle = '#00f'
  for (const { pts, h } of solid) {
    // Sweep the outline along the ground.
    const tall = Math.min(h, 90)
    ctx.beginPath()
    ring(pts)
    ring(pts, sx * tall, sz * tall)
    ctx.fill()
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length]
      ctx.beginPath()
      ctx.moveTo(p.x, p.y)
      ctx.lineTo(q.x, q.y)
      ctx.lineTo(q.x + sx * tall, q.y + sz * tall)
      ctx.lineTo(p.x + sx * tall, p.y + sz * tall)
      ctx.fill()
    })
  }
  ctx.fillStyle = 'rgba(0,0,225,1)'
  const lean = Math.atan2(sz, sx)
  const stretch = Math.hypot(sx, sz)
  trees.forEach((t, i) => {
    // Short paths: one with every tree in it would take the canvas far longer to fill.
    if (i % 40 === 0) ctx.beginPath()
    const [cx, cz] = [t.x + sx * t.h * 0.55, t.z + sz * t.h * 0.55]
    const long = t.r + stretch * t.h * 0.28
    ctx.moveTo(cx + Math.cos(lean) * long, cz + Math.sin(lean) * long)
    ctx.ellipse(cx, cz, long, t.r, lean, 0, Math.PI * 2)
    if (i % 40 === 39 || i === trees.length - 1) ctx.fill()
  })
  const texture = new THREE.CanvasTexture(canvas)
  texture.anisotropy = 8
  return texture
}

/** The land near the track, with `away` holding the distance to the road at each corner. */
export function terrain(course: Course, area: Area, water: Lake[], level: (x: number, z: number, y: number) => number) {
  const g = new THREE.PlaneGeometry(area.w, area.d, CELLS, CELLS)
  g.rotateX(-Math.PI / 2)
  g.translate(area.x0 + area.w / 2, 0, area.z0 + area.d / 2)
  const p = g.getAttribute('position')
  const away = new Float32Array(p.count)
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)]
    const s = course.survey(x, z)
    let y = s.y
    if (s.away < 60) {
      // Sink the land under the road and its verge, which are drawn as their own surface,
      // and follow the lower road where one passes over another.
      y = level(x, z, y) - 2.4 * (1 - THREE.MathUtils.smoothstep(s.away, 13, 25))
    }
    const lake = s.away > 18 && water.find((w) => inside(w.pts, x, z))
    if (lake) y = Math.min(y, lake.level - 1.5)
    p.setY(i, y)
    away[i] = s.away
  }
  g.computeVertexNormals()
  g.setAttribute('away', new THREE.BufferAttribute(away, 1))
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3))
  return g
}

const ROUND = 120
const REACH = [0, 90, 260, 520, 900, 1400, 2100, 3000, 4200, 6000]

/** Land from the edge of the map to the horizon, with its hills. Returns the sea level too, where the map runs out into water. */
export function horizon(course: Course, area: Area, water: Lake[], place: Place) {
  const next = random(77)
  const rough = Array.from({ length: 5 }, () => next() * 10)
  const [cx, cz] = [area.x0 + area.w / 2, area.z0 + area.d / 2]
  const sea = water.length ? water.reduce((a, b) => (Math.abs(THREE.ShapeUtils.area(a.pts)) > Math.abs(THREE.ShapeUtils.area(b.pts)) ? a : b)).level : null
  const position: number[] = []
  const color: number[] = []
  const away: number[] = []
  const index: number[] = []
  const near = new THREE.Color('#ffffff')
  const far = new THREE.Color(place.far)
  const base = new THREE.Color(place.ground)
  // The shader multiplies by the ground colour, so divide it out of the hills.
  const tint = new THREE.Color(far.r / base.r, far.g / base.g, far.b / base.b)
  const wet: boolean[] = []
  for (let i = 0; i < ROUND; i++) {
    const a = (i / ROUND) * Math.PI * 2
    const [dx, dz] = [Math.sin(a), -Math.cos(a)]
    const rim = Math.min((area.w / 2 - 12) / Math.max(Math.abs(dx), 1e-6), (area.d / 2 - 12) / Math.max(Math.abs(dz), 1e-6))
    // Outlines in the file stop about 500 m from the track, so look a little way in.
    const open = [60, 130, 200, 280].filter((k) => water.some((w) => inside(w.pts, cx + dx * (rim - k), cz + dz * (rim - k)))).length >= 2
    wet.push(open)
  }
  for (let i = 0; i < ROUND; i++) {
    const a = (i / ROUND) * Math.PI * 2
    const [dx, dz] = [Math.sin(a), -Math.cos(a)]
    const rim = Math.min((area.w / 2 - 12) / Math.max(Math.abs(dx), 1e-6), (area.d / 2 - 12) / Math.max(Math.abs(dz), 1e-6))
    const open = wet[i]
    const land = course.survey(cx + dx * rim, cz + dz * rim).y
    const ridge = (k: number) =>
      0.62 + 0.2 * Math.sin(a * 5 + rough[0] + k) + 0.14 * Math.sin(a * 11 + rough[1] - k * 2) + 0.08 * Math.sin(a * 23 + rough[2] + k * 3) + 0.05 * Math.sin(a * 47 + rough[3])
    const high = hillAt(place, (a * 180) / Math.PI)
    REACH.forEach((r, k) => {
      const rise = THREE.MathUtils.smoothstep(r, high > 200 ? 400 : 60, high > 200 ? 4200 : 2600)
      let y = land - (k ? 0 : 1.2) + high * rise * ridge(k * 0.7)
      if (open && sea !== null) y = sea - 6
      else if (sea !== null) y = Math.max(y, sea + 1.5)
      position.push(cx + dx * (rim + r), y, cz + dz * (rim + r))
      const c = near.clone().lerp(tint, THREE.MathUtils.smoothstep(r, 60, 700) * Math.min(1, 0.35 + high / 60))
      const mottle = 0.88 + 0.24 * next()
      color.push(c.r * mottle, c.g * mottle, c.b * mottle)
      away.push(500)
      if (k) {
        const [p, q] = [i * REACH.length + k, ((i + 1) % ROUND) * REACH.length + k]
        index.push(p - 1, q, p, p - 1, q - 1, q)
      }
    })
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  g.setAttribute('away', new THREE.Float32BufferAttribute(away, 1))
  g.setIndex(index)
  g.computeVertexNormals()
  /** A spot on that land, `out` metres beyond the map's edge. Null where it is sea. */
  const spot = (turn: number, out: number) => {
    const i = Math.floor(turn * ROUND) % ROUND
    if (wet[i] || wet[(i + 1) % ROUND]) return null
    const k = Math.max(0, REACH.findIndex((r) => r > out) - 1)
    const [f, h] = [turn * ROUND - Math.floor(turn * ROUND), (out - REACH[k]) / (REACH[k + 1] - REACH[k])]
    const value = (c: number) => {
      const v = (a: number, b: number) => position[((a % ROUND) * REACH.length + b) * 3 + c]
      const [p, q] = [v(i, k) + (v(i, k + 1) - v(i, k)) * h, v(i + 1, k) + (v(i + 1, k + 1) - v(i + 1, k)) * h]
      return p + (q - p) * f
    }
    return { x: value(0), y: value(1), z: value(2) }
  }
  return { geometry: g, sea: wet.some(Boolean) ? sea : null, spot }
}

/** Lakes, rivers and the sea. Ripples bend the reflected sky. */
export function waterMesh(water: Lake[], sea: number | null, area: Area, look: GroundLook, theme: Theme, clock: { value: number }) {
  const b = new Builder()
  const color = new THREE.Color({ day: '#1d4a56', dusk: '#24404f', night: '#0d1a20' }[theme.sky])
  for (const { pts, level } of water) {
    const v = (i: number): [number, number, number] => [pts[i].x, level, pts[i].y]
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts, [])) b.triangle(v(k), v(j), v(i), color)
  }
  if (sea !== null) {
    const [cx, cz] = [area.x0 + area.w / 2, area.z0 + area.d / 2]
    const [w, d] = [area.w / 2 - 14, area.d / 2 - 14]
    const far = 7000
    const y = sea - 0.02
    const at = (x: number, z: number): [number, number, number] => [cx + x, y, cz + z]
    b.quad(at(-far, -far), at(-far, -d), at(far, -d), at(far, -far), color)
    b.quad(at(-far, d), at(-far, far), at(far, far), at(far, d), color)
    b.quad(at(-far, -d), at(-far, d), at(-w, d), at(-w, -d), color)
    b.quad(at(w, -d), at(w, d), at(far, d), at(far, -d), color)
  }
  if (b.empty) return null
  const material = groundMaterial(look, 'water', {
    head: 'uniform float clock;',
    paint: `
      vec2 at = vWorld.xz;
      vec2 r1 = texture2D(tone, at / 21.0 + clock * vec2(0.011, 0.006)).aa;
      float e = 0.012;
      vec2 u1 = at / 21.0 + clock * vec2(0.011, 0.006), u2 = at / 67.0 - clock * vec2(0.003, 0.005);
      slopes = vec2(texture2D(tone, u1 + vec2(e, 0.0)).a - r1.x, texture2D(tone, u1 + vec2(0.0, e)).a - r1.x) * 0.5
        + vec2(texture2D(tone, u2 + vec2(e, 0.0)).a, texture2D(tone, u2 + vec2(0.0, e)).a) * 0.35 - texture2D(tone, u2).a * 0.35;
      diffuseColor.rgb = vColor.rgb * (0.8 + 0.4 * texture2D(tone, at / 300.0).a);
      gloss = 0.12;
      zone.b *= 0.5;`,
  }, { clock }, { vertexColors: true, side: THREE.DoubleSide, envMapIntensity: 1.25 })
  return new THREE.Mesh(b.build(), material)
}

export const nightFade = (theme: Theme, away: number) =>
  theme.sky === 'night' ? THREE.MathUtils.lerp(LIT.night, 1, 1 - THREE.MathUtils.smoothstep(away, 25, 130)) : 1
