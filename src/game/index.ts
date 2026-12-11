// Комната: игра на Phaser под интерфейсом сайта. Отсюда она запускается; что в ней есть — в rooms/, как она устроена — в scenes/.
// У неё два вида: картинка комнаты (мы на кровати, вещи нажимаются) и квартира сверху, где мы — человечки и ходим сами (home/).
import * as Phaser from 'phaser';
import chibiA from '@/assets/home/chibi-a.png';
import chibiB from '@/assets/home/chibi-b.png';
import { t } from '@/core/i18n';
import { read, write } from '@/core/storage';
import { openStep, type Layer } from '@/ui/layers';
import type { Home } from './home';
import { bedroom } from './rooms/bedroom';
import { RoomScene } from './scenes/RoomScene';
import './room.css';

export interface Room {
  /** поверх комнаты открыт слой (окно, письмо, рабочий стол) — она замирает */
  setCovered(covered: boolean): void;
  /** выйти из картинки в квартиру */
  enterHome(): void;
}

const HINT_KEY = 'room-hint-seen';
const wait = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms));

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

  let ready!: () => void;
  const whenReady = new Promise<void>(done => { ready = done; });

  const scene = new RoomScene(bedroom, open, calm, {
    ready() {
      host.classList.add('is-live');
      game.canvas.setAttribute('aria-hidden', 'true');   // картинка комнаты — украшение; всё, что в ней нажимается, продублировано кнопками-подписями
      new ResizeObserver(() => {
        const dpr = ratio();
        game.scale.setZoom(1 / dpr);
        game.scale.resize(...size(dpr));
      }).observe(host);
      host.append(veil, door);
      ready();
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

  // ---------- два вида: картинка и квартира ----------
  let mode: 'room' | 'home' = 'room', switching = false, covered = false;
  let home: Home | null = null, step: Layer | null = null;

  // занавес на время смены вида: за ним одна сцена засыпает, другая просыпается
  const veil = document.createElement('div');
  veil.className = 'mode-veil';
  // «дверь» в квартиру: мы двое в углу комнаты
  const door = document.createElement('button');
  door.type = 'button';
  door.className = 'mode-btn';
  door.innerHTML = '<span class="mode-faces" aria-hidden="true"><i></i><i></i></span><span class="mode-txt"></span>';
  door.querySelector('.mode-txt')!.textContent = t('homeEnter');
  door.querySelectorAll<HTMLElement>('.mode-faces i').forEach((face, i) => { face.style.backgroundImage = `url("${i ? chibiA : chibiB}")`; });
  door.onclick = () => open('home');

  const curtain = async (swap: () => void): Promise<void> => {
    host.classList.add('is-veiled');
    await wait(calm ? 0 : 200);
    swap();
    await wait(60);   // новой сцене — кадр-другой, чтобы нарисоваться
    host.classList.remove('is-veiled');
  };

  /** Слой закрывает тот вид, что сейчас на экране. Второй вид в это время спит и «под слоем» не числится: иначе закрытие слоя ушло бы не той сцене, и игра осталась бы замершей. */
  const cover = (): void => {
    if (mode === 'home') {
      scene.setCovered(false);
      home?.setCovered(covered);
    } else {
      home?.setCovered(false);
      scene.setCovered(covered);
    }
  };
  /** В комнате ничего не открыто и не открывается: только тогда из неё можно выйти в квартиру. */
  const idle = (): boolean => !covered && !scene.busy;
  /** Из квартиры что-то открывается, только пока мы в ней: человечек, дошедший до стола уже под закрывающимся занавесом, рабочий стол не откроет. */
  const fromHome = (what: string): void => {
    if (mode === 'home' && !switching) open(what);
  };

  async function enterHome(): Promise<void> {
    if (mode === 'home' || switching) return;
    switching = true;
    door.classList.add('is-busy');
    try {
      await whenReady;
      home ??= await (await import('./home')).createHome(game, host, { open: fromHome, calm, exit: () => step?.close() });
      const place = home;
      // пока квартира грузилась, в комнате могли что-то открыть: тогда остаёмся в картинке — дверь можно нажать снова
      if (!idle()) return;
      dropHint();
      await curtain(() => {
        if (!idle()) return;
        mode = 'home';
        step = openStep('home', () => void leaveHome());   // «назад» в браузере и на телефоне возвращает в картинку
        scene.setShown(false);
        host.classList.add('is-home');
        place.enter();
        cover();
      });
    } catch (err) {
      console.warn(err);   // не загрузилось (нет сети) — остаёмся в картинке, дверь можно нажать ещё раз
    } finally {
      door.classList.remove('is-busy');
      switching = false;
    }
  }

  /** Шаг «квартира» закрыт — кнопкой «в картинку» или «назад». */
  async function leaveHome(): Promise<void> {
    if (mode !== 'home') return;
    step = null;
    switching = true;
    await curtain(() => {
      mode = 'room';
      home?.leave();
      host.classList.remove('is-home');
      scene.setShown(true);
      cover();   // слой могли открыть, пока закрывался занавес: теперь под ним комната, а не квартира
    });
    switching = false;
  }

  return {
    setCovered(on) {
      covered = on;
      cover();
    },
    enterHome: () => { if (!covered) void enterHome(); },
  };
}
