// Мышонок: время от времени выбегает из-за мебели, перебегает по полу, останавливается принюхаться и прячется.
// Если на него нажать — пискнет, оставит сердечко и убежит.
import * as Phaser from 'phaser';
import { lang } from '@/core/i18n';
import { DEPTH, type Critter, type Pt } from '../types';
import { heart, say } from './ambient';

const WALK = 78, RUN = 250;   // пикселей картинки в секунду

export function mouse(scene: Phaser.Scene, routes: Pt[][]): Critter {
  const img = scene.add.image(0, 0, 'mouse-0').setOrigin(0.5, 0.86).setScale(0.5).setDepth(DEPTH.critters).setVisible(false);
  let route: Pt[] = [], heading = 1, leg = 0, running = false, scared = false, out = false;
  let step: Phaser.Tweens.Tween | null = null, pause: Phaser.Time.TimerEvent | null = null;

  scene.time.addEvent({ delay: 105, loop: true, callback: () => { if (running) img.setTexture('mouse-' + (leg ^= 1)); } });

  const hide = (): void => {
    running = false;
    scene.tweens.add({
      targets: img, alpha: 0, duration: 260, onComplete: () => {
        out = false;
        img.setVisible(false);
        scene.time.delayedCall(Phaser.Math.Between(9000, 24000), appear);
      },
    });
  };

  const runTo = (i: number): void => {
    if (i >= route.length) return hide();
    const [x, y] = route[i];
    heading = i;
    img.setFlipX(x < img.x);
    running = true;
    step = scene.tweens.add({
      targets: img, x, y, duration: Math.hypot(x - img.x, y - img.y) / (scared ? RUN : WALK) * 1000,
      onComplete: () => {
        step = null;
        if (scared || i === route.length - 1) return runTo(i + 1);
        running = false;
        heading = i + 1;
        img.setTexture('mouse-2');   // присел и принюхивается
        pause = scene.time.delayedCall(Phaser.Math.Between(600, 1900), () => { pause = null; runTo(i + 1); });
      },
    });
  };

  function appear(): void {
    route = [...Phaser.Utils.Array.GetRandom(routes)];
    if (Math.random() < 0.5) route.reverse();
    scared = false;
    out = true;
    img.setPosition(route[0][0], route[0][1]).setAlpha(0).setVisible(true);
    scene.tweens.add({ targets: img, alpha: 1, duration: 260 });
    runTo(1);
  }
  scene.time.delayedCall(Phaser.Math.Between(4000, 8000), appear);

  return {
    hit: (x, y) => out && Math.hypot(x - img.x, y - (img.y - 8)) < 30,
    tap: () => {
      if (!out || scared) return;
      scared = true;
      say(scene, img.x, img.y - 26, lang === 'zh' ? '吱！' : 'squeak!', '#ffd0dc');
      heart(scene, img.x, img.y - 18, 0.9);
      // бежит туда же, куда шёл, только быстро и без остановок
      step?.stop();
      pause?.remove();
      step = pause = null;
      runTo(heading);
    },
  };
}
