// Builds the static site into _site/. Set SITE_URL to override the address from site.config.json.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import en from '../content/en.mjs';
import { AREAS, HOURS, MAIN_SITE, PHONE, PRICES, STAIN_GUIDE } from '../content/facts.mjs';
import id from '../content/id.mjs';
import { HOME_QUOTES, QUOTES } from '../content/quotes.mjs';
import ru from '../content/ru.mjs';
import { pageData } from './jsonld.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = process.env.OUT_DIR ?? join(root, '_site');
const config = JSON.parse(readFileSync(join(root, 'site.config.json'), 'utf8'));
const base = `${(process.env.SITE_URL || config.siteUrl).replace(/\/+$/, '')}/`;
const basePath = new URL(base).pathname;

const NBSP = '\u00a0';
const grouped = (n, separator) => String(n).replace(/\B(?=(\d{3})+$)/g, separator);
const MONEY = {
  en: (n) => `${grouped(n, ',')}${NBSP}IDR`,
  ru: (n) => `${grouped(n, NBSP)}${NBSP}IDR`,
  id: (n) => `Rp${grouped(n, '.')}`,
};
const LANGS = Object.keys(MONEY);
const TEXT = Object.fromEntries(
  Object.entries({ en, ru, id }).map(([lang, text]) => [lang, text({ ...Object.fromEntries(Object.entries(PRICES).map(([k, n]) => [k, MONEY[lang](n)])), sum: MONEY[lang], hours: HOURS })]),
);
const PAGES = ['home', 'services', 'prices', 'areas', 'reviews', 'faq'];
const pathOf = (page) => (page === 'home' ? '' : `${page}/`);
const prefix = (lang) => (lang === 'en' ? '' : `${lang}/`);
const waUrl = (lang) => `https://wa.me/${PHONE.replace(/\D/g, '')}?text=${encodeURIComponent(TEXT[lang].wa.text)}`;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

rmSync(out, { recursive: true, force: true });
cpSync(join(root, 'site'), out, { recursive: true });
const write = (path, text) => {
  mkdirSync(dirname(join(out, path)), { recursive: true });
  writeFileSync(join(out, path), text);
};
const CSS = `styles.css?v=${createHash('sha256').update(readFileSync(join(out, 'styles.css'))).digest('hex').slice(0, 10)}`;
const CSP = "default-src 'none'; style-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'";

/** Helpers bound to one page: the language and the way up to the site root. */
function tools(lang, up) {
  const href = (page) => (page === 'guide' ? STAIN_GUIDE : `${up}${prefix(lang)}${pathOf(page)}` || './');
  // Short Russian prepositions stay on the same line as the next word.
  const text = (s) => {
    const safe = esc(s);
    return lang === 'ru' ? safe.replace(/(?<![а-яё])([а-яё]{1,2}) (?=\S)/gi, `$1${NBSP}`) : safe;
  };
  const rich = (s) => text(s).replace(/\[([^\]]+)\]\((\w+)\)/g, (_, label, page) => `<a href="${href(page)}">${label}</a>`);
  const paragraphs = (list) => list.map((p) => `<p>${rich(p)}</p>`).join('\n');
  return { href, text, rich, paragraphs };
}

