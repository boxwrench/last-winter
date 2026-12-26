import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { readHands } from '../hands/readHands'
import { SIZE } from '../mountain/mountainMap'
import { stoneAt, type StoneId } from '../room/Stones'
import type { World } from '../world'
import { insideOutline, mountainWidth } from './placement'

/** Room for the hands to look before settling on their height instead of a found table. */
const TABLE_WAIT = 3
const USUAL_TABLE = 0.74

interface Props {
  readonly world: World
  /** Holds the mountain; this moves it onto the table. */
  readonly place: React.RefObject<THREE.Group | null>
}

/** Runs the headset session: places the mountain, then lets both hands shape it. */
export function ArPlay({ world, place }: Props) {
  const { gl, camera } = useThree()
  const { hands, stats } = world
  const v = useMemo(() => ({
    eye: new THREE.Vector3(), look: new THREE.Vector3(), hit: new THREE.Vector3(), best: new THREE.Vector3(),
    local: new THREE.Vector3(), matrix: new THREE.Matrix4(), inverse: new THREE.Matrix4(),
  }), [])
  const state = useRef({
    placing: true, waited: 0, tableY: USUAL_TABLE, anchor: null as XRAnchor | null, placement: 0,
    touched: [null, null] as (StoneId | null)[],
    // Set by the pinch that placed the mountain: that hand must open before it raises snow.
    held: [false, false],
  })

  useEffect(() => {
    stats.reset()
    const live = state.current
    return () => {
      live.anchor?.delete()
      live.anchor = null
      for (const stroke of world.strokes) stroke.end()
      for (const cursor of world.cursors) cursor.w = 0
    }
  }, [stats, world])

  useFrame((_, delta, frame?: XRFrame) => {
    const space = gl.xr.getReferenceSpace()
    const group = place.current
    if (!frame || !space || !group) return
    stats.add(delta)
    readHands(frame, space, hands)
    const s = state.current

    if (s.placing) {
      s.waited += Math.min(delta, 0.05)
      v.eye.setFromMatrixPosition(camera.matrixWorld)
      camera.getWorldDirection(v.look)
      let width = 1
      let found = false
      let nearest = Infinity
      frame.detectedPlanes?.forEach((plane) => {
        if (plane.orientation !== 'horizontal') return
        const pose = frame.getPose(plane.planeSpace, space)
        if (!pose) return
        const { y } = pose.transform.position
        // Not the floor, not the ceiling.
        if (y < 0.3 || y > v.eye.y - 0.15 || v.look.y > -0.05) return
        const distance = (y - v.eye.y) / v.look.y
        if (distance > 4 || distance >= nearest) return
        v.hit.copy(v.eye).addScaledVector(v.look, distance)
        v.local.copy(v.hit).applyMatrix4(v.inverse.fromArray(pose.transform.inverse.matrix))
        if (!insideOutline(plane.polygon, v.local.x, v.local.z)) return
        nearest = distance
        found = true
        width = mountainWidth(plane.polygon)
        v.best.copy(v.hit)
      })
      if (!found) {
        // No table seen here: use the height of a hand resting on it.
        const hand = hands[1].tracked ? hands[1] : hands[0].tracked ? hands[0] : null
        if (hand && s.waited > TABLE_WAIT) s.tableY = Math.max(0.2, Math.min(v.eye.y - 0.2, hand.tip.y - 0.01))
        const drop = Math.min(-0.25, v.look.y)
        const distance = Math.min(1.6, (s.tableY - v.eye.y) / drop)
        v.best.copy(v.eye).addScaledVector(v.look, distance)
        v.best.y = s.tableY
      }
      group.position.lerp(v.best, Math.min(1, delta * 12))
      group.position.y = v.best.y
      // The sea faces the player.
      group.rotation.set(0, Math.atan2(v.eye.x - group.position.x, v.eye.z - group.position.z), 0)
      group.scale.setScalar(width / SIZE)

      const placer = hands.findIndex((hand) => hand.pinched)
      if (placer >= 0) {
        s.placing = false
        s.placement += 1
        hands.forEach((hand, i) => { s.held[i] = hand.pinching })
        // Pins the mountain to the real room, so it stays put as tracking improves.
        const wanted = s.placement
        frame.createAnchor?.(new XRRigidTransform(group.position, group.quaternion), space)
          ?.then((anchor) => {
            if (state.current.placement === wanted && !state.current.placing) state.current.anchor = anchor
            else anchor.delete()
          })
          .catch(() => { /* The mountain simply keeps its place in the room's own space. */ })
      }
      return
    }

    if (s.anchor) {
      const pose = frame.getPose(s.anchor.anchorSpace, space)
      if (pose) {
        const { position, orientation } = pose.transform
        group.position.set(position.x, position.y, position.z)
        group.quaternion.set(orientation.x, orientation.y, orientation.z, orientation.w)
      }
    }
    group.updateMatrixWorld()
    v.inverse.copy(group.matrixWorld).invert()

    hands.forEach((hand, i) => {
      const stroke = world.strokes[i]
      const cursor = world.cursors[i]
      if (!hand.tracked) {
        stroke.end()
        cursor.w = 0
        s.touched[i] = null
        return
      }
      v.local.copy(hand.tip).applyMatrix4(v.inverse)
      const stone = stoneAt(v.local.x, v.local.y, v.local.z)
      if (stone !== null && stone !== s.touched[i] && stroke.shape === null) {
        if (stone === 'colder') world.colder()
        if (stone === 'again') world.startAgain()
        if (stone === 'move') {
          s.placing = true
          s.anchor?.delete()
          s.anchor = null
          for (const other of world.strokes) other.end()
          for (const other of world.cursors) other.w = 0
        }
      }
      s.touched[i] = stone

      if (!hand.pinching) s.held[i] = false
      const { x, y, z } = v.local.copy(hand.point).applyMatrix4(v.inverse)
      const grip = world.gripAt(x, y, z)
      if (hand.pinched && !s.held[i] && grip === 'near') {
        stroke.begin(x, z, y)
        const source = [...frame.session.inputSources].find((input) => input.handedness === (i === 0 ? 'left' : 'right'))
        source?.gamepad?.hapticActuators?.[0]?.pulse(0.5, 60)
      } else if (hand.pinching) stroke.move(x, z, y)
      else stroke.end()
      const strength = s.placing ? 0 : stroke.shape !== null ? 2 : grip === 'near' ? 1 : grip === 'far' ? 0.4 : 0
      // The ring closes in with the fingers, so you can see a pinch about to take hold.
      cursor.set(x, z, 5.5 - 3 * hand.closeness, strength)
    })
  })
  return null
}
