// Окошки поверх приложения: выбор, подтверждение, рамка для фото, просмотр. Открыто не больше одного.
import type { Halves } from './model';

export interface Modal {
  readonly el: HTMLElement;
  readonly closed: boolean;
  close(): void;
}
export interface ModalSpec {
  /** название окошка для читалок */
  label: string;
  className?: string;
  /** false — нажатие мимо листа ничего не делает: в рамке для фото так слишком легко потерять работу */
  backdrop?: boolean;
  /** что делают Esc и нажатие мимо; по умолчанию — закрыть */
  dismiss?(): void;
  /** при любом закрытии: отпустить всё, что окошко держало */
  onClose?(): void;
  /** пришли новые данные */
  sync?(state: Halves): void;
}
export interface ModalHost {
  open(spec: ModalSpec): Modal;
  sync(state: Halves): void;
  destroy(): void;
}

interface Entry extends Modal { closed: boolean; spec: ModalSpec; opener: Element | null }

/** root — коробка приложения, в неё кладутся окошки; behind — всё, что под ними: пока окошко открыто, оно не ловит ни клавиши, ни нажатия. */
export function createModalHost(root: HTMLElement, behind: HTMLElement): ModalHost {
  let current: Entry | null = null;

  function shut(entry: Entry, refocus: boolean): void {
    if (entry.closed) return;
    entry.closed = true;
    entry.el.remove();
    if (current === entry) {
      current = null;
      behind.inert = false;
    }
    try { entry.spec.onClose?.(); } catch (err) { console.warn(err); }
    if (refocus && entry.opener instanceof HTMLElement && entry.opener.isConnected) entry.opener.focus({ preventScroll: true });
  }
  const dismiss = (entry: Entry): void => { if (entry.spec.dismiss) entry.spec.dismiss(); else entry.close(); };

  const onKey = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || e.defaultPrevented || !current) return;
    e.preventDefault(); // окно приложения закрывается по Esc, только если событие никто не забрал; забираем — закрыться должно окошко
    dismiss(current);
  };
  document.addEventListener('keydown', onKey);

  return {
    open(spec) {
      // новое окошко встаёт на место прежнего и потом вернёт фокус туда же, откуда пришли в первое
      const opener = current ? current.opener : document.activeElement;
      const el = document.createElement('div');
      el.className = `app-modal hv-modal ${spec.className ?? ''}`;
      if (current) {
        el.classList.add('is-next'); // затемнение уже было — второй раз ему проявляться незачем
        shut(current, false);
      }
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-label', spec.label);
      el.tabIndex = -1;
      const entry: Entry = { el, closed: false, spec, opener, close: () => shut(entry, true) };
      // закрываем, только если и нажали, и отпустили на затемнении: фото тянут пальцем, и палец легко уезжает за лист
      let pressed = false;
      el.addEventListener('pointerdown', e => { pressed = e.target === el; });
      el.addEventListener('click', e => {
        if (e.target === el && pressed && spec.backdrop !== false) dismiss(entry);
        pressed = false;
      });
      root.append(el);
      behind.inert = true;
      current = entry;
      el.focus({ preventScroll: true });
      return entry;
    },
    sync(state) { current?.spec.sync?.(state); },
    destroy() {
      if (current) shut(current, false);
      document.removeEventListener('keydown', onKey);
    },
  };
}
