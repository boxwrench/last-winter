import { NAMES } from './names'

export type Stage = 'arrive' | 'glimmer' | 'waking' | 'free' | 'gap' | 'drift' | 'water' | 'shelter' | 'home' | 'spring' | 'after'
  | 'floe' | 'scowl' | 'grump' | 'sulk' | 'room' | 'stroll' | 'lean' | 'both' | 'beard' | 'count'

export interface Line {
  /** Also the name of the narrator's recording: src/story/voice/<id>.mp3 */
  readonly id: string
  readonly words: string
}

/** What is said as each part begins, and the help that follows if it goes on for long. */
export const LINES: Record<Stage, { readonly opens: Line; readonly help?: Line }> = {
  arrive: { opens: { id: '01-arrive', words: `${NAMES.winter}.\nThe winter that would not end.` } },
  glimmer: {
    opens: { id: '02-glimmer', words: `On ${NAMES.mountain}, something is caught in the ice.\nRub it free.` },
    help: { id: '02-glimmer-help', words: 'The ice is thin here.\nUse your hand. Be gentle.' },
  },
  waking: { opens: { id: '03-waking', words: `${NAMES.bird}.\nThe last ${NAMES.kind}. Small, brave, never ready.` } },
  free: { opens: { id: '04-trust', words: 'Hold a hand still, close by.\nLet it come to you.' } },
  gap: {
    opens: { id: '05-gap', words: 'Listen. The sea is calling it home.\nBut the mountain has cracked in two.' },
    help: { id: '05-gap-help', words: 'Pinch the snow, and lift.\nFill the crack, and it will cross.' },
  },
  drift: {
    opens: { id: '06-drift', words: 'So the winter threw down its snow.\nToo deep for such short legs.' },
    help: { id: '06-drift-help', words: `${NAMES.wind}, the wind.\nPinch with your left hand, and blow the snow away.` },
  },
  water: {
    opens: { id: '07-water', words: `The sea, at last. And so cold\nthat even a ${NAMES.kind} dare not swim.` },
    help: { id: '07-water-help', words: `${NAMES.throw}, the frost.\nPinch with your right hand, and throw it on the water.` },
  },
  shelter: {
    opens: { id: '08-shelter', words: 'Now the winter sees you both.\nHold your hand beside it. Do not let go.' },
    help: { id: '08-shelter-help', words: 'Closer. Quite still.\nIt only needs to know you are there.' },
  },
  home: { opens: { id: '09-home', words: 'One small bird, and one warm hand.\nThe winter had no answer to that.' } },
  spring: { opens: { id: '10-spring', words: `And the snow let go.\n${NAMES.bird} is home.` } },
  after: { opens: { id: '11-after', words: 'Far out on the water, something calls back.\nNot the last, then. Not the last.' } },
  // Chapter two
  floe: { opens: { id: '12-floe', words: 'Look. The sea is giving something back.\nAnd the cold comes with it.' } },
  scowl: {
    opens: { id: '13-scowl', words: 'There is a face in there,\nand it does not look pleased.' },
    help: { id: '13-scowl-help', words: 'Rub the ice away.\nIt will not thank you. Do it anyway.' },
  },
  grump: { opens: { id: '14-grump', words: `${NAMES.elder}. The bearded one.\nOlder than this winter, and crosser.` } },
  sulk: {
    opens: { id: '15-sulk', words: 'It says that it is not cold.\nIt is very cold.' },
    help: { id: '15-sulk-help', words: 'See where the wind comes from.\nPinch the snow there, and raise a wall.' },
  },
  room: { opens: { id: '16-room', words: 'It says nothing.\nBut it has moved over, to make room.' } },
  stroll: {
    opens: { id: '17-stroll', words: 'It will not walk while you are watching.\nSo do not watch.' },
    help: { id: '17-stroll-help', words: 'Look away. Look at the window.\nNow, quietly, look back.' },
  },
  lean: {
    opens: { id: '18-lean', words: 'The winter has come back for them.\nHold your hand beside the old one.' },
    help: { id: '18-lean-help', words: 'Closer. Do not say anything.\nIt would only deny it.' },
  },
  both: { opens: { id: '19-both', words: 'It leaned on your hand. Only a little.\nIt will say that it was the wind.' } },
  beard: { opens: { id: '20-beard', words: 'Spring took the ice from its beard.\nIt would rather you did not mention it.' } },
  count: { opens: { id: '21-count', words: 'Two, then. And out beyond the bay,\nsomeone is counting.' } },
}
