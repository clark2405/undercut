import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import type { Course } from '../engine/course'
import { addQuays } from './env-harbour'
import { Builder } from './mesh'

/** A straight road along z, 6 m wide on each side. */
const road = {
  length: 1000, at: (p: number, off = 0) => ({ x: -off, y: 3, z: p * 1000, dx: 0, dz: 1 }), edges: () => ({ left: 6, right: 6 }),
  survey: (x: number, z: number) => ({ y: 3, away: Math.abs(x), progress: z / 1000 }),
} as unknown as Course

const quays = (...corners: [number, number][]) => {
  const out = new Builder()
  addQuays(out, [{ pts: corners.map(([x, z]) => new THREE.Vector2(x, z)), level: 0 }], road)
  const p = out.build().getAttribute('position')
  return Array.from({ length: p.count / 4 }, (_, i) => Array.from({ length: 4 }, (_, k) => p.getX(i * 4 + k)))
}

describe('the walls along the water', () => {
  it('stop at a road that crosses it, and go on behind', () => {
    const walls = quays([-60, 400], [60, 400], [60, 440], [-60, 440])
    expect(walls.length).toBeGreaterThan(20)
    for (const xs of walls) expect(Math.min(...xs) < -5 && Math.max(...xs) > 5).toBe(false)
    expect(walls.some((xs) => Math.max(...xs) < -5)).toBe(true)
    expect(walls.some((xs) => Math.min(...xs) > 5)).toBe(true)
  })

  it('run on beside a road without a gap', () => {
    const walls = quays([20, 400], [20, 460], [90, 460], [90, 400])
    const near = walls.filter((xs) => xs.every((x) => x > 15 && x < 25))
    expect(near.length).toBeGreaterThanOrEqual(10)
  })
})
