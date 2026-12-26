import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { beforeAll, describe, expect, it } from 'vitest'
import type { Circuit } from '../../engine/circuit'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import { boat } from '../boats'
import type { Block } from '../env-buildings'
import { Sheet } from '../facade-parts'
import { Fronts } from '../facades'
import { Kit } from '../landmark-kit'
import { Builder, inside, outline } from '../mesh'
import { themeOf } from '../theme'
import { guests, onLedge, rooftops, shades } from './balconies'
import { church, hotel, island, islandRing, rungs, stairs, villas } from './monte-carlo-parts'
import type { Site } from './own'

type P3 = readonly [number, number, number]

/** Keeps the corners of every face it is given. */
class Notes extends Builder {
  readonly faces: P3[][] = []
  override quad(...args: Parameters<Builder['quad']>) {
    this.faces.push(args.slice(0, 4) as unknown as P3[])
    super.quad(...args)
  }
}

let course: Course
let site: Site
let seats: Notes
/** Level faces of the houses, by the square metre-grid they touch. */
const floors = new Map<string, THREE.Triangle[]>()
const CELL = 8
const key = (x: number, z: number) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`

/** Heights of all the floors at a place. */
function under(x: number, z: number): number[] {
  const spot = new THREE.Vector3()
  const flat = new THREE.Triangle()
  return (floors.get(key(x, z)) ?? []).flatMap((t) => {
    flat.a.set(t.a.x, 0, t.a.z)
    flat.b.set(t.b.x, 0, t.b.z)
    flat.c.set(t.c.x, 0, t.c.z)
    const w = flat.getBarycoord(spot.set(x, 0, z), new THREE.Vector3())
    return w && Math.min(w.x, w.y, w.z) > -0.02 ? [t.a.y * w.x + t.b.y * w.y + t.c.y * w.z] : []
  })
}

beforeAll(async () => {
  const file = (name: string) => JSON.parse(readFileSync(`public/data/circuits/${name}.json`, 'utf8'))
  const circuit = file('monte-carlo') as Circuit
  course = new Course(await loadFromDisk('2025-monaco'), circuit)
  const fronts = Fronts.of('monte-carlo', course, themeOf('monte-carlo'))!
  const blocks: Block[] = circuit.scenery!.buildings.map((b: { p: number[]; h: number }) => {
    const pts = outline(b.p)
    const near = pts.map((p) => course.survey(p.x, p.y))
    return { pts, h: b.h, base: Math.min(...near.map((n) => n.y)), away: near.map((n) => n.away), box: new THREE.Box2().setFromPoints(pts) }
  })
  fronts.claim(blocks)
  for (const b of blocks) fronts.add(b, blocks)
  const [a, b, c, n] = Array.from({ length: 4 }, () => new THREE.Vector3())
  for (const g of fronts.shapes()) {
    const [at, index] = [g.getAttribute('position'), g.index!]
    for (let i = 0; i < index.count; i += 3) {
      const t = new THREE.Triangle(a.fromBufferAttribute(at, index.getX(i)).clone(), b.fromBufferAttribute(at, index.getX(i + 1)).clone(), c.fromBufferAttribute(at, index.getX(i + 2)).clone())
      if (Math.abs(t.getNormal(n).y) < 0.97) continue
      const [xs, zs] = [[t.a.x, t.b.x, t.c.x], [t.a.z, t.b.z, t.c.z]]
      for (let x = Math.floor(Math.min(...xs) / CELL); x <= Math.max(...xs) / CELL; x++) for (let z = Math.floor(Math.min(...zs) / CELL); z <= Math.max(...zs) / CELL; z++) {
        const k = `${x},${z}`
        if (!floors.has(k)) floors.set(k, [])
        floors.get(k)!.push(t)
      }
    }
  }
  seats = new Notes()
  site = { course, out: new Builder(), lamps: new Builder(), seats, bright: 1, night: false, level: (x, z) => course.survey(x, z).y, free: () => true, ledges: fronts.ledges }
}, 60_000)

describe('balconies', () => {
  it('has people on them who all stand on a floor', () => {
    guests(site, { share: 0.34, roofs: 0.55 })
    expect(seats.faces.length).toBeGreaterThan(150)
    const lost = seats.faces.flatMap(([a, b]) => [0.05, 0.5, 0.95].flatMap((f) => {
      const [x, y, z] = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]
      return under(x, z).some((h) => Math.abs(h - y) < 0.2) ? [] : [`${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(1)}`]
    }))
    expect(lost).toEqual([])
  })

  it('measures out of the house, not into it', () => {
    const l = { a: [0, 5, 0], b: [10, 5, 0], high: 3, back: 1, roof: false, house: [] } as const
    expect(onLedge(l, 0.5, 1, 2)).toEqual([5, 6, 2])
  })

  it('hangs awnings and puts things on roofs', () => {
    const roof = site.ledges!.find((l) => !l.roof)!
    const m = [...roof.house].reduce((s, p) => s.addScaledVector(p, 1 / roof.house.length), new THREE.Vector2())
    const before = site.out.triangles
    shades(site, m.x, m.y, { colors: ['#ffffff'], share: 1 })
    rooftops(site)
    expect(site.out.triangles).toBeGreaterThan(before + 100)
  })
})

describe('single pieces', () => {
  it('keeps the island behind the kerb and the inside of the bend', () => {
    const ring = islandRing(course)
    expect(ring.length).toBeGreaterThan(20)
    for (const p of ring) {
      const s = course.survey(p.x, p.y)
      const e = course.edges(s.progress)
      expect(s.away).toBeGreaterThan(Math.min(e.left, e.right) + 1.2)
    }
  })

  it('fills the island with a mound inside its rim that rises over both roads', () => {
    const spot = rungs(course)
    const ring = islandRing(course)
    for (const f of [0.1, 0.3, 0.5, 0.7]) {
      const [side, top] = [spot(f, 0.05), spot(f, 0.5)]
      const road = course.survey(top.x, top.z)
      expect(top.y - road.y).toBeGreaterThan(1.1)
      expect(top.y).toBeGreaterThan((side.y + spot(f, 0.95).y) / 2 + 0.6)
      expect(inside(ring, top.x, top.z)).toBe(true)
    }
  })

  it('puts nothing low over the road', () => {
    const out = new Notes()
    const here = { ...site, out }
    island(here)
    hotel(here)
    church(here)
    villas(here)
    stairs(here, 4.42, 1, 5.4, 5.6)
    stairs(here, 5.6, 1, 5.4, 5.6)
    const bad = out.faces.flat().filter(([x, y, z]) => {
      const s = course.survey(x, z)
      const e = course.edges(s.progress)
      return !(Number.isFinite(x + y + z)) || (s.away < Math.min(e.left, e.right) + 0.5 && y - s.y > -0.5 && y - s.y < 5)
    })
    expect(bad).toEqual([])
  })
})

describe('boats', () => {
  it('lie between their stern and their bow, with rails on board', () => {
    for (const long of [7, 14, 20, 32, 60]) for (let roll = 0.01; roll < 1; roll += 0.09) {
      const out = new Notes()
      const k = new Kit(out, new Builder(), { x: 0, y: 0, z: 0, fx: 0, fz: 1 } as Kit['s'], 1, false)
      const rails = boat(k, long, roll)
      const pts = out.faces.flat()
      const zs = pts.map((p) => p[2])
      expect(Math.max(...zs) - Math.min(...zs)).toBeLessThan(long * 1.15 + 3)
      expect(Math.max(...pts.map((p) => Math.abs(p[0])))).toBeLessThan(long * 0.25)
      expect(out.triangles).toBeLessThan(900)
      for (const [half, along, up] of rails) {
        expect(half).toBeLessThan(long * 0.15)
        expect(along).toBeLessThan(long)
        expect(up).toBeGreaterThan(0.5)
      }
    }
  })
})

describe('what stands out from houses', () => {
  it('is only drawn when the camera is near', () => {
    const sheet = new Sheet()
    const face = (x: number) => sheet.quad([x, 0, 0], [x + 1, 0, 0], [x + 1, 1, 0], [x, 1, 0])
    face(0)
    for (const x of [0, 1000]) {
      sheet.lump(x, 0, 5)
      sheet.loose = true
      face(x)
      sheet.loose = false
    }
    const { mesh, near } = sheet.mesh(new THREE.MeshBasicMaterial())
    const g = mesh.geometry
    // Two of them are listed twice, once to be seen and once for their shadows.
    expect(g.index!.count).toBe(30)
    near.look(new THREE.Vector3(1000, 2, 20))
    expect(g.drawRange.count).toBe(12)
    const drawn = () => Array.from(g.index!.array.slice(g.drawRange.start, g.drawRange.start + g.drawRange.count)).sort((a, b) => a - b)
    const both = [0, 0, 1, 2, 2, 3, 8, 8, 9, 10, 10, 11]
    expect(drawn()).toEqual(both)
    mesh.onBeforeShadow(null!, null!, null!, null!, null!, null!, null!)
    expect(drawn()).toEqual(both)
    mesh.onAfterShadow(null!, null!, null!, null!, null!, null!, null!)
    near.look(new THREE.Vector3(500, 2, 0))
    expect(g.drawRange.count).toBe(6)
  })
})
