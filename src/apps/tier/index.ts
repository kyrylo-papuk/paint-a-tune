// Тир-лист интересов: каждый раскладывает карточки по 5 уровням и жмёт «配对»
import './tier.css';
import { addText, lang, t, translate } from '@/core/i18n';
import { newId } from '@/core/ids';
import { session, type Who } from '@/core/session';
import { read, write } from '@/core/storage';
import { store, type Data } from '@/core/store';
import { mountCollage } from '@/features/photos';

// [id, эмодзи, 中文, English]
const ACTS: [id: string, emoji: string, zh: string, en: string][] = [
  ['camping', '⛺', '露营', 'Camping'], ['travel', '✈️', '旅行', 'Travel'],
  ['tea', '🍵', '茶道', 'Tea ceremony'], ['pottery', '🏺', '陶艺', 'Pottery'],
  ['hiking', '🥾', '徒步', 'Hiking'], ['cooking', '🍳', '一起做饭', 'Cooking together'],
  ['movies', '🎬', '电影之夜', 'Movie night'], ['karaoke', '🎤', 'KTV', 'Karaoke'],
  ['museum', '🏛️', '博物馆', 'Museums'], ['beach', '🏖️', '海边', 'Beach'],
  ['boardgames', '🎲', '桌游', 'Board games'], ['videogames', '🎮', '电子游戏', 'Video games'],
  ['photo', '📷', '摄影', 'Photography'], ['picnic', '🧺', '野餐', 'Picnic'],
  ['cycling', '🚲', '骑行', 'Cycling'], ['swimming', '🏊', '游泳', 'Swimming'],
  ['dancing', '💃', '跳舞', 'Dancing'], ['concerts', '🎶', '演唱会', 'Concerts'],
  ['painting', '🎨', '画画', 'Painting'], ['reading', '📚', '一起看书', 'Reading together'],
  ['calligraphy', '🖌️', '书法', 'Calligraphy'], ['spa', '💆', '按摩 SPA', 'Spa & massage'],
  ['themepark', '🎢', '游乐园', 'Theme park'], ['skiing', '⛷️', '滑雪', 'Skiing'],
  ['stars', '🌌', '看星星', 'Stargazing'], ['baking', '🧁', '烘焙', 'Baking'],
  ['yoga', '🧘', '瑜伽', 'Yoga'], ['nightmarket', '🍢', '夜市小吃', 'Night market food'],
  ['shopping', '🛍️', '逛街', 'Shopping'], ['roadtrip', '🚗', '自驾游', 'Road trip'],
];
const TIERS: [bg: string, fg: string][] = [ // фон, цвет текста
  ['#e0474c', '#fff'], ['#f0884a', '#fff'], ['#f2c94c', '#2b2320'], ['#7bc47f', '#fff'], ['#8a94a6', '#fff'],
];
const SHOW_OTHER_KEY = 'courtyard-show-other';

// словарь у всех окон комнаты общий, поэтому каждый ключ начинается с tier
addText({
  zh: {
    tierTitle: '兴趣榜',
    tierRules: '规则：把所有卡片拖到对应的等级里，然后点「配对」。',
    tier0: '超爱！', tier1: '喜欢', tier2: '无所谓', tier3: '你想的话', tier4: '不要！',
    tierMatch: '💞 配对', tierShowOther: '👀 看 {name} 的', tierHideOther: '收起 {name} 的',
    tierListOf: '{name} 的榜单', tierPool: '待选卡片：{n}', tierAddPh: '添加自己的卡片',
    tierLeft: '还有 {n} 张卡片没放好哦', tierNotStarted: '{name} 还没开始排～', tierTheirPool: '{name} 还有 {n} 张没放',
    tierMatchSub: '完美！你们简直是天生一对 💕', tierYay: '好耶！', tierDel: '删除',
  },
  en: {
    tierTitle: 'Interest tier list',
    tierRules: 'Rules: drag every card into a tier, then press Match.',
    tier0: 'LOVE IT!', tier1: 'Like it', tier2: "Don't mind", tier3: 'If you want', tier4: 'NO!',
    tierMatch: '💞 Match', tierShowOther: "👀 See {name}'s", tierHideOther: "Hide {name}'s",
    tierListOf: "{name}'s list", tierPool: 'Cards to place: {n}', tierAddPh: 'Add your own card',
    tierLeft: '{n} cards left to place', tierNotStarted: "{name} hasn't started yet", tierTheirPool: '{name} has {n} cards left',
    tierMatchSub: 'Perfect! You two are made for each other 💕', tierYay: 'Yay!', tierDel: 'Delete',
  },
});

