import { expect, it, vi } from 'vitest'
import { type Wild, wildMesh } from './wild'

it('stands every plant upright on its foot, as high as it should be', () => {
  // The picture needs a page to be painted on.
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) }) })
  const list: Wild[] = [[0, 5, 0, 0.7, 'marram'], [10, 6, 0, 0.5, 'flowers'], [20, 7, 0, 1.6, 'thorn']]
  const { geometry } = wildMesh(list)
  vi.unstubAllGlobals()
  const [at, uv] = [geometry.getAttribute('position'), geometry.getAttribute('uv')]
  // Two cards, two and three.
  expect(at.count).toBe(7 * 4)
  expect(geometry.getIndex()!.count).toBe(7 * 6)
  list.forEach(([x, y, , tall], k) => {
    const mine = Array.from({ length: at.count }, (_, i) => i).filter((i) => Math.abs(at.getX(i) - x) < 3)
    expect(Math.min(...mine.map((i) => at.getY(i)))).toBeCloseTo(y)
    expect(Math.max(...mine.map((i) => at.getY(i)))).toBeCloseTo(y + tall)
    // Each kind has a third of the picture to itself.
    for (const i of mine) expect(Math.floor(uv.getX(i) * 3)).toBe(k)
  })
})
