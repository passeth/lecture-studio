# lecture-studio

**Lecture → Korean explainer video + scene-by-scene slide web + study notes with a graded quiz.**
An agent skill for Claude Code, Codex, Antigravity (or any agent with a shell), with a zero-dependency Node toolchain.

[한국어 README](README.ko.md) · [SKILL.md](SKILL.md) (what the agent reads) · MIT

| Video (every scene moves, timed to the voice) | | |
|---|---|---|
| ![opening](examples/hello-agent/frames/h01_opening.jpg) | ![loop](examples/hello-agent/frames/h01_loop.jpg) | ![trace](examples/hello-agent/frames/h01_trace.jpg) |
| ![chart](examples/hello-agent/frames/h01_chart.jpg) | ![code](examples/hello-agent/frames/h01_code.jpg) | ![end card](examples/hello-agent/frames/h01_endcard.jpg) |

| Slide web: quiz graded in the bottom panel | Course list + position | Phone, landscape |
|---|---|---|
| ![quiz](docs/images/slides_5_quiz.jpg) | ![list](docs/images/slides_7_list.jpg) | ![phone](docs/images/slides_9_phone_landscape.jpg) |

*Frames from `examples/hello-agent` (an original 3-minute episode), rendered with the free macOS `say` voice.*

## What you get per lecture
- **Explainer video** — 1920×1080, 30 fps, 15–20 min (any length). One vector "room" per scene, elements appear on the exact word that names them, word-by-word captions, a dot character as host, soft pad only under the opening and end card, −14 LUFS.
- **Slide web** — the *same* stage, played one scene at a time with its own voice clip: dock controls, swipe/keys, captions toggle, auto-advance, position bar (course n/N · session n/N · scene n/N), previous/next lecture, right drawer with every scene and every lecture, bottom sheet with **notes · video · quiz (multiple choice graded instantly) · sources**, fills the screen on phones in landscape. Plain static files.
- **Session note** — goals, key ideas, glossary, quiz, sources (Markdown, also feeds the slide panel).
- **YouTube text** — title, description, chapters from scene times.

## 30-second quick start
Requirements: **Node 22+**, **ffmpeg**, **Google Chrome** (or Chromium). No `npm install`.

```bash
git clone https://github.com/passeth/lecture-studio && cd lecture-studio
node bin/lecture-studio.mjs doctor
node bin/lecture-studio.mjs build examples/hello-agent H01 --tts say     # macOS; elsewhere use --tts none
node bin/lecture-studio.mjs serve examples/hello-agent                   # open http://localhost:8080/h01/
```
Result: `examples/hello-agent/out/h01.mp4` (≈2:53) and the slide site in `examples/hello-agent/site/`. On an M-series Mac the whole build takes about 3–4 minutes.

Check the slide page headlessly (scenes, audio, notes, quiz grading, list, phone layout):
```bash
node bin/lecture-studio.mjs verify-slides examples/hello-agent H01
```

## Your own course
```bash
node bin/lecture-studio.mjs init my-course        # course.json, curriculum.md, folders
```
Then ask your agent to follow **SKILL.md**: collect sources → digest → curriculum → note + narration + visual spec → render → slides → QA → publish. Each stage has inputs, outputs and a done-check. Templates live in `templates/`, the visual-spec reference in `engine/LAYOUTS.md`.

TTS engines (`--tts` or `course.json → tts.engine`):

| engine | needs | notes |
|---|---|---|
| `elevenlabs` | `ELEVENLABS_API_KEY`, your `voiceId` in course.json | natural voice + character timestamps (best caption sync) |
| `openai` | `OPENAI_API_KEY` | timing estimated from audio |
| `say` | macOS | free, offline — for testing the whole pipeline |
| `none` | — | silent track with natural reading length; captions only |

## Repository
```
SKILL.md                 agent instructions (8 stages, inputs/outputs/checks)
bin/lecture-studio.mjs   CLI
templates/               digest / session / narration / note / curriculum / YouTube formats + course scaffold
engine/                  stage.css, stage_kit.js (deterministic seek, easing, captions, dot host),
                         lecture_engine.js (12 layouts), themes.js (bluegreen, sunset, mono), fonts (OFL),
                         LAYOUTS.md, MOTION_GRAMMAR.md
lib/                     Markdown parsers, script/cues/stage steps
tts/                     elevenlabs · openai · say · none adapters
render/                  CDP frame renderer, parallel chunks, audio mix + mux + QA, pack/render-job for other machines
slides/                  player (slide_player, study_panels, lecture_nav), bundle + site builder, server, verifier
images/                  optional: Gemini ("Nano Banana") / ComfyUI adapters, ffmpeg chroma key (default: vector only)
tools/                   make_upload (YouTube text), titles, check_public (secrets / absolute paths scan)
examples/hello-agent/    an original 3-minute episode, end to end
docs/                    copyright principles, operations (distributed render), running with agents
```

## Principles
- The source lecture is a reference for **structure**; every figure is redrawn as vectors. No source slides, logos or lecturer photos; always link the original; never redistribute source PDFs, transcripts or videos. See [docs/copyright.md](docs/copyright.md).
- Secrets only from environment variables. `node tools/check_public.mjs .` before you publish.
- Deterministic: the same cues render the same frames on any machine — TTS once, render anywhere ([docs/operations.md](docs/operations.md)).

## Limits (v0.1)
- UI strings of the slide player and default labels are Korean.
- `say` / `openai` / `none` timing is estimated from the audio (captions are close, not word-exact); ElevenLabs gives exact timestamps.
- Rendering is screenshot-per-frame headless Chrome: ~8–12 fps per Chrome process; use `--chunks` or more computers for long series.
- The layouts cover common lecture diagrams; truly custom figures need a new layout (see `engine/MOTION_GRAMMAR.md`).

License: MIT. Fonts: SIL OFL 1.1 (`engine/fonts/`).
