import type { Circuit } from '../engine/circuit'
import { circuitSlug } from '../engine/circuit'
import type { Course, Pose } from '../engine/course'
import { type LanePath, type PitStop, type PitStops, pitStopsOf } from '../engine/pitstops'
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
const SWING_IN = 21
const SWING_OUT = 17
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

/** Seconds outside the pits over which a car goes back to where the timing puts it. */
const EASE = 15
/** Metres it has to drive after the pits before it is back there. */
const AWAY = 180
/** Metres at either end of the lane over which it runs into the road. */
const EDGE = 45
/** A lane that ends further than this from the road is joined to it in a straight line. In metres. */
const FAR_OFF = 22
/** Over how many metres of road cars go over to the side of the lane, or back to their line. */
const ASIDE = 120
/** The most the drawn lane turns in six metres, in radians. */
const SHARP = 0.24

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
  /** Extra metres before and after the lane in which cars leave and join the road, where the timing only knows a lane that is far from it. */
  readonly leadIn: number
  readonly leadOut: number
  /** Which side of the road the lane leaves from and comes back to: positive on the right. */
  readonly sideIn: number
  readonly sideOut: number
  /** The way through the pits every few metres, with the pieces that join it to the road. */
  readonly line: [x: number, z: number][]
  /** Speed limit in km/h, read off what the cars did. Null when that is not clear. */
  readonly limit: number | null
  private readonly heights: Float64Array
  private cleared: { from: Circuit; to: Circuit } | null = null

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
    this.leadIn = this.lead(0, this.start)
    this.leadOut = this.lead(lane.length, this.end)
    const beside = (u: number, lap: number) => {
      const [p, c] = [lane.at(u), course.at(lap)]
      return Math.sign((p.z - c.z) * c.dx - (p.x - c.x) * c.dz) || 1
    }
    this.sideIn = this.leadIn ? beside(0, this.start) : beside(40, this.start + 40 / course.length)
    this.sideOut = this.leadOut ? beside(lane.length, this.end) : beside(lane.length - 40, this.end - 40 / course.length)
    this.line = this.drawn()
    const stops = pits.stops.flat().filter((s) => s.enter > 0 && s.exit !== null && !s.red)
    const ins = stops.map((s) => this.gate(s.car, s.enter, 'in'))
    const outs = stops.map((s) => this.gate(s.car, s.exit!, 'out'))
    this.entry = Math.min(this.from - 6, ins.length ? median(ins) : this.from - 60)
    this.exit = Math.max(this.to + 6, outs.length ? median(outs) : this.to + 60)
    this.limit = this.readLimit()
    this.heights = this.level()
  }

  private gap(u: number, lap: number): number {
    const [p, q] = [this.lane.at(u), this.course.at(lap)]
    return Math.hypot(p.x - q.x, p.z - q.z)
  }

  private lead(u: number, lap: number): number {
    const gap = this.gap(u, lap)
    return gap < 9 ? 0 : gap > FAR_OFF ? Math.min(200, gap * 3.3) : Math.min(140, Math.max(30, (gap - 4) * 7))
  }

  /** How much of the lane there is in the way of a car, from 0 on the road to 1. */
  share(u: number): number {
    const { leadIn, leadOut, lane: { length } } = this
    const into = leadIn ? smooth((u + leadIn) / leadIn) : smooth(u / EDGE)
    const out = leadOut ? smooth((u - length) / leadOut) : smooth((u - length + EDGE) / EDGE)
    return into * (1 - out)
  }

  /** Where the lane would go on to, `u` metres along it, before its start or after its end. `p` is that end of it. */
  beyond(u: number, p: { x: number; z: number; dx: number; dz: number }): Pose {
    const { course, lane } = this
    const [gate, past] = u < 0 ? [this.start, u] : [this.end, u - lane.length]
    const level = course.at(gate + past / course.length)
    const c = course.at(gate)
    const side = (p.z - c.z) * c.dx - (p.x - c.x) * c.dz
    // Far from the road it runs straight on, since the bends of the road would swing it about.
    if (Math.hypot(p.x - c.x, p.z - c.z) > FAR_OFF) return { ...level, x: p.x + p.dx * past, y: level.y + 0.07, z: p.z + p.dz * past, dx: p.dx, dz: p.dz }
    const [q, end] = [course.at(gate + past / course.length, side), course.at(gate, side)]
    // The end need not be exactly beside the road's nearest point.
    return { ...q, x: q.x + p.x - end.x, y: level.y + 0.07, z: q.z + p.z - end.z }
  }

  private drawn(): [x: number, z: number][] {
    const { course, lane, leadIn, leadOut } = this
    const from = -leadIn
    const n = Math.ceil((lane.length + leadIn + leadOut) / 6)
    const along = (i: number) => from + ((lane.length + leadIn + leadOut) * i) / n
    let pts = Array.from({ length: n + 1 }, (_, i): [number, number] => {
      const u = along(i)
      const inside = Math.max(0, Math.min(lane.length, u))
      const p = lane.at(inside)
      if (!(u < 0 && leadIn) && !(u > lane.length && leadOut)) return [p.x, p.z]
      const q = this.beyond(u, p)
      const lap = u < 0 ? this.start + u / course.length : this.end + (u - lane.length) / course.length
      const on = course.at(lap, this.brink(lap, u < 0 ? this.sideIn : this.sideOut))
      const w = this.share(u)
      return [mix(on.x, q.x, w), mix(on.z, q.z, w)]
    })
    const eased = (only: (i: number) => boolean) => {
      pts = pts.map((p, i) => {
        // Along the garages it stays as it is.
        if (!i || i === n || (along(i) > this.from - 20 && along(i) < this.to + 20) || !only(i)) return p
        const [a, b] = [pts[i - 1], pts[i + 1]]
        return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]
      })
    }
    for (let k = 0; k < 6; k++) eased(() => true)
    // A few cars' positions make corners that no car could take, so those are drawn out until one could.
    for (let k = 0; k < 400; k++) {
      const sharp = pts.map((p, i) => {
        if (!i || i === n) return false
        const [a, b] = [pts[i - 1], pts[i + 1]]
        const [ux, uz, vx, vz] = [p[0] - a[0], p[1] - a[1], b[0] - p[0], b[1] - p[1]]
        return Math.abs(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz)) > SHARP
      })
      if (!sharp.some((s, i) => s && !(along(i) > this.from - 20 && along(i) < this.to + 20))) break
      eased((i) => [-2, -1, 0, 1, 2].some((d) => sharp[i + d]))
    }
    return pts
  }

  /** Metres across the road where a car drives that keeps to the side `beside` is on. */
  brink(lap: number, beside: number): number {
    const e = this.course.edges(lap)
    return beside > 0 ? e.right - 3.7 : 3.7 - e.left
  }

  /** The middle of the lane as it is drawn, also on the pieces that join it to the road. A smooth curve through `line`. */
  centre(u: number): { x: number; z: number; dx: number; dz: number } {
    const { line, leadIn, leadOut, lane } = this
    const last = line.length - 1
    const step = (lane.length + leadIn + leadOut) / last
    const f = Math.max(0, Math.min((u + leadIn) / step, last))
    const i = Math.min(Math.floor(f), last - 1)
    const w = f - i
    const [p, q, r, s] = [line[Math.max(i - 1, 0)], line[i], line[i + 1], line[Math.min(i + 2, last)]]
    const curve = (k: 0 | 1) => {
      const [m, n] = [(r[k] - p[k]) / 2, (s[k] - q[k]) / 2]
      const [c2, c3] = [3 * (r[k] - q[k]) - 2 * m - n, 2 * (q[k] - r[k]) + m + n]
      return [q[k] + w * (m + w * (c2 + w * c3)), m + w * (2 * c2 + w * 3 * c3)]
    }
    const [[x, tx], [z, tz]] = [curve(0), curve(1)]
    const len = Math.hypot(tx, tz) || 1
    const over = ((u + leadIn) / step - f) * step
    return { x: x + (tx / len) * over, z: z + (tz / len) * over, dx: tx / len, dz: tz / len }
  }

  /** The lap fraction of the road beside one end of the lane. */
  private lapAt(u: number): number {
    const { course } = this
    const p = this.lane.at(u)
    // The way the lane runs over some distance, since its very end may turn off.
    const [a, b] = [this.lane.at(Math.max(0, Math.min(u, this.lane.length - 50))), this.lane.at(Math.min(this.lane.length, Math.max(u, 50)))]
    const run = Math.hypot(b.x - a.x, b.z - a.z) || 1
    let best = { d: Infinity, s: 0 }
    const n = Math.round(course.length / 4)
    for (let i = 0; i < n; i++) {
      const q = course.at(i / n)
      if ((q.dx * (b.x - a.x) + q.dz * (b.z - a.z)) / run < 0.5) continue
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

  /** 0 along the garages, 1 from 20 metres beyond them. */
  private along(u: number): number {
    return smooth(Math.max(this.from - u, u - this.to) / 20)
  }

  at(u: number, out: number): Spot {
    // Along the garages the lane is as the positions have it, a little either side of that it is drawn smooth.
    const s = this.along(u)
    const v = out * this.side
    const [p, q] = [s < 1 ? this.lane.at(u, v) : null, s > 0 ? this.centre(u) : null]
    const c = q && { x: q.x - q.dz * v, z: q.z + q.dx * v, dx: q.dx, dz: q.dz }
    if (!p || !c) return { ...(p ?? c)!, y: this.height(u) }
    return { x: mix(p.x, c.x, s), y: this.height(u), z: mix(p.z, c.z, s), dx: mix(p.dx, c.dx, s), dz: mix(p.dz, c.dz, s) }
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
    if (this.cleared?.from === circuit) return this.cleared.to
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
    const to = {
      ...circuit,
      scenery: { ...circuit.scenery, buildings: buildings.filter((b) => !clash(b.p)), stands: stands.filter((s) => !clash(s.p)), trees: kept },
    }
    this.cleared = { from: circuit, to }
    return to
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

/** Metres from the middle of one car to the middle of the next that it follows through the pits. */
const SPACING = 6.2
/** Metres behind and in front of each other from which cars in the pits count as meeting, seconds between the moments at which that is looked at, how many moments round one say who is in front, and how often they are moved apart. */
const [MEET, LOOK, SPAN, ROUNDS] = [12, 0.5, 12, 24]
/** Moments before and after a meeting in which cars may make way for each other. */
const AROUND = 28
/** Metres from the middle of a doorway to two cars that stand in it side by side, clear of the tyres on one side and the box on the other. */
const PAIR = [0.85, -1.65]

/** Doorways in a stretch of garage, all of the same width. */
export const doorsIn = (width: number) => Math.max(2, Math.round((width - 0.6) / 6))

/** How each car moves through the pits. Holds no clock: the same time always gives the same place. */
export class PitMotion {
  readonly plans: Plan[][]
  readonly services: Service[]
  private readonly left = new Map<Plan, number>()
  private readonly behind = new Map<Plan, boolean>()
  private readonly shifts = new Map<Plan, { first: number; s: Float64Array }>()

  constructor(readonly layout: PitLayout) {
    const { pits } = layout
    this.services = []
    this.plans = pits.stops.map((list) => list.map((stop) => this.plan(stop)))
    this.services.sort((a, b) => a.from - b.from)
    this.lineUp()
  }

  /** Makes room between cars that wait in the lane under a red flag: where each one stood is measured to a few metres only. */
  private lineUp() {
    const waits = this.plans.flat().filter((p) => p.stop.red && p.box === null && p.stop.stands.length).map((plan) => {
      const long = plan.stop.stands.reduce((a, b) => (b.to - b.from > a.to - a.from ? b : a))
      const was = plan.marks.find((m) => m.t === long.from)!.u
      return { plan, was, u: was, from: long.from, to: long.to }
    }).sort((a, b) => a.u - b.u || b.to - a.to)
    for (let round = 0; round < 60; round++) waits.forEach((a, i) => {
      for (const b of waits.slice(i + 1)) {
        const short = SPACING - (b.u - a.u)
        if (short <= 0 || a.from > b.to || b.from > a.to) continue
        a.u -= short / 2
        b.u += short / 2
      }
    })
    for (const { plan: { marks }, was, u } of waits) {
      const last = marks.length - 1
      marks.forEach((m, i) => {
        if (i < last && Math.abs(m.u - was) < 3) m.u = Math.min(u, marks[last].u)
      })
      for (let i = 1; i <= last; i++) marks[i].u = Math.max(marks[i].u, marks[i - 1].u)
    }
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
      const behind = this.behindMate(stop)
      for (const s of stop.stands) {
        if (behind) {
          marks.push({ t: s.from, u: home - QUEUE }, { t: s.to, u: home - QUEUE })
          continue
        }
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
    if (uOut !== null) {
      // Where the timing has the exit too early, the car is only as far as it can have got.
      const { t, u } = marks[marks.length - 1] ?? { t: -Infinity, u: 0 }
      marks.push({ t: stop.exit!, u: Math.max(Math.min(uOut, u + (stop.exit! - t) * 40), u) })
    }
    // A car whose place under a red flag nobody knows waits in front of its garage, out of the way of the others.
    const parks = stop.box !== null || stop.kind === 'retired' || (stop.kind === 'stop' && !stop.red) || this.guessed(stop)
    return { stop, marks, driven, box: parks ? home : null, push }
  }

  /** A stop in which the car stood still, but no one can say where, or the measure is too far off to be true. */
  private guessed(stop: PitStop): boolean {
    return stop.kind === 'stop' && stop.exit !== null && stop.stands.length > 0 &&
      (stop.stands.every((s) => s.at === null) || (!!stop.box && stop.box.at !== null && Math.abs(stop.box.at - this.layout.pits.boxOf(stop.car)!.at) > QUEUE))
  }

  /** Two cars of a team for a long time at once, and no one knows where: the one that leaves first is at the box and the other waits behind it. */
  private behindMate(stop: PitStop): boolean {
    const [from, to] = [stop.stands[0]?.from, stop.stands[stop.stands.length - 1]?.to]
    return this.guessed(stop) && this.mates(stop.car).some((m) => this.guessed(m) && (m.exit! < stop.exit! || (m.exit === stop.exit && m.car < stop.car)) &&
      Math.min(to, m.stands[m.stands.length - 1].to) - Math.max(from, m.stands[0].from) > 8 && !this.behindMate(m))
  }

  /** All stops of the other cars of the team. */
  private mates(car: number): PitStop[] {
    const { pits, replay } = this.layout
    const { drivers } = replay.meta
    return pits.stops.filter((_, other) => other !== car && drivers[other].team === drivers[car].team).flat()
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
    const swing = d < 0 ? smooth((d + SWING_IN) / (SWING_IN - 3)) : 1 - smooth((d - 1.8) / SWING_OUT)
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

  /** Where the cars of a team stand on their way into the garage and in it, if any retire in the pits. */
  ways(team: string): Pose[] {
    const { drivers } = this.layout.replay.meta
    return this.plans.flat().filter((p) => p.push !== null && drivers[p.stop.car].team === team).flatMap((p) => Array.from({ length: 21 }, (_, i) => this.pushed(p, i / 20)))
  }

  /** Reverses a retired car round a quarter turn and through a doorway into the garage, nose out. */
  private pushed(plan: Plan, f: number): Pose {
    const { layout } = this
    const home = plan.box!
    const { width } = layout.plots.find((p) => p.team === layout.replay.meta.drivers[plan.stop.car].team)!
    const doors = doorsIn(width)
    // The middle of the doorway that is nearest to one comfortable turn behind the box.
    const ways = Array.from({ length: doors }, (_, i) => ((i + 0.5) * width) / doors - width / 2).filter((d) => d > 4)
    // Two cars of a team that both retire share the doorway.
    const other = this.mates(plan.stop.car).find((s) => s.kind === 'retired')
    const aside = !other ? 0 : PAIR[other.enter > plan.stop.enter ? 0 : 1]
    const back = (ways[0] ?? 5.4) + aside
    const turn = Math.min(5.4, back)
    const arc = (turn * Math.PI) / 2
    const go = smooth(f) * (back - turn + arc + layout.front + 3.6 - layout.box - turn)
    const first = Math.min(go, back - turn)
    const angle = Math.min((go - first) / turn, Math.PI / 2)
    const last = Math.max(0, go - first - arc)
    const p = layout.at(home - first - Math.sin(angle) * turn, layout.box + (1 - Math.cos(angle)) * turn + last)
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
    const { finish } = layout.replay.meta.drivers[car]
    for (const plan of this.plans[car]) {
      const { enter, exit } = plan.stop
      if (t < enter - EASE || (exit !== null && t > exit + this.leaving(plan))) continue
      // Cars that come in after the flag are on their way to the paddock, not to a stop.
      if (finish !== null && (enter > finish - 1 || (t > finish && (exit === null || t > exit)))) continue
      if (plan.push !== null && t > plan.push) return { pose: this.pushed(plan, (t - plan.push) / PUSH), plan }

      let u: number
      // Metres across the road where the car is.
      let across = 0
      if (t < enter || (exit !== null && t > exit)) {
        const lap = this.approach(plan, t, road.lap)
        across = road.across ?? 0
        // Metres past the start of the lane, or short of its end.
        const near = (d: number) => (d - Math.round(d)) * course.length
        u = t < enter ? near(lap - layout.start) : lane.length + near(lap - layout.end)
      } else u = this.along(plan, t)
      u += this.shift(plan, t)
      if (layout.share(u) >= 1 && u >= 0 && u <= lane.length) return { pose: this.pose(plan, u), plan }

      const spot = (v: number) => {
        const into = v < lane.length / 2
        const past = into ? v : v - lane.length
        const lap = (into ? layout.start : layout.end) + past / course.length
        const w = layout.share(v)
        const e = course.edges(lap)
        // The road may be narrower there than where the car is.
        const free = Math.max(Math.min(across, e.right - 1), 1 - e.left)
        // It has gone over to the side of the lane by the time it gets there.
        const over = smooth(1 + (into ? v + layout.leadIn : layout.leadOut - past) / ASIDE)
        const side = mix(free, layout.brink(lap, into ? layout.sideIn : layout.sideOut), over)
        const on = course.at(lap, side)
        const [ex, ez] = course.drift(lap, side)
        Object.assign(on, { x: on.x + ex * (1 - over), z: on.z + ez * (1 - over) })
        if (w <= 0) return on
        if (v >= 0 && v <= lane.length) {
          const p = layout.at(v, this.across(plan, v))
          return { x: mix(on.x, p.x, w), y: mix(on.y, p.y, w), z: mix(on.z, p.z, w) }
        }
        // On the piece that joins the two, whose own line already goes over from the edge of the road.
        const c = layout.centre(v)
        const edge = course.at(lap, layout.brink(lap, into ? layout.sideIn : layout.sideOut))
        return { x: c.x + (on.x - edge.x) * (1 - w), y: on.y + 0.07 * w, z: c.z + (on.z - edge.z) * (1 - w) }
      }
      const [p, a, b] = [spot(u), spot(u - 1.5), spot(u + 1.5)]
      const len = Math.hypot(b.x - a.x, b.z - a.z) || 1
      return { plan, pose: { x: p.x, y: p.y, z: p.z, dx: (b.x - a.x) / len, dz: (b.z - a.z) / len, slope: (b.y - a.y) / len } }
    }
    return null
  }

  /**
   * Metres to move a car along the lane so that it does not drive inside another. The timing is a few metres
   * out, and in a queue that is more than the gap. Worked out for everyone who is in the pits at the same time,
   * at their first visit, and smoothed over time, so that no car ever jumps.
   */
  private shift(plan: Plan, t: number): number {
    if (!this.shifts.has(plan)) this.space(this.together(plan))
    const { first, s } = this.shifts.get(plan)!
    const f = t / LOOK - first
    const i = Math.floor(f)
    if (i < 0 || i > s.length - 1) return 0
    const at = (k: number) => s[k] ?? 0
    const w = f - i
    // A curve without corners, as a corner in a way is a jerk in the speed.
    return ((1 - w) ** 3 * at(i - 1) + (3 * w ** 3 - 6 * w * w + 4) * at(i) + (-3 * w ** 3 + 3 * w * w + 3 * w + 1) * at(i + 1) + w ** 3 * at(i + 2)) / 6
  }

  private until = ({ stop, push }: Plan) => (stop.exit === null ? (push ?? stop.enter) : stop.exit + this.leaving({ stop } as Plan))

  /** A visit to the pits with all that overlap it in time, and all that overlap those. */
  private together(plan: Plan): Plan[] {
    const rest = new Set(this.plans.flat())
    const group = [plan]
    rest.delete(plan)
    for (const p of group) for (const q of rest) {
      if (q.stop.enter - EASE > this.until(p) || p.stop.enter - EASE > this.until(q)) continue
      group.push(q)
      rest.delete(q)
    }
    return group
  }

  private space(group: Plan[]) {
    const { layout } = this
    const near = (d: number) => (d - Math.round(d)) * layout.course.length
    const cars = group.map((plan) => {
      const { enter, exit } = plan.stop
      const first = Math.ceil((enter - EASE) / LOOK)
      const n = Math.max(1, Math.floor(this.until(plan) / LOOK) - first + 1)
      const [u, v, free, s] = [new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n)]
      for (let i = 0; i < n; i++) {
        const t = (first + i) * LOOK
        u[i] = t < enter ? near(this.approach(plan, t) - layout.start) : exit !== null && t > exit ? layout.lane.length + near(this.approach(plan, t) - layout.end) : this.along(plan, t)
        v[i] = this.across(plan, u[i])
        // Nothing moves a car at its box, where the crew is, and nothing where the road has it again.
        const ends = Math.min(smooth(i / 8), exit === null ? 1 : smooth((n - 1 - i) / 8))
        free[i] = plan.box === null ? ends : ends * smooth((Math.abs(u[i] - plan.box) - 1) / 6)
      }
      this.shifts.set(plan, { first, s })
      return { first, n, u, v, free, s }
    })
    // Who meets whom, and when. Whoever is in front for most of the seconds round a moment is in front at that moment.
    const meetings: { a: (typeof cars)[number]; b: (typeof cars)[number]; i: number; order: number }[] = []
    cars.forEach((a, k) => cars.slice(k + 1).forEach((b) => {
      const from = Math.max(a.first, b.first)
      const n = Math.min(a.first + a.n, b.first + b.n) - from
      if (n <= 0) return
      const gap = Float64Array.from({ length: n }, (_, i) => a.u[from + i - a.first] - b.u[from + i - b.first])
      const meet = (i: number) => i >= 0 && i < n && Math.abs(gap[i]) < MEET && Math.abs(a.v[from + i - a.first] - b.v[from + i - b.first]) < 2.3
      for (let i = 0; i < n; i++) {
        if (!meet(i)) continue
        let sum = 0
        for (const way of [-1, 1]) for (let d = way < 0 ? 0 : 1; d <= SPAN && meet(i + way * d); d++) sum += gap[i + way * d]
        meetings.push({ a, b, i: from + i, order: sum < 0 ? -1 : 1 })
      }
    }))
    for (const c of cars) forward(c.u, c.s, c.free)
    // Most of a long wait is the same place over and over, so only the time round the meetings is looked at again.
    const busy = cars.flatMap((c) => {
      const when = meetings.filter((m) => m.a === c || m.b === c).map((m) => m.i - c.first).sort((a, b) => a - b)
      const spans: [number, number][] = []
      for (const i of when) {
        if (spans.length && i - AROUND <= spans[spans.length - 1][1]) spans[spans.length - 1][1] = i + AROUND
        else spans.push([Math.max(0, i - AROUND), i + AROUND])
      }
      return spans.map(([a, b]) => ({ u: c.u.subarray(a, b), s: c.s.subarray(a, b), free: c.free.subarray(a, b) }))
    })
    const calm = ({ u, s, free }: (typeof busy)[number]) => {
      for (let i = 0, was = s[0]; i < s.length; i++) {
        const now = s[i]
        s[i] = free[i] > 0 ? (was + 2 * now + (s[i + 1] ?? now)) / 4 : 0
        was = now
      }
      forward(u, s, free)
    }
    for (let round = 0; round < ROUNDS && meetings.length; round++) {
      let most = 0
      for (const { a, b, i, order } of meetings) {
        const [k, l] = [i - a.first, i - b.first]
        const short = SPACING - (a.u[k] + a.s[k] - b.u[l] - b.s[l]) * order
        const [fa, fb] = [a.free[k], b.free[l]]
        if (short <= 0 || fa + fb === 0) continue
        most = Math.max(most, short * Math.max(fa, fb))
        const push = (short * order * Math.max(fa, fb)) / (fa + fb)
        a.s[k] += push * fa * 0.5
        b.s[l] -= push * fb * 0.5
      }
      busy.forEach(calm)
      if (most < 0.15) break
    }
    for (let pass = 0; pass < 3; pass++) {
      busy.forEach(calm)
      for (const c of cars) forward(c.u, c.s, c.free)
    }
  }

  /**
   * How far round the lap a car is just before the entry or after the exit. The timing jumps
   * about there, as it knows nothing of the pits. So close to the lane the car goes by its
   * speed from where the lane puts it, and by the timing again a few seconds away.
   */
  private approach(plan: Plan, t: number, now = this.layout.course.progress(plan.stop.car, t)): number {
    const { layout } = this
    const { course, lane } = layout
    const { car, enter, exit } = plan.stop
    const before = t < enter
    const gate = before ? enter : exit!
    const timed = course.progress(car, gate)
    const u = before ? plan.marks[0].u : plan.marks[plan.marks.length - 1].u
    const line = before ? layout.start + u / course.length : layout.end - (lane.length - u) / course.length
    const led = timed + (line - timed - Math.round(line - timed))
    const moved = layout.limit === null || (!before && this.lost(plan)) ? course.progress(car, t) - timed : this.driven(car, gate, t) / course.length
    // One that crawls away would roll back if that went by time alone.
    const away = before || this.leaving(plan) === EASE ? Math.abs(t - gate) / EASE : this.driven(car, gate, t) / AWAY
    return mix(led + moved, now, smooth(away))
  }

  /** Whether the timing leaves a car behind that drives off. It has to stay with the timing then, or it would roll back to it. */
  private lost(plan: Plan): boolean {
    const { course } = this.layout
    const { car, exit } = plan.stop
    let lost = this.behind.get(plan)
    if (lost === undefined) {
      lost = this.driven(car, exit!, exit! + EASE) - (course.progress(car, exit! + EASE) - course.progress(car, exit!)) * course.length > 300
      this.behind.set(plan, lost)
    }
    return lost
  }

  /** Seconds after the exit until the timing has a car again: longer for one that has hardly moved by then. */
  private leaving(plan: Plan): number {
    let seconds = this.left.get(plan)
    if (seconds !== undefined) return seconds
    const { car, exit } = plan.stop
    seconds = EASE
    while (seconds < 240 && this.driven(car, exit!, exit! + seconds) < AWAY) seconds++
    this.left.set(plan, seconds)
    return seconds
  }

  /** Metres a car drove from one time to another by its speed. Negative when that is earlier. */
  private driven(car: number, from: number, to: number): number {
    const { dt } = this.layout.replay.meta
    const { speed } = this.layout.replay.cars[car]
    const at = (t: number) => {
      const f = Math.max(0, Math.min(t / dt, speed.length - 1.0001))
      const i = Math.floor(f)
      return (speed[i] + (speed[i + 1] - speed[i]) * (f - i)) / 3.6
    }
    const n = Math.max(1, Math.ceil(Math.abs(to - from) / dt))
    const step = (to - from) / n
    let sum = 0
    for (let i = 0; i < n; i++) sum += ((at(from + i * step) + at(from + (i + 1) * step)) / 2) * step
    return sum
  }
}

/**
 * Changes the metres `s` that a car at `u` is moved by, as little as it can, so that it never rolls back:
 * it waits where it would. What is hardly `free` to move stays where it is.
 */
let [at, sure, begin] = [new Float64Array(0), new Float64Array(0), new Int32Array(0)]
function forward(u: Float64Array, s: Float64Array, free: Float64Array) {
  // Runs of moments at which it stands in one place: where that is, how sure, and where the run begins.
  const { length } = u
  if (at.length < length) [at, sure, begin] = [new Float64Array(length), new Float64Array(length), new Int32Array(length)]
  let runs = 0
  for (let i = 0; i < length; i++) {
    let where = u[i] + s[i]
    let weight = 1 / (free[i] + 1e-4)
    let from = i
    while (runs && at[runs - 1] > where) {
      const more = sure[--runs]
      where = (where * weight + at[runs] * more) / (weight + more)
      weight += more
      from = begin[runs]
    }
    at[runs] = where
    sure[runs] = weight
    begin[runs++] = from
  }
  for (let i = length - 1; i >= 0; i--) {
    if (i < begin[runs - 1]) runs--
    s[i] = at[runs - 1] - u[i]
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
  const pits = pitStopsOf(replay)
  if (!pits.lane || !pits.boxes.length) return null
  return new PitMotion(new PitLayout(course, replay, pits, pits.lane, circuit))
}
