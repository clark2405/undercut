import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Circuit } from '../../engine/circuit'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import type { Town } from '../facades'
import { monteCarlo } from '../facades/monte-carlo'
import { inside, outline } from '../mesh'
import { MONTE_CARLO } from './monte-carlo'
import type { Own } from './own'

const LIST: [race: string, slug: string, own: Own, town: Town][] = [['2025-monaco', 'monte-carlo', MONTE_CARLO, monteCarlo]]

describe.each(LIST)('street circuit of %s', (race, slug, own, town) => {
  const file = (name: string) => JSON.parse(readFileSync(`public/data/circuits/${name}.json`, 'utf8'))
  const circuit = file(slug) as Circuit
  const load = async () => new Course(await loadFromDisk(race), circuit)

  it('keeps its stands and other solid things off the road', async () => {
    const course = await load()
    const stands = own.stands!(course, [])
    expect(stands.length).toBeGreaterThan(5)
    for (const b of [...stands.map((s) => s.block), ...(own.solids?.(course) ?? [])]) for (const p of b.pts) {
      const { progress, away } = course.survey(p.x, p.y)
      const { left, right } = course.edges(progress)
      expect(away, `${p.x.toFixed()},${p.y.toFixed()}`).toBeGreaterThan(Math.min(left, right) + 0.8)
    }
  })

  it('gives every record a house on the map and a look that exists', () => {
    const houses = [...circuit.scenery!.buildings, ...file(`${slug}.far`).buildings].map((b: { p: number[] }) => outline(b.p))
    for (const b of town.buildings) {
      expect(town.looks[b.like], b.like).toBeDefined()
      for (const [x, z] of (typeof b.at[0] === 'number' ? [b.at] : b.at) as [number, number][]) expect(houses.some((h) => inside(h, x, z)), `${x},${z}`).toBe(true)
    }
    for (const s of town.streets) for (const l of s.looks) expect(town.looks[l], l).toBeDefined()
  })

  it('plants no tree on the road', async () => {
    const course = await load()
    for (const [x, z] of own.trees!(course)) expect(course.survey(x, z).away, `${x.toFixed()},${z.toFixed()}`).toBeGreaterThan(6)
  })
})
