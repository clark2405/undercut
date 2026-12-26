import * as THREE from 'three'
import { CROWD, crowdTexture, layerOf } from './env-textures'
import type { Builder } from './mesh'
import type { Theme } from './theme'

type Point = readonly [number, number, number]

/** What the people at a circuit wear. */
export interface Fans {
  /** Colours of the team or driver most of them are there for. */
  colors: readonly string[]
  /** How many of them wear those, from 0 to 1. The rest wear what people wear at any race. */
  share: number
}

/** Clothes at a race anywhere: a lot of white, black and navy, and some of every team. */
export const CLOTHES = ['#e9e8e4', '#dcdcd8', '#f1f0ec', '#202226', '#2b2d31', '#17191d', '#24304a', '#33405c', '#5d6a78', '#7f868c', '#b4202a', '#c8323a', '#e0752a', '#2e6d66', '#6a93bb', '#c9b48f', '#8a3f4b']
const SLOTS = 4

/** What one stretch of a row is like. Left out, every seat is taken by people of the usual mix. */
export interface Row {
  /** How many of the seats are taken, from 0 to 1. */
  full?: number
  /** A colour that a share of just this row wears. */
  fans?: THREE.Color
  share?: number
  /** Metres of the picture left out from the feet up, for people who sit on the ground. */
  cut?: number
  /** A part of `addGroup`: `up` is gone for whoever looks down on it, and `down` is there for nobody else. */
  view?: 'up' | 'down'
}

/** Metres a group reaches from front to back, for whoever looks down on it: two behind each other. They are drawn a third larger than life. */
const [DEEP, LARGE] = [1.8, 1.3]
/** What is added to the number a row carries, to tell the two drawings of a group apart. */
export const VIEWS = { up: 200, down: 400 }

const WHITE = new THREE.Color('#ffffff')
const SEATS = CROWD.metres * 2

/**
 * People side by side from a to b, seen from the front and the back. c and d are over b and a, and further
 * back, so that the row covers its seats from above too. `u` is metres along the row, and what stands there is always the same.
 */
export function addRow(crowd: Builder, a: Point, b: Point, c: Point, d: Point, from: number, long: number, seed: number, { full = 1, fans, share = 0, cut = 0, view }: Row = {}) {
  const row = seed % CROWD.rows
  // Each row starts somewhere else in the endless line of people, a whole number of seats further on.
  const u = from / CROWD.metres + ((seed * 7) % 977) / SEATS
  const v = u + long / CROWD.metres
  const [v0, v1] = [1 - (row + 1 - cut / CROWD.tall) / CROWD.rows + 0.002, 1 - row / CROWD.rows - 0.004]
  // Two numbers in one: empty seats in hundredths, and behind the point the share of fans.
  // It stays clear of whole numbers, which come out a hair too low here and there.
  crowd.kind = (view ? VIEWS[view] : 0) + Math.round((1 - full) * 100) + 0.02 + (fans ? Math.min(share, 1) * 0.96 : 0)
  crowd.quad(a, b, c, d, fans ?? WHITE, [u, v0, v, v0, v, v1, u, v1])
  crowd.kind = 0.02
}

/**
 * A few people on open ground from a to b, on the right of whoever they look at. `lean` is the way to their backs, a
 * metre long, and `rise` how much the ground climbs that way. From above, where an upright picture is no more than a
 * bar, they are drawn a second time, as heads, shoulders and legs on the ground.
 */
