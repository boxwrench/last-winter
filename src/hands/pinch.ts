const CLOSES = 0.02
const OPENS = 0.035

/** Whether finger and thumb are pinched, given metres between them. The gap between limits stops flicker. */
export function isPinching(was: boolean, metres: number): boolean {
  return metres < (was ? OPENS : CLOSES)
}
