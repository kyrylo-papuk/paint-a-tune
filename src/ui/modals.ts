// Два окна при входе: пароль (если раздел ещё не открыт на этом устройстве) и «кто ты?».
import { t } from '@/core/i18n';
import { session, type Who } from '@/core/session';
import { store } from '@/core/store';
import { openPhotoManager } from '@/features/photos';

const host = document.getElementById('ui')!;

/** Спросить пароль. Окно нельзя закрыть: без пароля данных нет. */
export function askPassword(): void {
  const modal = document.createElement('div');
  modal.className = 'modal who-modal gate';
  modal.innerHTML = `<form class="who-card"><h2></h2><p></p>
    <input type="password" class="gate-input" autocomplete="current-password" required>
    <p class="gate-msg" role="alert" hidden></p>
    <button type="submit" class="gate-btn"></button></form>`;
  const form = modal.querySelector('form')!, input = modal.querySelector('input')!, msg = modal.querySelector<HTMLElement>('.gate-msg')!;
  modal.querySelector('h2')!.textContent = '🔒 ' + t('gateTitle');
  modal.querySelector('p')!.textContent = t('gateHint');
  modal.querySelector('.gate-btn')!.textContent = t('gateBtn');
  input.placeholder = t('gatePh');
  input.setAttribute('aria-label', t('gatePh'));
  form.onsubmit = async e => {
    e.preventDefault();
    msg.hidden = true;
    const result = await store.unlock(input.value.trim());
    msg.textContent = t(result === 'wrong' ? 'gateWrong' : 'gateError');
    msg.hidden = false;
    input.select();
  };
  host.append(modal);
  input.focus();
}

/** «Кто ты?» — выбор имени; здесь же наши фото и выход с устройства. Пока имя не выбрано, окно не закрыть. */
export function askWho(): void {
  const modal = document.createElement('div');
  modal.className = 'modal who-modal';
  modal.innerHTML = `<div class="who-card" role="dialog" aria-modal="true"><h2></h2><p></p><div class="who-btns"></div></div>`;
  const card = modal.querySelector('.who-card')!;
  modal.querySelector('h2')!.textContent = t('whoAmI');
  modal.querySelector('p')!.textContent = t('whoHint');
  for (const id of ['a', 'b'] as Who[]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = session.names[id];
    if (session.chosen && id === session.me) button.className = 'on';
    button.onclick = () => session.choose(id);
    modal.querySelector('.who-btns')!.append(button);
  }
  const close = (): void => modal.remove();
  if (store.unlocked && session.chosen) {
    const photos = document.createElement('button');
    photos.type = 'button';
    photos.className = 'photos-btn';
    photos.textContent = t('photos');
    photos.onclick = () => { close(); openPhotoManager(); };
    card.append(photos);
  }
  if (store.synced) {
    const out = document.createElement('button');
    out.type = 'button';
    out.className = 'logout';
    out.textContent = t('logout');
    out.onclick = () => store.logout();
    card.append(out);
  }
  if (session.chosen) {
    modal.onclick = e => { if (e.target === modal) close(); };
    modal.onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  }
  host.append(modal);
  modal.querySelector('button')!.focus();
}
