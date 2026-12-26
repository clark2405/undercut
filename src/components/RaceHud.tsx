import { type Clock, useTime } from '../clock'
import { batteriesOf } from '../engine/battery'
import { pitStopsOf } from '../engine/pitstops'
import type { Replay } from '../engine/replay'
import { pitText, surname } from '../format'
import { BatteryLine } from './Battery'

/** The followed car over the 3D view, with buttons to move up and down the running order. */
export function RaceHud({ replay, clock, car, onStep }: {
  replay: Replay
  clock: Clock
  car: number
  onStep: (by: -1 | 1) => void
}) {
  const t = useTime(clock)
  const row = replay.standings(t).find((s) => s.car === car)!
  const { speed, gear, throttle, brake } = replay.telemetry(car, t)
  const charge = row.status === 'running' ? batteriesOf(replay)?.at(car, t) : null
  const pits = row.status === 'pit' ? pitStopsOf(replay).status(car, t) : null
  const stopped = row.status === 'retired' ? 'Out of the race' : row.status === 'finished' ? 'Finished' : pits ? pitText(pits) : null

  return (
    <section className="hud" aria-label="Followed car">
      <header>
        <button id="car-ahead" onClick={() => onStep(-1)} aria-label="Follow the car ahead" title="Car ahead (W)">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 15l7-7 7 7" /></svg>
        </button>
        <p><b>{row.position}</b><i style={{ background: row.driver.color }} /><span>{surname(row.driver)}</span></p>
        <button id="car-behind" onClick={() => onStep(1)} aria-label="Follow the car behind" title="Car behind (S)">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 9l7 7 7-7" /></svg>
        </button>
      </header>
      {stopped ? <p className="stopped">{stopped}</p> : (
        <div className="dials">
          <p><b>{Math.round(speed)}</b> km/h</p>
          <p>Gear <b>{gear || 'N'}</b></p>
          <span className="pedal"><i className="thr" style={{ width: `${throttle}%` }} /></span>
          <span className="pedal"><i className="brk" style={{ width: brake ? '100%' : 0 }} /></span>
          {charge && <BatteryLine charge={charge} />}
        </div>
      )}
    </section>
  )
}
