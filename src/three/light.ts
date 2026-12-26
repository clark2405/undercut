import * as THREE from 'three'
import { Sky } from 'three/addons/objects/Sky.js'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { type Hour, hourAt, MINUTES } from './evening'
import { SKY, skyOf, type Theme } from './theme'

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
  /** The sky at a few steps from dry to wet, all made at the start: making one while driving stops the picture. */
  private skies: { haze: THREE.Color; fog: THREE.Color; reflected: THREE.WebGLRenderTarget }[] = []
  /** The haze at every step of an evening. */
  private air: { haze: THREE.Color; fog: THREE.Color }[] = []
  private wet = -1
  /** How it looks at this minute of a race that runs into the night, and the reflected sky mixed for it. */
  private hour: Hour | null = null
  private mixed: { target: THREE.WebGLRenderTarget; quad: FullScreenQuad; minute: number } | null = null
  private rest = false
  private right = new THREE.Vector3()
  private up = new THREE.Vector3()

  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene, private theme: Theme, rains: boolean) {
    const look = skyOf(theme)
    this.exposure = look.exposure
    this.direction = towards(look.turn, look.high)
    this.key = new THREE.DirectionalLight(look.key, look.strength)
    const { shadow } = this.key
    shadow.mapSize.set(SHADOW, SHADOW)
    shadow.camera.near = 1
    shadow.camera.far = SUN_FAR * 2
    shadow.bias = -0.0004
    shadow.normalBias = 0.06
    this.turn()

    this.dome = theme.sky === 'night' ? nightSky() : daySky(this.direction, look)
    this.dome.frustumCulled = false
    this.dome.renderOrder = -1
    this.maker = new THREE.PMREMGenerator(renderer)
    this.object.add(this.dome, this.key, this.key.target)
    scene.fog = this.fog
    scene.environmentIntensity = look.ambient
    // Where the sun sets during the race there is a sky for every hour instead. It never rains there.
    if (theme.evening) for (const minute of MINUTES) this.evening(hourAt(minute))
    else for (const amount of rains ? [0, 0.25, 0.5, 0.75, 1] : [0]) this.skies.push(this.bake(amount))
    this.maker.dispose()
    this.setTime(0)
    this.setWet(0)
  }

  /** 0 by day, 1 when only the lamps light the land. */
  get dark() {
    return this.hour?.dark ?? 0
  }

  private turn() {
    this.right.crossVectors(new THREE.Vector3(0, 1, 0), this.direction).normalize()
    this.up.crossVectors(this.direction, this.right)
  }

  /** The seconds since the start of a race that runs into the night. True if the light has changed. */
  setTime(t: number): boolean {
    const minute = Math.max(0, t / 60)
    // Nobody sees the light change in three seconds.
    if (!this.theme.evening || (this.hour && Math.abs(minute - this.hour.minute) < 0.05)) return false
    const h = (this.hour = hourAt(minute))
    const look = skyOf(this.theme)
    // The sun until it has set, and then the floodlights, from where they stand at any night race.
    this.direction.copy(h.flood > 0 ? towards(SKY.night.turn, SKY.night.high) : towards(look.turn, Math.max(h.sun, 1)))
    this.turn()
    this.key.color.copy(h.tone)
    this.paint(h)
    this.reflect(this.skies[Math.floor(h.sky)].reflected, this.skies[Math.ceil(h.sky)].reflected, h.sky % 1, minute)
    const i = Math.max(0, MINUTES.filter((m) => m <= minute).length - 1)
    const [a, b] = [this.air[i], this.air[Math.min(i + 1, MINUTES.length - 1)]]
    const f = a === b ? 0 : (minute - MINUTES[i]) / (MINUTES[i + 1] - MINUTES[i])
    this.fog.color.lerpColors(a.fog, b.fog, f)
    if (this.dome instanceof Sky) this.dome.material.uniforms.veil.value.lerpColors(a.haze, b.haze, f)
    this.scene.environmentIntensity = h.ambient
    this.wet = -1
    return true
  }

  /**
   * Mixes two reflected skies into the one that everything uses, so that it never jumps from one to the next:
   * all six sides, from the sharpest picture for paint to the softest for tarmac.
   */
  private reflect(a: THREE.WebGLRenderTarget, b: THREE.WebGLRenderTarget, f: number, minute: number) {
    if (this.mixed && Math.abs(minute - this.mixed.minute) < 0.2) return
    this.mixed ??= { target: a.clone(), minute, quad: new FullScreenQuad(mixer()) }
    const { target, quad } = this.mixed
    this.mixed.minute = minute
    // Marks it as one that is ready for use, as its two sources are.
    Object.assign(target.texture, { isPMREMTexture: true })
    const u = (quad.material as THREE.ShaderMaterial).uniforms
    ;[u.a.value, u.b.value, u.f.value] = [a.texture, b.texture, f]
    const { width } = target
    for (let level = 0; level < Math.max(1, target.texture.mipmaps?.length ?? 1); level++) for (let side = 0; side < 6; side++) {
      ;[u.level.value, u.side.value] = [level, side]
      target.viewport.set(0, 0, width >> level, width >> level)
      this.renderer.setRenderTarget(target, side, level)
      quad.render(this.renderer)
    }
    this.renderer.setRenderTarget(null)
    this.scene.environment = target.texture
  }

  /** Sets the dome to an hour of the evening. */
  private paint(h: Hour) {
    if (!(this.dome instanceof Sky)) return
    const u = this.dome.material.uniforms
    u.sunPosition.value.copy(towards(skyOf(this.theme).turn, h.sun))
    u.keep.value = h.keep
    u.low.value.copy(h.low)
    u.high.value.copy(h.high)
  }

  set shadows(on: boolean) {
    this.key.castShadow = on
  }

  /** Hides the shadows without taking them out of the materials, which would freeze the picture for a moment. */
  set resting(on: boolean) {
    this.rest = on
    this.shade()
  }

  private shade() {
    // Many masts light a night race, so no single shadow is deep.
    const dry = this.theme.sky === 'night' || this.hour?.flood ? 0.5 : 1
    this.key.shadow.intensity = this.rest ? 0 : dry * (1 - Math.max(this.wet, 0) * 0.55)
  }

  private cloud(amount: number) {
    if (!(this.dome instanceof Sky)) return
    const look = skyOf(this.theme)
    const { cloudCoverage, cloudDensity } = this.dome.material.uniforms
    cloudCoverage.value = look.clouds + (1 - look.clouds) * amount
    cloudDensity.value = 0.4 + amount * 0.35
  }

  /** 0 is a dry day, 1 is heavy rain under full cloud. */
  setWet(amount: number) {
    if (Math.abs(amount - this.wet) < 0.01) return
    this.wet = amount
    const look = skyOf(this.theme)
    this.key.intensity = (this.hour ? this.hour.key + this.hour.flood : look.strength) * (1 - amount * look.dimmed)
    this.shade()
    this.fog.density = (this.hour?.haze ?? look.haze) + amount * 0.0011
    this.cloud(amount)
    if (this.hour) return
    const step = amount * (this.skies.length - 1)
    const [low, high] = [this.skies[Math.floor(step)], this.skies[Math.ceil(step)]]
    this.fog.color.lerpColors(low.fog, high.fog, step % 1)
    if (this.dome instanceof Sky) this.dome.material.uniforms.veil.value.lerpColors(low.haze, high.haze, step % 1)
    this.scene.environment = (step % 1 < 0.5 ? low : high).reflected.texture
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

  private evening(hour: Hour) {
    if (this.skies.length <= hour.sky && hour.sky % 1 === 0) {
      const sky = this.bake(0, hour)
      this.skies.push(sky)
      this.air.push(sky)
    } else {
      this.cloud(0)
      this.paint(hour)
      const back = this.alone()
      this.air.push(this.colours(back.scene, 0, hour))
      back.done()
    }
  }

  /** The dome by itself, without the sun or the haze, until it is put back. */
  private alone() {
    const { dome } = this
    const scene = new THREE.Scene()
    const parent = dome.parent
    const at = dome.position.clone()
    dome.position.set(0, 0, 0)
    scene.add(dome)
    if (dome instanceof Sky) dome.material.uniforms.showSunDisc.value = dome.material.uniforms.veiled.value = 0
    const done = () => {
      if (dome instanceof Sky) dome.material.uniforms.showSunDisc.value = dome.material.uniforms.veiled.value = 1
      dome.position.copy(at)
      if (parent) parent.add(dome)
      this.renderer.setRenderTarget(null)
    }
    return { scene, done }
  }

  private colours(scene: THREE.Scene, amount: number, hour?: Hour) {
    const { theme } = this
    // Under cloud the horizon itself is far too bright, so take the grey from higher up.
    const haze = this.horizon(scene, 0.06 + amount * 0.3)
    const grey = haze.r * 0.3 + haze.g * 0.55 + haze.b * 0.15
    if (theme.sky !== 'night') haze.lerp(new THREE.Color(grey * 1.02, grey, grey * 0.99), hour ? 0.15 : 0.4).multiplyScalar(1 - amount * 0.18)
    // Fog is mixed in after tone mapping, so by day it needs the colour the sky ends up with on screen.
    // At night the whole picture is tone mapped at the end.
    return { haze, fog: new THREE.Color().copy(theme.sky === 'night' ? haze : filmic(haze, this.exposure)), pale: grey * 0.85 }
  }

  /** Photographs the sky from the ground, for reflections and for the colour of the haze. */
  private bake(amount: number, hour?: Hour) {
    this.cloud(amount)
    if (hour) this.paint(hour)
    const { dome, theme } = this
    const look = skyOf(theme)
    const { scene, done } = this.alone()
    const { haze, fog, pale } = this.colours(scene, amount, hour)
    if (dome instanceof Sky) {
      dome.material.uniforms.veil.value.copy(haze)
      dome.material.uniforms.veiled.value = 1
    }
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(900, 32).rotateX(-Math.PI / 2).translate(0, -4, 0),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(theme.ground).multiplyScalar(look.bounce), toneMapped: false }),
    )
    scene.add(ground)
    const lamps = theme.sky === 'day' ? null : floodlights(hour?.lamps ?? (theme.sky === 'night' ? 26 : 7))
    if (lamps) scene.add(lamps)
    // Clouds, stands and tarmac send back white light, so shade is not as blue as the bare sky would make it.
    const veil = theme.sky === 'day'
      ? new THREE.Mesh(new THREE.SphereGeometry(5000, 24, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(pale, pale, pale), side: THREE.BackSide, transparent: true, opacity: 0.6, toneMapped: false }))
      : null
    if (veil) scene.add(veil)
    const reflected = this.maker.fromScene(scene, 0, 1, 20000)
    veil?.geometry.dispose()
    veil?.material.dispose()

    ground.geometry.dispose()
    ground.material.dispose()
    lamps?.geometry.dispose()
    lamps?.material.dispose()
    done()
    return { haze, fog, reflected }
  }

  /** The usual colour just above the horizon, before tone mapping. Leaves out the glare round the sun. */
  private horizon(scene: THREE.Scene, up: number) {
    const { renderer } = this
    const size = 8
    const target = new THREE.WebGLRenderTarget(size, size, { type: THREE.FloatType })
    const camera = new THREE.PerspectiveCamera(5, 1, 1, 20000)
    const pixels = new Float32Array(size * size * 4)
    const sides = 6
    const seen: THREE.Color[] = []
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2
      camera.lookAt(Math.sin(a), up, Math.cos(a))
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels)
      const sum = new THREE.Color(0, 0, 0)
      for (let p = 0; p < pixels.length; p += 4) {
        sum.r += pixels[p]
        sum.g += pixels[p + 1]
        sum.b += pixels[p + 2]
      }
      seen.push(sum.multiplyScalar(1 / (size * size)))
    }
    renderer.setRenderTarget(null)
    target.dispose()
    const calm = seen.sort((a, b) => a.g - b.g).slice(0, sides / 2)
    return calm.reduce((a, b) => a.add(b), new THREE.Color(0, 0, 0)).multiplyScalar(1 / calm.length)
  }

  dispose() {
    this.key.dispose()
    for (const s of this.skies) s.reflected.dispose()
    this.mixed?.target.dispose()
    ;(this.mixed?.quad.material as THREE.Material | undefined)?.dispose()
    this.mixed?.quad.dispose()
    if (this.dome instanceof Sky) this.dome.dispose()
    else {
      this.dome.geometry.dispose()
      this.dome.material.dispose()
    }
    this.object.clear()
  }
}

