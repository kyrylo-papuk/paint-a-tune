// Наши общие фото: фон из плавающих частиц и фото парами (mountCollage) и окно «наши фото» (openPhotoManager)
import './photos.css';
import { addText, t } from '@/core/i18n';
import { store, type PhotoMap } from '@/core/store';

// ключи с приставкой: словарь один на весь сайт, а «delete» и «done» бывают не только здесь
addText({
  zh: {
    'photos.mgrTitle': '我们的照片', 'photos.mgrHint': '照片两张一组排在一起：1+2、3+4……用 ◀ 调整顺序，想放多少都可以。',
    'photos.addPhotos': '＋ 添加照片', 'photos.done': '完成', 'photos.busy': '上传中……', 'photos.delPhoto': '删除这张照片？',
    'photos.noPhotos': '还没有照片，点「＋ 添加照片」。', 'photos.moveLeft': '往前移', 'photos.delete': '删除', 'photos.cancel': '取消',
  },
  en: {
    'photos.mgrTitle': 'Our photos', 'photos.mgrHint': 'Photos stand in pairs: 1+2, 3+4… Use ◀ to change the order. Add as many as you like.',
    'photos.addPhotos': '＋ Add photos', 'photos.done': 'Done', 'photos.busy': 'Uploading…', 'photos.delPhoto': 'Delete this photo?',
    'photos.noPhotos': 'No photos yet. Press "＋ Add photos".', 'photos.moveLeft': 'Move earlier', 'photos.delete': 'Delete', 'photos.cancel': 'Cancel',
  },
});

interface Photo { key: string; src: string }
interface Particle { x: number; y: number; z: number; r: number; a: number; vy: number; sway: number; c: string }

const num = (key: string): number => parseInt(key.slice(1), 10) || 0;
/** Ветка photos из базы → фото по порядку номеров (p1, p2…); всё, что не картинка, пропускаем. */
const listOf = (photos: PhotoMap): Photo[] => Object.entries(photos)
  .filter(([, v]) => typeof v === 'string' && v.startsWith('data:image/'))
  .sort((a, b) => num(a[0]) - num(b[0]))
  .map(([key, src]) => ({ key, src }));
// подписчиков зовут и тогда, когда фото не менялись, — по отпечатку видно, надо ли перерисовывать (хвост ловит и перестановку двух фото одной длины)
const sigOf = (list: Photo[]): string => list.map(p => `${p.key}:${p.src.length}:${p.src.slice(-24)}`).join('|');
const warn = (err: unknown): void => console.warn(err);

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string | null, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

// ---------- фон: частицы и фото ----------
const TINTS = ['255,255,255', '255,228,242', '228,216,255', '214,240,255'];
const rnd = (i: number): number => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };

/**
 * Нарисовать внутри host фон: плавающие частицы и наши фото парами. Слой лежит под содержимым host и повторяет его размер.
 * Вызывать, когда содержимое host уже построено (innerHTML стёр бы и фон). Возвращает уборку.
 */
