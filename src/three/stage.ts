import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { batteriesOf } from '../engine/battery'
import type { Circuit } from '../engine/circuit'
import { circuitSlug } from '../engine/circuit'
import { Course } from '../engine/course'
import type { Replay } from '../engine/replay'
import { filmOf, type StartFilm, startKind } from '../start'
import { Cameras, type Shot, type View } from './cameras'
import { StartCameras } from './start-cameras'
import type { Readout } from './car-cockpit'
import { type CarState, CarFleet, podOf } from './cars'
import { Light } from './light'
import { clearForPits, pitArea, pitLine, PitLane } from './pits'
import { SpeedBlur } from './speed-blur'
import { labelTexture } from './textures'
import { themeOf } from './theme'
import { Rain } from './weather'
import { World } from './world'

/** Tallest a driver label gets on screen, in pixels. */
const LABEL = 24
/** Flashes a second of the light at the back of a car that charges its battery. */
const FLASHES = 5

/**
 * 'high' has shadows, and at night a glow round the lights. A device that was too slow for it
 * stays on 'low' until the page is opened again, so it does not stutter at every race.
 */
let quality: 'high' | 'low' = 'high'
/** Whether the scenery smears past on the onboard picture, until that proves too much for the device. */
let blurred = true
/** Pixels drawn per screen pixel, also remembered from race to race. */
let sharpness = Math.min(window.devicePixelRatio || 1, 2)
/** Pixels of the small screen that shows the start again. */
export const SMALL = [480, 270]
/** Frames looked at before the picture is made lighter or sharper. */
const JUDGED = 75
/** The same while the start is shown again, which has to go sooner if it is too much. */
const BRIEF = 40

/** The camera before the race starts: among the motorhomes, or around the grid. */
export interface Waiting {
  at: 'paddock' | 'grid'
  /** Seconds since it got there. 0 for a still picture. */
  seconds: number
  /** The part of the picture's width that a panel covers on the left. */
  cover: number
  /** How many of the five red lights are on. */
  lit: number
}

/** Draws one race in 3D on a canvas. Knows nothing about React. */
export class Stage {
  view: View = 'chase'
  car = 0
  readonly orbit = { yaw: 0, tilt: 0 }
  /** Null once the race runs, when the camera follows the car. */
  waiting: Waiting | null = null
  /** Shows the start as on television, until it is over or someone picks a view of their own. */
  live = false
  /** True when the small screen made the big picture stutter. */
  strained = false
  /** For the sound: metres from the camera to each car (-1 if it is not there), and how far to the right it is, -1 to 1. */
  readonly ears: Float32Array
  private toCar = new THREE.Vector3()
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private course: Course
  private world: World
  private light: Light
  private pits: PitLane
  private batteries: ReturnType<typeof batteriesOf>
  /** Only used at night. By day the picture goes straight to the screen, which is quicker. */
  private composer: EffectComposer | null = null
  private fleet: CarFleet
  private cameras: Cameras
  private rain = new Rain()
  private labels: { sprite: THREE.Sprite; plain: THREE.Texture; marked: THREE.Texture }[]
  private spots: { car: number; x: number; y: number; far: number }[] = []
  private width = 1
  private height = 1
  private ratio = sharpness
  private frames: number[] = []
  private lastFrame = 0
  /** The last thing that was given up, and how long a frame took before that. */
  private tried: { took: number; ratio: number; quality: typeof quality; blurred: boolean } | null = null
  /** Set when giving things up did not help, as on a phone that saves power by drawing 30 times a second. */
  private capped = false
  private rested = 0
  private asked = 0
  private gone = false
  /** Milliseconds spent making the world. */
  private built: number
  /** Milliseconds the last frame took to work out, before drawing. */
  private script = 0
  private paddock: Shot
  private start: StartCameras | null = null
  private film: StartFilm | null
  /** What the small screen needs of its own: at night a way to tone map, and how far its cars' wheels have turned. */
  private smallNight: EffectComposer | null = null
  private smallWheels: CarFleet['rolled'] = []
  /** Null for people who asked for less motion. */
  private blur = matchMedia('(prefers-reduced-motion: reduce)').matches ? null : new SpeedBlur()
  /** The lap of the followed car and its gap to the next, for the screen in its steering wheel. */
  private ahead = { car: -1, at: 0, t: 0, leads: false, gap: null as number | null, lap: 1 }
  private small = { on: false, calls: 0, triangles: 0, script: 0 }
  /** How long a frame usually takes. */
  private usual = 17

