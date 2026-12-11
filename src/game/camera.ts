// Камера комнаты. По умолчанию комната заполняет весь экран; её можно двигать пальцем или мышью, приближать колесом и щипком.
// К вещи, на которую нажали, камера подъезжает сама, а после закрытия возвращается туда, где была.
import * as Phaser from 'phaser';
import type { Pt } from './types';

export interface View { x: number; y: number; zoom: number }

const TAP_MOVE = 10;   // на сколько CSS-пикселей можно сдвинуть палец, чтобы это ещё считалось нажатием
const TAP_TIME = 650;
const DOUBLE_TAP = 320;

export class RoomCamera {
  /** нажатие по комнате (не перетаскивание); true — на что-то попали */
  onTap: (x: number, y: number) => boolean = () => false;
  /** человек сам подвигал или приблизил комнату */
  onUse: () => void = () => {};

  private readonly cam: Phaser.Cameras.Scene2D.Camera;
  private view: View = { x: 0, y: 0, zoom: 1 };
  private home: View | null = null;
  /** пока масштаб не трогали руками, комната держится во весь экран при любом размере окна */
  private fitted = true;
  private readonly touches = new Map<number, { x: number; y: number }>();
  private gesture: { moved: number; at: number; pinch: number } | null = null;
  private vx = 0;
  private vy = 0;
  private lastMove = 0;
  private lastTap = 0;
  private fly: Phaser.Tweens.Tween | null = null;

  constructor(private readonly scene: Phaser.Scene, private readonly W: number, private readonly H: number,
    private readonly start: Pt, private readonly calm: boolean) {
    this.cam = scene.cameras.main;
    scene.input.addPointer(2);
    scene.input.on('pointerdown', this.down, this);
    scene.input.on('pointermove', this.move, this);
    scene.input.on('pointerup', this.up, this);
    scene.input.on('pointerupoutside', this.up, this);
    scene.input.on('wheel', this.wheel, this);
    scene.scale.on('resize', this.resize, this);
    this.reset();
  }

  /** камера сама едет к вещи или обратно: жесты в это время не действуют */
  get busy(): boolean { return this.fly !== null; }
  get dragging(): boolean { return this.gesture !== null && this.gesture.moved > TAP_MOVE / this.scene.scale.zoom; }
  /** сколько CSS-пикселей экрана приходится на пиксель картинки */
  get scale(): number { return this.view.zoom * this.scene.scale.zoom; }

  private get cover(): number { return Math.max(this.cam.width / this.W, this.cam.height / this.H); }
  private get contain(): number { return Math.min(this.cam.width / this.W, this.cam.height / this.H); }
  private get maxZoom(): number { return this.cover * 2.6; }

  private clamp(v: View): View {
    v.zoom = Phaser.Math.Clamp(v.zoom, this.contain, this.maxZoom);
    const halfW = this.cam.width / v.zoom / 2, halfH = this.cam.height / v.zoom / 2;
    v.x = halfW * 2 >= this.W ? this.W / 2 : Phaser.Math.Clamp(v.x, halfW, this.W - halfW);
    v.y = halfH * 2 >= this.H ? this.H / 2 : Phaser.Math.Clamp(v.y, halfH, this.H - halfH);
    return v;
  }

  private reset(): void {
    this.fitted = true;
    this.view = this.clamp({ x: this.start[0], y: this.start[1], zoom: this.cover });
    this.apply();
  }

  private resize(): void {
    if (this.fitted) this.view.zoom = this.cover;
    this.clamp(this.view);
    if (this.home) this.clamp(this.home);
    this.apply();
  }

  private apply(): void {
    this.cam.setZoom(this.view.zoom);
    this.cam.centerOn(this.view.x, this.view.y);
  }

  /** Точка экрана (в пикселях игры) -> точка картинки. */
  toWorld(sx: number, sy: number): { x: number; y: number } {
    return { x: this.view.x + (sx - this.cam.width / 2) / this.view.zoom, y: this.view.y + (sy - this.cam.height / 2) / this.view.zoom };
  }

  /** Точка картинки -> место на экране в CSS-пикселях: по нему ставятся подписи. */
  toScreen(x: number, y: number): { x: number; y: number } {
    const k = this.scene.scale.zoom;
    return { x: (this.cam.width / 2 + (x - this.view.x) * this.view.zoom) * k, y: (this.cam.height / 2 + (y - this.view.y) * this.view.zoom) * k };
  }

  private zoomAt(sx: number, sy: number, zoom: number): void {
    const z = Phaser.Math.Clamp(zoom, this.contain, this.maxZoom);
    const ox = sx - this.cam.width / 2, oy = sy - this.cam.height / 2;
    // точка под пальцем или курсором остаётся на месте
    this.view.x += ox / this.view.zoom - ox / z;
    this.view.y += oy / this.view.zoom - oy / z;
    this.view.zoom = z;
    this.fitted = false;
    this.clamp(this.view);
    this.onUse();
  }

  private down(p: Phaser.Input.Pointer): void {
    if (this.busy) return;
    this.touches.set(p.id, { x: p.x, y: p.y });
    this.vx = this.vy = 0;
    if (this.touches.size === 1) this.gesture = { moved: 0, at: performance.now(), pinch: 0 };
    else if (this.gesture) this.gesture.moved = Infinity;   // второй палец: это уже не нажатие
  }

