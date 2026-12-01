// Slide web: one self-contained bundle per episode + a course home.
//   site/<ep>/index.html      the same stage as the video, played scene by scene with its own voice clip,
//                              dock controls, scene list, bottom sheet (video · notes · quiz with grading · sources)
//   site/_shared/curriculum.js course structure for the lecture bar / course list (from curriculum.md)
//   site/index.html           course home: every lecture and session, available ones linked
import fs from 'node:fs';
import path from 'node:path';
import { copyKit } from '../lib/episode.mjs';
import { parseCurriculum, parseNote } from '../lib/markdown.mjs';
import { ENGINE_DIR, PLAYER_DIR, ensureDir, escHtml, exists, ffmpeg, log, mmss, readJSON, warn, writeJSON } from '../lib/util.mjs';

const PLAYER_FILES = ['slide_player.css', 'slide_player.js', 'study_panels.css', 'study_panels.js', 'lecture_nav.css', 'lecture_nav.js'];

export function loadThemes() {
  const win = {};
  new Function('window', fs.readFileSync(path.join(ENGINE_DIR, 'themes.js'), 'utf8'))(win);
  return win.LS_THEMES;
}

const ytId = url => (String(url || '').match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{6,})/) || [])[1] || '';

export function studyData(course, ep, episode, cues, videoSrc = '') {
  const cfg = course.cfg;
  const note = ep.note ? parseNote(fs.readFileSync(ep.note, 'utf8')) : null;
  if (!note) warn(`${ep.id}: no session note (sessions/${ep.id}-*.md) — the notes/quiz tabs will be thin`);
  const cards = [];
  if (note) {
    for (const c of note.core) cards.push({ heading: c.heading, blocks: c.blocks });
    if (note.glossary.length) cards.push({ heading: '용어 사전', blocks: note.glossary });
  }
  if (!cards.length) cards.push({ heading: `장면 ${cues.scenes.length}개`, blocks: [{ type: 'ol', items: cues.scenes.map(s => s.title) }] });
  const sources = [...(note ? note.sources : [])];
  if (cfg.source && cfg.source.url && !sources.some(s => s.includes(cfg.source.url))) sources.push(`${cfg.source.name || '원본'}: ${cfg.source.url}`);
  const yurl = note && (note.meta.our_video || note.meta.video || note.meta.youtube);
  const yid = ytId(yurl);
  return {
    session: ep.id,
    course: cfg.title,
    title: episode.title,
    storageKey: cfg.slides.storageKey,
    notePath: '',
    youtubeUrl: yid ? yurl : '',
    youtubeId: yid,
    videoSrc,
    goals: note && note.goals.length ? note.goals : [episode.subtitle || episode.title].filter(Boolean),
    summaryCards: cards,
    practice: note ? note.practice : null,
    quiz: note ? note.quiz : [],
    sources,
    notice: cfg.disclaimer || '',
  };
}

function themeCss(theme) {
  return `/* generated from engine/themes.js (${theme.name}) */
body {
  --sp-acc: ${theme.accent};
  --sp-pink: ${theme.mint};
  --sp-dock: ${theme.deep};
  --sp-surface: color-mix(in srgb, ${theme.deep} 84%, #ffffff);
  --sp-surface-hi: color-mix(in srgb, ${theme.deep} 74%, #ffffff);
  --cobalt: ${theme.deep};
}
`;
}

