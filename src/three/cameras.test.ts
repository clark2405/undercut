import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import type { Course } from '../engine/course'
import { Cameras, type Sight } from './cameras'
import { layDecals, placesFor } from './car-decals'
import { buildCar, carDimensions, podOf } from './cars'
import { CAB } from './cockpit-shape'

/** A flat, straight road with nothing beside it. */
const road = {
  length: 1000, at: (p: number, off = 0) => ({ x: off, y: 0, z: p * 1000 }), edges: () => ({ left: 6, right: 6 }), bend: () => 0,
  survey: () => ({ y: 0, away: 100, progress: 0 }),
} as unknown as Course
const open: Sight = { blocked: () => false, hides: () => false, walled: () => false, covers: () => false, veils: () => false, lids: () => false, picnic: () => false, roof: () => 0, headroom: () => Infinity, posts: [] }
const STILL = { x: 0, y: 0, z: 0, dx: 0, dz: 1, slope: 0 }
/** The user's phone upright, a tablet, a desktop and the phone on its side. */
const SCREENS = [393 / 455, 4 / 3, 16 / 9, 852 / 393]

describe.each([2025, 2026])('the camera on the airbox in %i', (season) => {
  const cameras = new Cameras(road, open, podOf(season))
  const front = carDimensions(season).wheelbase / 2
  const look = (aspect: number, car = STILL) => {
    cameras.camera.aspect = aspect
    cameras.place('onboard', car, 0, { yaw: 0, tilt: 0 })
    return (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).project(cameras.camera)
  }

  it.each(SCREENS)('shows both front wheels, the halo and the steering wheel at %f', (aspect) => {
    const at = look(aspect)
    const { hubs, tyreRadius } = carDimensions(season)
    for (const hub of hubs.slice(0, 2)) {
      for (const side of [-1, 1]) {
        const p = at(hub.x + (side * hub.width) / 2, tyreRadius * 2, hub.z)
        expect(Math.abs(p.x)).toBeLessThan(1)
        expect(Math.abs(p.y)).toBeLessThan(0.4)
      }
    }
    // The left of the car is on the left of the picture.
    expect(at(hubs[0].x, tyreRadius, hubs[0].z).x).toBeLessThan(0)
    const halo = at(0, 0.9, front + CAB - 1.32)
    expect(halo.y).toBeGreaterThan(-0.2)
    expect(halo.y).toBeLessThan(0.1)
    expect(at(0, 0.65, front + CAB - 1.4).y).toBeGreaterThan(-0.95)
  })

  it('cuts no name on the halo in half, on any screen', () => {
    const old = season < 2026
    const names = layDecals(buildCar(old ? 2022 : 2026), placesFor(old, front).filter((p) => p.part === 'halo' && p.slot !== 'series'))
    for (const aspect of [393 / 356, ...SCREENS]) {
      const at = look(aspect)
      for (const { centre, u, wide } of names) {
        const along = new THREE.Vector3(...u).setLength(wide / 2)
        for (const side of [-1, 1]) for (const end of [-1, 1]) expect(Math.abs(at((centre[0] + along.x * end) * side, centre[1] + along.y * end, centre[2] + along.z * end).x)).toBeLessThan(0.98)
      }
    }
  })

  it.each(SCREENS)('keeps the horizon in the upper part and the lens sensible at %f', (aspect) => {
    const horizon = look(aspect)(0, 1.1, 1e5).y
    expect(horizon).toBeGreaterThan(0.35)
    expect(horizon).toBeLessThan(0.55)
    expect(cameras.camera.fov).toBeLessThanOrEqual(80.1)
  })

  it('is bolted to the car, uphill, round a bend and on the jacks', () => {
    const still = look(16 / 9)(0, 0.9, front + CAB - 1.32)
    const [dx, dz, slope] = [Math.sin(0.7), Math.cos(0.7), 0.09]
    const car = { x: 40, y: 3, z: -25, dx, dz, slope, lift: 0.08 }
    const at = look(16 / 9, car)
    const forward = new THREE.Vector3(dx, slope, dz).normalize()
    const up = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(dz, 0, -dx))
    const halo = new THREE.Vector3(car.x, car.y + car.lift, car.z).addScaledVector(up, 0.9).addScaledVector(forward, front + CAB - 1.32)
    expect(at(halo.x, halo.y, halo.z).distanceTo(still)).toBeLessThan(1e-3)
  })
})

