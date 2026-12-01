/* lecture-studio — lecture navigation layer (position bar · prev/next lecture · end card · course list highlights)
   - Top bar: course n/N · session n/N · scene n/N, prev/next lecture, progress track grouped by course
   - After the last scene: next-lecture card (10 s countdown when auto-advance is on); "coming soon" when the next bundle is missing
   - Right drawer: current position card, current course/session highlighted, done counts per course
   - Keys: Shift+→ / N next lecture, Shift+← / P previous lecture
   Reads window.CURRICULUM (site/_shared/curriculum.js, written by `lecture-studio site`) and only talks to the
   player through window.__slidePlayer / window.__studyPanels / slideplayer:* events. */

(() => {
  'use strict';

  const CURR = window.CURRICULUM || { courses: [] };
  const EP = window.EPISODE || {};
  const C = window.CUES || {};
  const STUDY = window.STUDY_DATA || {};
  const pathSid = (location.pathname.match(/\/([a-z]+\d{2,})\/?(?:index\.html)?$/i) || [])[1];
  const CUR = String(EP.session || C.session || STUDY.session || pathSid || '').toUpperCase();
  const STORAGE_KEY = CURR.storageKey || STUDY.storageKey || 'lecture_studio_completed_v1'; // same key as study_panels.js

  const isExtraId = id => /^X\d+$/i.test(String(id || ''));
  // study_panels.js 가 그리는 코스 순서 그대로(목록 꾸미기에 씀)
  const allCourses = (CURR.courses || []).filter(c => Array.isArray(c.sessions) && c.sessions.length);
  // Main sessions only; extra material (ids starting with X) is listed separately.
  const mainOf = new Map();
  const courses = [];
  allCourses.forEach(c => {
    const main = c.sessions.filter(s => !isExtraId(s.id));
    if (!main.length) { mainOf.set(c, null); return; }
    const mc = main.length === c.sessions.length ? c : { ...c, sessions: main };
    mainOf.set(c, mc);
    courses.push(mc);
  });
  const flat = [];
  courses.forEach((c, ci) => c.sessions.forEach(s => flat.push({ ...s, course: c, courseIdx: ci })));

  // 추가 자료 목록
  const extras = [];
  const addExtra = (x, fromCurriculum) => {
    if (!x || !x.id) return;
    const id = String(x.id).toUpperCase();
    if (!isExtraId(id)) return;
    const have = extras.find(e => e.id === id);
    if (have) {
      if (fromCurriculum && x.available !== false) have.available = true;
      return;
    }
    extras.push({
      id,
      slug: String(x.slug || id.toLowerCase()),
      title: String(x.title || id),
      durText: x.durText || '',
      available: x.available !== false,
    });
  };
  (Array.isArray(window.LS_EXTRAS) ? window.LS_EXTRAS : []).forEach(x => addExtra(x, false));
  allCourses.forEach(c => c.sessions.forEach(x => addExtra(x, true)));
  extras.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));

  const curIdx = flat.findIndex(s => s.id === CUR);
  const extraIdx = curIdx < 0 ? extras.findIndex(x => x.id === CUR) : -1;
  if ((curIdx < 0 && extraIdx < 0) || !document.getElementById('app-main')) return;
  const isExtra = extraIdx >= 0;

  const readDone = () => {
    try {
      const arr = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (_) {
      return new Set();
    }
  };
  const findAvail = (from, step) => {
    for (let i = from; i >= 0 && i < flat.length; i += step) if (flat[i].available !== false) return flat[i];
    return null;
  };
  let cur, prev, next;
  if (isExtra) {
    // 추가 자료에선 "다음"이 본 강의 이어 듣기(아직 완료 안 한 첫 편)예요. 이전은 없어요.
    const doneNow = readDone();
    cur = { ...extras[extraIdx], isExtra: true, course: null, courseIdx: -1 };
    prev = null;
    next = flat.find(s => s.available !== false && !doneNow.has(s.id)) || findAvail(0, 1);
  } else {
    cur = flat[curIdx];
    prev = findAvail(curIdx - 1, -1);
    next = findAvail(curIdx + 1, 1);
  }
  // 바로 다음 편의 슬라이드가 아직 없을 때(=뒤에 들을 수 있는 편이 없음) "준비 중" 안내에 써요
  const upcoming = !isExtra && !next ? flat[curIdx + 1] || null : null;
  // 강의(L01~L17)를 셉니다. 묶음 이름 앞에 주차(meta)를 붙여 보여요.
  const isOfficial = c => !c.extra;
  const official = courses.filter(isOfficial);
  const totalCourses = official.length || courses.length;
  const courseCount = c => (isOfficial(c)
    ? `${c.meta ? `${c.meta} · ` : ''}강의 ${official.indexOf(c) + 1}/${totalCourses}`
    : `${totalCourses}개 강의 밖`);
  const totalSessions = flat.length;
  const homePath = CURR.homePath || '../';
  const mainDone = done => flat.filter(s => done.has(s.id)).length;
  const extraCount = () => `추가 자료 ${extraIdx + 1}/${extras.length}`;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const pad2 = n => String(n).padStart(2, '0');
  const hrefOf = s => `../${s.slug}/?continue=1`;

  function readCompleted() {
    try {
      const arr = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (_) {
      return new Set();
    }
  }

  const player = () => window.__slidePlayer || null;
  function sceneInfo() {
    const p = player();
    if (!p) return { idx: -1, total: (C.scenes || []).length, mode: 'cover' };
    const st = p.getState();
    return { idx: st.slideIdx, total: st.totalSlides, mode: st.mode, auto: st.autoAdvance };
  }

  // 자동 넘김이 켜져 있으면 다음 강의에서도 이어지게 주소에 실어 보내요
  const autoOn = () => { const p = player(); return !!(p && p.getState().autoAdvance); };
  const withAuto = href => (autoOn() && !/[?&]auto=1/.test(href) ? `${href}&auto=1` : href);
  function goLecture(target) {
    if (!target) return;
    location.href = withAuto(hrefOf(target));
  }
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href*="?continue=1"]');
    if (a) a.setAttribute('href', withAuto(a.getAttribute('href')));
  }, true);

  /* ---------- progress track (grouped by course) ---------- */
  function buildTrack(cls) {
    const done = readCompleted();
    const wrap = document.createElement('div');
    wrap.className = `ln-track ${cls || ''}`;
    wrap.setAttribute('role', 'img');
    wrap.setAttribute('aria-label', isExtra
      ? `본 강의 ${totalSessions}편 · 완료 ${mainDone(done)}편 (지금은 추가 자료)`
      : `전체 ${totalSessions}편 중 ${curIdx + 1}번째 강의 · 완료 ${mainDone(done)}편`);
    courses.forEach((c, ci) => {
      const g = document.createElement('span');
      g.className = 'ln-track-course' + (ci === cur.courseIdx ? ' is-current' : '');
      g.style.flexGrow = String(c.sessions.length);
      g.title = `${c.id} · ${c.title}`;
      c.sessions.forEach(s => {
        const seg = document.createElement('span');
        seg.className = 'ln-seg'
          + (s.id === CUR ? ' is-current' : '')
          + (done.has(s.id) ? ' is-done' : '');
        seg.title = `${s.id} · ${s.title}`;
        g.appendChild(seg);
      });
      wrap.appendChild(g);
    });
    return wrap;
  }

  /* ---------- 위쪽 위치 막대 ---------- */
  const bar = document.createElement('div');
  bar.id = 'lecture-bar';
  bar.setAttribute('role', 'navigation');
  bar.setAttribute('aria-label', '강의 위치와 강의 이동');

  const navBtn = (dir, target) => {
    const isNext = dir === 'next';
    if (isExtra && !isNext) {
      return `<span class="ln-nav ln-prev is-disabled" aria-disabled="true" title="추가 자료는 강의 목록에서 골라 들어요">
        <span class="ln-arrow" aria-hidden="true">+</span><span class="ln-nav-txt"><small>본 강의 밖</small><b>추가 자료</b></span></span>`;
    }
    if (isExtra && target) {
      return `<a class="ln-nav ln-next" href="${esc(hrefOf(target))}" data-ln="next"
        aria-label="본 강의 이어 듣기: ${esc(target.id)} ${esc(target.title)} (단축키 Shift+→)"
        title="본 강의 이어 듣기 · ${esc(target.id)} ${esc(target.title)} (Shift+→ 또는 N)"><span class="ln-nav-txt"><small>본 강의 이어 듣기 <kbd>Shift+→</kbd></small><b>${esc(target.id)}</b></span><span class="ln-arrow" aria-hidden="true">›</span></a>`;
    }
    const label = isNext ? '다음 강의' : '이전 강의';
    const key = isNext ? 'Shift+→' : 'Shift+←';
    const arrow = isNext ? '›' : '‹';
    if (!target && isNext && upcoming) {
      return `<span class="ln-nav ln-next is-disabled" aria-disabled="true" title="다음 강의 ${esc(upcoming.id)} 슬라이드는 준비 중이에요">
        <span class="ln-nav-txt"><small>다음 강의 · 준비 중</small><b>${esc(upcoming.id)}</b></span><span class="ln-arrow" aria-hidden="true">›</span></span>`;
    }
    if (!target && isNext) {
      return `<a class="ln-nav ln-next is-finish" href="${esc(homePath)}" title="마지막 강의예요 · 코스 홈으로">
        <span class="ln-nav-txt"><small>마지막 강의</small><b>코스 홈</b></span><span class="ln-arrow" aria-hidden="true">↗</span></a>`;
    }
    if (!target) {
      return `<span class="ln-nav ln-prev is-disabled" aria-disabled="true" title="첫 강의예요">
        <span class="ln-arrow" aria-hidden="true">‹</span><span class="ln-nav-txt"><small>이전 강의</small><b>첫 강의</b></span></span>`;
    }
    const txt = `<span class="ln-nav-txt"><small>${label} <kbd>${key}</kbd></small><b>${esc(target.id)}</b></span>`;
    const arr = `<span class="ln-arrow" aria-hidden="true">${arrow}</span>`;
    return `<a class="ln-nav ln-${dir}" href="${esc(hrefOf(target))}" data-ln="${dir}"
      aria-label="${label}: ${esc(target.id)} ${esc(target.title)} (단축키 ${key})"
      title="${label} · ${esc(target.id)} ${esc(target.title)} (${key} 또는 ${isNext ? 'N' : 'P'})">${isNext ? txt + arr : arr + txt}</a>`;
  };

  bar.innerHTML = `
    <div class="ln-row">
      ${navBtn('prev', prev)}
      <button type="button" class="ln-where" aria-controls="toc-drawer" title="강의 목록 열기">
        <span class="ln-line ln-course">${isExtra ? `
          <span class="ln-tag is-extra">추가</span>
          <span class="ln-count">추가 자료</span>
          <span class="ln-name">본 강의 밖 · 강의 목록에서 골라 듣기</span>` : `
          <span class="ln-tag">${esc(cur.course.id)}</span>
          <span class="ln-count">${esc(courseCount(cur.course))}</span>
          <span class="ln-name">${esc(cur.course.title)}</span>`}
        </span>
        <span class="ln-line ln-sess">
          <span class="ln-tag is-acc">${esc(cur.id)}</span>
          <span class="ln-count">${isExtra ? esc(extraCount()) : `세션 ${curIdx + 1}/${totalSessions}`}</span>
          <span class="ln-name ln-sess-title">${esc(cur.title)}</span>
          <span class="ln-scene" id="ln-scene">표지</span>
        </span>
      </button>
      ${navBtn('next', next)}
    </div>`;
  bar.appendChild(buildTrack('ln-track-bar'));

  const appMain = document.getElementById('app-main');
  appMain.insertBefore(bar, appMain.firstChild);
  document.body.classList.add('has-lecture-bar');

  const sceneEl = bar.querySelector('#ln-scene');
  function syncScene() {
    const s = sceneInfo();
    const txt = s.idx < 0 ? `표지 · ${s.total}장면` : `장면 ${pad2(s.idx + 1)}/${pad2(s.total)}`;
    sceneEl.textContent = txt;
    const card = document.getElementById('ln-toc-scene');
    if (card) card.textContent = txt;
  }

  bar.querySelector('.ln-where').addEventListener('click', () => {
    const sp = window.__studyPanels;
    if (sp && typeof sp.openToc === 'function') sp.openToc();
    else document.getElementById('btn-toc')?.click();
  });
  // 가로(겹침) 모드에서 막대를 만지는 동안 아래 컨트롤도 숨지 않게
  bar.addEventListener('pointerdown', () => {
    const p = player();
    if (p && p.getState().overlayMode) p.showDock(true);
  });

  /* 가로(겹침) 모드: 막대가 아래 컨트롤 바로 위에 떠요. 높이를 CSS 변수로 넘겨
     자막·시작 버튼을 그만큼 더 올려요(무대 좌표 = 화면 px / 배율). */
  const dockEl = document.getElementById('slide-dock');
  function syncOverlayMetrics() {
    const st = player() ? player().getState() : null;
    const scale = (st && st.scale) || 1;
    const barH = bar.offsetHeight || 0;
    const dockH = dockEl ? dockEl.offsetHeight : 0;
    const root = document.body.style;
    root.setProperty('--ln-dock-h', `${dockH}px`);
    root.setProperty('--ln-bar-h', `${barH}px`);
    root.setProperty('--ln-lift', `${Math.round(barH / scale)}px`);
  }
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => syncOverlayMetrics());
    ro.observe(bar);
    if (dockEl) ro.observe(dockEl);
    const vp = document.getElementById('slide-viewport');
    if (vp) ro.observe(vp);
  }
  window.addEventListener('resize', () => setTimeout(syncOverlayMetrics, 80));

  /* ---------- 마지막 장면 뒤 안내 ---------- */
  const AUTO_SEC = 10;
  let endEl = null;
  let countdown = null;

  function cancelCountdown() {
    if (countdown) {
      clearInterval(countdown.timer);
      countdown = null;
    }
    if (endEl) {
      endEl.classList.remove('is-counting');
      const cd = endEl.querySelector('.ln-cd');
      if (cd) cd.hidden = true;
    }
  }

  function hideEnd() {
    cancelCountdown();
    if (!endEl) return;
    endEl.classList.remove('is-open');
    endEl.setAttribute('aria-hidden', 'true');
    bar.classList.add('is-next-ready');
  }

  function endHtml() {
    const done = readCompleted();
    if (isExtra) {
      return `
        <div class="ln-end-card" role="dialog" aria-modal="false" aria-labelledby="ln-end-h">
          <div class="ln-end-kicker">✓ 추가 자료 ${esc(cur.id)} 끝</div>
          ${next ? `<div class="ln-end-label">본 강의 이어 듣기</div>
          <h2 id="ln-end-h" class="ln-end-title"><span class="ln-tag is-acc">${esc(next.id)}</span> ${esc(next.title)}</h2>
          <p class="ln-end-sub">${esc(next.course.id)} ${esc(next.course.title)} · ${esc(courseCount(next.course))} · 본 강의 완료 ${mainDone(done)}/${totalSessions}</p>` : `<h2 id="ln-end-h" class="ln-end-title">${esc(cur.title)}</h2>`}
          <div class="ln-end-actions">
            ${next ? `<a class="ln-btn is-primary" href="${esc(hrefOf(next))}" data-ln-focus>${esc(next.id)} 듣기 →</a>` : ''}
            <button type="button" class="ln-btn" data-ln-act="toc">강의 목록</button>
            <button type="button" class="ln-btn" data-ln-act="replay">이 자료 다시 ↺</button>
            <button type="button" class="ln-btn is-ghost" data-ln-act="close">닫기</button>
          </div>
        </div>`;
    }
    if (!next && upcoming) {
      return `
        <div class="ln-end-card" role="dialog" aria-modal="false" aria-labelledby="ln-end-h">
          <div class="ln-end-kicker">✓ ${esc(cur.id)} 강의 끝 · 세션 ${curIdx + 1}/${totalSessions}</div>
          <div class="ln-end-label">다음 강의 · 슬라이드 준비 중</div>
          <h2 id="ln-end-h" class="ln-end-title"><span class="ln-tag is-acc">${esc(upcoming.id)}</span> ${esc(upcoming.title)}</h2>
          <p class="ln-end-sub">${esc(upcoming.course.id)} ${esc(upcoming.course.title)} · ${esc(courseCount(upcoming.course))} · 완료 ${mainDone(done)}/${totalSessions}${upcoming.notePath ? ' · 노트는 먼저 볼 수 있어요' : ''}</p>
          <div class="ln-end-actions">
            ${upcoming.notePath ? `<a class="ln-btn is-primary" href="${esc(upcoming.notePath)}" data-ln-focus>${esc(upcoming.id)} 노트 보기 ↗</a>` : ''}
            <a class="ln-btn${upcoming.notePath ? '' : ' is-primary'}" href="${esc(homePath)}"${upcoming.notePath ? '' : ' data-ln-focus'}>코스 홈 ↗</a>
            <button type="button" class="ln-btn" data-ln-act="replay">이 강의 다시 ↺</button>
            <button type="button" class="ln-btn is-ghost" data-ln-act="close">닫기</button>
          </div>
        </div>`;
    }
    if (!next) {
      const missing = flat.filter(s => !done.has(s.id));
      const firstMissing = missing[0];
      return `
        <div class="ln-end-card" role="dialog" aria-modal="false" aria-labelledby="ln-end-h">
          <div class="ln-end-kicker">✓ ${esc(cur.id)} 완료 · 마지막 강의</div>
          <h2 id="ln-end-h" class="ln-end-title">${esc(CURR.title || '이 코스')}를 끝까지 들었어요</h2>
          <p class="ln-end-sub">${totalCourses}개 강의 · ${totalSessions}편 중 완료 표시 <b>${mainDone(done)}편</b>${
            firstMissing ? ` · 아직 안 들은 강의 ${missing.length}편 (처음: ${esc(firstMissing.id)})` : ''}</p>
          <div class="ln-end-actions">
            <a class="ln-btn is-primary" href="${esc(homePath)}" data-ln-focus>코스 홈으로 ↗</a>
            ${firstMissing && firstMissing.id !== CUR
              ? `<a class="ln-btn" href="${esc(hrefOf(firstMissing))}">${esc(firstMissing.id)} 듣기</a>`
              : `<a class="ln-btn" href="${esc(hrefOf(flat[0]))}">${esc(flat[0].id)}부터 다시</a>`}
            <button type="button" class="ln-btn" data-ln-act="replay">이 강의 다시 ↺</button>
            <button type="button" class="ln-btn is-ghost" data-ln-act="close">닫기</button>
          </div>
        </div>`;
    }
    const newCourse = next.course !== cur.course;
    return `
      <div class="ln-end-card" role="dialog" aria-modal="false" aria-labelledby="ln-end-h">
        <div class="ln-end-kicker">✓ ${esc(cur.id)} 강의 끝 · 세션 ${curIdx + 1}/${totalSessions}</div>
        <div class="ln-end-label">다음 강의${newCourse ? ` · <span class="ln-newcourse">새 강의 ${esc(next.course.id)}</span>` : ''}</div>
        <h2 id="ln-end-h" class="ln-end-title"><span class="ln-tag is-acc">${esc(next.id)}</span> ${esc(next.title)}</h2>
        <p class="ln-end-sub">${esc(next.course.id)} ${esc(next.course.title)} · ${esc(courseCount(next.course))} · 세션 ${curIdx + 2}/${totalSessions}${next.durText ? ` · ${esc(next.durText)}` : ''}</p>
        <div class="ln-end-actions">
          <a class="ln-btn is-primary" href="${esc(hrefOf(next))}" data-ln-focus>다음 강의 시작 →</a>
          <button type="button" class="ln-btn" data-ln-act="replay">이 강의 다시 ↺</button>
          <button type="button" class="ln-btn is-ghost" data-ln-act="close">닫기</button>
        </div>
        <div class="ln-cd" hidden>
          <div class="ln-cd-bar"><span class="ln-cd-fill"></span></div>
          <span class="ln-cd-txt"><b class="ln-cd-n">${AUTO_SEC}</b>초 뒤 자동으로 넘어가요</span>
          <button type="button" class="ln-btn is-small" data-ln-act="cancel">자동 넘김 취소</button>
        </div>
        <div class="ln-end-keys"><kbd>Shift+→</kbd> 다음 강의 · <kbd>Esc</kbd> 닫기</div>
      </div>`;
  }

  function showEnd() {
    const viewport = document.getElementById('slide-viewport');
    if (!viewport) return;
    if (!endEl) {
      endEl = document.createElement('div');
      endEl.id = 'lecture-end';
      endEl.setAttribute('aria-hidden', 'true');
      // 무대 클릭/스와이프(장면 이동·재생 토글)로 번지지 않게
      ['click', 'touchstart', 'touchend', 'pointerdown'].forEach(t =>
        endEl.addEventListener(t, e => e.stopPropagation(), { passive: t.startsWith('touch') }));
      endEl.addEventListener('click', e => {
        const act = e.target.closest('[data-ln-act]')?.dataset.lnAct;
        if (e.target === endEl || act === 'close') hideEnd();
        else if (act === 'cancel') cancelCountdown();
        else if (act === 'toc') {
          hideEnd();
          window.__studyPanels?.openToc();
        }
        else if (act === 'replay') {
          hideEnd();
          player()?.goTo(0, 'jump');
        }
      });
      viewport.appendChild(endEl);
    }
    cancelCountdown();
    endEl.innerHTML = endHtml();
    endEl.classList.add('is-open');
    endEl.setAttribute('aria-hidden', 'false');
    bar.classList.remove('is-next-ready');
    player()?.showDock(false);
    setTimeout(() => {
      try { endEl.querySelector('[data-ln-focus]')?.focus({ preventScroll: true }); } catch (_) {}
    }, 80);

    const s = sceneInfo();
    if (next && s.auto && !isExtra) {
      const cd = endEl.querySelector('.ln-cd');
      const n = endEl.querySelector('.ln-cd-n');
      const fill = endEl.querySelector('.ln-cd-fill');
      cd.hidden = false;
      endEl.classList.add('is-counting');
      const t0 = Date.now();
      countdown = {
        timer: setInterval(() => {
          // 카운트다운 중에 아래 컨트롤에서 자동 넘김을 끄면 멈춰요
          if (!autoOn()) {
            cancelCountdown();
            return;
          }
          const left = AUTO_SEC - (Date.now() - t0) / 1000;
          if (left <= 0) {
            cancelCountdown();
            goLecture(next);
            return;
          }
          n.textContent = String(Math.ceil(left));
          fill.style.transform = `scaleX(${(left / AUTO_SEC).toFixed(3)})`;
        }, 200),
      };
    }
  }

  window.addEventListener('slideplayer:session-complete', () => {
    // study_panels.js 가 같은 이벤트로 완료를 저장한 뒤 그려요
    setTimeout(() => {
      refreshTracks();
      showEnd();
    }, 30);
  });
  window.addEventListener('slideplayer:change', () => {
    if (endEl && endEl.classList.contains('is-open')) hideEnd();
    bar.classList.remove('is-next-ready');
    syncScene();
  });

  /* ---------- 단축키 (장면 이동 →/← 보다 먼저 받아요) ---------- */
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
    let target;
    if ((e.shiftKey && e.code === 'ArrowRight') || (!e.shiftKey && e.code === 'KeyN')) target = 'next';
    else if ((e.shiftKey && e.code === 'ArrowLeft') || (!e.shiftKey && e.code === 'KeyP')) target = 'prev';
    else if (e.code === 'Escape' && endEl && endEl.classList.contains('is-open') && !document.body.classList.contains('panel-open')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      hideEnd();
      return;
    } else if (countdown && !/^(Shift|Control|Alt|Meta|CapsLock)/.test(e.key || '')) {
      cancelCountdown(); // 다른 키를 누르면 자동 넘김을 멈춰요
      return;
    }
    if (!target) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (target === 'next') {
      if (next) goLecture(next);
      else showEnd();
    } else if (prev) {
      goLecture(prev);
    }
  }, true);

  /* ---------- 강의 목록 패널 꾸미기 ---------- */
  const tocBody = document.querySelector('#toc-drawer .toc-body');
  const tocCourses = document.getElementById('toc-courses-list');
  let tocCard = null;

  function renderTocCard() {
    if (!tocBody) return;
    if (!tocCard) {
      tocCard = document.createElement('div');
      tocCard.className = 'ln-toc-card';
      tocBody.insertBefore(tocCard, tocBody.firstChild);
      tocCard.addEventListener('click', e => {
        const a = e.target.closest('[data-ln]');
        if (!a) return;
        e.preventDefault();
        goLecture(a.dataset.ln === 'next' ? next : prev);
      });
    }
    const done = readCompleted();
    const rowCourse = isExtra
      ? `<div class="ln-toc-row"><span class="ln-tag is-extra">추가</span><span><b>추가 자료</b></span><span class="ln-toc-name">본 강의 밖 · 아래 묶음에서 골라 듣기</span></div>`
      : `<div class="ln-toc-row"><span class="ln-tag is-dark">${esc(cur.course.id)}</span><span><b>${esc(courseCount(cur.course))}</b></span><span class="ln-toc-name">${esc(cur.course.title)}</span></div>`;
    const rowSess = `<div class="ln-toc-row"><span class="ln-tag is-acc">${esc(cur.id)}</span><span>${isExtra ? `<b>${esc(extraCount())}</b>` : `세션 <b>${curIdx + 1}</b>/${totalSessions}`}</span><span class="ln-toc-name">${esc(cur.title)}</span></div>`;
    const prevBtn = isExtra
      ? '<span class="ln-btn is-small is-disabled">추가 자료</span>'
      : (prev ? `<a href="${esc(hrefOf(prev))}" data-ln="prev" class="ln-btn is-small">‹ 이전 ${esc(prev.id)}</a>` : '<span class="ln-btn is-small is-disabled">첫 강의</span>');
    const nextBtn = next
      ? `<a href="${esc(hrefOf(next))}" data-ln="next" class="ln-btn is-small is-primary">${isExtra ? '본 강의' : '다음'} ${esc(next.id)} ›</a>`
      : upcoming
        ? `<span class="ln-btn is-small is-disabled">다음 ${esc(upcoming.id)} 준비 중</span>`
        : `<a href="${esc(homePath)}" class="ln-btn is-small is-primary">코스 홈 ↗</a>`;
    tocCard.innerHTML = `
      <div class="ln-toc-k">지금 듣는 위치</div>
      ${rowCourse}
      ${rowSess}
      <div class="ln-toc-row"><span class="ln-toc-scene" id="ln-toc-scene"></span><span class="ln-toc-done">본 강의 완료 ${mainDone(done)}/${totalSessions}</span></div>
      <div class="ln-toc-nav">${prevBtn}${nextBtn}</div>`;
    tocCard.insertBefore(buildTrack('ln-track-toc'), tocCard.querySelector('.ln-toc-nav'));
    syncScene();
  }

  function decorateCourses() {
    if (!tocCourses) return;
    const done = readCompleted();
    [...tocCourses.querySelectorAll('details.toc-course:not(.ln-extras)')].forEach((det, i) => {
      const src = allCourses[i];
      if (!src || det.dataset.lnDone === '1') return;
      det.dataset.lnDone = '1';
      const c = mainOf.get(src);
      if (!c) { det.hidden = true; return; } // 추가 자료만 든 코스는 아래 "추가 자료" 묶음으로
      // 본 코스 안에 섞인 X 세션 줄은 숨겨요
      [...det.querySelectorAll('.toc-session')].forEach(el => {
        const code = el.querySelector('.toc-sess-code');
        if (code && isExtraId(code.textContent.trim())) el.hidden = true;
      });
      const isCur = c === cur.course;
      det.classList.toggle('ln-is-current-course', isCur);
      if (isCur) det.open = true;
      const sumL = det.querySelector('.toc-course-sum-l');
      const n = c.sessions.filter(s => done.has(s.id)).length;
      if (sumL) {
        const badge = document.createElement('span');
        badge.className = 'ln-course-meta';
        badge.innerHTML = `${isCur ? '<span class="ln-course-now">지금</span>' : ''}<span class="ln-course-cnt">${n}/${c.sessions.length}</span>`;
        sumL.after(badge);
      }
    });
  }

  function renderExtras() {
    if (!tocCourses || !extras.length) return;
    if (tocCourses.querySelector('details.ln-extras')) return;
    const done = readCompleted();
    const det = document.createElement('details');
    det.className = 'toc-course ln-extras' + (isExtra ? ' ln-is-current-course' : '');
    det.dataset.lnDone = '1';
    det.open = true;
    det.innerHTML = `
      <summary class="toc-course-sum">
        <span class="toc-course-sum-l">
          <span class="toc-course-tag ln-extras-tag">추가</span>
          <span class="toc-course-name">추가 자료 · 본 강의 밖</span>
        </span>
        <span class="ln-course-meta">${isExtra ? '<span class="ln-course-now">지금</span>' : ''}<span class="ln-course-cnt">${extras.length}편</span></span>
        <span class="toc-course-chev" aria-hidden="true">▸</span>
      </summary>
      <div class="toc-course-list">${extras.map(x => {
        const here = isExtra && x.id === cur.id;
        const tag = x.available ? 'a' : 'div';
        const attrs = x.available
          ? `href="../${esc(x.slug)}/"${here ? ' aria-current="page"' : ''}`
          : 'aria-disabled="true"';
        const badge = here ? '<span class="toc-sess-badge is-now">현재</span>'
          : (!x.available ? '<span class="toc-sess-badge">준비 중</span>' : '');
        return `<${tag} class="toc-session${here ? ' is-current' : ''}${x.available ? '' : ' is-pending'}" ${attrs}>
          ${done.has(x.id) ? '<span class="toc-check" title="완료">✓</span>' : ''}
          <span class="toc-sess-code">${esc(x.id)}</span>
          <span class="toc-sess-title">${esc(x.title)}</span>
          <span class="toc-sess-meta">${x.durText ? `<span class="toc-sess-dur">${esc(x.durText)}</span>` : ''}${badge}</span>
        </${tag}>`;
      }).join('')}</div>`;
    tocCourses.appendChild(det);
  }

  // study_panels.js counts every stored id; recount main sessions only so the pill never shows e.g. 4/3.
  function fixProgressPill() {
    const pill = document.getElementById('toc-prog-pill');
    if (pill) pill.textContent = `완료 ${mainDone(readCompleted())} / ${totalSessions}`;
  }

  function scrollCurrentIntoView() {
    const el = tocCourses && tocCourses.querySelector('.toc-session.is-current');
    if (!el) return;
    try { el.scrollIntoView({ block: 'center' }); } catch (_) {}
  }

  if (tocCourses) {
    const decorateAll = () => {
      decorateCourses();
      renderExtras();
      fixProgressPill();
    };
    new MutationObserver(decorateAll).observe(tocCourses, { childList: true });
    decorateAll();
  }
  const drawer = document.getElementById('toc-drawer');
  if (drawer) {
    let wasOpen = false;
    new MutationObserver(() => {
      const open = drawer.classList.contains('is-open');
      if (open && !wasOpen) {
        renderTocCard();
        decorateCourses();
        renderExtras();
        fixProgressPill();
        setTimeout(scrollCurrentIntoView, 60);
      }
      wasOpen = open;
    }).observe(drawer, { attributes: true, attributeFilter: ['class'] });
  }
  renderTocCard();

  function refreshTracks() {
    const old = bar.querySelector('.ln-track-bar');
    if (old) old.replaceWith(buildTrack('ln-track-bar'));
    renderTocCard();
  }

  /* ---------- 다음/이전 강의로 넘어와서 열렸을 때 ---------- */
  // 0.1초 무음 WAV (8kHz·8bit·mono). 소리 자동 재생 허락 여부만 확인하는 용도예요.
  const SILENT_WAV = (() => {
    const n = 800;
    const b = new Uint8Array(44 + n);
    const v = new DataView(b.buffer);
    const str = (o, t) => { for (let i = 0; i < t.length; i++) b[o + i] = t.charCodeAt(i); };
    str(0, 'RIFF'); v.setUint32(4, 36 + n, true); str(8, 'WAVE'); str(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
    str(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44);
    let bin = '';
    b.forEach(x => { bin += String.fromCharCode(x); });
    return `data:audio/wav;base64,${btoa(bin)}`;
  })();
  const params = new URLSearchParams(location.search);
  if (params.has('continue')) {
    const carryAuto = params.get('auto') === '1';
    params.delete('continue');
    params.delete('auto');
    try {
      const qs = params.toString();
      history.replaceState(null, '', location.pathname + (qs ? `?${qs}` : '') + location.hash);
    } catch (_) {}
    const hint = document.querySelector('#cover-overlay .cover-hint');
    const start = document.getElementById('btn-start');
    if (hint) hint.innerHTML = `<b>${esc(cur.id)}</b> 이어 듣기 준비됨 · 소리가 나도록 ▶ 강의 시작을 눌러 주세요`;
    if (start) start.classList.add('ln-pulse');
    // 브라우저가 "소리 나는" 자동 재생을 허락할 때만 바로 시작, 아니면 시작 버튼을 기다려요.
    // 소리 없는(음소거·볼륨 0) 재생만 허락하는 브라우저도 있어서, 음소거하지 않은 무음 소리로 확인해요.
    const ready = window.__ready || Promise.resolve();
    ready.then(() => {
      const pl0 = player();
      if (!pl0) return;
      if (carryAuto && !pl0.getState().autoAdvance) pl0.toggleAuto();
      const begin = () => {
        const pl = player();
        if (pl && pl.getState().slideIdx < 0) pl.start();
      };
      try {
        if (typeof navigator.getAutoplayPolicy === 'function') {
          if (navigator.getAutoplayPolicy('mediaelement') === 'allowed') begin();
          return;
        }
      } catch (_) {}
      const probe = new Audio(SILENT_WAV);
      probe.muted = false;
      probe.volume = 1;
      let p;
      try { p = probe.play(); } catch (_) { return; }
      if (!p || typeof p.then !== 'function') return;
      p.then(() => {
        try { probe.pause(); } catch (_) {}
        begin();
      }).catch(() => {});
    });
  }

  syncScene();
  (window.__ready || Promise.resolve()).then(() => setTimeout(syncOverlayMetrics, 60));

  window.__lectureNav = {
    current: () => (isExtra
      ? { id: cur.id, extra: true, extraLabel: extraCount(), totalSessions, totalCourses }
      : { id: cur.id, course: cur.course.id, courseLabel: courseCount(cur.course), sessionIdx: curIdx + 1, totalSessions, totalCourses }),
    extras: () => extras.map(x => ({ ...x })),
    prev: prev && prev.id,
    next: next && next.id,
    showEnd,
    hideEnd,
    cancelCountdown,
    isCounting: () => !!countdown,
  };
})();
