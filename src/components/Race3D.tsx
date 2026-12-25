import { useEffect, useRef, useState } from 'react'
import type { Clock } from '../clock'
import { type Circuit, loadCircuit } from '../engine/circuit'
import type { Replay } from '../engine/replay'
import type { View } from '../three/cameras'
import type { Countdown, Rerun } from '../start'
import { SMALL, Stage } from '../three/stage'
import { Loading } from './Loading'

interface Props {
  replay: Replay
  clock: Clock
  view: Exclude<View, 'map'>
  car: number
  onSelect: (car: number) => void
  onMap: () => void
  /** Where the camera waits before the race, or null once it follows a car. */
  waiting: 'paddock' | 'grid' | null
  /** Knows when to show the start again. */
  rerun: Rerun | null
  countdown: Countdown | null
  /** Called when the first picture is there, or when there will not be one. */
  onReady: (drawn: boolean) => void
}

/** The share of the picture's width that lies under the paddock's panel. */
const cover = (box: HTMLElement) => (parseFloat(getComputedStyle(box).getPropertyValue('--left')) || 0) / Math.max(box.clientWidth, 1)
const wait = (box: HTMLElement, at: 'paddock' | 'grid', seconds: number) => ({ at, seconds, cover: at === 'paddock' ? cover(box) : 0, lit: 0 })

