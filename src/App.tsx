import { type CSSProperties, lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { Clock, useTime } from './clock'
import { About } from './components/About'
import { PlayButton, RaceTime, Speed } from './components/Controls'
import { Cards } from './components/Cards'
import { DriverPanel } from './components/DriverPanel'
import { Loading } from './components/Loading'
import { LapComparison } from './components/LapComparison'
import { Leaderboard } from './components/Leaderboard'
import { Paddock } from './components/Paddock'
import { RaceHud } from './components/RaceHud'
import { RacePicker } from './components/RacePicker'
import { Sound, soundForStart } from './components/Sound'
import { StartLights } from './components/StartLights'
import { Timeline } from './components/Timeline'
import { TrackMap } from './components/TrackMap'
import { ViewBar, VIEWS } from './components/ViewBar'
import type { Replay } from './engine/replay'
import type { RaceEvent, RaceSummary } from './engine/types'
import { eventText, NEUTRAL_NAME, surname } from './format'
import { Countdown, filmOf, type Phase, Rerun, startKind } from './start'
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

const VIEW_KEY = 'undercut-view'
/** The view someone chose last time, if any. */
function savedView(): View | null {
  try {
    return VIEWS.find((v) => v.id === localStorage.getItem(VIEW_KEY))?.id ?? null
  } catch {
    return null
  }
}

/** The race lives in the URL hash, so any race can be linked to. Each one opens in its paddock. */
function Races({ races }: { races: RaceSummary[] }) {
  const [hash, setHash] = useState(location.hash.slice(1))
  const [chosen, setChosen] = useState(savedView)
  /** True when this browser turned out not to draw in 3D. */
  const [flat, setFlat] = useState(false)
  const [now, setNow] = useState<{ id: string; phase: Phase; ready: boolean }>({ id: '', phase: 'paddock', ready: false })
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

  const { id } = current
  const { phase, ready } = now.id === id ? now : { phase: 'paddock' as const, ready: false }
  const setPhase = useCallback((phase: Phase) => {
    setNow((n) => ({ id, phase, ready: n.id === id && n.ready }))
    if (phase !== 'race') scrollTo(0, 0)
  }, [id])
  const onReady = useCallback((drawn: boolean) => {
    setNow((n) => ({ id, phase: n.id === id ? n.phase : 'paddock', ready: true }))
    if (!drawn) setFlat(true)
  }, [id])
  const view = chosen ?? (flat ? 'map' : 'tv')
  const setView = (view: View) => {
    setChosen(view)
    try {
      localStorage.setItem(VIEW_KEY, view)
    } catch { /* Private windows may refuse. The choice then lasts until the page is closed. */ }
  }
  const pick = (id: string) => (location.hash = id)

  const opening = phase === 'paddock'
  const in3D = opening ? !flat : view !== 'map'
  const views = <ViewBar view={view} onView={setView} />
  return (
    <div className={['shell', in3D && 'in3d', opening && 'opening'].filter(Boolean).join(' ')}>
      <header className="top">
        <div className="brand">
          {opening ? <b>Undercut</b> : (
            <>
              <button id="to-paddock" className="home" aria-label="Undercut, back to the paddock" title="Back to the paddock" onClick={() => setPhase('paddock')}>
                <svg viewBox="0 0 24 24" width="20" height="20" className="line-icon" aria-hidden="true"><path d="M14.5 5.5L8 12l6.5 6.5" /></svg>
                <b>Undercut</b>
              </button>
              <RacePicker races={races} current={current} onPick={pick} />
            </>
          )}
        </div>
        {!opening && views}
        <About race={current} />
      </header>
      {race.status === 'error' && <Failed what="race" message={race.message} />}
      {race.status !== 'error' && opening && (
        <Paddock
          race={current} replay={race.status === 'ready' ? race.value : null} ready={race.status === 'ready' && (ready || flat)}
          picker={<RacePicker races={races} current={current} label="Choose another race" onPick={pick} />} views={views}
          onStart={() => {
            soundForStart()
            setPhase('lights')
          }}
        />
      )}
      {race.status === 'loading' && in3D && (
        <div className="app waiting">
          <main className="stage"><Loading circuit={current.circuit} done={0} /></main>
        </div>
      )}
      {race.status === 'ready' && (
        <Viewer key={id} replay={race.value} view={view} onView={setView} phase={phase} onPhase={setPhase} flat={flat} onReady={onReady} />
      )}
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

function Moments({ replay, clock, onStart }: { replay: Replay; clock: Clock; onStart: () => void }) {
  const { meta } = replay
  const jump = (t: number) => {
    clock.seek(t)
    clock.play()
  }
  const finish = Math.min(...meta.drivers.map((d) => d.finish ?? Infinity))
  const color = (e: RaceEvent) => meta.drivers.find((d) => d.code === e.code)?.color
  return (
    <nav className="moments" aria-label="Key moments" onClick={(e) => {
      // After a click, the space bar should pause the race and not press the button again.
      if (e.detail > 0 && e.target instanceof HTMLElement) e.target.closest('button')?.blur()
    }}>
      <button id="m-start" onClick={onStart}><small>L1</small>Start</button>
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

interface ViewerProps {
  replay: Replay
  view: View
  onView: (view: View) => void
  phase: Phase
  onPhase: (phase: Phase) => void
  flat: boolean
  onReady: (drawn: boolean) => void
}

function Viewer({ replay, view, onView, phase, onPhase, flat, onReady }: ViewerProps) {
  const clock = useMemo(() => new Clock(replay.duration), [replay])
  const slowClock = useMemo(() => unhurried(clock), [clock])
  const [selected, setSelected] = useState<number | null>(null)
  const opening = phase === 'paddock'
  const in3D = opening ? !flat : view !== 'map'
  const [countdown, setCountdown] = useState<Countdown | null>(null)
  const [rerun, setRerun] = useState<Rerun | null>(null)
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
    if (in3D && !opening) setSelected((car) => car ?? replay.standings(clock.time)[0].car)
  }, [in3D, opening, replay, clock])

  useEffect(() => clock.pause, [clock])

  // The clock stands still at 0 until the lights go out.
  useEffect(() => {
    if (phase === 'race') return
    clock.pause()
    clock.seek(0)
    setRerun(null)
    if (opening) {
      setSelected(null)
      setRival(null)
      return setCountdown(null)
    }
    const lights = new Countdown(startKind(replay.meta))
    setCountdown(lights)
    // The second half of a double tap on the button would land on whatever has taken its place.
    // Counted from when the new screen is there to see, which takes a slow phone a while.
    let until = Infinity
    let shown = requestAnimationFrame(() => (shown = requestAnimationFrame(() => (until = performance.now() + 600))))
    const taps = ['pointerdown', 'mousedown', 'click'] as const
    const shield = (e: MouseEvent) => {
      if (e.timeStamp > until || (e.type === 'click' && e.detail === 0)) return
      e.stopPropagation()
      e.preventDefault()
    }
    for (const kind of taps) document.addEventListener(kind, shield, true)
    // Someone who presses play or picks another moment does not want to wait for them.
    const unsubscribe = clock.subscribe(() => {
      if (!clock.playing && clock.time === 0) return
      lights.skip()
      onPhase('race')
    })
    return () => {
      cancelAnimationFrame(shown)
      for (const kind of taps) document.removeEventListener(kind, shield, true)
      unsubscribe()
    }
  }, [phase, opening, clock, replay, onPhase])

  const go = () => {
    onPhase('race')
    clock.setSpeed(1)
    clock.play()
    const film = filmOf(replay)
    setRerun(film && new Rerun(film))
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (opening) return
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
    <div className={['app', opening && 'waiting', comparing && 'comparing', selected !== null && 'following'].filter(Boolean).join(' ')}>
      <main className="stage">
        {in3D ? (
          <>
            <Suspense fallback={<Loading circuit={replay.meta.circuit} done={1} />}>
              <Race3D
                replay={replay} clock={clock} view={view === 'map' ? 'tv' : view} car={followed} onSelect={select} onMap={() => onView('map')}
                waiting={phase === 'race' ? null : opening ? 'paddock' : startKind(replay.meta) === 'pit-lane' ? null : 'grid'} rerun={rerun} countdown={countdown} onReady={onReady}
              />
            </Suspense>
            {!opening && (
              // From inside the car the sky is what can best be missed, and on a phone they lie over it.
              <Cards usual={view === 'onboard' ? 'top' : 'bottom'}>
                <div className="minimap">
                  <TrackMap mini replay={replay} clock={slowClock} selected={followed} onSelect={(car) => car !== null && select(car)} />
                </div>
                <RaceHud replay={replay} clock={clock} car={followed} onStep={step} />
              </Cards>
            )}
          </>
        ) : (
          <TrackMap replay={replay} clock={clock} selected={selected} onSelect={select} tight={comparing} />
        )}
        {countdown && <StartLights countdown={countdown} onGo={go} />}
        {phase === 'race' && <Headline replay={replay} clock={clock} />}
      </main>
      <div className="deck">
        <PlayButton clock={clock} />
        <RaceTime clock={clock} />
        <Timeline replay={replay} clock={clock} />
        <Sound replay={replay} clock={clock} view={view} car={in3D ? followed : selected} countdown={countdown} />
        <Speed clock={clock} />
      </div>
      <Moments replay={replay} clock={clock} onStart={() => {
        soundForStart()
        onPhase('lights')
      }} />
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
