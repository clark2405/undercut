import { useEffect, useRef, useState } from 'react'
import type { RaceSummary } from '../engine/types'
import { shortDate } from '../format'
import outlines from '../outlines.json'

export const outlineOf = (circuit: string): string => (outlines as Record<string, string>)[circuit] ?? ''

export function Outline({ circuit }: { circuit: string }) {
  return (
    <svg className="outline" viewBox="0 0 100 100" aria-hidden="true">
      <path d={outlineOf(circuit)} />
    </svg>
  )
}

const short = (race: string) => race.replace('Grand Prix', 'GP')

/** The race's name, or some other `label`, which opens every race of a season as a card. */
export function RacePicker({ races, current, label, onPick }: {
  races: RaceSummary[]
  current: RaceSummary
  label?: string
  onPick: (id: string) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [season, setSeason] = useState(current.season)
  const seasons = [...new Set(races.map((r) => r.season))].sort((a, b) => b - a)

  useEffect(() => setSeason(current.season), [current])

  const open = () => {
    setSeason(current.season)
    dialog.current!.showModal()
    dialog.current!.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' })
  }

  return (
    <>
      <button id="race" className="race-name" onClick={open} aria-haspopup="dialog">
        {!label && <Outline circuit={current.circuit} />}
        <span>{label ?? <><b>{short(current.race)}</b> <small>{current.season}</small></>}</span>
        <svg viewBox="0 0 24 24" width="18" height="18" className="line-icon" aria-hidden="true"><path d="M6 9.5l6 6 6-6" /></svg>
      </button>
      {/* A click on the dialog itself, not on anything in it, landed on the backdrop. */}
      <dialog ref={dialog} className="picker" aria-label="Choose a race" onClick={(e) => e.target === e.currentTarget && dialog.current!.close()}>
        <div>
          <header>
            <h2>Choose a race</h2>
            <div className="segments" role="group" aria-label="Season">
              {seasons.map((s) => (
                <button key={s} id={`season-${s}`} aria-pressed={s === season} onClick={() => setSeason(s)}>{s}</button>
              ))}
            </div>
            <button id="close-picker" className="icon" aria-label="Close" onClick={() => dialog.current!.close()}>
              <svg viewBox="0 0 24 24" width="20" height="20" className="line-icon" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </header>
          <div className="cards">
            {races.filter((r) => r.season === season).map((r) => (
              <button key={r.id} id={`race-${r.id}`} aria-current={r.id === current.id || undefined}
                onClick={() => {
                  dialog.current!.close()
                  onPick(r.id)
                }}>
                <Outline circuit={r.circuit} />
                <b>{short(r.race)}</b>
                <span>Round {r.round}, {shortDate(r.date)}</span>
              </button>
            ))}
          </div>
        </div>
      </dialog>
    </>
  )
}
