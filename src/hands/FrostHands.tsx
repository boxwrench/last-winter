import { useFrame, useThree } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { STORM_HAND } from '../room/roomPower'
import type { World } from '../world'

const FINGERS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger']
const CHAINS = [
  ['wrist', 'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'],
  ...FINGERS.map((finger) => ['wrist', ...['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map((bone) => `${finger}-${bone}`)]),
]
/** From, to, and how far along the hand each bone is: 0 at the wrist, 1 at the tip. */
const BONES = CHAINS.flatMap((chain) => chain.slice(1).map((to, i) => [chain[i], to, (i + 1) / (chain.length - 1)] as const))
/** Bones of both hands, and a forearm each. */
const MOST = (BONES.length + 1) * 2
const UP = new THREE.Vector3(0, 1, 0)

// The place is worked out exactly as in three's own basic material, so the frost
// lands on the same depth as the cut-out beneath it.
const vertexShader = `
attribute vec2 aBone; // how far along the hand, how much cold is gathered
varying vec2 vBone; varying vec2 vWrap; varying vec3 vRoom; varying vec3 vOut;
void main() {
  vBone = aBone; vWrap = uv;
  vec4 mvPosition = vec4(position, 1.0);
  mvPosition = instanceMatrix * mvPosition;
  vRoom = (modelMatrix * mvPosition).xyz;
  // Undoes the stretch along the bone, so the light falls true.
  vec3 stretch = vec3(dot(instanceMatrix[0], instanceMatrix[0]), dot(instanceMatrix[1], instanceMatrix[1]), dot(instanceMatrix[2], instanceMatrix[2]));
  vOut = mat3(modelMatrix) * mat3(instanceMatrix) * (normal / stretch);
  mvPosition = modelViewMatrix * mvPosition;
  gl_Position = projectionMatrix * mvPosition;
}
`
const fragmentShader = `
varying vec2 vBone; varying vec2 vWrap; varying vec3 vRoom; varying vec3 vOut;
float hash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
void main() {
  float rim = pow(1.0 - abs(dot(normalize(vOut), normalize(cameraPosition - vRoom))), 2.0);
  // Rime is thickest at the fingertips and creeps up the hand as cold gathers.
  float creep = smoothstep(1.05 - vBone.y * 0.7, 1.35 - vBone.y * 0.4, vBone.x + (vWrap.y - 0.5) * 0.18 * float(BAND) + 0.18);
  float alpha = rim * (0.55 + 0.35 * vBone.y) + creep * (0.30 + 0.45 * noise(vec3(vWrap * vec2(26.0, 14.0), vBone.x * 30.0)));
  vec3 colour = mix(vec3(0.45, 0.78, 0.92), vec3(0.93, 0.99, 1.0), creep);
  #if BAND == 1
  if (vBone.x > 0.39 && vBone.x < 0.62) {
    // A two-strand braid round the root of each finger, as on carved arm rings.
    float y = (vWrap.y - 0.5) / 0.2;
    float turn = vWrap.x * 6.2832 * 3.0;
    float soft = fwidth(y) + 0.05;
    float strands = min(abs(y - 0.5 * sin(turn)), abs(y + 0.5 * sin(turn)));
    float braid = 1.0 - smoothstep(0.16, 0.16 + soft, strands);
    braid = max(braid, 1.0 - smoothstep(0.1, 0.1 + soft, abs(abs(y) - 0.92)));
    float dark = (1.0 - smoothstep(1.0, 1.0 + soft, abs(y))) * 0.55;
    colour = mix(mix(colour, vec3(0.03, 0.14, 0.22), dark), mix(vec3(0.62, 0.86, 0.95), vec3(1.0), vBone.y), braid);
    alpha = max(alpha, max(dark, braid * 0.95));
  }
  #endif
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(colour, min(alpha, 0.95));
}
`

export function createRing(): THREE.Group {
  // A twisted arm ring, open at the front, its ends drawn to points.
  const group = new THREE.Group()
  const material = new THREE.MeshBasicMaterial({ vertexColors: true })
  for (const strand of [0, Math.PI]) {
    const points = Array.from({ length: 97 }, (_, i) => {
      const a = -Math.PI / 2 + 0.22 + (i / 96) * (Math.PI * 2 - 0.44)
      const twist = a * 11 + strand
      const r = 1 + Math.cos(twist) * 0.055
      return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, Math.sin(twist) * 0.055)
    })
    const geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 192, 0.062, 8)
    const normal = geometry.getAttribute('normal')
    const colours = new Float32Array(normal.count * 3)
    const dark = new THREE.Color('#33566a')
    const light = new THREE.Color('#e4f6fc')
    const colour = new THREE.Color()
    for (let i = 0; i < normal.count; i += 1) {
      const lit = Math.max(0, normal.getX(i) * -0.35 + normal.getY(i) * 0.8 + normal.getZ(i) * 0.45)
      colour.copy(dark).lerp(light, lit ** 1.4).toArray(colours, i * 3)
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3))
    group.add(new THREE.Mesh(geometry, material))
  }
  return group
}

