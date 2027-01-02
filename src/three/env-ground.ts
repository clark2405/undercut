import * as THREE from 'three'
import type { Scenery } from '../engine/circuit'
import type { Course } from '../engine/course'
import type { Place } from './env-places'
import { groundTextures } from './env-textures'
import { hillAt } from './env-places'
import { Builder, inside, outline } from './mesh'
import type { Painted } from './circuits/own'
import { random } from './textures'
import { skyOf, type Theme } from './theme'

export interface Area {
  x0: number
  z0: number
  w: number
  d: number
}

export interface Lake {
  pts: THREE.Vector2[]
  level: number
}

/** Something that throws a shadow on the land, drawn once for the places real shadows do not reach. */
export interface Shade {
  pts: THREE.Vector2[]
  h: number
}

const CELLS = 190
const MAP = 2048
const LIT = { day: 1, dusk: 1, night: 0.35 }

/** Uniforms shared by everything on the ground. */
export interface GroundLook {
  tone: { value: THREE.Texture }
  bump: { value: THREE.Texture }
  turf: { value: THREE.Texture }
  /** Red is gravel, green is tarmac and blue is shade. */
  plan: { value: THREE.Texture }
  area: { value: THREE.Vector4 }
  /** The land seen from a satellite, and the square it covers. Its last number is 0 where there is none. */
  photo: { value: THREE.Texture }
  photoArea: { value: THREE.Vector4 }
  wet: { value: number }
  shade: { value: number }
  night: { value: number }
  /** Metres from the road where the light of its lamps ends and where it starts to fade, and what is left beyond. */
  lamplit: { value: THREE.Vector3 }
}

/** The way the sun or main floodlights shine, as light.ts sets it. */
export function sunAt(theme: Theme) {
  const { turn, high } = skyOf(theme)
  const [a, h] = [THREE.MathUtils.degToRad(turn), THREE.MathUtils.degToRad(high)]
  return new THREE.Vector3(Math.cos(h) * Math.sin(a), Math.sin(h), Math.cos(h) * Math.cos(a))
}

export function groundLook(plan: THREE.Texture, area: Area, theme: Theme, photo: ImageBitmap | null = null, square: Area | null = null): GroundLook {
  const picture = photo && square ? new THREE.Texture(photo) : null
  if (picture) {
    picture.colorSpace = THREE.SRGBColorSpace
    // The picture was turned over while it was read, as image bitmaps cannot be later.
    picture.flipY = false
    picture.anisotropy = 4
    picture.generateMipmaps = true
    picture.minFilter = THREE.LinearMipmapLinearFilter
    picture.needsUpdate = true
  }
  const { tone, bump, turf } = groundTextures()
  return {
    tone: { value: tone },
    bump: { value: bump },
    turf: { value: turf },
    plan: { value: plan },
    area: { value: new THREE.Vector4(area.x0, area.z0, area.w, area.d) },
    photo: { value: picture ?? tone },
    photoArea: { value: picture ? new THREE.Vector4(square!.x0, square!.z0, square!.w, 1) : new THREE.Vector4(0, 0, 1, 0) },
    wet: { value: 0 },
    shade: { value: theme.sky === 'night' ? 0.25 : 0.86 },
    night: { value: theme.sky === 'night' ? 1 : 0 },
    lamplit: { value: theme.spill ? new THREE.Vector3(theme.reach ?? 52, 13, 0.045 * theme.spill) : new THREE.Vector3(105, 22, 0.045) },
  }
}

const SHARED = `
varying vec3 vWorld;
uniform sampler2D tone;
uniform sampler2D bump;
uniform sampler2D turf;
uniform sampler2D plan;
uniform vec4 area;
uniform sampler2D photo;
uniform vec4 photoArea;
uniform float wet;
uniform float shade;
uniform float night;
uniform vec3 lamplit;
float gloss = 1.0;
float still = 0.0;
vec2 slopes = vec2(0.0);
vec4 planAt() {
  vec2 at = (vWorld.xz - area.xy) / area.zw;
  vec2 in2 = step(vec2(0.0), at) * step(at, vec2(1.0));
  return texture2D(plan, vec2(at.x, 1.0 - at.y)) * in2.x * in2.y;
}
// Water gathers in the low places first.
float pools(float dry) {
  float low = texture2D(tone, vWorld.xz / 19.0).a * 0.6 + texture2D(tone, vWorld.xz / 5.3).a * 0.4;
  return smoothstep(0.62 - 0.12 * wet, 0.84 - 0.12 * wet, low) * smoothstep(0.15, 0.7, wet) * dry;
}
`

/**
 * Asphalt beside the road, `off` metres from its middle: laid in lanes that follow it, no two quite alike, in the same
 * grain as the road, with pairs of tyre marks here and there, each in a square of a grid that is turned by some angle.
 */
