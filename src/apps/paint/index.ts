// «画旋律»: сетка плиток, которые закрашивают мышкой или пальцем. Колонки играют слева направо, ряд плитки — её нота.
import './paint.css';
import './texts';
import { t, translate } from '@/core/i18n';
import { newId } from '@/core/ids';
import { session } from '@/core/session';
import { read, remove } from '@/core/storage';
import { store } from '@/core/store';
import { createSynth, type Sound } from './audio';
import { COLS, EXAMPLES, ROWS, blank, decode, encode, rowColor, type Grid } from './tunes';

/** Шаблон, как он лежит в базе (tunes/<id>). Поля приходят извне, поэтому проверяются при показе. */
interface Tune { id: string; name?: unknown; code?: unknown; at?: number }

const OLD_KEY = 'paint-a-tune-templates'; // здесь шаблоны лежали, пока не стали общими

/** Что было на холсте, когда окно закрыли: откроют снова — продолжат с того же места. */
let draft: { grid: Grid; name: string; sound: string; tempo: string } | null = null;
/** Рисунок из ссылки показываем один раз за загрузку страницы, а не при каждом открытии окна. */
let sharedTaken = false;

const MARKUP = `
  <div class="scroll">
    <div class="app">
      <section class="board">
        <h3 data-i18n="paintH1"></h3>
        <p class="sub" data-i18n="paintSub"></p>
        <div class="grid"></div>
        <div class="axis"><span data-i18n="paintTime"></span><span data-i18n="paintPitch"></span></div>
        <div class="controls">
          <button type="button" class="play primary"></button>
          <button type="button" class="clear" data-i18n="paintClear"></button>
          <label><span data-i18n="paintSound"></span>
            <select>
              <option value="handpan" data-i18n="paintHandpan"></option>
              <option value="xylo" data-i18n="paintXylo"></option>
            </select>
          </label>
          <label class="tempo"><span data-i18n="paintTempo"></span>
            <input type="range" min="60" max="260" value="150">
            <span class="bpm">150</span>
          </label>
        </div>
      </section>
      <aside class="side">
        <h4 data-i18n="paintTemplates"></h4>
        <div class="save">
          <input data-i18n-ph="paintNamePh" data-i18n-label="paintNamePh" maxlength="30">
          <button type="button" data-i18n="paintSave"></button>
        </div>
        <button type="button" class="share wide" data-i18n="paintShare"></button>
        <p class="msg" role="status"></p>
        <ul class="list"></ul>
      </aside>
    </div>
  </div>`;

// шаблоны общие: лежат в той же базе, что и листочки (store, под паролем)
const saveTune = (id: string, tune: Record<string, unknown> | null): void => { void store.set('tunes/' + id, tune); };

// шаблоны, сохранённые раньше только в браузере, один раз переносим в общий список
function migrateLocal(): void {
  let old: { name?: unknown; code?: unknown }[] = [];
  try {
    const saved: unknown = JSON.parse(read(OLD_KEY) ?? '[]');
    if (Array.isArray(saved)) old = saved;
  } catch { /* испорченная запись — переносить нечего */ }
  old.reverse().forEach((tpl, i) => {
    if (tpl && typeof tpl.code === 'string' && decode(tpl.code)) {
      saveTune(newId(), { name: String(tpl.name || t('paintUntitled')).slice(0, 40), code: tpl.code, author: session.me, at: Date.now() - old.length + i });
    }
  });
  remove(OLD_KEY);
}

function preview(g: Grid): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = COLS;
  cv.height = ROWS;
  const pc = cv.getContext('2d')!;
  g.forEach((on, i) => {
    if (!on) return;
    const r = Math.floor(i / COLS);
    pc.fillStyle = rowColor(r);
    pc.fillRect(i % COLS, r, 1, 1);
  });
  return cv;
}

