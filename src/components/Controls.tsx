import { type Clock, useTime } from '../clock'
import { clockTime } from '../format'

const SPEEDS = [1, 2, 5, 10, 20, 30, 60]

export function Controls({ clock }: { clock: Clock }) {
  const t = useTime(clock)
  return (
    <div className="controls">
      <button id="play" className="play" onClick={clock.toggle} aria-label={clock.playing ? 'Pause' : 'Play'}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path fill="currentColor" d={clock.playing ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 3.5v17l14-8.5z'} />
        </svg>
      </button>
      <output className="time">{clockTime(t)}</output>
      <label className="speed">
        <span>Speed</span>
        <input id="speed" type="range" min={0} max={SPEEDS.length - 1} step={1} value={SPEEDS.indexOf(clock.speed)}
          aria-valuetext={`${clock.speed} times`} onChange={(e) => clock.setSpeed(SPEEDS[Number(e.target.value)])} />
        <b>{clock.speed}×</b>
      </label>
    </div>
  )
}