const ASPHALT = `
float chance(vec2 n) { return fract(sin(dot(n, vec2(12.9898, 78.233))) * 43758.5453); }
float skids(vec2 at, float size, float turn, float px) {
  vec2 p = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * at / size;
  vec2 cell = floor(p);
  vec2 q = (fract(p) - 0.5) * size;
  float a = (chance(cell) - 0.5) * 0.7;
  q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
  float across = q.y + q.x * q.x * (chance(cell + 3.1) - 0.5) * 0.02 - (chance(cell + 7.7) - 0.5) * size * 0.4;
  float beside = abs(abs(across) - 0.8);
  float reach = size * (0.16 + 0.2 * chance(cell + 1.3));
  return clamp((0.15 + px * 0.5 - beside) / px, 0.0, 1.0) * min(1.0, 0.3 / px) * smoothstep(reach, reach * 0.55, abs(q.x)) * step(0.45, chance(cell + 5.9));
}
vec3 asphalt(vec3 color, vec2 at, float off) {
  vec2 askew = mat2(0.788, -0.616, 0.616, 0.788) * at;
  float stone = texture2D(tone, at.yx / 0.62 + 0.17).r;
  float worn = texture2D(tone, askew / 3.7 + 0.4).a;
  float patchy = texture2D(tone, at.yx / 9.7).a;
  float broad = texture2D(tone, at / 57.0).a * 0.4 + texture2D(tone, askew / 71.0 + 0.2).a * 0.6;
  float row = off / 3.7;
  float px = max(fwidth(off), 0.001);
  float wide = max(length(fwidth(at)), 0.001);
  vec3 tar = color * (0.2 + 0.62 * texture2D(tone, at / 1.35).r + 0.34 * stone + 0.4 * texture2D(tone, askew / 2.3).b + 0.4 * smoothstep(0.78, 0.95, stone));
  tar *= (0.86 + 0.12 * patchy + 0.16 * worn) * (0.84 + 0.32 * chance(vec2(floor(row), 4.0)));
  // Lamps light it in wide soft pools.
  tar *= 0.7 + 0.62 * smoothstep(0.3, 0.7, broad);
  float seam = (0.5 - abs(fract(row) - 0.5)) * 3.7;
  tar *= 1.0 - 0.5 * clamp((0.06 + px * 0.5 - seam) / px, 0.0, 1.0) * min(1.0, 0.12 / px + 0.15);
  tar *= 1.0 - 0.6 * min(1.0, skids(at, 31.0, 0.5, wide) + skids(at, 43.0, 2.0, wide) + 0.7 * skids(at, 37.0, 1.2, wide));
  // Sand blows over it in places.
  return mix(tar, vec3(0.13, 0.1, 0.066), 0.05 * smoothstep(0.5, 0.8, patchy * 0.6 + broad * 0.4));
}`

