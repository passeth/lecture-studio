# images/ — optional illustrations · 선택: 이미지 생성

**기본은 벡터만이에요(이미지 생성 0장, 비용 0원).** 엔진의 레이아웃·도식·점 진행자만으로 영상과 슬라이드가 완성돼요. 특정 장면에 오브젝트 그림 한두 장이 꼭 필요할 때만 쓰세요.

By default nothing here runs: every scene is drawn as vectors. Use these adapters only when a scene really needs an object illustration.

## 쓰는 법 · How
1. 그림을 코스 폴더 `art/` 에 PNG로 둔다(투명 배경 권장).
2. 비주얼 명세의 장면에 `art` 를 적는다:
   ```js
   { id: 'L05', layout: 'router_hub', …, art: [{ src: 'toolbox.png', x: 1380, y: 520, w: 360, h: 300, kw: '도구' }] }
   ```
3. `stage` / `slides` 단계가 `art/` 를 함께 가져간다.

## 어댑터 · Adapters

| 파일 | 무엇 | 필요한 것 |
|---|---|---|
| `gemini.mjs` | Google Gemini 이미지 모델(“Nano Banana”, 기본 `gemini-2.5-flash-image`)로 한 장 생성 | `GEMINI_API_KEY` 환경변수 |
| `comfyui.mjs` | ComfyUI 워크플로(API 형식 JSON) 한 번 실행, 첫 이미지 저장 | 실행 중인 ComfyUI(`COMFY_HOST`, 기본 `http://127.0.0.1:8188`), Comfy.org 유료 API 노드를 쓰면 `COMFY_API_KEY` |
| `chroma.mjs` | 단색 배경(기본 `#9BA2AA`)을 투명으로(ffmpeg colorkey) | ffmpeg |

```bash
# Gemini: 투명 컷아웃 한 장
GEMINI_API_KEY=… node images/gemini.mjs --prompt "glossy 3D toolbox with three tools, soft studio light" --out my-course/art/toolbox.png --cutout

# ComfyUI: 워크플로 JSON 안에 "__PROMPT__", "__SEED__" 자리표시자를 넣어 두고
node images/comfyui.mjs --workflow my_flux_api.json --prompt "paper airplane, isometric" --out my-course/art/plane.png --seed 11 --cutout
```

`--cutout` 은 프롬프트에 "단색 회색 배경, 글자·로고·그림자 없음"을 덧붙이고, 받은 그림의 배경을 지워요.

## 원칙 · Rules
- 원본 강의의 슬라이드·사진·로고를 입력 이미지로 넣지 않는다(새로 그리는 것이 원칙, `docs/copyright.md`).
- 실존 인물(강사 포함)의 얼굴을 만들지 않는다. 사람이 필요하면 점 진행자나 이름 라벨.
- 생성 그림을 썼다면 유튜브 업로드 때 "합성 콘텐츠"에 표시한다.
- 키는 환경변수로만. `course.json`·저장소에 넣지 않는다.
