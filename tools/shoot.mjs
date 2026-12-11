// Снимок страницы в настоящем Chrome — чтобы смотреть глазами, что получилось, и нажимать на кнопки перед снимком.
// node tools/shoot.mjs --url URL --out file.png [--size 1280x800] [--scale 1] [--touch] [--wait 1500] [--steps JSON]
// steps: [["click","selector"],["tap",x,y],["wheel",x,y,deltaY],["drag",x0,y0,x1,y1],["type","selector","text"],["press","Escape"],["wait",500],["eval","js"],["shot","other.png"]]
import puppeteer from 'puppeteer-core';

const args = Object.fromEntries(process.argv.slice(2).join(' ').split(/\s*--/).filter(Boolean).map(part => {
  const i = part.indexOf(' ');
  return i < 0 ? [part, true] : [part.slice(0, i), part.slice(i + 1).trim()];
}));
const [width, height] = String(args.size ?? '1280x800').split('x').map(Number);
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--hide-scrollbars', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
try {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: Number(args.scale ?? 1), hasTouch: !!args.touch, isMobile: !!args.touch });
  page.on('console', msg => { if (['error', 'warning'].includes(msg.type())) console.log(`[${msg.type()}] ${msg.text()}`); });
  page.on('pageerror', err => console.log('[pageerror] ' + err.message));
  page.on('response', res => { if (res.status() >= 400) console.log(`[${res.status()}] ${res.url()}`); });
  page.on('requestfailed', req => console.log(`[failed] ${req.url()} ${req.failure()?.errorText ?? ''}`));
  await page.goto(String(args.url), { waitUntil: 'networkidle2', timeout: 30000 });
  const sleep = ms => new Promise(ok => setTimeout(ok, ms));
  await sleep(Number(args.wait ?? 1200));
  for (const [kind, a, b, c, d] of args.steps ? JSON.parse(String(args.steps)) : []) {
    if (kind === 'click') await page.click(a);
    else if (kind === 'tap') await page.mouse.click(a, b);
    else if (kind === 'wheel') { await page.mouse.move(a, b); await page.mouse.wheel({ deltaY: c }); }
    else if (kind === 'drag') {
      await page.mouse.move(a, b);
      await page.mouse.down();
      await page.mouse.move(c, d, { steps: 12 });
      await page.mouse.up();
    }
    else if (kind === 'type') await page.type(a, b);
    else if (kind === 'press') await page.keyboard.press(a);
    else if (kind === 'wait') await sleep(a);
    else if (kind === 'eval') console.log('[eval] ' + JSON.stringify(await page.evaluate(a)));
    else if (kind === 'shot') await page.screenshot({ path: a });
    else throw new Error('unknown step ' + kind);
  }
  if (args.out) await page.screenshot({ path: String(args.out) });
} finally {
  await browser.close();
}
