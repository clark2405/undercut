import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import type { Course } from '../engine/course'
import { Cameras, type Sight } from './cameras'
import { Guards, type Rail } from './env-trackside'

/** A rail along a straight road, `off` metres to its right, on a bank of that height, in lengths of three metres. */
const rail = (off: number, bank: number, from = -200, to = 1200): Rail[] =>
  Array.from({ length: (to - from) / 3 }, (_, i) => ({ a: [off, bank, from + i * 3], b: [off, bank, from + i * 3 + 3] }))
const point = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

describe('barriers in front of the cameras', () => {
  it('cover a car seen from low behind them, and not one seen from high above', () => {
    const guards = new Guards(rail(12, 0))
    expect(guards.covers(point(30, 1.5, 100), point(0, 0.6, 100))).toBe(true)
    expect(guards.covers(point(30, 9, 100), point(0, 0.6, 100))).toBe(false)
    // On a bank the same rail stands in the way of a much higher camera.
    expect(new Guards(rail(12, 3)).covers(point(30, 9, 100), point(0, 0.6, 100))).toBe(true)
  })

  it('are found on long lines of sight in any direction, and only between the two ends', () => {
    const one = new Guards(rail(12, 0, 99, 102))
    for (const [x, z] of [[30, 190], [90, 740], [14, 101], [200, 100]]) {
      const [from, foot] = [point(x, 1, z), point(12, 0.5, 100.5)]
      expect(one.covers(from, foot.clone().add(foot.clone().sub(from).setLength(3)))).toBe(true)
      expect(one.covers(from, foot.clone().add(foot.clone().sub(from).setLength(-1)))).toBe(false)
    }
    expect(one.covers(point(30, 1, 300), point(0, 0.6, 300))).toBe(false)
  })

  it('make the trackside cameras go where the car is in full view', () => {
    const course = {
      length: 1000, at: (p: number, off = 0) => ({ x: off, y: 0, z: p * 1000 }), edges: () => ({ left: 6, right: 6 }), bend: () => 0,
      survey: (x: number) => ({ y: 0, away: Math.abs(x), progress: 0 }),
    } as unknown as Course
    const guards = new Guards([...rail(14, 3.4), ...rail(-14, 0)])
    const spots = (covers: Sight['covers']) => {
      const sight: Sight = { blocked: () => false, hides: () => false, walled: () => false, veils: () => false, lids: () => false, picnic: () => false, roof: () => 0, headroom: () => Infinity, posts: [], covers }
      const cameras = new Cameras(course, sight, [0, 1, 0])
      return Array.from({ length: 50 }, (_, i) => {
        const car = { x: 0, y: 0, z: (i + 0.5) * 20, dx: 0, dz: 1, slope: 0 }
        cameras.place('tv', car, (i + 0.5) / 50, { yaw: 0, tilt: 0 })
        return guards.covers(cameras.camera.position, point(0, 0.6, car.z))
      })
    }
    expect(spots(() => false)).toContain(true)
    expect(spots((a, b) => guards.covers(a, b))).not.toContain(true)
  })
})
