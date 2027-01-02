import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import { Builder } from '../mesh'
import { IMOLA, RAILS } from './imola'
import { bandRing, type Site } from './own'

const circuit = JSON.parse(readFileSync('public/data/circuits/imola.json', 'utf8'))
const course = new Course(await loadFromDisk('2025-emilia-romagna'), circuit)

it('leaves the run-off of Imola empty: yards, lorries and buildings stay behind the barriers', () => {
  const [out, seats] = [new Builder(), new Builder()]
  const site: Site = { course, out, lamps: new Builder(), seats, bright: 0.66, night: false, level: (x, z) => course.survey(x, z).y, free: () => true }
  IMOLA.build!(site)
  const wrong = new Set<string>()
  for (const part of [out, seats]) {
    const at = part.build().getAttribute('position')
    for (let i = 0; i < at.count; i++) {
      const [x, z] = [at.getX(i), at.getZ(i)]
      const s = course.survey(x, z)
      const lap = s.progress * 100
      const p = course.at(s.progress)
      const side = (x - p.x) * -p.dz + (z - p.z) * p.dx < 0 ? -1 : 1
      // Round the pits other rules hold, and posts of bridges stand close to the road on purpose.
      if (s.away > 70 || (side > 0 && (lap > 96 || lap < 10)) || at.getY(i) - s.y > 5) continue
      const stands = IMOLA.wall!(lap, side)
      if (stands !== undefined && s.away < stands - 1.5) wrong.add(`${lap.toFixed(1)}: ${Math.round(x)}, ${Math.round(z)}`)
    }
  }
  expect([...wrong].slice(0, 12)).toEqual([])
})

it('keeps its barriers behind the gravel and the tarmac beside the road', () => {
  for (const band of IMOLA.tarmac!) for (const q of bandRing(course, band)) {
    const s = course.survey(q.x, q.y)
    const stands = IMOLA.wall!(s.progress * 100, band.side) ?? 16.5
    if (!Number.isNaN(stands)) expect(s.away).toBeLessThan(stands + 0.5)
  }
  // The rails that leave the line of the road run round the gravel, not through it.
  const beds: number[][] = circuit.scenery.sand
  for (const { path } of RAILS) for (let i = 0; i < path.length; i += 2) {
    const [x, y] = [path[i] * 10, -path[i + 1] * 10]
    expect(course.survey(path[i], path[i + 1]).away).toBeGreaterThan(12)
    expect(beds.some((b) => b.reduce((inside, _, k) => {
      if (k % 2) return inside
      const [ax, ay, bx, by] = [b[k], b[k + 1], b[(k + 2) % b.length], b[(k + 3) % b.length]]
      return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !inside : inside
    }, false))).toBe(false)
  }
})
