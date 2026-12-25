import * as THREE from 'three'
import type { Course } from '../engine/course'
import type { Slice, StandPlan } from './env-stands'
import type { Block } from './env-buildings'

const [L, R] = [-1, 1] as const
/** From and to in percent of the lap, the side, metres deep, height of the back row, and metres from the edge of the road. On a quay it may reach out over the water. */
type Row = [from: number, to: number, side: -1 | 1, deep: number, tall: number, away?: number, roof?: boolean, quay?: boolean]

/**
 * Grandstands that only go up for the race, so no map has them. Placed by the seating plans of
 * each race: opposite the pits, and round the corners people buy seats for.
 */
const ROWS: Record<string, Row[]> = {
  baku: [[97, 104.2, R, 15, 8.5], [4.4, 5.6, R, 12, 7, 14], [9.8, 11.2, R, 12, 7, 10], [16, 19.5, R, 10, 6], [24.2, 25.6, R, 11, 6.5, 10], [67.2, 69, R, 12, 7, 9], [78.6, 82, L, 11, 6.5], [90, 93, L, 11, 6.5]],
  'las-vegas': [[98.7, 104.8, R, 20, 12], [5, 6.3, R, 15, 9, 14], [9, 10.6, L, 14, 8, 10], [11.4, 12.8, L, 14, 8, 9], [24.9, 26.8, L, 16, 9, 12], [27.4, 29.6, R, 14, 8], [30, 33, L, 14, 8], [38.5, 42.5, R, 14, 8], [51.4, 53.2, R, 14, 8, 9], [82.6, 84.6, R, 14, 8, 10], [87, 91, R, 14, 8]],
  madring: [[97.8, 106.4, L, 20, 12], [7.2, 8.6, R, 15, 9, 9], [8.8, 10, L, 15, 9, 9], [27.6, 29, R, 13, 8, 8], [34.6, 35.8, L, 13, 8, 9], [36, 37.4, R, 13, 8, 9], [42.4, 44.4, R, 13, 8, 9], [46.2, 52.8, L, 26, 15, 10], [60.4, 61.8, R, 13, 8, 9], [73, 74.6, L, 13, 8, 9], [80, 83, L, 15, 9, 9], [90.4, 92, L, 14, 8, 9], [95.9, 97.6, L, 14, 8, 9]],
  melbourne: [[96.5, 103.6, L, 15, 9, 14, true], [5.4, 7.4, L, 13, 8, 32], [19.8, 21.4, L, 12, 7, 26], [87, 88.4, R, 12, 7, 16], [90, 91.6, L, 12, 7, 18]],
  'monte-carlo': [[4.6, 6.4, L, 10, 6.5], [25.2, 26.8, R, 9, 6], [62.6, 64.6, R, 9, 6], [66, 75, L, 10, 7, 4.5, false, true], [76.4, 80.4, L, 10, 6.5], [81.6, 86, L, 12, 8], [88, 89.8, L, 9, 6]],
  montreal: [[95.4, 103.4, R, 16, 9, 8], [4.2, 5.8, R, 14, 8, 14], [6.8, 8.4, L, 14, 8, 14], [60.2, 62.4, L, 16, 9, 16], [57, 60, R, 12, 7, 10], [87.2, 88.8, L, 12, 7, 9]],
  singapore: [[97.6, 105.6, R, 16, 9.5], [6.9, 8.8, R, 14, 8.5, 9], [10.4, 11.9, R, 13, 8, 9], [34.6, 36.6, R, 11, 7, 8], [46.2, 51.5, L, 12, 7], [72.2, 74, L, 12, 7, 8], [79, 86.5, R, 14, 8.5], [90.4, 93.4, L, 13, 8]],
  suzuka: [[98.4, 110.4, L, 30, 17, 12, true], [11.4, 15.6, L, 18, 10, 34], [18.4, 19.9, R, 13, 7, 16], [38, 39.6, L, 11, 6.5, 24], [49.4, 51.4, R, 15, 9, 20], [65, 68.6, R, 13, 7, 30], [91.4, 93.6, L, 14, 8, 20], [94, 96.4, L, 14, 8, 16]],
  zandvoort: [[96, 107, L, 16, 10, 14], [7.6, 10.2, L, 20, 12, 26], [18.6, 20.4, R, 14, 9, 14], [32, 34, L, 12, 7, 20], [71.6, 73.4, L, 16, 10, 18], [74, 76, R, 16, 10, 16], [80.8, 82.8, L, 13, 8, 18], [87.4, 90, L, 16, 10, 14]],
}

const STEP = 6
/** Slices in one stand, before an aisle. */
const LONG = 9

/** The stands of a race, cut into pieces wherever something else has the ground. `taken` tells whether it does. */
export function raceStands(slug: string, course: Course, taken: (x: number, z: number, progress: number, quay: boolean) => boolean): { block: Block; plan: StandPlan }[] {
  const out: { block: Block; plan: StandPlan }[] = []
  for (const [from, to, side, deep, tall, away = 5.5, roofed = false, quay = false] of ROWS[slug] ?? []) {
    let run: Slice[] = []
    const close = () => {
      if (run.length > 3) {
        const pts = [...run.map((s) => s.near), ...run.map((s) => s.far).reverse()]
        const low = pts.map((p) => course.survey(p.x, p.y))
        const base = Math.min(...low.map((s) => s.y))
        const block = { pts, h: tall + (roofed ? 6 : 1), base, away: low.map((s) => s.away), box: new THREE.Box2().setFromPoints(pts) }
        out.push({ block, plan: { runs: [run], base, tall, roofed } })
      }
      run = []
    }
    const n = Math.round(((to - from) / 100) * course.length / STEP)
    for (let i = 0; i <= n; i++) {
      const at = (from + ((to - from) * i) / n) / 100
      const p = course.at(at)
      const e = course.edges(at)
      const near = (side < 0 ? e.left : e.right) + away
      const spot = (d: number) => new THREE.Vector2(p.x - p.dz * d * side, p.z + p.dx * d * side)
      let open = true
      for (let d = near - 1; open && d <= near + deep + 1.5; d += 2.5) {
        const q = spot(d)
        // On the inside of a bend the back rows would come out at another piece of road.
        open = course.survey(q.x, q.y).away > d - 1.6 && !taken(q.x, q.y, at, quay)
      }
      if (!open || run.length > LONG) close()
      if (open) run.push({ near: spot(near), far: spot(near + deep) })
      if (run.length === 1 && out.length && i > 0 && out[out.length - 1].plan.runs[0].at(-1)!.near.distanceTo(run[0].near) < STEP * 0.9) run = []
    }
    close()
  }
  return out
}
