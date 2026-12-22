// Расписание на день — панель у часов на стене. Слева круглый циферблат на 24 часа: дуги — промежутки дня, красная стрелка — «сейчас».
// Свой промежуток выбираешь, перетаскивая две стрелки (между ними — зелёная дуга), или вписываешь время руками — всегда по 24 часа, без AM/PM.
// Справа — список: время, занятие и задачи, которые зачёркиваются, когда сделаны. Заполняет каждый только своё; чужое видно, и его время пересчитано в твоё.
// Каждый день — свой лист: число берётся по часам хозяина расписания. arg: 'a' | 'b' — чьё; 'b:peek' — подсмотреть, пока мышь над часами (только смотреть).
import './plans.css';
import { hmOf, instantOf, labelOf, minutesOf, shiftDay, timeIn, zoneOf } from '@/core/clock';
import { addText, lang, t } from '@/core/i18n';
import { newId } from '@/core/ids';
import { session, type Who } from '@/core/session';
import { store, type Data } from '@/core/store';

interface Task { text: string; done?: boolean; at: number }
interface Block { from: string; to: string; title: string; at: number; tasks?: Record<string, Task> }
/** промежуток, который сейчас выбирают на циферблате: новый (id = null) или уже записанный */
interface Draft { id: string | null; from: number; to: number; title: string }

const MAX_TEXT = 200, STEP = 15, DAY = 1440;
const COLORS = ['#e58fa8', '#8eaace', '#f2c94c', '#b49ad8', '#7bc4b4', '#f0a070'];

addText({
  zh: {
    plansToday: '今天', plansTomorrow: '明天', plansYesterday: '昨天', plansPrev: '前一天', plansNext: '后一天',
    plansEmptyMine: '这天还没有安排。点「添加时间」，在表盘上拖两根指针选出时间段。', plansEmptyTheirs: '{name} 这天还没有写安排。',
    plansNew: '＋ 添加时间', plansFrom: '从', plansTo: '到', plansWhatPh: '做什么，比如：上课', plansSave: '保存', plansCancel: '取消',
    plansEdit: '修改时间', plansDelBlock: '删除这个时间段', plansDelTask: '删除任务', plansTaskPh: '＋ 加一个任务，回车',
    plansDelAsk: '删除「{title}」和里面的任务吗？', plansNoTitle: '（没写做什么）',
    plansErrTime: '时间请用 24 小时制，比如 08:30', plansErrOrder: '结束时间要晚于开始时间',
    plansYourTime: '按你的时间', plansTheirTime: '已换算成你的时间 · {name} 那边现在 {time}',
    plansThere: '{name} 那边 {from}–{to}', plansNow: '正在做', plansDayAfter: '次日', plansDayBefore: '前一天',
    plansDrag: '拖动白色圆点来选时间',
  },
  en: {
    plansToday: 'Today', plansTomorrow: 'Tomorrow', plansYesterday: 'Yesterday', plansPrev: 'Previous day', plansNext: 'Next day',
    plansEmptyMine: 'Nothing planned for this day. Press “Add time” and drag the two hands on the dial.', plansEmptyTheirs: '{name} has no plans for this day yet.',
    plansNew: '+ Add time', plansFrom: 'From', plansTo: 'To', plansWhatPh: 'What, e.g. classes', plansSave: 'Save', plansCancel: 'Cancel',
    plansEdit: 'Change the time', plansDelBlock: 'Delete this time slot', plansDelTask: 'Delete task', plansTaskPh: '+ Add a task, press Enter',
    plansDelAsk: 'Delete “{title}” and its tasks?', plansNoTitle: '(no title)',
    plansErrTime: 'Use the 24-hour clock, e.g. 08:30', plansErrOrder: 'The end has to be after the start',
    plansYourTime: 'In your time', plansTheirTime: 'Shown in your time · it is {time} for {name} now',
    plansThere: '{from}–{to} for {name}', plansNow: 'Now', plansDayAfter: 'next day', plansDayBefore: 'day before',
    plansDrag: 'Drag the white dots to pick the time',
  },
});

const warn = (err: unknown): void => console.warn(err);

/** «8», «830», «8:30», «08:30» → минуты; «24» — конец дня. Не время — null. */
export function parseHM(text: string): number | null {
  const m = /^(\d{1,2}):?(\d{2})?$/.exec(text.trim());
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2] ?? 0);
  if (h > 24 || min > 59 || (h === 24 && min > 0)) return null;
  return h * 60 + min;
}

