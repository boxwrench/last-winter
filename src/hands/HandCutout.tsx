import { useFrame, useThree } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'

const FINGERS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger']
const CHAINS = [
  ['wrist', 'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'],
  ...FINGERS.map((finger) => ['wrist', ...['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map((bone) => `${finger}-${bone}`)]),
]
const BONES = CHAINS.flatMap((chain) => chain.slice(1).map((to, i) => [chain[i], to] as const))
const UP = new THREE.Vector3(0, 1, 0)

/**
 * Cuts the shape of each bare hand out of the scene, leaving clear pixels where
 * the headset shows the real hand: in front of the mountain, and never blue.
 */
export function HandCutout() {
  const gl = useThree((state) => state.gl)
  const { bones, joints } = useMemo(() => {
    const material = new THREE.MeshBasicMaterial({ colorWrite: false })
    const make = (geometry: THREE.BufferGeometry) => {
      const mesh = new THREE.InstancedMesh(geometry, material, BONES.length * 2)
      mesh.frustumCulled = false
      mesh.renderOrder = -20
      mesh.count = 0
      return mesh
    }
    return { bones: make(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true)), joints: make(new THREE.SphereGeometry(1, 10, 8)) }
  }, [])
  const scratch = useMemo(() => ({
    a: new THREE.Vector3(), b: new THREE.Vector3(), along: new THREE.Vector3(),
    turn: new THREE.Quaternion(), size: new THREE.Vector3(), matrix: new THREE.Matrix4(),
  }), [])

  useFrame((_, __, frame?: XRFrame) => {
    let count = 0
    const space = gl.xr.getReferenceSpace()
    if (frame && space) {
      const { a, b, along, turn, size, matrix } = scratch
      for (const { hand } of frame.session.inputSources) {
        if (!hand) continue
        for (const [from, to] of BONES) {
          const start = frame.getJointPose?.(hand.get(from as XRHandJoint)!, space)
          const end = frame.getJointPose?.(hand.get(to as XRHandJoint)!, space)
          if (!start || !end || count >= BONES.length * 2) continue
          a.copy(start.transform.position as unknown as THREE.Vector3)
          b.copy(end.transform.position as unknown as THREE.Vector3)
          along.subVectors(b, a)
          const length = along.length()
          if (length < 1e-5) continue
          // Bones through the palm are fattened so no gaps show between them.
          const radius = Math.max(0.007, end.radius ?? 0.008) * (to.endsWith('metacarpal') || to.endsWith('proximal') ? 1.35 : 1.1)
          turn.setFromUnitVectors(UP, along.divideScalar(length))
          bones.setMatrixAt(count, matrix.compose(a.clone().add(b).multiplyScalar(0.5), turn, size.set(radius, length, radius)))
          joints.setMatrixAt(count, matrix.compose(b, turn, size.setScalar(radius)))
          count += 1
        }
      }
    }
    bones.count = joints.count = count
    bones.instanceMatrix.needsUpdate = joints.instanceMatrix.needsUpdate = true
  })
  return <><primitive object={bones} /><primitive object={joints} /></>
}
