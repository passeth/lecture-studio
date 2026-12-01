// ElevenLabs adapter — natural voice with character timestamps (best caption sync).
// Key: environment variable ELEVENLABS_API_KEY (never put it in course.json or the repo).
// Voice: course.json tts.elevenlabs.voiceId, or env ELEVENLABS_VOICE_ID. Use your own voice id ("YOUR_VOICE_ID" is a placeholder).
export const name = 'elevenlabs';
const voiceOf = cfg => process.env.ELEVENLABS_VOICE_ID || (cfg.tts.elevenlabs || {}).voiceId || '';
export function check(cfg) {
  if (!process.env.ELEVENLABS_API_KEY) return 'set ELEVENLABS_API_KEY in your environment';
  const v = voiceOf(cfg);
  if (!v || v === 'YOUR_VOICE_ID') return 'set tts.elevenlabs.voiceId in course.json (or ELEVENLABS_VOICE_ID)';
  return null;
}
export async function synth(text, { cfg, sr, prevText, nextText }) {
  const o = cfg.tts.elevenlabs || {};
  const body = { text, model_id: o.model || 'eleven_multilingual_v2' };
  if (o.settings) body.voice_settings = o.settings;
  if (prevText) body.previous_text = prevText;
  if (nextText) body.next_text = nextText;
  const fmt = sr === 24000 ? 'pcm_24000' : sr === 22050 ? 'pcm_22050' : 'pcm_44100';
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceOf(cfg))}/with-timestamps?output_format=${fmt}`, {
    method: 'POST',
    headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`ElevenLabs HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const j = await res.json();
  const b = Buffer.from(j.audio_base64, 'base64');
  const pcm = new Float32Array(b.length / 2);
  for (let i = 0; i < pcm.length; i++) pcm[i] = b.readInt16LE(i * 2) / 32768;
  const a = j.normalized_alignment || j.alignment;
  return { pcm, align: { characters: a.characters, starts: a.character_start_times_seconds, ends: a.character_end_times_seconds } };
}
