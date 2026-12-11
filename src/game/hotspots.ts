// Вещи, которые что-то открывают: компьютер, открытка, конверт. У каждой — мягкое свечение, искра и подпись.
// Подписи — обычные кнопки поверх игры: текст остаётся чётким при любом приближении, а с клавиатуры до них можно дойти Tab.
// Если вещь за краем экрана (на телефоне видна не вся комната), её подпись прижимается к краю и по нажатию поворачивает камеру.
import * as Phaser from 'phaser';
import { t } from '@/core/i18n';
import type { RoomCamera } from './camera';
import { DEPTH, type Pt, type Spot } from './types';

interface Item {
  def: Spot;
  poly: Phaser.Geom.Polygon;
  cx: number;
  cy: number;
  sprite?: Phaser.GameObjects.Image;
  base: number;
  glow: Phaser.GameObjects.Image;
  spark: Phaser.GameObjects.Image;
  line?: Phaser.GameObjects.Graphics;
  chip: HTMLButtonElement;
  half: number;
  hot: number;
  poked: number;
  side: string;
  pos: string;
}

const polygon = (area: readonly Pt[]): Phaser.Geom.Polygon => new Phaser.Geom.Polygon(area.map(([x, y]) => new Phaser.Math.Vector2(x, y)));

export function inside(poly: Phaser.Geom.Polygon, x: number, y: number, slack = 0): boolean {
  if (Phaser.Geom.Polygon.Contains(poly, x, y)) return true;
  if (!slack) return false;
  for (const [dx, dy] of [[slack, 0], [-slack, 0], [0, slack], [0, -slack]]) if (Phaser.Geom.Polygon.Contains(poly, x + dx, y + dy)) return true;
  return false;
}

export class Hotspots {
  private readonly items: Item[] = [];
  private readonly box: HTMLElement;
  private hovered: Item | null = null;

  constructor(private readonly scene: Phaser.Scene, spots: Spot[], private readonly view: RoomCamera,
    private readonly go: (spot: Spot) => void, private readonly calm: boolean) {
    this.box = document.createElement('div');
    this.box.className = 'room-chips';
    scene.game.canvas.parentElement!.append(this.box);
    spots.forEach(def => this.add(def));
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.box.remove());
  }

  private add(def: Spot): void {
    const { scene } = this;
    const xs = def.area.map(p => p[0]), ys = def.area.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const glow = scene.add.image(cx, cy, 'fx-glow').setDisplaySize((x1 - x0) * 2.3, (y1 - y0) * 2.1)
      .setTint(0xffe2a8).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setDepth(def.sprite ? DEPTH.items - 1 : DEPTH.marks);
    let sprite: Phaser.GameObjects.Image | undefined, line: Phaser.GameObjects.Graphics | undefined, base = 1;
    if (def.sprite) {
      const s = def.sprite;
      sprite = scene.add.image(s.x + s.w / 2, s.y + s.h / 2, s.key).setDisplaySize(s.w, s.h).setDepth(DEPTH.items);
      base = sprite.scaleX;
    } else {
      // у вещей, нарисованных на самой картинке, светится контур
      line = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.marks);
      line.lineStyle(2.2, 0xfff2cf, 1);
      line.strokePoints(def.area.map(([x, y]) => new Phaser.Math.Vector2(x, y)), true);
    }
    const spark = scene.add.image(x1 - 2, y0 + 4, 'fx-spark').setScale(0.3).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.marks);
    if (this.calm) spark.setAlpha(0.8);
    else scene.tweens.add({ targets: spark, scale: 0.12, alpha: 0.25, angle: 45, duration: 1100 + this.items.length * 230, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.innerHTML = '<span class="chip-in"><span class="chip-ico" aria-hidden="true"></span><span class="chip-txt"></span></span>';
    chip.querySelector('.chip-ico')!.textContent = def.icon;
    chip.querySelector('.chip-txt')!.textContent = t(def.label);
    this.box.append(chip);
    const item: Item = { def, poly: polygon(def.area), cx, cy, sprite, base, glow, spark, line, chip, half: 0, hot: 0, poked: 0, side: '', pos: '' };
    chip.onclick = () => {
      if (item.side) void this.view.lookAt(cx, cy);
      else this.go(def);
    };
    chip.onpointerenter = e => { if (e.pointerType === 'mouse') this.hover(def); };
    chip.onpointerleave = () => { if (this.hovered === item) this.hover(null); };
    chip.onfocus = () => this.hover(def);
    chip.onblur = () => { if (this.hovered === item) this.hover(null); };
    this.items.push(item);
  }

  /** Вещь под точкой картинки. slack — запас для пальца. */
  at(x: number, y: number, slack = 0): Spot | null {
    return this.items.find(item => inside(item.poly, x, y, slack))?.def ?? null;
  }

  hover(spot: Spot | null): void {
    this.hovered = spot ? this.items.find(item => item.def === spot) ?? null : null;
  }

  /** Вещь «вздрагивает» в ответ на нажатие. */
  poke(spot: Spot): void {
    const item = this.items.find(i => i.def === spot);
    if (item) item.poked = 1;
  }

  /** Под открытым слоем подписи не должны ловить ни нажатий, ни фокуса с клавиатуры. */
  setEnabled(on: boolean): void {
    this.box.inert = !on;
    this.box.classList.toggle('is-off', !on);
    if (!on) this.hovered = null;
  }

  update(time: number, delta: number): void {
    const host = this.box, vw = host.clientWidth, vh = host.clientHeight;
    const top = 58, edge = 10;
    this.items.forEach((item, i) => {
      item.hot += ((item === this.hovered ? 1 : 0) - item.hot) * Math.min(1, delta / 110);
      item.poked = Math.max(0, item.poked - delta / 380);
      const pulse = this.calm ? 0.5 : 0.5 + 0.5 * Math.sin(time / 950 + i * 1.9);
      item.glow.setAlpha(0.1 + 0.13 * pulse + 0.34 * item.hot);
      item.line?.setAlpha(0.1 + 0.2 * pulse + 0.7 * item.hot);
      if (item.sprite) {
        const bump = Math.sin(item.poked * Math.PI) * 0.1;
        item.sprite.setScale(item.base * (1 + 0.07 * item.hot + bump));
        if (!this.calm) item.sprite.setRotation(Math.sin(time / 1900 + i * 2.3) * 0.014);   // бумага едва заметно покачивается
      }

      // подпись: над вещью; если вещь за краем экрана — у этого края, со стрелкой
      const s = this.view.toScreen(item.def.anchor[0], item.def.anchor[1]);
      const side = s.x < edge ? 'left' : s.x > vw - edge ? 'right' : s.y < top ? 'up' : s.y > vh - edge + 40 ? 'down' : '';
      if (side !== item.side) {
        item.side = side;
        item.chip.dataset.side = side;
        item.chip.setAttribute('aria-label', t(item.def.label));
        item.half = 0;
      }
      if (!item.half) item.half = item.chip.offsetWidth / 2;
      const h = 34;
      const x = Phaser.Math.Clamp(s.x, item.half + 6, Math.max(item.half + 6, vw - item.half - 6));
      const y = Phaser.Math.Clamp(s.y, top + h, Math.max(top + h, vh - 8));
      const pos = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
      if (pos !== item.pos) {
        item.pos = pos;
        item.chip.style.transform = pos;
      }
      item.chip.classList.toggle('is-hot', item.hot > 0.5);
    });
  }

  /** После смены размера окна ширину подписей надо измерить заново. */
  remeasure(): void {
    for (const item of this.items) item.half = 0;
  }
}
