import { useEffect, useRef, useState } from 'react';
import { json } from '@remix-run/node';
import { useLoaderData } from '@remix-run/react';
import { useAuth } from '../contexts/AuthContext';
import { apiGetSafe, asArray } from '../lib/api.server';
import { absoluteUrl, DEFAULT_DESCRIPTION, organizationJsonLd, websiteJsonLd } from '../lib/seo';
import { esCiudadNeiva } from '../utils/formatTiempo';
import { esComercioTienda } from '../utils/tiendas';
import ComercioCard from '../components/ComercioCard';

const CATEGORIAS = [
  { href: '/comercios', icon: '/icons/consumo.gif', label: 'Consumo' },
  { href: '/tiendas', icon: '/icons/tiendas.gif', label: 'Tiendas' },
  { href: '/comercios-neiva', icon: '/icons/neiva.gif', label: 'Neiva' },
  { href: '/dominicales', icon: '/icons/dominicales.gif', label: 'Dominicales' },
  { href: '/servicios', icon: '/icons/servicios.gif', label: 'Servicios' },
];

function fixImage(url) {
  if (!url) return url;
  const match = String(url).match(/\/d\/([^/]+)/);
  return match ? `https://drive.google.com/thumbnail?id=${match[1]}&sz=w1200` : url;
}

export async function loader({ request }) {
  const [comercios, categorias, promociones, servicios] = await Promise.all([
    apiGetSafe('/comercios'),
    apiGetSafe('/categorias'),
    apiGetSafe('/promociones'),
    apiGetSafe('/servicios'),
  ]);

  return json({
    origin: process.env.SITE_URL || new URL(request.url).origin,
    comercios: asArray(comercios),
    categorias: asArray(categorias),
    promociones: asArray(promociones),
    servicios: asArray(servicios).filter((s) => s.activo !== 'false'),
  });
}

export const meta = ({ data }) => {
  const origin = data?.origin;
  const title = 'GoPalermo — Domicilios en Palermo y Neiva';
  const description = DEFAULT_DESCRIPTION;
  const url = absoluteUrl(origin, '/');

  return [
    { title },
    { name: 'description', content: description },
    { property: 'og:type', content: 'website' },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:url', content: url },
    { property: 'og:image', content: absoluteUrl(origin, '/logoGoPa.png') },
    { name: 'twitter:title', content: title },
    { name: 'twitter:description', content: description },
    { name: 'twitter:image', content: absoluteUrl(origin, '/logoGoPa.png') },
    { tagName: 'link', rel: 'canonical', href: url },
    { 'script:ld+json': organizationJsonLd(origin) },
    { 'script:ld+json': websiteJsonLd(origin) },
  ];
};

