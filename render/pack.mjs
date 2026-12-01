// Distributed rendering: TTS + cues on one computer (voice/timing must be identical), pictures on many.
//   pack       → out/<ep>_job.tgz      (stage page, cues, spec, engine kit, art — a few MB, no audio)
//   render-job → <ep>_render.tgz       (run on any machine with Node 22 + Chrome + ffmpeg; no course folder needed)
//   unpack     → build/<ep>/_render.mp4 (+ events) — then `build <course> <EP> --from audio` on the first computer
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ensureDir, exists, log, readJSON, run } from '../lib/util.mjs';
import { renderParallel } from './parallel.mjs';

const tar = (args, cwd) => run('tar', args, { cwd, quiet: true });

export function pack(course, ep) {
  for (const f of ['index.html', 'cues.js', 'cues.json', 'spec.js']) if (!exists(path.join(ep.build, f))) throw new Error(`build/${ep.lid}/${f} missing — run the stage step first`);
  ensureDir(path.join(course.dir, 'out'));
  const job = path.join(course.dir, 'out', `${ep.lid}_job.tgz`);
  const items = ['build/_kit', `build/${ep.lid}/index.html`, `build/${ep.lid}/cues.js`, `build/${ep.lid}/cues.json`, `build/${ep.lid}/spec.js`];
  if (exists(path.join(course.dir, 'art'))) items.push('art');
  tar(['-czf', job, ...items], course.dir);
  log(`[pack] ${path.relative(process.cwd(), job)} (${(fs.statSync(job).size / 1048576).toFixed(1)} MB) — copy it to a render computer and run:\n  node bin/lecture-studio.mjs render-job ${path.basename(job)}`);
}

export async function renderJob(jobFile, { chunks } = {}) {
  const abs = path.resolve(jobFile);
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-job-'));
  tar(['-xzf', abs], work);
  const lid = fs.readdirSync(path.join(work, 'build')).find(d => d !== '_kit');
  const dir = path.join(work, 'build', lid);
  const cues = readJSON(path.join(dir, 'cues.json'));
  await renderParallel(path.join(dir, 'index.html'), path.join(dir, '_render.mp4'), { chunks, duration: cues.dur });
  const outF = path.join(path.dirname(abs), `${lid}_render.tgz`);
  tar(['-czf', outF, '_render.mp4', '_render.mp4.events.json'], dir);
  fs.rmSync(work, { recursive: true, force: true });
  log(`[render-job] ${outF} — copy it back and run: node bin/lecture-studio.mjs unpack <course> ${lid.toUpperCase()} ${path.basename(outF)}`);
}

export function unpack(course, ep, tgz) {
  ensureDir(ep.build);
  tar(['-xzf', path.resolve(tgz)], ep.build);
  log(`[unpack] ${ep.id}: _render.mp4 restored — next: node bin/lecture-studio.mjs build ${path.relative(process.cwd(), course.dir) || '.'} ${ep.id} --from audio`);
}
