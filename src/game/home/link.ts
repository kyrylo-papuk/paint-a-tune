// Связь двух телефонов в квартире: кто где, кто сейчас дома, поцелуи и облачка. Всё лежит в живой ветке «home» общего раздела:
//   home/a, home/b     — куда человечек идёт или где стоит (клетка) и чем занят;
//   home/on, home/seen — кто сейчас в квартире и когда последний раз подавал знак;
//   home/say           — последнее «событие»: поцелуй или облачко;
//   home/kisses        — сколько раз поцеловали того, кого не было дома;
//   home/place         — где мы сейчас: в домике или в городской квартире. Место общее: один позвал — переехали оба.
// Пишется только намерение («иду в клетку 5, 7»), дорогу каждый телефон рисует сам — так за минуту набегает несколько записей, а не сотни.
import { session, type Who } from '@/core/session';
import { store } from '@/core/store';
import type { Act } from './Actor';
import { isPlaceId, places, type PlaceId } from './data';

/** p — в каком месте это записано (нет — в домике: так писала первая версия). */
export interface Pose { x: number; y: number; act: Act; at: number; p?: PlaceId }
export interface Signal { k: 'kiss' | 'emote'; v?: string; n: number; at: number }
interface Branch {
  a?: Pose;
  b?: Pose;
  on?: Partial<Record<Who, boolean>>;
  seen?: Partial<Record<Who, number>>;
  say?: Partial<Record<Who, Signal>>;
  kisses?: Partial<Record<Who, number>>;
  place?: PlaceId;
}

const TICK = 5_000;     // как часто проверяем, не пропал ли второй
const BEAT = 5;         // раз в столько проверок сами подаём знак: «я ещё здесь»
const DEAF = 3;         // столько проверок ждём первого ответа базы; не дождались — живём так, будто второго нет
const STALE = 70_000;   // столько молчания — и считаем, что второго нет (вкладку могло «усыпить» без прощания)
const FRESH = 8_000;    // события старше этого не показываем: это не «сейчас»

const quiet = (work: Promise<void>): void => { work.catch(err => console.warn('home sync', err)); };   // связь оборвалась — квартира работает дальше, просто без второго

/** Запись годится, только если она про это место: клетка в его пределах, занятие — из тех, что в нём есть. */
const isPose = (v: unknown, where: PlaceId): v is Pose => {
  const p = v as Pose | null, place = places[where];
  return !!p && (p.p ?? 'village') === where && Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= 0 && p.y >= 0 && p.x < place.d.cols && p.y < place.d.rows
    && (p.act === 'stand' || (typeof p.act === 'string' && !!place.spot(p.act)));
};

export class HomeLink {
  /** где я был в прошлый раз — приходит один раз, сразу после входа */
  onMine: (pose: Pose | null) => void = () => {};
  /** второй пошёл, лёг, сел за компьютер; first — это первое, что мы о нём узнали после входа */
  onPose: (pose: Pose, first: boolean) => void = () => {};
  /** второй зашёл в квартиру или вышел */
  onPresence: (online: boolean) => void = () => {};
  onSignal: (signal: Signal) => void = () => {};
  /** сколько раз меня поцеловали, пока меня не было */
  onKisses: (count: number) => void = () => {};
  /** мы теперь в другом месте; moved — второй позвал туда прямо сейчас (а не так было записано к нашему приходу) */
  onPlace: (place: PlaceId, moved: boolean) => void = () => {};
  /** где мы сейчас */
  place: PlaceId = 'village';

  private readonly me = session.me;
  private readonly other = session.other;
  private off: (() => void) | null = null;
  private timer = 0;
  private ticks = 0;
  private last: Branch = {};
  private started = false;
  private online: boolean | null = null;
  private poseKey = '';
  private sent = '';
  private heard = 0;
  private nonce = Date.now() % 1_000_000;
  private beatAt = 0;
  private readonly visible = (): void => {
    if (document.hidden) this.mark(false);
    else this.beat();
  };

  /** Вошёл в квартиру. */
  enter(): void {
    if (this.off) return;
    this.started = false;
    this.online = null;
    this.poseKey = this.sent = '';
    this.last = {};
    this.ticks = 0;
    this.beat();
    this.off = store.watch('home', value => this.take((value ?? {}) as Branch));
    this.timer = window.setInterval(() => {
      if (++this.ticks % BEAT === 0 && !document.hidden) this.beat();
      // на медленной связи первый ответ идёт долго: пока его нет, мы о втором ничего не знаем — и «его нет дома» не объявляем
      if (this.started || this.ticks >= DEAF) this.judge();
    }, TICK);
    document.addEventListener('visibilitychange', this.visible);
  }

