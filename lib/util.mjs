// Shared helpers: course config, episode paths, process runners, WAV I/O. No npm dependencies.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ENGINE_DIR = path.join(ROOT, 'engine');
export const PLAYER_DIR = path.join(ROOT, 'slides', 'player');

export const log = (...a) => console.log(...a);
export const warn = (...a) => console.warn('!', ...a);
export function die(msg) { console.error(`error: ${msg}`); process.exit(1); }
export const ensureDir = d => { fs.mkdirSync(d, { recursive: true }); return d; };
export const readJSON = f => JSON.parse(fs.readFileSync(f, 'utf8'));
export const writeJSON = (f, v, pretty = 1) => { ensureDir(path.dirname(f)); fs.writeFileSync(f, JSON.stringify(v, null, pretty) + '\n'); };
export const exists = f => fs.existsSync(f);

/* ---------- course + episode ---------- */
export const DEFAULT_CONFIG = {
  title: 'My Course',
  series: '',
  language: 'ko',
  theme: 'bluegreen',
  disclaimer: '',
  source: { name: '', url: '' },
  tts: { engine: 'none', say: { voice: 'Yuna', rate: 185 }, none: { cps: 6.2 } },
  captionFix: {},
  video: { fps: 30, openingDur: 4.4, endcardDur: 5.8, lead: 0.45, tail: 0.55, pauseAfter: 0.25, captionMaxChars: 30, lufs: -14, truePeak: -1.5, bed: true, sfx: true },
  slides: { storageKey: '', embedVideo: true },
  upload: { hashtags: [], titleFormat: '{title} | {series} {id}' },
};

function deepMerge(a, b) {
  const out = Array.isArray(a) ? [...a] : { ...a };
  for (const [k, v] of Object.entries(b || {})) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && a && typeof a[k] === 'object' && !Array.isArray(a[k]) ? deepMerge(a[k], v) : v;
  }
  return out;
}

export function loadCourse(dir) {
  if (!dir) die('missing <course-dir>');
  const abs = path.resolve(dir);
  const f = path.join(abs, 'course.json');
  if (!exists(f)) die(`not a course folder (no course.json): ${abs}\n  create one with: lecture-studio init ${dir}`);
  const cfg = deepMerge(DEFAULT_CONFIG, readJSON(f));
  if (!cfg.slides.storageKey) cfg.slides.storageKey = `${(cfg.id || path.basename(abs)).replace(/[^a-z0-9]+/gi, '_').toLowerCase()}_completed_v1`;
  return { dir: abs, cfg };
}

export function episode(course, epId) {
  if (!epId) die('missing <episode-id> (e.g. H01)');
  const id = String(epId).toUpperCase();
  const lid = id.toLowerCase();
  const d = course.dir;
  const find = (sub, re) => {
    const dir = path.join(d, sub);
    if (!exists(dir)) return null;
    const f = fs.readdirSync(dir).find(x => re.test(x));
    return f ? path.join(dir, f) : null;
  };
  const build = path.join(d, 'build', lid);
  return {
    id, lid,
    narration: find('video', new RegExp(`^${id}-narration\\.md$`, 'i')),
    note: find('sessions', new RegExp(`^${id}(-.*)?\\.md$`, 'i')),
    spec: find('specs', new RegExp(`^${lid}\\.spec\\.js$`, 'i')),
    build,
    audio: path.join(build, 'audio'),
    stills: path.join(build, 'stills'),
    render: path.join(build, '_render.mp4'),
    out: path.join(d, 'out', `${lid}.mp4`),
    frames: path.join(d, 'out', `${lid}-frames`),
    site: path.join(d, 'site', lid),
  };
}

/* ---------- processes ---------- */
export function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: opts.quiet ? 'pipe' : 'inherit', encoding: 'utf8', ...opts });
  if (r.error) throw new Error(`${cmd}: ${r.error.message}`);
  if (r.status !== 0 && !opts.allowFail) throw new Error(`${cmd} ${args.slice(0, 6).join(' ')} … exited ${r.status}\n${(r.stderr || '').slice(-800)}`);
  return r;
}
export function runAsync(cmd, args, opts = {}) {
  return new Promise((res, rej) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], ...opts });
    let err = '', out = '';
    p.stdout.on('data', d => { out += d; if (opts.onOut) opts.onOut(String(d)); });
    p.stderr.on('data', d => { err += d; if (opts.onErr) opts.onErr(String(d)); });
    p.on('error', rej);
    p.on('close', c => (c === 0 ? res({ out, err }) : rej(new Error(`${cmd} exited ${c}\n${err.slice(-1200)}`))));
  });
}
export const ffmpeg = (args, opts) => run(process.env.FFMPEG_PATH || 'ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...args], opts);
export function ffprobeDur(f) {
  const r = run(process.env.FFPROBE_PATH || 'ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { quiet: true });
  return parseFloat(r.stdout.trim());
}
export function which(bin) {
  const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', [bin], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.split(/\r?\n/)[0].trim() : null;
}

/* ---------- WAV (PCM16) ---------- */
export function writeWav(file, f32, sr, channels = 1) {
  const n = f32.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(channels, 22);
  buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * channels * 2, 28); buf.writeUInt16LE(channels * 2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(f32[i] * 32767))), 44 + i * 2);
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, buf);
}
/** Read a PCM16 WAV → { sr, channels, data: Float32Array (interleaved) } */
export function readWav(file) {
  const b = fs.readFileSync(file);
  let p = 12, fmt = null;
  while (p < b.length - 8) {
    const id = b.toString('ascii', p, p + 4), size = b.readUInt32LE(p + 4);
    if (id === 'fmt ') fmt = { channels: b.readUInt16LE(p + 10), sr: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) };
    if (id === 'data') {
      if (!fmt || fmt.bits !== 16) throw new Error(`${file}: only PCM16 WAV supported`);
      const n = size / 2, data = new Float32Array(n);
      for (let i = 0; i < n; i++) data[i] = b.readInt16LE(p + 8 + i * 2) / 32768;
      return { sr: fmt.sr, channels: fmt.channels, data };
    }
    p += 8 + size + (size % 2);
  }
  throw new Error(`${file}: no data chunk`);
}
/** Decode any audio file to mono Float32 at `sr` via ffmpeg. */
export function decodeToF32(file, sr = 24000) {
  const r = spawnSync(process.env.FFMPEG_PATH || 'ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '1', '-ar', String(sr), 'pipe:1'], { maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(`ffmpeg decode failed: ${file}\n${String(r.stderr).slice(-400)}`);
  const buf = r.stdout;
  return new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}

export const pad2 = n => String(n).padStart(2, '0');
export const mmss = sec => `${Math.floor(sec / 60)}:${pad2(Math.round(sec % 60) === 60 ? 0 : Math.floor(sec % 60))}`;
export const escHtml = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
