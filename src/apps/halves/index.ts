// «Две половинки»: одна картинка из двух фото. Левую половину снимает он, правую — она, каждый у себя; когда обе на месте, они сходятся в одну.
import './halves.css';
import './texts';
import { t, translate } from '@/core/i18n';
import { newId } from '@/core/ids';
import { session, type Who } from '@/core/session';
import { store, type Data } from '@/core/store';
import { canShoot, openCamera } from './camera';
import { openCropper } from './cropper';
import { createModalHost } from './dialog';
import { btn, el, ICON } from './dom';
import { isPicture } from './image';
import {
  addChallenge, cleanTitle, deleteChallenge, dropBlob, isWhole, putHalf, readHalves, removeHalf, SIDES, TITLE_MAX,
  type Challenge, type Halves, type Pair,
} from './model';
import { openViewer } from './viewer';

interface Card {
  el: HTMLElement;
  name: HTMLElement;
  hint: HTMLElement;
  frame: HTMLElement;
  open: HTMLButtonElement;
  seal: HTMLElement;
  slots: Record<Who, HTMLElement>;
  /** что сейчас нарисовано в каждой половине: id картинки или '' — пусто; ключа нет — ещё не рисовали */
  shown: Partial<Record<Who, string>>;
  title: string;
  whole: boolean | null;
}

const MARKUP = `
  <div class="hv-scroll">
    <div class="hv-page">
      <header class="hv-head">
        <div><p class="hv-intro" data-i18n="halvesIntro"></p><p class="hv-sub"></p></div>
        <p class="hv-count" hidden></p>
      </header>
      <p class="hv-note" data-i18n="loading"></p>
      <div class="hv-grid" hidden></div>
    </div>
  </div>
  <input class="hv-file" type="file" accept="image/*" tabindex="-1" aria-hidden="true">
  <p class="hv-toast" role="status"></p>`;
const OWN_MARKUP = `
  <h3 class="hv-title" data-i18n="halvesOwnTitle"></h3>
  <p class="hv-hint" data-i18n="halvesOwnSub"></p>
  <div class="hv-own-row">
    <input class="hv-own-input" type="text" maxlength="${TITLE_MAX}" autocomplete="off" enterkeyhint="done" data-i18n-ph="halvesOwnPh" data-i18n-label="halvesOwnLabel">
    <button type="submit" class="btn-red" data-i18n="halvesOwnBtn"></button>
  </div>`;

/** Число из id задания: у каждой карточки скотч приклеен чуть по-своему, но всегда одинаково. */
function hash(text: string): number {
  let sum = 0;
  for (const char of text) sum = (sum * 31 + char.charCodeAt(0)) | 0;
  return Math.abs(sum);
}