export default function Index() {
  const { comercios, categorias, promociones } = useLoaderData();
  const { user } = useAuth();
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const headerScrolledRef = useRef(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      if (!headerScrolledRef.current && y > 56) {
        headerScrolledRef.current = true;
        setHeaderScrolled(true);
      } else if (headerScrolledRef.current && y < 8) {
        headerScrolledRef.current = false;
        setHeaderScrolled(false);
      }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const banners = promociones
    .filter((p) => p.tipo === 'banner' && p.activo === 'true')
    .map((p) => ({ ...p, imagen: fixImage(p.imagen) }));

  const populares = comercios
    .filter((c) => !esCiudadNeiva(c.ciudad) && !esComercioTienda(c, categorias))
    .slice(0, 12);

  return (
    <div className="app-page" style={{ fontFamily: "'Poppins', sans-serif", background: '#f8f9fa' }}>
      <header className={`app-header home-header${headerScrolled ? ' home-header--compact' : ''}`}>
        <div className="home-header-grid">
          <div className="home-header-address home-address-row">
            <div className="home-address-pin">
              <svg aria-hidden="true" style={{ color: '#ffe8b4', display: 'block' }} xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" /></svg>
            </div>
            <div>
              <p className="home-address-label" style={{ fontSize: 10 }}>Entregar en</p>
              <p className="home-address-value" style={{ fontSize: 13, fontWeight: 600, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {mounted && user?.direccion ? user.direccion : 'Completa tu perfil'}
              </p>
            </div>
            <svg className="home-address-chevron" aria-hidden="true" style={{ fontSize: 10 }} xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M6 9l6 6 6-6" /></svg>
          </div>

          <form action="/comercios" method="get" className="home-header-search" style={{ position: 'relative' }}>
            <input
              className="home-search-input"
              type="search"
              name="q"
              placeholder="¿Qué quieres pedir hoy?"
              aria-label="Buscar productos y comercios"
              style={{
                width: '100%', padding: '12px 16px 12px 48px', borderRadius: 9999,
                background: '#fff', color: '#374151', fontSize: 14, border: '1px solid transparent',
                boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.05)',
              }}
            />
            <svg aria-hidden="true" style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: '#aa1c41' }} xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></svg>
            <div style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', background: '#ffe8b4', padding: 8, borderRadius: '50%', cursor: 'pointer' }}>
              <svg style={{ color: '#5e244e', display: 'block' }} xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" /><line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" /><line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" /><line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" /></svg>
            </div>
          </form>
        </div>
      </header>

      <main className="app-main">
        <div className="home-layout">
          <div className="home-sections">
            {banners.length > 0 && (
              <section className="home-banner-stack" aria-label="Promociones destacadas">
                {banners.map((promo) => (
                  <article
                    key={promo.id}
                    className="banner-card"
                    style={{
                      borderRadius: 16, overflow: 'hidden', minHeight: 200, position: 'relative', display: 'flex',
                      background: promo.imagen
                        ? `url(${promo.imagen}) center/cover no-repeat`
                        : 'linear-gradient(135deg, #aa1c41, #e68457)',
                      boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)',
                    }}
                  >
                    <div style={{ padding: 20, color: '#fff', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                      <span style={{
                        background: '#ffe8b4', color: '#5e244e', fontSize: 10, fontWeight: 700,
                        padding: '4px 8px', borderRadius: 9999, textTransform: 'uppercase', letterSpacing: '0.05em', alignSelf: 'flex-start',
                      }}>
                        {promo.tipo === 'banner' ? 'Anuncio' : 'Oferta Especial'}
                      </span>
                      <h2 style={{ fontSize: 20, fontWeight: 600, marginTop: 8, marginBottom: 0, lineHeight: 1.2 }}>{promo.titulo}</h2>
                      <p style={{ fontSize: 13, opacity: 0.9, marginTop: 4 }}>{promo.descripcion}</p>
                    </div>
                  </article>
                ))}
              </section>
            )}

            <section className="home-categories">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 12 }}>
                <h2 style={{ fontSize: 18, fontWeight: 700, color: '#5e244e' }}>Categorías</h2>
                <a href="/comercios" style={{ fontSize: 13, fontWeight: 500, color: '#e68457', textDecoration: 'none' }}>Ver todas</a>
              </div>
              <div style={{ display: 'flex', gap: 16, overflowX: 'auto', paddingBottom: 8 }} className="hide-scrollbar">
                {CATEGORIAS.map((cat) => (
                  <a key={cat.href} href={cat.href} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 80, textDecoration: 'none' }}>
                    <div style={{
                      width: 70, height: 70, borderRadius: 16, background: '#fff',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.1)', marginBottom: 8, overflow: 'hidden',
                    }}>
                      <img src={cat.icon} alt={cat.label} width="40" height="40" style={{ width: 40, height: 40, objectFit: 'contain' }} />
                    </div>
                    <span style={{ fontSize: 12, fontWeight: 500, color: '#374151' }}>{cat.label}</span>
                  </a>
                ))}
              </div>
            </section>

            <section>
              <h2 style={{ fontSize: 18, fontWeight: 700, color: '#5e244e', marginBottom: 16 }}>Populares cerca de ti</h2>
              <div className="card-grid home-card-grid">
                {populares.map((com, i) => (
                  <ComercioCard key={com.id} com={com} accent={i % 2 === 0 ? '#aa1c41' : '#e68457'} />
                ))}
              </div>
              {populares.length === 0 && (
                <p style={{ textAlign: 'center', color: '#6b7280', padding: 32, fontSize: 14 }}>
                  No hay comercios disponibles
                </p>
              )}
            </section>

            <div style={{ textAlign: 'center', marginTop: 32, marginBottom: 8 }}>
              <img src="/GoPalermoOscuro.svg" alt="GoPalermo" style={{ maxWidth: '80%', height: 'auto' }} />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
