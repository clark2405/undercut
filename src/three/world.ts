import * as THREE from 'three'
import { type Circuit, circuitSlug, type Scenery } from '../engine/circuit'
import type { Course } from '../engine/course'
import { addBuilding, addLatticeTower, addSkyline, type Block, builtMaterial, fit, sphereMesh } from './env-buildings'
import { type Area, groundLook, type GroundLook, horizon, type Lake, landMaterial, nightFade, planTexture, sunAt, terrain, waterMesh } from './env-ground'
import { type Place, placeOf } from './env-places'
import { buildRoad, joined, roadMaterial, sections, Strip } from './env-road'
import { addBankCrowd, addStand, BANK, crowdMaterial, rise, roofed, slices, type StandPlan, standSeed } from './env-stands'
import { signTexture } from './env-textures'
import { addBarriers, addBoards, addFurniture, addGantry, type Barriers, fenceMesh, placeBarriers } from './env-trackside'
import { Forest, type Tree, TREE, treeSheet, Tufts } from './env-trees'
import { Builder, inside, outline } from './mesh'
import { random } from './textures'
import type { Theme } from './theme'

/** Land drawn beyond the outermost bits of track, in metres. */
const MARGIN = 550
const MOST_TREES = 15000
/** Rows of trees along the edge of a wood: metres in from it, and metres between trees. */
const EDGE = [[0, 4.5], [4, 5.5], [10, 6.5], [18, 8]]
const NONE: Scenery = { stands: [], buildings: [], water: [], woods: [], sand: [], paved: [], trees: [] }

/** Told where the camera is just before each frame is drawn, as three.js does for levels of detail. */
class Eye extends THREE.LOD {
  constructor(private seen: (camera: THREE.Vector3) => void) {
    super()
  }

  update(camera: THREE.Camera) {
    this.seen(camera.position)
  }
}

/** Everything that stays still: land, road, buildings, trees and crowds. */
export class World {
  readonly object = new THREE.Group()
  private blocks: Block[] = []
  /** Trees by 8 m square, to look up the ones near a point. */
  private planted = new Map<string, { x: number; y: number; z: number }[]>()
  private look: GroundLook
  private place: Place
  private strip: Strip
  private barriers: Barriers
  private water: Lake[]
  private clock = { value: 0 }
  /** Sections with a spectator bank behind the barrier. Negative on the left of the road. */
  private banks = new Set<number>()
  /** Spots taken by tents and lorries, where no tree may stand. */
  private taken: THREE.Vector2[] = []

