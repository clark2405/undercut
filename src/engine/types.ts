export type Tyre = 'S' | 'M' | 'H' | 'I' | 'W'

export interface Lap {
  /** Race time when the lap was completed, in seconds. */
  end: number
  time: number | null
  pos: number
  tyre: Tyre
  age: number
  stint: number
}

export interface Driver {
  code: string
  name: string
  team: string
  number: string
  color: string
  finish: number | null
  retired: number | null
  pits: [enter: number, exit: number][]
  laps: Lap[]
}

export interface RaceEvent {
  t: number
  lap: number
  kind: 'lead' | 'rain' | 'retired'
  code?: string
}

export interface RaceMeta {
  race: string
  circuit: string
  date: string
  totalLaps: number
  dt: number
  samples: number
  progressScale: number
  lapLength: number
  track: [number, number][]
  pitLane: [number, number][]
  corners: { n: number; x: number; y: number }[]
  rain: [from: number, to: number][]
  weather: [t: number, air: number, track: number][]
  events: RaceEvent[]
  drivers: Driver[]
  dns: { code: string; name: string; team: string; color: string }[]
}

/** Fixed-rate samples for one car, one entry every `dt` seconds. */
export interface CarSamples {
  x: Float32Array
  y: Float32Array
  /** Laps covered, e.g. 12.25 is a quarter of the way round lap 13. */
  progress: Float64Array
  speed: Uint16Array
  throttle: Uint8Array
  flags: Uint8Array
}