function pageHtml(course, ep, episode, n, tabs) {
  const cfg = course.cfg;
  const t = escHtml(episode.title);
  const tab = (id, label, on) => `\n    <button class="study-tab" type="button" role="tab" data-tab="${id}" aria-selected="${on}">${label}</button>`;
  const tabHtml = (tabs.video ? tab('video', '영상', true) : '') + tab('notes', '노트', !tabs.video) + (tabs.quiz ? tab('quiz', '확인 문제', false) : '') + tab('sources', '출처', false);
  return `<!doctype html>
<html lang="${escHtml(cfg.language || 'ko')}">
<head>
<meta charset="utf-8">
<title>${escHtml(ep.id)} · ${t} — ${escHtml(cfg.title)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" href="data:,">
<script>(function(l){if(l.protocol!=='file:'&&!/\\/$|\\.html$/.test(l.pathname))l.replace(l.pathname+'/'+l.search+l.hash)})(location)</script>
<link rel="stylesheet" href="./assets/fonts/fonts.css">
<link rel="stylesheet" href="./assets/stage.css">
<link rel="stylesheet" href="./assets/slide_player.css">
<link rel="stylesheet" href="./assets/study_panels.css">
<link rel="stylesheet" href="./assets/lecture_nav.css">
<link rel="stylesheet" href="./assets/theme.css">
</head>
<body>
<div id="app-main">
  <main id="slide-viewport" aria-label="${t} 슬라이드 무대">
    <div id="stage-frame">
      <div id="stage" data-composition-id="main" data-width="1920" data-height="1080">
        <div id="hud"><div id="hud-left" class="hud-left"></div><div id="hud-pill" class="hud-pill"></div></div>
        <div class="hud-prog"><div id="hud-prog-fill"></div></div>
        <div id="caps"></div>
        <div id="grain"></div>
      </div>
      <div id="cover-overlay" role="dialog" aria-label="강의 시작">
        <div class="cover-cta-box">
          <button id="btn-start" type="button"><span aria-hidden="true">▶</span><span>시작하기</span></button>
          <div class="cover-hint">소리 켜짐 · 총 ${n}장면 · →/← 또는 스와이프로 넘기기</div>
        </div>
      </div>
      <div id="stage-toast" aria-hidden="true"></div>
    </div>
  </main>
  <nav id="slide-dock" aria-label="슬라이드 재생 컨트롤">
    <div class="dock-prog-track" aria-hidden="true"><div id="dock-prog-fill"></div></div>
    <div class="dock-inner">
      <div class="dock-top">
        <div class="dock-scene-info"><span id="dock-count" class="dock-count">표지</span><span id="dock-title">${t}</span></div>
        <div id="dock-dots" role="group" aria-label="장면 이동"></div>
        <div id="dock-status" aria-live="polite">시작을 눌러 재생하세요</div>
      </div>
      <div class="dock-controls">
        <div class="dock-group dock-group-left">
          <button id="btn-prev" class="sp-btn" type="button" aria-label="이전 장면" disabled><span class="btn-ico" aria-hidden="true">←</span><span class="btn-lbl-ov-hide">이전</span></button>
          <button id="btn-play" class="sp-btn" type="button" aria-label="재생" disabled><span class="btn-ico" aria-hidden="true">▶</span><span class="btn-lbl-sm-hide btn-lbl-ov-hide">재생</span></button>
          <button id="btn-replay" class="sp-btn" type="button" aria-label="다시 듣기" disabled><span class="btn-ico" aria-hidden="true">↻</span><span class="btn-lbl-ov-hide">다시 듣기</span></button>
          <button id="btn-next" class="sp-btn is-primary" type="button" aria-label="다음 장면"><span class="btn-lbl-ov-hide">다음</span><span class="btn-ico" aria-hidden="true">→</span></button>
        </div>
        <div class="dock-group dock-group-right">
          <button id="btn-auto" class="sp-btn" type="button" aria-pressed="false" aria-label="자동 넘김"><span class="btn-ico" aria-hidden="true">⏩</span><span class="btn-lbl-ov-hide">자동 넘김</span></button>
          <button id="btn-mute" class="sp-btn" type="button" aria-pressed="false" aria-label="음소거"><span class="btn-ico" aria-hidden="true">🔊</span><span class="btn-lbl-sm-hide btn-lbl-ov-hide">소리</span></button>
          <button id="btn-caps" class="sp-btn" type="button" aria-pressed="true" aria-label="자막"><span class="btn-ico" aria-hidden="true">CC</span><span class="btn-lbl-sm-hide btn-lbl-ov-hide">자막</span></button>
          <button id="btn-study" class="sp-btn" type="button" aria-pressed="false" aria-controls="study-sheet" aria-label="자료 열기" title="노트·영상·확인 문제"><span class="btn-ico" aria-hidden="true">📄</span><span class="btn-lbl-sm-hide btn-lbl-ov-hide">자료</span></button>
          <button id="btn-toc" class="sp-btn" type="button" aria-pressed="false" aria-controls="toc-drawer" aria-label="목록 열기" title="장면·강의 목록"><span class="btn-ico" aria-hidden="true">≡</span><span class="btn-lbl-sm-hide btn-lbl-ov-hide">목록</span></button>
          <button id="btn-fs" class="sp-btn" type="button" aria-pressed="false" aria-label="전체 화면" hidden><span class="btn-ico" aria-hidden="true">⛶</span></button>
          <span class="dock-unofficial">${escHtml(cfg.disclaimer || '')}</span>
        </div>
      </div>
    </div>
    <div id="sr-live" class="sr-only" aria-live="polite"></div>
  </nav>
</div>

<section id="study-sheet" role="region" aria-label="학습 자료" aria-hidden="true">
  <div class="panel-hdr">
    <div class="panel-hdr-title"><span class="panel-dot" aria-hidden="true"></span><span>${escHtml(ep.id)} · ${t}</span></div>
    <div class="panel-hdr-actions">
      <button id="btn-sheet-size" class="panel-icon-btn" type="button" aria-pressed="false">전체 보기</button>
      <button id="btn-sheet-close" class="panel-icon-btn" type="button" aria-label="닫기">닫기 ✕</button>
    </div>
  </div>
  <div class="study-tabs" role="tablist" aria-label="자료 탭">${tabHtml}
  </div>
  <div id="study-body" class="study-body" role="tabpanel"></div>
</section>

<div id="panel-backdrop" aria-hidden="true"></div>
<aside id="toc-drawer" role="complementary" aria-label="목록" aria-hidden="true">
  <div class="panel-hdr">
    <div class="panel-hdr-title"><span class="panel-dot" aria-hidden="true"></span><span>목록 · ${escHtml(ep.id)}</span></div>
    <div class="panel-hdr-actions">
      <span id="toc-prog-pill" class="panel-pill">${n}장면</span>
      <button id="btn-toc-close" class="panel-icon-btn" type="button" aria-label="닫기">닫기 ✕</button>
    </div>
  </div>
  <div class="toc-body">
    <div>
      <div class="toc-sec-label"><span>이 영상의 장면</span><span>${n}장면</span></div>
      <div id="toc-scenes-list" class="toc-scenes-list"></div>
    </div>
    <div><div class="toc-sec-label"><span>전체 강의</span><span></span></div><div id="toc-courses-list" class="toc-courses"></div></div>
  </div>
</aside>

<script>window.ART_BASE = './art/';</script>
<script src="./assets/cues.js"></script>
<script src="./assets/themes.js"></script>
<script src="./assets/stage_kit.js"></script>
<script src="./assets/spec.js"></script>
<script src="./assets/lecture_engine.js"></script>
<script src="./assets/slide_config.js"></script>
<script src="../_shared/curriculum.js"></script>
<script src="./assets/study_data.js"></script>
<script src="./assets/slide_player.js"></script>
<script src="./assets/study_panels.js"></script>
<script src="./assets/lecture_nav.js"></script>
</body>
</html>
`;
}

