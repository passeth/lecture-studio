// Audio finish: mix → mux → QA.
//   mix:  narration clips placed at each scene's voice time + a soft synth pad only under the opening and end card
//         (never under speech) + quiet whoosh/click effects on cuts and pops (from <render>.events.json),
//         then two-pass loudness normalisation (default −14 LUFS integrated, −1.5 dBTP).
//   mux:  H.264 picture (stream copy) + AAC 192k → out/<ep>.mp4
//   qa:   duration vs cues, resolution, fps, LUFS / true peak, 4 check frames → out/<ep>-frames/, build/<ep>/qa.json
import fs from 'node:fs';
import path from 'node:path';
import { ensureDir, exists, ffmpeg, log, readJSON, readWav, run, warn, writeJSON, writeWav } from '../lib/util.mjs';

const SR = 48000;

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1; }

function addSample(buf, at, clip, gain) {
  const o = Math.round(at * SR);
  for (let i = 0; i < clip.length; i++) { const k = o + i; if (k >= 0 && k < buf.length) buf[k] += clip[i] * gain; }
}

function whoosh(seed) {
  const n = Math.round(0.38 * SR), out = new Float32Array(n), r = rng(seed);
  let lp = 0, hp = 0, prev = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n, env = Math.sin(Math.PI * Math.min(1, u * 1.25)) ** 2 * (1 - u * 0.3);
    const a = 0.02 + 0.25 * u; // sweeping low-pass
    lp += a * (r() - lp);
    hp = 0.97 * (hp + lp - prev); prev = lp;
    out[i] = hp * env;
  }
  return out;
}
function click(freq, ms) {
  const n = Math.round((ms / 1000) * SR), out = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / SR; out[i] = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 90) * (i < 48 ? i / 48 : 1); }
  return out;
}
/** Warm pad + a few plucked notes (major-7 chord), fades in/out over the given span. */
function pad(seconds, rootHz) {
  const n = Math.round(seconds * SR), out = new Float32Array(n);
  const chord = [1, 1.25, 1.5, 1.875, 2].map(m => rootHz * m);
  const fadeIn = Math.min(0.6, seconds / 3), fadeOut = Math.min(0.9, seconds / 3);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let v = 0;
    chord.forEach((f, k) => { v += Math.sin(2 * Math.PI * f * t + k) * (k === 0 ? 0.5 : 0.28) * (1 + 0.15 * Math.sin(2 * Math.PI * 0.3 * t + k)); });
    const env = Math.min(1, t / fadeIn) * Math.min(1, (seconds - t) / fadeOut);
    out[i] = v * env * 0.5;
  }
  const step = 0.55;
  for (let j = 0; j * step < seconds - 0.4; j++) {
    const f = chord[[0, 2, 4, 3, 1][j % 5]] * 2, o = Math.round(j * step * SR);
    for (let i = 0; i < SR * 0.9 && o + i < n; i++) { const t = i / SR; out[o + i] += Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 4.5) * 0.35 * Math.min(1, (seconds - (o + i) / SR) / fadeOut); }
  }
  return out;
}

export function mixAudio(course, ep) {
  const v = course.cfg.video;
  const cues = readJSON(path.join(ep.build, 'cues.json'));
  const dur = cues.dur;
  const n = Math.ceil(dur * SR);
  const voice = new Float32Array(n), fx = new Float32Array(n);
  for (const s of cues.scenes) {
    const w = readWav(path.join(ep.audio, `${s.id}.wav`));
    const mono = w.channels === 1 ? w.data : w.data.filter((_, i) => i % w.channels === 0);
    const ratio = SR / w.sr, o = Math.round(s.vo * SR), len = Math.floor(mono.length * ratio);
    for (let i = 0; i < len && o + i < n; i++) { const x = i / ratio, k = Math.floor(x), f = x - k; voice[o + i] += (mono[k] || 0) * (1 - f) + (mono[k + 1] || 0) * f; }
  }
  if (v.bed !== false) {
    const roots = [174.61, 130.81, 196.0, 146.83, 233.08, 155.56]; // F C G D Bb Eb, rotated per episode
    const num = parseInt(ep.id.replace(/\D/g, ''), 10) || 1;
    const root = roots[num % roots.length];
    const firstVo = cues.scenes[0].vo, last = cues.scenes.at(-1);
    const openLen = Math.max(0.8, firstVo - 0.12);
    addSample(fx, 0, pad(openLen, root), 0.10);
    const endIn = Math.min(cues.end_start - 0.15, last.vo + last.adur + 0.35);
    addSample(fx, endIn, pad(Math.max(1, dur - endIn), root), 0.10);
  }
  if (v.sfx !== false) {
    const evP = `${ep.render}.events.json`;
    const evs = exists(evP) ? JSON.parse(fs.readFileSync(evP, 'utf8')) : [];
    const pop = click(1250, 60), tick = click(1900, 35);
    evs.forEach((e, i) => {
      if (e.t < 0 || e.t > dur - 0.1) return;
      if (e.type === 'cut') addSample(fx, Math.max(0, e.t - 0.08), whoosh(90 + i), 0.05);
      else if (e.type === 'pop') addSample(fx, e.t, pop, 0.035);
      else if (e.type === 'tick') addSample(fx, e.t, tick, 0.02);
    });
  }
  const st = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { st[2 * i] = voice[i] + fx[i]; st[2 * i + 1] = voice[i] + fx[i]; }
  const pre = path.join(ep.build, 'mix_pre.wav');
  writeWav(pre, st, SR, 2);
  const target = v.lufs ?? -14, tp = v.truePeak ?? -1.5;
  const m = run(process.env.FFMPEG_PATH || 'ffmpeg', ['-hide_banner', '-i', pre, '-af', `loudnorm=I=${target}:TP=${tp}:LRA=11:print_format=json`, '-f', 'null', '-'], { quiet: true });
  const js = JSON.parse(m.stderr.slice(m.stderr.lastIndexOf('{'), m.stderr.lastIndexOf('}') + 1));
  const out = path.join(ep.build, 'mix.wav');
  ffmpeg(['-i', pre, '-af', `loudnorm=I=${target}:TP=${tp}:LRA=11:measured_I=${js.input_i}:measured_TP=${js.input_tp}:measured_LRA=${js.input_lra}:measured_thresh=${js.input_thresh}:offset=${js.target_offset}:linear=true`, '-ar', String(SR), '-ac', '2', out]);
  fs.rmSync(pre, { force: true });
  log(`[audio] ${ep.id} mixed → ${path.relative(course.dir, out)} (input ${js.input_i} LUFS)`);
}