export function mount(root: HTMLElement): () => void {
  root.innerHTML = MARKUP;
  translate(root);
  const $ = <T extends HTMLElement = HTMLElement>(selector: string): T => root.querySelector<T>(selector)!;
  const gridEl = $('.grid'), playBtn = $<HTMLButtonElement>('.play'), shareBtn = $<HTMLButtonElement>('.share'), bpmEl = $('.bpm');
  const soundSel = $<HTMLSelectElement>('.controls select'), tempoIn = $<HTMLInputElement>('.tempo input');
  const nameIn = $<HTMLInputElement>('.save input'), msgEl = $('.msg'), listEl = $('.list');
  const life = new AbortController(); // когда окно закроют, им разом снимаются слушатели с window и document
  const synth = createSynth();
  const sound = (): Sound => soundSel.value as Sound;

  // ---------- сетка ----------

  const grid = blank(), cells: HTMLElement[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const el = document.createElement('div');
      el.className = 'cell';
      el.dataset.i = String(r * COLS + c);
      el.style.setProperty('--c', rowColor(r));
      gridEl.append(el);
      cells.push(el);
    }
  }

  function setCell(i: number, on: boolean): void {
    grid[i] = on;
    cells[i].classList.toggle('on', on);
    if (on) synth.note(sound(), Math.floor(i / COLS), synth.wake() + 0.01, 0.8);
  }

  function setGrid(g: Grid): void {
    g.forEach((on, i) => { grid[i] = on; cells[i].classList.toggle('on', on); });
  }

  const isEmpty = (): boolean => !grid.some(Boolean);

  // рисование мышкой / пальцем: первая плитка решает — закрашиваем или стираем
  let painting: boolean | null = null;
  const cellAt = (e: PointerEvent): number => {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    return el instanceof HTMLElement && el.parentElement === gridEl ? Number(el.dataset.i) : -1;
  };
  gridEl.addEventListener('pointerdown', e => {
    const i = cellAt(e);
    if (i < 0) return;
    e.preventDefault();
    painting = !grid[i];
    setCell(i, painting);
  });
  addEventListener('pointermove', e => {
    if (painting === null) return;
    const i = cellAt(e);
    if (i >= 0 && grid[i] !== painting) setCell(i, painting);
  }, { signal: life.signal });
  addEventListener('pointerup', () => {
    if (painting === null) return;
    painting = null;
    synth.wake(); // касание пальцем для браузера ещё не «действие человека», а отпускание — уже да: иначе на телефоне плитки молчат до первой кнопки
  }, { signal: life.signal });
  addEventListener('pointercancel', () => { painting = null; }, { signal: life.signal });

  // ---------- проигрывание ----------

  let playing = false, step = 0, nextTime = 0, headCol = -1;
  let ticker: ReturnType<typeof setInterval> | undefined;
  const headTimers = new Set<ReturnType<typeof setTimeout>>();
  const stepDur = (): number => 60 / Number(tempoIn.value) / 2; // одна колонка = восьмая нота

  function start(): void {
    playing = true;
    step = 0;
    nextTime = synth.wake() + 0.05;
    playBtn.textContent = t('paintStop');
    ticker = setInterval(schedule, 25);
    schedule();
  }

  function stop(): void {
    playing = false;
    clearInterval(ticker);
    for (const timer of headTimers) clearTimeout(timer); // ноты уже заказаны чуть вперёд — их подсветка больше не нужна
    headTimers.clear();
    showHead(-1);
    playBtn.textContent = t('paintPlay');
  }

  const toggle = (): void => { if (playing) stop(); else start(); };

  // ноты планируются чуть заранее — так ритм не «плывёт»
  function schedule(): void {
    while (nextTime < synth.now + 0.1) {
      const c = step, at = nextTime;
      const rows: number[] = [];
      for (let r = 0; r < ROWS; r++) if (grid[r * COLS + c]) rows.push(r);
      for (const r of rows) synth.note(sound(), r, at, 1 / Math.sqrt(rows.length));
      const timer = setTimeout(() => { headTimers.delete(timer); showHead(c); }, (at - synth.now) * 1000);
      headTimers.add(timer);
      nextTime += stepDur();
      step = (step + 1) % COLS;
    }
  }

  function showHead(c: number): void {
    for (let r = 0; r < ROWS; r++) {
      if (headCol >= 0) cells[r * COLS + headCol].classList.remove('head');
      if (c >= 0) cells[r * COLS + c].classList.add('head');
    }
    headCol = c;
  }

  // ---------- кнопки ----------

  playBtn.textContent = t('paintPlay');
  playBtn.onclick = toggle;
  $('.clear').onclick = () => setGrid(blank());
  tempoIn.oninput = () => { bpmEl.textContent = tempoIn.value; };

  // ---------- шаблоны и ссылки ----------

  let tunes: Tune[] = [], loaded = false, incoming: { name: string; code: string } | null = null;

  let msgTimer: ReturnType<typeof setTimeout> | undefined;
  function say(text: string): void {
    msgEl.textContent = text;
    clearTimeout(msgTimer);
    msgTimer = setTimeout(() => { msgEl.textContent = ''; }, 3500);
  }

  function renderList(): void {
    listEl.replaceChildren();
    const add = (tpl: { name?: unknown; code?: unknown }, onDelete?: () => void): void => {
      const g = typeof tpl.code === 'string' && decode(tpl.code);
      if (!g) return;
      const label = onDelete ? String(tpl.name || t('paintUntitled')).slice(0, 40) : t(String(tpl.name));
      const li = document.createElement('li');
      li.className = 'item';
      const name = document.createElement('span');
      name.textContent = label;
      li.append(preview(g), name);
      li.onclick = () => { setGrid(g); nameIn.value = label.replace(/^💌 /, ''); };
      if (onDelete) { // свои шаблоны можно удалять, примеры — нет
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'del';
        del.textContent = '✕';
        del.title = t('paintDel');
        del.setAttribute('aria-label', t('paintDel'));
        del.onclick = e => { e.stopPropagation(); onDelete(); };
        li.append(del);
      }
      listEl.append(li);
    };
    for (const tpl of tunes) add(tpl, () => saveTune(tpl.id, null));
    const title = document.createElement('li');
    title.className = 'title';
    title.textContent = t('paintExamples');
    listEl.append(title);
    for (const tpl of EXAMPLES) add(tpl);
  }

  $('.save button').onclick = () => {
    if (isEmpty()) return say(t('paintEmpty'));
    const name = nameIn.value.trim() || t('paintUntitled');
    const old = tunes.find(tpl => tpl.name === name); // то же имя — перезаписываем
    saveTune(old ? old.id : newId(), { name, code: encode(grid), author: session.me, at: Date.now() });
    say(t('paintSaved'));
  };

  shareBtn.onclick = () => {
    if (isEmpty()) return say(t('paintEmpty'));
    const name = nameIn.value.trim() || t('paintUntitled');
    // место после # в адресе занято окнами комнаты, поэтому рисунок едет в параметрах, а #paint открывает это окно
    const url = `${location.origin}${location.pathname}?tune=${encode(grid)}&name=${encodeURIComponent(name)}#paint`;
    const copied = navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject(new Error('no clipboard'));
    void copied.then(() => true, () => false).then(ok => {
      if (life.signal.aborted) return; // окно успели закрыть
      if (ok) say(t('paintCopied')); else showLink(url);
    });
  };

  // буфер обмена недоступен — показываем ссылку, чтобы её скопировали руками
  let linkBox: HTMLElement | null = null;
  function showLink(url: string): void {
    closeLink();
    const box = document.createElement('div');
    box.className = 'app-modal';
    box.innerHTML = '<div class="link-card" role="dialog" aria-modal="true"><p></p><input readonly><button type="button"></button></div>';
    const input = box.querySelector('input')!, close = box.querySelector('button')!;
    box.querySelector('p')!.textContent = t('paintCopyPrompt');
    input.value = url;
    input.setAttribute('aria-label', t('paintCopyPrompt'));
    close.textContent = t('close');
    close.onclick = closeLink;
    box.onclick = e => { if (e.target === box) closeLink(); };
    root.append(box);
    linkBox = box;
    input.focus();
    input.select();
    input.scrollLeft = 0; // выделение уводит поле к концу длинной ссылки — возвращаем к началу
  }
  function closeLink(): void {
    if (!linkBox) return;
    linkBox.remove();
    linkBox = null;
    shareBtn.focus();
  }

  // слушаем document, а не window: свой Esc надо поймать раньше, чем тот, которым закрывается всё окно
  document.addEventListener('keydown', e => {
    if (linkBox) {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      closeLink();
    } else if (e.code === 'Space' && !(e.target instanceof Element && ['INPUT', 'SELECT', 'BUTTON'].includes(e.target.tagName))) {
      e.preventDefault();
      toggle();
    }
  }, { signal: life.signal });

  // открыли ссылку от друга → показываем рисунок и кладём его в общие «Шаблоны»
  function openShared(): void {
    if (sharedTaken) return;
    sharedTaken = true;
    const p = new URLSearchParams(location.search);
    const g = decode(p.get('tune') ?? '');
    if (!g) return;
    incoming = { name: '💌 ' + (p.get('name') || t('paintUntitled')).slice(0, 30), code: encode(g) };
    setGrid(g);
    say(t('paintReceived'));
  }
  function addIncoming(x: { name: string; code: string }): void { // ждём загрузки списка, чтобы не добавить дубликат
    incoming = null;
    if (!tunes.some(tpl => tpl.code === x.code)) saveTune(newId(), { ...x, author: session.me, at: Date.now() });
  }

  if (draft) {
    setGrid(draft.grid);
    nameIn.value = draft.name;
    soundSel.value = draft.sound;
    tempoIn.value = bpmEl.textContent = draft.tempo;
  }
  openShared();
  if (isEmpty()) setGrid(decode(EXAMPLES[0].code)!);

  const unsubscribe = store.on(data => {
    tunes = Object.entries<object>(data.tunes ?? {})
      .map(([id, v]): Tune => ({ id, ...v }))
      .sort((a, b) => (b.at || 0) - (a.at || 0));
    if (!loaded) { loaded = true; migrateLocal(); }
    if (incoming) addIncoming(incoming);
    renderList();
  });
  if (!loaded) renderList(); // данные ещё в пути — пока показываем одни примеры

  // окно при открытии ставит фокус на свой крестик, и пробел закрывал бы его; переносим на «играть» — пробел и Enter запускают мелодию
  if (root.closest('.win')?.contains(document.activeElement)) playBtn.focus({ preventScroll: true });

  return () => {
    life.abort();
    unsubscribe();
    stop();
    clearTimeout(msgTimer);
    synth.close();
    draft = { grid, name: nameIn.value, sound: soundSel.value, tempo: tempoIn.value };
  };
}
