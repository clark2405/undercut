import { expect, it } from 'vitest'
import { SETTLE } from '../start'
import { Drive, IDLE, seasonOf } from './drive'
import { cueShot, gridScene } from './grid'
import { scene } from './mixer'

const at = (since: number, view: 'tv' | 'map' = 'tv') => {
  const s = scene()
  gridScene(s, view, since, 0)
  return s
}

it('idles before the first light and holds the revs once all five are on', () => {
  expect(at(-SETTLE).own.rpm).toBeCloseTo(IDLE, -2)
  const drive = new Drive(seasonOf(2026))
  drive.step(0.05, 0, 0, false, 1, true)
  // The race takes over at lights out, and that must not be heard as a step.
  for (const t of [4.4, 5.2, 6.5]) for (const e of [at(t).own, ...at(t).others]) expect(Math.abs(e.rpm - drive.rpm)).toBeLessThan(200)
})

it('brings up the crowd, and keeps the map calm', () => {
  expect(at(5).crowd).toBeGreaterThan(at(0).crowd * 2)
  const map = at(5, 'map')
  expect([map.crowd, ...map.others.map((e) => e.gain)]).toEqual([0, 0, 0, 0])
  expect(map.own.gain).toBeLessThan(at(5).own.gain)
})

it('has a short tone for a light and a longer, higher one for lights out, neither of them too loud', () => {
  const rate = 24000
  const [light, out] = [cueShot(rate, 'light'), cueShot(rate, 'out')]
  expect(out.length).toBeGreaterThan(light.length * 2)
  const crossings = (v: Float32Array) => v.slice(rate * 0.05, rate * 0.2).reduce((n, x, i, a) => n + (i && a[i - 1] < 0 && x >= 0 ? 1 : 0), 0)
  expect(crossings(out)).toBeGreaterThan(crossings(light) * 1.5)
  for (const v of [light, out]) {
    expect(Math.max(...v.map(Math.abs))).toBeLessThan(0.7)
    // Starts and ends at nothing, so it does not click.
    expect(Math.abs(v[0]) + Math.abs(v[v.length - 1])).toBeLessThan(0.01)
  }
})
