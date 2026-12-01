// "none" adapter — no voice. Produces silence with a natural reading length (characters / cps) so the video,
// captions and slides still work (subtitle-only film, or a draft before paying for TTS).
export const name = 'none';
export function check() { return null; }
export async function synth(text, { cfg, sr }) {
  const cps = Number((cfg.tts && cfg.tts.none && cfg.tts.none.cps) || 6.2);
  const chars = text.replace(/\s+/g, '').length;
  const sec = Math.max(0.8, chars / cps) + 0.1;
  const pcm = new Float32Array(Math.round(sec * sr));
  return { pcm, silent: true };
}