function layout({ lang, page, title, description, data, body, absolute = false }) {
  const t = TEXT[lang];
  const path = page ? pathOf(page) : '';
  const up = absolute ? basePath : '../'.repeat(`${prefix(lang)}${path}`.split('/').length - 1) || './';
  const h = tools(lang, up);
  const url = (l) => `${base}${prefix(l)}${path}`;
  const links = PAGES.slice(1).map((p) => `<a href="${h.href(p)}"${p === page ? ' aria-current="page"' : ''}>${t.nav[p]}</a>`).join('\n');
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<title>${esc(title)}</title>
${
  page
    ? `<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url(lang)}">
${LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${url(l)}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${url('en')}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url(lang)}">
<meta property="og:locale" content="${t.locale}">
<meta property="og:image" content="${base}social.png">`
    : '<meta name="robots" content="noindex">'
}
<meta name="theme-color" content="#ffffff">
<link rel="icon" href="${up}icon-32.png" sizes="32x32" type="image/png">
<link rel="icon" href="${up}icon-192.png" sizes="192x192" type="image/png">
<link rel="apple-touch-icon" href="${up}icon-180.png">
<link rel="preload" href="${up}fonts/manrope-${lang === 'ru' ? 'cyrillic' : 'latin'}.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${up}${CSS}">
${data ? `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>\n` : ''}</head>
<body>
<a class="skip" href="#main">${t.skip}</a>
<header class="top">
<div class="wrap">
<a class="brand" href="${h.href('home')}"><img src="${up}img/logo.webp" width="40" height="40" alt=""><span><b>TRAST</b> Laundry Bali</span></a>
<nav class="pages" aria-label="${t.menu}">
${links}
</nav>
${page ? `<nav class="langs" aria-label="${t.langs}">${LANGS.map((l) => `<a href="${up}${prefix(l)}${path}" hreflang="${l}" lang="${l}" title="${TEXT[l].name}"${l === lang ? ' aria-current="page"' : ''}>${l.toUpperCase()}</a>`).join('')}</nav>` : ''}
<a class="button small" href="${waUrl(lang)}">${t.wa.short}</a>
</div>
</header>
<main id="main">
${body(h, up)}
${
  page
    ? `<section class="closing wrap" aria-labelledby="closing">
<h2 id="closing">${h.text(t.closing.title)}</h2>
<p>${h.text(t.closing.text)}</p>
</section>
<p class="cta"><a class="button" href="${waUrl(lang)}">${t.wa.button}</a></p>`
    : ''
}
</main>
<footer>
<div class="wrap">
<p>${h.text(t.footer.note)}</p>
<p><a href="${waUrl(lang)}">WhatsApp ${PHONE.replace(/ /g, NBSP)}</a></p>
<p>${t.footer.main}: <a href="${MAIN_SITE}">${new URL(MAIN_SITE).host}</a></p>
</div>
</footer>
</body>
</html>
`;
}

const intro = (h, p) => `<div class="intro"><div class="wrap">
<h1>${h.text(p.h1)}</h1>
<p class="lead">${h.text(p.answer)}</p>
</div></div>`;

const question = (h, s, extra = '') => `<section aria-labelledby="${s.id}">
<h2 id="${s.id}">${h.text(s.q)}</h2>
${h.paragraphs(s.a)}${extra}
</section>`;

function ticket(h, { title, rows, total, free }) {
  const row = ([name, price, unit], cls = '') =>
    `<div${cls}><dt>${h.text(name)}</dt><dd>${/\d/.test(price) ? `<b>${price}</b>` : `<span>${h.text(price)}</span>`}${unit ? ` <small>${unit}</small>` : ''}</dd></div>`;
  return `<section class="ticket" aria-labelledby="ticket">
<h2 id="ticket">${title}</h2>
<dl>
${rows.map((r) => row(r)).join('\n')}
${row(total, ' class="total"')}
${row(free)}
</dl>
</section>`;
}

function quote(lang, { name, lang: original, text, ...translations }) {
  const t = TEXT[lang].reviews;
  return `<figure class="quote">
<blockquote lang="${original}"><p>${esc(text)}</p></blockquote>
${original === lang ? '' : `<div class="translation"><p class="label">${t.translated[original]}</p><p>${esc(translations[lang])}</p></div>\n`}<figcaption><b>${esc(name)}</b> <span>${t.source}</span></figcaption>
</figure>`;
}

const photo = (up, name, alt) => {
  const sizes = { sorting: [885, 825], shoes: [386, 530], inspection: [381, 440] }[name];
  const large = existsSync(join(out, `img/${name}-900.webp`));
  return `<img class="${large ? 'cutout' : 'photo'}" src="${up}img/${name}${large ? '-480' : ''}.webp"${large ? ` srcset="${up}img/${name}-480.webp 480w, ${up}img/${name}-900.webp ${sizes[0]}w" sizes="(min-width: 900px) 340px, 80vw"` : ''} width="${sizes[0]}" height="${sizes[1]}" alt="${esc(alt)}" loading="lazy">`;
};

const BODY = {
  home: (t, lang) => (h, up) => `<div class="hero"><div class="wrap">
<div>
<h1>${h.text(t.home.h1)}</h1>
<p class="lead">${h.text(t.home.lead)}</p>
<p class="actions"><a class="button wide-only" href="${waUrl(lang)}">${t.wa.button}</a> <a class="button plain" href="${h.href('prices')}">${t.home.second}</a></p>
</div>
<img src="${up}img/courier-480.webp" srcset="${up}img/courier-480.webp 480w, ${up}img/courier-900.webp 816w" sizes="(min-width: 900px) 500px, 80vw" width="816" height="833" alt="${esc(t.home.alt)}" fetchpriority="high">
</div></div>
<div class="wrap split">
${ticket(h, t.priceList)}
<div class="text">
${t.home.sections.map((s) => question(h, s)).join('\n')}
</div>
</div>
<div class="band"><section class="wrap" aria-labelledby="how">
<h2 id="how">${h.text(t.home.steps.q)}</h2>
<p>${h.text(t.home.steps.a)}</p>
<ol class="steps">
${t.home.steps.items.map(([name, text]) => `<li><h3>${h.text(name)}</h3><p>${h.text(text)}</p></li>`).join('\n')}
</ol>
</section></div>
<section class="wrap" aria-labelledby="customers">
<h2 id="customers">${h.text(t.home.reviews.q)}</h2>
<p class="rating">${t.rating}</p>
<div class="quotes three">
${HOME_QUOTES[lang].map((key) => quote(lang, QUOTES.find((q) => q.key === key))).join('\n')}
</div>
<p><a href="${h.href('reviews')}">${t.home.reviews.more}</a></p>
</section>`,

  services: (t) => (h, up) => `${intro(h, t.services)}
<div class="wrap rows">
${t.services.sections
  .map(
    (s) => `<section${s.img ? ' class="with-image"' : ''} aria-labelledby="${s.id}">
<h2 id="${s.id}">${h.text(s.q)}</h2>
<div>
<p class="tag">${h.text(t.services.tags[s.tag])}</p>
${h.paragraphs(s.a)}
</div>${s.img ? `\n${photo(up, s.img, s.alt)}` : ''}
</section>`,
  )
  .join('\n')}
</div>`,

  prices: (t) => (h) => `${intro(h, t.prices)}
<div class="wrap split">
${ticket(h, t.priceList)}
<div class="text">
${t.prices.sections
  .map((s) =>
    question(
      h,
      s,
      s.list
        ? `\n<ul class="checks">\n${s.list.map((i) => `<li>${h.text(i)}</li>`).join('\n')}\n</ul>`
        : s.table
          ? `\n<dl class="examples">\n${s.table.map(([what, cost]) => `<div><dt>${h.text(what)}</dt><dd>${h.text(cost)}</dd></div>`).join('\n')}\n</dl>`
          : '',
    ),
  )
  .join('\n')}
</div>
</div>`,

  areas: (t) => (h) => {
    const name = (n) => h.text(t.areas.names[n] ?? n);
    return `${intro(h, t.areas)}
<section class="wrap" aria-labelledby="list">
<h2 id="list">${h.text(t.areas.listTitle)}</h2>
<div class="areas">
${AREAS.map(
  ({ id: group, items }) => `<section><h3>${h.text(t.areas.groups[group])}</h3>
<ul>
${items.map(([area, places]) => `<li><b>${name(area)}</b>${places ? ` <span>${places.map(name).join(', ')}</span>` : ''}</li>`).join('\n')}
</ul></section>`,
).join('\n')}
</div>
</section>
<div class="wrap grid">
${t.areas.sections.map((s) => question(h, s)).join('\n')}
</div>`;
  },

  reviews: (t, lang) => (h) => `${intro(h, t.reviews)}
<div class="wrap">
<p class="rating">${t.rating}</p>
<div class="quotes">
${QUOTES.map((q) => quote(lang, q)).join('\n')}
</div>
</div>`,

  faq: (t) => (h) => `${intro(h, t.faq)}
<div class="wrap grid">
${t.faq.items.map(([q, a], i) => question(h, { id: `q${i + 1}`, q, a: [a] })).join('\n')}
</div>`,
};

for (const page of PAGES)
  for (const lang of LANGS) {
    const t = TEXT[lang];
    const { title, description } = t[page];
    const home = `${base}${prefix(lang)}`;
    write(
      `${prefix(lang)}${pathOf(page)}index.html`,
      layout({
        lang,
        page,
        title,
        description,
        data: pageData({ lang, page, title, description, base, home, url: `${home}${pathOf(page)}`, crumbs: [t.nav.home, t.nav[page]], questions: page === 'faq' ? t.faq.items : [], offers: page === 'prices' ? t.priceList.rows : [] }),
        body: BODY[page](t, lang),
      }),
    );
  }

write(
  '404.html',
  layout({
    lang: 'en',
    title: TEXT.en.missing.title,
    absolute: true,
    body: (_, up) => `<div class="wrap missing">
${LANGS.map((l, i) => `<section lang="${l}"><h${i ? 2 : 1}>${TEXT[l].missing.title}</h${i ? 2 : 1}><p>${TEXT[l].missing.text} <a href="${up}${prefix(l)}">${TEXT[l].missing.link}</a></p></section>`).join('\n')}
</div>`,
  }),
);

write(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${PAGES.map(pathOf)
  .flatMap((path) =>
    LANGS.map(
      (lang) =>
        `<url><loc>${base}${prefix(lang)}${path}</loc>${LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${base}${prefix(l)}${path}"/>`).join('')}<xhtml:link rel="alternate" hreflang="x-default" href="${base}${path}"/></url>`,
    ),
  )
  .join('\n')}
</urlset>
`,
);

console.log(`${relative(process.cwd(), out) || out}: ${PAGES.length * LANGS.length} pages, ${base}`);
