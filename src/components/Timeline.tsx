import { useMemo } from 'react'
import { type Clock, useTime } from '../clock'
import type { Replay } from '../engine/replay'
import { clockTime } from '../format'

export function Timeline({ replay, clock }: { replay: Replay; clock: Clock }) {
  const t = useTime(clock)
  const pct = (v: number) => `${(v / replay.duration) * 100}%`
  const stints = useMemo(() => replay.leaderStints(), [replay])

  return (
    <div className="timeline">
      <div className="strip" aria-hidden="true">
        {stints.map((s) => (
          <span key={s.from} style={{ left: pct(s.from), width: pct(s.to - s.from), background: s.driver.color }}>
            {(s.to - s.from) / replay.duration > 0.1 && s.driver.code}
          </span>
        ))}
      </div>
      <div className="rain" aria-hidden="true">
        {replay.meta.rain.map(([a, b]) => (
          <span key={a} style={{ left: pct(a), width: pct(b - a) }}>{(b - a) / replay.duration > 0.12 && 'Rain'}</span>
        ))}
        {replay.meta.neutral.map((n) => (
          <i key={n.from} className={n.kind} style={{ left: pct(n.from), width: pct(n.to - n.from) }} />
        ))}
      </div>
      <i className="head" style={{ left: pct(t) }} aria-hidden="true" />
      <input type="range" id="scrub" min={0} max={replay.duration} step={1} value={t}
        aria-label="Race time" aria-valuetext={`${clockTime(t)}, lap ${replay.raceLap(t)}`}
        onChange={(e) => clock.seek(Number(e.target.value))} />
    </div>
  )
}
