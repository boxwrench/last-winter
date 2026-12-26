# The Last Winter (working title)

A mixed-reality rescue game for Quest 3, in the browser. Started December 26, 2026.

**To the assistant reading this:** this is a starting point, not an approved design. "Decided" is what we agreed. Everything else is a proposal. Settle the open questions with me before building anything beyond the first test.

## In one paragraph

A small snowy mountain sits on your real table. You are a giant looking down at it. The last great auks, the birds first called "penguins", are frozen into its ice, and the longest winter in Norse myth has come. You reshape the snow with your hands to free them and get them safely home before the wolves catch the sun.

## Decided

- The idea is a penguin rescue: small birds waddle on their own, and you shape the snow to help them. Think *Lemmings*, with your hands in the snow.
- It has depth from real mythology.
- It is augmented reality, if WebXR can do it. It can (see "Is it possible?").
- It grows out of SnowVR: reshapeable snow, and the four powers Raise, Push, Carve and Freeze.

## Proposed, not yet agreed

- Norse mythology, the great auk, and everything under "The story".
- The title, and the look.
- Whether it starts as its own project (my suggestion, since AR and the scale differ so much) or as a bonus mode in SnowVR.

## Who it is for

My daughter and me first. She plays SnowVR, gives good feedback, and the best ideas have been hers: levels, quests, characters, jumping. She may change things later, so characters and levels should be easy to swap. Letting her build levels for me to solve is a feature worth planning for.

## The true story underneath

The first bird called "penguin" was the **great auk**, a flightless seabird of the North Atlantic. Southern penguins are not close relatives; sailors gave them the name because they looked alike. The last known pair was killed on Eldey, an island off Iceland, in the summer of 1844 (sources disagree on June or July). [1]

So the North, where the Norse myths were written down, had its own penguins, and lost them. In this game you bring them home.

## The story

**The myth.** Before the world ends, there is the Fimbulwinter: three winters with no summer between. Wolves chase the sun and the moon and finally catch them. After the end, a new green world rises, and two people who hid through the winter begin again. [2][3]

**The game.** The last auks are frozen into the mountain. You are a giant, a jötunn, and the only one who can reach them. The mountain is a giant too: in the myths the world was made from the body of Ymir, with cliffs from his bones and seas from his blood. [4]

### The powers

| Power | What it does | Where it comes from |
|---|---|---|
| **Raise** | Heaves up a ramp or hill | Ymir's bones, which became the cliffs [4] |
| **Push** | Clears a wall of snow | Hræsvelgr, the giant in eagle form whose wings make the wind [5] |
| **Carve** | Cuts a channel to slide along; frees birds from ice | Auðumbla, the cow who licked Búri out of the ice over three days [6] |
| **Freeze** | Lays a bridge of ice over a gap | Niflheim, the world of cold and mist |

### Others

- **Sköll and Hati**, the wolves, circle your table after the sun and moon. They are the clock: when they catch them, it goes dark. In different tellings the wolf that takes the sun is Sköll or Fenrir. [2]
- **Skaði**, a giantess and goddess of winter and mountains who travels on skis with a bow, is the guide, and a possible link to SnowVR. [7]
- **The ending:** the snow melts, the mountain turns green on your table, and the auks live.

### Tone

A sad true story with a hopeful ending. Auks are funny and lovable. Wolves are thrilling, not scary. The deaths of the real birds are never shown; how much to tell, and when, is an open question.

Respect the sources: say what is myth and what we made up. Norse symbols have been misused by hate groups, so avoid runes and emblems as decoration unless checked.

## How it might play

1. Look at your table and place the mountain.
2. Find a glimmer in the ice and carve gently to free an auk.
3. Auks waddle downhill on their own. They stop at walls, slide on ice, and turn back at gaps.
4. Shape the way: ramp, channel, bridge, or a clear path.
5. Get enough of them to the sea before the wolves catch the sun.

Rules worth keeping from SnowVR:
- **Every power is needed.** Each obstacle has an answer, and ignoring it does not work.
- **Levels must play differently,** not only look different.
- **Never punish harshly.** A bird that falls tumbles, shakes itself off and tries again.
- **Powers answer at once,** on the pull or pinch, not on release.

You mostly stay still while the world stays fixed to your room, so motion sickness should be far less of a problem than in SnowVR.

## Is it possible?

In the Quest browser, by its documentation: [8][9]

- Showing your real room behind the game (`immersive-ar`)
- Finding flat surfaces such as tables (`plane-detection`; results can take 2 to 3 seconds)
- Remembering where the mountain was between visits (persistent anchors)
- Bare hands

