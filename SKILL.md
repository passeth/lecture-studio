---
name: lecture-studio
description: Turn a public lecture (slides + transcript) into Korean study material — a 15–20 minute narrated explainer video with motion on every scene, a scene-by-scene slide web (voice + motion per scene, position bar, lecture list, notes / video / graded quiz panel) and a session note. Use when someone wants to re-explain a course, talk or lecture series in Korean as videos, slides and notes, or mentions 강의 정리, 설명 영상, 슬라이드 웹, 확인 문제, 한국어 스터디. Zero-dependency Node toolchain (Node 22+, ffmpeg, Chrome); TTS via ElevenLabs, OpenAI, macOS say or none.
license: MIT
---

# lecture-studio

강의 하나를 → **한국어 설명 영상**(장면마다 모션, 15~20분) + **장면 단위 슬라이드 웹**(장면마다 음성·모션, 위치 표시, 강의 목록, 아래 패널의 노트·영상·확인 문제 채점) + **세션 노트**로 만든다.

Turn one lecture into a **Korean explainer video** (motion on every scene), a **scene-by-scene slide web** (voice and motion per scene, position bar, lecture list, notes / video / graded quiz panel) and a **session note**.

이 저장소 경로를 `$LS` 라고 부른다(예: `~/.claude/skills/lecture-studio`). 모든 명령은 `node $LS/bin/lecture-studio.mjs …`.
`$LS` = path of this repository. Every command is `node $LS/bin/lecture-studio.mjs …` (no npm install).

## 먼저 · Before you start
- `node $LS/bin/lecture-studio.mjs doctor` — Node 22+, ffmpeg, Chrome, TTS 키 확인.
- 코스 폴더 만들기 / create a course folder: `node $LS/bin/lecture-studio.mjs init my-course` → `course.json`, `curriculum.md` 채우기.
- 완성 예시 / worked example: `$LS/examples/hello-agent/` (3분, 9장면). 형식이 헷갈리면 이 폴더를 그대로 따라 한다.
- 원칙 / rules: `$LS/docs/copyright.md` — 원본은 구조만 참고, **그림은 새로 그린다**, 출처 링크, 원본 재배포 금지. 비밀값은 환경변수로만.

## 8단계 · The 8 stages

| # | 단계 · Stage | 입력 · Input | 출력 · Output | 확인 기준 · Done when |
|---|---|---|---|---|
| 1 | 원본 수집 · Collect | 강의 페이지 URL | `source/` (슬라이드 PDF, 자막 `NN_<id>.txt`, 강의 목록), `source/README.md` 매칭표 | 강의마다 슬라이드·자막 짝이 표에 있다. `source/`는 git 제외 |
| 2 | 강의 정리 · Digest | `source/` | `digest/LNN.md` (`templates/DIGEST_SPEC.md`) | 모든 슬라이드 번호가 있고, 도식 설명만으로 다시 그릴 수 있고, 의심 수치가 9절에 있다 |
| 3 | 커리큘럼 · Curriculum | digest 8절(세션 분할) | `curriculum.md` (`templates/CURRICULUM_TEMPLATE.md`) | 강의 → 세션 2~3개, 세션 id(`E01`…)와 흥미로운 가제 |
| 4 | 노트·원고 · Note + script | `digest/LNN.md` | `sessions/<ID>-<slug>.md`, `video/<ID>-narration.md`, `specs/<id>.spec.js` | `script` 명령이 장면 수를 출력, 노트 확인 문제 6~10개(객관식 형식 맞음), 명세의 `kw`가 원고에 있음 |
| 5 | 영상 렌더 · Video | 원고 + 명세 | `out/<id>.mp4` 1920×1080 30fps | `stills` 를 눈으로 확인 후 렌더, QA PASS |
| 6 | 슬라이드 웹 · Slides | build 결과 + 노트 | `site/<id>/`, `site/index.html`, `site/_shared/curriculum.js` | `verify-slides` 전부 ✓ |
| 7 | QA | 영상·슬라이드 | `build/<id>/qa.json`, `out/<id>-frames/`, `build/<id>/verify/` | 길이 ±0.25초, −14 LUFS ±1.5, 피크 ≤ −0.8 dBFS, 스크린샷 확인 |
| 8 | 공개 · Publish | 전부 | 유튜브 업로드 텍스트, 정적 사이트 | `upload` 텍스트 확인, `tools/check_public.mjs` 0건, 출처·비공식 표기 |

### 1. 원본 수집 · Collect sources
- 강의 페이지에서 슬라이드 PDF, 강의 영상 자막(가능하면 수동 자막, 아니면 자동 자막), 읽기 자료 목록을 `source/` 에 모은다.
- 자막 파일 첫 줄: `제목 | 길이(초) | 날짜 | 자막 종류(manual/asr)`. 강의 번호와 영상 번호가 어긋나면(게스트 강연 등) `source/README.md` 에 매칭표.
- 이용 조건을 확인한다. 유료·재배포 금지 강의는 만들지 않는다.

### 2. 강의 정리 · Digest
- `templates/DIGEST_SPEC.md` 를 그대로 따른다. 강의 하나 = 파일 하나. 슬라이드별 정리가 핵심(도식은 다시 그릴 수 있게 구조로).
- 긴 강의는 슬라이드 범위를 나눠 여러 번에 쓴다. 사실을 지어내지 않는다.