describe('the trackside cameras', () => {
  const car = { ...STILL, z: 500 }
  const film = (sight: Sight) => {
    const cameras = new Cameras(road, sight, podOf(2026))
    cameras.place('tv', car, 0.5, { yaw: 0, tilt: 0 })
    return cameras.camera.position.clone()
  }

  it('keep away from people who sit on the grass', () => {
    const first = film(open)
    const picnic = (spot: THREE.Vector3) => spot.distanceTo(first) < 15
    expect(film({ ...open, picnic }).distanceTo(first)).toBeGreaterThan(14)
    // Where there is no other place, among them is still better than no picture.
    expect(film({ ...open, picnic: () => true }).distanceTo(first)).toBeLessThan(1)
  })
})

describe('the camera behind the car', () => {
  it('stays below a bridge that carries another part of the lap', () => {
    // Seven metres up, the road crosses over the place behind the car.
    const course = { ...road, survey: () => ({ y: 7, away: 1, progress: 0.9 }) } as unknown as Course
    const cameras = new Cameras(course, open, podOf(2026))
    cameras.place('chase', { x: 0, y: 0, z: 200, dx: 0, dz: 1, slope: 0 }, 0.2, { yaw: 0, tilt: 0 })
    expect(cameras.camera.position.y).toBeLessThan(4)
  })
})

describe('the replay of the start', () => {
  it.each([1, -1])('films turn one from where the way into it is in view, with houses on side %i', (side) => {
    const cameras = new Cameras(road, { ...open, hides: (from, to) => from.x * side > 0 && to.z < 490 }, podOf(2026))
    cameras.again(1, 0.5, [{ x: 0, y: 0, z: 420 }])
    expect(cameras.second.position.x * side).toBeLessThan(0)
  })
})

describe('the helicopter over the grid in the replay', () => {
  const cars = [{ x: 0, y: 0, z: 300 }]
  const film = (sight: Sight) => {
    const cameras = new Cameras({ ...road, startLine: () => 300, survey: (_: number, z: number) => ({ y: 0, away: 0, progress: z / 1000 }) } as unknown as Course, sight, podOf(2026))
    cameras.again(0, 0.5, cars)
    return cameras.second.position
  }

  it('flies on the side where no roof hides the cars', () => {
    const usual = film(open).x
    expect(Math.abs(usual)).toBeGreaterThan(20)
    expect(film({ ...open, walled: (from) => from.x * usual > 0 }).x).toBe(-usual)
    // Closer to the road and higher up with tall stands on both sides.
    expect(Math.abs(film({ ...open, walled: (from) => Math.abs(from.x) > 15 }).x)).toBe(10)
  })
})

describe('the camera for a way into the pits', () => {
  const course = { ...road, survey: (x: number) => ({ y: 0, away: Math.abs(x), progress: 0.05 }) } as unknown as Course
  const points = [0, 15, 30, 45, 60].map((z): [number, number] => [30, z])
  /** A house on the track's side of the lane, which hides it from there. */
  const house: Sight['hides'] = (from, to) => from.x < 20 && to.x > 20

  it('stays where it is when it sees the car, and goes round what hides it', () => {
    const usual = new Cameras(course, open, podOf(2026)).lane({ key: 0, points })
    const cameras = new Cameras(course, { ...open, hides: house }, podOf(2026))
    const moved = cameras.lane({ key: 0, points })
    expect(points.some(([x, z]) => house(moved, new THREE.Vector3(x, 0.8, z)))).toBe(false)
    expect(moved.equals(usual)).toBe(false)
    // Neither on the track nor where cars come by, and the same one every time.
    expect(Math.abs(moved.x)).toBeGreaterThan(9)
    for (const [x, z] of points) expect(Math.hypot(moved.x - x, moved.z - z)).toBeGreaterThan(6)
    expect(cameras.lane({ key: 0, points })).toBe(moved)
  })
})
