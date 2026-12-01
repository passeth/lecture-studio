/* =========================================================================
   lecture-studio — Lecture Engine (lecture_engine.js)
   Turns a visual spec (window.LECTURE_SPEC, one object per episode) into a full explainer film:
   opening card → one "room" per narration scene (layout + header + dot host beats) → end card.
   - Requires: themes.js, stage_kit.js, cues.js (window.CUES / window.EPISODE), the episode spec.
   - Every element is timed from the narration cues: items appear on the word given by `kw`,
     at a fraction `at` of the scene's voice, or spread evenly across it.
   - Vector only: no screenshots, logos or photos from the source lecture. Optional `art` images are yours.
   - See engine/LAYOUTS.md for every layout and field.
   ========================================================================= */
(() => {
  const T = TH();
  const SPEC = window.LECTURE_SPEC;
  if (!SPEC) throw new Error('window.LECTURE_SPEC is required (specs/<ep>.spec.js)');

  const stage = $('#stage');
  const hudLeft = $('#hud-left');
  const hudPill = $('#hud-pill');
  const progFill = $('#hud-prog-fill');

  const SESSION = EP.session || SPEC.session || 'E01';
  const SERIES = SPEC.series || EP.series || '';
  const CORNER_LABEL = SPEC.cornerLabel || (SERIES ? `${SERIES} · ${SESSION}` : SESSION);
  const plan = pickHostPlan(SESSION);

  // Role palette (themes.js). Layout code below only ever uses these names.
  const PAL = {
    deep: T.deep, ocean: T.ocean, forest: T.forest, teal: T.teal, slate: T.slate,
    accent: T.accent, mint: T.mint, sky: T.sky, ice: T.ice, sage: T.sage, seafoam: T.seafoam,
    paper: T.paper, ink: T.ink, muted: T.muted, coral: T.spark, sparkSoft: T.sparkSoft, sparkBg: T.sparkBg,
    floorSand: T.floorSand,
  };
  const ROOM_PRESETS = T.rooms;
  const DEFAULT_CYCLE = T.cycle;

  const cueAt = (scId, kw, fallbackFrac = 0.25) => {
    const s = SC[scId];
    if (!s) return 0;
    if (kw && s.words && s.words.length) {
      const m = s.words.find(w => (w.r && w.r.includes(kw)) || (w.d && w.d.includes(kw)));
      if (m) return m.t;
    }
    return s.vo + s.adur * clamp01(fallbackFrac);
  };

  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  if (hudLeft) {
    hudLeft.style.visibility = 'visible';
    hudLeft.innerHTML = `<span class="hud-dot" style="background:${PAL.coral};"></span><span style="font-size:19px;font-weight:800;">${esc(CORNER_LABEL)}</span>`;
  }

  const endStart = C.end_start || (DUR - (EP.endcard_dur || 5.8));
  const openDur = C.opening_dur || EP.opening_dur || 4.4;

  const HUD_SEG = [[0, true, '']];
  const DOT_TRACK = [];

  // =========================================================================
  // 1. Opening card (0 .. openDur)
  // =========================================================================
  const rOpen = makeRoom(PAL.deep, T.floorSand, 24, 10);
  const opInner = mk(rOpen, '', '', 'position:absolute;inset:0;');
  const opBadge = mk(opInner, 'hm-pill acc', esc(SPEC.badge || (SERIES ? `${SERIES} · ${SESSION}` : SESSION)),
    `left:96px;top:124px;font-size:21px;padding:9px 26px;border-color:${PAL.mint};letter-spacing:0.04em;`);
  const title = EP.title || SPEC.title || '';
  const titleSize = title.length > 26 ? 68 : 78;
  const opTitle = mk(opInner, 'h-hero',
    `<span style="color:${PAL.paper};">${esc(title)}</span>`,
    `position:absolute;left:96px;top:210px;max-width:1180px;font-size:${titleSize}px;line-height:1.18;letter-spacing:-0.03em;white-space:normal;word-break:keep-all;`);
  const opSub = mk(opInner, 'body-l', esc(EP.subtitle || SPEC.subtitle || ''),
    `position:absolute;left:100px;top:430px;max-width:1160px;color:${PAL.mint};font-weight:700;font-size:34px;white-space:normal;line-height:1.35;`);

  const opPills = SPEC.openingHighlights || [];
  let opCard = null;
  if (opPills.length) {
    opCard = mk(opInner, '',
      `<div class="mono" style="font-size:16px;color:${PAL.accent};margin-bottom:10px;letter-spacing:0.06em;">${esc(SPEC.highlightsLabel || 'TODAY')} · ${esc(SESSION)}</div>` +
      opPills.map((p, idx) => {
        const bgs = [PAL.ocean, PAL.accent, PAL.ink];
        const fgs = [PAL.paper, PAL.paper, PAL.mint];
        return `<div style="background:${bgs[idx % 3]};color:${fgs[idx % 3]};padding:10px 16px;border-radius:12px;font-weight:800;font-size:20px;margin-bottom:${idx < opPills.length - 1 ? 8 : 0}px;">${esc(p)}</div>`;
      }).join(''),
      `position:absolute;left:96px;top:548px;width:560px;background:${PAL.paper};border:2.5px solid ${PAL.ink};border-radius:22px;padding:18px 20px;box-shadow:0 20px 38px -14px rgba(5,16,28,0.48);`);
  }

  animPop(opBadge, 0.22, 0.50, 24, 'bouncy', 0.82);
  animReveal(opTitle, 0.34, 0.62, 0, 32, 'surface');
  animReveal(opSub, 0.68, 0.52, 0, 22, 'reveal');
  if (opCard) animPop(opCard, 0.92, 0.60, 42, 'bouncy', 0.84);
  markPop(0.50, 'open_dot');
  controlRoom(rOpen, 0, openDur + 0.08);

  DOT_TRACK.push({
    t0: 0,
    t1: openDur,
    groundY: 816,
    beats: [
      { at: 0.06, x: 1520, y: 748, action: plan.openingMotion, expr: plan.openingExpr, say: SPEC.openingSay || `${SESSION}`, saySide: 'top-left', scale: 1.32 },
      { at: 0.68, x: 1520, y: 748, action: 'nod', expr: 'happy', say: SPEC.openingSay || `${SESSION}`, saySide: 'top-left', scale: 1.32 },
    ],
  });

  // Optional images on any scene: art: [{ src, x, y, w, h, kw|at, shadow }]
  const placeArt = (room, sc, spec) => {
    (spec.art || []).forEach((a, i) => {
      const base = window.ART_BASE !== undefined ? window.ART_BASE : '../../art/';
      const wrap = mk(room, '', '', `position:absolute;left:${a.x || 1300}px;top:${a.y || 300}px;width:${a.w || 480}px;height:${a.h || 480}px;transform-origin:50% 92%;z-index:${a.z || 5};`);
      if (a.shadow !== false) mk(wrap, 'gshadow', '', `left:${Math.round((a.w || 480) * 0.14)}px;bottom:-10px;width:${Math.round((a.w || 480) * 0.72)}px;height:28px;`);
      mkImg(wrap, /^(https?:|data:|\/|\.)/.test(a.src) ? a.src : base + a.src, 'cutout', `left:0;top:0;width:${a.w || 480}px;height:${a.h || 480}px;`);
      const t0 = a.kw ? cueAt(sc.id, a.kw, 0.2) : sc.vo + sc.adur * clamp01(a.at !== undefined ? a.at : 0.15 + i * 0.2);
      animPop(wrap, t0, 0.6, 60, 'bouncy', 0.8);
      markPop(t0, `${sc.id}_art${i}`);
    });
  };

  // =========================================================================
  // 2. 장면별 빌더 (SPEC.scenes 순회)
  // =========================================================================
  const makeHeader = (room, sc, spec, isDark) => {
    const fg = isDark ? PAL.paper : PAL.ink;
    const subCol = isDark ? PAL.sky : PAL.muted;
    const hText = spec.heading || sc.title || '';
    const hSize = hText.length > 36 ? 42 : (hText.length > 28 ? 48 : 54);
    const hTitle = mk(room, 'h-ch',
      `<span class="hash" style="color:${isDark ? PAL.mint : PAL.accent};">##</span>${esc(hText)}`,
      `position:absolute;left:96px;top:92px;max-width:1360px;color:${fg};font-size:${hSize}px;line-height:1.15;white-space:normal;`);
    animReveal(hTitle, sc.start + 0.06, 0.44, 0, 22, 'surface');

    if (spec.sub) {
      const subEl = mk(room, 'gt-line', '',
        `position:absolute;left:100px;top:164px;max-width:1440px;color:${subCol};font-size:23px;font-weight:700;white-space:normal;`);
      animReveal(subEl, sc.start + 0.25, 0.40, 0, 14, 'reveal');
      subEl.innerHTML = `<span class="gt" style="color:${isDark ? PAL.mint : PAL.accent};">&gt;</span>${esc(spec.sub)}`;
    }

    if (spec.tag) {
      const tagCls = isDark ? 'hm-pill mint' : 'hm-pill ink';
      const tg = mk(room, tagCls, esc(spec.tag),
        'right:96px;top:98px;font-size:19px;padding:8px 22px;');
      animPop(tg, sc.start + 0.18, 0.45, 16, 'bouncy', 0.84);
    }

    if (spec.footnote) {
      const fn = mk(room, '', esc(spec.footnote),
        `position:absolute;left:96px;top:848px;font-size:17px;font-weight:700;color:${isDark ? 'rgba(241,246,245,0.72)' : 'rgba(16,32,44,0.68)'};`);
      animReveal(fn, sc.vo + sc.adur * 0.15, 0.4, 0, 10, 'reveal');
    }
  };

  // 공용 타임스탬프 분배 (항목이 3~6초마다 고르게 등장)
  const itemTime = (sc, idx, total, item) => {
    if (item && item.kw) return cueAt(sc.id, item.kw, (idx + 0.4) / Math.max(1, total + 0.4));
    if (item && item.at !== undefined) return sc.vo + sc.adur * clamp01(item.at);
    const span = Math.max(3, sc.adur * 0.78);
    return sc.vo + 0.20 + (idx / Math.max(1, total)) * span;
  };

  // ---- 레이아웃 1: bubbles_checklist ----
  const buildBubblesChecklist = (room, sc, spec, isDark) => {
    const bubs = spec.bubbles || [];
    bubs.forEach((b, i) => {
      const y = 236 + i * 168;
      const x = 96 + (i % 2) * 46;
      const el = mk(room, 'hm-bub tail-l',
        (b.who ? `<div class="mono" style="font-size:16px;color:${PAL.accent};margin-bottom:4px;">${esc(b.who)}</div>` : '') +
        `<div style="font-size:28px;font-weight:900;color:${PAL.ink};">${esc(b.text)}</div>`,
        `left:${x}px;top:${y}px;width:780px;padding:18px 26px;background:${b.alert ? PAL.sparkBg : PAL.paper};border:2.5px solid ${b.alert ? PAL.coral : PAL.ink};`);
      const t0 = itemTime(sc, i, bubs.length + 1, b);
      animPop(el, t0, 0.48, 28, 'bouncy', 0.85);
      markPop(t0, `${sc.id}_b${i}`);
    });

    const list = spec.checklist || [];
    if (list.length) {
      const box = mk(room, '',
        `<div class="mono" style="font-size:17px;color:${PAL.mint};font-weight:800;margin-bottom:14px;">${esc(spec.listTitle || 'CHECKLIST')}</div>`,
        `position:absolute;left:980px;top:236px;width:720px;padding:24px 28px;background:${PAL.deep};border:3px solid ${PAL.mint};border-radius:24px;box-shadow:0 20px 38px -14px rgba(0,0,0,0.42);`);
      animPop(box, sc.vo + 0.35, 0.50, 26, 'bouncy', 0.88);
      list.forEach((ck, ci) => {
        const done = ck.done !== false;
        const row = mk(box, '',
          `<span class="mono" style="display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9px;background:${done ? PAL.mint : 'rgba(241,246,245,0.16)'};color:${done ? PAL.ink : PAL.paper};font-weight:900;margin-right:14px;flex-shrink:0;">${done ? '✓' : '□'}</span>` +
          `<span style="font-size:23px;font-weight:800;color:${PAL.paper};">${esc(ck.text || ck)}</span>`,
          `display:flex;align-items:center;padding:12px 14px;margin-bottom:10px;background:color-mix(in srgb, ${PAL.paper} 8%, transparent);border-radius:14px;`);
        const t0 = itemTime(sc, ci + 1, list.length + 1, ck);
        animPop(row, t0, 0.44, 18, 'bouncy', 0.88);
      });
    }
  };

  // ---- 레이아웃 2: strip_timeline ----
  const buildStripTimeline = (room, sc, spec, isDark) => {
    let topY = 236;
    if (spec.topBadges && spec.topBadges.length) {
      const row = mk(room, '', '', 'position:absolute;left:96px;top:224px;display:flex;gap:18px;flex-wrap:wrap;max-width:1728px;');
      spec.topBadges.forEach((b, i) => {
        const pill = mk(row, '',
          `<span class="mono" style="font-size:15px;color:${PAL.mint};margin-right:8px;">${esc(b.role || 'LABEL')}</span>` +
          `<span style="font-size:23px;font-weight:900;color:${PAL.paper};">${esc(b.name || b)}</span>`,
          `padding:11px 22px;background:${PAL.deep};border:2.5px solid ${PAL.mint};border-radius:16px;box-shadow:0 10px 22px -10px rgba(0,0,0,0.38);`);
        animPop(pill, sc.vo + 0.15 + i * 0.45, 0.44, 18, 'bouncy', 0.86);
      });
      topY = 316;
    }

    const items = spec.items || [];
    const n = items.length;
    const perRow = n <= 5 ? n : Math.ceil(n / 2);
    const gap = 18;
    const cardW = Math.floor((1728 - (perRow - 1) * gap) / Math.max(1, perRow));
    const cardH = n <= 5 ? 276 : 210;

    // 연결 선 SVG
    const svg = svgIn(room, 1920, 1080);
    if (n <= 5 && n > 1) {
      const ly = topY + cardH / 2;
      const p = svgPath(svg, `M 140 ${ly} L 1780 ${ly}`, isDark ? PAL.mint : PAL.ocean, 6);
      animDraw(p, sc.vo + 0.25, Math.max(1.2, sc.adur * 0.65), 'camera');
    }

    const bgSeq = [PAL.deep, PAL.ocean, PAL.accent, PAL.forest, PAL.slate];
    items.forEach((it, i) => {
      const r = Math.floor(i / perRow);
      const c = i % perRow;
      const x = 96 + c * (cardW + gap);
      const y = topY + r * (cardH + 22);
      const active = it.active;
      const muted = it.muted;
      const bg = muted ? 'rgba(148,163,184,0.22)' : (it.color || bgSeq[i % bgSeq.length]);
      const fg = muted ? (isDark ? `color-mix(in srgb, ${PAL.paper} 60%, transparent)` : `color-mix(in srgb, ${PAL.ink} 55%, transparent)`) : PAL.paper;
      const border = active ? `3.5px solid ${PAL.coral}` : (isDark ? `2.5px solid color-mix(in srgb, ${PAL.mint} 55%, transparent)` : `2.5px solid ${PAL.ink}`);
      const el = mk(room, '',
        `<div class="mono" style="font-size:17px;font-weight:800;color:${active ? PAL.sparkSoft : PAL.mint};margin-bottom:8px;">${esc(it.k || `0${i + 1}`)}</div>` +
        `<div style="font-size:${n > 5 ? 23 : 27}px;font-weight:900;color:${fg};line-height:1.25;margin-bottom:10px;">${esc(it.title)}</div>` +
        `<div style="font-size:${n > 5 ? 17 : 19}px;font-weight:650;color:${fg};opacity:0.90;line-height:1.42;">${esc(it.desc || '')}</div>` +
        (it.badge ? `<div class="mono" style="display:inline-block;margin-top:12px;padding:4px 12px;border-radius:999px;background:${active ? PAL.coral : 'rgba(241,246,245,0.16)'};color:${PAL.paper};font-size:15px;font-weight:800;">${esc(it.badge)}</div>` : ''),
        `position:absolute;left:${x}px;top:${y}px;width:${cardW}px;min-height:${cardH}px;padding:20px 22px;background:${bg};border:${border};border-radius:20px;box-shadow:0 16px 32px -14px rgba(8,22,34,0.38);`);
      const t0 = itemTime(sc, i, n, it);
      animPop(el, t0, 0.48, 28, 'bouncy', 0.85);
      markPop(t0, `${sc.id}_t${i}`);
    });

    if (spec.bottomBar) {
      const bb = mk(room, '',
        `<span style="color:${PAL.mint};margin-right:14px;">▸</span><span>${esc(spec.bottomBar)}</span>`,
        `position:absolute;left:96px;top:${n <= 5 ? topY + cardH + 34 : 762}px;width:1728px;padding:18px 28px;background:${PAL.deep};color:${PAL.paper};border:2.5px solid ${PAL.mint};border-radius:18px;font-size:24px;font-weight:800;`);
      animPop(bb, sc.vo + sc.adur * 0.72, 0.48, 20, 'bouncy', 0.88);
    }
  };

  // ---- 레이아웃 3: bridge_compare ----
  const buildBridgeCompare = (room, sc, spec, isDark) => {
    const L = spec.left || {};
    const R = spec.right || {};
    const mkSide = (side, x, defaultBg) => {
      const box = mk(room, '',
        `<div class="mono" style="font-size:18px;color:${side.accent || PAL.mint};font-weight:800;margin-bottom:8px;">${esc(side.k || '')}</div>` +
        `<div style="font-size:34px;font-weight:900;color:${side.fg || PAL.paper};margin-bottom:18px;">${esc(side.title || '')}</div>`,
        `position:absolute;left:${x}px;top:240px;width:680px;min-height:460px;padding:28px 30px;background:${side.bg || defaultBg};border:3px solid ${isDark ? PAL.mint : PAL.ink};border-radius:26px;box-shadow:0 22px 42px -16px rgba(8,22,34,0.40);`);
      const tBase = side.at !== undefined ? sc.vo + sc.adur * side.at : sc.vo + (x < 500 ? 0.25 : sc.adur * 0.34);
      animPop(box, tBase, 0.52, 34, 'bouncy', 0.86);
      (side.items || []).forEach((it, idx) => {
        const isAlert = typeof it === 'object' && it.alert;
        const txt = typeof it === 'string' ? it : it.text;
        const row = mk(box, '',
          `<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${isAlert ? PAL.coral : (side.accent || PAL.mint)};margin-right:12px;flex-shrink:0;"></span>` +
          `<span>${esc(txt)}</span>`,
          `display:flex;align-items:center;padding:13px 18px;margin-bottom:10px;background:${side.itemBg || 'rgba(241,246,245,0.12)'};color:${side.fg || PAL.paper};border-radius:14px;font-size:22px;font-weight:800;`);
        animPop(row, tBase + 0.35 + idx * Math.min(2.2, (sc.adur * 0.25) / Math.max(1, (side.items || []).length)), 0.42, 16, 'bouncy', 0.90);
      });
      return box;
    };
    mkSide(L, 96, PAL.deep);
    mkSide(R, 1144, PAL.forest);

    // 중앙 다리 / 연결 배지
    const br = spec.bridge || {};
    const svg = svgIn(room, 1920, 1080);
    const p1 = svgPath(svg, 'M 780 468 L 1140 468', br.color || PAL.coral, 8);
    animDraw(p1, sc.vo + sc.adur * 0.55, 0.65, 'camera');
    const brBox = mk(room, '',
      `<div class="mono" style="font-size:15px;color:${PAL.mint};margin-bottom:4px;">${esc(br.k || 'BRIDGE')}</div>` +
      `<div style="font-size:25px;font-weight:900;color:${PAL.paper};line-height:1.28;">${esc(br.text || '↔')}</div>`,
      `position:absolute;left:806px;top:404px;width:308px;padding:18px 20px;text-align:center;background:${PAL.ink};border:3px solid ${PAL.coral};border-radius:20px;box-shadow:0 18px 34px -12px rgba(0,0,0,0.45);z-index:20;`);
    const tBr = sc.vo + sc.adur * 0.58;
    animPop(brBox, tBr, 0.50, 26, 'bouncy', 0.80);
    markPop(tBr, `${sc.id}_bridge`);

    if (spec.bottomBar) {
      const bb = mk(room, '', esc(spec.bottomBar),
        `position:absolute;left:96px;top:736px;width:1728px;padding:18px 28px;text-align:center;background:${PAL.paper};color:${PAL.ink};border:3px solid ${PAL.accent};border-radius:20px;font-size:25px;font-weight:900;`);
      animPop(bb, sc.vo + sc.adur * 0.78, 0.48, 22, 'bouncy', 0.88);
    }
  };

  // ---- 레이아웃 4: hero_quote ----
  const buildHeroQuote = (room, sc, spec, isDark) => {
    const qBox = mk(room, '',
      (spec.eyebrow ? `<div class="mono" style="font-size:19px;color:${PAL.mint};margin-bottom:12px;">${esc(spec.eyebrow)}</div>` : '') +
      `<div style="font-size:${spec.quoteSize || 54}px;font-weight:900;color:${PAL.paper};line-height:1.25;">${esc(spec.quote || '')}</div>` +
      (spec.quoteKo ? `<div style="font-size:30px;font-weight:800;color:${PAL.mint};margin-top:14px;">${esc(spec.quoteKo)}</div>` : ''),
      `position:absolute;left:96px;top:226px;width:1728px;padding:34px 40px;background:${PAL.deep};border:3px solid ${PAL.mint};border-radius:26px;box-shadow:0 22px 44px -16px rgba(0,0,0,0.44);`);
    animPop(qBox, sc.vo + 0.12, 0.52, 30, 'bouncy', 0.88);

    if (spec.twist) {
      const tw = mk(room, 'hm-pill spark', esc(spec.twist),
        'right:126px;top:256px;font-size:26px;padding:10px 26px;z-index:22;');
      const tTw = cueAt(sc.id, spec.twistKw, 0.55);
      animPop(tw, tTw, 0.48, 24, 'bouncy', 0.72);
      markPop(tTw, `${sc.id}_twist`);
    }

    const rows = spec.rows || [];
    rows.forEach((rw, i) => {
      const cols = [PAL.ocean, PAL.accent, PAL.forest, PAL.slate];
      const el = mk(room, '',
        `<span class="mono" style="background:${PAL.mint};color:${PAL.ink};padding:5px 14px;border-radius:10px;font-size:20px;font-weight:900;margin-right:18px;flex-shrink:0;">${esc(rw.k || `0${i + 1}`)}</span>` +
        `<span style="font-size:26px;font-weight:900;color:${PAL.paper};">${esc(rw.text || rw)}</span>`,
        `position:absolute;left:96px;top:${474 + i * 102}px;width:1520px;display:flex;align-items:center;padding:20px 28px;background:${cols[i % 4]};border:2.5px solid ${PAL.paper};border-radius:18px;box-shadow:0 14px 28px -12px rgba(0,0,0,0.36);`);
      const t0 = itemTime(sc, i, rows.length, rw);
      animPop(el, t0, 0.48, 26, 'bouncy', 0.86);
      markPop(t0, `${sc.id}_r${i}`);
    });
  };

  // ---- 레이아웃 5: cards_grid ----
  const buildCardsGrid = (room, sc, spec, isDark) => {
    const cards = spec.cards || [];
    const n = cards.length;
    const cols = spec.cols || (n <= 3 ? n : n === 4 ? 2 : n <= 6 ? 3 : 4);
    const rows = Math.ceil(n / cols);
    const gapX = 24, gapY = 22;
    const totalW = 1728;
    const cw = Math.floor((totalW - (cols - 1) * gapX) / cols);
    const ch = rows === 1 ? 450 : 254;
    const startY = 232;
    const palette = [PAL.deep, PAL.ocean, PAL.accent, PAL.forest, PAL.slate, PAL.teal];

    cards.forEach((cd, i) => {
      const c = i % cols;
      const r = Math.floor(i / cols);
      const x = 96 + c * (cw + gapX);
      const y = startY + r * (ch + gapY);
      const bg = cd.light ? PAL.paper : (cd.bg || palette[i % palette.length]);
      const fg = cd.light ? PAL.ink : PAL.paper;
      const acc = cd.alert ? PAL.coral : (cd.light ? PAL.ocean : PAL.mint);
      const el = mk(room, '',
        `<div class="mono" style="font-size:17px;color:${acc};font-weight:800;margin-bottom:8px;">${esc(cd.k || `0${i + 1}`)}</div>` +
        `<div style="font-size:${cols >= 3 ? 27 : 31}px;font-weight:900;color:${fg};line-height:1.24;margin-bottom:12px;">${esc(cd.title)}</div>` +
        `<div style="font-size:${cols >= 3 ? 19 : 21}px;font-weight:650;color:${fg};opacity:0.92;line-height:1.44;white-space:pre-line;">${esc(cd.body || '')}</div>` +
        (cd.stamp ? `<div class="mono" style="display:inline-block;margin-top:14px;padding:6px 14px;border-radius:10px;background:${cd.alert ? PAL.coral : PAL.mint};color:${cd.alert ? PAL.paper : PAL.ink};font-size:16px;font-weight:900;">${esc(cd.stamp)}</div>` : ''),
        `position:absolute;left:${x}px;top:${y}px;width:${cw}px;min-height:${ch}px;padding:24px 26px;background:${bg};border:3px solid ${cd.alert ? PAL.coral : (isDark ? 'rgba(123,224,195,0.58)' : PAL.ink)};border-radius:22px;box-shadow:0 18px 34px -14px rgba(8,22,34,0.36);`);
      const t0 = itemTime(sc, i, n, cd);
      animPop(el, t0, 0.48, 28, 'bouncy', 0.85);
      markPop(t0, `${sc.id}_c${i}`);
    });

    if (spec.bottomBar) {
      const bb = mk(room, '', esc(spec.bottomBar),
        `position:absolute;left:96px;top:768px;width:1728px;padding:16px 28px;text-align:center;background:${PAL.deep};color:${PAL.mint};border:2.5px solid ${PAL.mint};border-radius:18px;font-size:23px;font-weight:900;`);
      animPop(bb, sc.vo + sc.adur * 0.78, 0.48, 20, 'bouncy', 0.88);
    }
  };

  // ---- 레이아웃 6: loop_cycle ----
  const buildLoopCycle = (room, sc, spec, isDark) => {
    const nodes = spec.nodes || [];
    const svg = svgIn(room, 1920, 1080);
    const cx = 560, cy = 505, rx = 310, ry = 185;
    const n = nodes.length;
    const pts = nodes.map((_, i) => {
      const ang = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      return { x: cx + rx * Math.cos(ang), y: cy + ry * Math.sin(ang) };
    });

    // 순환 화살표 곡선
    const ring = svgPath(svg, `M ${cx - rx} ${cy} A ${rx} ${ry} 0 1 1 ${cx + rx} ${cy} A ${rx} ${ry} 0 1 1 ${cx - rx} ${cy}`,
      isDark ? PAL.mint : PAL.ocean, 7);
    animDraw(ring, sc.vo + 0.25, Math.max(1.2, sc.adur * 0.5), 'camera');

    // 중앙 라벨
    const ctr = mk(room, '',
      `<div class="mono" style="font-size:16px;color:${PAL.mint};">${esc(spec.centerK || 'LOOP')}</div>` +
      `<div style="font-size:25px;font-weight:900;color:${PAL.paper};">${esc(spec.centerTitle || '')}</div>`,
      `position:absolute;left:${cx - 130}px;top:${cy - 44}px;width:260px;padding:14px 16px;text-align:center;background:${PAL.ink};border:2.5px solid ${PAL.coral};border-radius:18px;z-index:15;`);
    animPop(ctr, sc.vo + 0.20, 0.48, 20, 'bouncy', 0.84);

    const bgs = [PAL.deep, PAL.ocean, PAL.accent, PAL.forest, PAL.slate];
    nodes.forEach((nd, i) => {
      const w = n <= 2 ? 420 : 300;
      const el = mk(room, '',
        `<div class="mono" style="font-size:15px;color:${PAL.mint};font-weight:800;margin-bottom:4px;">${esc(nd.k || `STEP ${i + 1}`)}</div>` +
        `<div style="font-size:23px;font-weight:900;color:${PAL.paper};margin-bottom:4px;">${esc(nd.title)}</div>` +
        `<div style="font-size:17px;color:${PAL.paper};opacity:0.9;line-height:1.35;">${esc(nd.desc || '')}</div>`,
        `position:absolute;left:${Math.round(pts[i].x - w / 2)}px;top:${Math.round(pts[i].y - 62)}px;width:${w}px;padding:16px 20px;background:${nd.bg || bgs[i % bgs.length]};border:3px solid ${nd.alert ? PAL.coral : PAL.paper};border-radius:20px;box-shadow:0 16px 32px -14px rgba(0,0,0,0.42);z-index:18;`);
      const t0 = itemTime(sc, i, n + 1, nd);
      animPop(el, t0, 0.48, 24, 'bouncy', 0.85);
      markPop(t0, `${sc.id}_n${i}`);
    });

    // 우측 설명 카드들
    const notes = spec.notes || [];
    notes.forEach((nt, ni) => {
      const el = mk(room, '',
        `<div class="mono" style="font-size:16px;color:${nt.alert ? PAL.coral : PAL.accent};font-weight:800;margin-bottom:6px;">${esc(nt.k || 'NOTE')}</div>` +
        `<div style="font-size:24px;font-weight:900;color:${PAL.ink};margin-bottom:6px;">${esc(nt.title)}</div>` +
        `<div style="font-size:19px;color:${PAL.muted};font-weight:700;line-height:1.42;">${esc(nt.desc || '')}</div>`,
        `position:absolute;left:1080px;top:${246 + ni * 184}px;width:744px;padding:22px 26px;background:${PAL.paper};border:3px solid ${nt.alert ? PAL.coral : PAL.ink};border-radius:22px;box-shadow:0 16px 30px -14px rgba(8,22,34,0.34);`);
      animPop(el, itemTime(sc, ni + 1, notes.length + 2, nt), 0.48, 24, 'bouncy', 0.86);
    });
  };

  // ---- 레이아웃 7: code_steps ----
  const buildCodeSteps = (room, sc, spec, isDark) => {
    const codeBox = mk(room, 'hm-code',
      `<div class="hm-code-hdr" style="display:flex;justify-content:space-between;align-items:center;">` +
      `<span>${esc(spec.codeHeader || 'TRACE / CODE')}</span>` +
      (spec.codeBadge ? `<span style="background:${spec.codeAlert ? PAL.coral : PAL.accent};color:${PAL.paper};padding:4px 12px;border-radius:999px;font-size:15px;">${esc(spec.codeBadge)}</span>` : '') +
      `</div>`,
      'left:96px;top:234px;width:960px;padding:24px 28px;');
    animPop(codeBox, sc.vo + 0.15, 0.50, 28, 'bouncy', 0.88);

    const lines = spec.lines || [];
    lines.forEach((ln, i) => {
      const isObj = typeof ln === 'object';
      const txt = isObj ? ln.text : ln;
      const hi = isObj && ln.hi;
      const err = isObj && ln.alert;
      const row = mk(codeBox, `hm-code-line ${hi ? 'hi' : ''}`,
        esc(txt),
        `font-size:21px;line-height:1.52;padding:7px 12px;margin:4px 0;${err ? `background:color-mix(in srgb, ${PAL.coral} 22%, transparent);border-left:4px solid ${PAL.coral};color:${PAL.sparkSoft};` : ''}`);
      const t0 = itemTime(sc, i, lines.length, isObj ? ln : null);
      animReveal(row, t0, 0.36, 14, 0, 'reveal');
      markTick(t0, `${sc.id}_ln${i}`);
    });

    const pins = spec.pins || [];
    pins.forEach((pn, pi) => {
      const el = mk(room, '',
        `<span class="mono" style="background:${pn.alert ? PAL.coral : PAL.accent};color:${PAL.paper};padding:5px 12px;border-radius:9px;font-size:17px;font-weight:900;margin-right:14px;flex-shrink:0;">${esc(pn.k || `0${pi + 1}`)}</span>` +
        `<div><div style="font-size:22px;font-weight:900;color:${PAL.ink};">${esc(pn.title)}</div>` +
        (pn.desc ? `<div style="font-size:17px;color:${PAL.muted};font-weight:700;margin-top:3px;">${esc(pn.desc)}</div>` : '') + `</div>`,
        `position:absolute;left:1098px;top:${234 + pi * Math.min(132, Math.floor(540 / Math.max(1, pins.length)))}px;width:726px;display:flex;align-items:center;padding:16px 22px;background:${PAL.paper};border:2.5px solid ${pn.alert ? PAL.coral : PAL.ink};border-radius:18px;box-shadow:0 14px 28px -12px rgba(8,22,34,0.32);`);
      const t0 = itemTime(sc, pi, pins.length, pn);
      animPop(el, t0, 0.46, 22, 'bouncy', 0.86);
      markPop(t0, `${sc.id}_p${pi}`);
    });
  };

  // ---- 레이아웃 8: router_hub ----
  const buildRouterHub = (room, sc, spec, isDark) => {
    const lefts = spec.left || [];
    const rights = spec.right || [];
    const hub = spec.hub || { k: 'CORE', title: 'Hub' };
    const svg = svgIn(room, 1920, 1080);

    const hubEl = mk(room, '',
      `<div class="mono" style="font-size:17px;color:${PAL.mint};font-weight:800;margin-bottom:6px;">${esc(hub.k || 'HUB')}</div>` +
      `<div style="font-size:32px;font-weight:900;color:${PAL.paper};line-height:1.22;">${esc(hub.title)}</div>` +
      (hub.desc ? `<div style="font-size:18px;color:${PAL.seafoam};font-weight:700;margin-top:10px;line-height:1.4;">${esc(hub.desc)}</div>` : ''),
      `position:absolute;left:724px;top:372px;width:472px;padding:28px 30px;text-align:center;background:${PAL.deep};border:4px solid ${PAL.mint};border-radius:28px;box-shadow:0 24px 48px -16px rgba(0,0,0,0.48);z-index:20;`);
    animPop(hubEl, sc.vo + 0.18, 0.52, 26, 'bouncy', 0.82);

    const lStep = Math.min(138, Math.floor(520 / Math.max(1, lefts.length)));
    const lStart = Math.round(490 - ((lefts.length - 1) * lStep) / 2);
    lefts.forEach((it, i) => {
      const y = lStart + i * lStep;
      const p = svgPath(svg, `M 556 ${y} C 640 ${y}, 640 480, 724 480`, isDark ? PAL.mint : PAL.ocean, 4.5);
      const t0 = itemTime(sc, i, lefts.length + rights.length, it);
      animDraw(p, t0, 0.55, 'camera');
      const el = mk(room, '',
        `<div class="mono" style="font-size:15px;color:${PAL.accent};font-weight:800;">${esc(it.k || 'IN')}</div>` +
        `<div style="font-size:22px;font-weight:900;color:${PAL.ink};">${esc(it.title || it)}</div>` +
        (it.desc ? `<div style="font-size:16px;color:${PAL.muted};font-weight:700;margin-top:2px;">${esc(it.desc)}</div>` : ''),
        `position:absolute;left:96px;top:${y - 46}px;width:460px;padding:15px 22px;background:${PAL.paper};border:2.5px solid ${PAL.ink};border-radius:18px;box-shadow:0 12px 24px -10px rgba(0,0,0,0.32);`);
      animPop(el, t0, 0.44, 20, 'bouncy', 0.86);
    });

    const rStep = Math.min(116, Math.floor(540 / Math.max(1, rights.length)));
    const rStart = Math.round(490 - ((rights.length - 1) * rStep) / 2);
    rights.forEach((it, i) => {
      const y = rStart + i * rStep;
      const p = svgPath(svg, `M 1196 480 C 1280 480, 1280 ${y}, 1364 ${y}`, isDark ? PAL.sky : PAL.accent, 4.5);
      const t0 = itemTime(sc, lefts.length + i, lefts.length + rights.length, it);
      animDraw(p, t0, 0.55, 'camera');
      const el = mk(room, '',
        `<div class="mono" style="font-size:15px;color:${PAL.mint};font-weight:800;">${esc(it.k || 'TOOL')}</div>` +
        `<div style="font-size:21px;font-weight:900;color:${PAL.paper};">${esc(it.title || it)}</div>` +
        (it.desc ? `<div style="font-size:15.5px;color:${PAL.ice};font-weight:600;margin-top:2px;">${esc(it.desc)}</div>` : ''),
        `position:absolute;left:1364px;top:${y - 42}px;width:460px;padding:14px 20px;background:${it.bg || PAL.ocean};border:2.5px solid ${PAL.mint};border-radius:18px;box-shadow:0 12px 24px -10px rgba(0,0,0,0.34);`);
      animPop(el, t0, 0.44, 20, 'bouncy', 0.86);
    });

    if (spec.bottomBar) {
      const bb = mk(room, '', esc(spec.bottomBar),
        `position:absolute;left:96px;top:768px;width:1728px;padding:16px 26px;text-align:center;background:${PAL.ink};color:${PAL.mint};border:2.5px solid ${PAL.mint};border-radius:18px;font-size:22px;font-weight:800;`);
      animPop(bb, sc.vo + sc.adur * 0.78, 0.48, 18, 'bouncy', 0.88);
    }
  };

  // ---- 레이아웃 9: floorplan_trace (side card + typed step trace (thought · action · observation)) ----
  const buildFloorplanTrace = (room, sc, spec, isDark) => {
    // left: optional context card
    if (spec.sideCard) {
      const scd = spec.sideCard;
      const box = mk(room, '',
        `<div class="mono" style="font-size:17px;color:${PAL.mint};margin-bottom:10px;">${esc(scd.k || 'CONTEXT')}</div>` +
        `<div style="font-size:32px;font-weight:900;color:${PAL.paper};line-height:1.3;margin-bottom:16px;">${esc(scd.title)}</div>` +
        `<div style="font-size:21px;color:${PAL.ice};font-weight:700;line-height:1.5;white-space:pre-line;">${esc(scd.body || '')}</div>`,
        `position:absolute;left:96px;top:234px;width:780px;padding:32px 34px;background:${PAL.deep};border:3px solid ${PAL.mint};border-radius:26px;box-shadow:0 22px 42px -16px rgba(0,0,0,0.42);`);
      animPop(box, sc.vo + 0.15, 0.50, 26, 'bouncy', 0.88);
    }

    // right: colored step rows
    const steps = spec.steps || [];
    const typeStyle = {
      thought: { lbl: '생각', bg: PAL.accent, fg: PAL.paper, badge: PAL.mint, bfg: PAL.ink },
      action:  { lbl: '행동', bg: PAL.ocean, fg: PAL.paper, badge: PAL.sky, bfg: PAL.ink },
      obs:     { lbl: '관찰', bg: PAL.ice, fg: PAL.ink, badge: PAL.ink, bfg: PAL.paper },
      warn:    { lbl: '경고', bg: PAL.sparkBg, fg: PAL.ink, badge: PAL.coral, bfg: PAL.paper },
      done:    { lbl: '완료', bg: PAL.forest, fg: PAL.paper, badge: PAL.mint, bfg: PAL.ink },
    };
    const stepH = Math.min(96, Math.floor(560 / Math.max(1, steps.length)));
    steps.forEach((st, i) => {
      const ts = typeStyle[st.type] || typeStyle.thought;
      const el = mk(room, '',
        `<span class="mono" style="background:${ts.badge};color:${ts.bfg};padding:5px 12px;border-radius:9px;font-size:16px;font-weight:900;margin-right:14px;flex-shrink:0;">${esc(st.lbl || ts.lbl)}</span>` +
        `<span style="font-size:${steps.length > 6 ? 19 : 21}px;font-weight:800;color:${ts.fg};line-height:1.3;">${esc(st.text)}</span>`,
        `position:absolute;left:912px;top:${234 + i * stepH}px;width:912px;display:flex;align-items:center;padding:${steps.length > 6 ? '11px 18px' : '15px 22px'};background:${ts.bg};border:2.5px solid ${PAL.ink};border-radius:16px;box-shadow:0 12px 24px -12px rgba(0,0,0,0.34);`);
      const t0 = itemTime(sc, i, steps.length, st);
      animPop(el, t0, 0.44, 20, 'bouncy', 0.88);
      markTick(t0, `${sc.id}_s${i}`);
    });
  };


  // ---- layout: chart (data-driven bars / hbars / line; numbers come from the spec, never invented) ----
  const buildChart = (room, sc, spec, isDark) => {
    const ch = spec.chart || {};
    const kind = ch.type || 'bars';
    const notes = spec.notes || [];
    const W = notes.length ? 1160 : 1728;
    const H = 584;
    const box = mk(room, '', '', `position:absolute;left:96px;top:228px;width:${W}px;height:${H}px;background:${PAL.deep};border:3px solid ${PAL.mint};border-radius:26px;box-shadow:0 22px 44px -16px rgba(0,0,0,0.45);`);
    animPop(box, sc.vo + 0.12, 0.48, 24, 'bouncy', 0.90);
    const svg = svgIn(box, W, H);
    const num = v => (typeof v === 'number' ? v.toLocaleString('en-US') : String(v));
    const fmt = v => (ch.format ? ch.format.replace('{v}', num(v)) : `${num(v)}${ch.unit || ''}`);
    const pad = { l: kind === 'hbars' ? 300 : 90, r: 50, t: ch.title ? 86 : 50, b: kind === 'hbars' ? 40 : 86 };
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    let html = '';
    if (ch.title) html += `<text x="34" y="54" font-size="26" font-weight="900" fill="${PAL.paper}">${esc(ch.title)}</text>`;
    if (ch.source) html += `<text x="${W - 34}" y="${H - 18}" text-anchor="end" font-size="16" font-weight="700" fill="${PAL.sky}">${esc(ch.source)}</text>`;

    if (kind === 'line') {
      const series = ch.series || [];
      const xl = ch.xLabels || [];
      const n = Math.max(2, ...series.map(s => (s.points || []).length), xl.length);
      const allV = series.flatMap(s => s.points || []);
      const max = ch.max !== undefined ? ch.max : Math.max(1, ...allV) * 1.1;
      const min = ch.min !== undefined ? ch.min : 0;
      const X = i => pad.l + (i / (n - 1)) * iw;
      const Y = v => pad.t + ih - ((v - min) / (max - min)) * ih;
      html += `<line x1="${pad.l}" y1="${pad.t + ih}" x2="${pad.l + iw}" y2="${pad.t + ih}" stroke="${PAL.sky}" stroke-opacity="0.45" stroke-width="2.5"/>`;
      html += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${pad.t + ih}" stroke="${PAL.sky}" stroke-opacity="0.45" stroke-width="2.5"/>`;
      xl.forEach((lb, i) => { html += `<text x="${X(i)}" y="${pad.t + ih + 38}" text-anchor="middle" font-size="20" font-weight="800" fill="${PAL.ice}">${esc(lb)}</text>`; });
      svg.innerHTML = html;
      const cols = [PAL.mint, PAL.coral, PAL.sky, PAL.seafoam];
      series.forEach((s, si) => {
        const pts = s.points || [];
        const d = pts.map((v, i) => `${i ? 'L' : 'M'} ${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
        const col = s.alert ? PAL.coral : (s.color || cols[si % cols.length]);
        const p = svgPath(svg, d, col, 7);
        const t0 = s.kw ? cueAt(sc.id, s.kw, 0.25 + si * 0.25) : sc.vo + sc.adur * (0.18 + si * 0.28);
        animDraw(p, t0, Math.max(1.0, sc.adur * 0.3), 'camera');
        markTick(t0, `${sc.id}_line${si}`);
        if (pts.length) {
          const lab = mk(box, `hm-pill ${s.alert ? 'spark' : 'mint'}`, esc(s.name || ''),
            `left:${Math.min(W - 260, X(pts.length - 1) - 40)}px;top:${Math.max(12, Y(pts[pts.length - 1]) - 64)}px;font-size:19px;padding:6px 16px;`);
          animPop(lab, t0 + 0.8, 0.44, 14, 'bouncy', 0.84);
        }
      });
    } else {
      const items = ch.items || [];
      const n = items.length;
      const max = ch.max !== undefined ? ch.max : Math.max(1, ...items.map(it => it.value)) * 1.08;
      svg.innerHTML = html;
      items.forEach((it, i) => {
        const col = it.alert ? PAL.coral : (it.color || (i % 2 ? PAL.sky : PAL.mint));
        const t0 = itemTime(sc, i, n, it);
        const u0 = clamp01(it.value / max);
        let bar, lbl, val;
        if (kind === 'hbars') {
          const rowH = Math.min(84, ih / Math.max(1, n));
          const y = pad.t + i * rowH + rowH * 0.18;
          const bh = rowH * 0.64;
          lbl = mk(box, '', esc(it.label), `position:absolute;left:30px;top:${y + bh / 2 - 16}px;width:${pad.l - 50}px;text-align:right;font-size:22px;font-weight:800;color:${PAL.paper};`);
          bar = mk(box, '', '', `position:absolute;left:${pad.l}px;top:${y}px;height:${bh}px;width:${Math.max(6, iw * u0)}px;background:${col};border-radius:10px;transform-origin:0 50%;`);
          val = mk(box, 'mono', esc(fmt(it.value)), `position:absolute;left:${pad.l + Math.max(6, iw * u0) + 14}px;top:${y + bh / 2 - 15}px;font-size:22px;font-weight:900;color:${PAL.paper};`);
          onFrame(t => { const u = prog(t, t0, t0 + 0.7, 'surface'); bar.style.transform = `scaleX(${u.toFixed(4)})`; bar.style.opacity = t < t0 ? '0' : '1'; });
        } else {
          const slot = iw / Math.max(1, n);
          const bw = Math.min(150, slot * 0.6);
          const x = pad.l + i * slot + (slot - bw) / 2;
          const bhMax = ih * u0;
          bar = mk(box, '', '', `position:absolute;left:${x}px;top:${pad.t + ih - bhMax}px;width:${bw}px;height:${Math.max(4, bhMax)}px;background:${col};border-radius:12px 12px 4px 4px;transform-origin:50% 100%;`);
          lbl = mk(box, '', esc(it.label), `position:absolute;left:${x - 40}px;top:${pad.t + ih + 14}px;width:${bw + 80}px;text-align:center;font-size:21px;font-weight:800;color:${PAL.ice};line-height:1.25;`);
          val = mk(box, 'mono', esc(fmt(it.value)), `position:absolute;left:${x - 40}px;top:${pad.t + ih - bhMax - 40}px;width:${bw + 80}px;text-align:center;font-size:24px;font-weight:900;color:${PAL.paper};`);
          onFrame(t => { const u = prog(t, t0, t0 + 0.7, 'surface'); bar.style.transform = `scaleY(${u.toFixed(4)})`; bar.style.opacity = t < t0 ? '0' : '1'; });
        }
        animReveal(lbl, t0, 0.4, 0, 10, 'reveal');
        animReveal(val, t0 + 0.45, 0.4, 0, 10, 'reveal');
        markPop(t0, `${sc.id}_bar${i}`);
      });
    }

    notes.forEach((nt, ni) => {
      const el = mk(room, '',
        `<div class="mono" style="font-size:16px;color:${nt.alert ? PAL.coral : PAL.accent};font-weight:800;margin-bottom:6px;">${esc(nt.k || 'NOTE')}</div>` +
        `<div style="font-size:25px;font-weight:900;color:${PAL.ink};margin-bottom:8px;">${esc(nt.title)}</div>` +
        `<div style="font-size:19px;color:${PAL.muted};font-weight:700;line-height:1.42;">${esc(nt.desc || '')}</div>`,
        `position:absolute;left:1294px;top:${228 + ni * 194}px;width:530px;padding:22px 26px;background:${PAL.paper};border:3px solid ${nt.alert ? PAL.coral : PAL.ink};border-radius:22px;box-shadow:0 16px 32px -14px rgba(0,0,0,0.34);`);
      animPop(el, itemTime(sc, ni + 1, notes.length + 1, nt), 0.48, 22, 'bouncy', 0.86);
    });
  };

  // ---- 레이아웃 13: data_table ----
  const buildDataTable = (room, sc, spec, isDark) => {
    const cols = spec.headers || [];
    const rows = spec.rows || [];
    const box = mk(room, '', '', `position:absolute;left:96px;top:228px;width:1160px;background:${PAL.deep};border:3px solid ${PAL.mint};border-radius:24px;padding:18px 24px;box-shadow:0 22px 42px -16px rgba(0,0,0,0.45);`);
    animPop(box, sc.vo + 0.12, 0.46, 22, 'bouncy', 0.90);

    const hdr = mk(box, '',
      cols.map((h, ci) => `<div style="flex:${ci === 0 ? 1.8 : 1};text-align:${ci === 0 ? 'left' : 'center'};">${esc(h)}</div>`).join(''),
      `display:flex;align-items:center;padding:12px 16px;color:${PAL.mint};font-family:var(--f-mono);font-size:19px;font-weight:900;border-bottom:2px solid color-mix(in srgb, ${PAL.mint} 35%, transparent);`);

    const padY = rows.length > 8 ? '8px 16px' : '13px 16px';
    const fz = rows.length > 8 ? '19px' : '22px';
    rows.forEach((rw, ri) => {
      const hi = rw.hi;
      const al = rw.alert;
      const bg = al ? `color-mix(in srgb, ${PAL.coral} 22%, transparent)` : (hi ? `color-mix(in srgb, ${PAL.mint} 20%, transparent)` : (ri % 2 ? `color-mix(in srgb, ${PAL.paper} 5%, transparent)` : 'transparent'));
      const el = mk(box, '',
        rw.cells.map((c, ci) => `<div style="flex:${ci === 0 ? 1.8 : 1};text-align:${ci === 0 ? 'left' : 'center'};font-weight:${ci === 0 || hi || al ? 900 : 700};">${esc(c)}</div>`).join(''),
        `display:flex;align-items:center;padding:${padY};background:${bg};color:${PAL.paper};border-radius:10px;font-size:${fz};margin-top:4px;`);
      const t0 = itemTime(sc, ri, rows.length, rw);
      animReveal(el, t0, 0.34, 10, 0, 'reveal');
    });

    const notes = spec.notes || [];
    notes.forEach((nt, ni) => {
      const el = mk(room, '',
        `<div class="mono" style="font-size:16px;color:${nt.alert ? PAL.coral : PAL.accent};font-weight:800;margin-bottom:6px;">${esc(nt.k || 'INSIGHT')}</div>` +
        `<div style="font-size:25px;font-weight:900;color:${PAL.ink};margin-bottom:8px;">${esc(nt.title)}</div>` +
        `<div style="font-size:19px;color:${PAL.muted};font-weight:700;line-height:1.42;">${esc(nt.desc || '')}</div>`,
        `position:absolute;left:1294px;top:${228 + ni * 194}px;width:530px;padding:22px 26px;background:${PAL.paper};border:3px solid ${nt.alert ? PAL.coral : PAL.ink};border-radius:22px;box-shadow:0 16px 32px -14px rgba(0,0,0,0.34);`);
      animPop(el, itemTime(sc, ni + 1, notes.length + 1, nt), 0.48, 22, 'bouncy', 0.86);
    });
  };

  // ---- 레이아웃 14: flow_pipeline (다단계 수평/수직 흐름 · 사례 스토리보드) ----
  const buildFlowPipeline = (room, sc, spec, isDark) => {
    const steps = spec.steps || [];
    const n = steps.length;
    const isVert = spec.vertical || n > 4;
    const svg = svgIn(room, 1920, 1080);

    if (!isVert) {
      const gap = 34;
      const cw = Math.floor((1728 - (n - 1) * gap) / Math.max(1, n));
      const bgs = [PAL.deep, PAL.ocean, PAL.accent, PAL.forest];
      steps.forEach((st, i) => {
        const x = 96 + i * (cw + gap);
        const bg = st.light ? PAL.paper : (st.bg || bgs[i % bgs.length]);
        const fg = st.light ? PAL.ink : PAL.paper;
        const el = mk(room, '',
          `<div class="mono" style="font-size:17px;color:${st.alert ? PAL.coral : (st.light ? PAL.ocean : PAL.mint)};font-weight:800;margin-bottom:10px;">${esc(st.k || `STEP 0${i + 1}`)}</div>` +
          `<div style="font-size:28px;font-weight:900;color:${fg};line-height:1.25;margin-bottom:12px;">${esc(st.title)}</div>` +
          `<div style="font-size:20px;font-weight:650;color:${fg};opacity:0.92;line-height:1.45;white-space:pre-line;">${esc(st.body || '')}</div>` +
          (st.badge ? `<div class="mono" style="display:inline-block;margin-top:16px;padding:6px 14px;border-radius:10px;background:${st.alert ? PAL.coral : PAL.mint};color:${st.alert ? PAL.paper : PAL.ink};font-size:16px;font-weight:900;">${esc(st.badge)}</div>` : ''),
          `position:absolute;left:${x}px;top:246px;width:${cw}px;min-height:430px;padding:26px 26px;background:${bg};border:3px solid ${st.alert ? PAL.coral : (isDark ? PAL.mint : PAL.ink)};border-radius:24px;box-shadow:0 20px 38px -16px rgba(0,0,0,0.38);`);
        const t0 = itemTime(sc, i, n, st);
        animPop(el, t0, 0.48, 28, 'bouncy', 0.85);
        markPop(t0, `${sc.id}_f${i}`);
        if (i < n - 1) {
          const ax = x + cw + 6;
          const p = svgPath(svg, `M ${ax} 460 L ${ax + gap - 12} 460`, isDark ? PAL.mint : PAL.ink, 6);
          animDraw(p, t0 + 0.25, 0.35, 'camera');
        }
      });
    } else {
      const stepH = Math.min(116, Math.floor(550 / Math.max(1, n)));
      const bgs = [PAL.deep, PAL.ocean, PAL.accent, PAL.forest, PAL.slate];
      steps.forEach((st, i) => {
        const y = 232 + i * stepH;
        const el = mk(room, '',
          `<span class="mono" style="background:${st.alert ? PAL.coral : PAL.mint};color:${st.alert ? PAL.paper : PAL.ink};padding:6px 14px;border-radius:10px;font-size:18px;font-weight:900;margin-right:18px;flex-shrink:0;">${esc(st.k || `0${i + 1}`)}</span>` +
          `<div style="flex:1;"><span style="font-size:24px;font-weight:900;color:${PAL.paper};margin-right:14px;">${esc(st.title)}</span>` +
          `<span style="font-size:20px;color:${PAL.ice};font-weight:650;">${esc(st.body || '')}</span></div>`,
          `position:absolute;left:96px;top:${y}px;width:1520px;display:flex;align-items:center;padding:18px 26px;background:${st.bg || bgs[i % bgs.length]};border:2.5px solid ${st.alert ? PAL.coral : PAL.mint};border-radius:18px;box-shadow:0 14px 28px -12px rgba(0,0,0,0.35);`);
        const t0 = itemTime(sc, i, n, st);
        animPop(el, t0, 0.46, 22, 'bouncy', 0.87);
        markPop(t0, `${sc.id}_v${i}`);
      });
    }

    if (spec.bottomBar) {
      const bb = mk(room, '', esc(spec.bottomBar),
        `position:absolute;left:96px;top:724px;width:1728px;padding:18px 28px;text-align:center;background:${PAL.paper};color:${PAL.ink};border:3px solid ${PAL.accent};border-radius:20px;font-size:24px;font-weight:900;`);
      animPop(bb, sc.vo + sc.adur * 0.72, 0.48, 20, 'bouncy', 0.88);
    }
  };

  // =========================================================================
  // 2. Scenes (one room per narration scene)
  // =========================================================================
  SPEC.scenes.forEach((sp, idx) => {
    const sc = SC[sp.id];
    if (!sc) return;
    const presetKey = sp.room || DEFAULT_CYCLE[idx % DEFAULT_CYCLE.length];
    const pr = ROOM_PRESETS[presetKey] || ROOM_PRESETS.ice;
    const room = makeRoom(pr.wall, pr.floor, 22, 20 + idx);
    makeHeader(room, sc, sp, pr.dark);

    switch (sp.layout) {
      case 'bubbles_checklist': buildBubblesChecklist(room, sc, sp, pr.dark); break;
      case 'strip_timeline':    buildStripTimeline(room, sc, sp, pr.dark); break;
      case 'bridge_compare':    buildBridgeCompare(room, sc, sp, pr.dark); break;
      case 'hero_quote':        buildHeroQuote(room, sc, sp, pr.dark); break;
      case 'cards_grid':        buildCardsGrid(room, sc, sp, pr.dark); break;
      case 'loop_cycle':        buildLoopCycle(room, sc, sp, pr.dark); break;
      case 'code_steps':        buildCodeSteps(room, sc, sp, pr.dark); break;
      case 'router_hub':        buildRouterHub(room, sc, sp, pr.dark); break;
      case 'trace':
      case 'floorplan_trace':   buildFloorplanTrace(room, sc, sp, pr.dark); break;
      case 'chart':             buildChart(room, sc, sp, pr.dark); break;
      case 'blank':             break;
      case 'data_table':        buildDataTable(room, sc, sp, pr.dark); break;
      case 'flow_pipeline':
      default:                  buildFlowPipeline(room, sc, sp, pr.dark); break;
    }
    placeArt(room, sc, sp);

    const nextSc = idx + 1 < SPEC.scenes.length ? SC[SPEC.scenes[idx + 1].id] : null;
    const tEnd = nextSc ? nextSc.start + 0.08 : endStart + 0.08;
    controlRoom(room, sc.start, tEnd);
    markCut(sc.start, `cut_${sc.id}`);

    const shortLbl = `${String(idx + 1).padStart(2, '0')} · ${sp.short || sc.title.slice(0, 18)}`;
    HUD_SEG.push([sc.start, pr.dark, shortLbl]);

    // Dot host beats for this scene (spec.dot overrides the default walk-through)
    const defaultDot = [
      { at: 0.04, x: 340, y: 690, action: idx % 2 === 0 ? 'bounce_in' : 'roll_in', expr: 'excited', scale: 1.08 },
      { at: 0.40, x: 960, y: 660, action: 'point', angle: -115, expr: 'focused', scale: 1.10 },
      { at: 0.76, x: 1520, y: 710, action: 'nod', expr: 'happy', scale: 1.08 },
    ];
    DOT_TRACK.push({
      t0: sc.start,
      t1: nextSc ? nextSc.start : endStart,
      groundY: 836,
      room,
      avoidText: true,
      beats: sp.dot && sp.dot.length ? sp.dot : defaultDot,
    });
  });

  // =========================================================================
  // 3. End card (endStart .. DUR)
  // =========================================================================
  const rEnd = makeRoom(PAL.deep, PAL.paper, 24, 90);
  const endTitle = mk(rEnd, 'h-hero',
    `<span style="color:${PAL.paper};">${esc(EP.title || SPEC.title)}</span><span style="color:${PAL.coral};">●</span>`,
    `position:absolute;left:96px;right:96px;top:150px;text-align:center;font-size:${titleSize - 6}px;line-height:1.18;white-space:normal;`);
  const endCard = mk(rEnd, '',
    `<div class="hm-pill acc" style="position:static;display:inline-block;font-size:19px;padding:7px 20px;margin-bottom:18px;">${esc(SPEC.oneLineLabel || '한 줄 정리')}</div>` +
    `<div style="font-size:44px;font-weight:900;color:${PAL.ink};line-height:1.34;word-break:keep-all;">${esc(EP.one_line || SPEC.oneLine || '')}</div>`,
    `position:absolute;left:120px;top:372px;width:1120px;padding:38px 46px;background:${PAL.paper};border:3px solid ${PAL.ink};border-radius:28px;box-shadow:0 24px 48px -18px rgba(0,0,0,0.48);`);
  const endFoot = mk(rEnd, '', esc(SPEC.footnote || EP.disclaimer || ''),
    `position:absolute;left:0;right:0;bottom:48px;text-align:center;font-size:20px;font-weight:700;color:${PAL.muted};`);

  animReveal(endTitle, endStart + 0.14, 0.50, 0, 26, 'surface');
  animPop(endCard, endStart + 0.36, 0.56, 32, 'bouncy', 0.86);
  animReveal(endFoot, endStart + 0.60, 0.45, 0, 12, 'reveal');
  markCut(endStart, 'cut_endcard');
  controlRoom(rEnd, endStart, DUR + 0.5);
  HUD_SEG.push([endStart, true, '']);

  DOT_TRACK.push({
    t0: endStart,
    t1: DUR + 0.5,
    groundY: 816,
    beats: [
      { at: 0.06, x: 1620, y: 746, action: plan.endcardMotion, expr: plan.endcardExpr, say: SPEC.endcardSay || '수고하셨어요!', saySide: 'top-left', scale: 1.28 },
      { at: 0.52, x: 1620, y: 746, action: 'nod', expr: plan.endcardExpr, say: SPEC.endcardSay || '수고하셨어요!', saySide: 'top-left', scale: 1.28 },
    ],
  });

  // =========================================================================
  // 4. HUD contrast + progress bar
  // =========================================================================
  onFrame(t => {
    if (progFill) progFill.style.transform = `scaleX(${(t / DUR).toFixed(4)})`;
    let cur = HUD_SEG[0];
    for (let i = 0; i < HUD_SEG.length; i++) {
      if (t >= HUD_SEG[i][0]) cur = HUD_SEG[i];
    }
    const isDark = cur[1];
    if (hudLeft) hudLeft.style.color = isDark ? PAL.paper : PAL.ink;
    if (hudPill) {
      hudPill.textContent = cur[2];
      hudPill.style.opacity = cur[2] ? '1' : '0';
      hudPill.style.color = isDark ? PAL.paper : PAL.ink;
      hudPill.style.background = isDark ? `color-mix(in srgb, ${PAL.paper} 14%, transparent)` : `color-mix(in srgb, ${PAL.ink} 9%, transparent)`;
      hudPill.style.border = `1.5px solid ${isDark ? 'rgba(241,246,245,0.34)' : 'rgba(16,32,44,0.26)'}`;
    }
  });

  // =========================================================================
  // 5. Dot host controller (one host for the whole film) + live underline FX
  // =========================================================================
  const dotFxSvg = svgIn(stage, 1920, 1080);
  dotFxSvg.id = 'dot-fx-svg';
  dotFxSvg.style.zIndex = '92';
  dotFxSvg.style.pointerEvents = 'none';

  const dotHost = makeDotHost('#stage', {
    x: 1520,
    y: 748,
    groundY: 816,
    size: 118,
    z: 95,
  });

  // =========================================================================
  // 5-A. Keep the dot off text: measure text boxes once per scene, nudge beats to free space
  // =========================================================================
  const measureRoomTextRects = (room) => {
    const rects = [];
    if (!room) return rects;
    const savedRoom = {
      display: room.style.display,
      visibility: room.style.visibility,
      opacity: room.style.opacity,
      transform: room.style.transform,
    };
    room.style.display = 'block';
    room.style.visibility = 'hidden';
    room.style.opacity = '1';
    room.style.transform = 'none';

    const savedKids = [];
    room.querySelectorAll('*').forEach(el => {
      if (el.style && (el.style.transform || el.style.opacity === '0')) {
        savedKids.push([el, el.style.transform, el.style.opacity]);
        el.style.transform = 'none';
        el.style.opacity = '1';
      }
    });

    const sr = stage.getBoundingClientRect();
    const sx = sr.width > 0 ? 1920 / sr.width : 1;
    const sy = sr.height > 0 ? 1080 / sr.height : 1;
    const pad = 12;
    const addRect = (r) => {
      if (!r || r.width < 3 || r.height < 3) return;
      const x0 = (r.left - sr.left) * sx - pad;
      const y0 = (r.top - sr.top) * sy - pad;
      const x1 = (r.right - sr.left) * sx + pad;
      const y1 = (r.bottom - sr.top) * sy + pad;
      if (x1 <= 0 || y1 <= 0 || x0 >= 1920 || y0 >= 1080) return;
      rects.push([x0, y0, x1, y1]);
    };

    const tw = document.createTreeWalker(room, NodeFilter.SHOW_TEXT);
    const rng = document.createRange();
    let tn;
    while ((tn = tw.nextNode())) {
      if (!tn.nodeValue || !tn.nodeValue.trim()) continue;
      const pe = tn.parentElement;
      if (!pe || pe.tagName === 'SCRIPT' || pe.tagName === 'STYLE') continue;
      try {
        rng.selectNodeContents(tn);
        const crs = rng.getClientRects();
        for (let i = 0; i < crs.length; i++) addRect(crs[i]);
      } catch {}
    }
    room.querySelectorAll('svg text, .hm-pill').forEach(el => {
      try { addRect(el.getBoundingClientRect()); } catch {}
    });

    for (let i = 0; i < savedKids.length; i++) {
      const [el, tr, op] = savedKids[i];
      el.style.transform = tr;
      el.style.opacity = op;
    }
    room.style.display = savedRoom.display;
    room.style.visibility = savedRoom.visibility;
    room.style.opacity = savedRoom.opacity;
    room.style.transform = savedRoom.transform;
    return rects;
  };

  const dotOverlapArea = (cx, cy, r, rects) => {
    const ax0 = cx - r, ay0 = cy - r, ax1 = cx + r, ay1 = cy + r;
    let area = 0;
    for (let i = 0; i < rects.length; i++) {
      const b = rects[i];
      const ox = Math.min(ax1, b[2]) - Math.max(ax0, b[0]);
      if (ox <= 0) continue;
      const oy = Math.min(ay1, b[3]) - Math.max(ay0, b[1]);
      if (oy > 0) area += ox * oy;
    }
    return area;
  };

  const findSafeDotPos = (tx, ty, r, rects) => {
    const X_MIN = 88, X_MAX = 1832, Y_MIN = 228, Y_MAX = 804;
    const cx0 = Math.max(X_MIN, Math.min(X_MAX, tx));
    const cy0 = Math.max(Y_MIN, Math.min(Y_MAX, ty));
    if (dotOverlapArea(cx0, cy0, r, rects) === 0) {
      return { x: cx0, y: cy0, nudged: false, area: 0 };
    }
    let best = { x: cx0, y: cy0, area: dotOverlapArea(cx0, cy0, r, rects), score: 1e15, nudged: true };
    const evalCand = (cx, cy, bonus = 0) => {
      if (cx < X_MIN || cx > X_MAX || cy < Y_MIN || cy > Y_MAX) return;
      const area = dotOverlapArea(cx, cy, r, rects);
      const dist = Math.hypot(cx - tx, cy - ty);
      const score = area * 10000 + dist + bonus;
      if (score < best.score) best = { x: cx, y: cy, area, score, nudged: true };
    };
    const radii = [36, 72, 110, 152, 198, 248, 305, 370, 445, 530, 630];
    for (let ri = 0; ri < radii.length; ri++) {
      const rad = radii[ri];
      for (let ai = 0; ai < 16; ai++) {
        const ang = (ai / 16) * Math.PI * 2;
        evalCand(tx + Math.cos(ang) * rad, ty + Math.sin(ang) * rad);
      }
      if (best.area === 0) break;
    }
    // 여백 포켓(오른쪽/왼쪽 가장자리, 하단 여백 선반, 중앙 틈)도 항상 검토
    for (let x = 140; x <= 1780; x += 120) {
      evalCand(x, 782, 12);
      evalCand(x, 800, 18);
    }
    for (let y = 260; y <= 780; y += 74) {
      evalCand(1796, y, 16);
      evalCand(1750, y, 14);
      evalCand(124, y, 22);
    }
    for (let y = 270; y <= 760; y += 80) {
      evalCand(960, y, 8);
    }
    return best;
  };

  const resolveSegBeats = (seg) => {
    if (seg._resolved) return seg._resolved;
    const segDur = Math.max(0.5, seg.t1 - seg.t0);
    const rects = seg.avoidText && seg.room ? measureRoomTextRects(seg.room) : [];
    const out = (seg.beats || []).map((orig) => {
      const bt = Object.assign({}, orig);
      bt._at = bt.at > 1 ? clamp01(bt.at / segDur) : (bt.at || 0);
      if (!seg.avoidText || !rects.length) {
        bt._sx = bt.x !== undefined ? bt.x : 960;
        bt._sy = bt.y !== undefined ? bt.y : 700;
        return bt;
      }
      const sc = bt.scale || 1.08;
      const r = Math.ceil(60 * sc);
      if (bt.action === 'underline') {
        const ux0 = bt.ux0 !== undefined ? bt.ux0 : ((bt.x || 600) - 180);
        let uy0 = bt.uy0 !== undefined ? bt.uy0 : ((bt.y || 520) + 52);
        const ux1 = bt.ux1 !== undefined ? bt.ux1 : ((bt.x || 600) + 180);
        let uy1 = bt.uy1 !== undefined ? bt.uy1 : uy0;
        if (Math.abs(uy1 - uy0) <= 4 && rects.length) {
          const lx0 = Math.min(ux0, ux1), lx1 = Math.max(ux0, ux1);
          let yLine = uy0;
          for (let pass = 0; pass < 3; pass++) {
            let maxBot = null;
            for (let i = 0; i < rects.length; i++) {
              const b = rects[i];
              if (b[0] + 10 < lx1 && b[2] - 10 > lx0 && yLine > b[1] + 10 && yLine < b[3] - 6) {
                const cand = b[3] - 4;
                if (maxBot === null || cand > maxBot) maxBot = cand;
              }
            }
            if (maxBot === null) break;
            yLine = Math.min(822, maxBot);
          }
          uy0 = yLine;
          uy1 = yLine;
          bt._uy0 = uy0;
          bt._uy1 = uy1;
        }
        const off = r + 10;
        const pathClear = (dy) => {
          for (const u of [0, 0.35, 0.7, 1]) {
            const px = lerp(ux0, ux1, u);
            const py = lerp(uy0, uy1, u) + dy;
            if (py < 228 || py > 804 || dotOverlapArea(px, py, r, rects) > 0) return false;
          }
          return true;
        };
        if (pathClear(off)) {
          bt._uMode = 'below';
          bt._uDy = off;
          bt._sx = ux0;
          bt._sy = uy0 + off;
          bt._ex = ux1;
          bt._ey = uy1 + off;
        } else if (pathClear(-off)) {
          bt._uMode = 'above';
          bt._uDy = -off;
          bt._sx = ux0;
          bt._sy = uy0 - off;
          bt._ex = ux1;
          bt._ey = uy1 - off;
        } else {
          bt._uMode = 'beside';
          const safe = findSafeDotPos(ux1 + r + 16, uy1, r, rects);
          bt._sx = safe.x;
          bt._sy = safe.y;
          bt._ex = safe.x;
          bt._ey = safe.y;
        }
      } else {
        const tx = bt.x !== undefined ? bt.x : 960;
        const ty = bt.y !== undefined ? bt.y : 700;
        const safe = findSafeDotPos(tx, ty, r, rects);
        bt._sx = safe.x;
        bt._sy = safe.y;
        bt._ex = safe.x;
        bt._ey = safe.y;
        if (safe.nudged && (bt.action === 'point' || !bt.action)) {
          bt.angle = Math.round(Math.atan2(ty - safe.y, tx - safe.x) * 180 / Math.PI);
        }
        if (bt.say && !bt.saySide) {
          bt.saySide = safe.x > 1020 ? 'top-left' : 'top-right';
        }
      }
      return bt;
    });
    seg._resolved = out;
    return out;
  };

  onFrame(t => {
    let seg = DOT_TRACK[0];
    for (let i = 0; i < DOT_TRACK.length; i++) {
      if (t >= DOT_TRACK[i].t0) seg = DOT_TRACK[i];
    }
    const segDur = Math.max(0.5, seg.t1 - seg.t0);
    const localU = clamp01((t - seg.t0) / segDur);
    const beats = resolveSegBeats(seg);

    // 현재 비트와 이전 비트 찾기
    let bi = 0;
    for (let i = 0; i < beats.length; i++) {
      if (localU >= beats[i]._at) bi = i;
    }
    const b = beats[bi];
    const prev = bi > 0 ? beats[bi - 1] : b;
    const bStart = seg.t0 + b._at * segDur;
    const nextAt = bi + 1 < beats.length ? beats[bi + 1]._at : 1;
    const bDur = Math.max(0.8, (nextAt - b._at) * segDur);
    const elapsed = Math.max(0, t - bStart);

    // 이전 비트 및 현재 비트의 underline FX 렌더 (장면 내 유지)
    let fxHtml = '';
    for (let i = 0; i <= bi; i++) {
      const bt = beats[i];
      if (bt.action === 'underline') {
        const ux0 = bt.ux0 !== undefined ? bt.ux0 : ((bt.x || 600) - 180);
        const uy0 = bt._uy0 !== undefined ? bt._uy0 : (bt.uy0 !== undefined ? bt.uy0 : ((bt.y || 520) + 52));
        const ux1 = bt.ux1 !== undefined ? bt.ux1 : ((bt.x || 600) + 180);
        const uy1 = bt._uy1 !== undefined ? bt._uy1 : (bt.uy1 !== undefined ? bt.uy1 : uy0);
        const btStart = seg.t0 + bt._at * segDur;
        const btMoved = i > 0 && (Math.abs((beats[i - 1]._ex ?? beats[i - 1]._sx) - bt._sx) > 6 || Math.abs((beats[i - 1]._ey ?? beats[i - 1]._sy) - bt._sy) > 6);
        const drawStart = btStart + (btMoved ? 0.42 : 0.05);
        const p = clamp01((t - drawStart) / (bt.uDur || 0.72));
        if (p > 0.01) {
          const ex = lerp(ux0, ux1, EASE.camera(p));
          const ey = lerp(uy0, uy1, EASE.camera(p));
          const col = bt.uCol || PAL.coral;
          fxHtml +=
            `<line x1="${ux0}" y1="${uy0}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${col}" stroke-width="11" stroke-linecap="round" opacity="0.28"/>` +
            `<line x1="${ux0}" y1="${uy0}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${col}" stroke-width="5.5" stroke-linecap="round"/>` +
            `<circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="5" fill="${PAL.paper}" stroke="${col}" stroke-width="2.5"/>`;
        }
      }
    }
    dotFxSvg.innerHTML = fxHtml;

    // 비트 간 위치 이동(0.45초 포물선 점프)
    const hopDur = 0.45;
    const prevEndX = prev._ex !== undefined ? prev._ex : prev._sx;
    const prevEndY = prev._ey !== undefined ? prev._ey : prev._sy;
    const curStartX = b._sx;
    const curStartY = b._sy;
    const moved = bi > 0 && (Math.abs(prevEndX - curStartX) > 6 || Math.abs(prevEndY - curStartY) > 6);
    let x = curStartX;
    let y = curStartY;
    let sx = 1, sy = 1, rot = 0, scale = b.scale || 1.08, opacity = 1;
    let expr = b.expr || 'neutral', lookX = b.lookX || 0, lookY = b.lookY || 0;
    let pointerAngle = 0, pointerLen = 0, pushSide = 0, faceOpacity = 1;

    if (moved && elapsed < hopDur) {
      const hu = elapsed / hopDur;
      const k = EASE.camera(hu);
      const arc = Math.sin(hu * Math.PI);
      x = lerp(prevEndX, curStartX, k);
      y = lerp(prevEndY, curStartY, k) - arc * 108;
      sx = 1 - 0.15 * arc;
      sy = 1 + 0.17 * arc;
      rot = (curStartX >= prevEndX ? 1 : -1) * 14 * arc;
      expr = 'excited';
    } else {
      const actT = moved ? elapsed - hopDur : elapsed;
      const actDur = Math.min(b.dur || 1.35, Math.max(0.6, bDur - (moved ? hopDur : 0)));
      const au = clamp01(actT / actDur);
      const act = b.action || 'idle';
      if (act === 'bounce_in') {
        const m = DOT_MOTION.bounce_in(au, { dropH: 300, expr: b.expr || 'excited', settleExpr: b.expr || 'happy' });
        x += m.dx; y += m.dy; sx = m.sx; sy = m.sy; rot = m.rot; opacity = m.opacity; lookY = m.lookY || 0; expr = m.expr;
      } else if (act === 'roll_in') {
        const m = DOT_MOTION.roll_in(au, { fromDx: b.fromDx || 240, radius: 56, expr: 'happy', settleExpr: b.expr || 'wink' });
        x += m.dx; y += m.dy; sx = m.sx; sy = m.sy; rot = m.rot; opacity = m.opacity; lookX = m.lookX || 0; expr = m.expr;
      } else if (act === 'point') {
        const m = DOT_MOTION.point(au, { angle: b.angle !== undefined ? b.angle : -125, expr: b.expr || 'focused' });
        x += m.dx; y += m.dy; sx = m.sx; sy = m.sy; rot = m.rot; lookX = m.lookX; lookY = m.lookY;
        pointerAngle = m.pointerAngle; pointerLen = m.pointerLen; expr = m.expr;
      } else if (act === 'underline') {
        const ux0 = b.ux0 !== undefined ? b.ux0 : (x - 180);
        const uy0 = b._uy0 !== undefined ? b._uy0 : (b.uy0 !== undefined ? b.uy0 : (y + 52));
        const ux1 = b.ux1 !== undefined ? b.ux1 : (x + 180);
        const uy1 = b._uy1 !== undefined ? b._uy1 : (b.uy1 !== undefined ? b.uy1 : uy0);
        const p = clamp01(actT / (b.uDur || 0.72));
        const k = EASE.camera(p);
        const dir = ux1 >= ux0 ? 1 : -1;
        if (b._uMode === 'beside') {
          const tipX = lerp(ux0, ux1, k);
          const tipY = lerp(uy0, uy1, k);
          x = b._sx;
          y = b._sy + Math.sin(t * 2.4) * 2.5;
          const ang = Math.atan2(tipY - y, tipX - x) * 180 / Math.PI;
          pointerAngle = ang;
          pointerLen = p < 1 ? 0.85 : 0;
          lookX = Math.cos(ang * Math.PI / 180) * 9;
          lookY = Math.sin(ang * Math.PI / 180) * 7;
          rot = p < 1 ? (tipX >= x ? 10 : -10) : 0;
          expr = b.expr || 'focused';
        } else {
          const dy = b._uDy !== undefined ? b._uDy : 68;
          x = lerp(ux0, ux1, k);
          y = lerp(uy0, uy1, k) + dy + Math.sin(p * Math.PI * 2) * 3;
          rot = p < 1 ? dir * 14 : 0;
          sx = p < 1 ? 1.07 : 1;
          sy = p < 1 ? 0.94 : 1;
          lookX = dir * 8;
          lookY = dy > 0 ? -6 : 6;
          pointerAngle = dy > 0 ? (dir > 0 ? -55 : -125) : (dir > 0 ? 55 : 125);
          pointerLen = p < 1 ? 0.85 : 0;
          expr = b.expr || 'focused';
        }
      } else if (act === 'nod') {
        const m = DOT_MOTION.nod(au, { beats: 2, expr: b.expr || 'happy' });
        y += m.dy * 0.75; sx = m.sx; sy = m.sy; rot = m.rot; lookY = m.lookY; expr = m.expr;
      } else if (act === 'shake') {
        const m = DOT_MOTION.shake(au, { beats: 2.5, expr: b.expr || 'worried' });
        x += m.dx; sx = m.sx; sy = m.sy; rot = m.rot; lookX = m.lookX; expr = m.expr;
      } else if (act === 'push_card') {
        const m = DOT_MOTION.push_card(au, { dist: b.dist || -95 });
        x += m.dx * 0.45; y += m.dy; sx = m.sx; sy = m.sy; rot = m.rot; lookX = m.lookX; pushSide = m.pushSide; expr = m.expr;
      } else if (act === 'jump') {
        const arc = Math.sin(au * Math.PI);
        y -= arc * 96; sx = 1 - 0.15 * arc; sy = 1 + 0.17 * arc; expr = b.expr || 'excited';
      } else {
        // 부드러운 호흡 유휴
        y += Math.sin(t * 2.4) * 3.5;
      }
    }

    dotHost.renderState({
      x, y, groundY: seg.groundY || 836, sx, sy, rot, scale, opacity,
      expr, lookX, lookY, pointerAngle, pointerLen, pushSide, faceOpacity,
      breathT: t,
      autoBlinkT: t,
    });

    if (b.say && elapsed < Math.min(3.2, bDur - 0.25)) {
      const en = prog(elapsed, 0.05, 0.34, 'bouncy');
      const op = clamp01((elapsed - 0.05) / 0.14) * (1 - prog(elapsed, Math.min(2.9, bDur - 0.5), Math.min(3.2, bDur - 0.25), 'power2In'));
      dotHost.say(b.say, { visible: op > 0.02, side: b.saySide || 'top-left', opacity: op, scale: lerp(0.80, 1, en) });
    } else {
      dotHost.say('', { visible: false, opacity: 0 });
    }
  });

  window.__seek(0);
})();
