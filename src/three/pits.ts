import * as THREE from 'three'
import type { Circuit } from '../engine/circuit'
import { circuitSlug } from '../engine/circuit'
import type { Course } from '../engine/course'
import type { PitStops } from '../engine/pitstops'
import type { Replay } from '../engine/replay'
import type { Tyre } from '../engine/types'
import type { Aside, Piece } from './cameras'
import { type WheelFace, WheelFaces } from './car-wheels'
import { carDimensions, type CarState, createWheel } from './cars'
import { liveryFor } from './liveries'
import { Paddock, paddockShot } from './paddock'
import { planPaddock } from './paddock-plan'
import { exitPost, frameAt, PitBuilding, type TeamLook, teamLook } from './pit-building'
import { Figures, STANCES, statues } from './pit-crew'
import type { Vec3 } from './pit-kit'
import { layPits, type PitLayout, type PitMotion, type Service } from './pit-layout'
import { carDuring, CREW, Crews, type LooseWheels } from './pit-service'

/** Teams whose crews can be drawn at the same moment. The nearest ones win. */
const CREWS = 4
/** Metres from the camera at which people, small things and moving parts stop being drawn. */
const PEOPLE = 260
const SMALL = 380
/** Metres of the way into the pits that one camera films, and of the lane along the garages. */
const PIECE = 95
const SHOT = 70
/** Metres a helicopter moves over towards the track to see below the roof of the garages. */
const ASIDE = 24
/** Seconds more that it stays there where it would otherwise come back too early. */
const LONGER = 6
/** Metres between the garages and the lines of the timing that are too few to come back in. */
const CLOSE = 60
const TYRES: Tyre[] = ['S', 'M', 'H', 'I', 'W', '?']

/** The visit to the pits that a car is on or close to: the lane may leave the track a while before the timing has the car in the pits, and join it later. */
const visit = (stops: PitStops | null, car: number, t: number) => stops?.stops[car].find((s) => t > s.enter - 15 && (s.exit === null || t < s.exit + 15)) ?? null

const onTrack = (course: Course, x: number, z: number) => {
  const { progress, away } = course.survey(x, z)
  const { left, right } = course.edges(progress)
  return away < Math.max(Math.abs(left), Math.abs(right))
}

/** One pit lane per race, laid out once and shared by the scenery and the lane itself. */
const laid = new WeakMap<Course, PitMotion | null>()
const motionFor = (course: Course, replay: Replay, circuit: Circuit | null) => {
  if (!laid.has(course)) laid.set(course, layPits(course, replay, circuit))
  return laid.get(course)!
}

/**
 * The circuit without the scenery that stands where the pits go. Build the world from this,
 * or the pit building from the map hides the garages.
 */
export function clearForPits(course: Course, replay: Replay, circuit: Circuit | null): Circuit | null {
  const motion = circuit && motionFor(course, replay, circuit)
  return motion ? motion.layout.clear(circuit) : circuit
}

/**
 * Tells whether a place belongs to the pits: from the wall to the back of the garages, and the paddock. The
 * world leaves barriers, trees and grass out there. Null when the race has no usable lane.
 */
export function pitArea(course: Course, replay: Replay, circuit: Circuit | null): ((x: number, z: number, margin?: number) => boolean) | null {
  const layout = motionFor(course, replay, circuit)?.layout
  if (!layout) return null
  const paddock = planPaddock(layout, course, circuit)
  const [xs, zs] = [layout.line.map((p) => p[0]), layout.line.map((p) => p[1])]
  const [x0, x1, z0, z1] = [Math.min(...xs) - 5, Math.max(...xs) + 5, Math.min(...zs) - 5, Math.max(...zs) + 5]
  const deep = Math.max(...[layout.wall, layout.front, layout.back].map(Math.abs)) + 10
  return (x, z, margin = 0) => {
    if (paddock?.covers(x, z, margin)) return true
    // Most of the world is nowhere near, and looking along the whole lane takes long.
    const far = deep + margin
    if (x < x0 - far || x > x1 + far || z < z0 - far || z > z1 + far) return false
    const { u, out } = layout.locate(x, z)
    // The lane itself, all the way from the road and back to it.
    if (x > x0 - margin && x < x1 + margin && z > z0 - margin && z < z1 + margin && layout.line.some(([a, b]) => (a - x) ** 2 + (b - z) ** 2 < (5 + margin) ** 2)) return true
    const inRow = u > layout.from - margin && u < layout.to + margin
    return u > layout.from - 9 - margin && u < layout.to + 9 + margin && out > layout.wall - 0.3 - margin && out < (inRow ? layout.back : layout.front) + margin
  }
}

