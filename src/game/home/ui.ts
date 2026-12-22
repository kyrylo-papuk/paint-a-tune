// Кнопки дома поверх игры: кто дома, переезд между домиком и городской квартирой, выход обратно в картинку, «поцеловать», «в кровать» и облачка-эмоции.
// Под ними — двое часов (у каждого своё время; нажми — откроется его расписание на сегодня) и музыка.
// Это обычные кнопки страницы: текст остаётся чётким при любом масштабе, а с клавиатуры до них можно дойти Tab.
import bitsArt from '@/assets/home/bits.png';
import chibiA from '@/assets/home/chibi-a.png';
import chibiB from '@/assets/home/chibi-b.png';
import { timeIn, zoneOf } from '@/core/clock';
import { t } from '@/core/i18n';
import { session, type Who } from '@/core/session';
import { store } from '@/core/store';
import { read, write } from '@/core/storage';
import { bits, type PlaceId } from './data';
import { createMusic, type Music } from './music';
import './texts';
import './home.css';

/** Облачка, которые можно показать над собой: имя картинки и ключ подписи. */
export const EMOTES: readonly (readonly [string, string])[] = [
  ['heart', 'emoteHeart'], ['happy', 'emoteSmile'], ['star', 'emoteStar'], ['ask', 'emoteAsk'], ['zzz', 'emoteZzz'],
];
const HINT_KEY = 'home-hint-seen', MUSIC_KEY = 'home-music';
const ICON = 2;   // во сколько раз увеличены пиксельные значки на кнопках
const SHEET_H = Math.max(...Object.values(bits).map(([, y, , h]) => y + h));   // высота листа мелочей в его точках
const FACES = { a: chibiA, b: chibiB };

export type Presence = 'on' | 'off' | 'night';

/** Пиксельный значок из общего листа мелочей: и облачка, и губы с кроватью — в одном стиле с квартирой. */
function paint(el: HTMLElement, name: string): void {
  const [x, , w, h] = bits[name];
  el.className = 'home-pic';
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = `width:${w * ICON}px;height:${h * ICON}px;background-image:url("${bitsArt}");background-position:${-x * ICON}px 0;background-size:auto ${SHEET_H * ICON}px`;
}

export class HomeUi {
  onExit: () => void = () => {};
  /** «поехали в другое место» */
  onTravel: () => void = () => {};
  onKiss: () => void = () => {};
  onBed: () => void = () => {};
  onEmote: (name: string) => void = () => {};
  /** нажали на часы: открыть расписание этого человека */
  onClock: (who: Who) => void = () => {};

  private readonly root: HTMLElement;
  private readonly who: HTMLElement;
  private readonly bed: HTMLButtonElement;
  private readonly bedLabel: HTMLElement;
  private readonly go: HTMLButtonElement;
  private readonly toastEl: HTMLElement;
  private readonly hintEl: HTMLElement;
  private readonly edge: HTMLButtonElement;
  private toastTimer = 0;
  private hintTimer = 0;
  private whoText = '';
  private seated: boolean | null = null;
  private edgePos = '';
  private readonly clocks: { who: Who; time: HTMLElement; el: HTMLElement }[] = [];
  private clockTimer = 0;
  private readonly music: Music;
  private readonly player: HTMLElement;
  private readonly musicBtn: HTMLButtonElement;
  /** музыка играла, когда ушли из дома: вернёмся — заиграет снова */
  private resume = false;

