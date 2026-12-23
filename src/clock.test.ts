import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Clock } from './clock'

let frame: (now: number) => void
let now = 1000

beforeEach(() => {
  now = 1000
  vi.stubGlobal('performance', { now: () => now })
  vi.stubGlobal('requestAnimationFrame', (fn: typeof frame) => ((frame = fn), 1))
  vi.stubGlobal('cancelAnimationFrame', () => {})
})
afterEach(() => vi.unstubAllGlobals())

it('runs at the chosen speed', () => {
  const clock = new Clock(100)
  clock.setSpeed(20)
  clock.play()
  frame(1050)
  expect(clock.time).toBeCloseTo(1)
})

it('ignores a first frame stamped before play was pressed', () => {
  const clock = new Clock(100)
  clock.play()
  frame(990)
  expect(clock.time).toBe(0)
})

it('does not leap after the tab was in the background', () => {
  const clock = new Clock(1000)
  clock.play()
  frame(60_000)
  expect(clock.time).toBeCloseTo(1)
})

it('stops at the end and restarts from zero', () => {
  const clock = new Clock(100)
  clock.seek(99.9)
  clock.play()
  frame(1100)
  expect([clock.time, clock.playing]).toEqual([100, false])
  clock.play()
  expect(clock.time).toBe(0)
})
