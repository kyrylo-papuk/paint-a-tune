// Часы, расписание на день и музыка в доме. Два окна одного браузера: «он» за компьютером (Португалия), «она» с телефона (Китай).
// Часы подкручены на 22 декабря 2026, 10:00 UTC: у него 10:00, у неё 18:00 — разница 8 часов.
// Запуск: node tools/checks/home-plans.mjs [папка для снимков]   (сайт должен быть запущен: npm run dev)
import { BASE, shot, launch, watch, state, until, sleep, checker } from './home-lib.mjs';
const check = checker(), log = [];
const browser = await launch();
const winter = () => { const real = Date.now.bind(Date); const shift = Date.UTC(2026, 11, 22, 10, 0, 0) - real(); Date.now = () => real() + shift; };
const texts = (page, selector) => page.$$eval(selector, els => els.map(el => el.textContent.trim()));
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

  // ---- часы ----
  let clocks = await texts(A, '.home-clock time');
  check('двое часов: у него 10:00 (Португалия), у неё 18:00 (Китай)', clocks.join() === '10:00,18:00', clocks.join());
  const mine = await A.$eval('.home-clock.is-me', el => el.querySelector('time').textContent);
  check('его часы отмечены как свои', mine === '10:00', mine);
  await shot(A, 'plans-1-clocks');

  // ---- его расписание ----
  await A.click('.home-clock.is-me');
  check('нажал на свои часы — открылось расписание', await until(A, s => s.layers === 1, 5000));
  await A.waitForSelector('.plans-add', { visible: true, timeout: 8000 });
  const tab = await A.$eval('.plans-tab.is-on time', el => el.textContent);
  check('открыто его собственное, во вкладке его время', tab === '10:00', tab);
  check('пока пусто — подсказка', (await texts(A, '.plans-empty')).length === 1);
  await A.type('.plans-add input[name="title"]', 'Classes');
  await A.click('.plans-btn');
  await A.waitForSelector('.plan', { timeout: 5000 });
  let plan = await A.$eval('.plan', el => ({ from: el.querySelector('.plan-hm')?.value, title: el.querySelector('.plan-title')?.value, now: el.classList.contains('is-now') }));
  check('добавил «08:00–12:00 Classes»; сейчас 10:00 — он подсвечен как «正在做»', plan.from === '08:00' && plan.title === 'Classes' && plan.now, JSON.stringify(plan));
  for (const task of ['Read chapter 3', 'Homework']) {
    await A.type('.plan-add input', task);
    await A.keyboard.press('Enter');
    await sleep(150);
  }
  let tasks = await texts(A, '.plan-tasks li span');
  check('в нём две задачи', tasks.join('|') === 'Read chapter 3|Homework', tasks.join('|'));
  await A.click('.plan-tasks li:first-child input');
  await sleep(200);
  const done = await A.$eval('.plan-tasks li:first-child', el => ({ done: el.classList.contains('is-done'), line: getComputedStyle(el.querySelector('span')).textDecorationLine }));
  check('отметил первую — она зачёркнута', done.done && done.line.includes('line-through'), JSON.stringify(done));
  check('счётчик 1/2', (await texts(A, '.plan-count')).join() === '1/2');
  // пишет задачу, а тем временем приходит что-то из базы — недописанное не пропадает
  await A.type('.plan-add input', 'half-typed');
  await A.evaluate(() => { const data = JSON.parse(localStorage.getItem('courtyard-data')); data.notes = { x: { title: 'poke', author: 'b', at: 1 } }; localStorage.setItem('courtyard-data', JSON.stringify(data)); window.dispatchEvent(new StorageEvent('storage', { key: 'courtyard-data' })); });
  await sleep(200);
  const kept = await A.$eval('.plan-add input', el => [el.value, document.activeElement === el]);
  check('недописанная задача и курсор пережили обновление', kept[0] === 'half-typed' && kept[1], JSON.stringify(kept));
  await A.$eval('.plan-add input', el => { el.value = ''; });
  await A.click('.plans-arrow[data-go="1"]');
  const tomorrow = await A.$eval('.plans-day h3', el => el.textContent);
  check('завтра — чистый лист', /明天/.test(tomorrow) && (await texts(A, '.plans-empty')).length === 1, tomorrow);
  await A.click('.plans-arrow[data-go="-1"]');
  await shot(A, 'plans-2-mine');
  await A.keyboard.press('Escape');
  await until(A, s => s.layers === 0, 4000);

  // ---- она смотрит его расписание: время пересчитано в её ----
  await B.goto(BASE + '?offline&as=b#home', { waitUntil: 'networkidle2' });
  check('она вошла с телефона', await until(B, s => s.cls.includes('is-home') && !s.cls.includes('is-veiled'), 15000));
  const fits = await B.evaluate(() => [...document.querySelectorAll('.home-top, .home-time')].every(el => { const r = el.getBoundingClientRect(); return r.right <= innerWidth + 1 && r.left >= -1; }));
  check('на телефоне обе строки кнопок помещаются', fits);
  await B.click('.home-clock:not(.is-me)');
  await B.waitForSelector('.plan', { timeout: 8000 });
  const seen = await B.$eval('.plan', el => ({ time: el.querySelector('.plan-time strong')?.textContent, there: el.querySelector('.plan-time small')?.textContent, boxes: [...el.querySelectorAll('input[type=checkbox]')].map(b => b.disabled), edit: !!el.querySelector('input.plan-title, .plan-add') }));
  check('у неё его «08:00–12:00» показано как 16:00 – 20:00, а мелко — как у него', seen.time === '16:00 – 20:00' && /08:00–12:00/.test(seen.there ?? ''), JSON.stringify(seen));
  check('его задачи она видит, но не отмечает и не правит', seen.boxes.length === 2 && seen.boxes.every(Boolean) && !seen.edit, JSON.stringify(seen));
  check('формы «добавить» в чужом расписании нет', await B.$eval('.plans-add', el => el.hidden));
  await shot(B, 'plans-3-his-on-her-phone');

  // её собственное: вечером 20:00–22:00 — у него это 12:00–14:00
  await B.click('.plans-tab:not(.is-on)');
  await B.$eval('.plans-add input[name="from"]', el => { el.value = '20:00'; });
  await B.$eval('.plans-add input[name="to"]', el => { el.value = '22:00'; });
  await B.type('.plans-add input[name="title"]', '学习');
  await B.tap('.plans-btn');
  await B.waitForSelector('.plan', { timeout: 5000 });
  await shot(B, 'plans-4-hers');
  await A.click('.home-clock:not(.is-me)');
  await A.waitForSelector('.plan', { timeout: 8000 });
  const hers = await A.$eval('.plan-time strong', el => el.textContent);
  check('её «20:00–22:00» у него — 12:00 – 14:00', hers === '12:00 – 14:00', hers);
  await A.keyboard.press('Escape');
  await until(A, s => s.layers === 0, 4000);

  // ---- музыка ----
  await A.click('.home-music');
  check('по кнопке музыки открылся плеер', await A.$eval('.home-player', el => !el.hidden));
  const first = await A.$eval('.home-track', el => el.textContent);
  check('в домике играет своя мелодия', /八音盒|古筝/.test(first), first);
  await A.click('.home-play');
  await sleep(1500);
  const sound = await A.evaluate(() => document.querySelector('.home-music').classList.contains('is-on'));
  check('заиграла — полоски на кнопке пляшут', sound);
  await shot(A, 'plans-5-music');
  await A.click('.home-player [data-music="1"]');
  const second = await A.$eval('.home-track', el => el.textContent);
  check('«дальше» — другая мелодия', second !== first, `${first} → ${second}`);
  await A.mouse.click(700, 400);   // мимо плеера — закрывается
  check('нажал мимо — плеер закрылся', await A.$eval('.home-player', el => el.hidden));
  await A.click('.home-go');
  await until(A, s => s.place === 'city' && !s.fading, 8000);
  const city = await A.$eval('.home-music .home-lbl', el => el.textContent);
  check('переехали в город — играет городская', /lo-fi|霓虹/.test(city), city);
  await A.click('.home-exit');
  await until(A, s => !s.cls.includes('is-home'), 8000);
  check('ушли из дома — музыка стихла', !(await A.evaluate(() => document.querySelector('.home-music').classList.contains('is-on'))));
  check('без ошибок в консоли', log.length === 0, log.join(' ; '));
} finally {
  await browser.close();
}
process.exit(check.summary() ? 1 : 0);
