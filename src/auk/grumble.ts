import { type Pose, poseFor } from './mood'

/** What Skeggi lets show. Almost none of it is what it feels. */
export const GRUMBLES = ['sulking', 'freezing', 'softened', 'shuffling', 'caught', 'leaning', 'bashful', 'afloat'] as const
export type Grumble = (typeof GRUMBLES)[number]

const wave = (time: number, speed: number, shift = 0) => Math.sin(time * speed + shift)
/** Now and then, for a moment: 0 to 1. */
const nowAndThen = (time: number, every: number, lasts: number) => {
  const at = time % every
  return at > every - lasts ? Math.sin(((at - every + lasts) / lasts) * Math.PI) ** 0.5 : 0
}

/** The pose for a grumble at a moment. The same moment always gives the same pose. */
export function poseForGrumble(grumble: Grumble, time: number): Pose {
  const pose = poseFor('curious', time)
  const blink = pose.lid > 0.5 ? pose.lid : 0
  const breath = wave(time, 1.3) * 0.014
  Object.assign(pose, { headTurn: 0, headNod: 0.04, headTilt: 0, lid: 0.42, brow: -0.42, pupil: 0.95, flipper: 0.1, squash: 1 + breath })
  if (grumble === 'sulking') {
    // Its back to you, and one quick look to see whether you noticed.
    pose.headTurn = 1.25 * nowAndThen(time, 6.5, 1.5)
    pose.headNod = -0.08
    pose.lid = 0.5
  } else if (grumble === 'freezing') {
    pose.roll = wave(time, 29) * 0.011
    pose.headNod = 0.2
    pose.headTurn = 1.1 * nowAndThen(time, 7, 1.4)
    pose.squash = 0.88 + breath
    pose.flipper = 0.02
    pose.lid = 0.55
  } else if (grumble === 'softened') {
    pose.lid = 0.3
    pose.brow = -0.12
    pose.headTurn = 0.7 * nowAndThen(time, 4, 2)
  } else if (grumble === 'shuffling') {
    pose.headNod = 0.1
    pose.lean = 0.08
    pose.roll = wave(time, 8.5) * 0.12
    pose.hop = Math.abs(wave(time, 8.5)) * 0.018
    pose.flipper = 0.3
    pose.lid = 0.25
  } else if (grumble === 'caught') {
    // Stock still, and very interested in the ceiling.
    pose.headNod = -0.42
    pose.headTurn = 0.5
    pose.lid = 0.12
    pose.brow = 0.05
    pose.beakOpen = 0.07
    pose.squash = 1.03
  } else if (grumble === 'leaning') {
    pose.roll = 0.24
    pose.headTilt = 0.2
    pose.headTurn = -0.5
    pose.lid = 0.8 + wave(time, 0.8) * 0.05
    pose.brow = -0.05
    pose.squash = 0.95 + breath
  } else if (grumble === 'bashful') {
    pose.headNod = 0.3
    pose.headTurn = 0.55 * wave(time, 0.9)
    pose.lid = 0.3
    pose.brow = 0.25
    pose.flipper = 0.55
  } else {
    pose.lean = -0.1
    pose.lid = 0.62
    pose.brow = -0.05
    pose.roll = wave(time, 1.1) * 0.05
    pose.headTurn = 0.4 * wave(time, 0.4)
  }
  pose.lid = Math.max(pose.lid, blink)
  return pose
}
