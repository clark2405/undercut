import * as THREE from 'three'
import type { Point, Strip } from './env-road'
import { STEP } from './env-road'
import type { Species } from './env-places'
import { Builder } from './mesh'
import { canvasTexture, random } from './textures'
import type { Theme } from './theme'

/** One tree: where it stands, how big it is next to the usual one, and its colour. */
export interface Tree {
  x: number
  y: number
  z: number
  species: Species
  size: number
  turn: number
  tint: THREE.Color
}

const KINDS: Species[] = ['broadleaf', 'conifer', 'pine', 'palm']
/** Height and width in metres of a tree of size 1, for its shadow and its picture. */
export const TREE: Record<Species, { tall: number; wide: number }> = {
  broadleaf: { tall: 13.5, wide: 11 }, conifer: { tall: 19, wide: 8 }, pine: { tall: 14.5, wide: 10 }, palm: { tall: 11.5, wide: 8 },
}
/** Trees nearer than this are modelled leaf by leaf. The rest are pictures that face the camera. */
const NEAR = { high: 125, low: 45 }
const MOST = 700

/** The sheet: leaf pictures in the top row, a picture of each whole tree below, bark at the bottom right. */
const SHEET = 1024
const CELL = 256
/** Pixels left empty above each whole tree, or the picture over it would show in small copies. */
const GUARD = 36

type Card = { at: THREE.Vector3; u: THREE.Vector3; v: THREE.Vector3; normal: THREE.Vector3; light: number }

