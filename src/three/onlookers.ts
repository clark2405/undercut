import * as THREE from 'three'
import { CLOTHES, type Fans, VIEWS } from './crowd'
import { random } from './textures'

/** How many people near the camera are solid, and how far from it the last of them stand. */
const MOST = 24
const REACH = 42
/** Metres of a row for each of them. */
const APART = 2.6

type Ring = readonly [y: number, wide: number, deep: number]

/** One person of few faces: a lathe turned for each part. Red tells which part a corner belongs to: 0 clothes, 0.5 skin, 1 trousers and hair. */
function person() {
  const [position, part, index]: number[][] = [[], [], []]
  const tube = (rings: readonly Ring[], sides: number, kind: number, x = 0, z = 0, lean: readonly [number, number] = [0, 0]) => {
    const first = part.length
    rings.forEach(([y, w, d]) => {
      const f = (y - rings[0][0]) / (rings[rings.length - 1][0] - rings[0][0] || 1)
      for (let i = 0; i < sides; i++) {
        const a = ((i + 0.5) / sides) * Math.PI * 2
        position.push(x + lean[0] * f + Math.cos(a) * w, y, z + lean[1] * f + Math.sin(a) * d)
        part.push(kind)
      }
    })
    for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < sides; i++) {
      const [a, b] = [first + r * sides + i, first + r * sides + ((i + 1) % sides)]
      index.push(a, a + sides, b, b, a + sides, b + sides)
    }
  }
  for (const s of [-1, 1]) {
    tube([[0, 0.06, 0.1], [0.45, 0.065, 0.075], [0.88, 0.09, 0.095]], 5, 1, s * 0.09)
    // Upper arms hang, forearms come forward to the rail.
    tube([[1.12, 0.05, 0.05], [1.4, 0.06, 0.065]], 4, 0, s * 0.27, -0.02, [-s * 0.05, 0.02])
    tube([[1.02, 0.035, 0.035], [1.13, 0.045, 0.045]], 4, 0.5, s * 0.17, -0.24, [s * 0.1, 0.22])
  }
  tube([[0.84, 0.165, 0.11], [1.1, 0.17, 0.115], [1.36, 0.215, 0.12], [1.47, 0.08, 0.07]], 8, 0)
  tube([[1.44, 0.055, 0.055], [1.54, 0.055, 0.06]], 5, 0.5)
  tube([[1.5, 0.04, 0.05], [1.56, 0.075, 0.09], [1.64, 0.085, 0.1], [1.7, 0.08, 0.09]], 7, 0.5)
  tube([[1.62, 0.09, 0.106], [1.71, 0.086, 0.1], [1.77, 0.02, 0.02]], 7, 1, 0, 0.012)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

/** Lower rows than this many metres are people who sit on the ground. */
const LOW = 1.3

/** Points no more than 4 m apart along every row of people who sit on the ground. */
export function seated(rows: THREE.BufferGeometry): THREE.Vector3[] {
  const p = rows.getAttribute('position').array
  // What is drawn for a look from above belongs to a row that is here already.
  const kind = rows.getAttribute('kind')?.array
  const out: THREE.Vector3[] = []
  for (let i = 0; i < p.length; i += 12) {
    if (p[i + 10] - p[i + 1] >= LOW || (kind && kind[i / 3] > VIEWS.down)) continue
    const n = Math.max(1, Math.ceil(Math.hypot(p[i + 3] - p[i], p[i + 5] - p[i + 2]) / 4))
    for (let k = 0; k < n; k++) {
      const f = (k + 0.5) / n
      out.push(new THREE.Vector3(p[i] + (p[i + 3] - p[i]) * f, p[i + 1] + (p[i + 4] - p[i + 1]) * f, p[i + 2] + (p[i + 5] - p[i + 2]) * f))
    }
  }
  return out
}

/**
 * A few solid people among the drawn ones, always those nearest the camera. They stand at places on the rows that never
 * change, so nobody jumps about when the camera moves; the ones furthest off are drawn smaller until they are gone.
 */
export class Onlookers {
  readonly mesh: THREE.InstancedMesh
  private last = new THREE.Vector3(Infinity, 0, 0)
  private wear: THREE.Color[]
  private theirs: THREE.Color[]
  private share: number

