import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import type { World } from '../world'

/** Frost creeping from the mountain's foot over the table, so it never looks like a block set down. */
export function FrostOnTable({ world }: { readonly world: World }) {
  const material = useMemo(() => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uSpring: { value: 0 } },
    vertexShader: `
      varying vec2 vPlace;
      void main() { vPlace = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform float uSpring;
      varying vec2 vPlace;
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        float r = length(vPlace);
        // Feathery fingers that thin out as they reach.
        float a = atan(vPlace.y, vPlace.x);
        float fingers = noise(vec2(a * 14.0, r * 0.12)) * 0.6 + noise(vPlace * 0.55) * 0.4;
        float reach = (1.0 - smoothstep(48.0, 74.0, r + (fingers - 0.5) * 22.0 + uSpring * 34.0)) * (1.0 - smoothstep(0.7, 1.0, uSpring));
        float crystals = 0.62 + 0.38 * noise(vPlace * 2.2);
        gl_FragColor = vec4(vec3(0.86, 0.94, 0.98), reach * crystals * 0.85);
        if (gl_FragColor.a < 0.01) discard;
        #include <colorspace_fragment>
      }
    `,
  }), [])
  useFrame(() => { material.uniforms.uSpring.value = world.story.spring })
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={0.12} material={material}>
      <planeGeometry args={[164, 164]} />
    </mesh>
  )
}
