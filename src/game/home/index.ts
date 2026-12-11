// Квартира — второй «режим» той же игры: из картинки комнаты выходим в дом, где мы человечки и ходим сами.
// Этот кусок грузится, только когда в квартиру заходят в первый раз: картинки, сцена, связь двух телефонов.
import * as Phaser from 'phaser';
import bitsArt from '@/assets/home/bits.png';
import chibiA from '@/assets/home/chibi-a.png';
import chibiB from '@/assets/home/chibi-b.png';
import overArt from '@/assets/home/home-over.png';
import homeArt from '@/assets/home/home.png';
import { bits, home } from './data';
import { HomeScene } from './HomeScene';
import { HomeLink } from './link';
import { HomeUi } from './ui';

export interface Home {
  enter(): void;
  leave(): void;
  setCovered(covered: boolean): void;
}

const picture = (src: string): Promise<HTMLImageElement> => new Promise((ok, fail) => {
  const img = new Image();
  img.onload = () => ok(img);
  img.onerror = () => fail(new Error('home art failed to load'));
  img.src = src;
});

/** Картинки квартиры — пиксельные: увеличиваются без сглаживания, в отличие от большой картинки комнаты. */
async function loadArt(textures: Phaser.Textures.TextureManager): Promise<void> {
  if (textures.exists('home')) return;
  const [room, over, a, b, small] = await Promise.all([homeArt, overArt, chibiA, chibiB, bitsArt].map(picture));
  const crisp = (texture: Phaser.Textures.Texture | null): Phaser.Textures.Texture | null => {
    texture?.setFilter(Phaser.Textures.FilterMode.NEAREST);
    return texture;
  };
  crisp(textures.addImage('home', room));
  const things = crisp(textures.addImage('home-over', over));
  for (const item of home.over) things?.add(item.key, 0, ...item.frame);
  home.fire.frames.forEach((frame, i) => things?.add('fire-' + i, 0, ...frame));
  crisp(textures.addSpriteSheet('chibi-a', a, { frameWidth: 16, frameHeight: 16 }));
  crisp(textures.addSpriteSheet('chibi-b', b, { frameWidth: 16, frameHeight: 16 }));
  const little = crisp(textures.addImage('home-bits', small));
  for (const [name, frame] of Object.entries(bits)) little?.add(name, 0, ...frame);
}

export async function createHome(game: Phaser.Game, host: HTMLElement, options: { open(what: string): void; calm: boolean; exit(): void }): Promise<Home> {
  await loadArt(game.textures);
  const ui = new HomeUi(host);
  ui.onExit = options.exit;
  const scene = new HomeScene({ open: options.open, calm: options.calm, ui, link: new HomeLink() });
  game.scene.add('home', scene, false);
  if (import.meta.env.DEV) (window as unknown as { __home?: HomeScene }).__home = scene;   // для проверок из консоли и из tools/: в собранном сайте этого нет
  return {
    enter: () => { game.scene.run('home'); },
    leave: () => { game.scene.sleep('home'); },
    setCovered: covered => scene.setCovered(covered),
  };
}
