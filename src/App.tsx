import { useEffect, useMemo, useState } from 'react'
import { Clock, useTime } from './clock'
import { Controls } from './components/Controls'
import { DriverPanel } from './components/DriverPanel'
import { Leaderboard } from './components/Leaderboard'
import { Timeline } from './components/Timeline'
import { TrackMap } from './components/TrackMap'
import type { Replay } from './engine/replay'
import { eventText, surname } from './format'
import { useRace } from './useRace'

export function App() {
  const race = useRace('silverstone-2024')
  if (race.status === 'loading') return <p className="message">Loading the race…</p>
  if (race.status === 'error') {
    return <p className="message">The race could not be loaded: {race.message}. Reload to try again.</p>
  }
  return <Viewer replay={race.replay} />
}

function Headline({ replay, clock }: { replay: Replay; clock: Clock }) {
  const t = useTime(clock)
  const { meta } = replay
  const leader = replay.standings(t)[0]
  const lap = Math.min(Math.floor(leader.progress) + 1, meta.totalLaps)
  const latest = meta.events.filter((e) => e.t <= t && t - e.t < 90).at(-1)
  const text =
    leader.status === 'finished' ? `${surname(leader.driver)} wins`
    : latest ? eventText(latest, meta)
    : t < 20 ? 'Lights out' : `${surname(leader.driver)} leads`
  return (
    <div className="headline">
      <p>Lap <b>{lap}</b> of {meta.totalLaps}{replay.isRaining(t) && ', raining'}</p>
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
      {meta.events.map((e) => (
        <button key={e.t} id={`m-${Math.round(e.t)}`} onClick={() => jump(e.t - (e.kind === 'lead' ? 15 : 5))}>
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

  useEffect(() => {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) clock.play()
    return clock.pause
  }, [clock])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, button, a')) return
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
      <main>
        <div className="stage">
          <TrackMap replay={replay} clock={clock} selected={selected} onSelect={setSelected} />
          <Headline replay={replay} clock={clock} />
        </div>
        <div className="deck">
          <Timeline replay={replay} clock={clock} />
          <Controls clock={clock} />
        </div>
        <Moments replay={replay} clock={clock} />
      </main>
      <aside>
        {selected !== null && (
          <DriverPanel replay={replay} clock={clock} car={selected} onClose={() => setSelected(null)} />
        )}
        <Leaderboard replay={replay} clock={clock} selected={selected} onSelect={setSelected} />
        <footer>
          <p>
            <b>Undercut</b>, {replay.meta.race} at {replay.meta.circuit}. Data from{' '}
            <a href="https://github.com/TracingInsights/2024">TracingInsights</a>. An unofficial fan project, not
            connected with Formula 1 or any team.
          </p>
        </footer>
      </aside>
    </div>
  )
}