export function addGroup(crowd: Builder, a: Point, b: Point, [bx, bz]: readonly [number, number], rise: number, back: number, seed: number, who: Row = {}) {
  const tall = CROWD.tall - (who.cut ?? 0)
  const long = Math.hypot(b[0] - a[0], b[2] - a[2])
  addRow(crowd, a, b, [b[0] + bx * back, b[1] + tall, b[2] + bz * back], [a[0] + bx * back, a[1] + tall, a[2] + bz * back], 0, long, seed, { ...who, view: 'up' })
  // Groups side by side never lie at quite the same height.
  const up = tall * 0.5 + (seed % 16) * 0.01
  const p = (q: Point, r: Point, off: number): Point => {
    const f = -(LARGE - 1) / 2
    return [q[0] + (r[0] - q[0]) * f + bx * off, q[1] + (r[1] - q[1]) * f + rise * off + up, q[2] + (r[2] - q[2]) * f + bz * off]
  }
  const [front, last] = [-DEEP * LARGE * 0.5, DEEP * LARGE * 0.5]
  addRow(crowd, p(a, b, front), p(b, a, front), p(b, a, last), p(a, b, last), 0, long, seed, { ...who, view: 'down' })
}

/** One bank of seats without a walkway in it. */
export interface Deck {
  /** Slices it is cut into, and metres along from its start to each of them. */
  slices: number
  along: (i: number) => number
  /** A place at slice `i`, which may lie between two, metres back from the first row and metres up from its floor. */
  at: (i: number, back: number, up: number) => Point
  rows: number
  /** Metres from one row to the next, back and up. */
  step: number
  rise: (row: number) => number
  seat: (along: number, row: number) => THREE.Color
  floor: THREE.Color
  /** Slices between two flights of stairs, and the colour of those. */
  stairs: number
  stair: THREE.Color
  /** Who sits in a row, `along` metres from the start. */
  people: (row: number, along: number) => Row
  next: () => number
}

/** Metres between points on a line and the straight way from its first to its last. */
const bend = (at: (i: number) => Point, a: number, b: number) => {
  const [p, q] = [at(a), at(b)]
  const [dx, dz] = [q[0] - p[0], q[2] - p[2]]
  const long = Math.hypot(dx, dz) || 1
  let most = 0
  for (let i = a + 1; i < b; i++) {
    const r = at(i)
    const f = (i - a) / (b - a)
    most = Math.max(most, Math.abs((r[0] - p[0]) * dz - (r[2] - p[2]) * dx) / long, Math.abs(r[1] - p[1] - (q[1] - p[1]) * f))
  }
  return most
}

/**
 * Seats, stairs and a crowd. A row is one leaning strip of seats and one of people, as long as the stand runs
 * straight between two flights of stairs. What lies under them is a single slope.
 */
export function addDeck(out: Builder, crowd: Builder, { slices, along, at, rows, step, rise, seat, floor, stairs, stair, people, next }: Deck) {
  const seeds = Array.from({ length: rows }, () => Math.floor(next() * 4096))
  const deep = rows * step
  const seats = layerOf('seats')
  const plain = layerOf('plain')
  for (let from = 0; from < slices; from += stairs) {
    const last = Math.min(from + stairs, slices)
    const long = along(last) - along(from)
    // The flight of stairs at its start, half of it on this side.
    const gap = Math.min(0.2, 1.1 / long) * (last - from)
    const cuts = [from + gap]
    const straight = bend((i) => at(i, deep / 2, 0), from, last) < 0.22
    if (!straight) for (let i = from + 1; i < last; i++) cuts.push(i)
    cuts.push(last)
    out.kind = plain
    out.quad(at(from, 0, 0.42), at(from + gap, 0, 0.42), at(from + gap, deep, rise(rows) + 0.42), at(from, deep, rise(rows) + 0.42), stair)
    for (let k = 0; k + 1 < cuts.length; k++) {
      const [a, b] = [cuts[k], cuts[k + 1]]
      out.kind = plain
      const middle = rows >> 1
      for (const [r, q] of [[0, middle], [middle, rows]]) out.quad(at(a, r * step, rise(r)), at(b, r * step, rise(r)), at(b, q * step, rise(q)), at(a, q * step, rise(q)), floor)
      const [m, n] = [along(a), along(b)]
      const who = [m, n - m] as const
      for (let r = 0; r < rows; r++) {
        const [back, up] = [r * step, rise(r)]
        out.kind = seats
        // Seats of one colour next to each other are one strip.
        let i = a
        while (i < b) {
          const color = seat(along((i + Math.min(Math.floor(i) + 1, b)) / 2), r / rows)
          let j = Math.min(Math.floor(i) + 1, b)
          while (j < b && seat(along((j + Math.min(j + 1, b)) / 2), r / rows) === color) j = Math.min(j + 1, b)
          const [u, v] = [along(i) / 2, along(j) / 2]
          out.quad(at(i, back + step * 0.42, up), at(j, back + step * 0.42, up), at(j, back + step * 0.78, up + 0.86), at(i, back + step * 0.78, up + 0.86), color, [u, 0, v, 0, v, 1, u, 1])
          i = j
        }
        addRow(crowd, at(a, back + step * 0.12, up), at(b, back + step * 0.12, up), at(b, back + step * 0.72, up + CROWD.tall), at(a, back + step * 0.72, up + CROWD.tall), who[0], who[1], seeds[r], people(r, (m + n) / 2))
      }
    }
  }
  out.kind = plain
}

