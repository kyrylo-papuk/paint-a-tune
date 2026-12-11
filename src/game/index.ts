// Комната: игра на Phaser под интерфейсом сайта. Отсюда она запускается; что в ней есть — в rooms/, как она устроена — в scenes/.
import * as Phaser from 'phaser';
import { t } from '@/core/i18n';
import { read, write } from '@/core/storage';
import { bedroom } from './rooms/bedroom';
import { RoomScene } from './scenes/RoomScene';
import './room.css';

export interface Room {
  /** поверх комнаты открыт слой (окно, письмо, рабочий стол) — она замирает */
  setCovered(covered: boolean): void;
}

const HINT_KEY = 'room-hint-seen';

export function startRoom(open: (what: string) => void): Room {
  const host = document.getElementById('game')!;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // на экранах с высокой плотностью рисуем в настоящих пикселях (но не больше чем вдвое — картинка комнаты мельче не станет)
  const ratio = (): number => Math.min(window.devicePixelRatio || 1, 2);
  const size = (dpr: number): [number, number] => [Math.max(2, Math.round(host.clientWidth * dpr)), Math.max(2, Math.round(host.clientHeight * dpr))];

  // подсказка при первом входе: что вещи нажимаются, а комнату можно двигать
  let hint: HTMLElement | null = null;
  const dropHint = (): void => {
    if (!hint) return;
    const el = hint;
    hint = null;
    write(HINT_KEY, '1');
    el.classList.add('is-gone');
    setTimeout(() => el.remove(), 600);
  };

  const scene = new RoomScene(bedroom, open, calm, {
    ready() {
      host.classList.add('is-live');
      game.canvas.setAttribute('aria-hidden', 'true');   // картинка комнаты — украшение; всё, что в ней нажимается, продублировано кнопками-подписями
      new ResizeObserver(() => {
        const dpr = ratio();
        game.scale.setZoom(1 / dpr);
        game.scale.resize(...size(dpr));
      }).observe(host);
      if (read(HINT_KEY)) return;
      hint = document.createElement('p');
      hint.className = 'room-hint';
      hint.textContent = t('roomHint');
      host.append(hint);
      setTimeout(dropHint, 9000);
    },
    used: dropHint,
  });

  const dpr = ratio(), [width, height] = size(dpr);
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: host,
    transparent: true,
    banner: false,
    disableContextMenu: true,
    scale: { mode: Phaser.Scale.NONE, width, height, zoom: 1 / dpr },
    render: { antialias: true },
    input: { activePointers: 3, mouse: { preventDefaultWheel: true } },
    audio: { noAudio: true },
    scene,
  });

  return { setCovered: covered => scene.setCovered(covered) };
}
