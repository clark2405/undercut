import * as THREE from 'three'
import type { Course } from '../engine/course'
import type { Replay } from '../engine/replay'
import { turnOne } from '../start'
import type { Sight } from './cameras'

type Point = { x: number; y: number; z: number }

/** Seconds into the countdown when the picture cuts from behind the grid to the camera ahead of it. */
const CUT = 2.8
/** Seconds the field takes to get through turn one, after which the usual cameras take over. */
const THROUGH = 4.5
/** Metres before turn one where its own camera takes over, or less where something hides that. */
const BRAKING = 125
/** The leader is this close to the camera ahead of the grid when the picture cuts away. */
const NEAR = 55

const vector = ({ x, y, z }: Point, up = 0) => new THREE.Vector3(x, y + up, z)
const ease = (v: number) => v * v * (3 - 2 * v)

/**
 * Films the start as it is on television: from behind the last row while the first light comes on, then head-on
 * from far up the straight through a long lens until the field is close, from a helicopter if turn one
 * is a long way off, and from high up over turn one.
 * All of it comes from the race time alone, like the other cameras.
 */
export class StartCameras {
  /** Race time at which the usual cameras take over. */
  readonly end: number
  /** What the picture is about now, which is where the shadows have to be. */
  readonly middle = new THREE.Vector3()
  private readonly cars: number[]
  private readonly ahead: THREE.Vector3
  /** How far round the lap the camera ahead of the grid stands. */
  private readonly mark: number
  private readonly corner: THREE.Vector3
  /** Behind the last row, or null where something is in the way. */
  private readonly behind: { eye: THREE.Vector3; target: THREE.Vector3 } | null
  private readonly bend: number
  private readonly braking: number
  /** Race times of the cuts to the helicopter and to turn one. */
  private readonly cuts: [number, number]

  constructor(private readonly course: Course, private readonly world: Sight, private readonly replay: Replay) {
    // Someone who starts from the pits is not on the grid.
    this.cars = replay.meta.drivers.flatMap((d, car) => (d.pits[0]?.[0] === 0 ? [] : [car]))
    this.cars.sort((a, b) => course.progress(b, 0) - course.progress(a, 0))
    const poses = course.poses(0)
    const grid = this.cars.map((car) => vector(poses[car], 0.7))
    this.bend = turnOne(replay)
    this.ahead = this.headOn(grid)
    const start = course.progress(this.cars[0], 0)
    const gone = course.survey(this.ahead.x, this.ahead.z).progress - start
    this.mark = start + gone - Math.floor(gone)
    this.corner = this.over()
    this.behind = this.rear(grid)

    const long = course.length
    let clear = 20
    while (clear < BRAKING && !world.hides(this.corner, vector(course.at(this.bend - (clear + 10) / long), 0.7))) clear += 5
    this.braking = clear
    const reach = (metres: number) => {
      let t = 0
      while (t < 30 && this.lead(t) * long < metres) t += 0.1
      return t
    }
    const turn = reach(this.bend * long - clear)
    const front = grid[0]
    const way = vector(this.ahead).sub(front).setY(0)
    const far = way.length()
    way.normalize()
    const close = (metres: number) => {
      let t = 0
      while (t < turn && far - this.front(t).sub(front).dot(way) > metres) t += 0.1
      return t
    }
    const near = close(NEAR)
    // A few cars pass under the camera before it lets go, if turn one is about to come into view.
    const past = close(12)
    // From the air for the time in between, unless that would only be a flash or bridges are in the way.
    const air = Array.from({ length: 8 }, (_, i) => near + ((i + 0.5) / 8) * (turn - near)).filter((t) => {
      const { eye, target } = this.air(t)
      return world.hides(eye, target)
    }).length
    // Behind a safety car they leave one by one, and the camera waits for the rest.
    const strung = this.cars.filter((car) => (this.lead(turn) - replay.progress(car, turn)) * long < 170).length < this.cars.length / 2
    this.cuts = strung ? [Infinity, Infinity] : turn - past < 0.8 || air > 2 ? [past, past] : [Math.min(near, Math.max(turn - 1.8, near * 0.8)), turn]
    this.end = Math.min(30, reach(this.bend * long) + THROUGH)
  }

  private lead(t: number) {
    return Math.max(...this.cars.map((car) => this.replay.progress(car, t)))
  }

  private front(t: number) {
    return vector(this.course.at(this.lead(t)))
  }

  /** How many of some points can be seen from a place, from 0 to 1. */
  private seen(eye: THREE.Vector3, points: THREE.Vector3[]) {
    return points.filter((p) => !this.world.hides(eye, p)).length / points.length
  }

  /** What the lamp posts close in front of a camera cost it. */
  private posts(eye: Point, target: Point) {
    const way = Math.atan2(target.z - eye.z, target.x - eye.x)
    return this.world.posts.reduce((sum, p) => {
      const far = Math.hypot(p.x - eye.x, p.y - eye.z)
      if (far > 60 || Math.cos(Math.atan2(p.y - eye.z, p.x - eye.x) - way) < 0.8) return sum
      return sum + Math.min(0.4, 3 / far)
    }, 0)
  }

