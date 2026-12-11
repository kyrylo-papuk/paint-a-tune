// Письма мышонку. «Сейчас» — зимнее письмо на бумаге с зайчиком (сцену за ним рисует winter.ts),
// «тогда» — первое письмо: стих на 3D-листе рисовой бумаги и летящие объёмные фонарики (lanterns.ts).
import { addText, t, translate } from '@/core/i18n';
import { session, type Who } from '@/core/session';
import { store } from '@/core/store';
import { createLanterns } from './lanterns';
import { createWinter } from './winter';
import './letter.css';
import './winter.css';

// словарь общий на весь сайт, поэтому у ключей приставка letter — чтобы не столкнуться с другими окнами
addText({
  zh: {
    letterEyebrow: '一封写给你的信', letterEyebrowWinter: '下雪天写给你的信', letterNone: '信还在路上……', letterSign: '—— 永远爱你的 {name}',
    letterTimeline: '时间线', letterThen: '那时 · 灯笼下的信', letterNow: '现在 · 冬天的信', letterBunny: '小兔子在啃信，摸摸它',
    letterEdit: '✎ 写信', letterEditDraft: '✎ 草稿还没保存，点这里', letterEditTitle: '冬天的信', letterTitlePh: '标题', letterSubPh: '副标题（可以不填）',
    letterTextPh: '正文：空一行分段，**这样** 包住的一段会加粗', letterEditHint: '信保存在有密码的数据库里，不在代码里。', letterSave: '保存', letterCancel: '取消',
  },
  en: {
    letterEyebrow: 'A letter written for you', letterEyebrowWinter: 'A letter for a snowy day', letterNone: 'The letter is still on its way…', letterSign: '— Forever yours, {name}',
    letterTimeline: 'Timeline', letterThen: 'Then · the lantern letter', letterNow: 'Now · the winter letter', letterBunny: 'A bunny nibbling the letter — pet it',
    letterEdit: '✎ Write the letter', letterEditDraft: '✎ The draft is not saved yet — open', letterEditTitle: 'The winter letter', letterTitlePh: 'Title', letterSubPh: 'Subtitle (optional)',
    letterTextPh: 'Text: a blank line starts a new stanza, a stanza wrapped in **stars** is bold', letterEditHint: 'The letter is kept in the password-protected database, not in the code.', letterSave: 'Save', letterCancel: 'Cancel',
  },
});

/** Письмо, как оно лежит в базе: letters/winter — зимнее, остальные записи в letters — прежние. */
interface Letter { title?: string; sub?: string; text?: string; from?: Who; at?: number }
type Era = 'winter' | 'lanterns';

declare global {
  interface Window { LETTER_DRAFT?: Letter } // черновик из private/winter-letter.js — бывает только при разработке
}

