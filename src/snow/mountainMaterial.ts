import * as THREE from 'three'
import { crackFilledChunk, POINTS, SEGMENTS, SIZE } from '../mountain/mountainMap'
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
varying vec3 vCrack; // depth, and its slope
uniform float uTime;
${crackFilledChunk}
void main() {
  vUv = uv;
  vec2 at = (uv * ${SEGMENTS.toFixed(1)} + 0.5) / ${POINTS.toFixed(1)};
  vec4 mountain = texture2D(uMountain, at);
  vec4 snow = texture2D(uSnow, uv);
  float raised = (snow.r + snow.g) * edgeHolds(mountain.b);
  vec2 next = vec2(1.0 / ${POINTS.toFixed(1)}, 0.0);
  vCrack = vec3(mountain.g,
    texture2D(uMountain, at - next.xy).g - texture2D(uMountain, at + next.xy).g,
    texture2D(uMountain, at + next.yx).g - texture2D(uMountain, at - next.yx).g) * vec3(1.0, vec2(${(SEGMENTS / (2 * SIZE)).toFixed(5)}));
  // The open sea breathes.
  float open_ = smoothstep(0.6, 0.95, mountain.a) * (1.0 - snow.b) * (1.0 - smoothstep(0.1, 0.8, raised));
  float swell = (sin(uv.x * 21.0 + uTime * 0.8) + sin(uv.y * 34.0 - uTime * 0.65 + uv.x * 9.0)) * 0.16 * open_;
  vPlace = vec3((uv.x - 0.5) * ${SIZE.toFixed(1)}, mountain.r + raised + mountain.g * crackFilled(raised) + swell, (0.5 - uv.y) * ${SIZE.toFixed(1)});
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
uniform float uSpring; // 0 winter to 1 thawed
uniform vec3 uSwimmer; // where the bird swims, and whether it does
uniform vec4 uCursor[2]; // x, z, radius, strength
uniform float uCursorHeight[2];
varying vec2 vUv;
varying vec3 vPlace;
varying vec3 vToViewer;
varying vec2 vSlope;
varying vec2 vEdgeSea;
varying vec3 vCrack;
${crackFilledChunk}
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
/** Height of the water's surface: long swells, chop, and rings round a swimmer. */
float ripple(vec2 p) {
  float h = noise(p * 0.32 + vec2(uTime * 0.22, uTime * 0.15)) * 1.1
    + noise(p * 0.85 - vec2(uTime * 0.38, -uTime * 0.27)) * 0.5
    + noise(p * 2.1 + vec2(-uTime * 0.5, uTime * 0.6)) * 0.17;
  float away = length(p - uSwimmer.xy);
  return h + sin(away * 1.9 - uTime * 5.0) * exp(-away * 0.2) * 0.28 * uSwimmer.z;
}
/** Open water, lit. depth is 0 at the shore to 1. */
vec3 openWater(vec2 ground, vec3 V, float depth, float shadow) {
  float h = ripple(ground);
  // Chop too fine for the eye is smoothed away before it can shimmer.
  float calm = 1.0 - smoothstep(0.25, 0.9, fwidth(ground.x) + fwidth(ground.y));
  vec3 N = normalize(vec3(h - ripple(ground + vec2(0.35, 0.0)), 0.35 * 1.35 / max(calm, 0.15), h - ripple(ground + vec2(0.0, 0.35))));
  // Looking down through it, bent by the waves, to a floor of dark stones.
  float deep = 0.6 + 6.5 * depth;
  vec2 below = ground - V.xz / max(V.y, 0.35) * deep * 0.55 - N.xz * deep * 0.9;
  float stones = noise(below * 0.55) * 0.6 + noise(below * 1.5) * 0.4;
  vec3 bed = mix(vec3(0.05, 0.12, 0.15), vec3(0.24, 0.36, 0.38), stones);
  // Sunlight gathered into moving threads on the floor.
  float thread = 1.0 - abs(noise(below * 0.75 + vec2(uTime * 0.25, -uTime * 0.18)) + noise(below * 1.1 - vec2(uTime * 0.2, uTime * 0.23)) - 1.0);
  bed += vec3(0.30, 0.55, 0.55) * pow(thread, 9.0) * shadow * (1.0 - depth * 0.6) * mix(0.55, 1.1, uSpring);
  vec3 deepColour = mix(vec3(0.004, 0.045, 0.085), vec3(0.010, 0.16, 0.20), uSpring);
  vec3 colour = mix(bed * mix(vec3(0.45, 0.80, 0.90), vec3(0.6, 0.95, 0.85), uSpring), deepColour, 1.0 - exp(-deep * 0.42));
  // The sky in it, more the lower you look.
  float glance = 0.03 + 0.97 * pow(1.0 - max(0.0, dot(N, V)), 5.0);
  vec3 R = reflect(-V, N);
  vec3 sky = mix(mix(vec3(0.42, 0.62, 0.72), vec3(0.16, 0.32, 0.48), uCold), mix(vec3(0.16, 0.34, 0.50), vec3(0.05, 0.13, 0.26), uCold), smoothstep(0.0, 0.8, R.y));
  // The mountain stands in it too, dark and broken by the waves.
  sky = mix(sky, vec3(0.10, 0.17, 0.23), smoothstep(-0.15, -0.6, R.z) * 0.7);
  colour = mix(colour, sky, min(0.85, glance * 1.9));
  // Crests are thinner, and let the light through.
  colour += mix(vec3(0.05, 0.16, 0.19), vec3(0.08, 0.26, 0.22), uSpring) * smoothstep(0.75, 1.7, h) * 0.7 * (0.4 + 0.6 * shadow);
  colour += vec3(1.0, 0.95, 0.85) * pow(max(0.0, dot(N, normalize(uSun + V))), 180.0) * shadow * mix(0.7, 1.2, uSpring) * calm;
  // The carvers' wave lines, now only a trace riding the swell.
  float wave = ground.y * 0.36 + 0.3 * sin(ground.x * 0.55 + uTime * 0.5) + h * 0.35;
  colour = mix(colour, vec3(0.40, 0.66, 0.74), cut(wave, 0.04) * 0.035);
  // Foam laps the shore and draws back.
  float lap = depth * 5.0 + noise(ground * 0.6) * 0.9 - uTime * 0.12;
  float foam = cut(lap, 0.10) * (1.0 - smoothstep(0.1, 0.55, depth)) * smoothstep(0.25, 0.6, noise(ground * 1.3 + uTime * 0.1));
  return mix(colour, vec3(0.80, 0.92, 0.96), foam * 0.75);
}

void main() {
  vec2 ground = vPlace.xz;
  if (vEdgeSea.x < noise(ground * 1.4) * 1.2) discard;
  vec3 V = normalize(vToViewer);

  vec2 texel = vec2(1.0 / 512.0, 0.0);
  vec4 held = texture2D(uSnow, vUv);
  float holds = edgeHolds(vEdgeSea.x);
  float raised = (held.r + held.g) * holds;
  float ice = held.b;
  float west = dot(texture2D(uSnow, vUv - texel.xy).rg, vec2(1.0));
  float east = dot(texture2D(uSnow, vUv + texel.xy).rg, vec2(1.0));
  float back = dot(texture2D(uSnow, vUv + texel.yx).rg, vec2(1.0));
  float front = dot(texture2D(uSnow, vUv - texel.yx).rg, vec2(1.0));
  vec2 raisedSlope = holds * vec2(west - east, back - front) * ${(512 / (2 * SIZE)).toFixed(5)};
  // Snow has filled the crack this far, so its walls count for that much less.
  float filled = crackFilled(raised);
  float filling = clamp((raised - 1.0) / 5.0, 0.0, 1.0);
  vec2 slope = vSlope + raisedSlope * (1.0 + vCrack.x * 6.0 * filling * (1.0 - filling) / 5.0) + vCrack.yz * filled;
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
  // Deep in the crack the ice itself glows blue.
  stone = mix(stone, mix(vec3(0.02, 0.10, 0.18), vec3(0.16, 0.50, 0.66), noise(vec2(vPlace.y * 0.8, (ground.x + ground.y) * 0.25))), smoothstep(1.0, 7.0, vCrack.x) * (1.0 - filled) * 0.8);
  // Spring climbs from the shore to the summit.
  float melt = smoothstep(0.0, 0.16, uSpring * 1.45 - vPlace.y / 58.0 - noise(ground * 0.11) * 0.28);
  if (melt > 0.0) {
    float tuft = noise(ground * 1.5) * 0.6 + noise(ground * 4.1) * 0.4;
    vec3 moss = mix(vec3(0.055, 0.13, 0.045), vec3(0.26, 0.38, 0.10), tuft * 0.75 + noise(ground * 0.16) * 0.35);
    // Small pale flowers.
    vec2 bloom = ground * 0.62;
    vec2 plot = floor(bloom);
    float petal = 1.0 - smoothstep(0.10, 0.17, length(fract(bloom) - 0.3 - 0.4 * vec2(hash(plot + 3.0), hash(plot + 8.0))));
    vec3 petals = mix(vec3(0.90, 0.93, 0.86), hash(plot + 5.0) > 0.5 ? vec3(0.88, 0.76, 0.28) : vec3(0.62, 0.60, 0.86), step(0.4, hash(plot + 1.0)));
    moss = mix(moss, petals, petal * step(0.72, hash(plot)) * smoothstep(0.7, 1.0, melt) * (1.0 - smoothstep(0.3, 0.8, fwidth(bloom.x) + fwidth(bloom.y))));
    snow = mix(snow, moss, melt);
    // The bare cliffs warm, and lichen settles in the carvings.
    stone = mix(stone, stone * vec3(1.02, 0.96, 0.80) + vec3(0.02, 0.025, 0.0), melt);
  }
  vec3 color = mix(snow, stone, rock);

  // Ice along the shore.
  color = mix(color, vec3(0.62, 0.86, 0.93), smoothstep(0.12, 0.4, sea) * 0.8 * (1.0 - melt));

  // Thrown frost glazes whatever it strikes: snow, stone and sea alike.
  float glaze = smoothstep(0.25, 0.6, ice + (noise(ground * 0.9) - 0.5) * 0.35) * (1.0 - smoothstep(0.2, 0.9, melt));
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
  float open_ = smoothstep(0.42, 0.55, sea) * (1.0 - glaze);
  if (open_ > 0.0) lit = mix(lit, openWater(ground, V, clamp((sea - 0.42) / 0.58, 0.0, 1.0), shadow), open_);
  // Light leaking through thin crests and round the edge of the shape.
  float rim = pow(1.0 - max(0.0, dot(shapeNormal, V)), 3.0);
  lit += vec3(0.30, 0.52, 0.66) * rim * 0.22 * (1.0 - rock) * (1.0 - open_) * (1.0 - melt * 0.8);

  lit += vec3(0.8, 0.95, 1.0) * pow(max(0.0, dot(shapeNormal, normalize(uSun + V))), 60.0) * glass * shadow * 0.8;

  // Sparkle: scattered crystals that catch the sun from just this angle.
  vec2 crystal = ground * 1.9;
  vec2 cell = floor(crystal);
  vec2 random = vec2(hash(cell), hash(cell + 41.0));
  vec3 facet = normalize(vec3(random.x - 0.5, 0.75, random.y - 0.5));
  float glint = smoothstep(0.985, 0.999, dot(facet, normalize(uSun + V)))
    * smoothstep(0.35, 0.08, length(fract(crystal) - 0.5));
  lit += glint * shadow * (1.0 - rock) * (1.0 - sea) * (1.0 - melt) * 0.9;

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
      uSpring: { value: 0 },
      uSwimmer: { value: new THREE.Vector3() },
      uCursorHeight: { value: [0, 0] },
      uCursor: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    },
  })
}

