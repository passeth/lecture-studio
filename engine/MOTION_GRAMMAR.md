# Motion grammar · 모션 문법

The engine is built on one rule: **every pixel is a pure function of time**. `window.__seek(t)` runs all frame updaters for time `t` — no CSS animations, timers or `requestAnimationFrame` loops. That is what lets the same page become a frame-exact video (headless Chrome, 30 fps) *and* a live slide that can jump to any scene.

## Beats come from the voice
- Scene `start` / `vo` (voice start) / `adur` (voice length) come from the TTS audio (`build/<id>/cues.json`).
- An element's entrance is tied to a spoken word (`kw`), a fraction of the voice (`at`) or spread evenly. Items land every 3–6 seconds, in step with the sentences — the picture never runs ahead of the narration.
- Captions rise word by word on the same word timestamps.

## Entrances (stage_kit.js)
| helper | feel | use for |
|---|---|---|
| `animPop(el, t0, dur, dy, 'bouncy', s0)` | spring up from below with a small overshoot | cards, pills, list rows |
| `animReveal(el, t0, dur, dx, dy, 'reveal'|'surface')` | quick fade-slide that settles long | headings, sub lines, code lines |
| `animDrop(el, t0, …)` | falls in and lands | weights, "heavy" objects |
| `animDraw(path, t0, dur, 'camera')` | stroke draws on | connectors, rings, chart lines, underlines |
| `animType(el, text, t0, dur)` | typewriter | terminal output |
| `controlRoom(room, t0, t1, { irisIn, irisOut })` | hard cut, optional circular iris | scene changes |

## Easing dictionary
`camera` (0.62,0,0.22,1) for moves and draws · `surface` arrive fast, settle long · `reveal` for text · `dive` accelerate into a cut · `exit` small anticipation · `dolly` push-in that breathes back from 1.03 · `rise` overshoot to 1.04 · springs `spring`, `springOut`, `bouncy` (default for pops), `snappy`, `wobble`, `settle` · `steps6` for stepped motion.

## Rooms and rhythm
- One flat-colored room per scene, a floor strip at ~78 %, a soft light in the top-left corner, stepped film grain (6 positions, ~0.9 s).
- Rooms alternate dark and light (theme `cycle`) so consecutive scenes never look alike; the HUD text flips ink ↔ paper with the room.
- 55–70 % of the frame stays empty. One warm "spark" color is reserved for warnings and the host.

## The dot host
- A single vector character for the whole film (opening → every scene → end card), never a photo of a real person.
- It hops (0.45 s parabola) between beat positions, points, underlines, nods, shakes, jumps; 10 expressions, automatic blinking and breathing.
- Before each scene it measures every text box in the room and nudges its beats into free space, so it never covers words.
- `pickHostPlan(episode)` varies opening/end-card motion and expression so neighbouring episodes don't feel copy-pasted.

## Sound follows the picture
The page records `markCut / markPop / markTick` events; the renderer saves them to `<render>.events.json` and the audio step places a soft whoosh on cuts and quiet clicks on pops. Music (a soft pad) sits only under the opening and end card — never under speech.

## Writing new layouts
1. Add `const buildMyLayout = (room, sc, spec, isDark) => { … }` in `lecture_engine.js`, create DOM with `mk()` / `svgIn()` / `svgPath()`, colors only from `PAL` (theme roles).
2. Time every element with `itemTime(sc, i, n, item)` or `cueAt(sc.id, kw)`; animate with the helpers above; `markPop()` on entrances you want to hear.
3. Register it in the `switch (sp.layout)` and document the fields in `LAYOUTS.md`.
4. Check with `lecture-studio stills` before a full render.