  /** Вышел из квартиры (обратно в картинку). */
  leave(): void {
    if (!this.off) return;
    this.off();
    this.off = null;
    clearInterval(this.timer);
    document.removeEventListener('visibilitychange', this.visible);
    this.mark(false);
  }

  get mateOnline(): boolean { return this.online === true; }
  /** где второй был, когда мы последний раз о нём слышали */
  get matePose(): Pose | null { const p = this.last[this.other]; return isPose(p, this.place) ? p : null; }

  private mark(on: boolean): void {
    quiet(store.update('home', { ['on/' + this.me]: on, ['seen/' + this.me]: store.now() }));
  }

  private beat(): void {
    this.beatAt = Date.now();
    this.mark(true);
    store.onLeave('home/on/' + this.me, false);   // закрыли вкладку или пропала связь — сервер сам отметит, что нас нет
  }

  private judge(): void {
    const on = this.last.on?.[this.other] === true && store.now() - (this.last.seen?.[this.other] ?? 0) < STALE;
    if (on === this.online) return;
    this.online = on;
    this.onPresence(on);
  }

  private take(branch: Branch): void {
    this.last = branch;
    // сначала — где мы: от этого зависит, как понимать всё остальное
    const place = isPlaceId(branch.place) ? branch.place : 'village';
    if (place !== this.place) {
      this.place = place;
      this.poseKey = this.sent = '';   // прежние клетки остались в прежнем месте
      this.onPlace(place, this.started);
    }
    if (!this.started) {
      this.started = true;
      const mine = branch[this.me];
      this.onMine(isPose(mine, place) ? mine : null);
      const kisses = Number(branch.kisses?.[this.me]) || 0;
      if (kisses > 0) {
        this.onKisses(kisses);
        quiet(store.set('home/kisses/' + this.me, null));
      }
      this.heard = branch.say?.[this.other]?.n ?? 0;   // то, что случилось до нашего прихода, не повторяем
    }
    // связь моргнула (сервер успел отметить «ушёл») или я вышел из квартиры в другой вкладке — а здесь я всё ещё дома: отмечаюсь заново
    if (branch.on?.[this.me] === false && !document.hidden && Date.now() - this.beatAt > 2000) this.beat();
    this.judge();
    const pose = branch[this.other];
    if (isPose(pose, place)) {
      const key = `${pose.x},${pose.y},${pose.act},${pose.at}`;
      if (key !== this.poseKey) {
        const first = this.poseKey === '';
        this.poseKey = key;
        this.onPose(pose, first);
      }
    }
    const said = branch.say?.[this.other];
    if (said && said.n !== this.heard) {
      this.heard = said.n;
      if (Math.abs(store.now() - said.at) < FRESH) this.onSignal(said);
    }
  }

  /** Я иду в клетку (или уже в ней) и занят вот этим. */
  sendPose(x: number, y: number, act: Act): void {
    const key = `${x},${y},${act}`;
    if (key === this.sent) return;
    this.sent = key;
    quiet(store.set('home/' + this.me, { x, y, act, at: store.now(), p: this.place } satisfies Pose));
  }

  /** Позвал в другое место: переезжаем оба. Свою новую клетку сцена запишет следом. */
  move(place: PlaceId): void {
    if (place === this.place) return;
    this.place = place;
    this.poseKey = this.sent = '';
    quiet(store.set('home/place', place));
  }

  /** Событие для второго телефона: поцелуй или облачко над головой. */
  say(k: Signal['k'], v?: string): void {
    const signal: Signal = { k, n: ++this.nonce, at: store.now() };
    if (v) signal.v = v;
    quiet(store.set('home/say/' + this.me, signal));
  }

  /** Поцеловал человечка, пока его хозяина нет дома: тот узнает, когда зайдёт. */
  kissAway(): void {
    if (!this.started) return;   // сколько поцелуев его уже ждёт, ещё не знаем: записали бы «1» поверх настоящего числа
    quiet(store.set('home/kisses/' + this.other, (Number(this.last.kisses?.[this.other]) || 0) + 1));
  }
}
