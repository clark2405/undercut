import * as THREE from 'three'
import { type Circuit, circuitSlug } from '../engine/circuit'
import type { Course } from '../engine/course'
import { TITLES, TYRE_BRAND, sponsorsOf } from './car-brands'
import { Glazier, Mason, roomGlass, Signwriter, signPaint, wordTexture } from './paddock-kit'
import { type Item, type PaddockPlan, planPaddock, type Shot } from './paddock-plan'
import { frameAt, type TeamLook } from './pit-building'
import { worn } from './pit-kit'
import type { PitLayout } from './pit-layout'
import { themeOf } from './theme'

/** Metres between the floors of a team's building. */
const FLOOR = 3.1
/** Metres from the camera at which chairs, plants and people stop being drawn. */
const NEAR = 240

const WHITE = '#dcdedd'
const PALE = '#b4b8ba'
const DARK = '#23262b'
const STEEL = '#7d8287'
const TAR = '#46484b'
const WOOD = '#8a6a48'
const LEAF = ['#2f5a2a', '#3d6b31', '#4a7a3a']
const CASES = ['#1d2024', '#2b2f35', '#17191c']
const TYRE_RINGS = ['#d8262c', '#e8c81e', '#e6e6e4', '#35a04a', '#2f6fd0']
const CONTAINERS = ['#34566f', '#8c3b2e', '#5d6b52', '#a7adb0', '#b98a34', '#2c3e57']

/** Teams by the name people use, where the timing feed has a longer one. */
const SHORT: Record<string, string> = { 'Haas F1 Team': 'Haas', 'Kick Sauber': 'Sauber', RB: 'Racing Bulls', 'Red Bull Racing': 'Red Bull' }
const nameOf = (team: string) => (SHORT[team] ?? team).toUpperCase()
const titleOf = (team: string) => TITLES[sponsorsOf(team).title].name

const bright = (hex: string) => {
  const c = new THREE.Color(hex)
  return c.r * 0.3 + c.g * 0.6 + c.b * 0.1
}
const shade = (hex: string, by: number) => `#${new THREE.Color(hex).multiplyScalar(by).getHexString()}`

/** Height of the paving some metres in front of an item, from its own floor. */
const ground = (item: Item, z: number) => Math.min(item.step + item.climb * (z - 1), 0.5)

interface Colors {
  /** Walls, the team's colour, and a colour that can be read on each. */
  wall: string
  team: string
  onWall: string
  onTeam: string
  shirt: string
}

/**
 * Where a camera can stand to look along the row of teams, in the middle of a slow slide.
 * `drift` is how far it may go to each side. Null when there is no paddock.
 */
export function paddockShot(layout: PitLayout, course: Course, circuit: Circuit | null): Shot | null {
  const shot = planPaddock(layout, course, circuit)?.shot
  return shot ? { eye: shot.eye.clone(), target: shot.target.clone(), drift: shot.drift.clone() } : null
}

/** Everything behind the garages on a race weekend. Nothing in it moves. */
export class Paddock {
  readonly object = new THREE.Group()
  /** What is only worth drawing from nearby. */
  private readonly detail: THREE.Object3D[] = []
  private readonly solid = new Mason()
  private readonly small = new Mason()
  private readonly glass = new Glazier()
  private readonly signs = new Signwriter()
  private readonly words: ReturnType<typeof wordTexture>
  private readonly middle = new THREE.Vector3()
  private readonly reach: number
  /** Counts the people, so that no two next to each other look the same. */
  private people = 0

  /** `light` leaves out part of the small things, for phones. */
  constructor(plan: PaddockPlan, private readonly looks: Map<string, TeamLook>, private readonly light = false) {
    this.object.name = 'paddock'
    const teams = [...looks.keys()]
    this.words = wordTexture([...new Set([...teams.map(nameOf), ...teams.map(titleOf), TYRE_BRAND.name.toUpperCase(), 'HOSPITALITY', 'BROADCAST', 'PADDOCK'])])
    this.floor(plan)
    plan.items.forEach((item, i) => this.build(item, i))
    this.backs(plan.layout)
    this.stadium(plan)
    this.crowd(plan)

    const { sky } = themeOf(circuitSlug(plan.layout.replay.meta.circuit))
    const glow = { day: 0.55, dusk: 0.75, night: 0.95 }[sky]
    this.mesh(this.solid.build(), worn({ rough: 0.6, wear: 0.1, grit: 0.08 }), true)
    this.mesh(this.glass.build(), roomGlass(glow), false)
    this.detail.push(
      this.mesh(this.signs.build(), signPaint(this.words.map, { day: 0.12, dusk: 0.5, night: 0.8 }[sky]), false),
      this.mesh(this.small.build(), worn({ rough: 0.75, wear: 0.08, grit: 0.04 }), true),
    )
    const box = new THREE.Box3().setFromObject(this.object)
    box.getCenter(this.middle)
    this.reach = box.getSize(new THREE.Vector3()).length() / 2
  }

  /** Leaves the small things out when the camera is far away. */
  watch(camera: THREE.Vector3): void {
    const near = camera.distanceTo(this.middle) < this.reach + NEAR
    for (const d of this.detail) d.visible = near
  }

  private mesh(geometry: THREE.BufferGeometry, material: THREE.Material, casts: boolean) {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.castShadow = casts
    mesh.receiveShadow = true
    mesh.matrixAutoUpdate = false
    this.object.add(mesh)
    return mesh
  }

  /** Tarmac, with a wall down to the land along its edges. */
  private floor({ slabs }: PaddockPlan) {
    const { solid } = this
    solid.within(new THREE.Matrix4())
    for (const { corners, walls } of slabs) {
      const [a, b, c, d] = corners
      solid.quad(a, b, c, d, TAR)
      walls.forEach((deep, i) => {
        if (!deep) return
        const [p, q] = [corners[i], corners[(i + 1) % 4]]
        const down = (v: number[]) => [v[0], v[1] - deep, v[2]]
        solid.quad(q, p, down(p), down(q), PALE)
      })
    }
  }