export function buildSlides(course, ep) {
  const cfg = course.cfg;
  const cues = readJSON(path.join(ep.build, 'cues.json'));
  const episode = readJSON(path.join(ep.build, 'episode.json'));
  if (!ep.spec) throw new Error(`no spec for ${ep.id}`);
  const dest = ep.site;
  fs.rmSync(dest, { recursive: true, force: true });
  const assets = ensureDir(path.join(dest, 'assets'));
  copyKit(assets);
  for (const f of PLAYER_FILES) fs.copyFileSync(path.join(PLAYER_DIR, f), path.join(assets, f));
  fs.copyFileSync(ep.spec, path.join(assets, 'spec.js'));
  fs.copyFileSync(path.join(ep.build, 'cues.js'), path.join(assets, 'cues.js'));
  const themes = loadThemes();
  fs.writeFileSync(path.join(assets, 'theme.css'), themeCss(themes[episode.theme] || themes.bluegreen));
  const artDir = path.join(course.dir, 'art');
  if (exists(artDir)) fs.cpSync(artDir, path.join(dest, 'art'), { recursive: true });

  const audioDir = ensureDir(path.join(dest, 'audio'));
  for (const s of cues.scenes) {
    ffmpeg(['-i', path.join(ep.audio, `${s.id}.wav`), '-af', `loudnorm=I=${cfg.video.lufs ?? -14}:TP=-1.5:LRA=11`, '-ac', '1', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '64k', path.join(audioDir, `${s.id}.mp3`)]);
  }
  const S = cues.scenes;
  const slideCfg = {
    session: ep.id,
    coverT: +Math.min(3.4, cues.opening_dur * 0.78).toFixed(3),
    slides: S.map((sc, i) => {
      const next = S[i + 1];
      return {
        id: sc.id,
        title: `${String(i + 1).padStart(2, '0')} · ${sc.title}`,
        audio: `./audio/${sc.id}.mp3`,
        holdT: next ? +Math.min(sc.vo + sc.adur, next.start - 0.12).toFixed(3) : cues.dur,
        entryT: sc.start,
        ...(i === 0 ? { transFromT: +(cues.opening_dur - 0.05).toFixed(3) } : {}),
      };
    }),
  };
  fs.writeFileSync(path.join(assets, 'slide_config.js'), `window.SLIDE_CONFIG=${JSON.stringify(slideCfg)};\n`);
  // video tab: an external URL (slides.videoUrl, "{id}" → episode id) wins; else copy out/<id>.mp4 when embedVideo
  const extUrl = cfg.slides.videoUrl ? String(cfg.slides.videoUrl).replaceAll('{id}', ep.lid) : '';
  const hasVideo = !extUrl && cfg.slides.embedVideo !== false && exists(ep.out);
  if (hasVideo) fs.copyFileSync(ep.out, path.join(dest, 'video.mp4'));
  const study = studyData(course, ep, episode, cues, extUrl || (hasVideo ? './video.mp4' : ''));
  fs.writeFileSync(path.join(assets, 'study_data.js'), `window.STUDY_DATA=${JSON.stringify(study)};\n`);
  fs.writeFileSync(path.join(dest, 'index.html'), pageHtml(course, ep, episode, S.length, { video: !!(study.youtubeId || study.videoSrc), quiz: study.quiz.length > 0 }));
  log(`[slides] ${ep.id} → ${path.relative(course.dir, dest)}/ (${S.length} scenes, quiz ${study.quiz.length}, video ${study.youtubeId ? 'youtube' : extUrl ? 'external url' : hasVideo ? 'local mp4' : 'none'})`);
  buildSite(course);
}

