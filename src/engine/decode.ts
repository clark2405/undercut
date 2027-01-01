import type { CarSamples, RaceFile, RaceMeta } from './types'

/** Bytes per sample per car: three int16 columns and three uint8 columns. */
const STRIDE = 9

/**
 * Races whose positions all lie beside the road by the same way, as the feed measured them from another point.
 * This much, in tenths of a metre, puts them back on it.
 */
const MOVED: Record<string, readonly [x: number, y: number]> = {
  '2025-japanese': [94, -303],
  '2026-japanese': [94, -303],
}
const STILL = [0, 0] as const

export function readMeta(file: RaceFile): RaceMeta {
  const [dx, dy] = MOVED[file.id] ?? STILL
  const back = (line: [number, number][]) => line.map(([x, y]): [number, number] => [x + dx, y + dy])
  return {
    ...file,
    track: back(file.track),
    pitLane: back(file.pitLane),
    corners: file.corners.map(([n, x, y]) => ({ n, x, y })),
    neutral: file.neutral.map(([kind, from, to]) => ({ kind, from, to })),
    drivers: file.drivers.map(({ tyre: [tyre, age, stint], laps, ...driver }) => ({
      ...driver,
      lastTyre: { tyre, age, stint },
      laps: laps.map(([end, time, pos, tyre, age, stint]) => ({ end, time, pos, tyre, age, stint })),
    })),
  }
}

export async function gunzip(bytes: Uint8Array<ArrayBuffer>): Promise<ArrayBuffer> {
  // Some hosts send the file with Content-Encoding: gzip, and then the browser
  // has already unpacked it. The magic number says which case this is.
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes.buffer
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).arrayBuffer()
}

/** Reads the column layout described at the top of scripts/build_race.py. */
export async function decodeSamples(meta: RaceMeta, file: ArrayBuffer): Promise<CarSamples[]> {
  const n = meta.samples
  const raw = new Uint8Array(await gunzip(new Uint8Array(file)))
  const expected = n * STRIDE * meta.drivers.length
  if (raw.length !== expected) {
    throw new Error(`Race file is ${raw.length} bytes, expected ${expected}`)
  }

  let at = 0
  const [dx, dy] = MOVED[meta.id] ?? STILL
  const secondDifferences = <T extends Float32Array | Float64Array>(out: T, scale: number, more = 0): T => {
    let step = 0
    let value = 0
    for (let i = 0; i < n; i++) {
      step += ((raw[at + i] | (raw[at + n + i] << 8)) << 16) >> 16
      value += step
      out[i] = value * scale + more
    }
    at += n * 2
    return out
  }
  const differences = () => {
    const out = new Uint8Array(n)
    let value = 0
    for (let i = 0; i < n; i++) out[i] = value = (value + raw[at + i]) & 255
    at += n
    return out
  }
  const plain = () => raw.subarray(at, (at += n))

  return meta.drivers.map(() => ({
    x: secondDifferences(new Float32Array(n), meta.xyStep, dx),
    y: secondDifferences(new Float32Array(n), meta.xyStep, dy),
    progress: secondDifferences(new Float64Array(n), 1 / meta.progressScale),
    speed: Uint16Array.from(differences(), (v) => v * 2),
    throttle: differences(),
    flags: plain(),
  }))
}
