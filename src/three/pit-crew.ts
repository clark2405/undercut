import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Vec3 } from './pit-kit'

/** Lengths in metres for a person of 1.78 m. */
const BODY = { hip: 0.93, thigh: 0.45, shin: 0.45, ankle: 0.08, torso: 0.5, shoulder: 0.2, upper: 0.29, fore: 0.27, hipWide: 0.1 }

/** What a person is doing, in their own frame: +z ahead, +x to their left, feet on y = 0. */
export interface Stance {
  /** Middle of the hips. */
  hips: Vec3
  /** How far the back bends forward, and how far the upper body turns to the left, in radians. */
  bend: number
  turn?: number
  /** Where the feet and hands are, left first. */
  feet: [Vec3, Vec3]
  hands: [Vec3, Vec3]
  /** How far the head looks down, in radians. */
  nod?: number
}

const PARTS = ['helmet', 'torso', 'upper', 'fore', 'thigh', 'shin', 'glove', 'boot'] as const
type Part = (typeof PARTS)[number]
const EACH: Record<Part, number> = { helmet: 1, torso: 1, upper: 2, fore: 2, thigh: 2, shin: 2, glove: 2, boot: 2 }

/** Which colour a surface takes: the suit, the team colour, or one of its own. */
const MASK = { suit: 0, team: 1, black: 2, visor: 3, trim: 4 }

function painted(geometry: THREE.BufferGeometry, mask: (x: number, y: number, z: number) => number): THREE.BufferGeometry {
  const g = geometry.index ? geometry.toNonIndexed() : geometry
  const p = g.getAttribute('position')
  const values = new Float32Array(p.count)
  for (let i = 0; i < p.count; i += 3) {
    const mid = (get: (k: number) => number) => (get(i) + get(i + 1) + get(i + 2)) / 3
    values.fill(mask(mid((k) => p.getX(k)), mid((k) => p.getY(k)), mid((k) => p.getZ(k))), i, i + 3)
  }
  g.setAttribute('mask', new THREE.BufferAttribute(values, 1))
  g.deleteAttribute('uv')
  return g
}

/** A limb from its joint down to the next: thicker at the top, along -y. */
function limb(length: number, top: number, bottom: number, sides: number): THREE.BufferGeometry {
  const steps: THREE.Vector2[] = []
  for (let i = 0; i <= 3; i++) steps.push(new THREE.Vector2(Math.sin((i / 3) * Math.PI * 0.5) * bottom, -length - Math.cos((i / 3) * Math.PI * 0.5) * bottom * 0.9))
  steps.push(new THREE.Vector2((top * 1.06 + bottom) / 2, -length * 0.5))
  for (let i = 0; i <= 3; i++) steps.push(new THREE.Vector2(Math.max(Math.cos((i / 3) * Math.PI * 0.5) * top, 0.0001), Math.sin((i / 3) * Math.PI * 0.5) * top * 0.9))
  return new THREE.LatheGeometry(steps, sides)
}

