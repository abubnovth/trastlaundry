// Structured data. The rating stays out of it: https://developers.google.com/search/docs/appearance/structured-data/review-snippet
import { MAIN_SITE, PHONE, PRICES } from '../content/facts.mjs';

const UNITS = [
  [PRICES.kg, { unitCode: 'KGM' }],
  [PRICES.express, { unitCode: 'KGM' }],
  [PRICES.shoes, { unitCode: 'PR' }],
  [PRICES.helmet, { unitCode: 'C62' }],
];

export function pageData({ lang, page, title, description, base, home, url, crumbs, questions, offers }) {
  const business = {
    '@type': 'DryCleaningOrLaundry',
    '@id': `${MAIN_SITE}#business`,
    name: 'TRAST Laundry',
    url: MAIN_SITE,
    telephone: PHONE,
    image: `${base}social.png`,
    logo: `${base}icon-192.png`,
    areaServed: { '@type': 'Place', name: 'Bali, Indonesia' },
  };
  if (offers.length)
    business.makesOffer = UNITS.map(([price, unit], i) => ({
      '@type': 'Offer',
      itemOffered: { '@type': 'Service', name: offers[i][0] },
      priceSpecification: { '@type': 'UnitPriceSpecification', price, priceCurrency: 'IDR', ...unit },
    }));
  const graph = [
    { '@type': 'WebSite', '@id': `${base}#website`, url: base, name: 'TRAST Laundry Bali', inLanguage: ['en', 'ru', 'id'], publisher: { '@id': business['@id'] } },
    { '@type': page === 'faq' ? 'FAQPage' : 'WebPage', '@id': `${url}#page`, url, name: title, description, inLanguage: lang, isPartOf: { '@id': `${base}#website` }, about: { '@id': business['@id'] } },
    business,
  ];
  if (questions.length) graph[1].mainEntity = questions.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } }));
  if (page !== 'home')
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [home, url].map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: crumbs[i], item })),
    });
  return { '@context': 'https://schema.org', '@graph': graph };
}
