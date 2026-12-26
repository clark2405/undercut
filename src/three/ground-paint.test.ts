import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import type { Course } from '../engine/course'
import type { Paint } from './circuits/own'
import { crisp, paintGeometry, pieces, shared } from './ground-paint'

/** A straight road along x, on land that rises to the south. */
const course = { length: 400, at: (progress: number) => ({ x: progress * 400 - 200, z: 0 }) } as unknown as Course
const slope = (x: number, z: number) => z * 0.1 + x * 0.02
const land = () => {
  const g = new THREE.PlaneGeometry(100, 100, 7, 7).rotateX(-Math.PI / 2)
  const p = g.getAttribute('position')
  for (let i = 0; i < p.count; i++) p.setY(i, slope(p.getX(i), p.getZ(i)))
  g.setAttribute('away', new THREE.BufferAttribute(Float32Array.from({ length: p.count }, (_, i) => Math.abs(p.getZ(i))), 1))
  return g
}
const lay = (list: Paint[], hidden = () => false) => paintGeometry(course, list, [{ g: land(), hidden }], 100)
const size = (g: THREE.BufferGeometry) => {
  const [p, index] = [g.getAttribute('position'), g.getIndex()!]
  let sum = 0
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector2(p.getX(index.getX(i + k)), p.getZ(index.getX(i + k))))
    // Less than zero runs the other way round, and would not be seen from above.
    sum -= b.sub(a).cross(c.sub(a)) / 2
  }
  return sum
}

describe('paint on the land', () => {
  it('lies in the ground, covers what it should and faces up', () => {
    const g = lay([{ color: '#fff', area: [-20, -10, 30, -10, 30, 12, -20, 12] }])!
    const p = g.getAttribute('position')
    for (let i = 0; i < p.count; i++) expect(p.getY(i)).toBeCloseTo(slope(p.getX(i), p.getZ(i)) + 0.005, 4)
    // The pieces lap over each other by a hair, so that no land shows between them.
    expect(size(g)).toBeGreaterThan(50 * 22)
    expect(size(g)).toBeLessThan(50 * 22 * 1.01)
  })

  it('keeps the order of the list, later paint after earlier', () => {
    const g = lay([{ color: '#ff0000', area: [0, 0, 20, 0, 20, 20, 0, 20] }, { color: '#0000ff', area: [5, 5, 9, 5, 9, 9, 5, 9] }])!
    const [c, index] = [g.getAttribute('color'), g.getIndex()!]
    const seen = Array.from(index.array, (i) => c.getX(i))
    expect(seen.lastIndexOf(1)).toBeLessThan(seen.indexOf(0))
  })

  it('leaves out land that something else covers', () => {
    expect(lay([{ color: '#fff', area: [0, 0, 9, 0, 9, 9, 0, 9] }], () => true)).toBeNull()
  })

  it('follows a path at its full width round a bend', () => {
    const parts = pieces(course, { color: '#fff', wide: 2, path: [0, 0, 10, 0, 10, 10] }, 100)
    expect(parts).toHaveLength(2)
    expect(parts.flat().some(([x, z]) => Math.abs(x - 11) < 1e-6 && Math.abs(z + 1) < 1e-6)).toBe(true)
  })

  it('leaves no holes inside a bend tighter than the paint is wide', () => {
    // A quarter of a circle with a radius of 10, painted 25 metres in.
    const bend = { length: 1000, at: (p: number, off = 0) => {
      const a = p * 100
      return { x: Math.cos(a) * (10 - off), z: Math.sin(a) * (10 - off) }
    } } as unknown as Course
    for (const s of pieces(bend, { color: '#fff', band: { side: 1, rows: [[0, 2, 25], [1.5, 2, 25]] } }, 300)) {
      const turns = s.map(([x, z], i) => {
        const [[u, w], [q, r]] = [s[(i + 1) % s.length], s[(i + 2) % s.length]]
        return Math.sign((u - x) * (r - w) - (w - z) * (q - u))
      })
      expect(new Set(turns).size).toBe(1)
    }
  })

  it('goes into the soft picture where it only tints a field or lies far off', () => {
    const area = [0, 0, 9, 0, 9, 9]
    expect(crisp(course, { color: '#fff', area })).toBe(true)
    expect(crisp(course, { color: '#fff', strength: 0.5, area })).toBe(false)
    expect(crisp(course, { color: '#fff', soft: true, area })).toBe(false)
    expect(crisp(course, { color: '#fff', area: area.map((v) => v + 200) })).toBe(false)
  })
})

describe('what two shapes share', () => {
  it('is the same whichever way round they run', () => {
    const [a, b]: [number, number][][] = [[[0, 0], [4, 0], [4, 4], [0, 4]], [[2, 2], [6, 2], [6, 6], [2, 6]]]
    for (const s of [shared(a, b), shared([...a].reverse(), b), shared(a, [...b].reverse())]) expect(Math.abs(THREE.ShapeUtils.area(s.map(([x, y]) => new THREE.Vector2(x, y))))).toBeCloseTo(4)
    expect(shared(a, b.map(([x, z]) => [x + 9, z]))).toEqual([])
  })
})