const MARKUP = `
  <div class="tier-scroll">
    <div class="tier-page">
      <header class="tier-head">
        <h3 data-i18n="tierTitle"></h3>
        <p class="rules" data-i18n="tierRules"></p>
      </header>

      <div class="boards" hidden>
        <section class="board mine">
          <div class="board-head">
            <h4 class="mine-title"></h4>
            <div class="acts">
              <button type="button" class="btn-soft toggle"></button>
              <button type="button" class="btn-red match" data-i18n="tierMatch"></button>
            </div>
          </div>
          <div class="tiers mine-tiers"></div>
          <div class="pool-wrap">
            <div class="pool-head">
              <span class="pool-title"></span>
              <form class="add-form">
                <input class="new-card" maxlength="24" data-i18n-ph="tierAddPh" data-i18n-label="tierAddPh" autocomplete="off">
                <button type="submit" class="btn-soft" data-i18n-label="tierAddPh">＋</button>
              </form>
            </div>
            <div class="drop pool" data-tier=""></div>
          </div>
        </section>

        <section class="board theirs" hidden>
          <div class="board-head"><h4 class="their-title"></h4></div>
          <div class="tiers their-tiers"></div>
          <p class="their-note"></p>
        </section>
      </div>
    </div>
  </div>

  <div class="app-modal match-modal" hidden>
    <div class="match-card" role="dialog" aria-modal="true" aria-label="MATCH 100%">
      <div class="hearts" aria-hidden="true"><span>💗</span><span>💞</span><span>💖</span><span>💕</span><span>💘</span></div>
      <h3>MATCH 100%</h3>
      <p data-i18n="tierMatchSub"></p>
      <button type="button" class="btn-red yay" data-i18n="tierYay"></button>
    </div>
  </div>
  <div class="toast" role="status" hidden></div>`;

interface Card { id: string; emoji: string; name: string; custom: boolean; tier: number | null; at: number }
interface Drag { pointer: number; id: string; card: HTMLElement; ghost: HTMLElement; dx: number; dy: number; over: HTMLElement | null }

const { me, other, names } = session;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

// ---------- карточки человека ----------

// в базе: tiers/<кто>/placed/<id карточки> = { t: уровень 0–4, at }, tiers/<кто>/custom/<id> = { name, at }, tiers/<кто>/matchedAt
function cardsOf(data: Data, p: Who): Card[] {
  const mine = data.tiers?.[p] || {};
  const builtin = ACTS.map(([id, emoji, zh, en]) => ({ id, emoji, name: lang === 'zh' ? zh : en, custom: false }));
  const custom = Object.entries<{ name?: unknown; at?: number }>(mine.custom || {})
    .sort((a, b) => (a[1].at || 0) - (b[1].at || 0))
    .map(([id, c]) => ({ id, emoji: '⭐', name: String(c.name || '').slice(0, 24), custom: true }));
  const placed = mine.placed || {};
  return [...builtin, ...custom].map(c => {
    const pl = placed[c.id];
    const tier = pl && Number.isInteger(pl.t) && pl.t >= 0 && pl.t < 5 ? pl.t : null;
    return { ...c, tier, at: pl?.at || 0 };
  });
}

function cardEl(c: Card, editable: boolean): HTMLElement {
  const e = el('div', 'card');
  e.dataset.id = c.id;
  e.append(el('span', '', c.emoji), el('span', '', c.name));
  if (editable && c.custom) {
    const x = el('button', 'x', '✕');
    x.type = 'button';
    x.title = t('tierDel');
    x.setAttribute('aria-label', t('tierDel'));
    x.onclick = () => {
      void store.set(`tiers/${me}/custom/${c.id}`, null);
      void store.set(`tiers/${me}/placed/${c.id}`, null);
    };
    e.append(x);
  }
  return e;
}

function tiersEl(cards: Card[], editable: boolean): DocumentFragment {
  const wrap = document.createDocumentFragment();
  TIERS.forEach(([bg, fg], i) => {
    const row = el('div', 'tier');
    const label = el('div', 'tier-label', t('tier' + i));
    label.style.setProperty('--tc', bg);
    label.style.setProperty('--tt', fg);
    const drop = el('div', 'drop');
    drop.dataset.tier = String(i);
    cards.filter(c => c.tier === i).sort((a, b) => a.at - b.at).forEach(c => drop.append(cardEl(c, editable)));
    row.append(label, drop);
    wrap.append(row);
  });
  return wrap;
}

