// Ёлка из букв: облако точек в 3D вращается и раскладывается по сетке символов.
// Точки прилетают искрами по спирали и садятся на своё место — так дерево «вырастает».
const Tree = (() => {
  const $ = id => document.getElementById(id);
  const scene = $('asciiScene'), cv = $('asciiTree'), glowCv = $('asciiGlow');
  const stage = scene.parentElement, head = document.querySelector('.tree-head'), switchEl = document.querySelector('.era-switch');
  const g = cv.getContext('2d'), gg = glowCv.getContext('2d');
  const hud = { t: $('hudT'), rot: $('hudRot'), lights: $('hudLights'), letters: $('hudLetters') };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = Math.PI * 2;
  const FONT = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, "DejaVu Sans Mono", monospace';

  // случайность с зерном: дерево каждый раз одно и то же
  let seed = 20261225;
  const rnd = () => {
    seed = seed + 0x6D2B79F5 | 0;
    let x = Math.imul(seed ^ seed >>> 15, 1 | seed);
    x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x;
    return ((x ^ x >>> 14) >>> 0) / 4294967296;
  };
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;

  // ---------- цвета: у каждого материала 8 ступеней яркости ----------
  const FOL = 0, TRUNK = 1, GOLD = 2, RED = 3, WHITE = 4, PINK = 5, GROUND = 6, SKY = 7, SPARK = 8;
  const TONES = [ // тёмный, обычный, самый яркий
    ['#0d4124', '#2dc05c', '#dcffe4'],
    ['#3a2414', '#93613a', '#e2bf98'],
    ['#6a4708', '#f6b92c', '#fff7d6'],
    ['#5e0f15', '#f03c3c', '#ffdcd2'],
    ['#465066', '#d3dbec', '#ffffff'],
    ['#5e1c3c', '#ff7fb7', '#ffe6f1'],
    ['#1d2539', '#6d7996', '#bcc6da'],
    ['#252e49', '#9ba8c8', '#ffffff'],
    ['#3f6f55', '#c4f7d3', '#ffffff'],
  ];
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const COLORS = TONES.flatMap(tone => {
    const [d, m, h] = tone.map(rgb);
    return Array.from({ length: 8 }, (_, l) => {
      const [a, b, k] = l <= 5 ? [d, m, l / 5] : [m, h, (l - 5) / 2];
      return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`;
    });
  });

  // символы от «тёмных» к «светлым»
  const codes = s => Array.from(s, ch => ch.charCodeAt(0));
  const RAMP = codes('.~^*+=vxoVX%&0W#@'); // хвоя
  const SOLID = codes('.:;+=xX%&#@'); // коробки подарков
  const GARL = codes('~=+*#@@'); // гирлянда
  const SPARKS = codes('.*+\'');
  const RAYS = codes('-/|\\');
  const [AT, BIG_O, SMALL_O, HASH, STAR_CH, DASH, DOT, PLUS] = codes('@Oo#*-.+');
  const GL = [];
  const glyph = c => GL[c] || (GL[c] = String.fromCharCode(c));

  // ---------- расписание (секунды) ----------
  const FLY = 1.3; // сколько летит одна искра
  const T_GARLAND = 7, GARLAND_LEN = 2.6, T_STAR = 9.7, T_LIGHTS = 9.9, T_SNOW = 10.6, T_LOVE = 12.8, T_DONE = 14;
  const SPIN = 0.3; // рад/с

  // ---------- форма ёлки ----------
  const Y0 = 0.13, Y1 = 1, TIERS = 6;
  const cone = u => 0.42 * Math.pow(1 - u, 0.9) + 0.03;
  const radius = u => { // u: 0 — низ кроны, 1 — макушка; ярусы расширяются книзу
    const skirt = u < 0.05 ? 0.55 + 0.45 * Math.sqrt(u / 0.05) : 1;
    return cone(u) * (1 + 0.13 * (0.5 - (u * TIERS) % 1)) * skirt;
  };
  const byArea = () => { let u; do { u = rnd(); } while (rnd() > radius(u) / 0.5); return u; };

  // хвоя и ствол
  const NF = 9500, NP = NF + 500;
  const f32 = n => new Float32Array(n);
  const pX = f32(NP), pY = f32(NP), pZ = f32(NP), pR = f32(NP), pA = f32(NP);
  const pNx = f32(NP), pNy = f32(NP), pNz = f32(NP), pB = f32(NP), pT = f32(NP), pM = new Uint8Array(NP);
  for (let i = 0; i < NP; i++) {
    const a = rnd() * TAU;
    let r, y, ny = 0.45;
    if (i < NF) {
      const u = byArea(), deep = rnd(), tier = (u * TIERS) % 1;
      r = radius(u) * (1 - 0.3 * deep * deep);
      y = Y0 + u * (Y1 - Y0) + (rnd() - 0.5) * 0.012;
      pB[i] = (rnd() - 0.5) * 0.34 - 0.2 * tier - 0.25 * deep * deep; // под ярусом и в глубине темнее
      pT[i] = 1.6 + u * 5 + ((a / TAU + u * 2.5) % 1) * 0.7 + rnd() * 0.35; // растёт снизу вверх по спирали
    } else {
      r = 0.045;
      y = rnd() * (Y0 + 0.06);
      ny = 0;
      pB[i] = (rnd() - 0.5) * 0.3;
      pT[i] = 1 + y * 5 + rnd() * 0.3;
      pM[i] = TRUNK;
    }
    pR[i] = r; pA[i] = a; pY[i] = y;
    pX[i] = r * Math.cos(a); pZ[i] = r * Math.sin(a);
    const n = Math.hypot(1, ny);
    pNx[i] = Math.cos(a) / n; pNy[i] = ny / n; pNz[i] = Math.sin(a) / n;
  }

  // гирлянда: золотая спираль, провисает между точками подвеса
  const NG = 1500;
  const gX = f32(NG), gY = f32(NG), gZ = f32(NG), gS = f32(NG), gB = f32(NG);
  for (let i = 0; i < NG; i++) {
    const s = i / NG, u = 0.05 + 0.88 * s, ag = s * 4.5 * TAU + 0.6;
    const r = cone(u) * 1.07 + 0.012 + (rnd() - 0.5) * 0.012;
    gS[i] = s;
    gX[i] = r * Math.cos(ag); gZ[i] = r * Math.sin(ag);
    gY[i] = Y0 + u * (Y1 - Y0) - 0.032 * Math.abs(Math.sin(ag * 2.5)) + (rnd() - 0.5) * 0.012;
    gB[i] = (rnd() - 0.5) * 0.3;
  }

  // лампочки: каждая — лучшая из нескольких случайных точек, чтобы не слипались
  const NL = 130;
  const lX = f32(NL), lY = f32(NL), lZ = f32(NL), lP = f32(NL), lS = f32(NL), lT = f32(NL), lC = new Uint8Array(NL);
  const LIGHT_COLORS = [RED, RED, GOLD, GOLD, GOLD, WHITE, PINK, PINK, RED, GOLD];
  for (let i = 0; i < NL; i++) {
    let best = -1, bx = 0, by = 0, bz = 0, bu = 0;
    for (let k = 0; k < 6; k++) {
      const u = 0.03 + 0.94 * byArea(), a = rnd() * TAU, r = radius(u) * 1.04;
      const x = r * Math.cos(a), y = Y0 + u * (Y1 - Y0), z = r * Math.sin(a);
      let near = 9;
      for (let j = 0; j < i; j++) near = Math.min(near, (x - lX[j]) ** 2 + (y - lY[j]) ** 2 + (z - lZ[j]) ** 2);
      if (near > best) { best = near; bx = x; by = y; bz = z; bu = u; }
    }
    lX[i] = bx; lY[i] = by; lZ[i] = bz;
    lC[i] = LIGHT_COLORS[i % LIGHT_COLORS.length];
    lP[i] = rnd() * TAU; lS[i] = 1.2 + rnd() * 2.6;
    lT[i] = T_LIGHTS + (1 - bu) * 2.1 + rnd() * 0.5; // зажигаются волной от макушки вниз
  }

  // подарки: коробки с лентой и бантом, падают под ёлку по очереди
  const GIFTS = [
    { a: 2.45, d: 0.56, w: 0.19, h: 0.14, yaw: 0.3, box: RED, bow: WHITE, at: 10.5 },
    { a: 0.25, d: 0.53, w: 0.14, h: 0.2, yaw: -0.4, box: RED, bow: GOLD, at: 11 },
    { a: 4.3, d: 0.57, w: 0.16, h: 0.12, yaw: 0.8, box: PINK, bow: WHITE, at: 11.5 },
    { a: 1.3, d: 0.62, w: 0.11, h: 0.1, yaw: 0.1, box: WHITE, bow: RED, at: 11.9 },
    { a: 5.45, d: 0.62, w: 0.12, h: 0.13, yaw: -0.2, box: GOLD, bow: RED, at: 12.3 },
  ];
  const giftPts = [];
  GIFTS.forEach((G, gi) => {
    const hw = G.w / 2, band = G.w * 0.12, step = 0.009;
    const rot = G.a + G.yaw, c = Math.cos(rot), s = Math.sin(rot);
    const ox = G.ox = G.d * Math.cos(G.a), oz = G.oz = G.d * Math.sin(G.a);
    const add = (x, y, z, nx, ny, nz, m, glowing) => giftPts.push(
      ox + x * c - z * s, y, oz + x * s + z * c, nx * c - nz * s, ny, nx * s + nz * c,
      m, (rnd() - 0.5) * 0.24 + (glowing ? 0.25 : 0), gi);
    for (let p = -hw; p <= hw; p += step) {
      const ribbon = Math.abs(p) < band;
      for (let y = 0; y <= G.h; y += step) { // четыре стенки
        const m = ribbon ? G.bow : G.box;
        add(p, y, hw, 0, 0, 1, m); add(p, y, -hw, 0, 0, -1, m);
        add(hw, y, p, 1, 0, 0, m); add(-hw, y, p, -1, 0, 0, m);
      }
      for (let q = -hw; q <= hw; q += step) add(p, G.h, q, 0, 1, 0, ribbon || Math.abs(q) < band ? G.bow : G.box); // крышка
    }
    for (let k = 0; k < 90; k++) { // бант: две петли
      const side = k % 2 ? 1 : -1, t = rnd() * TAU, rr = 0.03 * Math.sqrt(rnd());
      add(side * (0.032 + rr * Math.cos(t)), G.h + 0.012 + Math.abs(rr * Math.sin(t)) * 1.3, (rnd() - 0.5) * 0.02, 0, 1, 0.3, G.bow, true);
    }
  });
  const GP = 9, NGP = giftPts.length / GP, hop = GIFTS.map(() => -9); // когда подарок последний раз подпрыгнул

  // земля: россыпь чёрточек на круге, расходится волной от ствола
  const NGR = 5200;
  const eX = f32(NGR), eZ = f32(NGR), eR = f32(NGR), eN = f32(NGR);
  for (let i = 0; i < NGR; i++) {
    const r = 0.12 + 2.5 * Math.pow(rnd(), 0.8), a = rnd() * TAU; // хватает и на очень широкий экран
    eX[i] = r * Math.cos(a); eZ[i] = r * Math.sin(a); eR[i] = r; eN[i] = rnd();
  }

  // ---------- сетка символов ----------
  let W = 0, H = 0, cols = 0, rows = 0, cw = 6, chh = 8, U = 400, c0 = 0, r0 = 0;
  let zb = f32(0), chr = new Uint16Array(0), col = new Uint8Array(0), own = new Uint8Array(0), order = new Int32Array(0); // own — чей подарок в клетке
  const count = new Int32Array(COLORS.length + 1);
  let sky = [], snow = [];

  function resize() {
    W = scene.clientWidth; H = scene.clientHeight;
    if (!W || !H) return false;
    const dpr = Math.min(3, devicePixelRatio || 1, Math.sqrt(9e6 / (W * H))); // на огромных экранах не раздуваем холст
    U = Math.min(W * 0.67, H * 0.66); // пикселей на единицу высоты ёлки: она занимает экран любого размера
    chh = Math.max(5.8, U / 50); cw = chh / 1.38; // буквы растут вместе с экраном, ёлка всегда ~50 строк
    cols = Math.ceil(W / cw); rows = Math.ceil(H / chh);
    c0 = W / 2 / cw; r0 = H * 0.85 / chh;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.font = `600 ${(cw / 0.6).toFixed(2)}px ${FONT}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    glowCv.width = Math.round(W / 3); glowCv.height = Math.round(H / 3);
    const n = cols * rows;
    zb = f32(n); chr = new Uint16Array(n); col = new Uint8Array(n); own = new Uint8Array(n); order = new Int32Array(n);
    // под текстом, который лежит поверх сцены, звёзд не ставим — чтобы он читался
    const sb = scene.getBoundingClientRect(), boxes = [head, switchEl].map(el => el.getBoundingClientRect());
    const underHead = i => boxes.some(b => (i % cols + 2) * cw > b.left - sb.left && (i % cols - 1) * cw < b.right - sb.left
      && ((i / cols | 0) + 2) * chh > b.top - sb.top && ((i / cols | 0) - 1) * chh < b.bottom - sb.top);
    sky = Array.from({ length: Math.round(n / 70) }, () => {
      const k = Math.random();
      return { i: Math.floor(Math.random() * n), ch: k < 0.58 ? PLUS : k < 0.82 ? STAR_CH : DOT, p: Math.random() * TAU, s: 0.5 + Math.random() * 1.6, at: Math.random() * 1.4 };
    }).filter(st => !underHead(st.i));
    snow = Array.from({ length: Math.round(cols * 0.5) }, () => ({
      x: Math.random() * cols, y: Math.random() * rows, v: 1.3 + Math.random() * 2.2, p: Math.random() * TAU,
      front: Math.random() < 0.3, ch: Math.random() < 0.6 ? STAR_CH : DOT,
    }));
    return true;
  }

  // ---------- кадр ----------
  const CP = Math.cos(0.24), SP = Math.sin(0.24), PERSP = 0.14; // камера смотрит чуть сверху
  const LX = -0.5, LY = 0.62, LZ = 0.6; // свет слева сверху
  let clock = 0, theta = 0.5, vel = SPIN, tick = 0;
  let qc = 0, qr = 0, qd = 0, ca = 1, sa = 0;

  function proj(x, y, z) { // точка мира → номер клетки (или -1); глубина остаётся в qd
    const X = x * ca + z * sa, Z = z * ca - x * sa;
    qd = Z * CP + y * SP;
    const k = 1 / (1 - qd * PERSP);
    qc = Math.floor(c0 + X * k * U / cw + 0.5);
    qr = Math.floor(r0 - (y * CP - Z * SP) * k * U / chh + 0.5);
    return qc < 0 || qc >= cols || qr < 0 || qr >= rows ? -1 : qr * cols + qc;
  }

  function render() {
    const t = clock;
    ca = Math.cos(theta); sa = Math.sin(theta);
    zb.fill(-1e9); chr.fill(0); own.fill(0);
    tick++;
    const flash = t > T_STAR ? Math.exp(-(t - T_STAR) * 1.8) : 0; // вспышка, когда загорается звезда

    for (let i = 0; i < NP; i++) { // хвоя и ствол
      const s = (t - pT[i]) / FLY;
      if (s <= 0) continue;
      if (s < 1) { // искра ещё летит к своему месту
        const e = (1 - s) * (1 - s), rad = pR[i] * (1 + e * 1.5) + e * 0.16, ang = pA[i] - e * 3.4;
        const idx = proj(rad * Math.cos(ang), Math.max(0.01, pY[i] - e * 0.34), rad * Math.sin(ang));
        if (idx < 0 || qd <= zb[idx]) continue;
        zb[idx] = qd; chr[idx] = SPARKS[(i + tick) & 3]; col[idx] = SPARK * 8 + 2 + Math.floor(s * 5.9);
        continue;
      }
      const idx = proj(pX[i], pY[i], pZ[i]);
      if (idx < 0 || qd <= zb[idx]) continue;
      let lam = (pNx[i] * ca + pNz[i] * sa) * LX + pNy[i] * LY + (pNz[i] * ca - pNx[i] * sa) * LZ;
      if (lam < 0) lam = 0;
      let b = 0.16 + 0.62 * lam + pB[i] + flash * 0.35;
      if (s < 2.2) b += (2.2 - s) * 0.3; // только что севшие точки ещё светятся
      b = clamp(b);
      zb[idx] = qd; chr[idx] = RAMP[(b * (RAMP.length - 1) + 0.5) | 0]; col[idx] = pM[i] * 8 + (b * 7.99 | 0);
    }

    for (let i = 0; i < NG; i++) { // гирлянда: вьётся снизу вверх, кончик белый
      const age = t - T_GARLAND - gS[i] * GARLAND_LEN;
      if (age <= 0) continue;
      const idx = proj(gX[i], gY[i], gZ[i]);
      if (idx < 0 || qd + 0.004 <= zb[idx]) continue;
      zb[idx] = qd + 0.004;
      if (age < 0.2) { chr[idx] = AT; col[idx] = WHITE * 8 + 7; continue; }
      const b = clamp(0.62 + 0.26 * Math.sin(t * 2.3 + gS[i] * 70) + gB[i] + flash * 0.3);
      chr[idx] = GARL[(b * (GARL.length - 1) + 0.5) | 0]; col[idx] = GOLD * 8 + Math.max(3, b * 7.99 | 0);
    }

    for (let i = 0; i < NGP; i++) { // подарки
      const o = i * GP, gi = giftPts[o + 8], age = t - GIFTS[gi].at, hopAge = t - hop[gi];
      if (age <= 0) continue;
      let lift = age < 0.42 ? 0.8 * (1 - (age / 0.42) ** 2) : 0.07 * Math.abs(Math.sin((age - 0.42) * Math.PI / 0.2)) * Math.exp(-(age - 0.42) * 5);
      if (hopAge < 1.2) lift += 0.09 * Math.abs(Math.sin(hopAge * Math.PI / 0.22)) * Math.exp(-hopAge * 4); // подпрыгивает от нажатия
      const idx = proj(giftPts[o], giftPts[o + 1] + lift, giftPts[o + 2]);
      if (idx < 0 || qd <= zb[idx]) continue;
      const nx = giftPts[o + 3], nz = giftPts[o + 5];
      let lam = (nx * ca + nz * sa) * LX + giftPts[o + 4] * LY + (nz * ca - nx * sa) * LZ;
      if (lam < 0) lam = 0;
      const b = clamp(0.2 + 0.72 * lam + giftPts[o + 7]);
      zb[idx] = qd; own[idx] = gi + 1; chr[idx] = SOLID[(b * (SOLID.length - 1) + 0.5) | 0]; col[idx] = giftPts[o + 6] * 8 + Math.max(1, b * 7.99 | 0);
    }

    let lit = 0;
    for (let i = 0; i < NL; i++) { // лампочки: красят и соседние буквы — получается ореол
      const age = t - lT[i];
      if (age <= 0) continue;
      lit++;
      const idx = proj(lX[i], lY[i], lZ[i]);
      if (idx < 0 || qd + 0.025 < zb[idx]) continue; // спрятана за ветками
      const k = 0.55 + 0.45 * Math.sin(t * lS[i] + lP[i]);
      const m = age < 0.2 ? WHITE : lC[i], lvl = age < 0.2 ? 7 : 3 + (k * 4.4 | 0);
      zb[idx] = 1e9; chr[idx] = k > 0.8 ? AT : k > 0.45 ? BIG_O : SMALL_O; col[idx] = m * 8 + lvl;
      for (let d = -1; d <= 1; d += 2) {
        const j = idx + d;
        if (qc + d >= 0 && qc + d < cols && chr[j] && col[j] < 16) col[j] = m * 8 + Math.max(2, lvl - 2);
      }
    }

    if (t > T_STAR - 0.4) { // звезда: сначала тонкие лучи, сверху — пятиконечная звезда
      const grow = clamp((t - T_STAR + 0.4) / 0.4);
      proj(0, Y1 + 0.07, 0);
      const sc = qc, sr = qr, Ro = 0.085 * U * grow * (1 + flash * 0.25), Ri = Ro * 0.45;
      const hot = flash > 0.45 ? WHITE : GOLD;
      for (let k = 0; k < 5; k++) { // вниз, в крону, лучи не идут
        const ang = k * Math.PI / 4, dx = Math.cos(ang), dy = Math.sin(ang);
        const len = Ro * ((k % 2 ? 1.5 : 2.3) + 0.5 * Math.sin(t * 3 + k * 1.3) + flash * 3.2);
        const stepPx = dy > 0.5 ? chh / dy : cw / Math.abs(dx);
        for (let d = Ro * 0.8; d < len; d += stepPx) {
          const c = Math.round(sc + dx * d / cw), r = Math.round(sr - dy * d / chh);
          if (c < 0 || c >= cols || r < 0 || r >= rows || chr[r * cols + c]) continue;
          chr[r * cols + c] = RAYS[k % 4]; col[r * cols + c] = hot * 8 + 6 - Math.floor(4 * d / len);
        }
      }
      const rr = Math.ceil(Ro / chh), rc = Math.ceil(Ro / cw), sector = TAU / 5, half = Math.PI / 5;
      for (let dr = -rr; dr <= rr; dr++) for (let dc = -rc; dc <= rc; dc++) {
        const c = sc + dc, r = sr + dr;
        if (c < 0 || c >= cols || r < 0 || r >= rows) continue;
        const dist = Math.hypot(dc * cw, dr * chh);
        const a = Math.abs((((Math.atan2(dc * cw, -dr * chh) + half) % sector + sector) % sector) - half);
        const edge = Ro * Ri * Math.sin(half) / (Ro * Math.sin(a) + Ri * Math.sin(half - a));
        if (dist > edge) continue;
        const q = dist / Ro, idx = r * cols + c;
        zb[idx] = 1e9; chr[idx] = q < 0.3 ? AT : q < 0.62 ? HASH : STAR_CH; col[idx] = hot * 8 + (q < 0.3 ? 7 : q < 0.62 ? 6 : 5);
      }
    }

    for (let i = 0; i < NGR; i++) { // земля — только в пустых клетках
      const age = t * 1.5 - eR[i];
      if (age <= 0) continue;
      const idx = proj(eX[i], 0, eZ[i]);
      if (idx < 0 || chr[idx]) continue;
      chr[idx] = eR[i] > 1.45 || (eR[i] > 0.9 && eN[i] < 0.4) ? DOT : DASH;
      col[idx] = GROUND * 8 + clamp(Math.round(6.4 - eR[i] * 2.6 + eN[i] * 1.5 + (age < 0.3 ? 2 : 0) + flash * 2), 1, 7);
    }

    for (const st of sky) { // звёзды неба мерцают
      if (t < st.at || chr[st.i]) continue;
      const k = 0.5 + 0.5 * Math.sin(t * st.s + st.p);
      chr[st.i] = st.ch === PLUS && k > 0.93 ? STAR_CH : st.ch; col[st.i] = SKY * 8 + 1 + (k * 4.9 | 0);
    }

    const flakes = Math.min(snow.length, Math.floor((t - T_SNOW) * 6)); // снег идёт всё гуще
    for (let i = 0; i < flakes; i++) {
      const f = snow[i], c = Math.floor(f.x + Math.sin(f.p + t * 0.7) * 1.6), r = Math.floor(f.y);
      if (c < 0 || c >= cols || r < 0 || r >= rows) continue;
      const idx = r * cols + c;
      if (chr[idx] && !f.front) continue;
      chr[idx] = f.ch; col[idx] = WHITE * 8 + (f.front ? 6 : 4);
    }

    // рисуем по цветам: меньше переключений заливки
    count.fill(0);
    const n = cols * rows;
    for (let i = 0; i < n; i++) if (chr[i]) count[col[i] + 1]++;
    for (let i = 1; i < count.length; i++) count[i] += count[i - 1];
    const letters = count[count.length - 1];
    for (let i = 0; i < n; i++) if (chr[i]) order[count[col[i]]++] = i;
    g.clearRect(0, 0, W, H);
    let cur = -1;
    for (let k = 0; k < letters; k++) {
      const i = order[k];
      if (col[i] !== cur) { cur = col[i]; g.fillStyle = COLORS[cur]; }
      g.fillText(glyph(chr[i]), (i % cols + 0.5) * cw, ((i / cols | 0) + 0.5) * chh);
    }
    gg.clearRect(0, 0, glowCv.width, glowCv.height); // размытая копия — мягкое свечение
    gg.drawImage(cv, 0, 0, glowCv.width, glowCv.height);

    hud.t.textContent = t.toFixed(2);
    hud.rot.textContent = (((theta * 180 / Math.PI) % 360 + 360) % 360).toFixed(2);
    hud.lights.textContent = lit;
    hud.letters.textContent = letters.toLocaleString('en-US');
    stage.classList.toggle('lit', t > T_LOVE); // ёлка готова — проявляется признание
  }

  // ---------- время, вращение, перетаскивание ----------
  let raf = 0, last = 0, active = false, dragging = false, moved = false, dragX = 0, dragAt = 0, downX = 0, downY = 0, downAt = 0;

  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (now - last < 32) return; // 30 кадров в секунду — как у старого терминала
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    clock += dt;
    if (!(dragging && moved)) {
      vel += (SPIN - vel) * Math.min(1, dt * 1.2);
      theta += vel * dt;
    }
    for (const f of snow) {
      f.y += f.v * dt;
      if (f.y >= rows) { f.y = 0; f.x = Math.random() * cols; }
    }
    render();
  }

  function play() {
    cancelAnimationFrame(raf);
    if (!active || document.hidden || !resize()) return;
    if (reduce.matches) { clock = T_DONE; theta = 0.6; render(); return; } // без движения — сразу готовая ёлка
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }

  function giftAt(x, y) { // какой подарок под пальцем: ищем в клетках вокруг, ближайший выигрывает
    const box = cv.getBoundingClientRect(), c = Math.floor((x - box.left) / cw), r = Math.floor((y - box.top) / chh);
    const rc = Math.ceil(12 / cw), rr = Math.ceil(12 / chh);
    let best = -1, near = 1e9;
    for (let dr = -rr; dr <= rr; dr++) for (let dc = -rc; dc <= rc; dc++) {
      const cc = c + dc, r2 = r + dr, d = (dc * cw) ** 2 + (dr * chh) ** 2;
      if (cc < 0 || cc >= cols || r2 < 0 || r2 >= rows || d >= near || !own[r2 * cols + cc]) continue;
      near = d; best = own[r2 * cols + cc] - 1;
    }
    return best;
  }

  cv.addEventListener('pointerdown', e => {
    dragging = true; moved = false;
    dragX = downX = e.clientX; downY = e.clientY; dragAt = downAt = performance.now();
    try { cv.setPointerCapture(e.pointerId); } catch {}
  });
  cv.addEventListener('pointermove', e => {
    if (!dragging) { cv.style.cursor = giftAt(e.clientX, e.clientY) < 0 ? '' : 'pointer'; return; }
    if (!moved && Math.hypot(e.clientX - downX, e.clientY - downY) < 6) return; // это ещё нажатие, а не перетаскивание
    moved = true;
    const now = performance.now(), d = (e.clientX - dragX) * 0.008;
    theta += d;
    vel = clamp(d / Math.max(0.016, (now - dragAt) / 1000), -7, 7);
    dragX = e.clientX; dragAt = now;
    if (reduce.matches) render();
  });
  cv.addEventListener('pointerup', e => {
    const tap = dragging && !moved && performance.now() - downAt < 600;
    dragging = false;
    const gi = tap ? giftAt(e.clientX, e.clientY) : -1;
    if (gi < 0) return;
    hop[gi] = clock;
    proj(GIFTS[gi].ox, GIFTS[gi].h, GIFTS[gi].oz); // вылетает из крышки
    const box = cv.getBoundingClientRect();
    burst(box.left + (qc + 0.5) * cw, box.top + (qr + 0.5) * chh);
  });
  cv.addEventListener('pointercancel', () => { dragging = false; });

  // ---------- сюрприз: из подарка вылетают сердечки и наши фото — за края экрана ----------
  const layer = document.createElement('div');
  layer.className = 'burst-layer';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  const HEARTS = ['#ff5d8f', '#ff8fb8', '#ff3b3b', '#ffd166', '#fff3f7'];
  let photos = [], nextPhoto = 0, flying = [], flyRaf = 0, flyLast = 0;
  App.onPhotos(p => { // те же фото, что на стене с заметками; без входа по паролю их нет — тогда летят только сердечки
    photos = Object.values(p || {}).filter(v => typeof v === 'string' && v.startsWith('data:image/')).sort(() => Math.random() - 0.5);
  });

  function launch(el, x, y, speed, drift, gravity, life) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.5; // вверх и в стороны
    layer.append(el);
    flying.push({
      el, x, y, life, g: gravity, age: 0,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, dx: Math.cos(a) * drift, dy: Math.sin(a) * drift,
      r: (Math.random() - 0.5) * 30, vr: (Math.random() - 0.5) * 200,
    });
  }

  function burst(x, y) {
    const calm = reduce.matches ? 0.25 : 1, size = Math.max(innerWidth, innerHeight);
    for (let i = 0; i < 16 && flying.length < 160; i++) {
      const heart = document.createElement('span');
      heart.className = 'burst-heart';
      heart.textContent = '♥';
      heart.style.color = HEARTS[i % HEARTS.length];
      heart.style.fontSize = (14 + Math.random() * 26).toFixed(0) + 'px';
      launch(heart, x, y, (300 + Math.random() * 650) * calm, 0, 520 * calm, 1.6 + Math.random() * 1.2);
    }
    for (let i = 0; i < Math.min(3, photos.length); i++) { // фото вылетает рывком, а дальше плавно уплывает за экран
      const card = document.createElement('figure'), img = new Image();
      card.className = 'burst-photo';
      img.src = photos[nextPhoto++ % photos.length];
      img.alt = '';
      card.append(img);
      launch(card, x, y, size * (0.55 + Math.random() * 0.35) * calm, size * 0.2 * calm, 0, 10);
    }
    if (!flyRaf) { flyLast = performance.now(); flyRaf = requestAnimationFrame(fly); }
  }

  function fly(now) {
    const dt = Math.min(0.05, (now - flyLast) / 1000), slow = Math.exp(-dt * 1.7);
    flyLast = now;
    flying = flying.filter(p => {
      p.age += dt;
      p.vx *= slow; p.vy = p.vy * slow + p.g * dt;
      p.x += (p.vx + p.dx) * dt; p.y += (p.vy + p.dy) * dt; p.r += p.vr * dt;
      if (p.age > p.life || p.x < -260 || p.x > innerWidth + 260 || p.y < -320 || p.y > innerHeight + 320) { p.el.remove(); return false; }
      p.el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-50%) rotate(${p.r.toFixed(1)}deg) scale(${Math.min(1, 0.25 + p.age * 3).toFixed(3)})`;
      p.el.style.opacity = clamp((p.life - p.age) / 0.5);
      return true;
    });
    flyRaf = flying.length ? requestAnimationFrame(fly) : 0;
  }

  document.addEventListener('visibilitychange', play);
  reduce.addEventListener('change', play);
  new ResizeObserver(() => { if (active && resize() && reduce.matches) render(); }).observe(scene);

  return {
    start() { active = true; clock = 0; vel = SPIN; hop.fill(-9); play(); }, // каждый раз растёт заново
    stop() { active = false; cancelAnimationFrame(raf); },
    seek(t, angle = theta) { clock = t; theta = angle; if (resize()) render(); },
  };
})();