  private move(p: Phaser.Input.Pointer): void {
    const last = this.touches.get(p.id), g = this.gesture;
    if (!last || !g || this.busy) return;
    const dx = p.x - last.x, dy = p.y - last.y;
    last.x = p.x;
    last.y = p.y;
    if (this.touches.size >= 2) {
      const [a, b] = [...this.touches.values()];
      const spread = Math.hypot(a.x - b.x, a.y - b.y);
      if (g.pinch > 0 && spread > 0) this.zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, this.view.zoom * spread / g.pinch);
      g.pinch = spread;
      this.view.x -= dx / 2 / this.view.zoom;   // каждый палец двигает середину щипка на половину своего пути
      this.view.y -= dy / 2 / this.view.zoom;
      this.clamp(this.view);
      return;
    }
    g.moved += Math.abs(dx) + Math.abs(dy);
    const wx = -dx / this.view.zoom, wy = -dy / this.view.zoom;
    this.view.x += wx;
    this.view.y += wy;
    this.clamp(this.view);
    const now = performance.now(), dt = Math.max(4, now - this.lastMove);
    this.lastMove = now;
    this.vx += (wx / dt - this.vx) * 0.4;   // сглаженная скорость — для наката после отпускания
    this.vy += (wy / dt - this.vy) * 0.4;
    if (this.dragging) this.onUse();
  }

  private up(p: Phaser.Input.Pointer): void {
    const g = this.gesture;
    if (!this.touches.delete(p.id) || !g) return;
    if (this.touches.size > 0) { g.pinch = 0; return; }   // один палец ещё на экране: дальше двигаем им
    this.gesture = null;
    const now = performance.now();
    if (g.moved < TAP_MOVE / this.scene.scale.zoom && now - g.at < TAP_TIME) {
      this.vx = this.vy = 0;
      const w = this.toWorld(p.x, p.y);
      const hit = this.onTap(w.x, w.y);
      // двойное нажатие по пустому месту возвращает комнату к виду «во весь экран»
      if (!hit && now - this.lastTap < DOUBLE_TAP) {
        this.fitted = true;
        void this.flyTo({ x: this.start[0], y: this.start[1], zoom: this.cover }, 420);
      }
      this.lastTap = hit ? 0 : now;
    } else if (now - this.lastMove > 90) this.vx = this.vy = 0;   // палец остановился перед отпусканием — без наката
  }

  private wheel(p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number): void {
    if (this.busy) return;
    const pinch = (p.event as WheelEvent | undefined)?.ctrlKey;   // щипок на тачпаде приходит как колесо с Ctrl
    this.zoomAt(p.x, p.y, this.view.zoom * Math.exp(-dy * (pinch ? 0.012 : 0.0016)));
  }

  update(delta: number): void {
    if (!this.busy && !this.gesture && (this.vx || this.vy)) {
      this.view.x += this.vx * delta;
      this.view.y += this.vy * delta;
      const k = Math.pow(0.995, delta);
      this.vx *= k;
      this.vy *= k;
      if (Math.hypot(this.vx, this.vy) * this.view.zoom < 0.012) this.vx = this.vy = 0;
    }
    this.clamp(this.view);
    this.apply();
  }

  private flyTo(target: View, ms: number): Promise<void> {
    this.fly?.complete();
    const to = this.clamp({ ...target }), from = { ...this.view };
    this.vx = this.vy = 0;
    this.touches.clear();
    this.gesture = null;
    if (this.calm || ms <= 0) {
      this.view = to;
      return Promise.resolve();
    }
    return new Promise(resolve => {
      const state = { t: 0 };
      const span = 1 / from.zoom - 1 / to.zoom;
      this.fly = this.scene.tweens.add({
        targets: state, t: 1, duration: ms, ease: 'Cubic.easeInOut',
        onUpdate: () => {
          this.view.zoom = from.zoom * Math.pow(to.zoom / from.zoom, state.t);
          // центр идёт в такт масштабу: цель плавно выезжает в середину, а не «уплывает» по дуге
          const k = Math.abs(span) < 1e-6 ? state.t : (1 / from.zoom - 1 / this.view.zoom) / span;
          this.view.x = from.x + (to.x - from.x) * k;
          this.view.y = from.y + (to.y - from.y) * k;
        },
        onComplete: () => {
          this.fly = null;
          this.view = to;
          resolve();
        },
      });
    });
  }

  /** Подъехать к вещи: центр и ширина кадра. Прежний вид запоминается для возврата. */
  focus(f: { x: number; y: number; w: number }): Promise<void> {
    this.home ??= { ...this.view };
    const zoom = Math.min(this.cam.width / f.w, this.cam.height / (f.w * 0.62));
    return this.flyTo({ x: f.x, y: f.y, zoom: Math.max(zoom, this.view.zoom) }, 460);
  }

  /** Вернуться туда, откуда подъехали. */
  back(): Promise<void> {
    const home = this.home;
    this.home = null;
    return home ? this.flyTo(home, 420) : Promise.resolve();
  }

  /** Повернуться к точке, не меняя масштаба: так подпись у края экрана показывает, где её вещь. */
  lookAt(x: number, y: number): Promise<void> {
    this.onUse();
    return this.flyTo({ x, y, zoom: this.view.zoom }, 520);
  }
}