/** The way the cars drive through the pits, every few metres. Null when the race has no usable lane. */
export function pitLine(course: Course, replay: Replay, circuit: Circuit | null): THREE.Vector2[] | null {
  const layout = motionFor(course, replay, circuit)?.layout
  return layout ? layout.line.map(([x, z]) => new THREE.Vector2(x, z)) : null
}

/** The pit lane: garages, pit wall, and the crews at work. Everything follows from the time alone. */
export class PitLane implements LooseWheels {
  readonly object = new THREE.Group()
  /** What the data says about each stop, for a HUD. Null when the race has no usable lane. */
  readonly stops: PitStops | null
  private readonly motion: PitMotion | null
  private readonly layout: PitLayout | null
  private readonly looks = new Map<string, TeamLook>()
  private readonly byTeam = new Map<string, Service[]>()
  private building: PitBuilding | null = null
  /** Metres along the way through the pits at each of its points. */
  private ways?: (Piece | undefined)[]
  /** What stands here that a camera cannot look through. */
  /** Metres before the first garage and behind the last one where buildings beside the lane would hide a car from above. */
  private wide: [before: number, after: number] = [0, 0]
  readonly solids: { pts: THREE.Vector2[]; base: number; h: number }[] = []
  private paddock: Paddock | null = null
  /** A view along the paddock, with room to slide. Null when there is no paddock. */
  readonly paddockShot: ReturnType<typeof paddockShot> = null
  private people: THREE.InstancedMesh[] = []
  private figures: Figures | null = null
  private crews: Crews | null = null
  private wheels: THREE.InstancedMesh | null = null
  private lights: THREE.InstancedMesh | null = null
  private readonly hubs: ReturnType<typeof carDimensions>['hubs']
  private used = 0
  /** What fills the wheels of each car. */
  private readonly faces: WheelFaces
  private readonly worn: WheelFace[]
  private readonly m = new THREE.Matrix4()
  private readonly n = new THREE.Matrix4()

