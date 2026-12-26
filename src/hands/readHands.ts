import * as THREE from 'three'
import { isPinching, pinchCloseness } from './pinch'

export interface HandState {
  tracked: boolean
  isHand: boolean
  /** Between finger and thumb, or just ahead of a controller. Metres, in the room. */
  readonly point: THREE.Vector3
  /** The tip that touches the carved stones. */
  readonly tip: THREE.Vector3
  /** The way the hand points. Length 1. */
  readonly direction: THREE.Vector3
  /** 0 open to 1 pinched. */
  closeness: number
  pinching: boolean
  /** True only on the frame a pinch or trigger pull begins. */
  pinched: boolean
}

export const createHand = (): HandState => ({
  tracked: false, isHand: false, point: new THREE.Vector3(), tip: new THREE.Vector3(), direction: new THREE.Vector3(0, 0, -1), closeness: 0, pinching: false, pinched: false,
})

const thumb = new THREE.Vector3()
const turn = new THREE.Quaternion()
/** Metres ahead of a controller that count as its tip. */
const CONTROLLER_REACH = 0.07

/** Reads both hands, bare or holding controllers, for this frame. Left first. */
export function readHands(frame: XRFrame, space: XRReferenceSpace, hands: readonly [HandState, HandState]): void {
  const seen = [false, false]
  for (const source of frame.session.inputSources) {
    if (source.handedness === 'none') continue
    const index = source.handedness === 'left' ? 0 : 1
    const hand = hands[index]
    const was = hand.tracked && hand.pinching
    let now = false
    if (source.hand) {
      const thumbPose = frame.getJointPose?.(source.hand.get('thumb-tip')!, space)
      const fingerPose = frame.getJointPose?.(source.hand.get('index-finger-tip')!, space)
      if (!thumbPose || !fingerPose) continue
      thumb.copy(thumbPose.transform.position as unknown as THREE.Vector3)
      hand.tip.copy(fingerPose.transform.position as unknown as THREE.Vector3)
      hand.point.lerpVectors(thumb, hand.tip, 0.5)
      const wrist = frame.getJointPose?.(source.hand.get('wrist')!, space)
      if (wrist) hand.direction.subVectors(hand.point, wrist.transform.position as unknown as THREE.Vector3).normalize()
      const gap = thumb.distanceTo(hand.tip)
      hand.closeness = pinchCloseness(gap)
      now = isPinching(was, gap)
      hand.isHand = true
    } else {
      const pose = frame.getPose(source.targetRaySpace, space)
      if (!pose) continue
      const { position, orientation } = pose.transform
      turn.set(orientation.x, orientation.y, orientation.z, orientation.w)
      hand.point.set(0, 0, -CONTROLLER_REACH).applyQuaternion(turn)
      hand.direction.set(0, 0, -1).applyQuaternion(turn)
      hand.point.add(position as unknown as THREE.Vector3)
      hand.tip.copy(hand.point)
      now = source.gamepad?.buttons[0]?.pressed ?? false
      hand.closeness = source.gamepad?.buttons[0]?.value ?? 0
      hand.isHand = false
    }
    seen[index] = true
    hand.pinched = now && !was
    hand.pinching = now
  }
  hands.forEach((hand, index) => {
    hand.tracked = seen[index]
    if (!seen[index]) hand.pinching = hand.pinched = false
  })
}
