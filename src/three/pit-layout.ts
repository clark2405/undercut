import type { Circuit } from '../engine/circuit'
import { circuitSlug } from '../engine/circuit'
import type { Course, Pose } from '../engine/course'
import { type LanePath, type PitStop, PitStops } from '../engine/pitstops'
import type { Replay } from '../engine/replay'
import { inside, outline } from './mesh'

/**
 * Monaco's garages stand between the start straight and the pit lane and face away from the
 * track. Teams sit above them, because there is no room for a pit wall.
 */
const REVERSED = 'monte-carlo'
/** The rules cap the fast lane, the one beside the pit wall, at 3.5 m. */
export const FAST = 3.5
/** The pit wall, and the strip behind it where the team stands are. */
const WALL = 0.3
const WALKWAY = 1.7
/** Metres a car takes to swing from the fast lane into its box, and back out. */
const SWING_IN = 19
const SWING_OUT = 16
/** How much a car waiting behind its team-mate leaves between the two, middle to middle. */
const QUEUE = 7.2
/** Seconds a retired car stands in its box, and how long the crew takes to push it in. */
const RETIRED = 9
const PUSH = 13

export interface Spot {
  x: number
  y: number
  z: number
  /** The way cars drive here. */
  dx: number
  dz: number
}

export interface Plot {
  /** Null for the spare garages at either end. */
  team: string | null
  /** Its middle, in metres along the lane. */
  at: number
  width: number
}

const smooth = (f: number) => {
  const x = Math.max(0, Math.min(1, f))
  return x * x * (3 - 2 * x)
}
const median = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1]
const mix = (a: number, b: number, f: number) => a + (b - a) * f

/**
 * Where everything in the pits goes. `u` is metres along the lane the way cars drive, and
 * `out` is metres from the lane's measured line towards the garages.
 */
export class PitLayout {
  /** +1 when the garages are on the right of a car driving through. */
  readonly side: 1 | -1
  readonly reversed: boolean
  /** The garage fronts, and the back of the building. */
  readonly front: number
  readonly back: number
  /** Height of the pit building in metres. */
  readonly tall: number
  /** The side of the pit wall that faces the lane. */
  readonly wall: number
  /** Middle of the fast lane, its edge, and the middle of the boxes. */
  readonly fast: number
  readonly fastEdge: number
  readonly box: number
  /** The row of garages, from its first metre to its last. */
  readonly from: number
  readonly to: number
  readonly plots: Plot[]
  /** Where the timing says the pit lane begins and ends. */
  readonly entry: number
  readonly exit: number
  /** The same for the ends of the lane as drawn, as fractions of a lap. */
  readonly start: number
  readonly end: number
  /** Speed limit in km/h, read off what the cars did. Null when that is not clear. */
  readonly limit: number | null
  private readonly heights: Float64Array

