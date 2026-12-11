// Готовая пара крупно: одна картинка 1440×960, под ней — кто и когда снял свою половину, и кнопка «сохранить».
import { t } from '@/core/i18n';
import type { Who } from '@/core/session';
import { store } from '@/core/store';
import type { ModalHost } from './dialog';
import { btn, el } from './dom';
import { freeCanvas, isPicture, joinHalves, loadImage, toJpeg } from './image';
import { fmtDate, isWhole, SIDES, type Challenge, type Halves } from './model';

const QUALITY = .92;

export interface ViewerOptions {
  challenge: Challenge;
  names: Record<Who, string>;
  /** «поменять мою половинку» */
  change(): void;
  /** отдать файл на скачивание */
  download(blob: Blob, name: string): void;
}

async function loadHalf(blob: string): Promise<HTMLImageElement> {
  const url = await store.getBlob(blob);
  if (!isPicture(url)) throw new Error('half is missing');
  return loadImage(url);
}

/** Имя файла: у готовых заданий — их id, у своих — название без знаков, которые не любят файловые системы. */
function fileName(challenge: Challenge): string {
  // eslint-disable-next-line no-control-regex -- управляющие символы в имени файла как раз и вычищаем
  const own = challenge.by ? challenge.title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim() : '';
  return `two-halves-${own || challenge.id}.jpg`;
}

export function openViewer(host: ModalHost, state: Halves, o: ViewerOptions): void {
  const id = o.challenge.id;
  let joined: HTMLCanvasElement | null = null, shown = '';

  const modal = host.open({
    label: o.challenge.title, className: 'hv-modal-view', sync: show,
    onClose() {
      freeCanvas(joined);
      joined = null;
    },
  });

  const box = el('div', 'hv-view'), head = el('header', 'hv-view-head'), title = el('h3', 'hv-view-title');
  const emoji = el('span', 'hv-emoji', o.challenge.emoji), close = btn('hv-x', '✕', t('halvesClose'));
  const print = el('figure', 'hv-print is-loading'), frame = el('div', 'hv-print-pic'), picture = new Image(), caption = el('figcaption', 'hv-print-cap');
  const note = el('p', 'hv-print-note'), actions = el('div', 'hv-actions');
  const change = btn('btn-soft', t('halvesViewChange')), save = btn('btn-red', t('halvesViewSave'));
  const by = { a: el('span'), b: el('span') };

  emoji.setAttribute('aria-hidden', 'true');
  title.append(emoji, el('span', '', o.challenge.title));
  head.append(title, close);
  picture.alt = t('halvesViewAlt', { a: o.names.a, b: o.names.b, title: o.challenge.title });
  picture.hidden = true;
  note.hidden = true;
  frame.append(picture, note);
  caption.append(by.a, by.b);
  print.append(frame, caption);
  actions.append(change, save);
  box.append(head, print, actions, el('p', 'hv-view-hold', t('halvesViewHold')));
  save.disabled = true;

  close.onclick = () => modal.close();
  change.onclick = () => o.change();
  save.onclick = () => {
    if (!joined) return;
    toJpeg(joined, QUALITY).then(blob => { if (!modal.closed) o.download(blob, fileName(o.challenge)); }, err => console.warn(err));
  };

  function show(next: Halves): void {
    const pair = next.pics[id];
    // пару разобрали или задание удалили — показывать больше нечего
    if (!isWhole(pair) || !next.challenges.some(c => c.id === id)) return modal.close();
    for (const who of SIDES) by[who].replaceChildren(el('b', '', o.names[who]), el('small', '', fmtDate(pair[who].at)));
    const key = pair.a.blob + '|' + pair.b.blob;
    if (key === shown) return;
    shown = key;
    print.classList.add('is-loading');
    note.hidden = true;
    Promise.all([loadHalf(pair.a.blob), loadHalf(pair.b.blob)]).then(([left, right]) => {
      if (modal.closed || shown !== key) return;
      freeCanvas(joined);
      joined = joinHalves(left, right);
      // показываем картинкой, а не холстом: на телефоне её можно сохранить долгим нажатием (в WeChat иначе никак)
      picture.src = joined.toDataURL('image/jpeg', QUALITY);
      picture.hidden = false;
      print.classList.remove('is-loading');
      save.disabled = false;
    }).catch(err => {
      console.warn(err);
      if (modal.closed || shown !== key) return;
      shown = ''; // следующая весть из базы попробует ещё раз
      print.classList.remove('is-loading');
      note.textContent = t('halvesViewFailed');
      note.hidden = false;
    });
  }

  modal.el.append(box);
  show(state);
}
