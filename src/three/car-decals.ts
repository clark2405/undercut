import * as THREE from 'three'
import { ASPECT, BADGE, type CellId, cellOf, crestOf, isBig, isTall, SERIES_PARTNER, sponsorsOf } from './car-brands'
import { CAB } from './cockpit-shape'

/** Parts that carry something drawn by the shader. The number travels with every point of the part. */
export const MARKS = {
  none: 0, nose: 1, cover: 2, helmet: 3, pod: 4, frontWing: 5, frontEnd: 6, rearWing: 7, rearEnd: 8, halo: 9, mirror: 10, side: 11, board: 12, lamp: 13, fin: 14, dash: 15, grip: 16, sleeve: 17, lid: 18,
  /** What only the driver and the camera on the airbox see. */
  inside: 19,
} as const
export type Mark = keyof typeof MARKS

type V3 = [x: number, y: number, z: number]
/**
 * Which brand goes there: the two biggest, the title again, that same one with its symbol above its name,
 * a partner by rank, the one the whole series shares, or that one's badge.
 */
type Slot = 'cover' | 'pod' | 'title' | 'crest' | 'series' | 'badge' | number

interface Place {
  part: Mark
  slot: Slot
  /** Another one for the car's right. */
  right?: Slot
  /** Roughly where the middle goes, on the car's left or on its centre line. It is then dropped onto the bodywork. */
  at: V3
  /** The way it faces, more or less. */
  out: V3
  /** The way it reads. Places on both sides turn this round on the right, so the text never comes out backwards. */
  read: V3
  /** Length in metres. */
  wide: number
  /** Height in metres, for a name that is stretched because it is only seen at a low angle. */
  tall?: number
  /** How far the ends of the line drop, in metres, to follow a bend. */
  bow?: number
  /** The zone underneath, which decides the ink. */
  on: string
  /** On the centre line, so there is only one. */
  single?: boolean
  /** Left out on a car with a drawn livery, which brings its own names there. */
  spare?: boolean
}

const BACK: V3 = [0, 0, -1]
/** Reads the right way up for the camera on the airbox. */
const AWAY: V3 = [-1, 0, 0]