  /** The stands round a pitch, rising from its edge in rows of seats. */
  private stadium({ pitch }: PaddockPlan) {
    if (!pitch.length) return
    const { solid } = this
    solid.within(new THREE.Matrix4())
    const middle = pitch.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(pitch.length)
    // Corner i, so many metres further out on both sides that meet there.
    const at = (i: number, out: number, up: number) => {
      const n = pitch.length
      const [p, a, b] = [pitch[i % n], pitch[(i + n - 1) % n], pitch[(i + 1) % n]]
      const away = (q: THREE.Vector3) => p.clone().sub(q).setY(0).normalize().multiplyScalar(out)
      return p.clone().add(away(a)).add(away(b)).setY(middle.y + up)
    }
    const rows = 12
    pitch.forEach((_, i) => {
      for (let k = -1; k < rows; k++) {
        const [o, y] = [2.5 + Math.max(k, 0) * 2.7, 1.6 + Math.max(k, 0) * 1.2]
        const [a, b] = [at(i, o, k < 0 ? -1 : y - (k ? 1.2 : 0)), at(i + 1, o, k < 0 ? -1 : y - (k ? 1.2 : 0))]
        const [c, d] = [at(i, o, y), at(i + 1, o, y)]
        if (k) solid.quad(b.toArray(), a.toArray(), c.toArray(), d.toArray(), k < 0 ? '#2d6f86' : '#2c8d94')
        if (k < 0) continue
        const [e, f] = [at(i, o + 2.7, y), at(i + 1, o + 2.7, y)]
        solid.quad(d.toArray(), c.toArray(), e.toArray(), f.toArray(), PALE)
        // Aisles between the blocks of seats.
        const n = Math.round(c.distanceTo(d) / 14)
        for (let j = 1; j < n; j++) {
          const [g, h] = [c.clone().lerp(d, j / n - 0.006), c.clone().lerp(d, j / n + 0.006)]
          const to = e.clone().sub(c).add(f.clone().sub(d)).setY(0).normalize().multiplyScalar(-0.05)
          const [g2, h2] = [g.clone().add(to), h.clone().add(to)]
          solid.quad([h2.x, y - 1.2, h2.z], [g2.x, y - 1.2, g2.z], [g2.x, y, g2.z], [h2.x, y, h2.z], '#c9cccb')
        }
      }
      const [o, y] = [2.5 + rows * 2.7, 1.6 + (rows - 1) * 1.2]
      const [a, b] = [at(i, o, y), at(i + 1, o, y)]
      solid.quad(b.toArray(), a.toArray(), a.clone().setY(a.y + 3).toArray(), b.clone().setY(b.y + 3).toArray(), WHITE)
    })
  }

  /** The way into each garage from behind: a shutter, a door and the team's name over them. */
  private backs(layout: PitLayout) {
    if (layout.reversed) return
    const { solid, signs, glass, words } = this
    layout.plots.forEach((plot, i) => {
      if (!plot.team) return
      const frame = frameAt(layout, plot.at, layout.back)
      for (const s of [solid, signs, glass]) s.within(frame)
      const c = this.colors(plot.team, i)
      const w = Math.min(plot.width - 1, 15)
      solid.box(0, 3.05, 0.1, w, 1.15, 0.2, c.team)
      signs.sign(0, 3.18, 0.21, 5.9, 0.88, 'front', words.cell(nameOf(plot.team)), c.team, c.onTeam, 0.6)
      for (const x of [-w / 2 + 2, w / 2 - 2]) {
        solid.box(x, 0, 0.05, 3.4, 2.9, 0.1, DARK)
        for (let k = 0; k < 6; k++) solid.box(x, 0.06 + k * 0.46, 0.1, 3.1, 0.42, 0.06, '#8f9599')
      }
      solid.box(0, 0, 0.05, 2.2, 2.6, 0.12, DARK)
      glass.pane(0, 0.15, 0.13, 1.9, 2.3, 'front', 70 + i)
      signs.sign(0, 3.02, 0.6, w - 1, 0.1, 'down', words.blank, '#fff1d6', '#fff1d6', 2)
      solid.box(0, 2.98, 0.45, w, 0.1, 0.9, DARK, false)
    })
  }

  private colors(team: string | null, i: number): Colors {
    const look = team ? this.looks.get(team) : undefined
    const color = look?.color ?? '#3a6ea5'
    // Every second team has dark walls, unless its car says otherwise.
    const suit = look?.suit ?? WHITE
    const wall = bright(suit) > 0.55 ? WHITE : bright(suit) < 0.03 || i % 2 ? DARK : shade(suit, 0.75)
    const read = (on: string) => (bright(on) > 0.3 ? '#15171a' : '#ffffff')
    return { wall, team: color, onWall: read(wall), onTeam: read(color), shirt: bright(suit) > 0.5 ? color : suit }
  }

  private build(item: Item, i: number) {
    for (const s of [this.solid, this.small, this.glass, this.signs]) s.within(item.frame)
    const c = this.colors(item.team, i)
    const make = {
      motorhome: () => this.motorhome(item, c, i), cabin: () => this.cabin(item, c, i), villa: () => this.villa(item, c, i),
      lorries: () => this.lorries(item, c), cargo: () => this.cargo(item, c, i), hospitality: () => this.hospitality(item),
      tyres: () => this.tyres(item), broadcast: () => this.broadcast(item), planters: () => this.planters(item), cart: () => this.cart(c), flags: () => this.flags(item, c),
    }
    make[item.kind]()
  }

  private words2(team: string | null) {
    return [this.words.cell(nameOf(team ?? '')), this.words.cell(titleOf(team ?? ''))]
  }

  /** A glazed wall with bars between the panes. `z` is the glass, facing the front unless told. */
  private facade(x: number, y: number, z: number, w: number, h: number, bars: string, seed: number, bay = 2.1) {
    const { glass, solid } = this
    glass.pane(x, y, z, w, h, 'front', seed)
    const n = Math.max(1, Math.round(w / bay))
    for (let i = 0; i <= n; i++) solid.box(x - w / 2 + (i / n) * w, y, z + 0.03, 0.07, h, 0.1, bars)
    solid.box(x, y + 0.02, z + 0.03, w, 0.1, 0.12, bars)
  }

  private side(x: number, y: number, z: number, d: number, h: number, seed: number) {
    this.glass.pane(x, y, z, d, h, x > 0 ? 'right' : 'left', seed)
  }

  /** A railing round a terrace: along the front and both sides, or only the front. */
  private rail(x: number, y: number, front: number, w: number, d: number, color: string) {
    const { small } = this
    const n = Math.max(2, Math.round(w / (this.light ? 3 : 1.6)))
    for (let i = 0; i <= n; i++) small.box(x - w / 2 + (i / n) * w, y, front, 0.05, 1.05, 0.05, color)
    for (const h of [0.35, 0.68, 1.02]) small.box(x, y + h, front, w, 0.045, 0.045, color)
    if (!d) return
    for (const s of [-1, 1]) for (const h of [0.35, 0.68, 1.02]) small.box(x + (s * w) / 2, y + h, front - d / 2, 0.045, 0.045, d, color)
  }

  private parasol(x: number, y: number, z: number, color: string, i: number, chairs = !this.light) {
    const { small } = this
    small.drum(x, y, z, 0.035, 2.5, STEEL, { sides: 5 })
    small.drum(x, y + 2.25, z, 1.45, 0.5, color, { sides: 8, top: 0.05 })
    this.table(x, y, z, i, chairs)
  }

