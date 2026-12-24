import * as THREE from 'three'

type Tint = THREE.ColorRepresentation
/** The way a flat thing faces in its own frame. */
export type Face = 'front' | 'back' | 'left' | 'right' | 'up' | 'down'

const FACES: Record<Face, [across: THREE.Vector3, up: THREE.Vector3]> = {
  front: [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)],
  back: [new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0)],
  right: [new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0)],
  left: [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)],
  up: [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1)],
  down: [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)],
}

/** Writes triangles straight into lists: a paddock has thousands of boxes, too many for a geometry each. */
class Sheet {
  protected readonly position: number[] = []
  protected readonly normal: number[] = []
  protected frame = new THREE.Matrix4()
  private readonly p = new THREE.Vector3()
  private readonly n = new THREE.Vector3()

  within(frame: THREE.Matrix4): this {
    this.frame = frame
    return this
  }

  get triangles() {
    return this.position.length / 9
  }

  protected point(x: number, y: number, z: number, nx: number, ny: number, nz: number) {
    const { p, n, frame } = this
    p.set(x, y, z).applyMatrix4(frame).toArray(this.position, this.position.length)
    n.set(nx, ny, nz).transformDirection(frame).toArray(this.normal, this.normal.length)
  }

  protected base() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3))
    return g
  }
}

/** Solid things, each in one colour. Sizes in metres; boxes are given by the middle of their foot. */
export class Mason extends Sheet {
  private readonly color: number[] = []
  private readonly tint = new THREE.Color()

  private corner(p: number[], n: number[]) {
    this.point(p[0], p[1], p[2], n[0], n[1], n[2])
    this.color.push(this.tint.r, this.tint.g, this.tint.b)
  }

