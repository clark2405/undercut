import { useEffect, useRef } from 'react'
import type { Clock } from '../clock'
import type { Replay } from '../engine/replay'

interface Props {
  replay: Replay
  clock: Clock
  selected: number | null
  onSelect: (car: number | null) => void
}

type Point = [number, number]
type RGB = [number, number, number]

const PALETTES = {
  light: { dry: [122, 163, 98], wet: [88, 122, 130], road: '#26282c', edge: '#ffffff' },
  dark: { dry: [44, 72, 48], wet: [34, 55, 66], road: '#0c0d0f', edge: '#aab3ad' },
} as const

const mix = (a: readonly number[], b: readonly number[], f: number) =>
  a.map((v, i) => Math.round(v + (b[i] - v) * f)) as RGB

/** Room kept clear above the circuit for the headline. */
const HEADLINE = 72

/** Fits the circuit to the canvas, turned a quarter if that makes it larger. */
function projection(track: Point[], w: number, fullHeight: number) {
  const h = fullHeight - HEADLINE
  const pad = Math.max(24, Math.min(w, h) * 0.05)
  const fit = (turn: boolean) => {
    const rot = ([x, y]: Point): Point => (turn ? [y, x] : [x, -y])
    const pts = track.map(rot)
    const xs = pts.map((p) => p[0])
    const ys = pts.map((p) => p[1])
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const k = Math.min((w - pad * 2) / (x1 - x0), (h - pad * 2) / (y1 - y0))
    const ox = (w - (x1 - x0) * k) / 2 - x0 * k
    const oy = HEADLINE - 10 + (h - (y1 - y0) * k) / 2 - y0 * k
    const to = (p: Point): Point => {
      const [x, y] = rot(p)
      return [x * k + ox, y * k + oy]
    }
    return { k, to }
  }
  const a = fit(false)
  const b = fit(true)
  return b.k > a.k ? b : a
}

function toPath(points: Point[], close: boolean) {
  const p = new Path2D()
  points.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)))
  if (close) p.closePath()
  return p
}

