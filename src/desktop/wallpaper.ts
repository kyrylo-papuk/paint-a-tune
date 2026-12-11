// Обои рабочего стола: пиксельный ночной город под луной — тот же, что нарисован на мониторе в комнате.
// Рисуются мелко и растягиваются без сглаживания, поэтому на любом экране получаются крупные ровные пиксели.

const PIXEL = 4;   // сторона «пикселя» обоев в пикселях экрана

/** Генератор с постоянным зерном: город каждый раз один и тот же. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let v = Math.imul(s ^ (s >>> 15), 1 | s);
    v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}

function draw(canvas: HTMLCanvasElement): void {
  const w = Math.max(60, Math.ceil(canvas.clientWidth / PIXEL)), h = Math.max(60, Math.ceil(canvas.clientHeight / PIXEL));
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d')!;
  const rnd = seeded(20260214);
  const sky = c.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#13123a');
  sky.addColorStop(0.42, '#3a2e7c');
  sky.addColorStop(0.76, '#a25aa6');
  sky.addColorStop(1, '#f39cb3');
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);

  for (let i = 0; i < (w * h) / 230; i++) {
    c.fillStyle = rnd() < 0.22 ? '#ffffff' : 'rgba(255,255,255,.55)';
    c.fillRect(Math.floor(rnd() * w), Math.floor(rnd() * h * 0.6), 1, 1);
  }

  // луна с мягким ореолом
  const mr = Math.max(5, Math.round(Math.min(w, h) * 0.055)), mx = Math.round(w * 0.8), my = Math.round(h * 0.2);
  for (const [r, color] of [[mr * 2.2, 'rgba(255,240,200,.07)'], [mr * 1.5, 'rgba(255,240,200,.1)'], [mr, '#fff4cf']] as const) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(mx, my, r, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = '#ecdcae';
  c.fillRect(mx - Math.round(mr * 0.4), my - Math.round(mr * 0.3), 2, 2);
  c.fillRect(mx + Math.round(mr * 0.25), my + Math.round(mr * 0.2), 2, 1);

  // облака — полоски разной длины
  for (let i = 0; i < 5; i++) {
    const x = Math.floor(rnd() * w), y = Math.floor(h * (0.3 + rnd() * 0.3)), len = 10 + Math.floor(rnd() * 22);
    c.fillStyle = 'rgba(214,150,214,.42)';
    c.fillRect(x, y, len, 2);
    c.fillRect(x + 3, y - 2, Math.floor(len * 0.6), 2);
    c.fillRect(x + 6, y + 2, Math.floor(len * 0.7), 1);
  }

  // дальние дома — светлее, ближние — тёмные, с горящими окнами
  for (let x = 0; x < w;) {
    const bw = 5 + Math.floor(rnd() * 9), bh = Math.floor(h * (0.14 + rnd() * 0.2));
    c.fillStyle = '#5b3f9b';
    c.fillRect(x, h - bh, bw, bh);
    x += bw + Math.floor(rnd() * 3);
  }
  for (let x = -2; x < w;) {
    const bw = 8 + Math.floor(rnd() * 13), bh = Math.floor(h * (0.08 + rnd() * 0.24));
    c.fillStyle = '#1b1740';
    c.fillRect(x, h - bh, bw, bh);
    for (let wy = h - bh + 2; wy < h - 2; wy += 3) {
      for (let wx = x + 2; wx < x + bw - 2; wx += 3) {
        if (rnd() < 0.4) {
          c.fillStyle = rnd() < 0.7 ? '#ffd98a' : '#ff9ac2';
          c.fillRect(wx, wy, 1, 2);
        }
      }
    }
    x += bw + 1;
  }
}

/** Рисует обои и перерисовывает их при смене размера. Возвращает функцию, которая это прекращает. */
export function paintWallpaper(canvas: HTMLCanvasElement): () => void {
  const watcher = new ResizeObserver(() => draw(canvas));
  watcher.observe(canvas);
  return () => watcher.disconnect();
}
