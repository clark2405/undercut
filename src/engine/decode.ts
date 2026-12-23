import type { CarSamples, RaceMeta } from './types'

/** Bytes per sample per car: three int16 columns and three uint8 columns. */
const STRIDE = 9

async function gunzip(bytes: Uint8Array<ArrayBuffer>): Promise<ArrayBuffer> {
  // Some hosts send the file with Content-Encoding: gzip, and then the browser
  // has already unpacked it. The magic number says which case this is.
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes.buffer
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).arrayBuffer()
}

export async function decodeSamples(meta: RaceMeta, file: ArrayBuffer): Promise<CarSamples[]> {
  const n = meta.samples
  const raw = await gunzip(new Uint8Array(file))
  const expected = n * STRIDE * meta.drivers.length
  if (raw.byteLength !== expected) {
    throw new Error(`Race file is ${raw.byteLength} bytes, expected ${expected}`)
  }

  const view = new DataView(raw)
  let at = 0
  const readDeltas = (out: Float32Array | Float64Array, scale: number) => {
    let value = 0
    for (let i = 0; i < n; i++, at += 2) {
      value += view.getInt16(at, true)
      out[i] = value / scale
    }
    return out
  }
  const readBytes = () => {
    const out = new Uint8Array(raw, at, n)
    at += n
    return out
  }

  return meta.drivers.map(() => ({
    x: readDeltas(new Float32Array(n), 1) as Float32Array,
    y: readDeltas(new Float32Array(n), 1) as Float32Array,
    progress: readDeltas(new Float64Array(n), meta.progressScale) as Float64Array,
    speed: Uint16Array.from(readBytes(), (v) => v * 2),
    throttle: readBytes(),
    flags: readBytes(),
  }))
}
