# Visual spec reference · 비주얼 명세 레퍼런스

One file per episode: `specs/<id>.spec.js` sets `window.LECTURE_SPEC`. It is plain data — no code — so an agent can write it from the narration's `**화면:**` lines. The engine (`lecture_engine.js`) draws everything as vectors and times it to the voice.

```js
window.LECTURE_SPEC = {
  session: 'E01',                       // must match the episode id
  title: '…', subtitle: '…',            // opening + end card (top-level fields must come before `scenes`)
  oneLine: '…',                         // end card "한 줄 정리"
  oneLineLabel: '한 줄 정리',            // optional label
  badge: '…',                           // opening pill (default "<series> · <session>")
  cornerLabel: '…',                     // HUD top-left (default "<series> · <session>")
  openingHighlights: ['01 · …', '02 · …', '03 · …'],
  openingSay: '…', endcardSay: '…',     // dot speech bubbles on opening / end card
  footnote: '비공식 한국어 학습 자료 · 원본: …',   // end card small print (default course.json disclaimer)
  host: { opening_expr: 'wink', endcard_expr: 'proud' },  // optional override of pickHostPlan()
  scenes: [ /* one per narration scene, id L01, L02 … in order */ ],
};
```

## Timing an element · 등장 시각

Every list item accepts one of:
- `kw: '단어'` — appears when that word is spoken (substring of a spoken word, **spoken form**: `엘엘엠`, not `LLM`). `lecture-studio stage` warns about kw words that are not in the narration.
- `at: 0.4` — at 40 % of the scene's voice.
- neither — spread evenly over ~78 % of the voice.

## Scene fields (all layouts)

| field | meaning |
|---|---|
| `id` | `L01`, `L02` … — the n-th `## <ID>-NN` scene of the narration |
| `layout` | one of the layouts below |
| `room` | background preset: `deep` `ice` `forest` `mint` `ocean` `sky` `teal` `sage` `slate` (dark: deep forest ocean teal slate). Default: theme cycle |
| `short` | HUD chapter pill text (≤ 18 chars) |
| `heading`, `sub` | `## heading` and `> sub` line at the top |
| `tag` | small pill top-right, e.g. `'강의에서'` for the lecturer's own example |
| `footnote` | small print at the bottom |
| `art` | optional images `[{ src, x, y, w, h, kw\|at, shadow }]` from the course `art/` folder (see images/) |
| `dot` | host beats (below). Omit for a default walk-through |

## Layouts

### `bubbles_checklist` — 말풍선 + 체크리스트
`bubbles: [{ who, text, alert, kw }]` (left, stacked) · `listTitle` · `checklist: [{ text, done, kw }]` (right dark card).

### `strip_timeline` — 가로 띠 / 연표
`topBadges: [{ role, name }]` (name labels instead of photos) · `items: [{ k, title, desc, badge, active, muted, color, kw }]` (≤5 one row, more → two rows, connected by a drawn line) · `bottomBar`.

### `bridge_compare` — 두 섬 비교 + 다리
`left`, `right`: `{ k, title, bg, items: ['…', { text, alert }], at }` · `bridge: { k, text }` (center badge, `\n` allowed) · `bottomBar`.

### `hero_quote` — 큰 인용 + 줄
`eyebrow` · `quote` · `quoteKo` (translation line) · `quoteSize` (px, default 54) · `twist` + `twistKw` (spark pill) · `rows: [{ k, text, kw }]`.

### `cards_grid` — 카드 격자
`cards: [{ k, title, body, stamp, alert, light, bg, kw }]` (`body` keeps `\n`) · `cols` (auto: 1–3 one row, 4 → 2×2, 5–6 → 3, more → 4) · `bottomBar`.

### `loop_cycle` — 순환 고리
`nodes: [{ k, title, desc, alert, kw }]` on an ellipse (left) · `centerK`, `centerTitle` · `notes: [{ k, title, desc, alert, kw }]` (right cards).

### `code_steps` — 코드 카드 + 핀
`codeHeader`, `codeBadge`, `codeAlert` · `lines: ['…' | { text, hi, alert, kw }]` (typed in line by line) · `pins: [{ k, title, desc, alert, kw }]`.

### `router_hub` — 허브와 연결선
`hub: { k, title, desc }` (center) · `left: [{ k, title, desc, kw }]` inputs · `right: [{ k, title, desc, bg, kw }]` outputs/tools · `bottomBar`.

### `trace` — 맥락 카드 + 단계 궤적 (생각·행동·관찰)
`sideCard: { k, title, body }` (left) · `steps: [{ type, lbl, text, kw }]` with `type` = `thought` 생각 · `action` 행동 · `obs` 관찰 · `warn` 경고 · `done` 완료 (`lbl` overrides the label).

### `chart` — 데이터 차트 (숫자는 명세에서만, 지어내지 않기)
`chart: { type: 'bars' | 'hbars' | 'line', title, source, unit, format: '{v}%', max, min, items: [{ label, value, alert, color, kw }], series: [{ name, points: [..], alert, kw }], xLabels: [..] }` · `notes: [{ k, title, desc, kw }]` (right column). Mark illustrative numbers with `source: '설명용 예시 수치'`.

### `data_table` — 표
`headers: ['…']` · `rows: [{ cells: ['…'], hi, alert, kw }]` · `notes`.

### `flow_pipeline` — 단계 흐름
`steps: [{ k, title, body, badge, alert, light, bg, kw }]` — ≤4 horizontal cards with arrows, more (or `vertical: true`) → vertical list · `bottomBar`.

### `blank`
Only the heading (plus `art` / dot). Useful for a pause or a single image.

## Dot host beats · 점 진행자

`dot: [{ at, x, y, action, expr, say, saySide, scale, … }]` — `at` is a fraction of the scene (or seconds if > 1). The dot hops between beat positions and is pushed off any text automatically.

| action | extra fields |
|---|---|
| `bounce_in` | — |
| `roll_in` | `fromDx` (px, negative = from the left) |
| `point` | `angle` (deg; −90 up, 180 left, 0 right) |
| `underline` | `ux0`, `ux1`, `uy0` (line under text), `uDur`, `uCol` |
| `nod`, `shake`, `jump` | — |
| `push_card` | `dist` |
| `idle` (default) | breathing |

`expr`: `neutral` `happy` `surprised` `thinking` `wink` `worried` `excited` `sleepy` `focused` `proud`. `say`: short bubble text (≤ 14 chars reads best), `saySide`: `top` `top-left` `top-right` `left` `right`.

Opening and end-card beats come from `pickHostPlan(session)`: neighbouring episodes never repeat the same opening/end expression, and opening ≠ end card.

## Stage geometry
1920×1080. Header at y 92–190, content area x 96–1824, y 226–820, floor strip from ~y 840, captions at y 966. Keep important text above y 900.
