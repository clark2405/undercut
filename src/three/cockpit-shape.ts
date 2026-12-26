import * as THREE from 'three'
import { mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'

/** What a point is made of. The order matches the tables in the shader. */
export const KIND = {
  carbon: 0, rubber: 1, metal: 2, plastic: 3, screen: 4, lamps: 5, glove: 6, palm: 7, suit: 8, stripe: 9, pad: 10, cloth: 11, belt: 12, helmet: 13, visor: 14, red: 15, ribbed: 16,
} as const
type Kind = keyof typeof KIND

/** What a point moves with. The arms have no shape of their own here: their points are given round and along a curve. */
export const JOINT = { car: 0, wheel: 1, leftHand: 2, rightHand: 3, leftArm: 4, rightArm: 5 } as const
type Joint = keyof typeof JOINT

/** Where a name goes. `sticker` takes a piece of the picture that also holds the face of the steering wheel. */
export const SLOT = { none: -1, plate: 0, leftHand: 1, rightHand: 2, leftCuff: 3, rightCuff: 4, leftArm: 5, rightArm: 6, leftPad: 7, rightPad: 8, crown: 9, sticker: 10 } as const
export const NAMES = SLOT.sticker

export type V3 = [x: number, y: number, z: number]
type V2 = [number, number]
/** A place in a name, from -1 to 1 both ways, or on the picture, and which one. */
type Print = [u: number, v: number, slot: number]

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}
const curve = (points: V3[], count: number) =>
  new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal').getPoints(count).map((p) => p.toArray() as V3)

// ---------------------------------------------------------------- the steering wheel's face

/**
 * The wheel lies in a frame of its own: x to the driver's right, y up along it and z towards the driver,
 * in metres from its middle. The picture of the face covers this much of it, seen square on.
 */
export const FACE = { wide: 0.29, top: 0.102 }
export interface Control { at: V2; r: number; text: string; color: string; ink?: string }
const both = (x: number, y: number, r: number, left: Omit<Control, 'at' | 'r'>, right: Omit<Control, 'at' | 'r'>): Control[] => [{ at: [-x, y], r, ...left }, { at: [x, y], r, ...right }]
const [BLACK, WHITE] = ['#15171a', '#f2f3f4']

/** The buttons. Overtaking works with a flap on the rear wing until 2025 and with extra power after that. */
export const buttonsFor = (modern: boolean): Control[] => [
  ...both(0.0725, 0.076, 0.0066, { text: 'N', color: '#2fae4b', ink: '#07210d' }, { text: 'PIT', color: '#f07f1c', ink: '#1c0d00' }),
  ...both(0.0945, 0.069, 0.006, { text: modern ? 'AERO' : 'DRS', color: WHITE, ink: '#111' }, { text: 'RADIO', color: '#d3222a' }),
  ...both(0.0725, 0.0565, 0.0052, { text: '-1', color: '#2b49c4' }, { text: '+1', color: '#e9c51c', ink: '#111' }),
  ...both(0.0905, 0.0505, 0.0046, { text: 'K1', color: '#e9c51c', ink: '#111' }, { text: modern ? 'OT' : 'K2', color: '#8d2bb5' }),
  ...both(0.0725, 0.0385, 0.0052, { text: 'BB-', color: '#3aa0d8', ink: '#06202e' }, { text: 'BB+', color: '#3aa0d8', ink: '#06202e' }),
  ...both(0.0725, 0.0205, 0.005, { text: 'OK', color: WHITE, ink: '#111' }, { text: 'MK', color: WHITE, ink: '#111' }),
  ...both(0.0655, -0.0105, 0.0046, { text: 'DRINK', color: BLACK }, { text: 'REV', color: BLACK }),
  ...both(0.0675, -0.0545, 0.0042, { text: 'SC', color: '#e9c51c', ink: '#111' }, { text: 'PL', color: '#2fae4b', ink: '#07210d' }),
]
export interface Dial { at: V2; r: number; name: string; steps: string[]; colors: string[]; turn: number }
const numbers = (n: number) => Array.from({ length: n }, (_, i) => `${i + 1}`)
export const DIALS: Dial[] = [
  { at: [0, -0.027], r: 0.0185, name: 'MODE', steps: ['RACE', 'PUSH', 'SAVE', 'WET', 'CHG', 'TEST', 'FORM', 'START'], colors: ['#d3222a', '#f07f1c', '#2fae4b', '#2b49c4', '#e9c51c', '#f2f3f4', '#8d2bb5', '#3aa0d8'], turn: 0 },
  { at: [-0.0425, -0.0275], r: 0.0135, name: 'DIFF', steps: numbers(10), colors: ['#26292e', '#33373d'], turn: 0.7 },
  { at: [0.0425, -0.0275], r: 0.0135, name: 'ENG', steps: numbers(8), colors: ['#d3222a', '#f07f1c', '#e9c51c', '#f2f3f4'], turn: -0.8 },
  { at: [-0.0365, -0.0645], r: 0.013, name: 'STRAT', steps: numbers(12), colors: ['#f0b91c', '#ffd84a'], turn: -0.5 },
  { at: [0.0365, -0.0645], r: 0.013, name: 'TORQUE', steps: numbers(12), colors: ['#1f9c45', '#46c069'], turn: 1.1 },
  { at: [0, -0.0725], r: 0.0115, name: 'TYRE', steps: ['S', 'M', 'H', 'I', 'W', 'C'], colors: ['#d3222a', '#e9c51c', '#f2f3f4', '#2fae4b', '#2b49c4', '#7d838a'], turn: 1.05 },
]
export const SCREEN = { x: 0.0485, low: 0.0085, high: 0.0625 }
export const LAMPS = 15