  constructor(course: Course, private readonly replay: Replay, circuit: Circuit | null) {
    const { meta } = replay
    const season = Number(meta.date.slice(0, 4))
    this.object.name = 'pits'
    this.hubs = carDimensions(season).hubs
    this.worn = meta.drivers.map((d) => liveryFor(meta.id, d).wheel ?? 'plain')
    this.faces = WheelFaces.of(this.worn)
    this.motion = motionFor(course, replay, circuit)
    this.layout = this.motion?.layout ?? null
    this.stops = this.layout?.pits ?? null
    if (!this.motion || !this.layout) return

    for (const d of meta.drivers) if (!this.looks.has(d.team)) this.looks.set(d.team, teamLook(meta.id, d))
    for (const s of this.motion.services) this.byTeam.set(s.team, [...(this.byTeam.get(s.team) ?? []), s])

    this.building = new PitBuilding(this.layout, this.looks, meta.drivers, isNight(circuitSlug(meta.circuit)))
    this.object.add(this.building.object)
    const { layout } = this
    // The roof reaches out over the lane.
    const row = (from: number, to: number) => {
      const at = [[from, layout.front - 3], [to, layout.front - 3], [to, layout.back], [from, layout.back]].map(([u, out]) => new THREE.Vector3().setFromMatrixPosition(frameAt(layout, u, out)))
      return { pts: at.map((p) => new THREE.Vector2(p.x, p.z)), base: Math.min(...at.map((p) => p.y)), h: layout.tall + 1 }
    }
    // The row follows the lane, so it is boxed in one piece at a time.
    const pieces = Math.max(1, Math.round((layout.to - layout.from) / 25))
    const cut = (i: number) => layout.from + ((layout.to - layout.from) * i) / pieces
    for (let i = 0; i < pieces; i++) this.solids.push(row(cut(i), cut(i + 1)))
    const plan = planPaddock(this.layout, course, circuit)
    for (const { frame, wide, deep, tall } of plan?.items ?? []) {
      if (tall < 3) continue
      const at = [[-1, 0], [1, 0], [1, -1], [-1, -1]].map(([x, z]) => new THREE.Vector3((x * wide) / 2, 0, z * deep).applyMatrix4(frame))
      this.solids.push({ pts: at.map((p) => new THREE.Vector2(p.x, p.z)), base: at[0].y, h: tall })
    }
    if (plan) {
      this.paddock = new Paddock(plan, this.looks, typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches)
      this.paddockShot = paddockShot(this.layout, course, circuit)
      this.object.add(this.paddock.object)
    }
    this.building.makeWay((team) => this.motion!.ways(team))
    const { seats, standing } = this.building
    const dress = (list: { frame: THREE.Matrix4; team: string }[]) => list.map(({ frame, team }) => ({ frame, look: this.looks.get(team)! }))
    const half = (n: number) => dress(standing.filter((_, i) => i % 2 === n))
    this.people = [statues(STANCES.folded, half(0)), statues(STANCES.stand, half(1))]
    if (seats.length) this.people.push(statues(STANCES.seated, dress(seats)))

    this.figures = new Figures(CREWS * CREW.length)
    this.crews = new Crews(this.layout, this.figures, this, season, CREWS)
    this.wheels = this.loose(season)
    this.lights = this.lamps()
    this.object.add(...this.people, this.figures.object, this.crews.object, this.wheels, this.lights)
  }

  /** Puts cars in the pits where they belong and works on the ones being served. */
  adjust(states: CarState[], t: number): void {
    const { motion, stops, replay } = this
    if (!motion || !stops) return
    states.forEach((state, car) => {
      if (state.tyre !== undefined || stops.stops[car].length) state.tyre = stops.tyre(car, t)
      const placed = motion.place(car, t, state)
      if (!placed) return
      const { pose, plan } = placed
      Object.assign(state, pose)
      const { stop } = plan
      // A car that retires in its box stays, and is pushed into the garage.
      if (stop.kind === 'retired' && t >= stop.enter) {
        Object.assign(state, { visible: true, brake: false })
      }
      if (!plan.driven && t > stop.enter && (stop.exit === null || t < stop.exit)) {
        const [a, b] = [motion.along(plan, t - 0.1), motion.along(plan, t + 0.1)]
        state.speed = ((b - a) / 0.2) * 3.6
      }
      const service = this.byTeam.get(replay.meta.drivers[car].team)?.find((s) => s.stop === stop)
      if (!service?.work || t < stop.enter || (stop.exit !== null && t > stop.exit)) return
      const { wheels, lift, fitted } = carDuring(service, t)
      // The crew decides when the compound changes: after a penalty that is late in the stop.
      state.tyre = fitted ? stop.to.tyre : stop.from.tyre
      if (t < service.work.from || t > service.work.to) return
      state.wheels = wheels
      state.lift = lift
      state.steer = 0
    })
  }

