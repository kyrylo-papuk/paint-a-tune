// Всё, что происходит за стеклом: дождь, окна города, маячки на крышах, самолёт, редкая зарница.
// Рисуется под слоем «переднего плана окна», поэтому на раму, подушки и фонарь не попадает.
import * as Phaser from 'phaser';
import { DEPTH } from '../types';

const ADD = Phaser.BlendModes.ADD;

/** Огоньки города, найденные на картинке (tools/room_layers.py): x, y, ширина, высота, цвет огня, цвет тёмной стены вокруг. */
export interface City {
  lights: [number, number, number, number, string, string][];
  beacons: [number, number][];
}

const hex = (color: string): number => Phaser.Display.Color.HexStringToColor(color).color;

export function rain(scene: Phaser.Scene, glass: Phaser.Geom.Rectangle): void {
  scene.add.particles(0, 0, 'fx-streak', {
    x: { min: glass.x, max: glass.right + 20 }, y: glass.y - 12,
    speedY: { min: 420, max: 640 }, speedX: { min: -30, max: -12 },
    scaleY: { min: 0.55, max: 1.25 }, scaleX: { min: 0.6, max: 1 }, alpha: { min: 0.2, max: 0.6 },
    lifespan: 900, frequency: 15, quantity: 2, blendMode: ADD, advance: 900,
    deathZone: { type: 'onLeave', source: new Phaser.Geom.Rectangle(glass.x - 24, glass.y - 40, glass.width + 68, glass.height + 44) },
  }).setDepth(DEPTH.outside + 2);
}

/** Окна домов живут: одни гаснут, другие зажигаются, некоторые мерцают. */
export function cityLights(scene: Phaser.Scene, city: City, calm: boolean): void {
  // «погасить» окно = закрыть огонёк цветом стены дома
  const covers = city.lights.map(([x, y, w, h, , wall]) =>
    scene.add.rectangle(x + w / 2, y + h / 2, w + 2, h + 2, hex(wall)).setAlpha(Math.random() < 0.14 ? 1 : 0).setDepth(DEPTH.outside));
  if (calm) return;
  scene.time.addEvent({
    delay: 560, loop: true, callback: () => {
      const cover = Phaser.Utils.Array.GetRandom(covers);
      const lit = cover.alpha < 0.5;
      if (lit && covers.filter(c => c.alpha > 0.5).length > covers.length * 0.3) return;   // город не должен потемнеть целиком
      scene.tweens.add({ targets: cover, alpha: lit ? 1 : 0, duration: 240 });
    },
  });
  for (const [x, y, w, h, color] of Phaser.Utils.Array.Shuffle([...city.lights]).slice(0, 22)) {
    const spark = scene.add.rectangle(x + w / 2, y + h / 2, w + 3, h + 3, hex(color)).setBlendMode(ADD).setAlpha(0).setDepth(DEPTH.outside + 1);
    scene.tweens.add({ targets: spark, alpha: 0.55, duration: Phaser.Math.Between(900, 2600), yoyo: true, repeat: -1, delay: Math.random() * 3000, ease: 'Sine.easeInOut' });
  }
}

/** Малиновые маячки на крышах вспыхивают по очереди. */
export function beacons(scene: Phaser.Scene, points: [number, number][], calm: boolean): void {
  points.forEach(([x, y], i) => {
    const dot = scene.add.image(x, y, 'fx-dot').setDisplaySize(11, 11).setTint(0xff4d7a).setBlendMode(ADD).setAlpha(calm ? 0.6 : 0.1).setDepth(DEPTH.outside + 1);
    if (!calm) scene.tweens.add({ targets: dot, alpha: 1, duration: 420, yoyo: true, hold: 140, repeat: -1, repeatDelay: 1100 + (i % 3) * 270, delay: i * 190, ease: 'Sine.easeInOut' });
  });
}

/** Огонёк самолёта время от времени пересекает небо над крышами. */
export function plane(scene: Phaser.Scene, glass: Phaser.Geom.Rectangle): void {
  const dot = scene.add.image(0, 0, 'fx-dot').setDisplaySize(6, 6).setTint(0xfff1d6).setBlendMode(ADD).setDepth(DEPTH.outside + 1).setVisible(false);
  scene.tweens.add({ targets: dot, alpha: 0.15, duration: 420, yoyo: true, repeat: -1 });
  const flyOver = (): void => {
    const east = Math.random() < 0.5, y = glass.y + 10 + Math.random() * 22;
    dot.setPosition(east ? glass.x - 8 : glass.right + 8, y).setVisible(true);
    scene.tweens.add({
      targets: dot, x: east ? glass.right + 8 : glass.x - 8, y: y - 8, duration: 30000,
      onComplete: () => { dot.setVisible(false); scene.time.delayedCall(Phaser.Math.Between(16000, 42000), flyOver); },
    });
  };
  scene.time.delayedCall(7000, flyOver);
}

/** Редкая зарница: небо за окном вспыхивает дважды, комната на миг чуть светлеет. */
export function lightning(scene: Phaser.Scene, glass: Phaser.Geom.Rectangle, roomW: number, roomH: number): void {
  const sky = scene.add.rectangle(glass.centerX, glass.centerY, glass.width, glass.height, 0xcfe0ff).setBlendMode(ADD).setAlpha(0).setDepth(DEPTH.outside + 3);
  const room = scene.add.rectangle(roomW / 2, roomH / 2, roomW, roomH, 0xbfd4ff).setBlendMode(ADD).setAlpha(0).setDepth(DEPTH.light + 5);
  const flash = (target: Phaser.GameObjects.Rectangle, peak: number): void => {
    scene.tweens.chain({
      targets: target,
      tweens: [{ alpha: peak, duration: 60 }, { alpha: peak * 0.15, duration: 90 }, { alpha: peak * 0.75, duration: 50 }, { alpha: 0, duration: 560 }],
    });
  };
  const strike = (): void => {
    flash(sky, 0.46);
    flash(room, 0.06);
    scene.time.delayedCall(Phaser.Math.Between(40000, 100000), strike);
  };
  scene.time.delayedCall(Phaser.Math.Between(14000, 32000), strike);
}
