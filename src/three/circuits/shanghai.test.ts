import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import type { Circuit } from '../../engine/circuit'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import type { Block } from '../env-buildings'
import { Builder, inside, outline } from '../mesh'
import { layPits } from '../pit-layout'
import { skyOf, themeOf } from '../theme'
import { lettering } from './lettering'
import { asMap, bandRing, ownOf, type Site } from './own'

const circuit: Circuit = JSON.parse(readFileSync('public/data/circuits/shanghai.json', 'utf8'))
const own = ownOf('shanghai')!

const mapStands = (course: Course): Block[] => circuit.scenery!.stands.map((s) => {
  const pts = outline(s.p)
  const near = pts.map((p) => course.survey(p.x, p.y))
  return { pts, h: 5, base: Math.min(...near.map((n) => n.y)), away: near.map((n) => n.away), box: new THREE.Box2().setFromPoints(pts) }
})

describe.each(['2024-chinese', '2025-chinese', '2026-chinese'])('what only Shanghai has, in %s', async (id) => {
  const replay = await loadFromDisk(id)
  const course = new Course(replay, circuit)
  const pits = layPits(course, replay, circuit)!.layout
  /** Metres from a place to the edge of the road, less than zero on it. */
  const clear = (x: number, z: number) => {
    const s = course.survey(x, z)
    const e = course.edges(s.progress)
    return s.away - Math.min(e.left, e.right)
  }

  it('lays gravel, tarmac and paint beside the road and not on it', () => {
    for (const band of [...own.gravel!, ...own.tarmac!, ...own.bare!]) {
      for (const p of bandRing(course, band)) expect(clear(p.x, p.y)).toBeGreaterThan(-0.6)
    }
    expect(asMap(course, own.gravel).every((ring) => ring.length > 6 && ring.every(Number.isFinite))).toBe(true)
  })

  it('has stands along the start, both umbrella rows, and the first corner, all clear of the road', () => {
    const stands = own.stands!(course, mapStands(course))
    expect(stands.length).toBeGreaterThanOrEqual(6)
    for (const { block, plan } of stands) {
      expect(plan.own).toBeDefined()
      for (const run of plan.runs) for (const { near, far } of run) for (const f of [0, 0.5, 1]) {
        const p = near.clone().lerp(far, f)
        expect(clear(p.x, p.y)).toBeGreaterThan(2)
        const { u, out } = pits.locate(p.x, p.y)
        expect(u > pits.from && u < pits.to && out > pits.wall - 1 && out < pits.back).toBe(false)
      }
      expect(block.pts.every((p) => Number.isFinite(p.x + p.y))).toBe(true)
    }
  })

  it('builds nothing low over the road or the pit lane', () => {
    const out = new Builder()
    const seats = new Builder()
    const site: Site = { course, out, lamps: new Builder(), seats, bright: 0.66, night: false, level: (x, z) => course.survey(x, z).y, free: () => true }
    const spans = own.build!(site)
    // Two wings, the roof of the main stand, the board over the grid, and 26 umbrellas.
    expect(spans.filter((s) => s.wide === 31)).toHaveLength(26)
    expect(spans.length).toBeGreaterThanOrEqual(30)
    const at = out.build().getAttribute('position')
    const box = course.bounds()
    let low = 0
    for (let i = 0; i < at.count; i++) {
      const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)]
      if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) continue
      const s = course.survey(x, z)
      if (y - s.y > 5 || y - s.y < 0.3) continue
      const { u, out: off } = pits.locate(x, z)
      const lane = u > pits.from && u < pits.to && off > pits.wall + 1 && off < pits.front - 1
      if (lane || clear(x, z) < 0) low++
    }
    expect(low).toBe(0)
  })

  it('leaves the pit straight in the sun, beside the shadow of the main roof', () => {
    const { turn, high } = skyOf(themeOf('shanghai'))
    const [a, h] = [THREE.MathUtils.degToRad(turn), THREE.MathUtils.degToRad(high)]
    for (const lap of [0.01, 0.03, 0.05]) {
      const [middle, left] = [course.at(lap, 0), course.at(lap, -1)]
      // The front edge hangs 17 m to the left at a height of about 32 m.
      const reach = (32.4 / Math.tan(h)) * (Math.sin(a) * (left.x - middle.x) + Math.cos(a) * (left.z - middle.z))
      expect(17 - reach).toBeGreaterThan(4)
    }
  })

  it('plants no tree on the road', () => {
    const trees = own.trees!(course)
    expect(trees.length).toBeGreaterThan(500)
    for (const [x, z] of trees) expect(clear(x, z)).toBeGreaterThan(3)
  })

  it('keeps its solid things off the road', () => {
    for (const b of own.solids!(course)) {
      const middle = b.box.getCenter(new THREE.Vector2())
      expect(inside(b.pts, middle.x, middle.y) && clear(middle.x, middle.y) < 0).toBe(false)
    }
  })
})

describe('letters made of strokes', () => {
  it('has a shape for every letter, and a gap for a space', () => {
    for (const c of "ABCDEFGHIJKLMNOPQRSTUVWXYZ'嘉定") expect(lettering(c, 1).shapes.length).toBeGreaterThan(0)
    expect(lettering(' ', 1).shapes).toHaveLength(0)
  })

  it('stays within its height and width', () => {
    const { shapes, wide } = lettering('SHANGHAI 嘉定', 3)
    for (const [x, y] of shapes.flat()) {
      expect(x).toBeGreaterThan(-0.4)
      expect(x).toBeLessThan(wide + 0.4)
      expect(y).toBeGreaterThan(-0.4)
      expect(y).toBeLessThan(3.5)
    }
  })
})
