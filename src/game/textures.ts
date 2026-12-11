// Маленькие картинки для эффектов рисуются кодом при запуске: мягкая точка, ореол лампы, струйка дождя, сердечко, искра, мышонок.
import type * as Phaser from 'phaser';

type Ctx = CanvasRenderingContext2D;

function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: Ctx) => void): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  draw(tex.context);
  tex.refresh();
}

function radial(c: Ctx, size: number, stops: [number, number][]): void {
  const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, alpha] of stops) g.addColorStop(at, `rgba(255,255,255,${alpha})`);
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
}

function oval(c: Ctx, x: number, y: number, rx: number, ry: number, fill: string): void {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

/** Мышонок в профиль, мордочкой вправо. pose: 0 и 1 — кадры бега, 2 — присел и принюхивается. */
function mouse(c: Ctx, pose: number): void {
  const up = pose === 2 ? -4 : 0;
  oval(c, 36, 43, 23, 3.6, 'rgba(40,20,50,.26)');
  c.strokeStyle = '#f2a7bd';
  c.lineWidth = 2.6;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(17, 33);
  c.quadraticCurveTo(3, 36, 5, pose === 1 ? 23 : 19);
  c.stroke();
  const feet = pose === 0 ? [22, 46] : pose === 1 ? [28, 40] : [25, 43];
  for (const x of feet) oval(c, x, 41, 3.6, 2, '#f2a7bd');
  oval(c, 32, 30 + up / 2, 18, 11.5 - up / 2, '#f4f0fa');
  oval(c, 31, 36, 15, 4.6, 'rgba(150,130,190,.26)');
  oval(c, 50, 27 + up, 10.5, 9, '#f7f3fc');
  oval(c, 59, 30 + up, 5.2, 4, '#f7f3fc');
  oval(c, 44, 16 + up, 6.5, 6.5, '#e7ddf2');
  oval(c, 44, 16 + up, 4, 4, '#ffc2d4');
  oval(c, 51, 15 + up, 7, 7, '#f4f0fa');
  oval(c, 51, 15 + up, 4.6, 4.6, '#ffb3c9');
  oval(c, 54, 26 + up, 1.9, 1.9, '#2b2233');
  oval(c, 54.6, 25.4 + up, 0.7, 0.7, '#fff');
  oval(c, 64, 30 + up, 1.8, 1.8, '#ff8fab');
  oval(c, 52, 31 + up, 2.6, 1.6, 'rgba(255,150,180,.45)');
}

export function makeTextures(scene: Phaser.Scene): void {
  make(scene, 'fx-dot', 32, 32, c => radial(c, 32, [[0, 1], [0.35, 0.75], [1, 0]]));
  make(scene, 'fx-glow', 128, 128, c => radial(c, 128, [[0, 0.9], [0.18, 0.5], [0.5, 0.14], [1, 0]]));
  make(scene, 'fx-streak', 4, 28, c => {
    const g = c.createLinearGradient(0, 0, 0, 28);
    g.addColorStop(0, 'rgba(190,220,255,0)');
    g.addColorStop(0.6, 'rgba(200,228,255,.85)');
    g.addColorStop(1, 'rgba(235,245,255,0)');
    c.fillStyle = g;
    c.fillRect(1, 0, 2, 28);
  });
  make(scene, 'fx-heart', 36, 34, c => {
    c.translate(18, 18);
    c.beginPath();
    for (let i = 0; i <= 60; i++) {
      const t = (i / 60) * Math.PI * 2;
      const x = 16 * Math.sin(t) ** 3, y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      if (i) c.lineTo(x * 0.98, y * 0.98);
      else c.moveTo(x * 0.98, y * 0.98);
    }
    c.fillStyle = '#ff6b8f';
    c.fill();
    oval(c, -6, -7, 3.6, 2.6, 'rgba(255,255,255,.7)');
  });
  make(scene, 'fx-spark', 40, 40, c => {
    c.translate(20, 20);
    c.fillStyle = '#fff';
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, r = i % 2 ? 3.2 : 19;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.fill();
  });
  make(scene, 'fx-rainbow', 256, 4, c => {
    const g = c.createLinearGradient(0, 0, 256, 0);
    for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, `hsl(${(i * 30) % 360} 100% 62%)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 4);
  });
  for (let pose = 0; pose < 3; pose++) make(scene, 'mouse-' + pose, 72, 48, c => mouse(c, pose));
}
