# 세션 작성 지침 (노트 + 영상 원고) · Session spec

강의 정리(`digest/LNN.md`)로 **세션** 하나(15~20분 설명 영상 + 장면 단위 슬라이드 + 노트)를 만든다. 다른 사람과 같이 볼 공개 자료이므로 품질이 높아야 한다.

From a lecture digest, write one **session**: a 15–20 minute explainer video, the matching scene-by-scene slides, and a study note.

## 세션 번호 · Session ids
- 접두어 한 글자 + 두 자리 숫자: `E01`, `E02` … (코스마다 접두어를 정한다. 예제는 `H01`). 강의 하나 = 세션 2~3개.
- 커리큘럼 표(`curriculum.md`)의 세션 칸과 같은 id를 쓴다.

## 입력 · Inputs
- `digest/LNN.md` — 사실의 기준(슬라이드 번호·자막 타임스탬프 포함)
- 형식: `templates/NOTE_TEMPLATE.md`, `templates/NARRATION_FORMAT.md`, 예제 `examples/hello-agent/`

## 출력 · Outputs (세션마다 두 파일)
1. `sessions/<ID>-<slug>.md` — 학습 노트 (`NOTE_TEMPLATE.md` 형식)
   - frontmatter: id, lecture, title, minutes, source_slides, source_video(원본 링크 + 시작 타임스탬프), video(우리 영상 링크, 나중에), status
   - 오늘의 목표 / 핵심 정리(### 번호 매긴 개념, 그림 설명 포함) / 원본 슬라이드 지도(표) / 강의에서 건질 말(타임스탬프) / 용어 사전(표) / 확인 문제 6~10개(정답·해설은 `<details>`) / 읽기 자료 안내 / 실무 관점 / 다음 세션 예고 / 출처
2. `video/<ID>-narration.md` — 설명 영상 원고 (`NARRATION_FORMAT.md` 형식)
   - 목표 길이 **15~20분, 장면 20~30개**. 짧은 시리즈라면 3~10분, 장면 8~15개.
   - 장면마다 `**화면:**`(무엇을 어떻게 그리고 움직일지, 원본 슬라이드 몇 번의 도식을 우리 스타일로 **새로 그리는지**) + 진행자 점(Dot)의 동작 한 줄 + `**내레이션:**`(말하듯이, 존댓말, 짧은 문장).

## 원칙 · Rules
- 사실은 digest와 원본 범위 안에서만. 의심스러운 수치(digest 9절)는 쓰지 않거나 "강의에서 말한 수치"로 표시.
- **그림은 새로 그린다.** 원본 슬라이드 이미지·논문 스캔·로고·리더보드 캡처·강사 사진은 쓰지 않는다. 강사는 이름 라벨만.
- 강사의 설명·예시·농담 중 이해를 돕는 것은 화면에 "강의에서" 태그(`tag: '강의에서'`)로 살린다.
- 비전공자도 따라오게: 개념마다 비유 하나, 예시 하나.
- 강의의 행정 안내(수강신청, 성적 등)는 다루지 않는다. "왜 이 과목인가"와 전체 지도는 살린다.
- 시리즈 표기는 화면 구석에 작게만. 공식 강의가 아님을 엔드카드 작은 글씨 1줄로 밝힌다(예: "비공식 한국어 학습 자료 · 원본: <강의 이름>").
- 숫자·영어 약어는 **읽는 대로** 원고에 적고(2023년 → 이천이십삼 년, LLM → 엘엘엠), 화면·자막용 표기는 `course.json`의 `captionFix`에 적는다.
- 한 세션이 끝나면 다음 세션과 이어지게 끝맺는다.

## 확인 기준 · Done when
- [ ] 노트의 확인 문제가 원고의 핵심 장면과 맞물린다(객관식은 `(a)…(d)` + `<details>(정답).` 형식, 채점됨)
- [ ] 원고의 장면 제목이 `## <ID>-NN · 제목` 형식이고 모든 장면에 `**내레이션:**`이 있다
- [ ] `node bin/lecture-studio.mjs script <course> <ID>` 가 장면 수·글자 수를 문제없이 출력한다
