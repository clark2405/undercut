import * as THREE from 'three'

type V3 = readonly [number, number, number]

/** Where a line from a to b comes closest to a point: how far along it, from 0 to 1, and how far from it that is. */
export function nearLine(ax: number, az: number, bx: number, bz: number, p: THREE.Vector2) {
  const [x, z] = [bx - ax, bz - az]
  const f = THREE.MathUtils.clamp(((p.x - ax) * x + (p.y - az) * z) / (x * x + z * z || 1), 0, 1)
  return { f, gap: Math.hypot(ax + x * f - p.x, az + z * f - p.y) }
}

const hues = new Map<string, THREE.Color>()

/** A colour by its name, read only once however many faces have it. Not to be changed by whoever gets it. */
export function hue(name: string): Readonly<THREE.Color> {
  let c = hues.get(name)
  if (!c) hues.set(name, (c = new THREE.Color(name)))
  return c
}

/** Collects quads and triangles into one geometry, so a whole surface is one draw call. */
export class Builder {
  private position: number[] = []
  private color: number[] = []
  private uv: number[] = []
  private index: number[] = []
  private kinds: number[] = []
  /** Which surface the next faces show, for materials that hold several. Left out while it is null. */
  kind: number | null = null

  private vertex(p: V3, c: THREE.Color, u: number, v: number) {
    // Worlds have hundreds of thousands of these, and spreading the three numbers takes several times as long.
    this.position.push(p[0], p[1], p[2])
    this.color.push(c.r, c.g, c.b)
    this.uv.push(u, v)
    if (this.kind !== null) this.kinds.push(this.kind)
    return this.position.length / 3 - 1
  }

  /** Corners in order round the shape. `far` colours the b to c side, to fade across. */
  quad(a: V3, b: V3, c: V3, d: V3, color: THREE.Color, uv: readonly number[] = [0, 0, 1, 0, 1, 1, 0, 1], far = color) {
    const i = this.vertex(a, color, uv[0], uv[1])
    this.vertex(b, far, uv[2], uv[3])
    this.vertex(c, far, uv[4], uv[5])
    this.vertex(d, color, uv[6], uv[7])
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }

  triangle(a: V3, b: V3, c: V3, color: THREE.Color, uv: readonly number[] = [0, 0, 0, 0, 0, 0]) {
    const i = this.vertex(a, color, uv[0], uv[1])
    this.vertex(b, color, uv[2], uv[3])
    this.vertex(c, color, uv[4], uv[5])
    this.index.push(i, i + 1, i + 2)
  }

  /** Rows of points joined to one surface that is lit smoothly, with a colour of its own at every point. `tile` is how much ground its picture covers. */
  sheet(rows: readonly (readonly V3[])[], paint: (row: number, at: number) => THREE.Color, tile: (row: number, at: number) => readonly [number, number] = () => [0, 0]) {
    const first = rows.map((row, i) => row.map((p, j) => this.vertex(p, paint(i, j), ...tile(i, j)))[0])
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[i].length; j++) {
      const [a, d] = [first[i] + j, first[i + 1] + j]
      this.index.push(a, a + 1, d + 1, a, d + 1, d)
    }
  }

  /** An upright box turned to point along (dx, dz). */
  box(x: number, y: number, z: number, wide: number, tall: number, long: number, dx: number, dz: number, color: THREE.Color) {
    const at = (s: number, h: number, f: number): V3 =>
      [x - dz * s * wide / 2 + dx * f * long / 2, y + h * tall, z + dx * s * wide / 2 + dz * f * long / 2]
    const [a, b, c, d] = [at(-1, 0, -1), at(1, 0, -1), at(1, 0, 1), at(-1, 0, 1)]
    const [e, f, g, h] = [at(-1, 1, -1), at(1, 1, -1), at(1, 1, 1), at(-1, 1, 1)]
    this.quad(a, b, f, e, color)
    this.quad(b, c, g, f, color)
    this.quad(c, d, h, g, color)
    this.quad(d, a, e, h, color)
    this.quad(e, f, g, h, color)
    this.quad(d, c, b, a, color)
  }

  get triangles() {
    return this.index.length / 3
  }

  get empty() {
    return this.index.length === 0
  }

  build() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    if (this.kinds.length) g.setAttribute('kind', new THREE.Float32BufferAttribute(this.kinds, 1))
    g.setIndex(this.index)
    g.computeVertexNormals()
    return g
  }
}

/** Rings arrive in decimetres with north up. Returns metres with z pointing south, wound one way. */
export function outline(ring: number[]): THREE.Vector2[] {
  const pts: THREE.Vector2[] = []
  for (let i = 0; i + 1 < ring.length; i += 2) pts.push(new THREE.Vector2(ring[i] / 10, -ring[i + 1] / 10))
  if (pts.length > 1 && pts[0].distanceTo(pts[pts.length - 1]) < 0.05) pts.pop()
  if (pts.length > 2 && THREE.ShapeUtils.isClockWise(pts)) pts.reverse()
  return pts
}

export function inside(pts: THREE.Vector2[], x: number, z: number) {
  let hit = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [a, b] = [pts[i], pts[j]]
    if (a.y > z !== b.y > z && x < ((b.x - a.x) * (z - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}
