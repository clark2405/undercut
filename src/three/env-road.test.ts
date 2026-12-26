import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { Course } from '../engine/course'
import { loadFromDisk } from '../engine/testing'
import { calmed } from './env-road'
import { pitLine } from './pits'

it('lets the pit road leave and join the track in one clean line, and leaves it alone along the garages', async () => {
  for (const [id, slug] of [['2025-dutch', 'zandvoort'], ['2025-austrian', 'spielberg'], ['2025-hungarian', 'hungaroring']]) {
    const replay = await loadFromDisk(id)
    const circuit = JSON.parse(readFileSync(`public/data/circuits/${slug}.json`, 'utf8'))
    const course = new Course(replay, circuit)
    const line = pitLine(course, replay, circuit)!
    const calm = calmed(course, line)
    const away = calm.map((p) => course.survey(p.x, p.y).away)
    const n = line.length
    for (let i = n * 0.35 | 0; i < n * 0.65; i++) expect(calm[i].distanceTo(line[i])).toBe(0)
    for (const end of [away.slice(0, 12), away.slice(-12).reverse()]) end.forEach((d, i) => { if (i) expect(d).toBeGreaterThan(end[i - 1] - 0.4) })
  }
}, 60000)
