import * as THREE from 'three'
import { type Circuit, circuitSlug, type Scenery } from '../engine/circuit'
import type { Course } from '../engine/course'
import { addBuilding, addSkyline, type Block, builtMaterial, carved, fit, sphereMesh, untangled } from './env-buildings'
import { crowdMaterial, crowdShadow } from './crowd'
import { Onlookers, seated } from './onlookers'
import { crisp, paintGeometry, paintMaterial, pieces } from './ground-paint'
import { asMap, ownOf, type Paint, paintTexture, type Planted, type Own, type Site } from './circuits/own'
import { buildCrossings, crossings, narrowed } from './env-bridge'
import { Fronts } from './facades'
import { addBridges, addTown, farArea, farLand, type Span, wetAt } from './env-far'
import { type Area, groundLook, type GroundLook, horizon, type Lake, landMaterial, nightFade, oneLand, planTexture, sunAt, terrain, waterMesh } from './env-ground'
import { type Place, pitTar, placeOf } from './env-places'
import { buildRoad, joined, type Point, roadMaterial, sections, Strip } from './env-road'
import { addBankCrowd, addStand, BANK, rise, roofed, slices, type StandPlan, standSeed } from './env-stands'
import { signTexture } from './env-textures'
import { addBarriers, addBoards, addFurniture, addGantry, type Barriers, FENCE, fenceMesh, Guards, placeBarriers, type Rail, shelter } from './env-trackside'
import { Forest, kindsOf, type Tree, TREE, treeSheet, Tufts } from './env-trees'
import { addQuays, addYachts } from './env-harbour'
import { Tunnels } from './env-tunnel'
import { addFootbridges, addLandmarks, type Deck, mooringsOf, type Placed, placeLandmarks, unwanted } from './landmarks'
import { Builder, inside, nearLine, outline } from './mesh'
import { mountains } from './mountains'
import { raceStands } from './race-stands'
import { addRoadside, lower } from './roadside'
import { random } from './textures'
import type { Theme } from './theme'
import { beads, halos, lit } from './evening'
import { wildMesh } from './wild'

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

/** The name of the 8 m square a point is in. */
const patchOf = (x: number, z: number) => `${Math.floor(x / 8)},${Math.floor(z / 8)}`

/** Buildings are looked up by squares of this many metres. */
const SQUARE = 32
const NOBODY: Block[] = []

/** Everything that stays still: land, road, buildings, trees and crowds. */
export class World {
  readonly object = new THREE.Group()
  private blocks: Block[] = []
  private readonly sorted: { of: Block[]; count: number; last?: Block; cells: Map<number, Block[]> } = { of: [], count: 0, cells: new Map() }
  /** Trees by 8 m square, to look up the ones near a point. */
  private planted = new Map<string, { x: number; y: number; z: number; wide: number }[]>()
  /** Half the width of the widest crown, so that a camera finds every tree it could stand in. */
  private widest = 5.5
  private guards = new Guards([])
  /** What the people in the stands are drawn with. */
  private audience: THREE.Material
  /** Points along the rows of people who sit on the grass. */
  private sitting: THREE.Vector3[] = []
  /** Catch fences by 8 m square. */
  private fences = new Map<string, Rail[]>()
  private look: GroundLook
  private halos: ReturnType<typeof halos> | null = null
  private beads: ReturnType<typeof beads> | null = null
  private shell: THREE.MeshStandardMaterial | null = null
  private place: Place
  private strip: Strip
  private barriers: Barriers
  private water: Lake[]
  private wet: (x: number, z: number) => number | null
  private tunnels: Tunnels
  private clock = { value: 0 }
  private decks: Deck[] = []
  private spans: Span[] = []
  /** Where the lamp posts stand. */
  posts: THREE.Vector2[] = []
  /** Sections with a spectator bank behind the barrier. Negative on the left of the road. */
  private banks = new Set<number>()
  /** Spots taken by tents and lorries, where no tree may stand. */
  private taken: THREE.Vector2[] = []

  /** The five red lights, two lamps each. `count` is how many lamps are on. */
  readonly signals: THREE.InstancedMesh

  /** The landmarks, where they ended up. */
  readonly sights: Placed[]

