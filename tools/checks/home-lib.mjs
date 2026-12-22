// Общие помощники проверок дома (домик и городская квартира): запуск Chrome, чтение состояния сцены (через отладочный крючок window.__home),
// нажатия по клеткам и по «местам на двоих».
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
  const a = v => ({ x: +v.x.toFixed(1), y: +v.y.toFixed(1), cell: v.cell, act: v.act, dir: v.dir, moving: v.moving, lean: +v.lean.toFixed(1), eyes: v.eyes,
    busy: s.time.now < v.busyUntil, sink: v.sink, turn: Math.round(v.turn) });
  return { me: a(s.me), mate: a(s.mate), online: s.mateOnline, together: s.together, bond: s.bond, place: s.place.id, fading: !!s.fade,
    zoom: s.zoom, view: [s.viewX, s.viewY],
    cam: [s.cameras.main.width, s.cameras.main.height], k: s.scale.zoom, bubbles: s.bubbles.size, covered: s.covered,
    cat: s.cat ? [+s.catPos.x.toFixed(1), +s.catPos.y.toFixed(1)] : null, lure: s.lure.visible,
    movers: s.movers.filter(m => m.img.visible).map(m => m.key),   // что сейчас движется: огонь, экран, вода в душе
    // сердечки в воздухе; сердечко-подсказка «сюда можно» не в счёт
    fx: s.children.list.filter(o => o !== s.lure && o.frame && (o.frame.name === 'love' || o.frame.name === 'love-small')).length,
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

/** Короткое касание пальцем. Время «прижал» и «отпустил» задаём сами — 60 мс, как у настоящего пальца:
 *  touchscreen.tap ждёт ответа страницы на «прижал», и на медленной странице (два окна, кадр по 150 мс) касание растянулось бы в удержание. */
const sessions = new WeakMap();
export async function fingerTap(page, x, y) {
  if (!sessions.has(page)) sessions.set(page, await page.createCDPSession());
  const cdp = sessions.get(page), at = Date.now() / 1000;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }], timestamp: at });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: at + 0.06 });
}

export async function tapWorld(page, wx, wy, touch = false) {
  const p = await screenOf(page, wx, wy);
  // место шире окна (городская квартира, телефон), и точка сейчас за краем экрана или под кнопками: человек сначала дошёл бы туда;
  // в проверке то же нажатие отдаём сцене напрямую — дальше оно идёт тем же путём
  const view = page.viewport();
  if (p.x < 4 || p.y < 150 || p.x > view.width - 4 || p.y > view.height - 70) {   // сверху — две строки кнопок: «кто дома» и часы с музыкой
    await page.evaluate((x, y) => window.__home.tap({ x, y }), wx, wy);
    return p;
  }
  if (touch) await fingerTap(page, p.x, p.y);
  else await page.mouse.click(p.x, p.y);
  return p;
}
export const tapCell = (page, c, r, touch = false) => { const [x, y] = feet(c, r); return tapWorld(page, x, y - 4, touch); };

/** Место «на двоих» из данных того места, что сейчас на экране: где нажимать и где в нём сидят. */
export const spot = (page, key) => page.evaluate(k => window.__home.place.d.spots.find(s => s.key === k) ?? null, key);
/** Нажать на место: по его середине (или в долях его прямоугольника); who — нажать в зоне этого человека, если у места они разные. */
export async function tapSpot(page, key, { who = null, fx = 0.5, fy = 0.5, touch = false } = {}) {
  const s = await spot(page, key);
  const [x, y, w, h] = (who && s.zone?.[who]) || s.rect;
  // если в этой точке сейчас стоит кто-то из нас (или сидит кот), нажатие досталось бы ему: берём соседнюю точку того же места
  const at = await page.evaluate((rect, wantX, wantY) => {
    const scene = window.__home, [rx, ry, rw, rh] = rect;
    const clear = (px, py) => !scene.me.hit(px, py, 6) && !scene.mate.hit(px, py, 6) && !scene.catHit(px, py, 4);
    const tries = [[wantX, wantY]];
    for (const ty of [0.5, 0.8, 0.2, 0.65, 0.35]) for (const tx of [0.5, 0.8, 0.2, 0.65, 0.35]) tries.push([tx, ty]);
    const [tx, ty] = tries.find(([a, b]) => clear(rx + rw * a, ry + rh * b)) ?? tries[0];
    return [rx + rw * tx, ry + rh * ty];
  }, [x, y, w, h], fx, fy);
  return tapWorld(page, at[0], at[1], touch);
}
/** Середина кнопки на странице — для нажатия пальцем. */
export const centre = (page, selector) => page.$eval(selector, el => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });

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
