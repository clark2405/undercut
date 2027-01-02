import * as THREE from 'three'
import { circuitSlug } from '../engine/circuit'
import type { Pose } from '../engine/course'
import type { Driver } from '../engine/types'
import { ownOf } from './circuits/own'
import { pitTar } from './env-places'
import { type Livery, liveryFor } from './liveries'
import { Builder } from './mesh'
import { Kit, type Vec3, worn } from './pit-kit'
import { doorsIn, type PitLayout, type Plot } from './pit-layout'

/** Height of a garage doorway, and of the ground floor above it. */
const DOOR = 3.55
export const FLOOR = 4.7
/** How deep the garages go. */
const DEEP = 7.5
const STOREY = 3.6

const CONCRETE = '#77797a'
const LINE = '#d9dbd8'
const YELLOW = '#d8b21f'
const FRAME = '#1b1d20'

export interface TeamLook {
  /** The team's colour, and what its crew wears. */
  color: string
  suit: string
  helmet: string
}

const flat = (paint: Livery['base'] | undefined, or: string): string => (!paint ? or : typeof paint === 'string' ? paint : paint.a)
const light = (hex: string) => {
  const c = new THREE.Color(hex)
  return c.r * 0.3 + c.g * 0.6 + c.b * 0.1
}

/** Team colours come from the timing feed. Suits follow the car, as crews dress to match. */
export function teamLook(raceId: string, driver: Driver): TeamLook {
  const livery = liveryFor(raceId, driver)
  const base = flat(livery.base, driver.color)
  // Bare carbon cars have crews in near black with the team's colour on top.
  const suit = light(base) < 0.02 ? '#1d1f24' : base
  return { color: driver.color, suit, helmet: light(suit) < 0.03 || light(driver.color) > 0.02 ? driver.color : suit }
}

/** A frame at a spot in the pits: x along the lane, y up and z towards the garages. */
/** How far to the side a post at `u` can stand without being on the race track. Tries what is asked for first. */
export function postAt(layout: PitLayout, u: number, out: number): number {
  const { course } = layout
  const free = (o: number) => {
    const p = layout.at(u, o)
    const { away, progress } = course.survey(p.x, p.z)
    const { left, right } = course.edges(progress)
    return away > Math.max(left, right) + 1
  }
  for (const more of [0, 1.5, 3, 5, 8, 12]) {
    for (const side of [1, -1]) {
      const o = side * (out + Math.sign(out) * more)
      if (free(o)) return o
    }
  }
  return out
}

/** Where the post with the exit lights stands. */
export const exitPost = (layout: PitLayout) => postAt(layout, layout.exit, layout.exit > layout.to + 9 ? 4.4 : layout.front - 0.4)

/** The part between two lines across the lane that is not on the race track itself. */
export function offRoad(layout: PitLayout, u: number, near: number, far: number): [number, number] {
  const { course } = layout
  const n = 24
  const free = Array.from({ length: n + 1 }, (_, i) => {
    const p = layout.at(u, near + ((far - near) * i) / n)
    const s = course.survey(p.x, p.z)
    const c = course.at(s.progress)
    const { left, right } = course.edges(s.progress)
    return s.away > ((p.x - c.x) * -c.dz + (p.z - c.z) * c.dx < 0 ? left : right)
  })
  let [from, to] = [0, -1]
  for (let i = 0, start = 0; i <= n; i++) {
    if (!free[i]) start = i + 1
    else if (i - start > to - from) [from, to] = [start, i]
  }
  return to < from ? [near, near] : [near + ((far - near) * from) / n, near + ((far - near) * to) / n]
}

export function frameAt(layout: PitLayout, u: number, out: number, up = 0): THREE.Matrix4 {
  const p = layout.at(u, out)
  // Turned round when the garages are on the left, so that nothing comes out mirrored.
  const [x, z] = [new THREE.Vector3(p.dx, 0, p.dz).multiplyScalar(layout.side), new THREE.Vector3(-p.dz, 0, p.dx).multiplyScalar(layout.side)]
  return new THREE.Matrix4().makeBasis(x, new THREE.Vector3(0, 1, 0), z).setPosition(p.x, p.y + up, p.z)
}

/**
 * Pulls a cross-section along the lane. Each strip runs between two points given as [out, up]
 * and faces away from the garages when it runs downwards, or up when it runs towards the wall.
 */
function sweep(kit: Kit, layout: PitLayout, from: number, to: number, strips: [a: [number, number], b: [number, number], color: string | THREE.Color][], step = 6) {
  const n = Math.max(1, Math.ceil((to - from) / step))
  const flip = layout.side < 0
  kit.in(new THREE.Matrix4())
  for (let i = 0; i < n; i++) {
    const [u, w] = [from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n]
    for (const [a, b, color] of strips) {
      const point = (at: number, [out, up]: [number, number]): Vec3 => {
        const p = layout.at(at, out)
        return [p.x, p.y + up, p.z]
      }
      const four: [Vec3, Vec3, Vec3, Vec3] = [point(u, a), point(w, a), point(w, b), point(u, b)]
      kit.patch(flip ? (four.reverse() as typeof four) : four, color)
    }
  }
}