### 3. 커리큘럼 · Curriculum
- `curriculum.md` 표: `| 주 | 강의 | 세션 | 제목 |`. 세션 id는 접두어 + 두 자리(`E01`). 슬라이드 사이트의 목록·위치 표시·다음 강의 안내가 이 표에서 나온다.

### 4. 세션 노트 · 영상 원고 · 비주얼 명세 · Note, script, visual spec
- `templates/SESSION_SPEC.md` (규칙), `templates/NOTE_TEMPLATE.md`, `templates/NARRATION_FORMAT.md`.
- 원고: 장면 20~30개(15~20분). 장면마다 `**화면:**` + 점(Dot) 동작 한 줄 + `**내레이션:**`. 숫자·약어는 **읽는 대로**(엘엘엠), 자막 표기는 `course.json → captionFix`.
- 비주얼 명세 `specs/<id>.spec.js`: 장면마다 레이아웃 하나(`engine/LAYOUTS.md`: bubbles_checklist, strip_timeline, bridge_compare, hero_quote, cards_grid, loop_cycle, code_steps, router_hub, trace, chart, data_table, flow_pipeline). 요소마다 `kw`(그 단어를 말할 때 등장) 또는 `at`.
- 확인: `node $LS/bin/lecture-studio.mjs script <course> <ID>` (형식 검사, 장면 수·글자 수).

### 5. 영상 렌더 · Render the video
```bash
L="node $LS/bin/lecture-studio.mjs"
$L build <course> <ID> --to stills --tts say     # 원고 → 음성 → 타이밍 → 무대 → 장면별 스틸
#   build/<id>/stills/*.png 를 직접 본다: 겹친 글자, 빈 카드, 늦게 뜨는 요소, 점이 글자를 가림 → 명세 고치고 `stage` 부터
$L build <course> <ID> --from render --chunks 4  # 렌더(병렬 Chrome) → 오디오 믹스 → mux → QA → 슬라이드
```
- TTS: `--tts elevenlabs`(자연스러운 음성 + 글자 타임스탬프, `ELEVENLABS_API_KEY`, `course.json` 의 `voiceId` — 예시값 `YOUR_VOICE_ID` 를 자기 음성으로), `openai`(`OPENAI_API_KEY`), `say`(macOS 무료 테스트), `none`(무음 + 자막만). 바뀐 장면만 다시 합성된다.
- 이미지 생성은 기본 0장. 꼭 필요할 때만 `images/` (Gemini “Nano Banana”, ComfyUI).
- 여러 컴퓨터: TTS는 한 곳, 렌더는 `pack` → `render-job` → `unpack` (`docs/operations.md`).

### 6. 슬라이드 웹 · Slide web
- 5단계 `build` 가 `slides` 까지 돈다(따로: `$L slides <course> <ID>`). 노트의 목표·핵심 정리·용어·확인 문제·출처가 아래 패널로 들어가고, 객관식은 바로 채점된다.
- 노트 frontmatter `video:` 에 유튜브 주소가 있으면 영상 탭이 유튜브 임베드, 없으면 로컬 mp4.
- `$L serve <course>` → `http://localhost:8080/` (코스 홈), `/<id>/` (슬라이드).

### 7. QA
```bash
$L qa <course> <ID>               # 길이·해상도·LUFS·피크 + 확인 프레임 4장 (build 에 포함)
$L verify-slides <course> <ID>    # 시작·장면 음성·다음/이전·노트·채점·영상·목록·마지막 안내·휴대폰 가로
```
- 프레임(`out/<id>-frames/`)과 슬라이드 스크린샷(`build/<id>/verify/`)을 **직접 열어 본다**. 수치만 보고 끝내지 않는다.
- 사실 확인: 원고의 수치가 digest 범위 안인지, "설명용 예시 수치" 표시가 있는지.

### 8. 공개 · Publish
- `$L upload <course> <ID…>` → `out/upload_<ID>.txt` (제목, 설명, 챕터, 다룬 것, 원본 링크, 해시태그). AI 음성·그림이면 "합성 콘텐츠" 표시.
- `site/` 를 정적 호스팅(GitHub Pages 등)에 올린다(`docs/operations.md`). 배포본도 `verify-slides <course> <ID> --url <주소>` 로 점검. 영상을 올린 뒤 노트에 `video:` 를 적고 `slides` 를 다시 돌리면 유튜브로 바뀐다.
- 공개 전: `node $LS/tools/check_public.mjs <course>` — API 키, 개인 절대경로, 음성 id 0건. `source/`·`digest/` 는 올리지 않는다.

## 명령 요약 · Command summary
`init` · `doctor` · `build <course> <ID> [--tts …] [--chunks N] [--from step] [--to step]` · steps `script tts cues stage stills render audio mux qa slides` · `site` · `serve` · `verify-slides` · `upload` · `pack` / `render-job` / `unpack`. 자세히: `node $LS/bin/lecture-studio.mjs help`.

## 에이전트별 팁 · Agent notes
Claude Code / Codex / Antigravity 에서 돌릴 때: `docs/agents.md`. 긴 렌더는 백그라운드로 돌리고 로그를 본다. 원고·명세를 고칠 땐 해당 장면만.