  /** Where a camera on the pit wall stands to film a car in the lane, or null when it is on the track. */
  viewpoint(car: number, t: number, at: { x: number; z: number }): THREE.Vector3 | null {
    const { layout, stops } = this
    const stop = layout && visit(stops, car, t)
    if (!layout || !stop) return null
    const { u, out } = layout.locate(at.x, at.z)
    if (u < layout.from - 20 || u > layout.to + 20 || out < layout.wall) return null
    if (!stops?.during(car, t) && onTrack(layout.course, at.x, at.z)) return null
    // One camera just past the team's own box, which also films the last metres before it, and others along the lane
    // for the rest of the way. Each films a good piece of it, since a cut every second is hard to watch.
    const box = stop.box?.at ?? null
    const [first, last] = [layout.from - 20, layout.to + 20]
    const along = (a: number, b: number) => {
      const long = (b - a) / Math.max(1, Math.round((b - a) / SHOT))
      return a + (Math.floor((u - a) / long) + 1) * long + 8
    }
    const [near, past] = box === null ? [Infinity, Infinity] : [box - 62, box + 22]
    const before = near - first < SHOT / 2 ? first : near
    const after = last - past < SHOT / 2 ? last : past
    const spot = box !== null && u >= before && u <= after ? box + 8.5 : u < before ? along(first, Math.min(before, last)) : along(after, last)
    // Just in front of the teams' stands on the wall, so that their roofs never come between it and the car.
    const p = layout.at(spot, layout.wall + 1.8)
    return new THREE.Vector3(p.x, p.y + 3.6, p.z)
  }

  /**
   * The ways into and out of the pits between the track and the garages, cut into pieces of about the same length, so
   * that none of them is over in a moment. For each point of the line through the pits it says which piece that is on.
   */
  private cut(layout: PitLayout): (Piece | undefined)[] {
    const { line, course, leadIn, leadOut, lane } = layout
    const n = line.length
    const off = line.map(([x, z]) => !onTrack(course, x, z))
    // Where the lane leaves the road for good. It may pass below or over the track further on.
    const clear = (i: number, step: number) => Array.from({ length: 9 }).every((_, k) => off[Math.max(0, Math.min(n - 1, i + k * step))])
    const garage = (i: number) => {
      const u = ((lane.length + leadIn + leadOut) * i) / (n - 1) - leadIn
      return u > layout.from - 20 && u < layout.to + 20
    }
    const [first, last] = [line.findIndex((_, i) => garage(i)), n - 1 - [...line].reverse().findIndex((_, i) => garage(n - 1 - i))]
    const out: (Piece | undefined)[] = new Array(n)
    if (first < 0) return out
    let [a, b] = [0, n - 1]
    while (a < first && !clear(a, 1)) a++
    while (b > last && !clear(b, -1)) b--
    for (const [from, to, key] of [[a, first, 0], [last, b, 100]]) {
      const long = line.slice(from, to + 1).reduce((sum, [x, z], i) => sum + (i ? Math.hypot(x - line[from + i - 1][0], z - line[from + i - 1][1]) : 0), 0)
      if (long < 12) continue
      const count = Math.max(1, Math.round(long / PIECE))
      const at = (f: number) => line[Math.round(from + (to - from) * f)]
      // The first one on the way in, and the one by the garages on the way out, have none before them.
      let before: Piece | undefined
      for (let k = 0; k < count; k++) {
        const piece: Piece = { key: key + k, before, points: [0, 0.14, 0.32, 0.5, 0.68, 0.86, 1].map((f) => at((k + f) / count)) }
        for (let i = Math.round(from + ((to - from) * k) / count); i <= Math.round(from + ((to - from) * (k + 1)) / count); i++) out[i] ??= piece
        before = piece
      }
      // A car that only comes by the place where the lane begins or ends is nearest to that very point.
      out[key ? to : from] = undefined
    }
    return out
  }

  /** The piece of the way through the pits that a car is on once the lane has left the track, or null anywhere else. */
  approach(car: number, t: number, at: { x: number; z: number; dx: number; dz: number }): Piece | null {
    const { layout, stops } = this
    if (!layout || !visit(stops, car, t)) return null
    let [near, i] = [Infinity, 0]
    layout.line.forEach(([x, z], k) => {
      const far = Math.hypot(x - at.x, z - at.z)
      if (far < near) [near, i] = [far, k]
    })
    this.ways ??= this.cut(layout)
    // Some cars keep to the track a little longer than the lane is drawn. Round a hairpin others come by the other way.
    const [[ax, az], [bx, bz]] = [layout.line[Math.max(0, i - 1)], layout.line[Math.min(layout.line.length - 1, i + 1)]]
    return near > 14 || (bx - ax) * at.dx + (bz - az) * at.dz < 0 ? null : this.ways[i] ?? null
  }

  /** People on the floors over the garages, or null where nobody is. */
  get guests() {
    return this.building?.guests ?? null
  }

