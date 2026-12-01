// Parsers for the three Markdown formats in templates/: narration script, session note, curriculum table.
// Korean and English section names are both accepted.

/* ---------- generic helpers ---------- */
export function parseFrontmatter(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { meta: {}, body: raw };
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([\w-]+)\s*:\s*(.*)$/);
    if (kv) meta[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, '');
  }
  return { meta, body: raw.slice(m[0].length) };
}

export function splitSections(body, level = 2) {
  const re = new RegExp(`^${'#'.repeat(level)}\\s+(.+?)\\s*$`);
  const sections = [];
  let cur = { title: '', lines: [] };
  for (const line of body.split(/\r?\n/)) {
    const m = line.match(re);
    if (m) { sections.push(cur); cur = { title: m[1].trim(), lines: [] }; } else cur.lines.push(line);
  }
  sections.push(cur);
  return sections.filter(s => s.title || s.lines.some(l => l.trim()));
}

export const splitRow = line => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());

/** Markdown lines → study-panel blocks ({type:p|ul|ol|table|code}) */
export function toBlocks(lines) {
  const blocks = [];
  let i = 0;
  const isList = l => /^\s*([-*]|\d+\.)\s+/.test(l);
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim() || /^<\/?details|^<summary/i.test(l.trim())) { i++; continue; }
    if (/^```/.test(l.trim())) {
      const lang = l.trim().slice(3).trim(); const buf = []; i++;
      while (i < lines.length && !/^```/.test(lines[i].trim())) buf.push(lines[i++]);
      i++; blocks.push({ type: 'code', lang, text: buf.join('\n') }); continue;
    }
    if (l.trim().startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(splitRow(lines[i++]));
      const body = rows.filter(r => !r.every(c => /^:?-{2,}:?$/.test(c)));
      if (body.length) blocks.push({ type: 'table', headers: body[0], rows: body.slice(1) });
      continue;
    }
    if (isList(l)) {
      const ordered = /^\s*\d+\./.test(l); const items = [];
      while (i < lines.length && (isList(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
        if (isList(lines[i])) items.push(lines[i].replace(/^\s*([-*]|\d+\.)\s+/, '').trim());
        else items[items.length - 1] += ' ' + lines[i].trim();
        i++;
      }
      blocks.push({ type: ordered ? 'ol' : 'ul', items }); continue;
    }
    if (/^#{3,6}\s/.test(l)) { blocks.push({ type: 'p', text: `**${l.replace(/^#+\s*/, '')}**` }); i++; continue; }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !isList(lines[i]) && !lines[i].trim().startsWith('|') && !/^```|^#{3,6}\s/.test(lines[i].trim())) buf.push(lines[i++].trim());
    blocks.push({ type: 'p', text: buf.join(' ').replace(/^>\s*/, '') });
  }
  return blocks;
}

const listItems = lines => toBlocks(lines).filter(b => b.type === 'ul' || b.type === 'ol').flatMap(b => b.items);

/* ---------- narration script ---------- */
const SCREEN_RE = /^\*\*(화면|Screen|Visual)\s*:\*\*\s*(.*)$/i;
const NARR_RE = /^\*\*(내레이션|Narration|VO)\s*:\*\*\s*(.*)$/i;
const DOT_RE = /^\*{0,2}(점|Dot|Host)\*{0,2}\s*:\s*(.*)$/i;

export function splitSentences(text) {
  const out = [];
  for (const raw of text.split(/\r?\n/)) {
    const s = raw.trim();
    if (!s) continue;
    for (const p of s.split(/(?<=[.!?。])\s+/)) if (p.trim()) out.push(p.trim());
  }
  return out;
}

/**
 * Parse video/<EP>-narration.md → { id, title, subtitle, oneLine, header, scenes:[{id:'L01', code, title, screen, dot, sentences}] }
 * Scene headings: "## H01-03 · title (약 40초)" (any "## <EP>-NN" heading).
 */
export function parseNarration(raw, epId) {
  const id = String(epId).toUpperCase();
  const lines = raw.split(/\r?\n/);
  const h1 = (lines.find(l => /^#\s+/.test(l)) || '').replace(/^#\s+/, '');
  const firstScene = lines.findIndex(l => new RegExp(`^##\\s+${id}-\\d+`, 'i').test(l));
  const header = (firstScene < 0 ? lines : lines.slice(0, firstScene)).join('\n');
  const yt = header.match(/(?:제목|title)\s*\*{0,2}["“]([^"”]+)["”]\*{0,2}[\s\S]*?(?:부제|subtitle)\s*["“]([^"”]+)["”]/i);
  const one = header.match(/(?:한 줄 정리|one[- ]line)\s*[:：]\s*\*{0,2}["“]?([^"”\n]+?)["”]?\*{0,2}\s*$/im);
  const h1Title = h1.replace(new RegExp(`^${id}\\.?\\s*`, 'i'), '').replace(/\s*\(약[^)]*\).*$/, '').replace(/\s+—\s+(내레이션|narration).*$/i, '').trim();
  const scenes = [];
  const headRe = new RegExp(`^##\\s+(${id}-\\d+)\\s*[·—–\\-:|]?\\s*(.+?)\\s*(?:\\((?:약|about|~)[^)]*\\))?\\s*$`, 'i');
  let cur = null, mode = null;
  for (const l of lines) {
    const hm = l.match(headRe);
    if (hm) { cur = { code: hm[1].toUpperCase(), title: hm[2].trim(), screen: [], dot: '', narr: [] }; scenes.push(cur); mode = null; continue; }
    if (!cur) continue;
    if (/^##\s/.test(l)) { cur = null; continue; }
    if (/^---\s*$/.test(l.trim())) { mode = null; continue; }
    let m;
    if ((m = l.match(SCREEN_RE))) { mode = 'screen'; if (m[2]) cur.screen.push(m[2]); continue; }
    if ((m = l.match(NARR_RE))) { mode = 'narr'; if (m[2]) cur.narr.push(m[2]); continue; }
    if (mode !== 'narr' && (m = l.match(DOT_RE))) { cur.dot = m[2].trim(); continue; }
    if (mode === 'screen') cur.screen.push(l);
    else if (mode === 'narr') cur.narr.push(l);
  }
  return {
    id,
    title: yt ? yt[1].trim() : h1Title,
    subtitle: yt ? yt[2].trim() : '',
    oneLine: one ? one[1].trim() : '',
    header,
    scenes: scenes.map((s, i) => ({
      id: `L${String(i + 1).padStart(2, '0')}`,
      code: s.code,
      title: s.title,
      screen: s.screen.join(' ').trim(),
      dot: s.dot,
      sentences: splitSentences(s.narr.join('\n')),
    })),
  };
}

/* ---------- session note ---------- */
const SEC = {
  goals: /^(오늘의 목표|목표|goals?|learning goals)$/i,
  core: /^(핵심 정리|key ideas|core ideas|summary)$/i,
  glossary: /^(용어 사전|용어|glossary)$/i,
  quiz: /^(확인 문제|퀴즈|quiz|check questions)$/i,
  sources: /^(출처|sources?|references)$/i,
  practice: /^(실무 관점|실무에서|in practice|practice)$/i,
  next: /^(다음 세션 예고|다음 편|next)$/i,
};

/** Quiz format:  **1. (객관식)** question / (a) … (b) … / <details><summary>정답과 해설</summary>(b). why…</details>
 *  English: **1. (MC)** … ; anything that is not multiple choice becomes an open question with a sample answer. */
export function parseQuiz(lines) {
  const items = [];
  let cur = null, inAns = false;
  for (const raw of lines) {
    const l = raw.trim();
    const q = l.match(/^\*\*(\d+)\.\s*(?:\(([^)]*)\))?\*\*\s*(.*)$/);
    if (q && !inAns) { cur = { num: Number(q[1]), kind: q[2] || '', lines: q[3] ? [q[3]] : [], ans: [] }; items.push(cur); continue; }
    if (!cur) continue;
    if (/^<details/i.test(l)) { inAns = true; const rest = l.replace(/^<details[^>]*>\s*(<summary>[\s\S]*?<\/summary>)?/i, '').replace(/<\/details>.*/i, '').trim(); if (rest) cur.ans.push(rest); if (/<\/details>/i.test(l)) inAns = false; continue; }
    if (/<\/details>/i.test(l)) { const rest = l.replace(/<\/details>.*/i, '').trim(); if (rest) cur.ans.push(rest); inAns = false; continue; }
    if (/^<summary>.*<\/summary>$/i.test(l) || !l) continue;
    (inAns ? cur.ans : cur.lines).push(l);
  }
  return items.map(it => {
    const optRe = /^\(([a-h])\)\s/;
    const optLines = it.lines.filter(l => optRe.test(l) || /^[-*]\s+\([a-h]\)\s/.test(l)).map(l => l.replace(/^[-*]\s+/, ''));
    const promptLines = it.lines.filter(l => !optRe.test(l) && !/^[-*]\s+\([a-h]\)\s/.test(l));
    const options = [];
    for (const l of optLines) {
      const parts = l.split(/\(([a-h])\)\s*/).slice(1);
      for (let k = 0; k < parts.length; k += 2) options.push({ key: parts[k], text: parts[k + 1].trim() });
    }
    const ans = it.ans.join(' ').trim();
    const am = ans.match(/^(?:정답\s*[:：]?\s*|answer\s*[:：]?\s*)?\(([a-h])\)\.?\s*(.*)$/i);
    const sequential = options.length >= 2 && options.every((o, k) => o.key === 'abcdefgh'[k]);
    const isMc = /객관식|mc|multiple/i.test(it.kind) && sequential && am && options.some(o => o.key === am[1]);
    const label = it.kind && !/^(객관식|mc|multiple choice)$/i.test(it.kind) ? `(${it.kind}) ` : '';
    if (isMc) return { num: it.num, type: 'mc', prompt: promptLines.join(' '), options, answerKey: am[1], explanation: am[2] };
    return { num: it.num, type: 'essay', prompt: label + [...promptLines, ...optLines].join(' '), sampleAnswer: ans.replace(/^(예시 답|sample answer)\s*[:：]\s*/i, '') };
  });
}

export function parseNote(raw) {
  const { meta, body } = parseFrontmatter(raw);
  const sections = splitSections(body);
  const get = key => sections.find(s => SEC[key].test(s.title.replace(/\s*\(.*\)\s*$/, '').trim()));
  const out = { meta, title: meta.title || (body.match(/^#\s+(.+)$/m) || [])[1] || '' };
  const goals = get('goals');
  out.goals = goals ? listItems(goals.lines) : [];
  const core = get('core');
  out.core = [];
  if (core) {
    for (const sub of splitSections(core.lines.join('\n'), 3)) {
      if (!sub.title) continue;
      out.core.push({ heading: sub.title.replace(/^\d+\.\s*/, '').replace(/\s*\((슬라이드|slides?)[^)]*\)\s*$/i, ''), blocks: toBlocks(sub.lines) });
    }
  }
  const gl = get('glossary');
  out.glossary = gl ? toBlocks(gl.lines) : [];
  const pr = get('practice');
  out.practice = pr ? { title: pr.title, blocks: toBlocks(pr.lines) } : null;
  const qz = get('quiz');
  out.quiz = qz ? parseQuiz(qz.lines) : [];
  const src = get('sources');
  out.sources = src ? listItems(src.lines) : [];
  return out;
}

/* ---------- curriculum table ---------- */
/**
 * curriculum.md: a Markdown table with a session-id column, e.g.
 *   | 주 | 강의 | 세션 | 제목 |
 *   | 1 | L01 에이전트 기초 | H01 | 에이전트 루프란 무엇인가 |
 *   |   |                 | H02 | 도구를 고르는 법 |
 * The cell left of the session id starts a new lecture when non-empty ("L01 Title"); the one before it is the week.
 */
export function parseCurriculum(raw) {
  const title = (raw.match(/^#\s+(.+)$/m) || [])[1] || '';
  const lectures = [];
  let lec = null, week = '';
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim().startsWith('|')) continue;
    const c = splitRow(line);
    const j = c.findIndex(x => /^[A-Z]{1,3}\d{2,}$/.test(x));
    if (j < 0) continue;
    if (j >= 2 && c[j - 2]) week = c[j - 2];
    const lc = j >= 1 ? c[j - 1] : '';
    if (lc || !lec) {
      const m = lc.match(/^([A-Z]{1,3}\d{2,})\s+(.*)$/);
      lec = { id: m ? m[1] : (lc || `L${String(lectures.length + 1).padStart(2, '0')}`), title: m ? m[2] : lc, week, sessions: [] };
      lectures.push(lec);
    }
    lec.sessions.push({ id: c[j], title: c[j + 1] || c[j] });
  }
  return { title, lectures };
}
