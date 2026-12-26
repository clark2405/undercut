import * as THREE from 'three'
import { beforeEach, describe, expect, it } from 'vitest'
import { loadFromDisk } from '../engine/testing'
import type { RaceMeta } from '../engine/types'
import { buildCar, buildWheel, type CarState, CarFleet, carDimensions, createWheel, GENERATIONS, generationOf, type Level, paintsFor } from './cars'
import { CAB, RIM } from './cockpit-shape'
import { MARKS } from './car-decals'
import { TEAMS } from './liveries'

const box = (g: THREE.BufferGeometry) => {
  g.computeBoundingBox()
  return g.boundingBox!
}
const triangles = (g: THREE.BufferGeometry) => g.index!.count / 3
const generations = [2022, 2026] as const

describe('car models', () => {
  it('uses the new shape from 2026', () => {
    expect([2024, 2025, 2026].map(generationOf)).toEqual([2022, 2022, 2026])
  })

  it.each(generations)('%i cars have real proportions at every level of detail', (generation) => {
    for (const level of [0, 1, 2] as const) {
      const car = buildCar(generation, level)
      const { min, max } = box(car)
      expect(max.x - min.x).toBeLessThanOrEqual(GENERATIONS[generation].width + 0.02)
      expect(max.x - min.x).toBeGreaterThan(GENERATIONS[generation].width - 0.12)
      expect(max.x).toBeCloseTo(-min.x, 2)
      expect(max.y).toBeGreaterThan(0.93)
      expect(max.y).toBeLessThan(1.05)
      expect(max.z - min.z).toBeGreaterThan(5.1)
      expect(max.z - min.z).toBeLessThan(5.7)
      expect(min.y).toBeGreaterThan(-0.01)
    }
  })

  it.each(generations)('%i cars keep the paint out of the cockpit opening', (generation) => {
    const seat = GENERATIONS[generation].wheelbase / 2 + CAB + RIM.middle
    for (const level of [0, 1] as const) {
      const car = buildCar(generation, level)
      const [at, bake, index] = [car.getAttribute('position'), car.getAttribute('bake'), car.index!.array]
      let inside = 0
      for (let i = 0; i < index.length; i += 3) {
        const corners = [0, 1, 2].map((k) => index[i + k])
        if (bake.getY(corners[0]) !== MARKS.nose) continue
        const [x, y, z] = [at.getX, at.getY, at.getZ].map((get) => corners.reduce((sum, c) => sum + get.call(at, c), 0) / 3)
        // The padding hides the outer 2.6 cm of the opening.
        const s = (z - seat) / 0.374
        if (y > 0.5 && Math.abs(s) < 1 && Math.abs(x) < 0.206 * (1 - 0.32 * Math.max(0, s) ** 2) * (1 - Math.abs(s) ** 2.6) ** (1 / 2.6)) inside++
      }
      expect(inside, `level ${level}`).toBe(0)
    }
  })

  it.each(generations)('%i cars stay within the triangle budget, wheels included', (generation) => {
    const total = (level: Level) => triangles(buildCar(generation, level)) + 4 * triangles(buildWheel(generation, level))
    // At most three cars get the finest model, with the cockpit that the onboard camera looks into.
    expect(total(0)).toBeLessThan(36500)
    expect(total(1)).toBeLessThan(14000)
    expect(total(2)).toBeLessThan(4000)
  })

  it.each(generations)('%i models are sound: finite numbers, unit normals, no loose indices', (generation) => {
    for (const mesh of [buildCar(generation), buildWheel(generation)]) {
      const count = mesh.getAttribute('position').count
      for (const a of Object.values(mesh.attributes)) {
        expect(a.count).toBe(count)
        expect(a.array.every(Number.isFinite)).toBe(true)
      }
      expect(Math.max(...mesh.index!.array.slice(0, 60000))).toBeLessThan(count)
      const normal = mesh.getAttribute('normal')
      const lengths = Array.from({ length: count }, (_, i) => Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)))
      // Points that only touch flattened triangles have no direction of their own.
      expect(lengths.filter((l) => Math.abs(l - 1) > 0.01).length / count).toBeLessThan(0.02)
    }
  })

  it.each(generations)('%i wheels face outwards', (generation) => {
    const wheel = buildWheel(generation)
    const [p, n, index] = [wheel.getAttribute('position'), wheel.getAttribute('normal'), wheel.index!]
    const at = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number) => new THREE.Vector3().fromBufferAttribute(a, index.getX(i))
    let wrong = 0
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [at(p, i), at(p, i + 1), at(p, i + 2)]
      if (b.sub(a).cross(c.sub(a)).dot(at(n, i)) < -1e-9) wrong++
    }
    expect(wrong / (index.count / 3)).toBeLessThan(0.02)
  })

  it('puts fins over the front wheels only before 2026, and fingers only up close', () => {
    const marks = (generation: (typeof generations)[number], level: Level) => {
      const bake = buildCar(generation, level).getAttribute('bake')
      return new Set(Array.from({ length: bake.count }, (_, i) => bake.getY(i)))
    }
    expect(marks(2022, 0).has(MARKS.lid)).toBe(true)
    expect(marks(2026, 0).has(MARKS.lid)).toBe(false)
    for (const generation of generations) expect([0, 1, 2].map((level) => marks(generation, level as Level).has(MARKS.grip))).toEqual([true, false, false])
  })

  it('makes the 2026 car shorter and narrower', () => {
    const [old, now] = generations.map((g) => box(buildCar(g)).getSize(new THREE.Vector3()))
    expect(now.x).toBeLessThan(old.x)
    expect(now.z).toBeLessThan(old.z)
  })

  it('gives both sides their own paint', () => {
    const paints = paintsFor({ ...TEAMS[2025].Ferrari, cover: { left: '#111111', right: '#222222' } })
    expect(paints.indexOf('#222222')).toBe(paints.indexOf('#111111') + 1)
  })
})

