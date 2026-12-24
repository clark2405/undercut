// Works out where the cars are across the road in every race, so that none drive through each other.
//
//     node scripts/build_traffic.mjs [race ...]
//
// Run it after build_race.py, or after a change to a circuit file or to traffic.ts, calm.ts or course.ts in src/engine.
// Writes public/data/<race>.lanes. A race whose files have not changed is skipped, unless it is named.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { Worker, isMainThread, workerData } from 'node:worker_threads'
import { gzipSync } from 'node:zlib'
import { createServer } from 'vite'

const data = new URL('../public/data/', import.meta.url)

if (isMainThread) {
  const named = process.argv.slice(2)
  const races = named.length ? named : readdirSync(data).filter((f) => f.endsWith('.race')).map((f) => f.slice(0, -5))
  const count = Math.min(races.length, Math.max(1, availableParallelism() - 1))
  for (let i = 0; i < count; i++) {
    const mine = races.filter((_, k) => k % count === i)
    new Worker(fileURLToPath(import.meta.url), { workerData: { mine, force: named.length > 0 } })
  }
} else {
  const root = fileURLToPath(new URL('..', import.meta.url))
  const vite = await createServer({ root, configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null } })
  const load = (name) => vite.ssrLoadModule(`/src/engine/${name}.ts`)
  const [{ readMeta, decodeSamples }, { Replay }, { Course }, { circuitSlug }, { packLanes, unpackLanes, stampOf }] =
    await Promise.all(['decode', 'replay', 'course', 'circuit', 'lanes-file'].map(load))
  for (const id of workerData.mine) {
    const race = new Uint8Array(readFileSync(new URL(`${id}.race`, data)))
    const meta = readMeta(JSON.parse(readFileSync(new URL(`${id}.json`, data), 'utf8')))
    const place = new URL(`circuits/${circuitSlug(meta.circuit)}.json`, data)
    const circuit = existsSync(place) ? new Uint8Array(readFileSync(place)) : new Uint8Array()
    const stamp = stampOf(race, circuit)
    const out = new URL(`${id}.lanes`, data)
    if (!workerData.force && existsSync(out)) {
      const old = await unpackLanes(new Uint8Array(readFileSync(out)).buffer, meta.drivers.length, meta.samples)
      if (old?.stamp === stamp) continue
    }
    const replay = new Replay(meta, await decodeSamples(meta, race.slice().buffer))
    const lanes = new Course(replay, circuit.length ? JSON.parse(new TextDecoder().decode(circuit)) : null).traffic()
    const file = gzipSync(packLanes(lanes, stamp), { level: 9 })
    writeFileSync(out, file)
    console.log(id, Math.round(file.length / 1024), 'KB')
  }
  await vite.close()
}
