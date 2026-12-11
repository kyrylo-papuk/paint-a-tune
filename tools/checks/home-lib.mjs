// Общие помощники проверок квартиры: запуск Chrome, чтение состояния сцены (через отладочный крючок window.__home), нажатия по клеткам.
// Проверки ходят на запущенный сайт для разработки (npm run dev); другой адрес — в переменной CHECK_URL.
import puppeteer from 'puppeteer-core';

export const BASE = process.env.CHECK_URL ?? 'http://127.0.0.1:5173/';
/** Папка для снимков экрана — второй аргумент запуска; без неё снимки не делаются. */
export const OUT = process.argv[2] ?? null;
export const shot = (page, name) => (OUT ? page.screenshot({ path: `${OUT}/${name}.png` }) : Promise.resolve());
export const sleep = ms => new Promise(ok => setTimeout(ok, ms));

export async function launch() {
  return puppeteer.launch({
    executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
    args: ['--hide-scrollbars', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
      '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'],
  });
}

export function watch(page, tag, log) {
  page.on('console', msg => { if (['error', 'warning'].includes(msg.type())) log.push(`[${tag} ${msg.type()}] ${msg.text()}`); });
  page.on('pageerror', err => log.push(`[${tag} pageerror] ${err.message}`));
  page.on('response', res => { if (res.status() >= 400) log.push(`[${tag} ${res.status()}] ${res.url()}`); });
}

/** Состояние сцены квартиры (через отладочный крючок window.__home). */
export const state = page => page.evaluate(() => {
  const s = window.__home;
  if (!s || !s.me) return null;
  const a = v => ({ x: +v.x.toFixed(1), y: +v.y.toFixed(1), cell: v.cell, act: v.act, dir: v.dir, moving: v.moving, lean: +v.lean.toFixed(1), eyes: v.eyes, busy: s.time.now < v.busyUntil });
  return { me: a(s.me), mate: a(s.mate), online: s.mateOnline, together: s.together, zoom: s.zoom, view: [s.viewX, s.viewY],
    cam: [s.cameras.main.width, s.cameras.main.height], k: s.scale.zoom, bubbles: s.bubbles.size, covered: s.covered,
    fx: s.children.list.filter(o => o.frame && (o.frame.name === 'love' || o.frame.name === 'love-small')).length,
    hidden: document.hidden, cls: document.getElementById('game').className, hash: location.hash,
    who: document.querySelector('.home-who')?.textContent, toast: document.querySelector('.home-toast:not([hidden])')?.textContent ?? null,
    layers: document.querySelectorAll('#ui .layer').length };
});

/** Точка картинки -> CSS-пиксели экрана. */
export async function screenOf(page, wx, wy) {
  const s = await state(page);
  return { x: ((wx - s.view[0]) * s.zoom + s.cam[0] / 2) * s.k, y: ((wy - s.view[1]) * s.zoom + s.cam[1] / 2) * s.k };
}
export const feet = (c, r) => [16 + c * 16 + 8, 72 + r * 16 + 14];

export async function tapWorld(page, wx, wy, touch = false) {
  const p = await screenOf(page, wx, wy);
  if (touch) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
  return p;
}
export const tapCell = (page, c, r, touch = false) => { const [x, y] = feet(c, r); return tapWorld(page, x, y - 4, touch); };

/** Ждать, пока условие над состоянием не станет истинным. */
export async function until(page, test, ms = 8000, step = 80) {
  const end = Date.now() + ms;
  let s = null;
  while (Date.now() < end) {
    s = await state(page);
    if (s && test(s)) return s;
    await sleep(step);
  }
  return null;
}

export function checker() {
  const results = [];
  const check = (name, ok, info = '') => { results.push({ name, ok: !!ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); };
  check.summary = () => { const bad = results.filter(r => !r.ok); console.log(`\n${results.length - bad.length}/${results.length} passed${bad.length ? '; FAILED: ' + bad.map(r => r.name).join(' | ') : ''}`); return bad.length; };
  return check;
}