/** Leaf cards of each species, in metres for a tree of size 1. */
function cards(species: Species): Card[] {
  const next = random(KINDS.indexOf(species) + 21)
  const out: Card[] = []
  const add = (at: THREE.Vector3, out2: THREE.Vector3, wide: number, long: number, roll: number, light: number, normal = out2) => {
    const side = new THREE.Vector3().crossVectors(out2, Math.abs(out2.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize()
    const up = new THREE.Vector3().crossVectors(side, out2).normalize()
    const [c, s] = [Math.cos(roll), Math.sin(roll)]
    out.push({
      at, normal: normal.clone().normalize(), light,
      u: side.clone().multiplyScalar(c).addScaledVector(up, s).multiplyScalar(wide / 2),
      v: up.clone().multiplyScalar(c).addScaledVector(side, -s).multiplyScalar(long / 2),
    })
  }
  if (species === 'broadleaf' || species === 'pine') {
    const pine = species === 'pine'
    // The crown is a handful of round boughs.
    const boughs = pine
      ? [[0, 11.6, 0, 2.9], [2.6, 10.6, 0.8, 2.3], [-2.3, 10.9, 1.2, 2.3], [0.5, 10.2, -2.7, 2.2], [-1.2, 12.6, -0.8, 2], [1.2, 8.7, 2, 1.7]]
      : [[0, 10, 0, 3.4], [2.7, 8.1, 0.6, 2.9], [-2.5, 8.5, 1, 3], [0.6, 7.6, -2.8, 2.9], [-0.7, 7.3, 2.8, 2.8], [0, 5.6, 0, 3.3], [2, 5.2, -1.6, 2.3], [-2.3, 5.3, -1.5, 2.3]]
    for (const [x, y, z, r] of boughs) {
      const n = Math.round(r * r * (pine ? 1.9 : 1.55))
      for (let i = 0; i < n; i++) {
        const h = 1 - (2 * (i + 0.5)) / n
        const a = i * 2.39996 + next()
        const w = Math.sqrt(1 - h * h)
        const dir = new THREE.Vector3(Math.cos(a) * w, h * (pine ? 0.62 : 0.92), Math.sin(a) * w)
        const at = new THREE.Vector3(x, y, z).addScaledVector(dir, r * (0.7 + next() * 0.24))
        const face = dir.clone().add(new THREE.Vector3(next() - 0.5, next() * 0.5, next() - 0.5).multiplyScalar(0.9)).normalize()
        const whole = new THREE.Vector3(at.x, (at.y - (pine ? 9.5 : 7)) * 1.1, at.z).normalize().lerp(dir, 0.45)
        const size = pine ? 1.9 + next() * 0.9 : 2.3 + next() * 1.1
        const low = pine ? 8 : 2.6
        // Dark underneath and inside, bright on top, with each bough a little ball of its own.
        const lit = 0.3 + 0.5 * THREE.MathUtils.smoothstep(at.y, low, low + (pine ? 5 : 8.5)) + 0.17 * dir.y
        add(at, face, size, size, next() * 6.28, Math.max(0.24, lit * (0.84 + 0.32 * next())), whole)
      }
    }
  } else if (species === 'conifer') {
    const tiers = 15
    for (let t = 0; t < tiers; t++) {
      const f = t / tiers
      const y = 1.9 + f * 16.4
      const reach = 4 * (1 - f * f * 0.35) * (1 - f) ** 0.62 + 0.5
      const n = Math.max(4, Math.round(8 - f * 4))
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.2832 + t * 1.1 + next() * 0.35
        const out2 = new THREE.Vector3(Math.cos(a), 0, Math.sin(a))
        const droop = 0.32 + next() * 0.16
        const long = reach * (0.85 + next() * 0.3)
        const arm = out2.clone().setY(-droop).normalize()
        const at = new THREE.Vector3(0, y, 0).addScaledVector(arm, long * 0.5)
        const flat = new THREE.Vector3().crossVectors(new THREE.Vector3(-out2.z, 0, out2.x), arm).normalize()
        out.push({
          at, light: 0.42 + 0.42 * f + 0.3 * next(),
          normal: out2.clone().multiplyScalar(0.8).add(new THREE.Vector3(0, 0.75, 0)).normalize(),
          u: new THREE.Vector3(-out2.z, 0, out2.x).multiplyScalar(Math.min(long * 0.42, 1.35)).addScaledVector(flat, (next() - 0.5) * 0.5),
          v: arm.clone().multiplyScalar(-long / 2),
        })
      }
    }
    // The tip.
    for (const a of [0, 1.57]) out.push({ at: new THREE.Vector3(0, 17.7, 0), normal: new THREE.Vector3(0, 1, 0), light: 1, u: new THREE.Vector3(Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62), v: new THREE.Vector3(0, -0.95, 0) })
  } else {
    for (let i = 0; i < 17; i++) {
      const a = i * 2.39996
      const lift = 0.95 - (i / 17) * 1.45
      const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a))
      const across = new THREE.Vector3(-dir.z, 0, dir.x)
      const p0 = new THREE.Vector3(0, 9.4, 0)
      const p1 = p0.clone().addScaledVector(dir, 1.9).add(new THREE.Vector3(0, lift * 1.6, 0))
      const p2 = p1.clone().addScaledVector(dir, 1.8).add(new THREE.Vector3(0, lift * 0.4 - 1.35, 0))
      for (const [p, q, half] of [[p0, p1, 0], [p1, p2, 1]] as const) {
        const v = q.clone().sub(p).multiplyScalar(0.5)
        out.push({
          at: p.clone().add(q).multiplyScalar(0.5), light: 0.62 + 0.38 * Math.max(0, lift + 0.4) - half * 0.02,
          normal: new THREE.Vector3().crossVectors(across, v).normalize().multiplyScalar(-1).add(new THREE.Vector3(0, 0.6, 0)).normalize(),
          u: across.clone().multiplyScalar(0.72), v,
        })
      }
    }
  }
  return out
}

/** Which part of the sheet a species' leaves use: left, bottom, width, height. */
const leafCell = (k: number) => [(k * CELL) / SHEET, 1 - CELL / SHEET, CELL / SHEET, CELL / SHEET]
const wholeCell = (k: number) => [(k * CELL) / SHEET, 1 - (CELL * 3) / SHEET, CELL / SHEET, (CELL * 2) / SHEET]