/** Where the brands go. The biggest spaces are the engine cover, the sidepods and the rear wing, as on the real cars. */
export function placesFor(old: boolean, front: number): Place[] {
  const rear = -front
  const post = rear - 0.24
  const cab = front + CAB
  const mouth = front - 1.4
  const span = old ? 1 : 0.95
  const nose = front + (old ? 1.16 : 1.1)
  const places: Place[] = [
    { part: 'cover', slot: 'cover', at: [0.2, old ? 0.745 : 0.735, front - (old ? 2.95 : 2.86)], out: [1, 0.3, 0], read: [0, -0.16, -1], wide: old ? 0.76 : 0.7, on: 'cover' },
    { part: 'pod', slot: 'pod', at: [old ? 0.76 : 0.68, old ? 0.45 : 0.49, mouth - (old ? 0.44 : 0.42)], out: [1, 0.1, 0], read: BACK, wide: old ? 0.68 : 0.62, on: 'sidepod' },
    { part: 'fin', slot: 5, at: [0.004, old ? 0.85 : 0.8, -front + (old ? 0.3 : 0.42)], out: [1, 0, 0], read: [0, -0.12, -1], wide: old ? 0.34 : 0.26, on: 'fin' },
    { part: 'cover', slot: 4, at: [0.13, 0.88, cab - 2.195], out: [1, 0.1, 0], read: [0, 0, -1], wide: 0.17, on: 'airbox' },
    { part: 'pod', slot: 2, at: [0.6, old ? 0.36 : 0.38, mouth - (old ? 1.32 : 1.2)], out: [1, 0.7, 0], read: [0, -0.3, -1], wide: old ? 0.36 : 0.3, on: 'sidepodRear' },
    // On the slope behind the cooling slots, for a camera that follows the car.
    { part: 'pod', slot: 3, at: [old ? 0.46 : 0.415, 0.55, mouth - (old ? 1.1 : 1.04)], out: [0.15, 1, -0.4], read: [-1, 0, 0], wide: old ? 0.33 : 0.26, on: 'sidepodRear' },
    { part: 'nose', slot: 4, at: [0.3, 0.42, front - 0.98], out: [1, 0, 0], read: BACK, wide: 0.52, on: 'chassis' },
    { part: 'nose', slot: 'title', at: [0, 0.6, front - 0.12], out: [0, 1, 0.2], read: [1, 0, 0], wide: 0.29, on: 'noseStripe', single: true },
    { part: 'nose', slot: 'crest', at: [0, 0.65, cab - 0.995], out: [0, 1, 0.1], read: AWAY, wide: 0.36, tall: 0.31, on: 'chassis', single: true },
    { part: 'nose', slot: 1, at: [0, 0.36, front + 0.56], out: [0, 1, 0.5], read: [1, 0, 0], wide: 0.17, on: 'noseStripe', single: true },
    { part: 'nose', slot: 5, at: [0.2, 0.335, front + 0.32], out: [1, 0.1, 0], read: [0, 0.2, -1], wide: 0.42, on: 'nose' },
    { part: 'side', slot: 3, at: [0.3, 0.68, cab - 1.78], out: [1, 0.2, 0], read: [0, 0.13, -1], wide: 0.33, on: 'chassis' },
    { part: 'halo', slot: 'series', at: [0.3, 0.865, cab - 1.75], out: [1, 0, 0], read: [0, -0.1, -1], wide: 0.16, on: 'halo' },
    // Along the hoop, following its bend: two names on each side of a badge, all in the picture on an upright phone.
    { part: 'halo', slot: 'badge', at: [0, 0.91, cab - 1.34], out: [0, 0.8, -0.6], read: AWAY, wide: 0.115, tall: 0.066, on: 'halo', single: true },
    { part: 'halo', slot: 0, right: 2, at: [0.146, 0.907, cab - 1.39], out: [-0.4, 0.8, -0.44], read: [-0.8, 0, 0.6], wide: 0.146, tall: 0.04, bow: 0.01, on: 'halo' },
    { part: 'halo', slot: 1, right: 3, at: [0.229, 0.887, cab - 1.536], out: [-0.55, 0.8, -0.21], read: [-0.36, 0.06, 0.93], wide: 0.138, tall: 0.04, bow: 0.01, on: 'halo' },
    { part: 'mirror', slot: 6, at: [0.565, 0.743, front - 1.0], out: [0, 0.3, 1], read: [1, 0, 0], wide: 0.13, on: 'chassis' },
    { part: 'frontWing', slot: 'title', at: [0.46, old ? 0.195 : 0.15, nose - (old ? 0.27 : 0.32)], out: [0, 1, 0.4], read: [1, 0, -0.2], wide: old ? 0.36 : 0.4, on: 'frontWing' },
    { part: 'frontEnd', slot: 2, at: [span, old ? 0.24 : 0.15, nose - (old ? 0.52 : 0.46)], out: [1, 0, 0], read: BACK, wide: 0.32, on: 'frontWingEnds' },
    { part: 'rearWing', slot: 'title', at: [0, old ? 0.935 : 0.94, post - (old ? 0.318 : 0.402)], out: [0, -0.8, -0.7], read: [-1, 0, 0], wide: old ? 0.74 : 0.76, on: 'rearWing', single: true },
    { part: 'rearWing', slot: 'title', at: [0, 0.915, post - (old ? 0.3 : 0.385)], out: [0, 0.7, 0.8], read: [1, 0, 0], wide: old ? 0.76 : 0.72, on: 'rearWing', single: true },
    { part: 'rearEnd', slot: 1, at: [0.5, old ? 0.66 : 0.72, post - (old ? 0.16 : 0.2)], out: [1, 0, 0], read: BACK, wide: old ? 0.29 : 0.4, on: 'rearWingEnds' },
    { part: 'rearEnd', slot: 3, at: [0.5, old ? 0.55 : 0.6, post - (old ? 0.17 : 0.2)], out: [1, 0, 0], read: BACK, wide: old ? 0.2 : 0.3, on: 'rearWingEnds' },
    // Only the older cars have fins over the front wheels.
    ...(old ? [{ part: 'lid', slot: 'crest', at: [0.66, 0.67, front - 0.02], out: [-1, 0, 0], read: [0, 0, 1], wide: 0.13, tall: 0.075, on: 'carbon' } satisfies Place] : [{ part: 'board', slot: 5, at: [0.8, 0.17, front - 0.95], out: [1, 0, 0], read: BACK, wide: 0.3, on: 'carbon' } satisfies Place]),
  ]
  // Names on the sides and on the ends of the wings come with a drawn livery. Those read from above stay.
  const sides: Mark[] = ['cover', 'pod', 'fin', 'nose', 'side', 'frontWing', 'frontEnd', 'rearEnd']
  return places.map((place) => ({ ...place, spare: sides.includes(place.part) && (Math.abs(place.out[0]) > 0.9 || place.part === 'frontWing') }))
}

/** A place once it lies on the bodywork. `u` and `v` point along and up the text, scaled so that its edges are at 1. */
export interface Decal extends Place {
  centre: V3
  u: V3
  v: V3
  normal: V3
  /** Share of the test points that landed on the part, and the furthest any of them lies off the flat of the text, in metres. */
  hit: number
  bend: number
}

/**
 * Lays each place on the model. Rays along `out` find the surface, their average gives the slope,
 * and the text is then projected straight at it, which keeps the letters from stretching.
 */