  /**
   * Looks for tall buildings beside the lane before the first garage and behind the last one, which would also come
   * between a helicopter and the car. `walled` tells whether a building stands between two points.
   */
  lookOut(walled: (from: THREE.Vector3, to: THREE.Vector3) => boolean): void {
    const { layout } = this
    if (!layout) return
    const hidden = (u: number, away: number) => {
      const p = layout.at(u, layout.fast)
      // It looks along the road, not along the lane. What nearly hides the car is too close as well.
      const road = layout.course.at(layout.course.survey(p.x, p.z).progress)
      return [0, 3].some((near) => {
        const [x, z] = [p.x - p.dz * near * layout.side, p.z + p.dx * near * layout.side]
        const eye = new THREE.Vector3(x - road.dx * 46 + p.dz * away * layout.side, p.y + 41, z - road.dz * 46 - p.dx * away * layout.side)
        return walled(eye, new THREE.Vector3(x, p.y + 1, z))
      })
    }
    const reach = (from: number, step: number, end: number) => {
      let far = 0
      for (let m = 0; m <= Math.min(160, Math.abs(end - from)); m += 8) if (hidden(from + m * step, 0) && !hidden(from + m * step, ASIDE)) far = m + 8
      return far
    }
    this.wide = [reach(layout.from, -1, 0), reach(layout.to, 1, layout.lane.length)]
  }

  /** How far a helicopter moves away from the garages to see a car in the lane below their roof, or null when the car is on the track. */
  aside(car: number, t: number, at: { x: number; z: number }): Aside | null {
    const { layout, stops } = this
    const [before, after] = this.wide
    const stop = layout && visit(stops, car, t)
    if (!layout || !stop) return null
    const { u } = layout.locate(at.x, at.z)
    // Where the timing ends close to the garages, or beside a tall building, it stays there a little longer.
    const [early, late] = [before || layout.from - layout.entry < CLOSE, after || layout.exit - layout.to < CLOSE]
    const [enter, exit] = [stop.enter - (early ? LONGER : 0), (stop.exit ?? Infinity) + (late ? LONGER : 0)]
    // It moves over on the way in and back on the way out, never at once where a lane is short.
    const near = Math.min(1 - Math.max(0, layout.from - before - u, u - layout.to - after) / 90, (t - enter) / 3, (exit - t) / 3, 1)
    if (near <= 0) return null
    const p = layout.at(u, layout.fast)
    const share = near * near * (3 - 2 * near)
    const far = share * ASIDE * layout.side
    return { x: p.dz * far, z: -p.dx * far, share }
  }

  /** Draws the crews and lights for time t, and leaves out what is too far away to see. */
  update(t: number, cameraPosition: THREE.Vector3): void {
    const { layout, building, figures, crews, wheels } = this
    if (!layout || !building || !figures || !crews || !wheels) return
    const { x, y, z } = cameraPosition
    const u = Math.max(layout.from, Math.min(layout.to, layout.locate(x, z).u))
    const nearest = layout.at(u, layout.box)
    const far = Math.hypot(nearest.x - x, nearest.y - y, nearest.z - z)
    building.detail.visible = far < SMALL
    this.paddock?.watch(cameraPosition)
    for (const p of this.people) p.visible = far < PEOPLE

    this.used = 0
    figures.begin()
    const active: { service: Service; early: boolean; stay: boolean; look: TeamLook; away: number }[] = []
    if (far < SMALL) {
      for (const [team, services] of this.byTeam) {
        const now = Crews.current(services, t)
        if (!now) continue
        const p = layout.at(layout.pits.boxOf(now.service.car)!.at, layout.box)
        active.push({ ...now, look: this.looks.get(team)!, away: Math.hypot(p.x - x, p.z - z) })
      }
      active.sort((a, b) => a.away - b.away)
    }
    crews.draw(active, t)
    figures.end()
    wheels.count = this.used
    wheels.visible = this.used > 0
    wheels.instanceMatrix.needsUpdate = true
    for (const name of ['wheel', 'face']) wheels.geometry.getAttribute(name).needsUpdate = true
    this.signal(t)
  }