export function TrackMap({ replay, clock, selected, onSelect }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const hits = useRef<{ car: number; x: number; y: number }[]>([])

  useEffect(() => {
    const el = canvas.current!
    const ctx = el.getContext('2d')!
    const { meta } = replay
    const dark = matchMedia('(prefers-color-scheme: dark)')
    let w = 0
    let h = 0
    let to: (p: Point) => Point = (p) => p
    let road = new Path2D()
    let lane = new Path2D()
    let line: [Point, Point] = [[0, 0], [0, 0]]
    let corners: { n: number; x: number; y: number }[] = []

    const layout = () => {
      const box = el.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = box.width
      h = box.height
      el.width = Math.round(w * dpr)
      el.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      to = projection(meta.track, w, h).to
      const pts = meta.track.map(to)
      road = toPath(pts, true)
      lane = toPath(meta.pitLane.map(to), false)

      const [a, b] = [pts[0], pts[2]]
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const n: Point = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len]
      const at = (d: number): Point => [a[0] + n[0] * d, a[1] + n[1] * d]
      line = [at(-9), at(9)]

      // Push each number off the road, to whichever side has the most room.
      const busy = [...pts, ...meta.pitLane.map(to)]
      corners = meta.corners.map((c) => {
        const p = to([c.x, c.y])
        let best = { n: c.n, x: p[0], y: p[1], room: -1 }
        for (let i = 0; i < 16; i++) {
          const ang = (i / 16) * Math.PI * 2
          const q: Point = [p[0] + Math.cos(ang) * 19, p[1] + Math.sin(ang) * 19]
          const room = Math.min(...busy.map((s) => Math.hypot(s[0] - q[0], s[1] - q[1])))
          if (room > best.room) best = { n: c.n, x: q[0], y: q[1], room }
        }
        busy.push([best.x, best.y])
        return best
      })
    }

    const draw = () => {
      const t = clock.time
      const theme = document.documentElement.dataset.theme
      const pal = PALETTES[theme === 'dark' || (theme !== 'light' && dark.matches) ? 'dark' : 'light']
      ctx.fillStyle = `rgb(${mix(pal.dry, pal.wet, replay.wetness(t))})`
      ctx.fillRect(0, 0, w, h)

      ctx.lineJoin = ctx.lineCap = 'round'
      const stroke = (path: Path2D, width: number, color: string) => {
        ctx.lineWidth = width
        ctx.strokeStyle = color
        ctx.stroke(path)
      }
      if (meta.pitLane.length) stroke(lane, 6, pal.road)
      const neutral = replay.neutral(t)
      stroke(road, neutral ? 18 : 15, neutral === 'red' ? '#e5484d' : neutral ? '#ffb020' : pal.edge)
      stroke(road, 12, pal.road)

      ctx.beginPath()
      ctx.moveTo(...line[0])
      ctx.lineTo(...line[1])
      ctx.lineWidth = 3
      ctx.lineCap = 'butt'
      ctx.strokeStyle = '#fff'
      ctx.stroke()

      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = '700 12px B612, sans-serif'
      ctx.fillStyle = theme === 'dark' || (theme !== 'light' && dark.matches) ? '#c6d0c8' : '#16241a'
      for (const c of corners) ctx.fillText(String(c.n), c.x, c.y)

      const rows = replay.standings(t)
      hits.current = []
      // Back to front, so the leader and the followed car end up on top.
      const paint = rows
        .filter((r) => r.status !== 'retired' && !(r.status === 'finished' && t > r.driver.finish! + 1))
        .reverse()
        .sort((a, b) => Number(a.car === selected) - Number(b.car === selected))
      for (const r of paint) {
        const [x, y] = to(replay.position(r.car, t))
        hits.current.push({ car: r.car, x, y })
        const on = r.car === selected
        ctx.beginPath()
        ctx.arc(x, y, on ? 9 : 6.5, 0, Math.PI * 2)
        ctx.fillStyle = r.driver.color
        ctx.fill()
        ctx.lineWidth = on ? 3 : 1.5
        ctx.strokeStyle = on ? '#ffd400' : '#fff'
        ctx.stroke()
      }

      // Name the top three and the followed car, skipping any that would overlap.
      const taken: { x: number; y: number }[] = []
      const named = rows.filter((r) => r.car === selected || r.position <= 3)
      named.sort((a, b) => Number(b.car === selected) - Number(a.car === selected))
      for (const r of named) {
        const p = hits.current.find((q) => q.car === r.car)
        if (!p) continue
        const spot = [[0, -21], [0, 21], [31, 0], [-31, 0]]
          .map(([dx, dy]) => ({ x: p.x + dx, y: p.y + dy }))
          .find((s) => s.x > 22 && s.x < w - 22 && s.y > 12 && s.y < h - 12 &&
            taken.every((q) => Math.abs(q.x - s.x) > 42 || Math.abs(q.y - s.y) > 21))
        if (!spot) continue
        taken.push(spot)
        const on = r.car === selected
        ctx.fillStyle = on ? '#ffd400' : '#fff'
        ctx.beginPath()
        ctx.roundRect(spot.x - 19, spot.y - 9.5, 38, 19, 4)
        ctx.fill()
        ctx.fillStyle = '#111'
        ctx.fillText(r.driver.code, spot.x, spot.y + 1)
      }
    }

    const relayout = () => {
      layout()
      draw()
    }
    relayout()
    document.fonts?.ready.then(draw)
    const size = new ResizeObserver(relayout)
    size.observe(el)
    const themed = new MutationObserver(draw)
    themed.observe(document.documentElement, { attributeFilter: ['data-theme'] })
    dark.addEventListener('change', draw)
    const off = clock.onFrame(draw)
    return () => {
      off()
      size.disconnect()
      themed.disconnect()
      dark.removeEventListener('change', draw)
    }
  }, [replay, clock, selected])

  const pick = (e: React.MouseEvent) => {
    const box = canvas.current!.getBoundingClientRect()
    const [x, y] = [e.clientX - box.left, e.clientY - box.top]
    const near = hits.current
      .map((p) => ({ car: p.car, d: Math.hypot(p.x - x, p.y - y) }))
      .sort((a, b) => a.d - b.d)[0]
    onSelect(near && near.d < 26 ? near.car : null)
  }

  return (
    <canvas ref={canvas} className="map" onClick={pick} role="img"
      aria-label={`Map of ${replay.meta.circuit} with every car. Use the running order to follow a driver.`} />
  )
}
