// Проверка камеры в «двух половинках»: снять свою половинку прямо на сайте, таймер, отказ в доступе, ход в галерею.
// Камеру подменяет сам Chrome (движущаяся тестовая картинка), настоящая не нужна.
// Запуск: node tools/checks/halves-camera.mjs [папка для снимков]   (сайт должен быть запущен: npm run dev)
import puppeteer from 'puppeteer-core';
import { BASE, shot, watch, sleep, checker } from './home-lib.mjs';

const check = checker(), log = [];
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--hide-scrollbars', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
const wait = (page, selector, ms = 8000) => page.waitForSelector(selector, { timeout: ms }).then(() => true, () => false);
/** Все камеры, которые страница открывала: по ним видно, выключили ли их за собой. */
const spy = page => page.evaluateOnNewDocument(() => {
  if (!navigator.mediaDevices) return;   // пустая страница между заходами: камеры у неё нет
  const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  window.__streams = [];
  navigator.mediaDevices.getUserMedia = async (...args) => {
    if (window.__deny) throw new DOMException('denied', 'NotAllowedError');
    const stream = await real(...args);
    window.__streams.push(stream);
    return stream;
  };
});
const live = page => page.evaluate(() => window.__streams.filter(s => s.getTracks().some(t => t.readyState === 'live')).length);
const open = async (page, as, size) => {
  await page.setViewport(size);
  await page.goto(BASE + `?offline&as=${as}&lang=en`, { waitUntil: 'networkidle2' });
  await page.evaluate(() => localStorage.clear());
  await page.goto('about:blank');
  await page.goto(BASE + `?offline&as=${as}&lang=en#halves`, { waitUntil: 'networkidle2' });
  return wait(page, '.hv-grid:not([hidden]) .hv-add', 15000);
};