  /** `rows` is the mesh of the drawn crowd, four corners to a row: its feet first, then its heads the other way round. */
  constructor(private rows: THREE.BufferGeometry, night: boolean, fans?: Fans) {
    const material = new THREE.MeshStandardMaterial({ roughness: 0.9 })
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float part;\nvarying float vPart;\nvarying float vWho;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart = part;\nvWho = fract(instanceMatrix[3].x * 0.713 + instanceMatrix[3].z * 0.377);')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vPart;\nvarying float vWho;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 skin = mix(vec3(0.62, 0.4, 0.27), vec3(0.16, 0.075, 0.04), vWho * vWho);
          vec3 dark = mix(vec3(0.02, 0.016, 0.014), vec3(0.07, 0.085, 0.12), fract(vWho * 7.0));
          if (vPart > 0.25) diffuseColor.rgb = (vPart > 0.75 ? dark : skin) * ${night ? '0.42' : '0.68'};`)
    }
    material.customProgramCacheKey = () => `onlooker ${night}`
    this.mesh = new THREE.InstancedMesh(person(), material, MOST)
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.mesh.frustumCulled = false
    this.mesh.receiveShadow = true
    this.mesh.count = 0
    const tint = (hex: string) => new THREE.Color(hex).multiplyScalar(night ? 0.42 : 0.68)
    this.wear = CLOTHES.map(tint)
    this.theirs = (fans?.colors ?? []).map(tint)
    this.share = this.theirs.length ? fans!.share : 0
    this.mesh.setColorAt(0, this.wear[0])
  }

  look(camera: THREE.Vector3, high: boolean) {
    if (this.last.distanceToSquared(camera) < 1.5) return
    this.last.copy(camera)
    const p = this.rows.getAttribute('position').array
    const kind = this.rows.getAttribute('kind')?.array
    const near: { x: number; y: number; z: number; turn: number; away: number; id: number }[] = []
    for (let i = 0; i < p.length; i += 12) {
      // Who sits on the ground is not among those who stand.
      if (p[i + 10] - p[i + 1] < LOW || (kind && kind[i / 3] > VIEWS.down)) continue
      // Rows are at most a few dozen metres long, so most are passed over at once.
      const [ax, ay, az, dx, dz] = [p[i], p[i + 1], p[i + 2], p[i + 3] - p[i], p[i + 5] - p[i + 2]]
      const long = Math.hypot(dx, dz)
      if (Math.abs(ay - camera.y) > REACH || Math.hypot(ax + dx / 2 - camera.x, az + dz / 2 - camera.z) > REACH + long / 2) continue
      // They look the way their row leans back from, or else at whoever comes past.
      const [bx, bz] = [ax - p[i + 9], az - p[i + 11]]
      const [vx, vz] = Math.hypot(bx, bz) > 0.05 ? [bx, bz] : [camera.x - ax, camera.z - az]
      const side = dx * vz - dz * vx < 0 ? -1 : 1
      const turn = Math.atan2(side * dz, -side * dx)
      const roll = random(i + 5)
      for (let m = roll() * APART * 2; m < long - 0.3; m += APART * (0.4 + roll() * 1.6)) {
        const [x, y, z] = [ax + (dx * m) / long, ay + ((p[i + 4] - ay) * m) / long, az + (dz * m) / long]
        const away = Math.hypot(x - camera.x, y - camera.y, z - camera.z)
        if (away < REACH) near.push({ x, y, z, turn, away, id: i * 31 + Math.round(m * 10) })
      }
    }
    const most = high ? MOST : MOST / 3
    if (near.length > most) near.sort((a, b) => a.away - b.away).length = most
    // Whoever is last on the list is about to go, or has just come.
    const edge = near.length === most ? near[most - 1].away : REACH
    const [m, q, s, at, up] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]
    near.forEach((n, i) => {
      const roll = random(n.id)
      const size = (0.94 + roll() * 0.12) * THREE.MathUtils.smoothstep(edge - n.away, 0, 3)
      this.mesh.setMatrixAt(i, m.compose(at.set(n.x, n.y - 0.05, n.z), q.setFromAxisAngle(up, n.turn + (roll() - 0.5) * 0.9), s.setScalar(size)))
      const list = roll() < this.share ? this.theirs : this.wear
      this.mesh.setColorAt(i, list[Math.floor(roll() * list.length)])
    })
    this.mesh.count = near.length
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }
}
