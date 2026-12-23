import './TrackMap.css'
import { useEffect, useRef, useState } from 'react'
import type { Clock } from '../clock'
import { type Circuit, circuitSlug, loadCircuit } from '../engine/circuit'
import type { Replay } from '../engine/replay'
import { type Box, type CornerLabel, heightColor, paintLand, placeCorners, type Point, SECTOR_COLORS, sectorOf } from './map-paint'
import { type Ground, texture } from './map-texture'
import { placeOf } from '../three/env-places'
import { themeOf } from '../three/theme'

interface Props {
  replay: Replay
  clock: Clock
  selected: number | null
  onSelect: (car: number | null) => void
  /** A small inset: see-through, the road alone, and thinner lines. */
  mini?: boolean
  /** The lap comparison is open and covers part of the map. */
  tight?: boolean
}

type RGB = [number, number, number]

const PALETTES = {
  light: { dry: { grass: [231, 236, 221], sand: [240, 232, 214], city: [226, 226, 221] }, wet: [196, 210, 216], road: '#26282c', edge: '#ffffff' },
  dark: { dry: { grass: [22, 28, 23], sand: [36, 33, 27], city: [29, 32, 33] }, wet: [24, 38, 44], road: '#0c0d0f', edge: '#aab3ad' },
} as const

const FONT = '700 12px "Archivo Variable", sans-serif'
const LABEL = '650 11.5px "Archivo Variable", sans-serif'

const mix = (a: readonly number[], b: readonly number[], f: number) =>
  a.map((v, i) => Math.round(v + (b[i] - v) * f)) as RGB

/** Black or white, whichever reads better on a team's colour. */
export function inkOn(color: string) {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(color.slice(i, i + 2), 16) / 255) ** 2.2)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? '#111' : '#fff'
}

/** What open ground is made of, the same as in the 3D view. */
function landOf(replay: Replay): Ground {
  const slug = circuitSlug(replay.meta.circuit)
  return placeOf(slug, themeOf(slug)).land
}

/** Everything about the circuit that changes during a race. The map repaints it only when this does. */
export function circuitLook(replay: Replay, t: number, dark: boolean) {
  const pal = PALETTES[dark ? 'dark' : 'light']
  const neutral = replay.neutral(t)
  const land = landOf(replay)
  return {
    land,
    ground: `rgb(${mix(pal.dry[land], pal.wet, replay.wetness(t))})`,
    road: pal.road,
    edge: neutral === 'red' ? '#e5484d' : neutral ? '#ffb020' : pal.edge,
    wide: neutral !== null,
    dark,
  }
}

/** Room on each side that panels cover, set in the stylesheet because it depends on the screen. */
function insets(el: Element) {
  const css = getComputedStyle(el)
  const [top, right, bottom, left] = ['top', 'right', 'bottom', 'left'].map((side) => parseFloat(css.getPropertyValue(`--${side}`)) || 0)
  return { top, right, bottom, left }
}
type Insets = ReturnType<typeof insets>