/** The outline of the carbon body: flat below, with two horns at the top that run down into the grips. */
const OUTLINE: V2[] = [
  [0, 0.0975], [0.05, 0.0965], [0.088, 0.0885], [0.112, 0.074], [0.1285, 0.055], [0.135, 0.032], [0.1325, 0.022], [0.119, 0.021], [0.113, 0.034], [0.103, 0.042], [0.0915, 0.0375],
  [0.0855, 0.02], [0.086, 0.004], [0.094, -0.007], [0.112, -0.011], [0.118, -0.018], [0.114, -0.0285], [0.098, -0.032], [0.084, -0.041], [0.0775, -0.058], [0.071, -0.079], [0.056, -0.0885], [0.028, -0.0915], [0, -0.092],
]
/** The middle of the grip at a height. */
const grip = (y: number): V3 => [0.128 - 2.6 * Math.max(0, -0.012 - y) ** 2 - 0.1 * Math.max(0, y - 0.03), y, 0]

/** The middle of the hand, which it turns round when the wrist gives way. */
export const HOLD: V3 = [grip(0)[0], -0.004, 0.006]
/** Where the right wrist is and which way the hand points from there. */
export const WRIST: { at: V3; along: V3 } = { at: [0.1405, -0.07, 0.068], along: unit([0.2, 0.71, -0.67]) }

// ---------------------------------------------------------------- the cockpit

/** All that belongs to the cockpit is measured lengthwise from a point this far ahead of the front axle. */
export const CAB = 0.23
/** Middle of the helmet and half its width, height and length. The car's own model has it in the same place. */
export const HEAD: { at: V3; size: V3 } = { at: [0, 0.728, -1.86], size: [0.124, 0.14, 0.153] }

interface Look {
  kind: Kind
  joint?: Joint
  /** Metres along and round, for weave, seams and stitches. Left out, the shape is looked at from the side it faces. */
  flow?: (i: number, p: V3) => V2
  /** Every point needs its place, also where the slot is `none`, as a triangle takes its slot from one corner and its places from all. */
  print?: (p: V3, n: V3) => Print
  /** How far this point goes along when a finger pulls a paddle, from 0 to 1. */
  pull?: number
}

/** Collects every part into one mesh, in which each point knows its material and what it moves with. */
class Shape {
  private readonly position: number[] = []
  private readonly normal: number[] = []
  private readonly part: number[] = []
  private readonly flow: number[] = []
  private readonly print: number[] = []
  private readonly index: number[] = []

  mesh(points: V3[], normals: V3[], index: number[], look: Look) {
    const from = this.position.length / 3
    points.forEach((p, i) => {
      const n = normals[i]
      const side = n.map(Math.abs)
      this.position.push(...p)
      this.normal.push(...n)
      this.part.push(KIND[look.kind], JOINT[look.joint ?? 'car'], look.pull ?? 0)
      this.flow.push(...(look.flow?.(i, p) ?? (side[1] > side[0] && side[1] > side[2] ? [p[0], p[2]] : side[0] > side[2] ? [p[2], p[1]] : [p[0], p[1]])))
      this.print.push(...(look.print?.(p, n) ?? [0, 0, SLOT.none]))
    })
    for (const i of index) this.index.push(from + i)
  }

  /** Rings of points joined to a skin. The last point of each ring lies on the first, so that seams and names can run round. */
  loft(rings: V3[][], look: Look) {
    const [rows, ring] = [rings.length, rings[0].length]
    const points = rings.flat()
    const middle = rings.map((r) => r.slice(1).reduce((m, p) => add(m, p, 1 / (ring - 1)), [0, 0, 0] as V3))
    // The rings may run either way round, so the shape as a whole says which side is out.
    let out = 0
    const raw = points.map((p, k): V3 => {
      const [i, j] = [Math.floor(k / ring), k % ring]
      const round = add(rings[i][j === ring - 1 ? 1 : j + 1], rings[i][j ? j - 1 : ring - 2], -1)
      const along = add(rings[Math.min(i + 1, rows - 1)][j], rings[Math.max(i - 1, 0)][j], -1)
      const n = unit(cross(along, round))
      out += dot(n, add(p, middle[i], -1))
      return n
    })
    const normals = out < 0 ? raw.map((n): V3 => [-n[0], -n[1], -n[2]]) : raw
    const index: number[] = []
    for (let i = 0; i + 1 < rows; i++) {
      for (let j = 0; j + 1 < ring; j++) {
        const [a, b, c, d] = [i * ring + j, i * ring + j + 1, (i + 1) * ring + j + 1, (i + 1) * ring + j]
        const n = cross(add(points[b], points[a], -1), add(points[d], points[a], -1))
        const m = cross(add(points[d], points[c], -1), add(points[b], points[c], -1))
        const facing = dot(add(n, m), add(add(normals[a], normals[b]), add(normals[c], normals[d]))) > 0
        index.push(...(facing ? [a, b, c, a, c, d] : [a, c, b, a, d, c]))
      }
    }
    this.mesh(points, normals, index, look)
  }

