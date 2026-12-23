import { type Cue, cueShot } from './grid'
import { BASE_RPM, crackleShot, crowdLoop, dropShot, engineLoop, gunShot, noiseLoop, rotorLoop } from './wave'
import type { Knock } from './hear'

/** Other cars that can be heard at once. */
export const OTHERS = 3

/** One engine as it should sound now. */
export interface Engine {
  rpm: number
  load: number
  turbo: number
  shift: number
  lift: boolean
  /** Loudness and treble after distance, pitch from movement, and place from -1 left to 1 right. */
  gain: number
  tone: number
  pitch: number
  pan: number
}

/** Everything heard at one moment. One of these is filled in again and again. */
export interface Scene {
  own: Engine
  others: Engine[]
  whistle: number
  wind: number
  road: number
  squeal: number
  rain: number
  crowd: number
  rotor: number
  /** km/h, for the wind. */
  speed: number
}

export const engine = (): Engine => ({ rpm: 5000, load: 0, turbo: 0, shift: 0, lift: false, gain: 0, tone: 8000, pitch: 1, pan: 0 })
export const scene = (): Scene => ({
  own: engine(), others: Array.from({ length: OTHERS }, engine),
  whistle: 0, wind: 0, road: 0, squeal: 0, rain: 0, crowd: 0, rotor: 0, speed: 0,
})

/** A setting that glides to each new value and does nothing while the value stays put. */
class Knob {
  private now = NaN
  constructor(private readonly param: AudioParam) {}

  to(value: number, when: number, time: number) {
    if (Math.abs(value - this.now) <= Math.abs(this.now) * 0.002) return
    this.now = value
    this.param.setTargetAtTime(value, when, time)
  }
}

let made: { rate: number; all: ReturnType<typeof record> } | null = null

/** Every loop and one-off. Takes about a tenth of a second, so it is done once and kept for the next race. */
function sounds(ctx: BaseAudioContext) {
  if (made?.rate !== ctx.sampleRate) made = { rate: ctx.sampleRate, all: record(ctx) }
  return made.all
}

function record(ctx: BaseAudioContext) {
  const { sampleRate: rate } = ctx
  const buffer = (data: Float32Array<ArrayBuffer>) => {
    const b = ctx.createBuffer(1, data.length, rate)
    b.copyToChannel(data, 0)
    return b
  }
  const shots: Record<Knock, AudioBuffer> = { loosen: buffer(gunShot(rate, false)), tighten: buffer(gunShot(rate, true)), drop: buffer(dropShot(rate)) }
  return {
    pull: buffer(engineLoop(rate, true)), coast: buffer(engineLoop(rate, false)),
    hiss: buffer(noiseLoop(rate, 3.1, 0, 31)), rumble: buffer(noiseLoop(rate, 4.3, 0.9, 32)),
    crowd: buffer(crowdLoop(rate)), rotor: buffer(rotorLoop(rate)),
    cues: { light: buffer(cueShot(rate, 'light')), out: buffer(cueShot(rate, 'out')) } as Record<Cue, AudioBuffer>,
    shots, crackles: [81, 82, 83].map((seed) => buffer(crackleShot(rate, seed))),
  }
}

/** The wiring from the loops to the speaker. Everything is made here, once. */
export class Mixer {
  private readonly own: OwnCar
  private readonly others: OtherCar[]
  private readonly beds: { wind: Bed; road: Bed; squeal: Bed; rain: Bed; crowd: Bed; rotor: Bed }
  private readonly windTone: Knob
  private readonly shots: Record<Knock, AudioBuffer>
  private readonly crackles: AudioBuffer[]
  private readonly cues: Record<Cue, AudioBuffer>
  private readonly shotBus: GainNode
  /** The start signal comes with the picture, so distance does not dull it. */
  private readonly signal: GainNode
  private readonly shotTone: Knob
  /** Faded to nothing on pause and for a blink around a jump. */
  private readonly gate: GainNode
  private readonly volume: Knob
  private readonly master: GainNode
  private readonly sources: AudioScheduledSourceNode[] = []
  private pops = 0

