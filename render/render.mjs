#!/usr/bin/env node
// Deterministic frame renderer: seeks the stage with window.__seek(t) for every frame, screenshots it in
// headless Chrome and pipes JPEG frames into ffmpeg (H.264, BT.709, yuv420p).
//
//   node render/render.mjs <index.html> <out.mp4> [--from S] [--to S] [--fps 30] [--crf 18] [--preset medium]
//   node render/render.mjs <index.html> --still 2.5,40,95 <outDir>
//
// The page must define window.__seek(t) and window.__duration (engine/stage_kit.js does).
// window.__events (cut/pop/tick markers) is written next to the video as <out>.events.json for the audio mix.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchChrome } from './cdp.mjs';

export async function render(html, out, { from = 0, to = null, fps = 30, crf = 18, preset = 'medium', still = null, quiet = false, onProgress = null } = {}) {
  const url = /^(https?|file):/.test(html) ? html : pathToFileURL(path.resolve(html)).href;
  const br = await launchChrome();
  try {
    const page = await br.newPage(1920, 1080);
    await page.goto(url);
    await page.eval(`(async () => { try { await document.fonts.ready; } catch (e) {} await Promise.all([...document.images].map(i => i.decode ? i.decode().catch(() => 0) : 0)); return true; })()`);
    const info = await page.eval(`({ d: window.__duration, seek: typeof window.__seek })`);
    if (info.seek !== 'function' || !(info.d > 0)) throw new Error(`page has no window.__seek / __duration (errors: ${page.errors.slice(0, 3).join(' | ') || 'none'})`);
    const seekShot = async (t, fmt) => { await page.eval(`window.__seek(${t}); new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`); return page.shot(fmt); };
    if (still) {
      fs.mkdirSync(out, { recursive: true });
      const files = [];
      for (const t of still) { const f = path.join(out, `still_${t.toFixed(2)}s.png`); fs.writeFileSync(f, await seekShot(t, 'png')); files.push(f); }
      if (page.errors.length) console.error(`page errors: ${[...new Set(page.errors)].slice(0, 5).join(' | ')}`);
      return { files, duration: info.d };
    }
    const t0 = Math.max(0, from), t1 = Math.min(to ?? info.d, info.d);
    const n = Math.max(1, Math.round((t1 - t0) * fps));
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    const ff = spawn(process.env.FFMPEG_PATH || 'ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
      '-vf', 'scale=1920:1080:out_color_matrix=bt709:out_range=tv:flags=bicubic+accurate_rnd,format=yuv420p',
      '-c:v', 'libx264', '-preset', preset, '-crf', String(crf), '-r', String(fps),
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', out], { stdio: ['pipe', 'ignore', 'pipe'] });
    let ffErr = '', ffCode = null;
    ff.stderr.on('data', d => { ffErr += d; });
    const ffDone = new Promise(r => ff.on('close', c => { ffCode = c; r(c); }));
    ff.stdin.on('error', () => {});
    const start = Date.now();
    for (let i = 0; i < n; i++) {
      if (ffCode !== null) throw new Error('ffmpeg exited early: ' + ffErr.slice(-500));
      const buf = await seekShot(t0 + i / fps, 'jpeg');
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if ((i + 1) % fps === 0 || i === n - 1) {
        const el = (Date.now() - start) / 1000;
        const msg = `frame ${i + 1}/${n} ${((i + 1) / el).toFixed(1)} fps`;
        if (onProgress) onProgress(i + 1, n, msg); else if (!quiet) process.stderr.write(`\r  ${msg}   `);
      }
    }
    ff.stdin.end();
    if (await ffDone !== 0) throw new Error('ffmpeg failed: ' + ffErr.slice(-500));
    if (!quiet && !onProgress) process.stderr.write('\n');
    const ev = await page.eval(`JSON.stringify(typeof window.__events === 'function' ? window.__events() : (window.__events || []))`);
    fs.writeFileSync(`${out}.events.json`, ev);
    if (page.errors.length) console.error(`page errors: ${[...new Set(page.errors)].slice(0, 5).join(' | ')}`);
    return { frames: n, duration: info.d, seconds: (Date.now() - start) / 1000 };
  } finally {
    await br.close();
  }
}

// CLI
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  const opt = {}; const pos = [];
  for (let i = 0; i < a.length; i++) { if (a[i].startsWith('--')) opt[a[i].slice(2)] = a[i + 1]?.startsWith('--') || a[i + 1] === undefined ? true : a[++i]; else pos.push(a[i]); }
  if (!pos[0]) { console.log('usage: node render/render.mjs <index.html> <out.mp4> [--from S --to S --fps 30 --crf 18] | --still t,t <outDir>'); process.exit(1); }
  const still = opt.still ? String(opt.still).split(',').map(Number) : null;
  render(pos[0], pos[1] || (still ? 'stills' : 'out.mp4'), {
    from: Number(opt.from || 0), to: opt.to !== undefined ? Number(opt.to) : null, fps: Number(opt.fps || 30), crf: Number(opt.crf || 18), preset: opt.preset || 'medium', still,
    quiet: !!opt.quiet, onProgress: opt.quiet ? (i, n, m) => { if (i === n || i % 300 === 0) console.error(m); } : null,
  }).then(r => { console.log(JSON.stringify(r)); process.exit(0); }).catch(e => { console.error('error: ' + e.message); process.exit(1); });
}