/** Draws leaves, needles and fronds, then stands them together to make a picture of each tree. */
export function treeSheet(sun: THREE.Vector3) {
  const all = KINDS.map(cards)
  return canvasTexture(SHEET, SHEET, (ctx) => {
    const next = random(8)
    const leaves = KINDS.map((species) => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = CELL
      const c = canvas.getContext('2d')!
      const green = (dark: number, light: number, hue = 88) => `hsl(${hue + next() * 22} ${26 + next() * 16}% ${dark + next() * (light - dark)}%)`
      if (species === 'broadleaf') {
        for (let pass = 0; pass < 3; pass++) {
          for (let i = 0; i < 460; i++) {
            // Thick in the middle and loose at the edge, where single leaves stand out.
            const [a, r] = [next() * 6.28, next() ** (0.62 + pass * 0.1) * 120]
            const wobble = 0.84 + 0.16 * Math.sin(a * 5 + 1) * Math.sin(a * 3)
            // Upper leaves catch the light and turn yellower.
            const top = Math.max(0, -Math.sin(a)) * (r / 120)
            c.fillStyle = green(9 + pass * 6 + top * 5, 18 + pass * 9 + top * 8, 92 - pass * 5 - top * 10)
            c.beginPath()
            c.ellipse(128 + Math.cos(a) * r * wobble, 128 + Math.sin(a) * r * wobble, 2.2 + next() * 3.2, 1.6 + next() * 2, next() * 3.14, 0, 7)
            c.fill()
          }
        }
      } else if (species === 'pine') {
        for (let i = 0; i < 46; i++) {
          const [a, r] = [next() * 6.28, Math.sqrt(next()) * 92]
          const [x, y] = [128 + Math.cos(a) * r, 128 + Math.sin(a) * r]
          c.strokeStyle = green(13, 30, 86)
          c.lineWidth = 1.8
          c.beginPath()
          for (let k = 0; k < 22; k++) {
            const b = next() * 6.28
            const l = 14 + next() * 18
            c.moveTo(x, y)
            c.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l)
          }
          c.stroke()
        }
      } else if (species === 'conifer') {
        // One branch, from the trunk at the top to its tip at the bottom.
        for (let i = 0; i < 760; i++) {
          const f = next()
          const half = 112 * (1 - f) ** 0.6 * (0.55 + 0.45 * Math.abs(Math.sin(f * 21))) + 5
          const s = next() < 0.5 ? -1 : 1
          const d = next() * half
          const [x, y] = [128 + s * d, 6 + f * 240 + d * 0.32]
          c.strokeStyle = green(9 + (d / half) * 5, 18 + (d / half) * 17, 96)
          c.lineWidth = 2.6
          c.beginPath()
          c.moveTo(x, y)
          c.lineTo(x + s * (5 + next() * 9), y + 8 + next() * 9)
          c.stroke()
        }
      } else {
        // Half a frond: the stem runs from bottom to top with leaflets on both sides.
        c.lineWidth = 4.5
        for (let i = 0; i < 52; i++) {
          const y = 252 - i * 4.8
          for (const s of [-1, 1]) {
            c.strokeStyle = green(17, 32, 76)
            c.beginPath()
            c.moveTo(128, y)
            c.quadraticCurveTo(128 + s * 60, y - 26, 128 + s * (92 + next() * 24), y - 8 + next() * 12)
            c.stroke()
          }
        }
        c.strokeStyle = '#8b8a4c'
        c.lineWidth = 7
        c.beginPath()
        c.moveTo(128, 256)
        c.lineTo(128, 0)
        c.stroke()
      }
      return canvas
    })
    leaves.forEach((canvas, k) => ctx.drawImage(canvas, k * CELL, 0))

    // Whole trees, seen from the side.
    const eye = new THREE.Vector3(0.25, 0.12, 1).normalize()
    const right = new THREE.Vector3(0, 1, 0).cross(eye).normalize()
    const up = new THREE.Vector3().crossVectors(eye, right)
    // Four shades of each leaf picture stand in for light and shade.
    const shades = [0.26, 0.42, 0.6, 0.8, 1]
    KINDS.forEach((species, k) => {
      const lit = shades.map((s) => {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = CELL / 2
        const c = canvas.getContext('2d')!
        c.drawImage(leaves[k], 0, 0, CELL / 2, CELL / 2)
        c.globalCompositeOperation = 'source-atop'
        // Shade is bluish, and the sun side is warm.
        c.fillStyle = `rgba(6,12,14,${1 - s})`
        c.fillRect(0, 0, CELL, CELL)
        if (s > 0.7) {
          c.fillStyle = `rgba(214,206,110,${(s - 0.7) * 0.5})`
          c.fillRect(0, 0, CELL, CELL)
        }
        return canvas
      })
      const { tall, wide } = TREE[species]
      const [px, py] = [(CELL - 8) / (wide * 1.12), (CELL * 2 - GUARD) / (tall * 1.08)]
      const [ox, oy] = [k * CELL + CELL / 2, CELL * 3 - 3]
      ctx.save()
      ctx.beginPath()
      ctx.rect(k * CELL + 6, CELL + GUARD, CELL - 12, CELL * 2 - GUARD - 2)
      ctx.clip()
      ctx.fillStyle = species === 'palm' ? '#6d6350' : species === 'pine' ? '#6b4a36' : '#3a3229'
      const thick = (species === 'palm' ? 0.36 : 0.5) * px
      ctx.beginPath()
      ctx.moveTo(ox - thick, oy)
      ctx.lineTo(ox + thick, oy)
      ctx.lineTo(ox + thick * 0.5, oy - tall * 0.8 * py)
      ctx.lineTo(ox - thick * 0.5, oy - tall * 0.8 * py)
      ctx.fill()
      const order = [...all[k]].sort((a, b) => a.at.dot(eye) - b.at.dot(eye))
      for (const c of order) {
        const bright = c.light * (0.5 + 0.6 * Math.max(0, c.normal.dot(sun))) + 0.05
        const pick = lit[Math.min(4, Math.max(0, Math.round(bright * 4.4)))]
        ctx.setTransform(
          (c.u.dot(right) * px * 2) / (CELL / 2), (-c.u.dot(up) * py * 2) / (CELL / 2),
          (-c.v.dot(right) * px * 2) / (CELL / 2), (c.v.dot(up) * py * 2) / (CELL / 2),
          ox + (c.at.dot(right) - c.u.dot(right) + c.v.dot(right)) * px, oy - (c.at.dot(up) - c.u.dot(up) + c.v.dot(up)) * py,
        )
        ctx.drawImage(pick, 0, 0)
      }
      ctx.restore()
    })

    // Grass tufts, then bark.
    for (let i = 0; i < 70; i++) {
      const x = 20 + next() * 216
      const lean = (x - 128) * 0.35 + (next() - 0.5) * 50
      const tall = 90 + next() * 150
      const g = ctx.createLinearGradient(0, 1022, 0, 1022 - tall)
      g.addColorStop(0, '#7c8156')
      g.addColorStop(1, `hsl(${58 + next() * 22} 30% ${46 + next() * 20}%)`)
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(x - 5, 1024)
      ctx.quadraticCurveTo(x + lean * 0.3 - 3, 1022 - tall * 0.6, x + lean, 1022 - tall)
      ctx.quadraticCurveTo(x + lean * 0.3 + 4, 1022 - tall * 0.5, x + 5, 1024)
      ctx.fill()
    }
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(768, 768, 256, 256)
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = next() > 0.5 ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.2)'
      ctx.fillRect(768 + next() * 250, 768 + next() * 240, 2 + next() * 5, 8 + next() * 30)
    }
  })
}

