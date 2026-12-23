import * as THREE from 'three'
import { type Circuit, circuitSlug } from '../engine/circuit'
import type { Course } from '../engine/course'
import { inside, outline } from './mesh'
import type { PitLayout } from './pit-layout'

export type Kind = 'motorhome' | 'cabin' | 'villa' | 'lorries' | 'cargo' | 'hospitality' | 'tyres' | 'broadcast' | 'planters' | 'cart' | 'flags'

/** One thing in the paddock. It stands behind its front line: x runs along that, +z out of the door. */
export interface Item {
  kind: Kind
  team: string | null
  frame: THREE.Matrix4
  wide: number
  deep: number
  tall: number
  /** Metres from its floor down to the lowest ground under it. */
  sunk: number
  /** Villas are the front of a building on the map: how far back its wall is. */
  wall: number
  /** Metres along its line, and out from it to the front. */
  u: number
  out: number
  /** Height of the paving a metre in front of it, from its floor, and how much it climbs with each metre from there. */
  step: number
  climb: number
}

export interface Shot {
  /** Where the camera stands and looks in the middle of its move, and how far it slides to each side. */
  eye: THREE.Vector3
  target: THREE.Vector3
  drift: THREE.Vector3
}

/** A square of paving: corners in order round it, and which of its sides are an edge. */
export interface Slab {
  corners: [number, number, number][]
  /** Depth of the wall under each side, or 0 where the next slab carries on. */
  walls: number[]
}

/** A line things are set out along. `u` runs along it, and `out` away from it to the right or left. */
interface Line {
  at(u: number, out: number): { x: number; z: number; dx: number; dz: number }
  side: 1 | -1
  from: number
  to: number
  /** Where the paving starts, and how far out it may go. */
  near: number
  far: number
  /** Distances from the line at which the fronts of the teams' buildings may stand, best first. */
  fronts: number[]
  /** Where each team would like to be. */
  spots: { team: string; u: number }[]
  /** Height of the edge the paving starts from. Null follows the land. */
  edge: ((u: number) => number) | null
}

/** European rounds, where the teams bring their own buildings on lorries. */
const EUROPE = ['imola', 'monte-carlo', 'catalunya', 'madring', 'spielberg', 'silverstone', 'spa-francorchamps', 'hungaroring', 'zandvoort', 'monza']

/**
 * Paddocks that are not behind the garages, as lines in metres with z south. The side that
 * teams stand on is the right of the way the line runs, or the left with -1.
 */
const ELSEWHERE: Record<string, { line: [number, number, number, number]; side: 1 | -1; front: number }[]> = {
  // Along the quay on the west of the harbour, past the last corner, facing the boats.
  'monte-carlo': [{ line: [-555, 928, -365, 879], side: 1, front: 14 }],
  // On the pitch inside the stadium, two rows face to face.
  miami: [{ line: [84, 147, 175, 202], side: 1, front: 11 }, { line: [84, 147, 175, 202], side: -1, front: 11 }],
}

/**
 * Montreal has a few metres between the garages and the rowing basin, so the teams' cabins stand on
 * a deck over the water there.
 */
const AFLOAT = 'montreal'

/** The edge of the pitch at Miami. The map has the stadium as one block, so the stands round the paddock are ours. */
const PITCH: Record<string, [x: number, z: number][]> = { miami: [[105, 113], [221, 183], [180, 251], [64, 181]] }

const ROAD = 1
const HOUSE = 2
const WALL = 4
const TAKEN = 8
const PAD = 16
/** Within a step of water or gravel. */
const EDGE = 32
/** Ground that can be walked to from the garages without crossing the track. */
const REACH = 64
/** The ground in front of a team's door. */
const DOOR = 128

/** Metres between the points the paving is drawn on. */
const TILE = 3
/** The steepest the paving falls away from the garages, and the tallest wall that may carry it. */
const FALL = 0.07
const TALLEST = 9.5
/** The length of lorries with their tractors, and of trailers alone. */
const LONG = 17
const TRAILER = 13.9

/** What stands on each square metre near the pits. */
class Site {
  private readonly cells: Uint8Array
  private readonly w: number
  private readonly h: number
  private readonly x0: number
  private readonly z0: number

  constructor(area: THREE.Box2) {
    this.x0 = Math.floor(area.min.x)
    this.z0 = Math.floor(area.min.y)
    this.w = Math.ceil(area.max.x) - this.x0
    this.h = Math.ceil(area.max.y) - this.z0
    this.cells = new Uint8Array(this.w * this.h)
  }

  get(x: number, z: number): number {
    const [i, k] = [Math.floor(x - this.x0), Math.floor(z - this.z0)]
    return i < 0 || k < 0 || i >= this.w || k >= this.h ? ROAD : this.cells[k * this.w + i]
  }

