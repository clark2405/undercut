import { existsSync, readdirSync, readFileSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { circuitSlug } from '../engine/circuit'
import { Course } from '../engine/course'
import { loadFromDisk } from '../engine/testing'
import { ownOf } from './circuits/own'
import { addBridges, type Span } from './env-far'
import { addFootbridges } from './landmarks'
import { Builder, outline } from './mesh'

/** Metres that stay free above the road, all the way round the lap. */
const HEADROOM = 4.9
/** What lies lower than this is paint on the road, not something over it. */
const PAINT = 0.3
const CELL = 8

/** Where something hangs over the tarmac too low for a car and the camera behind it: lap in percent, and metres above the road. */
function low(course: Course, geometry: THREE.BufferGeometry): string[] {
  const near = new Set<string>()
  for (let m = 0; m < course.length; m += 3) {
    const p = course.at(m / course.length)
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) near.add(`${Math.floor(p.x / CELL) + i},${Math.floor(p.z / CELL) + j}`)
  }
  const at = geometry.getAttribute('position')
  const index = geometry.getIndex()!
  const out = new Set<string>()
  const look = (x: number, y: number, z: number) => {
    if (!near.has(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`)) return
    const s = course.survey(x, z)
    const { left, right } = course.edges(s.progress)
    if (s.away > Math.min(left, right) - 0.4) return
    // Beside a banked road the land is as high as its low side, so ask the road itself.
    const h = y - course.at(s.progress).y
    if (h > PAINT && h < HEADROOM) out.add(`lap ${(s.progress * 100).toFixed(1)}: ${h.toFixed(0)} m`)
  }
  for (let t = 0; t < index.count; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => index.getX(t + k)).map((v) => [at.getX(v), at.getY(v), at.getZ(v)])
    const long = Math.max(Math.hypot(a[0] - b[0], a[2] - b[2]), Math.hypot(b[0] - c[0], b[2] - c[2]), Math.hypot(c[0] - a[0], c[2] - a[2]))
    // Big faces are looked at every two metres, or a beam between two far corners would slip through.
    const n = Math.min(120, Math.max(1, Math.ceil(long / 2)))
    for (let i = 0; i <= n; i++) for (let j = 0; i + j <= n; j++) {
      const [u, v] = [i / n, j / n]
      const w = 1 - u - v
      look(a[0] * w + b[0] * u + c[0] * v, a[1] * w + b[1] * u + c[1] * v, a[2] * w + b[2] * u + c[2] * v)
    }
  }
  return [...out]
}

/** The last race of each circuit on disk. */
const RACES = readdirSync('public/data').filter((f) => /^\d{4}-[a-z-]+\.json$/.test(f)).map((f) => f.slice(0, -5)).sort()
const LAST = new Map(RACES.map((id) => [id.slice(5), id]))

describe('room above the road', () => {
  it.each([...LAST.values()])('has nothing at the height of cars in %s', async (id) => {
    const replay = await loadFromDisk(id)
    const slug = circuitSlug(replay.meta.circuit)
    const file = `public/data/circuits/${slug}`
    if (!existsSync(`${file}.json`)) return
    const [circuit, far] = [`${file}.json`, `${file}.far.json`].map((f) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : undefined))
    const course = new Course(replay, { ...circuit, far })
    const own = ownOf(slug)
    course.dunes = own?.dunes
    const [out, lamps, seats] = [new Builder(), new Builder(), new Builder()]
    const level = (x: number, z: number) => course.survey(x, z).y
    const ours = own?.build?.({ course, out, lamps, seats, bright: 0.6, night: false, level, free: () => true })
    const seating = (circuit.scenery?.stands ?? []).map((s: { p: number[]; h: number }) => {
      const pts = outline(s.p)
      const feet = pts.map((p) => course.survey(p.x, p.y))
      return { pts, h: s.h, base: Math.min(...feet.map((f) => f.y)), away: feet.map((f) => f.away), box: new THREE.Box2().setFromPoints(pts) }
    })
    for (const { plan } of own?.stands?.(course, seating) ?? []) plan.own?.(out, seats, 0.6)
    addFootbridges(out, lamps, slug, course, 0.6, () => false)
    const mapped = far ? addBridges(out, far, course, (p) => !!own?.bridged?.some((lap) => Math.abs(p * 100 - lap) < 0.8), () => true, () => false) : []
    const laps = (spans: Span[]) => spans.filter((s) => s.wide > 2 && s.low - level(s.a.x, s.a.y) > 4).map((s) => course.survey((s.a.x + s.b.x) / 2, (s.a.y + s.b.y) / 2)).filter((s) => s.away < 25).map((s) => s.progress * 100)
    // A bridge of our own takes the place of the plain one on the map.
    expect(laps(mapped).filter((lap) => laps(ours ?? []).some((o) => Math.abs(o - lap) * course.length < 1000)), slug).toEqual([])
    for (const made of [out, lamps, seats]) if (!made.empty) expect(low(course, made.build()), slug).toEqual([])
  }, 60000)
})
