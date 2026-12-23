export type Ground = 'grass' | 'sand' | 'city'
type Mark = (x: number, y: number) => void
type Paint = (ctx: CanvasRenderingContext2D, scatter: (mark: Mark) => void, next: () => number) => void

/** Pixels across one tile. It is laid at half size, so it stays sharp on phones. */
const TILE = 512
/** No mark is longer than this. */
const REACH = 40

const speck = (light: boolean, alpha: number) => `rgb(${light ? '255 255 255' : '20 24 12'} / ${alpha})`

/**
 * Faint marks, see-through so that any colour can lie under them. The whole circuit is on
 * screen at once, so anything stronger, such as single trees, turns into noise.
 */
const PAINT: Record<'grain' | 'water', Paint> = {
  grain(ctx, scatter, next) {
    for (let i = 0; i < 9000; i++) {
      const size = 1 + next() * 1.4
      ctx.fillStyle = speck(next() < 0.5, 0.03 + next() * 0.08)
      scatter((x, y) => ctx.fillRect(x, y, size, size))
    }
  },
  water(ctx, scatter, next) {
    ctx.lineWidth = 2
    for (let i = 0; i < 160; i++) {
      const long = 12 + next() * 22
      ctx.strokeStyle = speck(true, 0.08 + next() * 0.16)
      scatter((x, y) => {
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.quadraticCurveTo(x + long / 2, y - 5, x + long, y)
        ctx.stroke()
      })
    }
  },
}

const tiles = new Map<string, HTMLCanvasElement>()

/** A repeating texture to fill or stroke with. Each is drawn once and kept. */
export function texture(ctx: CanvasRenderingContext2D, name: keyof typeof PAINT): CanvasPattern {
  let tile = tiles.get(name)
  if (!tile) {
    tile = document.createElement('canvas')
    tile.width = tile.height = TILE
    let seed = name.length * 7919
    const next = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    }
    // Marks that cross an edge are drawn again on the far side, so tiles join up.
    const copies = (v: number) => (v < REACH ? [v, v + TILE] : v > TILE - REACH ? [v, v - TILE] : [v])
    PAINT[name](tile.getContext('2d')!, (mark) => {
      const [x, y] = [next() * TILE, next() * TILE]
      for (const cx of copies(x)) for (const cy of copies(y)) mark(cx, cy)
    }, next)
    tiles.set(name, tile)
  }
  const pattern = ctx.createPattern(tile, 'repeat')!
  pattern.setTransform(new DOMMatrix().scale(0.5))
  return pattern
}
