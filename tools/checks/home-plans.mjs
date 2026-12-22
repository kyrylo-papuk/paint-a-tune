// Часы на стене, расписание на день и музыка в доме. Два окна одного браузера: «он» за компьютером (Португалия), «она» с телефона (Китай).
// Часы подкручены на 22 декабря 2026, 10:00 UTC: у него 10:00, у неё 18:00 — разница 8 часов.
// Запуск: node tools/checks/home-plans.mjs [папка для снимков]   (сайт должен быть запущен: npm run dev)
import { BASE, shot, launch, watch, state, until, sleep, checker, screenOf, tapWorld } from './home-lib.mjs';
const check = checker(), log = [];
const browser = await launch();
const winter = () => { const real = Date.now.bind(Date); const shift = Date.UTC(2026, 11, 22, 10, 0, 0) - real(); Date.now = () => real() + shift; };
const texts = (page, selector) => page.$$eval(selector, els => els.map(el => el.textContent.trim()));
/** Часы на стене в домике (как WALL_CLOCKS в HomeScene.ts): слева её, справа его. */
const CLOCK = { b: [167, 36], a: [189, 36] };
const panel = page => page.waitForSelector('.app-plans .plans-dial svg', { timeout: 8000 });
try {
  const A = await browser.newPage();
  const cdp = await browser.target().createCDPSession();
  const known = new Set(await browser.pages());
  await cdp.send('Target.createTarget', { url: 'about:blank', newWindow: true });
  await sleep(600);
  const B = (await browser.pages()).find(p => !known.has(p));
  await A.setViewport({ width: 1366, height: 768 });
  await B.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  watch(A, 'A', log);
  watch(B, 'B', log);
  await A.goto(BASE + '?offline', { waitUntil: 'networkidle2' });
  await A.evaluate(() => localStorage.clear());
  await A.goto('about:blank');
  for (const page of [A, B]) await page.evaluateOnNewDocument(winter);
  await A.goto(BASE + '?offline&as=a#home', { waitUntil: 'networkidle2' });
  check('он вошёл в дом', await until(A, s => s.cls.includes('is-home') && !s.cls.includes('is-veiled'), 15000));
  check('плашек с часами в меню больше нет', !(await A.$('.home-clock')));

  // ---- часы на стене: навёл мышь — видно её расписание ----
  const hers = await screenOf(A, ...CLOCK.b);
  await A.mouse.move(hers.x, hers.y);
  await A.waitForSelector('.home-peek:not([hidden]) .plans-dial svg', { timeout: 6000 });
  const peek = await A.$eval('.home-peek', el => ({ day: el.querySelector('.plans-day h3')?.textContent, add: getComputedStyle(el.querySelector('.plans-new')).display }));
  check('навёл мышь на её часы — всплыло её расписание, только посмотреть', /今天/.test(peek.day ?? '') && peek.add === 'none', JSON.stringify(peek));
  await shot(A, 'plans-1-peek');
  await A.mouse.move(700, 600);
  check('увёл мышь — спряталось', await A.$eval('.home-peek', el => el.hidden));

  // ---- нажал на свои часы — открылась панель ----
  await tapWorld(A, ...CLOCK.a);
  check('нажал на свои часы — открылось его расписание', await until(A, s => s.layers === 1, 5000));
  await panel(A);
  const tab = await A.$eval('.plans-tab.is-on', el => el.textContent);
  check('вкладка его, время 10:00 (Португалия)', /Kyrylo/.test(tab) && /10:00/.test(tab), tab);
  check('нигде нет AM/PM: время по 24 часа', !(await A.$('input[type="time"]')) && !/\b[AP]M\b/.test(await A.$eval('.app-plans', el => el.innerText)));
  const size = await A.$eval('.plans-dial', el => [el.offsetWidth, el.offsetHeight, innerHeight]);
  check('циферблат круглый, около 30% высоты экрана', size[0] === size[1] && Math.abs(size[0] - size[2] * 0.3) < 4, JSON.stringify(size));

  // добавить время: стрелки на циферблате и руками
  await A.click('.plans-new');
  let draft = await A.$$eval('.plans-edit input', els => els.map(e => e.value));
  check('«添加时间» — с ближайшего ровного часа, на час: 11:00–12:00', draft[0] === '11:00' && draft[1] === '12:00', JSON.stringify(draft));
  check('на циферблате зелёная дуга и две стрелки с ручками', (await A.$$('.dial-draft')).length === 1 && (await A.$$('.dial-handle')).length === 2);
  // тянем «конец» на низ циферблата — это 12 часов дня… а потом на 16:00 (две трети круга)
  const box = await A.$eval('.plans-dial', el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width / 2]; });
  const handle = await A.$eval('.dial-handle[data-h="to"]', el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await A.mouse.move(...handle);
  await A.mouse.down();
  const a16 = (16 / 24) * Math.PI * 2;
  await A.mouse.move(box[0] + Math.sin(a16) * box[2] * 0.7, box[1] - Math.cos(a16) * box[2] * 0.7, { steps: 8 });
  await A.mouse.up();
  draft = await A.$$eval('.plans-edit input', els => els.map(e => e.value));
  check('потянул стрелку конца — стало 11:00–16:00', draft[1] === '16:00', JSON.stringify(draft));
  // руками: «8» → 08:00
  await A.click('.plans-edit input[name="from"]', { clickCount: 3 });
  await A.keyboard.type('8');
  await A.click('.plans-edit input[name="to"]', { clickCount: 3 });
  await A.keyboard.type('7');
  const bad = await A.evaluate(() => [document.querySelector('.plans-err').textContent, document.querySelector('.plans-edit .plans-btn').disabled]);
  check('конец раньше начала — нельзя: подсказка, «保存» не нажимается', bad[1] && /晚于/.test(bad[0]), JSON.stringify(bad));
  await A.click('.plans-edit input[name="to"]', { clickCount: 3 });
  await A.keyboard.type('1200');
  await A.type('.plans-edit input[name="title"]', 'Classes');
  const fromShown = await A.$eval('.plans-edit input[name="from"]', el => el.value);
  check('«8» само стало 08:00', fromShown === '08:00', fromShown);
  await A.click('.plans-edit .plans-btn');
  await A.waitForSelector('.plan', { timeout: 5000 });
  let plan = await A.$eval('.plan', el => ({ time: el.querySelector('.plan-time strong').textContent, title: el.querySelector('.plan-title').textContent, now: el.classList.contains('is-now') }));
  check('сохранилось «08:00 – 12:00 Classes»; сейчас 10:00 — «正在做»', plan.time === '08:00 – 12:00' && plan.title === 'Classes' && plan.now, JSON.stringify(plan));
  check('курсор сразу в задачах нового промежутка', await A.evaluate(() => document.activeElement?.closest('.plan-add') !== null));
  check('на циферблате его дуга', (await A.$$('.dial-slot')).length === 1);
  for (const task of ['Read chapter 3', 'Homework']) {
    await A.keyboard.type(task);
    await A.keyboard.press('Enter');
    await sleep(150);
  }
  check('две задачи', (await texts(A, '.plan-tasks li span')).join('|') === 'Read chapter 3|Homework');
  await A.click('.plan-tasks li:first-child input');
  await sleep(200);
  const done = await A.$eval('.plan-tasks li:first-child', el => ({ done: el.classList.contains('is-done'), line: getComputedStyle(el.querySelector('span')).textDecorationLine }));
  check('отметил первую — зачёркнута, счётчик 1/2', done.done && done.line.includes('line-through') && (await texts(A, '.plan-count')).join() === '1/2', JSON.stringify(done));
  // правка: ✎ — снова стрелки, теперь до 13:00
  await A.click('.plan-head .plan-x');
  await A.click('.plans-edit input[name="to"]', { clickCount: 3 });
  await A.keyboard.type('13:00');
  await A.click('.plans-edit .plans-btn');
  await sleep(250);
  check('поменял конец на 13:00', (await A.$eval('.plan-time strong', el => el.textContent)) === '08:00 – 13:00');
  await A.click('.plans-arrow[data-go="1"]');
  check('завтра — чистый лист', /明天/.test(await A.$eval('.plans-day h3', el => el.textContent)) && (await texts(A, '.plans-empty')).length === 1);
  await A.click('.plans-arrow[data-go="-1"]');
  await shot(A, 'plans-2-mine');
  await A.keyboard.press('Escape');
  await until(A, s => s.layers === 0, 4000);

  // ---- она с телефона нажимает его часы: время пересчитано в её ----
  await B.goto(BASE + '?offline&as=b#home', { waitUntil: 'networkidle2' });
  check('она вошла с телефона', await until(B, s => s.cls.includes('is-home') && !s.cls.includes('is-veiled'), 15000));
  const fits = await B.evaluate(() => [...document.querySelectorAll('.home-top, .home-time')].every(el => { const r = el.getBoundingClientRect(); return r.right <= innerWidth + 1 && r.left >= -1; }));
  check('на телефоне кнопки сверху помещаются', fits);
  await tapWorld(B, ...CLOCK.a, true);
  await panel(B);
  const seen = await B.$eval('.plan', el => ({ time: el.querySelector('.plan-time strong')?.textContent, there: el.querySelector('.plan-time small')?.textContent, boxes: [...el.querySelectorAll('input[type=checkbox]')].map(b => b.disabled), edit: !!el.querySelector('.plan-add, .plan-x') }));
  check('у неё его 08:00–13:00 — это 16:00 – 21:00, а мелко — как у него', seen.time === '16:00 – 21:00' && /08:00–13:00/.test(seen.there ?? ''), JSON.stringify(seen));
  check('его задачи она видит, но не отмечает и не правит', seen.boxes.length === 2 && seen.boxes.every(Boolean) && !seen.edit);
  check('«添加时间» в чужом расписании нет', await B.$eval('.plans-new', el => el.hidden));
  await shot(B, 'plans-3-his-on-her-phone');
  await B.tap('.plans-tab:not(.is-on)');
  await B.tap('.plans-new');
  await B.$eval('.plans-edit input[name="from"]', el => { el.value = '20:00'; el.dispatchEvent(new Event('input')); });
  await B.$eval('.plans-edit input[name="to"]', el => { el.value = '22:00'; el.dispatchEvent(new Event('input')); });
  await B.type('.plans-edit input[name="title"]', '学习');
  await B.tap('.plans-edit .plans-btn');
  await B.waitForSelector('.plan', { timeout: 5000 });
  await shot(B, 'plans-4-hers');
  await B.goBack();

  await tapWorld(A, ...CLOCK.b);
  await panel(A);
  await A.waitForSelector('.plan', { timeout: 5000 });
  check('её 20:00–22:00 у него — 12:00 – 14:00', (await A.$eval('.plan-time strong', el => el.textContent)) === '12:00 – 14:00');
  await A.keyboard.press('Escape');
  await until(A, s => s.layers === 0, 4000);

  // ---- музыка ----
  await A.click('.home-music');
  const first = await A.$eval('.home-track', el => el.textContent);
  check('плеер открылся; в домике — своя мелодия', /八音盒|古筝/.test(first), first);
  await A.click('.home-play');
  await sleep(1200);
  check('заиграла — полоски пляшут', await A.evaluate(() => document.querySelector('.home-music').classList.contains('is-on')));
  await A.click('.home-player [data-music="1"]');
  check('«дальше» — другая мелодия', (await A.$eval('.home-track', el => el.textContent)) !== first);
  await A.mouse.click(700, 600);
  check('нажал мимо — плеер закрылся', await A.$eval('.home-player', el => el.hidden));
  await A.click('.home-go');
  await until(A, s => s.place === 'city' && !s.fading, 8000);
  check('переехали в город — играет городская', /lo-fi|霓虹/.test(await A.$eval('.home-music .home-lbl', el => el.textContent)));
  await sleep(400);
  await shot(A, 'plans-5-city');
  await A.click('.home-exit');
  await until(A, s => !s.cls.includes('is-home'), 8000);
  check('ушли из дома — музыка стихла', !(await A.evaluate(() => document.querySelector('.home-music').classList.contains('is-on'))));
  check('без ошибок в консоли', log.length === 0, log.join(' ; '));
} finally {
  await browser.close();
}
process.exit(check.summary() ? 1 : 0);