export function mux(course, ep) {
  if (!exists(ep.render)) throw new Error('no rendered picture — run the render step first');
  ensureDir(path.dirname(ep.out));
  ffmpeg(['-i', ep.render, '-i', path.join(ep.build, 'mix.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', ep.out]);
  log(`[mux] ${ep.id} → ${path.relative(course.dir, ep.out)}`);
}

export function loudness(file) {
  const r = run(process.env.FFMPEG_PATH || 'ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { quiet: true });
  const I = [...r.stderr.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].at(-1);
  const P = [...r.stderr.matchAll(/Peak:\s+(-?[\d.]+) dBFS/g)].at(-1);
  return { lufs: I ? +I[1] : null, peak: P ? +P[1] : null };
}

export function qa(course, ep, { cleanup = false } = {}) {
  const cues = readJSON(path.join(ep.build, 'cues.json'));
  const pr = run(process.env.FFPROBE_PATH || 'ffprobe', ['-v', 'error', '-show_entries', 'format=duration,size:stream=codec_type,codec_name,width,height,avg_frame_rate,sample_rate,channels', '-of', 'json', ep.out], { quiet: true });
  const info = JSON.parse(pr.stdout);
  const vs = info.streams.find(s => s.codec_type === 'video') || {}, as = info.streams.find(s => s.codec_type === 'audio') || {};
  const dur = +(+info.format.duration).toFixed(2);
  const { lufs, peak } = loudness(ep.out);
  const target = course.cfg.video.lufs ?? -14;
  ensureDir(ep.frames);
  for (const f of fs.readdirSync(ep.frames)) if (/^f\d+_/.test(f)) fs.rmSync(path.join(ep.frames, f));
  const pts = [Math.min(2.6, dur * 0.1), dur * 0.32, dur * 0.68, Math.max(0, dur - 2.0)].map(x => +x.toFixed(1));
  const frames = pts.map((t, i) => { const f = path.join(ep.frames, `f${i + 1}_${t}s.png`); ffmpeg(['-ss', String(t), '-i', ep.out, '-frames:v', '1', f]); return path.relative(course.dir, f); });
  const res = {
    session: ep.id,
    file: path.relative(course.dir, ep.out),
    size_mb: +(info.format.size / 1048576).toFixed(2),
    duration: dur,
    expected: cues.dur,
    video: `${vs.width}x${vs.height} ${vs.codec_name} ${vs.avg_frame_rate}`,
    audio: `${as.codec_name} ${as.sample_rate}Hz ${as.channels}ch`,
    lufs, peak,
    checks: {
      duration: Math.abs(dur - cues.dur) <= 0.25,
      resolution: vs.width === 1920 && vs.height === 1080,
      loudness: lufs !== null && Math.abs(lufs - target) <= 1.5,
      peak: peak !== null && peak <= -0.8,
    },
    frames,
  };
  res.pass = Object.values(res.checks).every(Boolean);
  writeJSON(path.join(ep.build, 'qa.json'), res, 2);
  log(`[qa] ${ep.id}: ${dur}s · ${res.video} · ${lufs} LUFS / ${peak} dBFS peak · ${res.pass ? 'PASS' : 'CHECK'} ${res.pass ? '' : JSON.stringify(res.checks)}`);
  if (!res.pass) warn('QA did not pass every check — see build/' + ep.lid + '/qa.json');
  if (cleanup && res.pass) for (const f of [ep.render, path.join(ep.build, 'mix.wav')]) fs.rmSync(f, { force: true });
  return res;
}