/** Settles once what was changed is on the screen, or soon after in a tab that nobody looks at. */
const painted = () => new Promise<void>((next) => {
  setTimeout(next, 200)
  requestAnimationFrame(() => setTimeout(next, 0))
})

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** The race in 3D. Loaded only when someone opens a 3D view, because three.js is large. */
export default function Race3D({ replay, clock, view, car, onSelect, onMap, waiting, rerun, countdown, onReady }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const stage = useRef<Stage | null>(null)
  const ready = useRef(false)
  const latest = useRef({ view, car, onSelect, waiting, rerun, onReady })
  latest.current = { view, car, onSelect, waiting, rerun, onReady }
  const small = useRef<HTMLCanvasElement>(null)
  const [again, setAgain] = useState(false)
  const [circuit, setCircuit] = useState<Circuit | null | undefined>()
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  /** Parts of the work that are finished, one start light for each. The race itself was the first. */
  const [done, setDone] = useState(1)

  useEffect(() => {
    let live = true
    setDone(1)
    setState('loading')
    void Promise.all([loadCircuit(replay.meta.circuit), document.fonts?.ready, replay.lanesLoaded]).then(async ([c]) => {
      if (!live) return
      setDone(2)
      // Building it takes seconds in which nothing can be drawn, so the lights come first.
      await painted()
      if (live) setCircuit(c)
    })
    return () => void (live = false)
  }, [replay])

  useEffect(() => {
    if (circuit === undefined) return
    const holder = box.current!
    const canvas = document.createElement('canvas')
    canvas.id = 'race-3d'
    holder.append(canvas)
    let built: Stage
    try {
      built = new Stage(canvas, replay, circuit)
    } catch (error) {
      console.error(error)
      canvas.remove()
      setState('failed')
      latest.current.onReady(false)
      return
    }
    stage.current = built
    let other = false
    /** The small screen gets every second frame, before the big picture is painted. */
    const film = () => {
      const { rerun: r, waiting: w } = latest.current
      if (r && !built.spare) r.close()
      const now = r && !w ? r.step(clock.time, clock.speed) : null
      setAgain(now !== null)
      const to = now && small.current?.getContext('2d', { alpha: false })
      if (!now) built.finish()
      else if (to && clock.playing && (other = !other)) built.again(now.t, now.shot, to)
    }
    const draw = () => {
      film()
      built.render(clock.time, clock.playing)
    }
    const size = new ResizeObserver(() => {
      built.resize(holder.clientWidth, holder.clientHeight)
      if (built.waiting) built.waiting = wait(holder, built.waiting.at, built.waiting.seconds)
      draw()
    })
    built.view = latest.current.view
    built.car = latest.current.car
    built.resize(holder.clientWidth, holder.clientHeight)
    built.waiting = latest.current.waiting && wait(holder, latest.current.waiting, 0)
    let off = () => {}
    let live = true
    const start = () => {
      if (!live) return
      ready.current = true
      draw()
      size.observe(holder)
      off = clock.onFrame(draw)
      setState('ready')
      setDone(5)
      latest.current.onReady(true)
    }
    canvas.style.visibility = 'hidden'
    setDone(3)
    built.prepare(() => live && setDone(4)).catch(console.error).then(() => {
      canvas.style.visibility = ''
      start()
    })
    const lost = (e: Event) => {
      e.preventDefault()
      setState('failed')
      latest.current.onReady(false)
    }
    canvas.addEventListener('webglcontextlost', lost)
    // For measuring from the console or a test.
    Object.assign(canvas, { info: () => built.info, ears: () => built.ears })

    // A short press follows the car under it. Dragging turns the camera.
    let from: { x: number; y: number; yaw: number; tilt: number; moved: boolean } | null = null
    const down = (e: PointerEvent) => {
      if (built.waiting) return
      from = { x: e.clientX, y: e.clientY, ...built.orbit, moved: false }
      canvas.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      if (!from) return
      const [dx, dy] = [e.clientX - from.x, e.clientY - from.y]
      if (Math.hypot(dx, dy) > 6) from.moved = true
      if (from.moved) built.live = false
      if (!from.moved || (built.view !== 'chase' && built.view !== 'heli')) return
      built.orbit.yaw = from.yaw + dx * 0.008
      built.orbit.tilt = Math.min(1.2, Math.max(-0.65, from.tilt + dy * 0.005))
      if (!clock.playing) draw()
    }
    const up = (e: PointerEvent) => {
      if (from && !from.moved) {
        const r = canvas.getBoundingClientRect()
        const hit = built.pick(e.clientX - r.left, e.clientY - r.top)
        if (hit !== null) latest.current.onSelect(hit)
      }
      from = null
    }
    const cancel = () => void (from = null)
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', cancel)
    return () => {
      live = false
      ready.current = false
      off()
      size.disconnect()
      canvas.removeEventListener('webglcontextlost', lost)
      stage.current = null
      built.dispose()
      canvas.remove()
    }
  }, [circuit, replay, clock])

  useEffect(() => {
    const s = stage.current
    if (!s) return
    if (s.view !== view) s.orbit.yaw = s.orbit.tilt = 0
    s.view = view
    s.car = car
    // The race has just begun, unless the lights were for another view.
    s.live = !waiting && !!s.waiting && countdown?.kind === 'lights'
    if (!waiting) s.waiting = null
    if (ready.current) s.render(clock.time, clock.playing)
  }, [view, car, clock, waiting, countdown])

  // The race clock stands still before the start, so something else has to keep the picture moving.
  useEffect(() => {
    const s = stage.current
    if (!waiting || state !== 'ready' || !s) return
    const from = performance.now()
    const calm = still()
    let frame = 0
    s.waiting = wait(box.current!, waiting, 0)
    const tick = (now: number) => {
      const lights = waiting === 'grid' ? countdown : null
      // Without moving pictures it stays with the one still shot in front of the grid.
      s.waiting!.seconds = lights ? lights.elapsed + (calm ? 60 : 0) : calm ? 0 : Math.max(now - from, 1) / 1000
      s.waiting!.lit = lights ? Math.max(0, lights.lit) : 0
      s.render(clock.time, false)
      if (!calm || lights) frame = requestAnimationFrame(tick)
    }
    tick(from)
    return () => cancelAnimationFrame(frame)
  }, [waiting, state, clock, countdown])

  const label = waiting === 'paddock' ? `The paddock at ${replay.meta.circuit}` : waiting ? `The grid at ${replay.meta.circuit}` : `3D view of ${replay.meta.circuit}, following ${replay.meta.drivers[car].name}`
  return (
    <>
    <div ref={box} className="race3d" role="img" aria-label={label}>
      {state === 'failed' && !waiting && (
        <div className="no3d">
          <p>This browser could not draw the 3D view. The map still works.</p>
          <button id="back-to-map" onClick={onMap}>Show the map</button>
        </div>
      )}
    </div>
    {state !== 'failed' && <Loading circuit={replay.meta.circuit} done={done} />}
    <div className="again" role="group" aria-label="Replay of the start" hidden={!again}>
      <canvas ref={small} width={SMALL[0]} height={SMALL[1]} />
      <span>Replay</span>
      <button id="close-replay" aria-label="Close the replay" onClick={() => {
        rerun?.close()
        setAgain(false)
      }}>
        <svg viewBox="0 0 24 24" width="16" height="16" className="line-icon" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
    </>
  )
}
