import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import type { World } from '../world'
import { STORM_HAND } from './roomPower'

const RIBBONS = 5
const STEPS = 110

/** Long bands, each a strip whose place is worked out by the graphics chip. */
function createRibbons(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const along: number[] = []
  const index: number[] = []
  for (let r = 0; r < RIBBONS; r += 1) {
    for (let i = 0; i <= STEPS; i += 1) {
      const n = along.length / 3
      along.push(i / STEPS, -1, r, i / STEPS, 1, r)
      if (i < STEPS) index.push(n, n + 1, n + 2, n + 2, n + 1, n + 3)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(along, 3))
  geometry.setIndex(index)
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uFrom: { value: new THREE.Vector3() }, uWay: { value: new THREE.Vector3(0, 0, -1) }, uEnd: { value: new THREE.Vector3() },
      uTime: { value: 0 }, uGrow: { value: 0 }, uFade: { value: 0 },
    },
    vertexShader: `
      uniform vec3 uFrom; uniform vec3 uWay; uniform vec3 uEnd; uniform float uTime;
      varying float vAlong; varying float vSide; varying float vRibbon;
      const float TURN = 6.2832;
      vec3 place(float t, float k) {
        float share = (k + 0.5) / ${RIBBONS.toFixed(1)};
        // Each lets go of the stream at its own point, and ends in a curl.
        float leaves = 0.35 + 0.6 * fract(k * 0.618 + 0.2);
        float s = min(t / 0.72, 1.0) * leaves;
        vec3 whole = uEnd - uFrom;
        float reach = length(whole);
        vec3 middle = uFrom + uWay * reach * 0.5;
        vec3 p = mix(mix(uFrom, middle, s), mix(middle, uEnd, s), s);
        vec3 ahead = normalize(mix(middle - uFrom, uEnd - middle, s));
        vec3 across = normalize(cross(ahead, vec3(0.0, 1.0, 0.02)));
        vec3 over = cross(across, ahead);
        // Strands weave over and under in a figure of eight, as in carved interlace.
        float phase = s * reach * 2.6 + share * TURN - uTime * 3.2;
        float wide = 0.015 + 0.24 * smoothstep(0.0, 0.7, s);
        p += across * sin(phase) * wide + over * sin(phase * 2.0) * wide * 0.6;
        float c = max(0.0, (t - 0.72) / 0.28);
        if (c > 0.0) {
          float way = share * TURN * 2.0 + uTime * 0.5;
          vec3 out_ = normalize(across * cos(way) + over * sin(way));
          float size = 0.13 + 0.10 * fract(k * 0.37);
          float a = c * 8.5;
          p += out_ * size + size * (1.0 - 0.86 * c) * (-out_ * cos(a) + ahead * sin(a));
        }
        return p;
      }
      void main() {
        float t = position.x;
        vAlong = t; vSide = position.y; vRibbon = position.z;
        vec3 here = place(t, vRibbon);
        vec3 tangent = normalize(place(min(1.0, t + 0.004), vRibbon) - place(max(0.0, t - 0.004), vRibbon));
        vec3 edge = normalize(cross(tangent, cameraPosition - here));
        // Swells and thins like a carved beast's body, down to a point.
        float body = 0.008 + 0.034 * sin(3.1416 * pow(t, 0.75)) * (0.75 + 0.25 * sin(t * 13.0 + vRibbon));
        gl_Position = projectionMatrix * viewMatrix * vec4(here + edge * position.y * body, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uGrow; uniform float uFade; uniform float uTime;
      varying float vAlong; varying float vSide; varying float vRibbon;
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        if (vAlong > uGrow) discard;
        float edge = abs(vSide);
        // Wind made just visible: a breath of snow, soft at its edges, with only a hint of the cut line.
        float line = smoothstep(0.5, 0.9, edge);
        vec3 pale = mix(vec3(0.42, 0.80, 0.95), vec3(0.95, 1.0, 1.0), 0.5 + 0.5 * sin(vAlong * 34.0 - uTime * 9.0 + vRibbon));
        vec3 colour = mix(pale, vec3(0.03, 0.17, 0.28), line * 0.35);
        float drift = noise(vec2(vAlong * 26.0 - uTime * 5.0 + vRibbon * 9.0, vSide * 1.6)) * 0.65 + noise(vec2(vAlong * 90.0 - uTime * 14.0, vSide * 4.0 + vRibbon)) * 0.35;
        float a = uFade * smoothstep(0.0, 0.12, vAlong) * (1.0 - smoothstep(0.8, 1.0, vAlong)) * (1.0 - smoothstep(0.55, 1.0, edge));
        a *= smoothstep(0.05, 0.7, drift) * 0.85;
        if (a < 0.01) discard;
        gl_FragColor = vec4(colour, a);
        #include <colorspace_fragment>
      }
    `,
  }))
  mesh.frustumCulled = false
  mesh.renderOrder = 12
  return mesh
}

/** The left hand's blown snow, drawn as the woven bands and curls of the old carvings. */
export function FlowRibbons({ world }: { readonly world: World }) {
  const ribbons = useMemo(createRibbons, [])
  const target = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, frameDelta) => {
    const delta = Math.min(frameDelta, 0.05)
    const { uFrom, uWay, uEnd, uTime, uGrow, uFade } = ribbons.material.uniforms
    const blowing = world.power.isHolding(STORM_HAND)
    const { point, direction } = world.hands[STORM_HAND]
    uTime.value += delta
    if (blowing) {
      target.copy(point).addScaledVector(direction, Math.max(0.5, Math.min(2.6, world.power.blowsTo)))
      if (uFade.value < 0.02) {
        uGrow.value = 0
        uEnd.value.copy(target)
      }
      uFrom.value.copy(point)
      uWay.value.copy(direction)
      // The far end lags, so the whole stream bends as the hand sweeps.
      uEnd.value.lerp(target, 1 - Math.exp(-delta * 4.5))
    }
    uGrow.value = Math.min(1, uGrow.value + delta * 1.5)
    uFade.value += ((blowing ? 1 : 0) - uFade.value) * (1 - Math.exp(-delta * (blowing ? 12 : 4)))
    ribbons.visible = uFade.value > 0.02
  })
  return <primitive object={ribbons} />
}