  /**
   * A tube with round ends along points. `size` gives its half width and half height, and `up` says which way
   * is height. Where it says nothing about flow, that is metres along and metres round from the side.
   */
  tube(path: V3[], size: (t: number) => V2, ring: number, look: Look, { up = [0, 1, 0], round = 1 }: { up?: V3; round?: number } = {}) {
    const last = path.length - 1
    const rings: V3[][] = []
    const flows: V2[] = []
    let gone = 0
    const put = (i: number, shrink: number, out: number) => {
      const along = unit(add(path[Math.min(i + 1, last)], path[Math.max(i - 1, 0)], -1))
      const wide = unit(cross(up, along))
      const tall = cross(along, wide)
      const [w, h] = size(i / last)
      const at = add(path[i], along, out * Math.min(w, h))
      rings.push(Array.from({ length: ring + 1 }, (_, k): V3 => {
        const a = ((k % ring) / ring) * Math.PI * 2
        return add(add(at, wide, Math.cos(a) * w * shrink), tall, Math.sin(a) * h * shrink)
      }))
      for (let k = 0; k <= ring; k++) flows.push([gone + out * Math.min(w, h), (k / ring) * Math.PI * (w + h)])
    }
    // A single step makes a blunt end, more of them a round one.
    const far = round > 1 ? 1 : 0.45
    for (let k = round; k > 0; k--) put(0, Math.cos((k / round) * Math.PI * 0.495), -far * Math.sin((k / round) * Math.PI * 0.5))
    path.forEach((p, i) => {
      if (i) gone += Math.hypot(...add(p, path[i - 1], -1))
      put(i, 1, 0)
    })
    for (let k = 1; k <= round; k++) put(last, Math.cos((k / round) * Math.PI * 0.495), far * Math.sin((k / round) * Math.PI * 0.5))
    this.loft(rings, { flow: (i) => flows[i], ...look })
  }

  /** Any shape that three.js can make. */
  solid(geometry: THREE.BufferGeometry, look: Look, place = new THREE.Matrix4()) {
    const g = geometry.applyMatrix4(place)
    const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')]
    const all = (a: typeof p) => Array.from({ length: a.count }, (_, i): V3 => [a.getX(i), a.getY(i), a.getZ(i)])
    this.mesh(all(p), all(n), g.index ? [...g.index.array] : Array.from({ length: p.count }, (_, i) => i), look)
  }

  /** A plate cut along an outline in x and y, with a rounded edge, from z to z + thick. */
  plate(outline: V2[], z: number, thick: number, edge: number, look: Look, { holes = [], place }: { holes?: V2[][]; place?: THREE.Matrix4 } = {}) {
    const shape = new THREE.Shape(outline.map((p) => new THREE.Vector2(...p)))
    shape.holes.push(...holes.map((h) => new THREE.Path(h.map((p) => new THREE.Vector2(...p)))))
    const g = new THREE.ExtrudeGeometry(shape, { depth: thick - edge * 2, bevelEnabled: true, bevelThickness: edge, bevelSize: edge, bevelOffset: -edge, bevelSegments: 1 }).translate(0, 0, z + edge)
    g.deleteAttribute('uv')
    this.solid(mergeVertices(toCreasedNormals(g, 0.7), 1e-6), look, place)
  }

  /** A knob on the face of the wheel: a wall, a worn edge and a cap. */
  knob([x, y]: V2, z: number, r: number, high: number, sides: number, look: Look) {
    const place = (up: number) => new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y, z + up)
    this.solid(new THREE.CylinderGeometry(r, r, high * 0.8, sides, 1, true), look, place(high * 0.4))
    this.solid(new THREE.CylinderGeometry(r * 0.86, r, high * 0.2, sides, 1, true), look, place(high * 0.9))
    this.solid(new THREE.CircleGeometry(r * 0.86, sides), look, new THREE.Matrix4().makeTranslation(x, y, z + high))
  }

  /** The head of a screw, facing `out`. */
  screw(at: V3, r: number, out: V3 = [0, 1, 0], joint: Joint = 'car') {
    const place = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...unit(out))), new THREE.Vector3(1, 1, 1))
    this.solid(new THREE.SphereGeometry(r, 7, 2, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1), { kind: 'metal', joint }, place)
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    const put = (name: string, data: number[], size: number) => g.setAttribute(name, new THREE.Float32BufferAttribute(data, size))
    put('position', this.position, 3)
    put('normal', this.normal, 3)
    put('part', this.part, 3)
    put('flow', this.flow, 2)
    put('print', this.print, 3)
    g.setIndex(this.index)
    return g
  }
}

const sides = [1, -1] as const
const mirror = <T extends number[]>(p: T, side: number): T => p.map((v, i) => (i ? v : v * side)) as T
const box = (w: number, h: number, d: number, at: V3) => new THREE.BoxGeometry(w, h, d).translate(...at)
const rounded = (x: number, low: number, high: number, r: number, steps = 2): V2[] => {
  const corner = (cx: number, cy: number, from: number) => Array.from({ length: steps + 1 }, (_, i): V2 => {
    const a = from + (i / steps) * (Math.PI / 2)
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]
  })
  return [...corner(x - r, high - r, 0), ...corner(-x + r, high - r, Math.PI / 2), ...corner(-x + r, low + r, Math.PI), ...corner(x - r, low + r, Math.PI * 1.5)]
}

