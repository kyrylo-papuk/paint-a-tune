// Зимняя сцена за вторым письмом: рисованный городок (слева китайский, справа украинский),
// снег, дракончик в небе и зайчик, который грызёт уголок письма.
const SNOW = '#f6f9ff', SHADE = '#cddaf3', GLOW = '#ffd27a', RED = '#b23b38', TEAL = '#2c6e78', GOLD = '#ffd76a';
let lit = 0;
const win = (shape: string): string => `<g class="w-lit" style="animation-delay:-${(lit++ * 1.37 % 6).toFixed(2)}s">${shape}</g>`; // окна мерцают вразнобой
const snowDab = (x: number, y: number, rx: number, ry = rx * 0.45): string => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${SNOW}"/>`;

// ---------- китайская половина: дворцовые красные стены, золотая черепица под снегом ----------
const croof = (x: number, y: number, w: number, rw: number, h: number): string => `
  <path fill="#d9a441" d="M${x - w - 14} ${y - 12}Q${x - rw - 4} ${y - 1} ${x - rw} ${y - h}L${x + rw} ${y - h}Q${x + rw + 4} ${y - 1} ${x + w + 14} ${y - 12}Q${x + w + 2} ${y + 3} ${x + w - 8} ${y + 6}L${x - w + 8} ${y + 6}Q${x - w - 2} ${y + 3} ${x - w - 14} ${y - 12}Z"/>
  <path fill="${SNOW}" d="M${x - w - 14} ${y - 13}Q${x - rw - 4} ${y - 3} ${x - rw - 2} ${y - h - 3}Q${x} ${y - h - 8} ${x + rw + 2} ${y - h - 3}Q${x + rw + 4} ${y - 3} ${x + w + 14} ${y - 13}Q${x + w * 0.5} ${y + 3} ${x} ${y - 3}Q${x - w * 0.5} ${y + 3} ${x - w - 14} ${y - 13}Z"/>`;

function pagoda(cx: number, base: number): string {
  let s = '', yb = base, ww = 46;
  for (let k = 0; k < 4; k++) {
    const yt = yb - 38, next = ww - 9, top = k === 3;
    s += `<rect x="${cx - ww}" y="${yt}" width="${ww * 2}" height="38" fill="${RED}"/>
      <rect x="${cx - ww}" y="${yt}" width="${ww * 2}" height="6" fill="${TEAL}"/>
      ${win(`<rect x="${cx - 7}" y="${yt + 13}" width="14" height="${k ? 17 : 25}" rx="7" fill="${GLOW}"/>`)}
      ${k < 2 ? win(`<rect x="${cx - ww + 8}" y="${yt + 15}" width="9" height="11" rx="2" fill="${GLOW}"/><rect x="${cx + ww - 17}" y="${yt + 15}" width="9" height="11" rx="2" fill="${GLOW}"/>`) : ''}
      ${croof(cx, yt + 2, ww + 22, top ? 3 : next, top ? 40 : 20)}`;
    yb = yt - 18; ww = next;
  }
  return s + `<path d="M${cx} ${yb - 20}v-22" stroke="${GOLD}" stroke-width="3" stroke-linecap="round"/><circle cx="${cx}" cy="${yb - 44}" r="5" fill="${GOLD}"/>`;
}

const hall = (cx: number, b: number): string => `
  <rect x="${cx - 62}" y="${b - 124}" width="124" height="26" fill="${RED}"/>
  <rect x="${cx - 62}" y="${b - 124}" width="124" height="6" fill="${TEAL}"/>
  ${[-42, -16, 10, 36].map(d => win(`<rect x="${cx + d - 3}" y="${b - 114}" width="12" height="12" rx="2" fill="${GLOW}"/>`)).join('')}
  ${croof(cx, b - 122, 84, 40, 40)}
  <rect x="${cx - 90}" y="${b - 56}" width="180" height="56" fill="${RED}"/>
  <rect x="${cx - 90}" y="${b - 56}" width="180" height="9" fill="${TEAL}"/>
  ${Array.from({ length: 9 }, (_, i) => `<circle cx="${cx - 80 + i * 20}" cy="${b - 51.5}" r="2" fill="${GOLD}"/>`).join('')}
  ${[-90, -44, 36, 82].map(d => `<rect x="${cx + d}" y="${b - 47}" width="8" height="47" fill="#8a2a2c"/>`).join('')}
  ${[-78, 48].map(d => win(`<rect x="${cx + d}" y="${b - 38}" width="30" height="24" rx="2" fill="${GLOW}"/><path d="M${cx + d} ${b - 26}h30M${cx + d + 10} ${b - 38}v24M${cx + d + 20} ${b - 38}v24" stroke="#8a2a2c" stroke-width="1.6"/>`)).join('')}
  <rect x="${cx - 18}" y="${b - 42}" width="36" height="42" fill="#7d2326"/>
  <path d="M${cx} ${b - 42}v42" stroke="#5c181b" stroke-width="1.5"/>
  <rect x="${cx - 8}" y="${b - 31}" width="16" height="16" fill="#e04444" stroke="${GOLD}" transform="rotate(45 ${cx} ${b - 23})"/>
  <text x="${cx}" y="${b - 19}" font-size="11" text-anchor="middle" fill="${GOLD}" font-family="serif">福</text>
  <rect x="${cx - 26}" y="${b - 40}" width="6" height="34" fill="#e04444"/><rect x="${cx + 20}" y="${b - 40}" width="6" height="34" fill="#e04444"/>
  <rect x="${cx - 30}" y="${b - 4}" width="60" height="5" fill="#cfd6ea"/>
  ${croof(cx, b - 54, 112, 62, 44)}`;

