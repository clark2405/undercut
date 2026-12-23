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

/** A famous building or work of art, at its real place. */
export interface Landmark {
  kind: string
  /** The middle, in the frame of the track. */
  x: number
  y: number
  /** Metres. */
  h: number
  p?: Ring
}

/** The country around the circuit, 6 km across, made by scripts/build_surroundings.py. */
export interface Surroundings {
  /** Middle of the square in decimetres, metres from there to its sides, and points along one side. */
  middle: [number, number]
  half: number
  grid: number
  /** Height of the land in decimetres, on the scale of the track's own heights. Rows from north to south. */
  heights: number[]
  /** Everything too far off for the circuit file. `b` is how high above the land it starts. */
  buildings: (Solid & { b?: number })[]
  /** Width in metres, then the line. */
  roads: number[][]
  /** The same for bridges over the track. */
  bridges: number[][]
  water: Ring[]
  pools: Ring[]
  landmarks: Landmark[]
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
  far?: Surroundings
  /** The land of `far` from above. North is at the top. */
  photo?: ImageBitmap
}

export const circuitSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-')

/** The circuit file, or null when there is none, in which case the ground is drawn flat. */
export async function loadCircuit(name: string): Promise<Circuit | null> {
  const path = `./data/circuits/${circuitSlug(name)}`
  const get = async <T>(file: string, type: string, read: (res: Response) => Promise<T>) => {
    try {
      const res = await fetch(path + file)
      // A dev server answers a missing file with the page itself.
      return res.ok && res.headers.get('content-type')?.includes(type) ? await read(res) : null
    } catch {
      return null
    }
  }
  const [circuit, far, photo] = await Promise.all([
    get('.json', 'json', (r) => r.json() as Promise<Circuit>),
    get('.far.json', 'json', (r) => r.json() as Promise<Surroundings>),
    get('.webp', 'image', async (r) => createImageBitmap(await r.blob(), { imageOrientation: 'flipY' })),
  ])
  return circuit && { ...circuit, far: far ?? undefined, photo: photo ?? undefined }
}
