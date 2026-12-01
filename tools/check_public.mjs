#!/usr/bin/env node
// Pre-publish scan: API keys, tokens, personal absolute paths and voice ids in text files.
//   node tools/check_public.mjs [dir=.] [--allow pattern]
// Exits 1 when anything is found. Binary files, .git, node_modules, build/, out/, site/ are skipped.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '.');
const SKIP_DIRS = new Set(['.git', 'node_modules', 'build', 'out', 'site', '.DS_Store']);
const TEXT = /\.(m?js|cjs|ts|json|md|txt|html|css|py|ps1|sh|ya?ml|toml|env|example)$/i;
const RULES = [
  ['sk- style API key', /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}/],
  ['Anthropic key', /\bsk-ant-[A-Za-z0-9_-]{20,}/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{30,}/],
  ['GitHub token', /\b(?:ghp|gho|ghs|github_pat)_[A-Za-z0-9_]{20,}/],
  ['AWS key id', /\bAKIA[0-9A-Z]{16}\b/],
  ['Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ['private key block', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['xi-api-key literal', /xi-api-key['"]?\s*[:=]\s*['"][A-Za-z0-9]{20,}/],
  ['key assignment', /\b(?:api[_-]?key|secret|token|password)\s*[:=]\s*['"][A-Za-z0-9_\-]{24,}['"]/i],
  ['macOS home path', /\/Users\/(?!<|\$|you\b|me\b|name\b|USER\b)[A-Za-z0-9._-]+\//],
  ['Windows home path', /[A-Za-z]:[\\/]+Users[\\/]+(?!<|%|you\b|USER\b)[A-Za-z0-9._-]+/i],
  ['Linux home path', /\/home\/(?!<|\$|you\b|user\b)[A-Za-z0-9._-]+\//],
  ['ElevenLabs voice id (20 chars)', /voice(?:_?id|Id)["']?\s*[:=]\s*["'](?!YOUR_VOICE_ID)[A-Za-z0-9]{20}["']/],
];

const hits = [];
function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (SKIP_DIRS.has(e.name)) continue;
    const f = path.join(d, e.name);
    if (e.isDirectory()) { walk(f); continue; }
    if (!TEXT.test(e.name) || fs.statSync(f).size > 2_000_000) continue;
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    lines.forEach((l, i) => {
      for (const [name, re] of RULES) if (re.test(l) && !/check_public:ignore/.test(l)) hits.push(`${path.relative(root, f)}:${i + 1}  ${name}  ${l.trim().slice(0, 120)}`);
    });
  }
}
walk(root);
if (hits.length) { console.log(`✗ ${hits.length} finding(s):\n` + hits.join('\n')); process.exit(1); }
console.log(`✓ no secrets or personal absolute paths found under ${path.basename(root) || root}`);
