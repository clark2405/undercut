import type { Course } from '../../engine/course'
import type { P3 } from '../landmark-kit'
import { random } from '../textures'
import type { Planted, Site } from './own'
import { kitAt } from './parts'

/** What stands round Austin's circuit as far as the eye can see: woods, low ridges, farms, a radio mast, and the coasters by the north gate. */

/** Low wooded ridges, each paler and bluer than the one before it: metres away, height of the lowest and the highest crests, and colours. */
const RIDGES = [[3350, 24, 62, '#56613c', '#5f683f'], [4500, 56, 122, '#6b7c72', '#73837a'], [5500, 96, 190, '#8799aa', '#8f9fae']] as const
function ridges(site: Site) {
  const { x0, x1, z0, z1 } = site.course.bounds()
  const [cx, cz, foot] = [(x0 + x1) / 2, (z0 + z1) / 2, site.course.at(0).y]
  const k = kitAt(site, 0, 0, 0, 1, site.bright * 0.95, 0)
  RIDGES.forEach(([out, low, high, ...colors], r) => {
    const n = 132
    const crest = (i: number) => {
      const a = ((i % n) / n) * Math.PI * 2
      const roll = 0.5 + 0.24 * Math.sin(a * 5 + r * 2.1) + 0.16 * Math.sin(a * 13 + r * 4) + 0.1 * Math.sin(a * 31 + r)
      // The tops of the trees leave it a little ragged.
      return low + (high - low) * roll + Math.sin(i * 2.7 + r) * (3.2 - r)
    }
    const p = (i: number, y: number): P3 => [cx + Math.sin((i / n) * Math.PI * 2) * out, foot + y, cz - Math.cos((i / n) * Math.PI * 2) * out]
    for (let i = 0; i < n; i++) k.quad(p(i, -90), p(i + 1, -90), p(i + 1, crest(i + 1)), p(i, crest(i)), colors[i % 3 ? 0 : 1])
  })
}

const BLUE = '#3c62a8'

/** The lattice mast on the rise behind turn 7, seen from the tower right behind the flag. */
function radio(site: Site) {
  const k = kitAt(site, 2392, -634)
  const [tall, half] = [126, 1.5]
  const corner = (i: number, y: number): P3 => [Math.cos((i / 3) * Math.PI * 2) * half, y, Math.sin((i / 3) * Math.PI * 2) * half]
  for (let i = 0; i < 3; i++) {
    k.beam(corner(i, 0), corner(i, tall), 0.5, '#b9aaa4')
    for (let y = 0; y < tall; y += 9) k.beam(corner(i, y), corner(i + 1, y + 9), 0.26, y % 36 < 18 ? '#a8685c' : '#c9c8c4')
    for (const y of [50, 92, 122]) k.beam([0, y, 0], [Math.cos(((i + 0.5) / 3) * Math.PI * 2) * 62, 0, Math.sin(((i + 0.5) / 3) * Math.PI * 2) * 62], 0.12, '#9aa0a3')
  }
  for (const y of [70, 104]) k.box(0, y, 0, 5, 2.4, 5, '#d8d8d4', 'truss')
}

/** Farms and houses among the trees, with low roofs, and the pale house on the rise. */
function farms(site: Site) {
  const next = random(67)
  const house = (x: number, z: number, w: number, d: number, tall: number, wall: string, top: string) => {
    if (!site.free(x, z)) return
    const k = kitAt(site, x, z, Math.sin(x), Math.cos(x))
    k.box(0, 0, 0, w, tall, d, wall)
    k.roof(0, tall, 0, w + 1, d * 0.24, d + 1, top)
  }
  house(1525, -385, 30, 14, 7, '#d6cdb8', '#a59f92')
  for (let i = 0; i < 14; i++) {
    const a = next() * Math.PI * 2
    const r = 900 + next() * 1300
    const [x, z] = [600 + Math.sin(a) * r * 1.15, Math.cos(a) * r]
    for (let j = 0; j < 3; j++) house(x + (next() - 0.5) * 110, z + (next() - 0.5) * 110, 12 + next() * 16, 8 + next() * 5, 3.4 + next() * 1.6, ['#d9d3c4', '#cfc6b2', '#b9b1a1', '#e0ddd4'][Math.floor(next() * 4)], ['#b9bcbb', '#8d8a84', '#9a5f4c', '#d3d4d0'][Math.floor(next() * 4)])
  }
}

