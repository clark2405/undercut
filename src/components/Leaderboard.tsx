import { useState } from 'react'
import { type Clock, useTime } from '../clock'
import type { Replay } from '../engine/replay'
import { gapText, surname, TYRE_NAME } from '../format'

interface Props {
  replay: Replay
  clock: Clock
  selected: number | null
  onSelect: (car: number | null) => void
}

const ROW = 44

export function Leaderboard({ replay, clock, selected, onSelect }: Props) {
  const t = useTime(clock)
  const [mode, setMode] = useState<'gap' | 'interval'>('gap')
  const rows = replay.standings(t)
  // Keep DOM order fixed and move rows with transforms, so overtakes animate.
  const stable = [...rows].sort((a, b) => a.car - b.car)

  return (
    <section className="board" aria-label="Running order">
      <header>
        <h2>Running order</h2>
        <button id="gap-mode" onClick={() => setMode(mode === 'gap' ? 'interval' : 'gap')}>
          {mode === 'gap' ? 'Gap to leader' : 'Gap to car ahead'}
        </button>
      </header>
      <div className="rows" style={{ height: rows.length * ROW }}>
        {stable.map((r) => (
          <button key={r.car} id={`car-${r.driver.code}`} className={`row ${r.status}`} aria-pressed={r.car === selected}
            aria-label={`Position ${r.position}, ${r.driver.name}, ${TYRE_NAME[r.tyre.tyre]} tyres ${r.tyre.age} laps old, ${gapText(r, mode)}`}
            style={{ transform: `translateY(${(r.position - 1) * ROW}px)`, height: ROW }}
            onClick={() => onSelect(r.car === selected ? null : r.car)}>
            <span className="pos">{r.position}</span>
            <i style={{ background: r.driver.color }} />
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
    </section>
  )
}