  private table(x: number, y: number, z: number, i: number, chairs = !this.light) {
    const { small } = this
    small.drum(x, y + 0.7, z, 0.42, 0.05, WHITE, { sides: 8 })
    small.drum(x, y, z, 0.05, 0.7, DARK, { sides: 5 })
    if (!chairs) return
    for (let k = 0; k < 3; k++) {
      const a = i * 1.3 + (k / 3) * Math.PI * 2
      const [cx, cz] = [x + Math.sin(a) * 0.85, z + Math.cos(a) * 0.85]
      small.box(cx, y + 0.42, cz, 0.42, 0.05, 0.42, '#3b3f45')
      small.box(cx + Math.sin(a) * 0.2, y + 0.45, cz + Math.cos(a) * 0.2, 0.36, 0.4, 0.06, '#3b3f45')
      small.box(cx, y, cz, 0.1, 0.42, 0.1, STEEL)
    }
  }

  private pot(x: number, y: number, z: number, w: number, color: string) {
    const { small } = this
    small.box(x, y, z, w, 0.55, 0.55, color)
    const n = Math.max(1, Math.round(w / 0.6))
    for (let i = 0; i < n; i++) small.bush(x - w / 2 + ((i + 0.5) / n) * w, y + 0.45, z, 0.33 + (i % 2) * 0.06, LEAF[(i + Math.round(Math.abs(x))) % 3])
  }

  /** What is in front of every team's door: a canopy, a mat, plants, tables and people. */
  private porch(item: Item, y: number, c: Colors, i: number, canopy = 2.6) {
    const { solid, small, signs, words } = this
    const { wide: w } = item
    const foot = (z: number) => ground(item, z)
    // A step down to the ground, and a mat in the team's colour.
    solid.box(0, foot(0.7) - 0.4, 0.7, Math.min(5, w * 0.4), 0.52, 1.4, PALE)
    signs.sign(0, Math.max(foot(1.4), foot(3.6)) + 0.04, 3.6, 2.6, 2.2, 'up', words.blank, c.team, c.team, 0)
    if (canopy) {
      const wide = Math.min(7, w * 0.5)
      solid.box(0, y, canopy / 2, wide, 0.16, canopy, c.team, true)
      signs.sign(0, y - 0.02, canopy - 0.35, wide - 0.6, 0.14, 'down', words.blank, '#fff1d6', '#fff1d6', 2)
      signs.sign(0, y - 0.02, 1, wide - 0.6, 0.14, 'down', words.blank, '#fff1d6', '#fff1d6', 2)
      for (const s of [-1, 1]) solid.box(s * (wide / 2 - 0.12), foot(canopy) - 0.1, canopy - 0.15, 0.09, y - foot(canopy) + 0.1, 0.09, STEEL)
    }
    for (const s of [-1, 1]) {
      this.pot(s * (w * 0.3), foot(0.75), 0.75, 1.9, c.wall === WHITE ? '#e9e9e6' : '#34383e')
      if (w > 9) this.parasol(s * (w * 0.5 - 1.6), foot(2.7), 2.7, s > 0 ? c.team : c.wall === DARK ? '#e9e9e6' : c.wall, i + s)
    }
    small.box(1.35, foot(1.7), 1.7, 0.5, 1.05, 0.4, DARK)
    const n = this.light ? 1 : 3
    for (let k = 0; k < n; k++) {
      const a = i * 2.1 + k * 2.4
      const z = 2 + ((i * 1.7 + k * 1.3) % 2.6)
      this.person((-0.5 + k / 3 + ((i * 0.37) % 0.3)) * w * 0.8, z, a, c, foot(z))
    }
  }

  private person(x: number, z: number, turn: number, c: { shirt: string }, y = 0) {
    this.small.person(x, z, turn, c.shirt, this.people % 3 ? '#1f242c' : '#4a4d52', this.people, y)
    this.people++
  }

  /** Doors in the middle of a glazed front, standing a little proud of it. */
  private doors(y: number, z: number, color: string, team: string) {
    const { solid } = this
    solid.box(0, y + 2.4, z + 0.1, 2.7, 0.22, 0.3, team)
    for (const s of [-1, 1]) solid.box(s * 1.3, y, z + 0.1, 0.12, 2.4, 0.3, team)
    solid.box(0, y, z + 0.1, 0.06, 2.4, 0.14, color)
    for (const s of [-1, 1]) solid.box(s * 0.16, y + 0.8, z + 0.2, 0.04, 0.7, 0.04, STEEL)
  }