  /** `pits` tells whether a spot belongs to the pit complex, which brings its own ground and walls. */
  constructor(private course: Course, circuit: Circuit | null, private theme: Theme, private pits: ((x: number, z: number, margin?: number) => boolean) | null = null) {
    const scenery = circuit?.scenery ?? NONE
    const b = course.bounds()
    const area: Area = { x0: b.x0 - MARGIN, z0: b.z0 - MARGIN, w: b.x1 - b.x0 + MARGIN * 2, d: b.z1 - b.z0 + MARGIN * 2 }
    const slug = circuitSlug(course.replay.meta.circuit)
    this.place = placeOf(slug, theme)
    this.water = lakes(scenery, course)
    const lane = joined(course, course.replay.meta.pitLane.map(([x, y]) => new THREE.Vector2(x / 10, -y / 10)))
    this.strip = new Strip(course, sections(course))

    // Solid things first, since barriers, tents and trees keep clear of them.
    const houses = scenery.buildings.map((s) => this.block(s, 2.5)).filter((x) => x !== null)
    const stands = this.stands(scenery)
    this.barriers = placeBarriers(course, this.strip, scenery, this.blocks, lane, theme)
    if (pits) {
      this.barriers.forEach((off, k) => {
        const [i, side] = [k >> 1, k % 2 ? 1 : -1] as const
        const [x, , z] = this.strip.ground(i, side, Number.isNaN(off) ? 0 : off)
        if (pits(x, z, 1)) this.barriers[k] = NaN
      })
    }

    const grass = this.bankSides()

    const near = new Builder()
    const town = new Builder()
    const wire = new Builder()
    const seats = new Builder()
    const lamps = new Builder()
    const signs = new Builder()
    near.kind = town.kind = 0
    const start = course.startLine()
    addBarriers(near, wire, this.strip, this.barriers, stands.map((s) => s.block), start, theme)
    const rolls = standSeed()
    for (const { plan } of stands) addStand(near, seats, plan, rolls)
    const site = { course, strip: this.strip, barriers: this.barriers, theme, blocked: this.blocked }
    addBoards(site, signs, near)
    const bank = this.addBanks(grass, seats)
    addFurniture(site, near, lamps, stands, this.free, this.paddock(lane))
    addGantry(course, near, lamps)

    const next = random(9)
    let landmark: THREE.Mesh | null = null
    for (const house of houses) {
      if (slug === 'las-vegas' && house.h === 112 && fit(house.pts).long > 150) landmark = sphereMesh(house, this.clock)
      else if (slug === 'las-vegas' && house.h === 165) addLatticeTower(town, house)
      else addBuilding(town, house, this.place, theme, next)
    }

    const beyond = horizon(course, area, this.water, this.place)
    const trees = this.trees(scenery)
    const sun = sunAt(theme)
    const solid = [...houses, ...stands.map((s) => ({ pts: s.block.pts, h: s.plan.tall }))]
    const plan = planTexture(area, scenery, theme, this.place, solid, trees.map((t) => ({ x: t.x, z: t.z, r: (TREE[t.species].wide / 2) * t.size, h: TREE[t.species].tall * t.size })))
    this.look = groundLook(plan, area, theme)

    const land = landMaterial(this.look, this.place)
    const { road, verge } = buildRoad(course, this.strip, lane)
    const ground = this.add(terrain(course, area, this.water, this.level), land, false)!
    this.add(verge, land, false)
    if (bank) this.add(bank, land, false)
    this.add(beyond.geometry, land, false)
    this.add(road, roadMaterial(this.look, this.place, theme), false)
    const sea = waterMesh(this.water, beyond.sea, area, this.look, theme, this.clock)
    if (sea) this.put(sea, false)

    addSkyline(town, this.place, theme, area.x0 + area.w / 2, area.z0 + area.d / 2, (x, z) => course.survey(x, z).y)
    const built = builtMaterial(theme, this.look.wet)
    this.add(near, built.material)
    this.add(town, built.material)
    this.add(seats, crowdMaterial(theme))
    if (landmark) this.put(landmark, false)
    this.add(lamps, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), false)
    this.add(signs, new THREE.MeshStandardMaterial({ map: signTexture(course.replay.meta.corners.map((c) => c.n)), roughness: 0.6 }), false)
    if (!wire.empty) this.put(fenceMesh(wire, theme), false)

    const map = treeSheet(sun)
    const forest = new Forest([...trees, ...this.farWoods(beyond.spot)], theme, map)
    const tufts = this.place.land === 'grass' ? new Tufts(this.strip, this.place.verge, map, this.bare(scenery, lane)) : null
    // Lights drop their shadows on slow devices, which is the sign to draw less here too.
    let key: THREE.DirectionalLight | null = null
    const eye = new Eye((camera) => {
      if (!key) {
        let top: THREE.Object3D = this.object
        while (top.parent) top = top.parent
        top.traverse((o) => void (o instanceof THREE.DirectionalLight && (key = o)))
      }
      const high = key?.castShadow ?? true
      this.clock.value = (performance.now() / 1000) % 3600
      forest.look(camera, high)
      tufts?.look(camera, high)
    })
    eye.add(forest.object)
    if (tufts) eye.add(tufts.mesh)
    this.object.add(eye)

