# examples/hello-agent — 처음부터 끝까지 한 편

원작 강의 없이 새로 쓴 3분짜리 예제예요. 8단계가 각각 어떤 파일을 남기는지 보여 줘요.

| 단계 | 파일 |
|---|---|
| 1 원본 수집 | `source/outline.md` (실제 코스에선 비공개 PDF·자막) |
| 2 강의 정리 | `digest/L01.md` |
| 3 커리큘럼 | `curriculum.md` |
| 4 노트·원고 | `sessions/H01-agent-loop.md`, `video/H01-narration.md`, `specs/h01.spec.js` |
| 5 영상 | `out/h01.mp4` (생성됨) |
| 6 슬라이드 웹 | `site/h01/` (생성됨) |
| 7 QA | `build/h01/qa.json`, `build/h01/verify/` (생성됨) |
| 8 공개 | `out/upload_H01.txt` (생성됨) |

```bash
# 저장소 루트에서
node bin/lecture-studio.mjs build examples/hello-agent H01 --tts say    # macOS (윈도우·리눅스는 --tts none)
node bin/lecture-studio.mjs verify-slides examples/hello-agent H01
node bin/lecture-studio.mjs serve examples/hello-agent                  # http://localhost:8080/h01/
```

`frames/` 는 이 예제를 macOS say 음성으로 렌더한 영상에서 뽑은 장면이에요.

| | |
|---|---|
| ![opening](frames/h01_opening.jpg) | ![loop](frames/h01_loop.jpg) |
| ![trace](frames/h01_trace.jpg) | ![chart](frames/h01_chart.jpg) |
| ![code](frames/h01_code.jpg) | ![endcard](frames/h01_endcard.jpg) |
