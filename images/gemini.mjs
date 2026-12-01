#!/usr/bin/env node
// Optional: generate one illustration with Google Gemini image models ("Nano Banana").
// Key: environment variable GEMINI_API_KEY. Costs money per image — the default pipeline uses none.
//   node images/gemini.mjs --prompt "glossy 3D toolbox, isometric" --out art/toolbox.png [--model gemini-2.5-flash-image] [--cutout]
// --cutout asks for a flat grey (#9BA2AA) background and keys it out (images/chroma.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromaKey } from './chroma.mjs';

const BG = '9BA2AA';
const STYLE = `Single object, centered, on a completely flat uniform neutral grey background (#${BG}). No text, letters, numbers, logos, watermarks, floor or cast shadow on the background. Clean edges.`;

export async function generate({ prompt, out, model = 'gemini-2.5-flash-image', cutout = false }) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('set GEMINI_API_KEY');
  const text = cutout ? `${prompt}\n\n${STYLE}` : prompt;
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents: [{ parts: [{ text }] }], generationConfig: { responseModalities: ['IMAGE'] } }),
  });
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const j = await res.json();
  const part = (j.candidates?.[0]?.content?.parts || []).find(p => p.inlineData || p.inline_data);
  if (!part) throw new Error('no image in response: ' + JSON.stringify(j).slice(0, 300));
  const data = (part.inlineData || part.inline_data).data;
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  const raw = cutout ? out.replace(/\.png$/i, '.raw.png') : out;
  fs.writeFileSync(raw, Buffer.from(data, 'base64'));
  if (cutout) chromaKey(raw, out, { color: BG });
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  const get = (k, d) => { const i = a.indexOf(`--${k}`); return i >= 0 ? a[i + 1] : d; };
  if (!get('prompt') || !get('out')) { console.log('usage: node images/gemini.mjs --prompt "…" --out art/x.png [--model gemini-2.5-flash-image] [--cutout]'); process.exit(1); }
  generate({ prompt: get('prompt'), out: get('out'), model: get('model', 'gemini-2.5-flash-image'), cutout: a.includes('--cutout') })
    .then(f => console.log(f)).catch(e => { console.error('error: ' + e.message); process.exit(1); });
}