function steeringWheel(s: Shape, modern: boolean) {
  const on = { joint: 'wheel' } as const
  const points = [...OUTLINE, ...OUTLINE.slice(1, -1).reverse().map(([x, y]): V2 => [-x, y])]
  const line = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal').getPoints(80).slice(0, -1).map((p): V2 => [p.x, p.y])
  s.plate(line, -0.011, 0.022, 0.0035, { kind: 'carbon', ...on })
  const face = 0.011
  // A frame round the screen, and the screen itself a little way down in it.
  const { x, low, high } = SCREEN
  s.plate(rounded(x + 0.0055, low - 0.0045, high + 0.0045, 0.005), face - 0.001, 0.0052, 0.0012, { kind: 'plastic', ...on }, { holes: [rounded(x, low, high, 0.0025, 1)] })
  const quad = (x0: number, x1: number, y0: number, y1: number, z: number, look: Look) =>
    s.mesh([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], Array.from({ length: 4 }, (): V3 => [0, 0, 1]), [0, 1, 2, 0, 2, 3], look)
  quad(-x, x, low, high, face + 0.0012, { kind: 'screen', ...on, print: (p) => [(p[0] / x + 1) / 2, (p[1] - low) / (high - low), SLOT.none] })
  // Lamps that say when to change up, and three on each side for the flags.
  s.plate(rounded(0.0505, 0.0695, 0.0765, 0.003), face - 0.001, 0.0032, 0.001, { kind: 'plastic', ...on })
  quad(-0.0485, 0.0485, 0.07, 0.076, face + 0.0024, { kind: 'lamps', ...on, print: (p) => [(p[0] / 0.0485 + 1) * (LAMPS / 2), (p[1] - 0.073) / 0.0065, 0] })
  for (const side of [-1, 1]) quad(side * 0.0605 - 0.003, side * 0.0605 + 0.003, 0.024, 0.0555, face + 0.0004, { kind: 'lamps', ...on, print: (p) => [(p[1] - 0.024) / 0.0105, (p[0] - side * 0.0605) / 0.0105, 1] })
  // The name on the top edge.
  quad(-0.042, 0.042, 0.079, 0.0925, face + 0.0003, { kind: 'carbon', ...on, print: (p) => [p[0] / 0.041, (p[1] - 0.0855) / 0.0068, SLOT.plate] })

  for (const { at, r } of buttonsFor(modern)) {
    s.knob(at, face, r, 0.0068, 10, { kind: 'plastic', ...on })
  }
  for (const { at, r, turn } of DIALS) {
    s.knob(at, face - 0.001, r, 0.0032, 16, { kind: 'plastic', ...on })
    s.knob(at, face, r * 0.47, 0.0085, 8, { kind: 'plastic', ...on })
    // The part to hold it by.
    s.solid(new THREE.BoxGeometry(r * 0.26, r * 1.12, 0.012), { kind: 'plastic', ...on }, new THREE.Matrix4().makeRotationZ(-turn).setPosition(at[0], at[1], face + 0.0075))
  }
  const small: V2[] = [[0.0585, 0.0665], [0.0585, 0.0145], [0.1035, 0.0585], [0.054, -0.0455], [0.0585, -0.08], [0.016, -0.0515]]
  for (const [px, py] of small) for (const side of [-1, 1]) s.screw([side * px, py, face - 0.0004], 0.0022, [0, 0, 1], 'wheel')

  for (const side of [-1, 1]) {
    // The grips hang free at the bottom, thicker where the palm lies and with rests for the thumbs.
    const path = curve([[0.124, 0.05, 0], [0.13, 0.034, 0], grip(0.012), grip(-0.012), grip(-0.034), grip(-0.056), grip(-0.079)], 11).map((p) => mirror(p, side))
    s.tube(path, (t) => [0.0118 + 0.0022 * Math.sin(t * 2.6) - 0.001 * Math.cos(t * 26), 0.0155 + 0.0015 * Math.sin(t * 3)], 9, { kind: 'rubber', ...on }, { up: [0, 0, 1] })
    // Thumb wheels, sunk into the rim: one on the horn and one at the end of the lower spoke.
    for (const [px, py, w, r, lean] of [[0.1175, 0.0555, 0.0095, 0.0085, 0.9], [0.0885, 0.0125, 0.009, 0.0095, 0], [0.0905, -0.0215, 0.008, 0.008, 0]]) {
      const place = new THREE.Matrix4().makeRotationZ(side * -lean).setPosition(side * px, py, face - 0.002)
      s.solid(new THREE.CylinderGeometry(r, r, w, 10).rotateZ(Math.PI / 2), { kind: 'ribbed', ...on }, place)
    }
    // Behind it the paddles: a long one to change gear and a short one below for the clutch.
    const paddle = ([px, py]: V2): V2 => [side * px, py]
    const wing = (points: V2[]) => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...paddle(p), 0)), true, 'centripetal').getPoints(14).slice(0, -1).map((p): V2 => [p.x, p.y])
    s.plate(wing([[0.05, 0.03], [0.092, 0.047], [0.111, 0.04], [0.109, 0.002], [0.092, -0.006], [0.05, -0.002]]), -0.034, 0.004, 0.0012, { kind: 'carbon', ...on, pull: 1 })
    s.plate(wing([[0.04, -0.04], [0.088, -0.046], [0.106, -0.056], [0.101, -0.076], [0.08, -0.079], [0.04, -0.066]]), -0.03, 0.004, 0.0012, { kind: 'carbon', ...on })
  }
  // The hub that lets the wheel come off, and the column it sits on.
  s.solid(new THREE.CylinderGeometry(0.03, 0.036, 0.016, 12).rotateX(Math.PI / 2).translate(0, -0.002, -0.021), { kind: 'plastic', ...on })
  s.solid(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 6).rotateX(Math.PI / 2).translate(0, -0.002, -0.034), { kind: 'metal', ...on })
  s.solid(new THREE.CylinderGeometry(0.019, 0.022, 0.1, 8).rotateX(Math.PI / 2).translate(0, -0.002, -0.088), { kind: 'carbon', ...on })
}

