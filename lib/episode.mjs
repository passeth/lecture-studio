// Episode steps that turn Markdown into a renderable stage:
//   script → build/<ep>/script.json + episode.json   (from video/<EP>-narration.md)
//   cues   → build/<ep>/cues.json + cues.js          (from TTS alignment; scene/word/caption timing)
//   stage  → build/<ep>/index.html + build/_kit/     (engine + fonts + spec, ready for headless Chrome)
import fs from 'node:fs';
import path from 'node:path';
import { parseNarration } from './markdown.mjs';
import { ENGINE_DIR, ensureDir, escHtml, exists, log, readJSON, readWav, warn, writeJSON } from './util.mjs';

/* ---------- script ---------- */
export function buildScript(course, ep) {
  if (!ep.narration) throw new Error(`no narration for ${ep.id}: expected video/${ep.id}-narration.md`);
  const n = parseNarration(fs.readFileSync(ep.narration, 'utf8'), ep.id);
  if (!n.scenes.length) throw new Error(`${path.basename(ep.narration)}: no scenes found (headings must look like "## ${ep.id}-01 · title")`);
  const empty = n.scenes.filter(s => !s.sentences.length).map(s => s.code);
  if (empty.length) throw new Error(`scenes without **내레이션:** text: ${empty.join(', ')}`);
  const v = course.cfg.video;
  const spec = ep.spec ? readSpecMeta(ep.spec) : {};
  const episode = {
    session: ep.id,
    series: course.cfg.series,
    title: spec.title || n.title,
    subtitle: spec.subtitle || n.subtitle,
    one_line: spec.oneLine || n.oneLine || n.subtitle,
    theme: spec.theme || course.cfg.theme,
    disclaimer: course.cfg.disclaimer,
    host: spec.host || {},
    opening_dur: v.openingDur,
    endcard_dur: v.endcardDur,
    lead: v.lead,
    tail: v.tail,
    caption_max_chars: v.captionMaxChars,
  };
  const lines = n.scenes.map((s, i) => ({ id: s.id, code: s.code, title: s.title, lead: i === 0 ? 0.55 : v.lead, tail: v.tail, pause_after: v.pauseAfter, sentences: s.sentences }));
  writeJSON(path.join(ep.build, 'episode.json'), episode);
  writeJSON(path.join(ep.build, 'script.json'), { lines, fix: course.cfg.captionFix || {} });
  const chars = lines.reduce((a, l) => a + l.sentences.join('').length, 0);
  log(`[script] ${ep.id}: ${lines.length} scenes, ${chars} chars · "${episode.title}"`);
  return { episode, lines };
}

/** Pull simple top-level string fields out of a spec file without executing it. */
export function readSpecMeta(file) {
  const t = fs.readFileSync(file, 'utf8');
  const get = k => { const m = t.match(new RegExp(`\\n\\s*${k}\\s*:\\s*(['"\`])((?:\\\\.|(?!\\1).)*)\\1`)); return m ? m[2] : undefined; };
  return { title: get('title'), subtitle: get('subtitle'), oneLine: get('oneLine'), theme: get('theme') };
}

/* ---------- caption display fixes (spoken form → written form) ---------- */
function applyFix(s, items) {
  for (const [a, b] of items) if (a.includes(' ')) s = s.split(a).join(b);
  s = s.split(' ').map(w => {
    for (const [a, b] of items) {
      if (a.includes(' ')) continue;
      const stripped = w.replace(/[,.?!]+$/, ''), suffix = w.slice(stripped.length);
      if (stripped === a) return b + suffix;
      if (stripped.startsWith(a) && a.length >= 2 && /^[은는이가을를의로과와도만서까지부터에서에게처럼보다라면]+$/.test(stripped.slice(a.length))) return b + stripped.slice(a.length) + suffix;
    }
    return w;
  }).join(' ');
  return s;
}

