import type { Clock } from '../clock'
import { loadCircuit } from '../engine/circuit'
import type { Replay } from '../engine/replay'
import { type Countdown, LIGHTS, SETTLE } from '../start'
import type { View } from '../three/cameras'
import { Director, type Moment } from './director'
import { gridScene } from './grid'
import { Mixer, scene } from './mixer'

/** Seconds between two updates. Settings glide in between, so more often would not sound any different. */
const EVERY = 0.05

/** Tells how far away the 3D camera is from each car, and to which side of it the car is. */
type Canvas3D = HTMLCanvasElement & { ears?: () => Float32Array }

/** Plays the sound of one race along with its clock. */
export class Player {
  private readonly mixer: Mixer
  private readonly director: Director
  private readonly moment: Moment
  private readonly off: () => void
  private last = -1
  /** Nothing new is set before this time, while a jump is being hidden. */
  private hold = 0
  private open = false
  private shut = false
  private busy = 0
  /** The start lights, while they run. The race clock stands still then. */
  private lights: Countdown | null = null
  private lit = 0
  private offLights = () => {}
  private readonly grid = scene()
  private steps = 0

  constructor(private readonly ctx: AudioContext, private readonly replay: Replay, private readonly clock: Clock, view: View, car: number | null, volume: number) {
    this.mixer = new Mixer(ctx)
    this.director = new Director(replay)
    this.moment = { t: clock.time, car: 0, view, speed: clock.speed, ears: null }
    this.follow(view, car)
    this.setVolume(volume)
    void loadCircuit(replay.meta.circuit).then((c) => !this.shut && this.director.place(c))
    this.off = clock.onFrame(this.frame)
    document.addEventListener('visibilitychange', this.visible)
    this.frame()
  }

  private picked: number | null = null

  /** `car` is null when nobody was picked, which means the leader. */
  follow(view: View, car: number | null) {
    this.picked = car
    this.moment.view = view
    this.moment.car = car ?? this.replay.standings(this.clock.time)[0].car
  }

  /** Brings in the grid and the start signals, or ends them. */
  wait(lights: Countdown | null) {
    if (lights === this.lights) return
    this.offLights()
    this.lights = lights
    this.lit = lights?.lit ?? 0
    this.offLights = lights?.onStep(this.count) ?? (() => {})
    this.frame()
  }

  private count = () => {
    const { lights, mixer, ctx } = this
    if (!lights) return
    if (lights.lit > this.lit) mixer.cue('light', ctx.currentTime + 0.005)
    if (lights.done && !lights.skipped && lights.kind === 'lights') mixer.cue('out', ctx.currentTime + 0.005)
    this.lit = lights.lit
    // Nothing more to do when it is over: the race clock starts at once and takes over.
    if (!lights.done) this.frame()
  }

  private wake(on: boolean, now: number) {
    if (on === this.open) return
    this.open = on
    this.mixer.open(on, now)
    this.last = -1
  }

  /** The sound of the grid while the race clock stands still. */
  private idle(lights: Countdown, now: number) {
    const { mixer, moment, replay, grid } = this
    this.wake(true, now)
    if (now - this.last < EVERY) return
    // Without lights the engines go up as the message ends, just the same.
    const since = lights.kind === 'lights' ? lights.elapsed - SETTLE : LIGHTS - 1 - (lights.length - lights.elapsed)
    gridScene(grid, moment.view, since, replay.isRaining(0) ? Math.max(replay.wetness(0), 0.2) * 0.22 : 0)
    mixer.set(grid, now + 0.01, true)
    this.last = now
  }

  setVolume(v: number) {
    this.mixer.setVolume(v, this.ctx.currentTime)
  }

  /** Runs on every drawn frame, and at once returns on most of them. */
  private frame = () => {
    const { ctx, clock, mixer, moment } = this
    const now = ctx.currentTime
    const playing = clock.playing && !document.hidden
    const { lights } = this
    if (lights && !clock.playing && !lights.done && !document.hidden) return this.idle(lights, now)
    this.wake(playing, now)
    if (playing && lights) {
      // Off they go. The engines are already at the revs the race begins with, so nothing has to be hidden.
      this.lights = null
      this.offLights()
      this.last = -1
    }
    if (!playing || now - this.last < EVERY || now < this.hold) return
    const from = performance.now()
    // The leader can change. Looking once a second or so is enough.
    if (this.picked === null && this.steps % 24 === 0) moment.car = this.replay.standings(clock.time)[0].car
    const before = moment.t
    moment.t = clock.time
    moment.speed = clock.speed
    moment.ears = moment.view === 'tv' ? this.look() : null
    let when = now + 0.01
    const jumped = this.director.jumps(moment)
    if (jumped && this.last >= 0) this.hold = when = mixer.blink(now)
    this.director.hear(moment)
    mixer.set(this.director.scene, when, this.director.sharp)
    if (!jumped) this.director.crew(moment, before, this.knock)
    this.last = now
    this.steps++
    this.busy += performance.now() - from
  }

  private knock: Parameters<Director['crew']>[2] = (what, late, loud, pan) =>
    this.mixer.knock(what, this.ctx.currentTime + 0.01 + Math.max(0, late), loud, pan, this.moment.view === 'onboard' ? 2600 : 9000)

  /** Where the 3D camera sees the cars, or null when there is no 3D picture yet. */
  private look(): Float32Array | null {
    return document.querySelector<Canvas3D>('#race-3d')?.ears?.() ?? null
  }

  private visible = () => {
    this.frame()
    if (!document.hidden) return void this.ctx.resume()
    // Let it fade before stopping the sound system.
    setTimeout(() => document.hidden && !this.shut && void this.ctx.suspend(), 150)
  }

  get info() {
    return { state: this.ctx.state, open: this.open, steps: this.steps, each: this.busy / Math.max(this.steps, 1) }
  }

  /** Fades out and then gives everything back. */
  close() {
    this.shut = true
    this.off()
    this.offLights()
    document.removeEventListener('visibilitychange', this.visible)
    this.mixer.open(false, this.ctx.currentTime)
    setTimeout(() => this.mixer.dispose(), 150)
  }
}
