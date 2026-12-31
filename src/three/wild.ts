import * as THREE from 'three'
import { canvasTexture, random } from './textures'

/** A plant that grows wild beside the road: where its foot is, how high it stands in metres, and what it is. */
export type Wild = readonly [x: number, y: number, z: number, tall: number, kind: 'marram' | 'flowers' | 'thorn']

const CELL = 256
/** Column in the picture, how wide each is for its height, and how many upright cards cross in it. */
const LOOKS = { marram: [0, 1.15, 2], flowers: [1, 1.1, 2], thorn: [2, 1.3, 3] } as const

function picture() {
  return canvasTexture(CELL * 3, CELL, (ctx) => {
    const next = random(61)
    /** A blade that bends over, from its foot on the ground to its tip. */
    const blade = (x: number, tall: number, lean: number, wide: number, color: string) => {
      const [foot, tip] = [CELL + 2, CELL - tall]
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(x - wide, foot)
      ctx.quadraticCurveTo(x + lean * 0.25 - wide * 0.7, foot - tall * 0.62, x + lean, tip)
      ctx.quadraticCurveTo(x + lean * 0.25 + wide * 0.7, foot - tall * 0.55, x + wide, foot)
      ctx.fill()
    }
    // Marram: many thin blades, green at heart and straw-coloured outside.
    for (let i = 0; i < 95; i++) {
      const out = (next() - 0.5) * 2
      const f = i / 95
      blade(128 + out * 40, 110 + next() * 132 * (1 - Math.abs(out) * 0.35), out * 62 + (next() - 0.5) * 30, 2.6 + next() * 1.6, `hsl(${50 + next() * 14} ${36 + next() * 16}% ${24 + f * 18 + next() * 12}%)`)
    }
    // Flowers: green stalks with loose yellow heads of many small florets.
    for (let i = 0; i < 34; i++) blade(384 + (next() - 0.5) * 130, 60 + next() * 90, (next() - 0.5) * 50, 2.4, `hsl(${68 + next() * 16} 34% ${28 + next() * 18}%)`)
    for (let i = 0; i < 13; i++) {
      const [x, tall, lean] = [384 + (next() - 0.5) * 130, 120 + next() * 112, (next() - 0.5) * 50]
      blade(x, tall, lean, 2.6, `hsl(${66 + next() * 14} 32% ${30 + next() * 12}%)`)
      for (let k = 0; k < 13; k++) {
        ctx.fillStyle = `hsl(${50 + next() * 6} ${86 + next() * 12}% ${40 + next() * 13}%)`
        ctx.beginPath()
        ctx.ellipse(x + lean + (next() - 0.5) * 34, CELL - tall + (next() - 0.2) * 26, 5.5, 4.2, next() * 3, 0, 6.3)
        ctx.fill()
      }
    }
    // Sea buckthorn: branches that spread from the foot, all covered in narrow leaves with a silver underside.
    for (let i = 0; i < 17; i++) {
      const [a, long] = [((i + next()) / 17 - 0.5) * 2.5, 120 + next() * 92]
      const bend = (next() - 0.5) * 0.5
      for (let k = 0; k <= 44; k++) {
        const f = k / 44
        const [x, y] = [640 + Math.sin(a + bend * f) * long * f, CELL - 6 - Math.cos(a + bend * f) * long * f]
        if (k % 4 === 0) {
          ctx.fillStyle = '#5d5444'
          ctx.fillRect(x - 1.6, y, 3.2, 8)
        }
        for (let n = 0; n < 5; n++) {
          const turn = next() * 6.28
          const shine = 18 + f * 13 + next() * 20
          ctx.strokeStyle = `hsl(${74 + next() * 18} ${16 + next() * 12}% ${shine}%)`
          ctx.lineWidth = 3.6
          ctx.beginPath()
          ctx.moveTo(x, y)
          ctx.lineTo(Math.min(764, Math.max(516, x + Math.cos(turn) * 15)), y - Math.abs(Math.sin(turn)) * 14 + 3)
          ctx.stroke()
        }
      }
    }
  })
}

/** All of them in one mesh. They throw no shadow, and light falls on them as on the ground they grow from. */
export function wildMesh(list: readonly Wild[], dim = 1): THREE.Mesh {
  const next = random(77)
  const cards = list.reduce((sum, p) => sum + LOOKS[p[4]][2], 0)
  const [position, normal, uv, color] = [new Float32Array(cards * 12), new Int8Array(cards * 12), new Float32Array(cards * 8), new Float32Array(cards * 12)]
  const index = new Uint32Array(cards * 6)
  let card = 0
  for (const [x, y, z, tall, kind] of list) {
    const [column, broad, many] = LOOKS[kind]
    const turn = next() * Math.PI
    const shade = 0.86 + next() * 0.28
    for (let k = 0; k < many; k++, card++) {
      const a = turn + (k * Math.PI) / many
      const [u, v] = [(Math.cos(a) * tall * broad) / 2, (Math.sin(a) * tall * broad) / 2]
      position.set([x - u, y, z - v, x + u, y, z + v, x + u, y + tall, z + v, x - u, y + tall, z - v], card * 12)
      const [l, r] = [(column + 0.01) / 3, (column + 0.99) / 3]
      uv.set([l, 0.004, r, 0.004, r, 0.996, l, 0.996], card * 8)
      for (let n = 0; n < 4; n++) {
        normal[card * 12 + n * 3 + 1] = 127
        // Darker at the foot, where the plant shades itself.
        color.fill(shade * dim * (n < 2 ? 0.72 : 1.08), card * 12 + n * 3, card * 12 + n * 3 + 3)
      }
      index.set([0, 1, 2, 0, 2, 3].map((n) => card * 4 + n), card * 6)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(position, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3, true))
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.BufferAttribute(color, 3))
  g.setIndex(new THREE.BufferAttribute(index, 1))
  const material = new THREE.MeshStandardMaterial({ map: picture(), vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.36, alphaToCoverage: true, roughness: 1 })
  material.onBeforeCompile = (shader) => {
    // From behind they are lit as from the front, and they stay thick when small.
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 texel = vMapUv * vec2(${(CELL * 3).toFixed(1)}, ${CELL.toFixed(1)});
        diffuseColor.a *= 1.0 + max(0.0, 0.5 * log2(max(dot(dFdx(texel), dFdx(texel)), dot(dFdy(texel), dFdy(texel))))) * 0.32;`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);')
  }
  material.customProgramCacheKey = () => 'wild'
  const mesh = new THREE.Mesh(g, material)
  mesh.receiveShadow = true
  return mesh
}