  constructor(host: HTMLElement) {
    const root = this.root = document.createElement('div');
    root.className = 'home-ui';
    root.hidden = true;
    root.innerHTML = `
      <div class="home-head">
        <div class="home-top"><span class="home-who" role="status"></span><span class="home-gap"></span><button type="button" class="home-btn home-go"><i></i><span></span></button><button type="button" class="home-btn home-exit"><i data-pic="frame"></i><span></span></button></div>
        <div class="home-time">
          <span class="home-clocks"></span>
          <button type="button" class="home-btn home-music" aria-haspopup="true" aria-expanded="false"><i class="home-eq" aria-hidden="true"><b></b><b></b><b></b></i><span class="home-lbl"></span></button>
          <div class="home-player" hidden>
            <p class="home-track"></p>
            <div class="home-player-row"><button type="button" class="home-btn" data-music="-1">‹‹</button><button type="button" class="home-btn home-play" data-music="play"></button><button type="button" class="home-btn" data-music="1">››</button></div>
            <label class="home-vol"><span></span><input type="range" min="0" max="100" step="1"></label>
          </div>
        </div>
      </div>
      <p class="home-toast" role="status" hidden></p>
      <button type="button" class="home-edge" hidden><i class="home-face"></i></button>
      <p class="home-hint" hidden></p>
      <div class="home-bar">
        <button type="button" class="home-btn" data-do="kiss"><i data-pic="kiss"></i><span class="home-lbl"></span></button>
        <button type="button" class="home-btn" data-do="bed"><i data-pic="bed"></i><span class="home-lbl"></span></button>
        <span class="home-emotes"></span>
      </div>`;
    const q = <E extends HTMLElement>(selector: string): E => root.querySelector<E>(selector)!;
    this.who = q('.home-who');
    this.toastEl = q('.home-toast');
    this.hintEl = q('.home-hint');
    this.edge = q<HTMLButtonElement>('.home-edge');
    const exit = q<HTMLButtonElement>('.home-exit'), kiss = q<HTMLButtonElement>('[data-do="kiss"]'), bed = q<HTMLButtonElement>('[data-do="bed"]');
    exit.lastElementChild!.textContent = t('homeLeave');
    exit.setAttribute('aria-label', t('homeLeave'));
    exit.onclick = () => this.onExit();
    this.go = q<HTMLButtonElement>('.home-go');
    this.go.onclick = () => this.onTravel();
    for (const el of root.querySelectorAll<HTMLElement>('[data-pic]')) paint(el, el.dataset.pic!);
    kiss.querySelector('.home-lbl')!.textContent = t('homeKiss');
    kiss.setAttribute('aria-label', t('homeKiss'));
    kiss.onclick = () => this.onKiss();
    this.bed = bed;
    this.bedLabel = bed.querySelector<HTMLElement>('.home-lbl')!;
    bed.onclick = () => this.onBed();
    this.setSeated(false);

    const emotes = q('.home-emotes');
    for (const [name, label] of EMOTES) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'home-btn home-emo';
      button.setAttribute('aria-label', t(label));
      button.title = t(label);
      const icon = document.createElement('i');
      paint(icon, name);
      button.append(icon);
      button.onclick = () => this.onEmote(name);
      emotes.append(button);
    }

