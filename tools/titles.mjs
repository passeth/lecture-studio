#!/usr/bin/env node
// Starter chapter-title file for YouTube: video/titles/<ID>.json from the narration's scene titles,
// shortened (text before ":" / "—", max 28 chars). Edit the JSON by hand, then run `upload`.
//   node tools/titles.mjs <course> <ID> [--force]
import fs from 'node:fs';
import path from 'node:path';
import { episode, loadCourse, writeJSON } from '../lib/util.mjs';
import { parseNarration } from '../lib/markdown.mjs';

const [dir, id] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const course = loadCourse(dir);
const ep = episode(course, id);
if (!ep.narration) { console.error(`no video/${ep.id}-narration.md`); process.exit(1); }
const f = path.join(course.dir, 'video', 'titles', `${ep.id}.json`);
if (fs.existsSync(f) && !process.argv.includes('--force')) { console.error(`${f} exists (use --force)`); process.exit(1); }
const n = parseNarration(fs.readFileSync(ep.narration, 'utf8'), ep.id);
const short = t => { const s = t.split(/\s*[:：—]\s*/)[0].trim(); return (s.length >= 4 ? s : t).slice(0, 28); };
const out = Object.fromEntries(n.scenes.map((s, i) => [String(i + 1), short(s.title)]));
writeJSON(f, out, 2);
console.log(`${path.relative(process.cwd(), f)}\n` + Object.entries(out).map(([k, v]) => `  ${k}. ${v}`).join('\n'));
