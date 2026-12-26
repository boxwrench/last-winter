import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { STORM_HAND, THROW_HAND } from '../room/roomPower'
import type { World } from '../world'
import { blueOpacity, easeCold } from './cold'

/** Flakes in an ordinary cold room, and in a full blizzard. */
const FLAKES = 3200
const BLIZZARD = 7000
/** Metres of falling snow around the viewer: wide, high, deep. */
const BOX = new THREE.Vector3(3.6, 2.6, 3.6)

const flakeVertex = `
uniform vec3 uCentre;
uniform vec3 uBox;
uniform float uTime;
uniform float uPixels;
uniform vec3 uDrift;
uniform vec3 uWind;
uniform vec3 uBlowFrom;
uniform vec4 uBlow; // the way the hand blows, and how hard
uniform vec4 uSky; // the hand in the clouds, and how firmly it is joined to them
uniform vec2 uFunnel; // how high the clouds are above that hand, and how far they have wound
uniform vec4 uPull[2]; // each hand, and how strongly it draws the snow in
attribute vec4 aSeed; // place in the box, and size
varying float vFade;
varying vec3 vStreak; // way across the picture, and how long
void main() {
  vec3 p = aSeed.xyz * uBox;
  p.y -= uTime * (0.10 + aSeed.w * 0.16);
  p.x += sin(uTime * 0.5 + aSeed.x * 40.0) * 0.06 + uTime * 0.03;
  p.z += cos(uTime * 0.4 + aSeed.z * 40.0) * 0.06;
  p += uDrift * (0.6 + aSeed.w * 0.9);
  // Wraps round the viewer, so the snow never runs out and never jumps.
  p = uCentre + mod(p - uCentre, uBox) - uBox * 0.5;
  for (int i = 0; i < 2; i++) {
    vec3 off = p - uPull[i].xyz;
    float pull = uPull[i].w * exp(-dot(off, off) * 5.0);
    float turn = pull * 5.0;
    off.xz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * off.xz;
    p = uPull[i].xyz + off * (1.0 - pull * 0.55);
  }
  // Flakes in the way of the blown wind are swept up and carried along it.
  float along = dot(p - uBlowFrom, uBlow.xyz);
  vec3 off_ = p - uBlowFrom - uBlow.xyz * along;
  float spread = 0.10 + 0.28 * max(along, 0.0);
  float swept = uBlow.w * exp(-dot(off_, off_) / (spread * spread)) * smoothstep(-0.25, 0.1, along) * (1.0 - smoothstep(2.4, 3.2, along));
  float trip = fract(uTime * (0.9 + aSeed.w * 0.7) + aSeed.x * 17.0);
  float curl = along * 3.0 - uTime * 5.0 + aSeed.z * 6.28;
  p += swept * (uBlow.xyz * (trip - 0.3) * 1.3 + (off_ * 0.35 + cross(uBlow.xyz, off_) * sin(curl) * 0.5));
  // Some of the snow climbs from the raised fingertips into the clouds, winding as it goes.
  float climbs = step(fract(aSeed.z * 91.7), 0.13) * uSky.w;
  float up = fract(aSeed.y * 7.0 + uTime * (0.28 + aSeed.w * 0.25));
  float round_ = aSeed.x * 6.283 + uFunnel.y * 2.5 + up * 7.0;
  float wide = 0.03 + 0.10 * up + 0.42 * up * up * up;
  p = mix(p, uSky.xyz + vec3(cos(round_) * wide, up * uFunnel.x, sin(round_) * wide), climbs);
  vec4 view = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * view;
  float away = -view.z;
  // Nothing drifts into the eyes.
  vFade = smoothstep(0.25, 0.5, away) * (1.0 - smoothstep(1.4, 1.8, length(p - uCentre)));
  vec2 way = (viewMatrix * vec4(uWind + uBlow.xyz * swept * 2.6, 0.0)).xy;
  float speed = length(way);
  vStreak = vec3(speed > 0.01 ? way / speed : vec2(1.0, 0.0), min(3.0, speed * 1.3));
  vFade *= mix(1.0, sin(up * 3.1416), climbs);
  vStreak.z *= 1.0 - climbs * 0.7;
  vFade *= mix(1.0, sin(trip * 3.1416), min(1.0, swept * 1.5));
  gl_PointSize = clamp((1.0 + swept * 0.5) * (1.0 + vStreak.z) * (0.004 + aSeed.w * 0.007) * projectionMatrix[1][1] * uPixels * 0.5 / max(away, 0.05), 1.0, 56.0);
}
`
const flakeFragment = `
varying float vFade;
varying vec3 vStreak;
void main() {
  vec2 c = vec2(gl_PointCoord.x - 0.5, 0.5 - gl_PointCoord.y);
  // Drawn out into a streak along the wind.
  vec2 s = vec2(dot(c, vStreak.xy), dot(c, vec2(-vStreak.y, vStreak.x)) * (1.0 + vStreak.z * 2.0));
  float a = smoothstep(0.5, 0.15, length(s)) * vFade * 0.9;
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
    const seeds = new Float32Array(BLIZZARD * 4)
    for (let i = 0; i < seeds.length; i += 1) seeds[i] = Math.random()
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4))
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BLIZZARD * 3), 3))
    const material = new THREE.ShaderMaterial({
      vertexShader: flakeVertex,
      fragmentShader: flakeFragment,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uCentre: { value: new THREE.Vector3() }, uBox: { value: BOX }, uTime: { value: 0 }, uPixels: { value: 1000 },
        uBlowFrom: { value: new THREE.Vector3() }, uBlow: { value: new THREE.Vector4(0, 0, -1, 0) },
        uDrift: { value: world.storm.drift }, uWind: { value: world.storm.wind },
        uSky: { value: new THREE.Vector4() }, uFunnel: { value: new THREE.Vector2() },
        uPull: { value: [new THREE.Vector4(), new THREE.Vector4()] },
      },
    })
    const points = new THREE.Points(geometry, material)
    points.frustumCulled = false
    points.renderOrder = 10
    return points
  }, [world])

  useFrame((_, delta) => {
    world.cold = easeCold(world.cold, Math.max(world.coldTarget, world.storm.strength), delta)
    const opacity = blueOpacity(world.cold)
    tint.opacity = opacity
    const { uCentre, uTime, uPixels, uPull, uBlow, uBlowFrom, uSky, uFunnel } = flakes.material.uniforms
    uCentre.value.setFromMatrixPosition(camera.matrixWorld)
    world.hands.forEach(({ point }, i) => uPull.value[i].set(point.x, point.y, point.z, i === THROW_HAND ? world.power.charge[i] : 0))
    const { point, direction } = world.hands[STORM_HAND]
    uBlowFrom.value.copy(point)
    uBlow.value.set(direction.x, direction.y, direction.z, world.power.charge[STORM_HAND])
    const { sky } = world.storm
    uSky.value.set(sky.tip.x, sky.tip.y, sky.tip.z, sky.touch)
    uFunnel.value.set(Math.max(0.05, uCentre.value.y + sky.heightAbove(0.7) - sky.tip.y), sky.turn)
    uTime.value += Math.min(delta, 0.05)
    uPixels.value = inHeadset ? gl.xr.getSession()?.renderState.baseLayer?.framebufferHeight ?? 1800 : gl.domElement.height
    flakes.geometry.setDrawRange(0, Math.round(FLAKES * Math.min(1, world.cold) + (BLIZZARD - FLAKES) * world.storm.strength))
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