const pavilion = (cx: number, b: number): string => `
  <rect x="${cx - 30}" y="${b - 40}" width="60" height="40" fill="${RED}"/>
  <rect x="${cx - 30}" y="${b - 40}" width="60" height="6" fill="${TEAL}"/>
  ${win(`<circle cx="${cx}" cy="${b - 17}" r="11" fill="${GLOW}"/><path d="M${cx - 11} ${b - 17}h22M${cx} ${b - 28}v22" stroke="#8a2a2c" stroke-width="1.6"/>`)}
  ${croof(cx, b - 38, 46, 4, 36)}
  <circle cx="${cx}" cy="${b - 80}" r="4.5" fill="${GOLD}"/>`;

const palaceWall = (x0: number, x1: number, b: number): string => `<rect x="${x0}" y="${b - 26}" width="${x1 - x0}" height="26" fill="#9c3331"/>
  <path d="M${x0 - 4} ${b - 26}h${x1 - x0 + 8}v-5q${-(x1 - x0 + 8) / 2} -9 ${-(x1 - x0 + 8)} 0z" fill="${SNOW}"/>`;

const pine = (x: number, b: number, s = 1): string => `<g transform="translate(${x} ${b}) scale(${s})">
  <path d="M0 0C-8 -44 12 -62 2 -104C0 -124 12 -134 16 -150" stroke="#5a3b2a" stroke-width="9" fill="none" stroke-linecap="round"/>
  ${[[-28, -98, 42, 15], [32, -130, 44, 15], [-2, -164, 36, 13]].map(([px, py, rx, ry]) => `
    <ellipse cx="${px}" cy="${py}" rx="${rx}" ry="${ry}" fill="#2b5f52"/><ellipse cx="${px}" cy="${py + 5}" rx="${rx * 0.9}" ry="${ry * 0.6}" fill="#234c44"/>
    <path d="M${px - rx} ${py - 2}Q${px} ${py - ry * 2.1} ${px + rx} ${py - 2}Q${px} ${py - ry * 0.4} ${px - rx} ${py - 2}Z" fill="${SNOW}"/>`).join('')}
</g>`;

const china = (): string => `<svg class="w-town w-china" viewBox="0 0 640 420">
  ${pine(40, 400)}${palaceWall(186, 290, 400)}${pagoda(150, 400)}${palaceWall(458, 522, 400)}${hall(372, 400)}${pavilion(552, 400)}${pine(612, 402, 0.55)}
  ${snowDab(96, 402, 60, 12)}${snowDab(250, 404, 70, 11)}${snowDab(470, 404, 80, 12)}${snowDab(610, 404, 50, 10)}
</svg>`;

// ---------- украинская половина: хаты под соломой, деревянная церковь, тын с глечиками, ёлки, калина ----------
const smoke = (x: number, y: number): string => [0, 1, 2].map(i => `<circle class="smoke" style="animation-delay:-${i * 1.5}s" cx="${x}" cy="${y}" r="7" fill="#e3e9f8"/>`).join('');

const khata = (cx: number, b: number, s = 1): string => `<g transform="translate(${cx} ${b}) scale(${s})">
  ${smoke(29, -134)}
  <rect x="22" y="-128" width="14" height="30" fill="#a5533f"/>${snowDab(29, -128, 10, 4)}
  <rect x="-66" y="-50" width="132" height="50" fill="#eef1f9"/>
  <rect x="-66" y="-9" width="132" height="9" fill="#5b86cf"/>
  ${[-50, 26].map(d => win(`<rect x="${d}" y="-39" width="24" height="21" fill="${GLOW}"/>`) + `<rect x="${d}" y="-39" width="24" height="21" fill="none" stroke="#4a7bc8" stroke-width="3"/><path d="M${d + 12} -39v21M${d} -29h24" stroke="#4a7bc8" stroke-width="2"/>
    <circle cx="${d - 6}" cy="-30" r="2.6" fill="#d93a3a"/><circle cx="${d + 30}" cy="-30" r="2.6" fill="#d93a3a"/><circle cx="${d - 6}" cy="-22" r="1.8" fill="#3f8a5a"/><circle cx="${d + 30}" cy="-22" r="1.8" fill="#3f8a5a"/>`).join('')}
  <rect x="-11" y="-37" width="22" height="37" rx="4" fill="#7a5238"/><circle cx="6" cy="-18" r="1.6" fill="${GOLD}"/>
  <path d="M-86 -46Q-70 -72 -40 -104Q0 -112 40 -104Q70 -72 86 -46Q43 -40 0 -44Q-43 -40 -86 -46Z" fill="#c49a5c"/>
  <path d="M-60 -52l10 -22M-30 -50l4 -30M0 -50v-34M30 -50l-4 -30M60 -52l-10 -22" stroke="#a37c45" stroke-width="2" stroke-linecap="round"/>
  <path d="M-82 -52Q-67 -78 -41 -108Q0 -120 41 -108Q67 -78 82 -52Q62 -64 42 -57Q21 -68 0 -60Q-21 -68 -42 -57Q-62 -64 -82 -52Z" fill="${SNOW}"/>
</g>`;

