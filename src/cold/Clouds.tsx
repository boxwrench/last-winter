import { useFrame, useThree } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import type { World } from '../world'

/** Storm clouds that wind themselves together under the ceiling. */
export function Clouds({ world }: { readonly world: World }) {
  const camera = useThree((state) => state.camera)
  const layers = useMemo(() => [{ up: 0.82, size: 3.4 }, { up: 0.68, size: 2.5 }].map(({ up, size }, i) => {
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(size, 48).rotateX(Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uStrength: { value: 0 }, uSize: { value: size }, uLayer: { value: i } },
      vertexShader: `
        varying vec2 vPlace;
        void main() { vPlace = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: `
        uniform float uTime; uniform float uStrength; uniform float uSize; uniform float uLayer;
        varying vec2 vPlace;
        float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float noise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main() {
          float r = length(vPlace) / uSize;
          // Wound into a slow spiral, tighter at the middle.
          float turn = uTime * 0.12 + 2.6 * (1.0 - r);
          vec2 p = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * vPlace * 1.7 + uLayer * 17.0;
          float puff = noise(p) * 0.55 + noise(p * 2.3 + uTime * 0.15) * 0.3 + noise(p * 5.1) * 0.15;
          float cover = smoothstep(0.78 - uStrength * 0.5, 1.0 - uStrength * 0.35, puff + (1.0 - r) * 0.18);
          float a = cover * (1.0 - smoothstep(0.55, 1.0, r)) * min(1.0, uStrength * 1.5) * 0.85;
          if (a < 0.01) discard;
          // Dark bellies, pale carved edges.
          vec3 colour = mix(vec3(0.50, 0.66, 0.76), vec3(0.09, 0.19, 0.29), smoothstep(0.35, 0.75, puff));
          // Flowing cut lines, like the carvers' clouds and waves.
          float bands = noise(p) * 0.7 + noise(p * 2.0 + 9.0) * 0.3;
          float cutAt = abs(fract(bands * 6.0 - uTime * 0.06) - 0.5);
          float wide = fwidth(bands * 6.0);
          colour = mix(colour, vec3(0.80, 0.94, 0.99), (1.0 - smoothstep(0.05, 0.06 + wide, cutAt)) * (1.0 - smoothstep(0.2, 0.5, wide)) * 0.75);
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
      const { uTime, uStrength } = mesh.material.uniforms
      uTime.value += Math.min(delta, 0.05)
      uStrength.value = world.storm.strength
      mesh.visible = world.storm.strength > 0.01
      mesh.position.setFromMatrixPosition(camera.matrixWorld)
      mesh.position.y += up
    }
  })
  return layers.map(({ mesh }) => <primitive key={mesh.uuid} object={mesh} />)
}