  /** The place with the clearest view. `cost` is what speaks against it, where 1 is as bad as seeing nothing. */
  private best(eyes: Iterable<{ eye: THREE.Vector3; cost: number }>, points: THREE.Vector3[]) {
    let best: { eye: THREE.Vector3; worth: number } | null = null
    for (const { eye, cost } of eyes) {
      if (best && 1 - cost <= best.worth) continue
      const worth = this.seen(eye, points) - cost
      if (!best || worth > best.worth) best = { eye, worth }
    }
    return best?.eye ?? null
  }

  /** How much of the grid is behind the lamps or the truss of the start lights. */
  private gantry(eye: THREE.Vector3, grid: THREE.Vector3[]) {
    const { course } = this
    const g = course.at((course.startLine() + 12) / course.length)
    const ahead = (p: Point) => (p.x - g.x) * g.dx + (p.z - g.z) * g.dz
    return grid.reduce((sum, car) => {
      const [a, b] = [ahead(eye), ahead(car)]
      if (a * b >= 0) return sum
      const p = eye.clone().lerp(car, a / (a - b))
      const up = p.y - g.y
      const across = Math.abs((p.z - g.z) * g.dx - (p.x - g.x) * g.dz)
      return sum + (up > 4.8 && up < 6.9 && across < 4 ? 1 : up >= 6.9 && up < 8 ? 0.4 : 0)
    }, 0) / grid.length
  }

  /** A high place beyond the straight, in line with the first row. Where the road bends early, it stands closer. */
  private headOn(grid: THREE.Vector3[]) {
    const { course } = this
    const front = grid[0]
    const start = course.progress(this.cars[0], 0)
    const { dx, dz } = course.at(start)
    // Cars on a bend are only head-on for someone who stands on that bend too.
    const middle = course.at(start - 60 / course.length)
    const posts = (eye: Point) => this.posts(eye, front)
    const gantry = (eye: THREE.Vector3) => this.gantry(eye, grid)
    // The cars have to stay in view on their way to the camera.
    const seen = (eye: THREE.Vector3, away: number) => this.seen(eye, [0.15, 0.3, 0.45, 0.6, 0.75].map((f) => vector(course.at(start + (f * away) / course.length), 0.7)))
    const eyes = function* () {
      for (const away of [230, 260, 200, 300, 170, 145, 120, 95, 75]) {
        const road = course.at(start + away / course.length, 3)
        for (const p of [front.clone().add(new THREE.Vector3(dx * away, 0, dz * away)), vector(road)]) {
          const angle = (from: Point, x: number, z: number) => {
            const [ax, az] = [p.x - from.x, p.z - from.z]
            return Math.abs(Math.atan2(ax * z - az * x, ax * x + az * z))
          }
          const askew = angle(front, dx, dz) + angle(middle, middle.dx, middle.dz) * 0.6
          const land = Math.max(course.survey(p.x, p.z).y, road.y)
          // Low enough to look in under the start lights.
          for (const up of [10.5, 8, 14, 6.2]) {
            const eye = new THREE.Vector3(p.x, land + up * Math.min(1, 0.45 + away / 400), p.z)
            yield { eye, cost: 1 - seen(eye, away) + posts(eye) * 0.5 + gantry(eye) * 0.5 + Math.max(0, askew - 0.06) * 1.6 + Math.abs(away - 230) / 1500 + Math.abs(up - 10.5) / 100 }
          }
        }
      }
    }
    return this.best(eyes(), grid) ?? vector(course.at(start + 70 / course.length), 10)
  }

  /** High up on the outside of turn one, with the road into it and out of it in view. */
  private over() {
    const { course, world, bend } = this
    const long = course.length
    const outside = course.bend(bend) > 0 ? -1 : 1
    const road = [-140, -120, -95, -70, -45, -20, 0, 20, 40].flatMap((m) => [-3, 3].map((off) => vector(course.at(bend + m / long, off), 0.7)))
    const posts = (eye: Point) => this.posts(eye, course.at(bend - 40 / long))
    // What stands right beside the road matters too: half a picture of a wall is no good.
    const beside = [-100, -75, -50, -25, 0].flatMap((m) => [-11, 11].map((off) => vector(course.at(bend + m / long, off), 3)))
    const eyes = function* () {
      for (const up of [15, 21, 11, 4.4]) for (const side of [outside, -outside]) for (const away of [20, 28, 13, 38, 7]) for (const along of [12, 30, -8]) {
        const edge = course.edges(bend + along / long)
        const off = (side < 0 ? edge.left : edge.right) + away
        const p = course.at(bend + along / long, side * off)
        const land = course.survey(p.x, p.z)
        if (land.away < off - 4) continue
        yield { eye: new THREE.Vector3(p.x, Math.max(land.y, course.at(bend).y) + up, p.z), cost: (side === outside ? 0 : 0.04) + (up < 10 ? 0.25 : 0) + (world.blocked(p.x, p.z) ? 0.15 : 0) + posts(p) }
      }
      // From a crane over the road.
      for (const along of [20, 30, 45, 60]) for (const off of [-6, 0, 6]) {
        const eye = vector(course.at(bend + along / long, off), 16)
        yield { eye, cost: 0.1 + posts(eye) }
      }
    }
    return this.best(eyes(), [...road, ...beside])!
  }