  constructor(readonly course: Course, readonly replay: Replay, readonly pits: PitStops, readonly lane: LanePath, circuit: Circuit | null) {
    const { boxes, pitch } = pits
    const [first, last] = [boxes[0].at, boxes[boxes.length - 1].at]
    this.reversed = circuitSlug(replay.meta.circuit) === REVERSED

    // The straight beside the lane: the nearest road near the start line that runs the same way.
    const along: number[] = []
    for (let u = first - pitch / 2; u <= last + pitch / 2; u += 6) along.push(u)
    const road = along.map((u) => this.roadBeside(u))
    const trackSide = Math.sign(median(road.map((r) => r.v))) || -1
    this.side = (this.reversed ? trackSide : -trackSide) as 1 | -1
    /** How close the road's edge comes, on the side away from the garages or behind them. */
    const edge = road.map((r) => r.v * this.side + (this.reversed ? -r.half : r.half))

    const { near, far, tall } = this.buildings(circuit, first - pitch / 2, last + pitch / 2)
    if (this.reversed) {
      this.front = Math.min(8.5, Math.max(6, near ?? 7.5))
      this.wall = -4.2
      this.back = Math.min(this.front + 14, Math.min(...edge) - 2.5)
    } else {
      // Room for a wall, the stands, the fast lane and a lane to work in.
      const least = Math.max(...edge) + 0.8 + WALL + WALKWAY + FAST + 6
      this.front = Math.max(least, Math.min(near ?? least + 1.5, Math.max(16, least + 5)))
      this.wall = Math.max(Math.max(...edge) + 0.8 + WALL, Math.min(-3.6, this.front - 13.4))
      this.back = this.front + Math.max(14, Math.min(26, (far ?? 0) - this.front))
    }
    this.tall = Math.max(8, Math.min(15, tall ?? 8.5))
    this.fast = this.wall + WALKWAY + FAST / 2
    this.fastEdge = this.wall + WALKWAY + FAST
    const inner = this.front - this.fastEdge
    this.box = this.fastEdge + Math.max(2.2, Math.min(inner / 2, inner - 3.4))

    this.plots = boxes.map((b) => ({ team: b.team as string | null, at: b.at, width: pitch }))
    // Fill the gaps, and add a plain garage at each end for the officials.
    for (const [a, b] of boxes.slice(1).map((b, i) => [boxes[i].at, b.at])) {
      const gap = b - a - pitch
      const spare = Math.round(gap / pitch)
      for (let i = 0; i < spare; i++) this.plots.push({ team: null, at: a + pitch / 2 + (gap * (i + 0.5)) / spare, width: gap / spare })
    }
    this.plots.push({ team: null, at: first - pitch, width: pitch }, { team: null, at: last + pitch, width: pitch })
    this.plots.sort((a, b) => a.at - b.at)
    // Neighbours meet half way, so there are no slits between plots a little out of step.
    const ends = this.plots.map((p, i) => (i + 1 < this.plots.length ? (p.at + this.plots[i + 1].at) / 2 : p.at + p.width / 2))
    this.from = this.plots[0].at - pitch / 2
    this.to = ends[ends.length - 1]
    this.plots.forEach((p, i) => (p.width = ends[i] - (i ? ends[i - 1] : this.from)))

    this.start = this.lapAt(0)
    this.end = this.lapAt(lane.length)
    const stops = pits.stops.flat().filter((s) => s.enter > 0 && s.exit !== null && !s.red)
    const ins = stops.map((s) => this.gate(s.car, s.enter, 'in'))
    const outs = stops.map((s) => this.gate(s.car, s.exit!, 'out'))
    this.entry = Math.min(this.from - 6, ins.length ? median(ins) : this.from - 60)
    this.exit = Math.max(this.to + 6, outs.length ? median(outs) : this.to + 60)
    this.limit = this.readLimit()
    this.heights = this.level()
  }

  /** The lap fraction of the road beside one end of the lane. */
  private lapAt(u: number): number {
    const { course } = this
    const p = this.lane.at(u)
    let best = { d: Infinity, s: 0 }
    const n = Math.round(course.length / 4)
    for (let i = 0; i < n; i++) {
      const q = course.at(i / n)
      if (q.dx * p.dx + q.dz * p.dz < 0.5) continue
      const d = Math.hypot(q.x - p.x, q.z - p.z)
      if (d < best.d) best = { d, s: i / n }
    }
    return best.s
  }

  private roadBeside(u: number): { v: number; half: number } {
    const { course, lane } = this
    const p = lane.at(u)
    let best = { d: Infinity, v: 0, half: 6 }
    const reach = Math.min(1200 / course.length, 0.45)
    const steps = Math.round((reach * 2 * course.length) / 4)
    for (let i = 0; i <= steps; i++) {
      const s = -reach + (i / steps) * reach * 2
      const q = course.at(s)
      if (q.dx * p.dx + q.dz * p.dz < 0.7) continue
      const d = Math.hypot(q.x - p.x, q.z - p.z)
      if (d >= best.d) continue
      const { left, right } = course.edges(s)
      const v = (q.x - p.x) * -p.dz + (q.z - p.z) * p.dx
      best = { d, v, half: v < 0 ? right : left }
    }
    return best
  }

  /** The building along the lane in the scenery file: its near side, far side and height. */
  private buildings(circuit: Circuit | null, from: number, to: number) {
    const near = new Map<number, number>()
    const far: number[] = []
    const tall: number[] = []
    const ends = [from, (from + to) / 2, to].map((u) => this.lane.at(u))
    for (const b of circuit?.scenery.buildings ?? []) {
      // Skip the rest of the town before measuring anything.
      const reach = 150 + (to - from)
      if (!ends.some((e) => Math.hypot(b.p[0] / 10 - e.x, -b.p[1] / 10 - e.z) < reach)) continue
      const pts = outline(b.p)
      let touches = false
      const outs: number[] = []
      pts.forEach((p, i) => {
        const q = pts[(i + 1) % pts.length]
        const steps = Math.max(1, Math.ceil(p.distanceTo(q) / 3))
        for (let k = 0; k < steps; k++) {
          const [x, z] = [mix(p.x, q.x, k / steps), mix(p.y, q.y, k / steps)]
          const { u, out } = this.locate(x, z)
          if (u < from || u > to || out < 3 || out > 40) continue
          outs.push(out)
          const cell = Math.round(u / 5)
          if (out < 25) touches = true
          near.set(cell, Math.min(near.get(cell) ?? Infinity, out))
        }
      })
      if (!touches) continue
      far.push(Math.max(...outs))
      tall.push(b.h)
    }
    const found = [...near.values()].filter((v) => v < 25)
    // A hut or two beside the lane is not the pit building.
    if (found.length * 5 < (to - from) * 0.3) return { near: null, far: null, tall: null }
    return { near: [...found].sort((a, b) => a - b)[Math.floor(found.length * 0.3)], far: Math.max(...far), tall: Math.max(...tall) }
  }