    // часы: у каждого своё время — нажми, и откроется его расписание на сегодня
    const clockBox = q('.home-clocks');
    for (const who of ['a', 'b'] as const) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'home-btn home-clock' + (who === session.me ? ' is-me' : '');
      button.innerHTML = '<i class="home-face"></i><time></time>';
      button.querySelector<HTMLElement>('.home-face')!.style.backgroundImage = `url("${FACES[who]}")`;
      button.title = t('homeClock', { name: session.names[who] });
      button.onclick = () => this.onClock(who);
      clockBox.append(button);
      this.clocks.push({ who, time: button.querySelector('time')!, el: button });
    }

    // музыка: своя на каждом устройстве; что играло и как громко — запоминается
    let saved: { track?: string; vol?: number } = {};
    try { saved = JSON.parse(read(MUSIC_KEY) ?? '{}') ?? {}; } catch { /* испорченная запись — начинаем заново */ }
    const music = this.music = createMusic(typeof saved.vol === 'number' ? saved.vol : 0.6, saved.track);
    this.player = q('.home-player');
    this.musicBtn = q<HTMLButtonElement>('.home-music');
    const vol = this.player.querySelector<HTMLInputElement>('input')!, play = q<HTMLButtonElement>('.home-play');
    this.player.querySelector('.home-vol span')!.textContent = t('musicVolume');
    vol.setAttribute('aria-label', t('musicVolume'));
    vol.value = String(Math.round(music.volume * 100));
    const save = (): void => { write(MUSIC_KEY, JSON.stringify({ track: music.track.key, vol: music.volume })); };
    vol.oninput = () => { music.volume = Number(vol.value) / 100; };
    vol.onchange = save;
    this.musicBtn.onclick = () => this.openPlayer(this.player.hidden);
    for (const button of this.player.querySelectorAll<HTMLButtonElement>('[data-music]')) {
      const what = button.dataset.music!;
      if (what !== 'play') button.setAttribute('aria-label', t(what === '1' ? 'musicNext' : 'musicPrev'));
      button.onclick = () => {
        if (what === 'play') { if (music.playing) music.pause(); else music.play(); }
        else music.skip(Number(what) as 1 | -1);
      };
    }
    music.onChange = () => {
      const name = t('music_' + music.track.key);
      this.player.querySelector('.home-track')!.textContent = '♪ ' + name;
      this.musicBtn.querySelector('.home-lbl')!.textContent = name;
      this.musicBtn.setAttribute('aria-label', `${t('music')}: ${name}`);
      this.musicBtn.classList.toggle('is-on', music.playing);
      play.textContent = music.playing ? '❚❚' : '▶\uFE0E';
      play.setAttribute('aria-label', t(music.playing ? 'musicPause' : 'musicPlay'));
      save();
    };
    music.onChange();
    // нажали мимо плеера — он закрывается; Esc тоже
    document.addEventListener('pointerdown', e => { if (!this.player.hidden && !(e.target as Element).closest('.home-player, .home-music')) this.openPlayer(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !this.player.hidden) this.openPlayer(false); });

    const face = this.edge.querySelector<HTMLElement>('.home-face')!;
    face.style.backgroundImage = `url("${FACES[session.other]}")`;
    this.edge.setAttribute('aria-label', t('homeFind', { name: session.names[session.other] }));
    this.edge.onclick = () => this.onKiss();
    host.append(root);
  }

  show(): void {
    this.root.hidden = false;
    this.tickClocks();
    this.clockTimer = window.setInterval(() => this.tickClocks(), 15_000);
    if (this.resume) this.music.play();
    if (read(HINT_KEY)) return;
    this.hintEl.textContent = t('homeHint');
    this.hintEl.hidden = false;
    this.hintTimer = window.setTimeout(() => this.dropHint(), 12000);
  }

  hide(): void {
    this.root.hidden = true;
    this.dropHint(false);
    clearInterval(this.clockTimer);
    this.openPlayer(false);
    this.resume = this.music.playing;   // из дома ушли — музыка остаётся в доме
    this.music.pause();
  }

  private tickClocks(): void {
    const now = store.now();
    for (const clock of this.clocks) {
      const time = timeIn(zoneOf(clock.who), now), hour = Math.floor(time.minutes / 60);
      clock.time.textContent = time.hm;
      clock.el.classList.toggle('is-night', hour >= 23 || hour < 7);
      clock.el.setAttribute('aria-label', t('homeClock', { name: session.names[clock.who] }) + ' · ' + time.hm);
    }
  }

  private openPlayer(open: boolean): void {
    this.player.hidden = !open;
    this.musicBtn.setAttribute('aria-expanded', String(open));
  }

  /** Человек начал ходить сам — подсказка больше не нужна. */
  dropHint(seen = true): void {
    if (this.hintEl.hidden) return;
    clearTimeout(this.hintTimer);
    this.hintEl.hidden = true;
    if (seen) write(HINT_KEY, '1');
  }

  /** Табличка «кто дома»: второй здесь, его нет или у него ночь. */
  setPresence(text: string, state: Presence): void {
    if (text === this.whoText) return;
    this.whoText = text;
    this.who.textContent = text;
    this.who.dataset.state = state;
  }

  /** Кнопка «в кровать» становится «встать», когда мы где-то устроились: лежим, сидим, стоим под душем. */
  setSeated(seated: boolean): void {
    if (seated === this.seated) return;
    this.seated = seated;
    const label = t(seated ? 'homeUp' : 'homeBed');
    this.bedLabel.textContent = label;
    this.bed.setAttribute('aria-label', label);
    this.bed.classList.toggle('is-on', seated);   // на телефоне подписи нет — видно по самой кнопке, что сейчас не стоим
  }

  /** Где мы сейчас: кнопка переезда зовёт в другое место. */
  setPlace(place: PlaceId): void {
    this.music.setPlace(place);   // у каждого места своя музыка
    const label = t(place === 'village' ? 'homeToCity' : 'homeToVillage');
    paint(this.go.firstElementChild as HTMLElement, place === 'village' ? 'city' : 'house');
    this.go.lastElementChild!.textContent = label;
    this.go.setAttribute('aria-label', label);
  }

  /** Пока едем, кнопка переезда не нажимается. */
  setTravelling(on: boolean): void { this.go.disabled = on; }

  toast(text: string): void {
    clearTimeout(this.toastTimer);
    this.toastEl.textContent = text;
    this.toastEl.hidden = false;
    this.toastTimer = window.setTimeout(() => { this.toastEl.hidden = true; }, 5200);
  }

  /** Второй человечек за краем экрана: у этого края появляется его лицо — нажми, и твой пойдёт к нему. null — он виден и так. */
  pointTo(at: { x: number; y: number } | null): void {
    const pos = at ? `translate(${Math.round(at.x)}px,${Math.round(at.y)}px)` : '';
    if (pos === this.edgePos) return;
    this.edgePos = pos;
    this.edge.hidden = !at;
    if (at) this.edge.style.transform = pos + ' translate(-50%,-50%)';
  }
}