  private motorhome(item: Item, c: Colors, i: number) {
    const { solid, signs, glass, small } = this
    const { wide: w, deep: d, sunk } = item
    const [name, title] = this.words2(item.team)
    const bars = c.wall === DARK ? '#0f1114' : '#4b5056'
    const seed = i * 3.7
    solid.box(0, -sunk, -d / 2, w, sunk + 0.12, d, STEEL)
    const kind = i % 6
    const y1 = FLOOR + 0.1
    const y2 = FLOOR * 2 + 0.1
    let top = y2
    // The team's name, as large as the front allows.
    const board = (x: number, y: number, z: number, wide: number, ground: string, ink: string) => signs.sign(x, y, z, wide, wide / 6.7, 'front', name, ground, ink)

    if (kind === 0) {
      // A glass box in a thick frame of the team's colour.
      solid.box(0, 0, -d / 2 - 0.4, w - 0.8, y2 + FLOOR * 0.02, d - 0.8, c.wall)
      for (const s of [-1, 1]) solid.box(s * (w / 2 - 0.3), 0, -d / 2, 0.6, y2 + 0.5, d, c.team)
      solid.box(0, y2, -d / 2, w - 1.2, 0.5, d, c.team, true)
      this.facade(0, 0.12, -0.75, w - 1.2, FLOOR - 0.3, bars, seed)
      this.facade(0, y1 + 0.25, -0.75, w - 1.2, FLOOR - 0.4, bars, seed + 1)
      solid.box(0, y1 - 0.18, -0.6, w - 1.2, 0.42, 0.5, c.wall)
      board(-w * 0.17, y2 + 0.55, -0.4, w * 0.56, c.team, c.onTeam)
      solid.box(-w * 0.17, y2 + 0.5, -0.55, w * 0.6, w * 0.095, 0.26, c.team)
      top = y2 + 0.5
    } else if (kind === 1) {
      // Three floors, each set back behind a terrace.
      for (let k = 0; k < 3; k++) {
        const [y, back] = [k * FLOOR + 0.1, k * 1.7]
        const wide = w - k * 1.2
        solid.box(0, y, -(d + back + 0.3) / 2, wide - 0.1, FLOOR - 0.3, d - back - 0.3, c.wall)
        this.facade(0, y + 0.05, -back - 0.25, wide - 0.8, FLOOR - 0.4, bars, seed + k)
        solid.box(0, y + FLOOR - 0.3, -(d + back) / 2, wide + 0.3, 0.3, d - back + 0.3, k === 1 ? c.team : WHITE, true)
        if (k) this.rail(0, y, -back + 1.5, wide + 0.9, 1.4, STEEL)
      }
      board(0, FLOOR - 0.24, 0.2, 0.1, c.team, c.onTeam)
      solid.box(0, FLOOR * 3 + 0.05, -3.6, w * 0.62, 1.35, 0.25, c.team)
      board(0, FLOOR * 3 + 0.15, -3.45, w * 0.58, c.team, c.onTeam)
      top = FLOOR * 3 + 0.1
    } else if (kind === 2) {
      // Tall fins in front of the glass.
      solid.box(0, 0, -d / 2 - 0.3, w, y2 + 0.1, d - 0.6, c.wall)
      this.facade(0, 0.12, 0.02, w - 0.6, FLOOR - 0.3, bars, seed, 3)
      this.facade(0, y1, 0.02, w - 0.6, FLOOR - 0.2, bars, seed + 1, 3)
      const n = Math.round(w / 0.95)
      for (let k = 0; k <= n; k++) {
        const x = -w / 2 + (k / n) * w
        if (Math.abs(x) > 2) solid.box(x, 0.1, 0.32, 0.09, y2 + 0.6, 0.55, k % 4 === 1 ? c.team : c.wall === DARK ? '#3a3e45' : '#c9cccb')
      }
      solid.box(0, y1 - 0.25, 0.45, w, 0.4, 0.9, c.wall, true)
      solid.box(0, y2, 0.1, w * 0.64, 1.5, 0.3, c.wall)
      board(0, y2 + 0.18, 0.27, w * 0.6, c.wall, c.team)
      top = y2 + 0.1
    } else if (kind === 3) {
      // An upper floor that reaches out over the lower one, on leaning posts.
      solid.box(0, 0, -d / 2 - 1, w - 2, FLOOR, d - 2, c.wall)
      this.facade(0, 0.12, -1.95, w - 2.4, FLOOR - 0.3, bars, seed)
      solid.box(0, FLOOR, -d / 2 + 0.1, w, FLOOR + 0.55, d - 0.3, c.wall, true)
      this.facade(0, FLOOR + 0.4, 0.02, w - 0.9, FLOOR - 0.75, bars, seed + 1, 2.8)
      solid.box(0, FLOOR - 0.02, 0.02, w + 0.1, 0.34, 0.2, c.team)
      for (const s of [-1, 1]) solid.limb([s * (w / 2 - 0.6), FLOOR, -0.5], [s * (w / 2 - 1.5), 0, -1.6], 0.13, 0.13, c.team)
      top = FLOOR * 2 + 0.55
      solid.box(w * 0.14, top, -0.35, w * 0.66, 1.45, 0.25, c.team)
      board(w * 0.14, top + 0.17, -0.2, w * 0.62, c.team, c.onTeam)
    } else if (kind === 4) {
      // Two towers with a tall glass hall between them.
      const t = w * 0.3
      for (const s of [-1, 1]) {
        const x = s * (w / 2 - t / 2)
        solid.box(x, 0, -d / 2, t, FLOOR * 3 - (s > 0 ? 0 : FLOOR * 0.55), d, s > 0 ? c.wall : c.team)
        for (let k = 0; k < (s > 0 ? 3 : 2); k++) this.facade(x, k * FLOOR + 0.5, 0.02, t - 0.9, FLOOR - 0.95, bars, seed + k + s, 1.8)
      }
      solid.box(0, 0, -d / 2 - 0.6, w - t * 2, y2 + 0.2, d - 1.2, c.wall)
      this.facade(0, 0.12, -1.15, w - t * 2, FLOOR - 0.1, bars, seed + 5)
      this.facade(0, y1, -1.15, w - t * 2, FLOOR, bars, seed + 6)
      const x = w / 2 - t / 2
      signs.sign(x, FLOOR * 3 - 0.35 - 0.02, 0.04, t - 0.4, (t - 0.4) / 6.7, 'front', name, c.wall, c.onWall)
      solid.box(0, y2 + 0.2, -0.9, w - t * 2 + 0.2, 1.05, 0.25, c.team)
      board(0, y2 + 0.28, -0.75, w - t * 2, c.team, c.onTeam)
      top = y2 + 0.2
    } else {
      // A roof that curves over from the ground on one side to the front on the other.
      solid.box(0, 0, -d / 2 - 0.3, w - 1, y2, d - 0.6, c.wall)
      this.facade(0.3, 0.12, 0.02, w - 1.6, FLOOR - 0.3, bars, seed)
      this.facade(0.3, y1, 0.02, w - 1.6, FLOOR - 0.35, bars, seed + 1)
      const n = 9
      const arc = (k: number, r: number): [number, number] => {
        const a = (k / n) * Math.PI
        const flat = (v: number) => Math.sign(v) * Math.abs(v) ** 0.45
        return [-flat(Math.cos(a)) * (w / 2 + r), flat(Math.sin(a)) * (y2 + 0.5 + r) - 0.1]
      }
      for (let k = 0; k < n; k++) {
        const [[ax, ay], [bx, by]] = [arc(k, 0), arc(k + 1, 0)]
        const [[cx, cy], [ex, ey]] = [arc(k, -0.45), arc(k + 1, -0.45)]
        solid.quad([ax, ay, 0.7], [bx, by, 0.7], [bx, by, -d], [ax, ay, -d], c.team)
        solid.quad([ex, ey, 0.7], [bx, by, 0.7], [ax, ay, 0.7], [cx, cy, 0.7], c.team)
        solid.quad([ex, ey, 0.7], [cx, cy, 0.7], [cx, cy, -0.3], [ex, ey, -0.3], c.wall)
      }
      solid.box(0, y2 - 0.35, 0.5, w * 0.66, 1.45, 0.3, c.wall)
      board(0, y2 - 0.2, 0.67, w * 0.62, c.wall, c.onWall)
      top = 0
    }

    // The sides: a few windows, the sponsor's name, and the lines between the lorry-sized pieces.
    for (const s of [-1, 1]) {
      const x = s * (w / 2 + (kind === 5 || kind === 3 ? 0.02 : 0.015))
      if (kind === 0 || kind === 2 || kind === 4) signs.sign(x, FLOOR * 1.35, -d / 2, d * 0.62, (d * 0.62) / 6.7, s > 0 ? 'right' : 'left', title, kind === 0 || (kind === 4 && s < 0) ? c.team : c.wall, kind === 0 || (kind === 4 && s < 0) ? c.onTeam : c.onWall, 0.25)
      if (kind === 2) this.side(x, 0.9, -d / 2, d * 0.6, 1.3, seed + s)
    }
    glass.pane(0, 1, -d - 0.02, w * 0.5, 1.2, 'back', seed)
    this.doors(0.12, kind === 0 ? -0.75 : kind === 3 ? -1.95 : kind === 4 ? -1.15 : 0.02, bars, c.team)
    if (top) this.roof(w, d, top, c, i, kind === 1 ? 4.2 : 1.1)
    this.porch(item, 2.75, c, i, kind === 3 ? 0 : 2.6)
    small.box(w / 2 - 0.9, 0, -d - 0.3, 1.2, 1.5, 0.6, STEEL)
  }

