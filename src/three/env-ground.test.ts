import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { expect, it } from 'vitest'
import { Course } from '../engine/course'
import { loadFromDisk } from '../engine/testing'
import { type Lake, terrain } from './env-ground'

it('lets the land dip under a lake right on its outline', async () => {
  const course = new Course(await loadFromDisk('2025-australian'), JSON.parse(readFileSync('public/data/circuits/melbourne.json', 'utf8')))
  const [cx, cz, r] = [-150, -500, 130]
  const level = course.survey(cx, cz).y - 0.6
  const ring = Array.from({ length: 40 }, (_, i) => new THREE.Vector2(cx + Math.cos(i * 0.157) * r, cz + Math.sin(i * 0.157) * r))
  const water: Lake[] = [{ pts: ring, level }]
  const area = { x0: -1000, z0: -1400, w: 2000, d: 2200 }
  const wrong = (slope: boolean) => {
    const land = new THREE.Mesh(terrain(course, area, water, (_x, _z, y) => y, slope), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))
    const down = new THREE.Raycaster()
    let n = 0
    for (let i = 0; i < 40; i++) for (const off of [-3, 3]) {
      const a = (i + 0.5) * 0.157
      const [x, z] = [cx + Math.cos(a) * (r + off), cz + Math.sin(a) * (r + off)]
      if (course.survey(x, z).away < 40) continue
      down.set(new THREE.Vector3(x, 500, z), new THREE.Vector3(0, -1, 0))
      const { y } = down.intersectObject(land)[0].point
      if (off < 0 ? y > level : y < level) n++
    }
    return n
  }
  const [cut, sloped] = [wrong(false), wrong(true)]
  expect(cut).toBeGreaterThan(8)
  expect(sloped).toBeLessThan(cut / 4)
})
