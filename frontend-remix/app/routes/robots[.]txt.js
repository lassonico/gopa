export async function loader({ request }) {
  const origin = process.env.SITE_URL || new URL(request.url).origin;
  const body = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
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
  ].join('\n');

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
