import type { PitStatus } from './engine/pitstops'
import type { Standing } from './engine/replay'
import type { Driver, Neutral, RaceEvent, RaceMeta, Tyre } from './engine/types'

export const TYRE_NAME: Record<Tyre, string> = {
  S: 'Soft', M: 'Medium', H: 'Hard', I: 'Intermediate', W: 'Wet', '?': 'Unknown',
}

export const NEUTRAL_NAME: Record<Neutral, string> = {
  sc: 'Safety car', vsc: 'Virtual safety car', red: 'Red flag',
}

export const surname = (d: { name: string }) => d.name.split(' ').slice(1).join(' ')

export function clockTime(t: number): string {
  const s = Math.floor(t)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`
}

export function lapTime(t: number | null): string {
  if (t === null) return 'No time'
  const m = Math.floor(t / 60)
  return `${m}:${(t - m * 60).toFixed(3).padStart(6, '0')}`
}

export function gapText(s: Standing, mode: 'gap' | 'interval'): string {
  if (s.status === 'retired') return 'Out'
  if (s.position === 1) return 'Leader'
  if (mode === 'gap' && s.lapsDown > 0) return `+${s.lapsDown} lap${s.lapsDown > 1 ? 's' : ''}`
  const v = mode === 'gap' ? s.gap : s.interval
  return v === null ? '' : `+${v.toFixed(1)}`
}

export function eventText(e: RaceEvent, meta: RaceMeta): string {
  const who = meta.drivers.find((d: Driver) => d.code === e.code)
  if (e.kind === 'rain') return 'Rain starts falling'
  if (e.kind === 'retired') return `${surname(who!)} is out`
  if (e.kind === 'lead') return `${surname(who!)} takes the lead`
  return NEUTRAL_NAME[e.kind]
}

export const shortDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/** How long a car stood. After a repair in the garage that can be many minutes. */
export const stoodText = (seconds: number) => (seconds < 100 ? `${seconds.toFixed(1)} s` : `${Math.round(seconds / 60)} min`)

/** What a car in the pits is doing, in a few words. */
export function pitText({ phase, stationary, from, to }: PitStatus): string {
  if (phase === 'through') return 'Driving through the pits'
  if (phase === 'waiting') return 'Waiting in the pits'
  if (phase === 'entering') return 'Coming into the pits'
  if (stationary !== null) return `Stopped ${stoodText(stationary)}`
  return to === null || to === '?' ? 'Leaving the pits' : to === from ? `New set of ${TYRE_NAME[to].toLowerCase()} tyres` : `Now on ${TYRE_NAME[to].toLowerCase()} tyres`
}
