import { type CSSProperties, useState } from 'react'
import { type Clock, useTime } from '../clock'
import type { Replay } from '../engine/replay'
import { gapText, surname, TYRE_NAME } from '../format'

interface Props {
  replay: Replay
  clock: Clock
  selected: number | null
  onSelect: (car: number | null) => void
}

export function Leaderboard({ replay, clock, selected, onSelect }: Props) {
  const t = useTime(clock)
  const [mode, setMode] = useState<'gap' | 'interval'>('gap')
  const rows = replay.standings(t)
  // Keep DOM order fixed and move rows with transforms, so overtakes animate.
  const stable = [...rows].sort((a, b) => a.car - b.car)

  return (
    <section className="board" aria-label="Running order">
      <header>
        <h2>Lap <b>{replay.raceLap(t)}</b><small>/{replay.meta.totalLaps}</small></h2>
        <div className="segments" role="group" aria-label="Gaps">
          <button id="gap-leader" aria-pressed={mode === 'gap'} onClick={() => setMode('gap')}>To leader</button>
          <button id="gap-ahead" aria-pressed={mode === 'interval'} onClick={() => setMode('interval')}>To next</button>
        </div>
      </header>
      <div className="rows" style={{ '--count': rows.length } as CSSProperties}>
        {stable.map((r) => (
          <button key={r.car} id={`car-${r.driver.code}`} className={`row ${r.status}`} aria-pressed={r.car === selected}
            aria-label={`Position ${r.position}, ${r.driver.name}, ${TYRE_NAME[r.tyre.tyre]} tyres ${r.tyre.age} laps old, ${gapText(r, mode)}`}
            style={{ '--at': r.position - 1, '--team': r.driver.color } as CSSProperties}
            onClick={() => onSelect(r.car === selected ? null : r.car)}>
            <span className="pos">{r.position}</span>
            <i />
            <span className="who">{surname(r.driver)}</span>
            {r.status === 'pit' && <span className="tag">Pit</span>}
            <span className={`tyre ${r.tyre.tyre === '?' ? 'U' : r.tyre.tyre}`}>{r.tyre.tyre}</span>
            <span className="age">{r.tyre.age}</span>
            <span className="gap">{gapText(r, mode)}</span>
          </button>
        ))}
      </div>
      {replay.meta.dns.length > 0 && (
        <p className="note">Did not start: {replay.meta.dns.map(surname).join(', ')}</p>
      )}
      {replay.meta.estimated > 0.02 && (
        <p className="note">
          GPS is missing or unusable for {Math.round(replay.meta.estimated * 100)}% of the laps in this race. Those cars are
          placed from {replay.meta.borrowed ? 'the official lap and sector times' : 'their speed and sector times'}.
        </p>
      )}
      {replay.meta.borrowed && (
        <p className="note">
          The speeds recorded at this race are unusable too. Speed, gear and pedals show what cars usually did here in{' '}
          {replay.meta.borrowed}.
        </p>
      )}
    </section>
  )
}
