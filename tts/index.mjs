// TTS step: one WAV + one character-alignment JSON per scene.
//   build/<ep>/audio/L01.wav   24 kHz mono PCM16, sentences stitched with short breaths
//   build/<ep>/audio/L01.json  { characters, character_start_times_seconds, character_end_times_seconds }
// Adapters (tts/*.mjs) return { pcm: Float32Array @ sr, align? }. When an adapter has no timestamps
// (say / openai / none) the timing is estimated from where the sound actually is.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ensureDir, exists, log, readJSON, warn, writeJSON, writeWav } from '../lib/util.mjs';

export const SR = 24000;
const ADAPTERS = ['say', 'none', 'elevenlabs', 'openai'];

export async function loadAdapter(name) {
  if (!ADAPTERS.includes(name)) throw new Error(`unknown TTS engine "${name}" (choose: ${ADAPTERS.join(', ')})`);
  return import(`./${name}.mjs`);
}

/** Find the voiced part of a clip (amplitude gate), so timing estimates and trims land on speech. */
function activeRange(pcm, thr = 0.012) {
  let a = 0, b = pcm.length - 1;
  while (a < pcm.length && Math.abs(pcm[a]) < thr) a++;
  while (b > a && Math.abs(pcm[b]) < thr) b--;
  return a >= b ? [0, pcm.length] : [a, b + 1];
}

/** Spread characters over the voiced span; punctuation and spaces get breathing room. */
export function estimateAlign(text, pcm, sr) {
  const [a, b] = activeRange(pcm);
  const t0 = a / sr, t1 = Math.max(t0 + 0.2, b / sr);
  const chars = Array.from(text);
  const w = chars.map(c => (/\s/.test(c) ? 0.45 : /[,.?!、。…]/.test(c) ? 1.4 : /[A-Za-z0-9]/.test(c) ? 0.62 : 1));
  const total = w.reduce((x, y) => x + y, 0) || 1;
  const starts = [], ends = [];
  let acc = 0;
  for (let i = 0; i < chars.length; i++) {
    starts.push(+(t0 + (acc / total) * (t1 - t0)).toFixed(4));
    acc += w[i];
    ends.push(+(t0 + (acc / total) * (t1 - t0)).toFixed(4));
  }
  return { characters: chars, starts, ends };
}

/** Trim long leading/trailing silence (keep 40 ms / 100 ms), fade 8 ms, shift timestamps. */
function trim(pcm, align, sr, silent) {
  if (silent) return { pcm, align };
  const [a, b] = activeRange(pcm, 0.010);
  const s = Math.max(0, a - Math.round(0.04 * sr));
  const e = Math.min(pcm.length, b + Math.round(0.10 * sr));
  const out = pcm.slice(s, e);
  const f = Math.min(Math.round(0.008 * sr), out.length >> 2);
  for (let i = 0; i < f; i++) { out[i] *= i / f; out[out.length - 1 - i] *= i / f; }
  const shift = s / sr, dur = out.length / sr;
  const cl = t => +Math.max(0, Math.min(dur, t - shift)).toFixed(4);
  return { pcm: out, align: { characters: align.characters, starts: align.starts.map(cl), ends: align.ends.map(cl) } };
}

function qc(pcm, text, sr) {
  const [a, b] = activeRange(pcm);
  const active = Math.max(0.05, (b - a) / sr);
  let peak = 0;
  for (let i = 0; i < pcm.length; i++) peak = Math.max(peak, Math.abs(pcm[i]));
  const n = text.replace(/\s+/g, '').length;
  const cps = n / active;
  const flags = [];
  if (peak > 0.985) flags.push('clipping');
  if (n >= 8 && cps < 3.6) flags.push(`slow(${cps.toFixed(1)} cps)`);
  if (n >= 8 && cps > 11.5) flags.push(`fast(${cps.toFixed(1)} cps)`);
  return { cps: +cps.toFixed(2), peak: +peak.toFixed(3), flags };
}

export async function runTTS(course, ep, { engine, force = false, only = null } = {}) {
  const cfg = course.cfg;
  const name = engine || cfg.tts.engine || 'none';
  const ad = await loadAdapter(name);
  const problem = ad.check(cfg);
  if (problem) throw new Error(`TTS "${name}": ${problem}`);
  const script = readJSON(path.join(ep.build, 'script.json'));
  ensureDir(ep.audio);
  const gap = Number(cfg.tts.sentenceGap || 0.26);
  const report = [];
  let synthChars = 0;
  for (const line of script.lines) {
    if (only && !only.includes(line.id)) continue;
    const wavP = path.join(ep.audio, `${line.id}.wav`);
    const jsonP = path.join(ep.audio, `${line.id}.json`);
    const metaP = path.join(ep.audio, `${line.id}.meta.json`);
    const sig = crypto.createHash('sha1').update(JSON.stringify([name, cfg.tts[name] || {}, line.sentences])).digest('hex').slice(0, 12);
    if (!force && exists(wavP) && exists(jsonP) && exists(metaP) && readJSON(metaP).sig === sig) { log(`  [tts] ${line.id} cached`); continue; }
    const parts = [], chars = [], st = [], en = [];
    let off = 0;
    for (let i = 0; i < line.sentences.length; i++) {
      const text = line.sentences[i];
      let r;
      for (let attempt = 0; attempt < 3; attempt++) {
        try { r = await ad.synth(text, { cfg, sr: SR, prevText: line.sentences[i - 1], nextText: line.sentences[i + 1] }); break; }
        catch (e) { if (attempt === 2) throw e; warn(`${line.id} sentence ${i + 1}: ${e.message} — retrying`); await new Promise(z => setTimeout(z, 1500 * (attempt + 1))); }
      }
      synthChars += text.length;
      const align = r.align || estimateAlign(text, r.pcm, SR);
      const t = trim(r.pcm, align, SR, r.silent);
      const q = qc(t.pcm, text, SR);
      if (q.flags.length && !r.silent) report.push({ id: `${line.id}_s${i + 1}`, text, ...q });
      if (chars.length) { chars.push(' '); st.push(+off.toFixed(4)); en.push(+off.toFixed(4)); }
      chars.push(...t.align.characters);
      st.push(...t.align.starts.map(x => +(x + off).toFixed(4)));
      en.push(...t.align.ends.map(x => +(x + off).toFixed(4)));
      parts.push(t.pcm);
      off += t.pcm.length / SR;
      if (i + 1 < line.sentences.length) { const g = new Float32Array(Math.round(gap * SR)); parts.push(g); off += g.length / SR; }
    }
    const total = parts.reduce((n, p) => n + p.length, 0) || SR / 2;
    const all = new Float32Array(total);
    let k = 0;
    for (const p of parts) { all.set(p, k); k += p.length; }
    writeWav(wavP, all, SR);
    writeJSON(jsonP, { characters: chars, character_start_times_seconds: st, character_end_times_seconds: en }, 0);
    writeJSON(metaP, { sig, engine: name, seconds: +(total / SR).toFixed(3) });
    log(`  [tts] ${line.id} ${line.sentences.length} sentences, ${(total / SR).toFixed(2)}s (${name})`);
  }
  writeJSON(path.join(ep.audio, 'tts_qc.json'), { engine: name, chars: synthChars, flagged: report });
  if (report.length) warn(`${report.length} sentences flagged (see ${path.relative(course.dir, path.join(ep.audio, 'tts_qc.json'))})`);
  log(`[tts] ${ep.id} done (${name}, ${synthChars} chars synthesized)`);
}
