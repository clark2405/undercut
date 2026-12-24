import { type PointerEvent, type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import './Cards.css'

const KEY = 'undercut-cards'
/** Pixels a finger has to move before the cards go along, so a tap stays a tap. */
const SLACK = 10
/** And before letting go puts them at the other end. */
const ENOUGH = 48

function remembered(): boolean | null {
  try {
    const at = localStorage.getItem(KEY)
    return at === 'top' ? true : at === 'bottom' ? false : null
  } catch {
    return null
  }
}

/**
 * The map and the speed over the 3D view. On phones they lie side by side and can be dragged, or sent
 * with the arrow, to the top or the bottom of the picture. `usual` is where they are until someone moves them.
 */
export function Cards({ usual, children }: { usual: 'top' | 'bottom'; children: ReactNode }) {
  const [chosen, setChosen] = useState(remembered)
  const high = chosen ?? usual === 'top'
  const box = useRef<HTMLDivElement>(null)
  const grip = useRef<{ id: number; y: number; by: number; moving: boolean } | null>(null)
  const was = useRef<number | null>(null)

  const send = (up: boolean) => {
    was.current = box.current!.getBoundingClientRect().top
    setChosen(up)
    try {
      localStorage.setItem(KEY, up ? 'top' : 'bottom')
    } catch { /* Private windows may refuse. The choice then lasts until the page is closed. */ }
  }
  // Slides from where the cards were to where they are now.
  const settle = (from: number) => {
    const el = box.current!
    el.style.translate = ''
    const by = from - el.getBoundingClientRect().top
    if (Math.abs(by) > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.animate([{ translate: `0 ${by}px` }, { translate: '0 0' }], { duration: 260, easing: 'cubic-bezier(.2, .8, .3, 1)' })
    }
  }
  useLayoutEffect(() => {
    if (was.current !== null) settle(was.current)
    was.current = null
  }, [high])

  const down = (e: PointerEvent) => {
    // On larger screens the cards have places of their own.
    if (e.button || grip.current || getComputedStyle(box.current!).display === 'contents') return
    grip.current = { id: e.pointerId, y: e.clientY, by: 0, moving: false }
  }
  const move = (e: PointerEvent) => {
    const g = grip.current
    if (g?.id !== e.pointerId) return
    const by = e.clientY - g.y
    if (!g.moving && Math.abs(by) < SLACK) return
    if (!g.moving) box.current!.setPointerCapture(e.pointerId)
    g.moving = true
    const room = box.current!.parentElement!.clientHeight - box.current!.offsetHeight - 20
    g.by = Math.max(high ? 0 : -room, Math.min(high ? room : 0, by))
    box.current!.style.translate = `0 ${g.by}px`
  }
  const up = (e: PointerEvent) => {
    const g = grip.current
    if (g?.id !== e.pointerId) return
    grip.current = null
    if (!g.moving) return
    if (e.type === 'pointerup' && Math.abs(g.by) > ENOUGH) send(!high)
    else settle(box.current!.getBoundingClientRect().top)
  }

  return (
    <div ref={box} className={high ? 'floats raised' : 'floats'} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {children}
      <button id="move-cards" className="flip" onClick={() => send(!high)} aria-label={high ? 'Move the map and speed to the bottom' : 'Move the map and speed to the top'}>
        <svg viewBox="0 0 24 24" width="20" height="20" className="line-icon" aria-hidden="true"><path d={high ? 'M12 5v13M6 12.5l6 6 6-6' : 'M12 19V6M6 11.5l6-6 6 6'} /></svg>
      </button>
    </div>
  )
}
