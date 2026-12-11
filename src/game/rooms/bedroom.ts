// Наша комната дождливой ночью. Все числа — координаты на картинке 1448×1086 (src/assets/room/room-night.webp).
// Слои и вещи на стене собираются скриптами из tools/: clean_wall.py -> room_layers.py -> wall_items.py.
import * as Phaser from 'phaser';
import art from '@/assets/room/room-night.webp';
import letterArt from '@/assets/room/wall-letter.webp';
import cardArt from '@/assets/room/wall-card.webp';
import frontArt from '@/assets/room/window-front.webp';
import { lang } from '@/core/i18n';
import { glow, heart, heartBurst, heartsNowAndThen, motes, say, shimmer, steam, twinkles, zzz } from '../fx/ambient';
import { mouse } from '../fx/mouse';
import { beacons, cityLights, lightning, plane, rain, type City } from '../fx/window';
import { DEPTH, type RoomDef } from '../types';
import cityData from './bedroom-city.json';

const W = 1448, H = 1086;
const WARM = 0xffcf96, CANDLE = 0xffc078;

export const bedroom: RoomDef = {
  key: 'bedroom',
  width: W,
  height: H,
  art,
  start: [960, 520],
  images: { 'bedroom-front': frontArt, 'wall-card': cardArt, 'wall-letter': letterArt },

  spots: [
    // компьютер на столе: монитор с клавиатурой
    { id: 'desktop', label: 'computer', icon: '🖥', area: [[792, 478], [998, 478], [998, 592], [984, 640], [808, 640], [792, 592]],
      anchor: [895, 476], focus: { x: 895, y: 550, w: 330 } },
    // на стене слева висит только то, что на сайте есть: открытка с ёлкой и конверт с письмом
    { id: 'flowers', label: 'appFlowers', icon: '🎄', area: [[60, 166], [114, 188], [114, 282], [60, 270]],
      anchor: [87, 172], focus: { x: 87, y: 226, w: 240 }, sprite: { key: 'wall-card', x: 41, y: 142, w: 92, h: 162 } },
    { id: 'letter', label: 'appLetter', icon: '💌', area: [[61, 338], [131, 345], [131, 395], [61, 394]],
      anchor: [96, 340], focus: { x: 96, y: 366, w: 240 }, sprite: { key: 'wall-letter', x: 42, y: 316, w: 109, h: 99 } },
    // рамки с фотографиями на нижней полке — наши общие фото
    { id: 'photos', label: 'appPhotos', icon: '🖼', area: [[148, 602], [201, 597], [203, 688], [148, 692]], anchor: [176, 600] },
  ],

  toys: [
    // мы на кровати
    { area: [[962, 318], [985, 245], [1040, 205], [1112, 212], [1176, 300], [1182, 396], [990, 402]], tap: scene => heartBurst(scene, 1076, 246) },
    // кот спит на одеяле
    { area: [[1060, 424], [1098, 404], [1170, 414], [1184, 456], [1150, 472], [1072, 468]],
      tap: scene => { say(scene, 1122, 404, lang === 'zh' ? '呼噜呼噜~' : 'purr~'); heart(scene, 1140, 416, 0.8); } },
    // плюшевый кот на кровати и мишка на полу
    { area: [[820, 316], [906, 316], [912, 364], [816, 364]], tap: (scene, x, y) => heart(scene, x, y - 14) },
    { area: [[1200, 852], [1296, 852], [1300, 966], [1196, 966]], tap: (scene, x, y) => heart(scene, x, y - 14) },
  ],

  life(scene, calm) {
    const city = cityData as unknown as City;
    const glass = new Phaser.Geom.Rectangle(507, 110, 498, 210);
    cityLights(scene, city, calm);
    beacons(scene, city.beacons, calm);
    if (!calm) {
      rain(scene, glass);
      plane(scene, glass);
      lightning(scene, glass, W, H);
    }
    scene.add.image(500, 100, 'bedroom-front').setOrigin(0).setDepth(DEPTH.front);

    // лампы: фонарь на подоконнике, напольный у лестницы, на столике, на тумбе, кот-ночник, лента над доской, настольная, лампочки у шкафа
    glow(scene, 589, 340, 160, CANDLE, calm, { flicker: true });
    glow(scene, 245, 524, 180, CANDLE, calm, { flicker: true, alpha: [0.12, 0.24] });
    glow(scene, 548, 430, 120, WARM, calm);
    glow(scene, 697, 585, 130, WARM, calm);
    glow(scene, 318, 325, 96, WARM, calm, { alpha: [0.1, 0.22] });
    glow(scene, 125, 100, 250, 0xffb9a4, calm, { squash: 0.3, angle: 34, alpha: [0.08, 0.17], period: 3400 });
    glow(scene, 1205, 470, 130, WARM, calm);
    glow(scene, 1332, 224, 120, 0xffe0b0, calm, { alpha: [0.1, 0.22] });
    // холодный свет экранов: ноутбук у нас на коленях и монитор на столе
    glow(scene, 1040, 368, 180, 0x9fc4ff, calm, { alpha: [0.07, 0.17], period: 1900 });
    glow(scene, 895, 532, 300, 0x93a6ff, calm, { alpha: [0.05, 0.11], squash: 0.62, period: 3100 });

    if (!calm) {
      steam(scene, 512, 446);
      steam(scene, 762, 604);
      motes(scene, new Phaser.Geom.Rectangle(430, 330, 300, 260), 14, 0xffe2b4);
      motes(scene, new Phaser.Geom.Rectangle(1120, 380, 240, 260), 10, 0xffe2b4);
      motes(scene, new Phaser.Geom.Rectangle(70, 130, 210, 420), 9, 0xffd0c0);
      twinkles(scene, new Phaser.Geom.Rectangle(804, 488, 182, 40), 9, 0xffffff);
      shimmer(scene, 818, 608, 158, 24);
      heartsNowAndThen(scene, 1082, 232);
      zzz(scene, 1130, 408);
    }

    // мышонок бегает по полу: вдоль ковра через всю комнату и коротко — от тумбы к ступеньке
    const routes: [number, number][][] = [
      [[238, 906], [430, 882], [640, 916], [770, 962], [940, 986], [1130, 1012], [1292, 1040]],
      [[706, 806], [566, 842], [392, 812], [262, 800]],
    ];
    return { critters: calm ? [] : [mouse(scene, routes)] };
  },
};
