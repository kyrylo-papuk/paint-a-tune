// Кнопки дома поверх игры: кто дома, переезд между домиком и городской квартирой, выход обратно в картинку, «поцеловать», «в кровать» и облачка-эмоции.
// Это обычные кнопки страницы: текст остаётся чётким при любом масштабе, а с клавиатуры до них можно дойти Tab.
import bitsArt from '@/assets/home/bits.png';
import chibiA from '@/assets/home/chibi-a.png';
import chibiB from '@/assets/home/chibi-b.png';
import { t } from '@/core/i18n';
import { session } from '@/core/session';
import { read, write } from '@/core/storage';
import { bits, type PlaceId } from './data';
import './texts';
import './home.css';

/** Облачка, которые можно показать над собой: имя картинки и ключ подписи. */
export const EMOTES: readonly (readonly [string, string])[] = [
  ['heart', 'emoteHeart'], ['happy', 'emoteSmile'], ['star', 'emoteStar'], ['ask', 'emoteAsk'], ['zzz', 'emoteZzz'],
];
const HINT_KEY = 'home-hint-seen';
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

  constructor(host: HTMLElement) {
    const root = this.root = document.createElement('div');
    root.className = 'home-ui';
    root.hidden = true;
    root.innerHTML = `
      <div class="home-top"><span class="home-who" role="status"></span><span class="home-gap"></span><button type="button" class="home-btn home-go"><i></i><span></span></button><button type="button" class="home-btn home-exit"><i data-pic="frame"></i><span></span></button></div>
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

    const face = this.edge.querySelector<HTMLElement>('.home-face')!;
    face.style.backgroundImage = `url("${FACES[session.other]}")`;
    this.edge.setAttribute('aria-label', t('homeFind', { name: session.names[session.other] }));
    this.edge.onclick = () => this.onKiss();
    host.append(root);
  }

  show(): void {
    this.root.hidden = false;
    if (read(HINT_KEY)) return;
    this.hintEl.textContent = t('homeHint');
    this.hintEl.hidden = false;
    this.hintTimer = window.setTimeout(() => this.dropHint(), 12000);
  }

  hide(): void {
    this.root.hidden = true;
    this.dropHint(false);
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