  /** `pits` tells whether a spot belongs to the pit complex, which brings its own ground and walls. `line` is the way through it. */
  constructor(private course: Course, circuit: Circuit | null, private theme: Theme, private pits: ((x: number, z: number, margin?: number) => boolean) | null = null, line: THREE.Vector2[] | null = null) {
    const slug = circuitSlug(course.replay.meta.circuit)
    const own = ownOf(slug)
    course.dunes = own?.dunes
    const mapped = circuit?.scenery ?? NONE
    const scenery = own ? { ...mapped, sand: [...mapped.sand, ...asMap(course, own.gravel)], paved: [...mapped.paved, ...asMap(course, own.tarmac)] } : mapped
    const b = course.bounds()
    const area: Area = { x0: b.x0 - MARGIN, z0: b.z0 - MARGIN, w: b.x1 - b.x0 + MARGIN * 2, d: b.z1 - b.z0 + MARGIN * 2 }
    this.place = placeOf(slug, theme)
    this.tunnels = new Tunnels(course, slug)
    const far = circuit?.far
    this.water = lakes(far?.water ?? scenery.water, course, this.place.quay, this.place.ponds)
    this.wet = wetAt(this.water)
    // The timing's own lane often lacks its ends.
    const lane = joined(course, line ?? course.replay.meta.pitLane.map(([x, y]) => new THREE.Vector2(x / 10, -y / 10)))
    this.strip = new Strip(course, sections(course))

    // Buildings on the map are pushed off the road, which can put them on the pit lane.
    const onLane = (pts: THREE.Vector2[]) => lane.some((p) => inside(pts, p.x, p.y) || pts.some((a, i) => {
      const b = pts[(i + 1) % pts.length]
      const f = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (a.distanceToSquared(b) || 1)))
      return Math.hypot(a.x + (b.x - a.x) * f - p.x, a.y + (b.y - a.y) * f - p.y) < 4.2
    }))
    // Solid things first, since barriers, tents and trees keep clear of them.
    const all = scenery.buildings.map((s) => this.block(s, 2.5)).filter((x) => x !== null).filter((x) => !unwanted(slug, x.pts) && !this.tunnels.walls(x.pts)).filter((x) => {
      if (!onLane(x.pts)) return true
      // A step aside is enough for most. One that would have to go far, or onto the road, is left out.
      const [middle, near] = [x.box.getCenter(new THREE.Vector2()), lane.reduce((a, b) => (x.box.distanceToPoint(b) < x.box.distanceToPoint(a) ? b : a))]
      const way = middle.clone().sub(near).normalize()
      for (let d = 2; d <= 16; d += 2) {
        const pts = x.pts.map((p) => p.clone().addScaledVector(way, d))
        const away = pts.map((p) => course.survey(p.x, p.y).away)
        if (onLane(pts) || Math.min(...away) < 12) continue
        Object.assign(x, { pts, away, box: new THREE.Box2().setFromPoints(pts) })
        return true
      }
      this.blocks.splice(this.blocks.indexOf(x), 1)
      return false
    })
    const seating = own?.stands?.(course, scenery.stands.map((s) => this.block(s, 5)).filter((x) => x !== null).map((x) => this.blocks.splice(this.blocks.indexOf(x), 1)[0])) ?? this.stands(scenery, slug)
    const sights = placeLandmarks(slug, course, far, all, (x, z) => !!pits?.(x, z, 1), seating.map((s) => s.block.pts))
    const stands = seating.filter(({ block }) => {
      const middle = block.box.getCenter(new THREE.Vector2())
      const gone = sights.some((s) => inside(s.pts, middle.x, middle.y))
      if (gone) this.blocks.splice(this.blocks.indexOf(block), 1)
      return !gone
    })
    const marks = (far?.landmarks ?? []).flatMap((l) => (l.p ? [{ kind: l.kind, pts: outline(l.p) }] : []))
    const solids = [...all, ...stands.map((s) => s.block)]
    const drop = new THREE.Vector2()
    if (!own?.stands) stands.push(...raceStands(slug, course, (x, z, at, quay) => {
      drop.set(x, z)
      return !!pits?.(x, z, 3) || this.tunnels.cover(at, 12) > 0 || (!quay && this.wet(x, z) !== null) || sights.some((s) => inside(s.pts, x, z)) ||
        lane.some((p) => Math.hypot(p.x - x, p.y - z) < 7) || solids.some((b) => b.box.distanceToPoint(drop) < 1 && inside(b.pts, x, z))
    }))
    for (const { block } of stands) if (!this.blocks.includes(block)) this.blocks.push(block)
    lower(slug, all, marks.find((m) => m.kind === 'shell')?.pts)
    const fronts = Fronts.of(slug, course, theme)
    fronts?.claim(all)
    // A landmark takes the place of the plain buildings the map has there.
    const under = (x: number, z: number) => sights.some((s) => inside(s.pts, x, z))
    this.sights = sights
    const holes = sights.filter((s) => s.stand.h > 2).map((s) => s.pts)
    const houses = untangled(all, stands.map((s) => s.block), (x, z) => !!pits?.(x, z, 0)).filter((b) => {
      const middle = b.box.getCenter(new THREE.Vector2())
      return b.from !== undefined || !under(middle.x, middle.y)
    }).flatMap((b) => {
      const parts = b.from === undefined ? carved(b.pts, holes) : [b.pts]
      if (parts[0] === b.pts) return [b]
      return parts.map((pts) => ({ ...b, pts, away: pts.map((p) => course.survey(p.x, p.y).away), box: new THREE.Box2().setFromPoints(pts) }))
    })
    this.blocks = [...this.blocks.filter((b) => !all.includes(b)), ...houses]
    for (const { pts, stand } of sights) {
      if (stand.h > 2) this.blocks.push({ pts, h: stand.h, base: stand.y, away: pts.map((p) => course.survey(p.x, p.y).away), box: new THREE.Box2().setFromPoints(pts) })
    }
    this.blocks.push(...(own?.solids?.(course) ?? []))
    const over = crossings(course, this.strip)
    const most = narrowed(this.strip, over)
    if (own?.verge) for (let k = 0; k < this.strip.all.length * 2; k++) {
      const off = own.verge(((k >> 1) / this.strip.all.length) * 100, k % 2 ? 1 : -1)
      if (off !== undefined) most.set(k, Math.min(most.get(k) ?? Infinity, off))
    }
    this.barriers = placeBarriers(course, this.strip, scenery, this.blocks, lane, theme, most, !!own, asMap(course, own?.tarmac), own?.wall)
    if (pits) {
      this.barriers.forEach((off, k) => {
        const [i, side] = [k >> 1, k % 2 ? 1 : -1] as const
        const [x, , z] = this.strip.ground(i, side, Number.isNaN(off) ? 0 : off)
        if (pits(x, z, 1)) this.barriers[k] = NaN
      })
    }

    // Tunnels bring their own walls.
    this.barriers.forEach((_, k) => {
      if (this.tunnels.cover((k >> 1) / this.strip.all.length, 4)) this.barriers[k] = NaN
    })

    this.strip.shelve(this.barriers)
    const grass = this.bankSides()

    const near = new Builder()
    const town = new Builder()
    const wire = new Builder()
    const seats = new Builder()
    const lamps = new Builder()
    const signs = new Builder()
    near.kind = town.kind = 0
    seats.kind = 0.02
    const start = course.startLine()
    const bridges = buildCrossings(near, course, this.strip, over)
    this.blocks.push(...bridges.blocks)
    this.spans.push(...bridges.spans)
    const guards: Rail[] = []
    const rails = addBarriers(near, wire, this.strip, this.barriers, stands.map((s) => s.block), start, theme, own, guards)
    this.guards = new Guards(guards)
    for (const rail of rails) {
      const key = patchOf(rail.a[0], rail.a[2])
      const list = this.fences.get(key)
      if (list) list.push(rail)
      else this.fences.set(key, [rail])
    }
    const night = theme.sky === 'night'
    const bright = { day: 0.66, dusk: 0.62, night: 0.5 }[theme.sky]
    const rolls = standSeed()
    for (const { plan } of stands) {
      if (plan.own) plan.own(near, seats, bright)
      else addStand(near, seats, plan, rolls, night ? 0.4 : 1)
    }
    const site = { course, strip: this.strip, barriers: this.barriers, theme, blocked: this.blocked, hung: own?.hung }
    addBoards(site, signs, near)
    const bank = this.addBanks(grass, seats)
    this.posts = addFurniture(site, near, lamps, stands, this.free, this.paddock(lane))
    const { signals, span: gantry } = addGantry(course, near, lamps, own?.arm)
    this.spans.push(gantry)
    this.signals = new THREE.InstancedMesh(new THREE.CircleGeometry(0.29, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 0.12, 0.1) }), signals.length)
    signals.forEach((m, i) => this.signals.setMatrixAt(i, m))
    this.signals.count = 0
    this.object.add(this.signals)

    const next = random(9)
    const names: Paint[] = []
    const glows: NonNullable<Site['glows']> = []
    const [shell, small]: [Builder, NonNullable<Site['beads']>] = [new Builder(), []]
    const traps = scenery.sand.map((ring) => {
      const pts = outline(ring)
      return { pts, box: new THREE.Box2().setFromPoints(pts) }
    })
    const spot = new THREE.Vector2()
    const gravel = (x: number, z: number) => traps.some((t) => t.box.containsPoint(spot.set(x, z)) && inside(t.pts, x, z))
    const plot = { course, gravel, out: town, lamps, seats, marks: names, glows, shell, beads: small, bright, night, level: (x: number, z: number) => this.level(x, z, course.survey(x, z).y), clear: (x: number, z: number) => !pits?.(x, z, 0) && !this.beside(x, z).some((b) => inside(b.pts, x, z)), free: (x: number, z: number) => !this.blocked(x, z) && this.wet(x, z) === null, shielded: shelter(course, this.strip, this.barriers), ledges: fronts?.ledges }
    let landmark: THREE.Mesh | null = null
    for (const house of houses) {
      if (slug === 'las-vegas' && house.h === 112 && fit(house.pts).long > 150) landmark = sphereMesh(house, this.clock)
      else if (house.from !== undefined) this.tunnels.addOver(near, house, new THREE.Color(this.place.over ?? '#dcdad4').multiplyScalar(theme.sky === 'night' ? 0.35 : 0.62))
      else if (!own?.house?.(plot, house) && !fronts?.add(house, houses)) addBuilding(town, lamps, house, this.place, theme, next)
    }
    fronts?.addWalls()
    if (own?.build) this.spans.push(...own.build(plot))
    if (own?.wild) this.put(wildMesh(own.wild(plot), night ? 0.75 : 1), false)

    this.tunnels.build(near, lamps, this.strip, night)
    addLandmarks(town, lamps, sights, bright, night)
    addRoadside(town, lamps, slug, course, marks, bright, theme.sky, houses, !!own?.build)
    const crossed = (p: number) => (far?.bridges ?? []).some(([, ...line]) => {
      const c = course.at(p)
      return line.some((_, i) => i % 2 === 0 && Math.hypot(line[i] / 10 - c.x, -line[i + 1] / 10 - c.z) < 45)
    })
    this.decks = addFootbridges(near, lamps, slug, course, bright, crossed)
    if (this.place.quay) addQuays(town, this.water, course, theme.spill)
    this.spans.push(...addYachts(town, lamps, this.water, course, mooringsOf(slug), bright, night, stands.map((s) => s.block.pts), seats))
    for (const pts of (far?.pools ?? []).map(outline)) if (pts.length > 2 && !under(pts[0].x, pts[0].y)) this.pool(town, pts, bright)

    const square = far ? farArea(far) : area
    const beyond = horizon(course, square, this.water, this.place)
    const wet = this.wet
    if (far) {
      const taken = [...this.blocks]
      const open = (x: number, z: number) => !pits?.(x, z, 0) && !this.beside(x, z).some((b) => inside(b.pts, x, z))
      fronts?.addFar(far, open)
      addTown(town, far, course, this.place, theme, (x, z) => open(x, z) && !fronts?.has(x, z), (pts) => carved(pts, holes))
      this.spans.push(...addBridges(town, far, course, (p) => this.tunnels.cover(p, 30) > 0 || !!own?.bridged?.some((lap) => Math.abs(p * 100 - lap) < 0.8), (x, z, gap) => !pits?.(x, z, gap) && !taken.some((b) => b.box.distanceToPoint(new THREE.Vector2(x, z)) < gap), (x, z) => wet(x, z) !== null, (x, z) => {
        const s = course.survey(x, z)
        return s.away > Math.min(this.fence(s.progress, x, z) + 0.8, 40)
      }))
    }
    const trees = this.trees(scenery, own?.trees?.(course), own?.island, own?.uncleared)
    const sun = sunAt(theme)
    const solid = [...houses, ...stands.map((s) => ({ pts: s.block.pts, h: s.plan.tall })), ...sights.filter((s) => s.stand.h > 4).map((s) => ({ pts: s.pts, h: s.stand.h * 0.8 }))]
    const plan = planTexture(area, scenery, theme, this.place, solid, trees.map((t) => ({ x: t.x, z: t.z, r: (TREE[t.species].wide / 2) * t.size, h: TREE[t.species].tall * t.size })), far?.roads.flatMap(([wide, ...line]) => {
      // Nothing drives through a stadium or a fun fair.
      const parts: number[][] = [[]]
      const fine = line.slice(0, 2)
      for (let i = 2; i < line.length; i += 2) {
        const [x, y] = [line[i - 2], line[i - 1]]
        const n = Math.ceil(Math.hypot(line[i] - x, line[i + 1] - y) / 100)
        for (let k = 1; k <= n; k++) fine.push(x + ((line[i] - x) * k) / n, y + ((line[i + 1] - y) * k) / n)
      }
      for (let i = 0; i < fine.length; i += 2) {
        if (sights.some(({ item, pts }) => ['coaster', 'bowl'].includes(item.shape) && inside(pts, fine[i] / 10, -fine[i + 1] / 10))) parts.push([])
        else parts[parts.length - 1].push(fine[i], fine[i + 1])
      }
      return parts.filter((p) => p.length > 2).map((p) => [wide, ...p])
    }), this.place.quay ? this.water : [])
    this.look = groundLook(plan, area, theme, circuit?.photo, square)

    if (own?.mountains) {
      const { geometry, material } = mountains(own.mountains.list, own.mountains.share, this.level(0, 0, course.survey(0, 0).y), bright, own.mountains.hazy)
      this.add(geometry, material, false)
    }
    const sharp = [...(own?.paint ?? []).filter((p) => crisp(course, p)), ...names]
    const soft = (own?.paint ?? []).filter((p) => !sharp.includes(p))
    const coat = soft.length || own?.mosaic ? paintTexture(course, soft, own?.mosaic) : undefined
    const land = landMaterial(this.look, this.place, coat)
    const { road, verge } = buildRoad(course, this.strip, lane, pitTar(slug), this.place.flags)
    const plain = terrain(course, area, this.place.quay ? [] : this.water, this.level, this.place.slope)
    const ground = this.add(oneLand([plain, verge, ...(bank ? [bank] : []), ...(far ? [farLand(course, far, area, wet, this.place.slopes === undefined ? undefined : new THREE.Color(this.place.slopes))] : []), beyond.geometry]), land, false)!
    // The verge covers the open land beside the road, so paint only needs to lie on one of them there.
    const hidden = (x: number, y: number, z: number) => this.strip.covers(x, y, z)
    const coats = sharp.length ? paintGeometry(course, sharp, [{ g: verge }, { g: plain, hidden }, ...(bank ? [{ g: bank, hidden }] : [])], this.strip.all.length) : null
    if (coats) this.add(coats, paintMaterial(this.look), false)!.renderOrder = -1
    this.add(road, roadMaterial(this.look, this.place, theme, this.tunnels.list.map((t) => new THREE.Vector2(t.from, t.to).multiplyScalar(course.length)), (this.place.lanes ?? []).map((l) => new THREE.Vector2(...l).multiplyScalar(course.length)), this.place.odd && new THREE.Vector2(...this.place.odd.laps).multiplyScalar(course.length)), false)
    const sea = waterMesh(this.water, beyond.sea, square, this.look, theme, this.clock, this.place.water)
    if (sea) this.put(sea, false)

    if (!far) addSkyline(town, this.place, theme, area.x0 + area.w / 2, area.z0 + area.d / 2, (x, z) => course.survey(x, z).y)
    const built = builtMaterial(theme, this.look.wet)
    this.add(near, built.material)
    this.add(town, built.material)
    const crowd = this.add(seats, (this.audience = crowdMaterial(theme, this.place.fans)))
    // Only now that everybody has found a place on them.
    this.blocks.push(...(own?.mounds?.(course) ?? []))
    if (crowd) [this.sitting, crowd.customDepthMaterial] = [seated(crowd.geometry), crowdShadow()]
    const people = crowd && new Onlookers(crowd.geometry, night, this.place.fans)
    if (landmark) this.put(landmark, false)
    if (glows.length) this.object.add((this.halos = halos(glows)))
    if (small.length) this.object.add((this.beads = beads(small)))
    if (night) for (const lights of [this.halos, this.beads]) if (lights) lights.material.opacity = 0.9
    if (!shell.empty) this.add(shell, (this.shell = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6 })))
    const dressed = fronts?.meshes(this.look.wet, this.look)
    // Railings are too thin for their shadows to be missed.
    if (dressed) {
      const eye = new Eye(dressed.look)
      dressed.meshes.forEach((mesh, i) => eye.add(this.put(mesh, i === 0)))
      this.object.add(eye)
    }
    this.add(lamps, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), false)
    this.add(signs, new THREE.MeshStandardMaterial({ map: signTexture(course.replay.meta.corners.map((c) => c.n)), roughness: 0.6 }), false)
    if (!wire.empty) this.put(fenceMesh(wire, theme, !!own?.curved), false)

    const woods = [...trees, ...this.farWoods(beyond.spot)]
    const kinds = kindsOf(woods)
    const map = treeSheet(sun, kinds)
    const forest = new Forest(woods, theme, map, kinds)
    const tufts = this.place.land === 'grass' ? new Tufts(this.strip, this.place.verge, map, this.bare([...scenery.sand, ...scenery.paved, ...asMap(course, own?.bare)], lane, turfed(course, own?.paint))) : null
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
      people?.look(camera, high)
    })
    eye.add(forest.object)
    if (tufts) eye.add(tufts.mesh)
    if (people) eye.add(people.mesh)
    this.object.add(eye)

    // The scene only knows about colour maps, so the other textures go when the land does.
    ground.geometry.addEventListener('dispose', () => {
      for (const t of [this.look.tone.value, this.look.bump.value, this.look.turf.value, this.look.photo.value, plan, built.texture, map, coat?.texture, dressed?.texture]) t?.dispose()
    })
  }

  /** People who stand where others have built. */
  welcome(guests: Builder) {
    this.add(guests, this.audience, false)
  }

  /** Things others have built here, which cameras have to look past too. */
  obstruct(solids: { pts: THREE.Vector2[]; base: number; h: number }[]) {
    for (const s of solids) this.blocks.push({ ...s, away: s.pts.map((p) => this.course.survey(p.x, p.y).away), box: new THREE.Box2().setFromPoints(s.pts) })
  }

  /** 0 is by day, 1 when only the lamps along the road light the land, for a race that runs into the night. */
  setDark(amount: number) {
    // The long shadows on the land fade with the sun, and what is far from the lamps goes dark.
    this.look.shade.value = 0.86 - 0.61 * amount
    this.look.night.value = amount * 0.86
    if (this.halos) this.halos.material.opacity = 0.3 + 0.7 * amount
    if (this.beads) this.beads.material.opacity = lit(amount)
    // What is left of the light on it then comes from its own lamps, which are red.
    this.shell?.color.setRGB(1 - 0.92 * amount, 1 - 0.975 * amount, 1 - 0.965 * amount)
  }

  /** 0 is dry, 1 is soaked. */
  setWet(amount: number) {
    this.look.wet.value = amount
  }

  blocked = (x: number, z: number) =>
    !!this.pits?.(x, z, 1.5) ||
    this.beside(x, z).some((b) => x > b.box.min.x - 3 && x < b.box.max.x + 3 && z > b.box.min.y - 3 && z < b.box.max.y + 3)

  /** The buildings within 3 metres of a place, and some more. Thousands of trees and people ask, and looking at every building takes long. */
  private beside(x: number, z: number): Block[] {
    const { blocks, sorted } = this
    // More are added all the time while the world is built. Any other change starts afresh.
    if (sorted.of !== blocks || sorted.count > blocks.length || (sorted.count && sorted.last !== blocks[sorted.count - 1])) Object.assign(sorted, { of: blocks, count: 0, cells: new Map() })
    for (; sorted.count < blocks.length; sorted.count++) {
      const b = (sorted.last = blocks[sorted.count])
      const [x0, x1, z0, z1] = [b.box.min.x - 3, b.box.max.x + 3, b.box.min.y - 3, b.box.max.y + 3].map((v) => Math.floor(v / SQUARE))
      for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
        const list = sorted.cells.get(i * 65536 + j)
        if (list) list.push(b)
        else sorted.cells.set(i * 65536 + j, [b])
      }
    }
    return sorted.cells.get(Math.floor(x / SQUARE) * 65536 + Math.floor(z / SQUARE)) ?? NOBODY
  }

  /** 1 where the road is in a tunnel, easing to 0 over `reach` metres on both sides. */
  roof = (progress: number, reach = 0) => this.tunnels.cover(progress, reach)

  headroom(x: number, z: number): number {
    let room = Infinity
    for (const { a, b, wide, low } of this.spans) {
      // A gantry or a footbridge is past in a moment.
      if (wide < 12) continue
      const [lx, lz] = [b.x - a.x, b.y - a.y]
      const f = Math.min(1, Math.max(0, ((x - a.x) * lx + (z - a.y) * lz) / (lx * lx + lz * lz)))
      const up = low - this.course.survey(x, z).y
      if (up > 5 && Math.hypot(a.x + lx * f - x, a.y + lz * f - z) < wide / 2) room = Math.min(room, up)
    }
    return room
  }

  hides(from: THREE.Vector3, to: THREE.Vector3): boolean {
    for (const { x, y, z, dx, dz, half } of this.decks) {
      const [a, b] = [from, to].map((p) => (p.x - x) * dx + (p.z - z) * dz)
      if (a * b > 0) continue
      const f = a / (a - b || 1)
      const [px, pz] = [from.x + (to.x - from.x) * f - x, from.z + (to.z - from.z) * f - z]
      const up = from.y + (to.y - from.y) * f - y
      if (up > 5.2 && up < 9 && Math.abs(pz * dx - px * dz) < half) return true
    }
    const steps = Math.ceil(from.distanceTo(to) / 3)
    const p = new THREE.Vector3()
    // Big screens, tents and lorries, none of which is much higher than this.
    if (this.taken.some((t) => {
      const { f, gap } = nearLine(from.x, from.z, to.x, to.z, t)
      return gap < 5 && (from.y - to.y) * (1 - f) < 11
    })) return true
    // Only what is near the line at all is looked at in every step.
    const [x0, x1, z0, z1] = [Math.min(from.x, to.x), Math.max(from.x, to.x), Math.min(from.z, to.z), Math.max(from.z, to.z)]
    const blocks = this.blocks.filter(({ box: { min, max } }) => min.x <= x1 && max.x >= x0 && min.y <= z1 && max.y >= z0)
    const spans = this.spans.filter(({ a, b, wide }) => Math.min(a.x, b.x) - wide <= x1 && Math.max(a.x, b.x) + wide >= x0 && Math.min(a.y, b.y) - wide <= z1 && Math.max(a.y, b.y) + wide >= z0)
    const decks = this.decks.filter(({ x, z, half }) => x - half - 3 <= x1 && x + half + 3 >= x0 && z - half - 3 <= z1 && z + half + 3 >= z0)
    let indoors = this.tunnels.within(from.x, from.y, from.z)
    // From the camera itself on, since it may not stand inside anything either.
    for (let i = 0; i < steps; i++) {
      p.lerpVectors(from, to, i / steps)
      const now = this.tunnels.within(p.x, p.y, p.z)
      // The only ways in and out of a tunnel are its two ends.
      if (now !== indoors && !this.tunnels.mouth(p.x, p.z)) return true
      indoors = now
      // The towers that carry a footbridge.
      for (const { x, y, z, dx, dz, half } of decks) {
        const [ox, oz] = [p.x - x, p.z - z]
        if (p.y < y + 9.4 && Math.abs(ox * dx + oz * dz) < 2.5 && Math.abs(Math.abs(oz * dx - ox * dz) - half) < 2.2) return true
      }
      for (const { a, b, wide, low, high } of spans) {
        if (p.y < low - 0.5 || p.y > high + 0.5) continue
        const [lx, lz] = [b.x - a.x, b.y - a.y]
        const f = Math.min(1, Math.max(0, ((p.x - a.x) * lx + (p.z - a.y) * lz) / (lx * lx + lz * lz)))
        if (Math.hypot(a.x + lx * f - p.x, a.y + lz * f - p.z) < wide / 2 + 1) return true
      }
      const [cx, cz] = [Math.floor(p.x / 8), Math.floor(p.z / 8)]
      const round = i ? 1 : Math.ceil((this.widest + 2) / 8)
      for (let x = cx - round; x <= cx + round; x++) {
        for (let z = cz - round; z <= cz + round; z++) {
          for (const t of this.planted.get(`${x},${z}`) ?? []) {
            // Leaves close to the lens would fill the picture.
            if (Math.hypot(t.x - p.x, t.z - p.z) < (i ? 5.5 : t.wide + 2) && p.y < t.y + 17) return true
          }
        }
      }
      for (const b of blocks) {
        const { min, max } = b.box
        if (p.x < min.x || p.x > max.x || p.z < min.y || p.z > max.y || p.y > b.base + b.h || p.y < (b.from ?? -Infinity)) continue
        if (inside(b.pts, p.x, p.z)) return true
      }
    }
    return false
  }

  /** True when a building stands between two points. Its height on the map leaves out steep roofs, domes and walls round the edge. */
  walled(from: THREE.Vector3, to: THREE.Vector3): boolean {
    const [x0, x1, z0, z1] = [Math.min(from.x, to.x), Math.max(from.x, to.x), Math.min(from.z, to.z), Math.max(from.z, to.z)]
    const blocks = this.blocks.filter(({ box: { min, max } }) => min.x <= x1 && max.x >= x0 && min.y <= z1 && max.y >= z0)
    if (!blocks.length) return false
    const steps = Math.ceil(from.distanceTo(to) / 2)
    const p = new THREE.Vector3()
    // Balconies and the edges of roofs reach out beyond the walls.
    const long = Math.hypot(to.x - from.x, to.z - from.z) || 1
    const [ax, az] = [((to.z - from.z) / long) * 2, ((from.x - to.x) / long) * 2]
    for (let i = 0; i < steps; i++) {
      p.lerpVectors(from, to, i / steps)
      if (blocks.some((b) => p.y < b.base + b.h + 8 && p.y > (b.from ?? -Infinity) && [0, 1, -1].some((k) => inside(b.pts, p.x + ax * k, p.z + az * k)))) return true
    }
    return false
  }

  /** True when a rail, a wall or tyres beside a road cover what is at `to`. */
  covers(from: THREE.Vector3, to: THREE.Vector3): boolean {
    return this.guards.covers(from, to)
  }

  /** True close to people who sit on the grass. */
  picnic(spot: THREE.Vector3): boolean {
    return this.sitting.some((p) => p.distanceToSquared(spot) < 15 * 15)
  }

  /** True when a gantry or a bridge hangs over the line to a car, or right beside its start. */
  lids(from: THREE.Vector3, to: THREE.Vector3): boolean {
    const over = to.y + 4.5
    for (const { x, y, z, dx, dz, half } of this.decks) {
      const [a, b] = [from, to].map((p) => (p.x - x) * dx + (p.z - z) * dz)
      // Right beside one, its legs and stairs fill the picture.
      if (Math.abs(a) < 20 && Math.abs((from.z - z) * dx - (from.x - x) * dz) < half + 20) return true
      if (a * b > 0) continue
      const f = a / (a - b || 1)
      const [px, pz] = [from.x + (to.x - from.x) * f - x, from.z + (to.z - from.z) * f - z]
      const up = from.y + (over - from.y) * f - y
      if (up > 4.5 && up < 10 && Math.abs(pz * dx - px * dz) < half) return true
    }
    for (const { a, b, wide, low, high } of this.spans) {
      // Where the line of sight and the span cross on the map, if they do.
      const [sx, sz, lx, lz] = [to.x - from.x, to.z - from.z, b.x - a.x, b.y - a.y]
      if (low > to.y + 3 && low < from.y + 7) {
        // The stairs go on past its ends.
        const long = Math.hypot(lx, lz) || 1
        const along = ((from.x - a.x) * lx + (from.z - a.y) * lz) / long
        if (along > -20 && along < long + 20 && Math.abs((from.x - a.x) * lz - (from.z - a.y) * lx) / long < wide / 2 + 18) return true
      }
      const cross = sx * lz - sz * lx
      if (!cross) continue
      const f = ((a.x - from.x) * lz - (a.y - from.z) * lx) / cross
      const g = ((a.x - from.x) * sz - (a.y - from.z) * sx) / cross
      const reach = wide / 2 / (Math.hypot(sx, sz) || 1)
      // One of its legs close to the camera would pass right in front of the car.
      if (wide < 6 && f > 0 && f < 0.7 && Math.min(Math.abs(g), Math.abs(1 - g)) * Math.hypot(lx, lz) < 1.5) return true
      if (f < -reach || f > 1 || g < 0 || g > 1) continue
      const up = from.y + (over - from.y) * f
      if (up > low - 1 && up < high + 1) return true
    }
    return false
  }

  /** True when a catch fence stands between two points. */
  veils(from: THREE.Vector3, to: THREE.Vector3): boolean {
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 7)
    const [dx, dz] = [to.x - from.x, to.z - from.z]
    for (let i = 0; i <= steps; i++) {
      const [x, z] = [from.x + (dx * i) / steps, from.z + (dz * i) / steps]
      // Above every fence until the line has come down.
      if (from.y + ((to.y - from.y) * i) / steps > to.y + 9) continue
      for (let u = -1; u <= 1; u++) {
        for (let v = -1; v <= 1; v++) {
          for (const { a, b, high = FENCE } of this.fences.get(patchOf(x + u * 8, z + v * 8)) ?? []) {
            const [ex, ez] = [b[0] - a[0], b[2] - a[2]]
            const cross = dx * ez - dz * ex
            if (!cross) continue
            const f = ((a[0] - from.x) * ez - (a[2] - from.z) * ex) / cross
            const g = ((a[0] - from.x) * dz - (a[2] - from.z) * dx) / cross
            if (f > 0 && f < 1 && g >= 0 && g <= 1 && from.y + (to.y - from.y) * f < a[1] + high) return true
          }
        }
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
    if (this.tunnels.list.length) {
      // One that stands on a tunnel stays where it is.
      const under = Array.from({ length: 900 }, (_, i) => i / 900).filter((at) => {
        const c = course.at(at)
        return inside(pts, c.x, c.z)
      })
      if (under.length && under.every((at) => this.tunnels.cover(at, 25))) {
        const s = pts.map((q) => course.survey(q.x, q.y))
        const from = Math.max(...under.map(this.tunnels.top))
        base = Math.min(...s.map((q) => q.y))
        const block = { pts, h: Math.max(h, from - base + 9), base, away: s.map((q) => q.away), box: new THREE.Box2().setFromPoints(pts), from }
        this.blocks.push(block)
        return block
      }
    }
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
    // On a slope the map's height is not enough to clear the uphill side.
    const highest = Math.max(...pts.map((q) => course.survey(q.x, q.y).y))
    if (highest - base > 3) h = Math.max(h, highest - base + Math.min(h, 7))
    const block = { pts, h, base, away, box: new THREE.Box2().setFromPoints(pts) }
    this.blocks.push(block)
    return block
  }

  /** Blue water flush with a pale deck. */
  private pool(out: Builder, pts: THREE.Vector2[], bright: number) {
    const y = Math.max(...pts.map((p) => this.course.survey(p.x, p.y).y)) + 0.25
    const [blue, rim] = ['#35c4e0', '#e8e4da'].map((c) => new THREE.Color(c).multiplyScalar(bright))
    out.kind = 0
    for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) out.triangle(...(t.map((i) => [pts[i].x, y, pts[i].y]) as [Point, Point, Point]), blue)
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length]
      const long = p.distanceTo(q) || 1
      out.box((p.x + q.x) / 2, y - 1.5, (p.y + q.y) / 2, 1.4, 1.62, long + 1, (q.x - p.x) / long, (q.y - p.y) / long, rim)
    })
  }

  private stands(scenery: Scenery, slug: string): { block: Block; plan: StandPlan }[] {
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
      const plan = { runs, base: block.base, tall: rise(block.h, deep), roofed: deep > 7 && (slug === 'sepang' || roofed(block, toStart)) }
      block.h = plan.tall + (plan.roofed ? 6 : 1)
      out.push({ block, plan })
    }
    return out
  }

  /** Whether a spot is open ground, `gap` metres clear of everything. Taking it keeps trees away. */
  private free = (x: number, z: number, gap: number) => {
    const at = new THREE.Vector2(x, z)
    if (this.pits?.(x, z, gap) || this.blocks.some((b) => b.box.distanceToPoint(at) < gap) || this.taken.some((t) => t.distanceTo(at) < 5)) return false
    if (this.wet(x, z) !== null) return false
    const s = this.course.survey(x, z)
    if (s.away < this.fence(s.progress, x, z) + gap) return false
    this.taken.push(at)
    return true
  }

  /** Metres from the middle of the road to the barrier on the same side as a point. */
  private fence(progress: number, x: number, z: number, behind = 0) {
    const { all } = this.strip
    const i = Math.floor(progress * all.length) % all.length
    const { pose } = all[i]
    const side = (x - pose.x) * -pose.dz + (z - pose.z) * pose.dx < 0 ? -1 : 1
    const off = this.barriers[i * 2 + (side > 0 ? 1 : 0)]
    return Math.abs(this.strip.edge(i, side)) + (Number.isNaN(off) ? (this.theme.walls ? 3 - behind / 3 : 11) : off + behind) + (this.banks.has(i * side) ? 23 : 0)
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
    let [mid, deep] = [0, 0]
    for (let k = 0; k < 4200 * place.wooded; k++) {
      // Woods stand in belts whose crowns run together, a dozen trees to each.
      if (k % 12 === 0) [mid, deep] = [next(), 15 + next() ** 1.5 * 1500]
      const turn = (mid + (next() - 0.5) * (0.012 + 9 / (900 + deep)) + 1) % 1
      // Forest and fields change over with the bearing and the distance.
      const away = Math.max(10, deep + (next() - 0.5) * 50)
      const patch = 0.5 + 0.5 * Math.sin(turn * 40 + Math.sin(away / 160) * 2)
      if (patch > place.wooded + 0.25) continue
      const at = spot(turn, away)
      if (!at) continue
      let roll = next()
      const species = place.trees.find(([, share]) => (roll -= share) <= 0)?.[0] ?? place.trees[0][0]
      out.push({ ...at, y: at.y - 2.5 - next() * 2, species, size: 1.1 + away / 900 + next() * 0.4, turn: 0, tint: far.clone().multiplyScalar(0.62 + next() * 0.24) })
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
          return !this.blocked(x, z) && course.survey(x, z).away > Math.abs(off) - 3 && this.wet(x, z) === null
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
      addBankCrowd(people, a, b, i * (this.course.length / n), next)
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

  /** Tells where no grass grows, for the tufts. Asked for one stretch of road at a time, so that only what is near gets looked at. */
  private bare(rings: number[][], lane: THREE.Vector2[], painted: { pts: THREE.Vector2[]; grass: boolean }[] = []) {
    const boxed = <T extends { pts: THREE.Vector2[] }>(list: T[]) => list.filter((p) => p.pts.length > 2).map((p) => ({ ...p, box: new THREE.Box2().setFromPoints(p.pts) }))
    const beds = boxed(rings.map((r) => ({ pts: outline(r) })))
    // What was painted last comes first, as that is what shows.
    const coats = boxed(painted).reverse()
    /** Whether a spot lies inside a ring of which only the edges near it are left: those that a line from it towards +x can cross. */
    const within = (edges: [THREE.Vector2, THREE.Vector2][], x: number, z: number) => edges.reduce((odd, [a, b]) => (a.y > z !== b.y > z && x < a.x + ((b.x - a.x) * (z - a.y)) / (b.y - a.y) ? !odd : odd), false)
    const strip = new THREE.Box2().setFromPoints(lane.length ? lane : [new THREE.Vector2(1e9, 1e9)]).expandByScalar(18)
    const at = new THREE.Vector2()
    return (cx: number, cz: number, reach: number) => {
      const about = beds.filter((b) => b.box.distanceToPoint(at.set(cx, cz)) < reach)
      const over = coats.filter((b) => b.box.distanceToPoint(at) < reach).map(({ pts, box, grass }) => {
        const edges: [THREE.Vector2, THREE.Vector2][] = []
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [a, b] = [pts[j], pts[i]]
          if (Math.max(a.y, b.y) > cz - reach && Math.min(a.y, b.y) < cz + reach && Math.max(a.x, b.x) > cx - reach) edges.push([a, b])
        }
        return { box, grass, edges }
      })
      // The whole apron between the pit wall and the garages, not just the lane.
      const gone = strip.distanceToPoint(at)
      const apron = gone < reach ? lane.filter((p) => Math.hypot(p.x - cx, p.y - cz) < reach + 17) : []
      return (x: number, z: number) =>
        about.some((b) => b.box.containsPoint(at.set(x, z)) && inside(b.pts, x, z)) ||
        over.find((b) => b.box.containsPoint(at.set(x, z)) && within(b.edges, x, z))?.grass === false ||
        apron.some((p) => (p.x - x) ** 2 + (p.y - z) ** 2 < 289) ||
        // Last, as it takes longest.
        (gone < 80 && !!this.pits?.(x, z, 0.5))
    }
  }

  private trees(scenery: Scenery, extra: Planted[] = [], island?: Own['island'], uncleared?: Own['uncleared']): Tree[] {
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
      size *= place.crowns ?? 1
      const spread = (TREE[kind].wide / 2) * size
      if (s.away < this.fence(s.progress, x, z) + (theme.walls ? 1.5 : 2) + spread * (theme.walls ? 0.4 : 0.75)) return false
      // Woods are drawn thickest where the cameras go.
      if (thin && next() > Math.min(1, 260 / s.away)) return false
      if (this.wet(x, z) !== null || uncleared?.(x, z) === false || this.taken.some((t) => (t.x - x) ** 2 + (t.y - z) ** 2 < 49) || this.blocked(x, z)) return false
      const dark = nightFade(theme, s.away)
      const shade = (0.74 + next() * 0.48) * dark
      const tint = new THREE.Color(shade * (0.86 + next() * 0.32), shade, shade * (0.78 + next() * 0.26))
      if (place.leaves) tint.multiply(new THREE.Color(...place.leaves))
      out.push({ x, y: s.away < 60 ? this.level(x, z, s.y) : s.y, z, species: kind, size, turn: next() * 6.28, tint })
      return true
    }
    const single = Math.max(1, Math.ceil(scenery.trees.length / 2 / 1500))
    for (let i = 0; i + 1 < scenery.trees.length; i += 2 * single) plant(scenery.trees[i] / 10, -scenery.trees[i + 1] / 10, 0.5 + next() * 0.35, false)

    // Trees a circuit asks for by place stand close to its buildings, but never in one.
    const spot = new THREE.Vector2()
    const dry = (x: number, z: number) => !!island && ((x - island[0]) / island[2]) ** 2 + ((z - island[1]) / island[3]) ** 2 < 1
    for (const [x, z, size, kind = species(x, z), tint, sunk = 0] of extra) {
      const s = course.survey(x, z)
      if (s.away < this.fence(s.progress, x, z, 3) || this.pits?.(x, z, 1) || (!dry(x, z) && this.wet(x, z) !== null) || this.taken.some((t) => Math.hypot(t.x - x, t.y - z) < 5)) continue
      if (this.beside(x, z).some((b) => b.box.distanceToPoint(spot.set(x, z)) < 1.5 && [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].some(([dx, dz]) => inside(b.pts, x + dx, z + dz)))) continue
      const shade = 0.74 + next() * 0.4
      out.push({ x, y: (s.away < 60 ? this.level(x, z, s.y) : s.y) - sunk, z, species: kind, size, turn: next() * 6.28, tint: tint ? new THREE.Color(tint).multiplyScalar(shade * 1.8) : new THREE.Color(shade * (kind === 'conifer' ? 1.1 : 0.9 + next() * 0.3), shade, shade * 0.85) })
    }

    // Rows of palms, far enough back for cameras to stand in front of them.
    const { avenue } = place
    if (avenue) {
      const n = Math.round(course.length / avenue)
      for (let i = 0; i < n; i++) {
        const p = course.at(i / n)
        const e = course.edges(i / n)
        for (const off of [-e.left - 25, e.right + 25]) {
          const [x, z] = [p.x - p.dz * off, p.z + p.dx * off]
          if (course.survey(x, z).away > 24) plant(x, z, 0.7 + next() * 0.2, false)
        }
      }
      for (const { pts } of this.water) {
        pts.forEach((p, i) => {
          const q = pts[(i + 1) % pts.length]
          const long = p.distanceTo(q)
          for (let m = avenue / 2; m < long; m += avenue) {
            const [x, z] = [p.x + ((q.x - p.x) * m + (q.y - p.y) * 6) / long, p.y + ((q.y - p.y) * m - (q.x - p.x) * 6) / long]
            const { away } = course.survey(x, z)
            if (away > 24 && away < 160 && !out.some((t) => Math.hypot(t.x - x, t.z - z) < 9)) plant(x, z, 0.7 + next() * 0.2, false)
          }
        })
      }
    }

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
      const key = patchOf(t.x, t.z)
      const list = this.planted.get(key)
      const crown = { x: t.x, y: t.y, z: t.z, wide: Math.max(5.5, (TREE[t.species].wide / 2) * t.size) }
      if (list) list.push(crown)
      else this.planted.set(key, [crown])
      this.widest = Math.max(this.widest, crown.wide)
    }
    return out
  }
}