/** The shapes a person is made of. `fine` people are for close by. */
function shapes(fine: boolean): Record<Part, THREE.BufferGeometry> {
  const sides = fine ? 12 : 7
  // Hips at the origin, shoulders at the top: a flattened barrel.
  const profile = [[0.001, -0.13], [0.09, -0.12], [0.145, -0.04], [0.142, 0.06], [0.135, 0.16], [0.155, 0.3], [0.168, 0.42], [0.15, 0.49], [0.075, 0.535], [0.058, 0.56], [0.055, 0.6]]
  const torso = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), fine ? 16 : 8)
  torso.scale(1.12, 1, 0.76)
  torso.computeVertexNormals()
  const skull = new THREE.SphereGeometry(0.142, fine ? 20 : 9, fine ? 14 : 7)
  skull.scale(0.92, 1, 1.12)
  skull.translate(0, 0.1, 0.01)
  const chin = new THREE.SphereGeometry(0.1, fine ? 14 : 7, fine ? 8 : 5)
  chin.scale(1.02, 0.7, 1.05)
  chin.translate(0, 0.01, 0.055)
  const head = mergeGeometries([skull.toNonIndexed(), chin.toNonIndexed()])
  const glove = new THREE.SphereGeometry(0.052, fine ? 10 : 6, fine ? 8 : 4)
  glove.scale(0.8, 1.35, 1)
  glove.translate(0, -0.05, 0)
  const boot = new THREE.BoxGeometry(0.095, 0.09, 0.27, 1, 1, 2)
  const at = boot.getAttribute('position')
  for (let i = 0; i < at.count; i++) if (at.getZ(i) > 0.1 && at.getY(i) > 0) at.setY(i, 0.005)
  boot.translate(0, -0.035, 0.055)
  boot.computeVertexNormals()
  return {
    helmet: painted(head, (x, y, z) => (z > 0.07 && y > 0.055 && y < 0.145 && Math.abs(x) < 0.115 ? MASK.visor : y > 0.215 && Math.abs(x) < 0.05 ? MASK.trim : MASK.team)),
    torso: painted(torso, (x, y) => (y > 0.55 ? MASK.black : y > -0.02 && y < 0.02 ? MASK.black : y > 0.4 || (y > 0.05 && Math.abs(x) > 0.13) ? MASK.team : MASK.suit)),
    upper: painted(limb(BODY.upper, 0.062, 0.045, sides), (_, y) => (y > -0.08 ? MASK.team : MASK.suit)),
    fore: painted(limb(BODY.fore, 0.046, 0.034, sides), () => MASK.suit),
    thigh: painted(limb(BODY.thigh, 0.088, 0.062, sides), () => MASK.suit),
    shin: painted(limb(BODY.shin, 0.062, 0.044, sides), (_, y) => (y > -0.12 ? MASK.black : MASK.suit)),
    glove: painted(glove, () => MASK.black),
    boot: painted(boot, () => MASK.black),
  }
}

/** Cloth and helmets: the suit colour, the team colour over it, and black gear. */
function cloth(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.85 })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float mask; attribute vec3 suit; attribute vec3 team; flat varying float vMask; flat varying vec3 vSuit; flat varying vec3 vTeam;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMask = mask; vSuit = suit; vTeam = team;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nflat varying float vMask; flat varying vec3 vSuit; flat varying vec3 vTeam;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vMask < 0.5 ? vSuit : vMask < 1.5 ? vTeam : vMask < 2.5 ? vec3(0.012) : vMask < 3.5 ? vec3(0.008) : vec3(0.75);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMask > 2.5 && vMask < 3.5 ? 0.08 : roughness;')
  }
  material.customProgramCacheKey = () => 'pit-cloth'
  return material
}

const UP = new THREE.Vector3(0, 1, 0)
const DOWN = new THREE.Vector3(0, -1, 0)

/** Turns a stance into one matrix per body part, in the person's own frame. */
class Skeleton {
  private readonly a = new THREE.Vector3()
  private readonly b = new THREE.Vector3()
  private readonly c = new THREE.Vector3()
  private readonly q = new THREE.Quaternion()
  private readonly one = new THREE.Vector3(1, 1, 1)
  private readonly m = new THREE.Matrix4()
  private readonly trunk = new THREE.Matrix4()

  /** Bends a two-part limb from `root` so that it reaches `goal`, with the joint towards `pole`. */
  private limb(root: THREE.Vector3, goal: THREE.Vector3, one: number, two: number, pole: THREE.Vector3, put: (index: 0 | 1, m: THREE.Matrix4) => void): THREE.Vector3 {
    const way = this.a.subVectors(goal, root)
    const far = Math.min(way.length(), (one + two) * 0.999)
    way.normalize()
    const along = (one * one - two * two + far * far) / (2 * far)
    const out = Math.sqrt(Math.max(one * one - along * along, 0))
    const side = this.b.copy(pole).addScaledVector(way, -pole.dot(way)).normalize()
    const joint = new THREE.Vector3().copy(root).addScaledVector(way, along).addScaledVector(side, out)
    const end = new THREE.Vector3().copy(root).addScaledVector(way, far)
    this.q.setFromUnitVectors(DOWN, this.c.subVectors(joint, root).normalize())
    put(0, this.m.compose(root, this.q, this.one))
    this.q.setFromUnitVectors(DOWN, this.c.subVectors(end, joint).normalize())
    put(1, this.m.compose(joint, this.q, this.one))
    return end
  }

