import { NAMES } from './names'

export type Stage = 'arrive' | 'glimmer' | 'waking' | 'free' | 'gap' | 'drift' | 'water' | 'shelter' | 'home' | 'spring' | 'after'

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
}
