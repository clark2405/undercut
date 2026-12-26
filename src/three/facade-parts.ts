import * as THREE from 'three'
import { BANDED, type Finish, isOpen, ROOFED, surfaceOf, type Window } from './facade-look'
import { inside } from './mesh'
import { random } from './textures'

export type P3 = readonly [number, number, number]

/** One storey of a front. */
export interface Row {
  /** The picture in every bay of it. */
  w: Window
  /** Its height in metres. */
  h: number
  /** Other pictures for some bays, read from both ends towards the middle: `['door']` puts doors at the ends. */
  ends?: Window[]
  /** Another picture for the bay, or bays, in the middle. */
  middle?: Window
  /** Another picture for every nth bay. */
  every?: [n: number, w: Window]
  finish?: Finish
  /** A colour of its own for the wall. */
  wall?: string
  /** A moulding along the top of the storey. */
  course?: boolean
  /** Flat pillars, or round columns, between the bays. Broad and slim ones are flat with leaves at their heads. */
  posts?: 'flat' | 'round' | 'broad' | 'slim'
  balcony?: Balcony
  /** Lamps on iron arms along the wall: one in every so many bays. */
  lamps?: number
  /** For the pictures that are cut out: how many metres the real wall stands back, and what it shows. */
  deep?: number
  behind?: Window
}

export interface Balcony {
  /** One in every so many bays. Left out, there is one long balcony. */
  every?: number
  /** Which bay the first one is at, from the left. */
  from?: number
  /** Width in bays. */
  wide?: number
  sort?: 'iron' | 'stone' | 'glazed'
  out?: number
  /** People stand on it during the race. Without this only some of those by the road have any. */
  people?: boolean
}

export interface Roof {
  form: 'flat' | 'mansard' | 'hip' | 'dome' | 'onion' | 'bell' | 'cone'
  h?: number
  color?: string
  finish?: Finish
  /** Dormers in the slope: one in every so many bays. */
  dormers?: number
  /** How far the slope leans back, in metres. */
  lean?: number
  /** Only the slope is metal: what lies flat between the slopes is a deck in the colours it has from above, with stair heads and air plant on it. */
  deck?: boolean
  /** A spike on top, in metres. */
  spike?: number
}

/** All that is said about how a building looks. `facades.ts` explains how to fill it in. */
export interface Look {
  /** Width of one bay, from window to window. */
  bay: number
  /** From the ground up. */
  rows: Row[]
  wall: string
  trim: string
  frame: string
  finish: Finish
  /** How far the cornice stands out, in metres. 0 for none. */
  cornice: number
  /** What stands on the edge of the roof. */
  top?: 'plain' | 'posts' | 'merlons' | 'teeth' | 'spikes' | 'blocks'
  topHigh?: number
  roof: Roof
  /** Walls that no street sees: the picture for every storey. */
  back?: Window
  /** The side walls of a house by the road have the windows of its front as well. */
  flanks?: boolean
}

/** What is known about each corner, and how many numbers that takes. */
const CORNER = [['position', 3], ['normal', 3], ['color', 3], ['uv', 2], ['kind', 3], ['spot', 3]] as const
const WIDE = CORNER.reduce((sum, [, n]) => sum + n, 0)

/** Triangles as numbers of their corners. */
class Faces {
  private data = new Uint32Array(3 * 4096)
  length = 0

  add(a: number, b: number, c: number) {
    if (this.length === this.data.length) {
      const more = new Uint32Array(this.length * 2)
      more.set(this.data)
      this.data = more
    }
    this.data[this.length++] = a
    this.data[this.length++] = b
    this.data[this.length++] = c
  }

  get list() {
    return this.data.subarray(0, this.length)
  }
}

/** Collects the faces of the fronts, with all that their material wants to know. */
export class Sheet {
  /** All corners one after the other, in an array that doubles when it is full: lists of numbers this long are slow to grow and to copy. */
  private data = new Float32Array(WIDE * 4096)
  private count = 0
  /** Faces that only throw a shadow: one for a whole wall, however many it is drawn with. */
  private shade = new Faces()
  private index = new Faces()
  private fine = new Faces()
  /** Set before drawing: colours, the picture, and how bright it all is. */
  wall = new THREE.Color()
  trim = 0
  frame = 0
  bright = 1
  surface = 0

  /** Set while drawing what is too small to be missed in the shadow of a building. */
  small = false
  /** Set while drawing what nobody sees, and which only throws a shadow. */
  unseen = false
  /** Set while drawing what stands out from a wall, which is only there when the camera is near. */
  loose = false
  /** Everything that stands out from walls, one house after another: what is seen, and what throws a shadow. */
  private readonly relief = { seen: new Faces(), shade: new Faces() }
  private readonly lumps: Lump[] = []

  get triangles() {
    return (this.index.length + this.fine.length + this.relief.seen.length) / 3
  }

  /** What is drawn from now on stands out from a house here, which reaches this far. */
  lump(x: number, z: number, r: number) {
    this.lumps.push({ x, z, r, seen: this.relief.seen.length, shade: this.relief.shade.length })
  }

  private face(a: number, b: number, c: number) {
    if (!this.loose) return (this.unseen ? this.shade : this.small ? this.fine : this.index).add(a, b, c)
    if (!this.unseen) this.relief.seen.add(a, b, c)
    if (this.unseen || !this.small) this.relief.shade.add(a, b, c)
  }

  private corner(p: P3, nx: number, ny: number, nz: number, u: number, v: number, s: number, t: number) {
    let i = this.count * WIDE
    if (i === this.data.length) {
      const more = new Float32Array(i * 2)
      more.set(this.data)
      this.data = more
    }
    const { data, wall } = this
    data[i++] = p[0]
    data[i++] = p[1]
    data[i++] = p[2]
    data[i++] = nx
    data[i++] = ny
    data[i++] = nz
    data[i++] = wall.r
    data[i++] = wall.g
    data[i++] = wall.b
    data[i++] = u
    data[i++] = v
    data[i++] = this.surface
    data[i++] = this.trim
    data[i++] = this.frame
    data[i++] = s
    data[i++] = t
    data[i] = this.bright
    return this.count++
  }