  constructor(private readonly ctx: BaseAudioContext) {
    // Catches the odd peak when a pack goes by, so nothing ever distorts.
    const guard = ctx.createDynamicsCompressor()
    guard.threshold.value = -9
    guard.knee.value = 6
    guard.ratio.value = 14
    guard.attack.value = 0.002
    guard.release.value = 0.18
    const mix = gain(ctx, 0.5)
    const trim = gain(ctx, 1.05)
    mix.connect(guard)
    const master = gain(ctx, 0)
    this.master = master
    const running = this.sources
    this.gate = gain(ctx, 0)
    guard.connect(trim).connect(this.gate).connect(master).connect(ctx.destination)
    this.volume = new Knob(master.gain)

    const { pull, coast, hiss, rumble, crowd, rotor, shots, crackles, cues } = sounds(ctx)
    this.own = new OwnCar(ctx, pull, coast, mix, running)
    this.others = Array.from({ length: OTHERS }, (_, i) => new OtherCar(ctx, pull, mix, 0.13 + i * 0.37, running))

    const wind = filter(ctx, 'lowpass', 500, 0.4)
    this.windTone = new Knob(wind.frequency)
    const tyre = filter(ctx, 'bandpass', 870, 7)
    const tyre2 = filter(ctx, 'peaking', 1290, 9, 9)
    this.beds = {
      wind: new Bed(ctx, hiss, [wind], mix, running),
      road: new Bed(ctx, rumble, [filter(ctx, 'lowpass', 330, 0.6)], mix, running),
      squeal: new Bed(ctx, hiss, [tyre, tyre2], mix, running),
      rain: new Bed(ctx, hiss, [filter(ctx, 'highpass', 1500, 0.3), filter(ctx, 'lowpass', 7500, 0.3)], mix, running),
      crowd: new Bed(ctx, crowd, [filter(ctx, 'highpass', 220, 0.4), filter(ctx, 'peaking', 700, 0.8, 7), filter(ctx, 'lowpass', 2600, 0.4)], mix, running),
      rotor: new Bed(ctx, rotor, [filter(ctx, 'lowpass', 900, 0.5)], mix, running),
    }
    this.shots = shots
    this.crackles = crackles
    this.cues = cues
    this.signal = gain(ctx, 1)
    this.signal.connect(mix)
    const tone = filter(ctx, 'lowpass', 12000, 0.4)
    this.shotTone = new Knob(tone.frequency)
    this.shotBus = gain(ctx, 1)
    this.shotBus.connect(tone).connect(mix)
  }

  /** Stops every loop, so that nothing keeps running for a race that was closed. */
  dispose() {
    this.master.disconnect()
    for (const s of this.sources) s.stop()
  }

  /** From 0 to 1. Ears hear loudness by ratio, so the middle of the slider sounds half as loud. */
  setVolume(v: number, when: number) {
    this.volume.to(v * v, when, 0.03)
  }

  /** Lets sound through or not. It is silent within 100 ms. */
  open(on: boolean, when: number) {
    this.gate.gain.cancelScheduledValues(when)
    this.gate.gain.setTargetAtTime(on ? 1 : 0, when, on ? 0.04 : 0.016)
  }

  /** Dips for a moment to hide a jump in time. Returns when the new scene may start. */
  blink(when: number): number {
    const g = this.gate.gain
    g.cancelScheduledValues(when)
    g.setTargetAtTime(0, when, 0.012)
    g.setTargetAtTime(1, when + 0.09, 0.05)
    return when + 0.06
  }

  /** `sharp` is false at high replay speed, when everything glides and gear changes are left out. */
  set(s: Scene, when: number, sharp: boolean) {
    const { beds } = this
    this.own.set(s.own, s.whistle, when, sharp)
    if (sharp && s.own.lift) this.pop(when + 0.05, s.own)
    for (let i = 0; i < OTHERS; i++) this.others[i].set(s.others[i], when)
    beds.wind.level(s.wind, when)
    this.windTone.to(260 + s.speed * 5.2, when, 0.12)
    beds.road.level(s.road, when)
    beds.squeal.level(s.squeal, when)
    beds.rain.level(s.rain, when)
    beds.crowd.level(s.crowd, when)
    beds.rotor.level(s.rotor, when)
  }

