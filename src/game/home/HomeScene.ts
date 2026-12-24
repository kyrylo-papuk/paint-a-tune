// Дом: вид сверху, мы двое — маленькие человечки. Своего ведёшь пальцем (или стрелками), второго — тот, кто за другим телефоном.
// Мест два — загородный домик и городская квартира. Где мы сейчас, решаем вместе: один позвал — переехали оба.
// Если второго сейчас нет, его человечек живёт сам: бродит, ночью (по часам своего города) спит, приходит посидеть рядом.
// Нажал на второго — подошёл и поцеловал. Кровать, диван, стол, коврик у огня, душ — «места на двоих»: устроились оба — обнимаются.
// Какие это места и как в них сидят, записано в данных места (data.ts): сцена про «кровать» или «диван» ничего не знает.
// На стене гостиной висят двое часов — её и его, каждые идут по своему поясу. Навёл мышь — видно расписание на сегодня, нажал — оно открывается.
import * as Phaser from 'phaser';
import { clocks } from '@/config';
import { labelOf, timeIn, zoneOf } from '@/core/clock';
import { t } from '@/core/i18n';
import { session, type Who } from '@/core/session';
import { store } from '@/core/store';
import { makeTextures } from '../textures';
import { Actor, type Act } from './Actor';
import { DOWN, LEFT, RIGHT, UP, inRect, places, type Dir, type Place, type PlaceId, type Spot } from './data';
import type { HomeLink, Pose, Signal } from './link';
import { findPath, isFree, makeGrid, nearestFree, reachFrom, type Cell, type Grid } from './path';
import { EMOTES, type HomeUi, type Presence } from './ui';

const FX = 9000;         // сердечки и облачка — поверх всего
const TAP_MOVE = 10;     // на сколько CSS-пикселей можно сдвинуть палец, чтобы это ещё было нажатием
const HOLD_MS = 240;     // держишь дольше — человечек идёт за пальцем
const STEER_MS = 110;
const REPORT_MS = 350;   // не чаще этого рассказываем второму телефону, куда идём, пока ведём пальцем
const NAP_MS = 5000;     // столько лежит один — и засыпает
const FADE_MS = 240;     // переезд: столько темнеет занавес и столько же светлеет
/** Часы на стене гостиной: центр циферблата в каждом месте. Слева её, справа его (в городе — по сторонам от телевизора). Стену под них оставляют пустой tools/home_build.py и tools/city_build.py. */
const WALL_CLOCKS: Record<PlaceId, Record<Who, [number, number]>> = { city: { b: [271, 37], a: [369, 37] }, village: { b: [167, 36], a: [189, 36] } };
const CLOCK_SIZE = 19;
const CAT_SPEED = 46;    // кот идёт на колени чуть медленнее человечка
const INK = '#201729';   // самый тёмный цвет рисунка
const KEYS: Record<string, string> = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };

const same = (a: Cell, b: Cell): boolean => a[0] === b[0] && a[1] === b[1];
const towards = (dx: number, dy: number): Dir => (Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? LEFT : RIGHT) : dy < 0 ? UP : DOWN);

/** Который час у человека в его городе: по этим часам его человечек ложится спать. */
function clockOf(who: Who): { text: string; night: boolean } {
  try {
    const zone = clocks.find(c => c.who === who)?.zone;
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(store.now()));
    const hour = Number(parts.find(p => p.type === 'hour')?.value) % 24, minute = parts.find(p => p.type === 'minute')?.value ?? '00';
    return { text: `${String(hour).padStart(2, '0')}:${minute}`, night: hour >= 23 || hour < 7 };
  } catch {
    return { text: '', night: false };
  }
}

export interface HomeOptions {
  /** открыть что-то из сайта: компьютер на столе открывает рабочий стол */
  open(what: string): void;
  /** человек просил поменьше движения */
  calm: boolean;
  ui: HomeUi;
  link: HomeLink;
}

export class HomeScene extends Phaser.Scene {
  private me!: Actor;
  private mate!: Actor;
  /** где мы сейчас; вместе с местом меняются сетка клеток и всё нарисованное */
  private place: Place = places.village;
  private grid!: Grid;
  private reach!: Uint8Array;
  /** где кончаются стены: дальше на картинке только темнота */
  private edge = { left: 0, top: 0, right: 0, bottom: 0 };

  // камера: сколько пикселей экрана в точке рисунка и куда она смотрит
  private zoom = 3;
  private camX = 0;
  private camY = 0;
  private viewX = 0;
  private viewY = 0;
  private camSet = false;

  private covered = false;
  /** устроился сам, в этот заход: только такие объятия идут в счёт тому, кого нет дома, — а не всякий раз, как я открываю дом, где мы уже лежим */
  private joined = false;
  private finger: { id: number; x: number; y: number; at: number; moved: number; steer: boolean; last: number } | null = null;
  private readonly keys = new Set<string>();
  /** куда я иду и чем занят — ровно это и видит второй телефон; меняется только моими командами */
  private intent: { cell: Cell; act: Act } = { cell: [0, 0], act: 'stand' };
  private reportAt = 0;
  private reportDue = false;
  /** сколько раз место рисовали заново: отложенное до переезда после него уже не показываем */
  private built = 0;
  /** переезд: занавес темнеет (out), место меняется, занавес светлеет */
  private fade: { to: PlaceId; out: boolean; t: number } | null = null;

  // второй человечек
  private mateOnline = false;
  private mateKnown = false;
  private mateNight = false;
  private clockAt = 0;
  /** когда перерисовать стрелки часов на стене */
  private wallTick = 0;
  /** жизнь человечка без хозяина: когда следующая прогулка, когда сесть и встать, какое дело он выбрал себе сам */
  private readonly npc = { next: 0, hold: 0, sitAt: 0, upAt: 0, to: '', own: '', ownUntil: 0 };
  /** кто-то идёт целовать: ждём, пока оба окажутся рядом */
  private waitKiss: { from: Actor; until: number } | null = null;
  /** устроились вдвоём — и где именно (имя места; под столом — имя «под столом») */
  private together = false;
  private bond = '';
  private nextHeart = 0;
  private leaveAt = 0;
  private readonly zzzAt = new Map<Actor, number>();

  private cat: Phaser.GameObjects.Image | null = null;
  private readonly catPos = { x: 0, y: 0 };
  private catUntil = 0;
  private catInLap = false;
  private marker!: Phaser.GameObjects.Image;
  private lure!: Phaser.GameObjects.Image;
  private curtain!: Phaser.GameObjects.Rectangle;
  /** то, что движется само: огонь, экран, вода в душе */
  private readonly movers: { img: Phaser.GameObjects.Image; key: string; count: number; ms: number; when?: string }[] = [];
  private readonly glows: { img: Phaser.GameObjects.Image; base: number; flicker: number; seed: number }[] = [];
  private readonly bubbles = new Map<object, { img: Phaser.GameObjects.Image; name: string; until: number; at: () => [number, number] }>();

  constructor(private readonly opts: HomeOptions) {
    super('home');
  }

  create(): void {
    makeTextures(this);
    this.ownTextures();

    const { link, ui } = this.opts;
    link.onMine = pose => {   // где я был в прошлый раз
      this.settle(this.me, pose);
      this.tell(this.spotOf(this.me)?.seats[this.me.who].from ?? this.me.cell, this.me.act);
    };
    link.onPose = (pose, first) => this.follow(pose, first);
    link.onPresence = online => this.presence(online);
    link.onSignal = signal => this.signal(signal);
    link.onKisses = count => this.kissed(count);
    link.onPlace = (place, now) => this.called(place, now);
    ui.onKiss = () => this.kissMate();
    ui.onBed = () => this.bedToggle();
    ui.onEmote = name => this.say(name);
    ui.onTravel = () => this.travel();

    this.input.on('pointerdown', this.down, this);
    this.input.on(Phaser.Input.Events.GAME_OUT, () => this.opts.ui.peek(null));   // мышь ушла с игры — подсмотренное расписание прячется
    this.input.on('pointermove', this.move, this);
    this.input.on('pointerup', this.up, this);
    // отпустили мимо игры — но слушаем только тот палец, что вёл человечка: вторым в это время могли нажать кнопку облачка
    this.input.on('pointerupoutside', (p: Phaser.Input.Pointer) => { if (this.finger?.id === p.id) this.finger = null; });
    this.scale.on('resize', this.layout, this);
    this.events.on(Phaser.Scenes.Events.WAKE, this.arrive, this);
    this.events.on(Phaser.Scenes.Events.SLEEP, this.depart, this);
    this.build(places[link.place]);
    this.arrive();
  }

