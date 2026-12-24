import * as THREE from 'three'
import type { CarFleet } from './cars'

/** Pixels across the picture that tells the car from the scenery. */
const FINE = 512
/** Kilometres an hour where the blur starts, and where it is at its strongest. */
const [SLOW, FAST] = [90, 320]

/**
 * Smears the scenery beside the car on the onboard picture, as a camera on a fast car does. It works on
 * the finished picture: one copy and one more thing to draw. The car is bolted to that camera, so its outline
 * hardly changes. It is drawn once and then keeps the car sharp and out of the smear.
 */
export class SpeedBlur {
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.Camera()
  private readonly outline = new THREE.WebGLRenderTarget(1, 1)
  private picture = new THREE.FramebufferTexture(1, 1)
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private drawn = ''

  constructor() {
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
    this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { picture: { value: null }, outline: { value: this.outline.texture }, amount: { value: 0 }, middle: { value: new THREE.Vector2() }, view: { value: new THREE.Vector2() } },
      vertexShader: 'varying vec2 at; void main() { at = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform sampler2D picture, outline; uniform float amount; uniform vec2 middle, view;
        varying vec2 at;
        void main() {
          vec3 sharp = texture2D(picture, at).rgb;
          vec2 away = at - middle;
          // What is straight ahead stands still. The further to the side, the faster it goes by.
          float reach = amount * smoothstep(0.12, 0.85, length(away * view));
          float car = texture2D(outline, at).r;
          if (reach < 0.02 || car > 0.95) { gl_FragColor = vec4(sharp, 1.0); return; }
          float loose = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          vec4 sum = vec4(sharp, 1.0) * 0.6;
          for (int i = 0; i < 12; i++) {
            vec2 spot = at - away * reach * 0.2 * ((float(i) + loose) / 12.0 - 0.35);
            // Nothing of the car itself gets into the smear.
            float free = (1.0 - texture2D(outline, spot).r) * step(0.0, min(min(spot.x, spot.y), min(1.0 - spot.x, 1.0 - spot.y)));
            sum += vec4(texture2D(picture, spot).rgb, 1.0) * free;
          }
          gl_FragColor = vec4(mix(sum.rgb / sum.a, sharp, car), 1.0);
        }`,
    }))
    this.mesh.frustumCulled = false
    this.scene.add(this.mesh)
  }

  /** Works on what is on the canvas now. */
  render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, fleet: CarFleet, car: number, speed: number) {
    const amount = Math.min(1, Math.max(0, (speed - SLOW) / (FAST - SLOW)))
    if (!amount) return
    const { width, height } = renderer.domElement
    if (this.picture.image.width !== width || this.picture.image.height !== height) {
      this.picture.dispose()
      this.picture = new THREE.FramebufferTexture(width, height)
      this.outline.setSize(FINE, Math.max(1, Math.round((FINE * height) / width)))
      this.drawn = ''
    }
    if (this.drawn !== (this.drawn = `${car} ${camera.projectionMatrix.elements.join()}`)) fleet.silhouette(renderer, camera, car, this.outline)
    renderer.copyFramebufferToTexture(this.picture)
    const { uniforms } = this.mesh.material
    uniforms.picture.value = this.picture
    uniforms.amount.value = amount
    // The point the road runs to: straight ahead of the car, so above the middle of a picture that looks down.
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const { elements: e } = camera.matrixWorld
    const ahead = new THREE.Vector3(-e[8], 0, -e[10]).normalize().multiplyScalar(1000).add(camera.position).project(camera)
    uniforms.middle.value.set((ahead.x + 1) / 2, (ahead.y + 1) / 2)
    uniforms.view.value.set(2 * half * camera.aspect, 2 * half)
    renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
    this.outline.dispose()
    this.picture.dispose()
  }
}
