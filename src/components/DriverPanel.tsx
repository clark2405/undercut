import { type CSSProperties, useMemo } from 'react'
import { type Clock, useTime } from '../clock'
import { batteriesOf } from '../engine/battery'
import { comparableLaps } from '../engine/compare'
import { pitStopsOf, stood } from '../engine/pitstops'
import type { Replay } from '../engine/replay'
import type { Lap } from '../engine/types'
import { lapTime, pitText, stoodText, TYRE_NAME } from '../format'
import { Battery } from './Battery'
import { Dial } from './Dial'

function stints(laps: Lap[]) {
  const out: { tyre: Lap['tyre']; from: number; count: number }[] = []
  laps.forEach((l, i) => {
    const prev = out[out.length - 1]
    if (prev && laps[i - 1].stint === l.stint) prev.count++
    else out.push({ tyre: l.tyre, from: i, count: 1 })
  })
  return out
}

/** Live telemetry for the followed car, or for the race leader when nobody is followed. */
export function DriverPanel({ replay, clock, car, following, rival, onCompare, onStep, onClose }: {
  replay: Replay
  clock: Clock
  car: number
  following: boolean
  rival: number | null
  onCompare: (car: number | null) => void
  onStep: (by: -1 | 1) => void
  onClose: () => void
}) {
  const t = useTime(clock)
  const d = replay.meta.drivers[car]
  const tel = replay.telemetry(car, t)
  const status = replay.status(car, t)
  const live = status === 'running' || status === 'pit'
  const charge = live ? batteriesOf(replay)?.at(car, t) : null
  const done = d.laps.filter((l) => l.end <= t)
  const last = done[done.length - 1]
  const timed = done.filter((l) => l.time !== null).map((l) => l.time!)
  const total = replay.meta.totalLaps
  const pits = pitStopsOf(replay)
  const inPits = pits.status(car, t)
  const visits = pits.stops[car].filter((s) => s.kind === 'stop' && !s.red && s.enter > 0)
  const comparable = useMemo(
    () => new Set(replay.meta.drivers.flatMap((_, i) => (comparableLaps(replay, i).length ? [i] : []))),
    [replay],
  )

  return (
    <section className="driver" aria-label={`${d.name} telemetry`} style={{ '--team': d.color } as CSSProperties}>
      <header>
        <b className="number">{d.number}</b>
        <div>
          <h2>{d.name}</h2>
          <p>{status === 'pit' && inPits ? pitText(inPits) : following ? d.team : `Race leader, ${d.team}`}</p>
        </div>
        {following && (
          <button id="unfollow" className="icon" onClick={onClose} aria-label="Stop following" title="Stop following">
            <svg viewBox="0 0 24 24" width="18" height="18" className="line-icon" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        )}
      </header>
      <div className="live">
        <button id="panel-ahead" className="icon" onClick={() => onStep(-1)} aria-label="Follow the car ahead" title="Car ahead (W)">
          <svg viewBox="0 0 24 24" width="20" height="20" className="line-icon" aria-hidden="true"><path d="M14.5 6l-6 6 6 6" /></svg>
        </button>
        <Dial telemetry={live ? tel : null} />
        <button id="panel-behind" className="icon" onClick={() => onStep(1)} aria-label="Follow the car behind" title="Car behind (S)">
          <svg viewBox="0 0 24 24" width="20" height="20" className="line-icon" aria-hidden="true"><path d="M9.5 6l6 6-6 6" /></svg>
        </button>
      </div>
      {charge && <Battery charge={charge} />}
      <dl>
        <div><dt>Last lap</dt><dd>{last ? lapTime(last.time) : '–'}</dd></div>
        <div><dt>Best lap</dt><dd>{timed.length ? lapTime(Math.min(...timed)) : '–'}</dd></div>
      </dl>
      <h3>Laps on each set of tyres</h3>
      <div className="stints" role="img"
        aria-label={stints(d.laps).map((s) => `${TYRE_NAME[s.tyre]} for ${s.count} laps`).join(', ')}>
        {stints(d.laps).map((s) => (
          <span key={s.from} className={`tyre ${s.tyre === '?' ? 'U' : s.tyre}`} style={{ width: `${(s.count / total) * 100}%` }}>
            {s.count > 2 && s.count}
          </span>
        ))}
        <b style={{ left: `${Math.min(Math.max(replay.progress(car, t) / total, 0), 1) * 100}%` }} />
      </div>
      {visits.length > 0 && (
        <div className="visits" role="group" aria-label="Pit stops">
          <span>Pit stops</span>
          {visits.map((s) => {
            const lap = d.laps.findIndex((l) => l.end > s.enter) + 1 || total
            const still = stood(s)
            const time = still === null ? null : stoodText(still)
            return (
              <button key={s.enter} id={`stop-${lap}`} title="Watch this stop" aria-label={`Watch the stop on lap ${lap}${time ? `, ${time}` : ''}`}
                onClick={() => clock.seek((s.box?.from ?? s.enter + 4) - 4)}>
                <small>L{lap}</small>{time}
              </button>
            )
          })}
        </div>
      )}
      {comparable.has(car) && (
        <label className="versus">
          <span>Compare laps with</span>
          <select id="rival" value={rival ?? ''} onChange={(e) => onCompare(e.target.value === '' ? null : Number(e.target.value))}>
            <option value="">Pick a driver</option>
            {replay.meta.drivers.map((o, i) => i !== car && comparable.has(i) && (
              <option key={o.code} value={i}>{o.name}</option>
            ))}
          </select>
        </label>
      )}
    </section>
  )
}
