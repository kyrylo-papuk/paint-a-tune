// Расписание на день: у каждого своё. Промежутки времени («8:00–12:00 занятия»), а в них — задачи, которые зачёркиваются, когда сделаны.
// Заполняет каждый только своё; чужое видно, и его время пересчитано в твоё: у неё на 8 часов больше, у него — на 8 меньше.
// Каждый день — свой лист: число берётся по часам хозяина расписания, поэтому в полночь у него начинается чистый день.
import './plans.css';
import { addText, lang, t } from '@/core/i18n';
import { instantOf, shiftDay, timeIn, zoneOf } from '@/core/clock';
import { newId } from '@/core/ids';
import { session, type Who } from '@/core/session';
import { store, type Data } from '@/core/store';

interface Task { text: string; done?: boolean; at: number }
interface Block { from: string; to: string; title: string; at: number; tasks?: Record<string, Task> }

const MAX_TEXT = 200;

addText({
  zh: {
    plansMine: '我的', plansToday: '今天', plansTomorrow: '明天', plansYesterday: '昨天',
    plansPrev: '前一天', plansNext: '后一天',
    plansEmptyMine: '今天还没有安排。在下面加一个时间段吧，比如 08:00–12:00 上课。',
    plansEmptyTheirs: '{name} 这天还没有写安排。',
    plansAddTitle: '加一个时间段', plansFrom: '从', plansTo: '到', plansWhatPh: '做什么，比如：上课', plansAdd: '添加',
    plansTaskPh: '+ 加一个任务，回车', plansDelBlock: '删除这个时间段', plansDelTask: '删除任务',
    plansDelAsk: '删除「{title}」和里面的任务吗？',
    plansYourTime: '时间按你那边显示（{zone}）', plansTheirTime: '已换算成你的时间 · {name} 那边是 {time}',
    plansThere: '{name} 那边 {from}–{to}', plansNow: '正在做', plansDayAfter: '次日', plansDayBefore: '前一天',
    plansZoneA: '葡萄牙', plansZoneB: '中国',
  },
  en: {
    plansMine: 'Mine', plansToday: 'Today', plansTomorrow: 'Tomorrow', plansYesterday: 'Yesterday',
    plansPrev: 'Previous day', plansNext: 'Next day',
    plansEmptyMine: 'Nothing planned yet. Add a time slot below, for example 08:00–12:00 classes.',
    plansEmptyTheirs: '{name} has no plans for this day yet.',
    plansAddTitle: 'Add a time slot', plansFrom: 'From', plansTo: 'To', plansWhatPh: 'What, e.g. classes', plansAdd: 'Add',
    plansTaskPh: '+ Add a task, press Enter', plansDelBlock: 'Delete this time slot', plansDelTask: 'Delete task',
    plansDelAsk: 'Delete “{title}” and its tasks?',
    plansYourTime: 'Times are yours ({zone})', plansTheirTime: 'Shown in your time · it is {time} for {name}',
    plansThere: '{from}–{to} for {name}', plansNow: 'Now', plansDayAfter: 'next day', plansDayBefore: 'day before',
    plansZoneA: 'Portugal', plansZoneB: 'China',
  },
});

const warn = (err: unknown): void => console.warn(err);
const isWho = (v: string | undefined): v is Who => v === 'a' || v === 'b';
const minutesOf = (hm: string): number => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

