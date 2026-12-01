# 유튜브 제목·설명 형식 · YouTube upload text

`node bin/lecture-studio.mjs upload <course> E01 E02 E03` → `out/upload_E01-E03.txt`

## 만들어지는 것
```
- File: out/e01.mp4
  Title: <원고 머리말의 유튜브 제목> | <series> E01        ← course.json upload.titleFormat
  Description:
<부제>
<disclaimer>

0:00 오늘의 질문 …                                         ← 장면 시작 시각 = 챕터
0:41 …

이 영상에서 다룬 것
✔ <노트 핵심 정리 ### 제목 1~5>

원본
<source.name> <source.url>

#해시태그 …                                               ← course.json upload.hashtags
```

## 규칙
- 챕터는 `0:00`에서 시작하고, 첫 챕터가 10초 이상이어야 유튜브가 인식한다(오프닝 4.4초 + 첫 장면이면 충분).
- 장면 제목이 길면 `video/titles/<ID>.json` 에 짧은 챕터 제목을 둔다: `{"1": "오늘의 질문", "2": "…"}`.
- 원고의 소리 표기(엘엘엠)는 `captionFix` 로 원래 표기(LLM)로 바뀐다.
- AI 음성·생성 그림을 썼다면 업로드 화면의 "변경되었거나 합성된 콘텐츠"에 **예**.
- 업로드 자체는 이 도구가 하지 않는다. 직접 붙여 넣거나, 브라우저 에이전트에 이 파일을 넘긴다.
