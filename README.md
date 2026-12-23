<p align="center">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.webp">
<img src="assets/banner-light.webp" alt="TRAST. Laundry in Bali with free pickup and delivery. Washed, ironed and folded in 24 hours." width="100%">
</picture>
</p>

<p align="center"><a href="https://abubnovth.github.io/trastlaundry/"><b>English</b></a> · <a href="https://abubnovth.github.io/trastlaundry/ru/"><b>Русский</b></a> · <a href="https://abubnovth.github.io/trastlaundry/id/"><b>Bahasa Indonesia</b></a></p>

This is the code of a small website for TRAST, a laundry in Bali. The full website is [trastlaundry.com](https://trastlaundry.com/).

<p align="center"><a href="https://abubnovth.github.io/trastlaundry/"><img src="assets/site.webp" alt="The home page on a computer and the Russian price page on a phone" width="100%"></a></p>

## What TRAST does

| | Price |
|---|---|
| Clothes, bed linen, towels, curtains | 100,000 IDR per kg |
| Express, from 3 hours | 200,000 IDR per kg |
| Shoes | 150,000 IDR per pair |
| Helmet | 150,000 IDR |
| Bags, backpacks, rugs, soft toys, wedding dresses | after inspection |

The price per kilo covers stain removal, bleaching, dry cleaning, ironing, folding, pickup and delivery. A regular order takes 24 hours, dry cleaning 2 days. The minimum order is 300,000 IDR, and there is no prepayment. If a stain does not come out, cleaning that item is free.

Couriers cover the whole of Bali from 08:00 to 22:00. [Order on WhatsApp](https://wa.me/628133917634?text=Hi%20TRAST!%20I%20saw%20your%20GitHub%20page%20and%20want%20to%20book%20a%20pickup.) in English, Russian or Indonesian.

Spilled something just now? Our [stain guide](https://github.com/abubnovth/bali-stain-guide) says what to do first, with a source for every tip.

## Run it locally

You need Node.js 22 or newer.

```sh
npm ci
npm run build
npm run serve
```

Open http://localhost:4173/trastlaundry/. The path is the same as on GitHub Pages.

## Change something

| What | Where |
|---|---|
| Prices, hours, phone number, areas | `content/facts.mjs` |
| Texts | `content/en.mjs`, `content/ru.mjs`, `content/id.mjs` |
| Reviews and their translations | `content/quotes.mjs` |
| Colours and layout | `site/styles.css` |

A price changed in `facts.mjs` changes on every page. The worked examples in `prices.sections` and the table above are written by hand, so check them too.

Run `npm test` after an edit. For the check in a real browser, run `npx playwright install chromium` once and then `npm run test:browser`. `npm run media` redraws the pictures in this README.

A push to `main` builds the site and publishes it. The pages are plain HTML without scripts, analytics or requests to other servers.

## Licence

The code is under the [MIT License](LICENSE). The TRAST name, logo and photos are not, and neither are the customer reviews. The fonts, Inter and Manrope, come under the SIL Open Font License.