  disc(x: number, z: number, r: number, bit: number) {
    const [cx, cz] = [x - this.x0, z - this.z0]
    if (cx < -r || cz < -r || cx > this.w + r || cz > this.h + r) return
    for (let k = Math.max(0, Math.floor(cz - r)); k <= Math.min(this.h - 1, cz + r); k++) {
      for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(this.w - 1, cx + r); i++) {
        if ((i + 0.5 - cx) ** 2 + (k + 0.5 - cz) ** 2 <= r * r) this.cells[k * this.w + i] |= bit
      }
    }
  }

  /** Marks everything that can be reached from these places without crossing a road, water or a wall. */
  flood(from: { x: number; z: number }[]) {
    const { cells, w, h } = this
    const next = from.map((p) => Math.floor(p.z - this.z0) * w + Math.floor(p.x - this.x0))
    while (next.length) {
      const c = next.pop()!
      if (c < 0 || c >= w * h || cells[c] & (ROAD | WALL | REACH)) continue
      cells[c] |= REACH
      const i = c % w
      if (i > 0) next.push(c - 1)
      if (i < w - 1) next.push(c + 1)
      next.push(c - w, c + w)
    }
  }

  /** Fills an outline, and `margin` metres round it. */
  fill(pts: THREE.Vector2[], margin: number, bit: number, round = bit) {
    if (pts.length < 3) return
    const box = new THREE.Box2().setFromPoints(pts)
    if (box.max.x < this.x0 - margin || box.max.y < this.z0 - margin || box.min.x > this.x0 + this.w + margin || box.min.y > this.z0 + this.h + margin) return
    const [k0, k1] = [Math.max(0, Math.floor(box.min.y - this.z0)), Math.min(this.h - 1, Math.ceil(box.max.y - this.z0))]
    for (let k = k0; k <= k1; k++) {
      const z = this.z0 + k + 0.5
      const cuts: number[] = []
      pts.forEach((a, i) => {
        const b = pts[(i + 1) % pts.length]
        if (a.y > z !== b.y > z) cuts.push(a.x + ((z - a.y) / (b.y - a.y)) * (b.x - a.x) - this.x0)
      })
      cuts.sort((a, b) => a - b)
      for (let c = 0; c + 1 < cuts.length; c += 2) {
        for (let i = Math.max(0, Math.round(cuts[c])); i < Math.min(this.w, Math.round(cuts[c + 1])); i++) this.cells[k * this.w + i] |= bit
      }
    }
    if (margin <= 0) return
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length]
      const n = Math.max(1, Math.ceil(a.distanceTo(b) / Math.max(1, margin * 0.6)))
      for (let s = 0; s < n; s++) this.disc(a.x + ((b.x - a.x) * s) / n, a.y + ((b.y - a.y) * s) / n, margin, round)
    })
  }
}

/** The paving behind the garages: level with them, falling gently, and never under the land. */
class Paving {
  private readonly heights: number[][] = []
  private readonly land: number[][] = []
  readonly nu: number
  readonly no: number

  constructor(readonly line: Line, course: Course) {
    this.nu = Math.ceil((line.to - line.from) / TILE)
    this.no = Math.ceil((line.far - line.near) / TILE)
    for (let i = 0; i <= this.nu; i++) {
      const u = line.from + i * TILE
      const land = Array.from({ length: this.no + 1 }, (_, k) => {
        const p = line.at(u, line.near + k * TILE)
        return course.survey(p.x, p.z).y + 0.14
      })
      const own = [line.edge?.(u) ?? land[0]]
      for (let k = 1; k <= this.no; k++) own.push(Math.max(land[k], line.edge ? own[k - 1] - FALL * TILE : land[k]))
      this.land.push(land)
      this.heights.push(own)
    }
  }

  private read(of: number[][], u: number, out: number) {
    const f = Math.max(0, Math.min(this.nu - 0.001, (u - this.line.from) / TILE))
    const g = Math.max(0, Math.min(this.no - 0.001, (out - this.line.near) / TILE))
    const [i, k] = [Math.floor(f), Math.floor(g)]
    const [a, b] = [f - i, g - k]
    return (of[i][k] * (1 - a) + of[i + 1][k] * a) * (1 - b) + (of[i][k + 1] * (1 - a) + of[i + 1][k + 1] * a) * b
  }

  height = (u: number, out: number) => this.read(this.heights, u, out)
  /** How far the paving stands above the land. */
  above = (u: number, out: number) => this.read(this.heights, u, out) - this.read(this.land, u, out)
}

const SIZE: Record<Kind, [wide: number, deep: number, tall: number]> = {
  motorhome: [16, 11.5, 11], cabin: [13, 8.5, 7.5], villa: [14, 3, 4.4], lorries: [9.4, LONG, 4.2], cargo: [9, 6, 5.4],
  hospitality: [22, 11, 10], tyres: [15, 8, 5.2], broadcast: [19, 15, 17], planters: [5, 1.2, 1.4], cart: [2.6, 1.5, 2], flags: [7, 0.6, 7],
}

