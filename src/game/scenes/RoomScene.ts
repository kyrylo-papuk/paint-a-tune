// Сцена комнаты — общая для любой комнаты: картинка, камера, вещи с подписями и то живое, что описано в самой комнате.
import * as Phaser from 'phaser';
import { RoomCamera } from '../camera';
import { Hotspots, inside } from '../hotspots';
import { makeTextures } from '../textures';
import { DEPTH, type RoomDef, type RoomLife, type Spot } from '../types';

export class RoomScene extends Phaser.Scene {
  private view!: RoomCamera;
  private spots!: Hotspots;
  private life: RoomLife = { critters: [] };
  private toys: { poly: Phaser.Geom.Polygon; tap: RoomDef['toys'][number]['tap'] }[] = [];
  private covered = false;
  private going = false;
  private built = false;

  constructor(private readonly def: RoomDef, private readonly open: (id: string) => void, private readonly calm: boolean,
    private readonly hooks: { ready(): void; used(): void }) {
    super(def.key);
  }

  preload(): void {
    this.load.image(this.def.key, this.def.art);
    for (const [key, url] of Object.entries(this.def.images)) this.load.image(key, url);
  }

  create(): void {
    makeTextures(this);
    this.add.image(0, 0, this.def.key).setOrigin(0).setDepth(DEPTH.art);
    this.view = new RoomCamera(this, this.def.width, this.def.height, this.def.start, this.calm);
    this.life = this.def.life(this, this.calm);
    this.toys = this.def.toys.map(toy => ({ poly: new Phaser.Geom.Polygon(toy.area.map(([x, y]) => new Phaser.Math.Vector2(x, y))), tap: toy.tap }));
    this.spots = new Hotspots(this, this.def.spots, this.view, spot => void this.go(spot), this.calm);
    this.view.onTap = (x, y) => this.tap(x, y);
    this.view.onUse = () => this.hooks.used();
    this.input.on('pointermove', this.hover, this);
    this.input.on('pointerdown', this.hover, this);
    this.input.on('pointerup', this.hover, this);
    this.scale.on('resize', () => this.spots.remeasure());
    this.built = true;
    if (this.covered) this.freeze();
    this.hooks.ready();
  }

  update(time: number, delta: number): void {
    this.view.update(delta);
    this.spots.update(time, delta);
  }

  /** Камера уже едет к вещи, на которую нажали: вот-вот что-то откроется. */
  get busy(): boolean { return this.going; }

  /** Запас вокруг вещи для нажатия пальцем — в пикселях картинки. */
  private get slack(): number { return 9 / this.view.scale; }

  private tap(x: number, y: number): boolean {
    if (this.going) return true;
    const critter = this.life.critters.find(c => c.hit(x, y));
    if (critter) {
      critter.tap();
      return true;
    }
    const spot = this.spots.at(x, y, this.slack);
    if (spot) {
      void this.go(spot);
      return true;
    }
    const toy = this.toys.find(item => inside(item.poly, x, y));
    toy?.tap(this, x, y);
    return !!toy;
  }

  private hover(p: Phaser.Input.Pointer): void {
    if (p.wasTouch) return;
    const canvas = this.game.canvas;
    if (p.isDown) {
      if (this.view.dragging) canvas.style.cursor = 'grabbing';
      return;
    }
    const w = this.view.toWorld(p.x, p.y);
    const spot = this.spots.at(w.x, w.y);
    this.spots.hover(spot);
    const live = spot || this.life.critters.some(c => c.hit(w.x, w.y)) || this.toys.some(item => inside(item.poly, w.x, w.y));
    canvas.style.cursor = live ? 'pointer' : 'grab';
  }

  /** Нажали на вещь: она отзывается, камера подъезжает, и только потом открывается то, что за ней. */
  private async go(spot: Spot): Promise<void> {
    if (this.going || this.covered) return;
    this.going = true;
    this.hooks.used();
    this.spots.poke(spot);
    if (spot.focus) await this.view.focus(spot.focus);
    this.going = false;
    this.open(spot.id);
    // если ничего не открылось (сайт ещё заперт или что-то не загрузилось) — отъезжаем обратно
    this.time.delayedCall(120, () => { if (!this.covered) void this.view.back(); });
  }

  /** Картинка комнаты уступает место квартире с человечками (и возвращается): сцена засыпает как есть, с камерой и всем живым. */
  setShown(shown: boolean): void {
    if (!this.built) return;
    this.spots.setEnabled(shown && !this.covered);
    this.game.canvas.style.cursor = '';
    if (shown) this.scene.wake();
    else this.scene.sleep();
  }

  /** Поверх комнаты открыт слой: она замирает и не тратит батарею; когда слой закрыт — оживает и камера отъезжает на место. */
  setCovered(covered: boolean): void {
    if (covered === this.covered) return;
    this.covered = covered;
    if (!this.built) return;
    if (covered) this.freeze();
    else {
      this.game.loop.wake();
      this.input.enabled = true;
      this.spots.setEnabled(true);
      void this.view.back();
    }
  }

  private freeze(): void {
    this.spots.setEnabled(false);
    this.input.enabled = false;
    this.game.canvas.style.cursor = '';
    this.game.loop.sleep();
  }
}
