import * as THREE from 'three'
import { cellOf, crestOf, sponsorsOf, type CellId } from './car-brands'
import { inksOn } from './car-decals'
import { faceTexture, lampsLit, NOTICES, type Readout, Screen } from './cockpit-prints'
import { buildCockpit, CUFF, FACE, HEAD, HOLD, JOINT, KIND, NAMES, REACH, SLOT, type V3, WRIST } from './cockpit-shape'
import type { Helmet } from './helmets'
import { pigment } from './liveries'

export type { Readout } from './cockpit-prints'

/** Suit, glove and the second colour on both. */
export type Kit = [suit: string, glove: string, second: string]
const KITS: Record<string, Kit> = {
  Alpine: ['#14357f', '#15171b', '#f27fb8'],
  'Aston Martin': ['#0c5747', '#0c4a3d', '#c6dc22'],
  Audi: ['#1a1b1e', '#1a1b1e', '#e2322a'],
  Cadillac: ['#e6e7e9', '#15171b', '#c9ccd1'],
  Ferrari: ['#c4101f', '#c4101f', '#f2f2ee'],
  'Haas F1 Team': ['#15171b', '#1b1d21', '#d9222c'],
  'Kick Sauber': ['#15171b', '#15171b', '#3fd64f'],
  McLaren: ['#f57c0a', '#17181b', '#f57c0a'],
  Mercedes: ['#121417', '#15171b', '#0fb5a5'],
  RB: ['#1c3fa8', '#16264f', '#f2f2ee'],
  'Racing Bulls': ['#e9ebee', '#1c3fa8', '#f2f2ee'],
  'Red Bull Racing': ['#15213e', '#15213e', '#d3222c'],
  Williams: ['#0f2a63', '#101c3d', '#4aa3ea'],
}
export const kitOf = (team: string, main: string, trim: string): Kit => KITS[team] ?? [main, main, trim]

/** What the cockpit of one car looks like. */
export interface Dress {
  team: string
  kit: Kit
  helmet: Helmet
  /** The paint on the sides of the cockpit, and the car's other colours. */
  sides: THREE.Color
  trims: THREE.Color[]
}

/** Where the wheel is, which way is up along it and which way it faces, in the frame of the car. */
export interface Steering { middle: V3; up: V3; face: V3 }

/** The colours that are the same in every car, by kind. The rest is filled in for each. */
const PAINT: Partial<Record<keyof typeof KIND, string>> = {
  carbon: '#141517', rubber: '#17181a', metal: '#6f7276', plastic: '#121315', screen: '#020304', lamps: '#08090a', cloth: '#101113', visor: '#06070a', red: '#c81f28', ribbed: '#e0b616',
}
/** How much the wrist gives way when the wheel turns, so that the arms do not have to follow all of it. */
const GIVE = 0.4
/** How long a finger stays on the paddle, in milliseconds. */
const PULL = 260