export class PaddockPlan {
  readonly items: Item[] = []
  readonly slabs: Slab[] = []
  /** What did not fit, for the record. */
  readonly missing: string[] = []
  readonly shot: Shot | null
  /** Corners of a pitch with stands all round, where the paddock is in a stadium. */
  readonly pitch: THREE.Vector3[]
  private readonly site: Site
  private readonly on = new Map<Item, Paving>()

  constructor(readonly layout: PitLayout, course: Course, circuit: Circuit) {
    const slug = circuitSlug(layout.replay.meta.circuit)
    const europe = EUROPE.includes(slug)
    const { scenery } = layout.clear(circuit)
    const lines = this.lines(slug, europe)
    this.pitch = (PITCH[slug] ?? []).map(([x, z]) => new THREE.Vector3(x, course.survey(x, z).y + 0.1, z))

    const area = new THREE.Box2()
    for (const l of lines) for (const u of [l.from, (l.from + l.to) / 2, l.to]) for (const out of [l.near, l.far]) {
      const p = l.at(u, out)
      area.expandByPoint(new THREE.Vector2(p.x, p.z))
    }
    this.site = new Site(area.expandByScalar(25))
    this.survey(course, scenery, ELSEWHERE[slug] !== undefined, slug === AFLOAT)

    for (const l of lines) {
      const spread = Array.from({ length: 30 }, (_, i) => l.at(l.edge ? layout.from + ((layout.to - layout.from) * (i + 0.5)) / 30 : (l.to * (i + 0.5)) / 30, l.near + 2.5))
      this.site.flood(spread)
    }

    const teams = layout.plots.flatMap((p) => (p.team ? [p.team] : []))
    const paved = lines.map((l) => new Paving(l, course))
    const housed = new Set<string>()
    if (!ELSEWHERE[slug]) for (const t of this.villas(paved[0], teams, scenery, europe ? 5 : 1)) housed.add(t)
    for (const p of paved) this.homes(p, europe ? 'motorhome' : 'cabin', housed)
    // Where the map already fills the paddock, the teams without room move into its buildings.
    const left = teams.filter((t) => !housed.has(t))
    if (left.length && !ELSEWHERE[slug]) for (const t of this.villas(paved[0], left, scenery)) housed.add(t)
    for (const t of teams) if (!housed.has(t)) this.missing.push(`${europe ? 'motorhome' : 'team building'} of ${t}`)

    // The lorries go right behind the garages, or not at all where the paddock is somewhere else.
    const [main] = paved
    const freight = () => {
      const kind = europe ? 'lorries' : 'cargo'
      const outs = [layout.back + 1.5, layout.back + 3, layout.back + 5]
      const lost = main.line.spots.filter((s) => !this.fit(main, kind, s.team, s.u, outs, 5, 1) && !(europe && this.fit(main, kind, s.team, s.u, outs, 6, 1, SIZE.lorries[0], TRAILER)))
      if (lost.length) this.missing.push(`${europe ? 'lorries' : 'freight'} of ${lost.map((s) => s.team).join(', ')}`)
    }
    if (ELSEWHERE[slug]) this.missing.push(europe ? 'lorries' : 'freight')
    else if (europe) freight()

    this.shot = this.film(paved)
    // Everything else stays out of the camera's way.
    if (this.shot) {
      const { eye, drift } = this.shot
      for (let k = -1.1; k <= 1.1; k += 0.1) this.site.disc(eye.x + drift.x * k, eye.z + drift.z * k, 2.6, TAKEN)
    }
    if (!ELSEWHERE[slug] && !europe) freight()
    this.extras(paved)
    this.pave(paved)
  }

  private lines(slug: string, europe: boolean): Line[] {
    const { layout } = this
    const spots = layout.plots.flatMap((p) => (p.team ? [{ team: p.team, u: p.at }] : []))
    const other = ELSEWHERE[slug]
    if (other) {
      return other.map(({ line: [ax, az, bx, bz], side, front }, i) => {
        const length = Math.hypot(bx - ax, bz - az)
        const [dx, dz] = [(bx - ax) / length, (bz - az) / length]
        const mine = spots.filter((_, k) => k % other.length === i)
        return {
          at: (u, out) => ({ x: ax + dx * u - dz * out * side, z: az + dz * u + dx * out * side, dx, dz }),
          side, from: 0, to: length, near: other.length > 1 ? 0 : 1, far: 30,
          fronts: [0, 1, -1, 2, -2, 3].map((k) => front + k),
          spots: mine.map((s, k) => ({ team: s.team, u: ((k + 0.5) / mine.length) * length })), edge: null,
        }
      })
    }
    const { back } = layout
    const want = europe ? 31 : slug === AFLOAT ? 15 : 25
    const fronts: number[] = []
    for (let k = 0; k <= 34; k += 2) fronts.push(want + k)
    for (let k = 3; k <= want - 11; k += 3) fronts.push(want - k)
    return [{
      // Straight on past either end of the garages, where the lane itself bends away.
      at: (u, out) => {
        const p = layout.at(Math.max(layout.from, Math.min(layout.to, u)), out)
        const over = u < layout.from ? u - layout.from : u > layout.to ? u - layout.to : 0
        return { x: p.x + p.dx * over, z: p.z + p.dz * over, dx: p.dx, dz: p.dz }
      },
      side: layout.side, from: layout.from - 66, to: layout.to + 66, near: back - 0.4, far: back + 84,
      fronts: fronts.map((f) => back + f), spots,
      edge: (u) => layout.height(Math.max(layout.from, Math.min(layout.to, u))),
    }]
  }

