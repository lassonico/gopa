import { useEffect, useRef, useState } from 'react';
import { json } from '@remix-run/node';
import { useLoaderData, useNavigate } from '@remix-run/react';
import { useAuth } from '../contexts/AuthContext';
import { mandados } from '../services/api';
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

function BannerCard({ promo, onSelect, tabIndex = 0, ariaHidden = false }) {
  const interactive = !!(promo.comercioId || promo.link);
  return (
    <div
      className="banner-card"
      role={interactive ? 'link' : undefined}
      tabIndex={interactive ? tabIndex : undefined}
      aria-label={promo.titulo}
      aria-hidden={ariaHidden}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (!interactive) return;
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        onSelect();
      }}
      style={{
        borderRadius: 16, overflow: 'hidden', minHeight: 200, position: 'relative', display: 'flex',
        background: promo.imagen
          ? `url(${promo.imagen}) center/cover no-repeat`
          : 'linear-gradient(135deg, #aa1c41, #e68457)',
        boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)',
        cursor: interactive ? 'pointer' : 'default',
      }}
    >
      <div style={{ padding: 20, color: '#fff', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <span style={{
          background: '#ffe8b4', color: '#5e244e', fontSize: 10, fontWeight: 700,
          padding: '4px 8px', borderRadius: 9999, textTransform: 'uppercase', letterSpacing: '0.05em', alignSelf: 'flex-start',
        }}>
          {promo.tipo === 'banner' ? 'Anuncio' : 'Oferta Especial'}
        </span>
        <p style={{ fontSize: 20, fontWeight: 600, marginTop: 8, marginBottom: 0, lineHeight: 1.2 }}>{promo.titulo}</p>
        <p style={{ fontSize: 13, opacity: 0.9, marginTop: 4, marginBottom: 0 }}>{promo.descripcion}</p>
      </div>
    </div>
  );
}

