// Дом — второй «режим» той же игры: из картинки комнаты выходим туда, где мы человечки и ходим сами.
// Мест два: загородный домик и городская квартира. Этот кусок грузится, только когда в дом заходят в первый раз: картинки, сцена, связь двух телефонов.
import * as Phaser from 'phaser';
import bitsArt from '@/assets/home/bits.png';
import chibiA from '@/assets/home/chibi-a.png';
import chibiB from '@/assets/home/chibi-b.png';
import cityOver from '@/assets/home/city-over.png';
import cityArt from '@/assets/home/city.png';
import villageOver from '@/assets/home/village-over.png';
import villageArt from '@/assets/home/village.png';
import { PLACE_IDS, bits, places, type PlaceId } from './data';
import { HomeScene } from './HomeScene';
import { HomeLink } from './link';
import { HomeUi } from './ui';

export interface Home {
  enter(): void;
  leave(): void;
  setCovered(covered: boolean): void;
}

/** У каждого места две картинки: оно само (уже со светом) и лист вещей, которые рисуются поверх человечков или движутся. */
const ART: Record<PlaceId, [string, string]> = { village: [villageArt, villageOver], city: [cityArt, cityOver] };

const picture = (src: string): Promise<HTMLImageElement> => new Promise((ok, fail) => {
  const img = new Image();
  img.onload = () => ok(img);
  img.onerror = () => fail(new Error('home art failed to load'));
  img.src = src;
});

/** Картинки дома — пиксельные: увеличиваются без сглаживания, в отличие от большой картинки комнаты. */
async function loadArt(textures: Phaser.Textures.TextureManager): Promise<void> {
  if (textures.exists('home-bits')) return;
  // сначала всё скачать, потом всё разом отдать игре: оборвалась связь — не останется половины картинок, и вход можно повторить
  const [a, b, small] = await Promise.all([chibiA, chibiB, bitsArt].map(picture));
  const rooms = await Promise.all(PLACE_IDS.map(id => Promise.all(ART[id].map(picture))));
  const crisp = (texture: Phaser.Textures.Texture | null): Phaser.Textures.Texture | null => {
    texture?.setFilter(Phaser.Textures.FilterMode.NEAREST);
    return texture;
  };
  PLACE_IDS.forEach((id, i) => {
    const d = places[id].d, [room, over] = rooms[i];
    crisp(textures.addImage('place-' + id, room));
    const things = crisp(textures.addImage('place-' + id + '-over', over));
    for (const item of d.over) things?.add(item.key, 0, ...item.frame);
    for (const anim of d.anims) anim.frames.forEach((frame, n) => things?.add(anim.key + '-' + n, 0, ...frame));
  });
  crisp(textures.addSpriteSheet('chibi-a', a, { frameWidth: 16, frameHeight: 16 }));
  crisp(textures.addSpriteSheet('chibi-b', b, { frameWidth: 16, frameHeight: 16 }));
  const little = crisp(textures.addImage('home-bits', small));
  for (const [name, frame] of Object.entries(bits)) little?.add(name, 0, ...frame);
}

export async function createHome(game: Phaser.Game, host: HTMLElement, options: { open(what: string): void; calm: boolean; exit(): void }): Promise<Home> {
  await loadArt(game.textures);
  const ui = new HomeUi(host);
  ui.onExit = options.exit;
  ui.onClock = who => options.open('plans:' + who);
  const scene = new HomeScene({ open: options.open, calm: options.calm, ui, link: new HomeLink() });
  game.scene.add('home', scene, false);
  if (import.meta.env.DEV) (window as unknown as { __home?: HomeScene }).__home = scene;   // для проверок из консоли и из tools/: в собранном сайте этого нет
  return {
    enter: () => { game.scene.run('home'); },
    leave: () => { game.scene.sleep('home'); },
    setCovered: covered => scene.setCovered(covered),
  };
}
