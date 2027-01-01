import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { expect, it } from 'vitest'
import { Course } from '../../engine/course'
import { loadFromDisk } from '../../engine/testing'
import { Builder } from '../mesh'
import { type Bank, scaffoldStand } from './montreal-stands'

it('builds a stand of forty rows that one can look through from the side', async () => {
  const course = new Course(await loadFromDisk('2025-canadian'), JSON.parse(readFileSync('public/data/circuits/montreal.json', 'utf8')))
  const bank: Bank = { line: [[411, 249], [441, 166]], deep: 37, rise: 19, lift: 3.4 }
  const { block, plan } = scaffoldStand(course, bank, 1)
  const [out, seats] = [new Builder(), new Builder()]
  plan.own!(out, seats, 0.66)
  const people = seats.build().getAttribute('position')
  const rows = new Set(Array.from({ length: people.count }, (_, i) => people.getY(i).toFixed(2)))
  expect(rows.size).toBeGreaterThan(60)
  expect(block.h).toBeGreaterThan(22)

  // At the ends there is nothing wider than a beam below the seats.
  const made = out.build()
  const [at, index] = [made.getAttribute('position'), made.index]
  const along = new THREE.Vector3(30, 0, -83).normalize()
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  let widest = 0
  for (let i = 0; i < (index ? index.count : at.count); i += 3) {
    ;[a, b, c].forEach((p, k) => p.fromBufferAttribute(at, index ? index.getX(i + k) : i + k))
    const area = b.sub(a).cross(c.sub(a))
    if (Math.abs(area.dot(along)) > 0.95 * area.length()) widest = Math.max(widest, area.length() / 2)
  }
  expect(widest).toBeLessThan(10)
})
