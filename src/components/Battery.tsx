import { type Charge, ENGINE, type Mode, MOTOR } from '../engine/battery'
import './Battery.css'

const WORDS: Record<Mode, string> = { overtake: 'Overtake', deploy: 'Using battery', recharge: 'Charging', idle: 'Holding' }
const FULL = ENGINE + MOTOR

const word = ({ mode, level, armed }: Charge) =>
  mode !== 'idle' ? WORDS[mode] : level < 0.02 ? 'Empty' : level > 0.98 ? 'Full' : armed ? 'Overtake ready' : WORDS.idle

/** How full the battery is, and in what colour: charging, driving the car or neither. */
function Cell({ charge }: { charge: Charge }) {
  return <span className="cell"><i style={{ width: `${charge.level * 100}%` }} /></span>
}

/** One line for the card over the 3D view. */
export function BatteryLine({ charge }: { charge: Charge }) {
  const percent = Math.round(charge.level * 100)
  return (
    <div className={`battery-line ${charge.mode}`} role="img" aria-label={`Battery ${percent}%, ${word(charge)}`}>
      <Cell charge={charge} /><b>{percent}%</b><span className="word">{word(charge)}</span>
    </div>
  )
}

/** The battery of a 2026 car, with the power of engine and motor side by side. */
export function Battery({ charge }: { charge: Charge }) {
  const { level, power, engine, mode, lap, limit } = charge
  const into = Math.max(0, -power)
  const rounded = (kw: number) => Math.round(kw / 10) * 10
  const electric = rounded(power)
  return (
    <section className={`battery ${mode}`} aria-label="Battery">
      <header>
        <h3>Battery</h3>
        <p className="word">{word(charge)}</p>
      </header>
      <div className="store"><Cell charge={charge} /><b>{Math.round(level * 100)}%</b></div>
      <div className="split" aria-hidden="true">
        <i className="fuel" style={{ width: `${(Math.max(0, engine - into) / FULL) * 100}%` }} />
        <i className="volts" style={{ width: `${(Math.abs(power) / FULL) * 100}%` }} />
      </div>
      <p className="kilowatts">
        <span>Engine <b>{rounded(engine)}</b> kW</span>
        <span>Electric <b>{electric > 0 ? `+${electric}` : electric < 0 ? `−${-electric}` : 0}</b> kW</span>
      </p>
      <p className="lap">Charged this lap <b>{(lap / 1000).toFixed(1)}</b> of {(limit / 1000).toFixed(1)} MJ</p>
      <p className="lap">Estimated from speed, throttle and brakes</p>
    </section>
  )
}