/** The right hand as it holds the grip, and its mirror image on the left. */
function hand(s: Shape, side: 1 | -1) {
  const joint = side > 0 ? 'rightHand' : 'leftHand'
  const m = (p: V3) => mirror(p, side)
  const { at: wrist, along } = WRIST
  // From the little finger to the thumb, along the row of knuckles.
  const row = unit(add([-0.66, 0.66, 0.36], along, -dot([-0.66, 0.66, 0.36], along)))
  const back = unit(cross(along, row))
  const knuckles: V3 = [0.1575, -0.003, 0.0125]

  // Back of the hand and palm. The wrist end lies inside the cuff.
  const bones = curve([add(wrist, along, -0.022), wrist, add(add(wrist, along, 0.034), back, 0.004), add(knuckles, along, -0.016), add(knuckles, along, 0.004)], 8)
  const rings = 16
  const palm: V3[][] = []
  const half = (t: number): V2 => [lerp(0.026, 0.0385, smooth(t * 1.5)) * (t > 0.9 ? lerp(1, 0.9, (t - 0.9) * 10) : 1), lerp(0.021, 0.0135, smooth(t * 1.15))]
  bones.forEach((p, i) => {
    const t = i / (bones.length - 1)
    const [w, h] = half(t)
    const ends = i === bones.length - 1 ? [1, 0.55, 0.05] : [1]
    ends.forEach((shrink, k) => palm.push(Array.from({ length: rings + 1 }, (_, j): V3 => {
      const a = ((j % rings) / rings) * Math.PI * 2
      // Dips between the bones that run to the knuckles.
      const ridge = Math.sin(a) > 0.2 ? 1 + 0.09 * smooth(t * 2 - 0.9) * Math.cos(Math.cos(a) * 11) : 1
      return m(add(add(add(p, along, k * 0.004), row, Math.cos(a) * w * (0.4 + 0.6 * shrink)), back, Math.sin(a) * h * ridge * shrink))
    })))
  })
  const patch = add(add(wrist, along, 0.043), back, 0.012)
  s.loft(palm, {
    kind: 'glove', joint,
    flow: (_, p) => [dot(add(mirror(p, side), wrist, -1), along), dot(add(mirror(p, side), wrist, -1), row) + 0.2],
    // Upright when the fingers point up, and never mirrored.
    print: (p, n) => [(-side * dot(add(mirror(p, side), patch, -1), row)) / 0.027, dot(add(mirror(p, side), patch, -1), along) / 0.0135, dot(mirror(n, side), back) > 0.25 ? (side > 0 ? SLOT.rightHand : SLOT.leftHand) : SLOT.none],
  })
  // A moulded guard over the knuckles.
  s.tube(curve([-0.031, -0.012, 0.008, 0.027].map((k) => m(add(add(add(knuckles, row, k), back, 0.0115 - 60 * (k + 0.002) ** 2 * 0.06), along, -0.004))), 6), () => [0.0085, 0.0042], 7, { kind: 'palm', joint }, { up: m(back) })

  // Four fingers go round the far side of the grip and come back inside it.
  const heights = [0.02, 0.0015, -0.0165, -0.0335]
  heights.forEach((y, k) => {
    const r = [0.0098, 0.0102, 0.0098, 0.0088][k]
    const from = add(add(knuckles, row, 0.0285 - k * 0.0193), along, -0.006)
    const g = grip(y)
    const path = curve([from, add(add(from, along, 0.012), back, 0.003), add(g, [0.0245, 0.003, -0.019]), add(g, [0.004, 0.001, -0.0285]), add(g, [-0.0165, -0.001, -0.021]), add(g, [-0.0215, -0.002, -0.0095])], 10).map(m)
    s.tube(path, (t) => {
      // Thicker at the joints.
      const joints = 0.0011 * (Math.exp(-(((t - 0.36) / 0.07) ** 2)) + Math.exp(-(((t - 0.66) / 0.06) ** 2)))
      return [r * lerp(1.04, 0.88, t) + joints, r * lerp(0.98, 0.86, t) + joints]
    }, 7, { kind: 'glove', joint, pull: k ? 0 : 0.6 }, { up: [0, 1, 0] })
    // The second finger joint has a patch of its own.
    const [a, b] = [path[3], path[5]]
    s.tube(curve([a, path[4], b].map((p) => add(p, unit(add(p, mirror(grip(y), side), -1)), r * 0.62)), 3), () => [r * 0.62, r * 0.55], 6, { kind: 'palm', joint, pull: k ? 0 : 0.6 }, { up: [0, 1, 0] })
  })
  // The thumb lies on the front, next to the buttons.
  const root = add(add(wrist, along, 0.012), row, 0.018)
  const thumb = curve([root, [0.1235, -0.0215, 0.0405], [0.1135, 0.003, 0.0345], [0.1035, 0.0235, 0.0265], [0.0965, 0.036, 0.0215]], 8).map(m)
  s.tube(thumb, (t) => [lerp(0.0165, 0.0094, smooth(t * 1.5)) + 0.001 * Math.exp(-(((t - 0.68) / 0.07) ** 2)), lerp(0.0165, 0.0084, smooth(t * 1.5))], 9, { kind: 'glove', joint }, { up: [0, 0, 1], round: 2 })
}

/** Where along the arm the cuff of the glove begins. */
export const CUFF = 0.7
/** Length used to work out how the folds of the sleeve take the light. */
export const REACH = 0.42

