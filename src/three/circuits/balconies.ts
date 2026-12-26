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

/**
 * People on the balconies and roofs that look at the road from within `near` metres. `share` of the places are taken, and nearly all where people are known to stand.
 * With `deep` they stand that many rows deep on roofs, thinner towards the back, on roofs up to `wide` metres from the road.
 */
export function guests(site: Site, { near = 45, share = 0.4, roofs = 0.5, seed = 41, deep = 1, wide = near }: { near?: number; share?: number; roofs?: number; seed?: number; deep?: number; wide?: number } = {}) {
  const next = random(seed)
  const back = random(seed + 1)
  for (const l of site.ledges ?? []) {
    const { away, up, faces: way } = faces(site, l)
    if (away > (l.roof ? wide : near) || up > 34 || way < 0.35) continue
    const n = Math.max(1, Math.round(longOf(l) / 3.6))
    for (let i = 0; i < n; i++) {
      if (next() > (l.people ? 0.92 : l.roof ? roofs : share)) continue
      const f = next() * 0.25
      const [p, q, roll] = [onLedge(l, (i + f) / n), onLedge(l, (i + f + 0.7) / n), next()]
      // The edge of a roof may run past a corner of the house.
      if (l.roof && ![p, q].every((e) => inside([...l.house], e[0], e[2]))) continue
      people(site.seats, p, q, roll, undefined, STANDING)
      if (l.roof) for (let r = 1; r < deep && back() < 0.8; r++) {
        const g = back() * 0.3 - 0.1
        const [a, b] = [g, g + 0.5 + back() * 0.3].map((m) => onLedge(l, (i + m) / n, 0, -r * (0.8 + back() * 0.5)))
        if (inside([...l.house], a[0], a[2]) && inside([...l.house], b[0], b[2])) people(site.seats, a, b, back(), undefined, STANDING)
      }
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

/** What lies and stands on flat roofs by the road: other paving, beds, small pools, lift houses, machines and sails. */
export function rooftops(site: Site, near = 150, seed = 23) {
  const next = random(seed)
  const done = new Set<Ledge['house']>()
  const c = (hex: string) => new THREE.Color(hex).multiplyScalar(site.bright)
  const [clay, slabs, pale, green, hedge, rim, water, wall, lid, metal, sail] = ['#a8603f', '#d8c9a8', '#e6dfcf', '#5d7a3c', '#456531', '#ddd3bd', '#5fb7c4', '#e9e0cc', '#b3aa98', '#b4babd', '#f4efe2'].map(c)
  site.out.kind = 0
  for (const l of site.ledges ?? []) {
    if (!l.roof || done.has(l.house) || longOf(l) < 7 || faces(site, l).away > near) continue
    done.add(l.house)
    const house = [...l.house]
    const y = l.a[1]
    // Along the edge of the roof, and back from it.
    const long = longOf(l)
    const [ux, uz] = [(l.b[0] - l.a[0]) / long, (l.b[2] - l.a[2]) / long]
    const spot = (s: number, back: number, up: number): Point => [l.a[0] + ux * s + uz * back, y + up, l.a[2] + uz * s - ux * back]
    const [ss, os] = [house.map((p) => (p.x - l.a[0]) * ux + (p.y - l.a[2]) * uz), house.map((p) => (p.x - l.a[0]) * uz - (p.y - l.a[2]) * ux)]
    const [s0, s1, o1] = [Math.min(...ss), Math.max(...ss), Math.max(...os)]
    const fits = (a: number, b: number, d: number, e: number) => [[a, d], [b, d], [b, e], [a, e], [(a + b) / 2, d], [(a + b) / 2, e]].every(([s, o]) => {
      const p = spot(s, o, 0)
      return inside(house, p[0], p[2])
    })
    const flat = (a: number, b: number, d: number, e: number, up: number, color: THREE.Color) => site.out.quad(spot(a, d, up), spot(b, d, up), spot(b, e, up), spot(a, e, up), color)
    const box = (a: number, b: number, d: number, e: number, high: number, side: THREE.Color, top: THREE.Color) => {
      const ring = [[a, d], [b, d], [b, e], [a, e]]
      ring.forEach(([s, o], k) => {
        const [t, p] = ring[(k + 1) % 4]
        site.out.quad(spot(s, o, 0), spot(t, p, 0), spot(t, p, high), spot(s, o, high), side)
      })
      flat(a, b, d, e, high, top)
    }
    for (let s = s0 + 1; s < s1 - 4; ) {
      const wide = 5 + next() * 5
      for (let o = 1.2; o < o1 - 3; ) {
        const deep = 4 + next() * 4
        const [a, b, d, e, roll] = [s, s + wide - 0.5, o, o + deep - 0.5, next()]
        o += deep
        if (!fits(a - 0.4, b + 0.4, d - 0.4, e + 0.4)) continue
        if (roll < 0.52) flat(a, b, d, e, 0.05, [clay, slabs, pale, slabs][Math.floor(roll * 31) % 4])
        if (roll < 0.12) flat(a + 0.8, b - 0.8, d + 0.6, d + 2.6, 2.4, sail)
        else if (roll < 0.2) box(a + 0.3, b - 0.3, d + 0.2, d + 1.1, 0.8, rim, hedge)
        else if (roll < 0.52) continue
        else if (roll < 0.66) flat(a, b, d, e, 0.06, green)
        else if (roll < 0.7) {
          flat(a, b, d, e, 0.06, pale)
          flat(a + 0.8, b - 0.8, d + 0.7, e - 0.7, 0.12, water)
        } else if (roll < 0.78) box(a, a + Math.min(3.6, wide - 1), d, d + 3, 2.7, wall, lid)
        else if (roll < 0.88) box(a + 0.5, a + 2.6, d + 0.5, d + 1.9, 1.2, metal, metal)
      }
      s += wide
    }
  }
}