/** The way to a light, from its compass bearing and its height over the horizon in degrees. */
function towards(turn: number, high: number) {
  const [a, h] = [THREE.MathUtils.degToRad(turn), THREE.MathUtils.degToRad(high)]
  return new THREE.Vector3(Math.cos(h) * Math.sin(a), Math.sin(h), Math.cos(h) * Math.cos(a))
}

/** The tone mapping three.js calls ACESFilmic, for a single colour. */
export function filmic(color: THREE.Color, exposure: number) {
  const fit = (v: number) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081)
  const { r, g, b } = color.clone().multiplyScalar(exposure / 0.6)
  const x = fit(0.59719 * r + 0.35458 * g + 0.04823 * b)
  const y = fit(0.076 * r + 0.90834 * g + 0.01566 * b)
  const z = fit(0.0284 * r + 0.13383 * g + 0.83777 * b)
  const clip = (v: number) => Math.min(1, Math.max(0, v))
  return new THREE.Color(
    clip(1.60475 * x - 0.53108 * y - 0.07367 * z),
    clip(-0.10208 * x + 1.10813 * y - 0.00605 * z),
    clip(-0.00327 * x - 0.07276 * y + 1.07602 * z),
  )
}

function daySky(sun: THREE.Vector3, look: (typeof SKY)[keyof typeof SKY]) {
  const sky = new Sky()
  sky.scale.setScalar(10000)
  // Haze gathers at the horizon in the same colour as the fog, so far hills fade into the sky.
  Object.assign(sky.material.uniforms, {
    veil: { value: new THREE.Color(0, 0, 0) }, veiled: { value: 0 }, keep: { value: 1 }, low: { value: new THREE.Color(0, 0, 0) }, high: { value: new THREE.Color(0, 0, 0) },
  })
  sky.material.fragmentShader = sky.material.fragmentShader
    .replace('void main() {', 'uniform vec3 veil;\nuniform float veiled;\nuniform float keep;\nuniform vec3 low;\nuniform vec3 high;\nvoid main() {')
    .replace('gl_FragColor = vec4( texColor, 1.0 );', `// The colours of an evening: strongest low over the place where the sun went down.
vec2 flat2 = normalize(direction.xz + 1e-5), west = normalize(vSunDirection.xz + 1e-5);
float over = max(direction.y, 0.0);
texColor = texColor * keep + mix(high, low, exp(-over * 3.2)) * (0.62 + 0.38 * dot(flat2, west));
texColor = mix(texColor, veil, veiled * exp(-max(direction.y, 0.0) * ${look.veil.toFixed(1)}));\ngl_FragColor = vec4( texColor, 1.0 );`)
  const u = sky.material.uniforms
  u.sunPosition.value.copy(sun)
  u.rayleigh.value = look.rayleigh
  u.mieCoefficient.value = look.mie
  u.mieDirectionalG.value = 0.8
  u.cloudCoverage.value = look.clouds
  return sky
}

/** Copies one side of two cube maps on top of each other. */
const mixer = () => new THREE.ShaderMaterial({
  uniforms: { a: { value: null }, b: { value: null }, f: { value: 0 }, level: { value: 0 }, side: { value: 0 } },
  vertexShader: 'varying vec2 at; void main() { at = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `varying vec2 at; uniform samplerCube a; uniform samplerCube b; uniform float f; uniform float level; uniform int side;
    void main() {
      vec3 way = side == 0 ? vec3(1.0, -at.y, -at.x) : side == 1 ? vec3(-1.0, -at.y, at.x) : side == 2 ? vec3(at.x, 1.0, at.y)
        : side == 3 ? vec3(at.x, -1.0, -at.y) : side == 4 ? vec3(at.x, -at.y, 1.0) : vec3(-at.x, -at.y, -1.0);
      gl_FragColor = mix(textureLod(a, way, level), textureLod(b, way, level), f);
    }`,
  depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending,
})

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
        vec3 c = mix(vec3(0.003, 0.0048, 0.0115), vec3(0.046, 0.041, 0.047), exp(-h * 6.5));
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
