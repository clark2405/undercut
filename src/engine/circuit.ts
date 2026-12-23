/** A closed outline as [x0, y0, x1, y1, ...], in the same decimetre frame as the track. */
export type Ring = number[]

export interface Solid {
  p: Ring
  /** Metres. */
  h: number
}

export interface Scenery {
  stands: Solid[]
  buildings: Solid[]
  water: Ring[]
  woods: Ring[]
  sand: Ring[]
  paved: Ring[]
  trees: number[]
}

/** What the real place looks like, shared by every race at a circuit. */
export interface Circuit {
  /** The middle of the road, evenly spaced from the start line. */
  track: [number, number][]
  /** Metres above the lowest point, one per track point. */
  z: number[]
  /** Metres from the centre line to the edge of the road, one per track point. */
  left: number[]
  right: number[]
  widths: 'measured' | 'typical'
  /** Track points where sectors two and three begin. */
  sectors: [number, number]
  /** Turn number, track point, and the name if it has one. */
  corners: [n: number, point: number, name?: string][]
  scenery: Scenery
}

export const circuitSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-')

/** The circuit file, or null when there is none, in which case the ground is drawn flat. */
export async function loadCircuit(name: string): Promise<Circuit | null> {
  try {
    const res = await fetch(`./data/circuits/${circuitSlug(name)}.json`)
    // A dev server answers a missing file with the page itself.
    if (!res.ok || !res.headers.get('content-type')?.includes('json')) return null
    return (await res.json()) as Circuit
  } catch {
    return null
  }
}