const BARK: Record<Species, string> = { broadleaf: '#5d5344', conifer: '#4e4034', pine: '#5f4a3d', palm: '#857a64' }

/** A tree of size 1: its trunk and all its leaf cards. */
function model(species: Species, list: Card[]) {
  const position: number[] = []
  const normal: number[] = []
  const uv: number[] = []
  const color: number[] = []
  const index: number[] = []
  const { tall } = TREE[species]
  const bark = new THREE.Color(BARK[species]).multiplyScalar(0.8)
  const top = species === 'palm' ? 9.4 : tall * (species === 'conifer' ? 0.93 : 0.72)
  const wide = species === 'palm' ? 0.24 : species === 'conifer' ? 0.3 : 0.36
  const sides = 7
  for (let i = 0; i <= sides; i++) {
    const a = (i / sides) * Math.PI * 2
    for (const [h, r] of [[-0.8, wide * 1.35], [1.2, wide], [top, wide * (species === 'palm' ? 0.7 : 0.25)]]) {
      position.push(Math.cos(a) * r, h, Math.sin(a) * r)
      normal.push(Math.cos(a), 0.1, Math.sin(a))
      uv.push(0.76 + (i / sides) * 0.22, 0.01 + ((h + 0.8) / 20) * 0.22)
      color.push(bark.r, bark.g, bark.b)
    }
  }
  for (let i = 0; i < sides; i++) {
    for (const k of [0, 1]) {
      const [a, b] = [i * 3 + k, (i + 1) * 3 + k]
      index.push(a, a + 1, b + 1, a, b + 1, b)
    }
  }
  const [u0, v0, w, h] = leafCell(KINDS.indexOf(species))
  const e = 0.003
  for (const c of list) {
    const first = position.length / 3
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      position.push(c.at.x + c.u.x * s + c.v.x * t, c.at.y + c.u.y * s + c.v.y * t, c.at.z + c.u.z * s + c.v.z * t)
      normal.push(c.normal.x, c.normal.y, c.normal.z)
      uv.push(u0 + e + ((s + 1) / 2) * (w - e * 2), v0 + e + ((t + 1) / 2) * (h - e * 2))
      color.push(c.light, c.light, c.light)
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  g.setIndex(index)
  return g
}

/** Leaves let light through, keep their given normals from behind, and stay thick when small. */
function leafy(material: THREE.MeshStandardMaterial, key: string, vertexHead: string, vertex: string, uniforms: Record<string, { value: unknown }>) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${vertexHead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 texel = vMapUv * ${SHEET.toFixed(1)};
        float level = max(0.0, 0.5 * log2(max(dot(dFdx(texel), dFdx(texel)), dot(dFdy(texel), dFdy(texel)))));
        diffuseColor.a *= 1.0 + level * 0.28;`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normalize(vNormal) + (viewMatrix * vec4(0.0, 0.45, 0.0, 0.0)).xyz);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directSpecular *= 0.25;
        reflectedLight.indirectSpecular *= 0.3;`)
  }
  material.customProgramCacheKey = () => `leafy ${key}`
  return material
}