  constructor(canvas: HTMLCanvasElement, private replay: Replay, circuit: Circuit | null) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    const from = performance.now()
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.info.autoReset = false
    this.ears = new Float32Array(replay.cars.length * 2)
    this.course = new Course(replay, circuit)
    const theme = themeOf(circuitSlug(replay.meta.circuit))
    // The pits bring their own building, so the one on the map makes way for it.
    const surroundings = clearForPits(this.course, replay, circuit)
    this.world = new World(this.course, surroundings, theme, pitArea(this.course, replay, circuit), pitLine(this.course, replay, circuit))
    this.built = Math.round(performance.now() - from)
    this.fleet = new CarFleet(replay.meta)
    this.fleet.object.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshStandardMaterial) || o.material.transparent) return
      o.castShadow = o.receiveShadow = true
    })
    this.pits = new PitLane(this.course, replay, circuit)
    this.batteries = batteriesOf(replay)
    this.light = new Light(this.renderer, this.scene, theme, replay.meta.rain.length > 0)
    // Adding or removing a light's shadows later would mean making every material again.
    this.light.shadows = quality === 'high'
    this.renderer.toneMappingExposure = this.light.exposure
    this.scene.add(this.world.object, this.fleet.object, this.fleet.cockpit.object, this.rain.object, this.light.object, this.pits.object)
    this.paddock = this.motorhomes()
    this.world.obstruct(this.pits.solids)
    this.pits.lookOut((from, to) => this.world.walled(from, to))
    if (this.pits.guests) this.world.welcome(this.pits.guests)
    // After the pits, since cameras have to look past those too.
    this.cameras = new Cameras(this.course, this.world, podOf(Number(replay.meta.date.slice(0, 4))))
    this.film = filmOf(replay)
    if (startKind(replay.meta) !== 'pit-lane') this.start = new StartCameras(this.course, this.world, replay)
    if (theme.sky === 'night') this.composer = this.glow()
    this.labels = replay.meta.drivers.map((d) => {
      const [plain, marked] = [labelTexture(d.code, d.color), labelTexture(d.code, d.color, '#ffd400')]
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: plain, sizeAttenuation: false, fog: false, depthWrite: false, toneMapped: false }))
      // At night the whole picture is tone mapped at the end, which would turn white labels grey.
      if (this.composer) sprite.material.color.setScalar(1.15)
      sprite.center.set(0.5, 0)
      this.scene.add(sprite)
      return { sprite, plain, marked }
    })
  }

  /**
   * Gets every shader, shape and picture onto the graphics chip before the race is shown.
   * Otherwise each one goes there the first time it comes into view, and the picture sticks.
   * Calls `compiled` when only the last part is left.
   */
  async prepare(compiled?: () => void) {
    const { renderer, scene } = this
    const { camera } = this.cameras
    this.render(0, false)
    const put: (() => void)[] = []
    scene.traverse((o) => {
      const { visible, frustumCulled } = o
      put.push(() => Object.assign(o, { visible, frustumCulled }))
      o.visible = true
      o.frustumCulled = false
      if (o instanceof THREE.InstancedMesh && o.count === 0) {
        o.count = 1
        put.push(() => (o.count = 0))
      }
    })
    const back = () => put.splice(0).forEach((f) => f())
    try {
      await renderer.compileAsync(scene, camera)
      if (this.gone) return
      compiled?.()
      await new Promise((next) => setTimeout(next, 32))
      if (this.gone) return
      // Drawn very small: it is only about getting everything there.
      renderer.setPixelRatio(1)
      renderer.setSize(8, 8, false)
      renderer.render(scene, camera)
    } finally {
      back()
    }
    this.resize(this.width, this.height)
    if (quality === 'low' || !this.film) return
    // The small screen has a few things of its own at night. The next `render` paints over it.
    const to = document.createElement('canvas').getContext('2d')
    if (!to) return
    Object.assign(to.canvas, { width: SMALL[0], height: SMALL[1] })
    for (const shot of [0, 1]) this.again(0, shot, to)
    this.finish()
  }

  /** Where the paddock is filmed from. Where there is none, the camera looks along the garages instead. */
  private motorhomes(): Shot {
    const shot = this.pits.paddockShot
    if (shot) return shot
    const layout = this.pits['layout']
    if (!layout) {
      const [p, q] = [this.course.at(0.004, 14), this.course.at(-0.012)]
      return { eye: new THREE.Vector3(p.x, p.y + 6, p.z), target: new THREE.Vector3(q.x, q.y + 1, q.z) }
    }
    const { from, to } = layout
    const spot = (u: number, out: number, up: number) => {
      const p = layout.at(u, out)
      return new THREE.Vector3(p.x, Math.max(p.y, this.course.survey(p.x, p.z).y) + up, p.z)
    }
    // Over the pit wall, along the open garages.
    const [u, end] = [from + (to - from) * 0.3, to - 6]
    const eye = spot(u, layout.wall - 2.5, 3.4)
    const drift = spot(u + 9, layout.wall, 0).sub(spot(u - 9, layout.wall, 0)).multiplyScalar(0.5).setY(0)
    return { eye, target: spot(end, layout.front - 3, 1.5), drift }
  }

  private glow() {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })
    const composer = new EffectComposer(this.renderer, target)
    composer.addPass(new RenderPass(this.scene, this.cameras.camera))
    this.smallNight = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(16, 9, { type: THREE.HalfFloatType, samples: 4 }))
    this.smallNight.setPixelRatio(1)
    this.smallNight.addPass(new RenderPass(this.scene, this.cameras.second))
    this.smallNight.addPass(new OutputPass())
    // Only what is brighter than a lit white wall glows: lamps, lit windows, brake lights.
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.5, 1.7)
    // No spot counts as brighter than a lamp. A glint on paint can be a thousand times that for one picture, and its glow would hide the car.
    const bright = bloom.materialHighPassFilter
    bright.fragmentShader = bright.fragmentShader.replace('65504.0', '6.0')
    composer.addPass(bloom)
    composer.addPass(new OutputPass())
    return composer
  }

  resize(width: number, height: number) {
    this.width = Math.max(width, 1)
    this.height = Math.max(height, 1)
    this.renderer.setPixelRatio(this.ratio)
    this.renderer.setSize(this.width, this.height, false)
    this.composer?.setPixelRatio(this.ratio)
    this.composer?.setSize(this.width, this.height)
    this.cameras.camera.aspect = this.width / this.height
  }

  /** Where every car is and what it does. */
  private cars(t: number): CarState[] {
    const { replay, course } = this
    const states: CarState[] = course.poses(t).map((p, car) => {
      const { speed, brake, gear } = replay.telemetry(car, t)
      return { ...p, visible: !course.isGone(car, t), brake, speed, gear, tyre: replay.currentTyre(car, t).tyre }
    })
    this.pits.adjust(states, t)
    this.signal(states, t)
    return states
  }

  /** The light at the back of a 2026 car flashes fast while it charges its battery, and is dim otherwise. */
  private signal(states: CarState[], t: number) {
    const { batteries } = this
    if (!batteries) return
    // Each battery takes a few milliseconds to work out, so they come one by one.
    if (++this.asked % 10 === 0) {
      const next = states.findIndex((_, car) => !batteries.ready(car))
      if (next >= 0) batteries.at(next, t)
    }
    const lit = !this.blur || (performance.now() / 1000) * FLASHES % 1 < 0.5
    states.forEach((s, car) => {
      s.lamp = lit && batteries.ready(car) && batteries.at(car, t).mode === 'recharge' ? 1 : 0.12
    })
  }

  /** What the screen in the followed car's steering wheel shows. */
  private readout(t: number): Readout {
    const { replay, car } = this
    const { speed, gear, brake, throttle } = replay.telemetry(car, t)
    const now = performance.now()
    // The order takes some working out, and nobody can read a gap that changes with every frame. A jump in the race shows at once.
    if (this.ahead.car !== car || Math.abs(now - this.ahead.at) > 500 || Math.abs(t - this.ahead.t) > 5) {
      const { position, interval, progress } = replay.standings(t).find((s) => s.car === car)!
      this.ahead = { car, at: now, t, leads: position === 1, gap: interval, lap: Math.min(replay.meta.totalLaps, Math.max(1, Math.floor(progress) + 1)) }
    }
    const { lap, leads, gap } = this.ahead
    return { speed, gear, brake, throttle, lap, laps: replay.meta.totalLaps, leads, gap, tyreAge: replay.currentTyre(car, t).age, charge: this.batteries?.at(car, t) }
  }

  /** Aims the camera and returns what it looks at, which is where the shadows have to be. */
  private aim(t: number, states: CarState[]): { x: number; y: number; z: number } {
    const { course, cameras, waiting } = this
    this.world.signals.count = (waiting?.lit ?? 0) * 2
    if (waiting?.at === 'paddock') {
      cameras.hold(this.paddock, waiting.seconds, waiting.cover)
      const { eye, target } = this.paddock
      const near = target.clone().sub(eye)
      return near.setLength(Math.min(near.length(), 12)).add(eye)
    }
    const { start } = this
    if (start && (waiting || this.live)) {
      const lens = waiting ? start.wait(cameras.camera, waiting.seconds, states) : start.live(cameras.camera, t, states)
      if (lens !== null) {
        // Nothing stands close to these cameras, and leaving that out keeps paint and road apart from afar.
        cameras.lens(lens, waiting ? 2 : 6)
        return start.middle
      }
    }
    this.live = false
    const until = Math.min(t, course.lastSeen(this.car))
    // The pits may have moved the car, so follow it where it is drawn.
    const followed = states[this.car]
    cameras.place(this.view, followed, course.progress(this.car, until), this.orbit, this.view === 'tv' ? this.pitCamera(t, followed) : null, this.view === 'heli' ? this.pits.aside(this.car, t, followed) : null)
    return followed
  }

  /** Where the car is filmed from in the pits and on the way in and out, or null when the usual cameras see it. */
  private pitCamera(t: number, at: { x: number; z: number; dx: number; dz: number }) {
    const { pits, cameras, car } = this
    const wall = pits.viewpoint(car, t, at)
    const piece = wall ? null : pits.approach(car, t, at)
    return wall ?? (piece && cameras.lane(piece))
  }

  render(t: number, playing: boolean) {
    const { replay, cameras, waiting } = this
    // The motorhomes say little about how the race will run, so nothing is given up for them but sharpness.
    this.tune(playing || !!waiting?.seconds, waiting?.at === 'paddock')
    const from = performance.now()
    const { camera } = cameras
    const states = this.cars(t)
    this.fleet.update(states)
    const followed = this.aim(t, states)
    const aboard = this.view === 'onboard' && !waiting && !this.live
    this.fleet.board(aboard ? this.car : -1, aboard ? this.readout(t) : undefined)
    this.listen(states)
    const wet = replay.wetness(t)
    this.world.setWet(wet)
    if (this.light.setTime(t, !playing || !!waiting)) this.world.setDark(this.light.dark)
    this.light.setWet(wet)
    this.light.follow(camera.position, ...this.shaded(followed))
    this.pits.update(t, camera.position)
    // Rain does not wait for the lights.
    this.rain.update(t + (waiting?.seconds ?? 0), replay.isRaining(t) ? Math.max(wet, 0.15) : 0, camera.position)
    this.label(states)
    if (waiting || this.live) for (const { sprite } of this.labels) sprite.visible = false
    this.script = performance.now() - from
    this.renderer.info.reset()
    if (this.composer && quality === 'high') this.composer.render()
    else this.renderer.render(this.scene, camera)
    if (this.blur && blurred && quality === 'high' && aboard) this.blur.render(this.renderer, camera, this.fleet, this.car, states[this.car].speed)
  }

  /** Whether there is room for a second picture. */
  get spare() {
    return quality === 'high' && !this.strained
  }

  /**
   * Draws the start again onto a small screen, `shot` 0 from over the grid and 1 at turn one.
   * It borrows a corner of the big canvas, so `render` has to follow at once and paint over it.
   */
  again(t: number, shot: number, to: CanvasRenderingContext2D) {
    const from = performance.now()
    const { renderer, cameras, scene, replay, smallNight, small } = this
    const full = renderer.domElement
    const fit = Math.min(1, full.width / to.canvas.width, full.height / to.canvas.height)
    const [w, h] = [Math.floor(to.canvas.width * fit), Math.floor(to.canvas.height * fit)]
    const rolled = this.fleet['rolled']
    const kept = rolled.splice(0)
    rolled.push(...this.smallWheels)
    const states = this.cars(t)
    this.fleet.update(states)
    this.fleet.board(-1)
    this.smallWheels = rolled.splice(0)
    rolled.push(...kept)

    const order = replay.standings(t).map((s) => states[s.car]).filter((s) => s.visible)
    cameras.again(shot, this.film?.bend ?? 0.05, order.slice(0, shot ? 3 : 8))
    const eye = cameras.second.position
    // Only the sky moves along. The shadows stay where the big picture needs them.
    this.light.follow(eye, eye, this.light['key'].shadow.camera.right)
    this.pits.update(t, eye)
    const wet = replay.wetness(t)
    this.rain.update(t, replay.isRaining(t) ? Math.max(wet, 0.15) : 0, eye)
    for (const { sprite } of this.labels) sprite.visible = false

    const { autoUpdate } = renderer.shadowMap
    renderer.shadowMap.autoUpdate = false
    renderer.info.reset()
    renderer.setViewport(0, 0, w / this.ratio, h / this.ratio)
    renderer.setScissor(0, 0, w / this.ratio, h / this.ratio)
    renderer.setScissorTest(true)
    small.script = performance.now() - from
    if (smallNight) {
      if (smallNight.renderTarget1.width !== w || smallNight.renderTarget1.height !== h) smallNight.setSize(w, h)
      smallNight.render()
    } else renderer.render(scene, cameras.second)
    renderer.setScissorTest(false)
    renderer.setViewport(0, 0, this.width, this.height)
    renderer.shadowMap.autoUpdate = autoUpdate
    to.drawImage(full, 0, full.height - h, w, h, 0, 0, to.canvas.width, to.canvas.height)
    const { calls, triangles } = renderer.info.render
    if (!small.on) this.frames.length = 0
    Object.assign(small, { on: true, calls, triangles })
  }

  /** The small screen has gone. */
  finish() {
    if (!this.small.on) return
    this.small.on = false
    this.frames.length = 0
  }

  private listen(states: CarState[]) {
    const { position, matrixWorld: { elements: e } } = this.cameras.camera
    states.forEach((s, i) => {
      const v = this.toCar.set(s.x, s.y, s.z).sub(position)
      // The long lens is far away, but on television the microphones stand by the road.
      const far = this.live ? v.length() * 0.2 : v.length()
      this.ears[i * 2] = s.visible ? far : -1
      this.ears[i * 2 + 1] = (v.x * e[0] + v.y * e[1] + v.z * e[2]) / (far || 1)
    })
  }

  /** Where shadows are drawn: round the car and what the camera sees beyond it. */
  private shaded(car: { x: number; y: number; z: number }): [THREE.Vector3, number] {
    const { camera } = this.cameras
    const wide = this.waiting?.at === 'grid' || this.live
    const reach = wide ? 105 : this.view === 'heli' ? 80 : 55
    const ahead = wide ? 0 : this.view === 'heli' ? 10 : 40
    const v = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize().multiplyScalar(ahead)
    return [v.add(new THREE.Vector3(car.x, car.y, car.z)), reach]
  }

  /**
   * Keeps the picture smooth. When frames are slow it first drops any extra sharpness, then the
   * shadows and glow, then more resolution. When there is room it slowly sharpens again.
   * It goes by the middle frame of many, so one hiccup changes nothing.
   */
  private tune(playing: boolean, gently: boolean) {
    const now = performance.now()
    const took = now - this.lastFrame
    this.lastFrame = now
    // A longer gap means the tab was hidden or the replay paused.
    if (!playing || took > 400) return
    this.frames.push(took)
    if (this.frames.length < (this.small.on ? BRIEF : JUDGED)) return
    const middle = this.frames.sort((a, b) => a - b)[this.frames.length >> 1]
    this.frames.length = 0
    if (this.small.on) {
      // The small screen goes before the big picture gives anything up for it.
      this.strained = middle > Math.max(22, this.usual * 1.3)
      return
    }
    this.usual = middle
    if (this.capped) return
    const most = Math.min(window.devicePixelRatio || 1, 2)
    const { tried } = this
    this.tried = null
    if (tried && middle > tried.took * 0.93) {
      // It made no difference, so the drawing was not what took the time. Put it back.
      this.capped = true
      blurred = tried.blurred
      this.set(tried.ratio, tried.quality)
    } else if (middle > 24) {
      this.rested = 0
      this.tried = { took: middle, ratio: this.ratio, quality, blurred }
      if (this.blur && blurred && this.view === 'onboard') blurred = false
      else if (this.ratio > 1) this.set(Math.max(1, this.ratio * 0.72), quality)
      else if (gently) this.tried = null
      else if (quality === 'high') this.set(this.ratio, 'low')
      else if (this.ratio > 0.6) this.set(Math.max(0.6, this.ratio * 0.8), quality)
      else this.tried = null
    } else if (middle < 18 && this.ratio < most && ++this.rested > 10) {
      this.rested = 0
      this.set(Math.min(most, this.ratio * 1.15), quality)
    }
  }

  private set(ratio: number, level: typeof quality) {
    if (level !== quality) {
      quality = level
      this.light.resting = quality === 'low'
      this.renderer.shadowMap.autoUpdate = quality === 'high'
    }
    if (ratio === this.ratio) return
    this.ratio = sharpness = ratio
    this.resize(this.width, this.height)
  }

  /** Names the cars nearest the camera, leaving out any label that would cover another. */
  private label(states: CarState[]) {
    const { camera } = this.cameras
    const v = new THREE.Vector3()
    this.spots = []
    states.forEach((s, car) => {
      this.labels[car].sprite.visible = false
      if (!s.visible) return
      const far = camera.position.distanceTo(v.set(s.x, s.y + 0.6, s.z))
      v.project(camera)
      if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) return
      this.spots.push({ car, x: ((v.x + 1) / 2) * this.width, y: ((1 - v.y) / 2) * this.height, far })
    })
    const own = this.view === 'chase' || this.view === 'onboard'
    const size = (2 * LABEL) / (this.height * camera.projectionMatrix.elements[5])
    const taken: { x: number; y: number }[] = []
    const order = [...this.spots].sort((a, b) => Number(b.car === this.car) - Number(a.car === this.car) || a.far - b.far)
    for (const s of order) {
      if (own && (s.car === this.car || s.far > 260 || s.far < 6)) continue
      if (taken.length > 9) break
      if (taken.some((o) => Math.abs(o.x - s.x) < LABEL * 2.6 && Math.abs(o.y - s.y) < LABEL * 1.15)) continue
      taken.push(s)
      const { sprite, plain, marked } = this.labels[s.car]
      const p = states[s.car]
      sprite.position.set(p.x, p.y + 1.5 + s.far * 0.006, p.z)
      sprite.scale.set(size * 2.4, size, 1)
      sprite.material.map = s.car === this.car ? marked : plain
      sprite.visible = true
    }
  }

  /** The car drawn at a point on the canvas, if any. */
  pick(x: number, y: number): number | null {
    const near = this.spots
      .filter((s) => !(this.view === 'onboard' && s.car === this.car))
      .map((s) => ({ car: s.car, d: Math.min(Math.hypot(s.x - x, s.y - y), Math.hypot(s.x - x, s.y - LABEL - y)) }))
      .sort((a, b) => a.d - b.d)[0]
    return near && near.d < 36 ? near.car : null
  }

  get info() {
    const { render, memory } = this.renderer.info
    return { calls: render.calls, triangles: render.triangles, programs: this.renderer.info.programs?.length ?? 0, geometries: memory.geometries, textures: memory.textures, ratio: this.ratio, quality, built: this.built, script: this.script, small: this.small, cars: this.spots }
  }

  dispose() {
    this.gone = true
    this.fleet.dispose()
    this.rain.dispose()
    this.pits.dispose()
    this.light.dispose()
    this.blur?.dispose()
    this.composer?.passes.forEach((p) => p.dispose())
    this.composer?.dispose()
    this.smallNight?.passes.forEach((p) => p.dispose())
    this.smallNight?.dispose()
    for (const l of this.labels) {
      l.plain.dispose()
      l.marked.dispose()
    }
    this.scene.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose()
      if (!(o instanceof THREE.Mesh || o instanceof THREE.Sprite || o instanceof THREE.Points)) return
      o.geometry.dispose()
      const m = o.material as THREE.MeshLambertMaterial
      m.map?.dispose()
      m.emissiveMap?.dispose()
      m.dispose()
    })
    this.renderer.dispose()
  }
}
