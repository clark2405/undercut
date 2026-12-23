/**
 * Works out what the engine is doing from the replay, which knows speed, throttle, brake and gear
 * only twice a second. Speed is smooth, so revs follow from it, and gear changes are timed by the
 * revs instead of waiting for the next sample.
 */

/** Revs per minute for each km/h, by gear. Middle values of nine race-long traces from 2024 to 2026. */
export const RATIO = [0, 115, 88, 75, 62.5, 53, 45.7, 39.8, 35.3]
/** Revs at which a driver changes up. Fuel flow is capped from 10,500, so there is nothing to gain far above it. */
export const SHIFT_UP = 11800
/** No gear is taken that would spin the engine faster than this. */
const MOST = 11900
export const IDLE = 4800
/** Seconds between two changes. Drivers go down through the gearbox about ten times a second. */
const PAUSE = 0.09

export interface Season {
  /** The lowest gear used in slow corners. */
  bottom: number
  /** Revs below which a driver changes down while slowing. */
  floor: number
  /** Seconds the turbo takes to speed up and slow down. */
  spool: number
  spin: number
  /** How loud the turbo is. */
  whistle: number
}

/**
 * From 2026 no motor on the turbo keeps it spinning, so it rises and falls with the throttle. The
 * engine is also held at high revs in slow corners to charge the battery: in the telemetry hairpins
 * are taken in first at 8,500 to 11,000 rpm, against second at 6,500 to 7,500 the year before.
 */
export const seasonOf = (year: number): Season =>
  year >= 2026
    ? { bottom: 1, floor: 8700, spool: 0.42, spin: 0.75, whistle: 1 }
    : { bottom: 2, floor: 7600, spool: 0.16, spin: 1.6, whistle: 0.45 }

/** One car's engine and gearbox. Fed in order of time; `reset` after a jump. */
export class Drive {
  gear = 1
  rpm = IDLE
  /** 0 coasting to 1 flat out. */
  load = 0
  /** Turbo speed from 0 to 1. */
  turbo = 0
  /** +1 or -1 on the step where a gear changed, otherwise 0. */
  shift = 0
  /** True on the step where the driver came off the throttle at high revs. */
  lift = false
  private wait = 0
  /** Revs the slipping clutch still holds after a start. They sink until the wheels have caught up. */
  private held = 0
  private fresh = true

  constructor(private readonly season: Season) {}

  reset() {
    this.fresh = true
    this.wait = 0
  }

  /** `dt` is race time. `ready` holds the revs up, as before a start or when leaving the pit box. */
  step(dt: number, speed: number, throttle: number, brake: boolean, hint: number, ready = false) {
    const { season } = this
    const pedal = throttle / 100
    const first = this.fresh
    this.shift = 0
    this.lift = !first && this.load > 0.7 && pedal < 0.45 && this.rpm > 9500
    const told = hint || this.gear
    if (first) {
      this.gear = Math.max(1, told)
      this.load = pedal
      this.turbo = pedal
      this.fresh = false
    }
    const at = (gear: number) => RATIO[gear] * speed
    this.wait -= dt
    if (first) {
      while (this.gear < 8 && at(this.gear) > MOST) this.gear++
      while (this.gear > season.bottom && at(this.gear) < season.floor && at(this.gear - 1) < MOST) this.gear--
    } else if (this.gear < 8 && at(this.gear) > SHIFT_UP) this.change(1)
    else if (this.wait <= 0) {
      const slowing = brake || pedal < 0.1
      const down = this.gear > 1 && at(this.gear - 1) < 11300
      if (down && slowing && (this.gear > told || (this.gear > season.bottom && at(this.gear) < season.floor))) this.change(-1)
      else if (down && !slowing && this.gear > told && at(this.gear) < 9000) this.change(-1)
      else if (!slowing && told > this.gear && at(this.gear + 1) > 9000) this.change(1)
    }
    this.load += (pedal - this.load) * (1 - Math.exp(-dt / 0.05))
    const { spool, spin } = season
    this.turbo += (pedal - this.turbo) * (1 - Math.exp(-dt / (pedal > this.turbo ? spool : spin)))
    if (first) this.held = 0
    this.held = ready ? 10200 : speed < 3 ? IDLE : Math.max(IDLE, this.held - dt * 1500)
    // The same happens on full throttle at low speed, with the wheels spinning.
    const slip = pedal > 0.6 && speed < 100 ? 9800 : IDLE
    this.rpm = Math.min(Math.max(at(this.gear), slip, this.held), 12600)
  }

  private change(by: 1 | -1) {
    this.gear += by
    this.shift = by
    this.wait = PAUSE
  }
}