const square = (x: number, z: number) => `${Math.floor(x / 40)},${Math.floor(z / 40)}`

/** All the trees of a circuit. `look` picks which ones to model in full. */
export class Forest {
  readonly object = new THREE.Group()
  private near: { mesh: THREE.InstancedMesh; matrix: Float32Array; color: Float32Array; cells: Map<string, number[]> }[] = []
  private limit = { value: NEAR.high }
  private last = new THREE.Vector3(Infinity, 0, 0)

  /** `map` comes from `treeSheet`. */
  constructor(trees: Tree[], theme: Theme, map: THREE.Texture) {
    if (!trees.length) return
    const all = KINDS.map(cards)
    const dim = theme.sky === 'night' ? 0.75 : 1
    const base = { map, vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true, color: new THREE.Color(1.18 * dim, 1.18 * dim, 1.18 * dim) }
    const o = new THREE.Object3D()
    const far = { matrix: new Float32Array(trees.length * 16), color: new Float32Array(trees.length * 3), kind: new Float32Array(trees.length) }
    KINDS.forEach((species, k) => {
      const mine = trees.filter((t) => t.species === species)
      if (!mine.length) return
      const mesh = new THREE.InstancedMesh(model(species, all[k]), undefined, Math.min(mine.length, MOST))
      mesh.material = leafy(new THREE.MeshStandardMaterial(base), 'near', 'uniform float limit;',
        '#ifdef USE_INSTANCING\nif (distance(instanceMatrix[3].xz, cameraPosition.xz) > limit) transformed *= 0.0;\n#endif', { limit: this.limit })
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(mesh.count * 3), 3)
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage)
      mesh.count = 0
      mesh.frustumCulled = false
      mesh.castShadow = mesh.receiveShadow = true
      const [matrix, color] = [new Float32Array(mine.length * 16), new Float32Array(mine.length * 3)]
      const cells = new Map<string, number[]>()
      mine.forEach((t, i) => {
        o.position.set(t.x, t.y, t.z)
        o.rotation.y = t.turn
        o.scale.set(t.size, t.size * (0.92 + 0.16 * ((i * 0.618) % 1)), t.size)
        o.updateMatrix()
        o.matrix.toArray(matrix, i * 16)
        t.tint.toArray(color, i * 3)
        const key = square(t.x, t.z)
        const list = cells.get(key)
        if (list) list.push(i)
        else cells.set(key, [i])
      })
      this.near.push({ mesh, matrix, color, cells })
      this.object.add(mesh)
    })
    trees.forEach((t, i) => {
      const { tall, wide } = TREE[t.species]
      o.position.set(t.x, t.y, t.z)
      o.rotation.y = 0
      o.scale.set(t.size * wide * 1.12, t.size * tall * 1.08, 1)
      o.updateMatrix()
      o.matrix.toArray(far.matrix, i * 16)
      t.tint.toArray(far.color, i * 3)
      far.kind[i] = KINDS.indexOf(t.species)
    })
    const card = new THREE.PlaneGeometry(1, 1).translate(0, 0.49, 0)
    card.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).fill(1), 3))
    card.setAttribute('sort', new THREE.InstancedBufferAttribute(far.kind, 1))
    const material = leafy(new THREE.MeshStandardMaterial(base), 'far', 'uniform float limit;\nattribute float sort;', `
      #ifdef USE_INSTANCING
        // Turn to face the camera, and leave out the trees that are modelled.
        vec2 to = cameraPosition.xz - instanceMatrix[3].xz;
        float gone = length(to);
        to /= max(gone, 0.01);
        float flip = fract(instanceMatrix[3].x * 0.37) > 0.5 ? -1.0 : 1.0;
        // The scale is only along x and y, so the depth brings its own.
        transformed = vec3(position.x * to.y, position.y, -position.x * to.x * instanceMatrix[0].x);
        transformed *= step(limit, gone);
        vMapUv = vec2((sort + 0.5 + (uv.x - 0.5) * 0.985 * flip) * ${(CELL / SHEET).toFixed(4)}, ${wholeCell(0)[1].toFixed(4)} + uv.y * ${((CELL * 2 - GUARD) / SHEET).toFixed(4)});
        vNormal = normalize(normalMatrix * vec3(to.x * 0.55 + to.y * position.x * 1.5, 0.35 + uv.y * 0.6, to.y * 0.55 - to.x * position.x * 1.5));
      #endif`, { limit: this.limit })
    const mesh = new THREE.InstancedMesh(card, material, trees.length)
    mesh.instanceMatrix = new THREE.InstancedBufferAttribute(far.matrix, 16)
    mesh.instanceColor = new THREE.InstancedBufferAttribute(far.color, 3)
    mesh.frustumCulled = false
    this.object.add(mesh)
  }

  look(camera: THREE.Vector3, high: boolean) {
    const limit = high ? NEAR.high : NEAR.low
    if (this.limit.value === limit && this.last.distanceTo(camera) < 6) return
    this.limit.value = limit
    this.last.copy(camera)
    const reach = limit + 7
    for (const { mesh, matrix, color, cells } of this.near) {
      let n = 0
      const most = mesh.instanceMatrix.count
      const tint = mesh.instanceColor!
      for (let x = camera.x - reach; x < camera.x + reach + 40; x += 40) {
        for (let z = camera.z - reach; z < camera.z + reach + 40; z += 40) {
          for (const i of cells.get(square(x, z)) ?? []) {
            if (n >= most || Math.hypot(matrix[i * 16 + 12] - camera.x, matrix[i * 16 + 14] - camera.z) > reach) continue
            mesh.instanceMatrix.array.set(matrix.subarray(i * 16, i * 16 + 16), n * 16)
            tint.array.set(color.subarray(i * 3, i * 3 + 3), n * 3)
            n++
          }
        }
      }
      mesh.count = n
      mesh.visible = n > 0
      for (const [list, size] of [[mesh.instanceMatrix, 16], [tint, 3]] as const) {
        list.clearUpdateRanges()
        list.addUpdateRange(0, n * size)
        list.needsUpdate = true
      }
    }
  }
}

