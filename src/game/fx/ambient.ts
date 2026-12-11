// Тихая жизнь комнаты: свет ламп дышит, над кружками пар, в свете плавают пылинки, над нами всплывают сердечки.
import * as Phaser from 'phaser';
import { DEPTH } from '../types';

const ADD = Phaser.BlendModes.ADD;

interface GlowOptions { alpha?: [number, number]; period?: number; flicker?: boolean; squash?: number; angle?: number; depth?: number }

/** Ореол лампы: мягкое пятно света, которое медленно «дышит»; flicker — подрагивает, как свеча. */
export function glow(scene: Phaser.Scene, x: number, y: number, size: number, color: number, calm: boolean, o: GlowOptions = {}): Phaser.GameObjects.Image {
  const [a0, a1] = o.alpha ?? [0.14, 0.28];
  const img = scene.add.image(x, y, 'fx-glow').setDisplaySize(size, size * (o.squash ?? 1)).setTint(color).setBlendMode(ADD)
    .setAlpha(calm ? (a0 + a1) / 2 : a0).setDepth(o.depth ?? DEPTH.light);
  if (o.angle) img.setAngle(o.angle);
  if (calm) return img;
  scene.tweens.add({ targets: img, alpha: a1, duration: o.period ?? 2600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: Math.random() * 1800 });
  if (o.flicker) {
    const sx = img.scaleX, sy = img.scaleY;
    scene.time.addEvent({ delay: 110, loop: true, callback: () => { const k = 0.975 + Math.random() * 0.05; img.setScale(sx * k, sy * k); } });
  }
  return img;
}

/** Пар над кружкой. */
export function steam(scene: Phaser.Scene, x: number, y: number): void {
  scene.add.particles(x, y, 'fx-dot', {
    x: { min: -4, max: 4 }, speedY: { min: -21, max: -11 }, speedX: { min: -5, max: 5 },
    lifespan: { min: 2200, max: 3200 }, scale: { start: 0.16, end: 0.6 }, alpha: { start: 0.2, end: 0 },
    frequency: 460, quantity: 1,
  }).setDepth(DEPTH.air);
}

/** Пылинки в свете лампы: медленно плывут, проявляются и гаснут. */
export function motes(scene: Phaser.Scene, area: Phaser.Geom.Rectangle, count: number, tint: number): void {
  scene.add.particles(0, 0, 'fx-dot', {
    x: { min: area.x, max: area.right }, y: { min: area.y, max: area.bottom },
    speedX: { min: -6, max: 6 }, speedY: { min: -8, max: 2 },
    lifespan: { min: 5200, max: 9000 }, scale: { min: 0.05, max: 0.13 },
    alpha: { values: [0, 0.6, 0.45, 0], interpolation: 'linear' },
    tint, frequency: 7100 / count, quantity: 1, blendMode: ADD, advance: 6000,
  }).setDepth(DEPTH.air);
}

/** Одно сердечко: вырастает, всплывает и тает. */
export function heart(scene: Phaser.Scene, x: number, y: number, size = 1): void {
  const img = scene.add.image(x, y, 'fx-heart').setScale(0).setAlpha(0.95).setDepth(DEPTH.air);
  scene.tweens.add({ targets: img, scale: 0.4 * size, duration: 320, ease: 'Back.easeOut' });
  scene.tweens.add({
    targets: img, x: x + Phaser.Math.Between(-24, 24), y: y - Phaser.Math.Between(60, 104), alpha: 0,
    duration: Phaser.Math.Between(2100, 3000), ease: 'Sine.easeOut', onComplete: () => img.destroy(),
  });
}

export function heartBurst(scene: Phaser.Scene, x: number, y: number, count = 7): void {
  for (let i = 0; i < count; i++) {
    scene.time.delayedCall(i * 70, () => heart(scene, x + Phaser.Math.Between(-30, 30), y + Phaser.Math.Between(-12, 12), 0.8 + Math.random() * 0.7));
  }
}

/** Время от времени над точкой всплывает сердечко. */
export function heartsNowAndThen(scene: Phaser.Scene, x: number, y: number): void {
  const next = (): void => {
    heart(scene, x + Phaser.Math.Between(-16, 16), y, 0.9);
    scene.time.delayedCall(Phaser.Math.Between(5200, 11500), next);
  };
  scene.time.delayedCall(3200, next);
}

/** Короткая надпись, которая всплывает и тает: «мур», «пи!». */
export function say(scene: Phaser.Scene, x: number, y: number, text: string, color = '#ffffff'): void {
  const label = scene.add.text(x, y, text, { fontFamily: 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif', fontSize: '15px', fontStyle: 'bold', color, stroke: '#3a2148', strokeThickness: 4 })
    .setOrigin(0.5).setResolution(3).setDepth(DEPTH.air).setAlpha(0);
  scene.tweens.add({ targets: label, y: y - 34, duration: 1500, ease: 'Sine.easeOut', onComplete: () => label.destroy() });
  scene.tweens.add({ targets: label, alpha: 1, duration: 260, yoyo: true, hold: 760 });
}

/** Спящий кот: над ним по очереди всплывают «z». */
export function zzz(scene: Phaser.Scene, x: number, y: number): void {
  const one = (i: number): void => {
    const z = scene.add.text(x, y, 'z', { fontFamily: 'Georgia, "Times New Roman", serif', fontStyle: 'italic bold', fontSize: `${13 + i * 4}px`, color: '#f4ecff' })
      .setOrigin(0.5).setResolution(3).setDepth(DEPTH.air).setAlpha(0);
    scene.tweens.add({ targets: z, x: x + 12 + i * 9, y: y - 16 - i * 13, duration: 2000, ease: 'Sine.easeOut', onComplete: () => z.destroy() });
    scene.tweens.add({ targets: z, alpha: 0.8, duration: 640, yoyo: true, hold: 520 });
  };
  scene.time.addEvent({ delay: 4400, loop: true, startAt: 2600, callback: () => { for (let i = 0; i < 3; i++) scene.time.delayedCall(i * 430, () => one(i)); } });
}

/** Мерцающие точки: звёзды на экране монитора. */
export function twinkles(scene: Phaser.Scene, area: Phaser.Geom.Rectangle, count: number, tint: number): void {
  for (let i = 0; i < count; i++) {
    const dot = scene.add.image(Phaser.Math.Between(area.x, area.right), Phaser.Math.Between(area.y, area.bottom), 'fx-dot')
      .setDisplaySize(4, 4).setTint(tint).setBlendMode(ADD).setAlpha(0.1).setDepth(DEPTH.light);
    scene.tweens.add({ targets: dot, alpha: 0.95, duration: Phaser.Math.Between(700, 1900), yoyo: true, repeat: -1, delay: Math.random() * 2000, ease: 'Sine.easeInOut' });
  }
}

/** Переливающаяся подсветка клавиатуры: радуга медленно бежит по клавишам. */
export function shimmer(scene: Phaser.Scene, x: number, y: number, w: number, h: number): void {
  const strip = scene.add.tileSprite(x, y, w, h, 'fx-rainbow').setOrigin(0).setBlendMode(ADD).setAlpha(0.17).setDepth(DEPTH.light);
  scene.events.on(Phaser.Scenes.Events.UPDATE, (_time: number, delta: number) => { strip.tilePositionX -= delta * 0.035; });
}
