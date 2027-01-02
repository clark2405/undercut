import * as THREE from 'three'
import { canvasTexture } from './textures'

/**
 * A race that starts under a low sun and ends in the dark, by the minute since its start. The road, the stands
 * and everything on them stay as they are: only the sky and the light on them change.
 */
export interface Hour {
  minute: number
  /** Degrees of the sun over the horizon. */
  sun: number
  /** How much of the blue sky with its clouds is left, and the painted sky over it: its colour at the horizon and high up. */
  keep: number
  low: THREE.Color
  high: THREE.Color
  /** Strength of the sun, then of the floodlights, which take over once it has set. */
  key: number
  flood: number
  tone: THREE.Color
  /** Light from the sky, the lamps seen in paint and glass, and the haze. */
  ambient: number
  lamps: number
  haze: number
  /** 0 by day and 1 when only the lamps light the land. */
  dark: number
  /** Which reflected sky it takes. In between two whole numbers those two are mixed. */
  sky: number
}

const hour = (minute: number, keep: number, low: [number, number, number], high: [number, number, number], key: number, flood: number, tone: string, ambient: number, lamps: number, haze: number, dark: number, sky: number): Hour =>
  // The sun goes straight down in the desert: a degree every four minutes and a half.
  ({ minute, sun: 6.6 - minute * 0.215, keep, low: new THREE.Color(...low), high: new THREE.Color(...high), key, flood, tone: new THREE.Color(tone), ambient, lamps, haze, dark, sky })

/** Five in the afternoon in Abu Dhabi, early in December: the sun sets half an hour into the race. */
const HOURS: readonly Hour[] = [
  hour(0, 0.62, [0.92, 0.46, 0.15], [0.22, 0.13, 0.09], 6.6, 0, '#ffae6c', 0.86, 7, 0.0003, 0, 0),
  hour(16, 0.45, [1.15, 0.45, 0.12], [0.38, 0.15, 0.08], 5.8, 0, '#ff9850', 0.86, 9, 0.00034, 0.08, 0.55),
  hour(28.6, 0.25, [1, 0.3, 0.08], [0.28, 0.1, 0.07], 0.6, 0, '#ff8a48', 0.95, 13, 0.0004, 0.35, 1),
  hour(30.6, 0.2, [0.85, 0.24, 0.065], [0.22, 0.08, 0.06], 0, 0, '#ff8a48', 0.95, 14, 0.00042, 0.45, 1.16),
  hour(46, 0.06, [0.3, 0.07, 0.025], [0.09, 0.028, 0.02], 0, 1.7, '#fff3e2', 0.76, 18, 0.0006, 0.85, 1.76),
  hour(64, 0, [0.062, 0.042, 0.046], [0.011, 0.011, 0.016], 0, 2.35, '#f6f6ff', 0.55, 21, 0.0008, 1, 2),
  hour(88, 0, [0.036, 0.044, 0.054], [0.0055, 0.0075, 0.012], 0, 2.4, '#f4f6ff', 0.52, 21, 0.0008, 1, 2),
]

/** Minutes at which the colour of the haze is measured, all before the race. A reflected sky takes longer, so it is made only for those with a whole `sky`. */
export const MINUTES = HOURS.map((h) => h.minute)

/** How many reflected skies an evening has. */
export const SKIES = 3

/**
 * Which reflected sky to make now, if any. Making one can hold up the picture for a moment, so it is done while
 * nothing moves, and else as late as it can be without a visible change: when a tenth of it is already in the mix.
 */
export function nextSky(sky: number, made: readonly number[], idle: boolean): number | null {
  const [low, high] = [Math.floor(sky), Math.ceil(sky)]
  const near = Math.round(sky)
  // After a jump the nearer of the two comes first, and the other one in a later frame.
  if (!made.includes(low) && !made.includes(high)) return near
  if (!made.includes(low) && (idle || sky < high - 0.1)) return low
  if (!made.includes(high) && (idle || sky > low + 0.1)) return high
  return idle ? ([0, 1, 2].find((i) => i > sky && !made.includes(i)) ?? null) : null
}

