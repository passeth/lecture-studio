// Headless check of a slide bundle, the way a learner uses it:
// cover → start → scene audio → next/prev → notes tab → quiz grading (right + wrong answer) → video tab →
// course list → phone landscape layout. Screenshots go to build/<ep>/verify/, results to verify.json.
import fs from 'node:fs';
import path from 'node:path';
import { launchChrome } from '../render/cdp.mjs';
import { serve } from './serve.mjs';
import { ensureDir, log, readJSON, warn, writeJSON } from '../lib/util.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function verifySlides(course, ep, opt = {}) {
  const port = Number(opt.port || 8000 + Math.floor(Math.random() * 900));
  // --url https://host/path/ checks a deployed site instead of a local server
  const base = opt.url ? String(opt.url).replace(/\/?$/, '/') : `http://localhost:${port}/`;
  const server = opt.url ? null : await serve(path.join(course.dir, 'site'), port, { quiet: true });
  const out = ensureDir(path.join(ep.build, 'verify'));
  const cues = readJSON(path.join(ep.build, 'cues.json'));
  const checks = [];
  const check = (name, ok, detail = '') => { checks.push({ name, ok: !!ok, detail }); log(`  ${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`); };
  const br = await launchChrome();
  try {
    const url = `${base}${ep.lid}/`;
    const page = await br.newPage(1440, 900);
    await page.goto(url);
    await sleep(800);
    const st0 = await page.eval(`({ ok: !!window.__slidePlayer, n: window.__slidePlayer && window.__slidePlayer.getState().totalSlides, bar: !!document.getElementById('lecture-bar'), cover: getComputedStyle(document.getElementById('cover-overlay')).display !== 'none' })`);
    check('player loads', st0.ok);
    check('scene count matches narration', st0.n === cues.scenes.length, `${st0.n} / ${cues.scenes.length}`);
    check('lecture bar (position · prev/next)', st0.bar);
    fs.writeFileSync(path.join(out, '1_cover.png'), await page.shot());

    await page.eval(`document.getElementById('btn-start').click()`);
    await sleep(2500);
    let s = await page.eval(`window.__slidePlayer.getState()`);
    const src0 = s.audioSrc || '';
    check('start plays scene 1', s.started && s.slideIdx === 0, `mode=${s.mode}`);
    check('scene 1 audio loaded', /L01\.mp3/.test(src0) && s.audioDuration > 0.5, `${src0.split('/').pop()} ${s.audioDuration}s, t=${s.audioCurrentTime}`);
    fs.writeFileSync(path.join(out, '2_scene1.png'), await page.shot());

    await page.eval(`window.__slidePlayer.next()`);
    await sleep(1800);
    s = await page.eval(`window.__slidePlayer.getState()`);
    const src1 = s.audioSrc || '';
    check('next → scene 2 with its own audio', s.slideIdx === 1 && /L02\.mp3/.test(src1), `idx=${s.slideIdx} ${src1.split('/').pop()}`);
    const mid = Math.floor(cues.scenes.length / 2);
    await page.eval(`window.__slidePlayer.goTo(${mid})`);
    await sleep(2200);
    s = await page.eval(`window.__slidePlayer.getState()`);
    const scene = await page.eval(`document.getElementById('ln-scene') ? document.getElementById('ln-scene').textContent : ''`);
    check('jump to a middle scene + position label', s.slideIdx === mid, `"${scene}"`);
    fs.writeFileSync(path.join(out, '3_scene_mid.png'), await page.shot());
    await page.eval(`window.__slidePlayer.prev()`);
    await sleep(800);
    s = await page.eval(`window.__slidePlayer.getState()`);
    check('prev', s.slideIdx === mid - 1);
    if (s.mode === 'playing') await page.eval(`window.__slidePlayer.togglePlay()`);

    await page.eval(`window.__studyPanels.openStudy('notes')`);
    await sleep(500);
    const notesLen = await page.eval(`document.getElementById('study-body').innerText.length`);
    check('notes tab has content', notesLen > 80, `${notesLen} chars`);
    fs.writeFileSync(path.join(out, '4_notes.png'), await page.shot());

    const quiz = await page.eval(`(window.STUDY_DATA.quiz || []).filter(q => q.type === 'mc').map(q => ({ num: q.num, key: q.answerKey, keys: q.options.map(o => o.key) }))`);
    if (quiz.length) {
      await page.eval(`window.__studyPanels.setTab('quiz')`);
      await sleep(300);
      const q1 = quiz[0];
      await page.eval(`document.querySelector('.quiz-opt[data-q="${q1.num}"][data-opt="${q1.key}"]').click()`);
      await sleep(200);
      if (quiz[1]) {
        const wrong = quiz[1].keys.find(k => k !== quiz[1].key);
        await page.eval(`document.querySelector('.quiz-opt[data-q="${quiz[1].num}"][data-opt="${wrong}"]').click()`);
        await sleep(200);
      }
      const r = await page.eval(`({ score: (document.querySelector('.quiz-score-bar') || {}).innerText || '', right: document.querySelectorAll('.quiz-fb.is-correct').length, wrong: document.querySelectorAll('.quiz-fb.is-wrong').length })`);
      check('quiz grading (one right, one wrong)', /1\s*\/\s*\d+/.test(r.score) && r.right === 1 && r.wrong === (quiz[1] ? 1 : 0), r.score.replace(/\s+/g, ' ').trim());
      await page.eval(`document.getElementById('study-body').scrollTop = 0`);
      fs.writeFileSync(path.join(out, '5_quiz.png'), await page.shot());
    } else warn('no multiple-choice questions in the note — quiz grading not checked');

    const hasVideo = await page.eval(`!!document.querySelector('.study-tab[data-tab="video"]')`);
    if (hasVideo) {
      await page.eval(`window.__studyPanels.setTab('video')`);
      await sleep(1200);
      const v = await page.eval(`(() => { const v = document.querySelector('#study-body video, #study-body iframe'); return v ? (v.tagName + ' ' + (v.readyState !== undefined ? 'ready=' + v.readyState + ' dur=' + (v.duration || 0).toFixed(1) : '')) : ''; })()`);
      check('video tab', /VIDEO ready=[1-4]|IFRAME/.test(v), v);
      fs.writeFileSync(path.join(out, '6_video.png'), await page.shot());
    }
    await page.eval(`window.__studyPanels.closeStudy(); window.__studyPanels.openToc()`);
    await sleep(500);
    const toc = await page.eval(`({ scenes: document.querySelectorAll('#toc-scenes-list button').length, sessions: document.querySelectorAll('#toc-courses-list .toc-session').length })`);
    check('right list: scenes + course sessions', toc.scenes === cues.scenes.length && toc.sessions > 0, `${toc.scenes} scenes · ${toc.sessions} sessions`);
    fs.writeFileSync(path.join(out, '7_list.png'), await page.shot());
    await page.eval(`window.__studyPanels.closeToc(); window.__slidePlayer.goTo(${cues.scenes.length - 1}); window.__slidePlayer.fastForwardToEnd()`);
    await sleep(1200);
    const endCard = await page.eval(`(() => { const e = document.getElementById('lecture-end'); return e ? e.classList.contains('is-open') + ' ' + e.innerText.split('\\n').slice(0, 3).join(' / ') : 'none'; })()`);
    check('after the last scene: next-lecture card', /^true/.test(endCard), endCard.replace(/^true /, ''));
    fs.writeFileSync(path.join(out, '8_end.png'), await page.shot());
    const errs = [...new Set(page.errors)].filter(e => !/favicon|play\(\) request was interrupted|NotAllowedError/i.test(e));
    check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));

    const phone = await br.newPage(844, 390, { mobile: true, scale: 2, touch: true });
    await phone.goto(url);
    await sleep(900);
    await phone.eval(`document.getElementById('btn-start').click()`);
    await sleep(1800);
    const fill = await phone.eval(`(() => { const r = document.getElementById('stage-frame').getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), vw: innerWidth, vh: innerHeight }; })()`);
    check('phone landscape fills the screen', fill.h >= fill.vh * 0.85 || fill.w >= fill.vw * 0.9, `${fill.w}×${fill.h} in ${fill.vw}×${fill.vh}`);
    fs.writeFileSync(path.join(out, '9_phone_landscape.png'), await phone.shot());
  } finally {
    await br.close();
    if (server) server.close();
  }
  const pass = checks.every(c => c.ok);
  writeJSON(path.join(out, 'verify.json'), { session: ep.id, pass, checks }, 2);
  log(`[verify-slides] ${ep.id}: ${checks.filter(c => c.ok).length}/${checks.length} checks ${pass ? 'PASS' : 'FAIL'} · screenshots → ${path.relative(course.dir, out)}/`);
  return { pass, checks };
}