/* ---------- cues ---------- */
export function buildCues(course, ep) {
  const episode = readJSON(path.join(ep.build, 'episode.json'));
  const script = readJSON(path.join(ep.build, 'script.json'));
  const fixItems = Object.entries(script.fix || {}).sort((a, b) => b[0].length - a[0].length);
  const multi = fixItems.filter(([a]) => a.includes(' ')).map(([a]) => a.split(' '));
  const maxc = Number(episode.caption_max_chars || 30);
  const scenes = [];
  let t = Number(episode.opening_dur || 4.4);
  script.lines.forEach((line, k) => {
    const wavP = path.join(ep.audio, `${line.id}.wav`);
    const alP = path.join(ep.audio, `${line.id}.json`);
    if (!exists(wavP) || !exists(alP)) throw new Error(`missing audio for ${line.id} — run the tts step first`);
    const al = readJSON(alP);
    const ch = al.characters, sa = al.character_start_times_seconds, ea = al.character_end_times_seconds;
    const text = ch.join('');
    const lead = Number(line.lead ?? 0.45), tail = Number(line.tail ?? 0.55), pauseAfter = Number(line.pause_after ?? 0.25);
    const vo = t + lead;
    // character index → string index map (characters may be multi-unit)
    const idx = []; let pos = 0;
    ch.forEach((c, i) => { for (let u = 0; u < c.length; u++) idx[pos + u] = i; pos += c.length; });
    let words = [];
    for (const m of text.matchAll(/\[[^\]]*\]|\S+/g)) {
      if (m[0].startsWith('[')) continue;
      const i0 = idx[m.index], i1 = idx[m.index + m[0].length - 1];
      words.push({ r: m[0], t: +(vo + sa[i0]).toFixed(3), e: +(vo + ea[i1]).toFixed(3) });
    }
    // merge multi-word fixes into one word
    const merged = [];
    for (let i = 0; i < words.length;) {
      const hit = multi.find(mw => mw.every((w, j) => words[i + j] && (j === mw.length - 1 ? words[i + j].r.replace(/[,.?!]+$/, '') : words[i + j].r) === w));
      if (hit) { const seg = words.slice(i, i + hit.length); merged.push({ ...seg[0], r: seg.map(w => w.r).join(' '), e: seg.at(-1).e }); i += hit.length; }
      else merged.push(words[i++]);
    }
    words = merged;
    // captions: split at sentence/comma ends, then by length
    const segs = []; let cur = [];
    for (const w of words) { cur.push(w); if (/[,.?!]$/.test(w.r)) { segs.push(cur); cur = []; } }
    if (cur.length) segs.push(cur);
    const raw = [];
    for (const seg of segs) {
      const disp = applyFix(seg.map(w => w.r).join(' '), fixItems);
      const n = Math.max(1, Math.ceil(disp.length / maxc));
      const tot = seg.reduce((a, w) => a + w.r.length + 1, 0);
      let part = [], acc = 0, k2 = 1;
      seg.forEach((w, i) => {
        part.push(w); acc += w.r.length + 1;
        if (k2 < n && acc >= (tot * k2) / n && i < seg.length - 1 && w.r.length > 1) { raw.push(part); part = []; k2++; }
      });
      if (part.length) raw.push(part);
    }
    let caps = raw.map(c => ({ text: applyFix(c.map(w => w.r).join(' '), fixItems).replace(/[,.]+$/, ''), end: c.at(-1).r.slice(-1), t0: c[0].t, t1: c.at(-1).e, w: c.map(w => w.t) }));
    const mc = [];
    for (const c of caps) {
      const p = mc.at(-1);
      if (p && p.text.length <= 6 && !'.?!'.includes(p.end) && p.text.length + c.text.length + 2 <= maxc + 6) { mc.pop(); mc.push({ text: `${p.text}, ${c.text}`, end: c.end, t0: p.t0, t1: c.t1, w: [...p.w, ...c.w] }); }
      else mc.push(c);
    }
    caps = mc.map(({ end, ...c }) => c);
    const w = readWav(wavP);
    const adur = +(w.data.length / w.channels / w.sr).toFixed(3);
    const sdur = +(lead + adur + tail + pauseAfter).toFixed(3);
    scenes.push({ id: line.id, title: line.title, adur, start: +t.toFixed(3), dur: sdur, vo: +vo.toFixed(3), words, caps });
    t += sdur;
  });
  const endStart = +t.toFixed(3);
  const endDur = Number(episode.endcard_dur || 5.8);
  const cues = { session: episode.session, theme: episode.theme, opening_dur: Number(episode.opening_dur || 4.4), end_start: endStart, endcard_dur: endDur, dur: +(endStart + endDur).toFixed(3), scenes };
  writeJSON(path.join(ep.build, 'cues.json'), cues);
  fs.writeFileSync(path.join(ep.build, 'cues.js'), `window.CUES=${JSON.stringify(cues)};\nwindow.EPISODE=${JSON.stringify(episode)};\n`);
  log(`[cues] ${ep.id}: ${scenes.length} scenes, total ${cues.dur.toFixed(1)}s (${Math.floor(cues.dur / 60)}m ${Math.round(cues.dur % 60)}s)`);
  return cues;
}

