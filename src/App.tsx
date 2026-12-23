import { useEffect, useMemo, useState } from 'react'
import { Clock, useTime } from './clock'
import { Controls } from './components/Controls'
import { DriverPanel } from './components/DriverPanel'
import { LapComparison } from './components/LapComparison'
import { Leaderboard } from './components/Leaderboard'
import { RacePicker } from './components/RacePicker'
import { Timeline } from './components/Timeline'
import { TrackMap } from './components/TrackMap'
import type { Replay } from './engine/replay'
import type { RaceSummary } from './engine/types'
import { eventText, NEUTRAL_NAME, surname } from './format'
import { useRace, useRaceIndex } from './useRace'

export function App() {
  const index = useRaceIndex()
  if (index.status === 'loading') return <p className="message">Loading the races…</p>
  if (index.status === 'error') return <Failed what="race list" message={index.message} />
  return <Races races={index.value} />
}

function Failed({ what, message }: { what: string; message: string }) {
  return <p className="message">The {what} could not be loaded: {message}. Reload to try again.</p>
}

/** The race lives in the URL hash, so any race can be linked to. */
function Races({ races }: { races: RaceSummary[] }) {
  const [hash, setHash] = useState(location.hash.slice(1))
  useEffect(() => {
    const onHash = () => setHash(location.hash.slice(1))
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])

  const current = races.find((r) => r.id === hash) ?? races[races.length - 1]
  const race = useRace(current.id)
  useEffect(() => {
    document.title = `${current.race} ${current.season} replay | Undercut`
  }, [current])

  return (
    <>
      <RacePicker races={races} current={current} onPick={(id) => (location.hash = id)} />
      {race.status === 'loading' && <p className="message">Loading the {current.race}…</p>}
      {race.status === 'error' && <Failed what="race" message={race.message} />}
      {race.status === 'ready' && <Viewer key={current.id} replay={race.value} />}
    </>
  )
}

function Headline({ replay, clock }: { replay: Replay; clock: Clock }) {
  const t = useTime(clock)
  const { meta } = replay
  const leader = replay.standings(t)[0]
  const latest = meta.events.filter((e) => e.t <= t && t - e.t < 90).at(-1)
  const neutral = replay.neutral(t)
  const text =
    leader.status === 'finished' ? `${surname(leader.driver)} finishes first`
    : latest ? eventText(latest, meta)
    : neutral ? NEUTRAL_NAME[neutral]
    : t < 20 ? 'Lights out' : `${surname(leader.driver)} leads`
  return (
    <div className="headline">
      <p>Lap <b>{replay.raceLap(t)}</b> of {meta.totalLaps}{replay.isRaining(t) && ', raining'}</p>
      <h1>{text}</h1>
    </div>
  )
}

function Moments({ replay, clock }: { replay: Replay; clock: Clock }) {
  const { meta } = replay
  const jump = (t: number) => {
    clock.seek(t)
    clock.play()
  }
  const finish = Math.min(...meta.drivers.map((d) => d.finish ?? Infinity))
  return (
    <nav className="moments" aria-label="Key moments">
      <button id="m-start" onClick={() => jump(0)}><span>Lap 1</span>Start</button>
      {meta.events.map((e, i) => (
        <button key={i} id={`m-${i}`} onClick={() => jump(e.t - (e.kind === 'lead' ? 15 : 5))}>
          <span>Lap {e.lap}</span>{eventText(e, meta)}
        </button>
      ))}
      <button id="m-finish" onClick={() => jump(finish - 20)}><span>Lap {meta.totalLaps}</span>Finish</button>
    </nav>
  )
}

function Viewer({ replay }: { replay: Replay }) {
  const clock = useMemo(() => new Clock(replay.duration), [replay])
  const [selected, setSelected] = useState<number | null>(null)
  const [rival, setRival] = useState<number | null>(null)
  const comparing = selected !== null && rival !== null
  const select = (car: number | null) => {
    setSelected(car)
    setRival(null)
  }

  useEffect(() => {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) clock.play()
    return clock.pause
  }, [clock])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, select, button, a')) return
      if (e.key === ' ') clock.toggle()
      else if (e.key === 'ArrowRight') clock.seek(clock.time + 10)
      else if (e.key === 'ArrowLeft') clock.seek(clock.time - 10)
      else return
      e.preventDefault()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [clock])

  return (
    <div className="app">
      <main className={comparing ? 'comparing' : ''}>
        <div className="stage">
          <TrackMap replay={replay} clock={clock} selected={selected} onSelect={select} />
          <Headline replay={replay} clock={clock} />
        </div>
        {comparing && (
          <LapComparison key={`${selected}-${rival}`} replay={replay} car={selected} rival={rival} onClose={() => setRival(null)} />
        )}
        <div className="deck">
          <Timeline replay={replay} clock={clock} />
          <Controls clock={clock} />
        </div>
        <Moments replay={replay} clock={clock} />
      </main>
      <aside>
        {selected !== null && (
          <DriverPanel replay={replay} clock={clock} car={selected} rival={rival} onCompare={setRival}
            onClose={() => select(null)} />
        )}
        <Leaderboard replay={replay} clock={clock} selected={selected} onSelect={select} />
        <footer>
          <p>
            {replay.meta.race}, {replay.meta.circuit}, {replay.meta.date}. This is the order on the road. Penalties and
            disqualifications decided after the finish are not applied, and red flag stoppages are skipped.
          </p>
          {replay.meta.estimated > 0.02 && (
            <p>
              GPS is missing or unusable for {Math.round(replay.meta.estimated * 100)}% of the laps in this race. Those cars are placed
              from their speed and sector times.
            </p>
          )}
          <p>
            Data from <a href="https://github.com/TracingInsights">TracingInsights</a>. An unofficial fan project, not
            connected with Formula 1 or any team.
          </p>
        </footer>
      </aside>
    </div>
  )
}
