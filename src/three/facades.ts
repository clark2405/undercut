import * as THREE from 'three'
import type { Surroundings } from '../engine/circuit'
import type { Course, Survey } from '../engine/course'
import type { Block } from './env-buildings'
import { type GroundLook, nightFade } from './env-ground'
import { frontMaterials } from './facade-look'
import { type Look, Mason, type P3, type Roof, type Row, Sheet, tidy } from './facade-parts'
import { baku } from './facades/baku'
import { monteCarlo } from './facades/monte-carlo'
import { inside, outline } from './mesh'
import { random } from './textures'
import type { Theme } from './theme'

/**
 * The real fronts of the buildings round a circuit.
 *
 * The map gives where a building stands and its outline. A `Town` says what each one looks like,
 * so that a street is the real street and not a row of made-up houses. Circuits without a town
 * keep the plain buildings of `env-buildings.ts`.
 *
 * To do another circuit:
 *
 * 1. Copy `facades/baku.ts` to `facades/<circuit>.ts` and add it to `TOWNS` below. The name is
 *    the one of the circuit's file.
 * 2. Walk the lap in photographs and onboard film. Give every building that can be seen a record
 *    in `buildings`. `at` is a point well inside its outline, in metres on the map: x is east, z is
 *    south, both a tenth of what the circuit's file has, with the sign of the second one turned.
 *    Records are found by that point, so new map files do not break them.
 * 3. Give the usual kind of house of each street a name in `looks`. A record starts from one with
 *    `like` and only says what is different. `rows` are the storeys from the ground up, each with
 *    its real height and the picture for its bays (`WINDOWS` in `facade-look.ts` has them all).
 *    `bay` is the width from one window to the next. Count the windows in a photograph.
 * 4. What stands out or on top goes in `parts`: a bay, a corner tower, a dome, a gable. Each hangs
 *    on the wall or corner nearest to its `on`.
 * 5. `streets` dresses the rest: every building without a record takes one of the looks of its
 *    street, with as many storeys as the map gives it. Never a random one from elsewhere.
 * 6. `sure` says how it is known: `photo` for a record made from a photograph of that building,
 *    `part` when only some of it could be seen, and `street` when it has the look of its street.
 *
 * A wall gets whole bays only, so windows are never cut off or squashed. The ground floor starts
 * at the highest point of the street in front, and where the street falls away there is a footing,
 * or one more storey, under it.
 *
 * 7. `walls` are long walls that no outline can hold, such as the ones round an old town. They are
 *    cut into pieces that step up and down with the land. `without` names outlines of the map
 *    that such a wall, or a landmark, takes the place of. `roofs` are the low metal roofs of the
 *    town: each old house without a roof of its own gets one of them, or stays flat.
 *
 * Stands, trees, paint on the ground, boards and the pits of a circuit are in `circuits/`.
 */
export interface Town {
  looks: Record<string, Look>
  buildings: Building[]
  streets: Street[]
  walls?: Wall[]
  without?: Spot[]
  roofs?: (Roof | null)[]
}

type Spot = readonly [x: number, z: number]

export interface Building extends Partial<Look> {
  at: Spot | Spot[]
  like: string
  sure: 'photo' | 'part' | 'street'
  parts?: Part[]
  /** Between two streets, it stands on the lower one. */
  low?: boolean
  /** Seen from all round, so that every wall is a front. */
  round?: boolean
  /** Creeper along the wall between two places on its outline, the short way, so many metres high. */
  creeper?: { from: Spot; to: Spot; high: number; greens: string[] }
}

export interface Wall extends Partial<Look> {
  /** Its middle line, with a corner wherever it bends, and at least every 15 metres where the land climbs. */
  path: Spot[]
  thick: number
  like: string
  sure: Building['sure']
  parts?: Part[]
}

export interface Part extends Partial<Look> {
  /** It hangs on the wall, or the corner, nearest to here. */
  on: Spot
  wide: number
  /** How far it goes back from its own front, and how far that stands out from the wall. */
  deep?: number
  out?: number
  /** Round, with this many sides, instead of square. */
  sides?: number
  /** The storey it starts at. The number of storeys of the building is its roof. */
  from?: number
  /** A shaped slab on top of its front, and how high it is. */
  gable?: ['peak' | 'arch' | 'scroll' | 'steps', number]
  /** Colours of a flag on top of it, from the top down. */
  flag?: string[]
}

