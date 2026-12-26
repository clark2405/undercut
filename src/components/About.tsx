import type { RaceSummary } from '../engine/types'
import { shortDate } from '../format'

export function About({ race }: { race: RaceSummary }) {
  return (
    <div className="about">
      <button id="about" className="icon" popoverTarget="about-text" aria-label="About this replay" title="About this replay">
        <svg viewBox="0 0 24 24" width="20" height="20" className="line-icon" aria-hidden="true"><path d="M12 11v6M12 7.2v.1" /><circle cx="12" cy="12" r="9" /></svg>
      </button>
      <div id="about-text" popover="auto">
        <h2>{race.race}</h2>
        <p>{race.circuit}, {shortDate(race.date)} {race.season}</p>
        <p>
          This is the order on the road. Penalties and disqualifications decided after the finish are not applied, and red
          flag stoppages are skipped.
        </p>
        <p>
          Data from <a href="https://github.com/TracingInsights">TracingInsights</a>. Circuit surroundings
          © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, through Overture Maps.
        </p>
        {race.season >= 2026 && <p>Where a battery is shown, it is an estimate from the car's speed, throttle and brakes. The feed has no battery data.</p>}
        <p>An unofficial fan project, not connected with Formula 1 or any team. The sponsors on the cars are made up.</p>
        <p>Keys: space to play, arrows to skip 10 seconds, V for the next view, W and S for the car ahead or behind, M for sound.</p>
        <p>The sounds are made by the page from each car's speed, gear and throttle. None of them is a recording.</p>
      </div>
    </div>
  )
}