// Снизу вверх: небо с фонариками и зимняя сцена стоят на месте, письмо прокручивается поверх них, крупный снег — перед письмом.
// Линия времени: зимнее письмо — сейчас, письмо с фонариками — отмотать назад.
// Зайчик сидит за письмом: мордочка видна в дырке, которую он прогрыз в уголке.
const MARKUP = `
  <canvas class="lanterns" aria-hidden="true"></canvas>
  <div class="winter-scene" aria-hidden="true"></div>
  <div class="letter-scroll"><div class="letter-main">
    <div class="era-switch" role="group" data-i18n-label="letterTimeline">
      <button type="button" class="era-btn" data-era="lanterns" aria-pressed="false">
        <span class="era-rewind" aria-hidden="true">◂◂</span>
        <span data-i18n="letterThen"></span>
      </button>
      <span class="era-track" aria-hidden="true"><i></i></span>
      <button type="button" class="era-btn" data-era="winter" aria-pressed="true">
        <span data-i18n="letterNow"></span>
      </button>
    </div>

    <div class="era" data-view="winter">
      <div class="w-wrap">
        <div class="w-shadow" aria-hidden="true"></div>
        <button type="button" class="bunny" data-i18n-label="letterBunny">
          <svg viewBox="0 0 140 150" aria-hidden="true">
            <defs><radialGradient id="letterBunnyFur" cx="50%" cy="35%" r="75%"><stop offset="50%" stop-color="#fbfcff"/><stop offset="100%" stop-color="#cdd7ee"/></radialGradient></defs>
            <g class="b-ear b-ear-l"><ellipse cx="50" cy="40" rx="13" ry="37" fill="#f3f6fd" stroke="#b3bedb" stroke-width="1.6"/><ellipse cx="50" cy="44" rx="6.5" ry="27" fill="#ffc6d2"/></g>
            <g class="b-ear b-ear-r"><ellipse cx="90" cy="40" rx="13" ry="37" fill="#f3f6fd" stroke="#b3bedb" stroke-width="1.6"/><ellipse cx="90" cy="44" rx="6.5" ry="27" fill="#ffc6d2"/></g>
            <g class="b-head">
              <ellipse cx="70" cy="100" rx="46" ry="38" fill="url(#letterBunnyFur)" stroke="#b3bedb" stroke-width="1.6"/>
              <path d="M30 104l-17 -4M30 111l-18 3M110 104l17 -4M110 111l18 3" stroke="#d3daea" stroke-width="1.4" stroke-linecap="round"/>
              <g class="b-eye"><ellipse cx="52" cy="95" rx="5.6" ry="7.2" fill="#2b1f24"/><circle cx="50.2" cy="92.2" r="2.1" fill="#fff"/></g>
              <g class="b-eye"><ellipse cx="88" cy="95" rx="5.6" ry="7.2" fill="#2b1f24"/><circle cx="86.2" cy="92.2" r="2.1" fill="#fff"/></g>
              <ellipse cx="41" cy="109" rx="8" ry="5" fill="#ffb3c1" opacity=".75"/><ellipse cx="99" cy="109" rx="8" ry="5" fill="#ffb3c1" opacity=".75"/>
              <path d="M65.5 103q4.5 -3 9 0q-1 4.5 -4.5 5.5q-3.5 -1 -4.5 -5.5z" fill="#ff8fa3"/>
              <g class="b-scrap"><path d="M58 118l25 -3l5 17l-10 4l-6 -5l-8 6z" fill="#fbf8f0" stroke="#e0d8c8"/><path d="M64 124h15M65 129h9" stroke="#c9434c" stroke-width="1.4" stroke-linecap="round"/></g>
              <g class="b-mouth"><path d="M62 111q4 5 8 0q4 5 8 0" stroke="#7a4b55" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="66.5" y="113" width="7" height="6.5" rx="1.5" fill="#fff" stroke="#d8c9cf" stroke-width=".8"/></g>
            </g>
          </svg>
        </button>
        <article class="w-paper">
          <span class="w-edge w-edge-cn" aria-hidden="true"></span><span class="w-edge w-edge-ua" aria-hidden="true"></span>
          <svg class="w-snowcap" viewBox="0 0 600 40" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 0H600V16Q570 34 540 21Q510 10 480 23Q450 38 420 21Q380 6 350 19Q320 34 290 19Q260 8 230 21Q190 36 160 19Q130 8 100 21Q60 36 30 19Q14 12 0 21Z" fill="#dfe7f8"/>
            <path d="M0 0H600V13Q570 30 540 18Q510 8 480 20Q450 34 420 18Q380 4 350 16Q320 30 290 16Q260 6 230 18Q190 32 160 16Q130 6 100 18Q60 32 30 16Q14 10 0 18Z" fill="#fff"/>
          </svg>
          <p class="eyebrow" data-i18n="letterEyebrowWinter"></p>
          <h1></h1>
          <p class="w-sub"></p>
          <div class="w-divider" aria-hidden="true"><span></span><b>❄</b><span></span></div>
          <div class="w-body"></div>
          <p class="l-empty" data-i18n="letterNone" hidden></p>
          <p class="sign"></p>
          <div class="seal" aria-hidden="true"><span>永</span><span>爱</span></div>
        </article>
        <span class="paw paw-top" aria-hidden="true"></span><span class="paw paw-side" aria-hidden="true"></span>
        <span class="crumb" style="--i:0;--dx:-14px" aria-hidden="true"></span><span class="crumb" style="--i:1;--dx:8px" aria-hidden="true"></span><span class="crumb" style="--i:2;--dx:-4px" aria-hidden="true"></span>
      </div>
      <button type="button" class="w-edit" hidden></button>
    </div>

    <div class="era" data-view="lanterns" hidden>
      <div class="stage">
        <article class="letter">
          <span class="corner tl" aria-hidden="true"></span><span class="corner tr" aria-hidden="true"></span>
          <span class="corner bl" aria-hidden="true"></span><span class="corner br" aria-hidden="true"></span>
          <p class="eyebrow" data-i18n="letterEyebrow"></p>
          <h1></h1>
          <div class="divider" aria-hidden="true"><span></span><i></i><span></span></div>
          <div class="poem"></div>
          <p class="l-empty" data-i18n="letterNone" hidden></p>
          <p class="sign"></p>
          <div class="seal" aria-hidden="true"><span>永</span><span>爱</span></div>
        </article>
      </div>
    </div>
  </div></div>
  <canvas class="w-snow-front" aria-hidden="true"></canvas>`;