/** The park at the north gate: a blue coaster whose hoop stands by the road and whose track runs over it to the lake, and a dark one round a white tower. */
function coasters(site: Site) {
  const track = (k: ReturnType<typeof kitAt>, line: readonly P3[], color: string, leg: string, every = 2) => {
    for (const s of [-0.6, 0.6]) k.path(line.map(([x, y, z]): P3 => [x + s, y, z + s * 0.4]), 0.46, color)
    line.forEach(([x, y, z], i) => {
      if (i % every || y < 2) return
      for (const s of [-1, 1]) k.beam([x + s * y * 0.13, 0, z + s * 0.8], [x, y - 0.8, z], 0.34, leg)
    })
  }
  // Its front looks along the road, so that the hoop stands on the left and the lake lies on the right.
  const k = kitAt(site, -38, -452, 0.75, -0.66)
  const hoop = Array.from({ length: 13 }, (_, i): P3 => {
    const a = Math.PI - (i / 12) * Math.PI
    return [-52 + Math.cos(a) * 9, 20 + Math.sin(a) * 10, -14]
  })
  track(k, [[-61, 1, -14], ...hoop, [-42, 11, -13], [-39, 5, -11], [-34, 1.8, -8], [-24, 4.5, -4], [-12, 8.4, 0], [0, 9.2, 0], [12, 8, 0], [22, 3, -2], [30, 9, -8], [34, 18, -14], [39, 20, -18], [44, 17, -16], [47, 6, -12], [52, 3, -8], [57, 11, -8], [61, 24, -10]], BLUE, BLUE)
  for (const x of [-61, -43]) k.lattice(x, 0, -14, 4.6, 1.6, 21, BLUE, 3)
  k.lattice(63, 0, -10, 6, 1.4, 25, BLUE, 3)
  k.box(-48, 0, 8, 15, 4.6, 9, '#dfe1e0', 'plain', '#dfe4e6')
  // The dark one.
  const q = kitAt(site, 52, -424, 0.75, -0.66)
  q.lattice(0, 0, 0, 7, 3.4, 37, '#e6e8e8', 4)
  track(q, [[2, 36, 0], [9, 36.6, 0], [13, 33, 0], [14.6, 24, 0], [16, 10, 0], [21, 3.4, 1], [28, 7, 5], [30, 14, 12], [24, 18, 18], [15, 14, 19], [9, 7, 14], [3, 3.5, 9], [-6, 6, 8], [-13, 12, 12], [-12, 15, 19], [-4, 11, 23], [6, 5, 24], [16, 2.4, 26]], '#2b2e33', '#dadddd')
  q.box(25, 0, -9, 18, 6.4, 12, '#e4e6e6', 'plain', '#dfe3e6')
  q.box(25, 0, -2.8, 18, 3.4, 0.6, '#2b3a66')
  // The white decks for cars across the road.
  const g = kitAt(site, 104, -592, 0.2, 0.98)
  for (let f = 0; f < 4; f++) {
    g.box(0, f * 3.2, 0, 92, 1.3, 42, '#dcdcd8')
    g.box(0, f * 3.2 + 1.3, 0, 90, 1.9, 40, '#4c5053')
  }
  for (const s of [-46, 46]) g.box(s, 0, 0, 5, 15, 12, '#d6d6d2')
}

export function horizon(site: Site) {
  ridges(site)
  radio(site)
  farms(site)
  coasters(site)
}

/** Belts of oak and cedar along the fields beyond the map, with single ones between them. */
export function belts(course: Course): Planted[] {
  const next = random(83)
  const out: Planted[] = []
  const { x0, x1, z0, z1 } = course.bounds()
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2]
  const tints = ['#5d6a3a', '#66693c', '#566238', '#6c6c42']
  for (let i = 0; i < 74; i++) {
    const [a, r] = [(i / 74) * Math.PI * 2 + next() * 0.2, 1 + ((i * 7) % 5) * 0.36 + next() * 0.2]
    const [x, z] = [cx + Math.sin(a) * ((x1 - x0) / 2 + 260) * r, cz + Math.cos(a) * ((z1 - z0) / 2 + 330) * r]
    const turn = Math.floor(next() * 3) * 0.9 + 0.3
    const long = 160 + next() * 330
    const tint = tints[i % tints.length]
    for (let m = -long / 2; m < long / 2; m += 11 + next() * 9) {
      const off = (next() - 0.5) * 34
      const [px, pz] = [x + Math.cos(turn) * m - Math.sin(turn) * off, z + Math.sin(turn) * m + Math.cos(turn) * off]
      // Inside this square every tree has its own place.
      if (px > -470 && px < 1710 && pz > -650 && pz < 670) continue
      out.push([px, pz, 0.62 + next() * 0.42, next() < 0.7 ? 'oak' : 'broadleaf', tint])
    }
  }
  return out
}