const dome = (x: number, top: number, r: number): string => `
  <path d="M${x - r} ${top}C${x - r * 1.5} ${top - r * 1.1} ${x - r * 0.5} ${top - r * 1.6} ${x} ${top - r * 2.3}C${x + r * 0.5} ${top - r * 1.6} ${x + r * 1.5} ${top - r * 1.1} ${x + r} ${top}Z" fill="#2f6b5e"/>
  <path d="M${x - r * 1.05} ${top - r * 0.75}C${x - r * 0.9} ${top - r * 1.3} ${x - r * 0.35} ${top - r * 1.65} ${x} ${top - r * 2.3}C${x + r * 0.3} ${top - r * 1.7} ${x + r * 0.7} ${top - r * 1.4} ${x + r * 0.9} ${top - r * 1.05}Q${x} ${top - r * 1.45} ${x - r * 1.05} ${top - r * 0.75}Z" fill="${SNOW}"/>
  <path d="M${x} ${top - r * 2.3}v-${r * 0.95}M${x - r * 0.32} ${top - r * 2.95}h${r * 0.64}" stroke="${GOLD}" stroke-width="2.4" stroke-linecap="round"/>`;

const tower = (x: number, b: number, hw: number, h: number, r: number): string => `
  <rect x="${x - hw}" y="${b - h}" width="${hw * 2}" height="${h}" fill="#6f4a35"/>
  ${Array.from({ length: Math.floor(hw / 5) }, (_, i) => `<path d="M${x - hw + 8 + i * 10} ${b - h}v${h}" stroke="#5a3a29" stroke-width="1.2"/>`).join('')}
  <path d="M${x - hw - 9} ${b - h * 0.52}L${x - hw} ${b - h * 0.52 - 13}H${x + hw}L${x + hw + 9} ${b - h * 0.52}Z" fill="#4b3223"/>
  <path d="M${x - hw - 9} ${b - h * 0.52 - 1}L${x - hw} ${b - h * 0.52 - 14}H${x + hw}L${x + hw + 9} ${b - h * 0.52 - 1}Q${x} ${b - h * 0.52 - 9} ${x - hw - 9} ${b - h * 0.52 - 1}Z" fill="${SNOW}"/>
  ${win(`<path d="M${x - 6} ${b - h * 0.14}v-${h * 0.16}a6 6 0 0 1 12 0v${h * 0.16}z" fill="${GLOW}"/>`)}
  ${win(`<path d="M${x - 4.5} ${b - h * 0.7}v-9a4.5 4.5 0 0 1 9 0v9z" fill="${GLOW}"/>`)}
  <rect x="${x - hw * 0.66}" y="${b - h - 16}" width="${hw * 1.32}" height="16" fill="#5f3f2d"/>
  ${dome(x, b - h - 15, r)}`;

const church = (cx: number, b: number): string => tower(cx - 50, b, 19, 92, 15) + tower(cx + 50, b, 19, 92, 15) + tower(cx, b, 29, 146, 22);

const fir = (x: number, b: number, s = 1): string => `<g transform="translate(${x} ${b}) scale(${s})"><rect x="-4" y="-14" width="8" height="14" fill="#5a3b2a"/>
  ${[0, 1, 2, 3].map(k => { const w = 46 - k * 9, y = -10 - k * 27, h = 46; return `
    <path d="M${-w} ${y}L0 ${y - h}L${w} ${y}Q0 ${y + 7} ${-w} ${y}Z" fill="${k % 2 ? '#2b5f52' : '#255246'}"/>
    <path d="M${-w * 0.62} ${y - h * 0.38}L0 ${y - h}L${w * 0.62} ${y - h * 0.38}Q${w * 0.3} ${y - h * 0.3} 0 ${y - h * 0.52}Q${-w * 0.3} ${y - h * 0.3} ${-w * 0.62} ${y - h * 0.38}Z" fill="${SNOW}"/>`; }).join('')}</g>`;

