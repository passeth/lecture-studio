#!/usr/bin/env node
// Turn a flat-background render into a transparent cutout with ffmpeg (colorkey), no Python needed.
//   node images/chroma.mjs in.png out.png [--color 9BA2AA] [--similarity 0.10] [--blend 0.06]
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export function chromaKey(input, output, { color = '9BA2AA', similarity = 0.10, blend = 0.06 } = {}) {
  const r = spawnSync(process.env.FFMPEG_PATH || 'ffmpeg', ['-y', '-v', 'error', '-i', input, '-vf', `format=rgba,colorkey=0x${color.replace('#', '')}:${similarity}:${blend}`, '-frames:v', '1', output], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('ffmpeg colorkey failed: ' + r.stderr);
  return output;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  const get = (k, d) => { const i = a.indexOf(`--${k}`); return i >= 0 ? a[i + 1] : d; };
  const [i, o] = a.filter((x, k) => !x.startsWith('--') && !a[k - 1]?.startsWith('--'));
  if (!i || !o) { console.log('usage: node images/chroma.mjs in.png out.png [--color 9BA2AA]'); process.exit(1); }
  chromaKey(i, o, { color: get('color', '9BA2AA'), similarity: Number(get('similarity', 0.10)), blend: Number(get('blend', 0.06)) });
  console.log(o);
}
