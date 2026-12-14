import { LANDING_URL, isLandingHost, requestOrigin } from '../lib/seo';

export async function loader({ request }) {
  const landing = isLandingHost(request);
  const origin = landing ? LANDING_URL : requestOrigin(request);
  const lines = landing
    ? [
        'User-agent: *',
        'Allow: /',
        '',
        `Sitemap: ${origin}/sitemap.xml`,
        '',
      ]
    : [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        'Disallow: /inicio',
        'Disallow: /login',
        'Disallow: /register',
        'Disallow: /olvide-password',
        'Disallow: /reset-password',
        'Disallow: /carrito',
        'Disallow: /pedidos',
        'Disallow: /perfil',
        'Disallow: /notificaciones',
        'Disallow: /favoritos',
        'Disallow: /promociones',
        'Disallow: /pago-exitoso',
        '',
        `Sitemap: ${origin}/sitemap.xml`,
        '',
      ];

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
