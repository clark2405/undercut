import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Circuit } from '../../engine/circuit'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import { sections, Strip } from '../env-road'
import { placeBarriers, shelter } from '../env-trackside'
import { Builder } from '../mesh'
import { themeOf } from '../theme'
import { asMap, ownOf, type Site } from './own'

/** Circuits with people on the grass: a race there, and the fewest groups. */
const GRASS = [['catalunya', '2025-spanish', 500], ['hungaroring', '2026-hungarian', 4000], ['imola', '2025-emilia-romagna', 500], ['montreal', '2025-canadian', 120], ['monza', '2025-italian', 500], ['silverstone', '2026-british', 1000], ['spa-francorchamps', '2026-belgian', 1000], ['spielberg', '2026-austrian', 1000], ['suzuka', '2026-japanese', 500], ['zandvoort', '2025-dutch', 500]] as const

describe.each(GRASS)('people on the grass at %s', (slug, id, fewest) => {
  it('are all behind the barrier, right round the lap', async () => {
    const circuit: Circuit = JSON.parse(readFileSync(`public/data/circuits/${slug}.json`, 'utf8'))
    const own = ownOf(slug)!
    const course = new Course(await loadFromDisk(id), circuit)
    course.dunes = own.dunes
    const { scenery } = circuit
    const ground = { ...scenery, sand: [...scenery.sand, ...asMap(course, own.gravel)], paved: [...scenery.paved, ...asMap(course, own.tarmac)] }
    const strip = new Strip(course, sections(course))
    const blocks = (own.stands?.(course, []) ?? []).map((s) => s.block)
    const barriers = placeBarriers(course, strip, ground, blocks, [], themeOf(slug), new Map(), true, asMap(course, own.tarmac), own.wall)
    const behind = shelter(course, strip, barriers)
    const seats = new Builder()
    const site: Site = { course, out: new Builder(), lamps: new Builder(), seats, marks: [], beads: [], shell: new Builder(), glows: [], bright: 0.66, night: false, level: (x, z) => course.survey(x, z).y, free: () => true, shielded: behind }
    own.build!(site)
    const p = seats.build().getAttribute('position')
    const out = new Set<string>()
    for (let i = 0; i < p.count; i++) {
      const [x, z] = [p.getX(i), p.getZ(i)]
      // The podium of Monza hangs over the pit lane, and the red house of Barcelona over the road, out of the way of the cars.
      if ((slug === 'monza' || slug === 'catalunya') && p.getY(i) > course.survey(x, z).y + 5) continue
      if (behind(x, z) < 0) out.add(`${(course.survey(x, z).progress * 100).toFixed(1)} % of the lap`)
    }
    expect([...out]).toEqual([])
    expect(p.count / 4).toBeGreaterThan(fewest)
  })
})
