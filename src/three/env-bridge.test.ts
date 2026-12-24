import { readFileSync } from 'node:fs'
import type * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { circuitSlug } from '../engine/circuit'
import { Course } from '../engine/course'
import { loadFromDisk } from '../engine/testing'
import { buildCrossings, crossings } from './env-bridge'
import { addBridges } from './env-far'
import { sections, Strip } from './env-road'
import { slices } from './env-stands'
import { Builder, outline } from './mesh'

async function load(id: string) {
  const replay = await loadFromDisk(id)
  const file = `public/data/circuits/${circuitSlug(replay.meta.circuit)}`
  const read = (name: string) => JSON.parse(readFileSync(name, 'utf8'))
  const [circuit, far] = [read(`${file}.json`), read(`${file}.far.json`)]
  return { course: new Course(replay, circuit), circuit, far }
}

/** Every corner of what was built that is over the tarmac, as metres above the nearest road under it. */
function overRoad(course: Course, geometry: THREE.BufferGeometry): number[] {
  const at = geometry.getAttribute('position')
  const out: number[] = []
  for (let i = 0; i < at.count; i++) {
    const [x, z] = [at.getX(i), at.getZ(i)]
    const s = course.survey(x, z)
    const e = course.edges(s.progress)
    if (s.away < Math.min(e.left, e.right) - 0.2) out.push(at.getY(i) - course.lowestNear(x, z, 8))
  }
  return out
}

describe('a road that passes over itself', () => {
  it('has a bridge at Suzuka, with room for the road below', async () => {
    const { course } = await load('2026-japanese')
    const strip = new Strip(course, sections(course))
    const found = crossings(course, strip)
    expect(found).toHaveLength(1)
    const top = course.at((found[0].from * course.length) / strip.all.length / course.length)
    expect(top.y - found[0].floor).toBeGreaterThan(5)
    const out = new Builder()
    const { spans, blocks } = buildCrossings(out, course, strip, found)
    expect(spans).toHaveLength(1)
    expect(blocks).toHaveLength(2)
    // The walls stand beside the lower road, and the deck is well above it.
    for (const { pts } of blocks) {
      for (const p of pts) {
        const low = strip.all.reduce((a, b) => (b.pose.y < found[0].floor + 1 && Math.hypot(b.pose.x - p.x, b.pose.z - p.y) < Math.hypot(a.pose.x - p.x, a.pose.z - p.y) ? b : a))
        expect(Math.hypot(low.pose.x - p.x, low.pose.z - p.y)).toBeGreaterThan(Math.min(low.left, low.right) + 1.5)
      }
    }
  })

  it('has none where one road only runs beside another, as in Monaco', async () => {
    const { course } = await load('2026-monaco')
    expect(crossings(course, new Strip(course, sections(course)))).toHaveLength(0)
  })
})

describe('bridges of the town over the track', () => {
  it.each(['2026-miami', '2026-singapore', '2026-spanish', '2026-monaco'])('never stand on the road in %s', async (id) => {
    const { course, far } = await load(id)
    const out = new Builder()
    const spans = addBridges(out, far, course, () => false, () => true, () => false)
    expect(spans.length).toBeGreaterThan(0)
    expect(Math.min(...overRoad(course, out.build()))).toBeGreaterThan(4.5)
  })
})

describe('a grandstand with bays in its outline', () => {
  it('has an even front at Shanghai', async () => {
    const { course, circuit } = await load('2026-chinese')
    const wavy = circuit.scenery.stands.filter((s: { p: number[] }) => s.p.length > 200)
    expect(wavy).toHaveLength(2)
    for (const { p } of wavy) {
      for (const run of slices(course, outline(p))) {
        const away = run.map(({ near }) => course.survey(near.x, near.y).away)
        const steps = away.slice(1).map((a, i) => Math.abs(a - away[i]))
        // It went in and out by up to 3 m from one slice to the next when every bay was followed.
        expect(steps.reduce((a, b) => a + b, 0) / steps.length).toBeLessThan(1)
      }
    }
  })
})
