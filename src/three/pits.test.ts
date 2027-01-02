import { existsSync, readFileSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { type Circuit, circuitSlug } from '../engine/circuit'
import { Course } from '../engine/course'
import { loadFromDisk } from '../engine/testing'
import type { CarState } from './cars'
import { carDuring, CREW } from './pit-service'
import type { PitMotion, Service } from './pit-layout'
import { clearForPits, pitArea, PitLane } from './pits'

const open = async (id: string) => {
  const replay = await loadFromDisk(id)
  const file = `public/data/circuits/${circuitSlug(replay.meta.circuit)}.json`
  const circuit: Circuit | null = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null
  const course = new Course(replay, circuit)
  const lane = new PitLane(course, replay, circuit)
  const motion = (lane as unknown as { motion: PitMotion }).motion
  const states = (t: number): CarState[] => {
    const made = course.poses(t).map((p, car): CarState => {
      const { speed, brake } = replay.telemetry(car, t)
      return { ...p, visible: !course.isGone(car, t), speed, brake }
    })
    lane.adjust(made, t)
    return made
  }
  return { replay, circuit, course, lane, motion, states }
}
const served = (motion: PitMotion) => motion.services.filter((s): s is Service & { work: NonNullable<Service['work']> } => s.work !== null && s.stop.kind === 'stop')

// A plain circuit, garages facing away from the track, a night street race, and a 2026 race.
describe.each(['2024-belgian', '2025-monaco', '2025-singapore', '2026-malaysian'])('the pit lane of %s', async (id) => {
  const { replay, circuit, course, lane, motion, states } = await open(id)

  it('puts a car in its box, straight, and holds it there while it is served', () => {
    const { layout } = motion
    for (const s of served(motion)) {
      const home = layout.pits.boxOf(s.car)!.at
      for (const t of [s.from, (s.from + s.to) / 2, s.to]) {
        const p = states(t)[s.car]
        const { u, out } = layout.locate(p.x, p.z, home)
        expect(Math.abs(u - home)).toBeLessThan(0.2)
        expect(Math.abs(out - layout.box)).toBeLessThan(0.2)
        const along = layout.at(home, layout.box)
        expect(p.dx * along.dx + p.dz * along.dz).toBeGreaterThan(0.99)
      }
    }
  })

  it('changes all four wheels between the jacks going up and coming down', () => {
    for (const s of served(motion)) {
      const { from, to } = s.work
      let [bare, swapped] = [false, false]
      for (let t = from; t <= to; t += (to - from) / 200) {
        const { wheels, lift, fitted } = carDuring(s, t)
        if (wheels.some((w) => w > 0.01)) expect(lift).toBeGreaterThan(0.08)
        // The new compound only appears while nothing is on the car.
        if (fitted !== swapped) expect(Math.min(...wheels)).toBeGreaterThan(0.95)
        swapped = fitted
        bare ||= wheels.every((w) => w > 0.99)
      }
      expect(bare && swapped).toBe(true)
      for (const t of [from, to]) expect(carDuring(s, t)).toMatchObject({ wheels: [0, 0, 0, 0], lift: 0 })
      expect(states(from - 1)[s.car].tyre).toBe(s.stop.from.tyre)
      expect(states(to + 1)[s.car].tyre).toBe(s.stop.to.tyre)
    }
  })

  it('moves cars through the pits without jumps, about as fast as they drove', () => {
    for (const s of served(motion).slice(0, 12)) {
      const { enter, exit } = s.stop
      let last: CarState | null = null
      for (let t = enter - 16; t < exit! + 16; t += 0.05) {
        const now = states(t)[s.car]
        if (last) expect(Math.hypot(now.x - last.x, now.z - last.z)).toBeLessThan((Math.max(now.speed, last.speed) / 3.6) * 0.05 + 3)
        last = now
      }
    }
  })

  it('gives the same picture whatever was shown before', () => {
    const s = served(motion)[0]
    const t = s.from + 1
    const shot = (from: number[]) => {
      for (const other of from) {
        states(other)
        lane.update(other, new THREE.Vector3())
      }
      const made = states(t)
      const p = made[s.car]
      lane.update(t, new THREE.Vector3(p.x + 8, p.y + 2, p.z))
      const parts: number[] = []
      lane.object.traverse((o) => {
        if (o instanceof THREE.InstancedMesh) parts.push(o.count, ...o.instanceMatrix.array.slice(0, o.count * 16))
      })
      expect(parts.every(Number.isFinite)).toBe(true)
      return JSON.stringify([made, parts])
    }
    expect(shot([t + 40, t - 3])).toBe(shot([0, t + 0.7]))
  })

  it('films a car in the lane past the stands on the pit wall, not through them', () => {
    const { layout } = motion
    let seen = 0
    for (const s of served(motion)) for (let t = s.stop.enter; t < (s.stop.exit ?? s.to + 15); t += 0.5) {
      const p = states(t)[s.car]
      const eye = lane.viewpoint(s.car, t, p)
      if (!eye) continue
      const [from, to] = [layout.locate(eye.x, eye.z), layout.locate(p.x, p.z)]
      if (to.u < layout.from || to.u > layout.to) continue
      seen++
      // A stand reaches a metre and a half from the wall.
      expect(Math.min(from.out, to.out)).toBeGreaterThan(layout.wall + 1.5)
    }
    expect(seen).toBeGreaterThan(50)
  })

  it('moves a helicopter away from the garages for a car at its box, without jumps', () => {
    const { layout } = motion
    for (const s of served(motion).slice(0, 6)) {
      const p = states((s.from + s.to) / 2)[s.car]
      const aside = lane.aside(s.car, (s.from + s.to) / 2, p)!
      expect(aside.share).toBeCloseTo(1, 1)
      // Metres towards the garages: fewer than those of the car.
      expect(layout.locate(p.x + aside.x, p.z + aside.z, layout.pits.boxOf(s.car)!.at).out).toBeLessThan(layout.box - 15)
      let last = 0
      for (let t = s.stop.enter - 14; t < (s.stop.exit ?? s.to) + 14; t += 0.1) {
        const { share } = lane.aside(s.car, t, states(t)[s.car]) ?? { share: 0 }
        expect(Math.abs(share - last)).toBeLessThan(0.15)
        last = share
      }
    }
  })

  it('keeps the helicopter away beside a tall building behind the last garage', () => {
    const { layout } = motion
    const s = served(motion)[0]
    const out = s.stop.exit!
    const share = (t: number) => lane.aside(s.car, t, states(t)[s.car])?.share ?? 0
    const usual = share(out)
    try {
      // It covers the lane from above there, but not from over the track.
      lane.lookOut((from, to) => {
        const [eye, p] = [layout.locate(from.x, from.z), layout.locate(to.x, to.z)]
        return p.u > layout.to && eye.out > layout.fast - 12
      })
      expect(share(out)).toBeGreaterThan(usual)
      expect(share(out)).toBeGreaterThan(0.9)
      let last = share(out - 20)
      for (let t = out - 20; t < out + 14; t += 0.1) {
        expect(Math.abs(share(t) - last)).toBeLessThan(0.15)
        last = share(t)
      }
      expect(last).toBe(0)
    } finally {
      lane.lookOut(() => false)
    }
    expect(share(out)).toBe(usual)
  })

  it('brings out the whole crew nearby and nobody far away', () => {
    const s = served(motion)[0]
    const box = motion.layout.at(motion.layout.pits.boxOf(s.car)!.at, motion.layout.box)
    const { figures } = lane as unknown as { figures: { count: number } }
    lane.update(s.from + 1, new THREE.Vector3(box.x, box.y + 3, box.z))
    expect(figures.count).toBeGreaterThanOrEqual(CREW.length)
    lane.update(s.from + 1, new THREE.Vector3(box.x + 3000, 30, box.z))
    expect(figures.count).toBe(0)
  })

  it('knows the way in and out as pieces that the car is close to, and none on the track', () => {
    const keys = new Set<number>()
    for (const s of served(motion).slice(0, 6)) for (let t = s.stop.enter - 14; t < s.stop.exit! + 14; t += 0.5) {
      const p = states(t)[s.car]
      const piece = lane.approach(s.car, t, p)
      if (!piece) continue
      keys.add(piece.key)
      expect(Math.min(...piece.points.map(([x, z]) => Math.hypot(x - p.x, z - p.z)))).toBeLessThan(25)
      // The lane itself is off the track there, or at most on its edge.
      for (const [x, z] of piece.points.slice(1, -1)) expect(course.survey(x, z).away).toBeGreaterThan(3)
    }
    expect(keys.size).toBeGreaterThan(1)
    expect(lane.approach(served(motion)[0].car, 0, states(0)[0])).toBeNull()
  })

  it('never changes the camera for a moment only, from the way in to the way out', () => {
    for (const s of served(motion).slice(0, 6)) {
      const cuts: number[] = []
      let last = ''
      for (let t = s.stop.enter - 14; t < s.stop.exit! + 14; t += 0.1) {
        const p = states(t)[s.car]
        const eye = lane.viewpoint(s.car, t, p)
        const now = eye ? eye.toArray().map(Math.round).join() : String(lane.approach(s.car, t, p)?.key ?? '')
        if (now !== last) cuts.push(t)
        last = now
      }
      const shots = cuts.slice(1).map((t, i) => t - cuts[i])
      expect(Math.min(...shots)).toBeGreaterThan(0.9)
    }
  })

  it('clears the scenery that stands where the pits go, and nothing else', () => {
    if (!circuit) return
    const clear = clearForPits(course, replay, circuit)!
    const area = pitArea(course, replay, circuit)!
    expect(clear.scenery.buildings.length).toBeGreaterThan(circuit.scenery.buildings.length * 0.9)
    const { layout } = motion
    // The paddock behind the garages keeps its own trees away.
    for (let i = 0; i < clear.scenery.trees.length; i += 2) {
      const { u, out } = layout.locate(clear.scenery.trees[i] / 10, -clear.scenery.trees[i + 1] / 10)
      expect(u > layout.from && u < layout.to && out > layout.wall && out < layout.back - 1).toBe(false)
    }
    const box = motion.layout.at(motion.layout.pits.boxes[0].at, motion.layout.box)
    expect(area(box.x, box.z)).toBe(true)
    const track = course.at(0.5)
    expect(area(track.x, track.z)).toBe(false)
  })
})

it('pushes a retired car back into the garage through a doorway', async () => {
  const { motion, states } = await open('2024-australian')
  const { layout } = motion
  const [car, plans] = [...motion.plans.entries()].find(([, p]) => p.some((v) => v.push !== null))!
  const plan = plans.find((v) => v.push !== null)!
  const p = states(plan.push! + 60)[car]
  expect(p.visible).toBe(true)
  expect(layout.locate(p.x, p.z).out).toBeGreaterThan(layout.front + 2.5)
  const out = layout.at(layout.locate(p.x, p.z).u, 0)
  // Nose out: it faces the lane.
  expect((p.dx * -out.dz + p.dz * out.dx) * layout.side).toBeLessThan(-0.98)
})

it('copes with a race that has no usable positions in the pits', async () => {
  const { motion, states, lane } = await open('2026-hungarian')
  for (const s of motion.services.slice(0, 10)) {
    expect(states(s.from + 0.5)[s.car].x).toBeTypeOf('number')
    lane.update(s.from + 0.5, new THREE.Vector3())
  }
  lane.dispose()
  expect(lane.object.children).toHaveLength(0)
})