  /** The limit is what cars hold between the entry and the boxes. */
  private readLimit(): number | null {
    const { meta, cars } = this.replay
    const held: number[] = []
    for (const s of this.pits.stops.flat()) {
      if (s.kind !== 'stop' || s.red || !s.stands.length || s.enter === 0) continue
      const v = cars[s.car].speed.slice(Math.ceil(s.enter / meta.dt), Math.floor(s.stands[0].from / meta.dt))
      if (v.length > 6) held.push(median(Array.from(v)))
    }
    if (held.length < 5) return null
    return [60, 80].find((limit) => Math.abs(median(held) - limit) <= 4) ?? null
  }

  /** Height of the lane every 4 m, clear of the land across its whole width. */
  private level(): Float64Array {
    const { course, lane } = this
    const n = Math.ceil(lane.length / 4) + 1
    const raw = Array.from({ length: n }, (_, i) => {
      const u = i * 4
      const p = lane.at(u)
      const y = course.survey(p.x, p.z).y
      if (u < this.from - 30 || u > this.to + 30) return y + 0.09
      const across = [this.wall, this.fast, this.box, this.front, this.front + 7].map((out) => {
        const q = lane.at(u, out * this.side)
        return course.survey(q.x, q.z).y
      })
      return Math.min(Math.max(y, ...across), y + 0.5) + 0.13
    })
    let v = raw
    for (let k = 0; k < 10; k++) v = v.map((y, i) => (v[Math.max(i - 1, 0)] + 2 * y + v[Math.min(i + 1, n - 1)]) / 4)
    return Float64Array.from(v)
  }

  height(u: number): number {
    const { heights } = this
    const f = Math.max(0, Math.min(u / 4, heights.length - 1.001))
    const i = Math.floor(f)
    return mix(heights[i], heights[i + 1], f - i)
  }

  at(u: number, out: number): Spot {
    const p = this.lane.at(u, out * this.side)
    return { ...p, y: this.height(u) }
  }

  locate(x: number, z: number, near?: number): { u: number; out: number } {
    const { u, v } = this.lane.project(x, z, near)
    return { u, out: v * this.side }
  }

  /** Where the timing puts a car at the pit entry or exit, carried across to the lane. */
  gate(car: number, t: number, which: 'in' | 'out'): number {
    const { course, lane } = this
    const progress = course.progress(car, t)
    if (which === 'out' && this.past(progress) > 0) return lane.length
    const p = course.at(progress)
    const road = which === 'in' ? this.way(this.start, progress) : lane.length - this.way(progress, this.end)
    const [x, y] = this.replay.position(car, t)
    const gps = lane.project(x / 10, -y / 10).u
    // GPS only has to say which part of the lane to look at, and only where it makes sense.
    return lane.project(p.x, p.z, Math.abs(gps - road) < 100 ? gps : road).u
  }

  /** Laps a car is already beyond the end of the lane, or 0. */
  past(progress: number): number {
    const over = progress - this.end - Math.floor(progress - this.end)
    return over < 0.35 ? over : 0
  }

  /** Metres of road from one lap fraction forward to another, never quite nothing. */
  way(from: number, to: number): number {
    const laps = to - from - Math.floor(to - from)
    return Math.max(laps > 0.6 ? 0 : laps * this.course.length, 25)
  }

