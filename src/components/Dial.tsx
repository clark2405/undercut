import type { Telemetry } from '../engine/replay'

/** Three quarters of a circle, open at the bottom, as one path of length 100. */
const arc = (r: number, from: number, to: number) => {
  const at = (deg: number) => {
    const a = ((deg + 90) * Math.PI) / 180
    return `${(80 + r * Math.cos(a)).toFixed(2)} ${(80 + r * Math.sin(a)).toFixed(2)}`
  }
  return `M${at(from)}A${r} ${r} 0 ${Math.abs(to - from) > 180 ? 1 : 0} ${to > from ? 1 : 0} ${at(to)}`
}
const SPEED = arc(72, 45, 315)
const THROTTLE = arc(60, 45, 172)
const BRAKE = arc(60, 315, 188)
const TOP_SPEED = 360

/** Speed round the outside, throttle and brake inside it, like a steering wheel display. */
export function Dial({ telemetry }: { telemetry: Telemetry | null }) {
  const { speed, gear, throttle, brake } = telemetry ?? { speed: 0, gear: 0, throttle: 0, brake: false }
  const fill = (percent: number) => ({ strokeDasharray: `${Math.min(percent, 100)} 200`, opacity: percent > 0 ? 1 : 0 })
  return (
    <div className="dial">
      <svg viewBox="0 0 160 142" aria-hidden="true">
        <path className="track" d={SPEED} />
        <path className="speed-arc" d={SPEED} pathLength={100} style={fill((speed / TOP_SPEED) * 100)} />
        <path className="track" d={THROTTLE} />
        <path className="throttle-arc" d={THROTTLE} pathLength={100} style={fill(throttle)} />
        <path className="track" d={BRAKE} />
        <path className="brake-arc" d={BRAKE} pathLength={100} style={fill(brake ? 100 : 0)} />
      </svg>
      <p className="kmh"><b>{Math.round(speed)}</b>km/h</p>
      <p className="gear">Gear <b>{gear || 'N'}</b></p>
      <p className="pedal-names" aria-hidden="true"><span>Throttle</span><span>Brake</span></p>
    </div>
  )
}
