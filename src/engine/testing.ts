import { existsSync, readFileSync } from 'node:fs'
import { decodeSamples, readMeta } from './decode'
import { Replay } from './replay'
import type { RaceSummary } from './types'

const path = (name: string) => `public/data/${name}`

export async function loadFromDisk(id: string): Promise<Replay> {
  const meta = readMeta(JSON.parse(readFileSync(path(`${id}.json`), 'utf8')))
  return new Replay(meta, await decodeSamples(meta, new Uint8Array(readFileSync(path(`${id}.race`))).buffer))
}

export const raceIndex = (): RaceSummary[] =>
  existsSync(path('index.json')) ? JSON.parse(readFileSync(path('index.json'), 'utf8')) : []
