// Стена листочков: желания, ожидания и вопросы друг другу + ответы под ними
import './notes.css';
import { addText, lang, t, translate } from '@/core/i18n';
import { newId } from '@/core/ids';
import { session } from '@/core/session';
import { read, write } from '@/core/storage';
import { store, type Data } from '@/core/store';
import { mountCollage } from '@/features/photos';

// ключи с приставкой: словарь один на весь сайт, а «save» и «edit» есть и у других окон
addText({
  zh: {
    'notes.wallTitle': '便签墙',
    'notes.wallSub': '写下对彼此的愿望、期待和问题。点一下便签就能展开，在里面回答。',
    'notes.newNote': '＋ 新便签', 'notes.editNew': '新便签', 'notes.editOld': '修改便签',
    'notes.titlePh': '标题', 'notes.bodyPh': '想说的话……', 'notes.noteColor': '便签颜色', 'notes.textColor': '文字颜色',
    'notes.cancel': '取消', 'notes.save': '贴上去', 'notes.replyPh': '写回答……（Ctrl+Enter 发送）', 'notes.answerColor': '回答颜色', 'notes.send': '回答',
    'notes.open': '展开 ⤢', 'notes.close': '关闭', 'notes.noAnswers': '还没有回答',
    'notes.edit': '修改', 'notes.del': '删除', 'notes.confirmDel': '确定要撕掉这张便签吗？', 'notes.colon': '：',
    'notes.emptyWall': '墙上还空着，点「＋ 新便签」贴第一张吧。',
  },
  en: {
    'notes.wallTitle': 'Our notes',
    'notes.wallSub': 'Write wishes, expectations and questions for each other. Tap a note to open it and answer inside.',
    'notes.newNote': '＋ New note', 'notes.editNew': 'New note', 'notes.editOld': 'Edit note',
    'notes.titlePh': 'Title', 'notes.bodyPh': 'What do you want to say…', 'notes.noteColor': 'Note color', 'notes.textColor': 'Text color',
    'notes.cancel': 'Cancel', 'notes.save': 'Stick it', 'notes.replyPh': 'Write an answer… (Ctrl+Enter to send)', 'notes.answerColor': 'Answer color', 'notes.send': 'Answer',
    'notes.open': 'Open ⤢', 'notes.close': 'Close', 'notes.noAnswers': 'No answers yet',
    'notes.edit': 'Edit', 'notes.del': 'Delete', 'notes.confirmDel': 'Tear this note off the wall?', 'notes.colon': ': ',
    'notes.emptyWall': 'The wall is empty. Press "＋ New note" to stick the first one.',
  },
});

// так листочки лежат в базе: notes/<id>, ответы под ними — notes/<id>/answers/<id>
interface Answer { text: string; color?: string; author?: string; at?: number }
interface Note { title?: string; body?: string; noteColor?: string; textColor?: string; author?: string; at?: number; answers?: Record<string, Answer> }
type Keyed<T> = T & { id: string };
interface Dialog { open(): void; close(): void; readonly shown: boolean }

const NOTE_COLORS = ['#fff3a8', '#ffd6dc', '#d4efd2', '#d3e7ff', '#e6dcff', '#fffaf0'];
const TEXT_COLORS = ['#2b2320', '#9e2a2b', '#1f4e9c', '#2e6b3f', '#6b3fa0'];
const ANSWER_COLORS = ['#c0392b', '#1f5fbf', '#2e8b57', '#8e44ad', '#c77700'];
const pick = (v: unknown, list: string[]): string => (list.includes(v as string) ? (v as string) : list[0]); // цвета из базы проверяем по палитре
const COLOR_KEY = 'courtyard-answer-color';
const LIMIT = 10000; // символов — с запасом, столько вы не напишете

const drafts: Record<string, string> = {}; // недописанные ответы не пропадают, когда приходят новые данные и когда окно закрывают
let seeding = false; // листочек-пример кладём один раз, сколько бы раз окно ни открывали

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string | null, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
const warn = (err: unknown): void => console.warn(err);
const nameOf = (who: unknown): string => (who === 'a' || who === 'b' ? session.names[who] : '');
const fmtDate = (ms?: number): string => new Date(ms || Date.now())
  .toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en', { month: 'short', day: 'numeric' });

