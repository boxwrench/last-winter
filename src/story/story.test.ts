import { describe, expect, it } from 'vitest'
import script from '../../docs/narrator-script.md?raw'
import { World } from '../world'
import { LINES, type Stage } from './lines'
import { type Facts, Story } from './story'
import { LEGS } from './way'

const nothing: Facts = { rubbed: 0, held: false, arrived: false }
const run = (story: Story, seconds: number, facts: Partial<Facts> = {}) => {
  for (let t = 0; t < seconds; t += 1 / 60) story.update(1 / 60, { ...nothing, ...facts })
}

describe('how the story begins', () => {
  it('opens on the winter, then shows the glimmer, and waits there for you', () => {
    const story = new Story()
    expect(story.stage).toBe('arrive')
    run(story, 8)
    expect(story.stage).toBe('glimmer')
    const asked = story.line
    run(story, 120)
    expect(story.stage).toBe('glimmer')
    expect(story.line).not.toEqual(asked)
  })
  it('thaws only while rubbed, wakes, and sets the bird free', () => {
    const story = new Story()
    run(story, 8)
    run(story, 1, { rubbed: 2 })
    const part = story.thaw
    expect(part).toBeGreaterThan(0.1)
    run(story, 5)
    expect(story.thaw).toBe(part)
    run(story, 1.2, { rubbed: 2 })
    expect(story.stage).toBe('waking')
    run(story, 6.5)
    expect(story.stage).toBe('free')
  })
  it('lets an eager hand rub before the words are done', () => {
    const story = new Story()
    run(story, 1, { rubbed: 2 })
    expect(story.thaw).toBeGreaterThan(0)
    expect(story.stage).toBe('glimmer')
  })
  it('never cuts the narrator short', () => {
    const story = new Story()
    story.speaking = true
    run(story, 30)
    expect(story.stage).toBe('arrive')
    story.speaking = false
    run(story, 0.1)
    expect(story.stage).toBe('glimmer')
  })
})

describe('the way home', () => {
  /** Runs the rules as the game does, without drawing. */
  function play(world: World, seconds: number, help: Partial<Record<Stage, (world: World, t: number) => void>> = {}, hold: Stage[] = []) {
    const dt = 1 / 30
    for (let t = 0; t < seconds; t += dt) {
      const { mind, field, story, storm } = world
      help[story.stage]?.(world, story.since)
      const { stage } = story
      world.tell(dt, stage === 'glimmer' ? 4 : 0)
      world.shapes.step(dt)
      world.touches.step(dt)
      field.slide(dt)
      field.apply(world.shapes.active)
      field.touch(world.touches.now)
      storm.update(dt, story.callsStorm, storm.wind.clone().set(0, 0, 0))
      const hands = hold.includes(story.stage) ? [{ x: mind.x + 5, y: field.getHeight(mind.x, mind.z) + 5, z: mind.z + 3, speed: 0 }] : []
      if (!story.isFrozen) {
        mind.update(dt, {
          hands, storm: storm.strength, cold: world.cold, leg: story.leg, swims: story.spring > 0.35,
          heightAt: (x, z) => field.getHeight(x, z), isWater: (x, z) => world.isWater(x, z), isDeep: (x, z) => world.isDeep(x, z),
        })
      }
    }
    return world
  }
  const once = (act: (world: World) => void) => {
    let done = false
    return (world: World, t: number) => { if (!done && t > 1) { act(world); done = true } }
  }
  const raise = () => once((world) => { world.shapes.add({ x: -15, z: 25, heading: 0, length: 0, width: 19, height: 14, age: 0 }) })
  const blow = (world: World, t: number) => { if (t > 1 && t < 9) world.touches.blow(9, 20 + (t % 2) * 5, 1 / 30) }
  const freeze = () => once((world) => { for (const [x, z] of [[17, 40], [4, 44]]) world.touches.freeze(x, z) })
  const all = () => ({ gap: raise(), drift: blow, water: freeze() })
  const calm: Stage[] = ['free', 'shelter']

  it('gets home with every power and a warm hand', () => {
    const world = play(new World(), 150, all(), calm)
    expect(world.story.stage).toBe('after')
    expect(world.mind.swimming).toBe(true)
    expect(world.storm.strength).toBe(0)
    expect(world.coldTarget).toBe(0)
  })
  it.each(['gap', 'drift', 'water'] as const)('waits at the %s without the right power, and asks you', (stage) => {
    const help = all()
    delete (help as Partial<typeof help>)[stage]
    const world = play(new World(), 110, help, calm)
    expect(world.story.stage).toBe(stage)
    expect(world.mind.mood).toBe('stuck')
    const { waits } = LEGS[stage]
    expect(Math.hypot(world.mind.x - waits.x, world.mind.z - waits.z)).toBeLessThan(7)
  })
  it('does not dither while a dragged ramp of snow settles', () => {
    for (const [z, length] of [[27, 18], [24, 26], [30, 10], [20, 30]]) {
      const ramp = once((world) => { world.shapes.add({ x: -15, z, heading: 0.1, length, width: 17, height: 12, age: 0 }) })
      const fill = once((world) => { world.shapes.add({ x: -15, z: 24, heading: 0, length: 0, width: 13, height: 8, age: 0 }) })
      const world = play(new World(), 45, { gap: (w, t) => { ramp(w, t); fill(w, t) } }, calm)
      expect(world.story.stage).toBe('drift')
    }
  })
  it('stays by you in the storm until a hand shelters it', () => {
    const world = play(new World(), 110, all(), ['free'])
    expect(world.story.stage).toBe('shelter')
    expect(world.storm.strength).toBe(1)
    play(world, 12, {}, ['shelter'])
    expect(world.story.stage).toBe('home')
  })
  it.each([7, 1907, 48271, 90001])('is never trapped for good by piles of snow (%i)', (start) => {
    let seed = start
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const world = play(new World(), 24, {}, calm)
    for (let i = 0; i < 9; i += 1) {
      const x = -36 + random() * 26
      const z = 14 + random() * 22
      world.shapes.add({ x, z, heading: random() * 6, length: random() * 20, width: 12, height: 6 + random() * 8, age: 0 })
      if (random() < 0.4) world.touches.freeze(x, z)
      play(world, 0.7)
    }
    play(world, 150, all(), calm)
    expect(world.story.stage).toBe('after')
  }, 15000)
})

describe('snow at the mountain\'s foot', () => {
  it('thins to nothing instead of being cut off', () => {
    const { field, shapes } = new World()
    shapes.add({ x: 0, z: 50, heading: 0, length: 0, width: 19, height: 14, age: 1 })
    shapes.step(0.1)
    field.apply(shapes.active)
    expect(field.getOffset(0, 50)).toBeGreaterThan(10)
    let last = 0
    while (field.getHeight(0, last + 0.5) > 0.3 && last < 60) last += 0.5
    expect(field.getHeight(0, last)).toBeLessThan(2)
  })
})

describe('the narrator', () => {
  it('has a recording for every line, and no strays', () => {
    const recorded = Object.keys(import.meta.glob('./voice/*.mp3')).map((path) => path.replace('./voice/', '').replace('.mp3', '')).sort()
    const written = Object.values(LINES).flatMap(({ opens, help }) => (help ? [opens.id, help.id] : [opens.id])).sort()
    expect(recorded).toEqual(written)
  })

  it('has every line in the script, word for word', () => {
    for (const { opens, help } of Object.values(LINES)) {
      for (const line of help ? [opens, help] : [opens]) {
        expect(script).toContain(`\`${line.id}\``)
        expect(script).toContain(line.words.replace('\n', ' '))
      }
    }
  })
})
