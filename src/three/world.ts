import * as THREE from 'three'
import type { Circuit, Scenery } from '../engine/circuit'
import type { Course } from '../engine/course'
import { Builder, inside, outline, withGrain } from './mesh'
import { buildRoad, type Point } from './road'
import { boardTexture, canvasTexture, crowd, grain, litWindows, random, windows } from './textures'
import { type Theme } from './theme'

/** Land drawn beyond the outermost bits of track, in metres. */
const MARGIN = 550
const CELLS = 190
const MAX_TREES = 3600
const NONE: Scenery = { stands: [], buildings: [], water: [], woods: [], sand: [], paved: [], trees: [] }

interface Lake {
  pts: THREE.Vector2[]
  level: number
}

interface Block {
  pts: THREE.Vector2[]
  h: number
  /** Height of the land under it, and the distance from the track to each corner. */
  base: number
  away: number[]
  box: THREE.Box2
}

/** Everything that stays still: land, road, buildings, trees, sky and light. */
export class World {
  readonly object = new THREE.Group()
  private blocks: Block[] = []
  /** Trees by 8 m square, to look up the ones near a point. */
  private planted = new Map<string, { x: number; y: number; z: number }[]>()
  private roadMaterial: THREE.MeshStandardMaterial
  private wet = -1

  constructor(private course: Course, circuit: Circuit | null, private theme: Theme) {
    const scenery = circuit?.scenery ?? NONE
    const b = course.bounds()
    const area = { x0: b.x0 - MARGIN, z0: b.z0 - MARGIN, w: b.x1 - b.x0 + MARGIN * 2, d: b.z1 - b.z0 + MARGIN * 2 }
    const speckle = grain()
    const water = lakes(scenery, course)

    this.water(water)
    this.solids(scenery)
    this.stands(scenery)
    const shade = this.trees(scenery, water)
    const painted = this.paint(area, scenery, water, shade)
    const land = withGrain(
      new THREE.MeshStandardMaterial({ map: painted, vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
      speckle, 9, 0.5,
    )
    const lane = course.replay.meta.pitLane.map(([x, y]) => new THREE.Vector2(x / 10, -y / 10))
    const { road, verge, walls } = buildRoad(course, theme, lane)
    const uv = verge.getAttribute('uv') as THREE.BufferAttribute
    const at = verge.getAttribute('position')
    for (let i = 0; i < at.count; i++) {
      uv.setXY(i, (at.getX(i) - area.x0) / area.w, 1 - (at.getZ(i) - area.z0) / area.d)
    }
    this.place(new THREE.Mesh(this.terrain(area, water), land), false)
    this.place(new THREE.Mesh(verge, land), false)

    this.roadMaterial = withGrain(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), speckle, 3.1, 0.55)
    this.place(new THREE.Mesh(road, this.roadMaterial), false)
    this.place(new THREE.Mesh(walls, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide })))

    this.boards()
    this.gantry()