function tilt(id: string): number { // у каждого листочка свой лёгкий наклон
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return ((Math.abs(h) % 5) - 2) * 0.7;
}

const answersOf = (n: Note): Keyed<Answer>[] => Object.entries(n.answers ?? {})
  .map(([id, a]) => ({ id, ...a }))
  .sort((a, b) => (a.at || 0) - (b.at || 0));

function colorize(box: HTMLElement, n: Note): void {
  box.style.setProperty('--nc', pick(n.noteColor, NOTE_COLORS));
  box.style.setProperty('--tc', pick(n.textColor, TEXT_COLORS));
}

// стена, окно создания листочка, раскрытый листочек и вопрос «точно?» — всё внутри коробки окна
const MARKUP = `
  <div class="wall-scroll">
    <div class="wall">
      <header class="wall-head">
        <div>
          <h3 class="wall-title" data-i18n="notes.wallTitle"></h3>
          <p data-i18n="notes.wallSub"></p>
        </div>
        <button type="button" class="btn-red add" data-i18n="notes.newNote"></button>
      </header>
      <div class="notes"></div>
      <p class="empty" data-i18n="notes.emptyWall" hidden></p>
    </div>
  </div>
  <div class="app-modal editor" hidden>
    <form class="sheet" role="dialog" aria-modal="true">
      <h3 class="sheet-title"></h3>
      <div class="note preview">
        <input class="n-title" data-i18n-ph="notes.titlePh" data-i18n-label="notes.titlePh" maxlength="120" autocomplete="off">
        <textarea class="n-body" data-i18n-ph="notes.bodyPh" data-i18n-label="notes.bodyPh" rows="5" maxlength="${LIMIT}"></textarea>
      </div>
      <div class="row"><span data-i18n="notes.noteColor"></span><div class="swatches" data-pick="note"></div></div>
      <div class="row"><span data-i18n="notes.textColor"></span><div class="swatches" data-pick="text"></div></div>
      <div class="actions">
        <button type="button" class="btn-soft cancel" data-i18n="notes.cancel"></button>
        <button type="submit" class="btn-red" data-i18n="notes.save"></button>
      </div>
    </form>
  </div>
  <div class="app-modal viewer" hidden></div>
  <div class="app-modal confirm" hidden>
    <div class="sheet ask" role="alertdialog" aria-modal="true" data-i18n-label="notes.confirmDel">
      <p data-i18n="notes.confirmDel"></p>
      <div class="actions">
        <button type="button" class="btn-soft ask-no" data-i18n="notes.cancel"></button>
        <button type="button" class="btn-red ask-yes" data-i18n="notes.del"></button>
      </div>
    </div>
  </div>`;