  /** The circuit without the buildings, trees and stands that the modelled pits stand on. */
  clear(circuit: Circuit): Circuit {
    const taken = (x: number, z: number) => {
      const { u, out } = this.locate(x, z)
      return u > this.from - 4 && u < this.to + 4 && out > this.wall - 1 && out < this.back - 1
    }
    const clash = (ring: number[]) => {
      const pts = outline(ring)
      if (pts.length < 3) return false
      return pts.some((p, i) => {
        const q = pts[(i + 1) % pts.length]
        const steps = Math.max(1, Math.ceil(p.distanceTo(q) / 3))
        return Array.from({ length: steps }, (_, k) => k / steps).some((f) => taken(mix(p.x, q.x, f), mix(p.y, q.y, f)))
      }) || [this.from + 5, (this.from + this.to) / 2, this.to - 5].some((u) => {
        const s = this.at(u, this.front + 3)
        return inside(pts, s.x, s.z)
      })
    }
    const { buildings, stands, trees } = circuit.scenery
    const kept: number[] = []
    for (let i = 0; i + 1 < trees.length; i += 2) if (!taken(trees[i] / 10, -trees[i + 1] / 10)) kept.push(trees[i], trees[i + 1])
    return {
      ...circuit,
      scenery: { ...circuit.scenery, buildings: buildings.filter((b) => !clash(b.p)), stands: stands.filter((s) => !clash(s.p)), trees: kept },
    }
  }
}

/** The part of a stop with the car in its box, which is what the crew works to. */
export interface Service {
  car: number
  team: string
  /** When the car stops and when it goes. */
  from: number
  to: number
  /** When the work on the wheels runs. Null when the tyres stayed on. */
  work: { from: number; to: number } | null
  stop: PitStop
}

/** A point the car has to be at, at a given time. */
interface Mark {
  t: number
  u: number
}

interface Plan {
  stop: PitStop
  marks: Mark[]
  /** Distance driven by the speed trace since the first mark, once per sample. */
  driven: { from: number; sum: Float64Array } | null
  /** Where along the lane the car turns out of the fast lane, if it does. */
  box: number | null
  /** When the crew starts pushing a retired car back into the garage. */
  push: number | null
}

/** How each car moves through the pits. Holds no clock: the same time always gives the same place. */
export class PitMotion {
  readonly plans: Plan[][]
  readonly services: Service[]

  constructor(readonly layout: PitLayout) {
    const { pits } = layout
    this.services = []
    this.plans = pits.stops.map((list) => list.map((stop) => this.plan(stop)))
    this.services.sort((a, b) => a.from - b.from)
  }

  private plan(stop: PitStop): Plan {
    const { layout } = this
    const { pits, replay } = layout
    const { car, enter } = stop
    const home = pits.boxOf(car)!.at
    const { team } = replay.meta.drivers[car]
    const uIn = enter === 0 ? null : Math.min(layout.gate(car, enter, 'in'), home - 20)
    let uOut = stop.exit === null ? null : Math.max(layout.gate(car, stop.exit, 'out'), home + 20)
    const driven = this.drive(stop)
    const last = stop.stands[stop.stands.length - 1]
    // The timing is vague before a car's first lap, but its place and its speed are not.
    if (stop.kind === 'start' && last?.at != null && driven && uOut !== null) {
      uOut = Math.min(last.at + this.distance(stop, driven, stop.exit!) - this.distance(stop, driven, last.to), layout.lane.length)
    }
    const marks: Mark[] = uIn === null ? [] : [{ t: enter, u: uIn }]
    const pace = (layout.limit ?? 80) / 3.6
    let push: number | null = null

    const serve = (from: number, to: number) => {
      marks.push({ t: from, u: home }, { t: to, u: home })
      let work: Service['work'] = null
      if (stop.changed) {
        // The samples say when the car was surely still. It stood a little longer than that.
        const [a, b] = [from - 0.1, to + 0.2]
        // In a long stop the tyres go on at the usual pace at the end, as after a penalty.
        work = b - a > 4.2 ? { from: b - 3.2, to: b } : { from: a, to: b }
      }
      this.services.push({ car, team, from, to, work, stop })
    }

    if (stop.kind === 'retired') {
      const from = enter + (home - uIn!) / (pace * 0.9) + 0.8
      serve(from, from + RETIRED)
      push = from + RETIRED
    } else if (stop.kind === 'stop' && !stop.stands.length) {
      // Nothing measured, so stop for whatever time is left at the speed limit.
      const [a, b] = [enter + (home - uIn!) / pace + 1.2, stop.exit! - (uOut! - home) / pace - 1.8]
      const middle = (a + b) / 2
      const half = Math.max(1.1, Math.min(20, (b - a) / 2))
      serve(middle - half, middle + half)
    } else {
      for (const s of stop.stands) {
        if (s === stop.box) {
          serve(s.from, s.to)
          continue
        }
        let u = s.at ?? (stop.kind === 'start' ? uOut! - 14 : home)
        // Waiting for a team-mate, it keeps behind the other car.
        if (Math.abs(u - home) < QUEUE && this.boxTaken(car, s.from)) u = home - QUEUE
        else if (Math.abs(u - home) < 3) u = home
        if (uOut !== null) u = Math.min(u, uOut - 2)
        u = Math.max(u, marks[marks.length - 1]?.u ?? 0)
        if (stop.box && s.to < stop.box.from) u = Math.min(u, home)
        marks.push({ t: s.from, u }, { t: s.to, u })
      }
      if (!marks.length) marks.push({ t: 0, u: Math.max(0, uOut! - (driven ? this.distance(stop, driven, stop.exit!) : 40)) })
    }
    if (uOut !== null) marks.push({ t: stop.exit!, u: Math.max(uOut, marks[marks.length - 1].u) })
    const parks = stop.box !== null || stop.kind === 'retired' || (stop.kind === 'stop' && !stop.red)
    return { stop, marks, driven, box: parks ? home : null, push }
  }