function material(ink: THREE.Texture, face: THREE.Texture, screen: THREE.Texture, front: number) {
  const paint = Array.from({ length: Object.keys(KIND).length }, () => new THREE.Color())
  for (const [kind, color] of Object.entries(PAINT)) paint[KIND[kind as keyof typeof KIND]].set(color)
  const uniforms = {
    brandInk: { value: ink }, facePrint: { value: face }, screenPrint: { value: screen },
    uPaint: { value: paint },
    uHelmet: { value: [new THREE.Color(), new THREE.Color()] },
    uDesign: { value: 0 },
    uCell: { value: Array.from({ length: NAMES }, () => new THREE.Vector4()) },
    uInk: { value: Array.from({ length: NAMES }, () => new THREE.Color()) },
    uSecond: { value: Array.from({ length: NAMES }, () => new THREE.Color()) },
    uJoint: { value: [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()] },
    /** Four points of a curve for each arm: the shoulder, two that bend it, and the wrist. */
    uArm: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) },
    uPull: { value: new THREE.Vector2() },
    uLit: { value: 0 },
  }
  const f = (v: number) => v.toFixed(4)
  const vec = (v: V3) => `vec3(${v.map(f).join(', ')})`
  const is = (kind: keyof typeof KIND) => `kind == ${KIND[kind]}`
  const made = new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.05 })
  made.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 part; attribute vec2 flow; attribute vec3 print;
        uniform mat4 uJoint[3]; uniform vec3 uArm[8]; uniform vec2 uPull;
        flat varying vec3 vPart; varying vec2 vFlow; varying vec2 vPrint; varying vec3 vHere; varying vec3 vPlace; varying vec3 vShape;`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        int joint = int(part.y + 0.5);
        vec3 place = position;
        if (joint >= ${JOINT.leftArm}) {
          // Laid along a curve from the shoulder to the wrist, so an arm bends without a joint to be seen.
          int k = (joint - ${JOINT.leftArm}) * 4;
          vec3 a = uArm[k], b = uArm[k + 1], c = uArm[k + 2], d = uArm[k + 3];
          float t = min(position.z, 1.0), s = 1.0 - t;
          vec3 along = s * s * (b - a) + 2.0 * s * t * (c - b) + t * t * (d - c);
          vec3 T = normalize(along);
          vec3 up = vec3(0.0, 0.55, -0.835);
          up = normalize(up - T * dot(up, T));
          vec3 across = cross(up, T);
          place = s * s * s * a + 3.0 * s * s * t * b + 3.0 * s * t * t * c + t * t * t * d + T * max(position.z - 1.0, 0.0) * ${f(REACH)} + across * position.x + up * position.y;
          objectNormal = across * normal.x + up * normal.y + T * normal.z;
        } else if (joint > 0) {
          mat4 m = uJoint[joint - 1];
          bool right = joint == ${JOINT.rightHand} || (joint == ${JOINT.wheel} && position.x > 0.0);
          vec3 p = position;
          p.z += part.z * (right ? uPull.y : uPull.x) * 0.012;
          place = (m * vec4(p, 1.0)).xyz;
          objectNormal = mat3(m) * normal;
        }`)
      .replace('#include <begin_vertex>', `vec3 transformed = place;
        vPart = vec3(part.xy, print.z); vFlow = flow; vPrint = print.xy; vHere = position; vPlace = place; vShape = normal;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        flat varying vec3 vPart; varying vec2 vFlow; varying vec2 vPrint; varying vec3 vHere; varying vec3 vPlace; varying vec3 vShape;
        uniform sampler2D brandInk, facePrint, screenPrint;
        uniform vec3 uPaint[${paint.length}], uHelmet[2]; uniform float uDesign, uLit;
        uniform vec4 uCell[${NAMES}]; uniform vec3 uInk[${NAMES}], uSecond[${NAMES}];
        // Roughness, metalness and lacquer of each kind, and how much of the light from the side its fibres catch.
        const vec4 FEEL[${paint.length}] = vec4[${paint.length}](
          vec4(0.55, 0.0, 0.12, 0.0), vec4(0.78, 0.0, 0.0, 0.1), vec4(0.34, 0.9, 0.0, 0.0), vec4(0.5, 0.0, 0.1, 0.0), vec4(0.25, 0.0, 0.5, 0.0), vec4(0.4, 0.0, 0.3, 0.0),
          vec4(0.88, 0.0, 0.0, 0.5), vec4(0.55, 0.0, 0.08, 0.1), vec4(0.92, 0.0, 0.0, 0.5), vec4(0.92, 0.0, 0.0, 0.5), vec4(0.5, 0.0, 0.18, 0.0), vec4(0.95, 0.0, 0.0, 0.3),
          vec4(0.62, 0.0, 0.0, 0.3), vec4(0.55, 0.0, 1.0, 0.0), vec4(0.12, 0.1, 1.0, 0.0), vec4(0.5, 0.0, 0.2, 0.0), vec4(0.5, 0.0, 0.1, 0.0));
        float lot(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        // A line of this half width, no thinner than a pixel. What does not fit fades instead of flickering.
        float line(float d, float half_, float px) { return (1.0 - smoothstep(half_, half_ + px, abs(d))) * min(1.0, half_ * 2.0 / px); }
        // Stitches along a seam: 'off' is the distance from it.
        float stitches(float off, float along, float px) { return line(off, 0.0005, px) * mix(0.6, step(0.35, fract(along / 0.0042)), clamp(1.6 - px / 0.0014, 0.0, 1.0)); }
        // Two by two twill, light on one set of fibres and dark on the other.
        float twill(vec2 at, float size, float px) {
          at /= size;
          vec2 cell = floor(at);
          float over_ = step(1.5, mod(cell.x + cell.y, 4.0)), in_ = (over_ > 0.5 ? fract(at.x) : fract(at.y)) - 0.5;
          return mix(0.0, (over_ - 0.5) * 0.9 + (0.25 - in_ * in_) * 1.2, 1.0 - smoothstep(0.25, 0.8, px / size));
        }`)
      .replace('#include <color_fragment>', `
        int kind = int(vPart.x + 0.5), joint = int(vPart.y + 0.5), slot = int(floor(vPart.z + 0.5));
        vec2 px2 = fwidth(vFlow);
        float px = max(max(px2.x, px2.y), 1e-6);
        vec3 skin = uPaint[kind]; vec4 feel = FEEL[kind]; vec3 shine_ = vec3(0.0);
        bool cuff = ${is('glove')} && joint >= ${JOINT.leftArm};
        if (${is('carbon')}) skin *= 1.0 + 0.9 * twill(vFlow, 0.0034, px);
        else if (${is('rubber')}) {
          // Small raised dots for grip.
          vec2 at = fract(vFlow / 0.0026) - 0.5;
          skin *= 1.0 + (0.8 * (1.0 - smoothstep(0.2, 0.34, length(at))) - 0.25) * (1.0 - smoothstep(0.3, 0.8, px / 0.0026));
        } else if (${is('glove')} || ${is('suit')}) {
          bool sleeve = ${is('suit')} && joint >= ${JOINT.leftArm};
          if (sleeve) {
            // A stripe of the second colour runs down the outside, with a seam on both sides of it.
            float off = abs(abs(vFlow.y) - 0.062);
            skin = mix(skin, uPaint[${KIND.stripe}], 1.0 - smoothstep(0.009, 0.009 + px, off));
            skin *= 1.0 - 0.45 * stitches(off - 0.0118, vFlow.x, px);
          }
          if (cuff) {
            float from = vFlow.x - ${f(CUFF * REACH)};
            // The hem in the second colour, two rows of stitches and a seam along the arm.
            skin = mix(uPaint[${KIND.palm}], skin, smoothstep(0.014, 0.014 + px, from));
            skin *= 1.0 - 0.4 * max(stitches(from - 0.0035, vFlow.y, px), stitches(from - 0.0175, vFlow.y, px));
          }
          // Where the panels are sewn together.
          if (joint > ${JOINT.wheel} && !sleeve) skin *= 1.0 - 0.5 * stitches(vFlow.y, vFlow.x, px);
          // The knit: fine ribs one way on the glove, a plain weave on the suit.
          float size = ${is('glove')} ? 0.0019 : 0.0015, show = 1.0 - smoothstep(0.25, 0.7, px / size);
          vec2 at = sin(vFlow / size * 6.2832);
          skin *= 1.0 + show * 0.16 * (${is('glove')} ? at.y + 0.4 * at.x : at.x * at.y);
        } else if (${is('palm')}) {
          // Silicone with grooves in it.
          skin *= 1.0 - 0.3 * line(fract(vFlow.x / 0.0042) * 0.0042 - 0.0021, 0.0005, px);
        } else if (${is('pad')}) {
          float across = min(abs(vFlow.y - 0.0205), abs(vFlow.y - 0.0887));
          skin *= 1.0 - 0.55 * line(across, 0.0006, px) - 0.3 * stitches(across - 0.0038, vFlow.x, px);
        } else if (${is('belt')}) {
          vec2 at = vFlow / vec2(0.0024, 0.0016);
          skin *= 1.0 + 0.2 * (1.0 - smoothstep(0.25, 0.7, px / 0.0018)) * sin(at.x * 6.2832) * sin(at.y * 6.2832 + at.x * 3.1416);
        } else if (${is('ribbed')}) {
          skin *= mix(0.55, step(0.42, fract(vHere.y / 0.0036)), 1.0 - smoothstep(0.3, 0.8, px / 0.0036)) * 0.94 + 0.06;
        } else if (${is('helmet')}) {
          vec3 q = (vPlace - ${vec([HEAD.at[0], HEAD.at[1], front + HEAD.at[2]])}) / ${vec(HEAD.size)};
          float r = length(q.xz), side = abs(q.x), e = max(length(fwidth(q)), 1e-4), b = -1.0, c = -1.0;
          if (uDesign < 0.5) {
            // A broad band over the top with a line beside it, and a flash on each side.
            b = max(0.24 - side + 0.1 * q.z, min(q.y + 0.35, 0.14 - abs(q.y - 0.1 - q.z * 0.45)) * step(0.5, side)); c = 0.025 - abs(side - 0.31 - 0.1 * q.z);
          } else if (uDesign < 1.5) {
            // Rings round the crown.
            b = max(0.035 - abs(r - 0.62), 0.09 - abs(q.y + 0.22)); c = max(0.016 - abs(r - 0.72), 0.02 - abs(q.y + 0.06));
          } else if (uDesign < 2.5) {
            // Arrows that point forwards.
            float t = q.z + side * 0.85; b = max(0.16 - abs(t - 0.05), 0.1 - abs(t + 0.62)); c = 0.035 - abs(t - 0.31);
          } else if (uDesign < 3.5) {
            // Cells of all sizes.
            vec2 at = vec2(atan(q.x, q.z + 0.15) * 1.7, q.y * 2.6 + q.z), i = floor(at); float one = 9.0, two = 9.0, pick_ = 0.0;
            for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
              vec2 o = i + vec2(x, y); float d = length(o + 0.15 + 0.7 * vec2(lot(o), lot(o + 7.0)) - at);
              if (d < one) { two = one; one = d; pick_ = lot(o + 3.0); } else two = min(two, d);
            }
            b = 0.1 - (two - one); c = pick_ > 0.72 ? min(0.2 - one, 1.0) : -1.0;
          } else {
            // Rays from the crown, longer to the back.
            float ray = abs(fract(atan(q.x, q.z) * 1.1141 + 0.5 + r * 0.25) - 0.5);
            b = min((0.2 - ray) * r * 0.9, r - 0.3); c = max(0.022 - abs(r - 0.27), min((0.03 - abs(ray - 0.245)) * r * 0.9, r - 0.3));
          }
          // The name on the brow stands on plain paint.
          float clear_ = max(abs(vPrint.x) - 1.12, (abs(vPrint.y) - 1.25) * 0.4);
          if (q.y > 0.2) { b = min(b, clear_); c = min(c, clear_); }
          skin = mix(skin, uHelmet[0], smoothstep(-e * 0.6, e * 0.6, b));
          skin = mix(skin, uHelmet[1], smoothstep(-e * 0.6, e * 0.6, c));
          skin = mix(skin, uHelmet[1], smoothstep(-e * 0.6, e * 0.6, -0.62 - q.y));
        } else if (${is('screen')}) {
          shine_ = texture2D(screenPrint, vPrint).rgb * 0.95;
        } else if (${is('lamps')}) {
          vec2 at = vec2(fract(vPrint.x) - 0.5, vPrint.y);
          float n = floor(vPrint.x), bulb = 1.0 - smoothstep(0.3, 0.42, length(at)), aa = clamp(1.4 - fwidth(vPrint.x) * 1.4, 0.35, 1.0);
          // Green, red and blue from left to right, on a wheel that shows them in that order.
          vec3 hue = vPart.z > 0.5 ? vec3(0.03) : n < 5.0 ? vec3(0.05, 1.0, 0.2) : n < 10.0 ? vec3(1.0, 0.06, 0.03) : vec3(0.12, 0.2, 1.0);
          float on = vPart.z > 0.5 ? 0.0 : step(n + 0.5, uLit);
          skin = mix(skin, mix(vec3(0.07), hue, 0.12), bulb * aa);
          shine_ = hue * on * bulb * aa * 2.2;
        }

        // Names, and the picture on the face of the steering wheel.
        vec2 dx = dFdx(vPrint), dy = dFdy(vPrint);
        if (slot >= 0 && slot < ${NAMES} && !(${is('lamps')}) && abs(vPrint.x) < 1.0 && abs(vPrint.y) < 1.0) {
          vec4 cell = uCell[slot];
          vec2 ink = textureGrad(brandInk, cell.xy + vPrint * cell.zw, dx * cell.zw, dy * cell.zw).rg;
          skin = mix(skin, mix(uInk[slot], uSecond[slot], clamp(ink.g / max(ink.r, 0.01), 0.0, 1.0)), ink.r);
          feel.w *= 1.0 - ink.r;
        } else if (slot == ${SLOT.sticker}) {
          vec4 ink = textureGrad(facePrint, vec2(vPrint.x, ${f(NOTICES.top)} - (1.0 - vPrint.y) * ${f(NOTICES.size)}), dx * vec2(1.0, ${f(NOTICES.size)}), dy * vec2(1.0, ${f(NOTICES.size)}));
          skin = mix(skin, ink.rgb / max(ink.a, 0.01), ink.a);
        }
        vec2 on_ = vec2(vHere.x / ${f(FACE.wide)} + 0.5, 1.0 - (${f(FACE.top)} - vHere.y) / ${f(FACE.wide)});
        vec4 face = texture2D(facePrint, on_);
        if (joint == ${JOINT.wheel} && vHere.z > 0.004 && vShape.z > 0.2 && (${is('carbon')} || ${is('plastic')})) {
          skin = mix(skin, face.rgb / max(face.a, 0.01), face.a);
          feel.xz = mix(feel.xz, vec2(0.5, 0.1), face.a);
        }
        diffuseColor.rgb = skin;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = feel.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = feel.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += shine_;')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        material.clearcoat = feel.z; material.clearcoatRoughness = feel.z > 0.8 ? 0.05 : 0.3;
        // As on the car, paint keeps a tight highlight and little of the broad sheen, so that its colour stays true.
        float plain = 1.0 - feel.y, dull = feel.z > 0.8 ? 0.6 : 0.85;
        material.clearcoatF90 = 1.0 - 0.75 * plain; material.specularF90 *= 1.0 - 0.85 * plain; material.specularColor *= 1.0 - dull * plain; material.specularColorBlended *= 1.0 - dull * plain;`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        // It gets darker towards the floor, and under the cowl.
        float open = smoothstep(0.36, 0.72, vPlace.y) * mix(1.0, 0.45, smoothstep(${f(front - 1.31)}, ${f(front - 1.25)}, vPlace.z) * (1.0 - smoothstep(0.69, 0.705, vPlace.y)));
        // Folds and gaps between fingers: where the surface turns away from the sky.
        open *= 0.7 + 0.3 * smoothstep(-0.6, 0.5, dot(inverseTransformDirection(geometryNormal, viewMatrix), vec3(0.0, 1.0, 0.0)));
        float shine = open * open;
        open = mix(0.16, 1.0, open);
        // Fibres that stand up catch light along the edge.
        float edge = pow(1.0 - saturate(dot(geometryNormal, geometryViewDir)), 3.0) * feel.w;
        reflectedLight.indirectDiffuse *= open * (1.0 + edge * 0.8); reflectedLight.indirectSpecular *= shine; clearcoatSpecularIndirect *= shine;
        reflectedLight.directDiffuse *= mix(0.4, 1.0, open); reflectedLight.directSpecular *= shine;
        // A floodlight mirrored in the lacquer is many times brighter than white, and at night it would glow like a lamp.
        clearcoatSpecularDirect = min(clearcoatSpecularDirect, vec3(1.6)); reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(1.6));`)
  }
  made.customProgramCacheKey = () => `cockpit-${front}`
  return { made, uniforms }
}

/**
 * Where everything that moves is, in the frame of the car: the wheel, the left hand and the right hand,
 * and four points of a curve for each arm. `turn` is in radians and positive to the left.
 */
export function pose({ middle, up, face }: Steering, front: number, turn: number): { joints: THREE.Matrix4[]; arms: THREE.Vector3[] } {
  const wheel = new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(...up), new THREE.Vector3(...face)).setPosition(...middle)
  wheel.multiply(new THREE.Matrix4().makeRotationZ(turn))
  const [joints, arms] = [[wheel], [] as THREE.Vector3[]]
  for (const side of [-1, 1]) {
    const [x, y, z] = [HOLD[0] * side, HOLD[1], HOLD[2]]
    const hand = wheel.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)).multiply(new THREE.Matrix4().makeRotationZ(-turn * GIVE)).multiply(new THREE.Matrix4().makeTranslation(-x, -y, -z))
    joints.push(hand)
    const wrist = new THREE.Vector3(WRIST.at[0] * side, WRIST.at[1], WRIST.at[2]).applyMatrix4(hand)
    const along = new THREE.Vector3(WRIST.along[0] * side, WRIST.along[1], WRIST.along[2]).transformDirection(hand)
    // The driver's right is the car's -x. The elbow hangs down, and comes up as the hand goes over the top.
    const shoulder = new THREE.Vector3(-0.18 * side, 0.58, front - 1.87)
    const drop = Math.sqrt(Math.max(0.004, 0.27 ** 2 - (wrist.distanceTo(shoulder) / 2) ** 2))
    const elbow = shoulder.clone().lerp(wrist, 0.45).add(new THREE.Vector3(-0.1 * side, -1, 0).multiplyScalar(drop))
    arms.push(shoulder, elbow, wrist.clone().addScaledVector(along, -0.12), wrist)
  }
  return { joints, arms }
}

/**
 * The cockpit as the camera on the airbox sees it: steering wheel, hands, arms, belts, headrest and helmet.
 * It is one mesh that sits in the car being followed and is drawn for that camera alone.
 */
export class Cockpit {
  readonly object: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>
  private readonly look: ReturnType<typeof material>['uniforms']
  private readonly face: THREE.Texture
  private readonly screen = new Screen()
  private gear = -1
  private pulled = { at: -Infinity, right: false }

  constructor(season: number, private front: number, private steering: Steering, ink: THREE.Texture) {
    const modern = season >= 2026
    this.face = faceTexture(modern)
    const { made, uniforms } = material(ink, this.face, this.screen.map, front)
    this.look = uniforms
    this.object = new THREE.Mesh(buildCockpit(modern, front), made)
    this.object.name = 'cockpit'
    this.object.visible = this.object.matrixAutoUpdate = this.object.frustumCulled = false
    // The plain cockpit under it already throws the shadows.
    this.object.receiveShadow = true
  }

  /** Puts on the colours and names of one car. */
  dress({ team, kit, helmet, sides, trims }: Dress) {
    const { uPaint, uHelmet, uDesign, uCell, uInk, uSecond } = this.look
    const [suit, glove, second] = kit.map((c) => new THREE.Color(c))
    const set = (kind: keyof typeof KIND, color: THREE.Color) => uPaint.value[KIND[kind]].copy(color)
    set('suit', suit)
    set('glove', glove)
    set('stripe', second)
    set('palm', second.clone().multiplyScalar(0.8))
    set('pad', sides)
    set('belt', second)
    const shell = helmet.colors.map((c) => new THREE.Color(...pigment(c)))
    set('helmet', shell[0])
    uHelmet.value.forEach((c, i) => c.copy(shell[i + 1]))
    uDesign.value = helmet.design
    const { title, partners } = sponsorsOf(team)
    const names: [slot: number, name: CellId, on: THREE.Color][] = [
      [SLOT.plate, title, new THREE.Color(PAINT.carbon)],
      [SLOT.leftHand, crestOf(title), glove], [SLOT.rightHand, crestOf(title), glove],
      [SLOT.leftCuff, partners[0], glove], [SLOT.rightCuff, partners[1], glove],
      [SLOT.leftArm, partners[2], suit], [SLOT.rightArm, partners[3], suit],
      [SLOT.leftPad, partners[1], sides], [SLOT.rightPad, partners[0], sides],
      [SLOT.crown, title, shell[0]],
    ]
    for (const [slot, name, on] of names) {
      const { ink, second: other } = inksOn(on, [second, ...trims])
      uCell.value[slot].set(...cellOf(name))
      uInk.value[slot].copy(ink)
      uSecond.value[slot].copy(other)
    }
  }

  /** `turn` is how far the steering wheel is turned, in radians and positive to the left. */
  update(car: THREE.Matrix4, turn: number, read: Readout) {
    this.object.matrix.copy(car)
    this.object.matrixWorldNeedsUpdate = true
    const { uJoint, uArm, uPull, uLit } = this.look
    const { joints, arms } = pose(this.steering, this.front, turn)
    joints.forEach((m, i) => uJoint.value[i].copy(m))
    arms.forEach((p, i) => uArm.value[i].copy(p))
    const now = performance.now()
    if (read.gear !== this.gear) {
      if (this.gear >= 0) this.pulled = { at: now, right: read.gear > this.gear }
      this.gear = read.gear
    }
    const pull = Math.max(0, Math.sin(Math.min(1, (now - this.pulled.at) / PULL) * Math.PI))
    uPull.value.set(this.pulled.right ? 0 : pull, this.pulled.right ? pull : 0)
    uLit.value = lampsLit(read.gear, read.speed)
    this.screen.draw(read, now)
  }

  dispose() {
    this.object.geometry.dispose()
    this.object.material.dispose()
    this.face.dispose()
    this.screen.dispose()
  }
}
