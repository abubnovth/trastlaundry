import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { HOME_QUOTES, QUOTES } from '../content/quotes.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const SITE = 'https://example.github.io/trastlaundry/';
const vocabulary = JSON.parse(readFileSync(join(root, 'test/fixtures/schemaorg-subset.json'), 'utf8')).types;
let dir;

const pages = () => readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('index.html'));
const read = (f) => readFileSync(join(dir, f), 'utf8');
const urlOf = (f) => SITE + f.replace(/index\.html$/, '');
const langOf = (f) => f.match(/^(ru|id)\//)?.[1] ?? 'en';
const plain = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/[\s ]+/g, ' ');

before(() => {
  dir = mkdtempSync(join(tmpdir(), 'site-'));
  execFileSync(process.execPath, [join(root, 'scripts/build.mjs')], { env: { ...process.env, SITE_URL: SITE, OUT_DIR: dir } });
});
after(() => rmSync(dir, { recursive: true, force: true }));

test('six pages in three languages', () => {
  const expected = ['', 'ru/', 'id/'].flatMap((l) => ['', 'services/', 'prices/', 'areas/', 'reviews/', 'faq/'].map((p) => `${l}${p}index.html`));
  assert.deepEqual(pages().sort(), expected.sort());
});

test('title, description, canonical and hreflang are right and unique', () => {
  const seen = new Set();
  for (const f of pages()) {
    const html = read(f);
    const title = html.match(/<title>(.+?)<\/title>/)[1];
    const description = html.match(/<meta name="description" content="([^"]+)"/)[1];
    for (const text of [title, description]) {
      assert.ok(!seen.has(text), `repeated: ${text}`);
      seen.add(text);
    }
    assert.ok(title.length >= 30 && title.length <= 60, `${f}: title ${title.length}`);
    assert.ok(description.length >= 110 && description.length <= 165, `${f}: description ${description.length}`);
    assert.equal(html.match(/<html lang="(\w+)"/)[1], langOf(f));
    assert.equal(html.match(/<link rel="canonical" href="([^"]+)"/)[1], urlOf(f));
    const alternates = Object.fromEntries([...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map((m) => [m[1], m[2]]));
    const path = f.replace(/^(ru|id)\//, '').replace(/index\.html$/, '');
    assert.deepEqual(alternates, { en: `${SITE}${path}`, ru: `${SITE}ru/${path}`, id: `${SITE}id/${path}`, 'x-default': `${SITE}${path}` });
    assert.equal(html.match(/<h1/g).length, 1);
  }
});

test('every internal link and file exists, and nothing starts from the domain root', () => {
  for (const f of pages())
    for (const [, value] of read(f).matchAll(/(?:href|src|srcset)="([^"]+)"/g))
      for (const link of value.startsWith('#') ? [] : value.split(', ').map((v) => v.split(' ')[0])) {
        if (/^https:/.test(link) && !link.startsWith(SITE)) continue;
        assert.ok(!link.startsWith('/'), `${f}: ${link}`);
        const path = new URL(link, urlOf(f)).href.slice(SITE.length).split('?')[0];
        assert.ok(existsSync(join(dir, path === '' || path.endsWith('/') ? `${path}index.html` : path)), `${f}: ${link}`);
      }
});

test('links lead only to WhatsApp, the main site and the stain guide', () => {
  const hosts = new Set();
  const greetings = { en: 'Hi TRAST!', ru: 'Здравствуйте, TRAST!', id: 'Halo TRAST!' };
  for (const f of [...pages(), '404.html']) {
    const html = read(f);
    for (const [, link] of html.matchAll(/<a [^>]*href="(https:[^"]+)"/g)) {
      const url = new URL(link);
      hosts.add(url.host);
      if (url.host !== 'wa.me') continue;
      assert.equal(url.pathname, '/628133917634');
      assert.ok(url.searchParams.get('text').startsWith(greetings[langOf(f)]), link);
    }
    assert.doesNotMatch(html, /<script(?! type="application\/ld\+json")|<style|style="|<iframe|<form|mailto:|tel:/);
  }
  assert.deepEqual([...hosts].sort(), ['abubnovth.github.io', 'trastlaundry.com', 'wa.me']);
});

test('structured data uses only types and properties known to schema.org, without a rating or an address', () => {
  const check = (node) => {
    if (Array.isArray(node)) return node.forEach(check);
    if (!node || typeof node !== 'object') return;
    if (node['@type']) {
      assert.ok(vocabulary[node['@type']], `unknown type ${node['@type']}`);
      for (const key of Object.keys(node)) if (!key.startsWith('@')) assert.ok(vocabulary[node['@type']].includes(key), `${node['@type']}.${key}`);
    }
    Object.values(node).forEach(check);
  };
  for (const f of pages()) {
    const source = read(f).match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1];
    assert.doesNotMatch(source, /rating|review"|address|geo"|email/i, f);
    const graph = JSON.parse(source)['@graph'];
    check(graph);
    if (f.endsWith('faq/index.html')) {
      const text = plain(read(f));
      const { mainEntity } = graph.find((n) => n['@type'] === 'FAQPage');
      assert.ok(mainEntity.length > 10);
      for (const { name, acceptedAnswer } of mainEntity) for (const s of [name, acceptedAnswer.text]) assert.ok(text.includes(s.replace(/ /g, ' ')), s);
    }
    if (f.endsWith('prices/index.html')) assert.deepEqual(graph.find((n) => n.makesOffer).makesOffer.map((o) => o.priceSpecification.price), [100000, 200000, 150000, 150000]);
  }
});

test('the price pages name every price and the terms', () => {
  const expected = {
    '': ['100,000 IDR per kg', '200,000 IDR per kg', '150,000 IDR per pair', '300,000 IDR', 'After inspection', 'no prepayment'],
    'ru/': ['100 000 IDR за кг', '200 000 IDR за кг', '150 000 IDR за пару', '300 000 IDR', 'После осмотра', 'Предоплаты нет'],
    'id/': ['Rp100.000 per kg', 'Rp200.000 per kg', 'Rp150.000 per pasang', 'Rp300.000', 'Setelah dicek', 'Tidak ada bayar di muka'],
  };
  for (const [lang, list] of Object.entries(expected)) {
    const text = plain(read(`${lang}prices/index.html`));
    for (const s of list) assert.ok(text.includes(s), `${lang}: ${s}`);
  }
});

test('reviews are quoted in full with a name, and a translation is labelled', () => {
  const label = { en: 'Translated from', ru: 'Перевод с', id: 'Diterjemahkan dari' };
  assert.equal(QUOTES.length, 12);
  for (const [lang, prefix] of Object.entries({ en: '', ru: 'ru/', id: 'id/' })) {
    const html = read(`${prefix}reviews/index.html`);
    const text = plain(html);
    for (const q of QUOTES) for (const s of [q.name, q.text, q.lang === lang ? '' : q[lang]]) assert.ok(text.includes(s), `${lang}: ${s}`);
    assert.equal(html.split(label[lang]).length - 1, QUOTES.filter((q) => q.lang !== lang).length);
    assert.match(text, /4[.,]9 .*47 .*2026/);
    assert.ok(HOME_QUOTES[lang].every((key) => QUOTES.some((q) => q.key === key)));
  }
});

test('sitemap lists every page', () => {
  const urls = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(urls.sort(), pages().map(urlOf).sort());
});