const REACH = 48
const TUFTS = 20000

/** Numbers kept for each tuft: where it stands, its height, and its width turned to face some way. */
const EACH = 6
const PATCH = STEP / 2
/** Tufts tried on each side of a section, most of them close to the road where they are seen against it. */
const TRIES = 130
const LAYOUTS = Array.from({ length: 24 }, (_, i) => {
  const next = random(i + 1000)
  return Array.from({ length: TRIES * 2 }, () => {
    const [wide, turn] = [2.8 + next() * 2.2, next() * 3]
    return { d: next() ** 1.7 * 14, f: (next() - 0.5) * STEP, luck: next(), size: 0.035 + next() ** 2 * 0.06, c: Math.cos(turn) * wide, s: Math.sin(turn) * wide }
  })
})

/** Tufts of longer grass beside the road. They are all placed up front and drawn only near the camera. */
export class Tufts {
  readonly mesh: THREE.InstancedMesh
  private rows: Float32Array[]
  private last = new THREE.Vector3(Infinity, 0, 0)
  private high = true

  constructor(private strip: Strip, private ground: string, map: THREE.Texture | null, private bare: (x: number, z: number, reach: number) => (x: number, z: number) => boolean) {
    const b = new Builder()
    const white = new THREE.Color('#ffffff')
    for (const a of [0, 1.05, 2.1]) {
      const [c, s] = [Math.cos(a) * 0.5, Math.sin(a) * 0.5]
      const p = (k: number, h: number): Point => [c * k, h, s * k]
      b.quad(p(-1, 0), p(1, 0), p(1, 1), p(-1, 1), white, [0.004, 0.004, 0.246, 0.004, 0.246, 0.246, 0.004, 0.246])
    }
    const g = b.build()
    const up = g.getAttribute('normal')
    for (let i = 0; i < up.count; i++) up.setXYZ(i, 0, 1, 0)
    const material = leafy(new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, alphaTest: 0.4, alphaToCoverage: true, roughness: 1, color: new THREE.Color(this.ground).lerp(new THREE.Color('#7d7448'), 0.4).multiplyScalar(3.7) }), 'tuft', '',
      `#ifdef USE_INSTANCING\ntransformed *= 1.0 - smoothstep(${(REACH * 0.35).toFixed(1)}, ${REACH.toFixed(1)}, distance(instanceMatrix[3].xyz, cameraPosition));\n#endif`, {})
    this.mesh = new THREE.InstancedMesh(g, material, TUFTS)
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.mesh.count = 0
    this.mesh.frustumCulled = false
    this.mesh.receiveShadow = true
    const buffer = new Float32Array(TRIES * 2 * EACH)
    this.rows = strip.all.map((_, i) => this.row(i, buffer))
  }

  /** The tufts beside one section of the road. */
  private row(i: number, buffer: Float32Array): Float32Array {
    // A few layouts take turns along the lap. The drifts below keep them from looking alike.
    const layout = LAYOUTS[(i * 7) % LAYOUTS.length]
    let used = 0
    const { pose } = this.strip.all[i]
    const bare = this.bare(pose.x, pose.z, 32)
    for (const side of [-1, 1] as const) {
      const room = this.strip.room(i, side)
      const kerb = side < 0 ? this.strip.all[i].kerbLeft : this.strip.all[i].kerbRight
      if (room < 0.6) continue
      // The ground is flat between the road and the far side of the strip.
      const [p, q] = [this.strip.ground(i, side, 0), this.strip.ground(i, side, room)]
      // Ask once for each metre and a half out from the road whether grass grows there.
      const grows = Array.from({ length: Math.ceil(room / PATCH) }, (_, k) => {
        const g = Math.min(1, ((k + 0.5) * PATCH) / room)
        return !bare(p[0] + (q[0] - p[0]) * g, p[2] + (q[2] - p[2]) * g)
      })
      if (!grows.includes(true)) continue
      const first = side < 0 ? 0 : TRIES
      for (let k = first; k < first + TRIES; k++) {
        const t = layout[k]
        const d = (kerb > 0 ? 1.7 : 0.25) + t.d
        if (d > room) continue
        const f = t.f
        if (!grows[Math.floor(d / PATCH)]) continue
        const g = d / room
        const x = p[0] + (q[0] - p[0]) * g + pose.dx * f
        const z = p[2] + (q[2] - p[2]) * g + pose.dz * f
        // They grow in drifts rather than evenly.
        const drift = Math.sin(x * 0.31 + z * 0.12) * Math.sin(z * 0.27 - x * 0.09)
        if (t.luck > 0.6 + drift * 0.6) continue
        const size = t.size + (drift > 0 ? drift * 0.03 : 0)
        buffer[used++] = x
        buffer[used++] = p[1] + (q[1] - p[1]) * g - 0.02 + pose.slope * f
        buffer[used++] = z
        buffer[used++] = size
        buffer[used++] = t.c * size
        buffer[used++] = t.s * size
      }
    }
    return buffer.slice(0, used)
  }

  look(camera: THREE.Vector3, high: boolean) {
    if (this.high === high && this.last.distanceTo(camera) < 3) return
    this.high = high
    this.last.copy(camera)
    const { all } = this.strip
    const m = this.mesh.instanceMatrix.array
    let n = 0
    const reach = high ? REACH : REACH * 0.45
    all.forEach((s, i) => {
      if (Math.abs(s.pose.x - camera.x) > reach + 15 || Math.abs(s.pose.z - camera.z) > reach + 15 || Math.abs(s.pose.y - camera.y) > reach) return
      const row = this.rows[i]
      for (let k = 0; k < row.length && n < TUFTS; k += EACH, n++) {
        const at = n * 16
        m[at] = m[at + 10] = row[k + 4]
        m[at + 2] = -row[k + 5]
        m[at + 8] = row[k + 5]
        m[at + 5] = row[k + 3]
        m[at + 12] = row[k]
        m[at + 13] = row[k + 1]
        m[at + 14] = row[k + 2]
        m[at + 15] = 1
      }
    })
    this.mesh.count = n
    this.mesh.visible = n > 0
    // Send only the tufts in use. The whole list is over a megabyte.
    this.mesh.instanceMatrix.clearUpdateRanges()
    this.mesh.instanceMatrix.addUpdateRange(0, n * 16)
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