export function mount(root: HTMLElement): () => void {
  root.innerHTML = MARKUP;
  translate(root);
  const $ = <T extends HTMLElement = HTMLElement>(sel: string): T => root.querySelector<T>(sel)!;
  const wall = $('.notes'), empty = $('.empty'), viewer = $('.viewer');
  let answerColor = pick(read(COLOR_KEY), ANSWER_COLORS);

  /** Кнопка-значок: подпись и во всплывающей подсказке, и для тех, кому страницу читают вслух. */
  function iconBtn(cls: string | null, icon: string, label: string, onClick: () => void): HTMLButtonElement {
    const b = el('button', cls, icon);
    b.type = 'button';
    b.title = label;
    b.setAttribute('aria-label', label);
    b.onclick = onClick;
    return b;
  }

  /** Окошко поверх стены: закрывается нажатием мимо и возвращает фокус туда, откуда его открыли. */
  function dialog(box: HTMLElement, onClose?: () => void): Dialog {
    let opener: Element | null = null, pressed: EventTarget | null = null;
    const close = (): void => {
      if (box.hidden) return;
      box.hidden = true;
      onClose?.();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
    box.onpointerdown = e => { pressed = e.target; };
    box.onclick = e => { if (e.target === box && pressed === box) close(); }; // выделяли текст и отпустили мышь мимо — это не «закрыть»
    return { open() { opener = document.activeElement; box.hidden = false; }, close, get shown() { return !box.hidden; } };
  }

  // ---------- стена: листочки одного размера, по нажатию раскрываются ----------
  let notesById: Record<string, Keyed<Note>> = {}, shown = '';

  function render(data: Data): void {
    const sig = JSON.stringify(data.notes ?? null);
    if (sig === shown) return; // данные общие на весь сайт: чужие перемены (тир-лист, мелодии) стену не трогают
    shown = sig;
    const notes = Object.entries((data.notes ?? {}) as Record<string, Note>)
      .map(([id, n]) => ({ id, ...n }))
      .sort((a, b) => (b.at || 0) - (a.at || 0));
    notesById = Object.fromEntries(notes.map(n => [n.id, n]));
    wall.replaceChildren(...notes.map(noteEl));
    empty.hidden = notes.length > 0;
    if (view) { if (notesById[view.id]) renderViewer(); else viewerBox.close(); }
    if (doomed && !notesById[doomed]) askBox.close();
  }

  function noteTools(id: string): HTMLElement {
    const tools = el('div', 'n-tools');
    tools.append(
      iconBtn(null, '✎', t('notes.edit'), () => { if (notesById[id]) openEditor(notesById[id]); }),
      iconBtn(null, '🗑', t('notes.del'), () => askDelete(id)), // не ✕ — чтобы не путать с «закрыть»
    );
    return tools;
  }

  function answerLine<K extends 'p' | 'li'>(a: Answer, tag: K, cls?: string): HTMLElementTagNameMap[K] {
    const line = el(tag, cls);
    line.style.color = pick(a.color, ANSWER_COLORS);
    line.append(el('b', null, nameOf(a.author) + t('notes.colon')), document.createTextNode(String(a.text)));
    return line;
  }

  function noteEl(n: Keyed<Note>): HTMLElement {
    const card = el('article', 'note');
    colorize(card, n);
    card.style.setProperty('--tilt', tilt(n.id) + 'deg');
    card.tabIndex = 0;
    card.title = t('notes.open');
    card.onclick = e => { if (!(e.target as Element).closest('button')) openViewer(n.id); };
    card.onkeydown = e => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target === card) { e.preventDefault(); openViewer(n.id); }
    };
    card.append(noteTools(n.id));
    if (n.title) card.append(el('h4', 'n-title', String(n.title)));
    if (n.body) card.append(el('p', 'n-body', String(n.body)));
    card.append(el('div', 'n-meta', `${nameOf(n.author)} · ${fmtDate(n.at)}`));
    const answers = answersOf(n);
    if (answers.length) card.append(answerLine(answers[answers.length - 1], 'p', 'n-last'));
    const foot = el('div', 'n-foot');
    foot.append(el('span', null, answers.length ? '💬 ' + answers.length : t('notes.noAnswers')), el('span', 'n-open', t('notes.open')));
    card.append(foot);
    return card;
  }

  // ---------- раскрытый листочек: весь текст, все ответы, большое поле ответа ----------
  let view: { id: string; sheet: HTMLElement; bar: HTMLElement; reply: HTMLFormElement } | null = null;
  const viewerBox = dialog(viewer, () => { view = null; viewer.replaceChildren(); });

  function openViewer(id: string): void {
    const sheet = el('article', 'note big'), bar = el('div', 'v-bar'), reply = replyForm(id);
    const close = iconBtn('v-close', '✕', t('notes.close'), viewerBox.close);
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    bar.append(noteTools(id), close);
    sheet.append(bar, reply);
    view = { id, sheet, bar, reply };
    viewer.replaceChildren(sheet);
    viewerBox.open();
    renderViewer();
    viewer.scrollTop = 0;
    grow(reply.querySelector('textarea')!);
    close.focus({ preventScroll: true });
  }

  // вызывается и при новых данных: меняется только то, что между кнопками и полем ответа. Само поле остаётся на месте —
  // черновик, фокус и недонабранное в IME не теряются, даже если в эту секунду пришёл чужой ответ
  function renderViewer(): void {
    if (!view) return;
    const { sheet, bar, reply } = view, n = notesById[view.id], scroll = viewer.scrollTop;
    colorize(sheet, n);
    sheet.setAttribute('aria-label', String(n.title || n.body || '').slice(0, 80));
    while (bar.nextSibling && bar.nextSibling !== reply) bar.nextSibling.remove();

    const parts: HTMLElement[] = [];
    if (n.title) parts.push(el('h3', 'n-title', String(n.title)));
    if (n.body) parts.push(el('p', 'n-body', String(n.body)));
    parts.push(el('div', 'n-meta', `${nameOf(n.author)} · ${fmtDate(n.at)}`));
    const answers = answersOf(n);
    if (answers.length) {
      const ul = el('ul', 'answers');
      for (const a of answers) {
        const li = answerLine(a, 'li');
        li.append(' ', iconBtn('a-del', '✕', t('notes.del'), () => { store.set(`notes/${n.id}/answers/${a.id}`, null).catch(warn); }));
        ul.append(li);
      }
      parts.push(ul);
    }
    bar.after(...parts);
    viewer.scrollTop = scroll;
  }

  const grow = (ta: HTMLTextAreaElement): void => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };

  function replyForm(id: string): HTMLFormElement {
    const form = el('form', 'reply');
    const ta = el('textarea');
    ta.dataset.reply = id;
    ta.rows = 3;
    ta.placeholder = t('notes.replyPh');
    ta.setAttribute('aria-label', t('notes.replyPh'));
    ta.maxLength = LIMIT;
    ta.value = drafts[id] || '';
    ta.style.color = answerColor;
    ta.oninput = () => { drafts[id] = ta.value; grow(ta); };
    ta.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); form.requestSubmit(); } };

    const row = el('div', 'reply-row');
    const dots = el('div', 'dots'); // выбор цвета ответа
    dots.title = t('notes.answerColor');
    for (const c of ANSWER_COLORS) {
      const d = el('button', 'dot' + (c === answerColor ? ' on' : ''));
      d.type = 'button';
      d.dataset.c = c;
      d.style.background = c;
      d.setAttribute('aria-label', t('notes.answerColor'));
      d.onclick = () => setAnswerColor(c);
      dots.append(d);
    }
    const send = el('button', 'btn-red', t('notes.send'));
    send.type = 'submit';
    row.append(dots, send);
    form.append(ta, row);
    form.onsubmit = e => {
      e.preventDefault();
      const text = ta.value.trim();
      if (!text) { ta.focus(); return; }
      delete drafts[id];
      ta.value = '';
      grow(ta);
      store.set(`notes/${id}/answers/${newId()}`, { text, color: answerColor, author: session.me, at: Date.now() }).catch(warn);
    };
    return form;
  }

  function setAnswerColor(c: string): void {
    answerColor = c;
    write(COLOR_KEY, c);
    root.querySelectorAll<HTMLElement>('.dot').forEach(d => d.classList.toggle('on', d.dataset.c === c));
    root.querySelectorAll<HTMLElement>('[data-reply]').forEach(i => { i.style.color = c; });
  }

  // ---------- окно создания / правки ----------
  const form = $<HTMLFormElement>('.editor form'), preview = $('.preview');
  const fTitle = $<HTMLInputElement>('.editor .n-title'), fBody = $<HTMLTextAreaElement>('.editor .n-body');
  const noteSwatches = $('[data-pick="note"]'), textSwatches = $('[data-pick="text"]');
  const editorBox = dialog($('.editor'));
  let editing: Keyed<Note> | null = null, noteColor = NOTE_COLORS[0], textColor = TEXT_COLORS[0];

  function swatches(box: HTMLElement, list: string[], label: string, onPick: (c: string) => void): void {
    for (const c of list) {
      const b = el('button', 'swatch');
      b.type = 'button';
      b.dataset.c = c;
      b.style.background = c;
      b.setAttribute('aria-label', label);
      b.onclick = () => { onPick(c); paintPreview(); };
      box.append(b);
    }
  }
  swatches(noteSwatches, NOTE_COLORS, t('notes.noteColor'), c => { noteColor = c; });
  swatches(textSwatches, TEXT_COLORS, t('notes.textColor'), c => { textColor = c; });

  function paintPreview(): void {
    preview.style.setProperty('--nc', noteColor);
    preview.style.setProperty('--tc', textColor);
    for (const [box, color] of [[noteSwatches, noteColor], [textSwatches, textColor]] as const) {
      box.querySelectorAll<HTMLElement>('.swatch').forEach(b => {
        b.classList.toggle('on', b.dataset.c === color);
        b.setAttribute('aria-pressed', String(b.dataset.c === color));
      });
    }
  }

  function openEditor(n?: Keyed<Note>): void {
    editing = n ?? null;
    const head = t(n ? 'notes.editOld' : 'notes.editNew');
    $('.sheet-title').textContent = head;
    form.setAttribute('aria-label', head);
    fTitle.value = n?.title || '';
    fBody.value = n?.body || '';
    noteColor = pick(n?.noteColor, NOTE_COLORS);
    textColor = pick(n?.textColor, TEXT_COLORS);
    paintPreview();
    editorBox.open();
    fTitle.focus();
  }

  $('.add').onclick = () => openEditor();
  $('.cancel').onclick = editorBox.close;
  form.onsubmit = e => {
    e.preventDefault();
    const title = fTitle.value.trim(), body = fBody.value.trim();
    if (!title && !body) { fTitle.focus(); return; }
    const fields = { title, body, noteColor, textColor };
    if (editing) store.update('notes/' + editing.id, fields).catch(warn); // ответы под листочком не трогаем
    else store.set('notes/' + newId(), { ...fields, author: session.me, at: Date.now() }).catch(warn);
    editorBox.close();
  };

  // ---------- «точно?» — своё окошко вместо браузерного confirm ----------
  let doomed: string | null = null; // листочек, который собираются снять со стены
  const askBox = dialog($('.confirm'), () => { doomed = null; });

  function askDelete(id: string): void {
    doomed = id;
    askBox.open();
    $('.ask-no').focus();
  }
  $('.ask-no').onclick = askBox.close;
  $('.ask-yes').onclick = () => {
    const id = doomed;
    askBox.close();
    if (!id) return;
    if (view?.id === id) viewerBox.close();
    store.set('notes/' + id, null).catch(warn);
  };

  // Esc закрывает верхнее окошко. Событие помечаем обработанным: иначе вместе с окошком закрылось бы и всё окно заметок
  const onKey = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('.modal')) return;
    const top = [askBox, editorBox, viewerBox].find(d => d.shown);
    if (!top) return;
    e.preventDefault();
    if (!e.isComposing) top.close(); // при наборе иероглифов Esc отменяет набор, а не закрывает окошко
  };
  document.addEventListener('keydown', onKey);

  // ---------- старт ----------
  const stopCollage = mountCollage(root);
  const off = store.on(data => {
    if (!data.seeded && !seeding) { // первый листочек-пример, один раз на всю базу
      seeding = true;
      store.set('seeded', true).catch(warn);
      store.set('notes/welcome', {
        title: '欢迎来到小小紫禁城 ✿',
        body: '在这里写下愿望、期待和问题，下面就能回答。\nWrite wishes, expectations and questions here, and answer right below.',
        noteColor: NOTE_COLORS[1], textColor: TEXT_COLORS[1], author: 'a', at: Date.now(),
      }).catch(warn);
    }
    render(data);
  });

  return () => {
    off();
    stopCollage();
    document.removeEventListener('keydown', onKey);
  };
}