const HASH = `
  float crowdRoll(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`

/** Shadows of the crowd: who is drawn for a look from above lies flat on the ground, and has one already. */
export function crowdShadow() {
  const material = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float kind;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nif (kind > 400.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);')
  }
  material.customProgramCacheKey = () => 'crowd-shadow'
  return material
}

/** People as drawings of who sits there, coloured one by one, so that no two stretches of a stand look the same. */
export function crowdMaterial(theme: Theme, fans?: Fans) {
  const material = new THREE.MeshStandardMaterial({ map: crowdTexture(), vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.45, alphaToCoverage: true, roughness: 0.95 })
  const wear = CLOTHES.map((hex) => new THREE.Color(hex))
  const theirs = Array.from({ length: SLOTS }, (_, i) => new THREE.Color(fans?.colors.length ? fans.colors[i % fans.colors.length] : '#ffffff'))
  const share = fans?.colors.length ? fans.share : 0
  const mean = (list: THREE.Color[]) => list.reduce((sum, c) => sum.add(c), new THREE.Color(0, 0, 0)).multiplyScalar(1 / list.length)
  const uniforms = { wear: { value: wear }, theirs: { value: theirs }, share: { value: share }, usual: { value: mean(wear).lerp(mean(theirs), share) }, lit: { value: theme.sky === 'night' ? 0.42 : 0.68 } }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float kind;\nvarying float vKind;\nvarying vec3 vEye;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = kind;\nvEye = cameraPosition - (modelMatrix * vec4(position, 1.0)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_pars_fragment>', `#include <color_pars_fragment>
        varying float vKind;
        varying vec3 vEye;
        uniform vec3 wear[${CLOTHES.length}];
        uniform vec3 theirs[${SLOTS}];
        uniform vec3 usual;
        uniform float share;
        uniform float lit;${HASH}
        // What the people in one block of seats wear. A block is one person close by, and more of them further off.
        vec3 clothes(vec2 who, float level) {
          float roll = crowdRoll(who + 0.37);
          float own = max(0.0, (fract(vKind) - 0.03) / 0.95);
          vec3 c = wear[int(crowdRoll(who.yx + 7.1) * ${CLOTHES.length}.0)];
          if (roll < share) c = theirs[int(crowdRoll(who + 19.7) * ${SLOTS}.0)];
          if (roll > 1.0 - own) c = vColor.rgb;
          c *= 0.8 + 0.4 * crowdRoll(who * 1.7 + 3.3);
          return mix(mix(usual, vColor.rgb, own), c, pow(0.86, level));
        }
        // One person seen from above, in metres from the middle of the place, the way they look being down: how much
        // of clothes, skin and dark there is.
        vec4 above(vec2 at, vec2 who, float blur) {
          float a = (crowdRoll(who + 5.3) - 0.5) * 1.3;
          at -= vec2((crowdRoll(who + 11.9) - 0.5) * 0.12, 0.2 + (crowdRoll(who + 23.1) - 0.5) * 0.3);
          at = mat2(cos(a), -sin(a), sin(a), cos(a)) * at;
          float soft = max(blur, 0.012);
          // From far off everybody is a little wider, or they would be gone between two dots of the picture.
          float body = 1.0 - smoothstep(-soft, soft, length(at / vec2(1.0, 0.62)) - 0.215 - blur * 0.25);
          vec2 knee = vec2(abs(at.x) - 0.09, max(abs(at.y + 0.28) - 0.24, 0.0));
          float legs = 1.0 - smoothstep(-soft, soft, length(knee) - 0.065 - blur * 0.2);
          float head = 1.0 - smoothstep(-soft, soft, length(at + vec2(0.0, 0.03)) - 0.105 - blur * 0.1);
          float hat = crowdRoll(who + 31.7);
          vec3 c = mix(crowdRoll(who + 47.0) < 0.35 ? vec3(0.0, 0.8, 0.0) : vec3(0.0, 0.0, 0.9), vec3(0.85, 0.0, 0.0), body);
          c = mix(c, hat < 0.4 ? vec3(1.0, 0.0, 0.0) : hat < 0.5 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0), head);
          return vec4(c, max(max(body, legs), head));
        }`)
      .replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>', `
        float seat = vMapUv.x * ${SEATS}.0;
        float line = floor(vMapUv.y * ${CROWD.rows}.0) + floor(vMapUv.x * 0.031) * 5.0;
        float level = max(0.0, log2(max(fwidth(seat), 1e-4) * 1.3));
        float whole = floor(level);
        float wide = exp2(whole);
        vec2 who = vec2(floor(seat / wide), line + whole * 11.0);
        vec4 body = texture2D(map, vMapUv);
        float view = floor(vKind / 200.0);
        float kinds = vKind - view * 200.0;
        float shade = mix(0.42, 1.0, smoothstep(0.1, 0.62, fract(vMapUv.y * ${CROWD.rows}.0)));
        if (view > 0.5) {
          vec2 place = vec2(floor(seat), line);
          // One after the other goes over from one drawing to the other as the camera climbs.
          bool high = normalize(vEye).y > 0.32 + 0.16 * crowdRoll(place + 53.0);
          if (high != view > 1.5) discard;
          if (high) {
            float back = fract(vMapUv.y * ${CROWD.rows}.0) * 2.0;
            line += floor(back) * 23.0;
            body = above((vec2(fract(seat), fract(back)) - 0.5) * vec2(0.5, ${(DEEP / 2).toFixed(1)}), vec2(floor(seat), line), fwidth(seat) * 0.25);
            shade = 0.9;
          }
        }
        vec3 shirt = mix(clothes(who, whole), clothes(vec2(floor(seat / wide / 2.0), line + whole * 11.0 + 11.0), whole + 1.0), fract(level));
        float one = crowdRoll(vec2(floor(seat), line) + 41.0);
        float close = 1.0 - smoothstep(0.0, 2.0, level);
        vec3 skin = mix(vec3(0.47, 0.27, 0.17), mix(vec3(0.62, 0.4, 0.27), vec3(0.16, 0.075, 0.04), one * one), close);
        float two = crowdRoll(vec2(floor(seat), line) + 83.0);
        vec3 dark = mix(vec3(0.05, 0.045, 0.045), mix(vec3(0.02, 0.016, 0.014), two > 0.8 ? vec3(0.3, 0.27, 0.22) : vec3(0.07, 0.085, 0.12), two), close);
        diffuseColor.rgb = (body.r * shirt + body.g * skin + body.b * dark) / max(body.a, 0.2);
        // Knees and feet are in the shade of the row in front.
        diffuseColor.rgb *= shade * lit;
        // Empty seats, one by one, and from far off in patches that fade away.
        diffuseColor.a = body.a * step(floor(kinds) * 0.01 * pow(0.8, whole), crowdRoll(who + 61.0));`)
      // They sit in the open and not flat against a wall, so light from above reaches them whichever way they look.
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nvec3 sky = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;\nnormal = vKind > 400.0 ? sky : normalize(normal * 0.75 + sky);')
  }
  material.customProgramCacheKey = () => 'crowd'
  return material
}