  /** Four corners in order, seen anticlockwise from the side it faces. The last two may be one point. */
  quad(a: number[], b: number[], c: number[], d: number[], color: Tint): this {
    this.tint.set(color)
    const [e, f] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]]
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]
    for (const p of c === d ? [a, b, c] : [a, b, c, a, c, d]) this.corner(p, n)
    return this
  }

  /** The same with a direction for each corner, so that round things look round. */
  private round(four: number[][], ways: number[][], color: Tint) {
    this.tint.set(color)
    for (const i of four[2] === four[3] ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]) this.corner(four[i], ways[i])
  }

  /** `under` draws the bottom too, for things that hang over people's heads. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: Tint, under = false): this {
    const [l, r, t, k, f] = [x - w / 2, x + w / 2, y + h, z - d / 2, z + d / 2]
    this.quad([l, y, f], [r, y, f], [r, t, f], [l, t, f], color)
    this.quad([r, y, k], [l, y, k], [l, t, k], [r, t, k], color)
    this.quad([r, y, f], [r, y, k], [r, t, k], [r, t, f], color)
    this.quad([l, y, k], [l, y, f], [l, t, f], [l, t, k], color)
    this.quad([l, t, f], [r, t, f], [r, t, k], [l, t, k], color)
    if (under) this.quad([l, y, k], [r, y, k], [r, y, f], [l, y, f], color)
    return this
  }

  /** A round thing standing up, or lying along x when `lying`. Narrower at the top with `top`. */
  drum(x: number, y: number, z: number, r: number, h: number, color: Tint, { sides = 8, top = r, lying = false, cap = color as Tint | null } = {}): this {
    const at = (a: number, up: number, rad: number) => {
      const [c, s] = [Math.cos(a) * rad, Math.sin(a) * rad]
      return lying ? [x + up - h / 2, y + c, z + s] : [x + s, y + up, z + c]
    }
    for (let i = 0; i < sides; i++) {
      const [a, b] = [(i / sides) * Math.PI * 2, ((i + 1) / sides) * Math.PI * 2]
      const way = (t: number) => (lying ? [0, Math.cos(t), Math.sin(t)] : [Math.sin(t), (r - top) / h, Math.cos(t)])
      this.round([at(a, 0, r), at(b, 0, r), at(b, h, top), at(a, h, top)], [way(a), way(b), way(b), way(a)], color)
      if (cap === null) continue
      this.tint.set(cap)
      const ends: [number, number][] = lying ? [[h, 1], [0, -1]] : top > 0.02 ? [[h, 1]] : []
      for (const [up, way] of ends) {
        const n = lying ? [way, 0, 0] : [0, way, 0]
        const rad = up ? top : r
        for (const p of way > 0 ? [at(0, up, 0), at(a, up, rad), at(b, up, rad)] : [at(0, up, 0), at(b, up, rad), at(a, up, rad)]) this.corner(p, n)
      }
    }
    return this
  }

  /** A roof that rises to a point, or to a ridge along x when `ridge` is longer than 0. */
  tent(x: number, y: number, z: number, w: number, d: number, rise: number, color: Tint, ridge = 0): this {
    const [l, r, k, f] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2]
    const [p, q] = [[x - ridge / 2, y + rise, z], [x + ridge / 2, y + rise, z]]
    this.quad([l, y, f], [r, y, f], q, p, color)
    this.quad([r, y, k], [l, y, k], p, q, color)
    this.quad([r, y, f], [r, y, k], q, q, color)
    this.quad([l, y, k], [l, y, f], p, p, color)
    this.quad([l, y, k], [r, y, k], [r, y, f], [l, y, f], color)
    return this
  }

  /** A clipped bush, no two alike. */
  bush(x: number, y: number, z: number, r: number, color: Tint): this {
    const n = 6
    const heart = [x, y + r * 0.8, z]
    const at = (i: number, up: number, wide: number) => {
      const a = ((i % n) / n) * Math.PI * 2 + x + up
      const k = r * wide * (0.86 + 0.24 * Math.abs(Math.sin((i % n) * 2.3 + z * 3 + up * 5)))
      return [x + Math.sin(a) * k, y + r * up, z + Math.cos(a) * k]
    }
    const way = (p: number[]) => p.map((v, i) => v - heart[i])
    const top = [x, y + r * 1.85, z]
    for (let i = 0; i < n; i++) {
      const [a, b, c, d, e, f] = [at(i, 0, 0.7), at(i + 1, 0, 0.7), at(i, 0.75, 1.05), at(i + 1, 0.75, 1.05), at(i, 1.5, 0.75), at(i + 1, 1.5, 0.75)]
      for (const four of [[a, b, d, c], [c, d, f, e], [e, f, top, top]]) this.round(four, four.map(way), color)
    }
    return this
  }

  /** Someone standing or walking, in the clothes of a team. */
  person(x: number, z: number, turn: number, shirt: Tint, legs: Tint, i: number, y = 0): this {
    const keep = this.frame
    const size = 0.94 + ((i * 37) % 11) / 90
    const step = i % 3 === 0 ? 0.26 : 0.06
    this.within(keep.clone().multiply(new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z)).scale(new THREE.Vector3(size, size, size)))
    const skin = ['#c58c69', '#8a5a3c', '#e0b394', '#5d3b28'][i % 4]
    const hair = ['#2a1d14', '#4a3320', '#14110f', '#8c6a3f', shirt][i % 5]
    for (const s of [-1, 1]) {
      const [foot, hand] = [s * step, -s * step * 1.1]
      // Legs and arms lean from the hip and shoulder.
      this.limb([s * 0.1, 0.92, 0], [s * 0.11, 0.05, foot], 0.085, 0.055, legs)
      this.box(s * 0.11, 0, foot + 0.05, 0.1, 0.08, 0.27, i % 2 ? '#e8e8e6' : '#1c1c1e')
      this.limb([s * 0.21, 1.42, 0], [s * 0.27, 1.12, hand * 0.5], 0.055, 0.045, shirt)
      this.limb([s * 0.27, 1.12, hand * 0.5], [s * 0.25, 0.86, hand + 0.06], 0.042, 0.036, skin)
    }
    this.drum(0, 0.88, 0, 0.15, 0.36, shirt, { sides: 6, top: 0.185, cap: null })
    this.drum(0, 1.24, 0, 0.185, 0.24, shirt, { sides: 6, top: 0.09, cap: null })
    this.drum(0, 1.46, 0, 0.055, 0.1, skin, { sides: 5, cap: null })
    this.drum(0, 1.54, 0.01, 0.075, 0.1, skin, { sides: 6, top: 0.105, cap: null })
    this.drum(0, 1.64, 0.01, 0.105, 0.06, skin, { sides: 6, top: 0.1, cap: null })
    this.drum(0, 1.68, -0.012, 0.112, 0.1, hair, { sides: 6, top: 0.055 })
    this.within(keep)
    return this
  }

  /** A tapered four-sided bar between two points. */
  limb(a: number[], b: number[], r: number, s: number, color: Tint): this {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()
    const side = new THREE.Vector3(Math.abs(d.x) > 0.9 ? 0 : 1, 0, Math.abs(d.x) > 0.9 ? 1 : 0).cross(d).normalize()
    const other = d.clone().cross(side)
    const ring = (p: number[], k: number) => [0, 1, 2, 3].map((i) => {
      const t = (i / 4) * Math.PI * 2 + Math.PI / 4
      return [0, 1, 2].map((q) => p[q] + (side.getComponent(q) * Math.cos(t) + other.getComponent(q) * Math.sin(t)) * k * 1.3)
    })
    const [p, q] = [ring(a, r), ring(b, s)]
    for (let i = 0; i < 4; i++) this.quad(p[i], q[i], q[(i + 1) % 4], p[(i + 1) % 4], color)
    return this
  }

  build() {
    const g = this.base()
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3))
    return g
  }
}

