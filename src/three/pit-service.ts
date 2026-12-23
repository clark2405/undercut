import * as THREE from 'three'
import { carDimensions } from './cars'
import type { TeamLook } from './pit-building'
import { blend, type Figures, type Stance, STANCES, walking } from './pit-crew'
import { Kit, type Vec3, worn } from './pit-kit'
import type { PitLayout, Service } from './pit-layout'

/** Seconds before the car stops that the crew sets off, and after it leaves that they are back. */
const READY = 15
const CLEAR = 9
/** How far the jacks raise the car, in metres. */
const LIFT = 0.09
/** How far out a wheel is when it leaves the car's hands and enters the crew's. */
const PULLED = 0.55

const smooth = (f: number) => {
  const x = Math.max(0, Math.min(1, f))
  return x * x * (3 - 2 * x)
}
const between = (f: number, a: number, b: number) => smooth((f - a) / (b - a))
const mix = (a: number, b: number, f: number) => a + (b - a) * f

/** A steady number from 0 to 1 for each person, so nobody moves in step. */
const own = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

type Job = 'gun' | 'off' | 'on' | 'frontJack' | 'rearJack' | 'steady' | 'wing' | 'release' | 'fire'
interface Role {
  job: Job
  /** Which wheel, for those who work on one. */
  wheel: number
  /** +1 is the car's left. */
  side: 1 | -1
}

/**
 * Twenty people: a gunner and two carriers at each wheel, a jack at either end, one steadying
 * each side, one at each end of the front wing, one who releases the car and one with an
 * extinguisher. The teams list these jobs themselves. Exact footing differs from team to team.
 */
export const CREW: Role[] = [
  ...[0, 1, 2, 3].flatMap((wheel) => (['gun', 'off', 'on'] as const).map((job) => ({ job, wheel, side: (wheel % 2 ? -1 : 1) as 1 | -1 }))),
  { job: 'frontJack', wheel: -1, side: 1 }, { job: 'rearJack', wheel: -1, side: 1 },
  { job: 'steady', wheel: -1, side: 1 }, { job: 'steady', wheel: -1, side: -1 },
  { job: 'wing', wheel: -1, side: 1 }, { job: 'wing', wheel: -1, side: -1 },
  { job: 'release', wheel: -1, side: 1 }, { job: 'fire', wheel: -1, side: 1 },
]

/** How far through the wheel change a stop is: 0 as the car stops, 1 as it goes. */
const progress = (s: Service, t: number) => (s.work ? Math.max(0, Math.min(1, (t - s.work.from) / (s.work.to - s.work.from))) : 0)

/** The four corners are never quite in step. */
const LATE = [0.0, 0.022, 0.012, 0.03]

/** What the crew has done to the car itself by time t. */
export function carDuring(s: Service, t: number): { wheels: [number, number, number, number]; lift: number; fitted: boolean } {
  const f = progress(s, t)
  const wheel = (k: number) => between(f, 0.14 + LATE[k], 0.26 + LATE[k]) - between(f, 0.42 + LATE[k], 0.54 + LATE[k])
  return {
    wheels: [wheel(0), wheel(1), wheel(2), wheel(3)],
    lift: s.work ? LIFT * (between(f, 0.02, 0.11) - between(f, 0.78, 0.86)) : 0,
    // All four are off for a moment in the middle, which is when the compound changes.
    fitted: f > 0.36,
  }
}

interface Person {
  x: number
  z: number
  /** The way they face, turned from the car's own heading. */
  yaw: number
  stance: Stance
}

/** Guns, hoses, jacks and loose wheels, and the crew that uses them. */
export class Crews {
  readonly object = new THREE.Group()
  private readonly guns: THREE.InstancedMesh
  private readonly hoses: THREE.InstancedMesh
  private readonly jacks: THREE.InstancedMesh
  private readonly levers: THREE.InstancedMesh
  private readonly size: ReturnType<typeof carDimensions>
  /** The garages are on this side of a car in its box. */
  private readonly home: 1 | -1
  private readonly frame = new THREE.Matrix4()
  private readonly m = new THREE.Matrix4()
  private readonly n = new THREE.Matrix4()

