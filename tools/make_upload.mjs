// YouTube upload text: title, description with chapters (from scene start times), "what we covered" (note ### headings),
// source link and hashtags. Writes out/upload_<EP>[-<EP>].txt — paste it yourself, or hand it to a browser agent.
import fs from 'node:fs';
import path from 'node:path';
import { episode, ensureDir, exists, log, readJSON } from '../lib/util.mjs';
import { parseNarration, parseNote } from '../lib/markdown.mjs';

const ts = sec => { const s = Math.max(0, Math.floor(sec)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`; };

/** Spoken → written forms for titles/chapters (course.json captionFix, e.g. "엘엘엠" → "LLM"). */
const fixer = cfg => s => Object.entries(cfg.captionFix || {}).sort((a, b) => b[0].length - a[0].length).reduce((t, [a, b]) => t.split(a).join(b), s);

export function buildUpload(course, ep) {
  const cfg = course.cfg, fix = fixer(cfg);
  const cues = readJSON(path.join(ep.build, 'cues.json'));
  const nar = ep.narration ? parseNarration(fs.readFileSync(ep.narration, 'utf8'), ep.id) : { title: ep.id, subtitle: '', scenes: [] };
  const note = ep.note ? parseNote(fs.readFileSync(ep.note, 'utf8')) : null;
  const titlesF = path.join(course.dir, 'video', 'titles', `${ep.id}.json`); // optional short chapter titles {"1": "...", ...}
  const tmap = exists(titlesF) ? readJSON(titlesF) : {};
  const title = (cfg.upload.titleFormat || '{title}').replace('{title}', fix(nar.title)).replace('{series}', cfg.series || cfg.title).replace('{id}', ep.id).replace(/\s+\|\s*$/, '').trim();
  const chapters = cues.scenes.map((s, i) => `${ts(i === 0 ? 0 : s.start)} ${fix(tmap[String(i + 1)] || s.title)}`);
  const covered = note ? note.core.slice(0, 5).map(c => `✔ ${fix(c.heading)}`) : [];
  const src = cfg.source && cfg.source.url ? `\n\n원본\n${cfg.source.name ? cfg.source.name + ' ' : ''}${cfg.source.url}` : '';
  const desc = [
    fix(nar.subtitle || ''),
    cfg.disclaimer || '',
    '',
    chapters.join('\n'),
    covered.length ? `\n이 영상에서 다룬 것\n${covered.join('\n')}` : '',
  ].join('\n').replace(/\n{3,}/g, '\n\n').trim() + src + (cfg.upload.hashtags && cfg.upload.hashtags.length ? `\n\n${cfg.upload.hashtags.join(' ')}` : '');
  return { file: path.relative(course.dir, ep.out), title, desc };
}

export function makeUpload(course, ids) {
  if (!ids.length) throw new Error('usage: upload <course> <EP...>');
  const items = ids.map(id => buildUpload(course, episode(course, id)));
  const txt = items.map(it => `- File: ${it.file}\n  Title: ${it.title}\n  Description:\n${it.desc}\n`).join('\n') +
    '\nChecklist: visibility as you decide · "altered or synthetic content" = Yes (AI voice/visuals) · chapters start at 0:00 · first chapter ≥ 10 s.\n';
  ensureDir(path.join(course.dir, 'out'));
  const f = path.join(course.dir, 'out', `upload_${ids[0].toUpperCase()}${ids.length > 1 ? '-' + ids.at(-1).toUpperCase() : ''}.txt`);
  fs.writeFileSync(f, txt);
  log(`[upload] ${path.relative(process.cwd(), f)}\n${items.map(i => '  ' + i.title).join('\n')}`);
}