function arm(s: Shape, side: 1 | -1) {
  const joint = side > 0 ? 'rightArm' : 'leftArm'
  const right = side > 0
  /** Points as [across, up, share of the way], for the shader to lay along the arm. Up is towards the camera. */
  const sleeve = (from: number, to: number, steps: number, ring: number, radius: (t: number, a: number) => number, look: Omit<Look, 'joint'>, slot: number, centre: number, half: V2) => {
    const at = (i: number, j: number): V3 => {
      const [t, a] = [lerp(from, to, i / steps), (j / ring) * Math.PI * 2]
      return [Math.cos(a) * radius(t, a), Math.sin(a) * radius(t, a), t]
    }
    const rows = Array.from({ length: steps + 1 }, (_, i) => Array.from({ length: ring + 1 }, (_, j) => at(i, j)))
    const points = rows.flat()
    const long = (p: V3): V3 => [p[0], p[1], p[2] * REACH]
    const normals = points.map((_, k): V3 => {
      const [i, j] = [Math.floor(k / (ring + 1)), k % (ring + 1)]
      return unit(cross(add(long(at(i, j + 1)), long(at(i, j - 1)), -1), add(long(at(Math.min(i + 1, steps), j)), long(at(Math.max(i - 1, 0), j)), -1)))
    })
    const index: number[] = []
    for (let i = 0; i < steps; i++) for (let j = 0; j < ring; j++) {
      const [a, b] = [i * (ring + 1) + j, (i + 1) * (ring + 1) + j]
      index.push(a, a + 1, b, a + 1, b + 1, b)
    }
    s.mesh(points, normals, index, {
      joint, ...look,
      flow: (i) => [points[i][2] * REACH, ((i % (ring + 1)) / ring - 0.25) * Math.PI * 2 * 0.04],
      // It reads along the arm, from the elbow to the hand on the left and back again on the right.
      print: (p) => [((p[2] - centre) * REACH * (right ? -1 : 1)) / half[0], (p[0] * (right ? -1 : 1)) / half[1], p[1] > 0 ? slot : SLOT.none],
    })
  }
  const fold = (t: number, a: number) => {
    const bend = Math.exp(-(((t - 0.42) / 0.16) ** 2)) + 0.7 * Math.exp(-(((t - 0.68) / 0.07) ** 2)) + 0.25
    return 0.0026 * bend * (Math.sin(t * 58 + 1.7 * Math.sin(a + side) + 2.2 * Math.sin(2 * a + t * 9)) + 0.5 * Math.sin(t * 103 - 2.1 * Math.cos(a * 2 + 1)))
  }
  sleeve(0.1, 0.8, 20, 13, (t, a) => lerp(0.062, 0.0385, smooth(t * 1.35)) + fold(t, a), { kind: 'suit' }, right ? SLOT.rightArm : SLOT.leftArm, 0.55, [0.05, 0.0125])
  // A long cuff over the sleeve, open at its end, with a strap round the wrist.
  sleeve(CUFF, 1.03, 9, 13, (t, a) => {
    const u = (t - CUFF) / (1.03 - CUFF)
    return (u < 0.01 ? 0.039 : lerp(0.0465, 0.031, smooth(u * 1.05)) - 0.002 * Math.exp(-(((u - 0.72) / 0.08) ** 2))) + 0.0008 * Math.sin(u * 40 + 2 * Math.sin(a * 2)) * smooth((1 - u) * 4)
  }, { kind: 'glove' }, right ? SLOT.rightCuff : SLOT.leftCuff, 0.835, [0.04, 0.0115])
  sleeve(0.93, 0.965, 2, 14, () => 0.0338, { kind: 'palm' }, SLOT.none, 0, [1, 1])
}

/** The cockpit opening in the car's own model: half its width and length, its middle and how much it narrows to the front. */
export const RIM = { half: 0.24, long: 0.4, middle: -1.62, taper: 0.14 }