function tyn(x0: number, x1: number, b: number): string { // плетёный забор, на кольях сушатся глечики
  let s = '';
  for (let x = x0; x <= x1; x += 16) s += `<path d="M${x} ${b}v-34" stroke="#7a5a3e" stroke-width="4.5" stroke-linecap="round"/>`;
  for (let k = 0; k < 3; k++) {
    let d = `M${x0 - 6} ${b - 9 - k * 8}`;
    for (let x = x0, i = 0; x <= x1; x += 16, i++) d += `q8 ${(i + k) % 2 ? -5 : 5} 16 0`;
    s += `<path d="${d}" stroke="#a07a52" stroke-width="3.2" fill="none" stroke-linecap="round"/>`;
  }
  for (const x of [x0 + 32, x1 - 48]) s += `<path d="M${x - 9} ${b - 32}q-4 -11 3 -18h12q7 7 3 18z" fill="#b5653d"/><path d="M${x - 6} ${b - 49}h12" stroke="#8f4a2b" stroke-width="2"/>${snowDab(x, b - 51, 8, 3.5)}`;
  return s;
}

const berries = (x: number, y: number, n = 7): string => Array.from({ length: n }, (_, i) => {
  const a = i * 2.4, r = i ? 4 + (i % 3) * 2.2 : 0;
  return `<circle cx="${(x + Math.cos(a) * r).toFixed(1)}" cy="${(y + Math.sin(a) * r * 0.8).toFixed(1)}" r="3.6" fill="${i % 2 ? '#d92b3c' : '#b81f33'}"/>`;
}).join('') + `<circle cx="${x - 1.2}" cy="${y - 1.4}" r="1.1" fill="#ff9aa5"/>`;

const kalynaBush = (x: number, b: number): string => `<g transform="translate(${x} ${b})">
  <path d="M0 0C-4 -30 -22 -44 -30 -70M0 0C2 -36 10 -52 6 -86M0 0C8 -26 28 -36 36 -62M-14 -36l-18 -4M5 -50l16 -10" stroke="#4a3238" stroke-width="3" fill="none" stroke-linecap="round"/>
  ${berries(-30, -66)}${berries(6, -84)}${berries(36, -58)}${berries(-32, -38, 5)}${berries(22, -60, 5)}
  ${snowDab(-30, -74, 9, 4)}${snowDab(6, -92, 9, 4)}${snowDab(36, -66, 9, 4)}
</g>`;

const ukraine = (): string => `<svg class="w-town w-ukraine" viewBox="0 0 640 420">
  ${fir(392, 400, 1.15)}${fir(606, 402, 1.3)}${church(496, 400)}${fir(566, 402, 0.8)}
  ${khata(118, 398, 0.72)}${fir(40, 402, 0.62)}${khata(274, 400)}
  ${tyn(152, 392, 402)}${kalynaBush(30, 404)}
  ${snowDab(110, 403, 70, 11)}${snowDab(300, 405, 90, 12)}${snowDab(520, 404, 90, 12)}
</svg>`;

