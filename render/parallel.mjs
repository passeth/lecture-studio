#!/usr/bin/env node
// Parallel render: split the film into N frame-aligned chunks, render each in its own headless Chrome,
// then join them losslessly (ffmpeg concat, stream copy). Works on macOS, Windows and Linux.
//   node render/parallel.mjs <index.html> <out.mp4> [--chunks 4] [--fps 30]
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

export async function renderParallel(html, out, { chunks = Math.max(1, Math.min(6, Math.floor(os.cpus().length / 2))), fps = 30, duration } = {}) {
  if (!duration) throw new Error('renderParallel needs the film duration (cues.dur)');
  const N = Math.round(duration * fps);
  const k = Math.max(1, Math.min(8, chunks));
  const parts = [];
  for (let i = 0; i < k; i++) {
    const f0 = Math.floor((N * i) / k), f1 = Math.floor((N * (i + 1)) / k);
    parts.push({ i: i + 1, from: f0 / fps, to: f1 / fps, file: `${out}.part${i + 1}.mp4` });
  }
  const progress = Object.fromEntries(parts.map(p => [p.i, '0%']));
  const t0 = Date.now();
  const timer = setInterval(() => console.log(`  [render ${((Date.now() - t0) / 1000).toFixed(0)}s] ${parts.map(p => `P${p.i} ${progress[p.i]}`).join(' · ')}`), 10000);
  try {
    await Promise.all(parts.map(p => new Promise((res, rej) => {
      const c = spawn(process.execPath, [path.join(HERE, 'render.mjs'), html, p.file, '--from', String(p.from), '--to', String(p.to), '--fps', String(fps), '--quiet'], { stdio: ['ignore', 'pipe', 'pipe'] });
      let tail = '';
      c.stderr.on('data', d => { tail = (tail + d).slice(-1500); const m = /frame (\d+)\/(\d+)/.exec(String(d)); if (m) progress[p.i] = `${Math.round((100 * m[1]) / m[2])}%`; });
      c.on('close', code => (code === 0 ? (progress[p.i] = 'done', res()) : rej(new Error(`chunk ${p.i} failed:\n${tail}`))));
    })));
  } finally { clearInterval(timer); }
  const list = `${out}.concat.txt`;
  fs.writeFileSync(list, parts.map(p => `file '${path.resolve(p.file).replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'));
  const r = spawnSync(process.env.FFMPEG_PATH || 'ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', out], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('concat failed: ' + r.stderr);
  if (fs.existsSync(`${parts[0].file}.events.json`)) fs.copyFileSync(`${parts[0].file}.events.json`, `${out}.events.json`);
  for (const p of parts) { fs.rmSync(p.file, { force: true }); fs.rmSync(`${p.file}.events.json`, { force: true }); }
  fs.rmSync(list, { force: true });
  const sec = (Date.now() - t0) / 1000;
  console.log(`  [render] ${N} frames in ${sec.toFixed(0)}s with ${k} chunks → ${out}`);
  return { frames: N, seconds: sec, chunks: k };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  const get = (k, d) => { const i = a.indexOf(`--${k}`); return i >= 0 ? a[i + 1] : d; };
  const [html, out] = a.filter((x, i) => !x.startsWith('--') && !a[i - 1]?.startsWith('--'));
  const cuesP = path.join(path.dirname(html), 'cues.json');
  const duration = Number(get('duration', fs.existsSync(cuesP) ? JSON.parse(fs.readFileSync(cuesP, 'utf8')).dur : 0));
  renderParallel(html, out, { chunks: Number(get('chunks', 4)), fps: Number(get('fps', 30)), duration }).catch(e => { console.error(e.message); process.exit(1); });
}