/* ---------- course home + curriculum.js ---------- */
export function buildSite(course) {
  const cfg = course.cfg;
  const site = ensureDir(path.join(course.dir, 'site'));
  const curF = path.join(course.dir, 'curriculum.md');
  const cur = exists(curF) ? parseCurriculum(fs.readFileSync(curF, 'utf8')) : { title: cfg.title, lectures: [] };
  // sessions that have a bundle but are not in the table still get listed
  const listed = new Set(cur.lectures.flatMap(l => l.sessions.map(s => s.id)));
  const extra = fs.readdirSync(site, { withFileTypes: true }).filter(d => d.isDirectory() && !d.name.startsWith('_') && exists(path.join(site, d.name, 'index.html')) && !listed.has(d.name.toUpperCase())).map(d => d.name.toUpperCase());
  if (extra.length) cur.lectures.push({ id: 'ETC', title: '기타', week: '', sessions: extra.map(id => ({ id, title: id })) });
  const courses = cur.lectures.map((l, i) => ({
    id: l.id, num: i + 1, title: l.title, meta: l.week ? `${l.week}주차` : '',
    sessions: l.sessions.map(s => {
      const slug = s.id.toLowerCase();
      const cuesF = path.join(site, slug, 'assets', 'cues.js');
      const available = exists(path.join(site, slug, 'index.html'));
      let dur = {};
      if (available && exists(cuesF)) { const m = fs.readFileSync(cuesF, 'utf8').match(/"dur":([\d.]+)/); if (m) dur = { durSec: +m[1], durText: mmss(+m[1]) }; }
      return { id: s.id, slug, title: s.title, notePath: '', ...dur, available };
    }),
  }));
  const data = { title: cfg.title, storageKey: cfg.slides.storageKey, homePath: '../', courses };
  ensureDir(path.join(site, '_shared'));
  fs.writeFileSync(path.join(site, '_shared', 'curriculum.js'), `/* generated by lecture-studio from curriculum.md — do not edit */\nwindow.CURRICULUM=${JSON.stringify(data)};\n`);
  const themes = loadThemes();
  const th = themes[cfg.theme] || themes.bluegreen;
  const rows = courses.map(c => `
    <section class="lec">
      <h2><span class="tag">${escHtml(c.id)}</span> ${escHtml(c.title)} ${c.meta ? `<small>${escHtml(c.meta)}</small>` : ''}</h2>
      <ol>${c.sessions.map(s => s.available
        ? `<li><a href="./${s.slug}/"><b>${escHtml(s.id)}</b> ${escHtml(s.title)}</a> <span class="dur">${escHtml(s.durText || '')}</span> <span class="done" data-id="${escHtml(s.id)}"></span></li>`
        : `<li class="pending"><b>${escHtml(s.id)}</b> ${escHtml(s.title)} <span class="dur">준비 중</span></li>`).join('')}</ol>
    </section>`).join('');
  fs.writeFileSync(path.join(site, 'index.html'), `<!doctype html>
<html lang="${escHtml(cfg.language || 'ko')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escHtml(cfg.title)}</title>
<link rel="icon" href="data:,">
<style>
  :root { --acc: ${th.accent}; --deep: ${th.deep}; --mint: ${th.mint}; --paper: ${th.paper}; --ink: ${th.ink}; }
  body { margin: 0; font-family: "Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", system-ui, sans-serif; background: var(--paper); color: var(--ink); }
  header { background: var(--deep); color: #fff; padding: 40px 20px 32px; }
  header .in, main { max-width: 860px; margin: 0 auto; }
  header h1 { margin: 0 0 8px; font-size: clamp(26px, 5vw, 40px); letter-spacing: -0.02em; }
  header p { margin: 0; color: var(--mint); font-weight: 600; }
  main { padding: 16px 16px 60px; }
  .lec { background: #fff; border: 1px solid color-mix(in srgb, var(--ink) 14%, transparent); border-radius: 16px; padding: 16px 20px; margin: 16px 0; }
  .lec h2 { font-size: 19px; margin: 4px 0 10px; }
  .lec h2 small { color: #667; font-weight: 600; font-size: 13px; margin-left: 6px; }
  .tag { display: inline-block; background: var(--deep); color: #fff; border-radius: 8px; padding: 2px 8px; font-size: 13px; vertical-align: 2px; }
  ol { list-style: none; padding: 0; margin: 0; }
  li { padding: 10px 4px; border-top: 1px solid color-mix(in srgb, var(--ink) 8%, transparent); display: flex; gap: 10px; align-items: baseline; flex-wrap: wrap; }
  li a { color: inherit; text-decoration: none; flex: 1; } li a:hover { color: var(--acc); }
  li b { color: var(--acc); margin-right: 6px; } li.pending { color: #8a8f98; } li.pending b { color: inherit; }
  .dur { font-size: 13px; color: #667; font-variant-numeric: tabular-nums; }
  .done:not(:empty) { font-size: 12px; background: color-mix(in srgb, var(--acc) 16%, transparent); color: var(--acc); padding: 1px 8px; border-radius: 99px; font-weight: 700; }
  footer { max-width: 860px; margin: 0 auto; padding: 0 16px 40px; font-size: 13px; color: #667; }
</style>
</head>
<body>
<header><div class="in"><h1>${escHtml(cfg.title)}</h1><p>${escHtml(cur.title && cur.title !== cfg.title ? cur.title : (cfg.series || ''))}</p></div></header>
<main>${rows || '<p>curriculum.md 가 없어요.</p>'}</main>
<footer>${escHtml(cfg.disclaimer || '')}${cfg.source && cfg.source.url ? ` · 원본: <a href="${escHtml(cfg.source.url)}">${escHtml(cfg.source.name || cfg.source.url)}</a>` : ''} · made with lecture-studio</footer>
<script>
  try { const done = new Set(JSON.parse(localStorage.getItem(${JSON.stringify(cfg.slides.storageKey)}) || '[]'));
    document.querySelectorAll('.done').forEach(el => { if (done.has(el.dataset.id)) el.textContent = '완료'; }); } catch (e) {}
</script>
</body>
</html>
`);
  const avail = courses.flatMap(c => c.sessions).filter(s => s.available).length;
  log(`[site] ${path.relative(process.cwd(), site) || site}/index.html · ${courses.length} lectures, ${avail} sessions with slides`);
}
