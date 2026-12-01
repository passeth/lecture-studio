# lecture-studio

**한국어** | [English](README.en.md)

**강의 하나를 → 한국어 설명 영상 + 장면 단위 슬라이드 웹 + 확인 문제가 채점되는 학습 노트로.**
Claude Code · Codex · Antigravity처럼 셸을 쓸 수 있는 에이전트가 `SKILL.md` 하나를 읽고 8단계로 만들어요. 설치할 패키지가 없어요(Node 표준 기능만).

https://github.com/user-attachments/assets/e14c6e17-690a-4628-944b-43fcafee3108

▶ **[데모 슬라이드 보기](https://passeth.github.io/lecture-studio/h01/)** — 장면 넘김·음성·노트·확인 문제 채점을 브라우저에서 바로 · [코스 홈](https://passeth.github.io/lecture-studio/) · [예제 영상 내려받기 (릴리스 v0.1.0)](https://github.com/passeth/lecture-studio/releases/tag/v0.1.0)

## 한눈에 · 무엇을 만드나
강의 하나(슬라이드 + 자막)마다 세 가지가 나와요.

| 결과물 | 내용 |
|---|---|
| **설명 영상** | 1920×1080 30fps, 15~20분(길이 자유). 장면마다 벡터로 그린 "방" 하나, 요소는 **그 단어를 말하는 순간** 등장, 어절 단위 자막, 점(Dot) 캐릭터 진행자, 오프닝·엔드카드에만 잔잔한 음악, −14 LUFS |
| **슬라이드 웹** | 영상과 **같은 무대**를 장면 하나씩, 장면마다 자기 음성으로 재생. 위치 표시(강의·세션·장면), 이전/다음 강의, 오른쪽 목록(장면 + 전체 강의), 아래 패널(**노트 · 영상 · 확인 문제 채점 · 출처**), 휴대폰 가로 꽉 채움. 정적 파일이라 어디든 올리면 끝 |
| **노트 · 유튜브 텍스트** | 목표·핵심 정리·용어 사전·확인 문제·출처가 담긴 노트(슬라이드 패널에도 들어감), 유튜브 제목·설명·챕터 |

## 결과물 예시
`examples/hello-agent`(원작 강의 없이 새로 쓴 3분짜리 예제)를 macOS 무료 음성(say)으로 만든 화면이에요.

| 영상: 장면마다 모션 | | |
|---|---|---|
| ![오프닝](examples/hello-agent/frames/h01_opening.jpg) | ![루프](examples/hello-agent/frames/h01_loop.jpg) | ![궤적](examples/hello-agent/frames/h01_trace.jpg) |
| ![차트](examples/hello-agent/frames/h01_chart.jpg) | ![코드](examples/hello-agent/frames/h01_code.jpg) | ![엔드카드](examples/hello-agent/frames/h01_endcard.jpg) |

| 슬라이드 웹: 확인 문제 채점 | 강의 목록·위치 표시 | 휴대폰 가로 |
|---|---|---|
| ![퀴즈](docs/images/slides_5_quiz.jpg) | ![목록](docs/images/slides_7_list.jpg) | ![휴대폰](docs/images/slides_9_phone_landscape.jpg) |

## 30초 빠른 시작
```bash
git clone https://github.com/passeth/lecture-studio && cd lecture-studio
node bin/lecture-studio.mjs doctor                                       # 준비물 확인
node bin/lecture-studio.mjs build examples/hello-agent H01 --tts say     # macOS. 윈도우·리눅스는 --tts none
node bin/lecture-studio.mjs serve examples/hello-agent                   # http://localhost:8080/h01/
```
결과: `examples/hello-agent/out/h01.mp4`(약 2분 53초)와 `examples/hello-agent/site/` 슬라이드 사이트. M 시리즈 Mac에서 전체 약 3분.

슬라이드 자동 점검(시작·장면 음성·다음/이전·노트·채점·영상·목록·휴대폰 화면 15항목):
```bash
node bin/lecture-studio.mjs verify-slides examples/hello-agent H01
```

## 요구사항
- **Node 22 이상** (`npm install` 필요 없음)
- **ffmpeg / ffprobe**
- **Google Chrome** 또는 Chromium (헤드리스 렌더용, 다른 위치면 `CHROME_PATH`)
- 음성: macOS면 say로 바로 테스트. 공개용은 ElevenLabs 키 권장(아래)

## 내 강의로 만들기 · 8단계
```bash
node bin/lecture-studio.mjs init my-course        # course.json, curriculum.md, 폴더
```
그다음 에이전트에게 **"lecture-studio/SKILL.md 를 따라 1단계부터 진행해"** 라고 시켜요. 단계마다 입력·출력·확인 기준이 있어요.

| # | 단계 | 만드는 것 | 확인 |
|---|---|---|---|
| 1 | 원본 수집 | `source/` 슬라이드 PDF·자막·강의 목록 (비공개) | 강의마다 슬라이드·자막 짝 |
| 2 | 강의 정리 | `digest/LNN.md` ([형식](templates/DIGEST_SPEC.md)) | 슬라이드별 정리, 도식은 다시 그릴 수 있게 |
| 3 | 커리큘럼 | `curriculum.md` (강의 → 세션 2~3개) | 세션 id·가제 |
| 4 | 노트·원고 | `sessions/`, `video/`, `specs/` ([세션 지침](templates/SESSION_SPEC.md), [원고 형식](templates/NARRATION_FORMAT.md), [레이아웃](engine/LAYOUTS.md)) | `script` 명령이 형식 통과 |
| 5 | 영상 렌더 | `out/<id>.mp4` | 스틸 먼저 눈으로 → 렌더 → QA |
| 6 | 슬라이드 웹 | `site/<id>/`, `site/index.html` | `verify-slides` 전부 ✓ |
| 7 | QA | `qa.json`, 확인 프레임, 스크린샷 | 길이·해상도·−14 LUFS·피크 |
| 8 | 공개 | 유튜브 텍스트(`upload`), 정적 사이트 | 비밀값 검사 0건, 출처 표기 |

```bash
L="node bin/lecture-studio.mjs"
$L build my-course E01 --to stills       # 원고 → 음성 → 타이밍 → 무대 → 장면별 스틸 (먼저 보기)
$L build my-course E01 --from render     # 렌더(병렬 Chrome) → 오디오 → mux → QA → 슬라이드
$L upload my-course E01                  # 유튜브 제목·설명·챕터
```

## 음성 · 이미지 선택지
음성(`--tts` 또는 `course.json → tts.engine`)

| 엔진 | 필요한 것 | 메모 |
|---|---|---|
| `elevenlabs` | `ELEVENLABS_API_KEY`, course.json에 내 `voiceId` | 자연스러운 음성 + 글자 타임스탬프(자막 싱크 가장 정확) |
| `openai` | `OPENAI_API_KEY` | 타이밍은 소리에서 추정 |
| `say` | macOS | 무료·오프라인, 전체 흐름 테스트용 |
| `none` | — | 무음 + 자연스러운 읽기 길이, 자막만 |

바뀐 장면만 다시 합성돼서 원고를 고쳐도 비용이 늘지 않아요. 키는 **환경변수로만**, 클론 음성 id 같은 개인 값은 저장소에 올리지 마세요(예시값 `YOUR_VOICE_ID`).

이미지: **기본은 0장**(전부 벡터 도식). 특정 장면에 오브젝트 그림이 꼭 필요할 때만 [`images/`](images/README.md)의 Gemini("Nano Banana", `GEMINI_API_KEY`)나 ComfyUI 어댑터로 한두 장.

여러 컴퓨터가 있으면 TTS는 한 곳, 렌더는 `pack` → `render-job` → `unpack` 으로 나눠요([운영 팁](docs/operations.md)).

## 저작권 원칙
- 원본 강의는 **구조만** 참고하고 그림은 전부 새로 그려요. 원본 슬라이드 이미지·로고·강사 사진을 쓰지 않아요(강사는 이름 라벨만).
- 노트·설명란·엔드카드에 원본 링크와 "비공식 학습 자료" 표기를 항상 넣어요.
- 원본 PDF·자막·영상은 `source/`에만 두고 **재배포하지 않아요**. 강의 정리(`digest/`)도 내부용.
- 공개 전 `node tools/check_public.mjs <폴더>` 로 키·개인 경로 0건 확인. 자세히: [docs/copyright.md](docs/copyright.md)

## 에이전트별 쓰는 법
| 에이전트 | 쓰는 법 |
|---|---|
| **Claude Code** | 저장소를 `~/.claude/skills/lecture-studio/`(또는 프로젝트 `.claude/skills/`)에 클론하면 `SKILL.md`가 스킬로 인식돼요. "강의를 한국어 설명 영상으로 만들어 줘"처럼 말하거나 SKILL.md를 따르라고 시켜요. 긴 렌더는 백그라운드로 돌리고 로그를 보게 해요 |
| **Codex** | 작업 폴더 `AGENTS.md`에 한 줄: "영상·슬라이드 작업은 `lecture-studio/SKILL.md`를 따른다". 샌드박스에서 네트워크가 막히면 `--tts say`/`none`으로 먼저 끝까지 만들고 음성만 나중에 |
| **Antigravity** | 워크스페이스 규칙(rules)에 SKILL.md 경로를 적어요. 브라우저 도구가 있으면 `serve`로 띄운 슬라이드를 직접 열어 확인시키고, 없으면 `verify-slides` 스크린샷으로 |

공통: 단계 끝마다 확인 기준을 체크, 원고·명세는 해당 장면만 고치기, 키는 환경변수로. 자세히: [docs/agents.md](docs/agents.md)

## 저장소 구성
```
SKILL.md                 에이전트 지침 (8단계, 입력·출력·확인 기준)
bin/lecture-studio.mjs   CLI (init, doctor, build, 단계별 명령, site, serve, verify-slides, upload, pack …)
templates/               강의 정리·세션·원고·노트·커리큘럼·유튜브 형식 + 코스 폴더 뼈대
engine/                  무대(stage_kit.js: 결정적 시크·이징·자막·점 진행자), lecture_engine.js(레이아웃 12종),
                         themes.js(bluegreen · sunset · mono), 폰트(OFL), LAYOUTS.md, MOTION_GRAMMAR.md
lib/ tts/ render/        파서, 원고·타이밍·무대 단계, 음성 어댑터, CDP 렌더러(병렬), 오디오·mux·QA, 분산 렌더
slides/                  플레이어(슬라이드·패널·강의 이동), 묶음·사이트 빌더, 서버, 자동 점검
images/                  선택: Gemini / ComfyUI 어댑터, 배경 지우기
tools/                   유튜브 텍스트, 챕터 제목, 공개 전 비밀값 검사
examples/hello-agent/    새로 쓴 3분 예제 한 편 (8단계 파일 전부)
docs/                    저작권 원칙, 운영 팁(분산 렌더·Pages 배포), 에이전트별 팁
```

## 한계 (v0.1)
- 슬라이드 플레이어 UI 문구와 기본 라벨은 한국어예요.
- say·OpenAI·none 은 글자 타이밍을 소리에서 추정해요(자막이 어절 단위로 정확하진 않음). ElevenLabs는 정확.
- 렌더는 헤드리스 Chrome 프레임 캡처라 Chrome 하나당 초당 8~12프레임. 긴 시리즈는 `--chunks`나 여러 컴퓨터로.
- 레이아웃 12종 밖의 특별한 도식은 새 레이아웃이 필요해요([MOTION_GRAMMAR.md](engine/MOTION_GRAMMAR.md)).
- 실제 실행 검증은 macOS에서 했어요(윈도우·리눅스 경로는 코드로 처리).

라이선스: MIT · 폰트: SIL OFL 1.1 (`engine/fonts/`)
