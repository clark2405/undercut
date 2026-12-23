import { useEffect, useRef, useState } from 'react'
import type { Clock } from '../clock'
import { type Circuit, loadCircuit } from '../engine/circuit'
import type { Replay } from '../engine/replay'
import type { View } from '../three/cameras'
import { Stage } from '../three/stage'

interface Props {
  replay: Replay
  clock: Clock
  view: Exclude<View, 'map'>
  car: number
  onSelect: (car: number) => void
  onMap: () => void
}

/** The race in 3D. Loaded only when someone opens a 3D view, because three.js is large. */
export default function Race3D({ replay, clock, view, car, onSelect, onMap }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const stage = useRef<Stage | null>(null)
  const latest = useRef({ view, car, onSelect })
  latest.current = { view, car, onSelect }
  const [circuit, setCircuit] = useState<Circuit | null | undefined>()
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')

  useEffect(() => {
    let live = true
    void Promise.all([loadCircuit(replay.meta.circuit), document.fonts?.ready]).then(([c]) => live && setCircuit(c))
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
      return
    }
    stage.current = built
    const draw = () => built.render(clock.time, clock.playing)
    const size = new ResizeObserver(() => {
      built.resize(holder.clientWidth, holder.clientHeight)
      draw()
    })
    built.view = latest.current.view
    built.car = latest.current.car
    built.resize(holder.clientWidth, holder.clientHeight)
    draw()
    size.observe(holder)
    const off = clock.onFrame(draw)
    const lost = (e: Event) => {
      e.preventDefault()
      setState('failed')
    }
    canvas.addEventListener('webglcontextlost', lost)
    setState('ready')
    // For measuring from the console or a test.
    Object.assign(canvas, { info: () => built.info })

    // A short press follows the car under it. Dragging turns the camera.
    let from: { x: number; y: number; yaw: number; tilt: number; moved: boolean } | null = null
    const down = (e: PointerEvent) => {
      from = { x: e.clientX, y: e.clientY, ...built.orbit, moved: false }
      canvas.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      if (!from) return
      const [dx, dy] = [e.clientX - from.x, e.clientY - from.y]
      if (Math.hypot(dx, dy) > 6) from.moved = true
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
    s.render(clock.time, clock.playing)
  }, [view, car, clock])

  return (
    <div ref={box} className="race3d" role="img" aria-label={`3D view of ${replay.meta.circuit}, following ${replay.meta.drivers[car].name}`}>
      {state === 'loading' && <p>Building {replay.meta.circuit}…</p>}
      {state === 'failed' && (
        <div className="no3d">
          <p>This browser could not draw the 3D view. The map still works.</p>
          <button id="back-to-map" onClick={onMap}>Show the map</button>
        </div>
      )}
    </div>
  )
}