/** Ground laid flat: seen from above, from `near` to `far` metres out. */
const slab = (kit: Kit, layout: PitLayout, from: number, to: number, near: number, far: number, up: number, color: string, step = 6) =>
  sweep(kit, layout, from, to, [[[far, up], [near, up], color]], step)

const mirror = (color: string, by: number) => `#${new THREE.Color(color).multiplyScalar(by).getHexString()}`

/** What a circuit gets to build its own floors over the garages with. */
export interface PitTools {
  layout: PitLayout
  shell: Kit
  glass: Kit
  rail: Kit
  sweep: typeof sweep
  /** Rows of people, drawn like those in the stands. */
  guests: Builder
  /** The colour of a team. */
  color: (team: string) => string
  /** The numbers on its cars. */
  cars: (team: string) => string[]
}

/** The parts of the pits that never move. */
export class PitBuilding {
  readonly object = new THREE.Group()
  /** Small things that are only worth drawing from nearby. */
  readonly detail = new THREE.Group()
  /** People on the floors over the garages. The world draws them together with its own. */
  readonly guests = new Builder()
  /** Where the seated engineers and the waiting mechanics are, as frames facing +Z. */
  readonly seats: { frame: THREE.Matrix4; team: string }[] = []
  readonly standing: { frame: THREE.Matrix4; team: string }[] = []
  /** The garage of each, and where in it he stands. */
  private readonly places: { frame: THREE.Matrix4; half: number; x: number; z: number; turn: number }[] = []

