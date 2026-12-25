import * as THREE from 'three'
import type { Point } from '../env-road'
import type { Ledge } from '../facade-parts'
import { inside } from '../mesh'
import { people } from '../people'
import { random } from '../textures'
import type { Site } from './own'

/** What hangs on and stands on the balconies of the houses with real fronts: guests on race day, and awnings. */

/** Metres from the feet to the top of the picture of people who stand. */
const STANDING = 1.72

/** A place on a ledge, `f` of the way from its left to its right end, `up` over its floor and `out` in front of it. */
export function onLedge({ a, b }: Ledge, f: number, up = 0, out = 0): Point {
  const [dx, dz] = [b[0] - a[0], b[2] - a[2]]
  const long = Math.hypot(dx, dz) || 1
  return [a[0] + dx * f - (dz / long) * out, a[1] + up, a[2] + dz * f + (dx / long) * out]
}

const longOf = ({ a, b }: Ledge) => Math.hypot(b[0] - a[0], b[2] - a[2])

/** The way a ledge looks out, against the way to the nearest piece of road: 1 is straight at it. */
function faces(site: Site, l: Ledge) {
  const m = onLedge(l, 0.5)
  const s = site.course.survey(m[0], m[2])
  const c = site.course.at(s.progress)
  const out = onLedge(l, 0.5, 0, 1)
  return { away: s.away, up: m[1] - s.y, faces: ((c.x - m[0]) * (out[0] - m[0]) + (c.z - m[2]) * (out[2] - m[2])) / (s.away || 1) }
}

/** People on the balconies and roofs that look at the road from within `near` metres. `share` of the places are taken, and nearly all where people are known to stand. */
export function guests(site: Site, { near = 45, share = 0.4, roofs = 0.5, seed = 41 }: { near?: number; share?: number; roofs?: number; seed?: number } = {}) {
  const next = random(seed)
  for (const l of site.ledges ?? []) {
    const { away, up, faces: way } = faces(site, l)
    if (away > near || up > 34 || way < 0.35) continue
    const n = Math.max(1, Math.round(longOf(l) / 3.6))
    for (let i = 0; i < n; i++) {
      if (next() > (l.people ? 0.92 : l.roof ? roofs : share)) continue
      const f = next() * 0.25
      people(site.seats, onLedge(l, (i + f) / n), onLedge(l, (i + f + 0.7) / n), next(), undefined, STANDING)
    }
  }
}

/** Sloping awnings over the balconies of the house at a place on the map, over `share` of its bays. */
export function shades(site: Site, x: number, z: number, { colors, share = 0.5, bay = 3.6, out = 0.95, seed = 7 }: { colors: readonly string[]; share?: number; bay?: number; out?: number; seed?: number }) {
  const next = random(seed)
  const paints = colors.map((hex) => new THREE.Color(hex).multiplyScalar(site.bright * 1.1))
  site.out.kind = 0
  for (const l of site.ledges ?? []) {
    if (l.roof || !inside([...l.house], x, z)) continue
    const n = Math.max(1, Math.round(longOf(l) / bay))
    for (let i = 0; i < n; i++) {
      if (next() > share) continue
      const paint = paints[Math.floor(next() * paints.length)]
      const [f0, f1, high, low] = [(i + 0.06) / n, (i + 0.94) / n, l.high - 0.3, l.high - 1.05]
      const [a, b, c, d] = [onLedge(l, f0, high, 0.08 - l.back), onLedge(l, f1, high, 0.08 - l.back), onLedge(l, f1, low, out), onLedge(l, f0, low, out)]
      const down = (p: Point, by: number): Point => [p[0], p[1] - by, p[2]]
      site.out.quad(d, c, b, a, paint)
      site.out.quad(down(d, 0.28), down(c, 0.28), c, d, paint)
      site.out.quad(down(a, 0.05), down(b, 0.05), down(c, 0.05), down(d, 0.05), paint)
    }
  }
}

/** What stands on flat roofs by the road: lift houses, machines, boxes with green, and sails over a terrace. */
export function rooftops(site: Site, near = 60, seed = 23) {
  const next = random(seed)
  const done = new Set<Ledge['house']>()
  const c = (hex: string) => new THREE.Color(hex).multiplyScalar(site.bright)
  for (const l of site.ledges ?? []) {
    if (!l.roof || done.has(l.house) || longOf(l) < 9 || faces(site, l).away > near) continue
    done.add(l.house)
    const y = l.a[1]
    const n = Math.min(4, Math.round(longOf(l) / 9))
    for (let i = 0; i < n; i++) {
      const [f, half, back] = [(i + 0.3 + next() * 0.4) / n, 1.4 + next() * 1.8, 3.4 + next() * 3]
      const foot = (s: number, out: number, up = 0): Point => {
        const p = onLedge(l, f, up, -out)
        const q = onLedge(l, f + 0.01, up, -out)
        const long = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1
        return [p[0] + ((q[0] - p[0]) / long) * s, y + up, p[2] + ((q[2] - p[2]) / long) * s]
      }
      const deep = 1.2 + next() * 1.6
      if ([[-half, back], [half, back], [half, back + deep], [-half, back + deep]].some(([s, o]) => !inside([...l.house], foot(s, o)[0], foot(s, o)[2]))) continue
      const kind = next()
      const [high, color, lid] = kind < 0.35 ? [2.7, '#e4ddcc', '#b9b3a6'] : kind < 0.65 ? [0.9, '#cfc5b2', '#4f7238'] : [1.3, '#b9bec0', '#a9aeb0']
      const ring = [[-half, back], [half, back], [half, back + deep], [-half, back + deep]]
      site.out.kind = 0
      ring.forEach(([s, o], k) => {
        const [t, p] = ring[(k + 1) % 4]
        site.out.quad(foot(s, o), foot(t, p), foot(t, p, high), foot(s, o, high), c(color))
      })
      site.out.quad(foot(-half, back, high), foot(half, back, high), foot(half, back + deep, high), foot(-half, back + deep, high), c(lid))
    }
  }
}