  /** A terrace on the roof, with a rail, parasols and the machines that cool the rooms. */
  private roof(w: number, d: number, y: number, c: Colors, i: number, back: number) {
    const { solid, small } = this
    this.rail(0, y, -back - 0.4, w - 1, d - back - 1, STEEL)
    small.box(0, y, -d / 2 - back / 2, w - 1.4, 0.05, d - back - 1.2, WOOD)
    for (const s of [-1, 1]) this.parasol(s * w * 0.27, y, -back - 2.4, s > 0 ? c.team : '#e9e9e6', i + s, false)
    if (i % 2) {
      // A sail over half of it.
      solid.quad([-w * 0.38, y + 2.5, -d + 0.8], [w * 0.05, y + 2.9, -d + 0.8], [w * 0.05, y + 2.5, -d / 2 - 0.5], [-w * 0.38, y + 2.9, -d / 2 - 0.5], '#e9e9e6')
      solid.quad([-w * 0.38, y + 2.9, -d / 2 - 0.5], [w * 0.05, y + 2.5, -d / 2 - 0.5], [w * 0.05, y + 2.9, -d + 0.8], [-w * 0.38, y + 2.5, -d + 0.8], '#cfd1d0')
      for (const x of [-w * 0.38, w * 0.05]) for (const z of [-d + 0.8, -d / 2 - 0.5]) small.box(x, y, z, 0.07, 2.8, 0.07, STEEL)
    }
    solid.box(w * 0.28, y, -d + 1.6, 2.2, 1.1, 1.4, PALE)
    small.drum(w * 0.28, y + 1.1, -d + 1.6, 0.5, 0.08, DARK, { sides: 8 })
    if (!this.light) for (let k = 0; k < 2; k++) this.person((k - 0.5) * w * 0.3, -back - 1.1, i + k, c, y + 0.05)
  }

  /** What teams get where they do not bring their own: two floors of cabins, dressed in their colours. */
  private cabin(item: Item, c: Colors, i: number) {
    const { solid, signs } = this
    const { wide: w, deep: d, sunk } = item
    const [name, title] = this.words2(item.team)
    const seed = i * 2.9
    const [a, b] = [0.15, 0.15 + 2.9]
    solid.box(0, -sunk, -d / 2, w, sunk + 0.15, d, STEEL)
    const upper = i % 3 === 1 ? w * 0.62 : w
    const shift = i % 3 === 1 ? -(w - upper) / 2 : 0
    solid.box(0, a, -d / 2 - 0.1, w - 0.1, 2.9, d - 0.2, WHITE)
    solid.box(shift, b, -d / 2 - 0.1, upper - 0.1, 2.9, d - 0.2, WHITE)
    this.facade(0, a + 0.1, 0.02, w - 0.5, 2.45, '#5c6167', seed, 2.4)
    this.facade(shift, b + 0.35, 0.02, upper - 0.5, 1.95, '#5c6167', seed + 1, 2.4)
    // The steel frames the cabins are made of show at the joints.
    const n = Math.round(w / 2.9)
    for (let k = 0; k <= n; k++) {
      const x = -w / 2 + (k / n) * w
      solid.box(x, a, 0.06, 0.16, x > shift + upper / 2 + 0.1 ? 2.9 : 5.8, 0.14, PALE)
    }
    solid.box(0, b - 0.22, 0.1, w, 0.36, 0.2, c.team)
    // The band across the top with the team's name.
    const roof = b + 2.9
    solid.box(shift, roof - 0.15, 0.05, upper + 0.1, 1.5, 0.3, c.team)
    signs.sign(shift, roof + 0.02, 0.22, Math.min(upper - 0.6, 7.6), Math.min(upper - 0.6, 7.6) / 6.7, 'front', name, c.team, c.onTeam, 0.7)
    solid.box(shift, roof, -d / 2, upper, 0.14, d, PALE)
    if (i % 3 === 1) {
      const [x, wide] = [w / 2 - (w - upper) / 2, w - upper]
      this.rail(x, b, -0.1, wide - 0.2, d - 0.6, STEEL)
      this.parasol(x, b, -2.4, c.team, i)
      solid.box(x, b, -d / 2, wide, 0.06, d, WOOD)
    } else if (i % 3 === 2) {
      for (const s of [-1, 1]) solid.tent((s * w) / 4, roof + 0.14, -d / 2, w / 2, d - 1, 1.8, '#e9e9e6')
    } else solid.box(w * 0.2, roof + 0.14, -d * 0.6, 2, 1, 1.4, PALE)
    // Stairs up one side.
    if (!this.light) for (let k = 0; k < 10; k++) solid.box(-w / 2 - 0.5, a + k * 0.29, -d + 0.9 + k * 0.5, 0.95, 0.07, 0.5, STEEL, true)
    for (const s of [-1, 1]) signs.sign(s * (w / 2 - 0.03), b + 0.7, -d / 2, d * 0.6, (d * 0.6) / 6.7, s > 0 ? 'right' : 'left', title, WHITE, c.team, 0.2)
    this.glass.pane(0, 1, -d - 0.02, w * 0.5, 1.1, 'back', seed)
    this.doors(a, 0.02, '#5c6167', c.team)
    this.porch(item, 2.62, c, i, 2.4)
  }

  /** A front for a building that already stands there: glass, a band with the name, and a canopy. */
  private villa(item: Item, c: Colors, i: number) {
    const { solid, signs } = this
    const { wide: w, deep: d, tall, sunk, wall } = item
    const [name, title] = this.words2(item.team)
    const bars = c.wall === DARK ? '#0f1114' : '#4b5056'
    const deep = d + wall
    const [ground, seed] = [3, i * 4.3]
    solid.box(0, -sunk, -deep / 2, w, sunk + 0.1, deep, STEEL)
    solid.box(0, 0.1, -deep / 2 - 0.15, w - 0.1, ground, deep - 0.3, c.wall)
    this.facade(0, 0.12, 0.02, w - 0.7, ground - 0.35, bars, seed)
    const rows = Math.floor((tall - ground - 1.1) / 2.7)
    for (let k = 0; k < rows; k++) {
      const y = ground + 0.1 + k * 2.75
      solid.box(0, y, -deep / 2 - 0.6, w - 0.1, 2.75, deep - 1.2, c.wall)
      this.facade(0, y + 0.45, -1.15, w - 0.9, 2, bars, seed + k + 1)
      if (!k) this.rail(0, y, -0.1, w - 0.3, 0.9, STEEL)
    }
    const top = ground + 0.1 + rows * 2.75
    const z = rows ? -0.95 : 0.05
    const wide = Math.min(w - 0.4, 8)
    solid.box(0, top, (z - deep) / 2 - 0.2, w + 0.2, 0.12, deep + z - 0.2, PALE)
    solid.box(0, top - 0.05, z, w + 0.2, Math.max(1.25, wide / 6.7 + 0.25), 0.3, c.team)
    signs.sign(0, top + 0.07, z + 0.17, wide, wide / 6.7, 'front', name, c.team, c.onTeam, 0.7)
    for (const s of [-1, 1]) signs.sign(s * (w / 2 - 0.03), 1.6, -d / 2, d * 0.9, (d * 0.9) / 6.7, s > 0 ? 'right' : 'left', title, c.wall, c.onWall, 0.2)
    this.doors(0.12, 0.02, bars, c.team)
    this.porch(item, 2.62, c, i, 2.4)
  }