export function mount(root: HTMLElement): () => void {
  root.innerHTML = MARKUP;
  translate(root);
  const $ = <T extends HTMLElement = HTMLElement>(sel: string): T => root.querySelector<T>(sel)!;
  const boards = $('.boards'), mine = $('.mine'), theirs = $('.theirs'), pool = $('.pool');
  const toggle = $('.toggle'), newCard = $<HTMLInputElement>('.new-card');
  const matchBtn = $('.match'), matchModal = $('.match-modal'), toastEl = $('.toast');
  $('.mine-title').textContent = t('tierListOf', { name: names[me] });
  $('.their-title').textContent = t('tierListOf', { name: names[other] });
  const stopCollage = mountCollage(root);
  const off = new AbortController(), { signal } = off; // снимает слушатели с window и document при закрытии окна
  let data: Data = {};

  // ---------- отрисовка ----------

  let showOther = read(SHOW_OTHER_KEY) === '1';

  function render(): void {
    const cards = cardsOf(data, me), left = cards.filter(c => c.tier === null);
    $('.mine-tiers').replaceChildren(tiersEl(cards, true));
    pool.replaceChildren(...left.map(c => cardEl(c, true)));
    $('.pool-title').textContent = t('tierPool', { n: left.length });

    toggle.textContent = t(showOther ? 'tierHideOther' : 'tierShowOther', { name: names[other] });
    theirs.hidden = !showOther;
    boards.classList.toggle('two', showOther);
    if (showOther) {
      const their = cardsOf(data, other), n = their.filter(c => c.tier === null).length;
      $('.their-tiers').replaceChildren(tiersEl(their, false));
      $('.their-note').textContent = n === their.length
        ? t('tierNotStarted', { name: names[other] })
        : n ? t('tierTheirPool', { name: names[other], n }) : '';
    }
  }

  toggle.onclick = () => {
    showOther = !showOther;
    write(SHOW_OTHER_KEY, showOther ? '1' : '0');
    render();
  };

  // ---------- перетаскивание (мышь и палец) ----------

  let drag: Drag | null = null, pending = false;

  mine.addEventListener('pointerdown', e => {
    const target = e.target as Element, card = target.closest<HTMLElement>('.card');
    if (!card || drag || target.closest('button') || e.button > 0) return; // второй палец первую карточку не перебивает
    e.preventDefault();
    const r = card.getBoundingClientRect(), box = root.getBoundingClientRect();
    const ghost = card.cloneNode(true) as HTMLElement;
    ghost.classList.add('ghost');
    ghost.style.width = r.width + 'px';
    root.append(ghost);
    card.classList.add('dragging');
    // призрак лежит в коробке окна, поэтому его место считаем от её угла, а не от угла экрана
    drag = { pointer: e.pointerId, id: card.dataset.id!, card, ghost, dx: e.clientX - r.left + box.left, dy: e.clientY - r.top + box.top, over: null };
    moveDrag(drag, e);
  });

  function zoneAt(x: number, y: number): HTMLElement | null {
    const zone = document.elementFromPoint(x, y)?.closest<HTMLElement>('.drop');
    return zone && mine.contains(zone) ? zone : null;
  }

  function moveDrag(d: Drag, e: PointerEvent): void {
    d.ghost.style.translate = `${e.clientX - d.dx}px ${e.clientY - d.dy}px`;
    const zone = zoneAt(e.clientX, e.clientY);
    if (zone !== d.over) {
      d.over?.classList.remove('over');
      zone?.classList.add('over');
      d.over = zone;
    }
  }

  addEventListener('pointermove', e => { if (drag && e.pointerId === drag.pointer) moveDrag(drag, e); }, { signal });

  function endDrag(e: PointerEvent, cancel: boolean): void {
    if (!drag || e.pointerId !== drag.pointer) return;
    const { id, card, ghost, over } = drag;
    ghost.remove();
    card.classList.remove('dragging');
    over?.classList.remove('over');
    drag = null;
    const zone = cancel ? null : zoneAt(e.clientX, e.clientY);
    if (zone) {
      const tier = zone.dataset.tier === '' ? null : Number(zone.dataset.tier);
      void store.set(`tiers/${me}/placed/${id}`, tier === null ? null : { t: tier, at: Date.now() });
    }
    if (pending) { pending = false; render(); }
  }
  addEventListener('pointerup', e => endDrag(e, false), { signal });
  addEventListener('pointercancel', e => endDrag(e, true), { signal });

  // ---------- свои карточки ----------

  $<HTMLFormElement>('.add-form').onsubmit = e => {
    e.preventDefault();
    const name = newCard.value.trim();
    if (!name) return;
    newCard.value = '';
    void store.set(`tiers/${me}/custom/c${newId()}`, { name, at: Date.now() });
  };

  // ---------- MATCH ----------

  let toastTimer = 0;
  function toast(text: string): void {
    toastEl.textContent = text;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { toastEl.hidden = true; }, 2600);
  }

  matchBtn.onclick = () => {
    const left = cardsOf(data, me).filter(c => c.tier === null).length;
    if (left) return toast(t('tierLeft', { n: left }));
    matchModal.hidden = false; // результат всегда идеальный 💞
    $('.yay').focus();
    void store.set(`tiers/${me}/matchedAt`, Date.now());
  };
  const closeMatch = (): void => {
    const focused = matchModal.contains(document.activeElement);
    matchModal.hidden = true;
    if (focused) matchBtn.focus(); // иначе фокус пропал бы вместе с окошком
  };
  $('.yay').onclick = closeMatch;
  matchModal.onclick = e => { if (e.target === matchModal) closeMatch(); };
  // на document, а не на window: успеть раньше комнаты, которая по Esc закрывает всё окно
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || matchModal.hidden) return;
    e.preventDefault();
    closeMatch();
  }, { signal });

  // ---------- старт ----------

  const unsubscribe = store.on(d => {
    data = d;
    boards.hidden = false; // до первых данных списки не показываем: иначе все карточки мелькнули бы неразложенными
    if (drag) pending = true; // не ломаем карточку под пальцем — дорисуем после
    else render();
  });

  return () => {
    unsubscribe();
    off.abort();
    clearTimeout(toastTimer);
    stopCollage();
  };
}