/* ---------- stage ---------- */
const KIT_FILES = ['stage.css', 'themes.js', 'stage_kit.js', 'lecture_engine.js'];

export function copyKit(dest) {
  ensureDir(path.join(dest, 'fonts'));
  for (const f of KIT_FILES) fs.copyFileSync(path.join(ENGINE_DIR, f), path.join(dest, f));
  for (const f of fs.readdirSync(path.join(ENGINE_DIR, 'fonts'))) fs.copyFileSync(path.join(ENGINE_DIR, 'fonts', f), path.join(dest, 'fonts', f));
}

export function buildStage(course, ep) {
  if (!ep.spec) throw new Error(`no visual spec for ${ep.id}: expected specs/${ep.lid}.spec.js (see templates/VISUAL_SPEC.md)`);
  if (!exists(path.join(ep.build, 'cues.js'))) throw new Error('missing cues.js — run the cues step first');
  const kit = path.join(course.dir, 'build', '_kit');
  copyKit(kit);
  fs.copyFileSync(ep.spec, path.join(ep.build, 'spec.js'));
  if (exists(path.join(course.dir, 'art'))) { /* art/ is referenced as ../../art/ from build/<ep>/ */ }
  const episode = readJSON(path.join(ep.build, 'episode.json'));
  checkSpec(ep);
  const html = `<!doctype html>
<html lang="${escHtml(course.cfg.language || 'ko')}">
<head>
<meta charset="utf-8">
<title>${escHtml(ep.id)} · ${escHtml(episode.title)}</title>
<meta name="viewport" content="width=1920, height=1080">
<link rel="stylesheet" href="../_kit/fonts/fonts.css">
<link rel="stylesheet" href="../_kit/stage.css">
</head>
<body>
<div id="stage" data-composition-id="main" data-width="1920" data-height="1080">
  <div id="hud"><div id="hud-left" class="hud-left"></div><div id="hud-pill" class="hud-pill"></div></div>
  <div class="hud-prog"><div id="hud-prog-fill"></div></div>
  <div id="caps"></div>
  <div id="grain"></div>
</div>
<script>window.ART_BASE = '../../art/';</script>
<script src="./cues.js"></script>
<script src="../_kit/themes.js"></script>
<script src="../_kit/stage_kit.js"></script>
<script src="./spec.js"></script>
<script src="../_kit/lecture_engine.js"></script>
</body>
</html>
`;
  fs.writeFileSync(path.join(ep.build, 'index.html'), html);
  log(`[stage] ${ep.id} → ${path.relative(course.dir, path.join(ep.build, 'index.html'))}`);
}

/** Cheap static checks: spec scene ids exist in the narration, kw words occur in the narration text. */
export function checkSpec(ep) {
  const cues = readJSON(path.join(ep.build, 'cues.json'));
  const src = fs.readFileSync(ep.spec, 'utf8');
  const ids = [...src.matchAll(/\bid\s*:\s*['"](L\d{2})['"]/g)].map(m => m[1]);
  const have = new Set(cues.scenes.map(s => s.id));
  const missing = ids.filter(i => !have.has(i));
  if (missing.length) warn(`spec scenes not in narration: ${missing.join(', ')}`);
  const noSpec = cues.scenes.filter(s => !ids.includes(s.id)).map(s => s.id);
  if (noSpec.length) warn(`narration scenes without a spec entry (they will show only the heading): ${noSpec.join(', ')}`);
  // kw check per scene block
  const blocks = src.split(/\bid\s*:\s*['"](?=L\d{2}['"])/).slice(1);
  let bad = 0;
  for (const b of blocks) {
    const id = b.slice(0, 3);
    const sc = cues.scenes.find(s => s.id === id);
    if (!sc) continue;
    const text = sc.words.map(w => w.r).join(' ');
    for (const m of b.matchAll(/\bkw\s*:\s*['"]([^'"]+)['"]/g)) if (!text.includes(m[1])) { bad++; if (bad <= 8) warn(`${id}: kw "${m[1]}" not found in narration (falls back to even spacing)`); }
  }
}
