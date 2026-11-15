// Наша комната: готовая картинка (art/room-night.webp) и «жизнь» поверх неё — дождь за окном, мерцание ламп и окон города,
// свет ноутбука на нас, пар над кружками, звёзды на мониторе, сердечки. Всё рисуется на прозрачном холсте в координатах картинки.
(() => {
  App.addText({
    zh: { pageTitle: '我们的小屋 · 小小紫禁城', roomTitle: '我们的小屋', roomSub: '总有一天，我们会这样躺在一起。', roomHint: '← 拖动看看房间 →', roomAlt: '下雨的夜晚，我们的小屋：大窗外是城市的灯火，他抱着她靠在床上用笔记本电脑，她睡在他的胸口；房间里亮着暖暖的灯' },
    en: { pageTitle: 'Our little room · Our Little Palace', roomTitle: 'Our little room', roomSub: 'One day we will lie together just like this.', roomHint: '← drag to look around →', roomAlt: 'Our little room on a rainy night: city lights behind a wide window, he holds her on the bed with his laptop while she sleeps on his chest; warm lamps glow around the room' },
  });
  App.translate();
  document.title = App.t('pageTitle');

  const IW = 1448, IH = 1086; // размер картинки
  const main = document.querySelector('.room-main'), stage = document.getElementById('roomStage'), art = document.getElementById('roomArt');
  const cv = document.getElementById('room'), g = cv.getContext('2d'), hint = document.getElementById('roomHint');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  art.alt = App.t('roomAlt');
  cv.width = IW; cv.height = IH;

  // ---------- что где на картинке ----------
  // стекло окна: всё, что выше подушек и плюшевого кота; стойки рамы и фонарь дождём не закрашиваются
  const GLASS = [[507, 108], [1005, 108], [1005, 287], [960, 288], [928, 292], [926, 308], [912, 310], [908, 316], [902, 316], [896, 311], [882, 311], [878, 315], [850, 315], [845, 311], [832, 311], [826, 316], [821, 320], [507, 320]];
  const BARS = [[668, 694], [908, 936]], LANTERN = [552, 628, 296];
  const LAMPS = [ // x, y, радиус ореола, цвет, сила, скорость мерцания
    [589, 338, 120, '255,190,120', 0.16, 1.1], // фонарь у кресла
    [245, 522, 110, '255,190,120', 0.14, 0.8], // фонарь у ступенек
    [548, 430, 70, '255,200,140', 0.12, 1.7], // светильник на столике
    [697, 585, 80, '255,200,140', 0.12, 1.4], // свеча на рабочем столе
    [318, 325, 60, '255,205,150', 0.12, 0.9], // ночник-котик на полке
    [125, 110, 110, '255,225,190', 0.08, 0.6], // лента над доской с фотографиями
    [1205, 470, 60, '255,205,150', 0.1, 1.2], // лампа у зеркала
    [1332, 222, 50, '255,215,170', 0.1, 1.5], // лампочка на стеллаже
    [1040, 372, 120, '150,200,255', 0.1, 3.1], // экран ноутбука светит на нас
  ];
  const MUGS = [[512, 448], [762, 606]]; // кружки с паром
  const SCREEN = [800, 488, 190, 52]; // небо на мониторе
  const HEART_FROM = [1082, 232];

  let seed = 21;
  const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  const drop = top => ({ x: 500 + rnd() * 510, y: top ? 100 : 100 + rnd() * 225, len: 9 + rnd() * 14, v: 330 + rnd() * 260, a: 0.25 + rnd() * 0.45 });
  const drops = Array.from({ length: 110 }, () => drop(false));
  const glints = Array.from({ length: 46 }, () => ({ x: 510 + rnd() * 490, y: 205 + rnd() * 110, p: rnd() * 6.28, s: 0.5 + rnd() * 1.8, c: rnd() < 0.6 ? '255,170,205' : rnd() < 0.6 ? '255,225,160' : '160,225,255' }));
  const stars = Array.from({ length: 12 }, () => ({ x: SCREEN[0] + rnd() * SCREEN[2], y: SCREEN[1] + rnd() * SCREEN[3], p: rnd() * 6.28 }));
  const motes = Array.from({ length: 14 }, () => ({ x: 180 + rnd() * 1100, y: 300 + rnd() * 500, p: rnd() * 6.28 }));
  let hearts = [], nextHeart = 2.5, clock = 0;

  function frame(dt) {
    clock += dt;
    const t = clock;
    g.clearRect(0, 0, IW, IH);

    // дождь и огни города — только за стеклом
    g.save();
    g.beginPath();
    GLASS.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
    g.clip();
    for (const s of glints) { // окна домов мерцают
      const a = 0.5 + 0.5 * Math.sin(t * s.s + s.p);
      if (a < 0.55) continue;
      g.fillStyle = `rgba(${s.c},${((a - 0.55) * 1.6).toFixed(2)})`;
      g.fillRect(Math.round(s.x), Math.round(s.y), 3, 2);
    }
    g.lineWidth = 1.4;
    g.lineCap = 'round';
    for (const d of drops) {
      d.y += d.v * dt; d.x -= d.v * dt * 0.05;
      if (d.y > 330) Object.assign(d, drop(true));
      if (BARS.some(([a, b]) => d.x > a && d.x < b) || (d.x > LANTERN[0] && d.x < LANTERN[1] && d.y > LANTERN[2] - d.len)) continue;
      g.strokeStyle = `rgba(150,215,255,${d.a.toFixed(2)})`;
      g.beginPath(); g.moveTo(d.x, d.y); g.lineTo(d.x + d.len * 0.05, d.y - d.len); g.stroke();
    }
    g.restore();

    // лампы дышат тёплым светом, экран ноутбука — холодным
    g.globalCompositeOperation = 'screen';
    for (const [x, y, r, c, power, speed] of LAMPS) {
      const a = power * (0.55 + 0.45 * Math.sin(t * speed + x) * Math.sin(t * speed * 0.37 + y));
      if (a <= 0) continue;
      const glow = g.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, `rgba(${c},${a.toFixed(3)})`);
      glow.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = glow;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.globalCompositeOperation = 'source-over';

    for (const s of stars) { // звёзды на мониторе
      const a = 0.5 + 0.5 * Math.sin(t * 1.6 + s.p);
      if (a > 0.6) { g.fillStyle = `rgba(255,255,255,${((a - 0.6) * 2.2).toFixed(2)})`; g.fillRect(Math.round(s.x), Math.round(s.y), 2, 2); }
    }
    for (const [x, y] of MUGS) for (let i = 0; i < 3; i++) { // пар над кружками
      const u = (t * 0.35 + i / 3) % 1;
      g.strokeStyle = `rgba(255,255,255,${(0.3 * Math.sin(u * Math.PI)).toFixed(2)})`;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x + Math.sin(u * 5 + i * 2) * 4, y - u * 26);
      g.quadraticCurveTo(x + Math.sin(u * 5 + i * 2 + 1) * 7, y - u * 26 - 6, x + Math.sin(u * 5 + i * 2 + 2) * 4, y - u * 26 - 12);
      g.stroke();
    }
    for (const m of motes) { // пылинки в свете ламп
      const a = 0.5 + 0.5 * Math.sin(t * 0.8 + m.p);
      g.fillStyle = `rgba(255,232,190,${(0.5 * a).toFixed(2)})`;
      g.fillRect(Math.round(m.x + Math.sin(t * 0.21 + m.p) * 26), Math.round(m.y + Math.cos(t * 0.17 + m.p) * 20 - (t * 4 + m.p * 40) % 60), 2, 2);
    }

    if (t > nextHeart) { hearts.push({ x: HEART_FROM[0] + (Math.random() - 0.5) * 40, y: HEART_FROM[1], age: 0, s: 2 + Math.round(Math.random()) }); nextHeart = t + 3.5 + Math.random() * 3; } // над нами всплывают сердечки
    hearts = hearts.filter(h => (h.age += dt) < 3.4);
    for (const h of hearts) {
      const x = Math.round(h.x + Math.sin(h.age * 2) * 8), y = Math.round(h.y - h.age * 26), s = h.s;
      g.globalAlpha = Math.min(1, (3.4 - h.age) * 1.1) * Math.min(1, h.age * 4);
      g.fillStyle = '#ff7aa8';
      for (const [a, b, w, hh] of [[0, 0, 3, 3], [4, 0, 3, 3], [0, 2, 7, 3], [1, 5, 5, 1], [2, 6, 3, 1], [3, 7, 1, 1]]) g.fillRect(x + a * s, y + b * s, w * s, hh * s);
      g.fillStyle = '#ffd0e0'; g.fillRect(x + s, y + s, s, s);
      g.globalAlpha = 1;
    }
  }

  // ---------- размер: на широком экране картинка целиком, на узком — по высоте, и её можно двигать ----------
  let scale = 1, vw = 0, camX = 0;
  const place = () => { stage.style.transform = `translate(${Math.round(vw >= IW * scale ? (vw - IW * scale) / 2 : -camX)}px, 0)`; };
  function fit() {
    const W = main.clientWidth, H = main.clientHeight;
    if (!W || !H) return false;
    vw = W;
    scale = W > H * 1.05 ? Math.min(W / IW, H / IH) : H / IH;
    stage.style.width = IW * scale + 'px'; stage.style.height = IH * scale + 'px';
    stage.style.top = Math.round((H - IH * scale) / 2) + 'px';
    const span = IW * scale - W;
    camX = span > 0 ? Math.min(span, Math.max(0, 1000 * scale - W / 2)) : 0; // по умолчанию в кадре кровать и окно
    hint.hidden = span <= 0;
    stage.style.cursor = span > 0 ? 'grab' : '';
    place();
    return true;
  }

  let raf = 0, last = 0, acc = 0;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    acc += Math.min(0.1, (now - last) / 1000); last = now;
    if (acc < 1 / 30) return;
    frame(acc); acc = 0;
  }
  function play() {
    cancelAnimationFrame(raf);
    if (document.hidden || !fit()) return;
    if (reduce.matches) { g.clearRect(0, 0, IW, IH); return; } // без движения — просто картинка
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }

  let dragX = null;
  stage.addEventListener('pointerdown', e => { if (IW * scale > vw) { dragX = e.clientX; try { stage.setPointerCapture(e.pointerId); } catch {} } });
  stage.addEventListener('pointermove', e => {
    if (dragX === null) return;
    camX = Math.min(IW * scale - vw, Math.max(0, camX - (e.clientX - dragX)));
    dragX = e.clientX;
    hint.hidden = true;
    place();
  });
  for (const type of ['pointerup', 'pointercancel']) stage.addEventListener(type, () => { dragX = null; });

  const nav = document.querySelector('.topnav');
  const setNav = () => { document.body.style.setProperty('--nav-h', nav.offsetHeight + 'px'); };
  setNav();
  new ResizeObserver(() => { setNav(); play(); }).observe(main);
  document.addEventListener('visibilitychange', play);
  reduce.addEventListener('change', play);
  play();
})();
