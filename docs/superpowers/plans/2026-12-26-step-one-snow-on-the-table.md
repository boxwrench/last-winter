# Step one: snow on the table — implementation plan

> For agentic workers: REQUIRED SUB-SKILL: superpowers:executing-plans. The owner asked to start at once, so this is built in one session without a separate plan review.

**Goal:** one small mountain on a real table in AR, one power (Raise), the blue room and falling snow, ready for the owner to try on a Quest 3.

**Architecture:** the snow is simulated in a 120-unit square and drawn at 1:120. A GPU copy is what you see; a 257 x 257 CPU copy is what game rules read. Rules (raise stroke, pinch, cold) are plain functions with no rendering. WebXR input is read straight from the frame.

**Tech stack:** React 19, Three.js 0.165, React Three Fiber 9, `@react-three/xr` 6.6, TypeScript, Vite, Vitest, Playwright, IWER.

**Spec:** `docs/superpowers/specs/2026-12-26-first-test-design.md`

## Global constraints

- Never edit `/ai/github/SnowVR`. Nothing goes online. Commits stay local.
- Mountain about 1 m wide, 45 cm high; shrinks to 60 cm on a small table.
- Blue never above 80%. Cold changes take seconds, never a flash.
- Raise answers on the pinch, not on release.
- No runes or emblems. Nothing loads from another site while playing.
- Say plainly what has not been tried on a Quest.

## Review focus

1. Hand tracking drops out mid-pinch: the stroke ends, nothing jumps. (Task 3)
2. No table is detected: the mountain goes at the height of your hand. (Task 4)
3. The same pinch that places the mountain must not also raise snow. (Task 4)
4. Raising again and again in one place: height stays capped, frame rate holds. (Task 2)
5. Leaving AR and coming back: the page and the mountain still work. (Task 4)

## Tasks

### 1. Project and mountain
Files: `package.json`, config, `src/mountain/mountainMap.ts` + test.
Produces `MOUNTAIN_MAP` (RGBA: height, unused, distance inside edge, sea), `MOUNTAIN_SLOPE`, `mountainHeight(x, z)`, `insideEdge(x, z)`.
- [ ] Tests: peak 48 to 58 units; height 0 outside the edge; sea lies flat at the front; edge is not a circle or a square.

### 2. Snow you can raise
Files: `src/snow/*`, `src/rendering/renderTargetState.ts` (from SnowVR, without its scrolling window, brushes and rider).
Produces `SnowShape {x, z, heading, length, width, height, age}`, `ShapeQueue`, `SnowField.getHeight(x, z)`, `SnowBuffer`, `<Snow>`.
- [ ] Tests: applying a shape twice changes nothing; never above the cap; sliding neither makes nor loses snow; a mound settles to 38 degrees or less.
- [ ] Browser test: drawn and walked snow agree within 0.6 units after settling.

### 3. Hands
Files: `src/hands/pinch.ts`, `raiseStroke.ts`, `readHands.ts`, `HandCutout.tsx`.
Produces `isPinching(was, metres)`, `RaiseStroke.begin/move/end`, `readHands(frame, space)`.
- [ ] Tests: pinch closes at 2 cm and opens at 3.5 cm; lifting makes it taller; dragging makes a ramp; it never shrinks; a lost hand ends it.

### 4. The cold room and AR
Files: `src/cold/*`, `src/room/*`, `src/xr/*`, `src/App.tsx`.
- [ ] Tests: cold eases over seconds and tops out at 0.8 blue; a point in a table outline is found; mountain width is clamped to 0.6 to 1 m.
- [ ] Browser test: desktop runs without errors; an emulated AR session starts, places the mountain, raises snow and ends without errors.

### 5. Hand over
- [ ] `npm run validate` and `npm run test:browser` pass; look at screenshots; README says how to try it on the Quest.
- [ ] **Stop. The owner tries it on the Quest 3 before anything else is built.**
