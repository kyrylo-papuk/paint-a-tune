// Наша комната: пиксельная сценка в разрезе — смотрим внутрь вместо передней стены.
// Ночью за окном город, днём горы, окно открыто и занавески развеваются. Мы лежим на кровати, он гладит её по голове.
(() => {
  App.addText({
    zh: { pageTitle: '我们的小屋 · 小小紫禁城', roomTitle: '我们的小屋', roomSub: '总有一天，我们会这样躺在一起。', toDay: '☀ 白天 · 雪山', toNight: '🌙 夜晚 · 城市', roomHint: '← 拖动看看房间 →', roomAlt: '像素画的小屋：我们抱着躺在大窗边的床上，他轻轻摸着她的头发；窗外夜里是城市，白天是雪山' },
    en: { pageTitle: 'Our little room · Our Little Palace', roomTitle: 'Our little room', roomSub: 'One day we will lie together just like this.', toDay: '☀ Day · mountains', toNight: '🌙 Night · city', roomHint: '← drag to look around →', roomAlt: 'A pixel-art room: we lie hugging on the bed by a huge window while he strokes her hair; a city outside at night, mountains by day' },
  });
  App.translate();
  document.title = App.t('pageTitle');

  const SW = 448, SH = 232, TOP = 32; // размер комнаты в «пикселях» картинки; TOP — полоса стены над окном (координаты мебели считаются от неё)
  const GL = { x: 172, y: 18, w: 156, h: 82 }; // стекло окна
  const main = document.querySelector('.room-main'), cv = document.getElementById('room'), m = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const fgCv = canvas(SW, SH), maskCv = canvas(SW, SH), lightCv = canvas(SW, SH), nightCv = canvas(GL.w, GL.h), dayCv = canvas(GL.w, GL.h);
  const fg = fgCv.getContext('2d'), mask = maskCv.getContext('2d'), light = lightCv.getContext('2d');
  cv.setAttribute('aria-label', App.t('roomAlt'));

  let g = fg; // холст, на котором сейчас рисуем
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const ell = (cx, cy, rx, ry, c) => { for (let dy = -ry; dy <= ry; dy++) { const w = Math.round(rx * Math.sqrt(1 - dy * dy / (ry * ry))); R(cx - w, cy + dy, w * 2 + 1, 1, c); } };
  const line = (x0, y0, x1, y1, th, c) => { const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) R(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), th, th, c); };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, k) => { const A = rgb(a), B = rgb(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`; };
  let seed = 7;
  const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  const pick = list => list[Math.floor(rnd() * list.length)];
  const tri = u => 1 - Math.abs(2 * (u - Math.floor(u)) - 1); // пила 0..1 — острые вершины гор

  // ---------- то, что придумывается один раз: фото на стене, окна города, стыки досок ----------
  const PHOTO = ['#8ec9f0', '#f2a7b8', '#9fd3a2', '#e9c78c', '#b9a6e0', '#f0a66b', '#52628f', '#f3e6c8', '#d97b7b'];
  const photos = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 9; c++) {
    if (rnd() < 0.1) continue;
    photos.push({ x: 60 + c * 10 + Math.floor(rnd() * 3), y: 36 + r * 12 + Math.floor(rnd() * 3), w: 6 + Math.floor(rnd() * 3), h: 7 + Math.floor(rnd() * 3), a: pick(PHOTO), b: pick(PHOTO), pin: pick(['#d9534f', '#e2b23c', '#5b86cf']) });
  }
  const joints = Array.from({ length: 46 }, () => ({ x: 10 + Math.floor(rnd() * 428), row: Math.floor(rnd() * 4) }));
  const speckle = Array.from({ length: 100 }, () => ({ x: 189 + Math.floor(rnd() * 51), y: 110 + Math.floor(rnd() * 28) }));
  const shag = Array.from({ length: 120 }, () => ({ a: rnd() * 6.283, r: 0.55 + rnd() * 0.5 }));
  const stars = Array.from({ length: 46 }, () => ({ x: Math.floor(rnd() * GL.w), y: Math.floor(rnd() * 46), p: rnd() * 6.283 }));
  const towers = [], farTowers = [];
  for (let x = -3; x < GL.w;) {
    const w = 8 + Math.floor(rnd() * 7);
    farTowers.push({ x, w, h: 18 + Math.floor(rnd() * 18), lit: Array.from({ length: 5 }, () => [1 + Math.floor(rnd() * (w - 2)), 3 + Math.floor(rnd() * 14)]) });
    x += w;
  }
  for (let x = -6; x < GL.w;) {
    const w = 15 + Math.floor(rnd() * 13), h = 30 + Math.floor(rnd() * 38), wins = [];
    for (let wy = 4; wy < h; wy += 4) for (let wx = 2; wx < w - 2; wx += 4) {
      if (rnd() < 0.46) wins.push({ x: wx, y: wy, c: rnd() < 0.72 ? '#ffd98e' : rnd() < 0.6 ? '#a8d8ff' : '#ffb3c7', blink: rnd() < 0.07 ? rnd() * 6.283 : -1 });
    }
    towers.push({ x, w, h, c: pick(['#12163a', '#171b45', '#0e1130']), wins, mast: rnd() < 0.5 ? 5 + Math.floor(rnd() * 8) : 0 });
    x += w + Math.floor(rnd() * 3);
  }
  const clouds = [[10, 9, 0.9], [62, 5, 0.6], [104, 16, 0.75], [140, 8, 0.5]];
  const motes = Array.from({ length: 16 }, () => ({ x: 120 + rnd() * 200, y: 30 + rnd() * 140, p: rnd() * 6.283 }));

  // ---------- вид из окна ----------
  function nightView(t) {
    g = nightCv.getContext('2d');
    for (let y = 0; y < GL.h; y++) R(0, y, GL.w, 1, y < 46 ? mix('#0a0e2c', '#272052', y / 46) : mix('#272052', '#6a3f6c', (y - 46) / 36));
    for (const s of stars) R(s.x, s.y, 1, 1, Math.sin(t * 1.3 + s.p) > -0.3 ? '#ffffff' : '#8c8fc0');
    ell(22, 15, 6, 6, '#f6eecb'); ell(25, 13, 5, 5, mix('#0a0e2c', '#272052', 0.3)); // месяц
    const px = (t * 5) % 260 - 40; // самолёт
    R(px, 9, 2, 1, '#dfe6ff'); if (Math.sin(t * 6) > 0) R(px - 1, 9, 1, 1, '#ff5050');
    for (const b of farTowers) { R(b.x, GL.h - b.h, b.w, b.h, '#252857'); for (const [wx, wy] of b.lit) R(b.x + wx, GL.h - b.h + wy, 1, 1, '#8f8dc8'); }
    for (const b of towers) {
      const top = GL.h - b.h;
      R(b.x, top, b.w, b.h, b.c); R(b.x, top, b.w, 1, '#2b3066'); R(b.x + b.w - 1, top, 1, b.h, '#0a0c24');
      if (b.mast) { R(b.x + (b.w >> 1), top - b.mast, 1, b.mast, '#2b3066'); if (Math.sin(t * 3 + b.x) > 0) R(b.x + (b.w >> 1), top - b.mast - 1, 1, 1, '#ff4b4b'); }
      for (const w of b.wins) if (w.blink < 0 || Math.sin(t * 0.5 + w.blink) > -0.2) R(b.x + w.x, top + w.y, 2, 2, w.c);
    }
    for (let y = 60; y < GL.h; y++) { g.fillStyle = `rgba(255,140,160,${((y - 60) / 22 * 0.22).toFixed(3)})`; g.fillRect(0, y, GL.w, 1); } // зарево улиц
  }

  function dayView(t) {
    g = dayCv.getContext('2d');
    for (let y = 0; y < GL.h; y++) R(0, y, GL.w, 1, mix('#58b3ee', '#c6ecfc', Math.min(1, y / 56)));
    ell(133, 12, 9, 9, '#d9f3ff'); ell(133, 12, 6, 6, '#fff7cf'); // солнце
    for (const [cx, cy, sp] of clouds) {
      const x = Math.round((cx + t * sp * 1.4) % 196) - 20;
      R(x, cy + 2, 16, 3, '#ffffff'); R(x + 3, cy, 8, 2, '#ffffff'); R(x + 10, cy + 1, 7, 2, '#ffffff'); R(x + 1, cy + 5, 13, 1, '#dbeffc');
    }
    for (let x = 0; x < GL.w; x++) { // дальний хребет со снегом
      const h = 24 + 23 * tri(x * 0.021 + 0.3) + 8 * tri(x * 0.06 + 0.7), next = 24 + 23 * tri((x + 1) * 0.021 + 0.3) + 8 * tri((x + 1) * 0.06 + 0.7), top = Math.round(60 - h);
      R(x, top, 1, 63 - top, next < h ? '#7f9acb' : '#93acd8');
      if (h > 36) R(x, top, 1, Math.min(8, Math.round((h - 36) * 0.7) + 1), next < h ? '#dfe9fb' : '#f6faff');
    }
    for (let x = 0; x < GL.w; x++) { // ближе — зелёно-синие склоны
      const h = 13 + 12 * tri(x * 0.033 + 0.8) + 5 * tri(x * 0.09), next = 13 + 12 * tri((x + 1) * 0.033 + 0.8) + 5 * tri((x + 1) * 0.09), top = Math.round(66 - h);
      R(x, top, 1, 68 - top, next < h ? '#4f8579' : '#5f9a8b');
    }
    R(0, 66, GL.w, 5, '#77cfe8'); R(0, 66, GL.w, 1, '#a9e6f5'); // озеро
    for (let i = 0; i < 9; i++) if (Math.sin(t * 2 + i * 1.9) > 0.2) R((i * 19 + 7) % GL.w, 67 + i % 3, 2, 1, '#eafcff');
    for (let x = 0; x < GL.w; x++) { // луг с ёлками
      const top = Math.round(76 - (8 + 6 * Math.sin(x * 0.05 + 1) + 3 * Math.sin(x * 0.13)));
      R(x, top, 1, GL.h - top, '#58a85b'); R(x, top, 1, 1, '#7cc573'); R(x, top + 7, 1, GL.h, '#479150');
      if (x % 7 === 3) { R(x, top - 5, 1, 2, '#2f7445'); R(x - 1, top - 3, 3, 3, '#2f7445'); }
      if (x % 11 === 5) R(x, top + 4, 1, 1, '#ffe27a');
    }
    for (let i = 0; i < 2; i++) { // птицы
      const x = Math.round((t * (7 + i * 3) + i * 80) % 190) - 15, y = 22 + i * 9 + Math.round(Math.sin(t + i) * 2), up = Math.sin(t * 7 + i) > 0 ? 0 : 1;
      R(x, y + up, 1, 1, '#2f3f5c'); R(x + 1, y + 1 - up, 1, 1, '#2f3f5c'); R(x + 2, y + up, 1, 1, '#2f3f5c');
    }
  }

  // ---------- комната ----------
  const WOOD = '#c99a63', WOOD_D = '#a97a49', WOOD_DD = '#7c5531', WOOD_L = '#d9b07a', CREAM = '#f5eee0';
  function shell() { // срез стен и перекрытий, задняя стена с проёмом окна
    R(0, -TOP, SW, SH, '#d9ccb4'); R(0, -TOP, SW, 1, '#bcae94'); R(0, 199, SW, 1, '#a39479');
    R(8, 8 - TOP, 432, 142 + TOP, '#eadfcb'); R(8, 8 - TOP, 432, 3, '#d6c9af'); R(8, 100, 432, 44, '#e6dac4'); R(8, 144, 432, 6, '#cbb894'); R(8, 144, 432, 1, '#d9c8a8');
    g.clearRect(GL.x, GL.y, GL.w, GL.h);
  }

  function windowFrame(k) {
    const F = '#f6f1e6', FS = '#d8cfbd';
    R(GL.x - 3, GL.y - 3, GL.w + 6, 3, F); R(GL.x - 3, GL.y + GL.h, GL.w + 6, 3, F); R(GL.x - 3, GL.y, 3, GL.h, F); R(GL.x + GL.w, GL.y, 3, GL.h, F);
    R(GL.x - 3, GL.y - 3, GL.w + 6, 1, FS); R(GL.x - 1, GL.y - 1, GL.w + 2, 1, FS);
    R(GL.x + 51, GL.y, 2, GL.h, F); R(GL.x + 103, GL.y, 2, GL.h, F);
    g.fillStyle = `rgba(255,255,255,${0.07 + 0.05 * k})`; // блики на стекле; днём средняя створка сдвинута — там стекла нет
    for (const [p, on] of [[6, 1], [58, 1 - k], [112, 1]]) for (let i = 0; i < 26 * on; i++) { g.fillRect(GL.x + p + i, GL.y + GL.h - 1 - i * 2, 2, 2); g.fillRect(GL.x + p + 9 + i, GL.y + GL.h - 1 - i * 2, 1, 2); }
    if (k > 0.5) { R(GL.x + 109, GL.y, 2, GL.h, F); R(GL.x + 105, GL.y, 51, 2, F); R(GL.x + 105, GL.y + GL.h - 2, 51, 2, F); R(GL.x + 111, GL.y + 38, 1, 8, '#b9b1a0'); } // сдвинутая створка
    R(GL.x - 7, GL.y + GL.h + 3, GL.w + 14, 3, '#efe8d8'); R(GL.x - 7, GL.y + GL.h + 6, GL.w + 14, 1, '#cdbfa6');
    R(158, 11, 192, 2, '#8a6a45'); R(156, 10, 3, 4, '#6f5234'); R(349, 10, 3, 4, '#6f5234'); // карниз
    for (let x = 336; x < 348; x++) R(x, 13, 1, 117 + (x % 3), x % 3 === 0 ? '#b7a482' : x % 3 === 1 ? '#cdbb9b' : '#d8c8a9'); // плотная штора собрана справа
    R(335, 80, 14, 2, '#a8946f');
    ell(180, 101, 3, 2, '#5f9a62'); R(178, 102, 5, 2, '#c98b62'); ell(190, 100, 2, 3, '#4f8a57'); R(188, 102, 5, 2, '#f1e9da'); // суккуленты на подоконнике
  }

  function sheer(x0, w, dir, t, wind, k) { // прозрачная занавеска: чем ниже, тем сильнее её уносит ветром
    const top = 13, len = Math.round(115 - wind * 7 * (0.5 + 0.5 * Math.sin(t * 1.1 + dir)));
    for (let i = 0; i < len; i++) {
      const f = i / len, sway = dir * (wind * f * f * (11 + 8 * Math.sin(t * 1.7 + f * 4 + dir)) + Math.sin(t * 0.8 + f * 3) * f * 1.5);
      const ws = Math.round(w + wind * f * 9 * (0.6 + 0.4 * Math.sin(t * 1.3 + f * 5))), xs = Math.round(x0 + sway - (dir < 0 ? ws - w : 0));
      g.fillStyle = `rgba(255,255,255,${0.32 + 0.3 * k})`; // ночью занавеска почти не видна
      g.fillRect(xs, top + i, ws, 1);
      g.fillStyle = 'rgba(190,200,225,.34)'; // складки
      for (let j = 2; j < ws; j += 5) g.fillRect(xs + j + Math.round(Math.sin(f * 6 + t * (0.7 + wind) + j) * 1.2), top + i, 2, 1);
      if (i === len - 1) { g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(xs, top + i, ws, 1); }
    }
  }

  function wallThings(t) {
    R(58, 34, 94, 64, '#dccba9'); R(58, 34, 94, 1, '#c4b08a'); R(58, 97, 94, 1, '#c4b08a'); R(58, 34, 1, 64, '#c4b08a'); R(151, 34, 1, 64, '#c4b08a'); // доска с фотографиями
    for (let y = 37; y < 97; y += 4) for (let x = 61; x < 151; x += 4) R(x, y, 1, 1, '#cdbb97');
    for (const p of photos) { R(p.x, p.y, p.w, p.h, '#fbf8f1'); R(p.x + 1, p.y + 1, p.w - 2, p.h - 4, p.a); R(p.x + 1, p.y + 1 + ((p.h - 4) >> 1), p.w - 2, (p.h - 4) - ((p.h - 4) >> 1), p.b); R(p.x + (p.w >> 1), p.y, 1, 1, p.pin); }
    R(56, 30, 98, 2, '#efe6cf'); // светодиодная лента (ночью светится)
    R(360, 66, 50, 2, WOOD_D); R(363, 68, 1, 3, WOOD_DD); R(406, 68, 1, 3, WOOD_DD); // полка над столом со штучками
    [[362, 5, '#f2a7b8'], [366, 8, '#f3e6c8'], [370, 6, '#9fd3a2'], [374, 9, '#b9a6e0'], [378, 4, '#e9c78c'], [398, 7, '#8ec9f0'], [402, 5, '#f0a66b']].forEach(([x, h, c]) => { R(x, 66 - h, 3, h, c); R(x + 1, 65 - h, 1, 1, '#fbf8f1'); });
    R(384, 58, 9, 8, '#c98b62'); ell(388, 54, 5, 4, '#5f9a62'); R(383, 56, 1, 7, '#4f8a57'); R(394, 57, 1, 9, '#4f8a57'); R(395, 62, 1, 6, '#5f9a62'); // цветок, плети свисают
    R(365, 36, 14, 16, '#8a6a45'); R(367, 38, 10, 12, '#f3e6c8'); R(369, 41, 6, 6, '#f2a7b8'); R(385, 40, 11, 11, '#f6f1e6'); R(387, 42, 7, 7, '#8ec9f0'); R(387, 46, 7, 3, '#5f9a62'); // картины
    for (let x = 172; x <= 328; x += 9) R(x, 20 + Math.round(2 * Math.sin((x - 172) / 156 * Math.PI * 3)), 2, 2, '#d9cfb8'); // гирлянда

    // полоса стены под потолком: флажки, кондиционер, висячие цветы, полка, часы
    for (let x = 150, i = 0; x <= 350; x++) {
      const y = -19 + Math.round(6 * Math.sin((x - 150) / 200 * Math.PI));
      R(x, y, 1, 1, '#8a6a45');
      if ((x - 150) % 13 === 6) { const c = PHOTO[i++ % 6]; R(x - 2, y + 1, 5, 2, c); R(x - 1, y + 3, 3, 2, c); R(x, y + 5, 1, 1, c); }
    }
    R(366, -17, 46, 13, '#f6f4ee'); R(366, -17, 46, 1, '#ffffff'); R(366, -6, 46, 2, '#d8d3c6'); R(370, -9, 38, 1, '#cfc9bb'); R(370, -12, 38, 1, '#e4dfd3'); R(406, -15, 2, 1, '#7fd68a'); // кондиционер
    for (const [x, len] of [[130, 30], [356, 34]]) {
      R(x, 8 - TOP, 1, 14, '#8a6a45'); R(x - 4, -8, 9, 6, '#c98b62'); R(x - 4, -8, 9, 1, '#dba279'); ell(x, -11, 7, 4, '#5f9a62'); ell(x - 2, -13, 3, 2, '#7cc573');
      for (const [dx, k2] of [[-5, 0.6], [-2, 1], [2, 0.75], [5, 0.9]]) for (let y = -4; y < -4 + len * k2; y += 3) R(x + dx + (y % 2 ? 1 : 0), y, 2, 2, (y + dx) % 4 ? '#5f9a62' : '#4f8a57');
    }
    R(60, 12, 90, 2, WOOD_D); R(64, 14, 1, 3, WOOD_DD); R(145, 14, 1, 3, WOOD_DD); // полка над доской
    [[64, 9, '#52628f'], [67, 11, '#d97b7b'], [70, 8, '#e9c78c'], [73, 10, '#9fd3a2'], [76, 9, '#f3e6c8'], [118, 10, '#b9a6e0'], [121, 8, '#f0a66b'], [124, 11, '#8ec9f0']].forEach(([x, h, c]) => R(x, 12 - h, 3, h, c));
    R(84, 4, 14, 8, '#d8bf8f'); R(84, 4, 14, 1, '#b8996a'); R(100, 6, 10, 6, '#f2a7b8'); R(132, 5, 7, 7, '#c98b62'); ell(135, 2, 4, 3, '#5f9a62'); R(142, 3, 6, 9, '#fbf8f1'); R(143, 4, 4, 5, '#8ec9f0');
    ell(427, 3, 7, 7, '#8a6a45'); ell(427, 3, 6, 6, '#fbf8f1'); R(427, -1, 1, 5, '#3a2420'); R(427, 3, 4, 1, '#3a2420'); R(427, 3, 1, 1, '#d9534f'); // часы
    R(20, -12, 22, 17, '#8a6a45'); R(22, -10, 18, 13, '#cfe8f7'); R(22, -3, 18, 6, '#9fd3a2'); ell(34, -6, 2, 2, '#fff1b0'); R(24, -4, 6, 2, '#7fb48a'); // картина над стеллажом
  }

  function floorAndRugs() {
    R(8, 150, 432, 40, '#b98755'); R(8, 150, 432, 1, '#9b6e40');
    for (const [i, y] of [157, 166, 177].entries()) { R(8, y, 432, 1, '#a17243'); for (const j of joints) if (j.row === i) R(j.x, y, 1, [9, 11, 13][i], '#a17243'); }
    for (const j of joints) if (j.row === 3) R(j.x, 151 + (j.x % 30), 14, 1, '#c79664');
    R(160, 142, 190, 14, '#d0a36e'); R(160, 142, 190, 1, '#e3bb88'); R(160, 149, 190, 1, '#c1935e'); R(160, 156, 190, 8, WOOD_D); R(160, 164, 190, 1, WOOD_DD); R(160, 156, 190, 1, '#b98755'); // подиум под кроватью
    ell(100, 164, 49, 9, '#f3ede0'); // пушистый ковёр
    for (const s of shag) R(Math.round(100 + Math.cos(s.a) * 49 * s.r), Math.round(164 + Math.sin(s.a) * 9 * s.r), 2, 1, s.r > 0.9 ? '#f3ede0' : '#e3d9c6');
    ell(262, 179, 27, 8, '#d9c7a2'); ell(262, 179, 25, 7, '#efe2c6'); // коврик со щенком в коробке
    R(254, 179, 17, 5, '#d8bf8f'); R(254, 179, 17, 1, '#b8996a'); ell(262, 176, 5, 3, '#fbf3e2'); R(257, 174, 2, 3, '#e6d3b0'); R(266, 174, 2, 3, '#e6d3b0'); R(260, 176, 1, 1, '#3a2420'); R(264, 176, 1, 1, '#3a2420'); R(262, 177, 1, 1, '#b5564f'); R(275, 174, 2, 1, '#e86a7a'); R(275, 175, 1, 1, '#e86a7a');
  }

  function leftCorner(t) {
    R(14, 44, 2, 106, WOOD_D); R(48, 44, 2, 106, WOOD_D); // стеллаж
    for (const y of [44, 66, 88, 110, 132]) { R(14, y, 36, 2, WOOD); R(16, y + 2, 32, 1, '#d2c3a6'); }
    R(21, 37, 9, 7, '#c98b62'); ell(25, 33, 6, 4, '#5f9a62'); for (let i = 0; i < 9; i++) R(16 + (i % 2), 46 + i * 3, 2, 2, i % 3 ? '#5f9a62' : '#4f8a57'); R(36, 35, 8, 9, '#8a6a45'); R(38, 37, 4, 5, '#f2a7b8');
    [[18, 14, '#d97b7b'], [21, 12, '#52628f'], [24, 15, '#e9c78c'], [27, 13, '#9fd3a2'], [30, 14, '#b9a6e0'], [33, 11, '#f0a66b']].forEach(([x, h, c]) => R(x, 66 - h, 3, h, c));
    ell(42, 61, 4, 4, '#8ec9f0'); R(41, 64, 3, 2, '#8a6a45');
    ell(24, 82, 4, 4, '#b98755'); ell(24, 76, 3, 3, '#b98755'); R(21, 73, 2, 2, '#b98755'); R(26, 73, 2, 2, '#b98755'); R(23, 76, 1, 1, '#3a2420'); R(25, 76, 1, 1, '#3a2420'); // мишка
    R(34, 79, 5, 9, '#fbf8f1'); R(36, 77, 1, 2, '#ffb74a'); R(42, 80, 5, 8, '#8a6a45'); R(43, 81, 3, 6, '#f3e6c8');
    R(18, 103, 13, 7, '#e9c78c'); R(19, 98, 11, 5, '#f2a7b8'); R(35, 101, 10, 9, '#4a4640'); ell(40, 105, 2, 2, '#9aa7c7');
    R(18, 127, 16, 2, '#52628f'); R(19, 124, 14, 3, '#d97b7b'); R(20, 121, 12, 3, '#f3e6c8'); R(38, 124, 7, 8, '#c98b62'); ell(41, 121, 4, 3, '#5f9a62');
    R(17, 138, 14, 12, '#d8bf8f'); R(17, 138, 14, 1, '#b8996a'); R(33, 138, 14, 12, '#d8bf8f'); R(33, 138, 14, 1, '#b8996a'); for (let x = 18; x < 47; x += 3) R(x, 142, 1, 6, '#c4a877');
    ell(71, 126, 11, 14, '#efe3cd'); ell(84, 138, 23, 12, '#efe3cd'); ell(86, 143, 21, 7, '#dccdb1'); ell(72, 122, 7, 8, '#f8f0df'); ell(88, 133, 12, 4, '#f8f0df'); // кресло-мешок
    R(80, 126, 12, 8, '#dbaab3'); R(80, 126, 12, 1, '#f1c9cf'); // подушка на нём
    line(116, 134, 114, 150, 1, WOOD_DD); line(134, 134, 136, 150, 1, WOOD_DD); R(125, 134, 1, 16, WOOD_DD); ell(125, 132, 14, 3, WOOD_D); ell(125, 131, 14, 3, WOOD); // круглый столик
    R(121, 124, 4, 7, '#fbf8f1'); R(128, 127, 7, 2, '#e9c78c'); R(129, 124, 4, 3, '#fbf8f1'); R(130, 123, 2, 1, '#c98b62');
    R(150, 148, 9, 2, '#8a6a45'); R(154, 84, 1, 64, '#8a6a45'); ell(154, 78, 5, 5, '#e9e2d0'); // торшер-шар
  }

  function rightCorner(t) {
    R(414, 30, 26, 120, '#f1e9da'); R(414, 30, 26, 1, '#d6c9af'); R(416, 33, 22, 113, '#5c4d3f'); R(416, 39, 22, 1, '#cfc9bd'); // открытый шкаф
    ['#efe6d2', '#c9c2b6', '#8a7b6a', '#d8cbb5', '#4a4640', '#b08b62'].forEach((c, i) => { const x = 417 + Math.round(i * 3.5), len = 40 + (i * 13) % 22; R(x + 1, 39, 1, 2, '#cfc9bd'); R(x, 41, 3, len, c); R(x + 2, 42, 1, len - 2, mix(c, '#000000', 0.18)); });
    R(416, 118, 22, 1, '#cfc9bd'); R(418, 124, 18, 22, '#8a6f55'); R(418, 124, 18, 1, '#a58a6e'); R(422, 124, 1, 22, '#5f4a38'); R(431, 124, 1, 22, '#5f4a38'); R(425, 121, 4, 3, '#5f4a38');
    R(418, 21, 11, 9, '#d8bf8f'); R(418, 21, 11, 1, '#b8996a'); R(430, 24, 8, 6, '#f2a7b8');
    R(339, 130, 12, 20, WOOD); R(339, 130, 12, 1, WOOD_L); R(340, 139, 10, 1, WOOD_D); R(344, 134, 2, 1, WOOD_DD); R(344, 143, 2, 1, WOOD_DD); // тумбочка с лампой
    R(344, 125, 3, 5, '#b8996a'); R(341, 117, 9, 8, '#ead9b4'); R(342, 116, 7, 1, '#ead9b4');
    R(356, 117, 56, 3, WOOD); R(356, 117, 56, 1, WOOD_L); R(358, 120, 34, 3, WOOD_D); R(358, 120, 3, 30, WOOD_D); R(361, 123, 31, 27, '#d7c8ac'); // стол
    R(392, 120, 18, 30, '#efe6d6'); for (const y of [129, 139]) R(392, y, 18, 1, '#cdbfa6'); for (const y of [124, 134, 144]) R(399, y, 4, 1, '#a8946f');
    R(381, 111, 4, 6, '#cfcfd6'); R(377, 116, 12, 1, '#b9b9c2'); R(365, 88, 36, 24, '#e9e9ee'); R(365, 111, 36, 1, '#b9b9c2'); // монитор-телевизор
    R(368, 114, 17, 2, '#3a3a44'); R(388, 115, 3, 1, '#f4f4f4'); R(403, 112, 4, 5, '#fbf8f1'); R(407, 113, 1, 2, '#fbf8f1');
    for (let i = 0; i < 3; i++) R(404 + Math.round(Math.sin(t * 2 + i * 2)), 110 - i * 2 - Math.floor(t * 3 + i) % 2, 1, 1, 'rgba(255,255,255,.55)'); // пар над кружкой
    R(406, 114, 5, 3, '#b8996a'); line(408, 114, 409, 104, 1, '#b8996a'); R(403, 101, 8, 3, '#ead9b4'); R(404, 104, 6, 1, '#d6c39c'); // настольная лампа
  }

  function screen(t) { // на экране маленький пейзаж с плывущим облаком
    R(367, 90, 32, 19, '#7fc1ee'); R(367, 101, 32, 8, '#3f6a5a');
    for (let x = 0; x < 32; x++) { const h = Math.round(3 + 7 * tri(x * 0.07 + 0.2)); R(367 + x, 103 - h, 1, h, '#55789f'); if (h > 7) R(367 + x, 103 - h, 1, 2, '#f1f6ff'); }
    const cx = 361 + Math.round((t * 2) % 40), x0 = Math.max(367, cx), x1 = Math.min(399, cx + 6);
    if (x1 > x0) R(x0, 92, x1 - x0, 2, '#ffffff');
  }

  function chair() {
    R(364, 112, 16, 22, '#c9ccd3'); R(365, 111, 14, 1, '#c9ccd3'); for (let y = 114; y < 132; y += 2) for (let x = 366 + (y % 4 ? 1 : 0); x < 379; x += 2) R(x, y, 1, 1, '#aeb2bc');
    R(361, 127, 3, 9, '#eef0f4'); R(380, 127, 3, 9, '#eef0f4'); R(362, 135, 20, 6, '#b9bcc5'); R(362, 135, 20, 1, '#d5d8df');
    R(371, 141, 2, 10, '#9a9aa2'); R(362, 151, 20, 2, '#e3e5ea'); for (const x of [361, 371, 380]) R(x, 153, 3, 3, '#4a4a55');
  }

  function bed(t) {
    const HER = PIXEL.her.palette, HIM = PIXEL.him.palette; // модельки — в pixel/people.js
    const breathe = Math.sin(t * 1.5) > 0.2 ? -1 : 0; // вдох — грудь чуть выше
    R(330, 94, 6, 56, '#b98a57'); R(330, 94, 6, 2, WOOD_L); R(335, 96, 1, 54, WOOD_D); // изголовье
    R(184, 131, 4, 19, '#b98a57'); R(184, 131, 4, 1, WOOD_L);
    R(190, 146, 138, 4, '#8f6a43'); R(186, 140, 146, 6, '#c49660'); R(186, 140, 146, 1, WOOD_L); R(188, 146, 3, 4, WOOD_D); R(326, 146, 3, 4, WOOD_D);
    R(187, 127, 144, 13, '#f7f3ea'); R(187, 138, 144, 2, '#e2dccd');
    R(316, 103, 14, 25, '#fbf7ee'); R(317, 102, 12, 1, '#fbf7ee'); R(328, 104, 2, 24, '#e6dfd0'); R(300, 121, 19, 7, '#fbf7ee'); R(300, 126, 19, 2, '#e6dfd0'); // подушки

    // он: полулежит, откинувшись на подушки; ноги вытянуты позади неё, поэтому видны полоской над ней
    R(238, 109, 28, 7, HIM.s); R(238, 109, 28, 1, HIM.S); // голень
    R(264, 108, 34, 8, HIM.k); R(264, 108, 34, 1, HIM.K); R(264, 109, 1, 7, HIM.K); // шорты
    for (let y = 106; y < 127; y++) { const left = Math.round(301 - (y - 106) * 0.95); R(left, y + (y < 116 ? breathe : 0), 17, 1, y > 119 ? HIM.T : HIM.t); }
    R(309, 103 + breathe, 5, 4, HIM.S);
    PIXEL.draw(g, PIXEL.him.head, HIM, 305, 89 + breathe, -0.13); // в очках, смотрит на неё

    // она: лежит на боку, прижавшись к нему, голова у него на груди; мятная маечка и чёрные шортики
    [115, 114, 113, 113, 113, 113, 114, 114, 114, 115, 115, 115, 116, 116, 116].forEach((y, i) => { R(236 + i, y, 1, 127 - y, HER.s); R(236 + i, y, 1, 1, HER.S); }); // ноги: дальше они под одеялом
    R(236, 120, 15, 1, HER.S); R(236, 126, 15, 1, HER.S);
    [117, 116, 115, 113, 112, 112, 112, 112, 112, 113, 113, 114, 114, 115, 115, 115].forEach((y, i) => { R(251 + i, y, 1, 127 - y, HER.k); R(251 + i, y, 1, 1, HER.K); }); // шортики: бедро — самая высокая точка
    R(267, 115, 5, 12, HER.s); R(267, 125, 5, 2, HER.S); // полоска живота
    [114, 114, 113, 113, 113, 112, 112, 112, 112, 112, 112, 112, 112, 112].forEach((y, i) => R(272 + i, y, 1, 127 - y, HER.t)); R(272, 123, 14, 4, HER.T); // маечка
    for (let y = 107; y < 124; y++) R(Math.round(281 - (y - 107) * 0.3), y, Math.max(2, 6 - ((y - 107) >> 2)), 1, HER.h); // волосы стекают на плечо
    R(282, 110, 1, 7, HER.H); R(297, 108 + breathe, 4, 8, HER.h);
    PIXEL.draw(g, PIXEL.her.headAsleep, HER, 285, 100 + breathe, 0.1);
    R(286, 116, 14, 3, HER.s); R(286, 118, 14, 1, HER.S); R(300, 115, 3, 4, HER.s); // её рука у него на груди

    // его рука гладит её по волосам: ведёт от макушки вниз, приподнимает и возвращает
    const c = (t % 3.4) / 3.4, u = c < 0.4 ? c / 0.4 : c < 0.5 ? 1 : c < 0.8 ? 1 - (c - 0.5) / 0.3 : 0, lift = c >= 0.5 && c < 0.8 ? -2 : 0;
    const e = u * u * (3 - 2 * u), hx = Math.round(295 - 8 * e), hy = Math.round(99 + 4 * e) + lift + breathe;
    line(304, 107 + breathe, hx + 3, hy + 1, 3, HIM.s); line(304, 110 + breathe, hx + 4, hy + 3, 1, HIM.S);
    R(301, 105 + breathe, 7, 6, HIM.t); R(301, 110 + breathe, 7, 1, HIM.T); // короткий рукав
    R(hx, hy, 5, 3, HIM.s); R(hx + 1, hy + 3, 3, 1, HIM.s); R(hx, hy + 2, 5, 1, HIM.S);

    const blanketTop = x => Math.min(127, Math.round(118 - 6 * Math.exp(-(((x - 231) / 7) ** 2)) - 4 * Math.exp(-(((x - 204) / 5) ** 2)) + (x > 236 ? (x - 236) * 1.6 : 0) + (x < 194 ? (194 - x) * 1.6 : 0))); // бугорки — колени и ступни
    const hem = x => 137 + Math.round(1.5 * Math.sin(x * 0.33));
    for (let x = 189; x <= 240; x++) { // одеяло укрывает ноги, спереди свисает волной
      const top = blanketTop(x);
      R(x, top, 1, hem(x) - top, '#f4f1ea'); R(x, top, 1, 1, '#ffffff'); R(x, hem(x) - 1, 1, 1, '#d5cdbd');
      if (x % 9 === 4) R(x, top + 4, 1, hem(x) - top - 6, '#e6e0d2');
    }
    for (const s of speckle) if (s.y > blanketTop(s.x) + 1 && s.y < hem(s.x) - 2) R(s.x, s.y, 1, 1, '#c9c2b4'); // крапинки, как на одеяле с фото
    R(300, 159, 5, 2, '#f2b8c6'); R(307, 159, 5, 2, '#f2b8c6'); R(316, 160, 5, 2, '#9aa7c7'); R(323, 160, 5, 2, '#9aa7c7'); // тапочки
  }

  // ---------- свет: карта освещения умножается на комнату; ночью светят лампы, днём — солнце из окна ----------
  const LAMPS = [ // x, y, радиус, цвет, сила
    [70, 36, 36, [255, 214, 150], 0.5], [105, 36, 36, [255, 214, 150], 0.5], [140, 36, 36, [255, 214, 150], 0.5],
    [154, 78, 72, [255, 200, 130], 0.8], [123, 122, 48, [255, 170, 90], 0.7], [345, 120, 66, [255, 196, 128], 0.95],
    [406, 106, 42, [255, 206, 140], 0.75], [250, 30, 46, [255, 200, 130], 0.3], [200, 30, 40, [255, 200, 130], 0.3], [300, 30, 40, [255, 200, 130], 0.3],
    [250, 104, 74, [120, 130, 230], 0.28],
  ];
  function glow(x, y, r, c, power) {
    const grad = light.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgb(${c.map(v => Math.round(v * power)).join(',')})`);
    grad.addColorStop(1, 'rgb(0,0,0)');
    light.fillStyle = grad;
    light.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function lighting(t, k) {
    light.setTransform(1, 0, 0, 1, 0, 0);
    light.globalCompositeOperation = 'source-over';
    light.fillStyle = mix('#423e70', '#ece5d9', k);
    light.fillRect(0, 0, SW, SH);
    light.globalCompositeOperation = 'lighter';
    light.translate(0, TOP);
    const n = 1 - k, flick = 0.85 + 0.15 * Math.sin(t * 11) * Math.sin(t * 4.3);
    LAMPS.forEach(([x, y, r, c, p], i) => glow(x, y, r, c, p * n * (i === 4 ? flick : 1)));
    glow(383, 100, 44, [150, 190, 255], 0.5 * (1 - 0.75 * k)); // экран
    if (k > 0.01) { // сноп солнечного света из окна
      light.fillStyle = `rgb(${[58, 50, 28].map(v => Math.round(v * k)).join(',')})`;
      light.beginPath(); light.moveTo(GL.x + 6, GL.y); light.lineTo(GL.x + GL.w, GL.y); light.lineTo(GL.x + GL.w - 44, 190); light.lineTo(GL.x - 96, 190); light.fill();
    }
    fg.setTransform(1, 0, 0, 1, 0, 0);
    fg.globalCompositeOperation = 'multiply';
    fg.drawImage(lightCv, 0, 0);
    fg.globalCompositeOperation = 'destination-in'; // вернуть прозрачность: проём окна и занавески
    fg.drawImage(maskCv, 0, 0);
    fg.globalCompositeOperation = 'source-over';
    fg.translate(0, TOP);
  }
  function emissive(t, k) { // то, что само светится: поверх темноты
    const n = 1 - k;
    if (n > 0.02) {
      g.globalAlpha = n;
      R(56, 30, 98, 2, '#fff3c4'); R(406, -15, 2, 1, '#9bffa8'); ell(154, 78, 5, 5, '#fff1cf'); R(341, 117, 9, 8, '#ffe9b8'); R(342, 116, 7, 1, '#ffe9b8'); R(404, 104, 6, 1, '#fff1cf');
      for (let x = 172, i = 0; x <= 328; x += 9, i++) R(x, 20 + Math.round(2 * Math.sin((x - 172) / 156 * Math.PI * 3)), 2, 2, Math.sin(t * 1.5 + i * 1.3) > -0.6 ? '#ffe2a0' : '#d9a85e');
      g.globalAlpha = 1;
    }
    const fl = Math.sin(t * 9) > 0 ? 0 : 1; // огонёк свечи горит всегда
    R(122, 121 - fl, 2, 3 + fl, '#ffb74a'); R(122, 122, 1, 1, '#fff1b0'); R(36, 76 - fl, 1, 2 + fl, '#ffb74a');
    screen(t);
  }

  // ---------- кадр ----------
  let vw = SW, vh = SH, scale = 1, camX = 0, k = 0, target = 0, clock = 0, hearts = [], nextHeart = 3;
  try { if (localStorage.getItem('room-mode') === 'day') k = target = 1; } catch {}

  function frame(dt) {
    clock += dt;
    k += Math.sign(target - k) * Math.min(Math.abs(target - k), dt / 2.2); // плавная смена дня и ночи
    const t = clock, wind = 0.12 + 0.88 * k;
    if (k < 1) nightView(t);
    if (k > 0) dayView(t);

    g = fg;
    fg.setTransform(1, 0, 0, 1, 0, 0);
    fg.clearRect(0, 0, SW, SH);
    fg.translate(0, TOP);
    shell(); windowFrame(k); wallThings(t);
    sheer(167, 31, 1, t, wind, k); sheer(303, 31, -1, t + 2, wind * 0.8, k);
    floorAndRugs(); leftCorner(t); rightCorner(t); bed(t); chair();
    mask.clearRect(0, 0, SW, SH); mask.drawImage(fgCv, 0, 0);
    lighting(t, k);
    g = fg; emissive(t, k);

    const ox = vw > SW ? Math.floor((vw - SW) / 2) : -Math.round(camX), oy = Math.floor((vh - SH) / 2), ry = oy + TOP; // ry — где на экране y=0 комнаты
    m.fillStyle = mix('#0b0f1c', '#1b2440', k); // тёмный фон вокруг, как у макета комнаты
    m.fillRect(0, 0, vw, vh);
    m.fillStyle = 'rgba(0,0,0,.35)'; m.fillRect(ox + 3, oy + SH, SW, 3);
    m.drawImage(nightCv, ox + GL.x, ry + GL.y);
    if (k > 0) { m.globalAlpha = k; m.drawImage(dayCv, ox + GL.x, ry + GL.y); m.globalAlpha = 1; }
    m.drawImage(fgCv, ox, oy);

    g = m;
    if (k > 0.05) for (const p of motes) { // пылинки в солнечном луче
      g.fillStyle = `rgba(255,247,216,${(0.55 * k * (0.5 + 0.5 * Math.sin(t * 0.9 + p.p))).toFixed(2)})`;
      g.fillRect(ox + Math.round(p.x + Math.sin(t * 0.3 + p.p) * 6), ry + Math.round(p.y + Math.cos(t * 0.23 + p.p) * 5), 1, 1);
    }
    if (clock > nextHeart) { hearts.push({ x: 296 + Math.random() * 8, y: 92, age: 0 }); nextHeart = clock + 4 + Math.random() * 3; } // иногда над нами всплывает сердечко
    hearts = hearts.filter(h => (h.age += dt) < 3);
    for (const h of hearts) {
      const x = ox + Math.round(h.x + Math.sin(h.age * 2.2) * 2), y = ry + Math.round(h.y - h.age * 7);
      g.globalAlpha = Math.min(1, (3 - h.age) * 1.2);
      R(x, y, 2, 2, '#ff7a9a'); R(x + 3, y, 2, 2, '#ff7a9a'); R(x, y + 1, 5, 2, '#ff7a9a'); R(x + 1, y + 3, 3, 1, '#ff7a9a'); R(x + 2, y + 4, 1, 1, '#ff7a9a'); R(x + 1, y + 1, 1, 1, '#ffc2d0');
      g.globalAlpha = 1;
    }
  }

  // ---------- размер: пиксель картинки — целое число пикселей экрана; если комната шире экрана, её можно двигать ----------
  const hint = document.getElementById('roomHint');
  function fit() {
    const W = main.clientWidth, H = main.clientHeight, dpr = devicePixelRatio || 1;
    if (!W || !H) return;
    const snap = v => Math.max(1, Math.floor(v * dpr)) / dpr;
    scale = W > H * 1.15 ? snap(Math.min(H / SH, W / SW)) // широкий экран: комната целиком
      : Math.min(snap(H / SH), snap(W / 170)); // узкий: видно кровать целиком, остальное можно двигать
    vw = Math.ceil(W / scale); vh = Math.ceil(H / scale);
    cv.width = vw; cv.height = vh;
    cv.style.width = vw * scale + 'px'; cv.style.height = vh * scale + 'px';
    camX = Math.min(Math.max(0, SW - vw), Math.max(0, 262 - vw / 2)); // по умолчанию в кадре кровать
    hint.hidden = vw >= SW;
    cv.style.cursor = vw >= SW ? '' : 'grab';
  }

  let raf = 0, last = 0, acc = 0;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    acc += Math.min(0.1, (now - last) / 1000); last = now;
    if (acc < 1 / 24) return; // 24 кадра в секунду — как в мультфильме
    frame(acc); acc = 0;
  }
  function play() {
    cancelAnimationFrame(raf);
    if (document.hidden) return;
    fit(); frame(0);
    if (reduce.matches) return;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }

  let dragX = null;
  cv.addEventListener('pointerdown', e => { if (vw < SW) { dragX = e.clientX; try { cv.setPointerCapture(e.pointerId); } catch {} } });
  cv.addEventListener('pointermove', e => {
    if (dragX === null) return;
    camX = Math.min(SW - vw, Math.max(0, camX - (e.clientX - dragX) / scale));
    dragX = e.clientX;
    hint.hidden = true;
    if (reduce.matches) frame(0);
  });
  for (const type of ['pointerup', 'pointercancel']) cv.addEventListener(type, () => { dragX = null; });

  const modeBtn = document.getElementById('roomMode');
  const label = () => { modeBtn.textContent = App.t(target ? 'toNight' : 'toDay'); document.body.classList.toggle('room-day', !!target); };
  modeBtn.onclick = () => {
    target = target ? 0 : 1;
    try { localStorage.setItem('room-mode', target ? 'day' : 'night'); } catch {}
    label();
    if (reduce.matches) { k = target; frame(0); }
  };
  label();

  const nav = document.querySelector('.topnav');
  const setNav = () => { document.body.style.setProperty('--nav-h', nav.offsetHeight + 'px'); };
  setNav();
  new ResizeObserver(() => { setNav(); play(); }).observe(main);
  document.addEventListener('visibilitychange', play);
  reduce.addEventListener('change', play);
  play();
})();
