import type { Standing } from './engine/replay'
import type { Driver, RaceEvent, RaceMeta, Tyre } from './engine/types'

export const TYRE_NAME: Record<Tyre, string> = {
  S: 'Soft', M: 'Medium', H: 'Hard', I: 'Intermediate', W: 'Wet',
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
  if (e.kind === 'retired') return `${surname(who!)} retires`
  return `${surname(who!)} takes the lead`
}
