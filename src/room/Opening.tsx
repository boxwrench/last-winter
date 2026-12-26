/** The cover of the story. It waits here until someone chooses to begin. */
export function Opening({ canUseAr, isStarting, onEnter, onBegin }: {
  readonly canUseAr: boolean
  readonly isStarting: boolean
  readonly onEnter: () => void
  readonly onBegin: () => void
}) {
  return (
    <main className="opening" style={{ backgroundImage: `linear-gradient(#0d1a20b0, #0d1a2000 45%), url(${import.meta.env.BASE_URL}hero.jpg)` }}>
      <h1>The Last Winter</h1>
      <p>Something small is caught in the ice.</p>
      <div>
        {canUseAr && <button id="enter" onClick={onEnter} disabled={isStarting}>{isStarting ? 'Starting…' : 'Put it on my table'}</button>}
        <button id="begin" onClick={onBegin} disabled={isStarting}>{canUseAr ? 'Play on this screen' : 'Begin'}</button>
      </div>
    </main>
  )
}
