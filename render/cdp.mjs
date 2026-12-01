// Minimal Chrome DevTools Protocol client (Node >= 22: global WebSocket). No npm dependencies.
//   const br = await launchChrome();  const page = await br.newPage(1920, 1080);
//   await page.goto(url); await page.eval('1+1'); const png = await page.shot('png'); await br.close();
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function findChrome() {
  const cands = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe') : null,
  ];
  const p = cands.find(x => x && fs.existsSync(x));
  if (!p) throw new Error('Google Chrome / Chromium not found — set CHROME_PATH');
  return p;
}

export async function launchChrome({ args = [] } = {}) {
  if (typeof WebSocket === 'undefined') throw new Error('Node 22+ is required (global WebSocket)');
  const exe = findChrome();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-chrome-'));
  const flags = [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-sync', '--hide-scrollbars', '--mute-audio', '--force-color-profile=srgb',
    '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding',
    '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--allow-file-access-from-files',
    '--disable-features=Translate,MediaRouter,OptimizationHints', '--window-size=1920,1080', ...args, 'about:blank',
  ];
  const proc = spawn(exe, flags, { stdio: ['ignore', 'ignore', 'pipe'] });
  let errTail = '';
  const wsUrl = await new Promise((res, rej) => {
    const to = setTimeout(() => rej(new Error('Chrome did not start in 30s\n' + errTail.slice(-500))), 30000);
    proc.stderr.on('data', d => { errTail += d; const m = /DevTools listening on (ws:\/\/\S+)/.exec(errTail); if (m) { clearTimeout(to); res(m[1]); } });
    proc.on('exit', c => { clearTimeout(to); rej(new Error(`Chrome exited (${c})\n${errTail.slice(-500)}`)); });
  });
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', () => rej(new Error('CDP connect failed')), { once: true }); });
  let seq = 0;
  const pending = new Map();
  const handlers = [];
  ws.addEventListener('message', e => {
    const m = JSON.parse(typeof e.data === 'string' ? e.data : Buffer.from(e.data).toString());
    if (m.id !== undefined) {
      const p = pending.get(m.id); if (!p) return;
      pending.delete(m.id); clearTimeout(p.timer);
      m.error ? p.rej(new Error(`${p.method}: ${m.error.message}`)) : p.res(m.result || {});
    } else for (const h of handlers) if (h.method === m.method && (!h.sid || h.sid === m.sessionId)) h.fn(m.params || {});
  });
  const send = (method, params = {}, sessionId, timeout = 60000) => new Promise((res, rej) => {
    const id = ++seq;
    const timer = setTimeout(() => { pending.delete(id); rej(new Error(`${method}: timeout`)); }, timeout);
    timer.unref?.();
    pending.set(id, { res, rej, method, timer });
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
  const on = (method, fn, sid) => { const h = { method, fn, sid }; handlers.push(h); return () => handlers.splice(handlers.indexOf(h), 1); };

  let closed = false;
  const close = async () => {
    if (closed) return; closed = true;
    try { await send('Browser.close', {}, undefined, 3000); } catch {}
    try { ws.close(); } catch {}
    try { proc.kill('SIGKILL'); } catch {}
    try { proc.stderr.destroy(); } catch {}
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  };
  process.once('exit', () => { try { proc.kill('SIGKILL'); } catch {} });

  async function newPage(width = 1920, height = 1080, { mobile = false, scale = 1, touch = false } = {}) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const s = (m, p, t) => send(m, p, sessionId, t);
    const errors = [];
    const page = {
      send: s,
      errors,
      on: (ev, fn) => on(ev, fn, sessionId),
      viewport: (w, h, opts = {}) => s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: opts.scale || 1, mobile: !!opts.mobile }),
      async eval(expr, timeout = 60000) {
        const r = await s('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true }, timeout);
        if (r.exceptionDetails) throw new Error('page: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).split('\n')[0]);
        return r.result.value;
      },
      async goto(url, timeout = 45000) {
        const loaded = new Promise(res => { const off = on('Page.loadEventFired', () => { off(); clearTimeout(tm); res(true); }, sessionId); const tm = setTimeout(() => { off(); res(false); }, timeout); tm.unref?.(); });
        const r = await s('Page.navigate', { url });
        if (r.errorText) throw new Error(`navigate: ${r.errorText} (${url})`);
        return loaded;
      },
      async shot(format = 'png', quality = 92) {
        const r = await s('Page.captureScreenshot', { format, ...(format === 'jpeg' ? { quality } : {}) }, 60000);
        return Buffer.from(r.data, 'base64');
      },
      async click(x, y) {
        for (const type of ['mousePressed', 'mouseReleased']) await s('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
      },
      async key(key, code, keyCode, modifiers = 0) {
        for (const type of ['keyDown', 'keyUp']) await s('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: keyCode, modifiers });
      },
    };
    await s('Page.enable'); await s('Runtime.enable'); await s('Log.enable');
    on('Runtime.exceptionThrown', p => errors.push('exception: ' + (p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || '').split('\n')[0]), sessionId);
    on('Runtime.consoleAPICalled', p => { if (p.type === 'error') errors.push('console.error: ' + (p.args || []).map(a => a.value ?? a.description ?? '').join(' ')); }, sessionId);
    on('Log.entryAdded', p => { if (p.entry.level === 'error') errors.push(`${p.entry.source}: ${p.entry.text} ${p.entry.url || ''}`); }, sessionId);
    await page.viewport(width, height, { mobile, scale });
    if (touch) await s('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    return page;
  }
  return { newPage, close, exe };
}
