const CLOSES = 0.02
const OPENS = 0.035

/** Whether finger and thumb are pinched, given metres between them. The gap between limits stops flicker. */
export function isPinching(was: boolean, metres: number): boolean {
  return metres < (was ? OPENS : CLOSES)
}

const STARTS = 0.08

/** 0 with finger and thumb apart, 1 when they pinch, so a hand can see itself about to take hold. */
export function pinchCloseness(metres: number): number {
  return Math.max(0, Math.min(1, (STARTS - metres) / (STARTS - CLOSES)))
}
