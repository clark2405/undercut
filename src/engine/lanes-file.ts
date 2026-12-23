import { gunzip } from './decode'
import type { Lanes } from './traffic'

/**
 * Where the cars are across the road takes seconds to work out, so scripts/build_traffic.mjs does it
 * beforehand. The file is gzipped. It starts with a stamp of 8 bytes that says which race and circuit files
 * it was made from. Then for each car come two columns, `aside` and `ahead`: centimetres as int16,
 * each value stored as its difference from the one before, first all low bytes and then all high ones.
 */
const HEAD = 8

export function packLanes({ aside, ahead }: Lanes, stamp: string): Uint8Array<ArrayBuffer> {
  const columns = aside.flatMap((_, car) => [aside[car], ahead[car]])
  const n = aside[0].length
  const out = new Uint8Array(HEAD + columns.length * n * 2)
  for (let i = 0; i < HEAD; i++) out[i] = stamp.charCodeAt(i)
  columns.forEach((v, c) => {
    const at = HEAD + c * n * 2
    let last = 0
    for (let k = 0; k < n; k++) {
      const now = Math.round(v[k] * 100)
      out[at + k] = (now - last) & 255
      out[at + n + k] = ((now - last) >> 8) & 255
      last = now
    }
  })
  return out
}

export async function unpackLanes(file: ArrayBuffer, cars: number, samples: number): Promise<{ lanes: Lanes; stamp: string } | null> {
  const raw = new Uint8Array(await gunzip(new Uint8Array(file)))
  if (raw.length !== HEAD + cars * samples * 4) return null
  const column = (c: number) => {
    const at = HEAD + c * samples * 2
    const out = new Float32Array(samples)
    let value = 0
    for (let k = 0; k < samples; k++) {
      value = ((value + (raw[at + k] | (raw[at + samples + k] << 8))) << 16) >> 16
      out[k] = value / 100
    }
    return out
  }
  const all = Array.from({ length: cars }, (_, car) => car)
  return {
    lanes: { aside: all.map((car) => column(car * 2)), ahead: all.map((car) => column(car * 2 + 1)) },
    stamp: String.fromCharCode(...raw.subarray(0, HEAD)),
  }
}

/** A short fingerprint of the files the lanes depend on. */
export function stampOf(...files: Uint8Array[]): string {
  let h = 2166136261
  for (const file of files) for (const b of file) h = Math.imul(h ^ b, 16777619)
  return (h >>> 0).toString(16).padStart(HEAD, '0')
}