  constructor(private readonly layout: PitLayout, private readonly figures: Figures, private readonly wheels: LooseWheels, season: number, private readonly most: number) {
    this.size = carDimensions(season)
    this.home = -layout.side as 1 | -1
    const metal = worn({ rough: 0.4, metal: 0.3, wear: 0.1, grit: 0.05 })
    const mesh = (kit: Kit, count: number) => {
      const made = new THREE.InstancedMesh(kit.build(), metal, count)
      made.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      made.frustumCulled = false
      made.castShadow = made.receiveShadow = true
      this.object.add(made)
      return made
    }
    // A wheel gun: nose along +z, with a grip below and the hose joint behind.
    this.guns = mesh(new Kit()
      .bar([0, 0, 0.02], [0, 0, 0.16], 0.036, '#aab0b4', 10)
      .bar([0, 0, -0.16], [0, 0, 0.03], 0.062, '#25282c', 12)
      .bar([0, 0, -0.2], [0, 0, -0.16], 0.045, '#c23b2e', 10)
      .box([0, -0.12, -0.08], [0.045, 0.17, 0.06], '#1a1c1f'), most * 4)
    this.hoses = mesh(new Kit().bar([0, 0, 0], [0, 1, 0], 0.014, '#17181a', 5), most * 4)
    // A jack's feet: the pad goes under the car at the origin and the lever reaches back along +z.
    this.jacks = mesh(new Kit()
      .box([0, -0.04, 0], [0.34, 0.05, 0.14], '#202327')
      .bar([-0.16, -0.16, 0.42], [0.16, -0.16, 0.42], 0.075, '#15171a', 12)
      .bar([-0.13, -0.05, 0], [-0.13, -0.14, 0.44], 0.022, '#d0d4d6')
      .bar([0.13, -0.05, 0], [0.13, -0.14, 0.44], 0.022, '#d0d4d6'), most * 2)
    this.levers = mesh(new Kit()
      .bar([-0.13, 0, 0], [-0.1, 0, 1.15], 0.02, '#d0d4d6')
      .bar([0.13, 0, 0], [0.1, 0, 1.15], 0.02, '#d0d4d6')
      .bar([-0.24, 0, 1.15], [0.24, 0, 1.15], 0.02, '#c23b2e'), most * 2)
  }

  /** The stop a team is getting ready for, working on or clearing up after. */
  static current(services: Service[], t: number): { service: Service; early: boolean; stay: boolean } | null {
    const near = services.filter((s) => t > s.from - READY - 3 && t < s.to + CLEAR)
    if (!near.length) return null
    const service = near.find((s) => t <= s.to + 1.2) ?? near[near.length - 1]
    const i = services.indexOf(service)
    return {
      service,
      // With cars one after the other the crew stays out between them.
      early: i > 0 && services[i - 1].to + CLEAR > service.from - READY - 3,
      stay: i + 1 < services.length && services[i + 1].from - READY - 3 < service.to + CLEAR,
    }
  }

  draw(active: { service: Service; early: boolean; stay: boolean; look: TeamLook }[], t: number) {
    const used = { gun: 0, jack: 0 }
    for (const { service, early, stay, look } of active.slice(0, this.most)) {
      const box = this.layout.pits.boxOf(service.car)!
      const p = this.layout.at(box.at, this.layout.box)
      const [x, z] = [new THREE.Vector3(p.dz, 0, -p.dx), new THREE.Vector3(p.dx, 0, p.dz)]
      this.frame.makeBasis(x, new THREE.Vector3(0, 1, 0), z).setPosition(p.x, p.y, p.z)
      CREW.forEach((role, i) => {
        // Nobody brings tyres out for a car that does not get any.
        if (!service.work && !['release', 'fire', 'steady', 'rearJack'].includes(role.job)) return
        const out = early ? 1 : (t - (service.from - READY + own(i) * 3)) / (3.2 + own(i + 40) * 1.4)
        const back = stay ? 0 : (t - (service.to + 1.8 + own(i + 80) * 2)) / (3.4 + own(i + 40) * 1.4)
        if (out <= 0 || back >= 1) return
        const person = this.act(role, service, t, Math.min(out, 1), Math.max(back, 0), used)
        this.m.makeRotationY(person.yaw).setPosition(person.x, 0, person.z).premultiply(this.frame)
        this.figures.add(this.m, person.stance, look)
      })
      if (service.work && t > service.from - 5 && t < service.to + 2.5) this.jackUp(service, t, used)
    }
    this.guns.count = this.hoses.count = used.gun
    this.jacks.count = this.levers.count = used.jack
    for (const m of [this.guns, this.hoses, this.jacks, this.levers]) {
      m.visible = m.count > 0
      m.instanceMatrix.needsUpdate = true
    }
  }

