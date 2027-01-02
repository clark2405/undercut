import * as THREE from 'three'
import { random } from './textures'

/**
 * A ring of mountains: metres from the middle of the circuit, height of its lowest and highest crests, its colours, how much of it is cleared for farms, from 0 to 1,
 * and how far air and wide patches of light and shade take the place of single trees on it, for hills that long lenses see large.
 */
export type Range = readonly [out: number, low: number, high: number, wood: string, meadow: string, cleared: number, air?: number]

/** Crests just as they are, in place of ones that rise and fall by chance: compass bearings round the whole horizon, and how many metres each range stands above the circuit there. */
export type Crests = readonly (readonly (readonly [bearing: number, high: number])[])[]

/** Points of a slope picture round the horizon and up one range, and across the picture of the trees. */
const [ROUND, UP, GRAIN] = [1024, 56, 256]

/** Even noise between 0 and 1 that repeats round the horizon after `turns` steps. */
function rolling(seed: number, turns: number) {
  const roll = random(seed)
  const table = Float32Array.from({ length: turns * 32 }, roll)
  return (u: number, v: number) => {
    const [x, z] = [u * turns, v + 32]
    const [i, j] = [Math.floor(x), Math.floor(z)]
    const [s, t] = [x - i, z - j]
    const [f, g] = [s * s * (3 - 2 * s), t * t * (3 - 2 * t)]
    const [a, b] = [((i % turns) + turns) % turns, (((i + 1) % turns) + turns) % turns]
    const [c, d] = [(j & 31) * turns, ((j + 1) & 31) * turns]
    return (table[a + c] * (1 - f) + table[b + c] * f) * (1 - g) + (table[a + d] * (1 - f) + table[b + d] * f) * g
  }
}

function picture(data: Uint8Array<ArrayBuffer>, wide: number, tall: number, mipped: boolean) {
  const texture = new THREE.DataTexture(data, wide, tall)
  texture.wrapS = THREE.RepeatWrapping
  if (mipped) texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = mipped ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter
  texture.generateMipmaps = mipped
  texture.anisotropy = mipped ? 4 : 1
  texture.needsUpdate = true
  return texture
}

/**
 * What the slopes look like, one range above the other: red is how a spur catches the light, green how open the land is.
 * Half is the edge of a meadow. `hazy` ranges are drawn coarser and without meadows.
 */
export function slopes(list: readonly Range[], hazy = false) {
  const round = hazy ? ROUND / 2 : ROUND
  const data = new Uint8Array(round * UP * list.length * 4)
  // A ridge has two flat sides, one in the light and one in the shade, that meet along a line.
  const ridge = (x: number) => Math.abs(x - 0.5) * 2
  list.forEach(([, , , , , cleared], k) => {
    const [bend, spurs, folds, fields, ragged] = [23, 46, 131, 58, 210].map((turns, i) => rolling(k * 17 + i + 3, turns))
    for (let j = 0, at = k * round * UP * 4; j < UP; j++) {
      const f = j / (UP - 1)
      for (let i = 0; i < round; i++, at += 4) {
        const u = i / round
        // Spurs run down from the crest and lean to one side on their way.
        const lean = u + (bend(u, f * 1.4) - 0.5) * 0.05 * (1.15 - f)
        const side = ridge(spurs(lean + 0.0022, f * 1.3)) - ridge(spurs(lean - 0.0022, f * 1.3)) + 0.7 * (ridge(folds(lean + 0.0011, f * 2.6 + 5)) - ridge(folds(lean - 0.0011, f * 2.6 + 5)))
        data[at] = THREE.MathUtils.clamp(128 + side * [190, 115, 45][Math.min(k, 2)], 0, 255)
        data[at + 3] = 255
        if (hazy) continue
        // Farms lie on the lower half, and on the backs of the spurs more than between them.
        const open = 0.62 * fields(lean, f * 13 + 3) + 0.28 * ragged(u, f * 17) + 0.24 * spurs(lean, f * 0.9)
        data[at + 1] = THREE.MathUtils.clamp((0.5 + (open - 0.93 + cleared * 0.4 - Math.max(0, f - 0.42) * 0.75) * 2.4) * 255, 0, 255)
      }
    }
  })
  return picture(data, round, UP * list.length, false)
}

/** Tree tops seen from afar: each is light at its tip and dark below. */
function treetops() {
  const data = new Uint8Array(GRAIN * GRAIN * 4).fill(70)
  const next = random(11)
  for (let n = 0; n < 3400; n++) {
    // From the top down, so that those in front cover those behind.
    const [x, y] = [Math.floor(next() * GRAIN), GRAIN - Math.floor((n / 3400) * GRAIN)]
    const [tall, light] = [8 + next() * 7, 110 + next() * 130]
    for (let h = 0; h < tall; h++) {
      const wide = Math.round((h / tall) * 2.4)
      for (let s = -wide; s <= wide; s++) {
        const at = ((((y - h + GRAIN * 2) % GRAIN) * GRAIN) + ((x + s + GRAIN) % GRAIN)) * 4
        data[at] = data[at + 1] = data[at + 2] = light * (1 - (0.62 * h) / tall) * (s > 0 ? 0.8 : 1)
      }
    }
  }
  return picture(data, GRAIN, GRAIN, true)
}