/**
 * Your own hands, touched by the cold. First each bare hand is cut out of the
 * scene, so the headset shows it real and never blue. Then rime, a braid round
 * each finger and an arm ring are laid over it, thin enough for skin to show.
 */
export function FrostHands({ world }: { readonly world: World }) {
  const gl = useThree((state) => state.gl)
  const { bones, joints, frostBones, frostJoints, life, rings } = useMemo(() => {
    const hole = new THREE.MeshBasicMaterial({ colorWrite: false })
    const life = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2)
    const pair = (geometry: THREE.BufferGeometry, band: number) => {
      geometry.setAttribute('aBone', life)
      const cut = new THREE.InstancedMesh(geometry, hole, MOST)
      cut.renderOrder = -20
      const frost = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
        vertexShader, fragmentShader, defines: { BAND: band }, transparent: true, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
      }), MOST)
      frost.renderOrder = 20
      frost.instanceMatrix = cut.instanceMatrix
      for (const mesh of [cut, frost]) {
        mesh.frustumCulled = false
        mesh.count = 0
      }
      return [cut, frost] as const
    }
    const [bones, frostBones] = pair(new THREE.CylinderGeometry(1, 1, 1, 16, 1, true), 1)
    const [joints, frostJoints] = pair(new THREE.SphereGeometry(1, 14, 10), 0)
    return { bones, joints, frostBones, frostJoints, life, rings: [createRing(), createRing()] }
  }, [])
  const v = useMemo(() => ({
    a: new THREE.Vector3(), b: new THREE.Vector3(), middle: new THREE.Vector3(), along: new THREE.Vector3(),
    turn: new THREE.Quaternion(), size: new THREE.Vector3(), matrix: new THREE.Matrix4(),
  }), [])

  useFrame((_, __, frame?: XRFrame) => {
    let count = 0
    for (const ring of rings) ring.visible = false
    const add = (radius: number, far: number, cold: number) => {
      v.along.subVectors(v.b, v.a)
      const length = v.along.length()
      if (length < 1e-5 || count >= MOST) return
      v.turn.setFromUnitVectors(UP, v.along.divideScalar(length))
      bones.setMatrixAt(count, v.matrix.compose(v.middle.lerpVectors(v.a, v.b, 0.5), v.turn, v.size.set(radius, length, radius)))
      joints.setMatrixAt(count, v.matrix.compose(v.b, v.turn, v.size.setScalar(radius)))
      life.setXY(count, far, cold)
      count += 1
    }
    const space = gl.xr.getReferenceSpace()
    if (frame && space) {
      for (const { hand, handedness } of frame.session.inputSources) {
        if (!hand || handedness === 'none') continue
        const side = handedness === 'left' ? 0 : 1
        const cold = Math.max(world.power.charge[side], side === STORM_HAND ? world.storm.strength : 0, world.cursors[side].w === 2 ? 1 : 0, world.hands[side].closeness * 0.3)
        for (const [from, to, far] of BONES) {
          const start = frame.getJointPose?.(hand.get(from as XRHandJoint)!, space)
          const end = frame.getJointPose?.(hand.get(to as XRHandJoint)!, space)
          if (!start || !end) continue
          v.a.copy(start.transform.position as unknown as THREE.Vector3)
          v.b.copy(end.transform.position as unknown as THREE.Vector3)
          // Bones through the palm are fattened so no gaps show between them.
          add(Math.max(0.007, end.radius ?? 0.008) * (to.endsWith('metacarpal') || to.endsWith('proximal') ? 1.35 : 1.1), far, cold)
        }
        const wrist = frame.getJointPose?.(hand.get('wrist')!, space)
        if (!wrist) continue
        const ring = rings[side]
        const { position, orientation } = wrist.transform
        ring.visible = true
        ring.quaternion.set(orientation.x, orientation.y, orientation.z, orientation.w)
        // Behind the wrist joint, whose z axis runs back along the forearm.
        v.along.set(0, 0, 1).applyQuaternion(ring.quaternion)
        ring.position.copy(position as unknown as THREE.Vector3).addScaledVector(v.along, 0.035)
        ring.scale.set(0.037, 0.03, 0.037)
        // The forearm hides the far side of the ring.
        v.b.copy(position as unknown as THREE.Vector3)
        v.a.copy(v.b).addScaledVector(v.along, 0.075)
        add(0.027, -1, 0)
      }
    }
    for (const mesh of [bones, joints, frostBones, frostJoints]) mesh.count = count
    bones.instanceMatrix.needsUpdate = joints.instanceMatrix.needsUpdate = life.needsUpdate = true
  })
  return <>{[bones, joints, frostBones, frostJoints, ...rings].map((part) => <primitive key={part.uuid} object={part} />)}</>
}
