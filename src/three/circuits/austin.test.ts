import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import { AD } from '../env-textures'
import { AUSTIN } from './austin'
import { showSolids } from './austin-halls'
import { AUSTIN_LAND } from './austin-land'
import { areasOf } from './land'

const course = new Course(await loadFromDisk('2025-united-states'), JSON.parse(readFileSync('public/data/circuits/austin.json', 'utf8')))

describe('Austin', () => {
  it('keeps the roads and yards traced from above off the track', () => {
    for (const p of areasOf(AUSTIN_LAND)) {
      if (!('area' in p)) throw new Error('only areas')
      expect(p.area.length).toBeGreaterThan(5)
      for (let i = 0; i < p.area.length; i += 2) expect(course.survey(p.area[i], p.area[i + 1]).away).toBeGreaterThan(8)
    }
  })

  it('has its trees clear of the run-off', () => {
    for (const [x, z] of AUSTIN.trees!(course)) expect(course.survey(x, z).away).toBeGreaterThan(20)
  })

  it('puts every bed of gravel in front of the barrier', () => {
    for (const { side, rows } of AUSTIN.gravel!) for (const [lap, , far] of rows) {
      const off = AUSTIN.wall!(lap, side)
      if (off !== undefined && !Number.isNaN(off)) expect(off).toBeGreaterThan(far - 9)
    }
  })

  it('has a board or a bare barrier everywhere', () => {
    for (let lap = 0; lap < 100; lap += 0.25) for (const side of [-1, 1] as const) {
      const ad = AUSTIN.board!(lap, side)
      if (typeof ad === 'number') expect(ad).toBeLessThanOrEqual(AD.bareGreen)
      else expect([null, 'tyres']).toContain(ad)
    }
  })

  it('has a tower far taller than anything else', () => {
    const tall = showSolids(course).map((b) => b.h).sort((a, b) => b - a)
    expect(tall[0]).toBeGreaterThan(75)
    expect(tall[1]).toBeLessThan(30)
  })
})
