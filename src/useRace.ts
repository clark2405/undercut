import { useEffect, useState } from 'react'
import { decodeSamples, readMeta } from './engine/decode'
import { unpackLanes } from './engine/lanes-file'
import { Replay } from './engine/replay'
import type { RaceFile, RaceSummary } from './engine/types'

export type Loaded<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; value: T }

async function get(name: string): Promise<Response> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/${name}`)
  if (!res.ok) throw new Error(`${name} answered ${res.status}`)
  return res
}

async function loadRace(id: string): Promise<Replay> {
  const [meta, samples] = await Promise.all([
    get(`${id}.json`).then(async (r) => readMeta((await r.json()) as RaceFile)),
    get(`${id}.race`).then((r) => r.arrayBuffer()),
  ])
  const replay = new Replay(meta, await decodeSamples(meta, samples))
  // Only the 3D view needs these, so nobody waits for them here.
  replay.lanesLoaded = get(`${id}.lanes`)
    .then(async (r) => unpackLanes(await r.arrayBuffer(), meta.drivers.length, meta.samples))
    .then((file) => void (replay.lanes = file?.lanes), () => {})
  return replay
}

const loadIndex = async (_: string) => (await get('index.json')).json() as Promise<RaceSummary[]>

function useLoaded<T>(load: (key: string) => Promise<T>, key: string): Loaded<T> {
  const [state, setState] = useState<{ key: string; result: Loaded<T> } | null>(null)
  useEffect(() => {
    let live = true
    load(key).then(
      (value) => live && setState({ key, result: { status: 'ready', value } }),
      (err: Error) => live && setState({ key, result: { status: 'error', message: err.message } }),
    )
    return () => void (live = false)
  }, [load, key])
  return state?.key === key ? state.result : { status: 'loading' }
}

export const useRaceIndex = () => useLoaded(loadIndex, 'index')
export const useRace = (id: string) => useLoaded(loadRace, id)
