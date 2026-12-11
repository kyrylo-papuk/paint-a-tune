// Описание комнаты: картинка, вещи, на которые можно нажать, и «жизнь» в ней.
// Новая комната — новый файл в rooms/ с таким описанием; сцена, камера и подписи у всех комнат общие.
import type * as Phaser from 'phaser';

export type Pt = readonly [number, number];

/** Порядок слоёв: что рисуется поверх чего. */
export const DEPTH = { art: 0, outside: 10, front: 20, light: 30, items: 40, critters: 50, marks: 60, air: 70 } as const;

/** Вещь в комнате, которая что-то открывает. */
export interface Spot {
  /** что открыть: 'desktop', 'photos' или id приложения */
  id: string;
  /** ключ подписи в словаре */
  label: string;
  icon: string;
  /** контур в координатах картинки */
  area: readonly Pt[];
  /** куда поставить подпись */
  anchor: Pt;
  /** куда и насколько близко подъезжает камера перед открытием: центр и ширина кадра; без него открывается сразу */
  focus?: { x: number; y: number; w: number };
  /** отдельная картинка вещи (то, что мы повесили на стену сами); у нарисованных на фоне вещей её нет */
  sprite?: { key: string; x: number; y: number; w: number; h: number };
}

/** Вещь, которая просто отзывается на нажатие: сердечки над нами, мурчание кота. */
export interface Toy {
  area: readonly Pt[];
  tap(scene: Phaser.Scene, x: number, y: number): void;
}

/** Живое существо комнаты, по которому тоже можно попасть (мышонок): сцена спрашивает его каждый раз, где он сейчас. */
export interface Critter {
  hit(x: number, y: number): boolean;
  tap(): void;
}

export interface RoomLife {
  critters: Critter[];
}

export interface RoomDef {
  key: string;
  width: number;
  height: number;
  /** адрес картинки комнаты */
  art: string;
  /** куда смотрит камера при входе, если комната не помещается в экран */
  start: Pt;
  /** остальные картинки комнаты: ключ -> адрес */
  images: Record<string, string>;
  spots: Spot[];
  toys: Toy[];
  /** расставляет всё живое: дождь, свет, пар, зверей; calm — человек просил поменьше движения */
  life(scene: Phaser.Scene, calm: boolean): RoomLife;
}
