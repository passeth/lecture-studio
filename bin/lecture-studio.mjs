#!/usr/bin/env node
// lecture-studio CLI — lecture → narrated explainer video + scene-by-scene slide web + notes/quiz.
// Run `node bin/lecture-studio.mjs help` for commands.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, die, episode, exists, loadCourse, log, readJSON, which } from '../lib/util.mjs';

const HELP = `lecture-studio — lecture → Korean explainer video + slide web + notes & quiz

usage: node bin/lecture-studio.mjs <command> [args] [options]

  init <dir>                       new course folder from templates/course
  doctor                           check Node, ffmpeg, Chrome, TTS keys
  build <course> <EP> [opts]       everything for one episode (script → … → slides)
      --tts say|none|elevenlabs|openai   override course.json tts.engine
      --chunks N                    parallel Chrome renders (default: CPU/2, max 6)
      --from <step> --to <step>     run part of the chain
      --force-tts                   re-synthesize even if cached
  <step> <course> <EP>             one step: script tts cues stage stills render audio mux qa slides
  site <course>                    rebuild site/index.html + site/_shared/curriculum.js
  serve <course> [--port 8080]     static server for site/ (open http://localhost:8080/)
  verify-slides <course> <EP>      headless check of the slide page (scenes, audio, panels, quiz grading)
      --url https://…/            check a deployed copy instead of a local server
  upload <course> <EP...>          YouTube title / description / chapters → out/upload_<EP>.txt
  pack <course> <EP>               zip a render job for another computer (see docs/operations.md)
  render-job <job.tgz> [--chunks N] render a packed job here and write <EP>_render.tgz next to it
  unpack <course> <EP_render.tgz>  bring a remote render back, then run: build <course> <EP> --from audio

steps in order: ${'script tts cues stage stills render audio mux qa slides'}
`;

let keepAlive = false;
const STEPS = ['script', 'tts', 'cues', 'stage', 'stills', 'render', 'audio', 'mux', 'qa', 'slides'];

function parseArgs(argv) {
  const pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) { const k = a.slice(2); const v = argv[i + 1]; if (v === undefined || v.startsWith('--')) opt[k] = true; else { opt[k] = v; i++; } }
    else pos.push(a);
  }
  return { pos, opt };
}