/** Everything that stays put. `front` is where the cockpit is measured from, in metres ahead of the middle of the car. Heights are from the road. */
function surroundings(s: Shape, front: number) {
  const f = (p: V3): V3 => [p[0], p[1], p[2] + front]
  const path = (points: V3[], count: number) => curve(points.map(f), count)

  // The headrest: one padded horseshoe round the back of the helmet, with a name along each arm.
  const shoe: V3[] = [[0.194, 0.664, -1.45], [0.2, 0.69, -1.56], [0.202, 0.725, -1.74], [0.198, 0.756, -1.9], [0.15, 0.776, -2.035], [0, 0.782, -2.075]]
  const round = [...shoe, ...shoe.slice(0, -1).reverse().map((p) => mirror(p, -1))]
  s.tube(path(round, 34), (t) => {
    const end = smooth(Math.min(t, 1 - t) * 26)
    return [lerp(0.012, 0.0335, end), lerp(0.014, 0.036, end)]
  }, 12, {
    kind: 'pad',
    print: (p, n) => {
      const side = Math.sign(p[0])
      return [(side * (p[2] - front + 1.54)) / 0.064, (Math.abs(p[0]) - 0.186) / 0.0125, n[1] < 0.35 ? SLOT.none : side > 0 ? SLOT.leftPad : SLOT.rightPad]
    },
  }, { round: 2 })
  for (const side of sides) {
    // Its catch, and the inner lining that meets the helmet.
    s.solid(box(0.011, 0.007, 0.022, f([side * 0.196, 0.683, -1.428])), { kind: 'metal' })
    s.screw(f([side * 0.196, 0.686, -1.428]), 0.005)
    s.tube(path([[side * 0.158, 0.7, -1.68], [side * 0.156, 0.73, -1.82], [side * 0.15, 0.75, -1.94]], 5), () => [0.012, 0.03], 6, { kind: 'cloth' })
    // The yoke on the shoulders, its strap to the helmet and the belts that hold it down.
    s.tube(path([[side * 0.075, 0.71, -1.98], [side * 0.112, 0.692, -1.9], [side * 0.112, 0.672, -1.78], [side * 0.098, 0.63, -1.67]], 7), (t) => [lerp(0.018, 0.026, t), 0.007], 8, { kind: 'carbon' })
    s.tube(path([[side * 0.1, 0.72, -1.95], [side * 0.128, 0.735, -1.885]], 4), () => [0.007, 0.0016], 6, { kind: 'red' })
    s.tube(path([[side * 0.09, 0.725, -1.99], [side * 0.118, 0.708, -1.9], [side * 0.116, 0.688, -1.78], [side * 0.096, 0.64, -1.66], [side * 0.06, 0.56, -1.6]], 9), () => [0.021, 0.0022], 6, { kind: 'belt' })
    s.solid(box(0.044, 0.007, 0.016, f([side * 0.108, 0.675, -1.725])), { kind: 'metal' })
  }

  // A rubber strip on the edge of the opening, with screws round it.
  const edge = (a: number, out: number): V3 => {
    const [c, v] = [Math.cos(a), Math.sin(a)]
    const r = (Math.abs(c) ** 2.6 + Math.abs(v) ** 2.6) ** (-1 / 2.6)
    return [(RIM.half + out) * c * r * (1 - RIM.taper * Math.max(0, v * r) ** 2), 0, RIM.middle + (RIM.long + out) * v * r]
  }
  s.tube(path(Array.from({ length: 17 }, (_, i): V3 => add(edge(0.2 + (i / 16) * (Math.PI - 0.4), -0.012), [0, 0.6815, 0])), 30), () => [0.006, 0.005], 5, { kind: 'rubber' })
  for (const a of [0.62, 0.92, 1.24, 1.9, 2.22, 2.52]) s.screw(f(add(edge(a, 0.024), [0, 0.6665, 0])), 0.0048)

  // The cowl in front of the dials: a hood with a rubber lip that keeps the wind off the hands.
  const hood = (u: number, v: number): V3 => {
    const x = lerp(-1, 1, u)
    return [x * lerp(0.15, 0.146, v), lerp(0.662, 0.7205, smooth(v * 1.1)) - 0.034 * Math.abs(x) ** 3.4 * smooth(v * 2), lerp(-1.165, -1.283, v) - 0.03 * x * x]
  }
  const sheet = Array.from({ length: 5 }, (_, j) => Array.from({ length: 15 }, (_, i) => f(hood(i / 14, j / 4))))
  s.loft([...sheet, ...[...sheet].reverse().map((r) => r.map((p) => add(p, [0, -0.005, 0.001])))].map((r) => [...r, r[0]]), { kind: 'carbon' })
  s.tube(Array.from({ length: 17 }, (_, i) => f(add(hood(i / 16, 1), [0, -0.001, -0.002]))), () => [0.0058, 0.0048], 6, { kind: 'rubber' })
  // On it a small camera with two lenses that watches the driver, two bolts and two notices.
  const eye = f([0, 0.7265, -1.262])
  s.plate(rounded(0.026, -0.0075, 0.0075, 0.006), 0, 0.02, 0.002, { kind: 'plastic' }, { place: new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0.9, 0.44), new THREE.Vector3(0, 0.44, -0.9)).setPosition(...eye) })
  for (const side of sides) {
    s.tube([add(eye, [side * 0.0125, 0.0075, -0.0165]), add(eye, [side * 0.0125, 0.0092, -0.0202])], () => [0.0055, 0.0055], 10, { kind: 'visor' }, { round: 1 })
    s.screw(f([side * 0.058, 0.7125, -1.252]), 0.0062, [0, 1, -0.3])
    s.screw(f([side * 0.112, 0.7, -1.242]), 0.0045, [side * 0.3, 1, -0.2])
    const cell = side > 0 ? 0 : 1
    s.mesh([[0.102, -1.273], [0.072, -1.273], [0.072, -1.243], [0.102, -1.243]].map(([x, z]) => f([side * x, z < -1.26 ? 0.7192 : 0.7145, z])), Array.from({ length: 4 }, (): V3 => unit([side * 0.12, 1, -0.25])), side > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3], { kind: 'plastic', print: (p) => [(cell + (side * 0.102 - p[0] + (side > 0 ? 0 : -0.03)) / 0.03) / 6, (p[2] - front + 1.273) / 0.03, SLOT.sticker] })
    // Bolts through the foot of the halo.
    for (const z of [-0.975, -1.015]) s.screw(f([side * 0.027, 0.6625, z]), 0.0052)
    // Knobs on the wall beside the wheel: brake balance on the left and the switch that cuts everything on the right.
    const wall: V3 = f([side * 0.186, 0.628, -1.335])
    s.tube([wall, add(wall, [-side * 0.012, 0.004, -0.006])], () => [0.0095, 0.0095], 10, { kind: side > 0 ? 'metal' : 'red' }, { up: [0, 0, 1], round: 1 })
  }

  // The tube to drink from and the cable to the radio.
  s.tube(path([[0.07, 0.655, -1.725], [0.125, 0.64, -1.69], [0.165, 0.655, -1.7], [0.182, 0.7, -1.74]], 10), () => [0.0042, 0.0042], 6, { kind: 'visor' })
  s.tube(path(Array.from({ length: 22 }, (_, i): V3 => {
    const t = i / 21
    return [-lerp(0.118, 0.172, t) + 0.004 * Math.cos(i * 1.9), lerp(0.69, 0.715, t) - 0.03 * Math.sin(t * Math.PI) + 0.004 * Math.sin(i * 1.9), lerp(-1.83, -1.72, t)]
  }), 26), () => [0.0018, 0.0018], 3, { kind: 'plastic' })
  s.solid(box(0.012, 0.012, 0.02, f([-0.174, 0.722, -1.716])), { kind: 'red' })
  // The legs lie low enough for the hands to pass over them.
  for (const side of sides) s.tube(path([[side * 0.085, 0.4, -1.78], [side * 0.1, 0.425, -1.5], [side * 0.09, 0.405, -1.2]], 5), (t) => [lerp(0.082, 0.062, t), lerp(0.078, 0.06, t)], 9, { kind: 'suit' })
  // The seat behind the shoulders.
  s.tube(path([[-0.17, 0.6, -1.95], [0, 0.63, -1.98], [0.17, 0.6, -1.95]], 5), () => [0.09, 0.05], 8, { kind: 'cloth' })
}

