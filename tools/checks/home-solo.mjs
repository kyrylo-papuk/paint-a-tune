// Проверка дома в одиночку: второго нет в сети, его человечек живёт сам. Сначала загородный домик, потом переезд в городскую квартиру.
// Запуск: node tools/checks/home-solo.mjs [папка для снимков]   (сайт должен быть запущен: npm run dev)
import { BASE, shot, launch, watch, state, tapCell, tapSpot, tapWorld, until, sleep, checker } from './home-lib.mjs';
const check = checker(), log = [];
const browser = await launch();
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });   // на таком экране и городская квартира видна целиком
  watch(page, 'A', log);
  // чистое хранилище и «день» у второго: иначе его человечек спит и тест про поцелуй стоя не пройдёт
  await page.goto(BASE + '?offline&as=a', { waitUntil: 'networkidle2' });
  await page.evaluate(() => localStorage.clear());
  await page.evaluateOnNewDocument(() => { const real = Date.now.bind(Date); const shift = Date.UTC(2026, 5, 15, 9, 0, 0) - real(); Date.now = () => real() + shift; });   // 09:00 UTC = 10:00 Лиссабон, 17:00 Шанхай
  await page.goto('about:blank');   // иначе смена одного лишь #… страницу не перезагрузит
  await page.goto(BASE + '?offline&as=a#home', { waitUntil: 'networkidle2' });
  let s = await until(page, st => st.cls.includes('is-home') && !st.cls.includes('is-veiled'), 15000);
  check('дом открылся по ссылке #home', s, s && s.cls);
  await sleep(600);
  /** Человечек без хозяина сам по дому не бродит и дел себе не ищет — только приходит ко мне: иначе проверки зависели бы от случая. */
  const tame = () => page.evaluate(() => { window.__home.npc.next = 1e12; });
  const live = () => page.evaluate(() => JSON.parse(localStorage.getItem('courtyard-live-home') ?? 'null'));
  await tame();
  s = await state(page);
  check('мы в домике, я стою у кровати, второго нет в сети', s.place === 'village' && s.me.cell.join() === '24,2' && s.online === false, JSON.stringify([s.place, s.me.cell, s.online, s.who]));
  check('табличка «кто дома» заполнена', /Liu Wanqing/.test(s.who ?? ''), s.who);
  await shot(page, 'solo-1-start');

  // ходьба по нажатию
  await tapCell(page, 22, 6);
  s = await until(page, st => st.me.cell.join() === '22,6' && !st.me.moving, 6000);
  check('дошёл до ковра по нажатию', s, JSON.stringify((await state(page)).me.cell));
  // нажатие на мебель ведёт к ближайшей свободной клетке
  await tapCell(page, 19, 0);
  s = await until(page, st => !st.me.moving && st.me.cell[1] === 1 && st.me.cell[0] >= 19 && st.me.cell[0] <= 21, 6000);
  check('нажал на шкаф — подошёл к шкафу', s, JSON.stringify((await state(page)).me.cell));

  // поцелуй: подойти ко второму и поцеловать
  await page.click('.home-btn[data-do="kiss"]');
  s = await until(page, st => st.me.lean > 2 && st.mate.lean > 2, 20000, 40);
  check('поцелуй: оба потянулись друг к другу', s, JSON.stringify(s && [s.me, s.mate]));
  if (s) check('стоят рядом в одном ряду, лицом друг к другу', Math.abs(s.me.y - s.mate.y) < 4 && Math.abs(Math.abs(s.me.x - s.mate.x) - 16) < 5 && s.me.eyes && s.mate.eyes && s.me.dir !== s.mate.dir);
  // сердечки вылетают чуть позже, чем оба потянулись (меньше секунды) — ждём их, а не угадываем паузу
  s = await until(page, st => st.fx > 0, 3000);
  await shot(page, 'solo-2-kiss');
  check('над ними сердечки', s, 'fx=' + (await state(page)).fx);
  let kisses = (await live())?.kisses;
  check('поцелуй записан для того, кого нет дома', kisses && kisses.b === 1, JSON.stringify(kisses));
  await sleep(1800);

  // кровать: лёг — второй приходит и ложится рядом
  await page.click('.home-btn[data-do="bed"]');
  s = await until(page, st => st.me.act === 'bed', 15000);
  check('лёг в кровать', s);
  s = await until(page, st => st.together, 20000);
  check('второй пришёл и лёг рядом — обнимаются', s);
  await sleep(700);
  s = await state(page);
  check('в кровати повернулись друг к другу и сдвинулись', s.me.dir === 2 && s.mate.dir === 3 && Math.abs(s.me.x - s.mate.x) < 12, JSON.stringify([s.me.x, s.mate.x, s.me.dir, s.mate.dir]));
  await shot(page, 'solo-3-bed');
  const label = await page.$eval('.home-btn[data-do="bed"]', el => el.getAttribute('aria-label'));
  check('кнопка стала «встать»', label === '起来', label);
  await page.click('.home-btn[data-do="bed"]');
  s = await until(page, st => st.me.act === 'stand' && !st.me.busy, 4000);
  check('встал', s);
  s = await until(page, st => st.mate.act === 'stand', 8000);
  check('и второй встал следом', s);

  // клавиши
  const before = (await state(page)).me;
  await page.keyboard.down('ArrowDown');
  await sleep(900);
  await page.keyboard.up('ArrowDown');
  await sleep(400);
  s = await state(page);
  check('стрелка вниз ведёт человечка', s.me.cell[1] >= before.cell[1] + 2 && s.me.cell[0] === before.cell[0], JSON.stringify([before.cell, s.me.cell]));

  // облачко
  await page.click('.home-emo');
  await sleep(300);
  s = await state(page);
  check('облачко над головой', s.bubbles >= 1);
  await shot(page, 'solo-4-emote');

  // ---- домик: камин, кот, стол, компьютер ----
  // нажал на кота — сел на коврик у камина, и кот пришёл на колени
  s = await state(page);
  const catHome = s.cat;
  await tapWorld(page, s.cat[0], s.cat[1] - 6);
  s = await until(page, st => st.me.act === 'rug', 15000);
  check('нажал на кота — сел на коврик у камина', s && s.me.sink === 2 && s.me.dir === 0, s && JSON.stringify(s.me));
  s = await until(page, st => Math.abs(st.cat[1] - (st.me.y + 12)) < 1 && Math.abs(st.cat[0] - st.me.x) <= 9, 6000);
  check('кот пришёл на колени', s, JSON.stringify([catHome, (await state(page)).cat]));
  s = await until(page, st => st.together && st.mate.act === 'rug' && st.me.eyes && st.mate.eyes, 25000);
  check('второй сел рядом у огня — сидят в обнимку, глаза закрыты', s && Math.abs(s.me.x - s.mate.x) < 12 && s.me.y === s.mate.y, s && JSON.stringify([s.me.x, s.mate.x, s.me.y, s.mate.y]));
  s = await until(page, st => Math.abs(st.cat[0] - (st.me.x + st.mate.x) / 2) < 1.5, 5000);
  check('кот устроился между нами', s, JSON.stringify((await state(page)).cat));
  await sleep(400);
  await shot(page, 'solo-5-fire');
  s = await state(page);
  await tapWorld(page, s.cat[0], s.cat[1] - 6);
  await sleep(250);
  s = await state(page);
  check('глажу кота — сижу, где сидел, над котом сердечко', s.me.act === 'rug' && s.bubbles >= 1, JSON.stringify([s.me.act, s.bubbles]));

  // стол: два стула рядом, по одну сторону
  await tapSpot(page, 'table', { fy: 0.8 });
  s = await until(page, st => st.me.act === 'table', 15000);
  check('сел за стол', s);
  s = await until(page, st => st.cat && Math.abs(st.cat[0] - catHome[0]) < 1 && Math.abs(st.cat[1] - catHome[1]) < 1, 8000);
  check('кот вернулся к огню', s, JSON.stringify((await state(page)).cat));
  s = await until(page, st => st.together && st.mate.act === 'table', 25000);
  await sleep(500);
  s = await state(page);
  check('второй сел на стул рядом: сидим плечом к плечу, лицом в комнату', s.together && s.me.y === s.mate.y && Math.abs(s.me.x - s.mate.x) >= 12 && Math.abs(s.me.x - s.mate.x) <= 16 && s.me.dir === 0 && s.mate.dir === 0,
    JSON.stringify([s.me.x, s.mate.x, s.me.y, s.mate.y, s.me.dir, s.mate.dir]));
  await shot(page, 'solo-6-table');

  // компьютер на столе открывает рабочий стол; закрыл — остаюсь сидеть за столом
  await tapSpot(page, 'desk', { fy: 0.3 });
  s = await until(page, st => st.layers > 0, 15000);
  check('за компьютером открылся рабочий стол', s && s.me.act === 'desk', s && JSON.stringify([s.me.cell, s.me.act, s.layers, s.hash]));
  await sleep(500);
  await shot(page, 'solo-7-desktop');
  await page.keyboard.press('Escape');
  s = await until(page, st => st.layers === 0 && !st.covered, 4000);
  check('закрыл рабочий стол — снова в доме', s && s.cls.includes('is-home') && s.hash === '#home', s && s.hash);
  await sleep(300);
  s = await state(page);
  check('и по-прежнему сижу за столом', s.me.act === 'desk' && s.me.dir === 1, JSON.stringify(s.me));
  s = await until(page, st => st.together && st.mate.act === 'desk', 25000);
  check('второй сел за стол рядом — работаем вместе', s);
  await shot(page, 'solo-8-desk');
  await tapSpot(page, 'desk', { fy: 0.3 });
  s = await until(page, st => st.layers > 0, 4000);
  check('нажал на стол, сидя за ним, — компьютер открылся снова', s);
  await page.keyboard.press('Escape');
  await until(page, st => st.layers === 0 && !st.covered, 4000);
  check('Esc не выкидывает из дома', await (async () => { await page.keyboard.press('Escape'); await sleep(500); return (await state(page)).cls.includes('is-home'); })());
  await tapCell(page, 12, 6);
  s = await until(page, st => st.me.act === 'stand' && st.me.cell.join() === '12,6' && !st.me.moving, 8000);
  check('нажал на пол — встал из-за стола и пошёл', s, JSON.stringify((await state(page)).me));
  await until(page, st => st.mate.act === 'stand' && !st.mate.busy, 8000);

  // выход в картинку и обратно
  const where = (await state(page)).me.cell;
  await page.click('.home-exit');
  await sleep(900);
  let cls = await page.evaluate(() => [document.getElementById('game').className, location.hash, document.querySelector('.home-ui').hidden, document.querySelector('.room-chips').classList.contains('is-off')]);
  check('вышел в картинку: дом скрыт, подписи комнаты на месте', !cls[0].includes('is-home') && cls[1] === '' && cls[2] === true && cls[3] === false, JSON.stringify(cls));
  await shot(page, 'solo-9-room');
  check('при выходе отметился, что меня нет дома', (await live())?.on?.a === false, JSON.stringify((await live())?.on));
  await page.click('.mode-btn');
  s = await until(page, st => st.cls.includes('is-home') && !st.cls.includes('is-veiled'), 6000);
  await sleep(500);
  await tame();
  s = await state(page);
  check('вернулся в дом кнопкой-дверью и стою там же', s && s.me.cell.join() === where.join(), JSON.stringify([where, s && s.me.cell]));
  await page.goBack();
  await sleep(900);
  cls = await page.evaluate(() => document.getElementById('game').className);
  check('кнопка «назад» возвращает в картинку', !cls.includes('is-home'), cls);

  // ---- смена вида «под руку»: что бы ни нажали под закрывающимся занавесом, игра не должна остаться замершей ----
  const alive = async () => { const frame = () => page.evaluate(() => window.__home.game.loop.frame); const was = await frame(); await sleep(300); return (await frame()) > was; };
  const chipsOn = () => page.evaluate(() => !document.querySelector('.room-chips').classList.contains('is-off'));
  /** Нажать кнопку и, как только занавес пошёл закрываться, сделать ещё что-то. */
  const underVeil = (button, then) => page.evaluate((selector, code) => new Promise(done => {
    const host = document.getElementById('game');
    document.querySelector(selector).click();
    const tick = () => {
      if (!host.classList.contains('is-veiled')) return requestAnimationFrame(tick);
      new Function(code)();
      done();
    };
    tick();
  }), button, then);

  // дверь, а следом — компьютер в комнате (с клавиатуры до него можно дойти и под занавесом): открывается компьютер, в дом не уходим
  await underVeil('.mode-btn', `[...document.querySelectorAll('.room-chips .chip')].find(chip => chip.textContent.includes('电脑')).click()`);
  s = await until(page, st => st.layers > 0, 6000);
  check('дверь и следом компьютер: открылся компьютер, а не дом', s && !s.cls.includes('is-home') && s.hash === '#desktop', s && JSON.stringify([s.cls, s.hash]));
  await sleep(400);
  await page.keyboard.press('Escape');
  s = await until(page, st => st.layers === 0, 4000);
  await sleep(500);
  check('закрыл компьютер — комната живая, подписи на месте', s && await alive() && await chipsOn() && (await state(page)).hash === '');
  await page.click('.mode-btn');
  s = await until(page, st => st.cls.includes('is-home') && !st.cls.includes('is-veiled'), 6000);
  check('после этого дверь по-прежнему ведёт в дом', s && await alive());
  await tame();

  // выхожу, а человечек под закрывающимся занавесом как раз допрыгнул до стула: рабочий стол не открывается — ни сейчас, ни когда вернусь
  await underVeil('.home-exit', `const scene = window.__home; scene.me.put([16, 3]); scene.sit(scene.place.spot('desk'))`);
  await sleep(900);
  s = await state(page);
  check('выхожу, а человечек дошёл до стола: рабочий стол не открылся', s.layers === 0 && !s.cls.includes('is-home') && s.hash === '' && !s.covered, JSON.stringify([s.layers, s.cls, s.hash, s.covered]));
  check('и комната после этого живая', await alive() && await chipsOn());
  await page.click('.mode-btn');
  s = await until(page, st => st.cls.includes('is-home') && !st.cls.includes('is-veiled'), 6000);
  await sleep(700);
  await tame();
  s = await state(page);
  check('вернулся: сижу за столом, а компьютер сам не открылся', s && s.me.act === 'desk' && s.layers === 0 && !s.covered, s && JSON.stringify([s.me.cell, s.me.act, s.layers]));
  await tapCell(page, 12, 6);
  s = await until(page, st => st.me.cell.join() === '12,6' && !st.me.moving, 8000);
  check('и дом слушается нажатий', s, JSON.stringify((await state(page)).me.cell));
  await until(page, st => st.mate.act === 'stand' && !st.mate.busy && !st.mate.moving, 12000);

  // ---- поцелуи: то, что раньше терялось ----
  // второй целует, а я в это время пошёл дальше: его поцелуй всё равно случится (раньше любое моё нажатие его отменяло)
  await page.evaluate(() => { const scene = window.__home; scene.mate.halt(); scene.npc.hold = scene.time.now + 9000; scene.signal({ k: 'kiss', n: 1, at: Date.now() }); });
  await tapCell(page, 13, 5);
  s = await until(page, st => st.fx > 0, 6000, 40);
  check('поцелуй от второго не пропадает, если я в это время пошёл', s);
  await sleep(2600);

  // целуемся, а второй тут же пошёл дальше (пришло его новое положение): я выпрямляюсь и открываю глаза, а не застываю
  await page.click('.home-btn[data-do="kiss"]');
  s = await until(page, st => st.me.lean > 2 && st.mate.lean > 2, 20000, 40);
  await page.evaluate(() => { const scene = window.__home; scene.perform(scene.mate, { x: 13, y: 7, act: 'stand', at: 0 }); });
  await sleep(1900);
  const after = await state(page);
  check('второй ушёл посреди поцелуя — я не остался с закрытыми глазами', s && after.me.eyes === false && after.me.lean === 0 && !after.me.busy, JSON.stringify(after.me));

  // лёг — второй пришёл, обнимаемся: это ему в счёт. Вышел и зашёл снова, а мы и так лежим — за это лишнего не записывается
  const counted = async () => (await live())?.kisses?.b ?? 0;
  const start = await counted();
  await page.click('.home-btn[data-do="bed"]');
  s = await until(page, st => st.together, 25000);
  await sleep(300);
  const hugged = await counted();
  check('лёг сам, второй пришёл — объятие записано тому, кого нет дома', s && hugged === start + 1, JSON.stringify([start, hugged]));
  await page.click('.home-exit');
  await sleep(900);
  await page.click('.mode-btn');
  await until(page, st => st.cls.includes('is-home') && !st.cls.includes('is-veiled'), 6000);
  s = await until(page, st => st.together, 25000);
  await sleep(600);
  check('зашёл в дом, где мы уже лежим, — лишний поцелуй не записан', s && (await counted()) === hugged, JSON.stringify([hugged, await counted()]));

  // ---- переезд в городскую квартиру ----
  await page.click('.home-go');
  s = await until(page, st => st.place === 'city' && !st.fading, 6000);
  check('кнопка переезда: мы в городской квартире', s);
  await tame();
  let home = await live();
  let spawn = await page.evaluate(() => window.__home.place.d.spawn);
  s = await state(page);
  check('в новом месте стою у входа, и это записано', s.me.cell.join() === spawn.a.join() && home.place === 'city' && home.a.p === 'city' && home.a.act === 'stand', JSON.stringify([s.me.cell, spawn.a, home.place, home.a]));
  check('второй переехал со мной', s.mate.act === 'stand' || s.mate.act === 'bed', JSON.stringify(s.mate));
  check('кнопка теперь зовёт обратно в домик', (await page.$eval('.home-go', el => el.getAttribute('aria-label'))) === '回乡下小屋');
  await sleep(500);
  await shot(page, 'city-1-start');

  /** Устроиться в месте на двоих и дождаться второго. */
  const stay = async (key, name, more = () => true, opts = {}) => {
    await tapSpot(page, key, opts);
    let st = await until(page, v => v.me.act === key && !v.me.busy, 25000);
    check(`${name}: устроился`, st, JSON.stringify((await state(page)).me));
    st = await until(page, v => v.together && v.mate.act === key && !v.mate.busy, 30000);
    await sleep(700);
    st = st && await state(page);
    check(`${name}: второй пришёл — вдвоём`, st && st.bond === key && more(st), st && JSON.stringify([st.me, st.mate]));
    return st;
  };

  s = await stay('sofa', 'диван', st => st.me.turn === -90 && st.mate.turn === -90 && Math.abs(st.me.x - st.mate.x) <= 12 && st.me.eyes && st.mate.eyes);
  await shot(page, 'city-2-sofa');
  s = await stay('shower', 'душ');
  const water = await page.evaluate(() => window.__home.movers.filter(m => m.when === 'shower').map(m => m.img.visible));
  check('в душе пошла вода', water.length > 0 && water.every(Boolean), JSON.stringify(water));
  await shot(page, 'city-3-shower');
  s = await stay('table', 'кухонный стол', st => st.me.y === st.mate.y && st.me.dir === 0 && st.mate.dir === 0, { fy: 0.8 });
  const dry = await page.evaluate(() => window.__home.movers.filter(m => m.when === 'shower').map(m => m.img.visible));
  check('вышли из душа — вода выключилась', dry.every(v => !v), JSON.stringify(dry));
  await shot(page, 'city-4-table');
  s = await stay('hug', 'обняться на кухне', st => st.me.dir !== st.mate.dir && st.me.dir >= 2 && st.mate.dir >= 2 && st.me.eyes && st.mate.eyes && Math.abs(st.me.x - st.mate.x) < 10);
  await shot(page, 'city-5-hug');
  s = await stay('bed', 'кровать в спальне', st => st.me.dir === 2 && st.mate.dir === 3);
  await shot(page, 'city-6-bed');

  // офис: второй работает — можно сесть рядом, а можно залезть к нему под стол
  await tapCell(page, ...spawn.a);
  await until(page, st => st.me.act === 'stand' && !st.me.moving && !st.me.busy, 15000);
  await page.evaluate(() => { const scene = window.__home; scene.npc.own = 'desk'; scene.npc.ownUntil = scene.time.now + 600000; });
  s = await until(page, st => st.mate.act === 'desk' && !st.mate.busy, 30000);
  check('второй сам сел работать', s, JSON.stringify((await state(page)).mate));
  s = await until(page, st => st.lure, 2000);
  check('под его столом — сердечко-подсказка: сюда можно', s);
  await tapSpot(page, 'under', { who: 'a' });
  s = await until(page, st => st.me.act === 'under' && !st.me.busy, 20000);
  check('нажал на его половину стола — залез под стол', s && s.me.sink === 4, JSON.stringify((await state(page)).me));
  s = await until(page, st => st.together && st.bond === 'under' && st.fx > 0, 4000, 40);
  check('от того, кто за столом, летят сердечки, глаза у него закрыты', s && s.mate.eyes && !s.lure, s && JSON.stringify([s.bond, s.fx, s.mate.eyes, s.lure]));
  await sleep(500);
  await shot(page, 'city-7-under');
  await sleep(4000);
  s = await state(page);
  check('пока я под столом, он не уходит', s.mate.act === 'desk' && s.me.act === 'under');
  await page.evaluate(() => { const scene = window.__home; scene.npc.ownUntil = 0; scene.npc.hold = scene.time.now + 5000; scene.fromSpot(scene.mate, () => {}); });
  s = await until(page, st => st.me.act === 'stand' && !st.me.busy, 4000);
  check('он встал из-за стола — я вылезаю сам', s, JSON.stringify((await state(page)).me));
  await tapSpot(page, 'desk', { who: 'a', fy: 0.3 });
  s = await until(page, st => st.layers > 0, 15000);
  check('городской стол тоже открывает компьютер', s && s.me.act === 'desk', s && JSON.stringify([s.me.act, s.layers]));
  await page.keyboard.press('Escape');
  await until(page, st => st.layers === 0 && !st.covered, 4000);
  s = await until(page, st => st.together && st.bond === 'desk', 30000);
  check('и за ним работаем вдвоём, лицом к нам', s && s.me.dir === 0 && s.mate.dir === 0, s && JSON.stringify([s.me.dir, s.mate.dir]));
  await sleep(400);
  await shot(page, 'city-8-desk');

  // он подсел ко мне сам — а я лезу к нему под стол: пока иду, он из-за стола не встаёт
  await tapSpot(page, 'under', { who: 'a' });
  s = await until(page, st => st.me.act === 'under' && !st.me.busy, 20000);
  check('он подсел ко мне, я полез под стол — он дождался', s && s.mate.act === 'desk', JSON.stringify((await state(page)).mate));
  await sleep(2500);
  s = await state(page);
  check('и мы так и сидим: он за столом, я под ним', s.me.act === 'under' && s.mate.act === 'desk' && s.bond === 'under', JSON.stringify([s.me.act, s.mate.act, s.bond]));

  // «поцеловать» того, кто работает: сесть рядом, а компьютер поверх нас не открывать
  await page.evaluate(() => { const scene = window.__home; scene.npc.own = 'desk'; scene.npc.ownUntil = scene.time.now + 600000; });
  await tapCell(page, ...spawn.a);
  await until(page, st => st.me.act === 'stand' && !st.me.moving && !st.me.busy, 15000);
  await page.click('.home-btn[data-do="kiss"]');
  s = await until(page, st => st.me.act === 'desk' && !st.me.busy && st.together, 25000);
  await sleep(900);
  s = s && await state(page);
  check('«поцеловать» того, кто за столом, — сел рядом, компьютер не открылся', s && s.bond === 'desk' && s.layers === 0 && !s.covered, s && JSON.stringify([s.me.act, s.bond, s.layers, s.covered]));
  await page.evaluate(() => { window.__home.npc.ownUntil = 0; });

  // обратно в домик
  await page.click('.home-go');
  s = await until(page, st => st.place === 'village' && !st.fading, 6000);
  home = await live();
  check('вернулись в домик, и это записано', s && s.me.cell.join() === '24,2' && home.place === 'village' && home.a.p === 'village', s && JSON.stringify([s.me.cell, home.place, home.a]));
  await sleep(400);
  await shot(page, 'solo-10-back');
  check('без ошибок в консоли', log.length === 0, log.join(' ; '));
} finally {
  await browser.close();
}
process.exit(check.summary() ? 1 : 0);
