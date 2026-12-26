import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { pose } from './car-cockpit'
import { carDimensions } from './cars'
import { lampsLit } from './cockpit-prints'
import { buildCockpit, buttonsFor, CAB, CUFF, DIALS, FACE, JOINT, LAMPS, NAMES, REACH, RIM, SLOT } from './cockpit-shape'
import { helmetOf } from './helmets'

/** The steering wheel in the car, as `steering` in cars.ts has it. */
const wheelAt = (front: number) => ({ middle: [0, 0.65, front - 1.4] as [number, number, number], up: [0, Math.cos(0.42), Math.sin(0.42)] as [number, number, number], face: [0, Math.sin(0.42), -Math.cos(0.42)] as [number, number, number] })

describe.each([2025, 2026])('the cockpit in %i', (season) => {
  const front = carDimensions(season).wheelbase / 2 + CAB
  const model = buildCockpit(season >= 2026, front)
  const [position, normal, part, print] = ['position', 'normal', 'part', 'print'].map((name) => model.getAttribute(name))

  it('is light enough for a phone and has no holes in its numbers', () => {
    expect(model.index!.count / 3).toBeLessThan(15500)
    for (const a of Object.values(model.attributes)) expect(a.array.every(Number.isFinite)).toBe(true)
    for (let i = 0; i < normal.count; i++) expect(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i))).toBeCloseTo(1, 1)
  })

  it('has every joint, and room for every name', () => {
    const [joints, slots] = [new Set<number>(), new Set<number>()]
    for (let i = 0; i < part.count; i++) { joints.add(part.getY(i)); slots.add(print.getZ(i)) }
    for (const joint of Object.values(JOINT)) expect(joints).toContain(joint)
    for (let slot = 0; slot < NAMES; slot++) expect(slots, `slot ${slot}`).toContain(slot)
    expect(slots).toContain(SLOT.sticker)
  })

  /** Every point of the hands and arms, bent as the vertex shader bends them. */
  const limbs = (turn: number) => {
    const { joints, arms } = pose(wheelAt(front), front, turn)
    const points: { joint: number; at: THREE.Vector3; along: number }[] = []
    for (let i = 0; i < position.count; i++) {
      const joint = part.getY(i)
      const at = new THREE.Vector3().fromBufferAttribute(position, i)
      if (joint === JOINT.leftHand || joint === JOINT.rightHand) points.push({ joint, at: at.applyMatrix4(joints[joint - 1]), along: 1 })
      if (joint < JOINT.leftArm) continue
      const [a, b, c, d] = arms.slice((joint - JOINT.leftArm) * 4)
      const t = Math.min(position.getZ(i), 1)
      const s = 1 - t
      const mix = (p: THREE.Vector3, u: THREE.Vector3, v: number) => p.addScaledVector(u, v)
      const T = new THREE.Vector3()
      mix(mix(mix(T, b.clone().sub(a), s * s), c.clone().sub(b), 2 * s * t), d.clone().sub(c), t * t).normalize()
      const up = new THREE.Vector3(0, 0.55, -0.835)
      up.addScaledVector(T, -up.dot(T)).normalize()
      const place = mix(mix(mix(mix(new THREE.Vector3(), a, s ** 3), b, 3 * s * s * t), c, 3 * s * t * t), d, t ** 3)
      points.push({ joint, along: t, at: place.addScaledVector(T, Math.max(position.getZ(i) - 1, 0) * REACH).addScaledVector(new THREE.Vector3().crossVectors(up, T), at.x).addScaledVector(up, at.y) })
    }
    return points
  }

  it.each([-2.4, -1.6, -0.8, 0, 0.8, 1.6, 2.4])('keeps hands and cuffs clear of the sides with the wheel turned by %f', (turn) => {
    for (const { at, along } of limbs(turn)) {
      if (along < CUFF || at.y > 0.685 || at.y < 0.45) continue
      const v = Math.min(1, Math.abs((at.z - front - RIM.middle) / RIM.long))
      const forward = Math.max(0, (at.z - front - RIM.middle) / RIM.long)
      const half = RIM.half * (1 - v ** 2.6) ** (1 / 2.6) * (1 - RIM.taper * forward ** 2)
      expect(Math.abs(at.x), `${at.toArray().map((n) => n.toFixed(3))}`).toBeLessThan(half + 0.004)
    }
  })

  it.each([-2.4, 0, 2.4])('keeps the hands on the wheel with it turned by %f', (turn) => {
    const { joints, arms } = pose(wheelAt(front), front, turn)
    for (const k of [0, 1]) {
      const middle = new THREE.Vector3(0, 0, 0).applyMatrix4(joints[0])
      const wrist = arms[k * 4 + 3]
      expect(wrist.distanceTo(middle)).toBeGreaterThan(0.08)
      expect(wrist.distanceTo(middle)).toBeLessThan(0.26)
      // An arm is only so long.
      expect(wrist.distanceTo(arms[k * 4])).toBeLessThan(0.62)
    }
  })

  it('has its controls on the face, none on top of another', () => {
    const all = [...buttonsFor(season >= 2026), ...DIALS]
    for (const { at, r } of all) {
      expect(Math.abs(at[0]) + r).toBeLessThan(FACE.wide / 2)
      expect(at[1] + r).toBeLessThan(FACE.top)
    }
    for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) expect(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1])).toBeGreaterThan(a.r + b.r)
  })
})

describe('what the driver sees and wears', () => {
  it('lights more lamps as the speed rises within a gear', () => {
    let last = 0
    for (let speed = 0; speed < 340; speed += 5) {
      const lit = lampsLit(5, speed)
      expect(lit).toBeGreaterThanOrEqual(last)
      expect(lit).toBeLessThanOrEqual(LAMPS)
      last = lit
    }
    expect(last).toBe(LAMPS)
    expect(lampsLit(3, 150)).toBeGreaterThan(lampsLit(6, 150))
  })

  it('gives every driver a helmet, also one it does not know', () => {
    expect(helmetOf('XXX', '#123456', '#abcdef').colors).toContain('#123456')
    expect(helmetOf('VER', '#000', '#fff').colors).not.toEqual(helmetOf('HAM', '#000', '#fff').colors)
  })
})
