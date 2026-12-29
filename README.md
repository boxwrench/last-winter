# The Last Winter

![A small great auk stands on a snowy miniature mountain, sheltered by a large gloved hand, while a storm winds under the ceiling.](public/hero.jpg)

A mixed-reality rescue game for Quest 3, in the browser. A small snowy mountain sits on your real table, your room turns cold, and something is caught in the ice.

**Play: https://boxwrench.github.io/last-winter/** Open it in the Quest browser and choose **Put it on my table**. It also runs on a computer or phone screen.

![The storm reaching down to a raised hand](docs/style/sky.jpg)

Two chapters can be played from beginning to end. In the first you free Geiri, the last great auk, and see it home to the sea. In the second you win over Skeggi, who would rather you did not.

Design: `docs/superpowers/specs/`. Some snow and rendering code began in SnowVR (MIT). Voice and picture credits are in `CREDITS.md`.

## On a computer

    npm install
    npm run dev

Open http://localhost:5175. Hold on the snow to raise it, drag to draw a ramp, drag the room to look around.

## On a Quest 3, over USB

1. Put the headset on and accept **Allow USB debugging**.
2. With `npm run dev` running: `adb reverse tcp:5175 tcp:5175`
3. In the Quest browser open http://localhost:5175 and choose **Put it on my table**.
4. The mountain appears on the table in front of you. Pinch a ring at its front corner to carry it, or both rings to turn it. It drops onto a table it is close to. Away from the mountain, pinch and throw with the right hand; reach up with the left to call a blizzard, let it drop to raise ice from the floor round the mountain, or pinch it to blow. Aimed at the mountain, wind strips loose snow and a throw freezes what it hits, sea included. The story opens with a bird in the ice: rub it free. The look, sound and feel are written down in `docs/style-library.md`. Sounds live in `public/sounds`; `scripts/prepare-sounds.sh` makes them from raw clips. All names are in `src/story/names.ts`. A controller's trigger works as a pinch. With no room setup on the Quest, stand-in walls 2.4 m away catch the frost. Pinch the snow and lift to raise it; pinch and drag for a ramp.
5. Touch the stones with a fingertip: **Colder**, **Start again**, **Bring here**.

After you leave, the page shows how smoothly it ran.

## Publishing

Every push to `main` runs the rules, types and build on GitHub, then puts the result on the page above. The browser checks need a graphics card, so run them here before pushing.

## Checks

    npm run validate       # rules, types and build
    npm run test:browser   # plays it on a screen and in a pretend Quest, side by side
    BUILT=1 npm run test:browser   # the same, on the finished files in dist

A pretend Quest cannot say how it feels or how fast a real one runs it.
