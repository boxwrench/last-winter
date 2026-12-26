import * as THREE from 'three'
import { crackFilledChunk, MOUNTAIN_MAP, MOUNTAIN_SLOPE, POINTS, SEGMENTS } from '../mountain/mountainMap'

export const quadVertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 1.0);
}
`

/** Reads the mountain between grid points by hand: float textures may not filter. */
export const mountainSampleChunk = `
uniform sampler2D uMountain;
${crackFilledChunk}
/** Height, the depth of the crack, and units inside the edge. */
vec3 mountainHeight(vec2 uv) {
  vec2 grid = uv * ${SEGMENTS.toFixed(1)};
  vec2 cell = min(floor(grid), ${(SEGMENTS - 1).toFixed(1)});
  vec2 f = grid - cell;
  vec2 texel = vec2(1.0 / ${POINTS.toFixed(1)});
  vec2 at = (cell + 0.5) * texel;
  return mix(
    mix(texture2D(uMountain, at).rgb, texture2D(uMountain, at + vec2(texel.x, 0.0)).rgb, f.x),
    mix(texture2D(uMountain, at + vec2(0.0, texel.y)).rgb, texture2D(uMountain, at + texel).rgb, f.x),
    f.y);
}
`

function dataTexture(data: Float32Array<ArrayBuffer>, format: THREE.PixelFormat): THREE.DataTexture {
  const texture = new THREE.DataTexture(data, POINTS, POINTS, format, THREE.FloatType)
  texture.minFilter = texture.magFilter = THREE.NearestFilter
  texture.needsUpdate = true
  return texture
}

export const createMountainTexture = () => dataTexture(MOUNTAIN_MAP, THREE.RGBAFormat)
export const createSlopeTexture = () => dataTexture(MOUNTAIN_SLOPE, THREE.RGFormat)

/** The sun, in the mountain's own space: over the player's left shoulder. */
export const SUN = new THREE.Vector3(-0.62, 0.6, 0.5).normalize()