async function runStep(step, course, ep, opt) {
  const t0 = Date.now();
  switch (step) {
    case 'script': (await import('../lib/episode.mjs')).buildScript(course, ep); break;
    case 'tts': await (await import('../tts/index.mjs')).runTTS(course, ep, { engine: opt.tts, force: !!opt['force-tts'] }); break;
    case 'cues': (await import('../lib/episode.mjs')).buildCues(course, ep); break;
    case 'stage': (await import('../lib/episode.mjs')).buildStage(course, ep); break;
    case 'stills': {
      const cues = readJSON(path.join(ep.build, 'cues.json'));
      const times = [cues.opening_dur * 0.65, ...cues.scenes.map(s => s.start + s.dur * 0.7), cues.end_start + cues.endcard_dur * 0.65].map(t => +t.toFixed(2));
      const { render } = await import('../render/render.mjs');
      fs.rmSync(ep.stills, { recursive: true, force: true });
      await render(path.join(ep.build, 'index.html'), ep.stills, { still: times });
      log(`[stills] ${ep.id}: ${times.length} stills → ${path.relative(course.dir, ep.stills)}/ (look at them before the full render)`);
      break;
    }
    case 'render': {
      const cues = readJSON(path.join(ep.build, 'cues.json'));
      const { renderParallel } = await import('../render/parallel.mjs');
      await renderParallel(path.join(ep.build, 'index.html'), ep.render, { chunks: opt.chunks ? Number(opt.chunks) : undefined, fps: course.cfg.video.fps || 30, duration: cues.dur });
      break;
    }
    case 'audio': (await import('../render/audio.mjs')).mixAudio(course, ep); break;
    case 'mux': (await import('../render/audio.mjs')).mux(course, ep); break;
    case 'qa': (await import('../render/audio.mjs')).qa(course, ep); break;
    case 'slides': (await import('../slides/build.mjs')).buildSlides(course, ep); break;
    default: die(`unknown step ${step}`);
  }
  if (step === 'render' || step === 'tts') log(`  (${step} took ${((Date.now() - t0) / 1000).toFixed(0)}s)`);
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const { pos, opt } = parseArgs(rest);
  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') { console.log(HELP); return; }

  if (cmd === 'init') {
    const dest = pos[0] || die('usage: init <dir>');
    if (exists(dest) && fs.readdirSync(dest).length) die(`${dest} is not empty`);
    fs.cpSync(path.join(ROOT, 'templates', 'course'), dest, { recursive: true });
    log(`created ${dest}/ — edit course.json and curriculum.md, then follow SKILL.md (stage 1 → 8).`);
    return;
  }
  if (cmd === 'doctor') {
    const ok = (b, m) => log(`${b ? '✓' : '✗'} ${m}`);
    const major = +process.versions.node.split('.')[0];
    ok(major >= 22, `Node ${process.versions.node} (need 22+)`);
    ok(!!which('ffmpeg'), `ffmpeg ${which('ffmpeg') || 'not found (brew install ffmpeg / winget install ffmpeg)'}`);
    ok(!!which('ffprobe'), `ffprobe ${which('ffprobe') || 'not found'}`);
    try { const { findChrome } = await import('../render/cdp.mjs'); ok(true, `Chrome ${findChrome()}`); } catch (e) { ok(false, e.message); }
    ok(process.platform === 'darwin', `say adapter (macOS only)${process.platform === 'darwin' ? '' : ' — use --tts none / elevenlabs / openai'}`);
    log(`${process.env.ELEVENLABS_API_KEY ? '✓' : '·'} ELEVENLABS_API_KEY ${process.env.ELEVENLABS_API_KEY ? 'set' : 'not set (optional)'}`);
    log(`${process.env.OPENAI_API_KEY ? '✓' : '·'} OPENAI_API_KEY ${process.env.OPENAI_API_KEY ? 'set' : 'not set (optional)'}`);
    log(`${process.env.GEMINI_API_KEY ? '✓' : '·'} GEMINI_API_KEY ${process.env.GEMINI_API_KEY ? 'set' : 'not set (optional, images/)'}`);
    return;
  }
  if (cmd === 'render-job') {
    const { renderJob } = await import('../render/pack.mjs');
    await renderJob(pos[0] || die('usage: render-job <job.tgz>'), { chunks: opt.chunks ? Number(opt.chunks) : undefined });
    return;
  }

  const course = loadCourse(pos[0]);
  if (cmd === 'site') { (await import('../slides/build.mjs')).buildSite(course); return; }
  if (cmd === 'serve') { keepAlive = true; (await import('../slides/serve.mjs')).serve(path.join(course.dir, 'site'), Number(opt.port || 8080)); return; }
  if (cmd === 'upload') { (await import('../tools/make_upload.mjs')).makeUpload(course, pos.slice(1)); return; }

  const ep = episode(course, pos[1]);
  if (cmd === 'verify-slides') { const r = await (await import('../slides/verify.mjs')).verifySlides(course, ep, opt); process.exitCode = r.pass ? 0 : 1; return; }
  if (cmd === 'pack') { (await import('../render/pack.mjs')).pack(course, ep); return; }
  if (cmd === 'unpack') { (await import('../render/pack.mjs')).unpack(course, ep, pos[2] || die('usage: unpack <course> <EP> <EP_render.tgz>')); return; }
  if (cmd === 'build') {
    const from = opt.from ? STEPS.indexOf(opt.from) : 0, to = opt.to ? STEPS.indexOf(opt.to) : STEPS.length - 1;
    if (from < 0 || to < 0) die(`--from/--to must be one of: ${STEPS.join(' ')}`);
    const t0 = Date.now();
    for (const s of STEPS.slice(from, to + 1)) await runStep(s, course, ep, opt);
    log(`\n✓ ${ep.id} done in ${((Date.now() - t0) / 60000).toFixed(1)} min`);
    if (to >= STEPS.indexOf('mux')) log(`  video:  ${path.relative(process.cwd(), ep.out)}`);
    if (to >= STEPS.indexOf('slides')) log(`  slides: node bin/lecture-studio.mjs serve ${path.relative(process.cwd(), course.dir) || '.'}  →  http://localhost:8080/${ep.lid}/`);
    return;
  }
  if (STEPS.includes(cmd)) { await runStep(cmd, course, ep, opt); return; }
  die(`unknown command "${cmd}" — try: help`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href || process.argv[1].endsWith('lecture-studio')) {
  main().then(() => { if (!keepAlive) process.exit(process.exitCode || 0); }).catch(e => { console.error(`error: ${e.message}`); if (process.env.DEBUG) console.error(e.stack); process.exit(1); });
}
