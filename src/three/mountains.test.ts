import { describe, expect, it } from 'vitest'
import { mountains, type Range, slopes } from './mountains'

const RANGES: Range[] = [[2700, 40, 430, '#2b4630', '#83a055', 0.6], [4200, 330, 1380, '#426f92', '#7396a0', 0.1]]

describe('mountains round a circuit', () => {
  const { geometry } = mountains(RANGES, () => 1, 100, 1)
  const at = geometry.getAttribute('position')

  it('stand where they are put, no higher than they should', () => {
    const [near, far] = [[Infinity, 0], [Infinity, 0]]
    for (let i = 0; i < at.count; i++) {
      const range = Math.hypot(at.getX(i), at.getZ(i)) < 3500 ? near : far
      range[0] = Math.min(range[0], at.getY(i))
      range[1] = Math.max(range[1], at.getY(i))
    }
    expect(near[0]).toBeCloseTo(40)
    expect(near[1]).toBeLessThanOrEqual(530)
    expect(far[1]).toBeGreaterThan(near[1])
    expect(far[1]).toBeLessThanOrEqual(1480)
  })

  it('face the circuit and close without a gap', () => {
    const [a, b, c] = [0, 1, 2].map((k) => geometry.getIndex()!.getX(k)).map((i) => [at.getX(i), at.getY(i), at.getZ(i)])
    const [u, v] = [b, c].map((p) => p.map((n, k) => n - a[k]))
    // To the north, so the way back to the middle is +z.
    expect(u[0] * v[1] - u[1] * v[0]).toBeGreaterThan(0)
    const row = 5
    for (let j = 0; j < row; j++) expect(at.getY(j)).toBeCloseTo(at.getY(420 * row + j), 3)
  })

  it('has its meadows on the lower slopes, and more of them where farms cleared it', () => {
    const { data, width, height } = slopes(RANGES).image as { data: Uint8Array; width: number; height: number }
    const open = (from: number, to: number) => {
      let n = 0
      for (let i = Math.round(from * height) * width; i < Math.round(to * height) * width; i++) if (data[i * 4 + 1] > 127) n++
      return n / ((to - from) * height * width)
    }
    expect(open(0, 0.25)).toBeGreaterThan(0.08)
    expect(open(0, 0.25)).toBeLessThan(0.6)
    expect(open(0.4, 0.5)).toBeLessThan(0.02)
    expect(open(0.5, 1)).toBeLessThan(open(0, 0.5))
  })
})
