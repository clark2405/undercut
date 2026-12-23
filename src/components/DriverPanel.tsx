import { type Clock, useTime } from '../clock'
import type { Replay } from '../engine/replay'
import type { Lap } from '../engine/types'
import { lapTime, TYRE_NAME } from '../format'

function stints(laps: Lap[]) {
  const out: { tyre: Lap['tyre']; from: number; count: number }[] = []
  laps.forEach((l, i) => {
    const prev = out[out.length - 1]
    if (prev && laps[i - 1].stint === l.stint) prev.count++
    else out.push({ tyre: l.tyre, from: i, count: 1 })
  })
  return out
}

export function DriverPanel({ replay, clock, car, onClose }: {
  replay: Replay
  clock: Clock
  car: number
  onClose: () => void
}) {
  const t = useTime(clock)
  const d = replay.meta.drivers[car]
  const tel = replay.telemetry(car, t)
  const status = replay.status(car, t)
  const live = status === 'running' || status === 'pit'
  const done = d.laps.filter((l) => l.end <= t)
  const last = done[done.length - 1]
  const timed = done.filter((l) => l.time !== null).map((l) => l.time!)
  const total = replay.meta.totalLaps

  return (
    <section className="driver" aria-label={`${d.name} telemetry`}>
      <header>
        <i style={{ background: d.color }} />
        <div>
          <h2>{d.name}</h2>
          <p>{d.team}</p>
        </div>
        <button id="unfollow" onClick={onClose}>Stop following</button>
      </header>
      <dl>
        <div><dt>Speed</dt><dd>{live ? Math.round(tel.speed) : 0}<small> km/h</small></dd></div>
        <div><dt>Gear</dt><dd>{live && tel.gear ? tel.gear : 'N'}</dd></div>
        <div><dt>Last lap</dt><dd>{last ? lapTime(last.time) : '–'}</dd></div>
        <div><dt>Best lap</dt><dd>{timed.length ? lapTime(Math.min(...timed)) : '–'}</dd></div>
      </dl>
      <div className="pedals">
        <span>Throttle</span>
        <div className="bar"><i className="thr" style={{ width: `${live ? tel.throttle : 0}%` }} /></div>
        <span>Brake</span>
        <div className="bar"><i className="brk" style={{ width: live && tel.brake ? '100%' : 0 }} /></div>
      </div>
      <div className="stints" role="img"
        aria-label={stints(d.laps).map((s) => `${TYRE_NAME[s.tyre]} for ${s.count} laps`).join(', ')}>
        {stints(d.laps).map((s) => (
          <span key={s.from} className={`tyre ${s.tyre === '?' ? 'U' : s.tyre}`} style={{ width: `${(s.count / total) * 100}%` }}>
            {s.count > 2 && s.count}
          </span>
        ))}
        <b style={{ left: `${Math.min(Math.max(replay.progress(car, t) / total, 0), 1) * 100}%` }} />
      </div>
      <p className="note">Laps on each set of tyres</p>
    </section>
  )
}
