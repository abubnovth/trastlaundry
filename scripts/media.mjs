// Draws the README banners, the README screenshot and the image for link previews. Needs Chromium: npx playwright install chromium
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { serve } from './serve.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
mkdirSync(`${root}assets`, { recursive: true });
const inline = (file, type) => `data:${type};base64,${readFileSync(`${root}site/${file}`).toString('base64')}`;
const FONT = inline('fonts/manrope-latin.woff2', 'font/woff2');
const LOGO = inline('icon-192.png', 'image/png');
const COURIER = inline('img/courier-900.webp', 'image/webp');

const THEMES = {
  light: { ink: '#202124', muted: '#5f6673', bg: 'radial-gradient(60% 120% at 0 0, #d8f7f6, transparent), radial-gradient(60% 120% at 100% 0, #ffe6d2, transparent), #fff' },
  dark: { ink: '#fff', muted: '#c3c8d0', bg: 'radial-gradient(60% 120% at 0 0, #00514f, transparent), radial-gradient(60% 130% at 100% 0, #7a3206, transparent), #1b1d21' },
};

const picture = ({ width, height, theme, radius, title, text, courier }) => `<!doctype html><style>
@font-face { font-family: Manrope; font-weight: 200 800; src: url(${FONT}); }
* { margin: 0; box-sizing: border-box; }
body { width: ${width}px; height: ${height}px; position: relative; overflow: hidden; border-radius: ${radius}px; background: ${THEMES[theme].bg}; color: ${THEMES[theme].ink}; font-family: Manrope; }
div { position: absolute; left: 6%; top: 0; bottom: 0; width: ${text}; display: flex; flex-direction: column; justify-content: center; gap: ${title * 0.3}px; }
p { font-size: ${title * 0.36}px; font-weight: 600; line-height: 1.4; color: ${THEMES[theme].muted}; }
h1 { display: flex; align-items: center; gap: ${title * 0.25}px; font-size: ${title}px; font-weight: 800; line-height: 1; letter-spacing: -.03em; }
h1 img { width: ${title * 1.15}px; }
.courier { position: absolute; right: 5%; bottom: 0; height: ${courier}px; }
</style><div><h1><img src="${LOGO}">TRAST</h1><p>Laundry in Bali with free pickup and delivery. Washed, ironed and folded in 24 hours.</p></div><img class="courier" src="${COURIER}">`;

const browser = await chromium.launch();
async function draw(options) {
  const page = await browser.newPage({ viewport: options, deviceScaleFactor: options.scale });
  await page.setContent(picture(options));
  await page.evaluate(() => Promise.all([document.fonts.load('800 40px Manrope'), ...[...document.images].map((i) => i.decode())]));
  const image = await page.screenshot({ omitBackground: true });
  await page.close();
  return sharp(image);
}
for (const theme of Object.keys(THEMES))
  await (await draw({ width: 1280, height: 420, scale: 1.5, theme, radius: 24, title: 84, text: '52%', courier: 396 })).webp({ quality: 86 }).toFile(`${root}assets/banner-${theme}.webp`);
await (await draw({ width: 1200, height: 630, scale: 1, theme: 'light', radius: 0, title: 92, text: '42%', courier: 500 })).flatten({ background: '#fff' }).png({ palette: true, colours: 256 }).toFile(`${root}site/social.png`);

// The screenshot: a wide window with a phone in front of it.
const site = await serve();
async function shot(path, width, height, scale) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  await page.goto(site.url + path, { waitUntil: 'networkidle' });
  const image = await page.screenshot();
  await page.close();
  return image;
}
const framed = async (image, width, height, radius) => {
  const shape = (extra) => Buffer.from(`<svg width="${width}" height="${height}"><rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="${radius}" ${extra}/></svg>`);
  return sharp(await sharp(image).resize(width, height).composite([{ input: shape('fill="#fff"'), blend: 'dest-in' }]).png().toBuffer())
    .composite([{ input: shape('fill="none" stroke="#8b929c" stroke-width="2"') }])
    .png()
    .toBuffer();
};
const wide = await framed(await shot('', 1280, 760, 1.25), 1600, 950, 20);
const phone = await framed(await shot('ru/prices/', 390, 800, 1), 390, 800, 32);
await sharp({ create: { width: 1700, height: 1060, channels: 4, background: '#0000' } })
  .composite([{ input: wide, left: 0, top: 0 }, { input: phone, left: 1300, top: 250 }])
  .webp({ quality: 86 })
  .toFile(`${root}assets/site.webp`);

site.close();
await browser.close();
console.log('assets/banner-light.webp, assets/banner-dark.webp, assets/site.webp, site/social.png');