export function layDecals(geometry: THREE.BufferGeometry, places: Place[]): Decal[] {
  const [position, bake, index] = [geometry.getAttribute('position'), geometry.getAttribute('bake'), geometry.index!]
  const corner = (i: number) => new THREE.Vector3().fromBufferAttribute(position, index.getX(i))
  const byPart = new Map<number, THREE.Triangle[]>()
  for (let i = 0; i < index.count; i += 3) {
    const mark = bake.getY(index.getX(i))
    if (!mark) continue
    if (!byPart.has(mark)) byPart.set(mark, [])
    byPart.get(mark)!.push(new THREE.Triangle(corner(i), corner(i + 1), corner(i + 2)))
  }
  const ray = new THREE.Ray()
  return places.map((place) => {
    const triangles = byPart.get(MARKS[place.part]) ?? []
    const read = new THREE.Vector3(...place.read).normalize()
    const tall = place.tall ?? place.wide / ASPECT
    const [centre, normal] = [new THREE.Vector3(...place.at), new THREE.Vector3(...place.out).normalize()]
    const [u, v] = [new THREE.Vector3(), new THREE.Vector3()]
    let [hit, bend] = [0, 0]
    // The second pass aims along the slope that the first one found.
    for (let pass = 0; pass < 2; pass++) {
      u.copy(read).addScaledVector(normal, -read.dot(normal)).normalize()
      v.crossVectors(normal, u)
      const [found, slope] = [[] as THREE.Vector3[], new THREE.Vector3()]
      let tries = 0
      for (let i = -4; i <= 4; i++) {
        for (const j of [-0.8, 0, 0.8]) {
          tries++
          ray.origin.copy(centre).addScaledVector(u, (i / 4) * place.wide * 0.48).addScaledVector(v, (j * tall) / 2).addScaledVector(normal, 0.25)
          ray.direction.copy(normal).negate()
          let near: { at: THREE.Vector3; triangle: THREE.Triangle } | undefined
          for (const triangle of triangles) {
            const at = ray.intersectTriangle(triangle.a, triangle.b, triangle.c, true, new THREE.Vector3())
            // Anything further in is the far side of the car.
            if (at && at.distanceTo(ray.origin) < 0.4 && (!near || at.distanceTo(ray.origin) < near.at.distanceTo(ray.origin))) near = { at, triangle }
          }
          if (!near) continue
          found.push(near.at)
          slope.add(near.triangle.getNormal(new THREE.Vector3()))
        }
      }
      hit = found.length / tries
      if (!found.length) break
      const middle = found.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(found.length)
      centre.addScaledVector(normal, middle.sub(centre).dot(normal))
      if (pass === 0) normal.copy(slope.normalize())
      else bend = Math.max(...found.map((p) => Math.abs(p.clone().sub(centre).dot(normal))))
    }
    return {
      ...place, centre: centre.toArray(), normal: normal.toArray(), hit, bend,
      u: u.multiplyScalar(2 / place.wide).toArray(), v: v.multiplyScalar(2 / tall).toArray(),
    }
  })
}

/** The brand each place on a team's car gets, on the car's left or right. */
export function brandsAt(places: Place[], team: string, side: 0 | 1 = 0): CellId[] {
  const { title, partners, big } = sponsorsOf(team)
  return places.map((place) => {
    const slot = side ? place.right ?? place.slot : place.slot
    if (slot === 'series') return SERIES_PARTNER
    if (slot === 'badge') return BADGE
    if (slot === 'crest') return crestOf(title)
    if (slot === 'title' || slot === big) return title
    return partners[(typeof slot === 'number' ? slot : 0) % partners.length]
  })
}

