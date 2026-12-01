# lecture-studio

[한국어](README.md) | **English**

**One lecture → a Korean explainer video + a scene-by-scene slide web + study notes with a graded quiz.**
Coding agents with a shell (Claude Code, Codex, Antigravity …) read one file, `SKILL.md`, and work through 8 stages. Zero-dependency Node toolchain.

https://github.com/user-attachments/assets/e14c6e17-690a-4628-944b-43fcafee3108

▶ **[Open the demo slides](https://passeth.github.io/lecture-studio/h01/)** — scene navigation, voice, notes and quiz grading in your browser · [course home](https://passeth.github.io/lecture-studio/) · [example video (release v0.1.0)](https://github.com/passeth/lecture-studio/releases/tag/v0.1.0)

## What you get per lecture
| Output | What it is |
|---|---|
| **Explainer video** | 1920×1080, 30 fps, 15–20 min (any length). One vector "room" per scene, elements appear on **the word that names them**, word-by-word captions, a dot character as host, soft pad only under opening and end card, −14 LUFS |
| **Slide web** | The *same* stage, one scene at a time with its own voice clip: position bar (course · session · scene), previous/next lecture, right drawer (scenes + all lectures), bottom sheet (**notes · video · graded quiz · sources**), fills a phone in landscape. Plain static files |
| **Notes · YouTube text** | Goals, key ideas, glossary, quiz, sources (also feeds the slide panel); title, description, chapters |

## Examples
Frames from `examples/hello-agent` (an original 3-minute episode, no source lecture), rendered with the free macOS `say` voice.

| Video: motion on every scene | | |
|---|---|---|
| ![opening](examples/hello-agent/frames/h01_opening.jpg) | ![loop](examples/hello-agent/frames/h01_loop.jpg) | ![trace](examples/hello-agent/frames/h01_trace.jpg) |
| ![chart](examples/hello-agent/frames/h01_chart.jpg) | ![code](examples/hello-agent/frames/h01_code.jpg) | ![end card](examples/hello-agent/frames/h01_endcard.jpg) |

| Slide web: quiz graded in the panel | Course list + position | Phone, landscape |
|---|---|---|
| ![quiz](docs/images/slides_5_quiz.jpg) | ![list](docs/images/slides_7_list.jpg) | ![phone](docs/images/slides_9_phone_landscape.jpg) |

## 30-second quick start
```bash
git clone https://github.com/passeth/lecture-studio && cd lecture-studio
node bin/lecture-studio.mjs doctor
node bin/lecture-studio.mjs build examples/hello-agent H01 --tts say     # macOS; elsewhere use --tts none
node bin/lecture-studio.mjs serve examples/hello-agent                   # open http://localhost:8080/h01/
```
Result: `examples/hello-agent/out/h01.mp4` (≈2:53) and the slide site in `examples/hello-agent/site/`. About 3 minutes on an M-series Mac.

Headless check of the slide page (15 checks: start, scene audio, next/prev, notes, quiz grading, video, lists, phone layout):
```bash
node bin/lecture-studio.mjs verify-slides examples/hello-agent H01
```

## Requirements
- **Node 22+** (no `npm install`)
- **ffmpeg / ffprobe**
- **Google Chrome** or Chromium (`CHROME_PATH` if it lives elsewhere)
- A voice: macOS `say` for testing; ElevenLabs recommended for publishing

## Your own course · 8 stages
```bash
node bin/lecture-studio.mjs init my-course
```
Then tell your agent: **"follow lecture-studio/SKILL.md from stage 1"**.

| # | Stage | Produces | Check |
|---|---|---|---|
| 1 | Collect | `source/` slides, transcripts, lecture list (private) | slide/transcript pairs |
| 2 | Digest | `digest/LNN.md` ([spec](templates/DIGEST_SPEC.md)) | per-slide notes, redrawable diagrams |
| 3 | Curriculum | `curriculum.md` (lecture → 2–3 sessions) | ids and titles |
| 4 | Note + script + visual spec | `sessions/`, `video/`, `specs/` ([session](templates/SESSION_SPEC.md), [script](templates/NARRATION_FORMAT.md), [layouts](engine/LAYOUTS.md)) | `script` step passes |
| 5 | Video | `out/<id>.mp4` | look at stills → render → QA |
| 6 | Slide web | `site/<id>/`, `site/index.html` | `verify-slides` all ✓ |
| 7 | QA | `qa.json`, check frames, screenshots | duration, resolution, −14 LUFS, peak |
| 8 | Publish | YouTube text (`upload`), static site | secrets scan 0, sources credited |

## Voices and images
| `--tts` | needs | notes |
|---|---|---|
| `elevenlabs` | `ELEVENLABS_API_KEY`, your `voiceId` in course.json | natural voice + character timestamps |
| `openai` | `OPENAI_API_KEY` | timing estimated from audio |
| `say` | macOS | free, offline |
| `none` | — | silent track, captions only |

Only changed scenes are re-synthesized. Keys come from environment variables only (placeholder voice id: `YOUR_VOICE_ID`).
Images: **none by default** (vector diagrams). Optional [`images/`](images/README.md) adapters for Gemini ("Nano Banana") and ComfyUI.
Several computers: TTS on one, render anywhere with `pack` → `render-job` → `unpack` ([operations](docs/operations.md)).

## Copyright principles
Use the source lecture for **structure** only and redraw every figure; no source slides, logos or lecturer photos; always link the original and mark the material as unofficial; never redistribute source PDFs, transcripts or videos. Run `node tools/check_public.mjs <dir>` before publishing. See [docs/copyright.md](docs/copyright.md).

## Using it with agents
| Agent | How |
|---|---|
| **Claude Code** | Clone into `~/.claude/skills/lecture-studio/` (or a project's `.claude/skills/`); `SKILL.md` is picked up as a skill. Run long renders in the background and read the log |
| **Codex** | One line in your `AGENTS.md`: "video/slide work follows `lecture-studio/SKILL.md`". If the sandbox blocks the network, finish with `--tts say`/`none` first |
| **Antigravity** | Put the SKILL.md path in workspace rules. With a browser tool, open the served slides; otherwise use `verify-slides` screenshots |

More: [docs/agents.md](docs/agents.md)

## Limits (v0.1)
- Slide-player UI and default labels are Korean.
- `say` / `openai` / `none` timing is estimated from audio; ElevenLabs is exact.
- Rendering screenshots each frame in headless Chrome (~8–12 fps per process); use `--chunks` or more machines.
- Unusual figures need a new layout (`engine/MOTION_GRAMMAR.md`).
- Verified on macOS; Windows/Linux paths are handled in code.

License: MIT · Fonts: SIL OFL 1.1 (`engine/fonts/`)