// ---------- мост между половинами: на нём два снеговичка держатся за руки ----------
function bridge(): string {
  const y = (t: number): number => 170 - 260 * t * (1 - t), rails = ['', ''];
  let posts = '';
  [0.07, 0.19, 0.31, 0.43, 0.57, 0.69, 0.81, 0.93].forEach(t => {
    const side = t < 0.5 ? 0 : 1, x = 420 * t;
    posts += `<rect x="${x - 2.5}" y="${y(t) - 27}" width="5" height="25" fill="${side ? '#7a5a3e' : RED}"/>`;
    rails[side] += `${rails[side] ? 'L' : 'M'}${x} ${y(t) - 25}`;
  });
  return `<svg class="w-bridge" viewBox="0 0 420 190">
    <path d="M0 170Q210 40 420 170V190H336Q210 76 84 190H0Z" fill="#8a90b8"/>
    <path d="M52 158Q210 62 368 158" stroke="#737aa6" stroke-width="2" fill="none"/>
    <path d="${rails[0]}L210 80" stroke="${RED}" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M210 80L${rails[1].slice(1)}" stroke="#7a5a3e" stroke-width="4" fill="none" stroke-linecap="round"/>
    ${posts}
    <path d="M0 168Q210 38 420 168" stroke="${SNOW}" stroke-width="9" fill="none" stroke-linecap="round"/>
    <g class="snow-pair">
      <path d="M200 88l11 3l11 -3" stroke="#6b4a35" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="186" cy="89" r="16" fill="${SNOW}"/><circle cx="186" cy="65" r="12" fill="${SNOW}"/>
      <circle cx="176" cy="55" r="5.5" fill="#3b2b2b"/><circle cx="196" cy="55" r="5.5" fill="#3b2b2b"/><circle cx="176" cy="59" r="2" fill="#e04444"/><circle cx="196" cy="59" r="2" fill="#e04444"/>
      <circle cx="182" cy="64" r="1.5" fill="#2b1f24"/><circle cx="190" cy="64" r="1.5" fill="#2b1f24"/><circle cx="179" cy="68" r="2.3" fill="#ffb3c1"/><circle cx="193" cy="68" r="2.3" fill="#ffb3c1"/>
      <path d="M183 69q3 3 6 0" stroke="#2b1f24" stroke-width="1.2" fill="none" stroke-linecap="round"/>
      <path d="M175 76q11 6 22 0" stroke="#e04444" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M178 78l-3 12" stroke="#e04444" stroke-width="4.5" stroke-linecap="round"/>
      <circle cx="186" cy="88" r="1.6" fill="#e04444"/><circle cx="186" cy="95" r="1.6" fill="#e04444"/>
      <circle cx="234" cy="88" r="17" fill="${SNOW}"/><circle cx="234" cy="63" r="12.5" fill="${SNOW}"/>
      <ellipse cx="234" cy="53" rx="17" ry="4.5" fill="#e3b85a"/><path d="M225 53q0 -12 9 -12t9 12z" fill="#e3b85a"/><path d="M225.500 50h17" stroke="#3f78d8" stroke-width="3"/>
      <circle cx="230" cy="62" r="1.5" fill="#2b1f24"/><circle cx="238" cy="62" r="1.5" fill="#2b1f24"/><path d="M234 65l-10 2l10 2z" fill="#f08a2e"/>
      <path d="M230 70q4 3 8 0" stroke="#2b1f24" stroke-width="1.2" fill="none" stroke-linecap="round"/>
      <path d="M223 75q11 6 22 0" stroke="#3f78d8" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M243 77l3 8" stroke="#3f78d8" stroke-width="4.5" stroke-linecap="round"/><path d="M246 85l1.500 5" stroke="#f4c63a" stroke-width="4.5" stroke-linecap="round"/>
      <circle cx="234" cy="87" r="1.6" fill="#3b2b2b"/><circle cx="234" cy="94" r="1.6" fill="#3b2b2b"/>
      <path class="pair-heart" d="M210 36c-5 -9 -17 -3 -11 6c3 5 8 8 11 11c3 -3 8 -6 11 -11c6 -9 -6 -15 -11 -6z" fill="#ff5d7a"/>
    </g>
  </svg>`;
}

// ---------- ветки в углах: красная слива мэйхуа и калина ----------
const blossom = (x: number, y: number, r: number): string => `<g transform="translate(${x} ${y})">${[0, 1, 2, 3, 4].map(i => {
  const a = i * Math.PI * 0.4 - 1.57;
  return `<circle cx="${(Math.cos(a) * r * 0.62).toFixed(1)}" cy="${(Math.sin(a) * r * 0.62).toFixed(1)}" r="${(r * 0.56).toFixed(1)}" fill="#e8485a"/>`;
}).join('')}<circle r="${(r * 0.42).toFixed(1)}" fill="#ff8c98"/>${[0, 1, 2, 3, 4].map(i => {
  const a = i * Math.PI * 0.4 - 0.9;
  return `<circle cx="${(Math.cos(a) * r * 0.36).toFixed(1)}" cy="${(Math.sin(a) * r * 0.36).toFixed(1)}" r="1.3" fill="${GOLD}"/>`;
}).join('')}</g>`;

const plum = (): string => `<svg class="w-branch w-plum" viewBox="0 0 320 240">
  <path d="M-10 26C60 38 112 68 160 120C190 152 232 162 304 172M70 46C92 20 122 14 152 8M160 120C170 90 200 72 242 62M118 84C110 120 122 150 110 192" stroke="#3d2b33" stroke-width="7" fill="none" stroke-linecap="round"/>
  ${snowDab(40, 24, 26, 7)}${snowDab(148, 100, 20, 6)}${snowDab(232, 156, 24, 6)}${snowDab(112, 10, 16, 5)}
  ${[[62, 46, 13], [128, 16, 11], [152, 116, 14], [210, 74, 12], [112, 150, 12], [262, 168, 13], [96, 68, 9], [190, 152, 10]].map(([x, y, r]) => blossom(x, y, r)).join('')}
  ${[[154, 8], [244, 60], [110, 194], [304, 172], [176, 100]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#c9344a"/>`).join('')}