/** Flat panels with a place in a texture: windows and signs. */
abstract class Panels extends Sheet {
  protected readonly uv: number[] = []

  /** `x, y, z` is the middle of the lower edge, or of the near edge for something lying flat. */
  protected panel(x: number, y: number, z: number, w: number, h: number, face: Face, [u0, v0, u1, v1]: readonly number[]) {
    const [across, up] = FACES[face]
    const n = across.clone().cross(up)
    for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      const k = (s - 0.5) * w
      this.point(x + across.x * k + up.x * t * h, y + across.y * k + up.y * t * h, z + across.z * k + up.z * t * h, n.x, n.y, n.z)
      this.uv.push(u0 + (u1 - u0) * s, v0 + (v1 - v0) * t)
    }
  }
}

/** Windows. Their texture places are metres, so the rooms behind them can be worked out in the shader. */
export class Glazier extends Panels {
  private readonly room: number[] = []

  /** `floor` is how far the pane starts above the floor of the room, and `seed` tells the rooms apart. */
  pane(x: number, y: number, z: number, w: number, h: number, face: Face, seed: number, floor = 0): this {
    const along = face === 'front' ? x : face === 'back' ? -x : face === 'right' ? -z : z
    this.panel(x, y, z, w, h, face, [along - w / 2 + 40, floor, along + w / 2 + 40, floor + h])
    for (let i = 0; i < 6; i++) this.room.push(seed)
    return this
  }

  build() {
    const g = this.base()
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('room', new THREE.Float32BufferAttribute(this.room, 1))
    return g
  }
}

/** Signs with lettering, and plain panels that give light. */
export class Signwriter extends Panels {
  private readonly color: number[] = []
  private readonly ink: number[] = []
  private readonly lit: number[] = []

  /** `cell` is the place of the words in the texture. `lit` is how much the sign shines at night. */
  sign(x: number, y: number, z: number, w: number, h: number, face: Face, cell: readonly number[], ground: Tint, ink: Tint, lit = 0.5): this {
    this.panel(x, y, z, w, h, face, cell)
    const [a, b] = [new THREE.Color(ground), new THREE.Color(ink)]
    for (let i = 0; i < 6; i++) {
      this.color.push(a.r, a.g, a.b)
      this.ink.push(b.r, b.g, b.b)
      this.lit.push(lit)
    }
    return this
  }

  build() {
    const g = this.base()
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3))
    g.setAttribute('ink', new THREE.Float32BufferAttribute(this.ink, 3))
    g.setAttribute('lit', new THREE.Float32BufferAttribute(this.lit, 1))
    return g
  }
}