  private boxTaken(car: number, t: number): boolean {
    const { pits, replay } = this.layout
    const { drivers } = replay.meta
    return drivers.some((d, other) => other !== car && d.team === drivers[car].team &&
      pits.stops[other].some((s) => s.box && t >= s.box.from - 1 && t <= s.box.to + 1))
  }

  /** Adds up the speed trace. Null where a race has no real speeds. */
  private drive(stop: PitStop): Plan['driven'] {
    if (stop.exit === null || (!stop.stands.length && stop.kind !== 'through')) return null
    const { dt } = this.layout.replay.meta
    const { speed } = this.layout.replay.cars[stop.car]
    const from = Math.floor(stop.enter / dt)
    const sum = new Float64Array(Math.min(Math.ceil(stop.exit / dt) + 1, speed.length - 1) - from + 1)
    for (let i = 1; i < sum.length; i++) sum[i] = sum[i - 1] + ((speed[from + i - 1] + speed[from + i]) / 2 / 3.6) * dt
    return { from, sum }
  }

  private distance(stop: PitStop, { from, sum }: NonNullable<Plan['driven']>, t: number): number {
    const { dt } = this.layout.replay.meta
    const { speed } = this.layout.replay.cars[stop.car]
    const f = Math.max(0, Math.min(t / dt - from, sum.length - 1.0001))
    const i = Math.floor(f)
    const [a, b] = [speed[from + i] / 3.6, speed[from + i + 1] / 3.6]
    const s = (f - i) * dt
    return sum[i] + a * s + (((b - a) / dt) * s * s) / 2
  }

  /** Metres along the lane between entry and exit. */
  along(plan: Plan, t: number): number {
    const { marks } = plan
    if (t <= marks[0].t) return marks[0].u
    const i = marks.findIndex((m, k) => k > 0 && t < m.t)
    if (i < 0) return marks[marks.length - 1].u
    const [a, b] = [marks[i - 1], marks[i]]
    if (b.u - a.u < 0.01) return a.u
    if (plan.driven) {
      const driven = (at: number) => this.distance(plan.stop, plan.driven!, at)
      const whole = driven(b.t) - driven(a.t)
      const ratio = (b.u - a.u) / whole
      // The speed trace gives the shape and the marks give the length. They nearly always agree.
      if (ratio > 0.5 && ratio < 2) return a.u + (driven(t) - driven(a.t)) * ratio
    }
    const stops = marks[i + 1]?.u === b.u
    const starts = marks[i - 2]?.u === a.u
    return a.u + (b.u - a.u) * ramp((t - a.t) / (b.t - a.t), starts ? 0.22 : 0, stops ? 0.18 : 0)
  }

  /** The line a car takes across the lane: down the fast lane, into its box and out again. */
  across(plan: Plan, u: number): number {
    const { from, to, fast, box } = this.layout
    const lane = fast * smooth((u - from + 45) / 40) * (1 - smooth((u - to - 5) / 45))
    if (plan.box === null) return lane
    const d = u - plan.box
    const swing = d < 0 ? smooth((d + SWING_IN) / (SWING_IN - 1.5)) : 1 - smooth((d - 0.8) / SWING_OUT)
    return lane + (box - lane) * swing
  }

