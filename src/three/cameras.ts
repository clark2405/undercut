import * as THREE from 'three'
import type { Course, Pose } from '../engine/course'
import { carFrame } from './cars'

export type View = 'map' | 'tv' | 'chase' | 'onboard' | 'heli'

/** What the cameras need to know about the scenery. */
export interface Sight {
  blocked(x: number, z: number): boolean
  /** True when a tree or building stands between two points. */
  hides(from: THREE.Vector3, to: THREE.Vector3): boolean
  /** True when a building stands between two points. */
  walled(from: THREE.Vector3, to: THREE.Vector3): boolean
  /** True when a rail or a wall beside the road covers a point. */
  covers(from: THREE.Vector3, to: THREE.Vector3): boolean
  /** True when a catch fence stands between two points. It can be seen through, but not well. */
  veils(from: THREE.Vector3, to: THREE.Vector3): boolean
  /** True when a gantry or a bridge hangs across the picture just above what is filmed, or right beside the camera. */
  lids(from: THREE.Vector3, to: THREE.Vector3): boolean
  /** True close to people who sit on the grass: they are drawings, made to be seen from further off. */
  picnic(spot: THREE.Vector3): boolean
  /** 1 where the road is in a tunnel, easing to 0 over `reach` metres on both sides. */
  roof(progress: number, reach?: number): number
  /** Metres of air above a place under a wide roof or bridge, or Infinity in the open. */
  headroom(x: number, z: number): number
  /** Where the lamp posts stand. */
  readonly posts: readonly { x: number; y: number }[]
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

/** Where the helicopter flies: its tilt down in radians, and metres from the car. */
const HELI = { tilt: 0.72, far: 62 }
/** Under a roof it is as close as the camera behind the car. */
const NEAR = { tilt: 0.215, far: 7.6 }
const STEEPEST = 1.45
/** Between tall houses it hangs nearly straight above the road. */
const UPRIGHT = 1.54

interface Option {
  spot: THREE.Vector3
  /** How well it sees each piece of the stretch. */
  seen: number[]
}

const total = ({ seen }: Option) => seen.reduce((a, b) => a + b, 0)

/** How far the helicopter moves over in metres, and how much of that way it has gone, from 0 to 1. */
export interface Aside {
  x: number
  z: number
  share: number
}

/** A short piece of the way into or out of the pits: its number, places along it, and the piece before it. */
export interface Piece {
  key: number
  points: [x: number, z: number][]
  before?: Piece
}

/** Metres to the last thing a camera sees: past the mountains of every circuit, from any place on its track. */
export const FAR = 9000

/** Places the camera from the race time alone, so jumping about in time never leaves it behind. */
export class Cameras {
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.5, FAR)
  /** Films the start again for the small screen. */
  readonly second = new THREE.PerspectiveCamera(40, 16 / 9, 1, FAR)
  private beside?: THREE.Vector3
  private above?: readonly [number, number]
  /** The trackside camera for each short piece of the lap. */
  private spots: THREE.Vector3[] = []
  /** The cameras along the ways into and out of the pits that were needed so far. */
  private lanes = new Map<number, THREE.Vector3>()

  /** How much steeper the helicopter looks down, for each short piece of the lap. */
  private steeper?: number[]
  /** How far down it comes for a roof, for each short piece of the lap. */
  private lower?: number[]

