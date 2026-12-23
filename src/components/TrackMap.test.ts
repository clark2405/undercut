import { describe, expect, it } from 'vitest'
import { loadFromDisk } from '../engine/testing'
import { circuitLook, inkOn } from './TrackMap'

describe('circuitLook', () => {
  it('changes with rain, safety cars and the theme, and with nothing else', async () => {
    const race = await loadFromDisk('2024-sao-paulo')
    const look = (t: number, dark = false) => JSON.stringify(circuitLook(race, t, dark))
    const { neutral, rain } = race.meta
    for (const n of neutral) expect(look(n.from + 1)).not.toBe(look(n.from - 1))

    const all = Array.from({ length: Math.floor(race.duration) }, (_, t) => t)
    const busy = (t: number) =>
      neutral.some((n) => Math.abs(t - n.from) < 2 || Math.abs(t - n.to) < 2) ||
      rain.some(([a, b]) => (t > a - 2 && t < a + 62) || (t > b - 2 && t < b + 62))
    const quiet = all.filter((t) => t > 1 && !busy(t) && !busy(t - 1))
    expect(quiet.length).toBeGreaterThan(1000)
    for (const t of quiet) expect(look(t)).toBe(look(t - 1))

    const british = await loadFromDisk('2024-british')
    const [start] = british.meta.rain[0]
    expect(circuitLook(british, start + 60, false).ground).not.toBe(circuitLook(british, start - 1, false).ground)
    expect(look(100, true)).not.toBe(look(100, false))
  })
})

it('writes on team colours in a shade that can be read', () => {
  expect(['#27f4d2', '#ff8000', '#ffffff'].map(inkOn)).toEqual(['#111', '#111', '#111'])
  expect(['#1634cb', '#00594f', '#000000'].map(inkOn)).toEqual(['#fff', '#fff', '#fff'])
})