export default function Index() {
  const { comercios, categorias, promociones } = useLoaderData();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const headerScrolledRef = useRef(false);
  const [mounted, setMounted] = useState(false);
  const [mandadoModal, setMandadoModal] = useState(false);
  const [mandadoDireccion, setMandadoDireccion] = useState('');
  const [mandadoUbicacion, setMandadoUbicacion] = useState(null);
  const [mandadoEnviando, setMandadoEnviando] = useState(false);
  const [mandadoGeo, setMandadoGeo] = useState({ obteniendo: false, error: null });
  const [mandadoExito, setMandadoExito] = useState('');
  const [currentSlide, setCurrentSlide] = useState(0);
  const [carouselPausado, setCarouselPausado] = useState(false);
  const touchStartX = useRef(null);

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

  const cerrarMandado = () => {
    setMandadoModal(false);
    setMandadoDireccion('');
    setMandadoUbicacion(null);
    setMandadoExito('');
    setMandadoGeo({ obteniendo: false, error: null });
  };

  useEffect(() => {
    if (!mandadoModal) return;
    const onKey = (e) => { if (e.key === 'Escape') cerrarMandado(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mandadoModal]);

  const enviarPosicionMandado = () => {
    if (!navigator.geolocation) {
      setMandadoGeo({ obteniendo: false, error: 'Tu navegador no soporta el envío de ubicación.' });
      return;
    }
    setMandadoGeo({ obteniendo: true, error: null });
    navigator.geolocation.getCurrentPosition(pos => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      setMandadoUbicacion({ lat, lng, enlace: `https://maps.google.com/?q=${lat},${lng}` });
      setMandadoGeo({ obteniendo: false, error: null });
    }, () => {
      setMandadoGeo({ obteniendo: false, error: 'No se pudo obtener tu ubicación. Activa el GPS y permite el acceso a la ubicación.' });
    }, { enableHighAccuracy: true, timeout: 10000 });
  };

  const solicitarMandado = async () => {
    const tieneDireccion = mandadoDireccion.trim().length > 0;
    const tieneUbicacion = !!mandadoUbicacion;
    if (!tieneDireccion && !tieneUbicacion) {
      setMandadoExito('');
      setMandadoGeo({ obteniendo: false, error: 'Indica una dirección o comparte tu ubicación actual.' });
      return;
    }
    if (!user) {
      navigate('/login');
      return;
    }
    const telefonoVerificado = String(user?.telefonoVerificado) === '1' || String(user?.telefonoVerificado) === 'true';
    if (!telefonoVerificado) {
      setMandadoExito('');
      setMandadoGeo({ obteniendo: false, error: 'Debes verificar tu número de celular para solicitar un mensajero. Ve a tu perfil.' });
      return;
    }
    setMandadoEnviando(true);
    try {
      await mandados.create({
        direccion: mandadoDireccion.trim(),
        lat: mandadoUbicacion ? String(mandadoUbicacion.lat) : '',
        lng: mandadoUbicacion ? String(mandadoUbicacion.lng) : '',
        enlace: mandadoUbicacion ? mandadoUbicacion.enlace : '',
      });
      setMandadoGeo({ obteniendo: false, error: null });
      setMandadoExito('¡Listo! Tu solicitud llegó a los mensajeros. 💨');
      setTimeout(cerrarMandado, 2200);
    } catch (err) {
      setMandadoExito('');
      setMandadoGeo({ obteniendo: false, error: err.response?.data?.error || 'No se pudo enviar la solicitud. Intenta de nuevo.' });
    } finally {
      setMandadoEnviando(false);
    }
  };

  const banners = promociones
    .filter((p) => p.tipo === 'banner' && p.activo === 'true')
    .map((p) => ({ ...p, imagen: fixImage(p.imagen) }));

  const populares = comercios
    .filter((c) => !esCiudadNeiva(c.ciudad) && !esComercioTienda(c, categorias))
    .slice(0, 12);

  useEffect(() => {
    if (banners.length <= 1 || carouselPausado) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % banners.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [banners.length, carouselPausado]);

  const goToSlide = (index) => setCurrentSlide(index);
  const handleTouchStart = (e) => { touchStartX.current = e.touches[0].clientX; };
  const handleTouchEnd = (e) => {
    if (touchStartX.current === null || banners.length <= 1) return;
    const diff = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(diff) > 40) {
      setCurrentSlide((prev) => (prev + (diff < 0 ? 1 : -1) + banners.length) % banners.length);
    }
    touchStartX.current = null;
  };
  const seleccionarBanner = (promo) => {
    if (promo.comercioId) navigate(`/comercios/${promo.comercioId}`);
    else if (promo.link) {
      const url = promo.link.startsWith('http') ? promo.link : 'https://' + promo.link;
      if (url && !url.includes('/api')) window.location.href = url;
    }
  };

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
                width: '100%', padding: '12px 16px 12px 48px', borderRadius: 9999, fontSize: 14,
              }}
            />
            <svg aria-hidden="true" style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: '#ffe8b4' }} xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></svg>
            <button type="submit" aria-label="Buscar" style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', background: '#ffe8b4', padding: 8, borderRadius: '50%', cursor: 'pointer', border: 'none', display: 'flex' }}>
              <svg style={{ color: '#5e244e', display: 'block' }} xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></svg>
            </button>
          </form>
        </div>
      </header>

      <main className="app-main">
        <div className="home-layout">
          <div className="home-sections">
            {banners.length > 0 && (
              <section
                className="home-carousel"
                aria-roledescription="carrusel"
                aria-label="Promociones destacadas"
                style={{ position: 'relative' }}
                onMouseEnter={() => setCarouselPausado(true)}
                onMouseLeave={() => setCarouselPausado(false)}
                onFocus={() => setCarouselPausado(true)}
                onBlur={() => setCarouselPausado(false)}
              >
                <div
                  style={{ overflow: 'hidden', borderRadius: 16 }}
                  onTouchStart={handleTouchStart}
                  onTouchEnd={handleTouchEnd}
                >
                  <div
                    style={{
                      display: 'flex',
                      transition: 'transform 0.5s ease-out',
                      transform: `translateX(-${currentSlide * 100}%)`,
                    }}
                  >
                    {banners.map((promo, bi) => (
                      <div key={promo.id} style={{ flex: '0 0 100%', minWidth: '100%' }} aria-hidden={bi !== currentSlide}>
                        <BannerCard
                          promo={promo}
                          onSelect={() => seleccionarBanner(promo)}
                          tabIndex={bi === currentSlide ? 0 : -1}
                          ariaHidden={bi !== currentSlide}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {banners.length > 1 && (
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 12, paddingBottom: 8 }}>
                    {banners.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => goToSlide(i)}
                        style={{
                          minWidth: 24, minHeight: 24, padding: 8, borderRadius: 8,
                          background: 'none', border: 'none', cursor: 'pointer',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}
                        aria-label={`Ir al banner ${i + 1}`}
                      >
                        <span style={{
                          display: 'block', width: i === currentSlide ? 24 : 8, height: 8, borderRadius: 4,
                          background: i === currentSlide ? '#5e244e' : '#d1d5db',
                          transition: 'all 0.3s ease',
                        }} />
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}

            {banners.length > 0 && (
              <section className="home-banner-stack" aria-label="Promociones destacadas">
                {banners.map((promo) => (
                  <BannerCard key={promo.id} promo={promo} onSelect={() => seleccionarBanner(promo)} />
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
                <button
                  onClick={() => setMandadoModal(true)}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 80, cursor: 'pointer', background: 'none', border: 'none', padding: 0 }}
                >
                  <div style={{
                    width: 70, height: 70, borderRadius: 16, background: '#fff',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.1)', marginBottom: 8, overflow: 'hidden',
                    border: '1px solid transparent', transition: 'all 0.2s',
                  }}>
                    <img src="/icons/solicitar.gif" alt="Mandados express" style={{ width: 40, height: 40, objectFit: 'contain' }} />
                  </div>
                  <span style={{ fontSize: 12, fontWeight: 500, color: '#374151' }}>Mandados express</span>
                </button>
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

      {mandadoModal && (
        <div
          onClick={cerrarMandado}
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000,
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
          }}>
          <div role="dialog" aria-modal="true" aria-label="Solicitar mensajero"
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#fff', borderRadius: 18, padding: 24, maxWidth: 420, width: '100%',
              maxHeight: '90vh', overflow: 'auto', boxShadow: '0 25px 60px rgba(0,0,0,0.35)',
            }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <h3 style={{ margin: 0, fontSize: 18, color: '#5e244e' }}>🚴 Solicitar mensajero</h3>
              <button onClick={cerrarMandado} disabled={mandadoEnviando} aria-label="Cerrar"
                style={{ border: 'none', background: 'none', fontSize: 18, color: '#6b7280', cursor: 'pointer', minWidth: 32, minHeight: 32, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                ✕
              </button>
            </div>
            <p style={{ fontSize: 13, color: '#6b7280', margin: '0 0 16px', lineHeight: 1.5 }}>
              Solicita un mensajero para que haga diligencias por ti en Palermo. Acuerda la tarifa con él.
            </p>

            <label htmlFor="mandado-direccion" style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 6 }}>
              Dirección opcional
            </label>
            <input
              id="mandado-direccion"
              value={mandadoDireccion}
              onChange={e => { setMandadoDireccion(e.target.value); setMandadoGeo(g => ({ ...g, error: null })); }}
              placeholder="¿A dónde te llegamos? (barrio, puntos de referencia)"
              style={{ width: '100%', padding: 12, border: '2px solid #e5e7eb', borderRadius: 10, boxSizing: 'border-box', fontSize: 14 }}
            />

            {!mandadoUbicacion ? (
              <button onClick={enviarPosicionMandado} disabled={mandadoGeo.obteniendo} className="btn btn-secondary"
                style={{ width: '100%', marginTop: 8 }}>
                {mandadoGeo.obteniendo ? '⏳ Obteniendo tu ubicación…' : '📍 Enviar posición actual'}
              </button>
            ) : (
              <div style={{
                marginTop: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                background: '#FFF5FB', border: '2px solid #5e244e', borderRadius: 10, padding: '8px 12px',
              }}>
                <span style={{ fontSize: 13, color: '#5e244e', fontWeight: 600 }}>📍 Posición enviada</span>
                <a href={mandadoUbicacion.enlace} target="_blank" rel="noreferrer"
                  style={{ fontSize: 12, color: '#e68457', fontWeight: 600 }}>
                  Ver mapa ↗
                </a>
              </div>
            )}
            {mandadoGeo.error && (
              <p role="alert" style={{ fontSize: 12, color: '#B91C1C', margin: '8px 0 0' }}>{mandadoGeo.error}</p>
            )}

            {mandadoExito && (
              <div role="status" style={{ marginTop: 12, background: '#DCFCE7', color: '#166534', padding: '10px 12px', borderRadius: 10, fontSize: 13, fontWeight: 600 }}>
                {mandadoExito}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', alignItems: 'center', marginTop: 20 }}>
              <button
                onClick={cerrarMandado}
                disabled={mandadoEnviando}
                style={{
                  flex: '0 0 auto', padding: '10px 16px', fontSize: 14, fontWeight: 600,
                  color: '#6b7280', background: 'transparent',
                  border: '1px solid #e5e7eb', borderRadius: 10,
                  cursor: mandadoEnviando ? 'not-allowed' : 'pointer',
                }}
              >
                Cancelar
              </button>
              <button
                onClick={solicitarMandado}
                disabled={mandadoEnviando}
                style={{
                  flex: 1, padding: '13px 24px', fontSize: 16, fontWeight: 700,
                  color: 'var(--btn-gradient-text)', background: 'var(--btn-gradient)',
                  border: 'none', borderRadius: 10,
                  cursor: mandadoEnviando ? 'not-allowed' : 'pointer',
                  opacity: mandadoEnviando ? 0.7 : 1,
                  boxShadow: '0 4px 14px rgba(94,36,78,0.22)',
                }}
              >
                {mandadoEnviando ? 'Enviando…' : 'Solicitar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
