import * as THREE from 'three'
import type { Course, Pose } from '../engine/course'

export type View = 'map' | 'tv' | 'chase' | 'onboard' | 'heli'

/** What the cameras need to know about the scenery. */
export interface Sight {
  blocked(x: number, z: number): boolean
  /** True when a tree or building stands between two points. */
  hides(from: THREE.Vector3, to: THREE.Vector3): boolean
  /** 1 where the road is in a tunnel, easing to 0 over `reach` metres on both sides. */
  roof(progress: number, reach?: number): number
}

export interface Orbit {
  /** Radians round the car, and radians of tilt. */
  yaw: number
  tilt: number
}

/** A camera that does not follow a car. `drift` is how far it slides to each side of where it stands. */
export interface Shot {
  eye: THREE.Vector3
  target: THREE.Vector3
  drift?: THREE.Vector3
}

const vector = ({ x, y, z }: { x: number; y: number; z: number }) => new THREE.Vector3(x, y, z)

/** Seconds for one slow slide there and back. */
const SWAY = 44

/** Each trackside camera covers a stretch of road, checked at this many places. */
const SLOTS = 11

/** Places the camera from the race time alone, so jumping about in time never leaves it behind. */
export class Cameras {
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.5, 6000)
  /** Films the start again for the small screen. */
  readonly second = new THREE.PerspectiveCamera(40, 16 / 9, 1, 6000)
  private beside?: THREE.Vector3
  /** The trackside camera for each short piece of the lap. */
  private spots: THREE.Vector3[] = []

  constructor(private course: Course, private world: Sight) {
    const count = Math.max(8, Math.round(course.length / 330))
    for (let i = 0; i < count; i++) this.spots.push(...this.cover(i / count, 1 / count))
  }

  /** Picks the camera that sees most of a stretch, then cuts to others where that one is blocked. */
  private cover(from: number, long: number): THREE.Vector3[] {
    // Three places to each piece of road: its start, middle and end. Cars run wide, so check both sides too.
    const points = Array.from({ length: SLOTS * 2 + 1 }, (_, i) => {
      return [0, -5, 5].map((off) => {
        const p = this.course.at(from + (i / (SLOTS * 2)) * long, off)
        return new THREE.Vector3(p.x, p.y + 0.6, p.z)
      })
    })
    const targets = Array.from({ length: SLOTS }, (_, i) => points[i * 2 + 1][0])
    const sees = (spot: THREE.Vector3) => {
      const clear = points.map((across) => !across.some((p) => this.world.hides(spot, p)))
      return targets.map((_, i) => clear[i * 2] && clear[i * 2 + 1] && clear[i * 2 + 2])
    }
    const options: { spot: THREE.Vector3; seen: boolean[] }[] = []
    for (const spot of this.places(from + long / 2)) {
      const seen = sees(spot)
      if (seen.every(Boolean)) return targets.map(() => spot)
      options.push({ spot, seen })
    }
    const indoors = this.world.roof(from) || this.world.roof(from + long / 2) || this.world.roof(from + long)
    for (const part of indoors ? [0.05, 0.2, 0.35, 0.65, 0.8, 0.95] : [0.15, 0.85]) {
      for (const spot of this.places(from + long * part)) options.push({ spot, seen: sees(spot) })
    }
    const out: THREE.Vector3[] = new Array(SLOTS)
    const left = new Set(targets.keys())
    while (left.size) {
      const gain = (o: { seen: boolean[] }) => [...left].filter((i) => o.seen[i]).length
      const best = options.reduce((a, b) => (gain(b) > gain(a) ? b : a))
      if (!gain(best)) break
      for (const i of [...left]) {
        if (!best.seen[i]) continue
        out[i] = best.spot
        left.delete(i)
      }
    }
    // Anything still hidden is filmed from right above it, or from under the roof of a tunnel.
    for (const i of left) out[i] = this.world.roof(from + (i / SLOTS) * long, 20) ? this.under(from + ((i + 1.5) / SLOTS) * long, 1) : targets[i].clone().add(new THREE.Vector3(6, 16, 6))
    return out
  }

  /** High on the wall of a tunnel. */
  private under(progress: number, side: number) {
    const e = this.course.edges(progress)
    const p = this.course.at(progress, side * ((side < 0 ? e.left : e.right) + 0.7))
    return new THREE.Vector3(p.x, p.y + 3.7, p.z)
  }

  /** Places to film from beside the road, best first: the outside of the bend, then a crane over the edge. */
  private *places(progress: number) {
    const { course } = this
    const road = course.at(progress)
    const edges = course.edges(progress)
    const outside = course.bend(progress) > 0 ? -1 : 1
    if (this.world.roof(progress)) {
      for (const side of [outside, -outside]) yield this.under(progress, side)
      return
    }
    for (const away of [13, 10, 17, 7, 22]) {
      for (const side of [outside, -outside]) {
        const off = (side < 0 ? edges.left : edges.right) + away
        const p = course.at(progress, side * off)
        const land = course.survey(p.x, p.z)
        if (land.away < off - 2 || this.world.blocked(p.x, p.z)) continue
        for (const up of [5.5, 10]) yield new THREE.Vector3(p.x, Math.max(land.y, road.y) + up, p.z)
      }
    }
    for (const side of [outside, -outside]) {
      const p = course.at(progress, side * (side < 0 ? edges.left : edges.right))
      for (const up of [8, 14]) yield new THREE.Vector3(p.x, p.y + up, p.z)
    }
  }

  /**
   * Films a shot that is `seconds` old, or a still one at 0. `cover` is the part of the picture that
   * something lies over, from 0 to 1 of the width on the left, so the view keeps to the rest.
   */
  hold({ eye, target, drift }: Shot, seconds: number, cover: number) {
    const { camera } = this
    const sway = Math.sin((seconds / SWAY) * Math.PI * 2)
    camera.position.copy(eye)
    const at = target.clone()
    if (drift) {
      camera.position.addScaledVector(drift, sway)
      at.addScaledVector(drift, sway)
    }
    camera.lookAt(at)
    this.lens(50, 0.5)
    if (cover) {
      camera.projectionMatrix.elements[8] -= cover
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    }
  }

  /** In front of the first car on the grid, slowly coming closer. */
  grid(first: Pick<Pose, 'x' | 'y' | 'z' | 'dx' | 'dz'>, progress: number, seconds: number) {
    const { camera, course } = this
    const near = 1 - Math.exp(-seconds / 5)
    const middle = course.at(progress)
    // Stand on the emptier side of the road, so that the second row is not behind the first.
    const side = Math.sign((first.x - middle.x) * -middle.dz + (first.z - middle.z) * middle.dx) || 1
    const eye = course.at(progress + (21 - near * 8) / course.length, -side * 2.6)
    const back = course.at(progress - 26 / course.length)
    camera.position.set(eye.x, eye.y + 2.5 + near * 0.9, eye.z)
    camera.lookAt(back.x, back.y + 0.6, back.z)
    this.lens(46, 0.5)
  }

  /** Where the two pieces of the replay are filmed from: high up ahead of the grid, and beside turn one. */
  again(shot: number, bend: number, cars: { x: number; y: number; z: number }[]) {
    const { second, course, world } = this
    const at = cars.reduce<THREE.Vector3>((sum, c) => sum.add(vector(c)), new THREE.Vector3()).divideScalar(cars.length || 1)
    if (shot === 0) {
      const p = course.at(105 / course.length, 5)
      second.position.set(p.x, p.y + 15, p.z)
      second.fov = 24
    } else {
      const corner = vector(course.at(bend))
      // Somewhere the trackside cameras do not stand, so it is a new look at the corner.
      this.beside ??= [...this.places(bend)].find((p) => !this.spots.some((s) => s.equals(p)) && !world.hides(p, corner)) ?? corner.add(new THREE.Vector3(5, 14, 5))
      second.position.copy(this.beside)
      second.fov = Math.min(46, Math.max(14, THREE.MathUtils.radToDeg(2 * Math.atan(11 / this.beside.distanceTo(at)))))
    }
    second.lookAt(at.x, at.y + 0.6, at.z)
    second.updateProjectionMatrix()
    second.updateMatrixWorld()
  }

  /** `spot` films the car from somewhere else than the usual trackside cameras, as in the pits. */
  place(view: View, car: Pick<Pose, 'x' | 'y' | 'z' | 'dx' | 'dz' | 'slope'>, progress: number, orbit: Orbit, spot: THREE.Vector3 | null = null) {
    const { camera, course } = this
    const eye = camera.position
    let fov = 60
    let near = 0.5
    const lap = progress - Math.floor(progress)
    if (view === 'tv') {
      eye.copy(spot ?? this.spots[Math.min(Math.floor(lap * this.spots.length), this.spots.length - 1)])
      const far = Math.hypot(eye.x - car.x, eye.z - car.z, eye.y - car.y)
      // A longer lens when the car is far away, as a camera operator would.
      fov = Math.min(50, Math.max(6, THREE.MathUtils.radToDeg(2 * Math.atan(9 / far))))
      near = 1
      camera.lookAt(car.x, car.y + 1, car.z)
    } else if (view === 'onboard') {
      eye.set(car.x - car.dx * 0.75, car.y + 1.32 - car.slope * 0.75, car.z - car.dz * 0.75)
      fov = 68
      near = 0.12
      camera.lookAt(eye.x + car.dx * 20, eye.y + car.slope * 20 - 1.9, eye.z + car.dz * 20)
    } else {
      const heli = view === 'heli'
      // It cannot see through a roof, so there it comes down behind the car.
      const low = heli ? this.world.roof(progress, 110) ** 0.7 : 0
      const mix = (a: number, b: number) => a + (b - a) * low
      // The helicopter follows the general direction of the road, not every kink in it.
      const reach = (heli ? mix(130, 12) : 12) / course.length
      const [a, b] = [course.at(progress - reach), course.at(progress + reach)]
      const len = Math.hypot(b.x - a.x, b.z - a.z) || 1
      let [hx, hz] = heli ? [(b.x - a.x) / len, (b.z - a.z) / len] : [car.dx, car.dz]
      const [c, s] = [Math.cos(orbit.yaw), Math.sin(orbit.yaw)]
      ;[hx, hz] = [hx * c - hz * s, hx * s + hz * c]
      const tilt = Math.min(1.45, Math.max(0.04, (heli ? mix(0.72, 0.215) : 0.215) + orbit.tilt * (1 - low)))
      const far = heli ? mix(62, 7.6) : 7.6
      const flat = Math.cos(tilt) * far
      eye.set(car.x - hx * flat, car.y + 0.9 + Math.sin(tilt) * far, car.z - hz * flat)
      const behind = orbit.yaw === 0 && !heli ? car.y - car.slope * flat + 1.3 : -Infinity
      const land = heli ? -Infinity : course.survey(eye.x, eye.z).y + 0.8
      eye.y = Math.max(eye.y - (heli ? 0 : car.slope * flat * Math.cos(orbit.yaw)), behind, land)
      fov = heli ? mix(45, 60) : 60
      const ahead = heli ? mix(10, 5) : 5
      camera.lookAt(car.x + hx * ahead, car.y + 0.9 + (heli ? 0 : car.slope * ahead * Math.cos(orbit.yaw)), car.z + hz * ahead)
    }
    this.lens(fov, near)
  }

  private lens(fov: number, near: number) {
    const { camera } = this
    // Keep the same width in view on a tall phone screen.
    const wide = Math.min(1, camera.aspect / 1.35)
    camera.fov = Math.min(80, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) / wide)))
    camera.near = near
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
}
