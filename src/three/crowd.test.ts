import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { straight, terrace } from './circuits/terrace'
import { addRow } from './crowd'
import { CROWD } from './env-textures'
import { Builder } from './mesh'
import { Onlookers } from './onlookers'
import { random } from './textures'

const stand = (full = 1) => {
  const [out, crowd] = [new Builder(), new Builder()]
  terrace(out, crowd, { run: straight([0, 0], [120, 0], 24, 1), base: 0, tiers: [{ lift: 2, walk: 1, deep: 22, rise: 10 }], seats: () => '#3355aa', full, bright: 0.66, next: random(3) })
  return { out, crowd }
}

describe('a crowd on a stand', () => {
  it('sits in every row, all along it but for the stairs', () => {
    const p = stand().crowd.build().getAttribute('position')
    const rows = new Map<number, number>()
    for (let i = 0; i < p.count; i += 4) {
      const y = Math.round(p.getY(i) * 100)
      rows.set(y, (rows.get(y) ?? 0) + Math.hypot(p.getX(i + 1) - p.getX(i), p.getZ(i + 1) - p.getZ(i)))
    }
    expect(rows.size).toBe(20)
    for (const metres of rows.values()) expect(metres).toBeGreaterThan(110)
  })

  it('takes few triangles where the stand runs straight', () => {
    const { out, crowd } = stand()
    // Seven stretches between stairs, with one strip of seats and one of people to a row.
    expect(crowd.triangles).toBe(7 * 20 * 2)
    expect(out.triangles + crowd.triangles).toBeLessThan(900)
  })

  it('leans back, so that people cover the seats from above too', () => {
    const p = stand().crowd.build().getAttribute('position')
    expect(p.getZ(3) - p.getZ(0)).toBeGreaterThan(0.5)
  })

  it('keeps how full a row is apart from how many wear its colour', () => {
    const b = new Builder()
    addRow(b, [0, 0, 0], [6, 0, 0], [6, 1, 0], [0, 1, 0], 0, 6, 5, { full: 0.7, fans: new THREE.Color('#ff8800'), share: 1 })
    addRow(b, [0, 0, 0], [6, 0, 0], [6, 1, 0], [0, 1, 0], 0, 6, 5)
    const kind = b.build().getAttribute('kind')
    expect(Math.floor(kind.getX(0))).toBe(30)
    expect((kind.getX(0) % 1) - 0.03).toBeCloseTo(0.95)
    expect(Math.floor(kind.getX(4))).toBe(0)
  })
})

describe('solid people near the camera', () => {
  it('stand on the rows, face the road and are few', () => {
    const { crowd } = stand()
    const people = new Onlookers(crowd.build(), false)
    people.look(new THREE.Vector3(60, 2, -8), true)
    expect(people.mesh.count).toBeGreaterThan(20)
    expect(people.mesh.count).toBeLessThanOrEqual(40)
    const [m, at, way] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3()]
    for (let i = 0; i < people.mesh.count; i++) {
      people.mesh.getMatrixAt(i, m)
      at.setFromMatrixPosition(m)
      expect(at.z).toBeGreaterThan(0)
      expect(at.y).toBeGreaterThan(1.5)
      if (way.set(0, 0, -1).transformDirection(m).length()) expect(way.z).toBeLessThan(0)
    }
    people.look(new THREE.Vector3(900, 2, 0), true)
    expect(people.mesh.count).toBe(0)
    expect(CROWD.tall).toBeLessThan(1.8)
  })
})
