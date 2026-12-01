// OpenAI speech adapter (optional). Key: environment variable OPENAI_API_KEY.
// course.json tts.openai: { model: "gpt-4o-mini-tts", voice: "alloy", instructions: "Speak warmly, natural Korean pace." }
// No timestamps: tts/index.mjs estimates character timing from the audio.
export const name = 'openai';
export function check() { return process.env.OPENAI_API_KEY ? null : 'set OPENAI_API_KEY in your environment'; }
export async function synth(text, { cfg, sr }) {
  const o = cfg.tts.openai || {};
  const body = { model: o.model || 'gpt-4o-mini-tts', voice: o.voice || 'alloy', input: text, response_format: 'pcm' };
  if (o.instructions) body.instructions = o.instructions;
  const res = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const b = Buffer.from(await res.arrayBuffer()); // 24 kHz 16-bit mono
  let pcm = new Float32Array(b.length / 2);
  for (let i = 0; i < pcm.length; i++) pcm[i] = b.readInt16LE(i * 2) / 32768;
  if (sr !== 24000) {
    const out = new Float32Array(Math.round(pcm.length * sr / 24000));
    for (let i = 0; i < out.length; i++) { const x = i * 24000 / sr, k = Math.floor(x), f = x - k; out[i] = (pcm[k] || 0) * (1 - f) + (pcm[k + 1] || 0) * f; }
    pcm = out;
  }
  return { pcm };
}
