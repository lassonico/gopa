export const SITE_NAME = 'GoPalermo';
export const SITE_URL = (process.env.SITE_URL || 'https://app.domipalermo.com').replace(/\/+$/, '');
export const LANDING_URL = (process.env.LANDING_URL || 'https://domipalermo.com').replace(/\/+$/, '');
export const DEFAULT_DESCRIPTION =
  'Pide comida, tiendas y servicios a domicilio en Palermo y Neiva. GoPalermo te conecta con los mejores comercios de tu ciudad.';

export function requestOrigin(request) {
  const url = new URL(request.url);
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || url.host;
  const proto = request.headers.get('x-forwarded-proto') || url.protocol.replace(':', '');
  return `${proto}://${host}`.replace(/\/+$/, '');
}

export function isLandingHost(request) {
  const host = new URL(requestOrigin(request)).host;
  return host === 'domipalermo.com' || host === 'www.domipalermo.com';
}

export function absoluteUrl(origin, path = '/') {
  const base = (origin || SITE_URL).replace(/\/+$/, '');
  if (!path || path === '/') return `${base}/`;
  return `${base}/${String(path).replace(/^\/+/, '')}`;
}

export function organizationJsonLd(origin) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    alternateName: ['Go Palermo', 'DomiPalermo'],
    url: absoluteUrl(origin, '/'),
    logo: absoluteUrl(origin, '/logoGoPa.png'),
    sameAs: [],
    areaServed: [
      { '@type': 'City', name: 'Palermo' },
      { '@type': 'City', name: 'Neiva' },
    ],
  };
}

export function websiteJsonLd(origin) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    alternateName: ['Go Palermo', 'DomiPalermo'],
    url: absoluteUrl(origin, '/'),
    inLanguage: 'es-CO',
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${absoluteUrl(origin, '/comercios')}?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

function resolveImage(origin, image) {
  if (!image) return absoluteUrl(origin, '/logoGoPa.png');
  if (/^https?:\/\//i.test(image)) return image;
  return absoluteUrl(origin, image);
}

export function pageMeta({ origin, title, description, path = '/', image, type = 'website', jsonLd = [] }) {
  const url = absoluteUrl(origin, path);
  const img = resolveImage(origin, image);

  return [
    { title },
    { name: 'description', content: description },
    { property: 'og:type', content: type },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:url', content: url },
    { property: 'og:image', content: img },
    { name: 'twitter:title', content: title },
    { name: 'twitter:description', content: description },
    { name: 'twitter:image', content: img },
    { tagName: 'link', rel: 'canonical', href: url },
    ...jsonLd.map((obj) => ({ 'script:ld+json': obj })),
  ];
}

export function itemListJsonLd(origin, items = [], name, basePath) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    numberOfItems: items.length,
    itemListElement: items.slice(0, 30).map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item?.nombreNegocio || item?.nombre || '',
      url: absoluteUrl(origin, `${basePath}/${item?.id}`),
    })),
  };
}

export function localBusinessJsonLd(origin, comercio, path) {
  const rating = parseFloat(comercio?.calificacionPromedio || 0);
  const address = comercio?.direccion
    ? {
        '@type': 'PostalAddress',
        streetAddress: comercio.direccion,
        addressLocality: comercio.ciudad || 'Palermo',
        addressRegion: 'Huila',
        addressCountry: 'CO',
      }
    : undefined;

  const data = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: comercio?.nombreNegocio || SITE_NAME,
    url: absoluteUrl(origin, path),
    image: resolveImage(origin, comercio?.fachada || comercio?.logo),
    description: comercio?.descripcion || undefined,
    servesCuisine: comercio?.categoria || undefined,
    priceRange: comercio?.rangoPrecio || undefined,
    address,
  };

  if (rating > 0) {
    data.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: rating,
      bestRating: 5,
      worstRating: 1,
      reviewCount: Number(comercio?.numeroCalificaciones || comercio?.totalCalificaciones || 1),
    };
  }

  return data;
}

export function serviceJsonLd(origin, servicio, path) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: servicio?.servicio || servicio?.nombre || 'Servicio',
    serviceType: servicio?.servicio || undefined,
    description: servicio?.descripcion || undefined,
    url: absoluteUrl(origin, path),
    provider: {
      '@type': 'LocalBusiness',
      name: servicio?.nombre || SITE_NAME,
      image: resolveImage(origin, servicio?.logo || servicio?.imagen),
      areaServed: ['Palermo', 'Neiva'],
    },
  };
}

export function breadcrumbJsonLd(origin, items = []) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(origin, item.path),
    })),
  };
}