export function mount(root: HTMLElement): () => void {
  root.innerHTML = MARKUP;
  translate(root);
  const $ = <T extends Element = HTMLElement>(selector: string): T => root.querySelector<T>(selector)!;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scroller = $('.letter-scroll'), edit = $<HTMLButtonElement>('.w-edit'), sheet = $('.letter');
  const paper = { title: $('.w-paper h1'), sub: $('.w-sub'), body: $('.w-body'), empty: $('.w-paper .l-empty'), sign: $('.w-paper .sign') };
  const old = { title: $('.letter h1'), body: $('.poem'), empty: $('.letter .l-empty'), sign: $('.letter .sign') };
  const winter = createWinter($('.winter-scene'), $<HTMLCanvasElement>('.w-snow-front'), $('.bunny'));
  const lanterns = createLanterns($<HTMLCanvasElement>('.lanterns'), reduce);
  let alive = true;

  // ---------- письма: тексты хранятся в базе под паролем, не в коде ----------
  // letters/winter — зимнее письмо; остальные записи — прежние письма, из них показываем самое свежее

  let saved: Letter | null = null, shownWinter = '', shownOld = '';
  const signOf = (letter: Letter): string => t('letterSign', { name: session.names[letter.from ?? 'a'] || session.names.a });
  const canEdit = store.unlocked && session.me === 'a'; // письмо пишет автор
  const draft = (): Letter | undefined => (import.meta.env.DEV ? window.LETTER_DRAFT : undefined);
  const draftPending = (): boolean => { // черновик из private/ ещё не сохранён в базу (или отличается от сохранённого)
    const d = draft();
    return !!d && (!saved || saved.title !== d.title || (saved.sub || '') !== (d.sub || '') || saved.text !== d.text);
  };

  const reveal = reduce ? null : new IntersectionObserver((entries, seen) => { // строфы проявляются, когда до них дочитали
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
  }, { root: scroller, rootMargin: '0px 0px -6% 0px' });

  function showWinter(): void {
    const letter = saved || draft() || null;
    edit.hidden = !canEdit;
    edit.textContent = t(draftPending() ? 'letterEditDraft' : 'letterEdit');
    edit.classList.toggle('draft', draftPending());
    const key = letter ? [letter.at || 'draft', letter.title, String(letter.text || '').length].join(':') : '-';
    if (key === shownWinter) return;
    shownWinter = key;
    paper.empty.hidden = !!letter;
    paper.title.textContent = letter ? String(letter.title || '') : '';
    paper.sub.textContent = letter ? String(letter.sub || '') : '';
    paper.sign.textContent = letter ? signOf(letter) : '';
    paper.body.replaceChildren();
    const stanzas = letter ? String(letter.text || '').replace(/\r/g, '').split(/\n\s*\n/).map(s => s.trim()).filter(Boolean) : [];
    for (let text of stanzas) { // пустая строка делит строфы; строфа в **звёздочках** — выделенная
      const strong = /^\*\*[\s\S]+\*\*$/.test(text);
      if (strong) text = text.slice(2, -2).trim();
      const stanza = document.createElement('p');
      stanza.className = 'stanza' + (strong ? ' strong' : '') + (/^[\s❤♥️]+$/.test(text) ? ' heart' : '');
      for (const row of text.split('\n')) {
        const line = document.createElement('span');
        line.className = 'line';
        line.textContent = row.trim();
        stanza.append(line);
      }
      paper.body.append(stanza);
      reveal?.observe(stanza);
    }
  }

  function showOld(letter: Letter | undefined): void {
    const key = letter ? (letter.at || 0) + ':' + String(letter.text || '').length : '-';
    if (key === shownOld) return;
    shownOld = key;
    old.empty.hidden = !!letter;
    old.title.textContent = letter ? String(letter.title || '') : '';
    old.sign.textContent = letter ? signOf(letter) : '';
    const lines = letter ? String(letter.text || '').split('\n').map(s => s.trim()).filter(Boolean) : [];
    old.body.replaceChildren();
    for (let i = 0; i < lines.length; i += 2) { // строки стиха идут парами
      const stanza = document.createElement('p');
      stanza.className = 'stanza';
      lines.slice(i, i + 2).forEach((text, j) => {
        const line = document.createElement('span');
        line.className = 'line';
        line.style.setProperty('--i', String(i + j));
        line.textContent = text;
        stanza.append(line);
      });
      old.body.append(stanza);
    }
  }

  const off = store.on(data => {
    const all: Record<string, Letter> = data.letters || {};
    saved = all.winter || null;
    showWinter();
    showOld(Object.entries(all).filter(([key]) => key !== 'winter').map(([, letter]) => letter).sort((a, b) => (b.at || 0) - (a.at || 0))[0]);
  });

  // при разработке подхватываем черновик из private/ (ни в репозиторий, ни в сборку эта папка не попадает)
  if (import.meta.env.DEV) {
    if (window.LETTER_DRAFT) showWinter(); // уже загружен в прошлый раз, когда открывали письмо
    else {
      const script = document.createElement('script');
      script.src = '/private/winter-letter.js';
      script.onload = () => { if (alive) showWinter(); };
      root.append(script);
    }
  }

  // окно «написать письмо»: сохраняет зимнее письмо в защищённую базу
  let dropEditor: (() => void) | null = null;
  edit.onclick = () => {
    if (dropEditor) return;
    const from: Letter = (draftPending() ? draft() : saved) || {};
    const modal = document.createElement('div');
    modal.className = 'app-modal';
    modal.innerHTML = `<form class="w-editor" role="dialog" aria-modal="true" data-i18n-label="letterEditTitle"><h2 data-i18n="letterEditTitle"></h2>
      <input name="title" maxlength="120" autocomplete="off" required data-i18n-ph="letterTitlePh">
      <input name="sub" maxlength="160" autocomplete="off" data-i18n-ph="letterSubPh"><textarea name="text" maxlength="20000" required data-i18n-ph="letterTextPh"></textarea>
      <p class="hint" data-i18n="letterEditHint"></p><div class="actions"><button type="button" class="btn-soft" data-i18n="letterCancel"></button><button type="submit" class="btn-red" data-i18n="letterSave"></button></div></form>`;
    translate(modal);
    const form = modal.querySelector('form')!;
    const field = <T extends HTMLInputElement | HTMLTextAreaElement>(name: string): T => form.querySelector<T>(`[name="${name}"]`)!;
    const title = field<HTMLInputElement>('title'), sub = field<HTMLInputElement>('sub'), text = field<HTMLTextAreaElement>('text');
    title.value = from.title || '';
    sub.value = from.sub || '';
    text.value = from.text || '';
    const close = (): void => { dropEditor?.(); edit.focus(); };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      e.preventDefault(); // иначе Esc закроет весь слой с письмом, а не окошко
      if (!e.isComposing) close(); // пока набирают иероглифы, Esc отменяет набор, а не правку
    };
    dropEditor = () => { modal.remove(); document.removeEventListener('keydown', onKey); dropEditor = null; };
    document.addEventListener('keydown', onKey);
    modal.querySelector<HTMLButtonElement>('.btn-soft')!.onclick = close;
    let pressed: EventTarget | null = null; // фон закрывает окно, только если на нём и нажали, и отпустили: выделяя текст мышью, легко выехать за край
    modal.onpointerdown = e => { pressed = e.target; };
    modal.onclick = e => { if (e.target === modal && pressed === modal) close(); };
    form.onsubmit = async e => {
      e.preventDefault();
      await store.set('letters/winter', { title: title.value.trim(), sub: sub.value.trim(), text: text.value.replace(/\r/g, '').trim(), from: session.me, at: Date.now() });
      close();
    };
    root.append(modal);
  };

  // лист первого письма чуть поворачивается за курсором — так видна глубина; фонарики тоже от него расступаются
  root.addEventListener('pointermove', e => {
    const box = root.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const x = (e.clientX - box.left) / box.width - 0.5, y = (e.clientY - box.top) / box.height - 0.5;
    lanterns.look(x, y);
    if (reduce) return;
    sheet.style.setProperty('--ry', (x * 10).toFixed(2) + 'deg');
    sheet.style.setProperty('--rx', (-y * 8).toFixed(2) + 'deg');
  }, { passive: true });

  // ---------- две эпохи: зимнее письмо сейчас, письмо с фонариками — «отмотать назад» ----------

  const views: Record<Era, HTMLElement> = { winter: $('[data-view="winter"]'), lanterns: $('[data-view="lanterns"]') };
  const eraButtons = root.querySelectorAll<HTMLButtonElement>('.era-btn');
  let era: Era | null = null;

  function setEra(next: Era): void {
    if (next === era) return;
    era = next;
    const isWinter = era === 'winter';
    root.classList.toggle('era-winter', isWinter);
    root.classList.toggle('era-lanterns', !isWinter);
    root.classList.toggle('era-past', !isWinter); // точка на линии времени уезжает влево, к «тогда»
    views.winter.hidden = !isWinter;
    views.lanterns.hidden = isWinter;
    eraButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.era === era)));
    scroller.scrollTop = 0;
    if (isWinter) { lanterns.stop(); winter.start(); } else { winter.stop(); lanterns.start(); }
  }

  eraButtons.forEach(button => button.addEventListener('click', () => setEra(button.dataset.era as Era)));
  setEra('winter'); // эпоха живёт в памяти, а не в адресе: письмо каждый раз открывается зимним

  return () => {
    alive = false;
    off();
    reveal?.disconnect();
    dropEditor?.();
    winter.destroy();
    lanterns.destroy();
  };
}