  /** Where one person is and what they are doing. */
  private act(role: Role, s: Service, t: number, out: number, back: number, used: { gun: number }): Person {
    const { side, wheel } = role
    const index = CREW.indexOf(role)
    const f = progress(s, t)
    const moving = out < 1 ? out : back > 0 ? 1 - back : -1
    const settled = moving < 0 ? 1 : Math.max(0, moving - 0.88) / 0.12
    const at = this.post(role, s, t, f, used, smooth(settled), moving < 0)
    if (moving < 0) return at

    // In from the garage, or back to it, carrying a wheel for those who have one.
    const door = this.layout.front - this.layout.box
    const start = { x: this.home * (door + 1.5), z: mix(-5.2, 5.2, own(index + 7)) * Math.min(1, this.layout.pits.pitch / 22) }
    // Go round the ends of the car, not through it.
    const far = side !== this.home && wheel >= 0
    const round = far ? { x: this.home * 0.4, z: Math.sign(this.size.hubs[wheel].z) * 4.6 } : null
    const path = round ? [start, round, at] : [start, at]
    const legs = path.slice(1).map((p, i) => Math.hypot(p.x - path[i].x, p.z - path[i].z))
    const total = legs.reduce((a, b) => a + b, 0)
    let go = smooth(moving) * total
    let leg = 0
    while (leg < legs.length - 1 && go > legs[leg]) go -= legs[leg++]
    const w = Math.min(1, go / (legs[leg] || 1))
    const [a, b] = [path[leg], path[leg + 1]]
    const [x, z] = [mix(a.x, b.x, w), mix(a.z, b.z, w)]
    const way = out < 1 ? 1 : -1
    const yaw = Math.atan2((b.x - a.x) * way, (b.z - a.z) * way)
    const carries = (role.job === 'on' && out < 1) || (role.job === 'off' && back > 0)
    const stride = walking((smooth(moving) * total) / 1.35 + own(index), 0.55, carries ? [[0.2, 0.74, 0.42], [-0.2, 0.74, 0.42]] : undefined)
    if (carries) {
      const [sx, sz] = [Math.sin(yaw), Math.cos(yaw)]
      const roll = smooth(moving) * total / this.size.tyreRadius
      const turn = mix(yaw, side > 0 ? 0 : Math.PI, settled)
      const goal = this.loose(role, s, t, f)
      this.wheels.add(this.frame, [mix(x + sx * 0.52, goal[0], settled), this.size.tyreRadius, mix(z + sz * 0.52, goal[2], settled)], turn, wheel, role.job === 'on' ? s.stop.to.tyre : s.stop.from.tyre, roll, s.car)
    }
    const nearest = yaw + Math.atan2(Math.sin(at.yaw - yaw), Math.cos(at.yaw - yaw)) * smooth(settled)
    return { x, z, yaw: nearest, stance: blend(stride, at.stance, smooth(settled)) }
  }

  /** Where the old or new wheel is while its carrier has it. */
  private loose(role: Role, s: Service, t: number, f: number): Vec3 {
    const { x, y, z } = this.size.hubs[role.wheel]
    const side = Math.sign(x)
    const end = Math.sign(z)
    const late = LATE[role.wheel]
    const hub: Vec3 = [x + side * PULLED, y + (role.job === 'on' || f < 0.5 ? carDuring(s, t).lift : 0), z]
    const [go, rest]: [number, Vec3] = role.job === 'on'
      ? [between(f, 0.29 + late, 0.42 + late), [side * 1.72, y, z + end * 1.02]]
      : [1 - between(f, 0.26 + late, 0.42 + late), [side * 1.95, y, z - end * 0.86]]
    // Up and over the ground on the way.
    return [mix(rest[0], hub[0], go), mix(rest[1], hub[1], go) + Math.sin(go * Math.PI) * 0.07, mix(rest[2], hub[2], go)]
  }

