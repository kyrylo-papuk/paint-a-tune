// Проверка квартиры в одиночку: второго нет в сети, его человечек живёт сам.
// Запуск: node tools/checks/home-solo.mjs [папка для снимков]   (сайт должен быть запущен: npm run dev)
import { BASE, shot, launch, watch, state, tapCell, tapWorld, until, sleep, checker, feet } from './home-lib.mjs';
const check = checker(), log = [];
const browser = await launch();
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 900 });
  watch(page, 'A', log);
  // чистое хранилище и «день» у второго: иначе его человечек спит и тест про поцелуй стоя не пройдёт
  await page.goto(BASE + '?offline&as=a', { waitUntil: 'networkidle2' });
  await page.evaluate(() => localStorage.clear());
  await page.evaluateOnNewDocument(() => { const real = Date.now.bind(Date); const shift = Date.UTC(2026, 5, 15, 9, 0, 0) - real(); Date.now = () => real() + shift; });   // 09:00 UTC = 12:00 Киев, 17:00 Шанхай
  await page.goto('about:blank');   // иначе смена одного лишь #… страницу не перезагрузит
  await page.goto(BASE + '?offline&as=a#home', { waitUntil: 'networkidle2' });
  let s = await until(page, st => st.cls.includes('is-home') && !st.cls.includes('is-veiled'), 15000);
  check('квартира открылась по ссылке #home', s, s && s.cls);
  await sleep(600);
  s = await state(page);
  check('я стою у кровати, второго нет в сети', s.me.cell.join() === '22,2' && s.online === false, JSON.stringify([s.me.cell, s.online, s.who]));
  check('табличка «кто дома» заполнена', /Liu Wanqing/.test(s.who ?? ''), s.who);
  await shot(page, 'solo-1-start');

  // ходьба по нажатию
  await tapCell(page, 20, 6);
  s = await until(page, st => st.me.cell.join() === '20,6' && !st.me.moving, 6000);
  check('дошёл до ковра по нажатию', s, JSON.stringify((await state(page)).me.cell));
  // нажатие на мебель ведёт к ближайшей свободной клетке
  await tapCell(page, 18, 0);
  s = await until(page, st => !st.me.moving && st.me.cell[1] === 1 && st.me.cell[0] >= 17 && st.me.cell[0] <= 19, 6000);
  check('нажал на шкаф — подошёл к шкафу', s, JSON.stringify((await state(page)).me.cell));

  // поцелуй: подойти ко второму и поцеловать
  await page.click('.home-btn[data-do="kiss"]');
  s = await until(page, st => st.me.lean > 2 && st.mate.lean > 2, 20000, 40);
  check('поцелуй: оба потянулись друг к другу', s, JSON.stringify(s && [s.me, s.mate]));
  if (s) check('стоят рядом в одном ряду, лицом друг к другу', Math.abs(s.me.y - s.mate.y) < 4 && Math.abs(Math.abs(s.me.x - s.mate.x) - 16) < 5 && s.me.eyes && s.mate.eyes && s.me.dir !== s.mate.dir);
  await sleep(250);
  await shot(page, 'solo-2-kiss');
  s = await state(page);
  check('над ними сердечки', s.fx > 0, 'fx=' + s.fx);
  const kisses = await page.evaluate(() => JSON.parse(localStorage.getItem('courtyard-live-home') ?? 'null')?.kisses);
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
  check('кнопка стала «встать»', label === '起床', label);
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

  // кот
  await tapWorld(page, 16 + 12 * 16 + 8, 72 + 16 + 8);
  s = await until(page, st => st.me.cell.join() === '11,1' && !st.me.moving, 12000);
  check('подошёл к коту', s, JSON.stringify((await state(page)).me.cell));
  await sleep(300);
  await shot(page, 'solo-5-cat');

  // компьютер на столе открывает рабочий стол
  await tapWorld(page, 16 + 14 * 16 + 8, 72 + 12);
  s = await until(page, st => st.layers > 0, 9000);
  check('за компьютером открылся рабочий стол', s, s && JSON.stringify([s.me.cell, s.me.act, s.layers, s.hash]));
  await sleep(500);
  await shot(page, 'solo-6-desktop');
  await page.keyboard.press('Escape');
  s = await until(page, st => st.layers === 0 && !st.covered, 4000);
  check('закрыл рабочий стол — снова в квартире', s && s.cls.includes('is-home') && s.hash === '#home', s && s.hash);
  await sleep(300);
  s = await state(page);
  check('встал из-за компьютера', s.me.act === 'stand');
  check('Esc не выкидывает из квартиры', await (async () => { await page.keyboard.press('Escape'); await sleep(500); return (await state(page)).cls.includes('is-home'); })());

  // выход в картинку и обратно
  const where = (await state(page)).me.cell;
  await page.click('.home-exit');
  await sleep(900);
  let cls = await page.evaluate(() => [document.getElementById('game').className, location.hash, document.querySelector('.home-ui').hidden, document.querySelector('.room-chips').classList.contains('is-off')]);
  check('вышел в картинку: квартира скрыта, подписи комнаты на месте', !cls[0].includes('is-home') && cls[1] === '' && cls[2] === true && cls[3] === false, JSON.stringify(cls));
  await shot(page, 'solo-7-room');
  const live = await page.evaluate(() => JSON.parse(localStorage.getItem('courtyard-live-home') ?? 'null'));
  check('при выходе отметился, что меня нет дома', live?.on?.a === false, JSON.stringify(live?.on));
  await page.click('.mode-btn');
  s = await until(page, st => st.cls.includes('is-home') && !st.cls.includes('is-veiled'), 6000);
  await sleep(500);
  s = await state(page);
  check('вернулся в квартиру кнопкой-дверью и стою там же', s && s.me.cell.join() === where.join(), JSON.stringify([where, s && s.me.cell]));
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

  // дверь, а следом — компьютер в комнате (с клавиатуры до него можно дойти и под занавесом): открывается компьютер, в квартиру не уходим
  await underVeil('.mode-btn', `[...document.querySelectorAll('.room-chips .chip')].find(chip => chip.textContent.includes('电脑')).click()`);
  s = await until(page, st => st.layers > 0, 6000);
  check('дверь и следом компьютер: открылся компьютер, а не квартира', s && !s.cls.includes('is-home') && s.hash === '#desktop', s && JSON.stringify([s.cls, s.hash]));
  await sleep(400);
  await page.keyboard.press('Escape');
  s = await until(page, st => st.layers === 0, 4000);
  await sleep(500);
  check('закрыл компьютер — комната живая, подписи на месте', s && await alive() && await chipsOn() && (await state(page)).hash === '');
  await page.click('.mode-btn');
  s = await until(page, st => st.cls.includes('is-home') && !st.cls.includes('is-veiled'), 6000);
  check('после этого дверь по-прежнему ведёт в квартиру', s && await alive());

  // выхожу, а человечек под закрывающимся занавесом как раз дошёл до стола: рабочий стол не открывается
  await underVeil('.home-exit', `const scene = window.__home; scene.me.place([14, 3]); scene.toDesk()`);
  await sleep(900);
  s = await state(page);
  check('выхожу, а человечек дошёл до стола: рабочий стол не открылся', s.layers === 0 && !s.cls.includes('is-home') && s.hash === '' && !s.covered, JSON.stringify([s.layers, s.cls, s.hash, s.covered]));
  check('и комната после этого живая', await alive() && await chipsOn());
  await page.click('.mode-btn');
  s = await until(page, st => st.cls.includes('is-home') && !st.cls.includes('is-veiled'), 6000);
  await sleep(500);
  s = await state(page);
  check('вернулся: стою у стола, а не сижу за компьютером', s && s.me.cell.join() === '14,3' && s.me.act === 'stand', s && JSON.stringify([s.me.cell, s.me.act]));
  await tapCell(page, 12, 6);
  s = await until(page, st => st.me.cell.join() === '12,6' && !st.me.moving, 6000);
  check('и квартира слушается нажатий', s, JSON.stringify((await state(page)).me.cell));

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
  const counted = () => page.evaluate(() => JSON.parse(localStorage.getItem('courtyard-live-home') ?? 'null')?.kisses?.b ?? 0);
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
  check('зашёл в квартиру, где мы уже лежим, — лишний поцелуй не записан', s && (await counted()) === hugged, JSON.stringify([hugged, await counted()]));
  check('без ошибок в консоли', log.length === 0, log.join(' ; '));
} finally {
  await browser.close();
}
process.exit(check.summary() ? 1 : 0);
