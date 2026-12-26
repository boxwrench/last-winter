import * as THREE from 'three'
import { createSurface, endlessFloor, type Surface } from '../room/roomPower'

/** Every wall, floor, table and ceiling the headset knows of. Uses `standIns` for walls it has none of, and a floor in any case. */
export function findSurfaces(frame: XRFrame, space: XRReferenceSpace, standIns: readonly Surface[]): Surface[] {
  const surfaces: Surface[] = []
  let hasFloor = false
  let hasWall = false
  frame.detectedPlanes?.forEach((plane) => {
    const pose = plane.polygon.length < 3 ? undefined : frame.getPose(plane.planeSpace, space)
    if (!pose) return
    if (plane.orientation === 'horizontal' && Math.abs(pose.transform.position.y) < 0.25) hasFloor = true
    if (plane.orientation === 'vertical') hasWall = true
    surfaces.push(createSurface(new THREE.Matrix4().fromArray(pose.transform.matrix), [...plane.polygon]))
  })
  if (!hasFloor) surfaces.push(endlessFloor(0))
  if (!hasWall) surfaces.push(...standIns)
  return surfaces
}
