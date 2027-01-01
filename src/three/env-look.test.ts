import { readdirSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { ownOf } from './circuits/own'
import { type Block, carved, untangled } from './env-buildings'
import { AD, AD_COUNT, adCell, LAYERS } from './env-textures'
import { postSpots } from './env-trackside'
import { filmic } from './light'
import { inside } from './mesh'

describe('boards along the barriers', () => {
  it('each have half a layer of the wall texture to themselves', () => {
    const cells = Array.from({ length: AD_COUNT }, (_, i) => adCell(i))
    expect(new Set(cells.map(String)).size).toBe(AD_COUNT)
    for (const [layer, low] of cells) {
      expect(LAYERS[layer]).toMatch(/^ads/)
      expect([0, 0.5]).toContain(low)
    }
  })

  it('carry the name of a city only at its own circuit', () => {
    const slugs = readdirSync('public/data/circuits').filter((f) => /^[a-z-]+\.json$/.test(f)).map((f) => f.slice(0, -5))
    expect(slugs.filter((s) => ownOf(s)?.board).length).toBeGreaterThan(8)
    for (const slug of slugs) {
      const { board } = ownOf(slug) ?? {}
      const seen = new Set(board ? Array.from({ length: 1000 }, (_, i) => [board(i / 10, -1), board(i / 10, 1)]).flat() : [])
      for (const city of ['shanghai', 'melbourne'] as const) if (slug !== city) expect(seen.has(AD[city]), `${slug} has boards of ${city}`).toBe(false)
    }
  })
})

describe('the colour of far haze', () => {
  it('stays off pure white however bright the sky is, so far hills keep their shape', () => {
    // The horizon on a dry day at a circuit with the usual sky.
    const c = filmic(new THREE.Color(1.38, 2.08, 2.86), 0.58)
    expect(Math.max(c.r, c.g, c.b)).toBeLessThan(0.97)
    expect(Math.min(c.r, c.g, c.b)).toBeGreaterThan(0.4)
  })

  it('goes from black to white', () => {
    expect(filmic(new THREE.Color(0, 0, 0), 1).getHex()).toBe(0)
    const [dim, bright] = [0.2, 1].map((v) => filmic(new THREE.Color(v, v, v), 1).g)
    expect(dim).toBeLessThan(bright)
    expect(filmic(new THREE.Color(100, 100, 100), 1).g).toBeCloseTo(1, 1)
  })
})

describe('buildings the map draws over each other', () => {
  const block = (x: number, z: number, wide: number, deep: number, h: number): Block => {
    const pts = [[x, z], [x + wide, z], [x + wide, z + deep], [x, z + deep]].map(([a, b]) => new THREE.Vector2(a, b))
    return { pts, h, base: 0, away: [50, 50, 50, 50], box: new THREE.Box2().setFromPoints(pts) }
  }
  const none = () => false

  it('lose the ones hidden in a bigger one, but keep a tower on its podium', () => {
    const [hall, hidden, tower, apart] = [block(0, 0, 60, 40, 10), block(10, 10, 8, 8, 9), block(30, 10, 15, 15, 40), block(100, 0, 20, 20, 10)]
    expect(untangled([hidden, hall, tower, apart], [], none)).toEqual([hall, tower, apart])
  })

  it('never have two roofs at one height where they cross', () => {
    const [a, b] = [block(0, 0, 60, 40, 10), block(50, 0, 40, 30, 10)]
    expect(untangled([a, b], [], none)).toHaveLength(2)
    expect(Math.abs(a.h - b.h)).toBeGreaterThanOrEqual(0.5)
  })

  it('make way for grandstands and the pits', () => {
    const [a, b] = [block(0, 0, 20, 20, 8), block(200, 0, 20, 20, 8)]
    expect(untangled([a, b], [block(5, 0, 40, 20, 12)], none)).toEqual([b])
    expect(untangled([a, b], [], (x) => x > 150)).toEqual([a])
  })
})

describe('a building that a landmark stands in', () => {
  const rect = (x: number, z: number, w: number, d: number) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]].map(([a, b]) => new THREE.Vector2(a, b))
  const size = (list: THREE.Vector2[][]) => list.reduce((sum, p) => sum + Math.abs(THREE.ShapeUtils.area(p)), 0)

  it('makes room for all of it, whichever way round the outline runs', () => {
    for (const hall of [rect(0, 0, 100, 100), rect(0, 0, 100, 100).reverse()]) {
      for (const hole of [rect(40, 40, 20, 20), rect(40, 40, 20, 20).reverse()]) {
        const parts = carved(hall, [hole], 0)
        expect(size(parts)).toBeCloseTo(9600)
        expect(parts.some((p) => inside(p, 50, 50))).toBe(false)
        expect(parts.filter((p) => inside(p, 20, 50))).toHaveLength(1)
      }
    }
  })

  it('stays as it is when they only stand side by side, and goes when it is the landmark', () => {
    const hall = rect(0, 0, 100, 100)
    expect(carved(hall, [rect(110, 0, 20, 20)])).toEqual([hall])
    expect(carved(hall, [rect(5, 5, 90, 90)])).toEqual([])
  })
})

describe('marshal posts', () => {
  it('stand about every 200 m on the outside of corners', () => {
    const all = Array.from({ length: 1000 }, (_, i) => ({ bend: Math.sin(i / 50) / 100 }))
    const spots = postSpots(3000, all)
    expect(spots).toHaveLength(15)
    for (const { i, side } of spots) expect(all[i].bend * side).toBeLessThanOrEqual(0)
  })
})