  /** Corners in order: low left, low right, top right, top left. The cell is what part of the picture shows, the spot is in metres. */
  quad(a: P3, b: P3, c: P3, d: P3, cell: readonly [u0: number, v0: number, u1: number, v1: number] = [0, 0, 1, 1], spot: readonly [s0: number, t0: number, s1: number, t1: number] = [0, 3, 1, 4]) {
    const [ux, uy, uz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const [vx, vy, vz] = [d[0] - b[0], d[1] - b[1], d[2] - b[2]]
    let [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
    const long = Math.hypot(nx, ny, nz) || 1
    ;[nx, ny, nz] = [nx / long, ny / long, nz / long]
    const i = this.corner(a, nx, ny, nz, cell[0], cell[1], spot[0], spot[1])
    this.corner(b, nx, ny, nz, cell[2], cell[1], spot[2], spot[1])
    this.corner(c, nx, ny, nz, cell[2], cell[3], spot[2], spot[3])
    this.corner(d, nx, ny, nz, cell[0], cell[3], spot[0], spot[3])
    this.face(i, i + 1, i + 2)
    this.face(i, i + 2, i + 3)
  }

  triangle(a: P3, b: P3, c: P3, spots: readonly number[] = [0, 3, 1, 3, 0, 4]) {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    let [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
    const long = Math.hypot(nx, ny, nz) || 1
    ;[nx, ny, nz] = [nx / long, ny / long, nz / long]
    const i = this.corner(a, nx, ny, nz, 0.5, 0.5, spots[0], spots[1])
    this.corner(b, nx, ny, nz, 0.5, 0.5, spots[2], spots[3])
    this.corner(c, nx, ny, nz, 0.5, 0.5, spots[4], spots[5])
    this.face(i, i + 1, i + 2)
  }

  /** All of it as one mesh, and what picks the part of it that is drawn for a camera. */
  mesh(material: THREE.Material) {
    const g = this.build()
    const mesh = new THREE.Mesh(g, material)
    const { seen, shade } = this.relief
    const fixed = [seen.length, seen.length + this.fine.length, seen.length + this.fine.length + this.index.length, seen.length + this.fine.length + this.index.length + this.shade.length] as const
    const near = new Near(g, this.lumps, seen.list, shade.list, fixed)
    mesh.onBeforeShadow = () => g.setDrawRange(...near.shadow)
    mesh.onAfterShadow = () => g.setDrawRange(...near.seen)
    return { mesh, near }
  }

  build() {
    const g = new THREE.BufferGeometry()
    const all = new THREE.InterleavedBuffer(this.data.subarray(0, this.count * WIDE), WIDE)
    let at = 0
    for (const [name, n] of CORNER) {
      g.setAttribute(name, new THREE.InterleavedBufferAttribute(all, n, at))
      at += n
    }
    // What is only seen comes first, then what is seen and throws a shadow, then what only throws one. So both are
    // one piece of the list, and what stands out from walls can come and go at both ends.
    const lists = [this.relief.seen, this.fine, this.index, this.shade, this.relief.shade]
    const index = new Uint32Array(lists.reduce((sum, l) => sum + l.length, 0))
    let n = 0
    for (const { list } of lists) {
      index.set(list, n)
      n += list.length
    }
    g.setIndex(new THREE.BufferAttribute(index, 1))
    g.setDrawRange(0, n - this.shade.length - this.relief.shade.length)
    return g
  }
}

/** What stands out from one house, and where its faces start among those of all houses. */
interface Lump {
  x: number
  z: number
  r: number
  seen: number
  shade: number
}

/** The colour of a flat roof when nothing is known about it. */
const GRAVEL = '#8d8b86'

/** How far off balconies, pillars and mouldings are still drawn. Beyond, the picture on the wall is enough. */
const REACH = 165

/** Keeps only the balconies and mouldings of the houses near the camera in the list of what is drawn. */
export class Near {
  private last = new THREE.Vector3(Infinity, 0, 0)
  private shown = ''
  private readonly lumps: { x: number; z: number; r: number; seen: Uint32Array; shade: Uint32Array }[]
  /** The pieces of the list that are drawn, and that throw shadows. */
  seen: [from: number, count: number]
  shadow: [from: number, count: number]

  /** `fixed` says where in the list the faces of the walls start, where those start and end that are seen and throw a shadow, and where the walls end. */
  constructor(private readonly geometry: THREE.BufferGeometry, lumps: readonly Lump[], seen: Uint32Array, shade: Uint32Array, private readonly fixed: readonly [number, number, number, number]) {
    this.lumps = lumps.map((l, i) => ({ x: l.x, z: l.z, r: l.r, seen: seen.slice(l.seen, lumps[i + 1]?.seen), shade: shade.slice(l.shade, lumps[i + 1]?.shade) })).filter((l) => l.seen.length + l.shade.length)
    this.seen = [0, fixed[2]]
    this.shadow = [fixed[1], fixed[3] + shade.length - fixed[1]]
  }

  look(camera: THREE.Vector3) {
    if (this.last.distanceTo(camera) < 8) return
    this.last.copy(camera)
    const near = this.lumps.filter((l) => Math.hypot(l.x - camera.x, l.z - camera.z) - l.r < REACH)
    const names = near.map((l) => this.lumps.indexOf(l)).join()
    if (names === this.shown) return
    this.shown = names
    const list = this.geometry.index!
    const all = list.array as Uint32Array
    const [walls, both, shade, end] = this.fixed
    let [from, to] = [walls, end]
    for (const l of near) {
      all.set(l.seen, (from -= l.seen.length))
      all.set(l.shade, to)
      to += l.shade.length
    }
    this.seen = [from, shade - from]
    this.shadow = [both, to - both]
    this.geometry.setDrawRange(...this.seen)
    if (from < walls) list.addUpdateRange(from, walls - from)
    if (to > end) list.addUpdateRange(end, to - end)
    if (near.length) list.needsUpdate = true
  }
}

/**
 * The ground floor of a street is never one shop after another: what stands in the place of the
 * plain picture when a record does not say more.
 */
const MIXED: Partial<Record<Window, Window[]>> = {
  shop: ['shop', 'awning', 'entry', 'shop', 'plinth', 'shutter', 'awning'],
  shopArch: ['shopArch', 'archDoor', 'shopArch', 'archAwning', 'shopArch', 'door'],
  fan: ['fan', 'fan', 'archDoor', 'fan', 'fan', 'archAwning'],
  pillars: ['pillars', 'awning', 'pillars', 'entry', 'shop', 'pillars'],
  stalls: ['stalls', 'stalls', 'archDoor', 'stalls', 'plinth'],
}

/** Colours by name, read once each: there are few of them and thousands of walls. */
const paints = new Map<string, { color: THREE.Color; hex: number }>()
function paintOf(name: string) {
  let paint = paints.get(name)
  if (!paint) {
    const color = new THREE.Color(name)
    paints.set(name, (paint = { color, hex: color.getHex() }))
  }
  return paint
}

/** A stretch of wall without a sharp corner in it. Bays run on through slight bends. */
export interface Run {
  /** Numbers of its corners in the ring, one more than it has walls. */
  corners: number[]
  /** How far along each corner is, in metres. */
  along: number[]
  long: number
  /** Whether a street sees it, and whether a neighbour hides it. */
  front: boolean
  hidden: boolean
}

/** Whether a street sees a wall, and whether something hides it. It is given its middle, the way out, and half its length. */
export type Judge = (x: number, z: number, nx: number, nz: number, half: number) => { front: boolean; hidden: boolean }

/** A closed outline that knows which way is out, at the corners as well. */
export class Ring {
  readonly out: THREE.Vector2[]

  /** The outline runs so that the outside is on the same side everywhere, as `outline()` in mesh.ts gives it. */
  constructor(readonly pts: THREE.Vector2[]) {
    const n = pts.length
    const normal = pts.map((p, i) => {
      const q = pts[(i + 1) % n]
      return new THREE.Vector2(q.y - p.y, p.x - q.x).normalize()
    })
    this.out = pts.map((_, i) => {
      const [a, b] = [normal[(i + n - 1) % n], normal[i]]
      const m = a.clone().add(b)
      if (m.length() < 0.35) return b.clone()
      m.normalize()
      return m.multiplyScalar(Math.min(2, 1 / Math.max(0.3, m.dot(b))))
    })
  }

  /** Cuts it into runs at corners sharper than about 35 degrees. */
  runs(judge: Judge): Run[] {
    const { pts } = this
    const n = pts.length
    const way = pts.map((p, i) => Math.atan2(pts[(i + 1) % n].y - p.y, pts[(i + 1) % n].x - p.x))
    const sharp = way.map((a, i) => Math.cos(a - way[(i + n - 1) % n]) < 0.82)
    let first = sharp.indexOf(true)
    if (first < 0) first = 0
    const runs: Run[] = []
    for (let k = 0; k < n; k++) {
      const i = (first + k) % n
      const j = (i + 1) % n
      const long = pts[i].distanceTo(pts[j])
      if (!k || sharp[i]) runs.push({ corners: [i], along: [0], long: 0, front: false, hidden: false })
      const run = runs[runs.length - 1]
      run.long += long
      run.corners.push(j)
      run.along.push(run.long)
    }
    for (const run of runs) {
      // The middle of its longest wall speaks for all of it.
      let k = 0
      for (let i = 1; i + 1 < run.along.length; i++) if (run.along[i + 1] - run.along[i] > run.along[k + 1] - run.along[k]) k = i
      const [p, q] = [pts[run.corners[k]], pts[run.corners[k + 1]]]
      const long = p.distanceTo(q) || 1
      Object.assign(run, judge((p.x + q.x) / 2, (p.y + q.y) / 2, (q.y - p.y) / long, (p.x - q.x) / long, long / 2))
      // Something round is hidden only if all of it is.
      if (runs.length === 1) run.hidden = run.hidden && run.corners.every((c) => judge(pts[c].x, pts[c].y, this.out[c].x, this.out[c].y, 0).hidden)
    }
    return runs
  }

  /** The point `s` metres along a run and `out` metres in front of the wall. */
  at(run: Run, s: number, out: number): THREE.Vector2 {
    let k = 0
    while (k + 2 < run.along.length && run.along[k + 1] < s) k++
    const [a, b] = [run.corners[k], run.corners[k + 1]]
    const f = (s - run.along[k]) / (run.along[k + 1] - run.along[k] || 1)
    const [p, q, m, o] = [this.pts[a], this.pts[b], this.out[a], this.out[b]]
    return new THREE.Vector2(p.x + m.x * out + (q.x + o.x * out - p.x - m.x * out) * f, p.y + m.y * out + (q.y + o.y * out - p.y - m.y * out) * f)
  }

  /** The same outline moved in by some metres, or as it is where it would fold over itself. */
  inset(by: number): THREE.Vector2[] {
    const moved = this.pts.map((p, i) => p.clone().addScaledVector(this.out[i], -by))
    const [was, is] = [this.pts, moved].map((p) => THREE.ShapeUtils.area(p))
    return is * was > 0 && Math.abs(is) < Math.abs(was) && Math.abs(is) > Math.abs(was) * 0.2 ? moved : this.pts
  }
}

/** Leaves out corners that hardly bend the outline, and walls too short to be one. */
export function tidy(pts: THREE.Vector2[], off = 0.3): THREE.Vector2[] {
  const out = pts.filter((p, i) => p.distanceTo(pts[(i + pts.length - 1) % pts.length]) > 0.25)
  for (let i = 0; i < out.length && out.length > 4; i++) {
    const [a, p, b] = [out[(i + out.length - 1) % out.length], out[i], out[(i + 1) % out.length]]
    const long = a.distanceTo(b) || 1
    if (Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / long < off && (p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y) > 0) out.splice(i--, 1)
  }
  return out.length > 2 ? out : pts
}

/** A place on a front where people can stand, as whoever looks at the house sees it: its left and right end, and the height over it. */
export interface Ledge {
  a: P3
  b: P3
  high: number
  /** Metres from there back to the wall. */
  back: number
  /** On the roof, behind its edge, instead of on a balcony. */
  roof: boolean
  /** People are known to stand there. */
  people?: boolean
  /** The outline of the house. */
  house: readonly THREE.Vector2[]
}

/** Draws whole buildings, storey by storey. `open` takes the faces with holes in them. */
export class Mason {
  /** Every picture in use, each with what the wall round it is made of. */
  readonly pictures = new Set<number>()

  constructor(private readonly solid: Sheet, private readonly open: Sheet) {}

  /** Every balcony and every flat roof that a street sees. */
  readonly ledges: Ledge[] = []

  private ledge(ring: Ring, run: Run, s0: number, s1: number, y: number, out: number, high: number, roof = false, people = false) {
    const cuts = [s0, ...run.along.filter((s) => s > s0 + 0.6 && s < s1 - 0.6), s1]
    for (let i = 0; i + 1 < cuts.length; i++) {
      const [b, a] = [ring.at(run, cuts[i] + 1e-4, out), ring.at(run, cuts[i + 1], out)]
      this.ledges.push({ a: [a.x, y, a.y], b: [b.x, y, b.y], high, back: out, roof, people, house: ring.pts })
    }
  }

  private set(look: Look, w: Window, finish: Finish, wall = look.wall, flag = 0) {
    const to = isOpen(w) ? this.open : this.solid
    to.surface = surfaceOf(w, finish)
    this.pictures.add(to.surface)
    to.surface += flag
    to.wall = paintOf(wall).color
    to.trim = paintOf(look.trim).hex
    to.frame = paintOf(look.frame).hex
    return to
  }

  /** Draws something that needs no shadow. */
  trifle(draw: () => void) {
    const was = this.solid.small
    this.solid.small = true
    draw()
    this.solid.small = was
  }

  /** Draws what stands out from a wall. */
  private relief(draw: () => void) {
    this.solid.loose = this.open.loose = true
    draw()
    this.solid.loose = this.open.loose = false
  }

  /** Starts a new house, for all that stands out from its walls. */
  house(x: number, z: number, r: number) {
    this.solid.lump(x, z, r)
    this.open.lump(x, z, r)
  }

  /** Draws something that is only there for its shadow. */
  private shade(draw: () => void) {
    this.solid.unseen = true
    draw()
    this.solid.unseen = false
  }

  set bright(v: number) {
    this.solid.bright = this.open.bright = v
  }

  /** Part of a run from s0 to s1, moved out by `out`, with a picture in every bay. `turn` counts bays for the lit windows. */
  private strip(to: Sheet, ring: Ring, run: Run, s0: number, s1: number, y0: number, y1: number, out: number, bay: number, foot: number, v: readonly [number, number] = [0, 1], turn = 0, lean = 0) {
    const cuts = [s0, ...run.along.filter((s) => s > s0 + 0.02 && s < s1 - 0.02), s1]
    for (let i = 0; i + 1 < cuts.length; i++) {
      // Just inside each stretch, so that a bend belongs to the wall it is on.
      const [p, q] = [ring.at(run, cuts[i] + 1e-4, out), ring.at(run, cuts[i + 1], out)]
      const [r, t] = lean ? [ring.at(run, cuts[i] + 1e-4, out + lean), ring.at(run, cuts[i + 1], out + lean)] : [p, q]
      // The outline runs the other way round seen from outside, so left is at the far end.
      to.quad([q.x, y0, q.y], [p.x, y0, p.y], [r.x, y1, r.y], [t.x, y1, t.y],
        [turn - cuts[i + 1] / bay, v[0], turn - cuts[i] / bay, v[1]], [-cuts[i + 1], y0 - foot, -cuts[i], y1 - foot])
    }
  }

  /** A shelf wide enough for its shadow to be seen on the wall below. */
  private slab(look: Look, ring: Ring, run: Run, s0: number, s1: number, y: number, high: number, out: number) {
    this.trifle(() => this.shelf(look, ring, run, s0, s1, y, high, out))
    this.shade(() => {
      const [p, q, r, t] = [ring.at(run, s0, 0), ring.at(run, s1, 0), ring.at(run, s0, out), ring.at(run, s1, out)]
      this.set(look, 'blank', 'render').quad([q.x, y, q.y], [p.x, y, p.y], [r.x, y, r.y], [t.x, y, t.y])
    })
  }

  /** A shelf that runs along a wall: its underside and face, and its top where cameras look down on it. */
  private shelf(look: Look, ring: Ring, run: Run, s0: number, s1: number, y: number, high: number, out: number, from = 0, ends = false, top = true) {
    const to = this.set(look, 'trim', 'render')
    const cuts = [s0, ...run.along.filter((s) => s > s0 + 0.02 && s < s1 - 0.02), s1]
    for (let i = 0; i + 1 < cuts.length; i++) {
      const [a, b] = [cuts[i] + 1e-4, cuts[i + 1]]
      const [p, q, r, t] = [ring.at(run, a, from), ring.at(run, b, from), ring.at(run, a, out), ring.at(run, b, out)]
      to.quad([t.x, y, t.y], [r.x, y, r.y], [r.x, y + high, r.y], [t.x, y + high, t.y])
      to.quad([q.x, y, q.y], [p.x, y, p.y], [r.x, y, r.y], [t.x, y, t.y])
      if (top) to.quad([t.x, y + high, t.y], [r.x, y + high, r.y], [p.x, y + high, p.y], [q.x, y + high, q.y])
    }
    if (!ends) return
    for (const s of [s0 + 1e-4, s1]) {
      const [p, r] = [ring.at(run, s, from), ring.at(run, s, out)]
      to.quad([p.x, y, p.y], [r.x, y, r.y], [r.x, y + high, r.y], [p.x, y + high, p.y])
    }
  }

  /** A pillar on the face of a wall. */
  private post(look: Look, ring: Ring, run: Run, s: number, y: number, high: number, sort: NonNullable<Row['posts']>, finish: Finish) {
    const round = sort === 'round'
    const [half, out] = { round: [0.27, 0.42], flat: [0.3, 0.2], broad: [0.5, 0.3], slim: [0.3, 0.24] }[sort]
    const leafy = sort === 'broad' || sort === 'slim'
    const to = this.set(look, round ? 'trim' : 'blank', round ? 'render' : finish, round ? undefined : look.trim)
    const [a, b] = [Math.max(0, s - half), Math.min(run.long, s + half)]
    const face = round ? [[a, 0], [a + 0.12, out * 0.8], [s, out], [b - 0.12, out * 0.8], [b, 0]] : [[a, 0], [a, out], [b, out], [b, 0]]
    const pts = face.map(([t, o]) => ring.at(run, t, o))
    for (let i = 0; i + 1 < pts.length; i++) {
      const [p, q] = [pts[i], pts[i + 1]]
      to.quad([q.x, y, q.y], [p.x, y, p.y], [p.x, y + high, p.y], [q.x, y + high, q.y], [0, 0, 1, 1], [0, 3, 0.6, 3 + high])
    }
    const [l, r] = [Math.max(0, a - 0.1), Math.min(run.long, b + 0.1)]
    if (!leafy) return this.shelf(look, ring, run, l, r, y + high - 0.42, 0.42, out + 0.12, 0, false, false)
    // A head that grows wider from the shaft up to the slab on it.
    const [low, tall] = [y + high - half * 0.9 - 0.6, half * 0.9 + 0.36]
    const head = this.set(look, 'capital', 'render')
    const [foot, top] = [[[a, 0], [a, out], [b, out], [b, 0]], [[l, 0], [l, out + 0.2], [r, out + 0.2], [r, 0]]].map((line) => line.map(([t, o]) => ring.at(run, t, o)))
    for (const i of [0, 1, 2]) {
      const [p, q, v, w] = [foot[i], foot[i + 1], top[i + 1], top[i]]
      head.quad([q.x, low, q.y], [p.x, low, p.y], [w.x, low + tall, w.y], [v.x, low + tall, v.y], i === 1 ? [0, 0, 1, 1] : [0, 0, 0.35, 1])
    }
    this.shelf(look, ring, run, Math.max(0, l - 0.06), Math.min(run.long, r + 0.06), y + high - 0.24, 0.24, out + 0.3, 0, false, false)
    this.shelf(look, ring, run, l, r, y, 0.5, out + 0.08, 0, false, false)
  }

  private balcony(look: Look, ring: Ring, run: Run, s0: number, s1: number, y: number, high: number, sort: 'iron' | 'stone' | 'glazed', out: number, people?: boolean) {
    this.slab(look, ring, run, s0, s1, y - 0.16, 0.2, out + 0.06)
    if (sort !== 'glazed') this.ledge(ring, run, s0 + 0.15, s1 - 0.15, y + 0.05, out * 0.6, high, false, people)
    // Brackets under both ends. A slab that runs on round the corner has none, where they would lean out like spikes.
    if (s0 > 0.25 && s1 < run.long - 0.25) for (const s of [s0 + 0.35, s1 - 0.35]) {
      const to = this.set(look, 'trim', 'render')
      const [p, q] = [ring.at(run, s, 0), ring.at(run, s, out * 0.75)]
      to.triangle([p.x, y - 0.16, p.y], [q.x, y - 0.16, q.y], [p.x, y - 0.85, p.y])
    }
    const picture: Window = sort === 'glazed' ? 'glazed' : sort === 'stone' ? 'posts' : 'rail'
    const to = this.set(look, picture, 'render')
    const top = y + (sort === 'glazed' ? high - 0.25 : 0.98)
    const bays = sort === 'glazed' ? 2.6 : 2
    this.strip(to, ring, run, s0, s1, y, top, out, (s1 - s0) / Math.max(1, Math.round((s1 - s0) / bays)), y - 3)
    for (const s of [s0 + 1e-4, s1]) {
      const [p, r] = [ring.at(run, s, 0), ring.at(run, s, out)]
      to.quad([p.x, y, p.y], [r.x, y, r.y], [r.x, top, r.y], [p.x, top, p.y], [0, 0, sort === 'glazed' ? 0.4 : 0.5, 1])
    }
    if (sort === 'glazed') this.shelf(look, ring, run, s0, s1, top, 0.22, out + 0.18, 0, true)
  }

  /** Which picture a bay shows. */
  static bay(row: Row, i: number, n: number): Window {
    const end = Math.min(i, n - 1 - i)
    if (row.middle && Math.abs(i - (n - 1) / 2) < 1 && n > 2) return row.middle
    if (row.ends && end < row.ends.length && n > row.ends.length * 2) return row.ends[end]
    if (row.every && (i - Math.floor(((n - 1) % row.every[0]) / 2)) % row.every[0] === 0) return row.every[1]
    return row.w
  }

  /** The picture of a bay in a street that people walk along, where houses share a kind of front but not every shop. */
  private static mixed(row: Row, i: number, n: number, seed: number): Window {
    const w = Mason.bay(row, i, n)
    const list = row.every || row.ends || row.middle ? undefined : MIXED[w]
    return list ? list[Math.floor(random((seed >> 6) * 31 + (i >> 1) + 7)() * list.length)] : w
  }

  /** A lamp with two globes on an iron arm. */
  private lamp(look: Look, ring: Ring, run: Run, s: number, y: number) {
    const iron = this.set(look, 'blank', 'render', '#2a2620')
    const [p, q] = [ring.at(run, s, 0), ring.at(run, s, 0.95)]
    for (const [y0, y1] of [[y, y + 0.09], [y - 0.55, y - 0.02]]) iron.quad([p.x, y0, p.y], [q.x, y0 + (y1 - y0) * 0.8, q.y], [q.x, y1, q.y], [p.x, y1 - (y0 < y ? 0.4 : 0), p.y])
    const [l, r] = [ring.at(run, Math.max(0, s - 0.5), 0.9), ring.at(run, Math.min(run.long, s + 0.5), 0.9)]
    iron.quad([l.x, y, l.y], [r.x, y, r.y], [r.x, y + 0.09, r.y], [l.x, y + 0.09, l.y])
    const glass = this.set(look, 'blank', 'render', '#f2ead2')
    for (const m of [l, r]) for (let k = 0; k < 4; k++) {
      const [a, b] = [(k / 4) * Math.PI * 2, ((k + 1) / 4) * Math.PI * 2]
      const at = (t: number): P3 => [m.x + Math.cos(t) * 0.24, y + 0.32, m.y + Math.sin(t) * 0.24]
      glass.triangle(at(a), at(b), [m.x, y + 0.6, m.y])
      glass.triangle(at(b), at(a), [m.x, y + 0.07, m.y])
    }
  }

  /**
   * Creeper over part of a wall, from one place along the outline to another: a loose skin with an
   * uneven edge, and tufts of leaves that stand out from it.
   */
  creeper(pts: THREE.Vector2[], from: readonly [number, number], to: readonly [number, number], y: number, high: number, greens: readonly string[]) {
    const ring = new Ring(pts)
    const [whole] = [{ corners: [...pts.keys(), 0], along: [0], long: 0, front: true, hidden: false } as Run]
    pts.forEach((p, i) => whole.along.push((whole.long += p.distanceTo(pts[(i + 1) % pts.length]))))
    const nearest = ([x, z]: readonly [number, number]) => {
      let [best, at] = [Infinity, 0]
      for (let s = 0; s < whole.long; s += 0.25) {
        const d = ring.at(whole, s, 0).distanceToSquared(new THREE.Vector2(x, z))
        if (d < best) [best, at] = [d, s]
      }
      return at
    }
    let [s0, s1] = [nearest(from), nearest(to)]
    if (Math.abs(s1 - s0) > whole.long / 2) s0 < s1 ? (s0 += whole.long) : (s1 += whole.long)
    if (s0 > s1) [s0, s1] = [s1, s0]
    const [n, m] = [Math.ceil((s1 - s0) / 1.15), Math.ceil(high / 1.15)]
    const next = random(77)
    const wave = (a: number, b: number) => Math.sin(a * 0.9 + 1) * Math.cos(b * 0.7) * 0.5 + Math.sin(a * 0.37 + b * 0.53) * 0.5
    // How high it has climbed in each column.
    const tall = Array.from({ length: n + 1 }, (_, i) => m * (0.9 + 0.06 * Math.sin(i * 0.8 + 0.6) + 0.04 * Math.sin(i * 2.3)) * Math.min(1, 0.62 + Math.min(i, n - i) * 0.19))
    /** A place in the skin: how far along and up, in steps of it. It lies close to the wall at its edges. */
    const spot = (i: number, j: number, more = 0): P3 => {
      const [a, up] = [Math.min(n, Math.max(0, i)), tall[Math.min(n, Math.max(0, Math.round(i)))]]
      const thick = Math.min(1, 0.25 + Math.min(a, n - a, Math.max(0, up - j)) * 0.4)
      const p = ring.at(whole, (((s0 + ((s1 - s0) * i) / n) % whole.long) + whole.long) % whole.long, 0.12 + (0.5 + 0.34 * wave(i, j)) * thick + more)
      return [p.x, y + (high * j) / m, p.y]
    }
    const grid = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 2 }, (_, j) => spot(i, Math.min(j, tall[i]))))
    const look: Look = { bay: 1, rows: [], wall: greens[0], trim: greens[0], frame: greens[0], finish: 'leaves', cornice: 0, roof: { form: 'flat' } }
    const green = (w: Window) => this.set(look, w, 'leaves', greens[Math.floor(next() * greens.length)])
    for (let i = 0; i < n; i++) for (let j = 0; j < Math.max(tall[i], tall[i + 1]); j++) {
      green('blank').quad(grid[i + 1][j], grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], [0, 0, 1, 1], [i * 1.15, j * 1.15 + 3, (i + 1) * 1.15, (j + 1) * 1.15 + 3])
    }
    // Tufts lie over all of it, and closer together along its edge, where they hide how it is cut.
    const tuft = (i: number, j: number, size: number) => {
      const [turn, lift] = [(next() - 0.5) * 1.6, 0.1 + next() * 0.16]
      const [c, s] = [Math.cos(turn) * size, Math.sin(turn) * size]
      const at = (u: number, v: number) => spot(i + u * c - v * s, j + u * s + v * c, lift + (v < 0 ? 0.12 : 0))
      const u = next() < 0.5 ? [0, 1] : [1, 0]
      green('ivy').quad(at(1, -1), at(-1, -1), at(-1, 1), at(1, 1), [u[0], 0, u[1], 1], [i, 4 + j, i + 1, 5 + j])
    }
    for (let i = 0; i < n; i++) {
      for (let j = 0.5; j < tall[i]; j += 1.7) tuft(i + next(), j + next() * 0.8, 0.9 + next() * 0.5)
      for (const f of [0.1, 0.6]) tuft(i + f, tall[i] + (tall[i + 1] - tall[i]) * f - 0.1, 0.8 + next() * 0.45)
    }
    for (const [i, up] of [[0, tall[0]], [n, tall[n]]]) for (let j = 0; j < up; j += 0.6) tuft(i, j + next() * 0.4, 0.75 + next() * 0.4)
  }

  /** One storey of one run. */
  private storey(look: Look, ring: Ring, run: Run, row: Row, y: number, level: number, turn: number, rich: boolean) {
    const n = Math.max(1, Math.round(run.long / look.bay))
    const wide = run.long / n
    const narrow = run.long < look.bay * 0.55
    const finish = row.finish ?? look.finish
    const y1 = y + row.h
    let from = 0
    while (from < n) {
      const pick = (i: number) => (rich ? Mason.mixed(row, i, n, turn) : Mason.bay(row, i, n))
      const w = narrow ? 'blank' : pick(from)
      let to = from + 1
      while (to < n && (narrow || pick(to) === w)) to++
      const [s0, s1] = [from * wide, to * wide]
      this.strip(this.set(look, w, finish, row.wall, finish === 'lime' || narrow ? 0 : BANDED), ring, run, s0, s1, y, y1, 0, wide, level, [0, 1], turn)
      if (isOpen(w)) {
        // The real wall stands back behind the open front, with a floor and a ceiling between.
        const deep = row.deep ?? 2
        this.strip(this.set(look, row.behind ?? 'bare', finish, row.wall), ring, run, s0, s1, y, y1, -deep, wide, level, [0, 1], turn)
        const slab = this.set(look, 'blank', 'render', row.wall)
        // Both follow the wall round its corners.
        const cuts = [s0, ...run.along.filter((s) => s > s0 + 0.01 && s < s1 - 0.01), s1]
        const rim = cuts.map((s, i) => [0, -deep].map((off) => ring.at(run, i ? s : s + 1e-4, off)))
        for (let i = 1; i < rim.length; i++) {
          const [[p, r], [q, t]] = [rim[i - 1], rim[i]]
          for (const h of [y + 0.02, y1 - 0.05]) slab.quad([q.x, h, q.y], [p.x, h, p.y], [r.x, h, r.y], [t.x, h, t.y])
        }
        for (const [a, b] of [rim[0], rim[rim.length - 1]]) slab.quad([a.x, y, a.y], [b.x, y, b.y], [b.x, y1, b.y], [a.x, y1, a.y])
      }
      from = to
    }
    if (rich) this.relief(() => this.dress(look, ring, run, row, y, n, wide, narrow, finish))
  }

  /** What stands out from one storey: its moulding, its pillars and its balconies. */
  private dress(look: Look, ring: Ring, run: Run, row: Row, y: number, n: number, wide: number, narrow: boolean, finish: Finish) {
    this.trifle(() => {
      if (row.course) this.shelf(look, ring, run, 0, run.long, y + row.h - 0.14, 0.26, 0.2, 0, false, false)
      if (row.posts && !narrow) for (let i = 0; i <= n; i++) this.post(look, ring, run, i * wide, y, row.h, row.posts, finish)
      if (row.lamps && !narrow) for (let i = 1; i < n; i += row.lamps) this.lamp(look, ring, run, i * wide, y + row.h - 1.1)
    })
    if (row.balcony && !narrow) {
      const { every, from: first, wide: bays = every ? 1 : n, sort = 'iron', out = sort === 'glazed' ? 1.25 : 0.95, people } = row.balcony
      const step = every ?? n
      const start = first ?? Math.floor(((n - bays) % step) / 2)
      for (let i = start; i + bays <= n; i += step) {
        const pad = bays === n ? 0.25 : wide * 0.1
        this.balcony(look, ring, run, i * wide + pad, (i + bays) * wide - pad, y + 0.05, row.h, sort, out, people)
      }
    }
  }

  /**
   * A whole building, or a part of one. `level` is where its ground floor starts, `ground` is the
   * land, and `rich` adds what stands out from the wall. Returns the height of its roof.
   */
  volume(look: Look, pts: THREE.Vector2[], level: number, ground: (x: number, z: number) => number, judge: Judge, rich: boolean, turn: number, floating = false): number {
    const ring = new Ring(pts)
    const runs = ring.runs(judge)
    const top = level + look.rows.reduce((sum, r) => sum + r.h, 0)
    for (const run of runs) {
      if (!floating && !run.hidden) this.trifle(() => this.foot(look, ring, run, level, ground, turn, rich))
      if (run.hidden) {
        this.strip(this.set(look, 'blank', look.finish), ring, run, 0, run.long, floating ? level : level - 3, top, 0, run.long, level)
        continue
      }
      const walls = () => {
        if (!run.front || !rich) return this.simple(look, ring, run, level, turn, rich && look.flanks)
        let y = level
        for (const row of look.rows) {
          this.storey(look, ring, run, row, y, level, turn, true)
          y += row.h
        }
      }
      // One face throws the shadow for all storeys, unless light falls in between pillars.
      if (this.solid.small || look.rows.length < 2 || look.rows.some((r) => isOpen(r.w))) walls()
      else {
        this.trifle(walls)
        this.shade(() => this.strip(this.set(look, 'blank', look.finish), ring, run, 0, run.long, level - 3, top + (look.top ? look.topHigh ?? 0.9 : 0.5), 0, run.long, level))
      }
      turn += Math.max(1, Math.round(run.long / look.bay))
    }
    this.trifle(() => this.crown(look, ring, runs, top, rich))
    this.roof(look, ring, runs, top, rich)
    if (floating) for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [])) this.set(look, 'blank', 'render').triangle([pts[a].x, level, pts[a].y], [pts[b].x, level, pts[b].y], [pts[c].x, level, pts[c].y])
    return top
  }

  /** Storeys alike are one face, which is all that is seen from far away or from behind. */
  private simple(look: Look, ring: Ring, run: Run, level: number, turn: number, dressed = false) {
    const n = Math.max(1, Math.round(run.long / look.bay))
    const narrow = run.long < look.bay * 0.55
    if (!run.front && !dressed) {
      const high = look.rows.reduce((sum, r) => sum + r.h, 0)
      const last = look.rows[look.rows.length - 1]
      this.strip(this.set(look, narrow ? 'blank' : look.back ?? (isOpen(last.w) ? 'bare' : last.w), look.finish, last.wall), ring, run, 0, run.long, level, level + high, 0, run.long / n, level, [0, look.rows.length], turn)
      return
    }
    let y = level
    for (let i = 0; i < look.rows.length;) {
      const row = look.rows[i]
      const show = (r: Row): Window => (narrow ? 'blank' : isOpen(r.w) ? 'porch' : dressed && r === look.rows[0] ? 'plinth' : r.w)
      let j = i + 1
      while (j < look.rows.length && show(look.rows[j]) === show(row) && Math.abs(look.rows[j].h - row.h) < 1 && look.rows[j].wall === row.wall) j++
      const high = look.rows.slice(i, j).reduce((sum, r) => sum + r.h, 0)
      this.strip(this.set(look, show(row), run.front || dressed ? (row.finish ?? look.finish) : look.finish, row.wall, dressed ? BANDED : 0), ring, run, 0, run.long, y, y + high, 0, run.long / n, level, [0, j - i], turn)
      y += high
      i = j
    }
  }

  /** From the ground floor down to the land. Where the street falls away far enough there is a storey under it. */
  private foot(look: Look, ring: Ring, run: Run, level: number, ground: (x: number, z: number) => number, turn: number, rich: boolean) {
    // Every bay is measured only where somebody can see how the street falls.
    const seen = rich && run.front && run.long >= look.bay
    const n = seen ? Math.max(1, Math.round(run.long / look.bay)) : 1
    const wide = run.long / n
    const land = Array.from({ length: n + 1 }, (_, i) => {
      const p = ring.at(run, i * wide, 0.5)
      return ground(p.x, p.y)
    })
    const low = Math.min(...land) - 1.5
    const finish = look.rows[0].finish ?? look.finish
    this.strip(this.set(look, 'blank', finish, look.rows[0].wall), ring, run, 0, run.long, low, level, 0, wide, level - 1)
    if (!seen) return
    for (let i = 0; i < n; i++) {
      const drop = level - Math.max(land[i], land[i + 1])
      if (drop < 2.4) continue
      const h = Math.min(drop, look.rows[0].h)
      this.strip(this.set(look, drop > 3 ? 'rect' : 'small', finish, look.rows[0].wall), ring, run, i * wide, (i + 1) * wide, level - h, level, 0.02, wide, level - h, [0, 1], turn + 40)
    }
  }

  /** The cornice, and what stands along the edge of the roof. */
  private crown(look: Look, ring: Ring, runs: Run[], y: number, rich: boolean) {
    const { cornice: out, top, topHigh = top === 'posts' ? 1 : 0.9 } = look
    for (const run of runs) {
      if (run.hidden) continue
      if (rich && run.front && look.roof.form === 'flat' && run.long > 5) this.ledge(ring, run, 1, run.long - 1, y + 0.05, -0.75, 3, true)
      if (out && rich && run.front) {
        this.relief(() => this.trifle(() => this.shelf(look, ring, run, 0, run.long, y - out * 0.95, out * 0.45, out * 0.45, 0, false, false)))
        this.slab(look, ring, run, 0, run.long, y - out * 0.5, out * 0.55, out)
      } else if (out && run.front) this.shelf(look, ring, run, 0, run.long, y - out * 0.6, out * 0.6, out * 0.8, 0, false, false)
      if (!top || top === 'plain' || !rich || !run.front) {
        if (top || look.roof.form === 'flat') this.strip(this.set(look, 'blank', 'render'), ring, run, 0, run.long, y, y + (top ? topHigh : 0.6), 0, 2, y - 3)
        continue
      }
      if (top === 'posts') {
        this.strip(this.set(look, 'posts', 'render'), ring, run, 0, run.long, y, y + topHigh, 0, 2, y - 3)
        const n = Math.max(1, Math.round(run.long / (look.bay * 2)))
        this.relief(() => this.trifle(() => {
          for (let i = 0; i <= n; i++) this.block(look, ring, run, (run.long * i) / n, y, 0.32, topHigh + 0.18, 0.3)
        }))
        continue
      }
      const step = { merlons: 1.45, teeth: 2.1, spikes: look.bay / 2, blocks: look.bay * 2 }[top]
      const n = Math.max(1, Math.round(run.long / step))
      if (top !== 'spikes') this.strip(this.set(look, 'blank', look.finish), ring, run, 0, run.long, y, y + 0.45, 0, 2, y - 3)
      for (let i = 0; i < n; i++) {
        const s = (run.long * (i + 0.5)) / n
        if (top === 'merlons') this.trifle(() => this.merlon(look, ring, run, s, y + 0.4, topHigh))
        else if (top === 'spikes') this.spike(look, ring, run, s, y, topHigh)
        else this.trifle(() => this.block(look, ring, run, s, y, top === 'teeth' ? 0.62 : 0.5, topHigh, top === 'teeth' ? 0.5 : 0.7))
      }
    }
  }

  private block(look: Look, ring: Ring, run: Run, s: number, y: number, half: number, high: number, deep: number) {
    const to = this.set(look, 'blank', look.finish === 'lime' ? 'lime' : 'render', look.finish === 'lime' ? undefined : look.trim)
    const [a, b] = [Math.max(0, s - half), Math.min(run.long, s + half)]
    const [p, q, r, t] = [ring.at(run, a, 0.05), ring.at(run, b, 0.05), ring.at(run, b, 0.05 - deep), ring.at(run, a, 0.05 - deep)]
    const ringed = [p, q, r, t]
    ringed.forEach((v, i) => {
      if (i === 2) return
      const w = ringed[(i + 1) % 4]
      to.quad([w.x, y, w.y], [v.x, y, v.y], [v.x, y + high, v.y], [w.x, y + high, w.y], [0, 0, 1, 1], [s, 3, s + 0.8, 3 + high])
    })
    to.quad([q.x, y + high, q.y], [p.x, y + high, p.y], [t.x, y + high, t.y], [r.x, y + high, r.y])
  }

  /** A tooth of a castle wall with a round top. */
  private merlon(look: Look, ring: Ring, run: Run, s: number, y: number, high: number) {
    const to = this.set(look, 'blank', look.finish)
    const half = 0.5
    const face = [[-half, 0], [-half, high - half], [-half * 0.6, high - half * 0.25], [0, high], [half * 0.6, high - half * 0.25], [half, high - half], [half, 0]]
    const [front, back] = [0.02, -0.45].map((o) => face.map(([t, h]): P3 => {
      const p = ring.at(run, Math.min(run.long, Math.max(0, s + t)), o)
      return [p.x, y + h, p.y]
    }))
    for (const f of [front, back]) {
      to.quad(f[0], f[6], f[5], f[1], [0, 0, 1, 1], [s, 6, s + 1, 6 + high])
      to.quad(f[1], f[5], f[4], f[2], [0, 0, 1, 1], [s, 7, s + 1, 7.5])
      to.triangle(f[2], f[4], f[3])
    }
    for (let i = 0; i + 1 < face.length; i++) to.quad(front[i], back[i], back[i + 1], front[i + 1], [0, 0, 1, 1], [s, 6, s + 0.5, 6.5])
  }

  private spike(look: Look, ring: Ring, run: Run, s: number, y: number, high: number) {
    const to = this.set(look, 'blank', 'render', look.trim)
    const [p, q, r] = [ring.at(run, Math.max(0, s - 0.3), 0.1), ring.at(run, Math.min(run.long, s + 0.3), 0.1), ring.at(run, s, -0.4)]
    const tip: P3 = [(p.x + q.x + r.x) / 3, y + high, (p.y + q.y + r.y) / 3]
    const [a, b, c]: P3[] = [p, q, r].map((v) => [v.x, y, v.y] as const)
    to.triangle(a, b, tip)
    to.triangle(b, c, tip)
    to.triangle(c, a, tip)
  }

  private roof(look: Look, ring: Ring, runs: Run[], y: number, rich: boolean) {
    const { form, h = 3, color = '#8b9096', finish = 'metal', lean = 1.6, dormers, spike = 0 } = look.roof
    const paint = () => this.set(look, 'blank', finish, color)
    if (form === 'mansard') {
      const upper = ring.inset(lean)
      const slope = upper === ring.pts ? 0 : -lean
      const flat = slope ? y + h : y + 0.05
      if (slope) {
        for (const run of runs) this.strip(paint(), ring, run, 0, run.long, y, flat, 0, run.long, y - 3, [0, 1], 0, slope)
        if (dormers && rich) for (const run of runs) {
          if (!run.front || run.hidden || run.long < look.bay) continue
          const n = Math.max(1, Math.round(run.long / look.bay / dormers))
          this.relief(() => {
            for (let i = 0; i < n; i++) this.dormer(look, ring, run, (run.long * (i + 0.5)) / n, y, Math.min(h * 0.78, 2.6), lean, color)
          })
        }
      }
      const metal = slope && !look.roof.deck
      this.lid(look, upper, flat, metal ? finish : 'gravel', metal ? color : GRAVEL)
      if (look.roof.deck && rich) this.trifle(() => this.clutter(look, upper, flat))
      return
    }
    if (form === 'flat' || form === 'hip') {
      if (form === 'hip') {
        const upper = ring.inset(lean)
        const flat = upper === ring.pts ? y + 0.05 : y + h
        if (upper !== ring.pts) for (const run of runs) {
          // Behind a parapet, or over the edge of the wall where there is none.
          const eave = look.top ? -0.3 : 0.35
          this.strip(paint(), ring, run, 0, run.long, y, flat, eave, run.long, y - 3, [0, 1], 0, -lean - eave)
        }
        this.lid(look, upper, flat, finish, color)
      } else this.lid(look, ring.pts, y + 0.03, 'gravel', color === '#8b9096' ? GRAVEL : color)
      return
    }
    // Something round on a tower: how wide it is at each height.
    const middle = ring.pts.reduce((m, p) => m.addScaledVector(p, 1 / ring.pts.length), new THREE.Vector2())
    const shape = {
      dome: [0, 0.2, 0.4, 0.58, 0.74, 0.87, 0.96, 1].map((f) => [Math.cos((f * Math.PI) / 2), Math.sin((f * Math.PI) / 2)]),
      onion: [[0.85, 0], [1.08, 0.18], [1.05, 0.36], [0.8, 0.55], [0.42, 0.72], [0.14, 0.86], [0.02, 1]],
      bell: [[1.08, 0], [0.92, 0.12], [0.8, 0.32], [0.72, 0.5], [0.52, 0.72], [0.2, 0.9], [0.03, 1]],
      cone: [[1.1, 0], [0.02, 1]],
    }[form]
    const n = ring.pts.length
    // A square tower gets a rounder top.
    const steps = n < 8 ? 2 : 1
    const rim = Array.from({ length: n * steps }, (_, k) => {
      const [p, q] = [ring.pts[Math.floor(k / steps)], ring.pts[(Math.floor(k / steps) + 1) % n]]
      return p.clone().lerp(q, (k % steps) / steps)
    })
    const to = paint()
    for (let i = 0; i + 1 < shape.length; i++) rim.forEach((p, k) => {
      const q = rim[(k + 1) % rim.length]
      const spot = ([r, up]: number[], v: THREE.Vector2): P3 => [middle.x + (v.x - middle.x) * r, y + up * h, middle.y + (v.y - middle.y) * r]
      to.quad(spot(shape[i], q), spot(shape[i], p), spot(shape[i + 1], p), spot(shape[i + 1], q), [0, 0, 1, 1], [k * 0.75, shape[i][1] * h + 3, (k + 1) * 0.75, shape[i + 1][1] * h + 3])
    })
    if (spike) this.pin(look, middle, y + h - 0.2, spike)
  }

  /** A thin spike with a ball on it. */
  private pin(look: Look, at: THREE.Vector2, y: number, high: number) {
    const to = this.set(look, 'blank', 'render', look.roof.color ?? '#8b9096')
    for (let k = 0; k < 3; k++) {
      const [a, b] = [(k / 3) * Math.PI * 2, ((k + 1) / 3) * Math.PI * 2]
      const r = Math.min(0.25, high * 0.06)
      to.triangle([at.x + Math.cos(a) * r, y, at.y + Math.sin(a) * r], [at.x + Math.cos(b) * r, y, at.y + Math.sin(b) * r], [at.x, y + high, at.y])
    }
  }

  private dormer(look: Look, ring: Ring, run: Run, s: number, y: number, high: number, lean: number, color: string) {
    const half = 0.85
    const [a, b] = [Math.max(0, s - half), Math.min(run.long, s + half)]
    const [p, q, r, t] = [ring.at(run, a, -0.15), ring.at(run, b, -0.15), ring.at(run, b, -lean), ring.at(run, a, -lean)]
    this.set(look, 'dormer', 'render').quad([q.x, y, q.y], [p.x, y, p.y], [p.x, y + high, p.y], [q.x, y + high, q.y])
    const to = this.set(look, 'blank', 'metal', color)
    for (const [v, w] of [[p, t], [q, r]]) to.triangle([v.x, y, v.y], [v.x, y + high, v.y], [w.x, y + high, w.y])
    to.quad([q.x, y + high, q.y], [p.x, y + high, p.y], [t.x, y + high + 0.1, t.y], [r.x, y + high + 0.1, r.y])
  }

  /** A flat roof. One that nobody gave a colour has the colours it has from above. */
  private lid(look: Look, pts: THREE.Vector2[], y: number, finish: Finish, color: string) {
    const to = this.set(look, 'blank', finish, color, color === GRAVEL ? ROOFED : 0)
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts, [])) {
      const [a, b, c] = [pts[k], pts[j], pts[i]]
      to.triangle([a.x, y, a.y], [b.x, y, b.y], [c.x, y, c.y], [a.x, a.y + 3000, b.x, b.y + 3000, c.x, c.y + 3000])
    }
  }

  /** Stair heads and air plant on a deck, in line with its longest side, wherever there is room. */
  private clutter(look: Look, pts: THREE.Vector2[], y: number) {
    const next = random(Math.abs(Math.round(pts[0].x + pts[0].y)) + 5)
    let k = 0
    pts.forEach((p, i) => {
      if (p.distanceTo(pts[(i + 1) % pts.length]) > pts[k].distanceTo(pts[(k + 1) % pts.length])) k = i
    })
    const way = pts[(k + 1) % pts.length].clone().sub(pts[k]).normalize()
    const box = new THREE.Box2().setFromPoints(pts)
    const step = 13
    for (let x = box.min.x + step / 2; x < box.max.x; x += step) for (let z = box.min.y + step / 2; z < box.max.y; z += step) {
      const m = new THREE.Vector2(x + (next() - 0.5) * 5, z + (next() - 0.5) * 5)
      const [a, b, high, roll] = [1 + next() * 1.6, 0.8 + next() * 1.1, 0.9 + next() * 1.7, next()]
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => new THREE.Vector2(m.x + way.x * a * s - way.y * b * t, m.y + way.y * a * s + way.x * b * t))
      if (roll < 0.3 || !corners.every((c) => inside(pts, c.x, c.y))) continue
      if (THREE.ShapeUtils.isClockWise(corners)) corners.reverse()
      const to = this.set(look, 'blank', 'render', roll < 0.6 ? '#b9bcbb' : look.wall)
      const at = (c: THREE.Vector2, h: number): P3 => [c.x, y + h, c.y]
      corners.forEach((c, i) => to.quad(at(corners[(i + 1) % 4], 0), at(c, 0), at(c, high), at(corners[(i + 1) % 4], high)))
      to.quad(at(corners[1], high), at(corners[0], high), at(corners[3], high), at(corners[2], high))
    }
  }

  /** A flag on a pole, with its stripes from the top down. */
  flag(x: number, z: number, y: number, high: number, colors: string[]) {
    const look: Look = { bay: 1, rows: [], wall: '#d9dbdc', trim: '#d9dbdc', frame: '#d9dbdc', finish: 'render', cornice: 0, roof: { form: 'flat' } }
    const pole = this.set(look, 'trim', 'render')
    for (const [a, b] of [[-0.06, 0.06], [0.06, -0.06]]) pole.quad([x + a, y, z + a], [x + b, y, z + b], [x + b, y + high, z + b], [x + a, y + high, z + a])
    const tall = high * 0.3
    colors.forEach((color, i) => {
      const [top, low] = [y + high - (tall * i) / colors.length, y + high - (tall * (i + 1)) / colors.length]
      const cloth = this.set(look, 'blank', 'render', color)
      // It hangs in a light wind, away from the pole in three folds.
      for (let k = 0; k < 3; k++) {
        const at = (n: number, h: number): P3 => [x + n * tall * 0.66, h - n * n * 0.07, z + Math.sin(n * 2.2) * 0.22]
        cloth.quad(at(k, low), at(k + 1, low), at(k + 1, top), at(k, top))
      }
    })
  }

  /** An upright ornament on the edge of a roof: a slab with a shaped top, facing (nx, nz). */
  gable(look: Look, x: number, z: number, nx: number, nz: number, y: number, wide: number, high: number, form: 'peak' | 'arch' | 'scroll' | 'steps') {
    const w = wide / 2
    const shape: [number, number][] = {
      peak: [[-w, 0], [0, high], [w, 0]] as [number, number][],
      arch: [[-w, 0], ...Array.from({ length: 9 }, (_, i): [number, number] => [-Math.cos((i / 8) * Math.PI) * w * 0.86, high * 0.25 + Math.sin((i / 8) * Math.PI) * high * 0.75]), [w, 0]] as [number, number][],
      scroll: [[-w, 0], [-w, high * 0.18], [-w * 0.72, high * 0.24], [-w * 0.56, high * 0.52], [-w * 0.34, high * 0.6], [-w * 0.26, high * 0.84], [0, high], [w * 0.26, high * 0.84], [w * 0.34, high * 0.6], [w * 0.56, high * 0.52], [w * 0.72, high * 0.24], [w, high * 0.18], [w, 0]] as [number, number][],
      steps: [[-w, 0], [-w, high * 0.3], [-w * 0.66, high * 0.3], [-w * 0.66, high * 0.65], [-w * 0.33, high * 0.65], [-w * 0.33, high], [w * 0.33, high], [w * 0.33, high * 0.65], [w * 0.66, high * 0.65], [w * 0.66, high * 0.3], [w, high * 0.3], [w, 0]] as [number, number][],
    }[form]
    const p = ([s, h]: readonly [number, number], out: number): P3 => [x - nz * s + nx * out, y + h, z + nx * s + nz * out]
    const to = this.set(look, 'blank', look.finish)
    const flat = shape.map(([s, h]) => new THREE.Vector2(s, h))
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(flat, [])) {
      const spots = [i, j, k].flatMap((v) => [shape[v][0] + 5, shape[v][1] + 4])
      for (const out of [0.12, -0.35]) to.triangle(p(shape[i], out), p(shape[j], out), p(shape[k], out), spots)
    }
    const edge = this.set(look, 'trim', 'render')
    for (let i = 0; i + 1 < shape.length; i++) edge.quad(p(shape[i], 0.3), p(shape[i + 1], 0.3), p(shape[i + 1], -0.4), p(shape[i], -0.4))
  }
}
