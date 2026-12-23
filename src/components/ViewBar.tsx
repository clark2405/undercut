import type { View } from '../three/cameras'

export const VIEWS: { id: View; name: string }[] = [
  { id: 'map', name: 'Map' },
  { id: 'tv', name: 'TV' },
  { id: 'chase', name: 'Chase' },
  { id: 'onboard', name: 'Onboard' },
  { id: 'heli', name: 'Helicopter' },
]

export function ViewBar({ view, onView }: { view: View; onView: (view: View) => void }) {
  return (
    <div className="views segments" role="group" aria-label="Camera">
      {VIEWS.map((v) => (
        <button key={v.id} id={`view-${v.id}`} aria-pressed={v.id === view} onClick={() => onView(v.id)}>{v.name}</button>
      ))}
    </div>
  )
}