  /** `pod` is where the camera on the car sits, in the car's own frame. */
  constructor(private course: Course, private world: Sight, private pod: [left: number, up: number, forward: number]) {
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
      // What is quickest to find out comes first. A rail may cover the wheels, but no more of the car.
      const clear = points.map((across, i) => !this.world.covers(spot, across[0]) && !across.some((p) => this.world.hides(spot, p)) && (i % 2 === 0 || !this.buried(spot, across[0])))
      return targets.map((_, i) => clear[i * 2] && clear[i * 2 + 1] && clear[i * 2 + 2])
    }
    /** How well a place would see each piece if nothing solid were in the way: 2 through a fence, 3 without one, and less under a gantry, among people or low behind a wall. */
    const hope = (spot: THREE.Vector3) => {
      const among = Number(this.world.picnic(spot)) * 0.5
      // A car close to the wall on the near side may disappear behind it.
      const low = (i: number) => Number(points[i * 2 + 1].slice(1).some((p) => this.world.covers(spot, p))) * 0.4
      return targets.map((t, i) => 3 - among - low(i) - Number(this.world.veils(spot, t)) - Number(this.world.lids(spot, t)) * 0.8)
    }
    /** How well it really does, with 0 for not at all. */
    const rate = (spot: THREE.Vector3, most = hope(spot)) => sees(spot).map((seen, i) => (seen ? most[i] : 0))
    const options: Option[] = []
    let whole: Option | null = null
    for (const part of [0.5, 0.25, 0.75]) {
      // Away from the middle only to get out from behind a gantry or from among people.
      if (part !== 0.5 && !whole?.seen.some((s) => s % 1)) break
      for (const spot of this.places(from + long * part)) {
        const most = hope(spot)
        if (whole && total({ spot, seen: most }) <= total(whole)) continue
        const option = { spot, seen: rate(spot, most) }
        if (option.seen.every((s) => s === 3)) return targets.map(() => spot)
        options.push(option)
        if (option.seen.every(Boolean) && (!whole || total(option) > total(whole))) whole = option
      }
    }
    // One camera for the whole stretch is worth more than a few pieces without a fence.
    if (whole) return targets.map(() => whole.spot)
    const indoors = this.world.roof(from) || this.world.roof(from + long / 2) || this.world.roof(from + long)
    for (const part of indoors ? [0.05, 0.2, 0.35, 0.65, 0.8, 0.95] : [0.15, 0.85]) {
      for (const spot of this.places(from + long * part)) options.push({ spot, seen: rate(spot) })
    }
    const out: THREE.Vector3[] = new Array(SLOTS)
    const left = new Set(targets.keys())
    /** Gives each piece that is left to the camera that sees most of them, and goes on with the rest. */
    const share = (options: Option[]) => {
      while (left.size && options.length) {
        const gain = (o: Option) => [...left].reduce((sum, i) => sum + o.seen[i], 0)
        const next = options.reduce((a, b) => (gain(b) > gain(a) ? b : a))
        if (!gain(next)) break
        for (const i of [...left]) {
          if (!next.seen[i]) continue
          out[i] = next.spot
          left.delete(i)
        }
      }
    }
    share(options)
    // Between tall trees or close to a bridge, one low beside the road will do that sees along its middle.
    if (!indoors) share([...left].flatMap((i) => this.low(from + ((i + 0.5) / SLOTS) * long).filter((spot) => !this.world.blocked(spot.x, spot.z) && !this.world.walled(spot, points[i * 2 + 1][0]))).map((spot) => {
      const clear = points.map(([p]) => p.distanceTo(spot) > 9 && p.distanceTo(spot) < 110 && !this.world.covers(spot, p) && !this.world.hides(spot, p) && !this.buried(spot, p))
      return { spot, seen: targets.map((_, i) => Number(clear[i * 2] && clear[i * 2 + 1] && clear[i * 2 + 2])) }
    }))
    // Anything still hidden is filmed from under the roof of a tunnel, from low beside the road, or from right above it.
    for (const i of left) {
      if (this.world.roof(from + (i / SLOTS) * long, 20)) out[i] = this.under(from + ((i + 1.5) / SLOTS) * long, 1)
      else out[i] = this.low(from + ((i + 0.5) / SLOTS) * long).find((spot) => sees(spot)[i]) ?? targets[i].clone().add(new THREE.Vector3(6, 16, 6))
    }
    return out
  }

  /** True when a rise in the land stands between two points. Close to the car it takes less of one, as the line of sight is low there. */
  private buried(from: THREE.Vector3, to: THREE.Vector3) {
    const long = Math.hypot(to.x - from.x, to.z - from.z)
    for (let m = 10; m < long - 4; m += 9) {
      const f = m / long
      const room = Math.min(0.9, (long - m) * 0.06)
      if (this.course.survey(from.x + (to.x - from.x) * f, from.z + (to.z - from.z) * f).y > from.y + (to.y - from.y) * f - room) return true
    }
    return false
  }

  /** How much steeper the helicopter has to look down so that no building comes between it and the road. */
  private climb(progress: number): number {
    const { course, world } = this
    if (!this.steeper) {
      const count = Math.ceil(course.length / 12)
      const need = Array.from({ length: count }, (_, i) => {
        const at = i / count
        const car = course.at(at)
        const eye = new THREE.Vector3()
        const seen = [-1, 0, 1].map((side) => {
          const p = course.at(at, side * 6)
          return new THREE.Vector3(p.x, p.y + 1, p.z)
        })
        const [hx, hz] = this.heading(at, 130)
        for (let more = 0; more < UPRIGHT - HELI.tilt; more += 0.08) {
          const flat = Math.cos(HELI.tilt + more) * HELI.far
          eye.set(car.x - hx * flat, car.y + 0.9 + Math.sin(HELI.tilt + more) * HELI.far, car.z - hz * flat)
          this.aloft(eye, at, flat, more)
          if (!seen.some((p) => world.walled(eye, p))) return more
        }
        return UPRIGHT - HELI.tilt
      })
      // It is up there in good time, and moves slowly.
      const around = (list: number[], i: number, reach: number) => Array.from({ length: reach * 2 + 1 }, (_, k) => list[(i + k - reach + count * 2) % count])
      const top = need.map((_, i) => Math.max(...around(need, i, 5)))
      this.steeper = top.map((_, i) => around(top, i, 5).reduce((a, b) => a + b, 0) / 11)
    }
    const f = (progress - Math.floor(progress)) * this.steeper.length
    const i = Math.floor(f) % this.steeper.length
    return this.steeper[i] + (this.steeper[(i + 1) % this.steeper.length] - this.steeper[i]) * (f - Math.floor(f))
  }

  /** How far the helicopter comes down to fly under wide roofs over the road, from 0 to 1. */
  private duck(progress: number): number {
    const { course, world } = this
    if (!this.lower) {
      const count = Math.ceil(course.length / 12)
      const need = Array.from({ length: count }, (_, i) => {
        const p = course.at(i / count)
        const room = world.headroom(p.x, p.z)
        if (room === Infinity) return 0
        let low = 0
        while (low < 1 && Math.sin(HELI.tilt + (NEAR.tilt - HELI.tilt) * low) * (HELI.far + (NEAR.far - HELI.far) * low) > room - 4) low += 0.05
        return Math.min(low, 1)
      })
      // It stays below until the roof is no longer between it and the car, and comes down in good time.
      const reach = (list: number[], i: number, k: number) => Array.from({ length: k * 2 + 1 }, (_, j) => list[(i + j - k + count * 2) % count])
      const held = need.map((_, i) => Math.max(...reach(need, i, 9)))
      const wide = held.map((_, i) => Math.max(...reach(held, i, 5)))
      this.lower = wide.map((_, i) => reach(wide, i, 9).reduce((a, b) => a + b, 0) / 19)
    }
    const f = (progress - Math.floor(progress)) * this.lower.length
    const i = Math.floor(f) % this.lower.length
    return this.lower[i] + (this.lower[(i + 1) % this.lower.length] - this.lower[i]) * (f - Math.floor(f))
  }

  /** Moves the helicopter over the road behind the car as it climbs: between houses, that is where the view down is open. */
  private aloft(eye: THREE.Vector3, progress: number, flat: number, climb: number, share = 1) {
    const f = Math.min(1, climb / 0.3) * share
    if (f <= 0) return
    const road = this.course.at(progress - flat / this.course.length)
    eye.x += (road.x - eye.x) * f
    eye.z += (road.z - eye.z) * f
  }

  /** The general direction of the road, from `reach` metres before to as far after a place. */
  private heading(progress: number, reach: number): [number, number] {
    const [a, b] = [-reach, reach].map((m) => this.course.at(progress + m / this.course.length))
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1
    return [(b.x - a.x) / len, (b.z - a.z) / len]
  }

  /**
   * The camera for a short piece of the way into or out of the pits, which can run behind houses and stands: the
   * usual one where it sees all of the piece, or else the nearest place that does.
   */
  lane(piece: Piece): THREE.Vector3 {
    let spot = this.lanes.get(piece.key)
    if (spot) return spot
    const { course, world } = this
    const targets = piece.points.map(([x, z]) => new THREE.Vector3(x, course.survey(x, z).y + 0.8, z))
    const middle = targets[targets.length >> 1]
    const usual = this.spots[Math.min(Math.floor(course.survey(middle.x, middle.z).progress * this.spots.length), this.spots.length - 1)]
    /** How much of the piece it sees: 1 for each clear place, and less through a fence or from far away. */
    const rate = (p: THREE.Vector3) => targets.reduce((sum, to) => sum + (world.hides(p, to) || world.covers(p, to) || this.buried(p, to) ? 0 : 1 - Number(world.veils(p, to)) * 0.25), 0) - Math.max(0, p.distanceTo(middle) - 90) / 60
    let best = rate(usual)
    spot = usual
    // The one that filmed the piece before may stay on, which saves a cut.
    const held = piece.before && this.lane(piece.before)
    const still = held ? rate(held) : 0
    if (held && still >= Math.min(best, targets.length - 0.6)) [best, spot] = [still + (still > targets.length - 0.6 ? 1 : 0), held]
    // All round the middle, since the lane may bend: the nearest first.
    for (const far of [12, 18, 25, 33]) for (const up of [4.5, 7, 11]) for (let i = 0; i < 16; i++) {
      if (best > targets.length - 0.1) break
      const [x, z] = [middle.x + Math.cos((i * Math.PI) / 8) * far, middle.z + Math.sin((i * Math.PI) / 8) * far]
      // Not on the track, nor where the cars come by.
      if (course.survey(x, z).away < 9 || world.blocked(x, z) || targets.some((t) => Math.hypot(t.x - x, t.z - z) < 6)) continue
      const p = new THREE.Vector3(x, course.survey(x, z).y + up, z)
      const seen = rate(p) - Number(world.picnic(p)) * 0.5
      if (seen > best) [best, spot] = [seen, p]
    }
    this.lanes.set(piece.key, spot)
    return spot
  }

  /** Low places on the edge of the road ahead and behind, which see under a bridge. */
  private low(progress: number) {
    return [45, -45, 30, -30, 65, -65].flatMap((along) => [-1, 1].map((side) => {
      const at = progress + along / this.course.length
      const e = this.course.edges(at)
      const p = this.course.at(at, side * ((side < 0 ? e.left : e.right) + 1))
      return new THREE.Vector3(p.x, p.y + 3.5, p.z)
    }))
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
      // A short one is seen better from just outside, where no wall fills the picture.
      if ([-1, 1].every((way) => !this.world.roof(progress + (way * 65) / course.length))) yield* this.low(progress).filter((p) => !this.world.roof(course.survey(p.x, p.z).progress, 6))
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

  /** The place beside a corner that sees most of the way in and out, and the corner itself in any case. */
  private corner(bend: number): THREE.Vector3 | null {
    const { course, world } = this
    // The cars come from far away, and are soon gone.
    const way = [0, -20, -40, -65, -90, -115, 20, 40].map((m) => {
      const p = course.at(bend + m / course.length)
      return new THREE.Vector3(p.x, p.y + 0.8, p.z)
    })
    let best: THREE.Vector3 | null = null
    let most = 0
    for (const p of [...this.places(bend), ...this.low(bend)]) {
      if (this.spots.some((s) => s.equals(p)) || world.hides(p, way[0])) continue
      const seen = way.reduce((sum, w) => sum + (world.hides(p, w) ? 0 : world.lids(p, w) ? 0.2 : (world.covers(p, w) ? 0.7 : 1) - Number(world.veils(p, w)) * 0.2), 0)
      if (seen <= most) continue
      ;[best, most] = [p, seen]
      if (most === way.length) break
    }
    return best
  }

  /** A place in the air beside the road, a little behind what it looks at. */
  private over(progress: number, [side, up]: readonly [number, number]) {
    const near = this.course.at(progress - 26 / this.course.length, side)
    return new THREE.Vector3(near.x, near.y + up, near.z)
  }

  /** How far to the side and how high the helicopter over the grid flies, so that no roof hides the cars from the grid to well past the line. */
  private overGrid(): readonly [number, number] {
    const { course, world } = this
    const line = course.startLine() / course.length
    const hidden = (way: readonly [number, number]) => [-70, -40, -10, 20, 50, 80].reduce((sum, m) => {
      const eye = this.over(line + m / course.length, way)
      return sum + [-20, 0, 25].filter((ahead) => {
        const p = vector(course.at(line + (m + ahead) / course.length))
        return world.hides(eye, p) || world.walled(eye, p)
      }).length
    }, 0)
    return ([[24, 30], [-24, 30], [10, 36], [-10, 36]] as const).map((way) => ({ way, bad: hidden(way) })).reduce((a, b) => (b.bad < a.bad ? b : a)).way
  }

  /** Where the two pieces of the replay are filmed from: a helicopter over the grid, and beside turn one. */
  again(shot: number, bend: number, cars: { x: number; y: number; z: number }[]) {
    const { second, course } = this
    const at = cars.reduce<THREE.Vector3>((sum, c) => sum.add(vector(c)), new THREE.Vector3()).divideScalar(cars.length || 1)
    if (shot === 0) {
      // Over the side of the road that shows the most, a little behind the cars it looks at.
      this.above ??= this.overGrid()
      second.position.copy(this.over(course.survey(at.x, at.z).progress, this.above))
      second.fov = 42
    } else {
      const corner = vector(course.at(bend))
      // Somewhere the trackside cameras do not stand, so it is a new look at the corner.
      this.beside ??= this.corner(bend) ?? corner.add(new THREE.Vector3(5, 14, 5))
      second.position.copy(this.beside)
      second.fov = Math.min(46, Math.max(14, THREE.MathUtils.radToDeg(2 * Math.atan(11 / this.beside.distanceTo(at)))))
    }
    second.lookAt(at.x, at.y + 0.6, at.z)
    second.updateProjectionMatrix()
    second.updateMatrixWorld()
  }

  /** `spot` films the car from somewhere else than the usual trackside cameras, as in the pits. */
  place(view: View, car: Pick<Pose, 'x' | 'y' | 'z' | 'dx' | 'dz' | 'slope'> & { lift?: number }, progress: number, orbit: Orbit, spot: THREE.Vector3 | null = null, aside: Aside | null = null) {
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
      return this.onboard(car)
    } else {
      const heli = view === 'heli'
      // It cannot see through a roof, so there it comes down behind the car.
      const low = heli ? Math.max(this.world.roof(progress, 170) ** 0.7, this.duck(progress)) : 0
      const mix = (a: number, b: number) => a + (b - a) * low
      // The helicopter follows the general direction of the road, not every kink in it.
      let [hx, hz] = heli ? this.heading(progress, mix(130, 12)) : [car.dx, car.dz]
      const [c, s] = [Math.cos(orbit.yaw), Math.sin(orbit.yaw)]
      ;[hx, hz] = [hx * c - hz * s, hx * s + hz * c]
      const tilt = Math.min(heli ? UPRIGHT : STEEPEST, Math.max(0.04, (heli ? mix(HELI.tilt + this.climb(progress), NEAR.tilt) : NEAR.tilt) + orbit.tilt * (1 - low)))
      const far = heli ? mix(HELI.far, NEAR.far) : NEAR.far
      const flat = Math.cos(tilt) * far
      eye.set(car.x - hx * flat, car.y + 0.9 + Math.sin(tilt) * far, car.z - hz * flat)
      if (heli) {
        const share = (1 - low) * Math.max(0, Math.cos(orbit.yaw))
        // The road is no help to a car in the pits: at some circuits it runs behind the garages.
        this.aloft(eye, progress, flat, this.climb(progress), share * (1 - (aside?.share ?? 0)))
        if (aside) {
          eye.x += aside.x * share
          eye.z += aside.z * share
        }
        // Seen from nearly straight above, a small move to the side would swing the picture round. The general direction of the road stays up.
        const f = Math.min(1, this.climb(progress) / 0.3) * share
        camera.up.set(hx * f, 1 - f, hz * f).normalize()
      }
      const behind = orbit.yaw === 0 && !heli ? car.y - car.slope * flat + 1.3 : -Infinity
      const below = course.survey(eye.x, eye.z)
      // Under a bridge that carries the track itself, the nearest road is the one overhead.
      const gap = Math.abs(below.progress - lap)
      const over = Math.min(gap, 1 - gap) * course.length > 120 && below.y > car.y + 3.5
      const land = heli || over ? -Infinity : below.y + 0.8
      eye.y = Math.max(eye.y - (heli ? 0 : car.slope * flat * Math.cos(orbit.yaw)), behind, land)
      fov = heli ? mix(45, 60) : 60
      const ahead = heli ? mix(10, 5) : 5
      camera.lookAt(car.x + hx * ahead, car.y + 0.9 + (heli ? 0 : car.slope * ahead * Math.cos(orbit.yaw)), car.z + hz * ahead)
      camera.up.set(0, 1, 0)
    }
    this.lens(fov, near)
  }

  /** Bolted to the car, so the halo, wheels and nose stand still in the picture. */
  private onboard(car: Parameters<typeof carFrame>[0]) {
    const { camera } = this
    // Half the height of the picture at one metre. A narrow screen needs more of it to get both front wheels in.
    const half = Math.min(0.84, Math.max(0.43, 0.56 / camera.aspect))
    // 0 for a wide picture and 1 for a tall one.
    const tall = Math.min(1, Math.max(0, (half - 0.43) / 0.2))
    // The horizon lies about a quarter down from the top. In a tall picture it is a little lower, clear of the cards that may lie there.
    const down = Math.atan(half * (0.48 - 0.06 * tall))
    // A tall picture also reaches further down, so there the camera moves forward to keep the airbox out of it.
    const [left, up, forward] = this.pod
    const [c, s] = [Math.cos(down), Math.sin(down)]
    const aim = new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, c, s), new THREE.Vector3(0, s, -c)).setPosition(left, up, forward + 0.1 * tall)
    aim.premultiply(carFrame(car, new THREE.Matrix4())).decompose(camera.position, camera.quaternion, camera.scale)
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half))
    camera.near = 0.12
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }

  lens(fov: number, near: number) {
    const { camera } = this
    // Keep the same width in view on a tall phone screen.
    const wide = Math.min(1, camera.aspect / 1.35)
    camera.fov = Math.min(80, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) / wide)))
    camera.near = near
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
}
