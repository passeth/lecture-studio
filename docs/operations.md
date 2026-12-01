# 운영 팁 · Operations

## 시간과 비용 감각 · Rough numbers
| 단계 | 15분 영상 한 편 | 메모 |
|---|---|---|
| TTS (ElevenLabs) | 5,000~5,500자 | 요금은 글자 수 기준. 캐시되므로 원고를 고친 장면만 다시 만든다 |
| TTS (macOS say / none) | 0원 | 테스트·초안용 |
| 렌더 (1080p30) | 27,000 프레임 | 헤드리스 Chrome 한 개 ≈ 8~12 fps. 4~6개 병렬이면 10~15분 |
| 오디오·mux·QA | 1분 미만 | |
| 슬라이드 묶음 | 수십 초 | 장면별 mp3 + 같은 무대 |

예제 H01(2분 53초): say TTS 약 70초, 4개 병렬 렌더 약 2~3분(M 시리즈 Mac).

## 단계별로 끊어서 돌리기 · Run in pieces
```bash
L="node bin/lecture-studio.mjs"
$L build my-course E03 --to stills       # 원고·음성·타이밍·무대·스틸 → stills 확인
$L build my-course E03 --from render     # 렌더 → 오디오 → mux → QA → 슬라이드
$L tts my-course E03 --force-tts         # 음성만 다시
```
원고를 고치면 `script` → `tts`(바뀐 장면만 다시 합성) → `cues` → `stage` 순서로 다시 돌린다. 비주얼 명세만 고쳤으면 `stage` 부터.

## 분산 렌더: TTS는 한 곳, 렌더는 여러 컴퓨터 · Distributed rendering
음성 파일과 타이밍(cues)은 영상·슬라이드 전부의 기준이라 **한 컴퓨터에서만** 만든다. 그림 렌더는 cues만 있으면 어디서나 똑같이 나온다(결정적 렌더).

```bash
# 컴퓨터 A (TTS 담당)
$L build my-course E07 --to stage
$L pack my-course E07                    # → my-course/out/e07_job.tgz (수 MB, 음성 없음)

# 컴퓨터 B, C … (Node 22 + Chrome + ffmpeg, 코스 폴더 없어도 됨)
node bin/lecture-studio.mjs render-job e07_job.tgz --chunks 6   # → e07_render.tgz

# 다시 컴퓨터 A
$L unpack my-course E07 e07_render.tgz
$L build my-course E07 --from audio      # 오디오 → mux → QA → 슬라이드
```
- 같은 저장소 버전(엔진)을 쓰는 게 안전하다. 잡 파일에 엔진 kit이 들어 있어 버전 차이는 나지 않지만, Chrome 버전이 크게 다르면 글꼴 렌더링이 아주 조금 달라질 수 있다.
- 편을 나눠 주는 게 가장 단순하다: B는 E07–E09, C는 E10–E12.
- 윈도우에서는 `tar` 가 기본 포함(Windows 10 이상). 경로는 `\` 대신 `/` 써도 된다.

## 품질 확인 · QA
- `stills` 를 꼭 먼저 본다: 장면마다 70% 시점 한 장. 글자 겹침, 빈 카드, kw가 늦게 뜨는 곳을 여기서 잡는다.
- `stage` 단계가 "kw not found" 경고를 내면 내레이션에 그 단어가 없다는 뜻(→ 균등 배치로 대체됨).
- QA 기준: 길이 = cues ±0.25초, 1920×1080, 통합 음량 −14 LUFS ±1.5, 피크 ≤ −0.8 dBFS. 결과 `build/<id>/qa.json`, 확인 프레임 `out/<id>-frames/`.
- 슬라이드는 `verify-slides` 로 장면 넘김·음성·노트·확인 문제 채점·목록·휴대폰 가로 화면을 자동 확인(스크린샷 `build/<id>/verify/`).

## 공개 · Publishing
- `site/` 폴더 전체가 정적 사이트다. GitHub Pages, Netlify, Cloudflare Pages, S3 어디든 그대로 올린다(서버 코드 없음).
- 영상은 유튜브에: `upload` 명령이 제목·설명·챕터 텍스트를 만든다. 노트 frontmatter `video:` 에 유튜브 주소를 적고 `slides` 를 다시 돌리면 슬라이드 아래 패널이 유튜브 임베드로 바뀐다(로컬 mp4 대신).
- 사이트 용량을 줄이려면 `course.json → slides.embedVideo: false`.
- 영상 파일을 사이트에 넣지 않고 외부 주소로 보여 주려면 `course.json → slides.videoUrl` (예: 릴리스 첨부 mp4, `{id}` 는 편 id로 바뀜). 유튜브 주소는 노트 `video:` 쪽이 우선.

### GitHub Pages로 데모 공개 (이 저장소의 데모가 이렇게 올라가 있어요)
```bash
node bin/lecture-studio.mjs build my-course E01 --tts elevenlabs        # site/ 생성
node bin/lecture-studio.mjs verify-slides my-course E01                 # 로컬 점검
cd my-course/site && git init -b gh-pages && touch .nojekyll && git add -A && git commit -m "deploy"
git push -f https://github.com/<you>/<repo>.git gh-pages                # 저장소 Settings → Pages → gh-pages / (root)
node bin/lecture-studio.mjs verify-slides my-course E01 --url https://<you>.github.io/<repo>/   # 배포본 점검
```
`site/` 는 상대 경로만 써서 하위 경로(`/<repo>/`)에서도 그대로 동작해요.

## 문제 해결 · Troubleshooting
| 증상 | 확인 |
|---|---|
| `Chrome not found` | `CHROME_PATH=/path/to/chrome` |
| say에서 한국어가 안 나옴 | 시스템 설정 → 손쉬운 사용 → 읽기 및 말하기 → 시스템 음성에서 Yuna 내려받기 |
| 글꼴이 다르게 보임 | `engine/fonts/` 파일이 있는지. 없으면 시스템 한글 글꼴로 대체됨 |
| 렌더가 느림 | `--chunks` 를 CPU 코어 절반 정도로. 다른 Chrome 창이 많으면 줄이기 |
| 자막에 "엘엘엠"이 그대로 | `course.json → captionFix` 에 `"엘엘엠": "LLM"` 추가 후 `cues` 부터 |
| 슬라이드에서 소리가 안 남 | 파일로 열지 말고 `serve` 로 연 뒤 "시작하기"를 눌러야 함(브라우저 자동재생 정책) |
