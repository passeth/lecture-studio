#!/usr/bin/env node
// Optional: run one ComfyUI workflow (API format JSON) and save the first output image.
// Your workflow decides the model (local SDXL/Flux, or Comfy.org API nodes such as Gemini image).
//   node images/comfyui.mjs --workflow my_workflow_api.json --prompt "…" --out art/x.png [--seed 7] [--cutout]
// In the workflow JSON put the literal strings "__PROMPT__" and "__SEED__" where the prompt and seed go.
// Env: COMFY_HOST (default http://127.0.0.1:8188), COMFY_API_KEY (only for Comfy.org paid API nodes).
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromaKey } from './chroma.mjs';

const HOST = process.env.COMFY_HOST || 'http://127.0.0.1:8188';
const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function runWorkflow({ workflow, prompt, out, seed = 7, cutout = false, timeoutSec = 300 }) {
  const wf = fs.readFileSync(workflow, 'utf8').replaceAll('__PROMPT__', JSON.stringify(prompt).slice(1, -1)).replaceAll('"__SEED__"', String(seed));
  const body = { prompt: JSON.parse(wf), client_id: 'lecture-studio' };
  if (process.env.COMFY_API_KEY) body.extra_data = { api_key_comfy_org: process.env.COMFY_API_KEY };
  const r = await fetch(`${HOST}/prompt`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`ComfyUI /prompt ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const { prompt_id: id } = await r.json();
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutSec * 1000) {
    await sleep(2000);
    const h = await (await fetch(`${HOST}/history/${id}`)).json();
    const e = h[id];
    if (!e) continue;
    if (e.status?.status_str === 'error') throw new Error('ComfyUI error: ' + JSON.stringify(e.status).slice(0, 400));
    const img = Object.values(e.outputs || {}).flatMap(o => o.images || [])[0];
    if (!img) continue;
    const q = new URLSearchParams({ filename: img.filename, subfolder: img.subfolder || '', type: img.type || 'output' });
    const buf = Buffer.from(await (await fetch(`${HOST}/view?${q}`)).arrayBuffer());
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    const raw = cutout ? out.replace(/\.png$/i, '.raw.png') : out;
    fs.writeFileSync(raw, buf);
    if (cutout) chromaKey(raw, out);
    return out;
  }
  throw new Error('ComfyUI timeout');
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  const get = (k, d) => { const i = a.indexOf(`--${k}`); return i >= 0 ? a[i + 1] : d; };
  if (!get('workflow') || !get('prompt') || !get('out')) { console.log('usage: node images/comfyui.mjs --workflow wf_api.json --prompt "…" --out art/x.png [--seed 7] [--cutout]'); process.exit(1); }
  runWorkflow({ workflow: get('workflow'), prompt: get('prompt'), out: get('out'), seed: Number(get('seed', 7)), cutout: a.includes('--cutout') })
    .then(f => console.log(f)).catch(e => { console.error('error: ' + e.message); process.exit(1); });
}
