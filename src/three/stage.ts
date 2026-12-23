import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import type { Circuit } from '../engine/circuit'
import { circuitSlug } from '../engine/circuit'
import { Course } from '../engine/course'
import type { Replay } from '../engine/replay'
import { Cameras, type View } from './cameras'
import { type CarState, CarFleet } from './cars'
import { Light } from './light'
import { labelTexture } from './textures'
import { themeOf } from './theme'
import { Rain } from './weather'
import { World } from './world'

/** Tallest a driver label gets on screen, in pixels. */
const LABEL = 24

/** The pit lane and its crews: moves the cars being served, then draws the crews round them. */
interface Pits {
  readonly object: THREE.Group
  adjust(states: CarState[], t: number): void
  update(t: number, camera: THREE.Vector3): void
  dispose(): void
}
type PitsModule = { PitLane: new (course: Course, replay: Replay, circuit: Circuit | null) => Pits }
// Found by name, so the 3D view works with or without that file.
const pitsModule = Object.values(import.meta.glob<PitsModule>('./pits.ts', { eager: true }))[0]

/**
 * 'high' has shadows, and at night a glow round the lights. A device that was too slow for it
 * stays on 'low' until the page is opened again, so it does not stutter at every race.
 */
let quality: 'high' | 'low' = 'high'

/** Draws one race in 3D on a canvas. Knows nothing about React. */
export class Stage {
  view: View = 'chase'
  car = 0
  readonly orbit = { yaw: 0, tilt: 0 }
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private course: Course
  private world: World
  private light: Light
  private pits: Pits | null
  /** Only used at night. By day the picture goes straight to the screen, which is quicker. */
  private composer: EffectComposer | null = null
  private fleet: CarFleet
  private cameras: Cameras
  private rain = new Rain()
  private labels: { sprite: THREE.Sprite; plain: THREE.Texture; marked: THREE.Texture }[]
  private spots: { car: number; x: number; y: number; far: number }[] = []
  private width = 1
  private height = 1
  private ratio = Math.min(window.devicePixelRatio || 1, 2)
  private slow = 0
  private quick = 0
  private lastFrame = 0
  /** Milliseconds spent making the world. */
  private built: number
  /** Milliseconds the last frame took to work out, before drawing. */
  private script = 0

  constructor(canvas: HTMLCanvasElement, private replay: Replay, circuit: Circuit | null) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    const from = performance.now()
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.info.autoReset = false
    this.course = new Course(replay, circuit)
    const theme = themeOf(circuitSlug(replay.meta.circuit))
    this.world = new World(this.course, circuit, theme)
    this.cameras = new Cameras(this.course, this.world)
    this.built = Math.round(performance.now() - from)
    this.fleet = new CarFleet(replay.meta)
    this.fleet.object.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshStandardMaterial) || o.material.transparent) return
      o.castShadow = o.receiveShadow = true
    })
    this.pits = pitsModule ? new pitsModule.PitLane(this.course, replay, circuit) : null
    this.light = new Light(this.renderer, this.scene, theme)
    this.light.shadows = quality === 'high'
    this.renderer.toneMappingExposure = this.light.exposure
    this.scene.add(this.world.object, this.fleet.object, this.rain.object, this.light.object)
    if (this.pits) this.scene.add(this.pits.object)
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

  private glow() {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })
    const composer = new EffectComposer(this.renderer, target)
    composer.addPass(new RenderPass(this.scene, this.cameras.camera))
    // Only what is brighter than a lit white wall glows: lamps, lit windows, brake lights.
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.5, 1.7))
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

  render(t: number, playing: boolean) {
    this.tune(playing)
    const from = performance.now()
    const { replay, course, cameras } = this
    const poses = course.poses(t)
    const { camera } = cameras
    const states: CarState[] = poses.map((p, car) => {
      const { speed, brake } = replay.telemetry(car, t)
      return { ...p, visible: !course.isGone(car, t), brake, speed, tyre: replay.currentTyre(car, t).tyre }
    })
    this.pits?.adjust(states, t)
    this.fleet.update(states)

    const until = Math.min(t, course.lastSeen(this.car))
    cameras.place(this.view, poses[this.car], course.progress(this.car, until), this.orbit)
    const wet = replay.wetness(t)
    this.world.setWet(wet)
    this.light.setWet(wet)
    this.light.follow(camera.position, ...this.shaded(poses[this.car]))
    this.pits?.update(t, camera.position)
    this.rain.update(t, replay.isRaining(t) ? Math.max(wet, 0.15) : 0, camera.position)
    this.label(states)
    this.script = performance.now() - from
    this.renderer.info.reset()
    if (this.composer && quality === 'high') this.composer.render()
    else this.renderer.render(this.scene, camera)
  }

  /** Where shadows are drawn: round the car and what the camera sees beyond it. */
  private shaded(car: { x: number; y: number; z: number }): [THREE.Vector3, number] {
    const { camera } = this.cameras
    const reach = this.view === 'heli' ? 80 : 55
    const ahead = this.view === 'heli' ? 10 : 40
    const v = camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize().multiplyScalar(ahead)
    return [v.add(new THREE.Vector3(car.x, car.y, car.z)), reach]
  }

  /**
   * Keeps the picture smooth. When frames are slow it first drops any extra sharpness, then the
   * shadows and glow, then more resolution. When there is room it slowly sharpens again.
   */
  private tune(playing: boolean) {
    const now = performance.now()
    const took = now - this.lastFrame
    this.lastFrame = now
    // A longer gap means the tab was hidden or the replay paused.
    if (!playing || took > 1500) return
    this.slow = took > 24 ? this.slow + Math.min(took / 24, 8) : Math.max(0, this.slow - 1)
    this.quick = took < 18 ? this.quick + 1 : 0
    const most = Math.min(window.devicePixelRatio || 1, 2)
    if (this.slow > 30) {
      if (this.ratio > 1) this.ratio = Math.max(1, this.ratio * 0.8)
      else if (quality === 'high') quality = 'low'
      else if (this.ratio > 0.6) this.ratio = Math.max(0.6, this.ratio * 0.8)
      else return
    } else if (this.quick > 600 && this.ratio < most) this.ratio = Math.min(most, this.ratio * 1.15)
    else return
    this.slow = this.quick = 0
    this.light.shadows = quality === 'high'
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
    return { calls: render.calls, triangles: render.triangles, geometries: memory.geometries, textures: memory.textures, ratio: this.ratio, quality, built: this.built, script: this.script, cars: this.spots }
  }

  dispose() {
    this.fleet.dispose()
    this.rain.dispose()
    this.pits?.dispose()
    this.light.dispose()
    this.composer?.passes.forEach((p) => p.dispose())
    this.composer?.dispose()
    for (const l of this.labels) {
      l.plain.dispose()
      l.marked.dispose()
    }
    this.scene.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose()
      if (!(o instanceof THREE.Mesh || o instanceof THREE.Sprite)) return
      o.geometry.dispose()
      const m = o.material as THREE.MeshLambertMaterial
      m.map?.dispose()
      m.emissiveMap?.dispose()
      m.dispose()
    })
    this.renderer.dispose()
  }
}
