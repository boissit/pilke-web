/**
 * Who publishes the site, as schema.org JSON-LD, for the front page's head.
 *
 * The company and its address are the ones the terms of use and the privacy
 * statement name (`src/content/legal/`), and change with them. The app itself is
 * left out on purpose: a `MobileApplication` is worth giving a search engine once the
 * site links to the App Store and Google Play, and it does not yet.
 */
import { contactEmail } from './contact';
import type { Lang } from '../i18n/ui';

export function siteStructuredData(lang: Lang, site: URL, description: string): object[] {
  const home = new URL(lang === 'fi' ? '/' : '/en', site).href;
  const organization = {
    '@type': 'Organization',
    '@id': new URL('/#organization', site).href,
    name: 'Perhosia vatsassa Oy',
    legalName: 'Perhosia vatsassa Oy',
    url: new URL('/', site).href,
    logo: new URL('/apple-touch-icon.png', site).href,
    email: contactEmail,
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Hämeentie 8',
      postalCode: '00530',
      addressLocality: 'Helsinki',
      addressCountry: 'FI',
    },
    brand: { '@type': 'Brand', name: 'Pilke' },
  };

  return [
    {
      '@context': 'https://schema.org',
      '@graph': [
        organization,
        {
          '@type': 'WebSite',
          '@id': new URL(lang === 'fi' ? '/#website' : '/en#website', site).href,
          name: 'Pilke',
          url: home,
          description,
          inLanguage: lang,
          publisher: { '@id': organization['@id'] },
        },
      ],
    },
  ];
}
