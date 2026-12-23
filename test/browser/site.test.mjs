// Opens the built site in Chromium. Run "npm run build" first.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from '../../scripts/serve.mjs';

const dir = process.env.OUT_DIR ?? fileURLToPath(new URL('../../_site', import.meta.url));
const pages = existsSync(dir) ? readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('index.html')).map((f) => f.slice(0, -'index.html'.length)).sort() : [];
let site;
let browser;

before(async () => {
  assert.equal(pages.length, 18, 'run "npm run build" first');
  site = await serve({ dir });
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  site?.close();
});

for (const width of [390, 1280])
  for (const colorScheme of ['light', 'dark'])
    test(`every page at ${width} px, ${colorScheme}: no console errors, no outside requests, no sideways scroll, no broken images`, { timeout: 120000 }, async () => {
      const context = await browser.newContext({ viewport: { width, height: 844 }, colorScheme });
      const page = await context.newPage();
      const problems = [];
      page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(`${m.type()}: ${m.text()}`));
      page.on('pageerror', (e) => problems.push(`exception: ${e.message}`));
      page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
      page.on('request', (r) => !r.url().startsWith(site.url) && problems.push(`outside request: ${r.url()}`));
      for (const path of pages) {
        await page.goto(site.url + path, { waitUntil: 'load' });
        const found = await page.evaluate(async () => {
          const list = [];
          const overflow = document.documentElement.scrollWidth - innerWidth;
          if (overflow > 0) list.push(`${overflow} px wider than the screen`);
          for (const image of document.images) {
            image.loading = 'eager';
            await image.decode().catch(() => list.push(`broken image ${image.src}`));
          }
          await document.fonts.ready;
          for (const font of ['16px Inter', '800 16px Manrope']) if (!document.fonts.check(font)) list.push(`no font ${font}`);
          return list;
        });
        problems.push(...found.map((p) => `${path}: ${p}`));
      }
      assert.deepEqual(problems, []);
      await context.close();
    });

test('language links keep the page, and a phone always shows one WhatsApp button', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(`${site.url}prices/`);
  for (const lang of ['ru', 'id']) {
    await page.click(`.langs [hreflang="${lang}"]`);
    assert.equal(page.url(), `${site.url}${lang}/prices/`);
  }
  await page.click('.langs [hreflang="en"]');
  assert.equal(page.url(), `${site.url}prices/`);
  for (const path of pages) {
    await page.goto(site.url + path);
    assert.equal(await page.locator('.button[href^="https://wa.me/"]:visible').count(), 1, path);
    const box = await page.locator('.cta .button').boundingBox();
    assert.ok(box.y + box.height <= 844 && box.height >= 44, `${path}: the button is not on the first screen`);
  }
  await context.close();
});

test('an unknown address inside a folder still gets a working 404 page', async () => {
  const page = await browser.newPage();
  const response = await page.goto(`${site.url}ru/no/such/page/`);
  assert.equal(response.status(), 404);
  assert.equal(await page.locator('main a').count(), 3);
  await page.click('main [lang="ru"] a');
  assert.equal(page.url(), `${site.url}ru/`);
  await page.close();
});

test('text contrast is at least 4.5', () => {
  const css = readFileSync(new URL('../../site/styles.css', import.meta.url), 'utf8');
  const c = { white: '#ffffff', ...Object.fromEntries([...css.matchAll(/--([\w-]+): (#\w{6})/g)].map((m) => [m[1], m[2]])) };
  const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const [a, b] of [['ink', 'bg'], ['ink', 'teal-soft'], ['ink', 'orange-soft'], ['muted', 'bg'], ['muted', 'surface'], ['teal', 'bg'], ['teal', 'surface'], ['teal', 'teal-soft'], ['white', 'button'], ['button', 'surface']]) {
    const [hi, lo] = [luminance(c[a]), luminance(c[b])].sort((x, y) => y - x);
    const ratio = (hi + 0.05) / (lo + 0.05);
    assert.ok(ratio >= 4.5, `${a} on ${b}: ${ratio.toFixed(2)}`);
  }
});