/** How it looks so many minutes after the start. Before the first hour and after the last it stays as it is then. */
export function hourAt(minute: number): Hour {
  const i = Math.max(0, HOURS.filter((h) => h.minute <= minute).length - 1)
  const [a, b] = [HOURS[i], HOURS[Math.min(i + 1, HOURS.length - 1)]]
  const f = b === a ? 0 : Math.max(0, (minute - a.minute) / (b.minute - a.minute))
  const mix = (p: number, q: number) => p + (q - p) * f
  const blend = (p: THREE.Color, q: THREE.Color) => p.clone().lerp(q, f)
  return {
    minute, sun: mix(a.sun, b.sun), keep: mix(a.keep, b.keep), low: blend(a.low, b.low), high: blend(a.high, b.high),
    key: mix(a.key, b.key), flood: mix(a.flood, b.flood), tone: blend(a.tone, b.tone),
    ambient: mix(a.ambient, b.ambient), lamps: mix(a.lamps, b.lamps), haze: mix(a.haze, b.haze), dark: mix(a.dark, b.dark), sky: mix(a.sky, b.sky),
  }
}

/** A round light with a bright middle, from there out to its edge: how far, and how strong. */
const disc = (tint: string, stops: readonly (readonly [number, number])[]) =>
  canvasTexture(64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    for (const [stop, a] of stops) g.addColorStop(stop, `rgba(${tint}, ${a})`)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
  })

/** Lights that show only once it gets dark. Haze would paint the whole square of each, so they have none. */
const glowing = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }

/** Small coloured lamps, about a metre across, all drawn in one go. They come on when the sun has set. */
export function beads(list: readonly (readonly [number, number, number, string])[]) {
  const color = new THREE.Color()
  const geometry = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(([x, y, z]) => [x, y, z]), 3))
    .setAttribute('color', new THREE.Float32BufferAttribute(list.flatMap(([, , , hex]) => color.set(hex).multiplyScalar(1.35).toArray()), 3))
  const material = new THREE.PointsMaterial({ ...glowing, map: disc('255, 255, 255', [[0, 1], [0.5, 1], [0.62, 0.3], [1, 0]]), size: 2.2, opacity: 0, vertexColors: true })
  // From far away each stays large enough to be seen, as bright lamps do.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <logdepthbuf_vertex>', 'gl_PointSize = max(gl_PointSize, 4.5);\n#include <logdepthbuf_vertex>')
  }
  return new THREE.Points(geometry, material)
}

/** How far such lamps are lit when it is this dark, from 0 to 1: from soon after sunset until the sky has gone. */
export const lit = (dark: number) => Math.min(1, Math.max(0, (dark - 0.5) / 0.35))

/** `dazzle` is 1 for what stands close to a camera that is about as high up, as the helicopter is beside a mast. */
const softened = (shader: { vertexShader: string }, then: string) => {
  shader.vertexShader = shader.vertexShader.replace('#include <fog_vertex>', `vec3 from = cameraPosition - (modelMatrix * vec4(position, 1.0)).xyz;
    float dazzle = smoothstep(130.0, 70.0, length(from)) * smoothstep(-16.0, -6.0, from.y);
    ${then}
    #include <fog_vertex>`)
}

/** What lamps are drawn with. Where they are `lofty`, the white ones lose their glare close to the helicopter. */
export function lampMaterial(lofty = false) {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
  if (lofty) material.onBeforeCompile = (shader) => softened(shader, 'if (min(vColor.r, vColor.b) > 2.0) vColor.rgb *= 1.0 - 0.68 * dazzle;')
  return material
}

/** The glow round banks of lamps, which grows as it gets dark: one soft disc each, all drawn in one go. */
export function halos(at: readonly (readonly [number, number, number])[], lofty = false) {
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at.flat(), 3))
  const material = new THREE.PointsMaterial({ ...glowing, map: disc('255, 246, 226', [[0, 1], [0.12, 0.6], [0.3, 0.2], [0.6, 0.05], [1, 0]]), size: 15, opacity: 0.3 })
  // Right beside a camera one would cover the picture, so there it grows no further.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <logdepthbuf_vertex>', 'gl_PointSize = min(gl_PointSize, scale * 0.8);\n#include <logdepthbuf_vertex>')
    if (lofty) softened(shader, 'gl_PointSize = mix(gl_PointSize, 1.0, dazzle);')
  }
  if (lofty) material.customProgramCacheKey = () => 'lofty halos'
  return new THREE.Points(geometry, material)
}