  private pop(when: number, car: Engine) {
    this.shot(this.crackles[this.pops++ % this.crackles.length], when, car.gain * 0.55, car.pan, 1)
  }

  knock(what: Knock, when: number, loud: number, pan: number, tone: number) {
    this.shotTone.to(tone, when, 0.01)
    // Each gun turns at its own speed.
    this.shot(this.shots[what], when, loud, pan, what === 'drop' ? 1 : 1 + pan * 0.07 + (loud - 0.5) * 0.05)
  }

  /** A start light, or all of them going out. */
  cue(what: Cue, when: number) {
    this.shot(this.cues[what], when, what === 'out' ? 0.95 : 0.7, 0, 1, this.signal)
  }

  private shot(sound: AudioBuffer, when: number, loud: number, pan: number, speed: number, to = this.shotBus) {
    const { ctx } = this
    const source = ctx.createBufferSource()
    source.buffer = sound
    source.playbackRate.value = speed
    const g = gain(ctx, loud)
    const p = ctx.createStereoPanner()
    p.pan.value = pan
    source.connect(g).connect(p).connect(to)
    source.start(when)
    source.onended = () => p.disconnect()
  }
}

function gain(ctx: BaseAudioContext, value: number) {
  const g = ctx.createGain()
  g.gain.value = value
  return g
}

function filter(ctx: BaseAudioContext, type: BiquadFilterType, frequency: number, q: number, boost = 0) {
  const f = ctx.createBiquadFilter()
  f.type = type
  f.frequency.value = frequency
  f.Q.value = q
  f.gain.value = boost
  return f
}

function loop(ctx: BaseAudioContext, buffer: AudioBuffer, running: AudioScheduledSourceNode[], from = 0) {
  const s = ctx.createBufferSource()
  s.buffer = buffer
  s.loop = true
  s.start(0, from * buffer.duration)
  running.push(s)
  return s
}

/** A sound that never stops and only gets louder or softer. */
class Bed {
  private readonly knob: Knob

  constructor(ctx: BaseAudioContext, buffer: AudioBuffer, filters: BiquadFilterNode[], out: AudioNode, running: AudioScheduledSourceNode[]) {
    const g = gain(ctx, 0)
    this.knob = new Knob(g.gain)
    let at: AudioNode = loop(ctx, buffer, running)
    for (const f of filters) at = at.connect(f)
    at.connect(g).connect(out)
  }

  level(value: number, when: number) {
    this.knob.to(value, when, 0.09)
  }
}

/** The pipes and body ring at the same notes whatever the revs, which is what makes it one engine and not a synthesizer. */
function pipes(ctx: BaseAudioContext) {
  return [
    filter(ctx, 'highpass', 90, 0.5),
    filter(ctx, 'peaking', 430, 1.1, 5),
    filter(ctx, 'peaking', 1150, 1.4, 6),
    filter(ctx, 'peaking', 2700, 1.2, 4),
    filter(ctx, 'highshelf', 6500, 0.7, -7),
  ]
}

const chain = (nodes: AudioNode[]) => nodes.reduce((a, b) => (a.connect(b), b))

/** The car you follow: exhaust under load and coasting, and the turbo. */
class OwnCar {
  private readonly rates: Knob[]
  private readonly pull: GainNode
  private readonly coast: GainNode
  private readonly turbo: Knob
  private readonly turboPitch: Knob[]
  private readonly out: Knob
  private readonly tone: Knob
  private readonly pan: Knob