  solve(s: Stance, put: (part: Part, index: number, m: THREE.Matrix4) => void) {
    const turn = s.turn ?? 0
    const hips = new THREE.Vector3(...s.hips)
    this.q.setFromEuler(new THREE.Euler(s.bend, turn, 0, 'YXZ'))
    this.trunk.compose(hips, this.q, this.one)
    put('torso', 0, this.trunk)
    // The head stays level-ish however far the back bends.
    const neck = new THREE.Vector3(0, 0.6, 0.01).applyMatrix4(this.trunk)
    this.q.setFromEuler(new THREE.Euler(s.nod ?? 0.1, turn, 0, 'YXZ'))
    put('helmet', 0, this.m.compose(neck, this.q, this.one))

    for (const i of [0, 1] as const) {
      const side = i ? -1 : 1
      const shoulder = new THREE.Vector3(side * BODY.shoulder, BODY.torso - 0.045, 0).applyMatrix4(this.trunk)
      const elbow = new THREE.Vector3(side * 0.75, -0.6, -0.45)
      const hand = this.limb(shoulder, new THREE.Vector3(...s.hands[i]), BODY.upper, BODY.fore, elbow, (k, m) => put(k ? 'fore' : 'upper', i, m))
      put('glove', i, this.m.compose(hand, this.q, this.one))

      const hip = new THREE.Vector3(side * BODY.hipWide, -0.03, 0).applyMatrix4(this.trunk)
      const foot = new THREE.Vector3(...s.feet[i])
      foot.y += BODY.ankle
      const ankle = this.limb(hip, foot, BODY.thigh, BODY.shin, new THREE.Vector3(side * 0.18, 0.15, 1), (k, m) => put(k ? 'shin' : 'thigh', i, m))
      this.q.setFromAxisAngle(UP, side * 0.14)
      put('boot', i, this.m.compose(ankle, this.q, this.one))
    }
  }
}

const skeleton = new Skeleton()

/** People who move, drawn as instanced body parts. */
export class Figures {
  readonly object = new THREE.Group()
  private readonly meshes = new Map<Part, THREE.InstancedMesh>()
  private readonly made = new THREE.Matrix4()
  private readonly suit = new THREE.Color()
  private readonly team = new THREE.Color()
  private used = 0

  constructor(private readonly most: number) {
    const material = cloth()
    for (const [part, geometry] of Object.entries(shapes(true)) as [Part, THREE.BufferGeometry][]) {
      const count = most * EACH[part]
      for (const name of ['suit', 'team']) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage))
      const mesh = new THREE.InstancedMesh(geometry, material, count)
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      mesh.frustumCulled = false
      mesh.castShadow = mesh.receiveShadow = true
      this.meshes.set(part, mesh)
      this.object.add(mesh)
    }
  }

  begin() {
    this.used = 0
  }

  add(frame: THREE.Matrix4, stance: Stance, look: { suit: string; helmet: string }) {
    if (this.used >= this.most) return
    const slot = this.used++
    this.suit.set(look.suit)
    this.team.set(look.helmet)
    skeleton.solve(stance, (part, index, m) => {
      const mesh = this.meshes.get(part)!
      const i = slot * EACH[part] + index
      mesh.setMatrixAt(i, this.made.multiplyMatrices(frame, m))
      ;(mesh.geometry.getAttribute('suit') as THREE.InstancedBufferAttribute).setXYZ(i, this.suit.r, this.suit.g, this.suit.b)
      ;(mesh.geometry.getAttribute('team') as THREE.InstancedBufferAttribute).setXYZ(i, this.team.r, this.team.g, this.team.b)
    })
  }

  end() {
    this.object.visible = this.used > 0
    for (const [part, mesh] of this.meshes) {
      mesh.count = this.used * EACH[part]
      mesh.instanceMatrix.needsUpdate = true
      for (const name of ['suit', 'team']) mesh.geometry.getAttribute(name).needsUpdate = true
    }
  }

  get count() {
    return this.used
  }
}