function helmet(s: Shape, front: number) {
  const { at, size } = HEAD
  const centre: V3 = [at[0], at[1], at[2] + front]
  /** A point on the shell. `u` runs round from the right and `v` from the chin to the crown. */
  const shell = (u: number, v: number, out = 0): V3 => {
    const [a, b] = [u * Math.PI * 2, (v - 0.5) * Math.PI]
    let [x, y, z] = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]
    const low = Math.max(0, -y)
    // A chin that sticks out, a jaw that tucks in, and a lip at the back that keeps the air on the shell.
    x *= 1 - low * 0.18
    const tail = z < 0 ? 0.075 * Math.exp(-(((y - 0.42) / 0.16) ** 2)) * smooth(-z * 1.6) : 0
    z = z > 0 ? z * (1 + 0.1 * low - 0.06 * Math.max(0, y)) : z * (1 + 0.08 * Math.max(0, 0.6 - Math.abs(y))) - tail
    y *= 1 - 0.035 * Math.exp(-((x / 0.16) ** 2)) * smooth(y * 1.4 - 0.4)
    return add(centre, [x * (size[0] + out), y * (size[1] + out), z * (size[2] + out)])
  }
  const [round, tall] = [36, 19]
  s.loft(Array.from({ length: tall + 1 }, (_, j) => Array.from({ length: round + 1 }, (_, i) => shell((i % round) / round, lerp(0.004, 0.9992, j / tall)))), {
    kind: 'helmet',
    print: (p, n) => [-p[0] / 0.058, (p[2] - centre[2] - 0.05) / 0.0195, n[1] > 0.2 ? SLOT.crown : SLOT.none],
  })
  // The visor stands a little proud, with a strip along its top edge and tabs to tear off.
  const across = (u: number) => 0.25 + (u - 0.5) * 0.47
  const visor = Array.from({ length: 4 }, (_, j) => Array.from({ length: 17 }, (_, i) => shell(across(i / 16), lerp(0.46, 0.625, j / 3), 0.0035)))
  s.loft([...visor, ...[...visor].reverse().map((r) => r.map((p) => add(p, unit(add(centre, p, -1)), 0.006)))].map((r) => [...r, r[0]]), { kind: 'visor' })
  s.tube(Array.from({ length: 17 }, (_, i) => shell(across(i / 16), 0.63, 0.002)), () => [0.0035, 0.0055], 5, { kind: 'plastic' })
  for (const side of sides) {
    s.screw(shell(0.25 + side * 0.215, 0.55, 0.004), 0.01, [-side, 0.05, 0.25])
    s.tube([shell(0.25 + side * 0.17, 0.585, 0.006), shell(0.25 + side * 0.195, 0.585, 0.009)], () => [0.0045, 0.0018], 6, { kind: 'red' })
    // Intakes on the forehead and outlets at the back.
    const scoop = (from: V3, to: V3) => {
      const [a, b] = [1 / 3, 2 / 3].map((t): V3 => [side * lerp(from[0], to[0], t), 0, lerp(from[2], to[2], t)])
      const drop = ([x, , z]: V3, out: number): V3 => add(centre, [x, size[1] * (0.985 * Math.sqrt(Math.max(0, 1 - (x / size[0]) ** 2 - (z / size[2]) ** 2))) + out, z])
      s.tube(curve([drop([side * from[0], 0, from[2]], -0.002), drop(a, 0.0025), drop(b, 0.0025), drop([side * to[0], 0, to[2]], -0.003)], 5), (t) => [lerp(0.0085, 0.005, t), 0.004], 8, { kind: 'plastic' })
    }
    scoop([0.04, 0, 0.012], [0.036, 0, -0.03])
    scoop([0.05, 0, -0.06], [0.042, 0, -0.105])
  }
  // The flat aerial for the radio, under a patch on the crown.
  s.solid(new THREE.CylinderGeometry(0.0115, 0.0135, 0.003, 12).translate(...shell(0.75, 0.9, 0.001)), { kind: 'plastic' })
}

/** The whole cockpit in one mesh, in the frame of a car. It is measured from a point `front` metres ahead of the car's middle. */
export function buildCockpit(modern: boolean, front: number): THREE.BufferGeometry {
  const s = new Shape()
  surroundings(s, front)
  helmet(s, front)
  steeringWheel(s, modern)
  for (const side of sides) {
    hand(s, side)
    arm(s, side)
  }
  return s.build()
}