  constructor(private readonly layout: PitLayout, private readonly looks: Map<string, TeamLook>, drivers: Driver[], private readonly night: boolean) {
    this.ground()
    const shell = new Kit()
    const inner = new Kit()
    const glass = new Kit()
    const rail = new Kit()
    const lamps = new Kit()
    const small = new Kit()
    const screens = new Kit()
    for (const plot of layout.plots) this.garage(plot, { shell, inner, lamps, small, screens })
    this.floors(shell, glass, rail)
    if (layout.reversed) this.guardrail(shell)
    else this.pitWall(shell, small, screens, glass)
    this.gate(shell, small)

    this.mesh(shell, worn({ rough: 0.62, wear: 0.12, grit: 0.05 }), true)
    // The lamps are real, but their light is painted in. By day it has to stand up to the sun.
    this.mesh(inner, worn({ rough: 0.5, wear: 0.06, grit: 0.02, glow: night ? 0.55 : 0.95 }), false)
    this.mesh(glass, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, metalness: 0.45, ...(night && { emissive: '#4a3a24', emissiveIntensity: 0.5 }) }), false)
    this.mesh(rail, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }), false)
    this.mesh(lamps, new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color().setScalar(night ? 1.6 : 2.6) }), false)
    this.mesh(small, worn({ rough: 0.55, wear: 0.1, grit: 0.05, glow: 0.08 }), false, this.detail)
    this.mesh(screens, new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color().setScalar(night ? 0.8 : 1.3) }), false, this.detail)
    this.numbers(drivers)
    this.object.add(this.detail)
  }

  private mesh(kit: Kit, material: THREE.Material, casts: boolean, into: THREE.Group = this.object) {
    if (kit.empty) return
    const mesh = new THREE.Mesh(kit.build(), material)
    mesh.castShadow = casts
    mesh.receiveShadow = !(material instanceof THREE.MeshBasicMaterial)
    into.add(mesh)
  }

  /** Tarmac from the wall to the garages, with the lines and boxes painted on it. */
  private ground() {
    const { layout } = this
    const { wall, front, fast, fastEdge, from, to, box, entry, exit } = layout
    const kit = new Kit()
    const [a, b] = [from - 9, to + 9]
    // These surfaces reflect more than the road, so the same tarmac needs a darker colour here.
    const light = pitTar(circuitSlug(layout.replay.meta.circuit))
    const [tar, fastTar] = [0.24, 0.2].map((k) => `#${new THREE.Color(light).multiplyScalar(k).getHexString()}`)
    slab(kit, layout, a, b, fastEdge, front + 0.5, 0, tar)
    slab(kit, layout, a, b, wall - 0.3, fastEdge, 0, fastTar)
    // Rubber down the middle of the fast lane, and along the edges a skirt into the ground.
    sweep(kit, layout, a, b, [[[wall - 0.3, 0], [wall - 0.3, -1.6], CONCRETE]])
    // The lane narrows to one car's width towards the entry and exit.
    for (const [u0, u1] of [[a, a - 45], [b, b + 45]]) {
      const n = 12
      for (let i = 0; i < n; i++) {
        const [f, g] = [i / n, (i + 1) / n]
        const ease = (x: number) => x * x * (3 - 2 * x)
        const line = (x: number, near: number, far: number) => near + (far - near) * ease(x)
        const p = (x: number, out: number): Vec3 => {
          const q = layout.at(u0 + (u1 - u0) * x, out)
          return [q.x, q.y - x * 0.02, q.z]
        }
        const [[f0, f1], [g0, g1]] = [f, g].map((x) => offRoad(layout, u0 + (u1 - u0) * x, line(x, wall - 0.3, -3.6), line(x, front, 3.6)))
        if (f1 - f0 + g1 - g0 < 0.2) continue
        const four: [Vec3, Vec3, Vec3, Vec3] = [p(f, f0), p(g, g0), p(g, g1), p(f, f1)]
        const up = (u1 > u0) === (layout.side < 0)
        kit.patch(up ? four : (four.reverse() as typeof four), tar)
      }
    }
    // From there on it is part of the road (see pitRoad), as one surface that follows the ground.
    this.mesh(kit, worn({ rough: 0.92, wear: 0.3, grit: 0.34 }), false)

    const paint = new Kit()
    const up = 0.012
    const line = (u0: number, u1: number, out: number, wide: number, color: string) => slab(paint, layout, u0, u1, out - wide / 2, out + wide / 2, up, color)
    // The solid line between the fast lane and the lane where cars are worked on.
    line(a, b, fastEdge, 0.15, layout.reversed ? YELLOW : LINE)
    line(a, b, wall + 1.7, 0.12, LINE)
    line(a, b, front - 0.7, 0.1, LINE)
    // Where the speed limit starts and ends.
    for (const gate of [entry, exit]) {
      // On this side of the road, where the lane still has its full width.
      let u = gate
      const clear = () => { const [n, f] = offRoad(layout, u, -3.2, 3.2); return f - n > 6.3 }
      for (let k = 0; k < 40 && !(u > a && u < b) && !clear(); k++) u += u < a ? 2 : -2
      const inRow = u > a && u < b
      const [n, f] = inRow ? [wall + 1.7, front - 0.7] : [-3.2, 3.2]
      slab(paint, layout, u - 0.25, u + 0.25, n, f, up, LINE)
    }
    for (const plot of layout.plots) {
      if (!plot.team) continue
      const { color } = this.looks.get(plot.team)!
      const wide = Math.min(plot.width - 0.4, 24)
      for (const s of [-1, 1]) {
        // The team's own stretch of the lane.
        slab(paint, layout, plot.at + (s * wide) / 2 - 0.06, plot.at + (s * wide) / 2 + 0.06, fastEdge + 0.1, front - 0.75, up, LINE)
        // A frame round the car, with marks where the front and rear wheels go.
        slab(paint, layout, plot.at - 3.1, plot.at + 3.3, box + s * 1.35 - 0.06, box + s * 1.35 + 0.06, up, color)
        for (const axle of [-1.75, 1.75]) {
          slab(paint, layout, plot.at + axle - 0.5, plot.at + axle + 0.5, box + s * 1.75 - 0.32, box + s * 1.75 - 0.24, up, LINE)
          slab(paint, layout, plot.at + axle - 0.05, plot.at + axle + 0.05, box + s * 1.75 - 0.24, box + s * 1.75 + 0.4, up, LINE)
        }
      }
      slab(paint, layout, plot.at + 3.24, plot.at + 3.36, box - 1.35, box + 1.35, up, color)
    }
    const painted = new Kit()
    // Rubber left by cars spinning their wheels as they leave.
    for (const plot of layout.plots) {
      if (!plot.team) continue
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
        slab(painted, layout, plot.at - 2 + i * 1.3, plot.at - 2 + (i + 1) * 1.3, box + s * 0.8 - 0.19, box + s * 0.8 + 0.19, 0.008, ['#222326', '#25262a', '#2a2b2f', '#303236', '#36383c'][i])
      }
    }
    for (const s of [-1, 1]) slab(painted, layout, a, b, fast + s * 0.8 - 0.25, fast + s * 0.8 + 0.25, 0.008, '#2c2e32')
    const thin = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }
    const lines = worn({ rough: 0.75, wear: 0.35, grit: 0.35 })
    lines.setValues(thin)
    const rubber = worn({ rough: 0.8, wear: 0.4, grit: 0.3 })
    rubber.setValues({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
    this.mesh(painted, rubber, false)
    this.mesh(paint, lines, false)
  }

  /** One team's stretch of garage: open doorways, and a lit room behind them. */
  private garage(plot: Plot, { shell, inner, lamps, small, screens }: Record<'shell' | 'inner' | 'lamps' | 'small' | 'screens', Kit>) {
    const { layout } = this
    const look = plot.team ? this.looks.get(plot.team)! : null
    const frame = frameAt(layout, plot.at, layout.front)
    for (const kit of [shell, inner, lamps, small, screens]) kit.in(frame)
    const wide = plot.width
    const half = wide / 2
    const doors = doorsIn(wide)
    const bay = wide / doors
    const pale = '#c9cccd'

    // Piers between the doorways, and the wall above them with a band in the team's colour.
    for (let i = 0; i <= doors; i++) {
      const w = i === 0 || i === doors ? 0.35 : 0.42
      const x = -half + i * bay + (i === 0 ? w / 2 : i === doors ? -w / 2 : 0)
      shell.box([x, DOOR / 2, 0.2], [w, DOOR, 0.4], look ? FRAME : pale)
      if (look) shell.box([x, DOOR / 2, -0.02], [w * 0.55, DOOR - 0.1, 0.06], look.color)
    }
    shell.box([0, (DOOR + FLOOR) / 2, 0.2], [wide, FLOOR - DOOR, 0.4], look ? '#22252a' : pale)
    if (look) shell.box([0, DOOR + 0.6, -0.04], [wide - 0.5, 0.72, 0.1], look.color)
    if (!look) {
      // Shutters down on the spare garages.
      for (let i = 0; i < doors; i++) {
        const x = -half + (i + 0.5) * bay
        for (let k = 0; k < 9; k++) shell.box([x, 0.2 + k * 0.39, 0.12 + (k % 2) * 0.02], [bay - 0.42, 0.37, 0.05], k % 2 ? '#9aa0a4' : '#a5abae')
      }
      return
    }

    const white = '#d5d8da'
    const dark = '#24272c'
    // The room: a pale shiny floor, panels round the walls, and light strips overhead.
    inner.patch([[-half, 0.03, DEEP], [half, 0.03, DEEP], [half, 0.03, 0], [-half, 0.03, 0]], '#8d9195')
    inner.patch([[-half, DOOR + 0.1, 0.3], [half, DOOR + 0.1, 0.3], [half, DOOR + 0.1, DEEP], [-half, DOOR + 0.1, DEEP]], '#5a5e63')
    const panels = Math.round(wide / 1.6)
    for (let i = 0; i < panels; i++) {
      const [x, w] = [-half + ((i + 0.5) * wide) / panels, wide / panels]
      inner.box([x, 1.8, DEEP], [w - 0.03, 3.6, 0.06], i % 4 === 1 ? look.color : white)
      inner.box([x, 0.55, DEEP - 0.05], [w - 0.03, 1.1, 0.06], i % 4 === 1 ? mirror(look.color, 0.7) : dark)
    }
    for (const s of [-1, 1]) {
      inner.box([s * (half - 0.06), 2.35, DEEP / 2 + 0.2], [0.08, 2.5, DEEP - 0.4], white)
      inner.box([s * (half - 0.07), 0.55, DEEP / 2 + 0.2], [0.1, 1.1, DEEP - 0.4], look.color)
    }
    for (let i = 0; i < doors; i++) {
      const x = -half + (i + 0.5) * bay
      for (const z of [1.4, 5.6]) lamps.box([x, DOOR, z], [bay * 0.72, 0.05, 0.12], '#f3f7ff')
      for (const s of [-1, 1]) lamps.box([x + s * bay * 0.36, DOOR, 3.5], [0.12, 0.05, 4.2], '#f3f7ff')
      // Floor lines show each car's place when it is in the garage.
      for (const s of [-1, 1]) inner.box([x + s * 1.25, 0.035, 3.6], [0.06, 0.012, 5.6], look.color)
    }

    // Cabinets along the back, screens over them, and racks of tyres in their blankets.
    const cabinets = Math.floor((wide - 2) / 1.25)
    for (let i = 0; i < cabinets; i++) {
      const x = -((cabinets - 1) * 1.25) / 2 + i * 1.25
      small.box([x, 0.5, DEEP - 0.42], [1.15, 0.96, 0.62], i % 3 ? '#2b2e33' : look.color)
      small.box([x, 1, DEEP - 0.42], [1.2, 0.05, 0.68], '#b3b7ba')
      for (let k = 0; k < 4; k++) small.box([x, 0.2 + k * 0.21, DEEP - 0.745], [1, 0.02, 0.02], '#8e9397')
      if (i % 2 === 0) {
        small.box([x, 1.95, DEEP - 0.16], [1.02, 0.62, 0.06], '#101215')
        screens.box([x, 1.95, DEEP - 0.2], [0.94, 0.54, 0.01], ['#27425c', '#1f4a3c', '#3a3f55'][(i / 2) % 3])
        for (let k = 0; k < 4; k++) screens.box([x - 0.1, 1.76 + k * 0.12, DEEP - 0.21], [0.55 - k * 0.09, 0.025, 0.01], ['#cfe6ff', '#ffd65a', '#7fe3a0', '#ff8f8f'][k])
      }
    }
    for (const s of [-1, 1]) {
      const x = s * (half - 0.75)
      for (let row = 0; row < 3; row++) {
        const z = 1.5 + row * 0.95
        for (let k = 0; k < 4; k++) {
          small.drum([x, 0.28 + k * 0.42, z], 0.385, 0.38, k % 2 ? '#17181b' : '#1f2125', 12)
          small.drum([x, 0.28 + k * 0.42, z], 0.39, 0.07, look.color, 12)
        }
      }
    }

    // The gantry that carries air to the wheel guns: two arms out over the box, one over each axle.
    const reach = layout.front - layout.box
    for (const axle of [-1.8, 1.8]) {
      shell.box([axle, 3.2, -reach / 2 - 0.4], [0.14, 0.2, reach + 0.9], FRAME)
      shell.box([axle, 3.32, -reach / 2 - 0.4], [0.16, 0.04, reach + 0.9], look.color)
      for (const side of [-1, 1]) {
        small.bar([axle, 3.1, -reach + side * 1.25], [axle, 2.7, -reach + side * 1.25], 0.018, '#111', 5)
        small.drum([axle, 3.05, -reach + side * 1.25], 0.13, 0.16, '#c23b2e', 10)
      }
    }
    shell.box([0, 3.2, -reach - 0.2], [3.7, 0.14, 0.12], FRAME)
    // The arm with the light the driver watches.
    const ahead = layout.side * 4.6
    shell.box([ahead, 3.2, -reach / 2], [0.1, 0.12, reach], FRAME)
    shell.bar([ahead, 3.2, -reach], [ahead, 2.45, -reach], 0.03, FRAME)
    shell.box([ahead, 2.25, -reach], [0.16, 0.42, 0.5], '#0e0f11')

    // A stack of warm tyres and a trolley of tools just outside the doors.
    for (const [x, z] of [[-half + 1.1, -0.55], [half - 1.1, -0.55]]) {
      for (let k = 0; k < 3; k++) {
        shell.drum([x, 0.24 + k * 0.42, z], 0.385, 0.39, '#1b1d20', 14)
        shell.drum([x, 0.24 + k * 0.42, z], 0.39, 0.06, look.color, 14)
      }
    }
    small.box([half * 0.45, 0.45, 0.9], [0.9, 0.8, 0.5], look.color)
    small.box([half * 0.45, 0.88, 0.9], [0.95, 0.05, 0.55], '#33373c')

    // People waiting: by the doors, and at the cabinets.
    const spots: [number, number, number][] = [
      [-half + 2.3, 0.7, 0.2], [-1.5, 1.8, -0.3], [half - 2.6, 0.6, -0.25], [half - 4.2, DEEP - 1.4, 2.9], [-half + 4.1, DEEP - 1.3, 3.3],
    ]
    for (const [x, z, turn] of spots) {
      const local = new THREE.Matrix4().makeRotationY(Math.PI + turn).setPosition(x, 0.03, z)
      this.standing.push({ team: plot.team!, frame: frame.clone().multiply(local) })
      this.places.push({ frame, half, x, z, turn })
    }
  }

  /** Moves those who wait in a garage out of the way of cars that are pushed into it in this race. */
  makeWay(ways: (team: string) => Pose[]) {
    const at = new THREE.Vector3()
    this.places.forEach(({ frame, half, x, z, turn }, i) => {
      const { team } = this.standing[i]
      const cars = ways(team)
      if (!cars.length) return
      const others = this.places.filter((p, k) => k !== i && p.frame === frame)
      const clear = (to: number) => {
        if (Math.abs(to) > half - 1.7 || others.some((p) => Math.hypot(p.x - to, p.z - z) < 0.8)) return false
        at.set(to, 0, z).applyMatrix4(frame)
        return cars.every((c) => Math.abs((at.x - c.x) * c.dx + (at.z - c.z) * c.dz) > 3.2 || Math.abs((at.x - c.x) * c.dz - (at.z - c.z) * c.dx) > 1.4)
      }
      const to = Array.from({ length: 61 }, (_, k) => x + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.3).find(clear)
      if (to === undefined || to === x) return
      this.places[i].x = to
      this.standing[i].frame = frame.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI + turn).setPosition(to, 0.03, z))
    })
  }

  /** The floors above the garages: glazed lounges behind a terrace, under a deep roof. */
  private floors(shell: Kit, glass: Kit, rail: Kit) {
    const { layout } = this
    const own = ownOf(circuitSlug(layout.replay.meta.circuit))
    if (own?.pits) return own.pits({ layout, shell, glass, rail, sweep, guests: this.guests, color: (team) => this.looks.get(team)!.color, cars: (team) => layout.replay.meta.drivers.filter((d) => d.team === team).map((d) => String(d.number)) })
    const { front, from, to, tall } = layout
    const back = layout.back
    const levels = Math.max(1, Math.floor((tall - FLOOR) / STOREY))
    const step = 9
    const top = FLOOR + levels * STOREY
    const white = '#cfd1d0'
    const grey = '#8f9497'
    for (let level = 0; level < levels; level++) {
      const y = FLOOR + level * STOREY
      const set = front + 1.9
      sweep(shell, layout, from, to, [
        // The floor slab sticks out over the doors and keeps the sun off them.
        [[front - 1.5, y - 0.02], [front, y - 0.02], grey],
        [[front - 1.5, y + 0.34], [front - 1.5, y - 0.02], white],
        [[set, y + 0.34], [front - 1.5, y + 0.34], '#a7aaab'],
      ], step)
      sweep(glass, layout, from, to, [[[set, y + STOREY], [set, y + 0.34], '#2b363f']], step)
      // A rail round the terrace.
      sweep(rail, layout, from, to, [[[front - 1.44, y + 1.3], [front - 1.44, y + 0.36], '#b9c6cc']], step)
      sweep(shell, layout, from, to, [[[front - 1.5, y + 1.36], [front - 1.5, y + 1.3], '#dfe2e3']], step)
      for (let u = from + 1.5; u < to; u += 3) {
        shell.in(frameAt(layout, u, set, y)).box([0, STOREY / 2 + 0.17, -0.02], [0.08, STOREY - 0.34, 0.1], '#3a3f44')
      }
    }
    sweep(shell, layout, from, to, [
      [[front - 2.3, top], [front + 1.9, top], grey],
      [[front - 2.3, top + 0.45], [front - 2.3, top], white],
      [[back, top + 0.45], [front - 2.3, top + 0.45], '#5f6466'],
      // The back wall, which the paddock sees.
      [[back, -1.5], [back, top + 0.45], '#b9bcbb'],
    ], step)
    for (const u of [from, to]) {
      const first = u === from
      const p = (out: number, up: number): Vec3 => {
        const q = layout.at(u, out)
        return [q.x, q.y + up, q.z]
      }
      const four: [Vec3, Vec3, Vec3, Vec3] = [p(front, -1.5), p(back, -1.5), p(back, top + 0.4), p(front, top + 0.4)]
      const turned = first === (layout.side > 0)
      shell.in(new THREE.Matrix4()).patch(turned ? four : (four.reverse() as typeof four), '#bfc2c1')
    }
    glass.in(new THREE.Matrix4())
    shell.in(new THREE.Matrix4())
    // Windows at the back, so the building is not blank from the paddock.
    for (let level = 0; level < levels; level++) {
      const y = FLOOR + level * STOREY + 1.1
      sweep(glass, layout, from + 1, to - 1, [[[back + 0.03, y], [back + 0.03, y + 1.6], '#1d252c']], step)
    }
    // The roof, which the helicopter sees: sheets of felt with joints, a raised rim, a walkway,
    // solar panels and the air conditioning.
    const roof = top + 0.45
    const middle = (front + back) / 2
    const deep = back - front
    if (circuitSlug(layout.replay.meta.circuit) === 'silverstone') return this.wing(shell, top)
    shell.in(new THREE.Matrix4())
    const sheets = ['#666b6d', '#5a5f61', '#626769', '#6c7173']
    for (let u = from, i = 0; u + 7.5 <= to; u += 7.5, i++) slab(shell, layout, u + 0.08, u + 7.42, front - 1.9, back - 0.4, roof + 0.03, sheets[(i * 7 + (i >> 2)) % 4], step)
    slab(shell, layout, from + 1, to - 1, front - 0.7, front + 0.5, roof + 0.06, '#8d9294', step)
    for (const out of [front - 2.3, back - 0.35]) {
      sweep(shell, layout, from, to, [
        [[out + 0.35, roof + 0.35], [out, roof + 0.35], '#b4b8b8'],
        [[out, roof + 0.35], [out, roof], '#a4a8a8'],
        [[out + 0.35, roof], [out + 0.35, roof + 0.35], '#a4a8a8'],
      ], step)
    }
    for (let u = from + 9, i = 0; u < to - 6; u += 11.5, i++) {
      if (i % 3 === 2 && deep > 8) {
        const kit = shell.in(frameAt(layout, u, middle, roof))
        for (const x of [-3.2, 0, 3.2]) kit.box([x, 0.42, 0.4], [2.9, 0.1, Math.min(4.5, deep - 4)], '#1c2a3f')
      } else {
        shell.in(frameAt(layout, u, middle + (i % 2 ? 1.4 : 0), roof))
          .box([0, 0.7, 0], [4.2, 1.4, 2.4], '#a2a6a7').box([0, 1.44, 0], [3.4, 0.1, 1.7], '#3b4043')
          .box([4.4, 0.45, 0.5], [2, 0.9, 1.5], '#8b9093').box([-4.4, 0.25, 0], [3.4, 0.4, 0.5], '#92979a')
      }
    }
    shell.in(new THREE.Matrix4())
  }

  /** The Silverstone Wing: a thin roof folded in shallow peaks, which reaches over the lane and ends in a point. */
  private wing(shell: Kit, top: number) {
    const { layout } = this
    const { front, back, from, to } = layout
    const [near, far] = [front - 6, back + 3]
    const folds = Math.max(4, Math.round((to - from) / 34))
    const p = (u: number, out: number, up: number): Vec3 => {
      const q = layout.at(u, out)
      return [q.x, q.y + top + up, q.z]
    }
    /** Both faces of a plate, and the light edge along its front. */
    const thick = (v: Vec3): Vec3 => [v[0], v[1] - 0.5, v[2]]
    const plate = (a: Vec3, b: Vec3, c: Vec3, d: Vec3, color: string) => {
      shell.patch([a, b, c, d], color).patch([thick(d), thick(c), thick(b), thick(a)], '#7d8386')
    }
    shell.in(new THREE.Matrix4())
    for (let i = 0; i < folds; i++) {
      const [u0, u1] = [i, i + 1].map((k) => from - 4 + ((to - from + 8) * k) / folds)
      const mid = (u0 + u1) / 2
      // Each fold climbs towards the track to a peak, and drops into a valley before the next one.
      const [low, high] = [0.9, 5.2]
      const [a, peak, b] = [p(u0, near, low), p(mid, near - 1.5, high), p(u1, near, low)]
      const [c, crest, d] = [p(u0, far, low), p(mid, far, 2.2), p(u1, far, low)]
      plate(a, peak, crest, c, '#5b6165')
      plate(peak, b, d, crest, '#6b7175')
      plate(a, thick(a), thick(peak), peak, '#d5d8d8')
      plate(peak, thick(peak), thick(b), b, '#d5d8d8')
      // Glass and wall fill the gap under it.
      plate(p(u0, front + 1.9, 0), p(mid, front + 1.9, 0), p(mid, front + 1.9, 4), p(u0, front + 1.9, 0.6), '#2b363f')
      plate(p(mid, front + 1.9, 0), p(u1, front + 1.9, 0), p(u1, front + 1.9, 0.6), p(mid, front + 1.9, 4), '#2b363f')
    }
    // The prow at the Club end.
    const tip = p(from - 34, near + 4, 7)
    const [root, rear] = [p(from - 4, near, 0.9), p(from - 4, far, 0.9)]
    plate(tip, root, rear, tip, '#5b6165')
    plate(tip, thick(tip), thick(root), root, '#d5d8d8')
  }

  /** The wall between the pits and the track, with each team's stand on it. */
  private pitWall(shell: Kit, small: Kit, screens: Kit, glass: Kit) {
    const { layout } = this
    const { wall, from, to } = layout
    const [a, b] = [from - 9, to + 9]
    for (const kit of [shell, small, screens, glass]) kit.in(new THREE.Matrix4())
    sweep(shell, layout, a, b, [
      [[wall, 0], [wall, 1.05], '#b8bab9'],
      [[wall, 1.05], [wall - 0.3, 1.05], '#d4d6d5'],
      [[wall - 0.3, 1.05], [wall - 0.3, -0.6], '#c4c6c5'],
    ])
    for (const u of [a, b]) shell.in(frameAt(layout, u, wall - 0.15)).box([0, 0.2, 0], [0.1, 1.7, 0.3], '#c4c6c5')
    // A fence along the top that keeps debris off the lane.
    for (let u = a; u < b; u += 3) small.in(frameAt(layout, u, wall - 0.15)).box([0, 1.75, 0], [0.05, 1.5, 0.05], '#6e7478')
    small.in(new THREE.Matrix4())
    for (const y of [1.4, 1.75, 2.1, 2.48]) sweep(small, layout, a, b, [[[wall - 0.13, y + 0.025], [wall - 0.13, y], '#7b8185'], [[wall - 0.17, y], [wall - 0.17, y + 0.025], '#7b8185']], 9)

    for (const plot of layout.plots) {
      if (!plot.team) continue
      const look = this.looks.get(plot.team)!
      const frame = frameAt(layout, plot.at, wall)
      for (const kit of [shell, small, screens]) kit.in(frame)
      const wide = Math.min(6.4, plot.width - 5)
      // A raised floor, a desk with screens towards the track, a roof and the team's colour on its back edge.
      shell.box([0, 0.14, 0.72], [wide, 0.28, 1.3], '#33363b')
      shell.box([0, 1.12, 0.22], [wide, 0.07, 0.5], '#1c1e22')
      shell.box([0, 0.7, 0.05], [wide, 0.86, 0.06], look.color)
      for (const s of [-1, 1]) {
        shell.box([(s * wide) / 2, 1.5, 0.12], [0.1, 2.5, 0.12], FRAME)
        shell.box([(s * wide) / 2, 1.5, 1.28], [0.08, 2.5, 0.08], FRAME)
        shell.box([(s * wide) / 2, 1.1, 0.7], [0.05, 1.3, 1.1], look.color)
      }
      shell.box([0, 2.78, 0.68], [wide + 0.3, 0.1, 1.55], '#2a2d32')
      // From above: pale panels with seams between them, one in the team's colour, a cooler and a dish.
      for (let i = 0; i < 4; i++) shell.box([((i - 1.5) * (wide + 0.1)) / 4, 2.845, 0.68], [(wide + 0.1) / 4 - 0.1, 0.03, 1.36], i === 1 ? look.color : '#c3c8ca')
      shell.box([wide * 0.36, 2.98, 0.8], [0.9, 0.26, 0.7], '#8d9397')
      small.drum([-wide * 0.38, 3, 0.75], 0.26, 0.3, '#eceeee', 10)
      shell.box([0, 2.74, 1.47], [wide + 0.3, 0.3, 0.05], look.color)
      shell.box([0, 2.74, -0.1], [wide + 0.3, 0.3, 0.05], look.color)
      const seats = Math.max(3, Math.floor(wide / 1.05))
      for (let i = 0; i < seats; i++) {
        const x = -((seats - 1) * 1.05) / 2 + i * 1.05
        small.box([x, 1.42, 0.16], [0.52, 0.34, 0.04], '#0f1113')
        small.box([x, 1.8, 0.16], [0.52, 0.34, 0.04], '#0f1113')
        screens.box([x, 1.42, 0.185], [0.47, 0.29, 0.006], i % 2 ? '#234a66' : '#2a3c4f')
        screens.box([x, 1.8, 0.185], [0.47, 0.29, 0.006], i % 2 ? '#3d4a38' : '#28415c')
        for (let k = 0; k < 3; k++) screens.box([x - 0.06, 1.34 + k * 0.08, 0.19], [0.28 - k * 0.05, 0.02, 0.004], ['#d8ecff', '#ffdf6e', '#8be6a8'][k])
        small.drum([x, 0.55, 0.92], 0.035, 0.5, '#7d8286', 8)
        small.drum([x, 0.82, 0.92], 0.19, 0.06, '#15171a', 12)
        const seat = new THREE.Matrix4().makeRotationY(Math.PI).setPosition(x, 0.28, 0.92)
        this.seats.push({ team: plot.team, frame: frame.clone().multiply(seat) })
      }
    }
    for (const kit of [shell, small, screens]) kit.in(new THREE.Matrix4())
  }

  /** Monaco has no pit wall: only a guard rail, since the teams sit above the garages. */
  private guardrail(shell: Kit) {
    const { layout } = this
    const { wall, from, to } = layout
    const [a, b] = [from - 9, to + 9]
    shell.in(new THREE.Matrix4())
    for (const [low, high] of [[0.15, 0.45], [0.5, 0.8], [0.85, 1.15]]) {
      sweep(shell, layout, a, b, [[[wall, low], [wall, high], '#c2c6c8'], [[wall - 0.08, high], [wall - 0.08, low], '#c2c6c8'], [[wall, high], [wall - 0.08, high], '#d8dbdc']])
    }
    for (let u = a; u < b; u += 2) shell.in(frameAt(layout, u, wall - 0.12)).box([0, 0.6, 0], [0.12, 1.3, 0.1], '#8a8f92')
    shell.in(new THREE.Matrix4())
  }

  /** Speed-limit boards at the way in, and the post that carries the exit lights. */
  private gate(shell: Kit, small: Kit) {
    const { layout } = this
    const { exit, entry, limit } = layout
    shell.in(frameAt(layout, exit, 0))
    const z = exitPost(layout)
    shell.box([0, 1.5, z], [0.12, 3, 0.12], FRAME).box([0, 2.75, z], [0.22, 0.95, 0.5], '#0d0e10')
    if (limit) {
      for (const side of [-1, 1]) {
        const at = frameAt(layout, entry, postAt(layout, entry, side * 4.4))
        small.in(at).box([0, 1, 0], [0.07, 2, 0.07], '#7b8084')
      }
    }
    shell.in(new THREE.Matrix4())
    small.in(new THREE.Matrix4())
  }

  /** Each driver's number over the team's doors, and the speed limit on its boards. */
  private numbers(drivers: Driver[]) {
    if (typeof document === 'undefined') return
    const { layout } = this
    const signs: { text: string; frame: THREE.Matrix4; wide: number; tall: number; round: boolean; ink: string; back?: boolean }[] = []
    for (const plot of layout.plots) {
      if (!plot.team) continue
      const mates = drivers.filter((d) => d.team === plot.team)
      const { color } = this.looks.get(plot.team)!
      const frame = frameAt(layout, plot.at, layout.front)
      mates.slice(0, 3).forEach((d, i) => {
        const x = (i - (Math.min(mates.length, 3) - 1) / 2) * Math.min(8, plot.width / 2.6) * -1
        const face = new THREE.Matrix4().makeRotationY(Math.PI).setPosition(x, DOOR + 0.6, -0.1)
        signs.push({ text: `${d.number}  ${d.code}`, frame: frame.clone().multiply(face), wide: 2.4, tall: 0.6, round: false, ink: light(color) > 0.35 ? '#111417' : '#ffffff' })
      })
    }
    if (layout.limit) {
      for (const side of [-1, 1]) {
        // Boards face the cars coming in.
        const face = new THREE.Matrix4().makeRotationY((-Math.PI / 2) * layout.side).setPosition(-0.06 * layout.side, 2.05, 0)
        const frame = frameAt(layout, layout.entry, postAt(layout, layout.entry, side * 4.4)).multiply(face)
        const board = { wide: 0.95, tall: 0.95, round: true, ink: '#111' }
        // The back is plain metal.
        signs.push({ ...board, text: String(layout.limit), frame }, { ...board, text: '', frame: frame.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI)), back: true })
      }
    }
    const [across, cell] = [8, 128]
    const rows = Math.ceil(signs.length / across)
    const canvas = document.createElement('canvas')
    ;[canvas.width, canvas.height] = [across * cell * 2, rows * cell]
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const position: number[] = []
    const uv: number[] = []
    const v = new THREE.Vector3()
    signs.forEach((s, i) => {
      const [cx, cy] = [(i % across) * cell * 2, Math.floor(i / across) * cell]
      let [u0, u1] = [cx, cx + cell * 2]
      if (s.round) {
        ;[u0, u1] = [cx + cell / 2, cx + cell * 1.5]
        for (const [r, fill] of [[0.49, '#c81d25'], [0.37, '#fff']] as const) {
          ctx.fillStyle = s.back ? '#8d9296' : fill
          ctx.beginPath()
          ctx.arc(cx + cell, cy + cell / 2, r * cell, 0, 7)
          ctx.fill()
        }
      }
      ctx.fillStyle = s.ink
      ctx.font = `700 ${s.round ? 58 : 84}px B612, sans-serif`
      ctx.fillText(s.text, cx + cell, cy + cell * 0.53, cell * 1.9)
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]
      for (const [x, y] of corners) {
        v.set((x * s.wide) / 2, (y * s.tall) / 2, 0).applyMatrix4(s.frame)
        position.push(v.x, v.y, v.z)
        uv.push((x < 0 ? u0 : u1) / canvas.width, 1 - (y > 0 ? cy : cy + cell) / canvas.height)
      }
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.computeVertexNormals()
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
    const material = new THREE.MeshStandardMaterial({
      map, transparent: true, alphaTest: 0.3, roughness: 0.6,
      ...(this.night && { emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.5 }),
    })
    this.detail.add(new THREE.Mesh(g, material))
  }
}