  /** Two articulated lorries side by side, tails to the garages, with an awning between them. */
  private lorries(item: Item, c: Colors) {
    const { solid, small, signs, glass } = this
    const { wide: w, sunk } = item
    const [name, title] = this.words2(item.team)
    const body = c.wall
    const under = -sunk + 0.3
    // Without its tractor a trailer rests on two legs.
    const alone = item.deep < 16
    const local = item.frame.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, alone ? 3 : 0))
    for (const m of [solid, small, signs, glass]) m.within(local)
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - 1.32)
      // The trailer: a long box on six wheels, with lockers underneath.
      solid.box(x, 1.05, -9.9, 2.55, 2.95, 13.4, body, true)
      solid.box(x, 0.42, -8.4, 2.3, 0.63, 5.4, DARK)
      solid.box(x, 1.05, -9.9, 2.58, 0.32, 13.42, c.team)
      solid.box(x, 3.72, -9.9, 2.58, 0.12, 13.42, c.team)
      for (const q of [-1, 1]) {
        const face = q > 0 ? 'right' as const : 'left' as const
        signs.sign(x + q * 1.285, 2.15, -8.6, 7.4, 1.1, face, name, body, c.team, 0.1)
        signs.sign(x + q * 1.285, 1.52, -13.6, 3.4, 0.5, face, title, body, c.onWall, 0.1)
      }
      for (const z of [-15.2, -13.9, -12.6]) for (const q of [-1, 1]) solid.drum(x + q * 1.08, 0.5, z, 0.5, 0.34, '#17181a', { sides: 8, lying: true, cap: '#34373b' })
      signs.sign(x, 1.4, -16.62, 2.3, 0.34, 'back', name, body, c.team, 0.1)
      if (alone) {
        for (const q of [-1, 1]) solid.box(x + q * 0.8, under, -4.6, 0.16, 1.1 - under, 0.2, STEEL)
        signs.sign(x, 2.4, -3.18, 2.3, 0.34, 'front', name, body, c.team, 0.1)
        continue
      }
      // The tractor in front of it.
      solid.box(x, 0.45, -1.75, 2.45, 0.55, 3.3, DARK)
      solid.box(x, 0.75, -1.15, 2.48, 1.35, 2.2, c.team)
      solid.box(x, 2.1, -1.32, 2.44, 1.35, 1.9, c.team)
      solid.quad([x - 1.22, 3.45, -0.37], [x + 1.22, 3.45, -0.37], [x + 1.15, 3.95, -2.2], [x - 1.15, 3.95, -2.2], c.team)
      glass.pane(x, 2.05, -0.355, 2.2, 1.05, 'front', -1)
      for (const q of [-1, 1]) {
        glass.pane(x + q * 1.245, 2.1, -1.1, 1, 0.8, q > 0 ? 'right' : 'left', -1)
        solid.box(x + q * 1.36, 2, -0.35, 0.16, 0.75, 0.22, DARK)
        signs.sign(x + q * 0.9, 0.95, -0.04, 0.42, 0.24, 'front', this.words.blank, '#f4f1e6', '#f4f1e6', 0.3)
        for (const z of [-0.95, -3]) solid.drum(x + q * 1.05, 0.5, z, 0.5, 0.34, '#17181a', { sides: 8, lying: true, cap: '#34373b' })
      }
      solid.box(x, 0.95, -0.06, 1.2, 0.95, 0.08, '#15171a')
      signs.sign(x, 1.62, -0.01, 1.7, 0.25, 'front', name, c.team, c.onTeam, 0.1)
    }
    // The awning, and the work that goes on below it.
    const gap = w - 5.28
    solid.quad([-gap / 2, 3.7, -4.2], [gap / 2, 3.7, -4.2], [gap / 2, 3.95, -16.4], [-gap / 2, 3.95, -16.4], c.team)
    solid.quad([gap / 2, 3.65, -4.2], [-gap / 2, 3.65, -4.2], [-gap / 2, 3.9, -16.4], [gap / 2, 3.9, -16.4], '#d9dbda')
    solid.box(0, 3.15, -4.2, gap, 0.6, 0.06, c.team)
    signs.sign(0, 3.2, -4.16, gap * 0.94, (gap * 0.94) / 6.7, 'front', name, c.team, c.onTeam, 0.5)
    signs.sign(0, 3.64, -15.4, 0.2, 9, 'down', this.words.blank, '#f3f7ff', '#f3f7ff', 2)
    for (let k = 0; k < (this.light ? 2 : 5); k++) {
      const [x, z] = [(k % 2 ? 1 : -1) * (gap / 2 - 0.55), -5.5 - k * 1.9]
      if (k % 3 === 2) small.box(x, under, z, 0.7, 1.1, 1.2, k % 2 ? c.team : CASES[0])
      else for (let q = 0; q < 4; q++) small.drum(x, under + q * 0.42, z, 0.36, 0.4, q % 2 ? '#1b1c1f' : '#222428', { sides: 9 })
    }
    this.person(0.2, -6.4, 2.6, c, under)
  }

  /** Freight by air and sea: a container or two, and flight cases in stacks. */
  private cargo(item: Item, c: Colors, i: number) {
    const { solid, small, signs } = this
    const { wide: w, deep: d, sunk } = item
    const [name] = this.words2(item.team)
    const y = -sunk + 0.3
    const box = (x: number, up: number, z: number, color: string) => {
      solid.box(x, up, z, 6.06, 2.55, 2.44, color)
      for (let k = 0; k < (this.light ? 0 : 9); k++) small.box(x - 2.7 + k * 0.675, up + 0.15, z + 1.23, 0.16, 2.25, 0.05, shade(color, 0.8))
      for (const s of [-1, 1]) solid.box(x + s * 2.98, up, z + 1.2, 0.14, 2.57, 0.1, shade(color, 0.6))
    }
    const color = i % 3 ? CONTAINERS[i % 6] : bright(c.team) > 0.05 ? shade(c.team, 0.7) : DARK
    box(-w / 2 + 3.1, y, -d + 1.3, color)
    if (i % 2) box(-w / 2 + 3.1, y + 2.58, -d + 1.3, CONTAINERS[(i * 5 + 2) % 6])
    signs.sign(-w / 2 + 3.1, y + 0.95, -d + 2.58, 4.6, 0.69, 'front', name, color, bright(color) > 0.3 ? '#15171a' : '#ffffff', 0.1)
    // Cases with metal edges, stacked two and three high.
    for (let k = 0; k < (this.light ? 4 : 9); k++) {
      const [col, row] = [k % 5, Math.floor(k / 5)]
      const [x, z] = [w / 2 - 0.8 - col * 1.45, -0.75 - row * 1.25]
      const high = 1 + ((k * 7 + i) % 3)
      for (let q = 0; q < high; q++) {
        const paint = (k + q + i) % 4 === 0 ? c.team : CASES[(k + q) % 3]
        small.box(x, y + q * 0.86, z, 1.22, 0.82, 0.82, paint)
        for (const up of [0.02, 0.55, 0.77]) small.box(x, y + q * 0.86 + up, z, 1.25, 0.045, 0.85, '#9aa0a5')
      }
    }
    if (i % 3 === 0) this.person(-w / 2 + 1.4, -0.9, 0.6, c, y)
  }

  /** A guest building with two glazed floors under a row of tent roofs. */
  private hospitality(item: Item) {
    const { solid, signs, words } = this
    const { wide: w, deep: d, sunk } = item
    const c: Colors = { wall: WHITE, team: '#2b3a55', onWall: '#15171a', onTeam: '#ffffff', shirt: '#e6e6e4' }
    solid.box(0, -sunk, -d / 2, w, sunk + 0.12, d, STEEL)
    for (let k = 0; k < 2; k++) {
      const y = k * 3.3 + 0.12
      const back = k ? 2.4 : 0
      solid.box(0, y, -(d + back + 0.3) / 2, w - 0.4, 3.1, d - back - 0.3, '#c9ccca')
      this.facade(0, y + 0.05, -back - 0.1, w - 0.6, 2.8, '#6b7076', 50 + k, 2.7)
      for (const s of [-1, 1]) this.side(s * (w / 2 - 0.18), y + 0.3, -(d + back) / 2, d - back - 1, 2.4, 52 + k)
      solid.box(0, y + 2.95, -d / 2 + 0.1, w + 0.2, 0.32, d + 0.3, WHITE, true)
    }
    this.rail(0, 3.4, 0.1, w, 2.2, STEEL)
    for (let k = 0; k < 4; k++) this.table(-w / 2 + 2.6 + k * (w / 4), 3.4, -1.2, k)
    for (let k = 0; k < 3; k++) solid.tent(-w / 3 + (k * w) / 3, 6.75, -d / 2, w / 3, d, 2.6, '#eceeed')
    signs.sign(0, 6.2, 0.27, 6, 0.24 + 0.04, 'front', words.blank, WHITE, WHITE, 0.2)
    solid.box(0, 3.15, 0.35, 7.2, 1.05, 0.14, c.team)
    signs.sign(0, 3.24, 0.43, 6, 0.89, 'front', words.cell('HOSPITALITY'), c.team, '#ffffff', 0.7)
    this.doors(0.12, -0.1, '#6b7076', c.team)
    this.porch(item, 2.75, c, 3, 2.6)
  }

  /** Where the tyres are fitted and handed out: a long tent, racks of wheels in every colour. */
  private tyres(item: Item) {
    const { solid, small, signs, words } = this
    const { wide: w, deep: d, sunk } = item
    const y = -sunk + 0.3
    for (const x of [-w / 2 + 0.2, -w / 6, w / 6, w / 2 - 0.2]) for (const z of [-0.2, -d + 0.2]) solid.box(x, y, z, 0.12, 3.5, 0.12, STEEL)
    solid.tent(0, y + 3.5, -d / 2, w + 0.4, d + 0.4, 1.5, '#e6e8e7', w * 0.8)
    solid.box(0, y, -d + 0.1, w - 0.3, 3.4, 0.08, '#cdd0cf')
    solid.box(0, y + 2.95, -0.1, w, 0.75, 0.1, '#23262b')
    signs.sign(0, y + 3, -0.03, 4.4, 0.65, 'front', words.cell(TYRE_BRAND.name.toUpperCase()), '#23262b', '#f0d020', 0.5)
    signs.sign(0, y + 3.35, -3, w * 0.8, 0.16, 'down', words.blank, '#f3f7ff', '#f3f7ff', 2)
    const cols = this.light ? 6 : 10
    for (let k = 0; k < cols; k++) for (let r = 0; r < 2; r++) {
      const [x, z] = [-w / 2 + 1 + (k * (w - 2)) / (cols - 1), -d + 1.2 + r * 2.1]
      const ring = TYRE_RINGS[(k + r * 2) % 5]
      const high = 3 + ((k * 3 + r) % 3)
      small.drum(x, y, z, 0.36, high * 0.4, '#1b1c1f', { sides: 9 })
      for (let q = 0; q < high; q++) small.drum(x, y + q * 0.4 + 0.13, z, 0.375, 0.1, q % 2 ? '#2b2d31' : ring, { sides: 9 })
    }
    for (let k = 0; k < 3; k++) this.person(-3 + k * 3.1, -1.4, k * 2, { shirt: '#c9a21c' }, y)
  }

  /** Television: a yard with trucks, dishes that look at the sky, and a mast. */
  private broadcast(item: Item) {
    const { solid, small, signs, words } = this
    const { wide: w, deep: d, sunk } = item
    const y = -sunk + 0.3
    for (let k = 0; k < 3; k++) {
      const x = -w / 2 + 2 + k * 4.6
      solid.box(x, y + 1, -8, 2.55, 2.9, 12, k === 1 ? '#c3c8cb' : WHITE, true)
      solid.box(x, y + 0.35, -8.4, 2.2, 0.65, 9, DARK)
      solid.box(x + 1.6, y, -8.5, 0.7, 0.95, 3, PALE)
      for (const z of [-12.6, -11.3, -3.4]) for (const s of [-1, 1]) solid.drum(x + s * 1.08, y + 0.48, z, 0.48, 0.34, '#17181a', { sides: 8, lying: true, cap: '#34373b' })
      signs.sign(x + 1.285, y + 2.3, -8, 6, 0.89, 'right', words.cell('BROADCAST'), k === 1 ? '#c3c8cb' : WHITE, '#1f3f7a', 0.1)
      signs.sign(x, y + 2.4, -1.98, 2.2, 0.33, 'front', words.cell('BROADCAST'), k === 1 ? '#c3c8cb' : WHITE, '#1f3f7a', 0.1)
      this.dish(x, y + 3.9, -10 + k * 2, 1.1)
      solid.box(x + 0.4, y + 3.9, -4.5, 1.4, 0.7, 1.6, PALE)
    }
    this.dish(w / 2 - 2, y, -4, 1.8)
    // The mast: three legs with braces, on a base with weights.
    const [mx, mz, tall] = [w / 2 - 2, -10.5, 16]
    solid.box(mx, y, mz, 2.6, 0.5, 2.6, PALE)
    const leg = (k: number, up: number) => [mx + Math.sin(k * 2.094) * (0.5 - up * 0.018), y + up, mz + Math.cos(k * 2.094) * (0.5 - up * 0.018)]
    for (let k = 0; k < 3; k++) {
      solid.limb(leg(k, tall), leg(k, 0), 0.04, 0.06, '#b5483a')
      for (let up = 0; up < 12; up++) small.limb(leg(k + (up % 2), (up + 1) * 1.33), leg(k + 1 - (up % 2), up * 1.33), 0.022, 0.022, '#c7cbce')
    }
    for (let k = 0; k < 3; k++) solid.drum(mx, y + 11 + k * 1.6, mz + 0.55, 0.3, 0.3, WHITE, { sides: 8 })
    // A fence round it, open at the front.
    for (const s of [-1, 1]) {
      small.box((s * w) / 2 * 0.99, y + 0.95, -d / 2, 0.05, 0.05, d, STEEL)
      small.box((s * w) / 2 * 0.99, y + 0.45, -d / 2, 0.05, 0.05, d, STEEL)
      for (let k = 0; k <= 5; k++) small.box((s * w) / 2 * 0.99, y, -d * (k / 5), 0.06, 1, 0.06, STEEL)
    }
    this.person(w / 2 - 4.4, -1.4, 1, { shirt: '#2b3a55' }, y)
  }

  private dish(x: number, y: number, z: number, r: number) {
    const { solid } = this
    solid.box(x, y, z, r * 0.7, r * 0.45, r * 0.7, STEEL)
    // A bowl on its side, looking up and away.
    const way = new THREE.Vector3(0.35, 0.62, 0.7).normalize()
    const side = new THREE.Vector3(0, 1, 0).cross(way).normalize()
    const up = way.clone().cross(side)
    const heart = new THREE.Vector3(x, y + r * 1.15, z)
    const at = (a: number, k: number) => heart.clone().addScaledVector(side, Math.cos(a) * r * k).addScaledVector(up, Math.sin(a) * r * k).addScaledVector(way, r * 0.32 * k * k).toArray()
    const n = 10
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2]
      for (const [p, q] of [[0, 0.55], [0.55, 1]]) {
        solid.quad(at(a, p), at(a, q), at(b, q), at(b, p), '#e4e6e5')
        solid.quad(at(b, p), at(b, q), at(a, q), at(a, p), '#b9bdbf')
      }
    }
    solid.limb(heart.clone().addScaledVector(way, r * 0.75).toArray(), at(0, 0.95), 0.03, 0.03, STEEL)
  }

  private planters({ wide, sunk }: Item) {
    this.pot(0, -sunk + 0.3, -0.6, wide, '#d7d6d0')
  }

  /** A golf cart in the team's colour. */
  private cart(c: Colors) {
    const { small } = this
    small.box(0, 0.28, -0.75, 2.3, 0.3, 1.1, c.team)
    small.box(0.85, 0.5, -0.75, 0.6, 0.45, 1.05, c.team)
    small.box(-0.35, 0.58, -0.75, 0.6, 0.3, 1.05, DARK)
    small.box(-0.65, 0.85, -0.75, 0.1, 0.5, 1.05, DARK)
    small.box(-0.05, 1.82, -0.75, 1.9, 0.07, 1.2, WHITE, true)
    for (const x of [-0.9, 0.75]) for (const s of [-1, 1]) small.box(x, 0.55, -0.75 + s * 0.5, 0.04, 1.28, 0.04, DARK)
    for (const x of [-0.75, 0.75]) for (const s of [-1, 1]) {
      const at = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [x + Math.cos((k / 8) * Math.PI * 2) * 0.24, 0.24 + Math.sin((k / 8) * Math.PI * 2) * 0.24])
      const z = -0.75 + s * 0.6
      for (let k = 1; k < 7; k++) {
        const [p, q, r] = [at[0], at[k], at[k + 1]].map(([a, b]) => [a, b, z])
        if (s > 0) small.quad(p, q, r, r, '#1a1b1d')
        else small.quad(p, r, q, q, '#1a1b1d')
      }
    }
  }

  /** Tall narrow banners on bending poles. */
  private flags(item: Item, c: Colors) {
    const { small } = this
    const { wide, sunk } = item
    const y = -sunk + 0.3
    const n = 3
    for (let i = 0; i < n; i++) {
      const x = -wide / 2 + 0.6 + (i * (wide - 1.4)) / (n - 1)
      small.drum(x, y, -0.3, 0.22, 0.12, DARK, { sides: 6 })
      small.drum(x, y, -0.3, 0.03, 4.6, STEEL, { sides: 5, top: 0.02 })
      const paint = i % 2 ? '#ededea' : c.team
      const edge = [[0.95, 0.72], [2.2, 0.8], [3.4, 0.78], [4.2, 0.62], [4.6, 0.1]]
      for (let k = 0; k + 1 < edge.length; k++) {
        const [[a, u], [b, v]] = [edge[k], edge[k + 1]]
        const wave = (h: number) => Math.sin(h * 1.7 + i) * 0.08
        const [p, q, r, s] = [[x, y + a, -0.3], [x + u, y + a, -0.3 + wave(a)], [x + v, y + b, -0.3 + wave(b)], [x, y + b, -0.3]]
        small.quad(p, q, r, s, paint)
        small.quad(q, p, s, r, shade(paint, 0.85))
      }
    }
  }

  /** People walking up and down between the teams and the garages, clear of the camera. */
  private crowd({ items, shot }: PaddockPlan) {
    const homes = items.filter((i) => i.team && (i.kind === 'motorhome' || i.kind === 'cabin' || i.kind === 'villa'))
    const at = new THREE.Vector3()
    homes.forEach((home, i) => {
      for (let k = 0; k < (this.light ? 1 : 2); k++) {
        const [x, z] = [(k - 0.5) * home.wide * 0.7 + ((i * 1.9) % 2), 5.4 + ((i * 2.3 + k * 1.7) % 1.8)]
        at.set(x, 0, z).applyMatrix4(home.frame)
        if (shot) {
          const { eye, drift } = shot
          const long = drift.length()
          const along = ((at.x - eye.x) * drift.x + (at.z - eye.z) * drift.z) / long
          const across = Math.abs((at.x - eye.x) * drift.z - (at.z - eye.z) * drift.x) / long
          if (Math.abs(along) < long + 9 && across < 2.6) continue
        }
        if (items.some((o) => o !== home && this.on(o, at))) continue
        this.small.within(home.frame)
        this.person(x, z, (k ? 1 : -1) * Math.PI * 0.5 + i * 0.4, this.colors(home.team, i), ground(home, z))
      }
    })
  }

  private readonly back = new THREE.Matrix4()
  private readonly seen = new THREE.Vector3()

  private on(item: Item, p: THREE.Vector3) {
    const { x, z } = this.seen.copy(p).applyMatrix4(this.back.copy(item.frame).invert())
    return Math.abs(x) < item.wide / 2 + 0.5 && z < 0.5 && z > -item.deep - 0.5
  }
}