/** People who keep one stance, each a single instance. */
export function statues(stance: Stance, people: { frame: THREE.Matrix4; look: { suit: string; helmet: string } }[]): THREE.InstancedMesh {
  const parts = shapes(false)
  const posed: THREE.BufferGeometry[] = []
  skeleton.solve(stance, (part, _, m) => posed.push(parts[part].clone().applyMatrix4(m)))
  const geometry = mergeGeometries(posed)
  const [suit, team] = [new Float32Array(people.length * 3), new Float32Array(people.length * 3)]
  const mesh = new THREE.InstancedMesh(geometry, cloth(), people.length)
  const c = new THREE.Color()
  people.forEach((p, i) => {
    mesh.setMatrixAt(i, p.frame)
    c.set(p.look.suit).toArray(suit, i * 3)
    c.set(p.look.helmet).toArray(team, i * 3)
  })
  geometry.setAttribute('suit', new THREE.InstancedBufferAttribute(suit, 3))
  geometry.setAttribute('team', new THREE.InstancedBufferAttribute(team, 3))
  mesh.castShadow = mesh.receiveShadow = true
  mesh.computeBoundingSphere()
  return mesh
}

export const STANCES = {
  stand: {
    hips: [0, BODY.hip, 0], bend: 0.03, feet: [[0.13, 0, 0.02], [-0.13, 0, -0.02]], hands: [[0.27, 0.86, 0.06], [-0.27, 0.86, 0.04]], nod: 0.06,
  },
  folded: {
    hips: [0, BODY.hip, 0], bend: 0.02, feet: [[0.17, 0, 0], [-0.17, 0, 0.03]], hands: [[-0.1, 1.2, 0.21], [0.1, 1.16, 0.23]], nod: 0.05,
  },
  seated: {
    hips: [0, 0.68, -0.06], bend: 0.22, feet: [[0.14, 0.2, 0.26], [-0.14, 0.2, 0.26]], hands: [[0.2, 0.93, 0.42], [-0.2, 0.93, 0.42]], nod: 0.16,
  },
} satisfies Record<string, Stance>

const lerp3 = (a: Vec3, b: Vec3, f: number): Vec3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]

export function blend(a: Stance, b: Stance, f: number): Stance {
  if (f <= 0) return a
  if (f >= 1) return b
  return {
    hips: lerp3(a.hips, b.hips, f), bend: a.bend + (b.bend - a.bend) * f, turn: (a.turn ?? 0) + ((b.turn ?? 0) - (a.turn ?? 0)) * f,
    nod: (a.nod ?? 0.1) + ((b.nod ?? 0.1) - (a.nod ?? 0.1)) * f,
    feet: [lerp3(a.feet[0], b.feet[0], f), lerp3(a.feet[1], b.feet[1], f)],
    hands: [lerp3(a.hands[0], b.hands[0], f), lerp3(a.hands[1], b.hands[1], f)],
  }
}

/** A step cycle. `phase` counts strides, and the hands can be kept busy carrying something. */
export function walking(phase: number, brisk: number, hands?: [Vec3, Vec3]): Stance {
  const a = phase * Math.PI * 2
  const reach = 0.2 + 0.16 * brisk
  const foot = (p: number): Vec3 => [0, Math.max(0, Math.sin(p)) * (0.07 + 0.09 * brisk), Math.cos(p) * reach]
  const [l, r] = [foot(a), foot(a + Math.PI)]
  const swing = Math.cos(a) * (0.14 + 0.12 * brisk)
  const lift = 0.86 + 0.2 * brisk
  return {
    hips: [0, BODY.hip - 0.035 - 0.03 * brisk + Math.abs(Math.sin(a)) * 0.02, 0], bend: 0.06 + brisk * 0.12, turn: Math.cos(a) * 0.07,
    feet: [[0.09, l[1], l[2]], [-0.09, r[1], r[2]]],
    hands: hands ?? [[0.25, lift, 0.08 - swing], [-0.25, lift, 0.08 + swing]], nod: 0.06,
  }
}