const luminance = (c: THREE.Color) => {
  const { r, g, b } = c
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
/** How well one colour reads on another, from 1 to 21. */
export const contrast = (a: THREE.Color, b: THREE.Color) => {
  const [p, q] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (p + 0.05) / (q + 0.05)
}

/**
 * The two colours of a brand on a certain paint. The ink is white or near black, whichever reads
 * better, with a slight lean to white because most of the real cars use it. The second colour comes from the car's own trim.
 */
export function inksOn(paint: THREE.Color, trims: THREE.Color[]): { ink: THREE.Color; second: THREE.Color } {
  const [light, dark] = [new THREE.Color('#f4f5f6'), new THREE.Color('#0c0d10')]
  const ink = contrast(light, paint) * 1.7 > contrast(dark, paint) ? light : dark
  const apart = (c: THREE.Color) => Math.min(contrast(c, paint), 1 + 6 * Math.hypot(c.r - ink.r, c.g - ink.g, c.b - ink.b))
  const best = trims.filter((c) => contrast(c, paint) > 1.9).sort((a, b) => apart(b) - apart(a))[0]
  return { ink, second: best ?? ink }
}

/** The badge brings its own colours, the same on every car. */
const BADGE_INKS = { ink: new THREE.Color('#f7f8f8'), second: new THREE.Color('#2456c9') }

/** Per car one row, and per place four texels: ink and cell, then second colour, for the left and again for the right. */
export function decalTexture(decals: Decal[], teams: string[], paintOf: (car: number, zone: string, side: 0 | 1) => THREE.Color, trimsOf: (car: number) => THREE.Color[]): THREE.DataTexture {
  const data = new Float32Array(decals.length * 16 * teams.length)
  teams.forEach((team, car) => {
    const brands = [brandsAt(decals, team, 0), brandsAt(decals, team, 1)]
    const trims = trimsOf(car)
    decals.forEach((decal, k) => {
      for (const side of [0, 1] as const) {
        const brand = brands[side][k]
        const { ink, second } = brand === BADGE ? BADGE_INKS : inksOn(paintOf(car, decal.on, side), trims)
        const at = ((car * decals.length + k) * 2 + side) * 8
        const [u, v] = cellOf(brand)
        ink.toArray(data, at)
        data[at + 3] = u
        second.toArray(data, at + 4)
        // The kind of cell travels in the whole part.
        data[at + 7] = v + (brand === BADGE ? 3 : isTall(brand) ? 2 : isBig(brand) ? 1 : 0)
      }
    })
  })
  const texture = new THREE.DataTexture(data, decals.length * 4, teams.length, THREE.RGBAFormat, THREE.FloatType)
  texture.needsUpdate = true
  return texture
}

const vec = (v: V3) => `vec3(${v.map((n) => n.toFixed(5)).join(', ')})`

/** The shader code that draws them. Only the places on the part being drawn are looked at, and their gradients are worked out up front. */
export function decalShader(decals: Decal[]): string {
  const size = (id: CellId) => `vec2(${cellOf(id).slice(2).map((n) => n.toFixed(6)).join(', ')})`
  const parts = [...new Set(decals.map((d) => d.part))]
  const tests = parts.map((part) => `${decals.map((d, k) => ({ d, k })).filter(({ d }) => d.part === part).map(({ d, k }) =>
    `      decal(${k}, ${vec(d.centre)}, ${vec(d.u)}, ${vec(d.v)}, ${vec(d.normal)}, ${((2 * (d.bow ?? 0)) / (d.tall ?? d.wide / ASPECT)).toFixed(3)}, ${d.single ? 'false' : 'true'}, ${d.spare ? 'true' : 'false'});`).join('\n')}`)
  return /* glsl */ `
    uniform sampler2D brandInk; uniform highp sampler2D brandUse;
    vec3 decalInk, decalDx, decalDy; float decalShow, decalKeep;
    void decal(int k, vec3 centre, vec3 u, vec3 v, vec3 out_, float bow, bool both, bool spare) {
      if (spare && vLayer.x >= 0.0) return;
      float side = both && vPlace.x < 0.0 ? -1.0 : 1.0;
      vec3 turn = vec3(side, 1.0, 1.0), at = vPlace * turn - centre;
      // On the right everything is mirrored, so the text turns round to read the right way.
      vec2 q = vec2(dot(at, u) * side, dot(at, v));
      q.y += bow * q.x * q.x;
      if (abs(q.x) > 1.0 || abs(q.y) > 1.0 || dot(normalize(vShape) * turn, out_) < 0.3) return;
      int x = k * 4 + (side < 0.0 ? 2 : 0), row = int(vCar.x + 0.5);
      vec4 one = texelFetch(brandUse, ivec2(x, row), 0), two = texelFetch(brandUse, ivec2(x + 1, row), 0);
      vec2 size = two.a >= 2.0 ? ${size(BADGE)} : two.a >= 1.0 ? ${size('velmoora')} : ${size('chronavel')};
      vec2 dx = vec2(dot(decalDx * turn, u) * side, dot(decalDx * turn, v)), dy = vec2(dot(decalDy * turn, u) * side, dot(decalDy * turn, v));
      vec2 drawn = textureGrad(brandInk, vec2(one.a, fract(two.a)) + q * size, dx * size, dy * size).rg;
      decalInk = mix(one.rgb, two.rgb, clamp(drawn.g / max(drawn.r, 0.01), 0.0, 1.0));
      decalShow = drawn.r;
      decalKeep = step(3.0, two.a);
    }
    void decals(float part) {
      decalInk = vec3(0.0); decalShow = 0.0; decalKeep = 0.0; decalDx = dFdx(vPlace); decalDy = dFdy(vPlace);
${parts.map((part, i) => `      ${i ? 'else ' : ''}if (abs(part - ${MARKS[part].toFixed(1)}) < 0.5) {\n${tests[i]}\n      }`).join('\n')}
    }`
}
