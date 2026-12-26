export const MOODS = ['curious', 'brave', 'stuck', 'scared', 'cold', 'joyful'] as const
export type Mood = (typeof MOODS)[number]

/** Everything that moves on the bird. Angles in radians. */
export interface Pose {
  headTurn: number
  headNod: number
  headTilt: number
  /** 0 wide open, 1 shut. */
  lid: number
  /** Above 0 the brows slope up in the middle, as in worry; below 0 they frown. */
  brow: number
  /** How large the pupils are, about 1. */
  pupil: number
  beakOpen: number
  /** Flippers: 0 at the sides, about 1.5 straight out. */
  flipper: number
  lean: number
  roll: number
  /** Height off the ground, in body heights. */
  hop: number
  /** 1 is its own shape; less is squat and wide. */
  squash: number
}

/** Shut for a moment every few seconds, sometimes twice. */
function blink(time: number): number {
  const beat = time % 3.7
  const once = Math.max(0, 1 - Math.abs(beat - 3.4) / 0.09)
  const twice = Math.floor(time / 3.7) % 3 === 1 ? Math.max(0, 1 - Math.abs(beat - 3.12) / 0.08) : 0
  return Math.min(1, Math.max(once, twice) * 1.4)
}

const wave = (time: number, speed: number, shift = 0) => Math.sin(time * speed + shift)

/** The pose for a mood at a moment. The same moment always gives the same pose. */
export function poseFor(mood: Mood, time: number): Pose {
  const breath = wave(time, 2.1) * 0.012
  const pose: Pose = {
    headTurn: 0, headNod: 0, headTilt: 0, lid: 0.08, brow: 0, pupil: 1, beakOpen: 0,
    flipper: 0.18, lean: 0, roll: 0, hop: 0, squash: 1 + breath,
  }
  if (mood === 'curious') {
    pose.headTilt = 0.3 * wave(time, 0.9)
    pose.headTurn = 0.35 * wave(time, 0.55, 1)
    pose.headNod = -0.12
    pose.pupil = 1.08
  } else if (mood === 'brave') {
    pose.brow = -0.3
    pose.lid = 0.16
    pose.headNod = -0.16
    pose.lean = -0.1
    pose.flipper = 0.62 + 0.05 * wave(time, 3)
    pose.squash += 0.05
  } else if (mood === 'stuck') {
    // At the gap, then back at you, then at the gap again.
    const look = Math.max(-1, Math.min(1, wave(time, 1.1) * 3))
    pose.headTurn = look > 0 ? 0 : 1.05 * -look
    pose.headNod = look > 0 ? 0.3 * look : -0.18
    pose.brow = 0.34
    pose.lid = 0.12
    pose.headTilt = 0.12
    pose.flipper = 0.34
  } else if (mood === 'scared') {
    const shiver = wave(time, 34) * 0.014
    pose.roll = shiver
    pose.headTurn = shiver * 2
    pose.headNod = 0.1
    pose.brow = 0.42
    pose.lid = 0
    pose.pupil = 0.68
    pose.beakOpen = 0.16
    pose.flipper = 0.5
    pose.squash = 0.9 + breath
  } else if (mood === 'cold') {
    pose.roll = wave(time, 27) * 0.009
    pose.headNod = 0.26
    pose.lid = 0.5
    pose.brow = 0.26
    pose.flipper = 0.02
    pose.squash = 0.86 + breath * 1.5
  } else {
    const jump = Math.abs(wave(time, 5.2))
    pose.hop = jump * 0.2
    pose.squash = 0.93 + jump * 0.12
    pose.flipper = 1.15 + 0.45 * wave(time, 20)
    pose.headNod = -0.26
    pose.beakOpen = 0.34
    pose.lid = 0.34
    pose.brow = 0.1
    pose.pupil = 1.1
    pose.roll = 0.07 * wave(time, 2.6)
  }
  pose.lid = Math.max(pose.lid, blink(time + MOODS.indexOf(mood) * 1.3))
  return pose
}

/** Moves a pose toward another, so one mood melts into the next. A blink stays quick. */
export function easeInto(pose: Pose, wanted: Pose, delta: number): void {
  for (const key of Object.keys(pose) as (keyof Pose)[]) {
    pose[key] += (wanted[key] - pose[key]) * (1 - Math.exp(-delta * (key === 'lid' ? 40 : 14)))
  }
}