  /**
   * Someone at their place, ready or at work. `grip` is how far they have taken hold of what
   * hangs there, and `there` whether they have arrived.
   */
  private post(role: Role, s: Service, t: number, f: number, used: { gun: number }, grip: number, there: boolean): Person {
    const { job, side, wheel } = role
    const { home, size } = this
    const ready = between(t, s.from - 4.5, s.from - 3.2) * (1 - between(t, s.to + 0.5, s.to + 1.4))
    const face = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z)
    /** Turns a point beside the car into the person's own frame. */
    const local = (x: number, z: number, yaw: number, p: Vec3): Vec3 => {
      const [dx, dz] = [p[0] - x, p[2] - z]
      const [c, n] = [Math.cos(yaw), Math.sin(yaw)]
      return [dx * c - dz * n, p[1], dx * n + dz * c]
    }

    if (job === 'gun') {
      const hub = size.hubs[wheel]
      const lift = carDuring(s, t).lift
      const late = LATE[wheel]
      // On the nut, clear while the wheels go past, on again, then away.
      const on = Math.max(between(t, s.from - 0.5, s.from - 0.05) * (1 - between(f, 0.11 + late, 0.16 + late)), between(f, 0.51 + late, 0.56 + late) * (1 - between(f, 0.72 + late, 0.77 + late)))
      const nut = side * (size.width / 2 + 0.03)
      const [x, z] = [side * mix(2.02, 1.86, on), hub.z]
      const yaw = face(x, z, 0, z)
      const gun: Vec3 = [nut + side * mix(0.62, 0.15, on), hub.y + mix(-0.02, lift, on), z + mix(0.05, 0, on)]
      const handle = local(x, z, yaw, [gun[0] + side * 0.08, gun[1] - 0.1, gun[2]])
      const rear = local(x, z, yaw, [gun[0] - side * 0.02, gun[1] + 0.05, gun[2]])
      // Arm up: this wheel is done.
      const done = between(f, 0.77 + late, 0.82 + late) * (1 - between(t, s.to + 0.2, s.to + 0.8))
      const kneel: Stance = {
        hips: [0, 0.45, -0.08], bend: mix(0.25, 0.5, on), nod: 0.25,
        feet: [[0.16, 0, 0.24], [-0.17, 0.05, -0.38]],
        hands: [done > 0 ? [mix(rear[0], 0.3, done), mix(rear[1], 1.5, done), mix(rear[2], 0.12, done)] : [rear[0] + 0.05, rear[1], rear[2]], [handle[0] - 0.02, handle[1], handle[2]]],
      }
      const wait: Stance = { ...STANCES.stand, hands: [[0.12, 1.02, 0.3], [-0.12, 0.98, 0.32]] }
      const i = used.gun++
      const rest = blend(wait, kneel, ready)
      const reel: Vec3 = [side * 1.25, 3.0, hub.z]
      // The gun is where the hands are, or hangs from its hose while nobody has it.
      const held: Vec3 = [
        mix(reel[0], mix(x - side * 0.36, gun[0], ready), grip), mix(2.2, mix(1.04, gun[1], ready), grip), mix(hub.z, gun[2], grip),
      ]
      this.m.makeRotationY(yaw).setPosition(...held).premultiply(this.frame)
      this.guns.setMatrixAt(i, this.m)
      const tail: Vec3 = [held[0] + side * 0.2 * grip, held[1], held[2]]
      const way = new THREE.Vector3(tail[0] - reel[0], tail[1] - reel[1], tail[2] - reel[2])
      const far = way.length()
      this.m.compose(new THREE.Vector3(...reel), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()), new THREE.Vector3(1, far, 1))
      this.hoses.setMatrixAt(i, this.m.premultiply(this.frame))
      return { x, z, yaw, stance: rest }
    }

    if (job === 'off' || job === 'on') {
      const end = Math.sign(size.hubs[wheel].z) * (job === 'on' ? 1 : -1)
      const w = this.loose(role, s, t, f)
      const late = LATE[wheel]
      // The old wheel is still on the car until it has slid clear, and the new one is afterwards.
      const holding = job === 'on' ? f < 0.42 + late : f >= 0.26 + late
      const slid = carDuring(s, t).wheels[wheel]
      const hand: Vec3 = holding ? w : [size.hubs[wheel].x + side * slid * PULLED, w[1], size.hubs[wheel].z]
      if (holding && there) this.wheels.add(this.frame, w, side > 0 ? 0 : Math.PI, wheel, job === 'on' ? s.stop.to.tyre : s.stop.from.tyre, 0, s.car)
      // Off the ground before the car arrives, then a step back once the wheel is on.
      const free = job === 'on' ? between(f, 0.56 + late, 0.7 + late) : 0
      const x = mix(Math.abs(w[0]) + 0.1, 2.35, free) * side
      const z = w[2] + end * mix(0.56, 0.85, free)
      const yaw = face(x, z, hand[0], hand[2])
      const near = size.tyreRadius * 0.86
      const grab = [local(x, z, yaw, [hand[0] + side * 0.1, hand[1] + 0.2, hand[2] + end * near * 0.8]), local(x, z, yaw, [hand[0] + side * 0.05, hand[1] - 0.12, hand[2] + end * near])]
      grab.sort((a, b) => b[0] - a[0])
      const crouch: Stance = {
        hips: [0, 0.62, -0.2], bend: 0.85, nod: 0.4, feet: [[0.2, 0, 0.12], [-0.2, 0, -0.16]], hands: [grab[0], grab[1]],
      }
      const wait: Stance = job === 'on'
        ? { hips: [0, 0.86, -0.12], bend: 0.5, nod: 0.2, feet: [[0.16, 0, 0.05], [-0.16, 0, -0.08]], hands: [grab[0], grab[1]] }
        : { ...STANCES.stand, hands: [[0.2, 0.92, 0.22], [-0.2, 0.92, 0.22]] }
      const tidy: Stance = job === 'on' ? { ...STANCES.stand, hands: [[0.24, 0.9, 0.2], [-0.24, 0.9, 0.2]] } : { ...wait, hips: [0, 0.86, -0.12], bend: 0.5, hands: [grab[0], grab[1]] }
      const after = between(f, 0.6, 0.8)
      return { x, z, yaw, stance: blend(blend(wait, crouch, ready), tidy, s.work && t > s.work.from ? after : 0) }
    }

    if (job === 'frontJack' || job === 'rearJack') {
      const j = this.jackAt(job === 'frontJack', s, t)
      const yaw = j.yaw + Math.PI
      const grip = [local(j.man[0], j.man[1], yaw, j.left), local(j.man[0], j.man[1], yaw, j.right)].sort((a, b) => b[0] - a[0])
      const down = j.down
      return {
        x: j.man[0], z: j.man[1], yaw,
        stance: s.work ? {
          hips: [0, 0.88 - down * 0.12, -0.06 - down * 0.08], bend: 0.3 + down * 0.35, nod: 0.25, feet: [[0.17, 0, 0.14], [-0.17, 0, -0.18]], hands: [grip[0], grip[1]],
        } : STANCES.stand,
      }
    }

    if (job === 'steady') {
      // In to hold the car level once it has stopped, and clear before it goes.
      const hold = s.work ? between(t, s.from, s.from + 0.3) * (1 - between(f, 0.72, 0.84)) : 0
      const x = side * mix(1.95, 1.22, hold)
      const z = -0.05
      const yaw = face(x, z, 0, z)
      const touch = [local(x, z, yaw, [side * 0.62, 0.72, z + 0.2]), local(x, z, yaw, [side * 0.62, 0.72, z - 0.2])].sort((a, b) => b[0] - a[0])
      const brace: Stance = { hips: [0, 0.8, -0.2], bend: 0.62, nod: 0.2, feet: [[0.2, 0, 0.1], [-0.2, 0, -0.32]], hands: [touch[0], touch[1]] }
      return { x, z, yaw, stance: blend({ ...STANCES.stand, hands: [[0.22, 0.95, 0.25], [-0.22, 0.95, 0.25]] }, brace, hold) }
    }

    if (job === 'wing') {
      const busy = between(t, s.from - 0.1, s.from + 0.35) * (1 - between(f, 0.5, 0.66))
      const nose = size.wheelbase / 2 + 0.95
      const [x, z] = [side * mix(1.75, 1.42, busy), nose + mix(0.75, 0.55, busy)]
      const yaw = face(x, z, side * 0.6, nose - 0.2)
      const tool = [local(x, z, yaw, [side * 0.86, 0.34, nose + 0.1]), local(x, z, yaw, [side * 0.8, 0.3, nose - 0.05])].sort((a, b) => b[0] - a[0])
      const low: Stance = { hips: [0, 0.48, -0.2], bend: 0.8, nod: 0.35, feet: [[0.17, 0, 0.14], [-0.17, 0.04, -0.32]], hands: [tool[0], tool[1]] }
      const watch: Stance = { ...STANCES.stand, bend: 0.12, hands: [[0.12, 1.0, 0.26], [-0.12, 1.0, 0.26]] }
      return { x, z, yaw, stance: blend(watch, low, Math.max(busy, 0)) }
    }

    if (job === 'release') {
      const [x, z] = [home * 2.75, 3.5]
      return { x, z, yaw: face(x, z, 0, -0.4), stance: { ...STANCES.stand, bend: 0.1, turn: 0.1, hands: [[0.12, 1.12, 0.26], [-0.1, 1.08, 0.28]] } }
    }
    const [x, z] = [home * 3, -3.6]
    return { x, z, yaw: face(x, z, 0, 0), stance: { ...STANCES.stand, hands: [[0.13, 0.86, 0.24], [-0.13, 0.98, 0.2]] } }
  }

  /** Where a jack is, how far its lever is down, and where that puts the person working it. */
  private jackAt(front: boolean, s: Service, t: number) {
    const { size, home } = this
    const f = progress(s, t)
    const end = front ? 1 : -1
    const down = s.work ? between(f, 0.02, 0.11) - between(f, 0.78, 0.86) : 0
    // The front jack waits on its mark for the nose to arrive and swings aside to let the car go.
    // The rear one follows the car in.
    const aside = front ? (s.work ? between(f, 0.86, 0.98) : 0) : 1 - between(t, s.from - 0.45, s.from + 0.05)
    const pad = size.wheelbase / 2 + (front ? 0.98 : 0.8)
    const x = home * aside * (front ? 1.95 : 1.75)
    const z = end * (pad + aside * (front ? 0.35 : 1.1))
    const turn = (front ? 0 : Math.PI) + aside * 0.5 * home * end
    const [sx, sz] = [Math.sin(turn), Math.cos(turn)]
    const high = mix(1.12, 0.62, down)
    const reach = Math.sqrt(1.15 ** 2 - (high - 0.2) ** 2)
    const point = (across: number, along: number): Vec3 => [x + sx * along + sz * across, high, z + sz * along - sx * across]
    return {
      x, z, yaw: turn, down, high, pitch: Math.asin((high - 0.2) / 1.15), left: point(0.2, reach), right: point(-0.2, reach),
      man: [x + sx * (reach + 0.42), z + sz * (reach + 0.42)] as [number, number],
    }
  }

  private jackUp(s: Service, t: number, used: { jack: number }) {
    for (const front of [true, false]) {
      const j = this.jackAt(front, s, t)
      const i = used.jack++
      const low = 0.2 + j.down * LIFT
      this.m.makeRotationY(j.yaw).setPosition(j.x, low, j.z).premultiply(this.frame)
      this.jacks.setMatrixAt(i, this.m)
      this.m.makeRotationY(j.yaw).multiply(this.n.makeRotationX(-j.pitch)).setPosition(j.x, low, j.z).premultiply(this.frame)
      this.levers.setMatrixAt(i, this.m)
    }
  }
}

/** Wheels that are off a car. They share the cars' own wheel and its shader. */
export interface LooseWheels {
  add(frame: THREE.Matrix4, at: Vec3, yaw: number, wheel: number, tyre: string, roll: number, car: number): void
}