SnowVR's library, `@react-three/xr` 6, already includes AR sessions, planes, anchors, hit testing and hands. SnowVR has them switched off.

**Not proven:** how fast our snow runs in AR on a real Quest 3; how good shaping snow with bare hands feels, with nothing to touch; how well the mountain hides behind real hands. Controllers give a buzz and are more precise, so support both, and try both early.

## What SnowVR gives us

Code: `/ai/github/SnowVR`, https://github.com/boxwrench/SnowVR (MIT). Play: https://boxwrench.github.io/SnowVR/. Version 0.4.0. React 19, Three.js 0.165, React Three Fiber 9. Read `docs/ARCHITECTURE.md` first.

| Reuse | Where | What must change |
|---|---|---|
| Snow that moves, slides and settles | `src/snow/` | Built for a 120 m window that scrolls with a rider. Here it is one fixed mountain about a metre wide |
| Look of the snow and ice | `src/snow/SnowMaterial.ts` and the `*Chunk.ts` files | Grain, sparkle and shadows need retuning for table size; no sky or fog |
| Shapes of the four powers | `snowShape.ts`, `ShapeQueue.ts`, `src/powers/Caster.ts` | Aim with a hand at close range, not ahead of a rider |
| Knowing the snow's height in game rules | `RideableDeformationField.ts` | Auks walk on it; it already matches what is seen |
| Penguins | `src/penguins/` | They follow a rider's trail today. Finding their own way is **new** |
| Sound system | `src/audio/` | New music and sounds |
| Stars and saving | `src/quests/`, `src/levels/progress.ts` | New goals |

Do not expect to reuse the rider physics, chase camera, courses or tricks.

**Suggested trick:** keep the simulation in its present metres and shrink the whole mountain when drawing it, so the tuned snow behaves the same. 120 m shown at 1:100 is 1.2 m. Test this first.

## New and hard

1. Auks that find their way over snow that keeps changing, predictably enough to plan around.
2. Snow that feels good to shape by hand.
3. Holding frame rate in AR with two eyes, soft snow and many birds.
4. Edges: how the mountain ends on a table without looking like a cut-off block.
5. Puzzles with more than one answer that cannot be broken by piling up snow.

## The first test

One question: **does it feel magical to reshape a small snowy mountain on your own table?**

- One mountain, placed on a real table in AR
- All four powers, with hands and with controllers
- Five auks (stand-ins are fine) walking downhill to a goal
- No story, menus, levels or wolves

It passes if it holds 72 frames a second on a real Quest 3, the mountain stays put when you walk around it, and we both want another go. If not, fix that or stop before building more.

It also needs an ordinary-screen mode, so it can be tried and tested without a headset.

## After that, if it works

1. Auks that find their way, and freeing them from the ice
2. Three small levels, each about one power
3. The wolves and the sun
4. Story, Skaði and the ending
5. A level builder

## Open questions

1. **What should you feel most, looking down at the mountain: cozy, clever, or epic?** This decides the most, so answer it first.
2. Is Norse right, and are great auks right, or should they stay penguins?
3. 90s style like SnowVR, or its own look? (Carved wood, woven cloth and northern lights would suit the myths.)
4. How much of the auks' true story is told, and to what age?
5. Hands first, or controllers first?
6. Its own project, or a bonus mode in SnowVR?
7. Must it also be playable without a headset?

## How I like to work

- Plain language, short updates. I am often on my phone.
- Show me pictures of characters and places before building them.
- Ask before anything goes live.
- I test in the headset and report how it feels. Say plainly what has not been tried on a real Quest.

## Sources

The myths come mainly from the *Prose Edda* and *Poetic Edda*. These are summaries; read a translation before writing story text. The Niflheim entry was not checked.

1. Great auk: https://en.wikipedia.org/wiki/Great_auk
2. Ragnarök, the wolves and the sun: https://en.wikipedia.org/wiki/Ragnar%C3%B6k and Fimbulwinter: https://en.wikipedia.org/wiki/Fimbulwinter
3. The survivors, Líf and Lífþrasir: https://en.wikipedia.org/wiki/L%C3%ADf_and_L%C3%ADf%C3%BErasir
4. Ymir: https://en.wikipedia.org/wiki/Ymir
5. Hræsvelgr: https://en.wikipedia.org/wiki/Hr%C3%A6svelgr
6. Auðumbla: https://en.wikipedia.org/wiki/Au%C3%B0umbla
7. Skaði: https://en.wikipedia.org/wiki/Ska%C3%B0i
8. Mixed reality in the Quest browser: https://developers.meta.com/horizon/documentation/web/webxr-mixed-reality/
9. Quest browser features, including hands: https://en.wikipedia.org/wiki/Meta_Quest_Browser
