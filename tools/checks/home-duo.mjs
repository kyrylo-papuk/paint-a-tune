// Проверка дома вдвоём: два окна одного браузера (общее хранилище заменяет базу), «он» за компьютером, «она» с телефона.
// Домик, переезд в городскую квартиру и обратно — у обоих на экранах должно быть одно и то же.
// Запуск: node tools/checks/home-duo.mjs [папка для снимков]   (сайт должен быть запущен: npm run dev)
import { BASE, shot, launch, watch, state, tapCell, tapSpot, centre, screenOf, until, sleep, checker, feet } from './home-lib.mjs';
const check = checker(), log = [];
const browser = await launch();
const shiftClock = () => { const real = Date.now.bind(Date); const shift = Date.UTC(2026, 5, 15, 9, 0, 0) - real(); Date.now = () => real() + shift; };
try {
  const A = await browser.newPage();
  // второе окно — именно окно, а не вкладка: у фоновой вкладки останавливается отрисовка
  const cdp = await browser.target().createCDPSession();
  const known = new Set(await browser.pages());
  await cdp.send('Target.createTarget', { url: 'about:blank', newWindow: true });
  await sleep(600);
  const B = (await browser.pages()).find(p => !known.has(p));
  await A.setViewport({ width: 1280, height: 800 });
  await B.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  watch(A, 'A', log);
  watch(B, 'B', log);
  await A.goto(BASE + '?offline', { waitUntil: 'networkidle2' });
  await A.evaluate(() => localStorage.clear());
  await A.goto('about:blank');
  for (const page of [A, B]) await page.evaluateOnNewDocument(shiftClock);
  await A.goto(BASE + '?offline&as=a#home', { waitUntil: 'networkidle2' });
  let a = await until(A, s => s.cls.includes('is-home') && !s.cls.includes('is-veiled'), 15000);
  check('он вошёл в дом', a);
  await sleep(500);
  a = await state(A);
  check('пока он один — её нет в сети', a.online === false, a.who);
  await B.goto(BASE + '?offline&as=b#home', { waitUntil: 'networkidle2' });
  let b = await until(B, s => s.cls.includes('is-home') && !s.cls.includes('is-veiled'), 15000);
  check('она вошла в дом с телефона', b);
  /** Нажать пальцем кнопку на её телефоне. */
  const press = async selector => B.touchscreen.tap(...await centre(B, selector));
  b = await until(B, s => s.online, 4000);
  a = await until(A, s => s.online, 4000);
  check('оба видят, что второй дома', a && b, JSON.stringify([a && a.who, b && b.who]));
  check('оба окна считаются видимыми', a && b && !a.hidden && !b.hidden);
  const toastA = (await state(A)).toast;
  check('ему показали, что она пришла', /回家了/.test(toastA ?? ''), toastA);
  await sleep(1200);
  a = await state(A); b = await state(B);
  check('каждый видит второго на его месте', a.mate.cell.join() === b.me.cell.join() && b.mate.cell.join() === a.me.cell.join(), JSON.stringify([a.me.cell, a.mate.cell, b.me.cell, b.mate.cell]));
  await shot(A, 'duo-1-a');
  await shot(B, 'duo-1-b');

  // он идёт — она это видит
  await tapCell(A, 22, 6);
  b = await until(B, s => s.mate.cell.join() === '22,6' && !s.mate.moving, 7000);
  check('он пошёл на ковёр — у неё его человечек пришёл туда же', b, JSON.stringify((await state(B)).mate.cell));
  // она идёт (нажатием пальца) — он это видит
  await tapCell(B, 20, 5, true);
  a = await until(A, s => s.mate.cell.join() === '20,5' && !s.mate.moving, 7000);
  check('она пошла пальцем — у него её человечек пришёл туда же', a, JSON.stringify((await state(A)).mate.cell));

  // она ведёт человечка, не отпуская пальца
  const from = await screenOf(B, ...feet(20, 5)), to = await screenOf(B, ...feet(23, 8));
  await B.touchscreen.touchStart(from.x, from.y);
  await sleep(420);
  for (let i = 1; i <= 8; i++) { await B.touchscreen.touchMove(from.x + (to.x - from.x) * i / 8, from.y + (to.y - from.y) * i / 8); await sleep(90); }
  await sleep(700);
  await B.touchscreen.touchEnd();
  b = await until(B, s => !s.me.moving, 4000);
  check('ведёт пальцем — человечек идёт за пальцем', b && b.me.cell[0] >= 22 && b.me.cell[1] >= 7, b && JSON.stringify(b.me.cell));
  a = await until(A, s => !s.mate.moving && s.mate.cell.join() === b.me.cell.join(), 6000);
  check('и у него её человечек оказался там же', a, JSON.stringify([(await state(A)).mate.cell, b && b.me.cell]));

  // ведёт одним пальцем, а вторым нажимает кнопку облачка: ведущий палец при этом не «теряется»
  const hold = await screenOf(B, ...feet(b.me.cell[0], b.me.cell[1]));
  const lead = await B.touchscreen.touchStart(hold.x, hold.y - 4);
  await sleep(420);
  const emo = await B.$eval('.home-emo', el => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const second = await B.touchscreen.touchStart(emo.x, emo.y);
  await sleep(90);
  await second.end();
  await sleep(200);
  const leading = await B.evaluate(() => window.__home.finger?.steer === true);
  await lead.end();
  check('ведёт пальцем и вторым нажимает облачко — ведущий палец не потерян', leading);
  await sleep(300);

  // поцелуй: она нажимает «поцеловать»
  await press('.home-btn[data-do="kiss"]');
  // поцелуй длится около секунды и идёт на обоих экранах сразу — смотрим оба одновременно, а не по очереди
  [b, a] = await Promise.all([
    until(B, s => s.me.lean > 2 && s.mate.lean > 2, 15000, 40),
    until(A, s => s.me.lean > 1.5 && s.mate.lean > 1.5, 15000, 40),
  ]);
  check('она подошла и поцеловала (её телефон)', b, JSON.stringify(b && b.me));
  check('поцелуй виден и у него', a, JSON.stringify(a ? [a.me, a.mate] : await state(A).then(s => [s.me, s.mate])));
  await Promise.all([shot(B, 'duo-2-kiss-b'), shot(A, 'duo-2-kiss-a')]);
  await sleep(1900);

  // облачко от него к ней
  await A.click('.home-emo:nth-child(2)');
  b = await until(B, s => s.bubbles >= 1, 3000, 40);
  check('его облачко видно у неё', b);

  // ---- домик: у камина вдвоём, кот между нами ----
  await tapSpot(A, 'rug', { fy: 0.85 });
  await tapSpot(B, 'rug', { fy: 0.85, touch: true });
  [a, b] = await Promise.all([until(A, s => s.together && s.bond === 'rug', 25000), until(B, s => s.together && s.bond === 'rug', 25000)]);
  check('оба сели у камина — в обнимку на обоих экранах', a && b);
  [a, b] = await Promise.all([
    until(A, s => Math.abs(s.cat[0] - (s.me.x + s.mate.x) / 2) < 1.5 && Math.abs(s.cat[1] - (s.me.y + 12)) < 1, 8000),
    until(B, s => Math.abs(s.cat[0] - (s.me.x + s.mate.x) / 2) < 1.5 && Math.abs(s.cat[1] - (s.me.y + 12)) < 1, 8000),
  ]);
  check('кот пришёл и устроился между нами — у обоих', a && b, JSON.stringify([(await state(A)).cat, (await state(B)).cat]));
  await sleep(500);
  await Promise.all([shot(A, 'duo-3-fire-a'), shot(B, 'duo-3-fire-b')]);

  // ---- переезд: он зовёт в городскую квартиру — переезжают оба ----
  await A.click('.home-go');
  [a, b] = await Promise.all([until(A, s => s.place === 'city' && !s.fading, 8000), until(B, s => s.place === 'city' && !s.fading, 8000)]);
  check('он позвал в город — оба в городской квартире', a && b);
  check('ей сказали, кто позвал', /带你来到了城里的家/.test((await state(B)).toast ?? ''), (await state(B)).toast);
  const spawn = await A.evaluate(() => window.__home.place.d.spawn);
  [a, b] = await Promise.all([
    until(A, s => s.me.cell.join() === spawn.a.join() && s.mate.cell.join() === spawn.b.join(), 6000),
    until(B, s => s.me.cell.join() === spawn.b.join() && s.mate.cell.join() === spawn.a.join(), 6000),
  ]);
  check('в новом месте каждый видит обоих у входа', a && b, JSON.stringify([(await state(A)).mate.cell, (await state(B)).mate.cell, spawn]));
  await sleep(400);
  await Promise.all([shot(A, 'duo-4-city-a'), shot(B, 'duo-4-city-b')]);

  // диван: она ложится, он — к ней
  await tapSpot(B, 'sofa', { touch: true });
  a = await until(A, s => s.mate.act === 'sofa' && s.mate.turn === -90, 15000);
  check('она легла на диван — он это видит', a, JSON.stringify((await state(A)).mate));
  await A.click('.home-btn[data-do="kiss"]');   // «поцеловать» ту, что лежит, — значит лечь рядом
  [a, b] = await Promise.all([until(A, s => s.together && s.bond === 'sofa', 20000), until(B, s => s.together && s.bond === 'sofa', 20000)]);
  check('он лёг к ней — на диване вдвоём у обоих', a && b && a.me.turn === -90 && b.mate.turn === -90, a && b && JSON.stringify([a.me, b.mate]));
  await sleep(600);
  await Promise.all([shot(A, 'duo-5-sofa-a'), shot(B, 'duo-5-sofa-b')]);

  // офис: он садится работать (у него открывается компьютер), она залезает к нему под стол
  await tapSpot(A, 'desk', { who: 'a', fy: 0.3 });
  a = await until(A, s => s.layers > 0 && s.me.act === 'desk', 25000);
  check('он сел за стол — у него открылся компьютер', a);
  b = await until(B, s => s.mate.act === 'desk' && !s.mate.busy && s.lure, 25000);
  check('она видит, что он работает, и подсказку под его столом', b, JSON.stringify((await state(B)).mate));
  await A.keyboard.press('Escape');
  a = await until(A, s => s.layers === 0 && !s.covered && s.me.act === 'desk', 4000);
  check('он закрыл компьютер и остался за столом', a);
  await tapSpot(B, 'under', { who: 'b', touch: true });
  b = await until(B, s => s.me.act === 'under' && s.together && s.bond === 'under', 25000);
  a = await until(A, s => s.mate.act === 'under' && s.together && s.bond === 'under' && s.me.eyes && s.fx > 0, 8000, 40);
  check('она залезла под его стол — от него летят сердечки, у обоих', a && b, JSON.stringify([(await state(A)).mate, (await state(B)).me]));
  await sleep(500);
  await Promise.all([shot(A, 'duo-6-under-a'), shot(B, 'duo-6-under-b')]);
  // он встаёт — она вылезает сама
  await tapCell(A, ...spawn.a);
  b = await until(B, s => s.me.act === 'stand' && !s.me.busy, 8000);
  a = await until(A, s => s.mate.act === 'stand' && !s.mate.busy, 8000);
  check('он встал из-за стола — она вылезла сама, и он это видит', a && b, JSON.stringify([(await state(A)).mate.act, (await state(B)).me.act]));

  // обратно в домик зовёт она
  await press('.home-go');
  [a, b] = await Promise.all([until(A, s => s.place === 'village' && !s.fading, 8000), until(B, s => s.place === 'village' && !s.fading, 8000)]);
  check('она позвала обратно — оба в домике', a && b);
  check('ему сказали, кто позвал', /带你回到了乡下小屋/.test((await state(A)).toast ?? ''), (await state(A)).toast);
  [a, b] = await Promise.all([
    until(A, s => s.me.cell.join() === '24,2' && s.mate.cell.join() === '21,2', 6000),
    until(B, s => s.me.cell.join() === '21,2' && s.mate.cell.join() === '24,2', 6000),
  ]);
  check('и в домике каждый видит обоих у кровати', a && b);

  // кровать: оба ложатся — обнимаются у обоих
  await A.click('.home-btn[data-do="bed"]');
  await press('.home-btn[data-do="bed"]');
  a = await until(A, s => s.together, 20000);
  b = await until(B, s => s.together, 20000);
  check('оба легли — обнимаются на обоих экранах', a && b);
  await sleep(900);
  await shot(A, 'duo-7-bed-a');
  await shot(B, 'duo-7-bed-b');
  // она встаёт, нажав на пол
  await tapCell(B, 21, 5, true);
  a = await until(A, s => s.mate.act === 'stand' && s.mate.cell.join() === '21,5' && !s.mate.moving, 7000);
  check('она встала и ушла — он это видит', a, JSON.stringify((await state(A)).mate));

  // у неё пропала связь (телефон заблокирован): у него её человечек живёт сам — раз он лежит, приходит и ложится рядом
  await B.evaluate(() => { const link = window.__home.opts.link; link.beat = () => {}; link.mark(false); });
  a = await until(A, s => !s.online && s.mate.act === 'bed', 20000);
  check('она пропала из сети — её человечек у него лёг рядом', a, JSON.stringify((await state(A)).mate));
  // связь вернулась, а она с места не сходила: её человечек у него возвращается туда, где она его видит у себя
  await B.evaluate(() => { const link = window.__home.opts.link; delete link.beat; link.beat(); });
  a = await until(A, s => s.online && s.mate.act === 'stand' && s.mate.cell.join() === '21,5' && !s.mate.moving, 12000);
  b = await state(B);
  check('она вернулась в сеть — её человечек у него встал туда же, где стоит у неё', a && b.me.cell.join() === '21,5', JSON.stringify([(await state(A)).mate, b.me.cell]));

  // он выходит из дома — у неё его человечек начинает жить сам
  await A.click('.home-exit');
  b = await until(B, s => !s.online, 4000);
  check('он вышел — она видит, что его нет', b, b && b.toast);
  check('ей сказали, что он вышел', /先出门了/.test((await state(B)).toast ?? ''));
  // он лежал в кровати, когда вышел, — значит, его человечек спит; она ложится рядом
  await press('.home-btn[data-do="kiss"]');
  b = await until(B, s => s.together, 15000);
  check('она легла к его спящему человечку', b);
  const kisses = await B.evaluate(() => JSON.parse(localStorage.getItem('courtyard-live-home') ?? 'null')?.kisses);
  check('это записано ему как поцелуй', kisses && kisses.a === 1, JSON.stringify(kisses));
  await shot(B, 'duo-8-away-b');

  // он возвращается: узнаёт про поцелуй, она видит, что он пришёл
  await A.click('.mode-btn');
  a = await until(A, s => s.cls.includes('is-home') && s.toast, 8000);
  check('он вернулся и узнал, что его целовали', a && /亲了你 1 下/.test(a.toast), a && a.toast);
  b = await until(B, s => s.online, 4000);
  check('она видит, что он вернулся', b && /回家了/.test(b.toast ?? ''), b && b.toast);
  await sleep(600);
  const left = await A.evaluate(() => JSON.parse(localStorage.getItem('courtyard-live-home') ?? 'null')?.kisses);
  check('счётчик поцелуев обнулён', !left || left.a === undefined || left.a === null, JSON.stringify(left));
  await shot(A, 'duo-9-back-a');
  check('без ошибок в консоли', log.length === 0, log.join(' ; '));
} finally {
  await browser.close();
}
process.exit(check.summary() ? 1 : 0);
