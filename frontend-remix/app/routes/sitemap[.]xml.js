import { apiGetSafe, asArray } from '../lib/api.server';

function escapeXml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function loader({ request }) {
  const origin = (process.env.SITE_URL || new URL(request.url).origin).replace(/\/+$/, '');
  const [comercios, servicios, categorias] = await Promise.all([
    apiGetSafe('/comercios'),
    apiGetSafe('/servicios'),
    apiGetSafe('/categorias'),
  ]);

  const staticPaths = [
    '/',
    '/comercios',
    '/comercios-neiva',
    '/tiendas',
    '/dominicales',
    '/servicios',
    '/solicitar-registro',
    '/registrar-servicio',
    '/registrar-domiciliario',
    '/politica-datos',
    '/terminos-condiciones',
  ];

  const urls = [];

  for (const path of staticPaths) {
    urls.push({ loc: `${origin}${path}`, priority: path === '/' ? '1.0' : '0.8' });
  }

  for (const item of asArray(comercios)) {
    if (!item?.id) continue;
    urls.push({ loc: `${origin}/comercios/${item.id}`, priority: '0.7' });
  }

  for (const item of asArray(servicios)) {
    if (!item?.id || item.activo === 'false') continue;
    urls.push({ loc: `${origin}/servicios/${item.id}`, priority: '0.6' });
  }

  for (const item of asArray(categorias)) {
    const name = item?.nombre || item?.nombreCategoria;
    if (!name) continue;
    urls.push({ loc: `${origin}/comercios?categoria=${encodeURIComponent(name)}`, priority: '0.5' });
  }

  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((u) => `  <url><loc>${escapeXml(u.loc)}</loc><priority>${u.priority}</priority></url>`),
    '</urlset>',
  ].join('\n');

  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
