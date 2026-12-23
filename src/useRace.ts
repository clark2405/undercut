import { useEffect, useState } from 'react'
import { decodeSamples } from './engine/decode'
import { Replay } from './engine/replay'
import type { RaceMeta } from './engine/types'

export type RaceState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; replay: Replay }

async function load(id: string): Promise<Replay> {
  const get = async (ext: string) => {
    const res = await fetch(`${import.meta.env.BASE_URL}data/${id}.${ext}`)
    if (!res.ok) throw new Error(`${id}.${ext} answered ${res.status}`)
    return res
  }
  const [meta, samples] = await Promise.all([
    get('json').then((r) => r.json() as Promise<RaceMeta>),
    get('race').then((r) => r.arrayBuffer()),
  ])
  return new Replay(meta, await decodeSamples(meta, samples))
}

export function useRace(id: string): RaceState {
  const [state, setState] = useState<RaceState>({ status: 'loading' })
  useEffect(() => {
    let live = true
    load(id).then(
      (replay) => live && setState({ status: 'ready', replay }),
      (err: Error) => live && setState({ status: 'error', message: err.message }),
    )
    return () => void (live = false)
  }, [id])
  return state
}