export function mount(root: HTMLElement): () => void {
  const me = session.me, other = session.other, names = session.names;
  const cards = new Map<string, Card>(), timers = new Set<number>(), links = new Map<string, number>();
  let alive = true, state: Halves | null = null, picking: string | null = null, reveal: string | null = null, toastTimer = 0;

  root.innerHTML = MARKUP;
  const $ = <T extends HTMLElement>(selector: string): T => root.querySelector<T>(selector)!;
  const scroller = $('.hv-scroll'), grid = $('.hv-grid'), note = $('.hv-note'), count = $('.hv-count');
  const file = $<HTMLInputElement>('.hv-file'), toastEl = $('.hv-toast');
  const own = el('form', 'hv-card hv-own');
  own.innerHTML = OWN_MARKUP;
  grid.append(own);
  translate(root);
  $('.hv-sub').textContent = t('halvesSub', { a: names.a, b: names.b });
  const input = $<HTMLInputElement>('.hv-own-input');

  const host = createModalHost(root, scroller);
  const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const find = (id: string): Challenge | undefined => state?.challenges.find(c => c.id === id);
  const later = (fn: () => void, ms: number): void => {
    const timer = window.setTimeout(() => { timers.delete(timer); fn(); }, ms);
    timers.add(timer);
  };
  function toast(text: string): void {
    if (!alive) return;
    toastEl.textContent = text;
    toastEl.classList.add('is-on');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('is-on'), 3200);
  }
  const oops = (err: unknown): void => {
    console.warn(err);
    toast(t('halvesFailed'));
  };

  // ---------- фото в карточках ----------
  // грузим, когда карточка подъезжает к видимой части: в общей базе каждая картинка — отдельный поход в сеть
  const io = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      io.unobserve(entry.target);
      void showPhoto(entry.target as HTMLElement);
    }
  }, { root: scroller, rootMargin: '300px 0px' });

  async function showPhoto(photo: HTMLElement): Promise<void> {
    const blob = photo.dataset.blob ?? '', img = photo.querySelector('img')!;
    const failed = (): void => {
      photo.classList.remove('is-loading');
      photo.classList.add('is-failed');
      if (photo.querySelector('.hv-retry')) return;
      const retry = btn('hv-retry', `${t('halvesLoadFailed')} · ${t('halvesRetry')}`);
      retry.onclick = () => {
        retry.remove();
        photo.classList.replace('is-failed', 'is-loading');
        void showPhoto(photo);
      };
      photo.append(retry);
    };
    let url: string | null = null;
    try { url = await store.getBlob(blob); } catch (err) { console.warn(err); }
    if (!alive || photo.dataset.blob !== blob) return; // пока грузили, половинку заменили или окно закрыли
    if (!isPicture(url)) return failed();
    img.onload = () => {
      photo.classList.remove('is-loading', 'is-failed');
      photo.querySelector('.hv-retry')?.remove();
    };
    img.onerror = failed;
    img.src = url;
  }

  function drawSlot(card: Card, ch: Challenge, who: Who, blob: string): void {
    const slot = card.slots[who], old = slot.querySelector<HTMLElement>('.hv-photo');
    slot.classList.toggle('is-filled', !!blob);
    if (blob && old) {
      // половинку заменили: прежнее фото висит, пока не загрузится новое, — рамка не мигает пустотой
      old.dataset.blob = blob;
      io.unobserve(old);
      io.observe(old);
      return;
    }
    if (old) io.unobserve(old);
    slot.replaceChildren();
    if (blob) {
      const photo = el('div', 'hv-photo is-loading'), img = new Image();
      photo.dataset.blob = blob;
      img.alt = t('halvesHalfOf', { name: names[who] });
      img.draggable = false;
      photo.append(img);
      slot.append(photo);
      if (who === me) {
        const edit = btn('hv-edit', undefined, t('halvesEdit', { title: ch.title }));
        edit.innerHTML = `<i>${ICON.pencil}</i>`;
        edit.onclick = () => openMenu(ch.id);
        slot.append(edit);
      }
      io.observe(photo);
    } else if (who === me) {
      const add = btn('hv-add', undefined, t('halvesAddFor', { title: ch.title }));
      add.append(el('span', 'hv-plus', '+'), el('span', 'hv-add-text', t('halvesAdd')));
      add.onclick = () => pick(ch.id);
      slot.append(add);
    } else {
      const wait = el('div', 'hv-wait');
      wait.append(el('span', 'hv-wait-name', names[who]), el('span', 'hv-wait-text', t('halvesWaiting')));
      slot.append(wait);
    }
  }

  // ---------- карточки ----------
  function makeCard(ch: Challenge): Card {
    const box = el('article', 'hv-card'), head = el('header', 'hv-card-head'), title = el('h3', 'hv-title');
    const emoji = el('span', 'hv-emoji', ch.emoji), name = el('span'), hint = el('p', 'hv-hint');
    const frame = el('div', 'hv-frame'), slots = { a: el('div', 'hv-slot hv-slot-a'), b: el('div', 'hv-slot hv-slot-b') };
    const open = btn('hv-open'), seal = el('span', 'hv-seal');
    emoji.setAttribute('aria-hidden', 'true');
    title.append(emoji, name);
    head.append(title);
    if (ch.by === me) { // своё задание может убрать только тот, кто его придумал
      const del = btn('hv-del', '🗑', t('halvesDel', { title: ch.title }));
      del.onclick = () => askDelete(ch.id);
      head.append(del);
    }
    slots[me].classList.add('is-mine');
    open.hidden = seal.hidden = true;
    open.onclick = () => view(ch.id);
    seal.innerHTML = ICON.heart;
    seal.setAttribute('role', 'img');
    seal.setAttribute('aria-label', t('halvesWhole'));
    frame.append(slots.a, slots.b, el('i', 'hv-seam'), open, seal);
    box.append(head, hint, frame);
    const n = hash(ch.id);
    box.style.setProperty('--tape-turn', `${n % 9 - 4}deg`);
    box.style.setProperty('--tape-shift', `${(n >> 4) % 41 - 20}px`);
    box.dataset.tape = String(n % 3);
    return { el: box, name, hint, frame, open, seal, slots, shown: {}, title: '', whole: null };
  }

  function updateCard(card: Card, ch: Challenge, pair: Pair | undefined): void {
    if (card.title !== ch.title) {
      card.title = ch.title;
      card.name.textContent = ch.title;
      card.open.setAttribute('aria-label', t('halvesOpen', { title: ch.title }));
      card.shown = {}; // подписи кнопок в половинках тоже называют задание
    }
    card.hint.textContent = ch.hint;
    for (const who of SIDES) {
      const blob = pair?.[who]?.blob ?? '';
      if (card.shown[who] === blob) continue;
      card.shown[who] = blob;
      drawSlot(card, ch, who, blob);
    }
    const whole = isWhole(pair);
    if (card.whole === whole) return;
    if (card.whole === false && whole) { // сошлись прямо на глазах: половинки съезжаются, сверху ложится печать
      card.frame.classList.add('just-joined');
      later(() => card.frame.classList.remove('just-joined'), 1500);
    }
    card.whole = whole;
    card.frame.classList.toggle('is-whole', whole);
    card.open.hidden = card.seal.hidden = !whole;
  }

  /** Данные меняются часто и не только наши, поэтому карточки не пересоздаём: правим лишь то, что изменилось, — фото не мигают, недописанное название не пропадает. */
  function render(data: Data): void {
    if (!alive) return;
    const first = !state, next = readHalves(data), seen = new Set<string>();
    state = next;
    let cursor: Element | null = grid.firstElementChild, done = 0;
    for (const ch of next.challenges) {
      seen.add(ch.id);
      let card = cards.get(ch.id);
      if (!card) cards.set(ch.id, card = makeCard(ch));
      if (card.el === cursor) cursor = cursor.nextElementSibling;
      else grid.insertBefore(card.el, cursor);
      updateCard(card, ch, next.pics[ch.id]);
      if (card.whole) done++;
    }
    for (const [id, card] of cards) {
      if (seen.has(id)) continue;
      for (const photo of card.el.querySelectorAll('.hv-photo')) io.unobserve(photo);
      card.el.remove();
      cards.delete(id);
    }
    count.textContent = t('halvesCount', { n: done, total: next.challenges.length });
    count.hidden = !done;
    if (first) {
      note.hidden = true;
      grid.hidden = false;
    }
    const fresh = reveal && cards.get(reveal);
    if (fresh) { // только что добавленное задание — показать, куда оно встало
      reveal = null;
      fresh.el.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
    }
    host.sync(next);
  }

  // ---------- моя половинка: снять или выбрать фото, подогнать, сохранить ----------
  /** Сразу камера — сняться можно тут же; из неё же есть ход в галерею. Нет у страницы камеры — сразу галерея. */
  function pick(id: string): void {
    const ch = find(id);
    if (!ch || !state) return;
    if (!canShoot()) return browse(id);
    openCamera(host, state, {
      challenge: ch, me, other, partner: names[other],
      shot: photo => fit(id, photo),
      browse: () => browse(id),
      gone: () => toast(t('halvesGone')),
    });
  }
  function browse(id: string): void {
    picking = id;
    file.value = ''; // иначе повторный выбор того же файла не даст события
    file.click();
  }
  file.onchange = () => {
    const photo = file.files?.[0], id = picking;
    picking = null;
    if (photo && id) fit(id, photo);
  };
  /** Снимок или фото из галереи — в рамку: подвинуть к внутреннему краю и сохранить. */
  function fit(id: string, photo: Blob): void {
    const ch = find(id);
    if (!ch || !state) return;
    openCropper(host, state, {
      challenge: ch, me, other, partner: names[other], file: photo,
      save: (dataUrl, cancelled) => saveMine(ch.id, dataUrl, cancelled),
      failed: () => toast(t('halvesOpenFailed')),
      gone: () => toast(t('halvesGone')),
    });
  }

  async function saveMine(id: string, dataUrl: string, cancelled: () => boolean): Promise<void> {
    const blob = await store.putBlob(dataUrl);
    // пока картинка уходила в базу, могли нажать «отмена» или удалить задание — тогда она никому не нужна
    if (cancelled() || !find(id)) return dropBlob(blob);
    const old = state?.pics[id]?.[me];
    try {
      await putHalf(id, blob);
    } catch (err) {
      dropBlob(blob);
      throw err;
    }
    if (old && old.blob !== blob) dropBlob(old.blob); // прежняя картинка — только теперь, когда на неё никто не ссылается
    toast(t(state?.pics[id]?.[other] ? 'halvesJoined' : 'halvesSaved'));
  }

  // ---------- окошки ----------
  function ask(text: string, okText: string, valid: (next: Halves) => boolean, onOk: () => void): void {
    const modal = host.open({ label: text, className: 'hv-modal-ask', sync: next => { if (!valid(next)) modal.close(); } });
    const sheet = el('div', 'hv-sheet hv-ask'), actions = el('div', 'hv-actions');
    const no = btn('btn-soft', t('halvesCancel')), yes = btn('btn-red', okText);
    no.onclick = () => modal.close();
    yes.onclick = () => {
      modal.close();
      onOk();
    };
    actions.append(no, yes);
    sheet.append(el('p', 'hv-ask-text', text), actions);
    modal.el.append(sheet);
    no.focus({ preventScroll: true }); // под Enter по умолчанию — безопасная кнопка
  }

  /** Моя половинка уже есть: заменить или убрать. Чужую трогать нельзя — к ней это окошко не открывается. */
  function openMenu(id: string): void {
    const ch = find(id);
    if (!ch || !state?.pics[id]?.[me]) return;
    const stillMine = (next: Halves): boolean => !!next.pics[id]?.[me];
    const modal = host.open({ label: t('halvesMine'), className: 'hv-modal-menu', sync: next => { if (!stillMine(next)) modal.close(); } });
    const sheet = el('div', 'hv-sheet hv-menu');
    const replace = btn('btn-red', t('halvesReplace')), remove = btn('btn-soft hv-danger', t('halvesRemove')), cancel = btn('hv-plain', t('halvesCancel'));
    replace.onclick = () => {
      modal.close();
      pick(id);
    };
    remove.onclick = () => ask(t('halvesRemoveAsk'), t('halvesRemove'), stillMine, () => {
      const pic = state?.pics[id]?.[me];
      if (pic) removeHalf(id, pic).catch(oops);
    });
    cancel.onclick = () => modal.close();
    sheet.append(el('h3', 'hv-sheet-title', t('halvesMine')), el('p', 'hv-sheet-sub', `${ch.emoji} ${ch.title}`), replace, remove, cancel);
    modal.el.append(sheet);
    replace.focus({ preventScroll: true });
  }

  function askDelete(id: string): void {
    const ch = find(id);
    if (ch?.by !== me) return;
    ask(t('halvesDelAsk', { title: ch.title }), t('halvesDelete'), next => next.challenges.some(c => c.id === id), () => {
      deleteChallenge(id, state?.pics[id]).catch(oops);
    });
  }

  function view(id: string): void {
    const ch = find(id);
    if (ch && state) openViewer(host, state, { challenge: ch, names, change: () => openMenu(id), download });
  }

  function download(blob: Blob, name: string): void {
    const url = URL.createObjectURL(blob), link = el('a');
    link.href = url;
    link.download = name;
    link.hidden = true;
    root.append(link);
    link.click();
    link.remove();
    // отзывать адрес сразу нельзя: браузер ещё читает по нему файл
    links.set(url, window.setTimeout(() => {
      links.delete(url);
      URL.revokeObjectURL(url);
    }, 60_000));
  }

  // ---------- своё задание ----------
  own.onsubmit = e => {
    e.preventDefault();
    const title = cleanTitle(input.value);
    if (!title) return input.focus();
    const id = newId();
    input.value = '';
    reveal = id;
    addChallenge(id, title).catch(err => {
      oops(err);
      if (alive && !input.value) input.value = title; // не заставляем печатать заново
    });
  };

  const off = store.on(render);
  return () => {
    alive = false;
    off();
    host.destroy();
    io.disconnect();
    window.clearTimeout(toastTimer);
    for (const timer of timers) window.clearTimeout(timer);
    for (const [url, timer] of links) {
      window.clearTimeout(timer);
      URL.revokeObjectURL(url);
    }
    root.replaceChildren();
  };
}