/**
 * Wooded mountains one behind the other, with farms cleared on their lower slopes, in one mesh. `share` tells how
 * high they are at a compass bearing, from 0 to 1, or is their crests, and `foot` where they stand. Colours are as they look at noon, times `bright`.
 */
export function mountains(list: readonly Range[], share: ((bearing: number, range?: number) => number) | Crests, foot: number, bright: number, hazy = false) {
  const [position, normal, wood, meadow, place, index]: number[][] = [[], [], [], [], [], []]
  list.forEach(([out, low, high, dark, pale, , air = 0], k) => {
    const crest = typeof share === 'function' ? null : share[k]
    const [n, m] = crest ? [crest.length - 1, k ? 3 : 4] : k ? [360, 3] : [420, 4]
    const [broad, spurs, fine] = [11, 46, 131].map((turns, i) => rolling(k * 17 + (i ? i + 3 : 1), turns))
    const [a, b] = [dark, pale].map((c) => new THREE.Color(c).multiplyScalar(bright))
    const patches = air ? rolling(k * 17 + 9, 80) : null
    const first = position.length / 3
    for (let i = 0; i <= n; i++) {
      const u = crest ? crest[i][0] / 360 : i / n
      // Summits stand apart, with saddles between them.
      const peak = crest ? 0 : THREE.MathUtils.smoothstep(broad(u, 0.5), 0.12, 0.9)
      const h = 60 + (typeof share === 'function' ? low + (high - low) * (0.72 * peak + 0.2 * spurs(u, 0.9) + 0.08 * fine(u, 7.2)) * share(u * 360, k) : share[k][i][1])
      for (let j = 0; j <= m; j++) {
        const f = j / m
        const r = out + f * h * 0.5
        position.push(Math.sin(u * Math.PI * 2) * r, foot - 60 + h * f, -Math.cos(u * Math.PI * 2) * r)
        // All of it is lit alike: the picture holds the light and the shade.
        normal.push(0, 1, 0)
        const tone = patches ? 1 + (patches(u, f * 2.6) - 0.5) * 1.1 * air : 1
        wood.push(a.r * tone, a.g * tone, a.b * tone)
        // Air smooths out the trees on the ranges further off.
        meadow.push(b.r, b.g, b.b, [1, 0.55, 0.25][Math.min(k, 2)] * (1 - air))
        // Trees are as big on every range. Low crests show the lower part of the picture only.
        place.push(u, (k + (0.5 + f * Math.min(1, 0.45 + h / high) * (UP - 1)) / UP) / list.length, (u * Math.round((Math.PI * 2 * out) / 520)), (h * f * 1.12) / 520)
        if (i < n && j < m) {
          const p = first + i * (m + 1) + j
          index.push(p, p + m + 1, p + m + 2, p, p + m + 2, p + 1)
        }
      }
    }
  })
  const geometry = new THREE.BufferGeometry()
  for (const [name, values, size] of [['position', position, 3], ['normal', normal, 3], ['color', wood, 3], ['meadow', meadow, 4], ['place', place, 4]] as const) geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size))
  geometry.setIndex(index)
  const material = new THREE.MeshLambertMaterial({ vertexColors: true })
  const uniforms = { slopes: { value: slopes(list, hazy) }, treetops: { value: treetops() } }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = `attribute vec4 meadow;\nattribute vec4 place;\nvarying vec4 vMeadow;\nvarying vec4 vPlace;\n${shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMeadow = meadow;\nvPlace = place;')}`
    shader.fragmentShader = `uniform sampler2D slopes;\nuniform sampler2D treetops;\nvarying vec4 vMeadow;\nvarying vec4 vPlace;\n${shader.fragmentShader.replace('#include <color_fragment>', `
      vec2 slope = texture2D(slopes, vPlace.xy).rg;
      float tree = texture2D(treetops, vPlace.zw).r;
      float clump = texture2D(treetops, vPlace.zw * vec2(0.25, 0.31)).r;
      // Single dark trees and light ones, which keep their contrast far away.
      float speckle = smoothstep(0.28, 0.62, texture2D(treetops, vPlace.zw * vec2(0.6, 0.72), -1.0).r);
      float hay = texture2D(treetops, vPlace.zw * vec2(0.031, 0.06)).r;
      // Trees stand in ragged edges round the meadows, and here and there on them.
      float open = smoothstep(0.42, 0.62, slope.g + (tree - 0.4) * 0.2 + (clump - 0.4) * 0.24);
      diffuseColor.rgb *= mix(vColor.rgb * mix(1.0, 0.36 + 0.45 * tree + 0.3 * clump + 0.75 * speckle, vMeadow.a), vMeadow.rgb * mix(vec3(0.62, 0.8, 0.6), vec3(1.14, 1.05, 0.9), smoothstep(0.25, 0.65, hay)) * (0.9 + 0.25 * clump), open);
      diffuseColor.rgb *= 0.4 + 1.2 * slope.r;`)}`
  }
  material.customProgramCacheKey = () => 'mountains'
  return { geometry, material }
}