export function mountCollage(host: HTMLElement): () => void {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = host.clientWidth, H = host.clientHeight;

  const layer = el('div', 'photo-bg');
  layer.setAttribute('aria-hidden', 'true');
  const cv = el('canvas');
  layer.append(cv);
  host.classList.add('photo-host'); // чтобы слой с отрицательным z-index не ушёл под фон самого host
  host.prepend(layer);

  // ---------- частицы: дальние мелкие и чёткие, ближние крупные и мягкие ----------
  const cx = cv.getContext('2d');
  let parts: Particle[] = [];

  function spawn(anywhere: boolean): Particle {
    const z = Math.random() ** 1.7; // 0 — далеко, 1 — близко; дальних больше
    return {
      x: Math.random() * W,
      y: anywhere ? Math.random() * H : H + 40,
      z,
      r: 1.5 + z * z * 18,
      a: 0.6 - z * 0.42,
      vy: 3 + z * 12, // пикселей в секунду — очень медленно
      sway: Math.random() * Math.PI * 2,
      c: TINTS[Math.floor(Math.random() * TINTS.length)],
    };
  }

  function resizeCanvas(): void {
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    cx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    parts = Array.from({ length: Math.round(Math.min(90, W * H / 15000)) }, () => spawn(true));
  }

  let mx = 0, my = 0, tx = 0, ty = 0, last = performance.now(), raf = 0;
  const onMove = (e: PointerEvent): void => { // положение указателя — в долях коробки host, а не экрана
    const box = host.getBoundingClientRect();
    if (!box.width || !box.height) return;
    tx = (e.clientX - box.left) / box.width - 0.5;
    ty = (e.clientY - box.top) / box.height - 0.5;
  };
  host.addEventListener('pointermove', onMove, { passive: true });

  function frame(now: number): void {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    mx += (tx - mx) * 0.03; // мышь чуть сдвигает слои — ближние сильнее
    my += (ty - my) * 0.03;
    if (cx) {
      cx.clearRect(0, 0, W, H);
      for (const p of parts) {
        p.y -= p.vy * dt;
        p.sway += dt * 0.35;
        if (p.y < -40) Object.assign(p, spawn(false));
        const x = p.x + Math.sin(p.sway) * 14 * p.z - mx * 40 * p.z;
        const y = p.y - my * 26 * p.z;
        const g = cx.createRadialGradient(x, y, 0, x, y, p.r);
        g.addColorStop(0, `rgba(${p.c},${p.a})`);
        g.addColorStop(1, `rgba(${p.c},0)`);
        cx.fillStyle = g;
        cx.beginPath();
        cx.arc(x, y, p.r, 0, Math.PI * 2);
        cx.fill();
      }
    }
    if (!reduce && !document.hidden) raf = requestAnimationFrame(frame);
  }
  const onVisible = (): void => {
    if (!document.hidden && !reduce) { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(frame); }
  };
  document.addEventListener('visibilitychange', onVisible);

  // ---------- фото: парами 1+2, 3+4…, сначала по краям ----------
  let figs: HTMLElement[] = [], sig = '';

  function layout(): void {
    const pairs = Math.ceil(figs.length / 2);
    if (!pairs || !W || !H) return;
    const n = Math.max(pairs, 6);
    const cols = Math.max(1, Math.round(Math.sqrt(n * W / H)));
    const rows = Math.ceil(n / cols);
    const cw = W / cols, ch = H / rows;
    const w = Math.max(80, Math.min(250, cw * 0.5, (ch * 0.92) / 1.32)); // высота полароида ≈ 1.32 ширины

    const slots: { x: number; y: number; score: number }[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = (c + 0.5) / cols, y = (r + 0.5) / rows;
        let score = Math.abs(x - 0.5) * 2 + Math.abs(y - 0.5) * 0.8; // края — первыми
        if (y < 0.34 && (x < 0.5 || W < 700)) score -= 0.7; // сверху заголовок (в узком окне — во всю ширину)
        slots.push({ x: x * W, y: y * H, score });
      }
    }
    slots.sort((a, b) => b.score - a.score);

    figs.forEach((f, i) => {
      const pi = i >> 1, second = i & 1, slot = slots[pi % slots.length];
      const alone = !second && i === figs.length - 1;
      const jx = (rnd(pi) - 0.5) * cw * 0.18, jy = (rnd(pi + 50) - 0.5) * ch * 0.18;
      const dx = alone ? 0 : (second ? 0.4 : -0.4) * w;
      const dy = second ? w * 0.12 : -w * 0.06;
      f.style.width = w + 'px';
      f.style.padding = `${w * 0.04}px ${w * 0.04}px ${w * 0.13}px`;
      f.style.left = (slot.x + jx + dx - w / 2) + 'px';
      f.style.top = (slot.y + jy + dy - w * 0.66) + 'px';
      f.style.zIndex = second ? '2' : '1';
      f.style.setProperty('--r', ((second ? 5 : -6) + (rnd(i + 9) - 0.5) * 6).toFixed(1) + 'deg');
      f.style.animationDelay = (-rnd(i + 3) * 12).toFixed(1) + 's';
    });
  }

  const offPhotos = store.onPhotos(photos => {
    const list = listOf(photos), next = sigOf(list);
    if (next === sig) return;
    sig = next;
    figs = list.map(p => {
      const f = el('figure'), img = new Image();
      img.decoding = 'async';
      img.alt = '';
      img.src = p.src;
      f.append(img);
      return f;
    });
    layer.replaceChildren(cv, ...figs);
    layout();
  });

  // коробка окна меняется вместе с экраном; перестраиваемся, когда размер успокоится
  let resizeTimer = 0;
  const watcher = new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (host.clientWidth === W && host.clientHeight === H) return;
      W = host.clientWidth;
      H = host.clientHeight;
      resizeCanvas();
      layout();
      if (reduce) frame(performance.now());
    }, 150);
  });
  watcher.observe(host);

  resizeCanvas();
  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    clearTimeout(resizeTimer);
    watcher.disconnect();
    offPhotos();
    host.removeEventListener('pointermove', onMove);
    document.removeEventListener('visibilitychange', onVisible);
    layer.remove();
    host.classList.remove('photo-host');
  };
}

