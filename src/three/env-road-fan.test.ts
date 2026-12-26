import { describe, expect, it } from 'vitest'
import type { Pose } from '../engine/course'
import { fanned, STEP, VERGE } from './env-road'

const edges = Array.from({ length: 120 }, () => ({ left: 6, right: 6 }))
/** A round course with a radius of 57 m, whose directions waver by `off` radians from place to place. */
const round = (off: number): Pose[] => edges.map((_, i) => {
  const a = (i / edges.length) * Math.PI * 2
  const way = a + Math.PI / 2 + (i % 2 ? off : -off)
  const r = (edges.length * STEP) / Math.PI / 2
  return { x: Math.cos(a) * r, y: 0, z: Math.sin(a) * r, dx: Math.cos(way), dz: Math.sin(way), slope: 0 }
})
const bends = edges.map(() => (Math.PI * 2) / (edges.length * STEP))
const folded = (poses: Pose[]) => poses.filter((p, i) => {
  const q = poses[(i + 1) % poses.length]
  return [-1, 1].some((side) => {
    const off = side * (6 + VERGE)
    return (q.x - q.dz * off - p.x + p.dz * off) * p.dx + (q.z + q.dx * off - p.z - p.dx * off) * p.dz <= 0
  })
}).length

describe('lines across the road', () => {
  it('no longer cross within the strip beside it', () => {
    expect(folded(round(0.12))).toBeGreaterThan(20)
    expect(folded(fanned(round(0.12), edges, bends))).toBe(0)
  })

  it('stay as they are where they do not cross', () => {
    expect(fanned(round(0), edges, bends)).toEqual(round(0))
  })
})