  /** A wheel in someone's hands, given beside the car. Called while the crews are drawn. */
  add(frame: THREE.Matrix4, at: Vec3, yaw: number, wheel: number, tyre: string, roll: number, car: number): void {
    const { wheels } = this
    if (!wheels || this.used >= CREWS * 8) return
    const i = this.used++
    const rear = Math.max(...this.hubs.map((h) => h.width))
    this.m.makeRotationY(yaw).setPosition(...at).premultiply(frame)
    this.m.multiply(this.n.makeRotationX(roll)).multiply(this.n.makeScale(this.hubs[wheel].width / rear, 1, 1))
    wheels.setMatrixAt(i, this.m)
    const own = (name: string) => wheels.geometry.getAttribute(name) as THREE.InstancedBufferAttribute
    own('wheel').setXY(i, TYRES.indexOf(tyre as Tyre), 0)
    own('face').setXY(i, ...this.faces.at(this.worn[car], wheel > 1))
  }

  private loose(season: number): THREE.InstancedMesh {
    const { geometry, material } = createWheel(season, 'M', 'rear', this.faces)
    const count = CREWS * 8
    const own = geometry.clone()
    for (const [name, size] of [['wheel', 2], ['face', 2]] as const) {
      own.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage))
    }
    const mesh = new THREE.InstancedMesh(own, material, count)
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    return mesh
  }

  /** Two lamps over each box that the driver watches, and two at the end of the lane. */
  private lamps(): THREE.InstancedMesh {
    const layout = this.layout!
    const teams = layout.pits.boxes
    const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.085, 12, 8).scale(0.6, 1, 1), new THREE.MeshBasicMaterial(), teams.length * 2 + 2)
    const reach = layout.front - layout.box
    teams.forEach((box, i) => {
      for (const k of [0, 1]) {
        const local = new THREE.Matrix4().setPosition(layout.side * 4.51, 2.25, -reach + (k ? 0.12 : -0.12))
        mesh.setMatrixAt(i * 2 + k, frameAt(layout, box.at, layout.front).multiply(local))
      }
    })
    const z = exitPost(layout)
    for (const k of [0, 1]) {
      const local = new THREE.Matrix4().makeScale(2.1, 1.7, 1.7).setPosition(-layout.side * 0.12, 2.95 - k * 0.4, z)
      mesh.setMatrixAt(teams.length * 2 + k, frameAt(layout, layout.exit, 0).multiply(local))
    }
    mesh.computeBoundingSphere()
    return mesh
  }

  private signal(t: number) {
    const { lights, layout } = this
    if (!lights || !layout) return
    const [off, red, green] = [new THREE.Color('#1a1313'), new THREE.Color(3, 0.06, 0.04), new THREE.Color(0.05, 2.4, 0.4)]
    const teams = layout.pits.boxes
    teams.forEach(({ team }, i) => {
      const now = Crews.current(this.byTeam.get(team) ?? [], t)
      const s = now?.service
      const on = s && t > s.from - 8 && t < s.to + 2
      const go = s && t >= s.to - 0.12
      for (const k of [0, 1]) lights.setColorAt(i * 2 + k, !on ? off : go ? green : red)
    })
    // The lane is shut while the race is stopped.
    const shut = this.replay.neutral(t) === 'red'
    lights.setColorAt(teams.length * 2, shut ? red : off)
    lights.setColorAt(teams.length * 2 + 1, shut ? off : green)
    lights.instanceColor!.needsUpdate = true
  }

  dispose(): void {
    this.faces.dispose()
    this.object.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      if (o instanceof THREE.InstancedMesh) o.dispose()
      o.geometry.dispose()
      const material = o.material as THREE.MeshStandardMaterial
      material.map?.dispose()
      // The wheel's material belongs to the cars, which use it again.
      if (o !== this.wheels) material.dispose()
    })
    this.object.clear()
  }
}

const isNight = (slug: string) => ['sakhir', 'jeddah', 'lusail', 'singapore', 'las-vegas', 'yas-marina-circuit'].includes(slug)
