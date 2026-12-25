import './Loading.css'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { LIGHTS } from '../start'
import { outlineOf } from './RacePicker'

/** What is being done while this many lights are on. */
const WORDS = ['Loading the race', 'Loading the circuit', 'Building the circuit', 'Getting the cars ready', 'Final checks', 'Ready']
/** The light that goes round the circuit: its dots, and milliseconds from one to the next and for a lap. */
const [DOTS, APART, LAP] = [30, 11, 3200]
const POINTS = 160

/** The circuit's outline is drawn in whole steps, which shows at this size. Curves through the middles of its lines hide that. */
function smooth(outline: string): string {
  const p = (outline.match(/-?[\d.]+/g) ?? []).map(Number)
  const points = Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]])
  const middle = (i: number) => {
    const [a, b] = [points[i % points.length], points[(i + 1) % points.length]]
    return `${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2}`
  }
  return `M${middle(points.length - 1)}${points.map(([x, y], i) => `Q${x} ${y} ${middle(i)}`).join('')}Z`
}

/**
 * Shown while the 3D view is made. Each start light comes on when a part of the work is done, and they
 * go out together when the picture is there. Building a circuit keeps the browser too busy to draw, so
 * the lap round the circuit only moves layers about, which goes on regardless.
 */
export function Loading({ circuit, done }: { circuit: string; done: number }) {
  const map = useRef<HTMLDivElement>(null)
  const [gone, setGone] = useState(false)
  const ready = done >= LIGHTS

  useLayoutEffect(() => {
    const path = map.current?.querySelector('path')
    if (!path || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const long = path.getTotalLength()
    const lap = Array.from({ length: POINTS + 1 }, (_, i) => {
      const { x, y } = path.getPointAtLength((i / POINTS) * long)
      return { transform: `translate(${x}%, ${y}%)` }
    })
    const runs = [...map.current!.querySelectorAll('i')].map((dot, i) => {
      const run = dot.animate(lap, { duration: LAP, iterations: Infinity })
      // Counted from when the page opened, so the lap goes on when another part of the site takes over.
      run.startTime = i * APART - LAP
      return run
    })
    return () => runs.forEach((run) => run.cancel())
  }, [circuit])

  useEffect(() => {
    if (!ready) return setGone(false)
    const timer = setTimeout(() => setGone(true), 900)
    return () => clearTimeout(timer)
  }, [ready])

  if (gone) return null
  return (
    <div className={ready ? 'loading ready' : 'loading'}>
      <div className="lap" ref={map} aria-hidden="true">
        <svg className="outline" viewBox="0 0 100 100"><path d={smooth(outlineOf(circuit))} /></svg>
        {Array.from({ length: DOTS }, (_, i) => <i key={i} style={{ '--near': 1 - i / DOTS } as React.CSSProperties} />)}
      </div>
      <div className="gantry" aria-hidden="true">
        {Array.from({ length: LIGHTS }, (_, i) => <i key={i} className={i < done && !ready ? 'lit' : undefined} />)}
      </div>
      <p role="status">{WORDS[Math.min(done, LIGHTS)]}</p>
    </div>
  )
}
