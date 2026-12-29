import { NAMES } from '../story/names'
import type { Chapter } from '../story/story'

const CHAPTERS = [{ id: 1, name: NAMES.bird }, { id: 2, name: NAMES.elder }] as const

/** The cover of the story. It waits here until someone chooses to begin. */
export function Opening({ canUseAr, isStarting, onEnter, onBegin, chapter, onChapter }: {
  readonly canUseAr: boolean
  readonly isStarting: boolean
  readonly onEnter: () => void
  readonly onBegin: () => void
  readonly chapter: Chapter
  readonly onChapter: (chapter: Chapter) => void
}) {
  return (
    <main className="opening" style={{ backgroundImage: `linear-gradient(#0d1a20b0, #0d1a2000 45%), url(${import.meta.env.BASE_URL}hero.jpg)` }}>
      <h1>The Last Winter</h1>
      <p>Something small is caught in the ice.</p>
      <div className="chapters" role="group" aria-label="Which chapter to play">
        {CHAPTERS.map(({ id, name }) => (
          <button key={id} id={`chapter-${id}`} aria-pressed={chapter === id} onClick={() => onChapter(id)}>{id}. {name}</button>
        ))}
      </div>
      <div className="start">
        {canUseAr && <button id="enter" onClick={onEnter} disabled={isStarting}>{isStarting ? 'Starting…' : 'Put it on my table'}</button>}
        <button id="begin" onClick={onBegin} disabled={isStarting}>{canUseAr ? 'Play on this screen' : 'Begin'}</button>
      </div>
    </main>
  )
}