  private survey(course: Course, scenery: Circuit['scenery'], tight: boolean, afloat: boolean) {
    const { site, layout } = this
    const n = Math.round(course.length / 2)
    for (let i = 0; i < n; i++) {
      const p = course.at(i / n)
      const e = course.edges(i / n)
      site.disc(p.x, p.z, Math.max(e.left, e.right) + (tight ? 5 : 9), ROAD)
    }
    for (let u = 0; u <= layout.lane.length; u += 2) {
      const p = layout.lane.at(u)
      site.disc(p.x, p.z, 7.5, ROAD)
    }
    for (let u = layout.from - 9; u <= layout.to + 9; u += 1) {
      const inRow = u >= layout.from && u <= layout.to
      for (let out = layout.wall; out < (inRow ? layout.back : layout.front) - 1; out += 1) {
        const p = layout.at(u, out)
        site.disc(p.x, p.z, 0.8, ROAD)
      }
    }
    // A river drawn round an island takes in the island, so water with the track inside it is left out.
    const start = course.at(0)
    for (const ring of afloat ? [] : scenery.water) {
      const pts = outline(ring)
      if (pts.length > 2 && !inside(pts, start.x, start.z)) site.fill(pts, 1.4, ROAD, EDGE)
    }
    for (const s of scenery.sand) site.fill(outline(s), 1.2, ROAD, EDGE)
    for (const s of scenery.stands) site.fill(outline(s.p), 2, ROAD)
    for (const b of scenery.buildings) {
      site.fill(outline(b.p), 1, HOUSE)
      site.fill(outline(b.p), 0, WALL)
    }
  }

