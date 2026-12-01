# 저작권 원칙 · Copyright principles

lecture-studio는 공개 강의를 **우리말로 다시 설명하는** 학습 자료를 만드는 도구예요. 원본을 옮겨 싣는 도구가 아니에요. 아래는 법률 자문이 아니라 이 도구를 만든 쪽이 지키는 작업 원칙이에요. 강의마다 라이선스가 다르니, 공개 전에 원본의 이용 조건을 직접 확인하세요.

lecture-studio helps you *re-explain* a public lecture in Korean. It is not a tool for republishing the lecture. This is not legal advice — check each source's license before you publish.

## 원본은 구조만 참고한다 · Use the source for structure, not as material
- 원본 슬라이드·자막·PDF는 코스 폴더의 `source/` 에만 두고, **공개 저장소·사이트에 올리지 않는다**(`.gitignore` 에 `source/`가 들어 있다).
- 강의 정리(`digest/`)는 내부 제작용이다. 원문 문장을 길게 옮기지 않고 한국어로 풀어 쓴다.
- 영상·슬라이드·노트에는 짧은 핵심 인용만(원어 그대로, 출처 표시).

## 그림은 새로 그린다 · Redraw every figure
- 원본 슬라이드 이미지, 논문 그림 스캔, 제품 로고, 리더보드 캡처, 강사 사진을 쓰지 않는다.
- 도식은 구조(무엇이 무엇과 연결되는지, 축과 라벨)만 참고해 엔진 레이아웃으로 **새로** 그린다.
- 강사·인물은 사진 대신 이름 라벨. 실존 인물의 얼굴을 생성하지 않는다.
- 원본의 수치를 차트로 옮길 때는 숫자를 정확히, 출처를 차트 아래(`source`)에. 설명용 가상 수치는 "설명용 예시 수치"라고 쓴다.

## 출처를 밝힌다 · Always link the source
- 노트의 `## 출처`, 영상 설명란의 "원본" 링크, 엔드카드의 작은 글씨 1줄("비공식 한국어 학습 자료 · 원본: …").
- 공식 강의가 아님을 분명히 한다. 강사나 학교가 만들거나 검토한 것처럼 보이게 하지 않는다(로고·공식 색·"공식" 표기 금지).

## 재배포하지 않는 것 · Never redistribute
- 원본 영상·오디오·자막 파일, 슬라이드 PDF, 교재 본문.
- 유료 강의의 내용(이용 약관이 금지하는 경우가 많다).

## 이 저장소 자체 · This repository
- 코드: MIT (`LICENSE`).
- 폰트: Pretendard, Bricolage Grotesque, Instrument Serif, Cutive Mono — 모두 SIL Open Font License 1.1 (`engine/fonts/OFL-*.txt`).
- 예제 `examples/hello-agent/` 는 원작 강의 없이 새로 쓴 글이에요.
- AI 음성·생성 그림을 쓴 결과물은 플랫폼 정책에 따라 "합성 콘텐츠"로 표시하세요.