  private rear(grid: THREE.Vector3[]) {
    const { course } = this
    const last = course.progress(this.cars[this.cars.length - 1], 0)
    const eye = vector(course.at(last - 17 / course.length, 1.5), 4.6)
    if (this.seen(eye, grid) < 0.8) return null
    return { eye, target: grid[0].clone().lerp(grid[grid.length - 1], 0.35) }
  }

  /** While the race clock stands still, `seconds` into the countdown. */
  wait(camera: THREE.PerspectiveCamera, seconds: number, poses: readonly Point[]): number {
    this.middle.copy(this.front(0))
    if (!this.behind || seconds >= CUT) return this.approach(camera, 0, seconds - CUT, poses)
    const { eye, target } = this.behind
    const up = ease(Math.min(1, seconds / CUT))
    camera.position.copy(eye).setY(eye.y + up * 3.2)
    camera.lookAt(target)
    this.middle.copy(eye).lerp(target, 0.5)
    return 40
  }

  /** From a helicopter a little behind the leaders and off to the side, moving with them. */
  private air(t: number) {
    const { course } = this
    const lead = this.lead(t)
    return { eye: vector(course.at(lead - 105 / course.length, 14), 46), target: vector(course.at(lead - 38 / course.length)) }
  }

  /** The race is on. Returns how wide the lens is, in degrees, or null once the start has been shown. */
  live(camera: THREE.PerspectiveCamera, t: number, poses: readonly Point[]): number | null {
    if (t >= this.end) return null
    const [heli, turn] = this.cuts
    if (t < heli) return this.approach(camera, t, 0, poses)
    const { course, bend } = this
    const long = course.length
    const lead = this.lead(t)
    if (t < turn) {
      const { eye, target } = this.air(t)
      camera.position.copy(eye)
      this.middle.copy(target)
      camera.lookAt(target)
      return 44
    }
    // The camera turns with the leaders into the corner, then lets the rest come through.
    const at = Math.min(bend + 6 / long, Math.max(bend - (this.braking + 25) / long, lead - 14 / long))
    this.middle.copy(vector(course.at(at), 0.5))
    camera.position.copy(this.corner)
    camera.lookAt(this.middle)
    // A long lens while the field is still far off.
    const near = ease(Math.min(1, Math.max(0, 1 - ((bend - lead) * long) / this.braking)))
    return this.lens((26 + near * 20) / this.corner.distanceTo(this.middle), 9, 48)
  }

  /** Head-on. The lens is as long as it can be with the cars still in the picture. */
  private approach(camera: THREE.PerspectiveCamera, t: number, held: number, poses: readonly Point[]) {
    const { ahead } = this
    // The first car that still has the camera in front of it.
    const lead = Math.max(...this.cars.map((car) => this.replay.progress(car, t)).filter((p) => (this.mark - p) * this.course.length > 14), -1)
    const front = lead > -1 ? vector(this.course.at(lead)) : this.front(t)
    const flat = front.clone().sub(ahead).setY(0).normalize()
    let [left, right, low, high] = [Infinity, -Infinity, Infinity, -Infinity]
    for (const car of this.cars) {
      // One that is far behind the rest would make all the others small.
      if ((lead - this.replay.progress(car, t)) * this.course.length > 260) continue
      const [x, y, z] = [poses[car].x - ahead.x, poses[car].y - ahead.y, poses[car].z - ahead.z]
      const deep = x * flat.x + z * flat.z
      // Someone who is already past does not count.
      if (deep < 12 || lead < this.replay.progress(car, t) - 1e-9) continue
      const across = (z * flat.x - x * flat.z) / deep
      const half = 1.4 / deep
      left = Math.min(left, across - half)
      right = Math.max(right, across + half)
      low = Math.min(low, y / deep)
      high = Math.max(high, (y + 1.2) / deep)
    }
    if (left > right) [left, right, low, high] = [-0.05, 0.05, -0.05, 0.05]
    const across = (left + right) / 2
    const up = (low + high) / 2
    camera.position.copy(ahead)
    camera.lookAt(ahead.x + flat.x - flat.z * across, ahead.y + up, ahead.z + flat.z + flat.x * across)
    this.middle.copy(front).addScaledVector(flat, 45)
    // While the lights come on, it slowly closes in.
    const slow = 1.75 - 0.3 * ease(Math.min(1, Math.max(0, held) / 3.3)) * (t ? 0 : 1) - (t ? 0.3 : 0)
    return this.lens(Math.max((high - low) * slow, ((right - left) * slow) / 1.1), 3, 42)
  }

  /** Degrees for a height at a distance of one. */
  private lens(height: number, least: number, most: number) {
    return Math.min(most, Math.max(least, THREE.MathUtils.radToDeg(2 * Math.atan(height / 2))))
  }
}