export interface Street {
  /** Percent of the lap, and the side of the road if the two differ. */
  from: number
  to: number
  side?: -1 | 1
  /** How far from the road it reaches, in metres. */
  deep?: number
  /** Only for the houses in this piece of the map: its least x and z, and its greatest. */
  within?: readonly [number, number, number, number]
  /** The looks its houses take, by name. */
  looks: string[]
  /** Colours for the walls, one for each house. */
  walls?: string[]
  /** Metres its houses are high at least, from and to, where the map only has a guess. */
  least?: readonly [number, number]
}

const TOWNS: Record<string, Town> = { baku, 'monte-carlo': monteCarlo }

/** Buildings nearer than this to the road get cornices, balconies and roofs of their own. */
const NEAR = 48
/** The same for those with a record and parts of their own, which are big enough to be seen from further off. */
const SEEN = 180
/** Beyond this the plain buildings are good enough. */
const FAR = 330
/** Roofs of metal are on the old houses, and none of those is higher than this. */
const OLD = 25
/** Shadows of houses beyond this only fall on the backs of others. */
const BEHIND = 75

const listed = (at: Building['at']): readonly Spot[] => (typeof at[0] === 'number' ? [at as Spot] : (at as Spot[]))

/** As many storeys as fit in a height: the ground floor, the ones between over and over, and the top one. */
export function stacked(rows: Row[], h: number): Row[] {
  const [ground, ...rest] = rows
  if (!rest.length) return rows
  const out = [ground]
  let left = h - ground.h
  const top = rest[rest.length - 1]
  for (let i = 0; left > top.h * 0.5 && out.length < 40; i++) {
    const row = left < top.h * 1.5 ? top : rest[i % Math.max(1, rest.length - 1)]
    out.push(row)
    left -= row.h
  }
  return out
}

/** The highest point of the street in front of a house. */
export function streetLevel(course: Pick<Course, 'survey'>, pts: THREE.Vector2[]) {
  let top = -Infinity
  let any = -Infinity
  const least = Math.min(...pts.map((p) => course.survey(p.x, p.y).away))
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length]
    for (const f of [0, 0.5]) {
      // Only the houses by the road are measured between their corners too.
      if (f && least > NEAR) continue
      const s = course.survey(p.x + (q.x - p.x) * f, p.y + (q.y - p.y) * f)
      any = Math.max(any, s.y)
      if (s.away < least + 14) top = Math.max(top, s.y)
    }
  })
  return (Number.isFinite(top) ? top : any) + 0.12
}

export class Fronts {
  private readonly town: Town
  private readonly solid = new Sheet()
  private readonly open = new Sheet()
  private readonly mason = new Mason(this.solid, this.open)
  private readonly done = new Set<string>()
  private bays = 0

  private constructor(town: Town, private readonly course: Course, private readonly theme: Theme) {
    this.town = town
    this.places = town.buildings.flatMap((own) => listed(own.at).map(([x, z]) => ({ x, z, own })))
  }

  /** Nothing for a circuit that has no town yet. */
  static of(slug: string, course: Course, theme: Theme) {
    return TOWNS[slug] ? new Fronts(TOWNS[slug], course, theme) : null
  }

  /** The places of all records, and the record found for each outline so far. */
  private readonly places: { x: number; z: number; own: Building }[]
  private readonly records = new Map<THREE.Vector2[], Building | undefined>()

