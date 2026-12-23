import { type CSSProperties, lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Clock, useTime } from './clock'
import { About } from './components/About'
import { PlayButton, RaceTime, Speed } from './components/Controls'
import { DriverPanel } from './components/DriverPanel'
import { LapComparison } from './components/LapComparison'
import { Leaderboard } from './components/Leaderboard'
import { RaceHud } from './components/RaceHud'
import { RacePicker } from './components/RacePicker'
import { Timeline } from './components/Timeline'
import { TrackMap } from './components/TrackMap'
import { ViewBar, VIEWS } from './components/ViewBar'
import type { Replay } from './engine/replay'
import type { RaceEvent, RaceSummary } from './engine/types'
import { eventText, NEUTRAL_NAME, surname } from './format'
import type { View } from './three/cameras'
import { useRace, useRaceIndex } from './useRace'

const Race3D = lazy(() => import('./components/Race3D'))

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
  const [view, setView] = useState<View>('map')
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
    <div className={view === 'map' ? 'shell' : 'shell in3d'}>
      <header className="top">
        <div className="brand">
          <b>Undercut</b>
          <RacePicker races={races} current={current} onPick={(id) => (location.hash = id)} />
        </div>
        <ViewBar view={view} onView={setView} />
        <About race={current} />
      </header>
      {race.status === 'loading' && <p className="message">Loading the {current.race}…</p>}
      {race.status === 'error' && <Failed what="race" message={race.message} />}
      {race.status === 'ready' && <Viewer key={current.id} replay={race.value} view={view} onView={setView} />}
    </div>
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
      <h1>{text}</h1>
      {replay.isRaining(t) && <p>Raining</p>}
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
  const color = (e: RaceEvent) => meta.drivers.find((d) => d.code === e.code)?.color
  return (
    <nav className="moments" aria-label="Key moments">
      <button id="m-start" onClick={() => jump(0)}><small>L1</small>Start</button>
      {meta.events.map((e, i) => (
        <button key={i} id={`m-${i}`} onClick={() => jump(e.t - (e.kind === 'lead' ? 15 : 5))}>
          <i className={e.kind} style={{ '--team': color(e) } as CSSProperties} /><small>L{e.lap}</small>{eventText(e, meta)}
        </button>
      ))}
      <button id="m-finish" onClick={() => jump(finish - 20)}><small>L{meta.totalLaps}</small>Finish</button>
    </nav>
  )
}

/** The same clock, but calling back about 12 times a second. Plenty for a small map. */
function unhurried(clock: Clock): Clock {
  return Object.assign(Object.create(clock) as Clock, {
    onFrame: (fn: () => void) => {
      let last = 0
      return clock.onFrame(() => {
        const now = performance.now()
        if (clock.playing && now - last < 80) return
        last = now
        fn()
      })
    },
  })
}

function Viewer({ replay, view, onView }: { replay: Replay; view: View; onView: (view: View) => void }) {
  const clock = useMemo(() => new Clock(replay.duration), [replay])
  const slowClock = useMemo(() => unhurried(clock), [clock])
  const [selected, setSelected] = useState<number | null>(null)
  const in3D = view !== 'map'
  const followed = selected ?? replay.standings(clock.time)[0].car
  const [rival, setRival] = useState<number | null>(null)
  const comparing = selected !== null && rival !== null
  const select = (car: number | null) => {
    setSelected(car)
    setRival(null)
  }
  const step = (by: -1 | 1) => {
    const order = replay.standings(clock.time)
    const next = order[order.findIndex((s) => s.car === (selected ?? order[0].car)) + by]
    if (next) select(next.car)
  }

  useEffect(() => {
    // A real lap from behind a car only makes sense at real speed.
    if (!in3D) return
    const before = clock.speed
    clock.setSpeed(1)
    return () => clock.setSpeed(before)
  }, [in3D, clock])

  useEffect(() => {
    if (in3D) setSelected((car) => car ?? replay.standings(clock.time)[0].car)
  }, [in3D, replay, clock])

  useEffect(() => {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) clock.play()
    return clock.pause
  }, [clock])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      const typing = e.target instanceof HTMLElement && e.target.closest('select, dialog')
      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const at = VIEWS.findIndex((v) => v.id === view)
        if (key === 'v') return onView(VIEWS[(at + 1) % VIEWS.length].id)
        if (key === 'w') return step(-1)
        if (key === 's') return step(1)
      }
      if (e.target instanceof HTMLElement && e.target.closest('input, select, button, a, dialog')) return
      if (e.key === ' ') clock.toggle()
      else if (e.key === 'ArrowRight') clock.seek(clock.time + 10)
      else if (e.key === 'ArrowLeft') clock.seek(clock.time - 10)
      else return
      e.preventDefault()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  const compare = (car: number | null) => {
    setSelected(selected ?? replay.standings(clock.time)[0].car)
    setRival(car)
  }

  return (
    <div className={['app', comparing && 'comparing', selected !== null && 'following'].filter(Boolean).join(' ')}>
      <main className="stage">
        {in3D ? (
          <>
            <Suspense fallback={<p className="race3d">Loading the 3D view…</p>}>
              <Race3D replay={replay} clock={clock} view={view} car={followed} onSelect={select} onMap={() => onView('map')} />
            </Suspense>
            <div className="minimap">
              <TrackMap mini replay={replay} clock={slowClock} selected={followed} onSelect={(car) => car !== null && select(car)} />
            </div>
            <RaceHud replay={replay} clock={clock} car={followed} onStep={step} />
          </>
        ) : (
          <TrackMap replay={replay} clock={clock} selected={selected} onSelect={select} tight={comparing} />
        )}
        <Headline replay={replay} clock={clock} />
      </main>
      <div className="deck">
        <PlayButton clock={clock} />
        <RaceTime clock={clock} />
        <Timeline replay={replay} clock={clock} />
        <Speed clock={clock} />
      </div>
      <Moments replay={replay} clock={clock} />
      {comparing && (
        <LapComparison key={`${selected}-${rival}`} replay={replay} car={selected} rival={rival} onClose={() => setRival(null)} />
      )}
      <Panel replay={replay} clock={clock} selected={selected} rival={rival} onCompare={compare} onStep={step} onClose={() => select(null)} />
      <Leaderboard replay={replay} clock={clock} selected={selected} onSelect={select} />
    </div>
  )
}

/** Follows the leader until someone is picked, so it has to track the clock itself. */
function Panel({ selected, ...props }: { selected: number | null } & Omit<Parameters<typeof DriverPanel>[0], 'car' | 'following'>) {
  const t = useTime(props.clock)
  const car = selected ?? props.replay.standings(t)[0].car
  return <DriverPanel {...props} car={car} following={selected !== null} />
}