</svg>`;

const leaf = (x: number, y: number, rot: number, c: string): string => `<path transform="translate(${x} ${y}) rotate(${rot})" d="M0 0C-10 -6 -16 -18 -8 -26C-6 -20 -2 -22 0 -32C2 -22 6 -20 8 -26C16 -18 10 -6 0 0Z" fill="${c}"/>`;
const kalyna = (): string => `<svg class="w-branch w-kalyna" viewBox="0 0 320 240">
  <path d="M330 18C262 36 220 58 152 100C112 124 70 130 16 152M236 52C230 84 238 104 228 132M152 100C148 130 156 146 146 176M92 126C84 150 90 164 80 188M196 76C180 60 170 44 172 28" stroke="#4a3238" stroke-width="6" fill="none" stroke-linecap="round"/>
  ${leaf(172, 30, -20, '#8a3440')}${leaf(120, 112, 30, '#6d7c4a')}${leaf(262, 40, 160, '#8a3440')}${leaf(44, 142, 200, '#6d7c4a')}
  ${[[228, 140], [146, 184], [80, 196]].map(([x, y]) => `<g transform="translate(${x} ${y}) scale(1.7)">${berries(0, 0, 9)}</g>${snowDab(x, y - 16, 15, 6)}`).join('')}
  ${snowDab(280, 26, 26, 7)}${snowDab(170, 84, 20, 6)}${snowDab(60, 132, 20, 6)}