  private record(pts: THREE.Vector2[]) {
    if (!this.records.has(pts)) {
      let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity]
      for (const { x, y } of pts) {
        x0 = Math.min(x0, x)
        x1 = Math.max(x1, x)
        z0 = Math.min(z0, y)
        z1 = Math.max(z1, y)
      }
      this.records.set(pts, this.places.find(({ x, z }) => x >= x0 && x <= x1 && z >= z0 && z <= z1 && inside(pts, x, z))?.own)
    }
    return this.records.get(pts)
  }

  /** Measured places. Corners are asked for again and again, and each one is looked for along the whole lap. */
  private readonly known = new Map<number, Survey>()

  private survey(x: number, z: number) {
    const key = Math.round(x * 20) * 2 ** 20 + Math.round(z * 20)
    let found = this.known.get(key)
    if (!found) this.known.set(key, (found = this.course.survey(x, z)))
    return found
  }

  private readonly measure = { survey: (x: number, z: number) => this.survey(x, z) }
  private ground = (x: number, z: number) => this.survey(x, z).y

  /** Where the ground floor starts: at the top of the street in front. */
  private level(pts: THREE.Vector2[], low = false) {
    return low ? Math.min(...pts.map((p) => this.survey(p.x, p.y).y)) + 0.12 : streetLevel(this.measure, pts)
  }

  /** What a building looks like: its own record, or the look of its street with the storeys the map gives it. */
  look(pts: THREE.Vector2[], h: number): { look: Look; parts: Part[]; low?: boolean; round?: boolean; high?: number } | null {
    const own = this.record(pts)
    if (own) return { look: this.roofed({ ...this.town.looks[own.like], ...own }, pts, !!own.roof), parts: own.parts ?? [], low: own.low, round: own.round }
    const m = pts.reduce((sum, p) => sum.addScaledVector(p, 1 / pts.length), new THREE.Vector2())
    const s = this.survey(m.x, m.y)
    if (s.away > FAR) return null
    const c = this.course.at(s.progress)
    const side = c.dx * (m.y - c.z) - c.dz * (m.x - c.x) < 0 ? -1 : 1
    const lap = s.progress * 100
    const street = this.town.streets.find((t) => lap >= t.from && lap <= t.to && (!t.side || t.side === side) && s.away < (t.deep ?? Infinity) && (!t.within || (m.x >= t.within[0] && m.y >= t.within[1] && m.x <= t.within[2] && m.y <= t.within[3])))
    if (!street) return null
    // The same house gets the same look every time, whatever else is on the map.
    const roll = random(Math.abs(Math.round(m.x * 7 + m.y * 13)) + 1)
    const look = this.town.looks[street.looks[Math.floor(roll() * street.looks.length)]]
    const wall = street.walls ? street.walls[Math.floor(roll() * street.walls.length)] : look.wall
    const high = street.least ? Math.max(h, street.least[0] + roll() * (street.least[1] - street.least[0])) : h
    return { look: this.roofed({ ...look, wall, rows: stacked(look.rows, high) }, pts), parts: [], high }
  }

  private roofed(look: Look, pts: THREE.Vector2[], known = false): Look {
    const { roofs } = this.town
    if (known || !roofs || look.roof.form !== 'flat' || look.finish === 'panels' || look.rows.reduce((sum, r) => sum + r.h, 0) > OLD) return look
    const roof = roofs[Math.floor(random(Math.abs(Math.round(pts[0].x * 5 + pts[0].y * 11)) + 3)() * roofs.length)]
    return roof ? { ...look, roof } : look
  }

  /** Gives the buildings of the map their real heights, before anything is measured against them. */
  claim(blocks: Block[]) {
    for (const b of blocks) {
      const own = this.record(b.pts)
      if (!own) {
        b.h = this.look(b.pts, b.h)?.high ?? b.h
        continue
      }
      const rows = own.rows ?? this.town.looks[own.like].rows
      b.h = this.level(b.pts, own.low) - b.base + rows.reduce((sum, r) => sum + r.h, 0)
    }
  }

  /** Builds one house. Returns false if it is left to the plain buildings. */
  add(b: { pts: THREE.Vector2[]; h: number; away?: number[] }, neighbours: Block[]): boolean {
    if (this.town.without?.some(([x, z]) => inside(b.pts, x, z))) return true
    const found = this.look(b.pts, b.h)
    if (!found) return false
    const { look, parts, low, round } = found
    const pts = tidy(b.pts, 0.45)
    const near = b.away ? Math.min(...b.away) : 999
    const level = this.level(pts, low)
    this.mason.bright = { day: 0.6, dusk: 0.56, night: 0.3 }[this.theme.sky] * nightFade(this.theme, near)
    const box = new THREE.Box2().setFromPoints(pts).expandByScalar(1)
    const { min, max } = box
    const beside = neighbours.filter(({ box: { min: a, max: z }, pts: other }) => a.x <= max.x && z.x >= min.x && a.y <= max.y && z.y >= min.y && other !== b.pts)
    // Seen from further off, every wall of a house looks at the same stretch of road.
    const m = box.getCenter(new THREE.Vector2())
    this.mason.house(m.x, m.y, m.distanceTo(max))
    const road = near > 28 ? this.course.at(this.survey(m.x, m.y).progress) : null
    const judge = (x: number, z: number, nx: number, nz: number) => {
      const [ox, oz] = [x + nx * 0.9, z + nz * 0.9]
      const c = road ?? this.course.at(this.survey(x, z).progress)
      const long = Math.hypot(c.x - x, c.z - z) || 1
      const faces = ((c.x - x) * nx + (c.z - z) * nz) / long
      // The walls of its yards look at the road too, but the rest of the building stands before them.
      const behind = long > 14 && [4, 9, 16, 26].some((d) => d < long && inside(pts, x + ((c.x - x) / long) * d, z + ((c.z - z) / long) * d))
      // A house on the lower street would reach over the upper road with its balconies.
      const below = !!low && long < 11 && c.y > level + 4
      return { front: !below && (round || (long < 130 && !behind && faces > (long < 60 ? -0.35 : 0.1))), hidden: beside.some((n) => inside(n.pts, ox, oz)) }
    }
    const rich = near < NEAR || (parts.length > 0 && near < SEEN)
    const draw = () => this.mason.volume(look, pts, level, this.ground, judge, rich, (this.bays += 64))
    if (near > BEHIND && !rich) this.mason.trifle(draw)
    else draw()
    if (rich) for (const p of parts) this.part(look, p, pts, level)
    const creeper = this.record(b.pts)?.creeper
    if (creeper) this.mason.creeper(pts, creeper.from, creeper.to, level, creeper.high, creeper.greens)
    return true
  }

  /** The long walls. */
  addWalls() {
    for (const w of this.town.walls ?? []) {
      const look: Look = { ...this.town.looks[w.like], ...w }
      const line = w.path.map(([x, z]) => new THREE.Vector2(x, z))
      const across = line.map((_, i) => {
        const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]
        return new THREE.Vector2(a.y - b.y, b.x - a.x).normalize().multiplyScalar(w.thick / 2)
      })
      const pieces = line.slice(1).map((q, i) => {
        const [p, m, n] = [line[i], across[i], across[i + 1]]
        const pts = [p.clone().add(m), q.clone().add(n), q.clone().sub(n), p.clone().sub(m)]
        if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse()
        return { pts, level: (this.ground(p.x, p.y) + this.ground(q.x, q.y)) / 2, way: q.clone().sub(p).normalize() }
      })
      this.mason.bright = { day: 0.6, dusk: 0.56, night: 0.3 }[this.theme.sky]
      for (const { pts, level, way } of pieces) {
        this.mason.house(pts[0].x, pts[0].y, pts[0].distanceTo(pts[2]))
        this.mason.volume(look, pts, level, this.ground, (x, z, nx, nz) => {
          const road = this.course.at(this.survey(x, z).progress)
          return { front: (road.x - x) * nx + (road.z - z) * nz > 0, hidden: Math.abs(nx * way.x + nz * way.y) > 0.6 }
        }, true, 0)
      }
      for (const p of w.parts ?? []) {
        const on = new THREE.Vector2(p.on[0], p.on[1])
        const { pts, level } = pieces.reduce((a, b) => (off(b.pts, on) < off(a.pts, on) ? b : a))
        this.part(look, p, pts, level)
      }
    }
  }

  /** Adds something to a building that is already there. */
  private part(look: Look, p: Part, pts: THREE.Vector2[], level: number) {
    const { from = 0, wide, sides, out = sides ? wide * 0.35 : 0.5, deep = sides ? wide : 3 } = p
    const [spot, way] = anchor(pts, p.on, true, !sides && deep >= 6 ? wide / 2 - out : 0)
    const start = level + look.rows.slice(0, from).reduce((sum, r) => sum + r.h, 0)
    const [x, z] = [spot.x + way.x * (out - deep / 2), spot.y + way.y * (out - deep / 2)]
    const mine: Look = { ...look, top: undefined, ...p, rows: p.rows ?? (p.gable && from >= look.rows.length ? [] : look.rows.slice(from)), roof: p.roof ?? { form: 'flat' }, cornice: p.cornice ?? look.cornice }
    let top = start
    if (mine.rows.length) {
      const ring = sides
        ? Array.from({ length: sides }, (_, k) => {
          const a = Math.atan2(way.y, way.x) + ((k + 0.5) / sides) * Math.PI * 2
          return new THREE.Vector2(x + (Math.cos(a) * wide) / 2, z + (Math.sin(a) * wide) / 2)
        })
        : [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => new THREE.Vector2(x - (way.y * s * wide) / 2 + (way.x * t * deep) / 2, z + (way.x * s * wide) / 2 + (way.y * t * deep) / 2))
      if (THREE.ShapeUtils.isClockWise(ring)) ring.reverse()
      const floating = from > 0
      const roofed = from >= look.rows.length
      top = this.mason.volume(mine, ring, start, this.ground, (mx, mz, nx, nz, half) => ({ front: true, hidden: !roofed && [-0.9, 0, 0.9].every((f) => inside(pts, mx - nz * half * f, mz + nx * half * f)) }), true, (this.bays += 64), floating)
      if (sides && floating && !roofed) this.mason.volume({ ...mine, rows: [], cornice: 0, wall: mine.trim, roof: { form: 'cone', h: -wide * 0.5, color: mine.wall, finish: 'render' } }, ring, start, this.ground, () => ({ front: false, hidden: true }), false, 0, true)
    }
    if (p.flag) this.mason.flag(x, z, top, 6, p.flag)
    if (p.gable) this.mason.gable(mine, spot.x + way.x * (mine.rows.length ? out : p.out ?? 0), spot.y + way.y * (mine.rows.length ? out : p.out ?? 0), way.x, way.y, top, wide, p.gable[1], p.gable[0])
  }

  /** The houses further off, in the look of the street they are nearest to. */
  addFar(far: Surroundings, free: (x: number, z: number) => boolean) {
    const box = new THREE.Box2()
    const m = new THREE.Vector2()
    // They stand behind the houses by the road, and so do their shadows.
    this.mason.trifle(() => far.buildings.forEach(({ p, h, b = 0 }) => {
      const pts = outline(p)
      if (b || pts.length < 3) return
      box.setFromPoints(pts).getCenter(m)
      if (!free(m.x, m.y) || (this.survey(m.x, m.y).away > FAR && !this.town.without?.some(([x, z]) => inside(pts, x, z)))) return
      if (this.add({ pts, h, away: [NEAR + 1] }, [])) this.done.add(`${Math.round(m.x)},${Math.round(m.y)}`)
    }))
  }

  /** Whether a house with its middle here is already built. */
  has(x: number, z: number) {
    return this.done.has(`${Math.round(x)},${Math.round(z)}`)
  }

  /** Where people can stand on what is built. */
  get ledges() {
    return this.mason.ledges
  }

  get triangles() {
    return this.solid.triangles + this.open.triangles
  }

  /** All that is built: what is solid, and what has holes to look through if anything has. */
  shapes() {
    return [this.solid.build(), ...(this.open.triangles ? [this.open.build()] : [])]
  }

  /** `land` has the picture from above, which gives flat roofs their colours. `look` picks what is drawn for a camera. */
  meshes(wet: { value: number }, land?: Pick<GroundLook, 'photo' | 'photoArea'>) {
    const { solid, open, texture } = frontMaterials(this.theme, wet, this.mason.pictures, land)
    const all = [this.solid.mesh(solid), ...(this.open.triangles ? [this.open.mesh(open)] : [])]
    return { meshes: all.map((m) => m.mesh), texture, look: (camera: THREE.Vector3) => all.forEach((m) => m.near.look(camera)) }
  }
}

