import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { Course } from '../engine/course'
import type { Surroundings } from '../engine/circuit'
import { loadFromDisk } from '../engine/testing'
import type { Block } from './env-buildings'
import { WINDOWS } from './facade-look'
import { Ring, type Row, tidy } from './facade-parts'
import { anchor, Fronts, stacked } from './facades'
import { baku } from './facades/baku'
import { inside, outline } from './mesh'
import { themeOf } from './theme'

const square = [[0, 0], [30, 0], [30, 20], [0, 20]].map(([x, z]) => new THREE.Vector2(x, z))

describe('the parts of a front', () => {
  it('repeats the middle storeys until a building is as tall as the map says', () => {
    const rows: Row[] = [{ w: 'shop', h: 5 }, { w: 'rect', h: 3 }, { w: 'round', h: 4 }]
    for (const h of [5, 9, 14, 26, 61]) {
      const got = stacked(rows, h)
      expect(got[0].w).toBe('shop')
      expect(Math.abs(got.reduce((sum, r) => sum + r.h, 0) - h)).toBeLessThan(3)
      if (h > 8) expect(got[got.length - 1].w).toBe('round')
    }
  })

  it('finds the wall nearest to a place, and the way out of it', () => {
    const pts = tidy(square)
    const [spot, way] = anchor(pts, [15, 26])
    expect(spot.distanceTo(new THREE.Vector2(15, 20))).toBeLessThan(0.01)
    expect(inside(pts, spot.x + way.x, spot.y + way.y)).toBe(false)
    const [corner, out] = anchor(pts, [31, 21])
    expect(corner.distanceTo(new THREE.Vector2(30, 20))).toBeLessThan(0.01)
    expect(Math.abs(out.x)).toBeCloseTo(Math.SQRT1_2)
  })

  it('drops corners that make no difference', () => {
    const pts = tidy([...square.slice(0, 3), new THREE.Vector2(15, 20.05), ...square.slice(3)])
    expect(pts).toHaveLength(4)
  })

  it('makes one wall out of each straight side', () => {
    const runs = new Ring(tidy(square)).runs(() => ({ front: true, hidden: false }))
    expect(runs.map((r) => Math.round(r.long)).sort()).toEqual([20, 20, 30, 30])
  })
})

describe('Baku', async () => {
  const replay = await loadFromDisk('2026-azerbaijan')
  const map = JSON.parse(readFileSync('public/data/circuits/baku.json', 'utf8'))
  const far: Surroundings = JSON.parse(readFileSync('public/data/circuits/baku.far.json', 'utf8'))
  const course = new Course(replay, map)
  const blocks = (): Block[] => map.scenery.buildings.map((b: { p: number[]; h: number }) => {
    const pts = outline(b.p)
    const near = pts.map((p) => course.survey(p.x, p.y))
    return { pts, h: b.h, base: Math.min(...near.map((n) => n.y)), away: near.map((n) => n.away), box: new THREE.Box2().setFromPoints(pts) }
  })

  it('has a building on the map for every record, and no two records for one', () => {
    const outlines = [...blocks().map((b) => b.pts), ...far.buildings.map((b) => outline(b.p))]
    const taken = new Map<THREE.Vector2[], number>()
    baku.buildings.forEach((record, i) => {
      const spots = (typeof record.at[0] === 'number' ? [record.at] : record.at) as [number, number][]
      for (const [x, z] of spots) {
        // Some outlines on the map overlap a little.
        const here = outlines.filter((p) => inside(p, x, z))
        expect(here.length, `nothing stands at ${x}, ${z}`).toBeGreaterThan(0)
        const free = here.find((p) => (taken.get(p) ?? i) === i)
        expect(free, `two records for the building at ${x}, ${z}`).toBeDefined()
        taken.set(free!, i)
      }
    })
  })

  it('only uses looks and windows that there are', () => {
    const rows = [...Object.values(baku.looks), ...baku.buildings, ...baku.buildings.flatMap((b) => b.parts ?? []), ...(baku.walls ?? []), ...(baku.walls ?? []).flatMap((w) => w.parts ?? [])].flatMap((l) => l.rows ?? [])
    for (const row of rows) {
      expect(Object.keys(WINDOWS)).toContain(row.w)
      expect(row.h).toBeGreaterThan(1)
    }
    for (const { like } of [...baku.buildings, ...(baku.walls ?? [])]) expect(baku.looks[like]).toBeDefined()
    for (const street of baku.streets) for (const name of street.looks) expect(baku.looks[name]).toBeDefined()
  })

  it('has a street for every part of the lap', () => {
    for (let lap = 0; lap <= 100; lap += 0.5) for (const side of [-1, 1]) {
      expect(baku.streets.some((s) => lap >= s.from && lap <= s.to && (!s.side || s.side === side)), `${lap} ${side}`).toBe(true)
    }
  })

  it('dresses every house by the road, off the road, and within what a phone can draw', () => {
    const fronts = Fronts.of('baku', course, themeOf('baku'))!
    const all = blocks()
    fronts.claim(all)
    for (const b of all) expect(fronts.add(b, all) || Math.min(...b.away) > 300).toBe(true)
    fronts.addWalls()
    fronts.addFar(far, (x, z) => !all.some((b) => inside(b.pts, x, z)))
    expect(fronts.triangles).toBeGreaterThan(50_000)
    expect(fronts.triangles).toBeLessThan(160_000)
    const shapes = fronts.shapes()
    expect(shapes.length).toBeLessThanOrEqual(2)
    const box = new THREE.Vector3()
    let bad = 0
    for (const geometry of shapes) {
      const at = geometry.getAttribute('position')
      for (let i = 0; i < at.count; i += 7) {
        box.fromBufferAttribute(at, i)
        expect(Number.isFinite(box.x + box.y + box.z)).toBe(true)
        const s = course.survey(box.x, box.z)
        const e = course.edges(s.progress)
        // The map has corners that touch the road, which the world moves aside before it builds.
        if (s.away < Math.min(e.left, e.right) - 1 && box.y - s.y < 5) bad++
      }
    }
    expect(bad).toBe(0)
  }, 30_000)

  it('leaves circuits without a town alone', () => {
    expect(Fronts.of('monza', course, themeOf('monza'))).toBeNull()
  })
})
