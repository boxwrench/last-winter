import { useFrame, useThree } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import type { World } from '../world'

/** A disc whose rings crowd toward the middle, where it stretches into a funnel. */
function createDisc(size: number): THREE.BufferGeometry {
  const disc = new THREE.RingGeometry(0.001, 1, 48, 26).rotateX(Math.PI / 2)
  const place = disc.getAttribute('position')
  for (let i = 0; i < place.count; i += 1) {
    const r = Math.hypot(place.getX(i), place.getZ(i))
    const out = r ** 1.6 * size / Math.max(r, 1e-6)
    place.setXYZ(i, place.getX(i) * out, 0, place.getZ(i) * out)
  }
  return disc
}

/** Storm clouds that wind themselves together under the ceiling, and reach down to a raised hand. */
export function Clouds({ world }: { readonly world: World }) {
  const camera = useThree((state) => state.camera)
  const layers = useMemo(() => [{ up: 0.82, size: 3.4 }, { up: 0.68, size: 2.5 }].map(({ up, size }, i) => {
    const mesh = new THREE.Mesh(createDisc(size), new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uTurn: { value: 0 }, uTouch: { value: 0 }, uDip: { value: 0 }, uStrength: { value: 0 }, uSize: { value: size }, uLayer: { value: i } },
      vertexShader: `
        uniform float uDip; uniform float uLayer;
        varying vec2 vPlace; varying float vAway;
        void main() {
          vPlace = position.xz;
          vec3 p = position;
          // The middle is drawn down into a funnel; the lower cloud makes its skin, the upper its heart.
          p.y -= uDip * exp(-length(position.xz) * mix(9.0, 6.0, uLayer));
          vec4 view = modelViewMatrix * vec4(p, 1.0);
          vAway = -view.z;
          gl_Position = projectionMatrix * view;
        }
      `,
      fragmentShader: `
        uniform float uTime; uniform float uTurn; uniform float uTouch; uniform float uStrength; uniform float uSize; uniform float uLayer;
        varying vec2 vPlace; varying float vAway;
        float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float noise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main() {
          float r = length(vPlace) / uSize;
          // Wound into a slow spiral, tighter at the middle.
          float near = exp(-length(vPlace) * 4.0) * uTouch;
          float turn = uTurn + 2.6 * (1.0 - r) + near * 3.0;
          vec2 p = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * vPlace * 1.7 + uLayer * 17.0;
          float puff = noise(p) * 0.55 + noise(p * 2.3 + uTime * 0.15) * 0.3 + noise(p * 5.1) * 0.15;
          // Down the funnel the pattern would stretch flat, so there it winds round in strands instead.
          float reach = length(vPlace);
          float funnel = uTouch * (1.0 - smoothstep(0.10, 0.42, reach));
          float wound = atan(vPlace.y, vPlace.x) / 6.2832 * 3.0 + log(reach + 0.02) * 1.5 + uTurn * 0.6;
          float strand = 0.5 + 0.5 * sin(wound * 6.2832);
          puff = mix(puff, 0.38 + 0.34 * strand, funnel);
          float cover = smoothstep(0.78 - uStrength * 0.5, 1.0 - uStrength * 0.35, puff + (1.0 - r) * 0.18 + near * 0.35);
          float a = cover * (1.0 - smoothstep(0.55, 1.0, r)) * min(1.0, uStrength * 1.5) * 0.85;
          // It frays out at the fingertips, and never closes in on the eyes.
          a *= mix(1.0, smoothstep(0.015, 0.09, length(vPlace)), uTouch) * smoothstep(0.18, 0.42, vAway);
          a *= mix(1.0, 0.55 + 0.3 * strand, funnel);
          if (a < 0.01) discard;
          // Dark bellies, pale carved edges.
          vec3 colour = mix(vec3(0.50, 0.66, 0.76), vec3(0.09, 0.19, 0.29), smoothstep(0.35, 0.75, puff));
          // Flowing cut lines, like the carvers' clouds and waves.
          float bands = noise(p) * 0.7 + noise(p * 2.0 + 9.0) * 0.3;
          float cutAt = abs(fract(bands * 6.0 - uTime * 0.06) - 0.5);
          float wide = fwidth(bands * 6.0);
          float cutRound = abs(fract(wound) - 0.5);
          float wideRound = fwidth(wound);
          colour = mix(colour, vec3(0.80, 0.94, 0.99), (1.0 - smoothstep(0.05, 0.06 + wide, cutAt)) * (1.0 - smoothstep(0.2, 0.5, wide)) * (1.0 - funnel) * 0.75);
          colour = mix(colour, vec3(0.80, 0.94, 0.99), (1.0 - smoothstep(0.07, 0.09 + wideRound, cutRound)) * (1.0 - smoothstep(0.3, 0.6, wideRound)) * funnel * 0.9);
          gl_FragColor = vec4(colour, a);
          #include <colorspace_fragment>
        }
      `,
    }))
    mesh.renderOrder = 4 + i
    mesh.frustumCulled = false
    return { mesh, up }
  }), [])
  useFrame((_, delta) => {
    for (const { mesh, up } of layers) {
      const { uTime, uTurn, uTouch, uDip, uStrength } = mesh.material.uniforms
      const { sky } = world.storm
      uTime.value += Math.min(delta, 0.05)
      uStrength.value = world.storm.strength
      mesh.visible = world.storm.strength > 0.01
      mesh.position.setFromMatrixPosition(camera.matrixWorld)
      mesh.position.set(sky.eye.x, mesh.position.y + sky.heightAbove(up), sky.eye.z)
      uTurn.value = sky.turn
      uTouch.value = sky.touch
      uDip.value = Math.max(0, mesh.position.y - sky.tip.y - 0.02) * sky.touch
    }
  })
  return layers.map(({ mesh }) => <primitive key={mesh.uuid} object={mesh} />)
}
