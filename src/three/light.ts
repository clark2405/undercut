import * as THREE from 'three'
import { Sky } from 'three/addons/objects/Sky.js'
import { SKY, type Theme } from './theme'

/** Pixels across the shadow map. */
const SHADOW = 2048
const SUN_FAR = 700

/** The sky, the sun or floodlights, the haze, and the light that everything reflects. */
export class Light {
  readonly object = new THREE.Group()
  readonly fog = new THREE.FogExp2('#ffffff', 0)
  readonly direction: THREE.Vector3
  readonly exposure: number
  private key: THREE.DirectionalLight
  private dome: Sky | THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>
  private maker: THREE.PMREMGenerator
  private reflected: THREE.WebGLRenderTarget | null = null
  private wet = -1
  private baked = -1
  private right = new THREE.Vector3()
  private up = new THREE.Vector3()

  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene, private theme: Theme) {
    const look = SKY[theme.sky]
    this.exposure = look.exposure
    const [turn, high] = [THREE.MathUtils.degToRad(look.turn), THREE.MathUtils.degToRad(look.high)]
    this.direction = new THREE.Vector3(Math.cos(high) * Math.sin(turn), Math.sin(high), Math.cos(high) * Math.cos(turn))
    this.key = new THREE.DirectionalLight(look.key, look.strength)
    const { shadow } = this.key
    shadow.mapSize.set(SHADOW, SHADOW)
    shadow.camera.near = 1
    shadow.camera.far = SUN_FAR * 2
    shadow.bias = -0.0004
    shadow.normalBias = 0.06
    this.right.crossVectors(new THREE.Vector3(0, 1, 0), this.direction).normalize()
    this.up.crossVectors(this.direction, this.right)

    this.dome = theme.sky === 'night' ? nightSky() : daySky(this.direction, look)
    this.dome.frustumCulled = false
    this.dome.renderOrder = -1
    this.maker = new THREE.PMREMGenerator(renderer)
    this.object.add(this.dome, this.key, this.key.target)
    scene.fog = this.fog
    this.setWet(0)
  }

  set shadows(on: boolean) {
    this.key.castShadow = on
  }

  /** 0 is a dry day, 1 is heavy rain under full cloud. */
  setWet(amount: number) {
    if (Math.abs(amount - this.wet) < 0.01) return
    this.wet = amount
    const look = SKY[this.theme.sky]
    this.key.intensity = look.strength * (1 - amount * look.dimmed)
    this.key.shadow.intensity = 1 - amount * 0.55
    this.fog.density = look.haze + amount * 0.0011
    if (this.dome instanceof Sky) {
      const { cloudCoverage, cloudDensity } = this.dome.material.uniforms
      cloudCoverage.value = look.clouds + (1 - look.clouds) * amount
      cloudDensity.value = 0.4 + amount * 0.35
    }
    // Working out the reflected light again takes a few milliseconds, so do it in steps.
    if (this.baked < 0 || Math.abs(amount - this.baked) > 0.24 || (amount === 0) !== (this.baked === 0)) this.bake(amount)
  }

  /** Keeps the sky round the camera and the sharp shadows round the car. */
  follow(camera: THREE.Vector3, focus: THREE.Vector3, reach: number) {
    this.dome.position.copy(camera)
    const { shadow, target, position } = this.key
    if (shadow.camera.right !== reach) {
      shadow.camera.left = shadow.camera.bottom = -reach
      shadow.camera.right = shadow.camera.top = reach
      shadow.camera.updateProjectionMatrix()
    }
    // Move in whole shadow pixels, or the edges of the shadows would shimmer.
    const step = (reach * 2) / SHADOW
    const snap = (axis: THREE.Vector3) => {
      const d = focus.dot(axis)
      return Math.round(d / step) * step - d
    }
    target.position.copy(focus).addScaledVector(this.right, snap(this.right)).addScaledVector(this.up, snap(this.up))
    position.copy(target.position).addScaledVector(this.direction, SUN_FAR)
  }

  /** Photographs the sky from the ground, for reflections and for the colour of the haze. */
  private bake(amount: number) {
    this.baked = amount
    const { renderer, dome, theme } = this
    const look = SKY[theme.sky]
    const scene = new THREE.Scene()
    const parent = dome.parent
    const at = dome.position.clone()
    dome.position.set(0, 0, 0)
    scene.add(dome)
    if (dome instanceof Sky) dome.material.uniforms.showSunDisc.value = 0

    const haze = this.horizon(scene)
    this.fog.color.copy(haze)
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(900, 32).rotateX(-Math.PI / 2).translate(0, -4, 0),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(theme.ground).multiplyScalar(look.bounce), toneMapped: false }),
    )
    scene.add(ground)
    const lamps = theme.sky === 'day' ? null : floodlights(theme.sky === 'night' ? 26 : 7)
    if (lamps) scene.add(lamps)
    const old = this.reflected
    this.reflected = this.maker.fromScene(scene, 0, 1, 20000)
    this.scene.environment = this.reflected.texture
    this.scene.environmentIntensity = look.ambient
    old?.dispose()

    ground.geometry.dispose()
    ground.material.dispose()
    lamps?.geometry.dispose()
    lamps?.material.dispose()
    if (dome instanceof Sky) dome.material.uniforms.showSunDisc.value = 1
    dome.position.copy(at)
    if (parent) parent.add(dome)
    renderer.setRenderTarget(null)
  }

  /** The average colour just above the horizon, before tone mapping. */
  private horizon(scene: THREE.Scene) {
    const { renderer } = this
    const size = 8
    const target = new THREE.WebGLRenderTarget(size, size, { type: THREE.FloatType })
    const camera = new THREE.PerspectiveCamera(5, 1, 1, 20000)
    const pixels = new Float32Array(size * size * 4)
    const sum = new THREE.Color(0, 0, 0)
    const sides = 6
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2
      camera.lookAt(Math.sin(a), 0.06, Math.cos(a))
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels)
      for (let p = 0; p < pixels.length; p += 4) {
        sum.r += pixels[p]
        sum.g += pixels[p + 1]
        sum.b += pixels[p + 2]
      }
    }
    renderer.setRenderTarget(null)
    target.dispose()
    return sum.multiplyScalar(1 / (sides * size * size))
  }

  dispose() {
    this.key.dispose()
    this.reflected?.dispose()
    this.maker.dispose()
    if (this.dome instanceof Sky) this.dome.dispose()
    else {
      this.dome.geometry.dispose()
      this.dome.material.dispose()
    }
    this.object.clear()
  }
}

