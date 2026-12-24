import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { type Countdown, LIGHTS } from '../start'

const WORDS = {
  'safety-car': ['Starting behind the safety car', 'There were no red lights for this race.'],
  'pit-lane': ['Starting from the pit lane', 'There were no red lights for this race.'],
} as const

/** The five red lights over the grid. Calls `onGo` in the same moment they go out, then fades. */
export function StartLights({ countdown, onGo }: { countdown: Countdown; onGo: () => void }) {
  const lit = useSyncExternalStore(countdown.onStep, countdown.getLit)
  const [gone, setGone] = useState<Countdown | null>(null)
  const go = useRef(onGo)
  go.current = onGo
  const { kind } = countdown

  useEffect(() => {
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      countdown.step((now - last) / 1000)
      last = now
      if (countdown.done) return go.current()
      frame = requestAnimationFrame(tick)
    }
    if (!countdown.done) frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [countdown])

  useEffect(() => {
    if (lit >= 0) return
    const timer = setTimeout(() => setGone(countdown), 1250)
    return () => clearTimeout(timer)
  }, [lit, countdown])

  if (gone === countdown || countdown.skipped) return null
  const out = lit < 0
  return (
    <div className={out ? 'lights gone' : 'lights'} role="group" aria-label="Race start">
      {kind === 'lights' ? (
        <div className="gantry" aria-hidden="true">
          {Array.from({ length: LIGHTS }, (_, i) => <i key={i} className={i < lit ? 'lit' : undefined} />)}
        </div>
      ) : (
        <p className="words">{WORDS[kind][0]}<small>{WORDS[kind][1]}</small></p>
      )}
      <p className="unseen" role="status">
        {kind !== 'lights' ? (out ? 'The race is on' : '') : out ? 'Lights out' : lit ? `${lit} of ${LIGHTS} lights on` : 'The cars are on the grid'}
      </p>
      {!out && (
        <button id="skip-lights" onClick={() => {
          countdown.skip()
          onGo()
        }}>Skip</button>
      )}
    </div>
  )
}