/** Water with one flat level for each connected body, however many pieces it comes in. */
/** Everything a circuit paints on its land that covers it, and whether that looks like grass: no tufts grow out of tarmac, gravel or paint. */
const turfed = (course: Course, paint: readonly Paint[] = []) => paint.filter((p) => !p.loose && (p.strength ?? 1) >= 0.95).flatMap((p) => {
  const { r, g, b } = new THREE.Color(p.color).convertLinearToSRGB()
  const grass = b < g * 0.76 && r < g * 1.2 && r > g * 0.55
  return pieces(course, p, 0).map((ring) => ({ pts: ring.map(([x, z]) => new THREE.Vector2(x, z)), grass }))
})

/** The same outline with every corner cut off twice. */
const rounded = (pts: THREE.Vector2[]) => [0, 1].reduce((p) => p.flatMap((a, i) => [a.clone().lerp(p[(i + 1) % p.length], 0.25), a.clone().lerp(p[(i + 1) % p.length], 0.75)]), pts)

function lakes(rings: number[][], course: Course, quay = false, soft = false): Lake[] {
  const pieces = rings.map(outline).filter((p) => p.length > 2).map((p) => (soft && p.length > 8 && Math.abs(THREE.ShapeUtils.area(p)) > 800 ? rounded(p) : p))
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
  const shore = pieces.map((pts) => {
    const all = pts.map((v) => course.survey(v.x, v.y))
    // At a quay the water stands just below the street, so go by the height of the road beside it.
    const near = quay ? all.filter((s) => s.away < 90) : []
    return near.length ? Math.min(...near.map((s) => course.at(s.progress).y)) - 0.7 : quay ? Infinity : Math.min(...all.map((s) => s.y))
  })
  const lowest = Math.min(...shore)
  return pieces.map((pts, i) => ({
    pts, level: Math.min(lowest === Infinity ? 0 : Infinity, ...shore.filter((_, j) => root(j) === root(i) || quay)) - 0.9,
  }))
}

