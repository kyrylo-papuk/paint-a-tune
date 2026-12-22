// Точка входа: один экран — наша комната; всё остальное открывается из неё слоями поверх.
import './ui/styles/base.css';
import './ui/texts';
import { isAppId, APPS } from './apps/registry';
import { session } from './core/session';
import { store } from './core/store';
import { openDesktop } from './desktop';
import { openPhotoManager } from './features/photos';
import { mountHud } from './ui/hud';
import { onLayers, takeStartHash } from './ui/layers';
import { askPassword, askWho } from './ui/modals';
import { openApp } from './ui/window';

/** Открыть то, на что нажали в комнате или что указано в адресе: компьютер, приложение на нём, вещь со стены, наши фото или квартиру. */
function open(target: string): void {
  if (store.locked) return;
  const [what, arg] = target.split(':');   // «plans:b» — приложение и уточнение для него   // пока не введён пароль, в комнате ничего не открывается
  if (what === 'home') return void game.then(room => room.enterHome());
  if (what === 'desktop') return openDesktop();
  if (what === 'photos') return openPhotoManager();
  if (!isAppId(what)) return;
  if (APPS[what].place === 'desktop') openDesktop();
  void openApp(what, arg);
}

const start = takeStartHash();
mountHud();
// игра — самый тяжёлый кусок сайта, поэтому грузится отдельно и не задерживает ни вход по паролю, ни открытие по прямой ссылке
let covered = false;
let cover = (on: boolean): void => { covered = on; };
onLayers(count => cover(count > 0));
const game = import('./game').then(({ startRoom }) => {
  const room = startRoom(open);
  cover = on => room.setCovered(on);
  if (covered) cover(true);
  return room;
});

if (store.locked) askPassword();
else {
  if (!session.chosen) askWho();
  if (start) open(start);
}
