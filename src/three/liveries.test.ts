import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { raceIndex } from '../engine/testing'
import type { RaceFile } from '../engine/types'
import { liveryFor, type Paint, type Sided, SPECIALS, TEAMS } from './liveries'

const races = new Map(raceIndex().map(({ id }) => {
  const file: RaceFile = JSON.parse(readFileSync(`public/data/${id}.json`, 'utf8'))
  return [id, file.drivers]
}))

const colours = (paint: Paint | Sided): string[] =>
  typeof paint === 'string' ? [paint] : 'left' in paint ? [...colours(paint.left), ...colours(paint.right)] : [paint.a, paint.b]

describe('liveries', () => {
  it('knows every team in every race', () => {
    const missing = [...races].flatMap(([id, drivers]) =>
      drivers.filter((d) => !TEAMS[Number(id.slice(0, 4))]?.[d.team]).map((d) => `${id} ${d.team}`))
    expect(missing).toEqual([])
  })

  it.each(SPECIALS)('$team $note names real races and drivers', ({ races: ids, team, drivers }) => {
    for (const id of ids) {
      const entered = races.get(id)?.filter((d) => d.team === team).map((d) => d.code) ?? []
      expect(entered, `${team} in ${id}`).not.toEqual([])
      expect(entered).toEqual(expect.arrayContaining(drivers ?? []))
    }
  })

  it('never lists two specials for one car', () => {
    const cars = SPECIALS.flatMap((s) => s.races.flatMap((id) =>
      (s.drivers ?? races.get(id)!.filter((d) => d.team === s.team).map((d) => d.code)).map((code) => `${id} ${code}`)))
    expect(new Set(cars).size).toBe(cars.length)
  })

  it('uses only full hex colours', () => {
    const liveries = [...races].flatMap(([id, drivers]) => drivers.map((d) => liveryFor(id, d)))
    for (const { finish: _, wheel: _w, ...zones } of liveries) {
      for (const paint of Object.values(zones)) for (const c of colours(paint)) expect(c).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })

  it('applies a special to its race only', () => {
    const car = { team: 'Red Bull Racing', code: 'VER', color: '#3671C6' }
    expect(liveryFor('2025-japanese', car).base).toBe('#f5f3ee')
    expect(liveryFor('2025-bahrain', car).base).toBe(TEAMS[2025]['Red Bull Racing'].base)
  })

  it('lets one paint have its own finish', () => {
    const car = liveryFor('2025-british', { team: 'McLaren', code: 'NOR', color: '#FF8000' })
    const finishes = Object.values(car).flatMap((p) => (typeof p === 'object' && 'finish' in p ? [p.finish] : []))
    expect(finishes).toContain('chrome')
    expect(car.finish).not.toBe('chrome')
  })

  it('colours a wheel only where a report says so', () => {
    const wheels = (id: string, team: string) => {
      const { rim, wheel } = liveryFor(id, { team, code: 'NOR', color: '#888888' })
      return { rim, wheel }
    }
    expect(wheels('2025-bahrain', 'McLaren')).toEqual({ rim: undefined, wheel: 'arcs' })
    expect(wheels('2026-chinese', 'McLaren')).toEqual({ rim: undefined, wheel: 'spokes' })
    expect(wheels('2025-bahrain', 'Mercedes')).toEqual({ rim: undefined, wheel: undefined })
    expect(wheels('2026-chinese', 'Audi').wheel).toBe(10)
    const painted = Object.values(TEAMS).flatMap((teams) => Object.values(teams)).filter((l) => l.rim)
    expect(painted).toEqual([])
  })

  it('falls back to the team colour', () => {
    expect(liveryFor('2027-monaco', { team: 'New Team', code: 'ABC', color: '#123456' }).base).toBe('#123456')
  })
})
