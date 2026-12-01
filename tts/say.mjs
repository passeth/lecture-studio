// macOS `say` adapter — free, offline, good enough to test the whole pipeline. No word timestamps:
// tts/index.mjs estimates character timing from the audio. Korean voices: Yuna (default), Eddy, Flo, Reed, Sandy, Shelley.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { decodeToF32 } from '../lib/util.mjs';

export const name = 'say';
export function check() {
  if (process.platform !== 'darwin') return 'the say adapter needs macOS (use --tts none or elevenlabs/openai)';
  return null;
}
export async function synth(text, { cfg, sr }) {
  const o = (cfg.tts && cfg.tts.say) || {};
  const tmp = path.join(os.tmpdir(), `ls-say-${process.pid}-${Date.now()}.aiff`);
  const args = ['-o', tmp];
  if (o.voice) args.push('-v', o.voice);
  if (o.rate) args.push('-r', String(o.rate));
  args.push('--', text);
  const r = spawnSync('say', args, { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`say failed: ${r.stderr || r.status} (voice "${o.voice}" installed? System Settings → Accessibility → Spoken Content)`);
  const pcm = decodeToF32(tmp, sr);
  fs.rmSync(tmp, { force: true });
  return { pcm };
}
