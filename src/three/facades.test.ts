import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { Course } from '../engine/course'
import type { Surroundings } from '../engine/circuit'
import { loadFromDisk } from '../engine/testing'
import { guests } from './circuits/balconies'
import type { Block } from './env-buildings'
import type { Point } from './env-road'
import { ROOFED, type Window, WINDOWS } from './facade-look'
import { type Look, Mason, Ring, type Row, Sheet, tidy } from './facade-parts'
import { anchor, Fronts, stacked } from './facades'
import { baku } from './facades/baku'
import { Builder, inside, outline } from './mesh'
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

describe('a sheet of fronts', () => {
  it('draws every storey, and throws the shadow of a wall with one face', () => {
    const [solid, open] = [new Sheet(), new Sheet()]
    const look: Look = { bay: 3, rows: ['shop', 'rect', 'round', 'rect', 'round'].map((w) => ({ w: w as Window, h: 4 })), wall: '#ffffff', trim: '#ffffff', frame: '#ffffff', finish: 'ashlar', cornice: 0.6, roof: { form: 'flat' } }
    new Mason(solid, open).volume(look, tidy(square), 0, () => 0, () => ({ front: true, hidden: false }), true, 0)
    const { mesh } = solid.mesh(new THREE.MeshBasicMaterial())
    const { geometry } = mesh
    const whole = { ...geometry.drawRange }
    expect(whole).toEqual({ start: 0, count: solid.triangles * 3 })
    mesh.onBeforeShadow(null!, null!, null!, null!, null!, null!, null!)
    expect(geometry.drawRange.count).toBeGreaterThan(0)
    expect(geometry.drawRange.count).toBeLessThan(whole.count / 3)
    expect(geometry.drawRange.start + geometry.drawRange.count).toBe(geometry.index!.count)
    mesh.onAfterShadow(null!, null!, null!, null!, null!, null!, null!)
    expect(geometry.drawRange).toEqual(whole)
  })
})

describe('a flat roof', () => {
  it('has the colours from above only if it has none of its own', () => {
    const surfaces = (color?: string) => {
      const solid = new Sheet()
      const look: Look = { bay: 3, rows: [{ w: 'rect', h: 4 }], wall: '#ffffff', trim: '#ffffff', frame: '#ffffff', finish: 'render', cornice: 0, roof: { form: 'flat', color } }
      new Mason(solid, new Sheet()).volume(look, tidy(square), 0, () => 0, () => ({ front: true, hidden: false }), true, 0)
      const kind = solid.build().getAttribute('kind')
      return Array.from({ length: kind.count }, (_, i) => kind.getX(i))
    }
    expect(surfaces().some((k) => k >= ROOFED)).toBe(true)
    expect(surfaces('#6f8450').some((k) => k >= ROOFED)).toBe(false)
  })
})