  /** Маленькие картинки, которых нет в наборах: тень под ногами и отметка «иду сюда». */
  private ownTextures(): void {
    const make = (key: string, rows: string[], color: string): void => {
      if (this.textures.exists(key)) return;
      const tex = this.textures.createCanvas(key, rows[0].length, rows.length);
      if (!tex) return;
      tex.context.fillStyle = color;
      rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '#') tex.context.fillRect(x, y, 1, 1); });
      tex.refresh();
      tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    };
    make('home-shadow', ['..########..', '############', '############', '..########..'], INK);
    make('home-snow', ['#'], '#ffffff');
    make('home-flake', ['.#.', '#.#', '.#.'], '#ffffff');
    make('home-ring', ['...######...', '.##......##.', '#..........#', '#..........#', '.##......##.', '...######...'], '#ffe9c4');
    for (const who of ['a', 'b'] as const) {   // циферблаты на стене: стрелки рисуются заново, пока часы идут
      const key = 'wall-clock-' + who;
      if (!this.textures.exists(key)) this.textures.createCanvas(key, CLOCK_SIZE, CLOCK_SIZE)?.setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
  }

  // ---------- место ----------

  /** Нарисовать место заново: при входе и при переезде. Всё прежнее со сцены убирается, оба встают у входа. */
  private build(place: Place): void {
    this.tweens.killAll();
    this.time.removeAllEvents();
    this.built++;   // таймеры, заведённые в этом же кадре, removeAllEvents не снимает — их отсеет later()
    for (const obj of [...this.children.list]) obj.destroy();
    this.bubbles.clear();
    this.zzzAt.clear();
    this.glows.length = this.movers.length = 0;

    const d = place.d, art = 'place-' + place.id, over = art + '-over';
    this.place = place;
    this.grid = makeGrid(d.grid);
    this.reach = reachFrom(this.grid, d.spawn.a);
    this.edge = { left: 8, top: 16, right: d.width - 8, bottom: d.height - 8 };
    this.cameras.main.setBackgroundColor(d.void);
    this.add.image(0, 0, art).setOrigin(0).setDepth(-100);
    for (const a of d.anims) {
      const img = this.add.image(a.x, a.y, over, a.key + '-0').setOrigin(0).setDepth(a.depth).setVisible(!a.when);
      this.movers.push({ img, key: a.key, count: a.frames.length, ms: a.ms, when: a.when });
    }
    for (const o of d.over) this.add.image(o.x, o.y, over, o.key).setOrigin(0).setDepth(o.base);
    // свет уже нарисован на самой картинке; эти ореолы поверх — чтобы огонь, свечи и экраны «дышали»
    for (const g of d.glows) {
      const base = g.kind === 'fire' ? 0.2 : g.kind === 'screen' ? 0.09 : 0.12;
      const img = this.add.image(g.x, g.y, 'fx-glow').setDisplaySize(g.r * 1.9, g.r * 1.65).setTint(Phaser.Display.Color.HexStringToColor(g.tint).color)
        .setBlendMode(Phaser.BlendModes.ADD).setAlpha(base).setDepth(FX - 100);
      this.glows.push({ img, base, flicker: this.opts.calm ? 0 : g.flicker, seed: Math.random() * 100 });
    }
    if (!this.opts.calm) this.snow(d.width, d.height);
    this.cat = d.cat ? this.add.image(d.cat.x, d.cat.y, 'home-bits', 'cat-sit').setOrigin(0.5, 1) : null;
    if (d.cat) [this.catPos.x, this.catPos.y] = [d.cat.x, d.cat.y];
    this.catInLap = false;
    this.catUntil = 0;
    const dim = place.id === 'city' ? 0xd2cce2 : 0xffffff;   // в городе в гостиной полумрак — белый циферблат не должен светиться
    for (const who of ['b', 'a'] as const) {
      const [x, y] = WALL_CLOCKS[place.id][who];
      this.add.image(x + 1, y + 1, 'wall-clock-' + who).setDepth(-81).setTint(0x000000).setAlpha(0.28);   // тень на стене
      this.add.image(x, y, 'wall-clock-' + who).setDepth(-80).setTint(dim);
      // подпись — обычным шрифтом в большом разрешении: пиксельными буквами «晚晴» не написать
      const label = this.add.text(x, y + 11, labelOf(who), { fontFamily: 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif', fontSize: '4px', fontStyle: 'bold', color: '#ffe9c4', resolution: 12 })
        .setOrigin(0.5, 0).setDepth(-79);
      label.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
      this.add.rectangle(x, y + 11, Math.ceil(label.width) + 2, Math.ceil(label.height), 0x201729, 0.8).setOrigin(0.5, 0).setDepth(-80);
    }
    this.wallTick = 0;
    this.marker = this.add.image(0, 0, 'home-ring').setDepth(-50).setAlpha(0);
    this.lure = this.add.image(0, 0, 'home-bits', 'love-small').setDepth(FX - 1).setVisible(false);
    this.curtain = this.add.rectangle(d.width / 2, d.height / 2, d.width * 8, d.height * 16, Phaser.Display.Color.HexStringToColor(d.void).color).setDepth(FX + 500).setAlpha(0);
    this.me = new Actor(this, session.me, place);
    this.mate = new Actor(this, session.other, place);
    this.settle(this.me, null);
    this.settle(this.mate, null);

    this.finger = null;
    this.waitKiss = null;
    this.together = false;
    this.bond = '';
    this.leaveAt = 0;
    this.restNpc();
    this.intent = { cell: d.spawn[session.me], act: 'stand' };
    this.reportDue = false;
    this.layout();
    this.opts.ui.setPlace(place.id);
  }

  /** Кнопка переезда: зову в другое место — едем оба. */
  private travel(): void {
    if (!this.free()) return;
    const to: PlaceId = this.place.id === 'village' ? 'city' : 'village';
    this.opts.ui.dropHint();
    this.opts.link.move(to);
    this.startFade(to);
  }

  /** Второй позвал в другое место — или так было записано к нашему приходу (now = false). */
  private called(id: PlaceId, now: boolean): void {
    if (now) this.opts.ui.toast(t(id === 'city' ? 'homeMovedCity' : 'homeMovedVillage', { name: session.names[session.other] }));
    if (now && !this.covered) {
      if (id !== (this.fade?.to ?? this.place.id)) this.startFade(id);
      return;
    }
    // при входе и под открытым слоем — без занавеса: игра в это время не рисует, он бы так и висел
    this.endFade();
    if (id !== this.place.id) this.switchTo(id, now);
  }

  private startFade(to: PlaceId): void {
    this.fade = { to, out: true, t: 0 };
    this.finger = null;
    this.keys.clear();
    this.reportDue = false;   // недосказанное про старое место уже ни к чему: связь считает, что мы в новом
    this.me.stop();   // шёл к столу — уже не дойду: не открывать же компьютер посреди переезда
    this.opts.ui.setTravelling(true);
  }

  private endFade(): void {
    this.fade = null;
    this.curtain.setAlpha(0);
    this.opts.ui.setTravelling(false);
  }

  private fading(delta: number): void {
    const fade = this.fade;
    if (!fade) return;
    fade.t += delta;
    const k = Math.min(1, fade.t / FADE_MS);
    if (!fade.out) {
      this.curtain.setAlpha(1 - k);
      if (k >= 1) this.endFade();
      return;
    }
    this.curtain.setAlpha(k);
    if (k < 1) return;
    this.switchTo(fade.to, true);
    this.fade = { to: fade.to, out: false, t: 0 };
    this.curtain.setAlpha(1);   // занавес в новом месте — новый, и он уже опущен
  }

  /** Мы в другом месте: рисуем его. live — переехали сейчас: тогда встаю у входа и говорю об этом второму. */
  private switchTo(id: PlaceId, live: boolean): void {
    this.build(places[id]);
    if (!live) return;   // при входе всех расставит то, что придёт следом: где я был, кто дома, где второй
    this.tell(this.place.d.spawn[session.me], 'stand');
    if (!this.mateKnown) return;
    if (this.mateOnline) this.settle(this.mate, this.opts.link.matePose);   // где он встал в новом месте, могло прийти, пока темнел занавес
    else this.alone();
  }

  // ---------- вход и выход ----------

  private arrive(): void {
    this.joined = false;
    this.finger = null;
    this.keys.clear();
    this.waitKiss = null;
    this.mateKnown = false;
    this.clockAt = 0;
    this.layout();
    this.game.canvas.style.cursor = 'default';
    addEventListener('keydown', this.keyDown);
    addEventListener('keyup', this.keyUp);
    addEventListener('blur', this.letGo);
    this.opts.ui.show();
    this.opts.link.enter();
  }

  private depart(): void {
    removeEventListener('keydown', this.keyDown);
    removeEventListener('keyup', this.keyUp);
    removeEventListener('blur', this.letGo);
    this.game.canvas.style.cursor = '';
    if (this.fade) {   // уходим посреди переезда: доделываем его сразу — без кадров занавес сам не доедет
      const { to, out } = this.fade;
      this.fade = null;
      if (out) this.switchTo(to, true);
      this.endFade();
    }
    // про последний шаг — досказать; а недоделанное (шёл к столу, прыгал на стул, целовался) — бросить:
    // иначе оно доделается само, когда вернусь, — и человечек, допрыгнув до стула, откроет компьютер
    if (this.reportDue) this.tell(this.intent.cell, this.intent.act);
    for (const actor of [this.me, this.mate]) {
      this.tweens.killTweensOf(actor);
      actor.stop();
      actor.lean = actor.lift = actor.busyUntil = 0;
      if (actor.act === 'stand') actor.eyes = false;
    }
    this.opts.ui.hide();
    this.opts.link.leave();
  }

  /** Поверх дома открыт слой (рабочий стол компьютера): игра замирает и не тратит батарею. За столом при этом остаюсь сидеть. */
  setCovered(covered: boolean): void {
    if (covered === this.covered) return;
    this.covered = covered;
    if (covered) {
      this.opts.ui.peek(null);
      this.input.enabled = false;
      this.finger = null;
      this.keys.clear();
      this.game.loop.sleep();
      return;
    }
    // слой могли закрыть, когда из дома уже вышли: игру всё равно будим и нажатия возвращаем — иначе в следующий раз дом встретит замершим
    this.game.loop.wake();
    this.input.enabled = true;
  }

  // ---------- камера ----------

  private layout(): void {
    const cam = this.cameras.main, perCss = 1 / this.scale.zoom, { width, height } = this.place.d;
    // точка рисунка — всегда целое число пикселей экрана; если место целиком не помещается, камера идёт за человечком
    this.zoom = Math.max(Math.floor(Math.min(cam.width / width, cam.height / height)), Math.ceil(2.4 * perCss), 2);
    cam.setZoom(this.zoom);
    this.camSet = false;
  }

  private aim(delta: number): void {
    const cam = this.cameras.main, z = this.zoom, perCss = 1 / this.scale.zoom, edge = this.edge;
    const viewW = cam.width / z, viewH = cam.height / z;
    const top = 92 * perCss / z, bottom = 64 * perCss / z;   // сверху и снизу — кнопки, под них дом не прячем
    const pick = (want: number, lo: number, hi: number): number => (lo <= hi ? Phaser.Math.Clamp(want, lo, hi) : (lo + hi) / 2);
    // считаем от стен, а не от краёв картинки: за стенами просто темнота, её не жалко отдать под кнопки
    const tx = pick(this.me.x, edge.left + viewW / 2, edge.right - viewW / 2);
    const ty = pick(this.me.y - 8, edge.top + viewH / 2 - top, edge.bottom + bottom - viewH / 2);
    if (this.camSet) {
      const k = 1 - Math.exp(-delta / 150);
      this.camX += (tx - this.camX) * k;
      this.camY += (ty - this.camY) * k;
    } else {
      this.camX = tx;
      this.camY = ty;
      this.camSet = true;
    }
    this.viewX = (Math.round(this.camX * z - cam.width / 2) + cam.width / 2) / z;
    this.viewY = (Math.round(this.camY * z - cam.height / 2) + cam.height / 2) / z;
    cam.centerOn(this.viewX, this.viewY);
  }

  private toWorld(sx: number, sy: number): { x: number; y: number } {
    const cam = this.cameras.main;
    return { x: this.viewX + (sx - cam.width / 2) / this.zoom, y: this.viewY + (sy - cam.height / 2) / this.zoom };
  }

  // ---------- ходьба ----------

  private open(cell: Cell): boolean {
    return isFree(this.grid, cell[0], cell[1]) && this.reach[cell[1] * this.grid.w + cell[0]] === 1;
  }

  /** Отправить человечка в клетку в обход мебели. false — туда не дойти. */
  private go(actor: Actor, to: Cell, then?: () => void): boolean {
    const here = actor.cell;
    const start = this.open(here) ? here : nearestFree(this.grid, ...this.place.inCells(actor.x, actor.y), this.reach, 5);
    const path = start && findPath(this.grid, start, to);
    if (!start || !path) return false;
    actor.walk(start === here ? path : [start, ...path], then);
    return true;
  }

  /** Короткий прыжок: на своё место и с него. Занят до самого его конца, а не «по часам»: на слабом телефоне кадр может запоздать. */
  private hop(actor: Actor, x: number, y: number, done: () => void): void {
    actor.stop();
    actor.busyUntil = Infinity;
    this.tweens.add({
      targets: actor, x, y, duration: 220, ease: 'Sine.easeInOut',
      onComplete: () => {
        actor.busyUntil = 0;
        done();
      },
    });
    if (!this.opts.calm) this.tweens.add({ targets: actor, lift: 3, duration: 110, yoyo: true, ease: 'Sine.easeOut' });
  }

  // ---------- места на двоих ----------

  private spotOf(actor: Actor): Spot | undefined { return this.place.spot(actor.act); }
  /** кровать этого места: туда ведёт кнопка и туда человечек уходит спать */
  private get bed(): Spot | undefined { return this.place.d.spots.find(s => s.kind === 'lie'); }

  /** Человечек устроился: сел, лёг, встал под душ — так, как записано для него в этом месте. */
  private seat(actor: Actor, spot: Spot, since: number): void {
    const seat = spot.seats[actor.who];
    actor.act = spot.key;
    actor.dir = seat.dir;
    actor.since = since;
    actor.sink = seat.sink ?? 0;
    actor.turn = seat.turn ?? 0;
    actor.show = seat.show ?? 0;
    actor.z = seat.z ?? 0;
    actor.stands = spot.kind === 'hug' || spot.kind === 'wash';
  }

  /** Дойти до места и устроиться; если сидел где-то ещё — сначала встать оттуда. */
  private toSpot(actor: Actor, spot: Spot, then?: () => void): void {
    if (actor.act === spot.key) {
      then?.();
      return;
    }
    this.fromSpot(actor, () => {
      const seat = spot.seats[actor.who];
      const sit = (): void => this.hop(actor, seat.x, seat.y, () => {
        this.seat(actor, spot, this.time.now);
        if (!this.opts.calm) actor.turn = 0;   // на бок ложится не рывком: дальше его доворачивает posture()
        then?.();
      });
      if (!this.go(actor, seat.from, sit)) sit();
    });
  }

  private fromSpot(actor: Actor, then: () => void): void {
    const spot = this.spotOf(actor);
    if (!spot) {
      then();
      return;
    }
    actor.act = 'stand';
    actor.straighten();
    this.hop(actor, ...this.place.feet(spot.seats[actor.who].from), then);
  }

  /** Поставить человечка сразу так, как записано: после входа, без ходьбы. */
  private settle(actor: Actor, pose: Pick<Pose, 'x' | 'y' | 'act'> | null): void {
    this.tweens.killTweensOf(actor);
    actor.stop();
    actor.lean = actor.lift = actor.busyUntil = 0;
    actor.straighten();
    const spot = pose ? this.place.spot(pose.act) : undefined;
    if (spot) {
      const seat = spot.seats[actor.who];
      actor.x = seat.x;
      actor.y = seat.y;
      this.seat(actor, spot, this.time.now - 60_000);   // устроился давно: в кровати — уже спит
      return;
    }
    const cell: Cell = pose && this.open([pose.x, pose.y]) ? [pose.x, pose.y] : this.place.d.spawn[actor.who];
    actor.put(cell);
    actor.act = 'stand';
    actor.dir = DOWN;
  }

  /** Довести человечка до того, что записано, — уже с ходьбой: так видно, как второй ходит по дому. */
  private perform(actor: Actor, pose: Pose): void {
    this.tweens.killTweensOf(actor);   // что бы он ни делал (прыгал в кровать, целовался) — бросил и пошёл
    actor.lean = actor.lift = actor.busyUntil = 0;
    actor.eyes = false;
    const spot = this.place.spot(pose.act);
    if (spot) {
      this.toSpot(actor, spot);
      return;
    }
    this.fromSpot(actor, () => {
      actor.act = 'stand';
      if (!this.go(actor, [pose.x, pose.y])) this.settle(actor, pose);
    });
  }

  // ---------- что делаю я ----------

  private free(): boolean { return !this.fade && this.time.now >= this.me.busyUntil; }

  /** Сделать чуть погодя — если место к тому времени не сменилось: запоздавшие сердечки в новом доме ни к чему. */
  private later(ms: number, fn: () => void): void {
    const built = this.built;
    this.time.delayedCall(ms, () => { if (built === this.built) fn(); });
  }

  /** Моё новое намерение: куда иду и что там делаю. now = false — пока ведут пальцем или клавишами: тогда не на каждый шаг, а с передышкой. */
  private tell(cell: Cell, act: Act, now = true): void {
    this.intent = { cell, act };
    const time = this.time.now;
    if (!now && time < this.reportAt) {
      this.reportDue = true;
      return;
    }
    this.reportAt = time + REPORT_MS;
    this.reportDue = false;
    this.opts.link.sendPose(cell[0], cell[1], act);
  }

  /** Передумал целовать — пошёл по другим делам. Поцелуй, который идёт ко мне от второго, остаётся: у себя он его уже видел. */
  private dropKiss(): void {
    if (this.waitKiss?.from === this.me) this.waitKiss = null;
  }

  private walkTo(cell: Cell, then?: () => void, now = true): void {
    this.dropKiss();
    this.tell(cell, 'stand', now);
    this.fromSpot(this.me, () => {
      this.me.act = 'stand';
      this.go(this.me, cell, then);
    });
  }

  /** Устроиться в месте «на двоих»: дойти и сесть, лечь, встать под душ. Стол с компьютером, когда сел, открывает рабочий стол (open = false — не открывать). */
  private sit(spot: Spot, open = true): void {
    const me = this.me;
    if (!this.free() || me.act === spot.key) return;
    this.opts.ui.dropHint();
    this.dropKiss();
    this.joined = true;
    this.tell(spot.seats[me.who].from, spot.key);
    this.toSpot(me, spot, () => { if (open && spot.open && !this.fade) this.opts.open(spot.open); });
  }

  /** Встать оттуда, где устроился. */
  private stand(): void {
    const me = this.me, spot = this.spotOf(me);
    if (!spot || !this.free()) return;
    this.dropKiss();
    this.joined = false;
    this.tell(spot.seats[me.who].from, 'stand');
    this.fromSpot(me, () => {});
  }

  /** Кнопка «в кровать»: лечь; а если уже где-то устроился — встать. */
  private bedToggle(): void {
    this.opts.ui.dropHint();
    if (this.me.act !== 'stand') this.stand();
    else if (this.bed) this.sit(this.bed);
  }

  /** Из-под стола вылезаю сам, как только второй из-за него встал: туда пускают только к сидящему. */
  private unneeded(time: number): void {
    const mine = this.spotOf(this.me);
    if (!mine?.needs || this.mate.act === mine.needs) {
      this.leaveAt = 0;
      return;
    }
    this.leaveAt ||= time + 600;
    if (time < this.leaveAt || !this.free()) return;
    this.leaveAt = 0;
    this.stand();
  }

  /** Клетка сбоку от второго, откуда его удобно поцеловать: целуются, стоя рядом в одном ряду. */
  private beside(cell: Cell): Cell | null {
    const me = this.me, from = this.spotOf(me)?.seats[me.who].from ?? me.goal;
    let best: Cell | null = null, bestLen = Infinity;
    for (const dx of [-1, 1]) {
      const spot: Cell = [cell[0] + dx, cell[1]];
      if (!this.open(spot)) continue;
      const len = same(spot, from) ? 0 : findPath(this.grid, from, spot)?.length ?? Infinity;
      if (len < bestLen) {
        best = spot;
        bestLen = len;
      }
    }
    return best;
  }

  /** Подойти ко второму и поцеловать. Он где-то устроился — устроиться рядом; подойти некуда — послать поцелуй по воздуху. */
  private kissMate(): void {
    const { me, mate } = this;
    if (!this.free()) return;
    this.opts.ui.dropHint();
    const his = this.spotOf(mate);
    if (his) {
      if (this.together) {
        this.cuddleKiss();
        this.tellKiss();
      } else if (!his.needs) this.sit(his, false);   // пришёл обниматься, а не работать: компьютер поверх нас не открываем
      return;
    }
    if (!this.mateOnline) {   // без хозяина человечек останавливается и ждёт, пока к нему подойдут
      mate.halt();
      this.npc.hold = this.time.now + 9000;
    }
    const spot = this.beside(mate.goal);
    if (spot) this.walkTo(spot, () => { this.waitKiss = { from: me, until: this.time.now + 3000 }; });
    else {   // подойти некуда — встаю, где был, и шлю поцелуй по воздуху
      const mine = this.spotOf(me);
      if (mine) this.tell(mine.seats[me.who].from, 'stand');
      this.fromSpot(me, () => { this.waitKiss = { from: me, until: 0 }; });
    }
  }

  private tellKiss(): void {
    if (this.mateOnline) this.opts.link.say('kiss');
    else this.opts.link.kissAway();
  }

  /** Спит ли человечек: лежит с закрытыми глазами. */
  private asleep(actor: Actor): boolean {
    const kind = this.spotOf(actor)?.kind;
    return (kind === 'lie' || kind === 'couch') && actor.eyes;
  }

  /** Моё облачко над головой; его видит и второй. */
  private say(name: string): void {
    if (this.fade) return;
    this.opts.ui.dropHint();
    this.bubble(this.me, name);
    if (this.mateOnline) this.opts.link.say('emote', name);
    else if (!this.asleep(this.mate) || this.together) {   // без хозяина человечек отвечает сам — если не спит
      const answer = name === 'ask' ? 'dots' : name === 'zzz' ? 'zzz' : 'heart';
      this.later(750, () => this.bubble(this.mate, answer));
    }
  }

  // ---------- второй человечек ----------

  private restNpc(): void {
    Object.assign(this.npc, { next: this.time.now + 2600, hold: 0, sitAt: 0, upAt: 0, to: '', own: '', ownUntil: 0 });
  }

  /** Хозяина нет: человечек либо спит, либо чем-то занят в доме — но не стоит столбом там, где его оставили. */
  private alone(): void {
    const [x, y] = Phaser.Utils.Array.GetRandom(this.place.d.wander);
    this.settle(this.mate, { x, y, act: (this.mateSleepy() && this.bed?.key) || 'stand' });
    this.restNpc();
  }

  private presence(online: boolean): void {
    const first = !this.mateKnown, name = session.names[session.other];
    this.mateKnown = true;
    this.mateOnline = online;
    this.clockAt = 0;
    this.refreshClock(this.time.now);
    if (online) {
      if (first) return;   // где он — придёт следом, вместе с его положением
      this.opts.ui.toast(t('homeBack', { name }));
      // пока его не было, человечек жил сам и мог уйти куда угодно, а хозяин у себя видит его там, где оставил: ведём туда же
      const pose = this.opts.link.matePose;
      if (pose) this.perform(this.mate, pose);
      return;
    }
    if (first) this.alone();
    else {
      this.opts.ui.toast(t('homeGone', { name }));
      this.restNpc();
    }
  }

  private follow(pose: Pose, first: boolean): void {
    // его нет в сети — записано лишь то, где он был когда-то; а пока темнеет занавес переезда, это ещё не про то место, что на экране
    if (!this.mateOnline || this.fade?.out) return;
    if (first) this.settle(this.mate, pose);
    else this.perform(this.mate, pose);
  }

  private signal(signal: Signal): void {
    if (signal.k === 'kiss') this.waitKiss = { from: this.mate, until: this.time.now + 2500 };
    else if (signal.k === 'emote' && EMOTES.some(([name]) => name === signal.v)) this.bubble(this.mate, signal.v!);
  }

  private kissed(count: number): void {
    this.opts.ui.toast(t('homeKissed', { name: session.names[session.other], n: Math.min(count, 999) }));
    this.later(700, () => this.hearts(this.me.x, this.me.y - 16, Math.min(count + 2, 7)));
  }

  private mateSleepy(): boolean {
    return this.mateNight || this.place.spot(this.opts.link.matePose?.act ?? '')?.kind === 'lie';
  }

  /** Новый год: по комнатам тихо идёт снег — много мелких точек и редкие снежинки покрупнее. */
  private snow(width: number, height: number): void {
    for (const [key, every, slow, fast] of [['home-snow', 110, 7, 13], ['home-flake', 650, 9, 15]] as const) {
      const life = (height / slow) * 1000 + 2000;
      this.add.particles(0, 0, key, {
        x: { min: -20, max: width + 20 }, y: -6, speedY: { min: slow, max: fast }, speedX: { min: -4, max: 4 },
        alpha: { min: 0.4, max: 0.85 }, lifespan: life, frequency: every, advance: life,   // advance: снег уже идёт, когда вошли
        deathZone: { type: 'onLeave', source: new Phaser.Geom.Rectangle(-30, -20, width + 60, height + 30) },
      }).setDepth(FX - 2);
    }
  }

  /** Пиксельные офисные часы: толстый чёрный ступенчатый ободок, белый циферблат, риски, клетчатые стрелки (чёрный пиксель через цветной: у неё розовый, у него синий). */
  private drawClock(who: Who): void {
    const tex = this.textures.get('wall-clock-' + who) as Phaser.Textures.CanvasTexture;
    const ctx = tex.context, c = (CLOCK_SIZE - 1) / 2;
    const dot = (x: number, y: number, color: string): void => { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };
    const tone = who === 'b' ? '#d4626e' : '#4f74c4';
    ctx.clearRect(0, 0, CLOCK_SIZE, CLOCK_SIZE);
    for (let y = 0; y < CLOCK_SIZE; y++) for (let x = 0; x < CLOCK_SIZE; x++) {
      const d = Math.hypot(x - c, y - c);
      if (d <= 9.2) dot(x, y, d > 7.3 ? INK : '#fbf8f0');
    }
    for (let h = 0; h < 12; h++) {   // риски: на 12, 3, 6, 9 — чёрточки в два пикселя, остальные — точки
      const a = (h / 12) * Math.PI * 2, s = Math.sin(a), k = -Math.cos(a);
      dot(c + s * 6.2, c + k * 6.2, h % 3 ? '#7d7370' : INK);
      if (h % 3 === 0) dot(c + s * 5.2, c + k * 5.2, INK);
    }
    const minutes = timeIn(zoneOf(who), store.now()).minutes;
    const hand = (turn: number, len: number, wide: boolean): void => {
      const a = turn * Math.PI * 2, s = Math.sin(a), k = -Math.cos(a);
      for (let i = 1; i <= len; i++) {
        const color = i % 2 ? INK : tone;
        dot(c + s * i, c + k * i, color);
        if (wide) dot(c + s * i + Math.abs(k) * 0.9, c + k * i + Math.abs(s) * 0.9, color === INK ? tone : INK);   // часовая — в две клетки толщиной
      }
    };
    hand(((minutes / 60) % 12) / 12, 3, true);
    hand((minutes % 60) / 60, 6, false);
    dot(c, c, INK);
    tex.refresh();
  }

  /** Чьи часы на стене под этой точкой (с подписью вместе), если чьи-то. */
  private wallClockAt(x: number, y: number): Who | null {
    for (const who of ['a', 'b'] as const) {
      const [cx, cy] = WALL_CLOCKS[this.place.id][who];
      if (Math.abs(x - cx) <= 10.5 && y >= cy - 10.5 && y <= cy + 17) return who;
    }
    return null;
  }

  /** Точка картинки → точка страницы (CSS-пиксели), как для лица второго у края экрана. */
  private toScreen(x: number, y: number): { x: number; y: number } {
    const cam = this.cameras.main, k = this.scale.zoom, z = this.zoom;
    return { x: ((x - this.viewX) * z + cam.width / 2) * k, y: ((y - this.viewY) * z + cam.height / 2) * k };
  }

  private refreshClock(time: number): void {
    if (time < this.clockAt) return;
    this.clockAt = time + 15_000;
    const clock = clockOf(session.other);
    this.mateNight = clock.night;
    const state: Presence = this.mateOnline ? 'on' : clock.night ? 'night' : 'off';
    const key = state === 'on' ? 'homeOn' : state === 'night' ? 'homeNight' : 'homeOff';
    this.opts.ui.setPresence(t(key, { name: session.names[session.other], time: clock.text }), state);
  }

  /** Жизнь человечка без хозяина: ночью у хозяина — спит; я где-то устроился — приходит ко мне; иначе бродит и иногда находит себе дело сам. */
  private life(time: number): void {
    const { me, mate, npc } = this;
    if (time < mate.busyUntil || time < npc.hold) return;
    const mine = this.spotOf(me), his = this.spotOf(mate), sleepy = this.mateSleepy();
    if (mine?.needs || this.place.spot(this.intent.act)?.needs) return;   // я у него под столом или уже иду туда: пусть сидит, где сидел
    const want = sleepy ? this.bed : mine ?? (time < npc.ownUntil ? this.place.spot(npc.own) : undefined);
    if (mate.moving && npc.to && npc.to !== want?.key) {   // шёл устраиваться, а уже незачем: я встал или пересел
      mate.halt();
      npc.to = '';
      return;
    }
    if (want) {
      npc.upAt = 0;
      if (his === want || mate.moving) return;
      npc.sitAt ||= time + (sleepy ? 0 : Phaser.Math.Between(900, 2200));
      if (time >= npc.sitAt) {
        npc.sitAt = 0;
        npc.to = want.key;
        this.toSpot(mate, want);
      }
      return;
    }
    npc.to = '';
    npc.sitAt = 0;
    npc.own = '';
    if (his) {   // я встал (или дело надоело) — и он встаёт, чуть погодя
      npc.upAt ||= time + Phaser.Math.Between(900, 2000);
      if (time >= npc.upAt) {
        npc.upAt = 0;
        npc.next = time + 900;
        this.fromSpot(mate, () => {});
      }
      return;
    }
    if (mate.moving || time < npc.next) return;
    npc.next = time + Phaser.Math.Between(5000, 12_000);
    // иногда — своё дело: посидеть у огня, за столом, полежать на диване. Туда, где нужен второй (обняться, под стол), сам не идёт
    const own = this.place.d.spots.filter(s => !s.needs && (s.kind === 'sit' || s.kind === 'work' || s.kind === 'couch'));
    if (own.length && Math.random() < 0.3) {
      npc.own = Phaser.Utils.Array.GetRandom(own).key;
      npc.ownUntil = time + Phaser.Math.Between(14_000, 26_000);
      return;
    }
    const cell = Phaser.Utils.Array.GetRandom(this.place.d.wander);
    this.go(mate, cell, () => {
      mate.dir = towards(me.x - mate.x, me.y - mate.y);
      if (Math.random() < 0.3) this.bubble(mate, Phaser.Utils.Array.GetRandom(['happy', 'star', 'heart', 'dots']));
    });
  }

  // ---------- поцелуи и объятия ----------

  private tryKiss(time: number): void {
    const wait = this.waitKiss;
    if (!wait || wait.from.moving || time < wait.from.busyUntil) return;
    const from = wait.from, to = from === this.me ? this.mate : this.me;
    if (time < to.busyUntil) return;   // второй как раз забирается в кровать (или ещё целуется): пусть закончит, иначе прыжок оборвётся на полпути
    const standing = from.act === 'stand' && to.act === 'stand';
    const close = standing && !to.moving && Math.abs(from.y - to.y) < 4 && Math.abs(Math.abs(from.x - to.x) - this.place.T) < 5;
    if (!close && standing && to.moving && time < wait.until) return;   // второй ещё идёт — подождём его
    this.waitKiss = null;
    if (close) this.kiss(from, to);
    else if (this.together) this.cuddleKiss();
    else this.blowKiss(from, to);
    if (from === this.me) this.tellKiss();
  }

  /** Поцелуй: встали лицом друг к другу, закрыли глаза, потянулись — и сердечко. */
  private kiss(a: Actor, b: Actor): void {
    const now = this.time.now, [left, right] = a.x <= b.x ? [a, b] : [b, a];
    left.dir = RIGHT;
    right.dir = LEFT;
    for (const actor of [left, right]) {
      actor.stop();
      this.tweens.killTweensOf(actor);
      actor.lean = actor.lift = 0;
      actor.busyUntil = now + 1500;
      actor.eyes = true;
      // наклон и прыжок у каждого свои: если одного перебьют (пришло, что второй уже пошёл дальше), другой всё равно выпрямится и откроет глаза
      this.tweens.add({
        targets: actor, lean: 3, duration: 200, hold: 720, yoyo: true, ease: 'Sine.easeOut',
        onComplete: () => { actor.eyes = false; actor.lean = 0; },
      });
      if (!this.opts.calm) this.tweens.add({ targets: actor, lift: 2, duration: 110, yoyo: true, repeat: 1, delay: 1180 });
    }
    const x = (left.x + right.x) / 2, y = left.y - 17;
    this.later(230, () => {
      this.heart(x, y);
      this.heart(x - 5, y + 3, true, 200);
      this.heart(x + 5, y + 2, true, 360);
    });
    if (!this.mateOnline) {
      this.npc.hold = now + 2600;
      this.later(1750, () => this.bubble(this.mate, 'heart'));
    }
  }

  /** Поцелуй по воздуху: сердечко летит от одного к другому. */
  private blowKiss(from: Actor, to: Actor): void {
    const [fx, fy] = this.head(from), [tx, ty] = this.head(to);
    const ms = Phaser.Math.Clamp(Math.hypot(tx - fx, ty - fy) * 9, 450, 1500);
    from.stop();
    from.busyUntil = this.time.now + 600;
    from.eyes = true;
    if (from.act === 'stand') from.dir = towards(tx - fx, ty - fy);
    this.later(600, () => { if (from.act === 'stand') from.eyes = false; });   // тому, кто лежит, глаза выставит его поза
    const img = this.add.image(fx, fy + 4, 'home-bits', 'love').setDepth(FX);
    this.tweens.add({
      targets: img, x: tx, y: ty + 4, duration: ms, ease: 'Sine.easeInOut',
      onComplete: () => {
        img.destroy();
        this.hearts(tx, ty, 3);
        this.bubble(to, 'heart');
      },
    });
  }

  /** Поцелуй, когда уже устроились вдвоём: они и так нос к носу — просто сердечки. */
  private cuddleKiss(): void {
    this.hearts(...this.between(), 5);
  }

  /** Где у человечка голова: над ней облачка, от неё сердечки. Лежит на боку — голова сбоку. */
  private head(a: Actor): [number, number] {
    return a.turn ? [a.x + Math.sign(a.turn) * 11, a.y - 8] : [a.x, a.y - 16 + a.sink - a.lift];
  }

  /** Откуда летят сердечки, когда мы вдвоём: между головами; а если один под столом — от того, кто за столом сидит. */
  private between(): [number, number] {
    const { me, mate } = this, spot = this.place.spot(this.bond);
    if (spot?.needs) {
      const [x, y] = this.head(me.act === spot.key ? mate : me);
      return [x, y - 2];
    }
    const [ax, ay] = this.head(me), [bx, by] = this.head(mate);
    return [(ax + bx) / 2, Math.min(ay, by) + 1];
  }

  /** Устроились ли вдвоём — и где. Под столом тоже вдвоём: с тем, кто за этим столом сидит. */
  private bondNow(): string {
    const { me, mate } = this;
    if (me.act === 'stand' || mate.act === 'stand') return '';
    if (me.act === mate.act) return me.act;
    if (this.place.spot(me.act)?.needs === mate.act) return me.act;
    if (this.place.spot(mate.act)?.needs === me.act) return mate.act;
    return '';
  }

  private cuddle(time: number): void {
    const bond = this.bondNow();
    if (bond !== this.bond) {
      this.bond = bond;
      this.together = bond !== '';
      if (!bond) return;
      for (const bubble of this.bubbles.values()) if (bubble.name === 'zzz') bubble.until = 0;   // проснулся: рядом устроился второй
      this.hearts(...this.between(), 4);
      this.nextHeart = time + 2600;
      // обнял того, кого нет дома, — он узнает об этом, когда зайдёт. Но только если я устроился сам: открыть дом, где мы и так лежим, — не объятие
      const mine = this.joined;
      this.joined = false;
      if (mine && !this.mateOnline) this.opts.link.kissAway();
    } else if (bond && time > this.nextHeart) {
      const [x, y] = this.between(), under = !!this.place.spot(bond)?.needs;
      this.heart(x + Phaser.Math.Between(-4, 4), y, true);
      this.nextHeart = time + (under ? Phaser.Math.Between(650, 1200) : Phaser.Math.Between(2200, 3800));
    }
  }

  /** Как человечек держится на своём месте: куда смотрит, закрыты ли глаза, насколько придвинулся ко второму. */
  private posture(actor: Actor, time: number, delta: number): void {
    const spot = this.spotOf(actor);
    if (!spot || time < actor.busyUntil) return;
    const other = actor === this.me ? this.mate : this.me, seat = spot.seats[actor.who];
    const pair = this.together && other.act === actor.act;   // вдвоём в одном и том же месте
    const toMate = Math.sign(spot.seats[other.who].x - seat.x) || (actor.who === 'b' ? 1 : -1);
    const facing = toMate > 0 ? RIGHT : LEFT, calm = this.opts.calm;
    let nudge = 0, dir = seat.dir, eyes = false, nap = false, lift = 0;
    switch (spot.kind) {
      case 'lie':     // под одеялом: один — лицом к нам и засыпает; вдвоём — нос к носу
        nudge = 3;
        if (pair) dir = facing;
        nap = !pair && time - actor.since > NAP_MS;
        eyes = pair || nap;
        break;
      case 'couch':   // на диване: один смотрит телевизор и задрёмывает; вдвоём — она на нём, глаза закрыты
        nap = !pair && time - actor.since > NAP_MS * 3;
        eyes = pair || nap;
        break;
      case 'sit':
        nudge = spot.snug ? 3 : 1;
        eyes = pair && !!spot.snug;
        break;
      case 'work':    // печатает: голова чуть кивает; а если второй выглядывает из-под стола — уже не до работы
        nudge = 1;
        eyes = this.together && this.place.spot(other.act)?.needs === actor.act;
        if (!calm && !eyes && Math.floor(time / 240 + (actor.who === 'b' ? 2 : 0)) % 5 === 0) lift = 1;
        break;
      case 'wash':
        nudge = 2;
        eyes = true;
        break;
      case 'hug':
        nudge = 3;
        if (pair) dir = facing;
        eyes = pair;
        break;
      case 'peek':
        break;
    }
    const k = Math.min(1, delta / 90), turn = seat.turn ?? 0;
    actor.x += (seat.x + (pair ? toMate * nudge : 0) - actor.x) * k;
    actor.y = seat.y;
    actor.turn = Math.abs(turn - actor.turn) < 2 ? turn : actor.turn + (turn - actor.turn) * k;
    actor.dir = dir;
    actor.eyes = eyes;
    actor.lift = lift;
    if (!nap) {
      this.zzzAt.delete(actor);
      return;
    }
    const due = this.zzzAt.get(actor) ?? time + 1500;
    if (time >= due) this.bubble(actor, 'zzz');
    this.zzzAt.set(actor, time >= due ? time + Phaser.Math.Between(6000, 9500) : due);
  }

  // ---------- кот ----------

  private catHit(x: number, y: number, slack = 0): boolean {
    return !!this.cat && inRect([this.catPos.x - 9, this.catPos.y - 15, 18, 16], x, y, slack);
  }

  /** Нажал на кота: сажусь у огня — и он придёт на колени. Уже сижу — глажу. */
  private toCat(): void {
    const info = this.place.d.cat, lap = info && this.place.spot(info.lap.spot);
    if (!lap) return;
    if (this.me.act !== lap.key) return this.sit(lap);
    this.catUntil = this.time.now + 1700;
    this.bubble(this.cat!, 'heart', () => [this.catPos.x, this.catPos.y - 15]);
  }

  /** Кот сидит у огня, пока там никого; сел кто-то из нас — идёт к нему на колени, сели оба — устраивается между. */
  private catLife(time: number, delta: number, snap: (v: number) => number): void {
    const cat = this.cat, info = this.place.d.cat, pos = this.catPos;
    if (!cat || !info) return;
    const laps = [this.me, this.mate].filter(a => a.act === info.lap.spot);
    const tx = laps.length ? laps.reduce((sum, a) => sum + a.x, 0) / laps.length : info.x;
    const ty = laps.length ? Math.max(...laps.map(a => a.y)) + info.lap.dy : info.y;
    const dx = tx - pos.x, dy = ty - pos.y, dist = Math.hypot(dx, dy), step = CAT_SPEED * delta / 1000;
    const walking = dist > 1.5;
    if (dist <= step) [pos.x, pos.y] = [tx, ty];
    else {
      pos.x += dx / dist * step;
      pos.y += dy / dist * step;
    }
    if (!walking && this.catInLap !== laps.length > 0) {   // дошёл до колен — мурчит
      this.catInLap = laps.length > 0;
      if (this.catInLap) this.bubble(cat, 'heart', () => [pos.x, pos.y - 15]);
    }
    const up = walking ? Math.floor(time / 150) % 2 === 0 : time < this.catUntil || Math.floor(time / 420) % 13 === 0;
    cat.setFrame(up ? 'cat-up' : 'cat-sit').setPosition(snap(pos.x), snap(pos.y)).setDepth(pos.y).setTint(this.place.lightAt(pos.x, pos.y - 6));
  }

  // ---------- сердечки и облачка ----------

  private heart(x: number, y: number, small = false, delay = 0): void {
    const img = this.add.image(x, y, 'home-bits', small ? 'love-small' : 'love').setDepth(FX).setAlpha(0);
    this.tweens.add({ targets: img, alpha: 1, duration: 120, delay });
    this.tweens.add({ targets: img, x: x + Phaser.Math.Between(-4, 4), y: y - (small ? 12 : 16), duration: 1150, delay, ease: 'Sine.easeOut' });
    this.tweens.add({ targets: img, alpha: 0, duration: 340, delay: delay + 810, onComplete: () => img.destroy() });
  }

  private hearts(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) this.heart(x + Phaser.Math.Between(-8, 8), y + Phaser.Math.Between(-3, 3), i > 0, i * 140);
  }

  /** Облачко с картинкой над головой (или над котом): держится пару секунд и идёт вместе с тем, над кем висит. */
  private bubble(target: object, name: string, at?: () => [number, number]): void {
    this.bubbles.get(target)?.img.destroy();
    const where = at ?? ((): [number, number] => { const [x, y] = this.head(target as Actor); return [x, y - 1]; });
    const img = this.add.image(...where(), 'home-bits', name).setOrigin(0.5, 1).setDepth(FX + 1).setScale(0.3);
    this.tweens.add({ targets: img, scale: 1, duration: 180, ease: 'Back.easeOut' });
    this.bubbles.set(target, { img, name, until: this.time.now + 1900, at: where });
  }

  /** Маленькое сердечко там, куда сейчас можно забраться только потому, что второй занят: под его столом. Просто чтобы было видно — сюда можно. */
  private hint(time: number): void {
    const { me, mate } = this;
    const spot = this.fade ? undefined : this.place.d.spots.find(s => s.needs && s.needs === mate.act && s.key !== me.act);
    this.lure.setVisible(!!spot);
    if (!spot) return;
    const seat = spot.seats[me.who], wave = Math.sin(time / 260);
    this.lure.setPosition(seat.x, seat.y - 5 + (this.opts.calm ? 0 : Math.round(wave * 1.5))).setAlpha(0.72 + wave * 0.22);
  }

  // ---------- палец, мышь, клавиши ----------

  /** Место «на двоих» под пальцем. Туда, куда пускают только к занятому второму (под его стол), — лишь пока он там сидит. */
  private spotAt(x: number, y: number): Spot | undefined {
    return this.place.d.spots.find(s => inRect(s.zone?.[this.me.who] ?? s.rect, x, y) && (!s.needs || s.needs === this.mate.act));
  }

  private down(p: Phaser.Input.Pointer): void {
    if (this.finger || (!p.wasTouch && p.button !== 0)) return;
    this.finger = { id: p.id, x: p.x, y: p.y, at: performance.now(), moved: 0, steer: false, last: 0 };
  }

  private move(p: Phaser.Input.Pointer): void {
    const finger = this.finger;
    if (finger && finger.id === p.id) {
      finger.moved += Math.abs(p.x - finger.x) + Math.abs(p.y - finger.y);
      finger.x = p.x;
      finger.y = p.y;
    } else if (!p.wasTouch) {   // мышь без нажатия: показываем, на что можно нажать
      const w = this.toWorld(p.x, p.y), clock = this.fade ? null : this.wallClockAt(w.x, w.y);
      const live = !!clock || this.mate.hit(w.x, w.y, 2) || this.me.hit(w.x, w.y, 0) || this.catHit(w.x, w.y) || !!this.spotAt(w.x, w.y);
      this.game.canvas.style.cursor = live ? 'pointer' : 'default';
      if (clock) { const [cx, cy] = WALL_CLOCKS[this.place.id][clock]; this.opts.ui.peek(clock, this.toScreen(cx + 10, cy + 6)); }
      else this.opts.ui.peek(null);
    }
  }

  private up(p: Phaser.Input.Pointer): void {
    const finger = this.finger;
    if (!finger || finger.id !== p.id) return;
    this.finger = null;
    // короткое касание — это нажатие, даже если телефон тормозил и человечек уже успел шагнуть за пальцем.
    // Длину касания берём по часам самих касаний: до «отпустил» очередь могла дойти на несколько долгих кадров позже, чем палец убрали
    const held = p.upTime > p.downTime ? p.upTime - p.downTime : performance.now() - finger.at;
    const quick = held < HOLD_MS && finger.moved <= TAP_MOVE / this.scale.zoom;
    // а касание, которое телефон забрал себе (шторка, жест «назад»), — не нажатие вовсе
    if (!p.wasCanceled && (quick || !finger.steer)) this.tap(this.toWorld(p.x, p.y));
    else if (!this.fade) this.tell(this.intent.cell, this.intent.act);   // довёл пальцем: теперь второй узнаёт, где я остановился
  }

  /** Пока палец прижат, человечек идёт за ним. */
  private steer(time: number): void {
    const finger = this.finger;
    if (!finger) return;
    if (!finger.steer && (performance.now() - finger.at > HOLD_MS || finger.moved > TAP_MOVE / this.scale.zoom)) {
      finger.steer = true;
      this.opts.ui.dropHint();
    }
    if (!finger.steer || time - finger.last < STEER_MS || !this.free()) return;
    finger.last = time;
    const w = this.toWorld(finger.x, finger.y);
    const cell = nearestFree(this.grid, ...this.place.inCells(w.x, w.y), this.reach, 2.5);
    if (!cell || (this.me.act === 'stand' && same(cell, this.intent.cell))) return;
    this.walkTo(cell, undefined, false);
  }

  private tap(w: { x: number; y: number }): void {
    const { me, mate } = this;
    this.opts.ui.dropHint();
    const clock = this.fade ? null : this.wallClockAt(w.x, w.y);
    if (clock) {   // часы на стене: открыть расписание этого человека; сам человечек никуда не идёт
      this.opts.ui.peek(null);
      return this.opts.open('plans:' + clock);
    }
    if (!this.free()) return;
    if (mate.hit(w.x, w.y, 4) && !me.hit(w.x, w.y, -3)) return this.kissMate();
    if (me.hit(w.x, w.y, 1)) return this.say('heart');
    if (this.catHit(w.x, w.y, 2)) return this.toCat();
    const spot = this.spotAt(w.x, w.y);
    if (spot) {
      if (me.act !== spot.key) this.sit(spot);
      else if (spot.open) this.opts.open(spot.open);   // уже сижу за компьютером — открываю его снова
      return;
    }
    const cell = nearestFree(this.grid, ...this.place.inCells(w.x, w.y), this.reach, 3);
    if (!cell) return;
    this.walkTo(cell);
    const [x, y] = this.place.feet(cell);
    this.tweens.killTweensOf(this.marker);
    this.marker.setPosition(x, y - 2).setAlpha(0.9).setScale(1);
    this.tweens.add({ targets: this.marker, alpha: 0, scale: 1.5, duration: 620, ease: 'Sine.easeOut' });
  }

  private readonly keyDown = (e: KeyboardEvent): void => {
    const key = KEYS[e.code], el = document.activeElement;
    if (!key || this.covered || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('.modal')) return;
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return;
    e.preventDefault();
    this.keys.add(key);
    this.opts.ui.dropHint();
  };

  private readonly keyUp = (e: KeyboardEvent): void => { this.keys.delete(KEYS[e.code]); };
  /** Окно потеряло фокус: «отпустил» мы уже не услышим — ни клавишу, ни кнопку мыши. */
  private readonly letGo = (): void => {
    this.keys.clear();
    this.finger = null;
  };

  /** Стрелки и WASD: шаг за шагом по клеткам; вдоль стены человечек скользит, а не упирается. */
  private drive(): void {
    const { keys, me, grid } = this;
    const dx = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0), dy = (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0);
    if ((!dx && !dy) || !this.free()) return;
    if (me.act !== 'stand') return this.stand();   // сидел или лежал — сначала встаю
    if (me.moving) {   // шёл куда-то по нажатию — теперь слушается клавиш: дойдёт до ближайшей клетки и повернёт
      me.halt();
      // шёл лечь или сесть за компьютер — уже не дойду: второй должен знать, что я просто стою
      if (!same(me.goal, this.intent.cell) || this.intent.act !== 'stand') this.tell(me.goal, 'stand', false);
      return;
    }
    const [cx, cy] = me.cell;
    const step = (sx: number, sy: number): Cell | null =>
      (sx || sy) && isFree(grid, cx + sx, cy + sy) && (!sx || !sy || (isFree(grid, cx + sx, cy) && isFree(grid, cx, cy + sy))) ? [cx + sx, cy + sy] : null;
    const next = step(dx, dy) ?? step(dx, 0) ?? step(0, dy);
    this.dropKiss();
    if (next) me.walk([next]);
    else me.dir = towards(dx, dy);
    this.tell(next ?? me.cell, 'stand', false);
  }

  // ---------- кадр ----------

  update(time: number): void {
    // сколько прошло на самом деле: «сглаженное» время Phaser в окне без фокуса и первые секунды после возврата идёт медленнее настоящего,
    // и на телефоне, который рисует 30 кадров, человечки шли бы вдвое медленнее, чем у второго
    const delta = Math.min(this.game.loop.rawDelta, 100);
    this.fading(delta);   // здесь место может смениться — человечки после этого уже новые
    const { me, mate } = this;
    this.refreshClock(time);
    if (time >= this.wallTick) { this.wallTick = time + 10_000; this.drawClock('a'); this.drawClock('b'); }
    this.drive();
    this.steer(time);
    if (this.mateKnown && !this.mateOnline && !this.fade) this.life(time);   // пока база не ответила, о втором ничего не известно — его человечек просто ждёт
    me.update(delta);
    mate.update(delta);
    this.tryKiss(time);
    this.cuddle(time);
    this.posture(me, time, delta);
    this.posture(mate, time, delta);
    this.unneeded(time);
    if (this.reportDue && !this.fade && time >= this.reportAt) this.tell(this.intent.cell, this.intent.act);

    this.aim(delta);
    const z = this.zoom, snap = (v: number): number => Math.round(v * z) / z;
    me.draw(time, snap);
    mate.draw(time, snap);
    for (const [target, bubble] of this.bubbles) {
      const [x, y] = bubble.at();
      bubble.img.setPosition(snap(x), snap(y)).setAlpha(Phaser.Math.Clamp((bubble.until - time) / 220, 0, 1));
      if (time < bubble.until) continue;
      bubble.img.destroy();
      this.bubbles.delete(target);
    }
    this.catLife(time, delta, snap);
    for (const m of this.movers) {   // вода в душе и подобное — только пока кто-то этим занят
      const on = !m.when || me.act === m.when || mate.act === m.when;
      m.img.setVisible(on);
      if (on && !this.opts.calm) m.img.setFrame(m.key + '-' + (Math.floor(time / m.ms) % m.count));
    }
    for (const g of this.glows) {
      if (!g.flicker) continue;
      const wave = Math.sin(time / 97 + g.seed) * 0.5 + Math.sin(time / 41 + g.seed * 2.3) * 0.3 + Math.sin(time / 233 + g.seed) * 0.2;
      g.img.setAlpha(g.base * (1 + g.flicker * wave));
    }
    this.hint(time);
    this.opts.ui.setSeated(me.act !== 'stand');
    this.pointMate();
  }

  /** Второй человечек за краем экрана (на телефоне видно не всё место) — у этого края показывается его лицо. */
  private pointMate(): void {
    const cam = this.cameras.main, k = this.scale.zoom, z = this.zoom;
    const w = cam.width * k, h = cam.height * k;
    const x = ((this.mate.x - this.viewX) * z + cam.width / 2) * k, y = ((this.mate.y - 8 - this.viewY) * z + cam.height / 2) * k;
    const hidden = x < -4 || x > w + 4 || y < 40 || y > h - 40;
    this.opts.ui.pointTo(hidden ? { x: Phaser.Math.Clamp(x, 32, w - 32), y: Phaser.Math.Clamp(y, 124, h - 96) } : null);
  }
}