describe('wheels for the crew', () => {
  it('puts the hubs front left, front right, rear left, rear right', () => {
    const { hubs, width, wheelbase, tyreRadius } = carDimensions(2026)
    expect(hubs.map((h) => [Math.sign(h.x), Math.sign(h.z)])).toEqual([[1, 1], [-1, 1], [1, -1], [-1, -1]])
    for (const h of hubs) {
      expect(Math.abs(h.x) + h.width / 2).toBeCloseTo(width / 2)
      expect(h.y).toBe(tyreRadius)
    }
    expect(hubs[0].z - hubs[2].z).toBeCloseTo(wheelbase)
  })

  it('makes a loose wheel the same size as a fitted one', () => {
    for (const [axle, width] of [['front', 0.28], ['rear', 0.375]] as const) {
      const size = new THREE.Box3().setFromObject(createWheel(2026, 'S', axle)).getSize(new THREE.Vector3())
      expect(size.x).toBeCloseTo(width, 2)
      expect(size.y).toBeCloseTo(0.354 * 2, 1)
    }
  })

  it('shares the geometry between wheels of a kind', () => {
    expect(createWheel(2025, 'H').geometry).toBe(createWheel(2024, 'H').geometry)
  })
})

describe('CarFleet', () => {
  let meta: RaceMeta
  const state: CarState = { x: 0, y: 2, z: 0, dx: 0, dz: 1, slope: 0, visible: true, brake: false, speed: 100 }
  beforeEach(async () => {
    meta = (await loadFromDisk('2026-monaco')).meta
  })

  /** What a camera would draw: every body and wheel that is not hidden. */
  const drawn = (fleet: CarFleet, camera = new THREE.PerspectiveCamera(62)) => {
    const levels = fleet.object.children[0] as THREE.LOD
    levels.update(camera)
    const read = (mesh: THREE.InstancedMesh) => Array.from({ length: mesh.count }, (_, i) => {
      const m = new THREE.Matrix4()
      mesh.getMatrixAt(i, m)
      return m
    })
    const meshes = levels.children as THREE.InstancedMesh[]
    const pick = (name: string) => meshes.filter((m) => m.geometry.hasAttribute(name))
    return {
      bodies: pick('car').map(read), wheels: pick('wheel').map(read),
      calls: meshes.filter((m) => m.visible).length,
      cockpit: pick('car')[0].geometry.getAttribute('car'),
      compound: pick('wheel')[0].geometry.getAttribute('wheel').getX(0),
    }
  }
  const only = (one: Partial<CarState>) => meta.drivers.map((_, i) => ({ ...state, ...one, visible: i === 0 }))
  const place = (m: THREE.Matrix4) => new THREE.Vector3().setFromMatrixPosition(m)

  it('points cars along the road and leaves out the ones that are gone', () => {
    const fleet = new CarFleet(meta)
    fleet.update(only({ x: 5, z: 7, dx: 1, dz: 0, slope: 0.1 }))
    const { bodies } = drawn(fleet)
    expect(bodies.map((b) => b.length)).toEqual([1, 0, 0])
    const nose = new THREE.Vector3(0, 0, 1).applyMatrix4(bodies[0][0])
    expect(nose.x).toBeGreaterThan(5.9)
    expect(nose.y).toBeGreaterThan(2)
    expect(bodies[0][0].determinant()).toBeCloseTo(1, 5)
    fleet.dispose()
  })

  it('spends its detail on the closest cars, in at most seven draw calls', () => {
    const fleet = new CarFleet(meta)
    fleet.update(meta.drivers.map((_, i) => ({ ...state, z: i * 12 })))
    const { bodies, wheels, calls } = drawn(fleet)
    expect(bodies.map((b) => b.length)).toEqual([3, 4, meta.drivers.length - 7])
    expect(wheels.map((w) => w.length)).toEqual(bodies.map((b) => b.length * 4))
    expect(calls).toBeLessThanOrEqual(7)
    // A long lens brings a distant car close.
    fleet.update(only({ z: -200 }))
    expect(drawn(fleet).bodies[2]).toHaveLength(1)
    expect(drawn(fleet, new THREE.PerspectiveCamera(5)).bodies[0]).toHaveLength(1)
    fleet.dispose()
  })

  it('puts the wheels on the hubs, outside facing out', () => {
    const fleet = new CarFleet(meta)
    fleet.update(only({}))
    const { hubs } = carDimensions(2026)
    drawn(fleet).wheels[0].forEach((m, k) => {
      expect(place(m).toArray().map((v) => Number(v.toFixed(3)))).toEqual([hubs[k].x, hubs[k].y + 2, hubs[k].z].map((v) => Number(v.toFixed(3))))
      expect(Math.sign(m.elements[0])).toBe(Math.sign(hubs[k].x))
      expect(m.determinant()).toBeGreaterThan(0)
    })
    fleet.dispose()
  })

  it('turns the wheels with the distance covered and steers into the bend', () => {
    const fleet = new CarFleet(meta)
    fleet.update(only({}))
    const { tyreRadius } = carDimensions(2026)
    fleet.update(only({ z: (tyreRadius * Math.PI) / 2 }))
    // A quarter turn forward carries the top of the tyre to the front.
    const top = new THREE.Vector3(0, 1, 0).transformDirection(drawn(fleet).wheels[0][0])
    expect(top.z).toBeCloseTo(1, 3)
    // Following a left-hand bend, which is towards +x here.
    for (let a = 0; a < 0.6; a += 0.02) fleet.update(only({ x: 30 * (1 - Math.cos(a)), z: 30 * Math.sin(a), dx: Math.sin(a), dz: Math.cos(a) }))
    const { wheels, bodies } = drawn(fleet)
    const axle = (m: THREE.Matrix4) => new THREE.Vector3(1, 0, 0).transformDirection(m).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(bodies[0][0]).invert())
    expect(axle(wheels[0][0]).z).toBeLessThan(-0.05)
    expect(axle(wheels[0][2]).z).toBeCloseTo(0, 5)
    fleet.dispose()
  })

  it('steers as told, positive to the left', () => {
    const fleet = new CarFleet(meta)
    fleet.update(only({ steer: 0.3 }))
    const [left, right, rear] = drawn(fleet).wheels[0].map((m) => new THREE.Vector3(1, 0, 0).transformDirection(m))
    expect(Math.asin(-left.z)).toBeCloseTo(0.3)
    expect(Math.asin(right.z)).toBeCloseTo(0.3)
    expect(rear.z).toBeCloseTo(0)
    fleet.dispose()
  })

  it('turns the steering wheel further than the front wheels, and shows the gear', () => {
    const fleet = new CarFleet(meta)
    fleet.update(only({}))
    for (let z = -60; z <= 0; z += 2) fleet.update(only({ z, steer: 0.1, gear: 4 }))
    const { cockpit } = drawn(fleet)
    expect(cockpit.getZ(0)).toBeCloseTo(0.8, 1)
    // The gears follow the race numbers in the texture.
    expect(cockpit.getW(0)).toBe(meta.drivers.length + 4)
    fleet.dispose()
  })

  it('lifts the car, and slides wheels out until they are gone', () => {
    const fleet = new CarFleet(meta)
    fleet.update(only({ lift: 0.1, wheels: [0, 0.5, 1, 0], tyre: 'M' }))
    const { bodies, wheels, compound } = drawn(fleet)
    const { hubs } = carDimensions(2026)
    expect(place(bodies[0][0]).y).toBeCloseTo(2.1)
    expect(place(wheels[0][0]).y).toBeCloseTo(2.1 + hubs[0].y)
    expect(place(wheels[0][1]).x).toBeLessThan(hubs[1].x - 0.2)
    expect(wheels[0].map((m) => m.determinant() === 0)).toEqual([false, false, true, false])
    expect(compound).toBe(1)
    fleet.dispose()
  })
})