export function mount(root: HTMLElement, arg?: string): () => void {
  let who: Who = isWho(arg) ? arg : session.me;
  let offset = 0;   // 0 — сегодня у хозяина расписания, −1 — вчера, 1 — завтра
  let plans: Data = {};

  root.innerHTML = `<div class="plans-scroll"><div class="plans">
    <div class="plans-tabs" role="tablist"></div>
    <div class="plans-day"><button type="button" class="plans-arrow" data-go="-1">‹</button><h3></h3><button type="button" class="plans-arrow" data-go="1">›</button></div>
    <p class="plans-zone"></p>
    <ol class="plans-list"></ol>
    <form class="plans-add">
      <h4></h4>
      <div class="plans-add-row">
        <label><span></span><input type="time" name="from" value="08:00" required></label>
        <label><span></span><input type="time" name="to" value="12:00" required></label>
        <input type="text" name="title" required>
        <button type="submit" class="plans-btn"></button>
      </div>
    </form>
  </div></div>`;
  const q = <E extends HTMLElement>(selector: string): E => root.querySelector<E>(selector)!;
  const tabs = q('.plans-tabs'), dayTitle = q('.plans-day h3'), zoneNote = q('.plans-zone'), list = q('.plans-list');
  const form = q<HTMLFormElement>('.plans-add');
  const [prev, next] = root.querySelectorAll<HTMLButtonElement>('.plans-arrow');
  prev.setAttribute('aria-label', t('plansPrev'));
  next.setAttribute('aria-label', t('plansNext'));
  for (const button of [prev, next]) button.onclick = () => { offset += Number(button.dataset.go); render(); };
  form.querySelector('h4')!.textContent = t('plansAddTitle');
  const [fromLabel, toLabel] = form.querySelectorAll('label span');
  fromLabel.textContent = t('plansFrom');
  toLabel.textContent = t('plansTo');
  const titleInput = form.elements.namedItem('title') as HTMLInputElement;
  titleInput.placeholder = t('plansWhatPh');
  titleInput.maxLength = MAX_TEXT;
  form.querySelector('button')!.textContent = t('plansAdd');

  const tabButtons = (['a', 'b'] as const).map(id => {
    const tab = el('button', 'plans-tab');
    tab.type = 'button';
    tab.setAttribute('role', 'tab');
    tab.innerHTML = '<span class="plans-tab-name"></span><time></time>';
    tab.querySelector('.plans-tab-name')!.textContent = id === session.me ? `${session.names[id]} · ${t('plansMine')}` : session.names[id];
    tab.onclick = () => { who = id; offset = 0; render(); };
    tabs.append(tab);
    return { id, tab };
  });

  const ownerZone = (): string => zoneOf(who), myZone = zoneOf(session.me);
  const today = (): string => timeIn(ownerZone(), store.now()).day;
  const day = (): string => shiftDay(today(), offset);
  const path = (...keys: string[]): string => ['plans', who, day(), ...keys].join('/');

  /** Время из пояса хозяина — в моё; если там уже другое число, к нему приписка «次日» или «前一天». */
  function mine(hm: string): string {
    const shown = timeIn(myZone, instantOf(ownerZone(), day(), hm));
    if (shown.day === day()) return shown.hm;
    return `${shown.hm} (${t(shown.day > day() ? 'plansDayAfter' : 'plansDayBefore')})`;
  }

  function dayLabel(): string {
    const [y, m, d] = day().split('-').map(Number);
    const date = new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-GB', { month: 'long', day: 'numeric', weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)));
    const near = { [-1]: 'plansYesterday', 0: 'plansToday', 1: 'plansTomorrow' }[offset];
    return near ? `${t(near)} · ${date}` : date;
  }

  function renderTabs(): void {
    const now = store.now();
    for (const { id, tab } of tabButtons) {
      tab.querySelector('time')!.textContent = timeIn(zoneOf(id), now).hm;
      tab.classList.toggle('is-on', id === who);
      tab.setAttribute('aria-selected', String(id === who));
    }
  }

  function blockView(id: string, block: Block, own: boolean, nowMin: number | null): HTMLLIElement {
    const li = el('li', 'plan');
    const from = minutesOf(block.from), to = minutesOf(block.to);
    const now = nowMin !== null && (to > from ? nowMin >= from && nowMin < to : nowMin >= from || nowMin < to);   // «22:00–02:00» — через полночь
    li.classList.toggle('is-now', now);
    const head = el('div', 'plan-head');
    const time = el('div', 'plan-time');
    if (own) {
      for (const key of ['from', 'to'] as const) {
        const input = el('input', 'plan-hm');
        input.type = 'time';
        input.value = block[key];
        input.setAttribute('aria-label', t(key === 'from' ? 'plansFrom' : 'plansTo'));
        input.dataset.keep = key + id;
        input.onchange = () => { if (input.value) store.set(path(id, key), input.value).catch(warn); };
        time.append(input);
        if (key === 'from') time.append(el('span', 'plan-dash', '–'));
      }
    } else {
      time.append(el('strong', '', `${mine(block.from)} – ${mine(block.to)}`));
      time.append(el('small', '', t('plansThere', { name: session.names[who], from: block.from, to: block.to })));
    }
    head.append(time);
    if (now) head.append(el('span', 'plan-now', t('plansNow')));
    const tasks = Object.entries(block.tasks ?? {}).sort(([, x], [, y]) => x.at - y.at);
    if (tasks.length) head.append(el('span', 'plan-count', `${tasks.filter(([, task]) => task.done).length}/${tasks.length}`));
    if (own) {
      const del = el('button', 'plan-x', '✕');
      del.type = 'button';
      del.setAttribute('aria-label', t('plansDelBlock'));
      del.title = t('plansDelBlock');
      del.onclick = () => {
        if (tasks.length && !confirm(t('plansDelAsk', { title: block.title }))) return;
        store.set(path(id), null).catch(warn);
      };
      head.append(del);
    }
    li.append(head);

    if (own) {
      const title = el('input', 'plan-title');
      title.value = block.title;
      title.maxLength = MAX_TEXT;
      title.setAttribute('aria-label', t('plansWhatPh'));
      title.dataset.keep = 'title' + id;
      title.onchange = () => { const text = title.value.trim(); if (text) store.set(path(id, 'title'), text).catch(warn); else title.value = block.title; };
      li.append(title);
    } else li.append(el('h4', 'plan-title', block.title));

    const ul = el('ul', 'plan-tasks');
    for (const [taskId, task] of tasks) {
      const item = el('li', task.done ? 'is-done' : '');
      const label = el('label');
      const box = el('input');
      box.type = 'checkbox';
      box.checked = !!task.done;
      box.disabled = !own;   // зачёркивает только хозяин: это его дела
      box.onchange = () => { store.set(path(id, 'tasks', taskId, 'done'), box.checked).catch(warn); };
      label.append(box, el('span', '', task.text));
      item.append(label);
      if (own) {
        const del = el('button', 'plan-x', '✕');
        del.type = 'button';
        del.setAttribute('aria-label', t('plansDelTask'));
        del.onclick = () => { store.set(path(id, 'tasks', taskId), null).catch(warn); };
        item.append(del);
      }
      ul.append(item);
    }
    li.append(ul);
    if (own) {
      const add = el('form', 'plan-add');
      const input = el('input');
      input.placeholder = t('plansTaskPh');
      input.maxLength = MAX_TEXT;
      input.dataset.draft = id;   // недописанная задача переживает перерисовку, когда что-то пришло из базы
      add.append(input);
      add.onsubmit = e => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) return;
        input.value = '';
        store.set(path(id, 'tasks', newId()), { text, done: false, at: Date.now() } satisfies Task).catch(warn);
      };
      li.append(add);
    }
    return li;
  }

  function render(): void {
    // что человек сейчас печатает, не должно пропасть, когда список рисуется заново
    const focused = document.activeElement instanceof HTMLInputElement && list.contains(document.activeElement) ? document.activeElement : null;
    const drafts = new Map([...list.querySelectorAll<HTMLInputElement>('[data-draft]')].map(input => [input.dataset.draft!, input.value]));

    const own = who === session.me;
    renderTabs();
    dayTitle.textContent = dayLabel();
    zoneNote.textContent = own
      ? t('plansYourTime', { zone: t(who === 'a' ? 'plansZoneA' : 'plansZoneB') })
      : t('plansTheirTime', { name: session.names[who], time: timeIn(ownerZone(), store.now()).hm });
    form.hidden = !own;

    const blocks = Object.entries((plans[who]?.[day()] ?? {}) as Record<string, Block>)
      .filter(([, block]) => block && typeof block.from === 'string' && typeof block.to === 'string')
      .sort(([, x], [, y]) => x.from.localeCompare(y.from) || x.at - y.at);
    const nowMin = offset === 0 ? timeIn(ownerZone(), store.now()).minutes : null;
    list.replaceChildren(...blocks.map(([id, block]) => blockView(id, block, own, nowMin)));
    if (!blocks.length) list.append(el('li', 'plans-empty', own ? t('plansEmptyMine') : t('plansEmptyTheirs', { name: session.names[who] })));

    for (const input of list.querySelectorAll<HTMLInputElement>('[data-draft]')) input.value = drafts.get(input.dataset.draft!) ?? '';
    // поле, в котором сейчас пишут, возвращаем с тем, что в нём было, — и курсор туда же
    const key = focused?.dataset.draft ?? focused?.dataset.keep;
    const again = key ? [...list.querySelectorAll<HTMLInputElement>('input')].find(input => (input.dataset.draft ?? input.dataset.keep) === key) : null;
    if (focused && again) {
      again.value = focused.value;
      again.focus();
      if (again.type === 'text' || again.type === '') again.setSelectionRange(focused.selectionStart, focused.selectionEnd);
    }
  }

  form.onsubmit = e => {
    e.preventDefault();
    const fields = new FormData(form), title = String(fields.get('title') ?? '').trim();
    const from = String(fields.get('from') ?? ''), to = String(fields.get('to') ?? '');
    if (!title || !from || !to || who !== session.me) return;
    titleInput.value = '';
    store.set(path(newId()), { from, to, title, at: Date.now() } satisfies Block).catch(warn);
  };

  const off = store.on(data => { plans = data.plans ?? {}; render(); });
  // часы во вкладках и «正在做» идут сами; в полночь у хозяина «сегодня» сменится и лист станет чистым
  const timer = setInterval(render, 30_000);
  render();
  return () => { off(); clearInterval(timer); };
}
