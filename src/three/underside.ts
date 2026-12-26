import { ShaderChunk } from 'three'

const USUAL = 'irradiance += getIBLIrradiance( geometryNormal );'

/**
 * Light for the underside of roofs, awnings and bridges. All that shines up there in the reflections is the
 * ground, in the one colour the land has, which turned white cloth green over grass and tan over sand. Under a real
 * roof most of the light comes in from the sides, so what looks down gets the light of open shade instead, nearly
 * white. Paint keeps its own colour that way and needs no brighter one below. `share` is how much of that light gets
 * there: a wide roof high up catches more of it than a balcony close to its wall.
 */
export const undersides = (fragment: string, share = 1.1) => fragment.replace('#include <lights_fragment_maps>', ShaderChunk.lights_fragment_maps.replace(USUAL, `
  vec3 facing = inverseTransformDirection( geometryNormal, viewMatrix );
  float under = clamp( -facing.y * 1.6, 0.0, 1.0 );
  // The same way round, but up into the sky.
  facing.y = abs( facing.y );
  vec3 shade = getIBLIrradiance( ( viewMatrix * vec4( facing, 0.0 ) ).xyz );
  float plain = dot( shade, vec3( 0.2126, 0.7152, 0.0722 ) );
  irradiance += mix( shade, vec3( 0.98, 1.0, 1.03 ) * plain * ${share.toFixed(2)}, under );`))