try {
  // ---------- компьютер: он, левая половина ----------
  const page = await browser.newPage();
  watch(page, 'A', log);
  await spy(page);
  check('«две половинки» открылись', await open(page, 'a', { width: 1366, height: 768 }));
  await page.click('.hv-card:nth-of-type(1) .hv-add');
  check('по «добавить мою половинку» открылась камера', await wait(page, '.hv-cam:not(.is-loading):not(.is-failed)'));
  let v = await page.$eval('.hv-cam video', el => ({ w: el.videoWidth, h: el.videoHeight, paused: el.paused, mirror: getComputedStyle(el).transform }));
  check('в рамке идёт живая картинка, как в зеркале', v.w > 0 && !v.paused && v.mirror.startsWith('matrix(-1'), JSON.stringify(v));
  let box = await page.evaluate(() => {
    const r = el => { const b = document.querySelector(el).getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
    return { mine: r('.hv-cam .hv-mine'), theirs: r('.hv-cam .hv-theirs'), shutter: r('.hv-shutter'), sheet: r('.hv-cam'), win: [innerWidth, innerHeight] };
  });
  check('рамка 3:4, вторая половина справа от неё, кнопка съёмки на экране',
    Math.abs(box.mine[2] / box.mine[3] - .75) < .01 && box.theirs[0] >= box.mine[0] + box.mine[2] - 1 && box.shutter[1] + box.shutter[3] <= box.win[1], JSON.stringify(box));
  await shot(page, 'cam-1-desktop');
  check('камера включена одна', await live(page) === 1);

  await page.click('.hv-shutter');
  check('снимок ушёл в рамку для подгонки', await wait(page, '.hv-crop:not(.hv-cam):not(.is-loading)'));
  check('камера после снимка выключена', await live(page) === 0);
  await shot(page, 'cam-2-crop');
  await page.click('.hv-save');
  check('половинка сохранилась и встала в карточку', await wait(page, '.hv-card:nth-of-type(1) .hv-slot-a.is-filled .hv-photo:not(.is-loading)'));
  const saved = await page.$eval('.hv-card:nth-of-type(1) .hv-slot-a img', el => [el.naturalWidth, el.naturalHeight]);
  check('сохранена картинка 720×960', saved.join() === '720,960', saved.join());

  // таймер: три секунды, потом снимок
  await page.click('.hv-card:nth-of-type(2) .hv-add');
  await wait(page, '.hv-cam:not(.is-loading):not(.is-failed)');
  await page.click('.hv-cam-tools .hv-tool:last-child');
  await page.click('.hv-shutter');
  const three = await page.$eval('.hv-cam-count', el => el.textContent);
  check('таймер начал отсчёт с трёх', three === '3', three);
  await page.click('.hv-shutter');
  await sleep(1300);
  check('второе нажатие остановило отсчёт', await page.$eval('.hv-cam-count', el => el.textContent) === '' && !!(await page.$('.hv-cam')));
  await page.click('.hv-shutter');
  await sleep(1500);
  check('пока идёт отсчёт, камера ещё открыта', !!(await page.$('.hv-cam.is-counting')));
  check('отсчёт кончился — снимок в рамке', await wait(page, '.hv-crop:not(.hv-cam):not(.is-loading)', 5000));
  await page.keyboard.press('Escape');
  await sleep(200);
  check('Esc закрыл рамку, камера выключена', !(await page.$('.hv-crop')) && await live(page) === 0);

  // ход в галерею из камеры
  await page.click('.hv-card:nth-of-type(2) .hv-add');
  await wait(page, '.hv-cam:not(.is-loading):not(.is-failed)');
  const [chooser] = await Promise.all([page.waitForFileChooser({ timeout: 5000 }), page.click('.hv-cam .hv-actions .btn-soft')]);
  check('«из галереи» открыло выбор файла, а камеру выключило', !!chooser && await live(page) === 0 && !(await page.$('.hv-cam')));
  await chooser.cancel();

  // доступ запрещён: понятные слова, «ещё раз» и галерея
  await page.evaluate(() => { window.__deny = true; });
  await page.click('.hv-card:nth-of-type(2) .hv-add');
  check('в доступе отказано — камера говорит об этом', await wait(page, '.hv-cam.is-failed'));
  const denied = await page.evaluate(() => ({ msg: document.querySelector('.hv-cam .hv-msg').textContent, shutter: document.querySelector('.hv-shutter').disabled,
    retry: !document.querySelector('.hv-cam .hv-actions .btn-soft:nth-child(2)').hidden }));
  check('написано, что делать, съёмка недоступна, есть «ещё раз»', /Allow the camera/.test(denied.msg) && denied.shutter && denied.retry, JSON.stringify(denied));
  await shot(page, 'cam-3-denied');
  await page.evaluate(() => { window.__deny = false; });
  await page.click('.hv-cam .hv-actions .btn-soft:nth-child(2)');
  check('разрешили и нажали «ещё раз» — камера заработала', await wait(page, '.hv-cam:not(.is-loading):not(.is-failed)'));
  await page.click('.hv-cam .hv-actions .btn-soft:last-child');
  await sleep(150);
  check('«отмена» закрыла камеру и выключила её', !(await page.$('.hv-cam')) && await live(page) === 0);
  await page.close();

  // ---------- телефон: она, правая половина ----------
  const phone = await browser.newPage();
  watch(phone, 'B', log);
  await spy(phone);
  check('телефон: «две половинки» открылись', await open(phone, 'b', { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }));
  await phone.tap('.hv-card:nth-of-type(1) .hv-add');
  check('телефон: камера открылась', await wait(phone, '.hv-cam:not(.is-loading):not(.is-failed)'));
  box = await phone.evaluate(() => {
    const r = el => { const b = document.querySelector(el).getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
    return { mine: r('.hv-cam .hv-mine'), theirs: r('.hv-cam .hv-theirs'), shutter: r('.hv-shutter'), cancel: r('.hv-cam .hv-actions .btn-soft:last-child'), sheet: r('.hv-cam'),
      win: [innerWidth, innerHeight], wide: document.documentElement.scrollWidth > innerWidth };
  });
  check('телефон: у неё рамка справа, вторая половина слева; всё помещается на экране',
    box.theirs[0] + box.theirs[2] <= box.mine[0] + 1 && box.mine[0] + box.mine[2] <= box.win[0] && box.cancel[1] + box.cancel[3] <= box.win[1] && !box.wide && box.mine[3] >= 300, JSON.stringify(box));
  await shot(phone, 'cam-4-phone');
  await phone.tap('.hv-shutter');
  check('телефон: снимок ушёл в рамку', await wait(phone, '.hv-crop:not(.hv-cam):not(.is-loading)'));
  await phone.tap('.hv-save');
  check('телефон: половинка сохранилась', await wait(phone, '.hv-card:nth-of-type(1) .hv-slot-b.is-filled .hv-photo:not(.is-loading)'));
  await shot(phone, 'cam-5-phone-saved');

  check('в консоли чисто', log.length === 0, log.slice(0, 5).join(' | '));
} finally {
  await browser.close();
}
process.exit(check.summary() ? 1 : 0);