    this.setWet(0)
  }

  /** 0 is dry, 1 is soaked. */
  setWet(amount: number) {
    if (Math.abs(amount - this.wet) < 0.01) return
    this.wet = amount
    this.roadMaterial.roughness = 0.95 - amount * 0.67
    this.roadMaterial.color.setScalar(1 - amount * 0.4)
  }

  blocked = (x: number, z: number) =>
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
            if (Math.hypot(t.x - p.x, t.z - p.z) < 4.5 && p.y < t.y + 14) return true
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

  private add(builder: Builder, material: THREE.Material) {
    if (!builder.empty) this.place(new THREE.Mesh(builder.build(), material))
  }

  /** Everything catches shadows. The land and the road do not throw them. */
  private place(mesh: THREE.Mesh, casts = true) {
    mesh.receiveShadow = true
    mesh.castShadow = casts
    this.object.add(mesh)
  }

  /** The land seen from above, painted once: grass, woods, tarmac, gravel and the strip by the road. */
  private paint(area: { x0: number; z0: number; w: number; d: number }, scenery: Scenery, water: Lake[], trees: { x: number; z: number; r: number }[]) {
    const { theme, course } = this
    const size = 2048
    const texture = canvasTexture(size, size, (ctx) => {
      ctx.fillStyle = theme.ground
      ctx.fillRect(0, 0, size, size)
      const next = random(21)
      for (let i = 0; i < 500; i++) {
        ctx.fillStyle = next() > 0.5 ? 'rgba(255,255,220,.05)' : 'rgba(0,20,0,.05)'
        ctx.beginPath()
        ctx.ellipse(next() * size, next() * size, 20 + next() * 90, 15 + next() * 50, next() * 3, 0, 7)
        ctx.fill()
      }
      ctx.setTransform(size / area.w, 0, 0, size / area.d, (-area.x0 * size) / area.w, (-area.z0 * size) / area.d)
      const fill = (rings: THREE.Vector2[][], color: string) => {
        ctx.fillStyle = color
        for (const pts of rings) {
          ctx.beginPath()
          pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
          ctx.closePath()
          ctx.fill()
        }
      }
      fill(scenery.woods.map(outline), theme.trees)
      const track = new Path2D()
      for (let i = 0; i < 1000; i++) {
        const p = course.at(i / 1000)
        if (i) track.lineTo(p.x, p.z)
        else track.moveTo(p.x, p.z)
      }
      track.closePath()
      ctx.lineJoin = 'round'
      ctx.strokeStyle = theme.verge
      ctx.lineWidth = theme.walls ? 22 : 40
      ctx.stroke(track)
      fill(scenery.paved.map(outline), '#7d8185')
      fill(scenery.sand.map(outline), '#d3bf94')
      fill(water.map((w) => w.pts), '#7d8272')

      // Shadows never move, so they are painted on as well.
      ctx.fillStyle = theme.sky === 'night' ? 'rgba(0,0,0,.12)' : 'rgba(12,22,30,.16)'
      const cast = (h: number) => [-0.5 * h, -0.35 * h]
      for (const b of this.blocks) {
        const [sx, sz] = cast(Math.min(b.h, 40))
        for (const f of [0.25, 0.5, 0.75, 1]) {
          ctx.globalAlpha = 0.45
          ctx.beginPath()
          b.pts.forEach((p, i) => (i ? ctx.lineTo(p.x + sx * f, p.y + sz * f) : ctx.moveTo(p.x + sx * f, p.y + sz * f)))
          ctx.closePath()
          ctx.fill()
        }
      }
      ctx.globalAlpha = 1
      ctx.beginPath()
      for (const s of trees) {
        ctx.moveTo(s.x - 1.8 * s.r + 2.6 * s.r, s.z - 1.2 * s.r)
        ctx.ellipse(s.x - 1.8 * s.r, s.z - 1.2 * s.r, 2.6 * s.r, 2.2 * s.r, 0, 0, 7)
      }
      ctx.fill()

      if (theme.sky !== 'night') return
      // Floodlights reach the track and its surroundings. Everything further out is dark.
      const dark = document.createElement('canvas')
      dark.width = dark.height = size
      const shade = dark.getContext('2d')!
      shade.fillStyle = 'rgba(6,9,18,.8)'
      shade.fillRect(0, 0, size, size)
      shade.setTransform(ctx.getTransform())
      shade.globalCompositeOperation = 'destination-out'
      shade.lineJoin = 'round'
      for (let w = 150; w >= 40; w -= 11) {
        shade.strokeStyle = 'rgba(0,0,0,.2)'
        shade.lineWidth = w
        shade.stroke(track)
      }
      ctx.resetTransform()
      ctx.drawImage(dark, 0, 0)
    })
    return texture
  }

  /** The height of the land, or of the lower road where one passes over another. */
  private level(x: number, z: number, y: number) {
    const low = this.course.lowestNear(x, z, 22)
    return low < y - 3.5 ? low : y
  }

  private terrain(area: { x0: number; z0: number; w: number; d: number }, water: Lake[]) {
    const { course } = this
    const g = new THREE.PlaneGeometry(area.w, area.d, CELLS, CELLS)
    g.rotateX(-Math.PI / 2)
    g.translate(area.x0 + area.w / 2, 0, area.z0 + area.d / 2)
    const p = g.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      const [x, z] = [p.getX(i), p.getZ(i)]
      const s = course.survey(x, z)
      let y = s.y
      if (s.away < 60) {
        // Sink the land under the road and its verge, which are drawn as their own surface,
        // and follow the lower road where one passes over another.
        y = this.level(x, z, y) - 2.4 * (1 - THREE.MathUtils.smoothstep(s.away, 13, 25))
      }
      const lake = s.away > 18 && water.find((w) => inside(w.pts, x, z))
      if (lake) y = Math.min(y, lake.level - 1.5)
      p.setY(i, y)
    }
    g.computeVertexNormals()
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3))
    return g
  }

  private water(water: Lake[]) {
    const b = new Builder()
    const blue = new THREE.Color({ day: '#3f7d9c', dusk: '#476a86', night: '#1c3646' }[this.theme.sky])
    for (const { pts, level } of water) {
      const v = (i: number): Point => [pts[i].x, level, pts[i].y]
      for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts, [])) b.triangle(v(k), v(j), v(i), blue)
    }
    this.add(b, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 0.1, side: THREE.DoubleSide }))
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

  private solids(scenery: Scenery) {
    const walls = new Builder()
    const roofs = new Builder()
    const next = random(9)
    const shades = ['#d9d4c8', '#c7c9c8', '#e4ddcd', '#b9b4aa', '#d3c3ac', '#a9b1b6'].map((c) => new THREE.Color(c))
    const roof = ['#8d8f90', '#a09a90', '#777c80', '#a7755f'].map((c) => new THREE.Color(c))
    for (const s of scenery.buildings) {
      const b = this.block(s, 2.5)
      if (!b) continue
      const shade = shades[Math.floor(next() * shades.length)]
      const top = b.base + b.h
      const seed = Math.floor(next() * 8)
      b.pts.forEach((p, i) => {
        const q = b.pts[(i + 1) % b.pts.length]
        const [u, v] = [p.distanceTo(q) / 8, b.h / 3.5]
        walls.quad([q.x, b.base - 3, q.y], [p.x, b.base - 3, p.y], [p.x, top, p.y], [q.x, top, q.y], shade,
          [seed + u, -3 / 3.5, seed, -3 / 3.5, seed, v, seed + u, v])
      })
      const tint = roof[Math.floor(next() * roof.length)]
      const v = (i: number): Point => [b.pts[i].x, top, b.pts[i].y]
      for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(b.pts, [])) roofs.triangle(v(k), v(j), v(i), tint)
    }
    const lit = litWindows()
    lit.repeat.set(1 / 4, 1 / 8)
    this.add(walls, new THREE.MeshStandardMaterial({
      vertexColors: true, map: windows(), side: THREE.DoubleSide, color: this.theme.sky === 'night' ? '#6d7382' : '#ffffff',
      ...(this.theme.sky !== 'day' && { emissive: '#ffffff', emissiveMap: lit, emissiveIntensity: 1.6 }),
    }))
    this.add(roofs, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }))
  }

  /** Grandstands: seats that climb away from the track, over solid walls. */
  private stands(scenery: Scenery) {
    const seats = new Builder()
    const walls = new Builder()
    const white = new THREE.Color('#ffffff')
    const side = new THREE.Color('#9aa1a7')
    for (const s of scenery.stands) {
      const b = this.block(s, 5)
      if (!b) continue
      const [near, far] = [Math.min(...b.away), Math.max(...b.away)]
      const middle = b.box.getCenter(new THREE.Vector2())
      const { dx, dz } = this.course.at(this.course.survey(middle.x, middle.y).progress)
      const deep = Math.max(far - near, 2)
      const height = b.away.map((d) => b.base + 1.4 + ((d - near) / deep) * Math.max(b.h - 1.4, 3))
      const v = (i: number): Point => [b.pts[i].x, height[i], b.pts[i].y]
      const uv = (i: number) => [(b.pts[i].x * dx + b.pts[i].y * dz) / 12, (b.away[i] - near) / 5.1]
      for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(b.pts, [])) {
        seats.triangle(v(k), v(j), v(i), white, [...uv(k), ...uv(j), ...uv(i)])
      }
      b.pts.forEach((p, i) => {
        const j = (i + 1) % b.pts.length
        const q = b.pts[j]
        walls.quad([q.x, b.base - 3, q.y], [p.x, b.base - 3, p.y], [p.x, height[i], p.y], [q.x, height[j], q.y], side)
      })
    }
    this.add(seats, new THREE.MeshStandardMaterial({ vertexColors: true, map: crowd(), side: THREE.DoubleSide }))
    this.add(walls, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }))
  }

  /** Plants the trees, and returns where their shadows fall. */
  private trees(scenery: Scenery, water: Lake[]) {
    const { course, theme } = this
    const next = random(33)
    const spots: { x: number; y: number; z: number }[] = []
    const clear = theme.walls ? 6 : 13
    const plant = (x: number, z: number, thin: boolean) => {
      const s = course.survey(x, z)
      const e = course.edges(s.progress)
      if (s.away < Math.max(e.left, e.right) + clear) return
      // Woods are drawn thickest where the cameras go.
      if (thin && next() > Math.min(1, 160 / s.away)) return
      if (this.blocked(x, z) || water.some((w) => inside(w.pts, x, z))) return
      spots.push({ x, y: s.away < 60 ? this.level(x, z, s.y) : s.y, z })
    }
    const single = Math.max(1, Math.ceil(scenery.trees.length / 2 / 1500))
    for (let i = 0; i + 1 < scenery.trees.length; i += 2 * single) plant(scenery.trees[i] / 10, -scenery.trees[i + 1] / 10, false)

    const woods = scenery.woods.map(outline).filter((p) => p.length > 2)
    const areas = woods.map((p) => Math.abs(THREE.ShapeUtils.area(p)))
    const total = areas.reduce((a, b) => a + b, 0)
    const spacing = Math.max(75, total / (MAX_TREES * 2))
    woods.forEach((pts, i) => {
      const box = new THREE.Box2().setFromPoints(pts)
      const tries = Math.min(6000, ((box.max.x - box.min.x) * (box.max.y - box.min.y)) / spacing)
      if (areas[i] < 60) return
      for (let k = 0; k < tries && spots.length < MAX_TREES; k++) {
        const [x, z] = [box.min.x + next() * (box.max.x - box.min.x), box.min.y + next() * (box.max.y - box.min.y)]
        if (inside(pts, x, z)) plant(x, z, true)
      }
    })
    const shadows: { x: number; z: number; r: number }[] = []
    if (!spots.length) return shadows

    const crown: THREE.BufferGeometry = theme.palms ? palmCrown() : new THREE.IcosahedronGeometry(1, 1)
    const q = crown.getAttribute('position')
    const shape = random(2)
    const dents = new Map<string, number>()
    for (let i = 0; i < q.count && !theme.palms; i++) {
      const key = [q.getX(i), q.getY(i), q.getZ(i)].map((v) => v.toFixed(2)).join()
      if (!dents.has(key)) dents.set(key, 0.8 + shape() * 0.35)
      const d = dents.get(key)!
      q.setXYZ(i, q.getX(i) * d * 2.7, 4.9 + q.getY(i) * d * 3.4, q.getZ(i) * d * 2.7)
    }
    crown.computeVertexNormals()
    const tall = theme.palms ? 7.4 : 3
    const trunk = new THREE.CylinderGeometry(0.16, 0.27, tall, 5, 1, true)
    trunk.translate(0, tall / 2 - 0.6, 0)
    const leaves = new THREE.InstancedMesh(crown, new THREE.MeshStandardMaterial({ flatShading: true, side: theme.palms ? THREE.DoubleSide : THREE.FrontSide }), spots.length)
    const trunks = new THREE.InstancedMesh(trunk, new THREE.MeshStandardMaterial({ color: '#5a4a3a' }), spots.length)
    const m = new THREE.Matrix4()
    const base = new THREE.Color(theme.trees)
    spots.forEach((s, i) => {
      const size = 0.8 + next() * 0.9
      shadows.push({ x: s.x, z: s.z, r: size })
      const square = `${Math.floor(s.x / 8)},${Math.floor(s.z / 8)}`
      this.planted.set(square, [...(this.planted.get(square) ?? []), s])
      m.makeRotationY(next() * 6.28).scale(new THREE.Vector3(size, size * (0.9 + next() * 0.35), size)).setPosition(s.x, s.y, s.z)
      leaves.setMatrixAt(i, m)
      trunks.setMatrixAt(i, m)
      leaves.setColorAt(i, base.clone().offsetHSL((next() - 0.5) * 0.04, 0, (next() - 0.5) * 0.09))
    })
    this.place(leaves)
    this.place(trunks)
    return shadows
  }

  /** A numbered board before each corner, facing the cars. */
  private boards() {
    const { course } = this
    const { corners } = course.replay.meta
    const faces = new Builder()
    const posts = new Builder()
    const white = new THREE.Color('#ffffff')
    const grey = new THREE.Color('#70767b')
    corners.slice(0, 32).forEach((c, i) => {
      const corner = course.survey(c.x / 10, -c.y / 10).progress
      const p = corner - 25 / course.length
      const outside = course.bend(corner) > 0 ? -1 : 1
      const e = course.edges(p)
      const off = outside * ((outside < 0 ? e.left : e.right) + (this.theme.walls ? 2.6 : 6))
      const o = course.at(p, off)
      const s = course.survey(o.x, o.z)
      if (s.away < Math.abs(off) - 1 || this.blocked(o.x, o.z) || course.isBridge(p)) return
      const v = (side: number, h: number): Point => [o.x - o.dz * side * 0.8, s.y + h, o.z + o.dx * side * 0.8]
      const [u, w] = [(i % 8) / 8, 1 - Math.floor(i / 8) / 4]
      faces.quad(v(-1, 1.9), v(1, 1.9), v(1, 3.5), v(-1, 3.5), white, [u, w - 0.25, u + 0.125, w - 0.25, u + 0.125, w, u, w])
      posts.box(o.x + o.dx * 0.05, s.y + 1.9, o.z + o.dz * 0.05, 1.6, 1.6, 0.06, o.dx, o.dz, grey)
      posts.box(o.x + o.dx * 0.06, s.y - 1, o.z + o.dz * 0.06, 0.14, 4.2, 0.08, o.dx, o.dz, grey)
    })
    this.add(faces, new THREE.MeshBasicMaterial({ map: boardTexture(corners.map((c) => c.n)) }))
    this.add(posts, new THREE.MeshStandardMaterial({ vertexColors: true }))
  }

  /** The start lights, on a beam just past the start line. */
  private gantry() {
    const { course } = this
    const b = new Builder()
    const lamps = new Builder()
    const line = (course.startLine() + 12) / course.length
    const p = course.at(line)
    const { left, right } = course.edges(line)
    const dark = new THREE.Color('#2b2f34')
    const red = new THREE.Color('#5c1414')
    const at = (off: number) => [p.x - p.dz * off, p.z + p.dx * off]
    for (const off of [-left - 1.2, right + 1.2]) {
      const [x, z] = at(off)
      b.box(x, p.y - 2, z, 0.5, 9.4, 0.5, p.dx, p.dz, dark)
    }
    const [mx, mz] = at((right - left) / 2)
    b.box(mx, p.y + 6.4, mz, left + right + 2.9, 1, 0.6, p.dx, p.dz, dark)
    for (let i = -2; i <= 2; i++) {
      const [x, z] = at((right - left) / 2 + i * 1.3)
      b.box(x, p.y + 5.2, z, 0.8, 1.5, 0.4, p.dx, p.dz, dark)
      lamps.box(x - p.dx * 0.22, p.y + 5.4, z - p.dz * 0.22, 0.5, 0.45, 0.1, p.dx, p.dz, red)
      lamps.box(x - p.dx * 0.22, p.y + 6, z - p.dz * 0.22, 0.5, 0.45, 0.1, p.dx, p.dz, red)
    }
    this.add(b, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }))
    this.add(lamps, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }))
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

/** Leaves of a palm: seven that arch up and hang down. */
function palmCrown() {
  const b = new Builder()
  const white = new THREE.Color('#ffffff')
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const v = (r: number, h: number, w: number): Point => [c * r - s * w, 6.6 + h, s * r + c * w]
    b.quad(v(0, 0, -0.15), v(0, 0, 0.15), v(1.5, 0.7, 0.5), v(1.5, 0.7, -0.5), white)
    b.quad(v(1.5, 0.7, -0.5), v(1.5, 0.7, 0.5), v(3, -0.9, 0.12), v(3, -0.9, -0.12), white)
  }
  return b.build()
}
