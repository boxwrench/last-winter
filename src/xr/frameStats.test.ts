import { describe, expect, it } from 'vitest'
import { FrameStats } from './frameStats'

describe('frame report', () => {
  it('counts late frames and ignores pauses', () => {
    const stats = new FrameStats()
    for (let i = 0; i < 360; i += 1) stats.add(1 / 72)
    for (let i = 0; i < 40; i += 1) stats.add(2 / 72)
    stats.add(20)
    const report = stats.report()!
    expect(report.late).toBeCloseTo(0.1)
    expect(report.fps).toBeCloseTo(400 / (440 / 72), 1)
  })
  it('says nothing about a run too short to judge', () => {
    expect(new FrameStats().report()).toBeNull()
  })
})
