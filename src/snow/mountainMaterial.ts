import * as THREE from 'three'
import { POINTS, SEGMENTS, SIZE } from '../mountain/mountainMap'
import { SUN } from './gpu'

const vertexShader = `
uniform sampler2D uMountain;
uniform sampler2D uSlope;
uniform sampler2D uSnow;
varying vec2 vUv;
varying vec3 vPlace;    // In mountain units, so patterns stay put wherever the table is
varying vec3 vToViewer;
varying vec2 vSlope;
varying vec2 vEdgeSea;

void main() {
  vUv = uv;
  vec2 at = (uv * ${SEGMENTS.toFixed(1)} + 0.5) / ${POINTS.toFixed(1)};
  vec4 mountain = texture2D(uMountain, at);
  vPlace = vec3((uv.x - 0.5) * ${SIZE.toFixed(1)}, mountain.r + dot(texture2D(uSnow, uv).rg, vec2(1.0)), (0.5 - uv.y) * ${SIZE.toFixed(1)});
  vSlope = texture2D(uSlope, at).rg;
  vEdgeSea = mountain.ba;
  vToViewer = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - vPlace;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vPlace, 1.0);
}
`

const fragmentShader = `
uniform sampler2D uSnow;
uniform sampler2D uShadow;
uniform vec3 uSun;
uniform float uTime;
uniform float uCold;
uniform vec4 uCursor[2]; // x, z, radius, strength
varying vec2 vUv;
varying vec3 vPlace;
varying vec3 vToViewer;
varying vec2 vSlope;
varying vec2 vEdgeSea;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
/** A cut line at every whole number, a set width wide, fading out before it can shimmer. */
float cut(float value, float width) {
  float d = abs(fract(value + 0.5) - 0.5);
  float blur = fwidth(value);
  return (1.0 - smoothstep(width, width + blur * 1.5, d)) * (1.0 - smoothstep(0.25, 0.7, blur));
}

void main() {
  vec2 ground = vPlace.xz;
  if (vEdgeSea.x < noise(ground * 1.4) * 1.2) discard;
  vec3 V = normalize(vToViewer);

  vec2 step = vec2(1.0 / 512.0, 0.0);
  float raised = dot(texture2D(uSnow, vUv).rg, vec2(1.0));
  float west = dot(texture2D(uSnow, vUv - step.xy).rg, vec2(1.0));
  float east = dot(texture2D(uSnow, vUv + step.xy).rg, vec2(1.0));
  float back = dot(texture2D(uSnow, vUv + step.yx).rg, vec2(1.0));
  float front = dot(texture2D(uSnow, vUv - step.yx).rg, vec2(1.0));
  vec2 slope = vSlope + vec2(west - east, back - front) * ${(512 / (2 * SIZE)).toFixed(5)};
  vec3 shapeNormal = normalize(vec3(slope.x, 1.0, slope.y));

  float fresh = smoothstep(0.1, 0.8, raised);
  float sea = vEdgeSea.y * (1.0 - fresh);
  float rock = smoothstep(1.05, 1.7, length(vSlope)) * (1.0 - fresh) * (1.0 - sea);

  // Clumped powder, only as fine as the eye can hold steady.
  float grainFade = (1.0 - smoothstep(0.12, 0.4, max(fwidth(ground.x), fwidth(ground.y)))) * (1.0 - rock) * (1.0 - sea);
  if (grainFade > 0.0) {
    vec2 g = ground * 1.7;
    float n = noise(g) + 0.5 * noise(g * 2.7);
    slope += vec2(n - noise(g + vec2(0.4, 0.0)) - 0.5 * noise(g * 2.7 + vec2(1.08, 0.0)),
      n - noise(g + vec2(0.0, 0.4)) - 0.5 * noise(g * 2.7 + vec2(0.0, 1.08))) * (0.35 + 0.35 * fresh) * grainFade;
  }

  // Picture stone: pale slate with long chiselled lines that follow the mountain.
  float bend = noise(ground * 0.09) * 2.4;
  vec3 stone = mix(vec3(0.17, 0.27, 0.34), vec3(0.38, 0.51, 0.58), noise(vec2(vPlace.y * 0.45 + bend, 3.0)));
  stone = mix(stone, vec3(0.07, 0.13, 0.18), cut(vPlace.y * 0.42 + bend, 0.09) * 0.8);
  vec3 snow = mix(vec3(0.83, 0.90, 0.95), vec3(0.97, 0.985, 1.0), max(fresh, noise(ground * 0.2)));
  vec3 color = mix(snow, stone, rock);

  // The sea, with cut wave lines like those under the ships on old stones.
  float wave = ground.y * 0.36 + 0.3 * sin(ground.x * 0.55 + uTime * 0.5) + 0.12 * sin(ground.x * 1.3 - uTime * 0.35);
  vec3 water = mix(vec3(0.015, 0.09, 0.14), vec3(0.03, 0.17, 0.23), noise(ground * 0.12 + uTime * 0.05));
  water = mix(water, vec3(0.32, 0.58, 0.66), cut(wave, 0.075) * 0.75);
  color = mix(color, water, smoothstep(0.45, 0.6, sea));
  // Ice along the shore.
  color = mix(color, vec3(0.62, 0.86, 0.93), smoothstep(0.12, 0.4, sea) * (1.0 - smoothstep(0.45, 0.62, sea)) * 0.8);

  vec3 N = normalize(vec3(slope.x, 1.0, slope.y));
  float shadow = texture2D(uShadow, vUv).r;
  float sun = max(0.0, dot(N, uSun)) * shadow;
  vec3 skyLight = mix(vec3(0.24, 0.36, 0.50), vec3(0.13, 0.25, 0.42), uCold) * (0.55 + 0.45 * N.y);
  vec3 lit = color * (vec3(1.0, 0.95, 0.88) * sun * mix(0.66, 0.5, uCold) + skyLight);
  // Light leaking through thin crests and round the edge of the shape.
  float rim = pow(1.0 - max(0.0, dot(shapeNormal, V)), 3.0);
  lit += vec3(0.30, 0.52, 0.66) * rim * 0.22 * (1.0 - rock);

  // Sparkle: scattered crystals that catch the sun from just this angle.
  vec2 crystal = ground * 1.9;
  vec2 cell = floor(crystal);
  vec2 random = vec2(hash(cell), hash(cell + 41.0));
  vec3 facet = normalize(vec3(random.x - 0.5, 0.75, random.y - 0.5));
  float glint = smoothstep(0.985, 0.999, dot(facet, normalize(uSun + V)))
    * smoothstep(0.35, 0.08, length(fract(crystal) - 0.5));
  lit += glint * shadow * (1.0 - rock) * (1.0 - sea) * 0.9;

  for (int i = 0; i < 2; i++) {
    float d = length(ground - uCursor[i].xy) - uCursor[i].z;
    lit = mix(lit, vec3(0.25, 0.75, 0.95), (1.0 - smoothstep(0.15, 0.55, abs(d))) * uCursor[i].w);
  }
  gl_FragColor = vec4(lit, 1.0);
  #include <colorspace_fragment>
}
`

export function createMountainMaterial(mountain: THREE.Texture, slope: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uMountain: { value: mountain },
      uSlope: { value: slope },
      uSnow: { value: null },
      uShadow: { value: null },
      uSun: { value: SUN },
      uTime: { value: 0 },
      uCold: { value: 0 },
      uCursor: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    },
  })
}

