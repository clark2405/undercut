import { existsSync, readFileSync } from 'node:fs'
import { decodeSamples, readMeta } from './decode'
import { unpackLanes } from './lanes-file'
import { Replay } from './replay'
import type { RaceSummary } from './types'

const path = (name: string) => `public/data/${name}`

export async function lanesFromDisk(id: string, replay: Replay) {
  if (!existsSync(path(`${id}.lanes`))) return null
  return unpackLanes(new Uint8Array(readFileSync(path(`${id}.lanes`))).buffer, replay.cars.length, replay.meta.samples)
}

export async function loadFromDisk(id: string): Promise<Replay> {
  const meta = readMeta(JSON.parse(readFileSync(path(`${id}.json`), 'utf8')))
  const replay = new Replay(meta, await decodeSamples(meta, new Uint8Array(readFileSync(path(`${id}.race`))).buffer))
  replay.lanes = (await lanesFromDisk(id, replay))?.lanes
  return replay
}

export const raceIndex = (): RaceSummary[] =>
  existsSync(path('index.json')) ? JSON.parse(readFileSync(path('index.json'), 'utf8')) : []
