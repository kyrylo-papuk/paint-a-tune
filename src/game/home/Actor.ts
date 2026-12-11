// Человечек: где стоит, куда смотрит, как идёт по клеткам. Он сам ничего не решает — куда идти, ему говорит сцена.
import * as Phaser from 'phaser';
import type { Who } from '@/core/session';
import { DOWN, LEFT, RIGHT, UP, cellOf, feet, lightAt, type Dir } from './data';
import type { Cell } from './path';

/** Чем занят: stand — стоит или идёт, bed — в кровати, desk — за компьютером. */
export type Act = 'stand' | 'bed' | 'desk';

const SPEED = 54;      // точек картинки в секунду — чуть больше трёх клеток
const STEP_MS = 125;   // сколько держится один кадр шага
const FRAMES = 5;      // кадров в строке листа: четыре шага и «глаза закрыты»

export class Actor {
  /** ноги, в точках картинки */
  x = 0;
  y = 0;
  dir: Dir = DOWN;
  act: Act = 'stand';
  /** до какого момента занят и команд не слушает (целуется, забирается в кровать) */
  busyUntil = 0;
  /** когда лёг: через несколько секунд глаза закрываются */
  bedAt = 0;
  /** наклон к тому, кого целует, в точках */
  lean = 0;
  /** приподнят над полом: маленький прыжок */
  lift = 0;
  /** глаза закрыты */
  eyes = false;

  private path: Cell[] = [];
  private then: (() => void) | null = null;
  private phase = 0;
  private blinkUntil = 0;
  private nextBlink = 0;
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly shadow: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, readonly who: Who) {
    this.shadow = scene.add.image(0, 0, 'home-shadow').setAlpha(0.3);
    this.sprite = scene.add.sprite(0, 0, 'chibi-' + who, 0).setOrigin(0.5, 1);
  }

  get cell(): Cell { return cellOf(this.x, this.y); }
  get moving(): boolean { return this.path.length > 0; }
  /** куда идёт; если стоит — где стоит */
  get goal(): Cell { return this.path.length ? this.path[this.path.length - 1] : this.cell; }

  /** Поставить в клетку сразу, без ходьбы. */
  place(cell: Cell): void {
    [this.x, this.y] = feet(cell);
    this.stop();
  }

  /** Идти по клеткам; then — что сделать, когда дойдёт. */
  walk(path: Cell[], then?: () => void): void {
    this.path = path;
    this.then = then ?? null;
    if (!path.length) this.arrive();
  }

  /** Остановиться на месте; то, что собирался сделать по приходе, отменяется. */
  stop(): void {
    this.path = [];
    this.then = null;
  }

  /** Дойти до ближайшей клетки и встать: посреди клетки человечек не замирает. */
  halt(): void {
    this.path.length = Math.min(this.path.length, 1);
    this.then = null;
  }

  private arrive(): void {
    const then = this.then;
    this.then = null;
    then?.();
  }

  update(delta: number): void {
    if (!this.path.length) {
      this.phase = 0;
      return;
    }
    let left = SPEED * delta / 1000;
    while (left > 0 && this.path.length) {
      const [tx, ty] = feet(this.path[0]);
      const dx = tx - this.x, dy = ty - this.y, dist = Math.hypot(dx, dy);
      // наискосок человечек идёт боком: так видно, куда он повернул
      if (dist > 0.01) this.dir = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? LEFT : RIGHT) : dy < 0 ? UP : DOWN;
      if (dist <= left) {
        this.x = tx;
        this.y = ty;
        left -= dist;
        this.path.shift();
      } else {
        this.x += dx / dist * left;
        this.y += dy / dist * left;
        left = 0;
      }
    }
    this.phase += delta;
    if (!this.path.length) this.arrive();
  }

  /** Нарисовать в нынешнем виде. snap прижимает к пикселям экрана — иначе точки рисунка «дрожат». */
  draw(time: number, snap: (v: number) => number): void {
    let frame = 0;
    if (this.path.length) frame = Math.floor(this.phase / STEP_MS) % 4;
    else {
      if (time > this.nextBlink) {   // моргает, пока стоит
        this.blinkUntil = time + 130;
        this.nextBlink = time + 2400 + Math.random() * 3400;
      }
      if (this.eyes || time < this.blinkUntil) frame = 4;
    }
    const lean = this.dir === RIGHT ? this.lean : this.dir === LEFT ? -this.lean : 0;
    const inBed = this.act === 'bed';
    this.sprite.setFrame(this.dir * FRAMES + frame)
      .setPosition(snap(this.x + lean), snap(this.y - this.lift))
      .setDepth(this.y + (this.who === 'b' ? 0.01 : 0))   // в кровати она — чуть поверх: голова у него на плече
      .setTint(lightAt(this.x, this.y - 6));
    this.shadow.setVisible(!inBed).setPosition(snap(this.x), snap(this.y - 1)).setDepth(this.y - 0.5);
  }

  /** Попали ли по человечку пальцем. */
  hit(x: number, y: number, slack: number): boolean {
    return Math.abs(x - this.x) <= 8 + slack && y >= this.y - 17 - slack && y <= this.y + 1 + slack;
  }
}
