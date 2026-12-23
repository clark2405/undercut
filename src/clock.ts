import { useSyncExternalStore } from 'react'

/**
 * The race clock. The map reads `time` on every frame, while React components
 * subscribe through `useTime` and only re-render a few times a second.
 */
export class Clock {
  time = 0
  playing = false
  speed = 10
  private last = 0
  private frame = 0
  private uiAt = 0
  private version = 0
  private uiListeners = new Set<() => void>()
  private frameListeners = new Set<() => void>()

  constructor(readonly duration: number) {}

  play = () => {
    if (this.playing) return
    if (this.time >= this.duration) this.time = 0
    this.playing = true
    this.last = performance.now()
    this.frame = requestAnimationFrame(this.tick)
    this.notify()
  }

  pause = () => {
    cancelAnimationFrame(this.frame)
    this.playing = false
    this.notify()
  }

  toggle = () => (this.playing ? this.pause() : this.play())

  seek = (t: number) => {
    this.time = Math.min(Math.max(t, 0), this.duration)
    this.notify()
  }

  setSpeed = (speed: number) => {
    this.speed = speed
    this.notify()
  }

  onFrame(fn: () => void) {
    this.frameListeners.add(fn)
    return () => void this.frameListeners.delete(fn)
  }

  subscribe = (fn: () => void) => {
    this.uiListeners.add(fn)
    return () => void this.uiListeners.delete(fn)
  }

  getVersion = () => this.version

  private tick = (now: number) => {
    // Cap the step so a backgrounded tab does not jump half the race on return.
    // The first frame's timestamp can also be older than the call to play().
    const step = Math.min(Math.max(now - this.last, 0) / 1000, 0.1)
    this.last = now
    this.time = Math.min(this.time + step * this.speed, this.duration)
    if (this.time >= this.duration) return this.pause()
    this.frameListeners.forEach((fn) => fn())
    if (now - this.uiAt > 160) {
      this.uiAt = now
      this.version++
      this.uiListeners.forEach((fn) => fn())
    }
    this.frame = requestAnimationFrame(this.tick)
  }

  private notify() {
    this.version++
    this.frameListeners.forEach((fn) => fn())
    this.uiListeners.forEach((fn) => fn())
  }
}

export function useTime(clock: Clock): number {
  useSyncExternalStore(clock.subscribe, clock.getVersion)
  return clock.time
}