/** Adds the shared ground shading to a material. `paint` sets diffuseColor, gloss, still and slopes. `sheen` is how much a dry surface shines, from 0 to 1, `dim` how much of the light it shines with gets there, and `gleam` what it mirrors besides. */
export function groundMaterial(look: GroundLook, key: string, own: { vertexHead?: string; vertex?: string; head?: string; paint: string; sheen?: number; dim?: string; gleam?: string }, uniforms: Record<string, { value: unknown }> = {}, options: THREE.MeshStandardMaterialParameters = {}) {
  const material = new THREE.MeshStandardMaterial({ roughness: 1, ...options })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, look, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\n${own.vertexHead ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvWorld = (modelMatrix * vec4(position, 1.0)).xyz;\n${own.vertex ?? ''}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${SHARED}\n${own.head ?? ''}`)
      .replace('#include <color_fragment>', `vec4 zone = planAt();\n${own.paint}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(gloss, 0.09, still);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(slopes.x, 0.0, slopes.y, 0.0)).xyz * (1.0 - still));')
      // Real shadows only reach a little way from the car. Beyond them, use the drawn ones.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float sunlit = 1.0 - zone.b * shade;
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vec2 rim = abs(vDirectionalShadowCoord[0].xy / vDirectionalShadowCoord[0].w - 0.5) * 2.0;
          sunlit = mix(1.0, sunlit, smoothstep(0.86, 0.98, max(rim.x, rim.y)));
        #endif
        reflectedLight.directDiffuse *= sunlit;
        reflectedLight.directSpecular *= sunlit;
        reflectedLight.indirectDiffuse *= 1.0 - zone.b * 0.3;${own.dim ? `
        reflectedLight.directSpecular *= ${own.dim};
        reflectedLight.indirectSpecular *= ${own.dim};` : ''}${own.gleam ? `
        totalEmissiveRadiance += ${own.gleam};` : ''}${own.sheen === undefined ? '' : `
        float shine = mix(${own.sheen.toFixed(2)}, 1.0, max(still, wet * 0.6));
        reflectedLight.directSpecular *= shine;
        reflectedLight.indirectSpecular *= shine;`}`)
  }
  material.customProgramCacheKey = () => `ground ${key}`
  return material
}

/** `over` has the colours one circuit lays over its land. */
export function landMaterial(look: GroundLook, place: Place, over?: Painted) {
  const c = (hex: string) => ({ value: new THREE.Color(hex) })
  return groundMaterial(look, `land ${place.land} ${!!place.quay} ${!!place.avenue} ${!!over} ${!!place.wild} ${!!place.woods} ${!!place.groomed} ${place.slabs ?? ''} ${!!place.tarred} ${place.afar ?? ''}`, {
    vertexHead: 'attribute float away;\nattribute float brink;\nvarying float vAway;\nvarying float vBrink;',
    // Only the strip beside the road has a brink: 1 at the edge of the tarmac or kerb, and 0 five metres out.
    vertex: 'vAway = away;\nvBrink = brink;',
    head: 'varying float vAway;\nvarying float vBrink;\nuniform vec3 open;\nuniform vec3 strip;\nuniform vec3 stony;\nuniform vec3 seenAs;\nuniform float painted;\nuniform vec3 paintA;\nuniform vec3 paintB;\nuniform vec3 wild;\nuniform vec3 woods;' + (over ? '\nuniform sampler2D over;\nuniform vec4 overArea;' : '') + (place.tarred ? ASPHALT : ''),
    paint: `
      ${place.quay ? '// The land ends at the quay.\n      if (zone.r > 0.5 && zone.g > 0.5) discard;' : ''}
      vec2 at = vWorld.xz;
      vec4 near1 = texture2D(tone, at / 2.6);
      vec4 near2 = texture2D(tone, at.yx / 9.7);
      float broad = texture2D(tone, at / 57.0).a;
      float vast = texture2D(tone, at / 390.0).a;
      vec3 land = mix(strip, open, smoothstep(12.0, 34.0, vAway));
      ${place.land === 'grass' ? `
        // Turf at three sizes, laid at odd angles so that no repeat lines up. The small one gives
        // blades close by, the others the tussocks and patches still seen from further off.
        vec2 askew = mat2(0.788, -0.616, 0.616, 0.788) * at;
        vec4 fine = texture2D(turf, at / 1.7);
        vec4 mid = texture2D(turf, askew / 5.3 + 0.37);
        vec4 wide = texture2D(turf, at.yx / 17.0 + 0.11);
        float calm = texture2D(tone, askew / 27.0).a;
        // Kept short beside the road, long and rough beyond.
        float rough = smoothstep(17.0, 27.0, vAway + (calm - 0.5) * 9.0);
        float blades = (fine.r - 0.4) * 1.5 + (mid.r - 0.4) * (1.5 + 0.7 * rough) + (wide.r - 0.4) * (0.9 + 0.6 * rough);
        land *= clamp(1.0 + blades, 0.2, 2.2) * mix(1.0, 0.86, rough);
        slopes = (fine.gb * 2.0 - 1.0) * 0.75 + (mid.gb * 2.0 - 1.0) * (0.45 + 0.4 * rough);
        land = mix(land, land * vec3(1.5, 1.22, 0.78), max(fine.a, mid.a * 0.8) * (0.3 + 0.35 * rough));
        // Stripes left by the mower, which fade out where the grass is long.
        float turn2 = vAway / ${place.groomed ? '5.5' : '3.6'} + (broad - 0.5) * 0.25;
        float soft2 = max(fwidth(turn2) * 1.5, 0.06);
        float stripe2 = smoothstep(0.25 - soft2, 0.25 + soft2, abs(fract(turn2 * 0.5) - 0.5));
        land *= mix(vec3(1.0), ${place.groomed ? 'mix(vec3(0.62, 0.74, 0.6), vec3(1.2, 1.16, 1.06), stripe2), smoothstep(74.0, 52.0, vAway)' : 'mix(vec3(0.84, 0.88, 0.84), vec3(1.13, 1.1, 1.06), stripe2), 1.0 - rough'});
        // Dry and worn patches a few metres across.
        float patchy = near2.a * 0.45 + calm * 0.55;
        land = mix(land, land * vec3(1.42, 1.18, 0.74), smoothstep(0.54, 0.74, patchy) * 0.42);
        float bald = smoothstep(0.67, 0.77, patchy + (mid.r - 0.4) * 0.3) * 0.5;
        // Fields and slopes differ over tens and hundreds of metres.
        land *= mix(vec3(0.76, 0.86, 0.8), vec3(1.2, 1.1, 1.0), smoothstep(0.3, 0.7, broad));
        land *= mix(vec3(0.86, 0.96, 0.9), vec3(1.2, 1.06, 0.84), smoothstep(0.35, 0.68, vast));
        // Bare, dusty earth along the tarmac and the kerbs, and where cars cut the edge.
        float ragged = (mid.r - 0.45) * 0.09 + (near2.a - 0.5) * 0.16;
        float dust = smoothstep(0.9, 0.98, vBrink + ragged) + smoothstep(0.65, 0.92, vBrink + (near2.a - 0.5) * 0.5) * smoothstep(0.48, 0.7, broad * 0.6 + near2.a * 0.4);
        vec3 soil = vec3(0.15, 0.108, 0.064) * (0.45 + 0.95 * near1.b);
        dust = max(min(dust, 1.0), bald);
        land = mix(land, soil, dust * (0.92 - 0.4 * fine.r));
        slopes *= 1.0 - 0.5 * dust;
        gloss = 0.96;` : place.land === 'sand' ? `
        land *= 0.62 + 0.5 * near1.b * 0.6 + 0.35 * near2.a;
        land *= 0.8 + 0.4 * vast;
        slopes = (texture2D(bump, at / 4.0).ba * 2.0 - 1.0) * 0.5;` : `
        // Paving, darker along its joints, with a few resurfaced areas.
        land *= 0.68 + 0.36 * near1.r + 0.22 * near2.a;
        land *= 0.78 + 0.44 * mix(vast, broad, 0.5);
        vec2 slab = abs(fract(at / 3.0) - 0.5) * 3.0;
        float fine2 = fwidth(at.x) + fwidth(at.y);
        land *= 1.0 - 0.22 * smoothstep(1.46 - fine2, 1.49, max(slab.x, slab.y)) * smoothstep(0.35, 0.05, fine2) * step(0.45, broad);
        slopes = (texture2D(bump, at / 1.7).rg * 2.0 - 1.0) * 0.35;
        // Steep ground between the streets is held up by walls of pale stone, with green on the ledges.
        vec3 up = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        float steep = smoothstep(0.92, 0.72, abs(up.y));
        float course2 = abs(fract(vWorld.y / 1.1) - 0.5);
        vec3 masonry = vec3(0.4, 0.35, 0.27) * (0.5 + 0.7 * near1.b) * (0.75 + 0.35 * near2.a) * (0.72 + 0.28 * smoothstep(0.02, 0.09, course2));
        masonry = mix(masonry, vec3(0.05, 0.085, 0.025) * (0.5 + near1.g), smoothstep(0.52, 0.66, broad * 0.55 + near2.a * 0.45));
        land = mix(land, masonry, steep);
        gloss = mix(0.92, 0.36, wet);
        still = pools(1.0) * 0.8 * (1.0 - steep);`}
      float lit = smoothstep(lamplit.x, lamplit.y, vAway);
      ${place.afar ? `// Slopes further out that face the circuit still catch some of the light.
      vec2 facing = (vec4(normalize(vNormal), 0.0) * viewMatrix).xz;
      lit = max(lit, ${place.afar.toFixed(2)} * max(0.0, dot(facing, normalize(area.xy + area.zw * 0.5 - at))) * smoothstep(420.0, 80.0, vAway));` : ''}
      float edge = (near2.a - 0.5) * 0.24 + (near1.b - 0.5) * 0.12;
      float bed = smoothstep(0.42, 0.56, zone.r + edge);
      vec3 pebbles = ${place.land === 'city'
        ? 'vec3(0.052, 0.078, 0.02) * (0.42 + 1.25 * (near1.g * 0.62 + near2.g * 0.38)) * (0.7 + 0.6 * broad)'
        : 'stony * (0.38 + 0.95 * near1.b) * (0.82 + 0.36 * broad)'};
      ${place.groomed ? `// Furrows of the rake, which follow the road.
      float rake = vAway / 0.8 + (broad - 0.5) * 0.3;
      float blur = fwidth(rake);
      float furrow = 1.03 - 0.15 * smoothstep(0.28 - blur, 0.42 + blur, abs(fract(rake) - 0.5)) * smoothstep(0.9, 0.3, blur);
      pebbles *= furrow;` : ''}
      land = mix(land, pebbles, bed);
      slopes = mix(slopes, (texture2D(bump, at / 2.6).ba * 2.0 - 1.0) * 0.9, bed);
      // Further out, the land has the colours of the real place, with the grain of the ground on top.
      if (photoArea.w > 0.5) {
        vec2 seen = (at - photoArea.xy) / photoArea.z;
        vec2 rim2 = smoothstep(vec2(0.0), vec2(0.04), seen) * smoothstep(vec2(1.0), vec2(0.96), seen);
        vec3 real = texture2D(photo, vec2(seen.x, 1.0 - seen.y)).rgb;
        // Satellite pictures are bluish in the shadows and burnt out on sand, so pull both in a little.
        real = min(real * vec3(1.0, 0.98, 0.86), vec3(0.62, 0.56, 0.47));
        real *= seenAs;
        real *= 0.72 + 0.4 * near2.a * smoothstep(600.0, 60.0, length(cameraPosition.xz - at)) + 0.24 * broad;
        ${place.woods ? `// Scrub and gardens on the hills, thinner where streets show through.
        real = mix(real, woods * (0.45 + 1.5 * dot(real, vec3(0.3, 0.5, 0.2))), (0.7 + 0.25 * broad) * smoothstep(12.0, 34.0, vWorld.y) * smoothstep(150.0, 400.0, vAway));` : ''}
        ${place.wild ? `real = mix(real, wild * (0.4 + 1.8 * dot(real, vec3(0.3, 0.5, 0.2))), 0.8 * smoothstep(200.0, 480.0, vAway));
        // Bare rock where the land is steep, streaked by the rain, and a little of it among the scrub high up.
        vec3 lie = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        float sheer = smoothstep(0.17, 0.34, 1.0 - abs(lie.y) + 0.16 * (texture2D(tone, at / 170.0).r - 0.5)) * smoothstep(20.0, 60.0, vWorld.y);
        float streak = texture2D(tone, vec2((at.x + at.y) / 210.0, vWorld.y / 900.0)).r;
        real = mix(real, vec3(0.37, 0.355, 0.33) * (0.35 + 1.05 * streak), max(0.92 * sheer, 0.45 * smoothstep(0.52, 0.64, texture2D(tone, at / 610.0).a * 0.6 + texture2D(tone, at / 170.0).r * 0.4) * smoothstep(180.0, 380.0, vWorld.y)));` : ''}
        land = mix(land, real, smoothstep(${place.avenue ? '90.0, 260.0' : place.land === 'city' ? '22.0, 80.0' : '45.0, 170.0'}, vAway) * rim2.x * rim2.y * 0.92);
        slopes *= 1.0 - 0.7 * smoothstep(60.0, 200.0, vAway);
      }
      float tar = smoothstep(0.46, 0.54, zone.g) * (1.0 - bed);
      vec3 apron = vec3(0.085, 0.088, 0.092) * (0.62 + 0.6 * texture2D(tone, at / 1.9).r) * (0.8 + 0.4 * broad);
      // Some circuits paint their run-off in bands that follow the road.
      if (painted > 0.5) {
        float lines = vAway / 5.0 + 0.1;
        float edge2 = max(fwidth(lines), 0.001);
        float f = fract(lines);
        float on = smoothstep(0.0, edge2, f - 0.06) * smoothstep(0.0, edge2, 0.94 - f) * smoothstep(23.0, 21.0, vAway);
        float chips = 0.55 + 0.45 * smoothstep(0.75, 0.45, near2.a * 0.6 + near1.r * 0.4);
        apron = mix(apron, (mod(floor(lines), 2.0) < 0.5 ? paintA : paintB) * (0.5 + 0.45 * near1.r), on * chips * 0.85);
      }
      land = mix(land, apron, tar);
      slopes = mix(slopes, (texture2D(bump, at / 1.9).rg * 2.0 - 1.0) * 0.45, tar);
      gloss = mix(gloss, mix(0.9, 0.34, wet), tar);
      still = max(still, pools(1.0) * tar);
      ${over ? `// Paint and paving, with the grain of what lies under them. The edges are drawn sharper than the picture is.
        vec2 laid = (at - overArea.xy) / overArea.zw;
        vec4 coat = texture2D(over, vec2(laid.x, 1.0 - laid.y));
        float hold = step(0.0, laid.x) * step(laid.x, 1.0) * step(0.0, laid.y) * step(laid.y, 1.0) * smoothstep(0.3, 0.7, coat.a);
        // What only tints the grass, as stripes of the mower do, does not show on tarmac.
        hold *= 1.0 - tar * smoothstep(1.0, 1.12, coat.g / max(coat.b, 0.001)) * smoothstep(0.99, 0.88, coat.a);
        vec3 hue = pow(coat.rgb / max(coat.a, 0.01), vec3(2.2)) * (0.66 + 0.5 * texture2D(tone, at / 1.9).r) * (0.86 + 0.28 * broad);
        ${place.slabs === undefined ? '' : `// Pavements are laid in slabs, in line with the streets. Only what is grey is paved, and now and then a slab is newer.
        float dull = smoothstep(0.42, 0.24, (max(coat.r, max(coat.g, coat.b)) - min(coat.r, min(coat.g, coat.b))) / max(max(coat.r, coat.g), 0.01)) * (1.0 - smoothstep(150.0, 260.0, vAway));
        vec2 laid2 = mat2(${Math.cos(place.slabs).toFixed(3)}, ${(-Math.sin(place.slabs)).toFixed(3)}, ${Math.sin(place.slabs).toFixed(3)}, ${Math.cos(place.slabs).toFixed(3)}) * at / vec2(1.8, 0.9);
        laid2.x += 0.5 * mod(floor(laid2.y), 2.0);
        vec2 joint = (0.5 - abs(fract(laid2) - 0.5)) * vec2(1.8, 0.9);
        float blurred = fwidth(at.x) + fwidth(at.y);
        float each = fract(sin(dot(floor(laid2), vec2(12.9898, 78.233))) * 43758.5453);
        float crisp = smoothstep(0.7, 0.08, blurred);
        hue *= 1.0 + dull * crisp * (0.34 * (each - 0.5) - 0.42 * smoothstep(0.05 + blurred, 0.015, min(joint.x, joint.y)));
        // Broad bands of paler stone run through it, which show from further off.
        vec2 band = abs(fract(laid2 * vec2(1.8, 0.9) / 7.2) - 0.5);
        hue *= 1.0 + dull * 0.3 * smoothstep(0.445, 0.46, max(band.x, band.y));`}
        ${place.groomed ? `// Only what has the colour of sand is raked.
        float sandy = hue.r / max(hue.b, 0.001);
        hue *= mix(1.0, furrow, smoothstep(1.4, 1.5, sandy) * smoothstep(2.6, 2.2, sandy));` : ''}
        ${place.tarred ? `// What is dark and grey is asphalt, which the masts round it light further out than the sand.
        float most = max(coat.r, max(coat.g, coat.b)) / max(coat.a, 0.01);
        float least = min(coat.r, min(coat.g, coat.b)) / max(coat.a, 0.01);
        float laidTar = smoothstep(0.24, 0.2, most) * smoothstep(0.045, 0.025, most - least) * hold;
        if (laidTar > 0.0) hue = mix(hue, asphalt(pow(coat.rgb / max(coat.a, 0.01), vec3(2.2)), at, vAway), laidTar);
        lit = mix(lit, smoothstep(125.0, 45.0, vAway), laidTar);` : ''}
        land = mix(land, hue, hold * 0.93);
        slopes *= 1.0 - 0.6 * hold;` : ''}
      // Leaf litter under the trees shows through where it is always shaded.
      land *= 1.0 - 0.34 * wet;
      diffuseColor.rgb = land * vColor.rgb * mix(1.0, mix(lamplit.z, 1.0, lit), night);`,
    dim: 'mix(1.0, smoothstep(lamplit.x, lamplit.y, vAway), night * step(lamplit.z, 0.04))',
  }, { open: c(place.ground), strip: c(place.verge), stony: c(place.stones ?? (place.land === 'grass' ? '#a89878' : '#a08a66')), seenAs: c(place.seen ?? '#ffffff'), ...(place.wild && { wild: c(place.wild) }), ...(place.woods && { woods: c(place.woods) }), painted: { value: place.runoff ? 1 : 0 }, paintA: c(place.runoff?.[0] ?? '#000'), paintB: c(place.runoff?.[1] ?? '#000'), ...(over && { over: { value: over.texture }, overArea: { value: over.area } }) }, { vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
}

/** The plan of the land seen from above: gravel in red, tarmac in green and shade in blue. */
export function planTexture(area: Area, scenery: Scenery, theme: Theme, place: Place, solid: Shade[], trees: { x: number; z: number; r: number; h: number }[], roads: number[][] = [], cut: Lake[] = []) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = MAP
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, MAP, MAP)
  ctx.setTransform(MAP / area.w, 0, 0, MAP / area.d, (-area.x0 * MAP) / area.w, (-area.z0 * MAP) / area.d)
  const ring = (pts: THREE.Vector2[], dx = 0, dz = 0) => {
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x + dx, p.y + dz) : ctx.moveTo(p.x + dx, p.y + dz)))
    ctx.closePath()
  }
  // Each channel is painted on its own and added to the rest.
  ctx.globalCompositeOperation = 'lighter'
  const flat = (rings: number[][], color: string) => {
    ctx.fillStyle = color
    ctx.beginPath()
    rings.map(outline).forEach((p) => ring(p))
    ctx.fill()
  }
  // Cities have no gravel, so there red marks the parks instead.
  flat(place.land === 'city' ? scenery.woods : scenery.sand, '#f00')
  if (place.land !== 'city') flat(scenery.paved, '#0f0')
  ctx.globalCompositeOperation = 'source-over'
  ctx.strokeStyle = '#0f0'
  ctx.lineCap = ctx.lineJoin = 'round'
  for (const [wide, ...line] of roads) {
    ctx.lineWidth = wide
    ctx.beginPath()
    for (let i = 0; i < line.length; i += 2) ctx.lineTo(line[i] / 10, -line[i + 1] / 10)
    ctx.stroke()
  }

  // Red and green together stand for water where the land is cut off at a quay.
  ctx.fillStyle = '#ff0'
  ctx.beginPath()
  for (const { pts } of cut) ring(pts)
  ctx.fill()

  const sun = sunAt(theme)
  const [sx, sz] = [-sun.x / sun.y, -sun.z / sun.y]
  ctx.globalCompositeOperation = 'lighten'
  ctx.fillStyle = '#00f'
  for (const { pts, h } of solid) {
    // Sweep the outline along the ground.
    const tall = Math.min(h, 90)
    ctx.beginPath()
    ring(pts)
    ring(pts, sx * tall, sz * tall)
    ctx.fill()
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length]
      ctx.beginPath()
      ctx.moveTo(p.x, p.y)
      ctx.lineTo(q.x, q.y)
      ctx.lineTo(q.x + sx * tall, q.y + sz * tall)
      ctx.lineTo(p.x + sx * tall, p.y + sz * tall)
      ctx.fill()
    })
  }
  ctx.fillStyle = 'rgba(0,0,225,1)'
  const lean = Math.atan2(sz, sx)
  const stretch = Math.hypot(sx, sz)
  trees.forEach((t, i) => {
    // Short paths: one with every tree in it would take the canvas far longer to fill.
    if (i % 40 === 0) ctx.beginPath()
    const [cx, cz] = [t.x + sx * t.h * 0.55, t.z + sz * t.h * 0.55]
    const long = t.r + stretch * t.h * 0.28
    ctx.moveTo(cx + Math.cos(lean) * long, cz + Math.sin(lean) * long)
    ctx.ellipse(cx, cz, long, t.r, lean, 0, Math.PI * 2)
    if (i % 40 === 39 || i === trees.length - 1) ctx.fill()
  })
  const texture = new THREE.CanvasTexture(canvas)
  texture.anisotropy = 8
  return texture
}

/** For each corner of the grid less than a cell from a shore: how far it is, and how high the water stands there. */
function shores(area: Area, water: Lake[]): Map<number, [far: number, flood: number]> {
  const out = new Map<number, [number, number]>()
  const [w, d] = [area.w / CELLS, area.d / CELLS]
  // As far as one corner can be from the next across the shore.
  const reach = Math.hypot(w, d)
  for (const { pts, level } of water) pts.forEach((a, n) => {
    const b = pts[(n + 1) % pts.length]
    const [dx, dz] = [b.x - a.x, b.y - a.y]
    const cells = (p: number, q: number, from: number, size: number) => [Math.max(0, Math.ceil((Math.min(p, q) - reach - from) / size)), Math.min(CELLS, Math.floor((Math.max(p, q) + reach - from) / size))]
    const [[i0, i1], [j0, j1]] = [cells(a.x, b.x, area.x0, w), cells(a.y, b.y, area.z0, d)]
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const [x, z] = [area.x0 + i * w - a.x, area.z0 + j * d - a.y]
      const f = THREE.MathUtils.clamp((x * dx + z * dz) / (dx * dx + dz * dz || 1), 0, 1)
      const [far, k] = [Math.hypot(x - dx * f, z - dz * f), j * (CELLS + 1) + i]
      if (far < reach && far < (out.get(k)?.[0] ?? Infinity)) out.set(k, [far, level])
    }
  })
  return out
}

/** The land near the track, with `away` holding the distance to the road at each corner. */
export function terrain(course: Course, area: Area, water: Lake[], level: (x: number, z: number, y: number) => number, slope = false) {
  const g = new THREE.PlaneGeometry(area.w, area.d, CELLS, CELLS)
  g.rotateX(-Math.PI / 2)
  g.translate(area.x0 + area.w / 2, 0, area.z0 + area.d / 2)
  const p = g.getAttribute('position')
  const away = new Float32Array(p.count)
  const edge = slope ? shores(area, water) : null
  const lakes = water.map((w) => ({ w, box: new THREE.Box2().setFromPoints(w.pts) }))
  const at = new THREE.Vector2()
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)]
    const s = course.survey(x, z)
    let y = s.y
    if (s.away < 60) {
      // Sink the land under the road and its verge, which are drawn as their own surface,
      // and follow the lower road where one passes over another.
      y = level(x, z, y) - 2.4 * (1 - THREE.MathUtils.smoothstep(s.away, 13, 25))
    }
    const lake = s.away > 18 && lakes.find(({ w, box }) => box.containsPoint(at.set(x, z)) && inside(w.pts, x, z))?.w
    if (lake) y = Math.min(y, lake.level - 1.5)
    // Heights that go by the distance to the shore make the grid cross the water right on its outline.
    const shore = s.away > 18 && edge?.get(i)
    if (shore) y = lake ? shore[1] - 0.05 - 0.12 * shore[0] : Math.min(y, shore[1] + 0.12 * shore[0])
    p.setY(i, y)
    away[i] = s.away
  }
  g.computeVertexNormals()
  g.setAttribute('away', new THREE.BufferAttribute(away, 1))
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3))
  return g
}

const ROUND = 120
const REACH = [0, 90, 260, 520, 900, 1400, 2100, 3000, 4200, 6000]

/** Land from the edge of the map to the horizon, with its hills. Returns the sea level too, where the map runs out into water. */
export function horizon(course: Course, area: Area, water: Lake[], place: Place) {
  const next = random(77)
  const rough = Array.from({ length: 5 }, () => next() * 10)
  const [cx, cz] = [area.x0 + area.w / 2, area.z0 + area.d / 2]
  const sea = water.length ? water.reduce((a, b) => (Math.abs(THREE.ShapeUtils.area(a.pts)) > Math.abs(THREE.ShapeUtils.area(b.pts)) ? a : b)).level : null
  const position: number[] = []
  const color: number[] = []
  const away: number[] = []
  const index: number[] = []
  const near = new THREE.Color('#ffffff')
  const far = new THREE.Color(place.far)
  const base = new THREE.Color(place.ground)
  // The shader multiplies by the ground colour, so divide it out of the hills.
  const tint = new THREE.Color(far.r / base.r, far.g / base.g, far.b / base.b)
  const wet: boolean[] = []
  for (let i = 0; i < ROUND; i++) {
    const a = (i / ROUND) * Math.PI * 2
    const [dx, dz] = [Math.sin(a), -Math.cos(a)]
    const rim = Math.min((area.w / 2 - 12) / Math.max(Math.abs(dx), 1e-6), (area.d / 2 - 12) / Math.max(Math.abs(dz), 1e-6))
    // Outlines in the file stop about 500 m from the track, so look a little way in.
    const open = [60, 130, 200, 280].filter((k) => water.some((w) => inside(w.pts, cx + dx * (rim - k), cz + dz * (rim - k)))).length >= 2
    wet.push(open)
  }
  for (let i = 0; i < ROUND; i++) {
    const a = (i / ROUND) * Math.PI * 2
    const [dx, dz] = [Math.sin(a), -Math.cos(a)]
    const rim = Math.min((area.w / 2 - 12) / Math.max(Math.abs(dx), 1e-6), (area.d / 2 - 12) / Math.max(Math.abs(dz), 1e-6))
    const open = wet[i]
    const land = course.survey(cx + dx * rim, cz + dz * rim).y
    const ridge = (k: number) =>
      0.62 + 0.2 * Math.sin(a * 5 + rough[0] + k) + 0.14 * Math.sin(a * 11 + rough[1] - k * 2) + 0.08 * Math.sin(a * 23 + rough[2] + k * 3) + 0.05 * Math.sin(a * 47 + rough[3])
    const high = hillAt(place, (a * 180) / Math.PI)
    REACH.forEach((r, k) => {
      const rise = THREE.MathUtils.smoothstep(r, high > 200 ? 400 : 60, high > 200 ? 4200 : 2600)
      let y = land - (k ? 0 : 1.2) + high * rise * ridge(k * 0.7)
      if (open && sea !== null) y = sea - 6
      else if (sea !== null && wet.some(Boolean)) y = Math.max(y, sea + 1.5)
      position.push(cx + dx * (rim + r), y, cz + dz * (rim + r))
      const c = near.clone().lerp(tint, THREE.MathUtils.smoothstep(r, 60, 700) * Math.min(1, 0.35 + high / 60))
      const mottle = 0.88 + 0.24 * next()
      color.push(c.r * mottle, c.g * mottle, c.b * mottle)
      away.push(500)
      if (k) {
        const [p, q] = [i * REACH.length + k, ((i + 1) % ROUND) * REACH.length + k]
        index.push(p - 1, q, p, p - 1, q - 1, q)
      }
    })
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  g.setAttribute('away', new THREE.Float32BufferAttribute(away, 1))
  g.setIndex(index)
  g.computeVertexNormals()
  /** A spot on that land, `out` metres beyond the map's edge. Null where it is sea. */
  const spot = (turn: number, out: number) => {
    const i = Math.floor(turn * ROUND) % ROUND
    if (wet[i] || wet[(i + 1) % ROUND]) return null
    const k = Math.max(0, REACH.findIndex((r) => r > out) - 1)
    const [f, h] = [turn * ROUND - Math.floor(turn * ROUND), (out - REACH[k]) / (REACH[k + 1] - REACH[k])]
    const value = (c: number) => {
      const v = (a: number, b: number) => position[((a % ROUND) * REACH.length + b) * 3 + c]
      const [p, q] = [v(i, k) + (v(i, k + 1) - v(i, k)) * h, v(i + 1, k) + (v(i + 1, k + 1) - v(i + 1, k)) * h]
      return p + (q - p) * f
    }
    return { x: value(0), y: value(1), z: value(2) }
  }
  return { geometry: g, sea: wet.some(Boolean) ? sea : null, spot }
}

/** Lakes, rivers and the sea. Ripples bend the reflected sky. */
export function waterMesh(water: Lake[], sea: number | null, area: Area, look: GroundLook, theme: Theme, clock: { value: number }, own?: string) {
  const b = new Builder()
  const color = new THREE.Color(own ?? { day: '#1d4a56', dusk: '#24404f', night: '#0d1a20' }[theme.sky])
  for (const { pts, level } of water) {
    const v = (i: number): [number, number, number] => [pts[i].x, level, pts[i].y]
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts, [])) b.triangle(v(k), v(j), v(i), color)
  }
  if (sea !== null) {
    const [cx, cz] = [area.x0 + area.w / 2, area.z0 + area.d / 2]
    const [w, d] = [area.w / 2 - 14, area.d / 2 - 14]
    const far = 7000
    const y = sea - 0.02
    const at = (x: number, z: number): [number, number, number] => [cx + x, y, cz + z]
    b.quad(at(-far, -far), at(-far, -d), at(far, -d), at(far, -far), color)
    b.quad(at(-far, d), at(-far, far), at(far, far), at(far, d), color)
    b.quad(at(-far, -d), at(-far, d), at(-w, d), at(-w, -d), color)
    b.quad(at(w, -d), at(w, d), at(far, d), at(far, -d), color)
  }
  if (b.empty) return null
  const material = groundMaterial(look, 'water', {
    head: `uniform float clock;${theme.spill && theme.walls ? `
      // The lamps of a city across the water: each draws a long streak towards whoever looks, which the waves break up.
      vec3 streaks() {
        vec2 way = vWorld.xz - cameraPosition.xz;
        float far = length(way);
        float turn = atan(way.y, way.x) * 70.0 + slopes.x * 2.2;
        vec3 sum = vec3(0.0);
        for (int i = 0; i < 2; i++) {
          float at2 = turn * (i == 0 ? 1.0 : 0.43) + float(i) * 9.3;
          float lot = floor(at2);
          float one = fract(sin(lot * 91.345 + float(i)) * 47453.5453), two = fract(one * 57.31);
          vec3 tint = two < 0.36 ? vec3(1.0, 0.62, 0.26) : two < 0.52 ? vec3(0.9, 0.93, 1.0) : two < 0.7 ? vec3(0.5, 0.28, 1.0) : two < 0.86 ? vec3(0.22, 0.5, 1.0) : two < 0.94 ? vec3(1.0, 0.2, 0.22) : vec3(0.2, 0.9, 0.7);
          float f = fract(at2) - 0.5;
          sum += tint * exp(-f * f * 26.0) * smoothstep(0.35, 1.0, one);
        }
        float broken = smoothstep(0.38, 0.62, texture2D(tone, vWorld.xz / 9.0 + clock * vec2(0.02, 0.013)).a);
        // Seen from above it mirrors the black sky.
        return sum * mix(0.55, 0.3 + 0.9 * broken, smoothstep(900.0, 120.0, far)) * smoothstep(0.55, 0.06, (cameraPosition.y - vWorld.y) / max(far, 1.0)) * smoothstep(4.0, 60.0, far) * smoothstep(1900.0, 700.0, far);
      }` : ''}`,
    paint: `
      vec2 at = vWorld.xz;
      vec2 r1 = texture2D(tone, at / 21.0 + clock * vec2(0.011, 0.006)).aa;
      float e = 0.012;
      vec2 u1 = at / 21.0 + clock * vec2(0.011, 0.006), u2 = at / 67.0 - clock * vec2(0.003, 0.005);
      slopes = vec2(texture2D(tone, u1 + vec2(e, 0.0)).a - r1.x, texture2D(tone, u1 + vec2(0.0, e)).a - r1.x) * 0.5
        + vec2(texture2D(tone, u2 + vec2(e, 0.0)).a, texture2D(tone, u2 + vec2(0.0, e)).a) * 0.35 - texture2D(tone, u2).a * 0.35;
      diffuseColor.rgb = vColor.rgb * (0.8 + 0.4 * texture2D(tone, at / 300.0).a)${theme.evening ? ' * (1.0 - 0.8 * night)' : ''};
      gloss = 0.12;
      zone.b *= 0.5;`,
    dim: theme.spill ? 'mix(1.0, 0.012, night)' : undefined,
    gleam: theme.spill && theme.walls ? 'streaks() * 0.16 * night' : undefined,
  }, { clock }, { vertexColors: true, side: THREE.DoubleSide, envMapIntensity: 1.25 })
  return new THREE.Mesh(b.build(), material)
}

export const nightFade = (theme: Theme, away: number) =>
  theme.sky === 'night' ? THREE.MathUtils.lerp(LIT.night * (theme.spill ?? 1), 1, 1 - THREE.MathUtils.smoothstep(away, 25, 130 * (theme.spill ? 0.6 : 1))) : 1

/** All the land as one geometry: it has one material and some of every part is always in view. */
export function oneLand(parts: readonly THREE.BufferGeometry[]) {
  const count = parts.reduce((sum, g) => sum + g.getAttribute('position').count, 0)
  const out = new THREE.BufferGeometry()
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['away', 1], ['brink', 1]] as const) {
    const all = new Float32Array(count * size)
    let at = 0
    for (const g of parts) {
      // What a part does not have stays 0, as it would be if it were drawn alone.
      const own = g.getAttribute(name)
      if (own) all.set(own.array, at)
      at += g.getAttribute('position').count * size
    }
    out.setAttribute(name, new THREE.BufferAttribute(all, size))
  }
  const index = new Uint32Array(parts.reduce((sum, g) => sum + g.getIndex()!.count, 0))
  let [at, first] = [0, 0]
  for (const g of parts) {
    for (const k of g.getIndex()!.array) index[at++] = k + first
    first += g.getAttribute('position').count
  }
  out.setIndex(new THREE.BufferAttribute(index, 1))
  return out
}