  private pose(plan: Plan, u: number): Pose {
    const { layout } = this
    const spot = (at: number) => layout.at(at, this.across(plan, at))
    const p = spot(u)
    const [a, b] = [spot(u - 0.6), spot(u + 0.6)]
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1
    return { x: p.x, y: p.y, z: p.z, dx: (b.x - a.x) / len, dz: (b.z - a.z) / len, slope: (b.y - a.y) / len }
  }

  /** Reverses a retired car round a quarter turn into the garage, nose out. */
  private pushed(plan: Plan, f: number): Pose {
    const { layout } = this
    const home = plan.box!
    const turn = 5.4
    const arc = (turn * Math.PI) / 2
    const deep = layout.front + 3.6 - layout.box - turn
    const go = smooth(f) * (arc + deep)
    const angle = Math.min(go / turn, Math.PI / 2)
    const straight = Math.max(0, go - arc)
    const p = layout.at(home - Math.sin(angle) * turn, layout.box + (1 - Math.cos(angle)) * turn + straight)
    const [c, s] = [Math.cos(angle), -Math.sin(angle) * layout.side]
    return { x: p.x, y: p.y, z: p.z, dx: p.dx * c - p.dz * s, dz: p.dz * c + p.dx * s, slope: 0 }
  }

  /**
   * Where a car is at time t if the pits have it, given where the course would put it. Just
   * before the entry and after the exit it eases between the road and the lane.
   */
  place(car: number, t: number, road: Pose): { pose: Pose; plan: Plan } | null {
    const { layout } = this
    const { course, lane } = layout
    for (const plan of this.plans[car]) {
      const { enter, exit } = plan.stop
      if (t < enter - 15) continue
      // Where the timing is only estimated, it can be well past the exit when the car gets
      // there. The car then makes up the difference on the road.
      const over = exit === null ? 0 : layout.past(course.progress(car, exit))
      const settle = 15 + (over * course.length) / 25
      if (exit !== null && t > exit + settle) continue
      const { finish } = layout.replay.meta.drivers[car]
      if (finish !== null && t > finish && (exit === null || t > exit)) continue
      let u: number
      const { marks } = plan
      // Outside the pits the timing says how far round the lap a car is. Share that distance
      // out along the lane, so the two meet at both ends and nothing jumps.
      if (t < enter) {
        const [now, then] = [course.progress(car, t), course.progress(car, enter)]
        u = marks[0].u * (1 - ((then - now) * course.length) / layout.way(layout.start, then))
      } else if (exit !== null && t > exit) {
        const [now, then] = [course.progress(car, t), course.progress(car, exit)]
        const u0 = marks[marks.length - 1].u
        u = u0 + (lane.length - u0) * (((now - then) * course.length) / layout.way(then, layout.end))
        if (over > 0) return { pose: course.at(now - over * (1 - smooth((t - exit) / settle))), plan }
      } else {
        if (plan.push !== null && t > plan.push) return { pose: this.pushed(plan, (t - plan.push) / PUSH), plan }
        u = this.along(plan, t)
        if (over > 0 && u > lane.length - 45) {
          road = course.at(layout.end - (lane.length - u) / course.length)
        }
      }
      const w = smooth(u / 45) * (1 - smooth((u - lane.length + 45) / 45))
      if (w <= 0) continue
      const p = this.pose(plan, u)
      if (w >= 1) return { pose: p, plan }
      const [hx, hz] = [mix(road.dx, p.dx, w), mix(road.dz, p.dz, w)]
      const len = Math.hypot(hx, hz) || 1
      return {
        plan,
        pose: { x: mix(road.x, p.x, w), y: mix(road.y, p.y, w), z: mix(road.z, p.z, w), dx: hx / len, dz: hz / len, slope: mix(road.slope, p.slope, w) },
      }
    }
    return null
  }
}

/** Share of the way covered at a steady speed, with time at either end to speed up or slow down. */
function ramp(f: number, up: number, down: number): number {
  const top = 1 / (1 - up / 2 - down / 2)
  if (f < up) return (top * f * f) / (2 * up)
  if (f > 1 - down) return 1 - (top * (1 - f) ** 2) / (2 * down)
  return top * (f - up / 2)
}

/** Reads the pits of a race, or null when there is nothing to say where the lane runs. */
export function layPits(course: Course, replay: Replay, circuit: Circuit | null): PitMotion | null {
  const pits = new PitStops(replay)
  if (!pits.lane || !pits.boxes.length) return null
  return new PitMotion(new PitLayout(course, replay, pits, pits.lane, circuit))
}