    // The scene only knows about colour maps, so the other textures go when the land does.
    ground.geometry.addEventListener('dispose', () => {
      for (const t of [this.look.tone.value, this.look.bump.value, plan, built.texture, map]) t.dispose()
    })
  }

  /** 0 is dry, 1 is soaked. */
  setWet(amount: number) {
    this.look.wet.value = amount
  }

  blocked = (x: number, z: number) =>
    !!this.pits?.(x, z, 1.5) ||
    this.blocks.some((b) => x > b.box.min.x - 3 && x < b.box.max.x + 3 && z > b.box.min.y - 3 && z < b.box.max.y + 3)

  hides(from: THREE.Vector3, to: THREE.Vector3): boolean {
    const steps = Math.ceil(from.distanceTo(to) / 3)
    const p = new THREE.Vector3()
    for (let i = 1; i < steps; i++) {
      p.lerpVectors(from, to, i / steps)
      const [cx, cz] = [Math.floor(p.x / 8), Math.floor(p.z / 8)]
      for (let x = cx - 1; x <= cx + 1; x++) {
        for (let z = cz - 1; z <= cz + 1; z++) {
          for (const t of this.planted.get(`${x},${z}`) ?? []) {
            if (Math.hypot(t.x - p.x, t.z - p.z) < 5.5 && p.y < t.y + 17) return true
          }
        }
      }
      for (const b of this.blocks) {
        const { min, max } = b.box
        if (p.x < min.x || p.x > max.x || p.z < min.y || p.z > max.y || p.y > b.base + b.h) continue
        if (inside(b.pts, p.x, p.z)) return true
      }
    }
    return false
  }

  private add(what: Builder | THREE.BufferGeometry, material: THREE.Material, casts = true) {
    if (what instanceof Builder && what.empty) return null
    return this.put(new THREE.Mesh(what instanceof Builder ? what.build() : what, material), casts)
  }

  /** Everything catches shadows. The land and the road do not throw them. */
  private put(mesh: THREE.Mesh, casts = true) {
    mesh.receiveShadow = true
    mesh.castShadow = casts
    mesh.matrixAutoUpdate = false
    mesh.updateMatrix()
    this.object.add(mesh)
    return mesh
  }

  /** The height of the land, or of the lower road where one passes over another. Sunk below the floor of the pits. */
  private level = (x: number, z: number, y: number) => {
    const low = this.course.lowestNear(x, z, 22)
    return (low < y - 3.5 ? low : y) - (this.pits?.(x, z, 7) ? 1.2 : 0)
  }

  /** Reads an outline, nudges it clear of the road, and drops it if the road still runs through. */
  private block({ p, h }: { p: number[]; h: number }, gap: number): Block | null {
    const { course } = this
    const pts = outline(p)
    if (pts.length < 3) return null
    let base = Infinity
    const away: number[] = []
    for (const q of pts) {
      const s = course.survey(q.x, q.y)
      const e = course.edges(s.progress)
      const need = Math.max(e.left, e.right) + gap
      if (s.away < need) {
        const c = course.at(s.progress)
        const f = need / Math.max(s.away, 0.5)
        q.set(c.x + (q.x - c.x) * f, c.z + (q.y - c.z) * f)
        s.away = need
      }
      away.push(s.away)
      base = Math.min(base, s.y)
    }
    if (Math.min(...away) < 60) {
      for (let i = 0; i < pts.length; i++) {
        const [a, b] = [pts[i], pts[(i + 1) % pts.length]]
        const steps = Math.ceil(a.distanceTo(b) / 5)
        for (let k = 1; k < steps; k++) {
          const s = course.survey(a.x + ((b.x - a.x) * k) / steps, a.y + ((b.y - a.y) * k) / steps)
          const e = course.edges(s.progress)
          if (s.away < Math.max(e.left, e.right) + gap * 0.5) return null
        }
      }
      for (let i = 0; i < 700; i++) {
        const c = course.at(i / 700)
        if (inside(pts, c.x, c.z)) return null
      }
    }
    const block = { pts, h, base, away, box: new THREE.Box2().setFromPoints(pts) }
    this.blocks.push(block)
    return block
  }

  private stands(scenery: Scenery): { block: Block; plan: StandPlan }[] {
    const { course } = this
    const start = course.startLine()
    const out: { block: Block; plan: StandPlan }[] = []
    for (const s of scenery.stands) {
      const block = this.block(s, 5)
      if (!block) continue
      const runs = slices(course, block.pts)
      if (!runs.length) continue
      const deep = Math.max(...runs.map((r) => r.reduce((m, q) => m + q.near.distanceTo(q.far), 0) / r.length))
      const middle = block.box.getCenter(new THREE.Vector2())
      const m = course.survey(middle.x, middle.y).progress * course.length - start
      const toStart = Math.abs(((m + course.length * 1.5) % course.length) - course.length / 2)
      const plan = { runs, base: block.base, tall: rise(block.h, deep), roofed: deep > 7 && roofed(block, toStart) }
      block.h = plan.tall + (plan.roofed ? 6 : 1)
      out.push({ block, plan })
    }
    return out
  }

  /** Whether a spot is open ground, `gap` metres clear of everything. Taking it keeps trees away. */
  private free = (x: number, z: number, gap: number) => {
    const at = new THREE.Vector2(x, z)
    if (this.pits?.(x, z, gap) || this.blocks.some((b) => b.box.distanceToPoint(at) < gap) || this.taken.some((t) => t.distanceTo(at) < 5)) return false
    if (this.water.some((w) => inside(w.pts, x, z))) return false
    const s = this.course.survey(x, z)
    if (s.away < this.fence(s.progress, x, z) + gap) return false
    this.taken.push(at)
    return true
  }

  /** Metres from the middle of the road to the barrier on the same side as a point. */
  private fence(progress: number, x: number, z: number) {
    const { all } = this.strip
    const i = Math.floor(progress * all.length) % all.length
    const { pose } = all[i]
    const side = (x - pose.x) * -pose.dz + (z - pose.z) * pose.dx < 0 ? -1 : 1
    const off = this.barriers[i * 2 + (side > 0 ? 1 : 0)]
    return Math.abs(this.strip.edge(i, side)) + (Number.isNaN(off) ? (this.theme.walls ? 3 : 11) : off) + (this.banks.has(i * side) ? 23 : 0)
  }

  /** A line behind the pit building where lorries can park. */
  private paddock(lane: THREE.Vector2[]): THREE.Vector2[] {
    const { course } = this
    const out: THREE.Vector2[] = []
    const inner = lane.slice(Math.floor(lane.length * 0.3), Math.ceil(lane.length * 0.7))
    if (inner.length < 2 || this.theme.walls) return out
    for (const p of [inner[0], inner[inner.length - 1]]) {
      const c = course.at(course.survey(p.x, p.y).progress)
      const [ox, oz] = [p.x - c.x, p.y - c.z]
      const d = Math.hypot(ox, oz)
      if (d < 4) return []
      let last = 40
      for (let k = 10; k < 80; k += 2) if (this.blocked(p.x + (ox / d) * k, p.y + (oz / d) * k)) last = Math.max(last, k + 10)
      out.push(new THREE.Vector2(p.x + (ox / d) * last, p.y + (oz / d) * last))
    }
    return out
  }

  /** Forest on the hills past the edge of the map. */
  private farWoods(spot: ReturnType<typeof horizon>['spot']): Tree[] {
    const { place, theme } = this
    if (!place.wooded || theme.sky === 'night') return []
    const next = random(44)
    const out: Tree[] = []
    const far = new THREE.Color(1, 1, 1)
    for (let k = 0; k < 4200 * place.wooded; k++) {
      const turn = next()
      // Forest and fields change over with the bearing and the distance.
      const away = 15 + next() ** 1.5 * 1500
      const patch = 0.5 + 0.5 * Math.sin(turn * 40 + Math.sin(away / 160) * 2)
      if (patch > place.wooded + 0.25) continue
      const at = spot(turn, away)
      if (!at) continue
      let roll = next()
      const species = place.trees.find(([, share]) => (roll -= share) <= 0)?.[0] ?? place.trees[0][0]
      out.push({ ...at, y: at.y - 1, species, size: 1.1 + away / 900, turn: 0, tint: far.clone().multiplyScalar(0.7 + next() * 0.3) })
    }
    return out
  }

  /** Finds the spectator banks, keeping only sections with open ground behind the barrier. */
  private bankSides(): { i: number; side: -1 | 1 }[] {
    const { course, strip, place, barriers } = this
    const { corners } = course.replay.meta
    const n = strip.all.length
    const at = (number: number) => {
      const c = corners.find((k) => k.n === number)
      return c ? Math.floor(course.survey(c.x / 10, -c.y / 10).progress * n) : null
    }
    const out: { i: number; side: -1 | 1 }[] = []
    for (const [from, to, known] of place.banks ?? []) {
      const [a, b] = [at(from), at(to)]
      if (a === null || b === null) continue
      const span = ((b - a + n) % n) + 1
      const open = (i: number, side: -1 | 1) => {
        const wall = barriers[i * 2 + (side > 0 ? 1 : 0)]
        if (Number.isNaN(wall)) return false
        const s = strip.all[i]
        return [6, 14, 24].every((d) => {
          const off = strip.edge(i, side) + (wall + d) * side
          const [x, z] = [s.pose.x - s.pose.dz * off, s.pose.z + s.pose.dx * off]
          return !this.blocked(x, z) && course.survey(x, z).away > Math.abs(off) - 3 && !this.water.some((w) => inside(w.pts, x, z))
        })
      }
      const list = Array.from({ length: span }, (_, k) => (a + k) % n)
      const bend = list.reduce((sum, i) => sum + strip.all[i].bend, 0)
      // Where no source says which side, take the one with more open ground.
      const count = (side: -1 | 1) => list.filter((i) => open(i, side)).length
      const side = known ? (bend > 0 ? -1 : 1) : count(-1) > count(1) ? -1 : 1
      for (const i of list) {
        if (!open(i, side)) continue
        out.push({ i, side })
        this.banks.add(i * side)
      }
    }
    return out
  }

  private addBanks(where: { i: number; side: -1 | 1 }[], people: Builder) {
    const { strip, barriers } = this
    const n = strip.all.length
    const next = random(71)
    const [position, away, index]: number[][] = [[], [], []]
    for (const { i, side } of where) {
      const j = (i + 1) % n
      if (!this.banks.has(j * side)) continue
      const point = (k: number) => {
        const wall = barriers[k * 2 + (side > 0 ? 1 : 0)]
        // A bank shrinks to nothing at its ends.
        const f = [-1, 0, 1].filter((m) => this.banks.has((k + m + n) % n * side)).length < 3 ? 0.15 : 1
        return (d: number, up: number): [number, number, number] => {
          const [x, y, z] = strip.ground(k, side, wall + d)
          return [x, y + up * (up > 0 ? f : 1), z]
        }
      }
      const [a, b] = [point(i), point(j)]
      const first = away.length
      for (const p of [a, b]) for (const [d, up] of BANK.shape) {
        position.push(...p(d, up))
        away.push(25 + d)
      }
      const m = BANK.shape.length
      for (let k = 0; k + 1 < m; k++) {
        const quad = [first + k, first + k + 1, first + m + k + 1, first + m + k]
        if (side < 0) quad.reverse()
        index.push(quad[0], quad[1], quad[2], quad[0], quad[2], quad[3])
      }
      addBankCrowd(people, a, b, i * 0.25, next)
    }
    if (!index.length) return null
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    g.setAttribute('away', new THREE.Float32BufferAttribute(away, 1))
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(position.length).fill(1), 3))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  }

  /** Tells where no grass grows, for the tufts. */
  private bare(scenery: Scenery, lane: THREE.Vector2[]) {
    const beds = [...scenery.sand, ...scenery.paved].map(outline).filter((p) => p.length > 2).map((pts) => ({ pts, box: new THREE.Box2().setFromPoints(pts) }))
    const strip = new THREE.Box2().setFromPoints(lane.length ? lane : [new THREE.Vector2(1e9, 1e9)]).expandByScalar(18)
    const at = new THREE.Vector2()
    return (x: number, z: number) =>
      !!this.pits?.(x, z, 0.5) ||
      beds.some((b) => b.box.containsPoint(at.set(x, z)) && inside(b.pts, x, z)) ||
      // The whole apron between the pit wall and the garages, not just the lane.
      (strip.containsPoint(at.set(x, z)) && lane.some((p) => Math.hypot(p.x - x, p.y - z) < 17))
  }

  private trees(scenery: Scenery): Tree[] {
    const { course, theme, place } = this
    const next = random(33)
    const out: Tree[] = []
    const species = (x: number, z: number) => {
      // Kinds of tree grow in groups, with a few strays.
      const patch = 0.5 + 0.5 * Math.sin(x / 47 + 1.3 * Math.sin(z / 61)) * Math.sin(z / 53 + 1.7 * Math.sin(x / 71))
      let roll = next() < 0.65 ? patch : next()
      for (const [kind, share] of place.trees) if ((roll -= share) <= 0) return kind
      return place.trees[0][0]
    }
    const plant = (x: number, z: number, size: number, thin: boolean, kind = species(x, z)): boolean => {
      const s = course.survey(x, z)
      const spread = (TREE[kind].wide / 2) * size
      if (s.away < this.fence(s.progress, x, z) + (theme.walls ? 1.5 : 2) + spread * (theme.walls ? 0.4 : 0.75)) return false
      // Woods are drawn thickest where the cameras go.
      if (thin && next() > Math.min(1, 260 / s.away)) return false
      if (this.blocked(x, z) || this.water.some((w) => inside(w.pts, x, z)) || this.taken.some((t) => Math.hypot(t.x - x, t.y - z) < 7)) return false
      const dark = nightFade(theme, s.away)
      const shade = (0.82 + next() * 0.36) * dark
      const tint = new THREE.Color(shade * (0.94 + next() * 0.16), shade, shade * (0.84 + next() * 0.18))
      out.push({ x, y: s.away < 60 ? this.level(x, z, s.y) : s.y, z, species: kind, size, turn: next() * 6.28, tint })
      return true
    }
    const single = Math.max(1, Math.ceil(scenery.trees.length / 2 / 1500))
    for (let i = 0; i + 1 < scenery.trees.length; i += 2 * single) plant(scenery.trees[i] / 10, -scenery.trees[i + 1] / 10, 0.5 + next() * 0.35, false)

    const woods = scenery.woods.map(outline).filter((p) => p.length > 2 && Math.abs(THREE.ShapeUtils.area(p)) > 60)
    // The edge of a wood is what people see, so plant it closely, a few trees deep, with bushes in front.
    const filled = new Set<string>()
    const room = (x: number, z: number, cell: number) => {
      const key = `${cell}:${Math.floor(x / cell)},${Math.floor(z / cell)}`
      return !filled.has(key) && !!filled.add(key)
    }
    let bushes = 0
    for (const pts of woods) {
      pts.forEach((p, i) => {
        const q = pts[(i + 1) % pts.length]
        const long = p.distanceTo(q)
        const [ux, uz] = [(q.x - p.x) / long, (q.y - p.y) / long]
        if (course.survey((p.x + q.x) / 2, (p.y + q.y) / 2).away > 190 + long / 2) return
        for (const [depth, gap] of EDGE) {
          for (let m = next() * gap; m < long && out.length < MOST_TREES; m += gap * (0.75 + next() * 0.5)) {
            const d = depth + (next() - 0.5) * 2.5
            // Outlines run one way round, so the inside is always on the same side.
            const [x, z] = [p.x + ux * m - uz * d, p.y + uz * m + ux * d]
            if (depth === 0) {
              if (bushes < 1800 && room(x, z, 3)) bushes += Number(plant(x, z, 0.2 + next() * 0.22, false, 'broadleaf'))
            } else if (inside(pts, x, z) && room(x, z, 4)) plant(x, z, 0.75 + next() * 0.45, false)
          }
        }
      })
    }
    const total = woods.reduce((sum, p) => sum + Math.abs(THREE.ShapeUtils.area(p)), 0)
    const spacing = Math.max(45, total / 9000)
    for (const pts of woods) {
      const box = new THREE.Box2().setFromPoints(pts)
      const [w, d] = [box.max.x - box.min.x, box.max.y - box.min.y]
      const tries = Math.min(9000, (w * d) / spacing)
      for (let k = 0; k < tries && out.length < MOST_TREES; k++) {
        const [x, z] = [box.min.x + next() * w, box.min.y + next() * d]
        if (inside(pts, x, z) && room(x, z, 5)) plant(x, z, 0.95 + next() * 0.5, true)
      }
    }
    for (const t of out) {
      if (t.size < 0.45) continue
      const key = `${Math.floor(t.x / 8)},${Math.floor(t.z / 8)}`
      const list = this.planted.get(key)
      if (list) list.push(t)
      else this.planted.set(key, [t])
    }
    return out
  }
}

