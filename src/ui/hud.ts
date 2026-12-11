// Уголок комнаты: чьё это устройство, язык и откуда берутся данные.
import { lang, switchLang, t } from '@/core/i18n';
import { session } from '@/core/session';
import { store } from '@/core/store';
import { askWho } from './modals';

export function mountHud(): void {
  const hud = document.createElement('div');
  hud.className = 'hud';
  hud.innerHTML = `<span class="hud-brand"></span><span class="hud-gap"></span><span class="hud-sync" role="status"></span>
    <button type="button" class="hud-btn" id="hudWho"></button><button type="button" class="hud-btn" id="hudLang"></button>`;
  hud.querySelector('.hud-brand')!.textContent = t('brand');
  const who = hud.querySelector<HTMLButtonElement>('#hudWho')!, langBtn = hud.querySelector<HTMLButtonElement>('#hudLang')!;
  who.textContent = session.chosen ? '🙂 ' + session.names[session.me] : t('whoAmI');
  who.onclick = askWho;
  langBtn.textContent = lang === 'zh' ? 'EN' : '中文';
  langBtn.onclick = switchLang;
  void store.ready.then(() => { hud.querySelector('.hud-sync')!.textContent = t(store.synced ? 'synced' : 'local'); });
  document.getElementById('ui')!.append(hud);
}
