# The first test: one auk, one mountain, one cold room

Status: **waiting for approval.** December 26, 2026.
Look: `docs/concepts/look.html`. Background: `STARTING-DOCUMENT.md`. This document wins where they differ.

Marked **(you)** = you decided it. Everything else is my proposal.

## Why

A mixed-reality rescue game for you and your daughter. You should care about the birds more than you feel challenged **(you)**. This test asks two questions before we build more:

1. Does it feel magical to reshape a small snowy mountain on your own table?
2. After five minutes, do you care about one small bird?

## What happens, about five minutes

| Moment | What you see | Room |
|---|---|---|
| Arrive | You look at your table and place the mountain. Frost spreads from its foot. A few flakes fall. | Slightly blue |
| A face in the ice | Something glimmers. You rub the ice with a finger and a bird looks back at you. | Bluer |
| Waking | The ice cracks. The bird shakes, looks up at your face and chirps. | Holds |
| The way home | It waddles toward the sea at the mountain's foot. Four places stop it, one per power. | Colder with each one |
| The last stretch | Snow thickens. The bird huddles if you rest a hand near it. | Coldest |
| The thaw | It reaches the sea. Snow melts, the mountain turns green, the blue lifts. | Your own warm room |

The cold follows the story **(you)**. It never follows a clock in this test.

## The bird

The small brave one: always first, never ready. It runs at a gap, stops at the edge, then looks back at you. Big expressive eyes; biology is loose **(you)**. Your daughter can name it: the name lives in one easily changed place, as do its size, speed and habits.

About 6 cm tall on the table, so its face can be read.

**It notices you**
- Its eyes and head follow your head.
- It flinches from a fast hand and leans on a still one.
- It watches snow you move, and celebrates when a way opens.
- Touching it gets a happy reaction. You cannot carry it, or there would be no reason to shape snow.

**It finds its own way**
- It heads for the sea by any route it can walk. It climbs gentle slopes, slides on ice, and stops at walls and gaps.
- When the snow changes it thinks again within half a second.
- With no route, it goes as near as it can, looks at the obstacle, then looks at you. That is the only hint system.
- The same snow always gives the same choice, so you can plan around it.
- It tumbles, shakes itself off and tries again. It is never hurt. Snow landing on it pops it out on top.
- If it is stuck for 20 seconds, it hops back to the last safe place.

## The mountain and the powers

One mountain about a metre wide and 45 cm high, with a round, uneven frosted edge that fades into the table rather than a cut-off block. It shrinks to fit a smaller table, down to 60 cm.

| Obstacle | Power | What you do |
|---|---|---|
| A wall of loose snow | Push | Clear a way through |
| A ledge too high to climb | Raise | Heave up a ramp |
| A gap | Freeze | Draw a bridge of ice |
| A long snowfield too deep to wade | Carve | Cut a channel to slide down |

Each obstacle must stop the bird until it is dealt with. Other clever answers are welcome. No arrangement of snow may leave the bird stuck for good; "Start again" is always available.

**Hands first, controllers also work.** Four carved picture stones sit at the table's front edge, one per power. Touch a stone to choose it, then pinch and move over the snow to use it. It answers when you pinch, not when you let go. Rubbing the ice to free the bird always works, whichever stone is chosen. Controllers use the trigger in the same way, with a buzz. Guessing the power from your hand shape would be prettier but misfires too easily for a first test.

## The cold room

- A blue layer covers the real room **(you)**, from barely there to about 80% at the coldest. Falling snow fills the space around you **(you)**.
- **Your hands stay uncoloured.** The game cuts your hand's shape out of the blue and the mountain, so your real hand is the one warm thing in the scene. That is why the bird leans on it.
- All changes fade over several seconds. No flashes.
- You can always see the room well enough to move safely. If 80% is too dark in the headset, the limit comes down.

Known limits: the blue adds colour but cannot remove it, so bright lamps still glow. Flakes fall in front of furniture, not behind it. The hand cut-out follows tracking and may have a slightly loose edge. With controllers there is no hand cut-out.

## The look

A mix, each style with one job **(you: "a mix in context")**: carved stone for the mountain, bird and power stones; looping wood carving for the wolves, later; manuscript ink for story cards, later. Pale ice, slate and deep blue. Red is kept for the sun and the spark in the bird's eye. No runes or emblems.