describe('a house by the road', () => {
  const look: Look = { bay: 5, rows: [{ w: 'shop', h: 5 }, { w: 'twin', h: 4 }], wall: '#ffffff', trim: '#ffffff', frame: '#ffffff', finish: 'ashlar', cornice: 0, back: 'bare', roof: { form: 'flat' } }
  const built = (more: Partial<Look>, front = true) => {
    const solid = new Sheet()
    const mason = new Mason(solid, new Sheet())
    mason.volume({ ...look, ...more }, tidy(square), 0, () => 0, () => ({ front, hidden: false }), true, 0)
    return { triangles: solid.triangles, has: (w: Window) => [...mason.pictures].some((s) => s % 64 === Object.keys(WINDOWS).indexOf(w)) }
  }

  it('has leaves at the heads of its broad and slim pillars only', () => {
    for (const posts of ['broad', 'slim'] as const) expect(built({ rows: [look.rows[0], { w: 'twin', h: 4, posts }] }).has('capital')).toBe(true)
    expect(built({ rows: [look.rows[0], { w: 'twin', h: 4, posts: 'flat' }] }).has('capital')).toBe(false)
  })

  it('shows the windows of its front on its side walls where it is told to, but no shops', () => {
    expect(built({}, false).has('twin')).toBe(false)
    const flanked = built({ flanks: true }, false)
    expect(flanked.has('twin')).toBe(true)
    expect(flanked.has('shop')).toBe(false)
  })

  it('keeps the ceiling of an open arcade inside the house where its front bends', () => {
    // Two sides that lean in towards the middle: a straight line from end to end would lie out in the street.
    const bent = [[0, 0], [20, 6], [40, 0], [40, 40], [0, 40]].map(([x, z]) => new THREE.Vector2(x, z))
    const solid = new Sheet()
    new Mason(solid, new Sheet()).volume({ ...look, rows: [{ w: 'openArch', h: 5, deep: 3, behind: 'shop' }, { w: 'rect', h: 3 }] }, bent, 0, () => 0, () => ({ front: true, hidden: false }), true, 0)
    const { geometry } = solid.mesh(new THREE.MeshBasicMaterial()).mesh
    const [at, index] = [geometry.getAttribute('position'), geometry.index!]
    let ceilings = 0
    for (let i = 0; i < solid.triangles * 3; i += 3) {
      const three = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(at, index.getX(i + k)))
      if (three.some((p) => Math.abs(p.y - 4.95) > 0.02)) continue
      const m = three[0].add(three[1]).add(three[2]).divideScalar(3)
      ceilings++
      expect(inside(bent, m.x, m.z), `${m.x.toFixed(1)}, ${m.z.toFixed(1)}`).toBe(true)
    }
    expect(ceilings).toBeGreaterThan(3)
  })

  it('has a deck between metal slopes, with something standing on it', () => {
    const roof = { form: 'mansard', h: 3, lean: 2, color: '#6fae9f' } as const
    const solid = (deck?: boolean) => {
      const sheet = new Sheet()
      new Mason(sheet, new Sheet()).volume({ ...look, roof: { ...roof, deck } }, [[0, 0], [70, 0], [70, 40], [0, 40]].map(([x, z]) => new THREE.Vector2(x, z)), 0, () => 0, () => ({ front: true, hidden: false }), true, 0)
      const g = sheet.build()
      const [kind, at] = [g.getAttribute('kind'), g.getAttribute('position')]
      return { lid: Array.from({ length: kind.count }, (_, i) => kind.getX(i)).some((k) => k >= ROOFED), top: Math.max(...Array.from({ length: at.count }, (_, i) => at.getY(i))) }
    }
    expect(solid()).toEqual({ lid: false, top: 12 })
    expect(solid(true).lid).toBe(true)
    expect(solid(true).top).toBeGreaterThan(12.5)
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

  it('puts people on the balconies along the climb, above the street and clear of the road', () => {
    const fronts = Fronts.of('baku', course, themeOf('baku'))!
    const all = blocks()
    fronts.claim(all)
    for (const b of all) fronts.add(b, all)
    const people: (readonly Point[])[] = []
    const seats = new Builder()
    seats.quad = (...four: Parameters<Builder['quad']>) => void people.push(four.slice(0, 2) as Point[])
    guests({ course, out: new Builder(), lamps: new Builder(), seats, bright: 1, night: false, level: () => 0, free: () => true, ledges: fronts.ledges }, { share: 0.3, roofs: 0 })
    let climb = 0
    for (const [a, b] of people) {
      const s = course.survey((a[0] + b[0]) / 2, (a[2] + b[2]) / 2)
      const e = course.edges(s.progress)
      // Where the lane is narrowest a balcony may reach a little way over its edge, as the houses do.
      expect(s.away).toBeGreaterThan(Math.min(e.left, e.right) - 1)
      expect(a[1] - s.y).toBeGreaterThan(2)
      if (s.progress > 0.44 && s.progress < 0.475) climb++
    }
    expect(climb).toBeGreaterThan(8)
    expect(people.length).toBeLessThan(400)
  }, 30_000)

  it('gives old houses metal roofs, and leaves those with a roof of their own alone', () => {
    const fronts = Fronts.of('baku', course, themeOf('baku'))!
    const roofs = blocks().map((b) => fronts.look(b.pts, b.h)?.look.roof).filter((r) => r !== undefined)
    expect(roofs.filter((r) => r.form === 'hip').length).toBeGreaterThan(100)
    expect(roofs.filter((r) => r.form === 'flat').length).toBeGreaterThan(50)
    expect(roofs.filter((r) => r.form === 'mansard').length).toBeGreaterThan(10)
  })

  it('leaves circuits without a town alone', () => {
    expect(Fronts.of('monza', course, themeOf('monza'))).toBeNull()
  })
})
