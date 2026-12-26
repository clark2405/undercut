import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { undersides } from './underside'

export type Vec3 = readonly [x: number, y: number, z: number]

/** Gathers shapes with a colour each into one geometry, so a whole surface is one draw call. */
export class Kit {
  private readonly parts: THREE.BufferGeometry[] = []
  private readonly tint = new THREE.Color()

  constructor(private frame = new THREE.Matrix4()) {}

  /** Everything added from here on stands in this frame. */
  in(frame: THREE.Matrix4): this {
    this.frame = frame
    return this
  }

  add(geometry: THREE.BufferGeometry, color: THREE.ColorRepresentation, local?: THREE.Matrix4): this {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone()
    if (local) g.applyMatrix4(local)
    g.applyMatrix4(this.frame)
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name)
    const count = g.getAttribute('position').count
    const colors = new Float32Array(count * 3)
    this.tint.set(color)
    for (let i = 0; i < count; i++) this.tint.toArray(colors, i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    this.parts.push(g)
    return this
  }

  /** A box given by its middle and size, turned about the upright axis when asked. */
  box([x, y, z]: Vec3, [w, h, d]: Vec3, color: THREE.ColorRepresentation, turn = 0): this {
    return this.add(new THREE.BoxGeometry(w, h, d), color, new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z))
  }

  /** A round bar between two points. */
  bar(a: Vec3, b: Vec3, radius: number, color: THREE.ColorRepresentation, sides = 6): this {
    const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
    const way = to.clone().sub(from)
    const m = new THREE.Matrix4().compose(
      from.add(to).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()),
      new THREE.Vector3(1, 1, 1),
    )
    return this.add(new THREE.CylinderGeometry(radius, radius, way.length(), sides), color, m)
  }

  drum([x, y, z]: Vec3, radius: number, tall: number, color: THREE.ColorRepresentation, sides = 16): this {
    return this.add(new THREE.CylinderGeometry(radius, radius, tall, sides), color, new THREE.Matrix4().setPosition(x, y, z))
  }

  /** A flat four-sided patch, corners in order round it. It faces the side they run anticlockwise on. */
  patch(corners: [Vec3, Vec3, Vec3, Vec3], color: THREE.ColorRepresentation): this {
    const [a, b, c, d] = corners
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3))
    g.computeVertexNormals()
    return this.add(g, color)
  }

  get empty(): boolean {
    return this.parts.length === 0
  }

  build(): THREE.BufferGeometry {
    const made = mergeGeometries(this.parts)
    for (const p of this.parts) p.dispose()
    this.parts.length = 0
    return made
  }
}

const NOISE = `
  float pitHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float pitNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(pitHash(i), pitHash(i + vec2(1, 0)), f.x), mix(pitHash(i + vec2(0, 1)), pitHash(i + vec2(1, 1)), f.x), f.y);
  }`

/**
 * A surface coloured by its vertices and marked by use: blotches a few metres wide and fine
 * grit up close, which fades out with distance instead of flickering. `glow` is light of its
 * own, for the inside of garages, where lamps would cost too much.
 */
export function worn({ rough = 0.8, metal = 0, wear = 0.25, grit = 0.15, glow = 0, side = THREE.FrontSide as THREE.Side } = {}) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal, side })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPit;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPit = (modelMatrix * vec4(position, 1.0)).xyz;')
    shader.fragmentShader = undersides(shader.fragmentShader)
      .replace('#include <common>', `#include <common>\nvarying vec3 vPit;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 pitAt = vPit.xz + vPit.y * vec2(0.73, 0.41);
        float pitFar = length(fwidth(pitAt));
        float blotch = pitNoise(pitAt * 0.35) * 0.6 + pitNoise(pitAt * 1.7) * 0.4 - 0.5;
        float gritty = (pitNoise(pitAt * 38.0) - 0.5) * (1.0 - smoothstep(0.008, 0.03, pitFar));
        diffuseColor.rgb *= 1.0 + blotch * ${wear.toFixed(3)} + gritty * ${(grit * 2).toFixed(3)};`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = clamp(roughness * (1.0 + blotch * ${(wear * 0.8).toFixed(3)}), 0.03, 1.0);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * ${glow.toFixed(3)};`)
  }
  material.customProgramCacheKey = () => `pit ${wear} ${grit} ${glow}`
  return material
}