  private place({ line, height }: Paving, u: number, out: number): THREE.Matrix4 {
    // Turned to face the line, so the door looks at the garages.
    const p = line.at(u, out)
    const s = -line.side
    return new THREE.Matrix4().makeBasis(new THREE.Vector3(p.dx * s, 0, p.dz * s), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-p.dz * s, 0, p.dx * s))
      .setPosition(p.x, height(u, out), p.z)
  }

  /** Stands an item with its front at (u, out), if the ground there is free and level enough. */
  private stand(paving: Paving, kind: Kind, team: string | null, u: number, out: number, wide: number, wall = 0, turned = false, deep = SIZE[kind][1]): Item | null {
    const { line } = paving
    const [, , tall] = SIZE[kind]
    const [low, high] = turned ? [out - deep, out] : [out, out + deep]
    if (u - wide / 2 < line.from + 1 || u + wide / 2 > line.to - 1 || low < line.near + 0.4 || high > line.far - 2) return null
    let [bottom, top] = [Infinity, -Infinity]
    const frame = this.place(paving, u, out)
    if (turned) frame.multiply(new THREE.Matrix4().makeRotationY(Math.PI))
    const spots: THREE.Vector3[] = []
    const [na, nb] = [Math.ceil(wide), Math.ceil(deep)]
    const large = kind === 'hospitality' || kind === 'tyres' || kind === 'broadcast'
    const bar = kind === 'villa' ? ROAD | TAKEN | WALL : ROAD | EDGE | HOUSE | TAKEN | (large ? DOOR : 0)
    for (let a = 0; a <= na; a++) {
      for (let b = 0; b <= nb; b++) {
        const p = new THREE.Vector3((a / na - 0.5) * wide, 0, (-b / nb) * deep).applyMatrix4(frame)
        if ((this.site.get(p.x, p.z) & (bar | REACH)) !== REACH) return null
        spots.push(p)
        if (a % 3 && b % 3) continue
        const [pu, po] = [u - wide / 2 + (a / na) * wide, low + (b / nb) * deep]
        const y = paving.height(pu, po)
        if (paving.above(pu, po) > TALLEST) return null
        bottom = Math.min(bottom, y)
        top = Math.max(top, y)
      }
    }
    if (top - bottom > 1.7) return null
    // Lorries and freight only go where there is still a way past.
    if (turned) {
      for (let k = 1; k < (deep === LONG ? 9 : 6); k++) {
        const p = line.at(u, high + k)
        if (this.site.get(p.x, p.z) & (ROAD | WALL | TAKEN)) return null
      }
    }
    // The floor sits a little under the highest ground, with a plinth down to the lowest.
    const floor = bottom + (top - bottom) * (kind === 'lorries' || kind === 'cart' ? 0.5 : 0.8)
    frame.elements[13] = floor
    const ahead = (z: number) => paving.height(u, out + (turned ? z : -z))
    const item = { kind, team, frame, wide, deep, tall, sunk: floor - bottom + 0.3, wall, u, out, step: ahead(1) - floor, climb: (ahead(6) - ahead(1)) / 5 }
    for (const p of spots) this.site.disc(p.x, p.z, 1.1, TAKEN)
    if (kind === 'villa' || kind === 'motorhome' || kind === 'cabin') {
      for (let a = -wide / 2; a <= wide / 2; a++) for (let b = 1; b < 9; b++) {
        const p = new THREE.Vector3(a, 0, b).applyMatrix4(frame)
        this.site.disc(p.x, p.z, 0.8, DOOR)
      }
    }
    this.items.push(item)
    this.on.set(item, paving)
    return item
  }

  /** Tries places ever further from the one that was asked for. */
  private fit(paving: Paving, kind: Kind, team: string | null, u: number, outs: number[], reach: number, step = 1.5, wide = SIZE[kind][0], deep = SIZE[kind][1]): Item | null {
    const turned = kind === 'lorries' || kind === 'cargo'
    const tries = outs.flatMap((out, i) => {
      const list: { u: number; out: number; cost: number }[] = []
      for (let d = 0; d <= reach; d += step) for (const s of d ? [-1, 1] : [1]) list.push({ u: u + d * s, out, cost: d + i * 3 })
      return list
    }).sort((a, b) => a.cost - b.cost)
    for (const t of tries) {
      const made = this.stand(paving, kind, team, t.u, turned ? t.out + deep : t.out, wide, 0, turned, deep)
      if (made) return made
    }
    return null
  }

  /** Gives teams the buildings that already stand behind the garages, each with a front of its own. */
  private villas(paving: Paving, teams: string[], scenery: Circuit['scenery'], least = 1): string[] {
    const { line } = paving
    const { back, from, to } = this.layout
    const middle = line.at((from + to) / 2, back + 30)
    const seen = (u: number, out: number) => {
      for (let k = back + 1; k < out - 1; k++) {
        const p = line.at(u, k)
        if (this.site.get(p.x, p.z) & (ROAD | WALL)) return false
      }
      return true
    }
    // The side of each building that faces the garages, metre by metre.
    const found: { u: number; out: number; h: number }[][] = []
    for (const b of scenery.buildings) {
      const pts = outline(b.p)
      if (pts.length < 3 || !pts.some((p) => Math.hypot(p.x - middle.x, p.y - middle.z) < (to - from) / 2 + 70)) continue
      const near = new Map<number, number>()
      pts.forEach((p, i) => {
        const q = pts[(i + 1) % pts.length]
        const n = Math.max(1, Math.ceil(p.distanceTo(q) * 1.5))
        for (let k = 0; k < n; k++) {
          const s = this.layout.locate(p.x + ((q.x - p.x) * k) / n, p.y + ((q.y - p.y) * k) / n)
          if (s.u <= from - 2 || s.u >= to + 2) continue
          near.set(Math.round(s.u), Math.min(near.get(Math.round(s.u)) ?? Infinity, s.out))
        }
      })
      const side = [...near].map(([u, out]) => ({ u, out, h: b.h })).sort((a, c) => a.u - c.u).filter((w) => w.out > back + 6 && w.out < back + 78 && seen(w.u, w.out))
      if (side.length >= 8) found.push(side)
    }
    found.sort((a, b) => a[0].u - b[0].u)
    // The front row comes first: buildings far behind it only count while there are too few.
    const room = (r: unknown[]) => Math.max(1, Math.floor(r.length / 10))
    const behind = (r: { out: number }[]) => Math.min(...r.map((w) => w.out))
    const nearest = Math.min(...found.map(behind))
    for (const r of [...found].sort((a, b) => behind(b) - behind(a))) {
      if (behind(r) > nearest + 20 && found.reduce((sum, f) => sum + room(f), 0) - room(r) >= teams.length) found.splice(found.indexOf(r), 1)
    }
    // Lorries need the ground right behind the garages, if there is a row further back to use instead.
    const further = found.filter((r) => behind(r) > back + 16)
    if (least > 1 && further.length >= least) found.splice(0, found.length, ...further)
    if (found.length < least) return []
    // One team to a building where there are enough of them, and otherwise more in the long ones.
    const share = found.map(() => 1)
    for (let more = teams.length - found.length; more > 0; more--) {
      let best = -1
      found.forEach((r, i) => {
        const each = r.length / (share[i] + 1)
        if (each >= 10 && (best < 0 || each > found[best].length / (share[best] + 1))) best = i
      })
      if (best < 0) break
      share[best]++
    }
    let slots = found.flatMap((r, i) => Array.from({ length: share[i] }, (_, k) => r.slice(Math.floor((k * r.length) / share[i]), Math.floor(((k + 1) * r.length) / share[i]))))
    const centre = (r: { u: number }[]) => (r[0].u + r[r.length - 1].u) / 2
    while (slots.length > teams.length) {
      const [a, b] = [Math.abs(centre(slots[0]) - (from + to) / 2), Math.abs(centre(slots[slots.length - 1]) - (from + to) / 2)]
      slots = a > b ? slots.slice(1) : slots.slice(0, -1)
    }
    const done: string[] = []
    slots.forEach((slot, i) => {
      const team = teams[Math.floor(((i + 0.5) * teams.length) / slots.length)]
      const long = slot[slot.length - 1].u - slot[0].u
      for (const wide of [Math.min(16, long - 0.6), Math.min(11, long - 1), 7.5]) {
        const u = centre(slot)
        const mine = slot.filter((w) => Math.abs(w.u - u) <= wide / 2 + 0.5).map((w) => w.out)
        const [first, last] = [Math.min(...mine), Math.max(...mine)]
        const made = last - first > 6 ? null : this.stand(paving, 'villa', team, u, first - SIZE.villa[1] - 0.9, wide, last - first + 1.3)
        if (!made) continue
        // As tall as the building it belongs to, or two floors of a tower.
        made.tall = Math.max(4.4, Math.min(8.2, slot[0].h + 0.7))
        done.push(team)
        break
      }
    })
    return done
  }

  private homes(paving: Paving, kind: 'motorhome' | 'cabin', housed: Set<string>) {
    const { line } = paving
    const left = () => line.spots.filter((s) => !housed.has(s.team))
    if (!left().length) return
    // As wide as the garages allow, so that each team can stand opposite its own.
    const pitch = Math.min(...line.spots.slice(1).map((s, i) => s.u - line.spots[i].u), 30)
    const wide = Math.max(kind === 'cabin' ? 11 : 12.5, Math.min(SIZE[kind][0], pitch - 1.8))
    // The row is straight: take the line on which most teams find room near their garage.
    let best = { score: -1, front: line.fronts[0] }
    line.fronts.forEach((front, i) => {
      let room = 0
      for (const s of left()) if ([0, -5, 5].some((d) => this.open(paving, s.u + d, front, wide, SIZE[kind][1]))) room++
      const score = room - i * 0.12
      if (score > best.score) best = { score, front }
    })
    for (const s of left()) if (this.fit(paving, kind, s.team, s.u, [best.front], 9, 1, wide)) housed.add(s.team)
    // Whoever is left goes wherever there is a gap.
    const outs = [...line.fronts].sort((a, b) => Math.abs(a - best.front) - Math.abs(b - best.front))
    for (const w of [wide, Math.min(wide, 11.5)]) for (const s of left()) if (this.fit(paving, kind, s.team, s.u, outs, 90, 2, w)) housed.add(s.team)
  }

  private open(paving: Paving, u: number, out: number, wide: number, deep: number) {
    let [low, high] = [Infinity, -Infinity]
    for (let a = 0; a <= 8; a++) for (let b = 0; b <= 6; b++) {
      const [pu, po] = [u + (a / 8 - 0.5) * wide, out + (b / 6) * deep]
      const p = paving.line.at(pu, po)
      if (po > paving.line.far - 2 || (this.site.get(p.x, p.z) & (ROAD | EDGE | HOUSE | TAKEN | REACH)) !== REACH || paving.above(pu, po) > TALLEST) return false
      low = Math.min(low, paving.height(pu, po))
      high = Math.max(high, paving.height(pu, po))
    }
    return high - low < 1.7
  }

  /** Looks for the place that shows most of the teams' fronts, with room to slide along the row. */
  private film(paved: Paving[]): Shot | null {
    const homes = this.items.filter((i) => ['motorhome', 'cabin', 'villa'].includes(i.kind))
    const at = (i: Item) => new THREE.Vector3().setFromMatrixPosition(i.frame)
    const free = (x: number, z: number) => (this.site.get(x, z) & (ROAD | HOUSE | TAKEN | REACH)) === REACH
    let best: { score: number; shot: Shot } | null = null
    const doors = homes.map((h) => ({ at: at(h), way: new THREE.Vector3().setFromMatrixColumn(h.frame, 2) }))
    for (const paving of paved) {
      const { line } = paving
      const fronts = homes.length ? homes.map((h) => at(h)) : []
      const outs = new Set<number>()
      const { back } = this.layout
      if (line.edge) for (let out = back + 3; out < back + 60; out += 2.5) outs.add(out)
      else for (let out = 2; out < 14; out += 1.5) outs.add(out)
      for (const out of outs) {
        for (let u = line.from + 14; u <= line.to - 14; u += 5) {
          for (const way of [1, -1]) {
            const p = line.at(u, out)
            const [dx, dz] = [p.dx * way, p.dz * way]
            const slide = 10
            let clear = true
            for (let k = -slide - 1; k <= slide + 1 && clear; k += 1.5) clear = free(p.x + dx * k, p.z + dz * k) && free(p.x + dx * k - dz * 1.2, p.z + dz * k + dx * 1.2) && free(p.x + dx * k + dz * 1.2, p.z + dz * k - dx * 1.2)
            if (!clear) continue
            let score = 0
            // A long open view ahead beats the tail of a lorry.
            let open = 4
            while (open < 45 && free(p.x + dx * open, p.z + dz * open) && free(p.x + dx * open - dz * open * 0.12, p.z + dz * open + dx * open * 0.12) && free(p.x + dx * open + dz * open * 0.12, p.z + dz * open - dx * open * 0.12)) open += 2.5
            // Fronts to the right of the way it looks fill the open part of a wide screen.
            const right = way === line.side ? 1 : 0.8
            for (const d of doors) {
              const [x, z] = [d.at.x - p.x, d.at.z - p.z]
              const far = Math.hypot(x, z)
              const ahead = (x * dx + z * dz) / far
              const facing = -(x * d.way.x + z * d.way.z)
              if (far > 130 || ahead < 0.72 || facing < 4 || facing > 26) continue
              let seen = true
              for (let k = 2; k < far - 2 && seen; k += 2.5) seen = !(this.site.get(p.x + (x / far) * k, p.z + (z / far) * k) & (HOUSE | TAKEN))
              if (seen) score += right / (1 + far / 45) * (facing > 7 && facing < 14 ? 1 : 0.75)
            }
            if (!homes.length) score = line.edge && out > back + 9 && out < back + 20 ? 1 - Math.abs(u - (this.layout.from + 40)) / 400 : 0
            score *= 0.3 + (0.7 * open) / 45
            if (score <= 0 || (best && score <= best.score)) continue
            const y = paving.height(u, out)
            const eye = new THREE.Vector3(p.x, y + 2.7, p.z)
            // Towards the fronts, some way down the row.
            const row = homes.length ? fronts.filter((f) => (f.x - p.x) * dx + (f.z - p.z) * dz > 12).sort((a, b) => a.distanceTo(eye) - b.distanceTo(eye))[1] ?? fronts[0] : null
            const across = row ? (row.x - p.x) * -dz + (row.z - p.z) * dx : 0
            const goal = line.edge && !homes.length ? line.at(u + way * 34, back) : { x: p.x + dx * 36 - dz * across * 0.75, z: p.z + dz * 36 + dx * across * 0.75 }
            const target = new THREE.Vector3(goal.x, y + 3.4, goal.z)
            best = { score, shot: { eye, target, drift: new THREE.Vector3(dx * slide, 0, dz * slide) } }
          }
        }
      }
    }
    return best?.shot ?? null
  }

  private extras(paved: Paving[]) {
    const [main] = paved
    const homes = this.items.filter((i) => i.kind === 'motorhome' || i.kind === 'cabin' || i.kind === 'villa')
    const { from, to } = main.line
    if (main.line.edge) {
      const { back } = this.layout
      const [a, b] = [this.layout.from, this.layout.to]
      const deep: number[] = []
      for (let k = 6; k <= 70; k += 4) deep.push(back + k)
      const near = [...deep].sort((p, q) => Math.abs(p - back - 28) - Math.abs(q - back - 28))
      const wanted: [Kind, number, number[]][] = [['hospitality', b - 12, near], ['broadcast', a - 32, near], ['tyres', a - 2, near]]
      for (const [kind, u, outs] of wanted) if (!this.fit(main, kind, null, u, outs, 260, 4)) this.missing.push(kind === 'broadcast' ? 'TV compound' : kind === 'tyres' ? 'tyre area' : 'hospitality building')
    } else {
      const ends = Array.from({ length: 12 }, (_, i) => 3 + i * 2)
      for (const [kind, name] of [['tyres', 'tyre area'], ['hospitality', 'hospitality building'], ['broadcast', 'TV compound']] as const) {
        if (!paved.some((p) => this.fit(p, kind, null, kind === 'tyres' ? from + 8 : to - 12, ends, 260, 4))) this.missing.push(name)
      }
    }
    // Small things between and in front of the teams, never across a door.
    for (const [i, home] of homes.entries()) {
      const p = this.on.get(home)!
      const spot = home
      this.stand(p, 'planters', home.team, spot.u + home.wide / 2 - 1.6, spot.out - 3.3, 3)
      if (i % 2 === 0) this.stand(p, 'cart', home.team, spot.u - home.wide / 2 + 0.4, spot.out - 3.9, SIZE.cart[0])
      // No banners in the camera's face.
      const near = this.shot && new THREE.Vector3().setFromMatrixPosition(home.frame).distanceTo(this.shot.eye) < 34
      if (i % 3 === 1 && !near) this.stand(p, 'flags', home.team, spot.u - home.wide / 2 + 1.5, spot.out - 3.6, 5)
    }
  }

  /** Paves what is used: from the garages to the far side of the last thing standing there. */
  private pave(paved: Paving[]) {
    for (const p of paved) {
      const { line } = p
      const reach = new Float64Array(p.nu).fill(0)
      const [lo, hi] = [line.edge ? this.layout.from - 6 : line.from + 1, line.edge ? this.layout.to + 6 : line.to - 1]
      const used = this.items.filter((i) => this.on.get(i) === p)
      const first = Math.min(lo, ...used.map((i) => i.u - i.wide / 2 - 3))
      const last = Math.max(hi, ...used.map((i) => i.u + i.wide / 2 + 3))
      for (let i = 0; i < p.nu; i++) {
        const u = line.from + (i + 0.5) * TILE
        if (u > first && u < last) reach[i] = line.edge ? line.near + 14 : line.fronts[0]
      }
      for (const item of this.items) {
        if (this.on.get(item) !== p) continue
        const s = item
        const turned = item.kind === 'lorries' || item.kind === 'cargo'
        const end = s.out + (turned ? 1 : item.deep + 2)
        for (let i = 0; i < p.nu; i++) if (Math.abs(line.from + (i + 0.5) * TILE - s.u) < item.wide / 2 + 5) reach[i] = Math.max(reach[i], end)
      }
      // Without notches: a yard has long straight edges.
      const wide = Float64Array.from(reach, (r, i) => {
        if (!r) return 0
        let most = r
        for (let k = -7; k <= 7; k++) if (reach[i + k]) most = Math.max(most, reach[i + k])
        return most
      })
      const good = (i: number, k: number) => {
        if (i < 0 || k < 0 || i >= p.nu || k >= p.no || line.near + (k + 0.5) * TILE > wide[i]) return false
        for (const [a, b] of [[0.05, 0.15], [0.95, 0.15], [0.5, 0.5], [0.05, 0.95], [0.95, 0.95]]) {
          const [u, out] = [line.from + (i + a) * TILE, line.near + (k + b) * TILE]
          const q = line.at(u, out)
          if ((this.site.get(q.x, q.z) & (ROAD | EDGE | WALL | REACH)) === 0 || this.site.get(q.x, q.z) & (ROAD | EDGE) || p.above(u, out) > TALLEST) return false
        }
        return true
      }
      const on = Array.from({ length: p.nu }, (_, i) => Array.from({ length: p.no }, (_, k) => good(i, k)))
      for (let i = 0; i < p.nu; i++) {
        for (let k = 0; k < p.no; k++) {
          if (!on[i][k]) continue
          const node = (a: number, b: number): [number, number, number] => {
            const [u, out] = [line.from + (i + a) * TILE, line.near + (k + b) * TILE]
            const q = line.at(u, out)
            return [q.x, p.height(u, out), q.z]
          }
          const drop = (a: number, b: number, c: number, d: number) => Math.max(...[[a, b], [c, d]].map(([s, t]) => p.above(line.from + (i + s) * TILE, line.near + (k + t) * TILE))) + 1.6
          const corners = [node(0, 0), node(1, 0), node(1, 1), node(0, 1)]
          const walls = [on[i][k - 1] || (line.edge && k === 0) ? 0 : drop(0, 0, 1, 0), on[i + 1]?.[k] ? 0 : drop(1, 0, 1, 1), on[i][k + 1] ? 0 : drop(0, 1, 1, 1), on[i - 1]?.[k] ? 0 : drop(0, 0, 0, 1)]
          // All of them the same way round, facing up.
          if (line.side > 0) this.slabs.push({ corners: [corners[0], corners[3], corners[2], corners[1]], walls: [walls[3], walls[2], walls[1], walls[0]] })
          else this.slabs.push({ corners, walls })
          for (let a = 0; a <= TILE; a++) for (let b = 0; b <= TILE; b++) {
            const q = line.at(line.from + i * TILE + a, line.near + k * TILE + b)
            this.site.disc(q.x, q.z, 0.75, PAD)
          }
        }
      }
    }
  }

  /**
   * Whether a place belongs to the paddock. With a wide margin the answer is only yes well
   * inside it: that is how the land asks where to sink, which must not show at the edge.
   */
  covers(x: number, z: number, margin = 0): boolean {
    const on = (a: number, b: number) => (this.site.get(a, b) & PAD) !== 0
    if (margin < 5) return on(x, z)
    return on(x, z) && on(x - 4, z - 4) && on(x + 4, z - 4) && on(x + 4, z + 4) && on(x - 4, z + 4)
  }
}

const plans = new WeakMap<PitLayout, PaddockPlan | null>()

/** The paddock of a race, worked out once. Null for a circuit we have no map of. */
export function planPaddock(layout: PitLayout, course: Course, circuit: Circuit | null): PaddockPlan | null {
  if (!plans.has(layout)) plans.set(layout, circuit ? new PaddockPlan(layout, course, circuit) : null)
  return plans.get(layout)!
}