function daySky(sun: THREE.Vector3, look: (typeof SKY)[keyof typeof SKY]) {
  const sky = new Sky()
  sky.scale.setScalar(10000)
  const u = sky.material.uniforms
  u.sunPosition.value.copy(sun)
  u.rayleigh.value = look.rayleigh
  u.mieCoefficient.value = look.mie
  u.mieDirectionalG.value = 0.8
  u.cloudCoverage.value = look.clouds
  return sky
}

/** A dark sky with the glow of the lights along the horizon. */
function nightSky() {
  return new THREE.Mesh(
    new THREE.SphereGeometry(5000, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 p; void main() {
        float h = max(normalize(p).y, 0.0);
        vec3 c = mix(vec3(0.0022, 0.0034, 0.0075), vec3(0.03, 0.03, 0.036), exp(-h * 9.0));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  )
}

/** Rows of lamps on masts, seen only as reflections in paint, visors and wet tarmac. */
function floodlights(power: number) {
  const lamps = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(26, 9),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff4e2').multiplyScalar(power), side: THREE.DoubleSide, toneMapped: false }),
    12,
  )
  const o = new THREE.Object3D()
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    o.position.set(Math.sin(a) * 90, 52 + (i % 3) * 9, Math.cos(a) * 90)
    o.lookAt(0, 0, 0)
    o.updateMatrix()
    lamps.setMatrixAt(i, o.matrix)
  }
  return lamps
}