/** Glass with furnished rooms behind it: the floor, walls and lamps are found by following the view into a box. */
export function roomGlass(glow: number) {
  const material = new THREE.MeshStandardMaterial({ color: '#0b0f12', roughness: 0.07, metalness: 0 })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float room;\nvarying vec2 vPane;\nflat varying float vRoom;\nvarying vec3 vAt, vOut;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vPane = uv; vRoom = room; vAt = (modelMatrix * vec4(position, 1.0)).xyz; vOut = mat3(modelMatrix) * normal;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vPane; flat varying float vRoom; varying vec3 vAt, vOut;
        float roomHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        vec3 roomLight() {
          // Lorry cabs are just dark.
          if (vRoom < 0.0) return vec3(0.02);
          const vec3 SIZE = vec3(4.6, 3.1, 5.5);
          vec3 n = normalize(vOut), v = normalize(vAt - cameraPosition), r = vec3(n.z, 0.0, -n.x);
          vec3 d = vec3(dot(v, r), v.y, max(-dot(v, n), 0.02));
          vec2 cell = floor(vPane / SIZE.xy);
          vec3 p = vec3(vPane - cell * SIZE.xy, 0.0);
          vec3 t = (step(0.0, d) * SIZE - p) / (d + sign(d + 1e-6) * 1e-4);
          float near = min(t.x, min(t.y, t.z));
          vec3 hit = p + d * near;
          float seed = roomHash(cell + vRoom * 7.13), far = length(fwidth(vPane));
          // Pale walls, a wooden floor and rows of lamps in the ceiling.
          vec3 paint = mix(vec3(0.62, 0.55, 0.46), vec3(0.5, 0.52, 0.54), step(0.55, seed));
          if (near == t.y) {
            paint = d.y > 0.0 ? vec3(0.46) + 2.4 * step(0.8, fract(hit.z * 0.55)) * step(0.25, fract(hit.x * 0.65)) : vec3(0.2, 0.145, 0.1);
          } else if (near == t.z) {
            // Shelves, a counter and pictures along the back.
            vec2 b = vec2(hit.x * 1.3, hit.y);
            float item = roomHash(vec2(floor(b.x) + seed * 31.0, 3.0));
            paint = mix(paint, vec3(0.1, 0.09, 0.09) + 0.25 * vec3(item, item * 0.8, item * 0.6), step(b.y, 1.05));
            paint = mix(paint, vec3(0.2 + item, 0.35, 0.75 - item * 0.5), step(1.45, b.y) * step(b.y, 2.2) * step(0.18, fract(b.x)) * step(0.45, item));
          }
          paint *= 1.0 - 0.45 * hit.z / SIZE.z;
          // Tables and people in front of all that, as dark shapes half way in.
          vec2 mid = p.xy + d.xy / d.z * 2.2;
          float who = floor(mid.x * 1.5), tall = 0.72 + 0.95 * step(0.62, roomHash(vec2(who, seed * 97.0)));
          float shape = step(mid.y, tall - 1.1 * pow(abs(fract(mid.x * 1.5) - 0.5), 2.0)) * step(0.35, roomHash(vec2(who + 5.0, seed * 41.0))) * step(0.14, 0.5 - abs(fract(mid.x * 1.5) - 0.5));
          paint = mix(paint, vec3(0.05, 0.05, 0.06), shape * step(0.0, mid.x) * step(mid.x, SIZE.x) * step(2.2, near * d.z));
          vec3 flatPaint = vec3(0.5, 0.45, 0.38);
          return mix(paint, flatPaint, smoothstep(0.15, 0.6, far)) * (0.55 + 0.6 * seed) * vec3(1.0, 0.86, 0.66);
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += roomLight() * ${glow.toFixed(3)};`)
  }
  material.customProgramCacheKey = () => `rooms ${glow}`
  return material
}

/** Lettering in one colour on a panel of another. The texture says where the ink goes. */
export function signPaint(map: THREE.Texture, glow: number) {
  const material = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 ink;\nattribute float lit;\nvarying vec3 vInk;\nvarying float vLit;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInk = ink; vLit = lit;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vInk;\nvarying float vLit;')
      .replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>', 'float inked = texture2D(map, vMapUv).r;\n diffuseColor.rgb = mix(vColor.rgb, vInk, inked);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * (vLit > 1.5 ? vLit : vLit * inked) * ${glow.toFixed(3)};`)
  }
  material.customProgramCacheKey = () => `signs ${glow}`
  return material
}

/** Draws a list of words into one texture, two to a row, and says where each one is. */
export function wordTexture(words: string[]): { map: THREE.Texture; cell: (word: string) => readonly number[]; blank: readonly number[] } {
  const [w, h] = [512, 76]
  const rows = Math.ceil((words.length + 1) / 2)
  const [width, height] = [w * 2, h * rows]
  const place = (i: number) => [(i % 2) * w, Math.floor(i / 2) * h]
  const inside = (i: number, pad: number) => {
    const [x, y] = place(i)
    return [(x + pad) / width, 1 - (y + h - pad) / height, (x + w - pad) / width, 1 - (y + pad) / height]
  }
  const canvas = typeof document === 'undefined' ? null : document.createElement('canvas')
  if (canvas) [canvas.width, canvas.height] = [width, height]
  const ctx = canvas?.getContext('2d')
  let map: THREE.Texture = new THREE.DataTexture(new Uint8Array(4), 1, 1)
  if (canvas && ctx) {
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, width, height)
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `800 ${h * 0.72}px "Archivo Variable", "Helvetica Neue", Arial, sans-serif`
    words.forEach((word, i) => {
      const [x, y] = place(i)
      ctx.save()
      ctx.translate(x + w / 2, y + h * 0.54)
      ctx.scale(Math.min(1.15, (w * 0.92) / ctx.measureText(word).width), 1)
      ctx.fillText(word, 0, 0)
      ctx.restore()
    })
    map = new THREE.CanvasTexture(canvas)
    map.anisotropy = 8
  }
  map.needsUpdate = true
  return { map, cell: (word) => inside(Math.max(0, words.indexOf(word)), 1), blank: inside(words.length, 20) }
}