// ---------- циферблат: 0 часов наверху, сутки — полный круг по часовой стрелке ----------
const C = 100, R_OUT = 82, R_IN = 58, R_MID = 70;
const round = (v: number): number => Math.round(v * 100) / 100;
function at(r: number, m: number): string {
  const a = (m / DAY) * Math.PI * 2;
  return `${round(C + r * Math.sin(a))} ${round(C - r * Math.cos(a))}`;
}
/** Кольцо от from до to по часовой стрелке (через полночь — тоже). */
function ring(from: number, to: number): string {
  let span = (((to - from) % DAY) + DAY) % DAY;
  if (span === 0) span = DAY - 0.5;   // весь день — почти полный круг: дуга с совпадающими концами не рисуется
  const end = from + span, large = span > DAY / 2 ? 1 : 0;
  return `M${at(R_OUT, from)}A${R_OUT} ${R_OUT} 0 ${large} 1 ${at(R_OUT, end)}L${at(R_IN, end)}A${R_IN} ${R_IN} 0 ${large} 0 ${at(R_IN, from)}Z`;
}
const esc = (s: string): string => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}
function button(className: string, text: string, label: string, onclick: () => void): HTMLButtonElement {
  const b = el('button', className, text);
  b.type = 'button';
  b.setAttribute('aria-label', label);
  b.title = label;
  b.onclick = onclick;
  return b;
}

