import { describe, expect, it } from 'vitest'
import { Story } from './story'

const run = (story: Story, seconds: number, rubbing = 0) => { for (let t = 0; t < seconds; t += 1 / 60) story.update(1 / 60, rubbing) }

describe('how the story begins', () => {
  it('opens on the winter, then shows the glimmer, and waits there for you', () => {
    const story = new Story()
    expect(story.stage).toBe('arrive')
    run(story, 8)
    expect(story.stage).toBe('glimmer')
    run(story, 120)
    expect(story.stage).toBe('glimmer')
    expect(story.line).not.toBe('')
  })
  it('thaws only while rubbed, wakes, and sets the bird free', () => {
    const story = new Story()
    run(story, 8)
    run(story, 1, 2)
    const part = story.thaw
    expect(part).toBeGreaterThan(0.1)
    run(story, 5)
    expect(story.thaw).toBe(part)
    run(story, 6, 2)
    expect(['waking', 'free']).toContain(story.stage)
    run(story, 30)
    expect(story.stage).toBe('free')
    expect(story.line).toBe('')
  })
  it('lets an eager hand rub before the words are done', () => {
    const story = new Story()
    run(story, 1, 2)
    expect(story.thaw).toBeGreaterThan(0)
    expect(story.stage).toBe('glimmer')
  })
  it('grows colder as the story deepens', () => {
    const story = new Story()
    const start = story.cold
    run(story, 8)
    expect(story.cold).toBeGreaterThan(start)
  })
})
