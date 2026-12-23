import { useEffect, useRef, useState } from 'react'
import type { Player } from '../audio/player'
import type { Clock } from '../clock'
import type { Replay } from '../engine/replay'
import type { Countdown } from '../start'
import type { View } from '../three/cameras'
import './Sound.css'

const KEY = 'undercut-sound'

/** Whether sound was on, and how loud from 0 to 1. */
function remembered(): { on: boolean; volume: number; asked: boolean } {
  try {
    const { on, volume } = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return { on: on === true, volume: volume >= 0 && volume <= 1 ? volume : 0.7, asked: typeof on === 'boolean' }
  } catch {
    return { on: false, volume: 0.7, asked: false }
  }
}

/** One for the whole page. Browsers only allow a few, and phones only let a tap start it. */
let ctx: AudioContext | null = null
function wake() {
  // By default an iPhone with the ringer off would play nothing, although sound was just asked for.
  const session = (navigator as { audioSession?: { type: string } }).audioSession
  if (session) session.type = 'playback'
  ctx ??= new AudioContext({ latencyHint: 'interactive' })
  void ctx.resume()
  return ctx
}

/** Set by the Sound button while it is there. */
let begin = () => {}
/** Call from a press on Start. Sound comes on with the race unless it was turned off before. */
export const soundForStart = () => begin()

export function Sound({ replay, clock, view, car, countdown }: { replay: Replay; clock: Clock; view: View; car: number | null; countdown: Countdown | null }) {
  const [{ on, volume, asked }, setSaved] = useState(remembered)
  const [failed, setFailed] = useState(false)
  // After a reload the page has to wait for a tap or a key before it may make a sound.
  const [awake, setAwake] = useState(ctx?.state === 'running')
  const box = useRef<HTMLDivElement>(null)
  const player = useRef<Player | null>(null)
  const latest = useRef({ view, car, volume, countdown })
  latest.current = { view, car, volume, countdown }

  const save = (next: { on: boolean; volume: number }) => {
    setSaved({ ...next, asked: true })
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch { /* Private windows may refuse. The setting then lasts until the page is closed. */ }
  }
  const start = () => {
    try {
      wake()
      setAwake(true)
      setFailed(false)
      return true
    } catch {
      setFailed(true)
      return false
    }
  }
  const toggle = () => {
    // The first press only has to wake the sound that was left on last time.
    if (on && awake) return save({ on: false, volume })
    if (start()) save({ on: true, volume: volume || 0.7 })
  }

  useEffect(() => {
    begin = () => void ((on || !asked) && !failed && start() && !on && save({ on: true, volume }))
    return () => void (begin = () => {})
  })

  useEffect(() => {
    if (!on || awake) return
    const first = (e: Event) => void (!box.current?.contains(e.target as Node) && start())
    const events = ['pointerup', 'keydown'] as const
    events.forEach((e) => addEventListener(e, first))
    return () => events.forEach((e) => removeEventListener(e, first))
  }, [on, awake])

  useEffect(() => {
    if (!on || !awake || !ctx) return
    const context = ctx
    let live = true
    import('../audio/player').then(
      ({ Player }) => {
        if (!live) return
        const now = latest.current
        player.current = new Player(context, replay, clock, now.view, now.car, now.volume)
        player.current.wait(now.countdown)
      },
      () => live && setFailed(true),
    )
    return () => {
      live = false
      player.current?.close()
      player.current = null
    }
  }, [on, awake, replay, clock])

  useEffect(() => player.current?.follow(view, car), [view, car])
  useEffect(() => player.current?.setVolume(volume), [volume])
  useEffect(() => player.current?.wait(countdown), [countdown])
  // So that the first light is not missed while the sound is still on its way.
  useEffect(() => void import('../audio/player').catch(() => {}), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'm' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      if (e.target instanceof HTMLElement && e.target.closest('select, dialog')) return
      toggle()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    // For measuring from the console or a test.
    Object.assign(box.current!, { info: () => player.current?.info ?? null })
  }, [])

  const playing = on && !failed
  return (
    <div ref={box} className={playing ? 'sound on' : 'sound'} role="group" aria-label="Sound">
      <button id="sound" aria-pressed={playing} aria-label="Sound" title={failed ? 'Sound does not work in this browser' : playing ? 'Turn sound off (M)' : 'Turn sound on (M)'} onClick={toggle}>
        <svg viewBox="0 0 24 24" width="20" height="20" className="line-icon" aria-hidden="true">
          <path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4z" />
          <path d={playing ? 'M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.4a8 8 0 0 1 0 11.2' : 'M16 9.5l5 5M21 9.5l-5 5'} />
        </svg>
        {!playing && <span>{failed ? 'No sound' : 'Sound'}</span>}
      </button>
      {playing && (
        <input
          id="volume" type="range" min="0" max="100" step="5" value={Math.round(volume * 100)} aria-label="Volume"
          style={{ '--at': `${volume * 100}%` } as React.CSSProperties}
          onChange={(e) => save({ on: true, volume: Number(e.target.value) / 100 })}
        />
      )}
    </div>
  )
}
