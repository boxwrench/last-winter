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
uniform sampler2D uFrieze;
uniform vec3 uSun;
uniform float uTime;
uniform float uCold;
uniform vec4 uCursor[2]; // x, z, radius, strength
uniform float uCursorHeight[2];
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

  vec2 texel = vec2(1.0 / 512.0, 0.0);
  vec4 held = texture2D(uSnow, vUv);
  float raised = held.r + held.g;
  float ice = held.b;
  float west = dot(texture2D(uSnow, vUv - texel.xy).rg, vec2(1.0));
  float east = dot(texture2D(uSnow, vUv + texel.xy).rg, vec2(1.0));
  float back = dot(texture2D(uSnow, vUv + texel.yx).rg, vec2(1.0));
  float front = dot(texture2D(uSnow, vUv - texel.yx).rg, vec2(1.0));
  vec2 slope = vSlope + vec2(west - east, back - front) * ${(512 / (2 * SIZE)).toFixed(5)};
  vec3 shapeNormal = normalize(vec3(slope.x, 1.0, slope.y));

  float fresh = smoothstep(0.1, 0.8, raised);
  float sea = vEdgeSea.y * (1.0 - fresh);
  float cliff = smoothstep(1.05, 1.7, length(vSlope)) * (1.0 - fresh) * (1.0 - sea);
  // Wind lays the shelves bare in ragged patches.
  float bare = smoothstep(0.35, 0.65, held.a + (noise(ground * 0.7) - 0.5) * 0.5) * (1.0 - fresh) * (1.0 - smoothstep(0.02, 0.15, sea));
  float rock = max(cliff, bare);

  // Clumped powder, only as fine as the eye can hold steady.
  float grainFade = (1.0 - smoothstep(0.12, 0.4, max(fwidth(ground.x), fwidth(ground.y)))) * (1.0 - rock) * (1.0 - sea);
  if (grainFade > 0.0) {
    vec2 g = ground * 1.7;
    float n = noise(g) + 0.5 * noise(g * 2.7);
    slope += vec2(n - noise(g + vec2(0.4, 0.0)) - 0.5 * noise(g * 2.7 + vec2(1.08, 0.0)),
      n - noise(g + vec2(0.0, 0.4)) - 0.5 * noise(g * 2.7 + vec2(0.0, 1.08))) * (0.35 + 0.35 * fresh) * grainFade;
  }

  // Picture stone: pale slate with long chiselled lines that follow the mountain.
  vec3 stone = vec3(0.3);
  vec3 chisel = vec3(0.0); // How the carving tips the surface, in room directions
  if (rock > 0.0) {
    // Each cliff is one band of a long carved frieze that runs round the mountain.
    float level = (vPlace.y - raised - 1.3) / 8.0;
    float band = floor(level);
    float v = (fract(level) - 0.36) / 0.62;
    float radius = 53.0 * (1.0 - pow(clamp(vPlace.y / 46.0, 0.0, 1.0), 0.69));
    float turns = max(1.0, floor(6.2832 * radius / 40.0));
    float along = atan(ground.x, ground.y) / 6.2832 * turns + band * 0.37;
    float arc = along * 40.0;
    vec2 at = vec2(along, clamp(v, 0.0, 1.0));
    float cutIn = texture2D(uFrieze, at).r;
    float cutSide = texture2D(uFrieze, at + vec2(1.0 / 1024.0, 0.0)).r;
    float cutUp = texture2D(uFrieze, at + vec2(0.0, 1.0 / 128.0)).r;

    // Weathered slate: bedding layers, upright chisel strokes, a few long cracks.
    float bend = noise(ground * 0.09) * 2.0;
    float beds = noise(vec2(vPlace.y * 0.9 + bend, band)) * 0.6 + noise(vec2(vPlace.y * 3.1 + bend * 2.0, arc * 0.06)) * 0.4;
    float strokes = noise(vec2(arc * 2.6, vPlace.y * 0.5)) * (1.0 - smoothstep(0.15, 0.5, fwidth(arc)));
    float crackAt = abs(noise(vec2(arc * 0.32, vPlace.y * 0.5 + band * 7.0)) - 0.5);
    float crack = (1.0 - smoothstep(0.0, 0.03 + fwidth(crackAt), crackAt)) * step(0.45, noise(vec2(arc * 0.11, band + 3.0)));
    stone = mix(vec3(0.12, 0.20, 0.27), vec3(0.34, 0.46, 0.54), beds * 0.75 + strokes * 0.25);
    stone *= 1.0 - crack * 0.6;
    // Frost has settled in the cuts, so the pictures read pale against the slate.
    // Only the cliffs are carved; a bared shelf is plain stone.
    float carved = smoothstep(0.0, 0.4, cliff);
    stone = mix(stone, vec3(0.74, 0.88, 0.94), cutIn * 0.82 * carved);
    // Ice hangs from the ledge above.
    float drip = noise(vec2(arc * 1.1, band * 5.0));
    float hang = smoothstep(1.02 - drip * drip * 0.75, 1.06 - drip * drip * 0.6, v) * carved;
    stone = mix(stone, vec3(0.66, 0.87, 0.95), hang * 0.85);

    vec3 across = normalize(vec3(ground.y, 0.0, -ground.x) + vec3(1e-4, 0.0, 0.0));
    chisel = (across * (cutSide - cutIn) + vec3(0.0, 1.0, 0.0) * (cutUp - cutIn)) * (1.0 - hang) * 1.1 * carved
      + across * (strokes - 0.5) * 0.25;
  }
  vec3 snow = mix(vec3(0.83, 0.90, 0.95), vec3(0.97, 0.985, 1.0), max(fresh, noise(ground * 0.2)));
  vec3 color = mix(snow, stone, rock);

  // The sea, with cut wave lines like those under the ships on old stones.
  float wave = ground.y * 0.36 + 0.3 * sin(ground.x * 0.55 + uTime * 0.5) + 0.12 * sin(ground.x * 1.3 - uTime * 0.35);
  vec3 water = mix(vec3(0.015, 0.09, 0.14), vec3(0.03, 0.17, 0.23), noise(ground * 0.12 + uTime * 0.05));
  water = mix(water, vec3(0.32, 0.58, 0.66), cut(wave, 0.075) * 0.75);
  color = mix(color, water, smoothstep(0.45, 0.6, sea));
  // Ice along the shore.
  color = mix(color, vec3(0.62, 0.86, 0.93), smoothstep(0.12, 0.4, sea) * (1.0 - smoothstep(0.45, 0.62, sea)) * 0.8);

  // Thrown frost glazes whatever it strikes: snow, stone and sea alike.
  float glaze = smoothstep(0.25, 0.6, ice + (noise(ground * 0.9) - 0.5) * 0.35);
  float glass = 0.0;
  if (glaze > 0.0) {
    // Long curling lines in the ice, in the carvers' manner, and a few white cracks.
    float flow_ = noise(ground * 0.16 + 5.0) * 0.7 + noise(ground * 0.33) * 0.3;
    float curls = cut(flow_ * 9.0, 0.06);
    float crackAt2 = abs(noise(ground * 0.45 + 20.0) - 0.5);
    float cracks = 1.0 - smoothstep(0.0, 0.02 + fwidth(crackAt2), crackAt2);
    vec3 sheet = mix(vec3(0.20, 0.50, 0.64), vec3(0.50, 0.78, 0.88), noise(ground * 0.3 + 3.0));
    sheet = mix(sheet, vec3(0.86, 0.97, 1.0), max(curls * 0.75, cracks * 0.6));
    color = mix(color, sheet, glaze * 0.88);
    glass = glaze;
  }

  vec3 N = normalize(normalize(vec3(slope.x, 1.0, slope.y)) + chisel * rock);
  float shadow = texture2D(uShadow, vUv).r;
  float sun = max(0.0, dot(N, uSun)) * shadow;
  vec3 skyLight = mix(vec3(0.24, 0.36, 0.50), vec3(0.13, 0.25, 0.42), uCold) * (0.55 + 0.45 * N.y);
  vec3 lit = color * (vec3(1.0, 0.95, 0.88) * sun * mix(0.66, 0.5, uCold) + skyLight);
  // Light leaking through thin crests and round the edge of the shape.
  float rim = pow(1.0 - max(0.0, dot(shapeNormal, V)), 3.0);
  lit += vec3(0.30, 0.52, 0.66) * rim * 0.22 * (1.0 - rock);

  lit += vec3(0.8, 0.95, 1.0) * pow(max(0.0, dot(shapeNormal, normalize(uSun + V))), 60.0) * glass * shadow * 0.8;

  // Sparkle: scattered crystals that catch the sun from just this angle.
  vec2 crystal = ground * 1.9;
  vec2 cell = floor(crystal);
  vec2 random = vec2(hash(cell), hash(cell + 41.0));
  vec3 facet = normalize(vec3(random.x - 0.5, 0.75, random.y - 0.5));
  float glint = smoothstep(0.985, 0.999, dot(facet, normalize(uSun + V)))
    * smoothstep(0.35, 0.08, length(fract(crystal) - 0.5));
  lit += glint * shadow * (1.0 - rock) * (1.0 - sea) * 0.9;

  for (int i = 0; i < 2; i++) {
    // A bright ring edged in dark blue, so it shows on snow and on rock alike.
    float strength = uCursor[i].w;
    if (strength <= 0.0) continue;
    // Measured through the air, not on the map, so it stays round on a cliff.
    float d = distance(vPlace, vec3(uCursor[i].x, uCursorHeight[i], uCursor[i].y)) - uCursor[i].z;
    float seen = min(1.0, strength);
    lit = mix(lit, vec3(0.01, 0.10, 0.26), (1.0 - smoothstep(0.75, 1.15, abs(d))) * seen * 0.9);
    lit = mix(lit, vec3(0.35, 0.95, 1.0), (1.0 - smoothstep(0.3, 0.6, abs(d))) * seen);
    // The middle marks the exact spot, and fills with light while the snow is held.
    float centre = d + uCursor[i].z;
    lit = mix(lit, vec3(0.01, 0.10, 0.26), (1.0 - smoothstep(0.7, 1.0, centre)) * seen);
    lit = mix(lit, vec3(0.35, 0.95, 1.0), (1.0 - smoothstep(-0.4, 0.0, d)) * step(1.5, strength) * 0.45);
  }
  gl_FragColor = vec4(lit, 1.0);
  #include <colorspace_fragment>
}
`

export function createMountainMaterial(mountain: THREE.Texture, slope: THREE.Texture, frieze: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uMountain: { value: mountain },
      uSlope: { value: slope },
      uSnow: { value: null },
      uShadow: { value: null },
      uFrieze: { value: frieze },
      uSun: { value: SUN },
      uTime: { value: 0 },
      uCold: { value: 0 },
      uCursorHeight: { value: [0, 0] },
      uCursor: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    },
  })
}

