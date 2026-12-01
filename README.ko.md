# lecture-studio

**강의 하나 → 한국어 설명 영상 + 장면 단위 슬라이드 웹 + 확인 문제가 채점되는 학습 노트.**
Claude Code, Codex, Antigravity처럼 셸을 쓸 수 있는 에이전트라면 어디서나 돌아가는 스킬이에요. 설치할 패키지가 없어요(Node 표준 기능만).

[English README](README.md) · [SKILL.md](SKILL.md)(에이전트가 읽는 지침) · MIT

| 영상: 장면마다 모션, 말하는 순간 요소가 등장 | | |
|---|---|---|
| ![오프닝](examples/hello-agent/frames/h01_opening.jpg) | ![루프](examples/hello-agent/frames/h01_loop.jpg) | ![궤적](examples/hello-agent/frames/h01_trace.jpg) |
| ![차트](examples/hello-agent/frames/h01_chart.jpg) | ![코드](examples/hello-agent/frames/h01_code.jpg) | ![엔드카드](examples/hello-agent/frames/h01_endcard.jpg) |

| 슬라이드 웹: 아래 패널에서 확인 문제 채점 | 강의 목록·위치 표시 | 휴대폰 가로 |
|---|---|---|
| ![퀴즈](docs/images/slides_5_quiz.jpg) | ![목록](docs/images/slides_7_list.jpg) | ![휴대폰](docs/images/slides_9_phone_landscape.jpg) |

*`examples/hello-agent`(새로 쓴 3분짜리 예제)를 macOS 무료 음성(say)으로 만든 결과에서 뽑은 화면이에요.*

## 강의마다 나오는 것
- **설명 영상** — 1920×1080 30fps, 15~20분(길이 자유). 장면마다 벡터로 그린 "방" 하나, 요소는 그 단어를 말하는 순간 등장, 어절 단위 자막, 점(Dot) 캐릭터 진행자, 오프닝·엔드카드에만 잔잔한 음악, −14 LUFS.
- **슬라이드 웹** — 영상과 **같은 무대**를 장면 하나씩, 장면마다 자기 음성으로 재생. 이전/다음·스와이프·키보드, 자막 켜기/끄기, 자동 넘김, 위치 표시(강의 n/N · 세션 n/N · 장면 n/N), 이전/다음 강의, 오른쪽 목록(이 영상의 장면 + 전체 강의), 아래 패널(**노트 · 영상 · 확인 문제(객관식 바로 채점) · 출처**), 휴대폰 가로에서 화면 꽉 채움. 정적 파일이라 어디든 올리면 끝.
- **세션 노트** — 목표, 핵심 정리, 용어 사전, 확인 문제, 출처(마크다운, 슬라이드 패널에도 들어감).
- **유튜브 텍스트** — 제목, 설명, 장면 시각으로 만든 챕터.

## 30초 빠른 시작
필요한 것: **Node 22 이상**, **ffmpeg**, **Google Chrome**(또는 Chromium). `npm install` 없음.

```bash
git clone https://github.com/passeth/lecture-studio && cd lecture-studio
node bin/lecture-studio.mjs doctor
node bin/lecture-studio.mjs build examples/hello-agent H01 --tts say     # macOS. 윈도우·리눅스는 --tts none
node bin/lecture-studio.mjs serve examples/hello-agent                   # http://localhost:8080/h01/ 열기
```
결과: `examples/hello-agent/out/h01.mp4`(약 2분 53초)와 `examples/hello-agent/site/` 슬라이드 사이트. M 시리즈 Mac에서 전체 3~4분.

슬라이드 자동 점검(장면·음성·노트·채점·목록·휴대폰 화면):
```bash
node bin/lecture-studio.mjs verify-slides examples/hello-agent H01
```

## 내 강의로 만들기
```bash
node bin/lecture-studio.mjs init my-course        # course.json, curriculum.md, 폴더
```
그다음 에이전트에게 **SKILL.md 를 따라 하라**고 시키면 돼요: 원본 수집 → 강의 정리 → 커리큘럼 → 노트·원고·비주얼 명세 → 영상 렌더 → 슬라이드 웹 → QA → 공개. 단계마다 입력·출력·확인 기준이 있어요. 형식은 `templates/`, 비주얼 명세 레퍼런스는 `engine/LAYOUTS.md`.

음성(TTS) 고르기 (`--tts` 또는 `course.json → tts.engine`):

| 엔진 | 필요한 것 | 메모 |
|---|---|---|
| `elevenlabs` | `ELEVENLABS_API_KEY`, course.json에 내 `voiceId` | 자연스러운 음성 + 글자 타임스탬프(자막 싱크 가장 정확) |
| `openai` | `OPENAI_API_KEY` | 타이밍은 소리에서 추정 |
| `say` | macOS | 무료·오프라인, 전체 흐름 테스트용 |
| `none` | — | 무음 + 자연스러운 읽기 길이, 자막만 |

키는 **환경변수로만** 넣어요. 클론한 음성 id 같은 개인 값은 저장소에 올리지 마세요(예시값은 `YOUR_VOICE_ID`).

## 원칙
- 원본 강의는 **구조만** 참고하고 그림은 전부 새로 그려요. 원본 슬라이드 이미지·로고·강사 사진 금지, 원본 링크는 항상, 원본 PDF·자막·영상 재배포 금지 → [docs/copyright.md](docs/copyright.md)
- 공개 전 `node tools/check_public.mjs .` 로 키·개인 경로 0건 확인.
- 결정적 렌더: 같은 타이밍이면 어느 컴퓨터에서든 같은 프레임 → TTS는 한 곳, 렌더는 여러 컴퓨터 → [docs/operations.md](docs/operations.md)
- 에이전트별 팁 → [docs/agents.md](docs/agents.md)

## 한계 (v0.1)
- 슬라이드 플레이어 UI 문구와 기본 라벨은 한국어예요.
- `say`/`openai`/`none` 은 글자 타이밍을 소리에서 추정해요(자막이 거의 맞지만 어절 단위로 정확하진 않음). ElevenLabs는 정확.
- 렌더는 헤드리스 Chrome 프레임 캡처라 Chrome 하나당 초당 8~12프레임. 긴 시리즈는 `--chunks` 나 여러 컴퓨터로.
- 레이아웃 12종이 흔한 강의 도식을 덮지만, 아주 특별한 그림은 레이아웃을 새로 만들어야 해요(`engine/MOTION_GRAMMAR.md`).

라이선스: MIT. 폰트: SIL OFL 1.1 (`engine/fonts/`).