const off = (pts: THREE.Vector2[], p: THREE.Vector2) => p.distanceTo(anchor(pts, [p.x, p.y], false)[0])

/** The nearest place on an outline, and the way out of the wall there. At a corner it is the way between its two walls. */
export function anchor(pts: THREE.Vector2[], [x, z]: Spot, corners = true, along = 0): [THREE.Vector2, THREE.Vector2] {
  const at = new THREE.Vector2(x, z)
  let best = { far: Infinity, spot: at, way: new THREE.Vector2(1, 0) }
  const ways = pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length]
    return new THREE.Vector2(q.y - p.y, p.x - q.x).normalize()
  })
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length]
    const f = THREE.MathUtils.clamp((at.x - p.x) * (q.x - p.x) + (at.y - p.y) * (q.y - p.y), 0, p.distanceToSquared(q)) / (p.distanceToSquared(q) || 1)
    const spot = p.clone().lerp(q, f)
    const far = spot.distanceTo(at)
    if (far < best.far) best = { far, spot, way: ways[i] }
  })
  const corner = !corners ? -1 : pts.findIndex((p) => p.distanceTo(best.spot) < 2.5)
  if (corner >= 0) {
    const [one, two] = [ways[corner], ways[(corner + pts.length - 1) % pts.length]]
    if (along) {
      // A square tower stands in line with the longer wall, and over the corner.
      const [next, last] = [pts[(corner + 1) % pts.length], pts[(corner + pts.length - 1) % pts.length]]
      const [other, side] = pts[corner].distanceTo(next) > pts[corner].distanceTo(last) ? [next, one] : [last, two]
      return [pts[corner].clone().addScaledVector(other.clone().sub(pts[corner]).normalize(), along), side.clone()]
    }
    const way = one.clone().add(two)
    if (way.length() > 0.4) return [pts[corner].clone(), way.normalize()]
  }
  return [best.spot, best.way]
}

export type { Look, Roof, Row, P3 }