// ---------- окно «наши фото»: добавить, удалить, поменять порядок ----------
const shrink = (file: File): Promise<string> => new Promise((ok, fail) => { // на фоне фото маленькие — 700px хватает
  const img = new Image(), url = URL.createObjectURL(file);
  const stop = (): void => { URL.revokeObjectURL(url); fail(new Error('This file is not a picture')); };
  img.onload = () => {
    const k = Math.min(1, 700 / Math.max(img.width, img.height));
    const c = el('canvas'), ctx = c.getContext('2d');
    if (!ctx || !img.width || !img.height) return stop();
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    ok(c.toDataURL('image/jpeg', 0.82));
  };
  img.onerror = stop;
  img.src = url;
});

let lastNum = 0; // последний номер, который заняли сами: загрузка идёт по одной и может пережить закрытие окна
let closeManager: (() => void) | null = null; // есть, пока окно «наши фото» открыто

/** Открыть окно «наши фото»: добавить, удалить, поменять порядок. */
export function openPhotoManager(): void {
  const ui = document.getElementById('ui');
  if (!store.unlocked || closeManager || !ui) return;

  const modal = el('div', 'modal photo-mgr');
  modal.innerHTML = `<div class="mgr-card" role="dialog" aria-modal="true">
    <h2></h2><p class="mgr-hint"></p><div class="thumbs"></div>
    <p class="mgr-busy" role="status" hidden></p>
    <div class="mgr-actions">
      <label class="btn-soft mgr-add" role="button" tabindex="0"><span></span><input type="file" accept="image/*" multiple hidden></label>
      <button type="button" class="btn-red mgr-done"></button>
    </div></div>`;
  const grid = modal.querySelector<HTMLElement>('.thumbs')!, busy = modal.querySelector<HTMLElement>('.mgr-busy')!;
  const add = modal.querySelector<HTMLElement>('.mgr-add')!, input = modal.querySelector('input')!, done = modal.querySelector<HTMLButtonElement>('.mgr-done')!;
  modal.querySelector('.mgr-card')!.setAttribute('aria-label', t('photos.mgrTitle'));
  modal.querySelector('h2')!.textContent = t('photos.mgrTitle');
  modal.querySelector('.mgr-hint')!.textContent = t('photos.mgrHint');
  add.querySelector('span')!.textContent = t('photos.addPhotos');
  done.textContent = t('photos.done');
  busy.textContent = t('photos.busy');

  let list: Photo[] = [], sig: string | null = null;
  let closeAsk: (() => void) | null = null; // есть, пока открыт вопрос «удалить?»

  const tool = (icon: string, label: string, onClick: (button: HTMLButtonElement) => void): HTMLButtonElement => {
    const b = el('button', null, icon);
    b.type = 'button';
    b.title = label;
    b.setAttribute('aria-label', label);
    b.onclick = () => onClick(b);
    return b;
  };

  function render(): void {
    grid.replaceChildren();
    if (!list.length) grid.append(el('p', 'mgr-empty', t('photos.noPhotos')));
    for (let i = 0; i < list.length; i += 2) {
      const pair = el('div', 'pair');
      list.slice(i, i + 2).forEach((p, j) => {
        const idx = i + j;
        const th = el('div', 'thumb');
        const img = new Image();
        img.src = p.src;
        img.alt = '';
        th.append(img, el('span', 'n', String(idx + 1)));
        const tools = el('div', 'thumb-tools');
        if (idx > 0) {
          tools.append(tool('◀', t('photos.moveLeft'), () => { // меняем местами с соседом слева
            const a = list[idx - 1], b = list[idx];
            store.update('photos', { [a.key]: b.src, [b.key]: a.src }).catch(warn);
          }));
        }
        tools.append(tool('✕', t('photos.delete'), button => askDelete(p, button)));
        th.append(tools);
        pair.append(th);
      });
      grid.append(pair);
    }
  }

  /** «Удалить это фото?» — своё окошко поверх окна фото вместо браузерного confirm. */
  function askDelete(p: Photo, from: HTMLElement): void {
    const box = el('div', 'modal photo-mgr');
    box.innerHTML = `<div class="mgr-card mgr-ask" role="alertdialog" aria-modal="true"><img alt=""><p></p>
      <div class="mgr-actions"><button type="button" class="btn-soft"></button><button type="button" class="btn-red"></button></div></div>`;
    const [no, yes] = box.querySelectorAll('button');
    box.querySelector('.mgr-ask')!.setAttribute('aria-label', t('photos.delPhoto'));
    box.querySelector('img')!.src = p.src;
    box.querySelector('p')!.textContent = t('photos.delPhoto');
    no.textContent = t('photos.cancel');
    yes.textContent = t('photos.delete');
    closeAsk = () => {
      closeAsk = null;
      box.remove();
      if (from.isConnected) from.focus();
    };
    no.onclick = () => closeAsk?.();
    yes.onclick = () => { closeAsk?.(); store.set('photos/' + p.key, null).catch(warn); };
    box.onclick = e => { if (e.target === box) closeAsk?.(); };
    modal.after(box);
    no.focus();
  }

  const offPhotos = store.onPhotos(photos => {
    const next = listOf(photos), nextSig = sigOf(next);
    if (nextSig === sig) return;
    list = next;
    sig = nextSig;
    closeAsk?.(); // фото могли поменяться местами — вопрос был бы уже не про то фото
    render();
  });

  input.onchange = async () => {
    const files = [...(input.files ?? [])];
    input.value = '';
    if (!files.length) return;
    busy.hidden = false;
    for (const file of files) { // по одной, чтобы не отправлять в базу всё разом
      try {
        const src = await shrink(file);
        lastNum = Math.max(lastNum, ...list.map(p => num(p.key))) + 1;
        await store.set('photos/p' + lastNum, src);
      } catch (err) { console.warn(err); }
    }
    busy.hidden = true;
  };
  add.onkeydown = e => { // label с клавиатуры сам не нажимается
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); }
  };

  const onKey = (e: KeyboardEvent): void => { // окно лежит поверх всего сайта, поэтому Esc забираем первыми
    if (e.key !== 'Escape' || e.isComposing) return;
    e.preventDefault();
    e.stopPropagation();
    if (closeAsk) closeAsk(); else close();
  };
  const close = (): void => {
    closeAsk?.();
    offPhotos();
    removeEventListener('keydown', onKey, true);
    modal.remove();
    closeManager = null;
  };
  closeManager = close;
  done.onclick = close;
  modal.onclick = e => { if (e.target === modal) close(); };
  addEventListener('keydown', onKey, true);
  ui.append(modal);
  done.focus();
}
