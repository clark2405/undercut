import type { Point } from './map-paint'

export type Ground = 'grass' | 'sand' | 'city'
type Paint = (ctx: CanvasRenderingContext2D, dot: (paint: (x: number, y: number) => void) => void, next: () => number) => void

/** Pixels across one tile. It is laid at half size, so it stays sharp on phones. */
const TILE = 512
/** No mark is longer than this. */
const REACH = 130

const speck = (light: boolean, alpha: number) => `rgb(${light ? '255 255 255' : '20 24 12'} / ${alpha})`

/** Soft patches and fine marks, see-through so that any colour of ground can lie under them. */
const PAINT: Record<'grass' | 'grain' | 'gravel' | 'water' | 'woods' | 'woodsDark', Paint> = {
  grass(ctx, dot, next) {
    // Drier and greener patches. Kept faint, or the tile's repeat would show.
    for (let i = 0; i < 90; i++) {
      const [r, dry] = [14 + next() * 50, next() < 0.5]
      const tint = (alpha: number) => (dry ? `rgb(196 178 96 / ${alpha})` : `rgb(70 118 40 / ${alpha})`)
      dot((x, y) => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r)
        g.addColorStop(0, tint(0.11))
        g.addColorStop(1, tint(0))
        ctx.fillStyle = g
        ctx.fillRect(x - r, y - r, r * 2, r * 2)
      })
    }
    ctx.lineWidth = 1.5
    for (let i = 0; i < 6500; i++) {
      const [lean, long] = [(next() - 0.5) * 6, 4 + next() * 6]
      ctx.strokeStyle = speck(next() < 0.5, 0.08 + next() * 0.16)
      dot((x, y) => {
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + lean, y - long)
        ctx.stroke()
      })
    }
  },
  grain(ctx, dot, next) {
    for (let i = 0; i < 9000; i++) {
      const size = 1 + next() * 1.8
      ctx.fillStyle = speck(next() < 0.5, 0.06 + next() * 0.16)
      dot((x, y) => ctx.fillRect(x, y, size, size))
    }
  },
  gravel(ctx, dot, next) {
    for (let i = 0; i < 9000; i++) {
      const size = 1 + next() * 1.6
      ctx.fillStyle = speck(next() < 0.45, 0.12 + next() * 0.25)
      dot((x, y) => {
        ctx.beginPath()
        ctx.arc(x, y, size, 0, 7)
        ctx.fill()
      })
    }
  },
  water(ctx, dot, next) {
    ctx.lineWidth = 2
    for (let i = 0; i < 260; i++) {
      const long = 12 + next() * 22
      ctx.strokeStyle = speck(true, 0.12 + next() * 0.2)
      dot((x, y) => {
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.quadraticCurveTo(x + long / 2, y - 5, x + long, y)
        ctx.stroke()
      })
    }
  },
  woods: crowns(98, 24, 30, 22),
  woodsDark: crowns(128, 24, 15, 12),
}

/** Treetops seen from above, lit from the top left. */
function crowns(hue: number, strength: number, dark: number, spread: number): Paint {
  return (ctx, dot, next) => {
    ctx.fillStyle = `hsl(${hue} ${strength}% ${dark - 6}%)`
    ctx.fillRect(0, 0, TILE, TILE)
    for (let i = 0; i < 2300; i++) {
      const [r, l, h] = [5 + next() * 7, dark + next() * spread * 0.55, hue - 8 + next() * 20]
      dot((x, y) => {
        ctx.fillStyle = 'rgb(8 16 8 / .3)'
        ctx.beginPath()
        ctx.arc(x + 2.5, y + 3, r, 0, 7)
        ctx.fill()
        const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, 0, x, y, r)
        g.addColorStop(0, `hsl(${h} ${strength + 6}% ${l + spread * 0.55}%)`)
        g.addColorStop(1, `hsl(${h} ${strength}% ${l}%)`)
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(x, y, r, 0, 7)
        ctx.fill()
      })
    }
  }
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
    PAINT[name](tile.getContext('2d')!, (paint) => {
      const [x, y] = [next() * TILE, next() * TILE]
      const copies = (v: number) => (v < REACH ? [v, v + TILE] : v > TILE - REACH ? [v, v - TILE] : [v])
      for (const cx of copies(x)) for (const cy of copies(y)) paint(cx, cy)
    }, next)
    tiles.set(name, tile)
  }
  const pattern = ctx.createPattern(tile, 'repeat')!
  pattern.setTransform(new DOMMatrix().scale(0.5))
  return pattern
}

/** Bare ground across the whole map, with mown bands beside the road where there is grass. */
export function paintGround(paper: CanvasRenderingContext2D, w: number, h: number, ground: Ground, color: string, track: Point[], metre: number, dark: boolean) {
  for (const fill of [color, texture(paper, ground === 'grass' ? 'grass' : 'grain')]) {
    paper.fillStyle = fill
    paper.fillRect(0, 0, w + 1, h + 1) // past the edge, so a part-covered last row is solid
  }
  if (ground !== 'grass') return
  const loop = new Path2D()
  track.forEach((p) => loop.lineTo(...p))
  loop.closePath()
  paper.lineJoin = 'round'
  for (const [metres, light] of [[60, true], [45, false], [30, true]] as const) {
    paper.lineWidth = metres * 2 * metre
    paper.strokeStyle = speck(light, dark ? 0.05 : light ? 0.2 : 0.06)
    paper.stroke(loop)
  }
}
