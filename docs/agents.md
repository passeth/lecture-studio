# 에이전트로 돌리기 · Running it with coding agents

lecture-studio는 특정 에이전트 플랫폼에 묶여 있지 않아요. 지침은 `SKILL.md` 한 파일, 실행은 `node bin/lecture-studio.mjs` 한 명령이에요. 셸을 쓸 수 있는 에이전트라면 다 돼요.

## Claude Code
- 스킬로 설치: 이 저장소를 `~/.claude/skills/lecture-studio/` 에 클론(또는 프로젝트의 `.claude/skills/`). `SKILL.md` 의 frontmatter(name/description)로 자동 인식된다.
- 또는 그냥 코스 작업 폴더에서 "lecture-studio/SKILL.md 를 읽고 1단계부터 진행해" 라고 시킨다.
- 긴 렌더는 백그라운드로: `node bin/lecture-studio.mjs build … --from render > render.log 2>&1` 를 백그라운드 실행하고 로그를 확인.
- 강의 정리·원고 작성처럼 긴 글은 강의 하나씩 나눠 맡긴다(서브 에이전트를 쓸 수 있다면 강의별로 병렬).

## Codex (CLI / IDE)
- 작업 폴더 루트에 `AGENTS.md` 를 두고 한 줄: "영상·슬라이드 작업은 `lecture-studio/SKILL.md` 를 따른다." Codex는 AGENTS.md를 먼저 읽는다.
- 샌드박스에서 네트워크가 막혀 있으면 TTS(ElevenLabs/OpenAI)와 Gemini는 실패한다 → `--tts say` 또는 `none` 으로 먼저 끝까지 만들고, 음성만 네트워크가 되는 환경에서 다시.
- Chrome 실행이 막힌 샌드박스라면 `CHROME_PATH` 를 지정하거나 렌더만 로컬 터미널에서.

## Antigravity (agy) 등 IDE 에이전트
- 같은 방식: 워크스페이스 규칙(rules)에 SKILL.md 경로를 적어 둔다.
- 브라우저 도구가 있으면 `serve` 로 띄운 슬라이드를 직접 열어 장면 넘김을 눈으로 확인시키면 좋다. 없으면 `verify-slides` 결과와 스크린샷으로 대신.

## 공통 팁
- **단계 끝마다 확인 기준**(SKILL.md 표)을 체크하게 한다. 특히 3·4단계 뒤에 `script` 명령으로 형식을 검사하고, 5단계 전에 `stills` 를 보게 한다.
- 원고·명세를 고칠 때는 해당 장면만 고치게 한다. TTS는 바뀐 장면만 다시 합성되므로 비용이 늘지 않는다.
- 비밀값은 환경변수로만 준다(`ELEVENLABS_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`). 에이전트에게 키를 파일로 쓰게 하지 않는다. 공개 전 `node tools/check_public.mjs <폴더>` 로 키·개인 경로가 없는지 확인.
- 여러 컴퓨터가 있다면: TTS·원고는 한 에이전트, 렌더는 다른 컴퓨터 에이전트에게 `render-job` 만 시킨다(docs/operations.md).
- 에이전트가 사실을 지어내지 않게: "digest와 원본 범위 밖의 사실은 쓰지 말 것, 의심 수치는 '강의에서 말한 수치'로" — SESSION_SPEC에 이미 들어 있다.
