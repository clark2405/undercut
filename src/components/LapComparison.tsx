import { useEffect, useMemo, useRef, useState } from 'react'
import { comparableLaps, cornerPositions, fastest, type LapOption, POINTS, timeBehind, traceLap } from '../engine/compare'
import type { Replay } from '../engine/replay'
import { lapTime, surname } from '../format'

const path = (values: number[], y: (v: number) => number) =>
  values.map((v, i) => `${i ? 'L' : 'M'}${i} ${y(v).toFixed(2)}`).join('')

function LapSelect({ id, name, laps, value, onChange }: {
  id: string
  name: string
  laps: LapOption[]
  value: LapOption
  onChange: (lap: LapOption) => void
}) {
  const best = fastest(laps)
  return (
    <label className={id}>
      <span>{name}</span>
      <select id={id} value={value.lap} onChange={(e) => onChange(laps.find((l) => l.lap === Number(e.target.value))!)}>
        {laps.map((l) => (
          <option key={l.lap} value={l.lap}>Lap {l.lap}, {lapTime(l.time)}{l === best && ' (best)'}</option>
        ))}
      </select>
    </label>
  )
}

/** Two laps laid over each other by place on track: speed above, time gap below. */
export function LapComparison({ replay, car, rival, onClose }: {
  replay: Replay
  car: number
  rival: number
  onClose: () => void
}) {
  const [a, b] = [replay.meta.drivers[car], replay.meta.drivers[rival]]
  const lapsA = useMemo(() => comparableLaps(replay, car), [replay, car])
  const lapsB = useMemo(() => comparableLaps(replay, rival), [replay, rival])
  const [lapA, setLapA] = useState(() => fastest(lapsA))
  const [lapB, setLapB] = useState(() => fastest(lapsB))
  const [point, setPoint] = useState<number | null>(null)

  // The picker sits below the chart on a phone, so bring the chart into view.
  const section = useRef<HTMLElement>(null)
  useEffect(() => {
    section.current!.scrollIntoView({ block: 'nearest' })
  }, [])

  const corners = useMemo(() => cornerPositions(replay.meta), [replay])
  const { first, second, behind } = useMemo(() => {
    const first = traceLap(replay, car, lapA)
    const second = traceLap(replay, rival, lapB)
    return { first, second, behind: timeBehind(first, second) }
  }, [replay, car, rival, lapA, lapB])

  const top = Math.max(300, ...first.speed, ...second.speed) + 10
  const speedY = (v: number) => 100 - (v / top) * 100
  const reach = Math.max(0.1, ...behind.map(Math.abs)) * 1.1
  const gapY = (v: number) => 50 - (v / reach) * 50

  const diff = lapB.time - lapA.time
  const summary = Math.abs(diff) < 0.0005
    ? 'Both laps took the same time'
    : `${surname(diff > 0 ? a : b)}’s lap is ${Math.abs(diff).toFixed(3)} s faster`

  const gapAt = (i: number) => {
    const v = behind[i]
    return Math.abs(v) < 0.005 ? 'level' : `${(v > 0 ? a : b).code} ahead by ${Math.abs(v).toFixed(2)} s`
  }
  const placeAt = (i: number) => {
    const passed = corners.filter((c) => c.at <= i / POINTS).at(-1)
    return passed ? `After turn ${passed.n}` : 'After the start line'
  }
  const readAt = (i: number) =>
    `${placeAt(i)}: ${a.code} ${Math.round(first.speed[i])} km/h, ${b.code} ${Math.round(second.speed[i])} km/h, ${gapAt(i)}`

  const follow = (e: React.PointerEvent) => {
    const box = e.currentTarget.getBoundingClientRect()
    const f = (e.clientX - box.left) / box.width
    setPoint(Math.round(Math.min(Math.max(f, 0), 1) * POINTS))
  }

  // Numbers that would overlap are dropped, and more of them on a narrow screen.
  let shown = -1
  let shownNarrow = -1
  const labels = corners.flatMap((c) => {
    if (c.at - shown < 0.022) return []
    shown = c.at
    const roomy = c.at - shownNarrow >= 0.06
    if (roomy) shownNarrow = c.at
    return [{ ...c, roomy }]
  })

  return (
    <section ref={section} className="compare" aria-label={`Lap comparison, ${a.name} and ${b.name}`}>
      <header>
        <h2>{summary}</h2>
        <button id="close-compare" onClick={onClose}>Close comparison</button>
      </header>
      <div className="laps">
        <LapSelect id="lap-a" name={surname(a)} laps={lapsA} value={lapA} onChange={setLapA} />
        <LapSelect id="lap-b" name={surname(b)} laps={lapsB} value={lapB} onChange={setLapB} />
      </div>
      <div className="plots" onPointerMove={follow} onPointerDown={follow} onPointerLeave={() => setPoint(null)}>
        <div className="plot speeds" aria-hidden="true">
          {[100, 200, 300].map((v) => (
            <span key={v} className="grid" style={{ top: `${speedY(v)}%` }}><b>{v}</b></span>
          ))}
          <span className="grid" style={{ top: '100%' }}><b>km/h</b></span>
          <svg viewBox={`0 0 ${POINTS} 100`} preserveAspectRatio="none">
            <path className="b" d={path(second.speed, speedY)} />
            <path className="a" d={path(first.speed, speedY)} />
          </svg>
        </div>
        <div className="turns" aria-hidden="true">
          {labels.map((c) => (
            <span key={c.n} className={c.roomy ? '' : 'tight'} style={{ left: `${c.at * 100}%` }}>{c.n}</span>
          ))}
        </div>
        <div className="plot gaps" aria-hidden="true">
          <span className="grid" style={{ top: '50%' }} />
          <span className="side">{a.code} ahead, up to {Math.max(0, ...behind).toFixed(2)} s</span>
          <span className="side low">{b.code} ahead, up to {Math.max(0, ...behind.map((v) => -v)).toFixed(2)} s</span>
          <svg viewBox={`0 0 ${POINTS} 100`} preserveAspectRatio="none">
            <path className="gap-line" d={path(behind, gapY)} />
          </svg>
        </div>
        {point !== null && <i className="cross" style={{ left: `${(point / POINTS) * 100}%` }} aria-hidden="true" />}
        <input type="range" id="lap-point" min={0} max={POINTS} step={1} value={point ?? 0} aria-label="Place on the lap"
          aria-valuetext={readAt(point ?? 0)} onChange={(e) => setPoint(Number(e.target.value))} onBlur={() => setPoint(null)} />
      </div>
      <p className="read">
        {point === null ? 'Speed by turn, with the time gap below. Point at the chart for exact values.' : readAt(point)}
      </p>
    </section>
  )
}