/** Water with one flat level for each connected body, however many pieces it comes in. */
function lakes(scenery: Scenery, course: Course): Lake[] {
  const pieces = scenery.water.map(outline).filter((p) => p.length > 2)
  const boxes = pieces.map((p) => new THREE.Box2().setFromPoints(p).expandByScalar(1))
  const group = pieces.map((_, i) => i)
  const root = (i: number): number => (group[i] === i ? i : root(group[i]))
  const line = new THREE.Line3()
  const [p, q] = [new THREE.Vector3(), new THREE.Vector3()]
  const touch = (a: THREE.Vector2[], b: THREE.Vector2[]) =>
    a.some((v) => b.some((w, i) => {
      const n = b[(i + 1) % b.length]
      line.set(line.start.set(w.x, w.y, 0), line.end.set(n.x, n.y, 0))
      return line.closestPointToPoint(p.set(v.x, v.y, 0), true, q).distanceTo(p) < 1
    }))
  for (let i = 0; i < pieces.length; i++) {
    for (let j = i + 1; j < pieces.length; j++) {
      if (root(i) === root(j) || !boxes[i].intersectsBox(boxes[j])) continue
      if (touch(pieces[i], pieces[j]) || touch(pieces[j], pieces[i])) group[root(j)] = root(i)
    }
  }
  const shore = pieces.map((pts) => Math.min(...pts.map((v) => course.survey(v.x, v.y).y)))
  return pieces.map((pts, i) => ({
    pts, level: Math.min(...shore.filter((_, j) => root(j) === root(i))) - 0.9,
  }))
}

