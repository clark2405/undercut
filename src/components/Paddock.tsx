import './Paddock.css'
import { type ReactNode, useEffect, useState } from 'react'
import type { Replay } from '../engine/replay'
import type { RaceMeta, RaceSummary } from '../engine/types'
import { shortDate } from '../format'
import type { Special } from '../three/liveries'
import { Outline } from './RacePicker'

/** What the rain did, in a few words. */
export function weather({ rain }: Pick<RaceMeta, 'rain'>): string {
  if (!rain.length) return 'Dry'
  return rain[0][0] < 60 ? 'Rain at the start' : 'Rain later on'
}

/** Where the site opens: the race to come, a way to another one, and the button that starts it. */
export function Paddock({ race, replay, ready, picker, views, onStart }: {
  race: RaceSummary
  replay: Replay | null
  /** False while the circuit is still being built. */
  ready: boolean
  picker: ReactNode
  views: ReactNode
  onStart: () => void
}) {
  const [specials, setSpecials] = useState<Special[]>([])
  useEffect(() => {
    let live = true
    setSpecials([])
    // The same file the 3D cars need, so it is loaded anyway.
    void import('../three/liveries').then(({ SPECIALS }) => live && setSpecials(SPECIALS.filter((s) => s.races.includes(race.id))), () => {})
    return () => void (live = false)
  }, [race.id])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !ready) return
      if (e.target instanceof HTMLElement && e.target.closest('button, a, input, select, dialog, [popover]')) return
      e.preventDefault()
      onStart()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  const meta = replay?.meta
  const color = (s: Special) => meta?.drivers.find((d) => d.team === s.team)?.color
  return (
    <section className="paddock" aria-labelledby="paddock-race">
      <div className="paddock-text">
        <header>
          <div>
            <p>Round {race.round} of {race.season}</p>
            <h1 id="paddock-race">{race.race}</h1>
          </div>
          <Outline circuit={race.circuit} />
        </header>
        {picker}
        <dl>
          <div><dt>Circuit</dt><dd>{race.circuit}</dd></div>
          <div><dt>Date</dt><dd>{shortDate(race.date)} {race.season}</dd></div>
          <div><dt>Laps</dt><dd>{meta ? <>{meta.totalLaps} <small>× {(meta.lapLength / 1000).toFixed(1)} km</small></> : '\u2013'}</dd></div>
          <div><dt>Weather</dt><dd>{meta ? weather(meta) : '\u2013'}</dd></div>
        </dl>
        {specials.length > 0 && (
          <div className="specials">
            <h2>Special liveries</h2>
            <ul>
              {specials.map((s, i) => (
                <li key={i} style={{ '--team': color(s) } as React.CSSProperties}>
                  <b>{s.team}{s.drivers && `, ${s.drivers.join(' and ')}`}</b> {s.note}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <footer>
        <div className="from"><span id="watch-from">Watch from</span>{views}</div>
        <button id="start-race" className="start" disabled={!ready} onClick={onStart}>
          {ready ? 'Start race' : `Building ${race.circuit}\u2026`}
        </button>
      </footer>
    </section>
  )
}