/** Fits the circuit to the canvas, turned a quarter if that makes it larger. */
function projection(track: Point[], fullWidth: number, fullHeight: number, mini: boolean, { top, right, bottom, left }: Insets) {
  const w = fullWidth - left - right
  const h = fullHeight - top - bottom
  const pad = mini ? 14 : Math.max(26, Math.min(w, h) * 0.07)
  const fit = (turn: boolean) => {
    const rot = ([x, y]: Point): Point => (turn ? [y, x] : [x, -y])
    const pts = track.map(rot)
    const xs = pts.map((p) => p[0])
    const ys = pts.map((p) => p[1])
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const k = Math.min((w - pad * 2) / (x1 - x0), (h - pad * 2) / (y1 - y0))
    const ox = left + (w - (x1 - x0) * k) / 2 - x0 * k
    const oy = top + (h - (y1 - y0) * k) / 2 - y0 * k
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

interface Options {
  sectors: boolean
  corners: boolean
}
const OPTIONS_KEY = 'undercut-map'

function savedOptions(): Options {
  try {
    const saved = JSON.parse(localStorage.getItem(OPTIONS_KEY) ?? '{}') as Partial<Options>
    return { sectors: saved.sectors === true, corners: saved.corners === true }
  } catch {
    return { sectors: false, corners: false }
  }
}

export function TrackMap({ replay, clock, selected, onSelect, mini = false, tight = false }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const hits = useRef<{ car: number; x: number; y: number }[]>([])
  const [circuit, setCircuit] = useState<Circuit | null>(null)
  const [show, setShow] = useState(savedOptions)

  useEffect(() => {
    if (mini) return
    let live = true
    setCircuit(null)
    void loadCircuit(replay.meta.circuit).then((c) => live && setCircuit(c))
    return () => {
      live = false
    }
  }, [replay, mini])

  const toggle = (option: keyof Options) => {
    const next = { ...show, [option]: !show[option] }
    setShow(next)
    try {
      localStorage.setItem(OPTIONS_KEY, JSON.stringify(next))
    } catch {
      // Private windows can refuse storage. The choice then lasts until the page closes.
    }
  }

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
    let scale = 1
    let middle: Point[] = []
    let labels: CornerLabel[] = []
    const { corners, sectors } = circuit ?? {}

    const layout = () => {
      const box = el.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = box.width
      h = box.height
      el.width = Math.round(w * dpr)
      el.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const room = mini ? { top: 0, right: 0, bottom: 0, left: 0 } : insets(el)
      const fit = projection(meta.track, w, h, mini, room)
      to = fit.to
      scale = fit.k
      const pts = (circuit?.track ?? meta.track).map(to)
      middle = pts
      road = toPath(pts, true)
      lane = toPath(meta.pitLane.map(to), false)

      labels = []
      if (mini || !show.corners || !corners) return
      ctx.font = LABEL
      const area: Box = { x: room.left + 4, y: room.top - 8, w: w - room.left - room.right - 8, h: h - room.top - room.bottom + 8 }
      labels = placeCorners(corners, pts, area, [], (text) => ctx.measureText(text).width)
    }

    // Stroking the circuit costs far more than the cars, so it is kept as an image.
    const sheet = document.createElement('canvas')
    const paper = sheet.getContext('2d')!
    let painted = ''

    /** A white bar over the road at a track point, with a dark rim so it shows on pale ground. */
    const across = (pts: Point[], i: number, half: number, width: number) => {
      const [a, b] = [pts[i], pts[(i + 2) % pts.length]]
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const [nx, ny] = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len]
      paper.lineCap = 'butt'
      for (const [extra, color] of mini ? [[0, '#fff']] as const : [[1.5, '#15181a'], [0, '#fff']] as const) {
        const d = half + extra
        paper.beginPath()
        paper.moveTo(a[0] - nx * d, a[1] - ny * d)
        paper.lineTo(a[0] + nx * d, a[1] + ny * d)
        paper.lineWidth = width + extra * 2
        paper.strokeStyle = color
        paper.stroke()
      }
    }

    const paintCircuit = (look: ReturnType<typeof circuitLook>) => {
      sheet.width = el.width
      sheet.height = el.height
      paper.setTransform(ctx.getTransform())
      if (!mini) {
        for (const fill of [look.ground, texture(paper, 'grain')]) {
          paper.fillStyle = fill
          paper.fillRect(0, 0, w + 1, h + 1) // past the edge, so a part-covered last row is solid
        }
        if (circuit) paintLand(paper, circuit, to, scale, look.dark)
      }
      paper.lineJoin = paper.lineCap = 'round'
      const stroke = (path: Path2D, width: number, color: string) => {
        paper.lineWidth = width
        paper.strokeStyle = color
        paper.stroke(path)
      }
      if (meta.pitLane.length) stroke(lane, mini ? 2.5 : 6, look.road)
      if (!mini) stroke(road, 19, 'rgb(0 0 0 / .16)')
      const wide = mini ? (look.wide ? 8 : 6.5) : look.wide ? 19 : 14
      stroke(road, wide, look.edge)
      stroke(road, mini ? 4.5 : 12, look.road)
      if (!mini) {
        paper.lineWidth = 12
        paper.strokeStyle = texture(paper, 'grain')
        paper.stroke(road)
      }
      if (!mini && circuit) {
        // Butt ends leave hairlines between pieces, and round ends hide them.
        const top = Math.max(...circuit.z) || 1
        paper.lineWidth = 5.5
        middle.forEach((p, i) => {
          const next = middle[(i + 1) % middle.length]
          paper.strokeStyle = show.sectors && sectors ? SECTOR_COLORS[sectorOf(sectors, i)] : heightColor(circuit.z[i] / top)
          paper.beginPath()
          paper.moveTo(...p)
          paper.lineTo(...next)
          paper.stroke()
        })
        if (show.sectors && sectors) for (const s of sectors) across(middle, s, 8, 3)
      }
      across(middle, 0, mini ? 6 : 10, mini ? 2 : 4)

      paper.textAlign = 'center'
      paper.textBaseline = 'middle'
      paper.font = LABEL
      for (const { text, at, box } of labels) {
        const [x, y] = [box.x + box.w / 2, box.y + box.h / 2]
        paper.lineWidth = 1.5
        paper.strokeStyle = look.dark ? '#ffffff99' : '#15181a99'
        paper.beginPath()
        paper.moveTo(...at)
        paper.lineTo(x, y)
        paper.stroke()
        paper.beginPath()
        paper.roundRect(box.x, box.y, box.w, box.h, 4)
        paper.fillStyle = look.dark ? '#edf0ec' : '#15181a'
        paper.fill()
        paper.fillStyle = look.dark ? '#15181a' : '#ffffff'
        paper.fillText(text, x, y + 1)
      }
    }

    const draw = () => {
      if (!el.width || !el.height) return
      const t = clock.time
      const theme = document.documentElement.dataset.theme
      const look = circuitLook(replay, t, theme === 'dark' || (theme !== 'light' && dark.matches))
      const key = JSON.stringify(look)
      if (key !== painted) {
        paintCircuit(look)
        painted = key
      }
      ctx.clearRect(0, 0, w, h)
      // Pixel for pixel, because the size in CSS pixels can be a fraction and would blur it.
      ctx.save()
      ctx.resetTransform()
      ctx.globalCompositeOperation = 'copy'
      ctx.drawImage(sheet, 0, 0)
      ctx.restore()

      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = FONT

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
        ctx.arc(x, y, mini ? (on ? 6 : 4) : on ? 9 : 6.5, 0, Math.PI * 2)
        ctx.fillStyle = r.driver.color
        ctx.fill()
        ctx.lineWidth = mini ? (on ? 2 : 1) : on ? 3 : 1.5
        ctx.strokeStyle = '#fff'
        ctx.stroke()
        if (mini) continue
        // Team colours can match the road's, so a dark rim keeps every car apart from it.
        ctx.beginPath()
        ctx.arc(x, y, on ? 11 : 7.75, 0, Math.PI * 2)
        ctx.lineWidth = 1
        ctx.strokeStyle = '#15181a'
        ctx.stroke()
      }

      // Name the top three and the followed car, skipping any that would overlap.
      const taken: Box[] = labels.map((l) => l.box)
      const named = rows.filter((r) => r.car === selected || (!mini && r.position <= 3))
      named.sort((a, b) => Number(b.car === selected) - Number(a.car === selected))
      for (const r of named) {
        const p = hits.current.find((q) => q.car === r.car)
        if (!p) continue
        const spot = [[0, -21], [0, 21], [31, 0], [-31, 0]]
          .map(([dx, dy]) => ({ x: p.x + dx, y: p.y + dy }))
          .find((s) => s.x > 22 && s.x < w - 22 && s.y > 12 && s.y < h - 12 &&
            taken.every((q) => s.x + 21 < q.x || s.x - 21 > q.x + q.w || s.y + 11 < q.y || s.y - 11 > q.y + q.h))
        if (!spot) continue
        taken.push({ x: spot.x - 19, y: spot.y - 9.5, w: 38, h: 19 })
        const on = r.car === selected
        ctx.fillStyle = on ? r.driver.color : '#fff'
        ctx.beginPath()
        ctx.roundRect(spot.x - 19, spot.y - 9.5, 38, 19, 4)
        ctx.fill()
        if (!mini) {
          ctx.lineWidth = 1
          ctx.strokeStyle = '#15181a'
          ctx.stroke()
        }
        ctx.fillStyle = on ? inkOn(r.driver.color) : '#111'
        ctx.fillText(r.driver.code, spot.x, spot.y + 1)
      }
    }

    const repaint = () => {
      painted = ''
      draw()
    }
    const relayout = () => {
      layout()
      repaint()
    }
    relayout()
    document.fonts?.ready.then(relayout) // label sizes depend on the font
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
  }, [replay, clock, selected, mini, tight, circuit, show])

  const pick = (e: React.MouseEvent) => {
    const box = canvas.current!.getBoundingClientRect()
    const [x, y] = [e.clientX - box.left, e.clientY - box.top]
    const near = hits.current
      .map((p) => ({ car: p.car, d: Math.hypot(p.x - x, p.y - y) }))
      .sort((a, b) => a.d - b.d)[0]
    onSelect(near && near.d < 26 ? near.car : null)
  }

  const map = (
    <canvas ref={canvas} className={mini ? 'map mini' : 'map'} onClick={pick} role="img"
      aria-label={`Map of ${replay.meta.circuit} with every car. Use the running order to follow a driver.`} />
  )
  if (mini || !circuit) return map
  return (
    <>
      {map}
      <div className="map-key">
        {show.sectors ? (
          <p>{SECTOR_COLORS.map((color, i) => <span key={color}><i style={{ background: color }} />S<em>ector </em>{i + 1}</span>)}</p>
        ) : (
          <p><em>Height </em>0<i className="ramp" />{Math.round(Math.max(...circuit.z))} m</p>
        )}
        <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>
        <div role="group" aria-label="Show on the map">
          <button type="button" aria-pressed={show.sectors} onClick={() => toggle('sectors')}>Sectors</button>
          <button type="button" aria-pressed={show.corners} onClick={() => toggle('corners')}>Corners</button>
        </div>
      </div>
    </>
  )
}
