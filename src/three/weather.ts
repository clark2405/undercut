import * as THREE from 'three'
import { random } from './textures'

const DROPS = 1400
const BOX = 44
const TALL = 22

/** Rain that falls round the camera. Its position comes from the race time, so it stops when the replay does. */
export class Rain {
  readonly object: THREE.LineSegments
  private seeds: Float32Array
  private position: THREE.BufferAttribute

  constructor() {
    const next = random(3)
    this.seeds = Float32Array.from({ length: DROPS * 3 }, () => next())
    const geometry = new THREE.BufferGeometry()
    this.position = new THREE.BufferAttribute(new Float32Array(DROPS * 6), 3)
    this.position.setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute('position', this.position)
    this.object = new THREE.LineSegments(
      geometry,
      new THREE.LineBasicMaterial({ color: '#d5e2ea', transparent: true, opacity: 0.35, depthWrite: false, fog: false }),
    )
    this.object.frustumCulled = false
    this.object.visible = false
  }

  update(t: number, amount: number, camera: THREE.Vector3) {
    this.object.visible = amount > 0.05
    if (!this.object.visible) return
    ;(this.object.material as THREE.LineBasicMaterial).opacity = 0.35 * amount
    const p = this.position.array as Float32Array
    const wrap = (v: number, size: number) => v - Math.floor(v / size) * size
    for (let i = 0; i < DROPS; i++) {
      const x = camera.x + wrap(this.seeds[i * 3] * BOX - camera.x, BOX) - BOX / 2
      const z = camera.z + wrap(this.seeds[i * 3 + 1] * BOX - camera.z, BOX) - BOX / 2
      const y = camera.y + wrap(this.seeds[i * 3 + 2] * TALL - t * 11 - camera.y, TALL) - TALL / 2
      p.set([x, y, z, x + 0.05, y + 0.55, z], i * 6)
    }
    this.position.needsUpdate = true
  }

  dispose() {
    this.object.geometry.dispose()
    ;(this.object.material as THREE.Material).dispose()
  }
}
