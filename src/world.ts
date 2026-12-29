import * as THREE from 'three'
import { AukMind } from './auk/mind'
import { ElderMind } from './auk/elder'
import { COLD_STEPS } from './cold/cold'
import { Storm } from './cold/storm'
import { createHand, type HandState } from './hands/readHands'
import { RaiseStroke } from './hands/raiseStroke'
import { RoomPower } from './room/roomPower'
import { SnowTouches } from './snow/touches'
import { insideEdge, seaAt } from './mountain/mountainMap'
import { ShapeQueue } from './snow/ShapeQueue'
import { SnowField } from './snow/SnowField'
import { type Chapter, Story } from './story/story'
import { DRIFT, driftShapes } from './story/way'
import type { StoneId } from './room/Stones'
import type { Cue } from './sound/mix'
import { RunLog } from './xr/runLog'
import { FrameStats } from './xr/frameStats'

/** How far above the snow a hand can take hold of it, in mountain units: about 30 cm. */
const REACH = 36
/** From this high the mark on the snow shows faintly, to guide the hand in. */
const SHOWS_FROM = 60

/** What the mouse or a finger does on a screen. In a headset your hands have all three. */
export type Tool = 'raise' | 'wind' | 'frost'
export type Grip = 'none' | 'far' | 'near'

export interface Finger {
  readonly x: number
  readonly y: number
  readonly z: number
  /** Units a second. */
  readonly speed: number
  /** Shaping snow or holding a power. */
  readonly busy: boolean
}

/** Everything that changes while playing. Components move and draw it. */
export class World {
  public readonly shapes = new ShapeQueue()
  public readonly touches = new SnowTouches()
  public readonly field = new SnowField()
  /** One stroke per hand. The mouse uses the first. */
  public readonly strokes = [new RaiseStroke(this.shapes), new RaiseStroke(this.shapes)]
  /** The mark each hand makes on the snow: x, z, ring size, and 0 hidden, 0.4 too high, 1 in reach, 2 holding. */
  public readonly cursors = [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0)]
  /** Left and right, as last seen by the headset. */
  public readonly hands: readonly [HandState, HandState] = [createHand(), createHand()]
  /** How smoothly the headset is drawing, readable while playing. */
  public readonly stats = new FrameStats()
  /** For each carrying ring: 0 at rest, 1 a hand is near, 2 held. */
  public readonly handleGlow = [0, 0]
  /** What the hands do to the real room, away from the mountain. */
  public readonly power = new RoomPower()
  public readonly storm = new Storm()
  /** Sounds waiting to be played, from nowhere in particular. */
  public readonly cues: Cue[] = []
  /** What moved the mountain, and how smoothly it ran. */
  public readonly log = new RunLog()
  /** The stone being pressed, and how far. */
  public pressing: { stone: StoneId | null; progress: number } = { stone: null, progress: 0 }
  public tool: Tool = 'raise'
  /** On a screen, wind or frost is being drawn now. */
  public isPainting = false
  public story = new Story()
  /** The opening page is still showing, and the story has not begun. */
  public isWaiting = false
  /** True once someone sets the cold by hand; the story then leaves it alone. */
  private hasChosenCold = false
  public mind = new AukMind((x, z) => this.field.getHeight(x, z))
  /** Skeggi, the old one, in chapter two. */
  public elder = new ElderMind()
  /** Hands and fingertips as the birds see them, in mountain units. */
  public readonly fingers: Finger[] = []
  /** How far fingers have rubbed the old one's ice since the story last looked. */
  public elderRubbed = 0
  /** The chapter that Start again goes back to. */
  public chapter: Chapter = 1
  public cold = 0
  public coldTarget: number = COLD_STEPS[0]
  /** Counts fresh starts, so the drawn snow knows to clear itself. */
  public starts = 0

  /** Whether a hand here could take hold of the snow below it. */
  public gripAt(x: number, y: number, z: number): Grip {
    if (!(insideEdge(x, z) > 1)) return 'none'
    const above = y - this.field.getHeight(x, z)
    return above < REACH ? 'near' : above < SHOWS_FROM ? 'far' : 'none'
  }

  /** Open sea, where a bird that is still far from home cannot stand. */
  public isWater(x: number, z: number): boolean {
    return seaAt(x, z) > 0.3 && this.field.getIce(x, z) < 0.5
  }

  /** The drift across the way: loose, and too deep for short legs. Blown thin or frozen hard, it can be walked. */
  public isDeep(x: number, z: number): boolean {
    return this.story.leg === 'drift' && x > DRIFT.fromX && x < DRIFT.toX && this.field.getOffset(x, z) > DRIFT.deep && this.field.getIce(x, z) < 0.5
  }

  /** Moves the story on, and the room's cold with it. */
  public tell(delta: number, rubbed: number): void {
    const { stage } = this.story
    if (this.isWaiting) return
    this.story.update(delta, { rubbed, held: this.mind.held, arrived: this.mind.arrived,
      elder: { rubbed: this.elderRubbed, sheltered: this.elder.cover > 0.5, arrived: this.elder.arrived, held: this.elder.held },
    })
    this.elderRubbed = 0
    this.touches.isThawing = this.story.isHome
    if (this.story.stage !== stage) this.turnPage()
    if (!this.hasChosenCold) this.coldTarget = this.story.cold
  }

  private turnPage(): void {
    this.log.note(`story: ${this.story.stage}`)
    if (this.story.stage === 'drift') {
      for (const shape of driftShapes()) this.shapes.add(shape)
      this.cues.push('sky-break')
    }
    if (this.story.stage === 'floe') {
      this.elder = new ElderMind()
      this.cues.push('sky-break')
    }
    if (this.story.stage === 'home' || this.story.stage === 'both') {
      this.storm.release()
      // Even a cold you chose yourself gives way to spring.
      this.hasChosenCold = false
    }
  }

  public chooseCold(cold: number): void {
    this.hasChosenCold = true
    this.coldTarget = cold
  }

  public colder(): void {
    const next = COLD_STEPS.findIndex((step) => step >= this.coldTarget - 0.06) + 1
    this.chooseCold(COLD_STEPS[next % COLD_STEPS.length])
  }

  public startAgain(chapter = this.chapter): void {
    this.chapter = chapter
    for (const stroke of this.strokes) stroke.end()
    this.shapes.clear()
    this.touches.clear()
    this.field.clear()
    this.power.clear()
    this.storm.calm()
    this.story = new Story(chapter)
    this.hasChosenCold = false
    this.elder = new ElderMind()
    this.elderRubbed = 0
    this.mind = new AukMind((x, z) => this.field.getHeight(x, z))
    if (chapter === 2) Object.assign(this.mind, { x: -10, z: 42 })
    this.starts += 1
  }
}
