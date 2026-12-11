// Вторая половинка рядом с моей — и в рамке для фото, и в камере: по ней подгоняем свою.
import { t } from '@/core/i18n';
import { store } from '@/core/store';
import type { Modal } from './dialog';
import { el } from './dom';
import { isPicture } from './image';

/** Возвращает «показать вот эту картинку»; null — её ещё нет, тогда на её месте подпись, чья половинка тут появится. */
export function partnerPane(theirs: HTMLElement, modal: Modal, partner: string): (blob: string | null) => void {
  let shown: string | null | undefined;
  const ghost = (): void => {
    theirs.classList.remove('is-loading');
    theirs.replaceChildren(el('p', 'hv-ghost', t('halvesGhost', { name: partner })));
  };
  return blob => {
    if (blob === shown) return;
    shown = blob;
    if (!blob) return ghost();
    theirs.classList.add('is-loading');
    theirs.replaceChildren();
    store.getBlob(blob).then(url => {
      if (modal.closed || shown !== blob) return;
      if (!isPicture(url)) return ghost();
      const img = new Image();
      img.alt = t('halvesHalfOf', { name: partner });
      img.draggable = false;
      img.src = url;
      theirs.classList.remove('is-loading');
      theirs.replaceChildren(img);
    }).catch(err => {
      console.warn(err);
      if (!modal.closed && shown === blob) ghost();
    });
  };
}
