import { type Clock, useTime } from '../clock'
import { clockTime } from '../format'

const SPEEDS = [1, 2, 5, 10, 20, 30, 60]

export function PlayButton({ clock }: { clock: Clock }) {
  useTime(clock)
  return (
    <button id="play" className="play" onClick={clock.toggle} aria-label={clock.playing ? 'Pause' : 'Play'}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path fill="currentColor" d={clock.playing ? 'M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z' : 'M8 4.2v15.6L20 12z'} />
      </svg>
    </button>
  )
}

export function RaceTime({ clock }: { clock: Clock }) {
  return <output className="time">{clockTime(useTime(clock))}</output>
}

export function Speed({ clock }: { clock: Clock }) {
  useTime(clock)
  const at = SPEEDS.indexOf(clock.speed)
  const step = (by: number) => clock.setSpeed(SPEEDS[at + by])
  return (
    <div className="speed" role="group" aria-label="Playback speed">
      <button id="slower" onClick={() => step(-1)} disabled={at === 0} aria-label="Slower">
        <svg viewBox="0 0 24 24" width="18" height="18" className="line-icon" aria-hidden="true"><path d="M6 12h12" /></svg>
      </button>
      <output aria-label={`${clock.speed} times`}>{clock.speed}×</output>
      <button id="faster" onClick={() => step(1)} disabled={at === SPEEDS.length - 1} aria-label="Faster">
        <svg viewBox="0 0 24 24" width="18" height="18" className="line-icon" aria-hidden="true"><path d="M6 12h12M12 6v12" /></svg>
      </button>
    </div>
  )
}