  constructor(ctx: BaseAudioContext, pull: AudioBuffer, coast: AudioBuffer, out: AudioNode, running: AudioScheduledSourceNode[]) {
    const [a, b] = [loop(ctx, pull, running), loop(ctx, coast, running)]
    this.pull = gain(ctx, 0)
    this.coast = gain(ctx, 0)
    const body = pipes(ctx)
    a.connect(this.pull).connect(body[0])
    b.connect(this.coast).connect(body[0])
    const tone = filter(ctx, 'lowpass', 8000, 0.5)
    const level = gain(ctx, 0)
    const pan = ctx.createStereoPanner()
    chain([...body, tone, level, pan, out])

    // Two notes that beat against each other, and air rushing at the same pitch.
    const whistle = gain(ctx, 0)
    const notes = [1, 1.007].map((by, i) => {
      const o = ctx.createOscillator()
      o.frequency.value = 2400 * by
      const g = gain(ctx, i ? 0.4 : 0.6)
      o.connect(g).connect(whistle)
      o.start()
      running.push(o)
      return new Knob(o.frequency)
    })
    whistle.connect(tone)

    this.rates = [new Knob(a.playbackRate), new Knob(b.playbackRate)]
    this.turbo = new Knob(whistle.gain)
    this.turboPitch = notes
    this.out = new Knob(level.gain)
    this.tone = new Knob(tone.frequency)
    this.pan = new Knob(pan.pan)
  }

  set(e: Engine, whistle: number, when: number, sharp: boolean) {
    const shifting = sharp && e.shift !== 0
    // A gear goes in within about 10 ms, so the note jumps. Otherwise it glides.
    const glide = shifting ? 0.009 : sharp ? 0.03 : 0.2
    const rate = (e.rpm / BASE_RPM) * e.pitch
    for (const r of this.rates) r.to(rate, when, glide)
    const [pull, coast] = [0.16 + 0.84 * e.load, 0.5 * (1 - e.load)]
    const { pull: p, coast: c } = this
    if (shifting && e.shift > 0) {
      // The spark is cut for a moment while the next gear goes in.
      p.gain.setTargetAtTime(pull * 0.22, when, 0.004)
      p.gain.setTargetAtTime(pull, when + 0.032, 0.008)
    } else if (shifting) {
      // Going down, the engine is given a burst of throttle to match the lower gear.
      p.gain.setTargetAtTime(Math.max(pull, 0.72), when, 0.006)
      p.gain.setTargetAtTime(pull, when + 0.05, 0.02)
    } else p.gain.setTargetAtTime(pull, when, 0.03)
    c.gain.setTargetAtTime(coast, when, 0.03)
    this.turbo.to(whistle * (0.008 + 0.1 * e.turbo ** 2), when, 0.05)
    const note = (1500 + 3300 * e.turbo) * e.pitch
    this.turboPitch[0].to(note, when, 0.05)
    this.turboPitch[1].to(note * 1.007, when, 0.05)
    this.out.to(e.gain, when, sharp ? 0.04 : 0.15)
    this.tone.to(e.tone, when, 0.06)
    this.pan.to(e.pan, when, 0.05)
  }
}

/** Another car: one loop, because at a distance the finer points are lost anyway. */
class OtherCar {
  private readonly rate: Knob
  private readonly out: Knob
  private readonly tone: Knob
  private readonly pan: Knob

  constructor(ctx: BaseAudioContext, sound: AudioBuffer, out: AudioNode, from: number, running: AudioScheduledSourceNode[]) {
    const s = loop(ctx, sound, running, from)
    const ring = filter(ctx, 'peaking', 900, 0.8, 6)
    const tone = filter(ctx, 'lowpass', 6000, 0.5)
    const level = gain(ctx, 0)
    const pan = ctx.createStereoPanner()
    chain([s, filter(ctx, 'highpass', 90, 0.5), ring, tone, level, pan, out])
    this.rate = new Knob(s.playbackRate)
    this.out = new Knob(level.gain)
    this.tone = new Knob(tone.frequency)
    this.pan = new Knob(pan.pan)
  }

  set(e: Engine, when: number) {
    this.rate.to((e.rpm / BASE_RPM) * e.pitch, when, e.shift ? 0.012 : 0.035)
    this.out.to(e.gain * (0.35 + 0.65 * e.load), when, 0.05)
    this.tone.to(e.tone, when, 0.06)
    this.pan.to(e.pan, when, 0.06)
  }
}
