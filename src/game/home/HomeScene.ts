// Квартира: вид сверху, мы двое — маленькие человечки. Своего ведёшь пальцем (или стрелками), второго — тот, кто за другим телефоном.
// Если его сейчас нет, человечек живёт сам: бродит по дому, ночью (по часам своего города) спит, приходит обниматься.
// Нажал на второго — подошёл и поцеловал; лёг в кровать, и второй лёг — обнимаются.
import * as Phaser from 'phaser';
import { clocks } from '@/config';
import { t } from '@/core/i18n';
import { session, type Who } from '@/core/session';
import { store } from '@/core/store';
import { makeTextures } from '../textures';
import { Actor, type Act } from './Actor';
import { DOWN, LEFT, RIGHT, T, UP, feet, home, inCells, inRect, lightAt, type Dir, type Rect } from './data';
import type { HomeLink, Pose, Signal } from './link';
import { findPath, isFree, makeGrid, nearestFree, reachFrom, type Cell, type Grid } from './path';
import { EMOTES, type HomeUi, type Presence } from './ui';

const FX = 9000;         // сердечки и облачка — поверх всего
const TAP_MOVE = 10;     // на сколько CSS-пикселей можно сдвинуть палец, чтобы это ещё было нажатием
const HOLD_MS = 240;     // держишь дольше — человечек идёт за пальцем
const STEER_MS = 110;
const REPORT_MS = 350;   // не чаще этого рассказываем второму телефону, куда идём, пока ведём пальцем
const KEYS: Record<string, string> = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
const CAT: Rect = [home.cat.x - 9, home.cat.y - 15, 18, 16];
/** Где кончаются стены квартиры: дальше на картинке только темнота. */
const EDGE = { left: 8, top: 16, right: home.width - 8, bottom: home.height - 8 };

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
  private readonly grid: Grid = makeGrid(home.grid);
  private readonly reach: Uint8Array = reachFrom(this.grid, home.spawn.a);

  // камера: сколько пикселей экрана в точке рисунка и куда она смотрит
  private zoom = 3;
  private camX = 0;
  private camY = 0;
  private viewX = 0;
  private viewY = 0;
  private camSet = false;

  private covered = false;
  /** лёг сам, в этот заход: только такие объятия идут в счёт тому, кого нет дома, — а не всякий раз, как я открываю квартиру, где мы уже лежим */
  private laid = false;
  private finger: { id: number; x: number; y: number; at: number; moved: number; steer: boolean; last: number } | null = null;
  private readonly keys = new Set<string>();
  /** куда я иду и чем занят — ровно это и видит второй телефон; меняется только моими командами */
  private intent: { cell: Cell; act: Act } = { cell: home.spawn[session.me], act: 'stand' };
  private reportAt = 0;
  private reportDue = false;

  // второй человечек
  private mateOnline = false;
  private mateKnown = false;
  private mateNight = false;
  private clockAt = 0;
  private readonly npc = { next: 0, hold: 0, bedAt: 0, upAt: 0 };
  /** кто-то идёт целовать: ждём, пока оба окажутся рядом */
  private waitKiss: { from: Actor; until: number } | null = null;
  private together = false;
  private nextHeart = 0;
  private readonly zzzAt = new Map<Actor, number>();

  private fire!: Phaser.GameObjects.Image;
  private cat!: Phaser.GameObjects.Image;
  private catUntil = 0;
  private marker!: Phaser.GameObjects.Image;
  private readonly glows: { img: Phaser.GameObjects.Image; base: number; flicker: number; seed: number }[] = [];
  private readonly bubbles = new Map<object, { img: Phaser.GameObjects.Image; name: string; until: number; at: () => [number, number] }>();

  constructor(private readonly opts: HomeOptions) {
    super('home');
  }

  create(): void {
    makeTextures(this);
    this.ownTextures();
    this.cameras.main.setBackgroundColor(home.void);
    this.add.image(0, 0, 'home').setOrigin(0).setDepth(-100);
    this.fire = this.add.image(home.fire.x, home.fire.y, 'home-over', 'fire-0').setOrigin(0).setDepth(-90);
    for (const o of home.over) this.add.image(o.x, o.y, 'home-over', o.key).setOrigin(0).setDepth(o.base);
    // свет уже нарисован на самой картинке; эти ореолы поверх — чтобы огонь и свечи «дышали»
    for (const g of home.glows) {
      const base = g.kind === 'fire' ? 0.2 : g.kind === 'screen' ? 0.09 : 0.12;
      const img = this.add.image(g.x, g.y, 'fx-glow').setDisplaySize(g.r * 1.9, g.r * 1.65).setTint(Phaser.Display.Color.HexStringToColor(g.tint).color)
        .setBlendMode(Phaser.BlendModes.ADD).setAlpha(base).setDepth(FX - 100);
      this.glows.push({ img, base, flicker: this.opts.calm ? 0 : g.flicker, seed: Math.random() * 100 });
    }
    this.cat = this.add.image(home.cat.x, home.cat.y, 'home-bits', 'cat-sit').setOrigin(0.5, 1).setDepth(home.cat.y).setTint(lightAt(home.cat.x, home.cat.y - 6));
    this.marker = this.add.image(0, 0, 'home-ring').setDepth(-50).setAlpha(0);
    this.me = new Actor(this, session.me);
    this.mate = new Actor(this, session.other);
    this.me.place(home.spawn[session.me]);
    this.mate.place(home.spawn[session.other]);

    const { link, ui } = this.opts;
    link.onMine = pose => {   // где я был в прошлый раз; за компьютером уже не сижу — рабочий стол закрыт
      const me = this.me;
      this.settle(me, pose?.act === 'desk' ? { ...pose, act: 'stand' } : pose);
      this.tell(me.act === 'bed' ? home.bed.from[me.who] : me.cell, me.act);
    };
    link.onPose = (pose, first) => this.follow(pose, first);
    link.onPresence = online => this.presence(online);
    link.onSignal = signal => this.signal(signal);
    link.onKisses = count => this.kissed(count);
    ui.onKiss = () => this.kissMate();
    ui.onBed = () => this.bedToggle();
    ui.onEmote = name => this.say(name);

    this.input.on('pointerdown', this.down, this);
    this.input.on('pointermove', this.move, this);
    this.input.on('pointerup', this.up, this);
    // отпустили мимо игры — но слушаем только тот палец, что вёл человечка: вторым в это время могли нажать кнопку облачка
    this.input.on('pointerupoutside', (p: Phaser.Input.Pointer) => { if (this.finger?.id === p.id) this.finger = null; });
    this.scale.on('resize', this.layout, this);
    this.events.on(Phaser.Scenes.Events.WAKE, this.arrive, this);
    this.events.on(Phaser.Scenes.Events.SLEEP, this.depart, this);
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
    make('home-shadow', ['..########..', '############', '############', '..########..'], home.void);
    make('home-ring', ['...######...', '.##......##.', '#..........#', '#..........#', '.##......##.', '...######...'], '#ffe9c4');
  }

  // ---------- вход и выход ----------

  private arrive(): void {
    this.laid = false;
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
    // про последний шаг — досказать; а недоделанное (шёл к столу, шёл целовать) — бросить: иначе оно доделается само, когда вернусь
    if (this.reportDue) this.tell(this.intent.cell, this.intent.act);
    this.me.stop();
    this.mate.stop();
    this.opts.ui.hide();
    this.opts.link.leave();
  }

  /** Поверх квартиры открыт слой (рабочий стол компьютера): она замирает и не тратит батарею. */
  setCovered(covered: boolean): void {
    if (covered === this.covered) return;
    this.covered = covered;
    if (covered) {
      this.input.enabled = false;
      this.finger = null;
      this.keys.clear();
      this.game.loop.sleep();
      return;
    }
    // слой могли закрыть, когда из квартиры уже вышли: игру всё равно будим и нажатия возвращаем — иначе в следующий раз квартира встретит замершей
    this.game.loop.wake();
    this.input.enabled = true;
    if (this.me.act === 'desk') {   // встал из-за компьютера
      this.me.act = 'stand';
      this.tell(this.me.cell, 'stand');
    }
  }

  // ---------- камера ----------

  private layout(): void {
    const cam = this.cameras.main, perCss = 1 / this.scale.zoom;
    // точка рисунка — всегда целое число пикселей экрана; если квартира целиком не помещается, камера идёт за человечком
    this.zoom = Math.max(Math.floor(Math.min(cam.width / home.width, cam.height / home.height)), Math.ceil(2.4 * perCss), 2);
    cam.setZoom(this.zoom);
    this.camSet = false;
  }

  private aim(delta: number): void {
    const cam = this.cameras.main, z = this.zoom, perCss = 1 / this.scale.zoom;
    const viewW = cam.width / z, viewH = cam.height / z;
    const top = 92 * perCss / z, bottom = 64 * perCss / z;   // сверху и снизу — кнопки, под них квартиру не прячем
    const pick = (want: number, lo: number, hi: number): number => (lo <= hi ? Phaser.Math.Clamp(want, lo, hi) : (lo + hi) / 2);
    // считаем от стен квартиры, а не от краёв картинки: за стенами просто темнота, её не жалко отдать под кнопки
    const tx = pick(this.me.x, EDGE.left + viewW / 2, EDGE.right - viewW / 2);
    const ty = pick(this.me.y - 8, EDGE.top + viewH / 2 - top, EDGE.bottom + bottom - viewH / 2);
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
    const start = this.open(here) ? here : nearestFree(this.grid, ...inCells(actor.x, actor.y), this.reach, 5);
    const path = start && findPath(this.grid, start, to);
    if (!start || !path) return false;
    actor.walk(start === here ? path : [start, ...path], then);
    return true;
  }

  /** Короткий прыжок: в кровать и из неё. Занят до самого его конца, а не «по часам»: на слабом телефоне кадр может запоздать. */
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

  private toBed(actor: Actor, then?: () => void): void {
    if (actor.act === 'bed') {
      then?.();
      return;
    }
    actor.act = 'stand';
    const lie = (): void => {
      const [x, y] = home.bed.slots[actor.who];
      this.hop(actor, x, y, () => {
        actor.act = 'bed';
        actor.dir = DOWN;
        actor.bedAt = this.time.now;
        then?.();
      });
    };
    if (!this.go(actor, home.bed.from[actor.who], lie)) lie();
  }

  private fromBed(actor: Actor, then: () => void): void {
    if (actor.act !== 'bed') {
      then();
      return;
    }
    actor.act = 'stand';
    actor.eyes = false;
    this.hop(actor, ...feet(home.bed.from[actor.who]), then);
  }

  /** Поставить человечка сразу так, как записано: после входа, без ходьбы. */
  private settle(actor: Actor, pose: Pick<Pose, 'x' | 'y' | 'act'> | null): void {
    this.tweens.killTweensOf(actor);
    actor.stop();
    actor.lean = actor.lift = actor.busyUntil = 0;
    actor.eyes = false;
    if (pose?.act === 'bed') {
      [actor.x, actor.y] = home.bed.slots[actor.who];
      actor.act = 'bed';
      actor.dir = DOWN;
      actor.bedAt = this.time.now - 60_000;   // лежит давно — уже спит
      return;
    }
    const cell: Cell = pose && this.open([pose.x, pose.y]) ? [pose.x, pose.y] : home.spawn[actor.who];
    actor.place(cell);
    actor.act = pose?.act === 'desk' ? 'desk' : 'stand';
    actor.dir = actor.act === 'desk' ? UP : DOWN;
  }

  /** Довести человечка до того, что записано, — уже с ходьбой: так видно, как второй ходит по дому. */
  private perform(actor: Actor, pose: Pose): void {
    this.tweens.killTweensOf(actor);   // что бы он ни делал (прыгал в кровать, целовался) — бросил и пошёл
    actor.lean = actor.lift = actor.busyUntil = 0;
    actor.eyes = false;
    if (pose.act === 'bed') {
      this.toBed(actor);
      return;
    }
    const atDesk = pose.act === 'desk';
    this.fromBed(actor, () => {
      actor.act = 'stand';
      const sit = atDesk ? (): void => { actor.act = 'desk'; actor.dir = UP; } : undefined;
      if (!this.go(actor, [pose.x, pose.y], sit)) this.settle(actor, pose);
    });
  }

  // ---------- что делаю я ----------

  private free(): boolean { return this.time.now >= this.me.busyUntil; }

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

  private walkTo(cell: Cell, then?: () => void, act: Act = 'stand', now = true): void {
    this.dropKiss();
    this.tell(cell, act, now);
    this.fromBed(this.me, () => {
      this.me.act = 'stand';
      this.go(this.me, cell, then);
    });
  }

  /** Лечь в кровать, а если уже лежу — встать. */
  private bedToggle(): void {
    const me = this.me, side = home.bed.from[me.who];
    if (!this.free()) return;
    this.opts.ui.dropHint();
    this.dropKiss();
    if (me.act === 'bed') {
      this.tell(side, 'stand');
      this.fromBed(me, () => {});
      return;
    }
    this.laid = true;
    this.tell(side, 'bed');
    this.toBed(me);
  }

  private toDesk(): void {
    this.walkTo(home.desk.stand, () => {
      this.me.dir = UP;
      this.me.act = 'desk';
      this.opts.open('desktop');
    }, 'desk');
  }

  private toFire(): void {
    this.walkTo(home.fire.stand, () => {
      this.me.dir = UP;
      this.say('happy');
    });
  }

  private toCat(): void {
    this.walkTo(home.cat.from, () => {
      this.me.dir = RIGHT;
      this.catUntil = this.time.now + 1700;
      this.bubble(this.cat, 'heart', () => [home.cat.x, home.cat.y - 15]);
    });
  }

  /** Клетка сбоку от второго, откуда его удобно поцеловать: целуются, стоя рядом в одном ряду. */
  private beside(cell: Cell): Cell | null {
    const me = this.me, from = me.act === 'bed' ? home.bed.from[me.who] : me.goal;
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

  /** Подойти ко второму и поцеловать. Лежит — лечь рядом; подойти некуда — послать поцелуй по воздуху. */
  private kissMate(): void {
    const { me, mate } = this;
    if (!this.free()) return;
    this.opts.ui.dropHint();
    if (mate.act === 'bed') {
      if (me.act === 'bed') {
        this.cuddleKiss();
        this.tellKiss();
      } else this.bedToggle();
      return;
    }
    if (!this.mateOnline) {   // без хозяина человечек останавливается и ждёт, пока к нему подойдут
      mate.halt();
      this.npc.hold = this.time.now + 9000;
    }
    const spot = this.beside(mate.goal);
    if (spot) this.walkTo(spot, () => { this.waitKiss = { from: me, until: this.time.now + 3000 }; });
    else {   // подойти некуда — встаю, где был, и шлю поцелуй по воздуху
      if (me.act === 'bed') this.tell(home.bed.from[me.who], 'stand');
      this.fromBed(me, () => { this.waitKiss = { from: me, until: 0 }; });
    }
  }

  private tellKiss(): void {
    if (this.mateOnline) this.opts.link.say('kiss');
    else this.opts.link.kissAway();
  }

  /** Моё облачко над головой; его видит и второй. */
  private say(name: string): void {
    this.opts.ui.dropHint();
    this.bubble(this.me, name);
    if (this.mateOnline) this.opts.link.say('emote', name);
    else if (!(this.mate.act === 'bed' && this.mate.eyes)) {   // без хозяина человечек отвечает сам — если не спит
      const answer = name === 'ask' ? 'dots' : name === 'zzz' ? 'zzz' : 'heart';
      this.time.delayedCall(750, () => this.bubble(this.mate, answer));
    }
  }

  // ---------- второй человечек ----------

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
    if (first) {
      // его нет: человечек либо спит, либо чем-то занят в доме — но не стоит столбом там, где его оставили
      const [x, y] = Phaser.Utils.Array.GetRandom(home.wander);
      this.settle(this.mate, { x, y, act: this.mateSleepy() ? 'bed' : 'stand' });
    } else this.opts.ui.toast(t('homeGone', { name }));
    this.npc.next = this.time.now + 2600;
    this.npc.hold = this.npc.bedAt = this.npc.upAt = 0;
  }

  private follow(pose: Pose, first: boolean): void {
    if (!this.mateOnline) return;   // его нет в сети: записано лишь то, где он был когда-то
    if (first) this.settle(this.mate, pose);
    else this.perform(this.mate, pose);
  }

  private signal(signal: Signal): void {
    if (signal.k === 'kiss') this.waitKiss = { from: this.mate, until: this.time.now + 2500 };
    else if (signal.k === 'emote' && EMOTES.some(([name]) => name === signal.v)) this.bubble(this.mate, signal.v!);
  }

  private kissed(count: number): void {
    this.opts.ui.toast(t('homeKissed', { name: session.names[session.other], n: Math.min(count, 999) }));
    this.time.delayedCall(700, () => this.hearts(this.me.x, this.me.y - 16, Math.min(count + 2, 7)));
  }

  private mateSleepy(): boolean { return this.mateNight || this.opts.link.matePose?.act === 'bed'; }

  private refreshClock(time: number): void {
    if (time < this.clockAt) return;
    this.clockAt = time + 15_000;
    const clock = clockOf(session.other);
    this.mateNight = clock.night;
    const state: Presence = this.mateOnline ? 'on' : clock.night ? 'night' : 'off';
    const key = state === 'on' ? 'homeOn' : state === 'night' ? 'homeNight' : 'homeOff';
    this.opts.ui.setPresence(t(key, { name: session.names[session.other], time: clock.text }), state);
  }

  /** Жизнь человечка без хозяина: спит, если у хозяина ночь; ложится рядом, если лёг я; иначе бродит по дому. */
  private life(time: number): void {
    const { me, mate, npc } = this;
    if (time < mate.busyUntil || time < npc.hold) return;
    if (this.mateSleepy() || me.act === 'bed') {
      npc.upAt = 0;
      if (mate.act === 'bed' || mate.moving) return;
      npc.bedAt ||= time + (this.mateSleepy() ? 0 : Phaser.Math.Between(900, 2200));
      if (time >= npc.bedAt) this.toBed(mate);
      return;
    }
    npc.bedAt = 0;
    if (mate.act === 'bed') {   // я встал — и он, чуть погодя
      npc.upAt ||= time + Phaser.Math.Between(900, 2000);
      if (time >= npc.upAt) {
        npc.upAt = 0;
        npc.next = time + 900;
        this.fromBed(mate, () => {});
      }
      return;
    }
    if (mate.moving || time < npc.next) return;
    const spot = Phaser.Utils.Array.GetRandom(home.wander);
    this.go(mate, spot, () => {
      mate.dir = towards(me.x - mate.x, me.y - mate.y);
      if (Math.random() < 0.3) this.bubble(mate, Phaser.Utils.Array.GetRandom(['happy', 'star', 'heart', 'dots']));
    });
    npc.next = time + Phaser.Math.Between(5000, 12_000);
  }

  // ---------- поцелуи и объятия ----------

  private tryKiss(time: number): void {
    const wait = this.waitKiss;
    if (!wait || wait.from.moving || time < wait.from.busyUntil) return;
    const from = wait.from, to = from === this.me ? this.mate : this.me;
    if (time < to.busyUntil) return;   // второй как раз забирается в кровать (или ещё целуется): пусть закончит, иначе прыжок оборвётся на полпути
    const standing = from.act !== 'bed' && to.act !== 'bed';
    const close = standing && !to.moving && Math.abs(from.y - to.y) < 4 && Math.abs(Math.abs(from.x - to.x) - T) < 5;
    if (!close && standing && to.moving && time < wait.until) return;   // второй ещё идёт — подождём его
    this.waitKiss = null;
    if (close) this.kiss(from, to);
    else if (from.act === 'bed' && to.act === 'bed') this.cuddleKiss();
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
    this.time.delayedCall(230, () => {
      this.heart(x, y);
      this.heart(x - 5, y + 3, true, 200);
      this.heart(x + 5, y + 2, true, 360);
    });
    if (!this.mateOnline) {
      this.npc.hold = now + 2600;
      this.time.delayedCall(1750, () => this.bubble(this.mate, 'heart'));
    }
  }

  /** Поцелуй по воздуху: сердечко летит от одного к другому. */
  private blowKiss(from: Actor, to: Actor): void {
    const dx = to.x - from.x, dy = to.y - from.y, ms = Phaser.Math.Clamp(Math.hypot(dx, dy) * 9, 450, 1500);
    from.stop();
    from.busyUntil = this.time.now + 600;
    from.eyes = true;
    if (from.act !== 'bed') from.dir = towards(dx, dy);
    this.time.delayedCall(600, () => { from.eyes = from.act === 'bed' && from.eyes; });
    const img = this.add.image(from.x, from.y - 12, 'home-bits', 'love').setDepth(FX);
    this.tweens.add({
      targets: img, x: to.x, y: to.y - 12, duration: ms, ease: 'Sine.easeInOut',
      onComplete: () => {
        img.destroy();
        this.hearts(to.x, to.y - 16, 3);
        this.bubble(to, 'heart');
      },
    });
  }

  /** Поцелуй в кровати: они и так нос к носу — просто сердечки. */
  private cuddleKiss(): void {
    const [x, y, w] = home.bed.rect;
    this.hearts(x + w / 2, y + 8, 5);
  }

  /** В кровати: один — лежит лицом к нам и засыпает; вдвоём — поворачиваются друг к другу и сдвигаются. */
  private tuck(actor: Actor, time: number, delta: number): void {
    if (actor.act !== 'bed' || time < actor.busyUntil) return;
    const [sx, sy] = home.bed.slots[actor.who], toMate = actor.who === 'b' ? 1 : -1;
    actor.x += (sx + (this.together ? toMate * 3 : 0) - actor.x) * Math.min(1, delta / 90);
    actor.y = sy;
    actor.dir = this.together ? (toMate > 0 ? RIGHT : LEFT) : DOWN;
    actor.eyes = this.together || time - actor.bedAt > 5000;
    if (!actor.eyes || this.together) {
      this.zzzAt.delete(actor);
      return;
    }
    const due = this.zzzAt.get(actor) ?? time + 1500;
    if (time >= due) this.bubble(actor, 'zzz');
    this.zzzAt.set(actor, time >= due ? time + Phaser.Math.Between(6000, 9500) : due);
  }

  private cuddle(time: number): void {
    const together = this.me.act === 'bed' && this.mate.act === 'bed';
    const [x, y, w] = home.bed.rect;
    if (together !== this.together) {
      this.together = together;
      if (!together) return;
      for (const bubble of this.bubbles.values()) if (bubble.name === 'zzz') bubble.until = 0;   // проснулся: рядом лёг второй
      this.hearts(x + w / 2, y + 8, 4);
      this.nextHeart = time + 2600;
      // обнял того, кого нет дома, — он узнает об этом, когда зайдёт. Но только если я лёг сам: открыть квартиру, где мы и так лежим, — не объятие
      const mine = this.laid;
      this.laid = false;
      if (mine && !this.mateOnline) this.opts.link.kissAway();
    } else if (together && time > this.nextHeart) {
      this.heart(x + w / 2 + Phaser.Math.Between(-4, 4), y + 8, true);
      this.nextHeart = time + Phaser.Math.Between(2200, 3800);
    }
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
    const where = at ?? ((): [number, number] => { const a = target as Actor; return [a.x, a.y - 17 - a.lift]; });
    const img = this.add.image(...where(), 'home-bits', name).setOrigin(0.5, 1).setDepth(FX + 1).setScale(0.3);
    this.tweens.add({ targets: img, scale: 1, duration: 180, ease: 'Back.easeOut' });
    this.bubbles.set(target, { img, name, until: this.time.now + 1900, at: where });
  }

  // ---------- палец, мышь, клавиши ----------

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
      const w = this.toWorld(p.x, p.y);
      const live = this.mate.hit(w.x, w.y, 2) || this.me.hit(w.x, w.y, 0) || inRect(CAT, w.x, w.y) || inRect(home.bed.rect, w.x, w.y)
        || inRect(home.desk.rect, w.x, w.y) || inRect(home.fire.rect, w.x, w.y);
      this.game.canvas.style.cursor = live ? 'pointer' : 'default';
    }
  }

  private up(p: Phaser.Input.Pointer): void {
    const finger = this.finger;
    if (!finger || finger.id !== p.id) return;
    this.finger = null;
    // короткое касание — это нажатие, даже если телефон тормозил и между «прижал» и «отпустил» прошёл долгий кадр
    const quick = performance.now() - finger.at < HOLD_MS && finger.moved <= TAP_MOVE / this.scale.zoom;
    // а касание, которое телефон забрал себе (шторка, жест «назад»), — не нажатие вовсе
    if (!p.wasCanceled && (quick || !finger.steer)) this.tap(this.toWorld(p.x, p.y));
    else this.tell(this.intent.cell, this.intent.act);   // довёл пальцем: теперь второй узнаёт, где я остановился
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
    const cell = nearestFree(this.grid, ...inCells(w.x, w.y), this.reach, 2.5);
    if (!cell || (this.me.act !== 'bed' && same(cell, this.intent.cell))) return;
    this.walkTo(cell, undefined, 'stand', false);
  }

  private tap(w: { x: number; y: number }): void {
    const { me, mate } = this;
    this.opts.ui.dropHint();
    if (!this.free()) return;
    if (mate.hit(w.x, w.y, 4) && !me.hit(w.x, w.y, -3)) return this.kissMate();
    if (me.hit(w.x, w.y, 1)) return this.say('heart');
    if (inRect(CAT, w.x, w.y, 2)) return this.toCat();
    if (inRect(home.bed.rect, w.x, w.y)) {
      if (me.act !== 'bed') this.bedToggle();
      return;
    }
    if (inRect(home.desk.rect, w.x, w.y)) return this.toDesk();
    if (inRect(home.fire.rect, w.x, w.y)) return this.toFire();
    const cell = nearestFree(this.grid, ...inCells(w.x, w.y), this.reach, 3);
    if (!cell) return;
    this.walkTo(cell);
    const [x, y] = feet(cell);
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
    if (me.act === 'bed') return this.bedToggle();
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
    me.act = 'stand';
    if (next) me.walk([next]);
    else me.dir = towards(dx, dy);
    this.tell(next ?? me.cell, 'stand', false);
  }

  // ---------- кадр ----------

  update(time: number): void {
    // сколько прошло на самом деле: «сглаженное» время Phaser в окне без фокуса и первые секунды после возврата идёт медленнее настоящего,
    // и на телефоне, который рисует 30 кадров, человечки шли бы вдвое медленнее, чем у второго
    const delta = Math.min(this.game.loop.rawDelta, 100), { me, mate } = this;
    this.refreshClock(time);
    this.drive();
    this.steer(time);
    if (this.mateKnown && !this.mateOnline) this.life(time);   // пока база не ответила, о втором ничего не известно — его человечек просто ждёт
    me.update(delta);
    mate.update(delta);
    this.tryKiss(time);
    this.cuddle(time);
    this.tuck(me, time, delta);
    this.tuck(mate, time, delta);
    if (this.reportDue && time >= this.reportAt) this.tell(this.intent.cell, this.intent.act);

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
    this.cat.setFrame(time < this.catUntil || Math.floor(time / 420) % 13 === 0 ? 'cat-up' : 'cat-sit');
    if (!this.opts.calm) this.fire.setFrame('fire-' + (Math.floor(time / 170) % 2));
    for (const g of this.glows) {
      if (!g.flicker) continue;
      const wave = Math.sin(time / 97 + g.seed) * 0.5 + Math.sin(time / 41 + g.seed * 2.3) * 0.3 + Math.sin(time / 233 + g.seed) * 0.2;
      g.img.setAlpha(g.base * (1 + g.flicker * wave));
    }
    this.opts.ui.setInBed(me.act === 'bed');
    this.pointMate();
  }

  /** Второй человечек за краем экрана (на телефоне видна не вся квартира) — у этого края показывается его лицо. */
  private pointMate(): void {
    const cam = this.cameras.main, k = this.scale.zoom, z = this.zoom;
    const w = cam.width * k, h = cam.height * k;
    const x = ((this.mate.x - this.viewX) * z + cam.width / 2) * k, y = ((this.mate.y - 8 - this.viewY) * z + cam.height / 2) * k;
    const hidden = x < -4 || x > w + 4 || y < 40 || y > h - 40;
    this.opts.ui.pointTo(hidden ? { x: Phaser.Math.Clamp(x, 32, w - 32), y: Phaser.Math.Clamp(y, 124, h - 96) } : null);
  }
}
