// Рамка 3:4 для моей половинки: фото двигают, приближают, зеркалят и поворачивают, пока жест не встанет вплотную к внутреннему краю.
import { t } from '@/core/i18n';
import type { Who } from '@/core/session';
import { store } from '@/core/store';
import type { ModalHost } from './dialog';
import { btn, el, ICON } from './dom';
import { clampCrop, coverScale, drawCrop, freeCanvas, HALF_H, HALF_W, isPicture, loadPhoto, renderHalf, type Crop, type Turn } from './image';
import type { Challenge, Halves } from './model';

const MAX_ZOOM = 4;
/** Через сколько сказать, что сохранение затянулось: без сети запись в базу не падает, а молча ждёт. */
const SLOW_MS = 8000;

export interface CropperOptions {
  challenge: Challenge;
  me: Who;
  other: Who;
  /** имя второго */
  partner: string;
  file: Blob;
  /** Сохранить готовую половинку. cancelled() — пока шло сохранение, нажали «отмена». Исключение оставляет рамку открытой. */
  save(dataUrl: string, cancelled: () => boolean): Promise<void>;
  /** фото не открылось */
  failed(): void;
  /** задание удалили, пока рамка была открыта */
  gone(): void;
}
interface Point { x: number; y: number }

export function openCropper(host: ModalHost, state: Halves, o: CropperOptions): void {
  const id = o.challenge.id, pointers = new Map<number, Point>();
  const crop: Crop = { turn: 0, flip: false, scale: 1, cx: HALF_W / 2, cy: HALF_H / 2 };
  let photo: HTMLCanvasElement | null = null, busy = false, cancelled = false, frame = 0, slowTimer = 0;
  let partnerShown: string | null | undefined;

  const cancel = (): void => { cancelled = true; modal.close(); };
  const modal = host.open({
    label: t('halvesCrop'), className: 'hv-modal-crop', backdrop: false, dismiss: cancel,
    sync(next) {
      if (!next.challenges.some(c => c.id === id)) { cancel(); o.gone(); } else showPartner(next.pics[id]?.[o.other]?.blob ?? null);
    },
    onClose() {
      cancelAnimationFrame(frame);
      window.clearTimeout(slowTimer);
      resize.disconnect();
      freeCanvas(photo);
      freeCanvas(view);
      photo = null;
    },
  });

  const sheet = el('div', `hv-sheet hv-crop is-${o.me} is-loading`);
  sheet.innerHTML = `
    <header class="hv-crop-head"><h3 class="hv-sheet-title"><span class="hv-emoji" aria-hidden="true"></span><span></span></h3><p class="hv-crop-hint"></p></header>
    <div class="hv-edge-row"><span class="hv-edge"></span><i></i></div>
    <div class="hv-stage">
      <div class="hv-mine" tabindex="0" role="application"><canvas></canvas><p class="hv-mine-note"></p><span class="hv-tip"></span></div>
      <div class="hv-theirs"></div>
    </div>
    <div class="hv-tools">
      <label class="hv-zoom"><span aria-hidden="true">−</span><input type="range" min="1" max="${MAX_ZOOM}" step="0.01" value="1"><span aria-hidden="true">+</span></label>
    </div>
    <p class="hv-msg" role="alert" hidden></p>
    <div class="hv-actions"></div>`;
  const $ = <T extends HTMLElement>(selector: string): T => sheet.querySelector<T>(selector)!;
  const mine = $('.hv-mine'), view = $<HTMLCanvasElement>('canvas'), note = $('.hv-mine-note'), tip = $('.hv-tip'), theirs = $('.hv-theirs');
  const range = $<HTMLInputElement>('.hv-zoom input'), msg = $('.hv-msg');
  const tool = (icon: string, text: string): HTMLButtonElement => {
    const button = btn('hv-tool');
    button.innerHTML = icon;
    button.append(el('span', '', text));
    return button;
  };
  const mirror = tool(ICON.mirror, t('halvesMirror')), rotate = tool(ICON.rotate, t('halvesRotate'));
  const no = btn('btn-soft', t('halvesCancel')), yes = btn('btn-red hv-save', t('halvesSave'));
  const controls = [range, mirror, rotate, yes];

  $('.hv-emoji').textContent = o.challenge.emoji;
  $('.hv-sheet-title span:last-child').textContent = o.challenge.title;
  $('.hv-crop-hint').textContent = o.challenge.by ? t('halvesCropHint') : o.challenge.hint;
  // стрелка смотрит вниз, на пунктир: у него подпись стоит с моей стороны от стыка
  const edge = t('halvesEdge', { name: o.partner });
  $('.hv-edge').textContent = o.me === 'a' ? `${edge} ↓` : `↓ ${edge}`;
  mine.setAttribute('aria-label', t('halvesFrame'));
  note.textContent = t('halvesOpening');
  tip.textContent = t('halvesCropTip');
  range.setAttribute('aria-label', t('halvesZoom'));
  mirror.setAttribute('aria-pressed', 'false');
  $('.hv-tools').append(mirror, rotate);
  $('.hv-actions').append(no, yes);
  for (const control of controls) control.disabled = true;

  // ---------- рисование ----------
  const paint = (): void => {
    cancelAnimationFrame(frame);
    frame = 0;
    const ctx = photo && view.getContext('2d');
    if (!photo || !ctx) return;
    ctx.imageSmoothingQuality = 'medium';
    drawCrop(ctx, photo, crop);
  };
  const repaint = (): void => { if (!frame) frame = requestAnimationFrame(paint); };

  /** После любого изменения: вернуть фото в рамку, подвинуть ползунок, перерисовать. */
  const settle = (): void => {
    if (!photo) return;
    clampCrop(crop, photo, MAX_ZOOM);
    const zoom = crop.scale / coverScale(photo, crop.turn);
    range.value = String(zoom);
    range.setAttribute('aria-valuetext', Math.round(zoom * 100) + '%');
    repaint();
  };
  /** Приблизить вокруг точки рамки: то, что было под ней, под ней и остаётся. */
  const zoomBy = (factor: number, ax = HALF_W / 2, ay = HALF_H / 2): void => {
    if (!photo) return;
    const base = coverScale(photo, crop.turn);
    const next = Math.min(Math.max(crop.scale * factor, base), base * MAX_ZOOM), k = next / crop.scale;
    crop.cx = ax - (ax - crop.cx) * k;
    crop.cy = ay - (ay - crop.cy) * k;
    crop.scale = next;
    settle();
  };

  // холст рамки держим в настоящих пикселях экрана, иначе на телефоне фото в ней мутное
  const resize = new ResizeObserver(([entry]) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const width = Math.round(entry.contentRect.width * dpr), height = Math.round(entry.contentRect.height * dpr);
    if (!width || !height || (view.width === width && view.height === height)) return;
    view.width = width;
    view.height = height;
    paint(); // сразу, не дожидаясь кадра: смена размера стирает холст
  });
  resize.observe(mine);

  // ---------- палец, мышь, клавиши ----------
  const touched = (): void => tip.classList.add('is-off');
  /** точка экрана → точка половинки 720×960 */
  const at = (e: MouseEvent): Point => {
    const box = mine.getBoundingClientRect();
    return { x: (e.clientX - box.left) * HALF_W / box.width, y: (e.clientY - box.top) * HALF_H / box.height };
  };
  mine.addEventListener('pointerdown', e => {
    if (!photo || busy || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault(); // чтобы не выделялся текст вокруг и браузер не начинал «тащить картинку»
    mine.focus({ preventScroll: true });
    try { mine.setPointerCapture(e.pointerId); } catch { /* палец уже убрали */ }
    pointers.set(e.pointerId, at(e));
    touched();
  });
  mine.addEventListener('pointermove', e => {
    const was = pointers.get(e.pointerId);
    if (!was || busy) return;
    const now = at(e);
    pointers.set(e.pointerId, now);
    if (pointers.size === 1) {
      crop.cx += now.x - was.x;
      crop.cy += now.y - was.y;
      settle();
    } else if (pointers.size === 2) {
      // щипок: второй палец на месте, этот сдвинулся — середина между ними уехала, расстояние изменилось
      const still = [...pointers].find(([pointer]) => pointer !== e.pointerId)![1];
      const middle = { x: (now.x + still.x) / 2, y: (now.y + still.y) / 2 };
      crop.cx += middle.x - (was.x + still.x) / 2;
      crop.cy += middle.y - (was.y + still.y) / 2;
      const before = Math.hypot(was.x - still.x, was.y - still.y), after = Math.hypot(now.x - still.x, now.y - still.y);
      zoomBy(before > 1 ? after / before : 1, middle.x, middle.y);
    }
  });
  const release = (e: PointerEvent): void => { pointers.delete(e.pointerId); };
  mine.addEventListener('pointerup', release);
  mine.addEventListener('pointercancel', release);
  mine.addEventListener('lostpointercapture', release);

  mine.addEventListener('wheel', e => {
    e.preventDefault(); // иначе вместо фото поедет страница под рамкой
    if (!photo || busy) return;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1; // мышь считает то пикселями, то строками, то страницами
    const point = at(e);
    zoomBy(Math.exp(-e.deltaY * unit * (e.ctrlKey ? .01 : .0015)), point.x, point.y); // с Ctrl приходит щипок по тачпаду — он мельче
    touched();
  }, { passive: false });

  mine.addEventListener('keydown', e => {
    if (!photo || busy) return;
    const step = e.shiftKey ? 48 : 12;
    const moves: Record<string, [number, number] | undefined> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const move = moves[e.key];
    if (move) {
      crop.cx += move[0];
      crop.cy += move[1];
      settle();
    } else if (e.key === '+' || e.key === '=') zoomBy(1.1);
    else if (e.key === '-' || e.key === '_') zoomBy(1 / 1.1);
    else return;
    e.preventDefault();
    touched();
  });

  range.addEventListener('input', () => {
    if (photo) zoomBy(Number(range.value) * coverScale(photo, crop.turn) / crop.scale);
  });
  mirror.onclick = () => {
    // отражаем то, что видно в рамке: центр фото переезжает на другую сторону от её середины
    crop.flip = !crop.flip;
    crop.cx = HALF_W - crop.cx;
    mirror.setAttribute('aria-pressed', String(crop.flip));
    settle();
  };
  rotate.onclick = () => {
    // крутим вокруг середины рамки: что было в ней по центру, там и остаётся.
    // У отражённого фото «по часовой» на экране — это «против часовой» для самого фото.
    const dx = crop.cx - HALF_W / 2, dy = crop.cy - HALF_H / 2;
    crop.turn = ((crop.turn + (crop.flip ? 270 : 90)) % 360) as Turn;
    crop.cx = HALF_W / 2 - dy;
    crop.cy = HALF_H / 2 + dx;
    settle();
  };

  // ---------- сохранение ----------
  const say = (text: string): void => {
    msg.textContent = text;
    msg.hidden = !text;
  };
  const setBusy = (on: boolean): void => {
    busy = on;
    sheet.classList.toggle('is-busy', on);
    sheet.setAttribute('aria-busy', String(on));
    for (const control of controls) control.disabled = on;
    yes.textContent = t(on ? 'halvesSaving' : 'halvesSave');
    window.clearTimeout(slowTimer);
    if (on) slowTimer = window.setTimeout(() => say(t('halvesSaveSlow')), SLOW_MS);
  };
  no.onclick = cancel;
  yes.onclick = async () => {
    if (!photo || busy) return;
    say('');
    setBusy(true);
    try {
      await o.save(renderHalf(photo, crop), () => cancelled);
      modal.close();
    } catch (err) {
      console.warn(err);
      if (modal.closed) return;
      setBusy(false);
      say(t('halvesSaveFailed'));
    }
  };

  // ---------- вторая половинка рядом: по ней и выравниваем свою ----------
  const ghost = (): void => {
    theirs.classList.remove('is-loading');
    theirs.replaceChildren(el('p', 'hv-ghost', t('halvesGhost', { name: o.partner })));
  };
  function showPartner(blob: string | null): void {
    if (blob === partnerShown) return;
    partnerShown = blob;
    if (!blob) return ghost();
    theirs.classList.add('is-loading');
    theirs.replaceChildren();
    store.getBlob(blob).then(url => {
      if (modal.closed || partnerShown !== blob) return;
      if (!isPicture(url)) return ghost();
      const img = new Image();
      img.alt = t('halvesHalfOf', { name: o.partner });
      img.draggable = false;
      img.src = url;
      theirs.classList.remove('is-loading');
      theirs.replaceChildren(img);
    }).catch(err => {
      console.warn(err);
      if (!modal.closed && partnerShown === blob) ghost();
    });
  }

  modal.el.append(sheet);
  showPartner(state.pics[id]?.[o.other]?.blob ?? null);
  mine.focus({ preventScroll: true });

  loadPhoto(o.file).then(canvas => {
    if (modal.closed) return freeCanvas(canvas);
    photo = canvas;
    crop.scale = coverScale(canvas, crop.turn);
    sheet.classList.remove('is-loading');
    note.hidden = true;
    for (const control of controls) control.disabled = false;
    settle();
  }, err => {
    console.warn(err);
    if (modal.closed) return;
    modal.close();
    o.failed();
  });
}