export function mount(root: HTMLElement, arg = ''): () => void {
  const [whoArg, mode] = arg.split(':'), peek = mode === 'peek';
  let who: Who = whoArg === 'a' || whoArg === 'b' ? whoArg : session.me;
  let offset = 0;   // 0 — сегодня у хозяина расписания, −1 — вчера, 1 — завтра
  let plans: Data = {};
  let draft: Draft | null = null;
  let dragging: 'from' | 'to' | null = null, stale = false;
  let focusTasksOf = '';   // только что сохранили новый промежуток — курсор сразу в его задачи

  root.classList.toggle('is-peek', peek);
  root.innerHTML = `<div class="plans">
    <div class="plans-tabs" role="tablist"></div>
    <div class="plans-main">
      <div class="plans-left">
        <div class="plans-day"><button type="button" class="plans-arrow" data-go="-1">‹</button><h3></h3><button type="button" class="plans-arrow" data-go="1">›</button></div>
        <div class="plans-dial"></div>
        <p class="plans-zone"></p>
      </div>
      <div class="plans-right">
        <button type="button" class="plans-new"></button>
        <form class="plans-edit" hidden>
          <div class="plans-edit-times">
            <label><span></span><input name="from" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="08:00"></label>
            <span class="plans-dash">–</span>
            <label><span></span><input name="to" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="09:00"></label>
          </div>
          <input name="title" autocomplete="off">
          <p class="plans-err" role="alert"></p>
          <div class="plans-edit-btns"><button type="submit" class="plans-btn"></button><button type="button" class="plans-btn is-plain"></button></div>
        </form>
        <ol class="plans-list"></ol>
      </div>
    </div>
  </div>`;
  const q = <E extends HTMLElement>(selector: string): E => root.querySelector<E>(selector)!;
  const tabs = q('.plans-tabs'), dayTitle = q('.plans-day h3'), dial = q('.plans-dial'), zoneNote = q('.plans-zone');
  const list = q('.plans-list'), add = q<HTMLButtonElement>('.plans-new'), form = q<HTMLFormElement>('.plans-edit'), err = q('.plans-err');
  const fromIn = form.elements.namedItem('from') as HTMLInputElement, toIn = form.elements.namedItem('to') as HTMLInputElement;
  const titleIn = form.elements.namedItem('title') as HTMLInputElement, [save, cancel] = form.querySelectorAll<HTMLButtonElement>('.plans-btn');
  const [prev, next] = root.querySelectorAll<HTMLButtonElement>('.plans-arrow');
  prev.setAttribute('aria-label', t('plansPrev'));
  next.setAttribute('aria-label', t('plansNext'));
  for (const b of [prev, next]) b.onclick = () => { offset += Number(b.dataset.go); draft = null; render(); };
  add.textContent = t('plansNew');
  const [fromLabel, toLabel] = form.querySelectorAll('label span');
  fromLabel.textContent = t('plansFrom');
  toLabel.textContent = t('plansTo');
  fromIn.setAttribute('aria-label', t('plansFrom'));
  toIn.setAttribute('aria-label', t('plansTo'));
  titleIn.placeholder = t('plansWhatPh');
  titleIn.maxLength = MAX_TEXT;
  save.textContent = t('plansSave');
  cancel.textContent = t('plansCancel');

  const tabButtons = (['b', 'a'] as const).map(id => {   // как на стене: слева она, справа он
    const tab = el('button', 'plans-tab');
    tab.type = 'button';
    tab.setAttribute('role', 'tab');
    tab.innerHTML = '<span></span><time></time>';
    tab.querySelector('span')!.textContent = labelOf(id);
    tab.onclick = () => { if (who !== id) { who = id; offset = 0; draft = null; render(); } };
    tabs.append(tab);
    return { id, tab };
  });

  const ownerZone = (): string => zoneOf(who), myZone = zoneOf(session.me);
  const own = (): boolean => who === session.me && !peek;
  const day = (): string => shiftDay(timeIn(ownerZone(), store.now()).day, offset);
  const path = (...keys: string[]): string => ['plans', who, day(), ...keys].join('/');
  const blocks = (): [string, Block][] => Object.entries((plans[who]?.[day()] ?? {}) as Record<string, Block>)
    .filter(([, b]) => b && typeof b.from === 'string' && typeof b.to === 'string')
    .sort(([, x], [, y]) => x.from.localeCompare(y.from) || x.at - y.at);

  /** Время из пояса хозяина — в моё: минуты на моём циферблате и подпись (с «次日», если у меня уже другое число). */
  function mine(hm: string): { minutes: number; text: string } {
    if (who === session.me) return { minutes: minutesOf(hm), text: hm };
    const shown = timeIn(myZone, instantOf(ownerZone(), day(), hm));
    const text = shown.day === day() ? shown.hm : `${shown.hm} (${t(shown.day > day() ? 'plansDayAfter' : 'plansDayBefore')})`;
    return { minutes: shown.minutes, text };
  }

  function dayLabel(): string {
    const [y, m, d] = day().split('-').map(Number);
    const date = new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-GB', { month: 'long', day: 'numeric', weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)));
    const near = ({ [-1]: 'plansYesterday', 0: 'plansToday', 1: 'plansTomorrow' } as Record<number, string>)[offset];
    return near ? `${t(near)} · ${date}` : date;
  }

  // ---------- циферблат ----------
  function renderDial(): void {
    const all = blocks(), now = store.now();
    let svg = `<svg viewBox="0 0 200 200" role="img" aria-label="${esc(dayLabel())}"><circle class="dial-face" cx="100" cy="100" r="97"/>`;
    svg += `<path class="dial-night" d="${ring(23 * 60, 7 * 60)}"/>`;   // ночь — чуть темнее
    for (let h = 0; h < 24; h++) {
      const long = h % 3 === 0;
      svg += `<path class="dial-tick${long ? ' is-long' : ''}" d="M${at(long ? 86 : 89, h * 60)}L${at(94, h * 60)}"/>`;
      if (long) svg += `<text class="dial-num" x="${at(46, h * 60).split(' ')[0]}" y="${at(46, h * 60).split(' ')[1]}">${h}</text>`;
    }
    all.forEach(([id, b], i) => {
      if (draft?.id === id) return;
      svg += `<path class="dial-slot${draft ? ' is-dim' : ''}" data-id="${id}" fill="${COLORS[i % COLORS.length]}" d="${ring(mine(b.from).minutes, mine(b.to).minutes)}"><title>${esc(b.from + '–' + b.to + ' ' + b.title)}</title></path>`;
    });
    if (offset === 0) {
      const m = timeIn(myZone, now).minutes;
      svg += `<path class="dial-now" d="M100 100L${at(90, m)}"/>`;
    }
    if (draft) {
      svg += `<path class="dial-draft" d="${ring(draft.from, draft.to)}"/>`;
      for (const h of ['from', 'to'] as const) {
        svg += `<path class="dial-hand" d="M100 100L${at(R_OUT + 4, draft[h])}"/>`;
        const [x, y] = at(R_MID, draft[h]).split(' ');
        svg += `<circle class="dial-handle" data-h="${h}" cx="${x}" cy="${y}" r="9"><title>${t(h === 'from' ? 'plansFrom' : 'plansTo')}</title></circle>`;
      }
    }
    svg += `<circle class="dial-pin" cx="100" cy="100" r="4"/>`;
    const center = draft ? `${hmOf(draft.from)}–${hmOf(draft.to)}` : timeIn(myZone, now).hm;
    svg += `<text class="dial-center${draft ? ' is-range' : ''}" x="100" y="122">${center}</text></svg>`;
    dial.innerHTML = svg;
  }

  /** Перетаскивают стрелку: время по положению пальца, шагами по 15 минут; конец всегда позже начала. */
  function dragTo(e: PointerEvent): void {
    if (!draft || !dragging) return;
    const box = dial.getBoundingClientRect();
    const dx = e.clientX - (box.left + box.width / 2), dy = e.clientY - (box.top + box.height / 2);
    let m = Math.round(((Math.atan2(dx, -dy) / (Math.PI * 2) + 1) % 1) * DAY / STEP) * STEP % DAY;
    if (dragging === 'from') {
      if (m > draft.to - STEP) m = draft.from < DAY / 4 && m > DAY * 3 / 4 ? 0 : draft.to - STEP;   // через полночь назад — упираемся в 00:00
      draft.from = Math.max(0, m);
    } else {
      if (m <= draft.from) m = draft.to > DAY / 2 ? DAY : draft.from + STEP;                         // через полночь вперёд — упираемся в 24:00
      draft.to = Math.min(DAY, m);
    }
    fromIn.value = hmOf(draft.from);
    toIn.value = hmOf(draft.to);
    check();
    renderDial();
  }
  dial.addEventListener('pointerdown', e => {
    const target = e.target as Element;
    const handle = target.closest<SVGElement>('.dial-handle');
    if (handle && draft) {
      dragging = handle.dataset.h as 'from' | 'to';
      dial.setPointerCapture(e.pointerId);
      e.preventDefault();
      return;
    }
    const slot = target.closest<SVGElement>('.dial-slot');
    if (slot && own() && !draft) edit(slot.dataset.id!);
  });
  dial.addEventListener('pointermove', dragTo);
  const drop = (): void => {
    if (!dragging) return;
    dragging = null;
    if (stale) { stale = false; render(); }   // пока тянули, из базы что-то пришло — дорисовываем теперь
  };
  dial.addEventListener('pointerup', drop);
  dial.addEventListener('pointercancel', drop);

  // ---------- выбор времени ----------
  function check(): boolean {
    const from = parseHM(fromIn.value), to = parseHM(toIn.value);
    const problem = from === null || to === null ? 'plansErrTime' : to <= from ? 'plansErrOrder' : '';
    err.textContent = problem ? t(problem) : t('plansDrag');
    err.classList.toggle('is-bad', !!problem);
    save.disabled = !!problem;
    return !problem;
  }
  function startDraft(next: Draft): void {
    draft = next;
    fromIn.value = hmOf(next.from);
    toIn.value = hmOf(next.to);
    titleIn.value = next.title;
    render();
    check();
    titleIn.focus({ preventScroll: true });
  }
  function edit(id: string): void {
    const b = (plans[who]?.[day()] ?? {})[id] as Block | undefined;
    if (b) startDraft({ id, from: minutesOf(b.from), to: minutesOf(b.to), title: b.title });
  }
  add.onclick = () => {
    const now = timeIn(ownerZone(), store.now()).minutes;
    const from = offset === 0 ? Math.min(Math.ceil((now + 1) / 60) * 60, DAY - 60) : 9 * 60;   // со следующего ровного часа
    startDraft({ id: null, from, to: from + 60, title: '' });
  };
  for (const input of [fromIn, toIn]) {
    input.oninput = () => {
      const v = parseHM(input.value);
      if (draft && v !== null) { draft[input === fromIn ? 'from' : 'to'] = v; renderDial(); }
      check();
    };
    input.onblur = () => { const v = parseHM(input.value); if (v !== null) input.value = hmOf(v); };   // «830» → «08:30»
  }
  cancel.onclick = () => { draft = null; render(); };
  form.onsubmit = e => {
    e.preventDefault();
    if (!draft || !own() || !check()) return;
    const fields = { from: hmOf(parseHM(fromIn.value)!), to: hmOf(parseHM(toIn.value)!), title: titleIn.value.trim() };
    if (draft.id) store.update(path(draft.id), fields).catch(warn);
    else {
      const id = newId();
      focusTasksOf = id;
      store.set(path(id), { ...fields, at: Date.now() } satisfies Block).catch(warn);
    }
    draft = null;
    render();
  };

  // ---------- список ----------
  function card(id: string, b: Block, color: string, nowMin: number | null): HTMLLIElement {
    const li = el('li', 'plan');
    const from = minutesOf(b.from), to = minutesOf(b.to);
    li.classList.toggle('is-now', nowMin !== null && (to > from ? nowMin >= from && nowMin < to : nowMin >= from || nowMin < to));
    li.classList.toggle('is-editing', draft?.id === id);
    li.style.setProperty('--slot', color);
    const head = el('div', 'plan-head');
    const time = el('div', 'plan-time');
    time.append(el('strong', '', `${mine(b.from).text} – ${mine(b.to).text}`));
    if (who !== session.me) time.append(el('small', '', t('plansThere', { name: labelOf(who), from: b.from, to: b.to })));
    head.append(time);
    if (li.classList.contains('is-now')) head.append(el('span', 'plan-now', t('plansNow')));
    const tasks = Object.entries(b.tasks ?? {}).sort(([, x], [, y]) => x.at - y.at);
    if (tasks.length) head.append(el('span', 'plan-count', `${tasks.filter(([, task]) => task.done).length}/${tasks.length}`));
    if (own()) {
      head.append(button('plan-x', '✎', t('plansEdit'), () => edit(id)));
      head.append(button('plan-x', '✕', t('plansDelBlock'), () => {
        if (tasks.length && !confirm(t('plansDelAsk', { title: b.title || t('plansNoTitle') }))) return;
        if (draft?.id === id) draft = null;
        store.set(path(id), null).catch(warn);
      }));
    }
    li.append(head, el('h4', 'plan-title' + (b.title ? '' : ' is-empty'), b.title || t('plansNoTitle')));

    const ul = el('ul', 'plan-tasks');
    for (const [taskId, task] of tasks) {
      const item = el('li', task.done ? 'is-done' : '');
      const label = el('label'), box = el('input');
      box.type = 'checkbox';
      box.checked = !!task.done;
      box.disabled = !own();   // зачёркивает только хозяин: это его дела
      box.onchange = () => { store.set(path(id, 'tasks', taskId, 'done'), box.checked).catch(warn); };
      label.append(box, el('span', '', task.text));
      item.append(label);
      if (own()) item.append(button('plan-x', '✕', t('plansDelTask'), () => { store.set(path(id, 'tasks', taskId), null).catch(warn); }));
      ul.append(item);
    }
    li.append(ul);
    if (own()) {
      const addTask = el('form', 'plan-add'), input = el('input');
      input.placeholder = t('plansTaskPh');
      input.maxLength = MAX_TEXT;
      input.dataset.draft = id;   // недописанная задача переживает перерисовку, когда что-то пришло из базы
      input.setAttribute('aria-label', t('plansTaskPh'));
      addTask.append(input);
      addTask.onsubmit = e => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) return;
        input.value = '';
        store.set(path(id, 'tasks', newId()), { text, done: false, at: Date.now() } satisfies Task).catch(warn);
      };
      li.append(addTask);
    }
    return li;
  }

  function render(): void {
    if (dragging) { stale = true; return; }
    const focused = document.activeElement instanceof HTMLInputElement && list.contains(document.activeElement) ? document.activeElement : null;
    const drafts = new Map([...list.querySelectorAll<HTMLInputElement>('[data-draft]')].map(input => [input.dataset.draft!, input.value]));
    const now = store.now();
    for (const { id, tab } of tabButtons) {
      tab.querySelector('time')!.textContent = timeIn(zoneOf(id), now).hm;
      tab.classList.toggle('is-on', id === who);
      tab.setAttribute('aria-selected', String(id === who));
    }
    dayTitle.textContent = dayLabel();
    zoneNote.textContent = who === session.me ? t('plansYourTime') : t('plansTheirTime', { name: labelOf(who), time: timeIn(ownerZone(), now).hm });
    add.hidden = !own() || !!draft;
    form.hidden = !own() || !draft;
    renderDial();

    const all = blocks(), nowMin = offset === 0 ? timeIn(ownerZone(), now).minutes : null;
    list.replaceChildren(...all.map(([id, b], i) => card(id, b, COLORS[i % COLORS.length], nowMin)));
    if (!all.length) list.append(el('li', 'plans-empty', who === session.me ? t('plansEmptyMine') : t('plansEmptyTheirs', { name: labelOf(who) })));

    for (const input of list.querySelectorAll<HTMLInputElement>('[data-draft]')) input.value = drafts.get(input.dataset.draft!) ?? '';
    const key = focusTasksOf || focused?.dataset.draft;
    const again = key ? list.querySelector<HTMLInputElement>(`[data-draft="${key}"]`) : null;
    if (again) {
      if (focused) again.value = focused.value;
      again.focus({ preventScroll: !focusTasksOf });
      focusTasksOf = '';
    }
  }

  const off = store.on(data => { plans = data.plans ?? {}; render(); });
  const timer = setInterval(() => { if (!draft) render(); }, 30_000);   // часы и «正在做» идут; в полночь у хозяина лист сменится сам
  render();
  return () => { off(); clearInterval(timer); };
}