You see pictures of the 3D bird and the mountain before they go into the game.

## Sound

Wind that grows with the cold, soft crunches for snow, cracking ice, and a small expressive bird voice. The voice matters as much as the eyes. No music in this test.

## Without a headset

An ordinary browser shows the mountain in a drawn warm room, with the same blue and snow. Mouse to look and shape, keys 1 to 4 for powers. It is for trying and testing, not the real thing.

## Approaches considered

1. **Its own project, borrowing SnowVR's snow. Chosen (you).** Tested snow at once, and SnowVR stays untouched. Later fixes are not shared automatically.
2. A bonus mode in SnowVR. Shares everything, but it is built around a downhill rider, and changes could break it.
3. New snow for the table. Could be faster, but rebuilds what works first. This is the fallback if the borrowed snow is too slow in AR.

## For the builder

**Stack:** SnowVR's: React 19, Three.js 0.165, React Three Fiber 9, `@react-three/xr` 6, TypeScript, Vite, Vitest, Playwright, IWER. Copy code from `/ai/github/SnowVR`; never edit that project.

**Scale:** the simulation keeps its 120-unit square; the drawn mountain is shrunk so 120 units is about 1 m. One texel of the 1024 snow map is then about 1 mm, and one cell of the 257 rules grid about 4 mm. At this scale the bird is about 7 units tall, while SnowVR's shapes were sized for a much smaller rider (a full Raise is 10 long and 6 wide). **The powers must therefore grow**, roughly two to three times, including fixed edge widths in `snowShape.ts`. Keep its TypeScript and GLSL formulas matched.

**Copied nearly whole:** `slide.ts`, `ShapeQueue.ts`, `renderTargetState.ts`, the test style.

**Copied and reworked**
- `SnowDeformationBuffer.ts`, `RideableDeformationField.ts`, `SnowTerrain.tsx`, `SnowMaterial.ts`, `SnowShadowPass.ts`: remove the scrolling window; replace the 257 x 1,281 course map with one square mountain map. Shader noise and sparkle need table-size tuning.
- `snowShape.ts`: resized as above.
- `IceRibbon.ts`: bridges over gaps, resized.
- `xr/store.ts`: AR session, planes, anchors and hands on.

**Written new:** the mountain, `Caster` (SnowVR's aims ahead of a rider), hand and stone input, placement, the room's cold, the hand cut-out, the bird.

**Boundaries:** keep the bird's mind, the story's progress and the power rules free of rendering, so tests can run them. One story value drives blue, snowfall, wind and thaw together.

**Bird route:** suggested as a coarse grid of walkable costs over the rules heights, recalculated when snow changes, with ties broken in a fixed order.

**Placement:** detected table first; if none is found within 3 seconds, or permission is refused, place by hand at any height. Remember the place with a persistent anchor where supported.

**Order of work:** prove the risky part first. Step one is the shrunken snow on a real table in AR, with one power and the blue layer, and its frame rate read on your Quest 3. Nothing else is built until you have tried that.

## Passing

Automatic checks: the bird cannot get home if any one power is missing; it can with all four; random piles of snow never trap it for good; drawn and walked snow agree; no browser errors.

Only you can check, on the Quest 3:
- 72 frames a second, 95% of frames under 13.5 ms.
- The mountain stays put when you walk around it.
- Shaping snow with bare hands feels good.
- You both want another go.
- **Someone talks to the bird, or worries about it.**

If a check fails, fix that or stop before building more. If frame rate fails, reduce in this order: falling snow, shadow detail, sparkle, snow map size; then consider approach 3.

## Not in this test

Wolves, the sun and moon, Skaði, story cards, menus, levels, saved progress, the other four birds, a level builder, and flakes hidden by furniture.

Kept for later: **no bird is ever truly lost (you).** If the wolves catch the sun, birds left behind freeze again, still looking at you, and you can always go back.

## What would make it a failure even if it works

- It is a clever puzzle and nobody cares about the bird.
- The room is gloomy rather than magical.
- A child feels blamed for something happening to the bird.

## Left to the builder

Exact mountain shape, gait and animation, particle counts, shader tuning, file layout. Nothing goes online without asking you.