</svg>`;

// ---------- дракончик: голова и цепочка звеньев, которые летят за ней волной ----------
const N = 26;
const segR = (i: number): number => 13 * (1 - 0.6 * i / N);
function dragonSvg(): string {
  let body = '';
  for (let i = N - 1; i >= 1; i--) { // хвост рисуется первым, голова — поверх
    const r = segR(i);
    body += `<g class="d-seg">${i === N - 1 ? `<path d="M0 0Q-10 -14 -27 -10Q-18 -4 -31 2Q-18 4 -25 13Q-10 10 0 0Z" fill="${GOLD}"/>` : ''}
      ${i === 5 || i === 15 ? `<path d="M0 ${r * 0.5}q-2 ${r} ${-r} ${r * 1.15}" stroke="#b8322f" stroke-width="${r * 0.45}" fill="none" stroke-linecap="round"/><circle cx="${-r}" cy="${r * 1.7}" r="${r * 0.32}" fill="${GOLD}"/>` : ''}
      ${i % 2 ? '' : `<path d="M${-r * 0.5} ${-r * 0.8}L${-r * 0.15} ${-r * 1.75}L${r * 0.5} ${-r * 0.8}Z" fill="${GOLD}"/>`}
      <circle r="${r}" fill="#d8423f"/><path d="M${-r * 0.92} ${r * 0.3}Q0 ${r * 1.3} ${r * 0.92} ${r * 0.3}Q0 ${r * 0.72} ${-r * 0.92} ${r * 0.3}Z" fill="#f6c75a"/></g>`;
  }
  return `<svg class="dragon-sky">${body}<g class="d-head">
    <circle cx="-16" cy="-6" r="10" fill="#fff4e0"/><circle cx="-21" cy="6" r="9" fill="#fff4e0"/><circle cx="-9" cy="-15" r="8" fill="#fff4e0"/>
    <path d="M-4 -14q-4 -14 -15 -18M-10 -25q-2 -6 2 -10M7 -16q0 -12 -6 -19M4 -27q4 -4 9 -4" stroke="${GOLD}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <ellipse cx="2" cy="0" rx="20" ry="17" fill="#d8423f"/><ellipse cx="20" cy="5" rx="14" ry="10.500" fill="#e9544d"/><ellipse cx="22" cy="10" rx="10" ry="5.500" fill="#ffe2b8"/>
    <circle cx="29" cy="1" r="1.6" fill="#7a1f22"/><circle cx="23.500" cy="0" r="1.6" fill="#7a1f22"/>
    <path d="M13 10q9 6 18 0" stroke="#7a1f22" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M26 11.500l2 4l2 -4z" fill="#fff"/>
    <g class="d-eye"><ellipse cx="6" cy="-5" rx="6.200" ry="7.200" fill="#fff"/><circle cx="8" cy="-4" r="3.700" fill="#2a1a1a"/><circle cx="9.300" cy="-5.700" r="1.400" fill="#fff"/></g>
    <path d="M-1 -13.500q7 -5 14 -1" stroke="${GOLD}" stroke-width="3" fill="none" stroke-linecap="round"/>
    <ellipse cx="11" cy="7" rx="4" ry="2.500" fill="#ff9aa2" opacity=".85"/>
    <path class="d-whisk" d="M29 6q14 2 20 -8q4 -8 -3 -12" stroke="${GOLD}" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path class="d-whisk" d="M27 11q12 11 23 5" stroke="${GOLD}" stroke-width="2" fill="none" stroke-linecap="round"/>
  </g></svg>`;
}

const SCENE = `<div class="w-moon"></div>
  <svg class="w-hills" viewBox="0 0 1600 500" preserveAspectRatio="none">
    <path d="M0 500V300Q30 210 70 215Q95 235 110 300Q140 170 170 165Q200 185 215 310Q250 235 280 232Q310 250 330 330Q380 280 430 285Q500 300 560 340Q680 300 800 325Q900 280 1000 290Q1100 250 1200 262Q1340 200 1440 248Q1520 215 1600 222V500Z" fill="#343b7a"/>
    <path d="M52 232Q70 205 88 232Q70 226 52 232ZM152 184Q170 158 190 186Q170 178 152 184ZM262 246Q280 225 298 246Q280 240 262 246Z" fill="#c9d3f4" opacity=".7"/>
    <path d="M0 500V360Q80 300 150 345Q230 290 320 350Q420 320 520 372Q660 340 800 368Q940 330 1080 350Q1220 300 1340 338Q1470 300 1600 318V500Z" fill="#4a5296"/>
    <path d="M1090 348l9 -24l9 24zM1126 340l11 -30l11 30zM1240 318l10 -27l10 27zM1290 326l8 -22l8 22zM1420 318l11 -30l11 30zM1500 310l9 -24l9 24zM980 344l8 -20l8 20z" fill="#333a72"/>
    <path d="M0 500V410Q200 380 400 402Q600 425 800 408Q1000 392 1200 404Q1400 418 1600 396V500Z" fill="#c3d0f0"/>
  </svg>
  ${china()}${ukraine()}
  <svg class="w-ground" viewBox="0 0 1600 100" preserveAspectRatio="none">
    <path d="M0 100V30Q200 8 400 26Q600 44 800 28Q1000 10 1200 28Q1400 44 1600 22V100Z" fill="${SNOW}"/>
    <path d="M752 30Q770 62 690 100H910Q830 62 848 30Q800 26 752 30Z" fill="#b9d2f5"/>
    <path d="M0 100V70Q300 50 600 72Q900 92 1200 70Q1400 58 1600 74V100Z" fill="${SHADE}" opacity=".55"/>
  </svg>
  ${bridge()}${plum()}${kalyna()}${dragonSvg()}
  <canvas class="w-snow"></canvas>`;

type Point = [number, number];
interface Flake { x: number; y: number; r: number; v: number; p: number; a: number; spin: number }
interface Star { x: number; y: number; r: number; p: number }

export interface WinterScene {
  /** Оживить сцену: дальше она сама следит за своим размером и за тем, видна ли вкладка. */
  start(): void;
  /** Замереть: сцена скрыта, пока открыто первое письмо. */
  stop(): void;
  /** Снять всё, что живёт вне сцены: кадры, таймеры, наблюдатель размера, слушатели документа. */
  destroy(): void;
}

/** Сцена рисуется в host (он заполняет окно и стоит на месте), крупные хлопья — на холсте front поверх письма; bunny — зайчик на самом письме. */
export function createWinter(host: HTMLElement, front: HTMLCanvasElement, bunny: HTMLElement): WinterScene {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  host.innerHTML = SCENE;

  // ---------- движение: дракон летит восьмёркой, звенья идут по его следу ----------
  const sky = host.querySelector<SVGSVGElement>('.dragon-sky')!, headEl = sky.querySelector<SVGGElement>('.d-head')!;
  const segEls = [...sky.querySelectorAll<SVGGElement>('.d-seg')].reverse(); // от головы к хвосту
  let W = 0, H = 0, dS = 1, dT = 0, trail: Point[] = [];
  const headAt = (t: number): Point => {
    const a = t * 0.16;
    return [W * (0.5 + 0.43 * Math.sin(a)), H * (0.2 + 0.1 * Math.sin(2 * a + 0.6) + 0.02 * Math.sin(5 * a))];
  };
  function stepDragon(dt: number): void {
    dT += dt;
    const p = headAt(dT), last = trail[0];
    if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) >= 2 * dS) {
      trail.unshift(p);
      if (trail.length > N * 5 + 12) trail.pop();
    }
  }
  function drawDragon(): void {
    const at = (k: number): Point => trail[Math.min(trail.length - 1, k)];
    for (let i = 0; i < N; i++) {
      const p = at(i * 4), q = at(i * 4 + 3), ang = Math.atan2(p[1] - q[1], p[0] - q[0]);
      const off = Math.sin(dT * 3.2 - i * 0.55) * 5 * dS * Math.min(1, i / 4); // тело виляет, голова почти нет
      const flip = Math.cos(ang) < 0 ? -1 : 1; // летит влево — переворачиваем, чтобы не вверх ногами
      (i ? segEls[i - 1] : headEl).setAttribute('transform',
        `translate(${(p[0] - Math.sin(ang) * off).toFixed(1)} ${(p[1] + Math.cos(ang) * off).toFixed(1)}) rotate(${(ang * 57.2958).toFixed(1)}) scale(${dS} ${dS * flip})`);
    }
  }

  // ---------- снег: мелкий за письмом, редкие крупные хлопья перед ним; звёзды на небе ----------
  const back = host.querySelector<HTMLCanvasElement>('.w-snow')!, bc = back.getContext('2d')!, fc = front.getContext('2d')!;
  let flakes: Flake[] = [], big: Flake[] = [], stars: Star[] = [], clock = 0;
  const flake = (r: number, top = false): Flake => ({ x: Math.random() * W, y: top ? -10 : Math.random() * H, r, v: 16 + r * 13, p: Math.random() * 6.28, a: 0.45 + Math.random() * 0.5, spin: Math.random() * 3.14 });

  function resize(): void {
    W = host.clientWidth; H = host.clientHeight; // сцена заполняет коробку приложения — по ней и меряем, а не по окну браузера
    const dpr = Math.min(2, devicePixelRatio || 1);
    for (const [cv, cx] of [[back, bc], [front, fc]] as const) {
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    flakes = Array.from({ length: Math.round(Math.min(170, Math.max(60, W * H / 9000))) }, () => flake(0.8 + Math.random() ** 2 * 2.8));
    big = Array.from({ length: Math.round(Math.min(14, Math.max(5, W / 110))) }, () => flake(3.5 + Math.random() * 4));
    stars = Array.from({ length: Math.round(Math.min(90, W / 14)) }, () => ({ x: Math.random() * W, y: Math.random() * H * 0.5, r: 0.5 + Math.random() * 1.1, p: Math.random() * 6.28 }));
    dS = Math.min(1.2, Math.max(0.55, W / 1200));
    trail = [];
    for (let i = 0; i < 900; i++) stepDragon(1 / 60); // чтобы хвост сразу был на месте
  }

  function draw(dt: number): void {
    clock += dt;
    bc.clearRect(0, 0, W, H);
    bc.fillStyle = '#fff';
    for (const s of stars) {
      bc.globalAlpha = 0.35 + 0.4 * Math.sin(clock * 1.1 + s.p);
      bc.beginPath(); bc.arc(s.x, s.y, s.r, 0, 6.28); bc.fill();
    }
    bc.strokeStyle = '#fff';
    bc.lineCap = 'round';
    for (const f of flakes) {
      f.y += f.v * dt; f.p += dt * 0.6;
      if (f.y > H + 10) Object.assign(f, flake(f.r, true));
      const x = f.x + Math.sin(f.p) * 14 * f.r / 2;
      bc.globalAlpha = f.a;
      if (f.r < 2.5) { bc.beginPath(); bc.arc(x, f.y, f.r, 0, 6.28); bc.fill(); continue; }
      bc.lineWidth = 1; // крупные — шестилучевые снежинки
      bc.beginPath();
      for (let k = 0; k < 3; k++) {
        const a = f.spin + f.p * 0.5 + k * 1.047, dx = Math.cos(a) * f.r * 2, dy = Math.sin(a) * f.r * 2;
        bc.moveTo(x - dx, f.y - dy); bc.lineTo(x + dx, f.y + dy);
      }
      bc.stroke();
    }
    bc.globalAlpha = 1;
    fc.clearRect(0, 0, W, H);
    for (const f of big) { // мягкие хлопья «вне фокуса» перед письмом
      f.y += f.v * 0.7 * dt; f.p += dt * 0.5;
      if (f.y > H + 10) Object.assign(f, flake(f.r, true));
      const x = f.x + Math.sin(f.p) * 26, g = fc.createRadialGradient(x, f.y, 0, x, f.y, f.r * 1.6);
      g.addColorStop(0, `rgba(255,255,255,${0.75 * f.a})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      fc.fillStyle = g;
      fc.beginPath(); fc.arc(x, f.y, f.r * 1.6, 0, 6.28); fc.fill();
    }
  }

  let raf = 0, last = 0, active = false;
  function loop(now: number): void {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    stepDragon(dt); drawDragon(); draw(dt);
  }
  function play(): void {
    cancelAnimationFrame(raf);
    if (!active || document.hidden) return;
    resize();
    drawDragon(); draw(0);
    if (reduce.matches) return; // без движения — одна неподвижная картинка
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }
  let resizeTimer = 0;
  const watch = new ResizeObserver(() => { // срабатывает и при первом взгляде, и когда сцену прячут — заново рисуем, только если размер правда другой
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => { if (host.clientWidth !== W || host.clientHeight !== H) play(); }, 150);
  });
  watch.observe(host);
  document.addEventListener('visibilitychange', play);
  reduce.addEventListener('change', play);

  // ---------- зайчик: если его тронуть, прячется за письмо и выглядывает снова, оставив сердечко ----------
  let boopTimer = 0;
  bunny.addEventListener('click', () => {
    if (bunny.classList.contains('boop')) return;
    bunny.classList.add('boop');
    const heart = document.createElement('span');
    heart.className = 'bunny-heart';
    heart.textContent = '♥';
    bunny.parentElement!.append(heart);
    boopTimer = window.setTimeout(() => { bunny.classList.remove('boop'); heart.remove(); }, 1300);
  });

  return {
    start() { active = true; play(); },
    stop() { active = false; cancelAnimationFrame(raf); },
    destroy() {
      active = false;
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      clearTimeout(boopTimer);
      watch.disconnect();
      document.removeEventListener('visibilitychange', play);
      reduce.removeEventListener('change', play);
    },
  };
}
