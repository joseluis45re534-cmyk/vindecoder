// Draws the pictures of the follow-up emails into public/mail/ from scripts/mail-pictures/scene.html:
// six animated GIFs (the only kind of movement Gmail and Outlook show) and a few small PNGs.
//
//   CHROME=<path to a Chrome or Chromium> node scripts/build-mail-pictures.mjs [name ...]
//
// Needs ffmpeg. Changing what a picture shows? Give it a new file name: mail programs keep copies,
// and an email that has already gone out must not change.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SECONDS = 4.8;
const FPS = 12.5; // GIFs count in hundredths of a second: 8 each
const PLAYS = 3; // then it rests on the last frame
const OUT = fileURLToPath(new URL('../public/mail/', import.meta.url));
const PORT = 9377;

const LUCIDE = { alert: 'triangle-alert', camera: 'camera', card: 'credit-card', check: 'check', file: 'file-text', gauge: 'gauge', gavel: 'gavel', key: 'key-round', lock: 'lock', percent: 'percent', search: 'search', shield: 'shield-alert', wrench: 'wrench' };
const icons = {};
for (const [name, file] of Object.entries(LUCIDE)) icons[name] = (await import(`../node_modules/lucide-react/dist/esm/icons/${file}.js`)).__iconNode;

const chrome = process.env.CHROME;
if (!chrome) throw new Error('Set CHROME to the path of a Chrome or Chromium.');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'mail-pictures-'));
const child = spawn(chrome, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${path.join(temp, 'profile')}`, '--hide-scrollbars', '--no-first-run', '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
try {
  let page;
  for (let i = 0; i < 80 && !page; i++) {
    try {
      page = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((p) => p.type === 'page');
    } catch {
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  const waiting = new Map();
  let id = 0;
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    const done = waiting.get(d.id);
    waiting.delete(d.id);
    if (d.error || d.result?.exceptionDetails) done?.no(new Error(JSON.stringify(d.error ?? d.result.exceptionDetails)));
    else done?.yes(d.result);
  };
  const send = (method, params = {}) => new Promise((yes, no) => (waiting.set(++id, { yes, no }), ws.send(JSON.stringify({ id, method, params }))));
  const run = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value;

  await send('Emulation.setDeviceMetricsOverride', { width: 600, height: 300, deviceScaleFactor: 2, mobile: false });
  await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  await send('Page.navigate', { url: pathToFileURL(fileURLToPath(new URL('./mail-pictures/scene.html', import.meta.url))).href });
  while (!(await run('typeof window.draw === "function"'))) await new Promise((r) => setTimeout(r, 100));
  await run(`window.ICONS = ${JSON.stringify(icons)}; document.fonts.load('700 15px Jakarta').then(() => 1)`);
  const shot = async (name, t, file) => {
    const [width, height] = await run(`draw('${name}', ${t})`);
    const { data } = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width, height, scale: 1 } });
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
  };

  const { moving, still } = await run('names');
  const wanted = (n) => process.argv.length < 3 || process.argv.includes(n);
  fs.mkdirSync(OUT, { recursive: true });
  for (const name of still.filter(wanted)) await shot(name, 0, path.join(OUT, `${name}.png`));
  for (const name of moving.filter(wanted)) {
    const dir = path.join(temp, name);
    fs.mkdirSync(dir);
    const frames = Math.round(SECONDS * FPS);
    for (let i = 0; i < frames; i++) await shot(name, i === frames - 1 ? SECONDS : i / FPS, path.join(dir, `${String(i).padStart(3, '0')}.png`));
    fs.copyFileSync(path.join(dir, '000.png'), path.join(OUT, `${name}.png`)); // for readers who switched movement off
    const file = path.join(OUT, `${name}.gif`);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', path.join(dir, '%03d.png'), '-vf', 'split[a][b];[a]palettegen=max_colors=64:stats_mode=full:reserve_transparent=1[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', '-loop', String(PLAYS - 1), file]);
    console.log(name, `${Math.round(fs.statSync(file).size / 1024)} KB`);
  }
  ws.close();
} finally {
  child.kill();
  await new Promise((r) => setTimeout(r, 800));
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
