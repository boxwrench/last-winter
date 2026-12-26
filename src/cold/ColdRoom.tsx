import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { World } from '../world'
import { blueOpacity, easeCold } from './cold'

const FLAKES = 3200
/** Metres of falling snow around the viewer: wide, high, deep. */
const BOX = new THREE.Vector3(3.6, 2.6, 3.6)

const flakeVertex = `
uniform vec3 uCentre;
uniform vec3 uBox;
uniform float uTime;
uniform float uPixels;
uniform vec4 uPull[2]; // each hand, and how strongly it draws the snow in
attribute vec4 aSeed; // place in the box, and size
varying float vFade;
void main() {
  vec3 p = aSeed.xyz * uBox;
  p.y -= uTime * (0.10 + aSeed.w * 0.16);
  p.x += sin(uTime * 0.5 + aSeed.x * 40.0) * 0.06 + uTime * 0.03;
  p.z += cos(uTime * 0.4 + aSeed.z * 40.0) * 0.06;
  // Wraps round the viewer, so the snow never runs out and never jumps.
  p = uCentre + mod(p - uCentre, uBox) - uBox * 0.5;
  for (int i = 0; i < 2; i++) {
    vec3 off = p - uPull[i].xyz;
    float pull = uPull[i].w * exp(-dot(off, off) * 5.0);
    float turn = pull * 5.0;
    off.xz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * off.xz;
    p = uPull[i].xyz + off * (1.0 - pull * 0.55);
  }
  vec4 view = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * view;
  float away = -view.z;
  // Nothing drifts into the eyes.
  vFade = smoothstep(0.25, 0.5, away) * (1.0 - smoothstep(1.4, 1.8, length(p - uCentre)));
  gl_PointSize = clamp((0.004 + aSeed.w * 0.007) * projectionMatrix[1][1] * uPixels * 0.5 / max(away, 0.05), 1.0, 28.0);
}
`
const flakeFragment = `
varying float vFade;
void main() {
  float a = smoothstep(0.5, 0.15, length(gl_PointCoord - 0.5)) * vFade * 0.9;
  if (a < 0.01) discard;
  gl_FragColor = vec4(0.94, 0.98, 1.0, a);
}
`

/**
 * Lays blue over the room and lets snow fall in it. In a headset the room is the
 * real one: the headset blends these pixels over what its cameras see.
 */
export function ColdRoom({ world, inHeadset }: { readonly world: World; readonly inHeadset: boolean }) {
  const { gl, camera } = useThree()
  const dome = useRef<THREE.Mesh>(null)
  const tint = useMemo(() => new THREE.MeshBasicMaterial({
    color: '#123f69',
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
    // Drawn among the solid things, before the mountain, so only the room turns blue.
    transparent: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  }), [])
  // In a headset the hand cut-outs stand in front of the blue; on a screen the drawn room must not.
  tint.depthTest = inHeadset

  const flakes = useMemo(() => {
    const geometry = new THREE.BufferGeometry()
    const seeds = new Float32Array(FLAKES * 4)
    for (let i = 0; i < seeds.length; i += 1) seeds[i] = Math.random()
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4))
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FLAKES * 3), 3))
    const material = new THREE.ShaderMaterial({
      vertexShader: flakeVertex,
      fragmentShader: flakeFragment,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uCentre: { value: new THREE.Vector3() }, uBox: { value: BOX }, uTime: { value: 0 }, uPixels: { value: 1000 },
        uPull: { value: [new THREE.Vector4(), new THREE.Vector4()] },
      },
    })
    const points = new THREE.Points(geometry, material)
    points.frustumCulled = false
    points.renderOrder = 10
    return points
  }, [])

  useFrame((_, delta) => {
    world.cold = easeCold(world.cold, world.coldTarget, delta)
    const opacity = blueOpacity(world.cold)
    tint.opacity = opacity
    const { uCentre, uTime, uPixels, uPull } = flakes.material.uniforms
    uCentre.value.setFromMatrixPosition(camera.matrixWorld)
    world.hands.forEach(({ point }, i) => uPull.value[i].set(point.x, point.y, point.z, world.power.charge[i]))
    uTime.value += Math.min(delta, 0.05)
    uPixels.value = inHeadset ? gl.xr.getSession()?.renderState.baseLayer?.framebufferHeight ?? 1800 : gl.domElement.height
    flakes.geometry.setDrawRange(0, Math.round(FLAKES * Math.min(1, world.cold)))
    if (dome.current) {
      dome.current.position.copy(uCentre.value)
      dome.current.visible = opacity > 0
    }
  })

  return (
    <>
      <mesh ref={dome} material={tint} renderOrder={-5} frustumCulled={false}>
        <sphereGeometry args={[8, 24, 16]} />
      </mesh>
      <primitive object={flakes} />
    </>
  )
}
