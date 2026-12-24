export type Tyre = 'S' | 'M' | 'H' | 'I' | 'W' | '?'

export interface Lap {
  /** Race time when the lap was completed, in seconds. */
  end: number
  time: number | null
  /** Position in the timing feed when the lap was completed. */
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
  /** Completed laps only. */
  laps: Lap[]
  /** The tyre on the car when it stopped. */
  lastTyre: Pick<Lap, 'tyre' | 'age' | 'stint'>
}

/** Safety car, virtual safety car, red flag. */
export type Neutral = 'sc' | 'vsc' | 'red'

export interface RaceEvent {
  t: number
  lap: number
  kind: 'lead' | 'rain' | 'retired' | Neutral
  code?: string
}

export interface RaceMeta {
  id: string
  race: string
  circuit: string
  country: string
  date: string
  totalLaps: number
  dt: number
  samples: number
  progressScale: number
  xyStep: number
  lapLength: number
  track: [number, number][]
  pitLane: [number, number][]
  corners: { n: number; x: number; y: number }[]
  /** Share of laps with no position data, placed from speed and sector times. */
  estimated: number
  /** The season whose race here lent its usual speeds, gears and pedals, where this race's own are unusable. */
  borrowed?: number
  rain: [from: number, to: number][]
  neutral: { kind: Neutral; from: number; to: number }[]
  events: RaceEvent[]
  drivers: Driver[]
  dns: { code: string; name: string }[]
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

type LapRow = [end: number, time: number | null, pos: number, tyre: Tyre, age: number, stint: number]
type DriverFile = Omit<Driver, 'laps' | 'lastTyre'> & { laps: LapRow[]; tyre: [Tyre, number, number] }

/** The JSON on disk, which stores repeated records as plain rows to stay small. */
export type RaceFile = Omit<RaceMeta, 'drivers' | 'corners' | 'neutral'> & {
  drivers: DriverFile[]
  corners: [n: number, x: number, y: number][]
  neutral: [kind: Neutral, from: number, to: number][]
}

export interface RaceSummary {
  id: string
  season: number
  round: number
  race: string
  circuit: string
  date: string
}
