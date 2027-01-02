import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Course } from '../engine/course'
import { loadFromDisk } from '../engine/testing'
import { calmed, joined } from './env-road'
import { pitLine } from './pits'

describe('the lane into and out of the pits', () => {
  // All of them leave the road for a good while on their way.
  it.each([['2026-spanish', 'madring'], ['2026-sao-paulo', 'interlagos'], ['2025-saudi-arabian', 'jeddah']])('lies where the cars drive in %s', async (race, slug) => {
    const circuit = JSON.parse(readFileSync(`public/data/circuits/${slug}.json`, 'utf8'))
    const replay = await loadFromDisk(race)
    const course = new Course(replay, circuit)
    const way = joined(course, pitLine(course, replay, circuit)!)
    expect(Math.max(...calmed(course, way).map((p, i) => p.distanceTo(way[i])))).toBeLessThan(6)
  })
})
