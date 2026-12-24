import { json, redirect } from '@remix-run/node';
import { Link, useLoaderData } from '@remix-run/react';
import { apiGetSafe, asArray } from '../lib/api.server';
import {
  LANDING_URL,
  itemListJsonLd,
  organizationJsonLd,
  pageMeta,
  websiteJsonLd,
} from '../lib/seo';
import { esCiudadNeiva, formatTiempoEstimado } from '../utils/formatTiempo';
import { esComercioTienda } from '../utils/tiendas';
import ComercioCard from '../components/ComercioCard';
import landingStyles from '../styles/landing.css?url';

const APP_URL = 'https://app.domipalermo.com';

function AppLink({ to, children, ...props }) {
  return <a href={`${APP_URL}${to}`} {...props}>{children}</a>;
}

const CATEGORIAS = [
  { href: '/comercios', icon: '/icons/consumo.gif', label: 'Comida y mercado', bg: '#ffe8b4' },
  { href: '/tiendas', icon: '/icons/tiendas.gif', label: 'Tiendas', bg: '#ffd8c9' },
  { href: '/comercios-neiva', icon: '/icons/neiva.gif', label: 'Neiva', bg: '#d9f2e2' },
  { href: '/dominicales', icon: '/icons/dominicales.gif', label: 'Dominicales', bg: '#efe1ff' },
  { href: '/servicios', icon: '/icons/servicios.gif', label: 'Servicios', bg: '#fff0c2' },
];

const MARQUEE = ['Comida', 'Tiendas', 'Dominicales', 'Servicios', 'Mandados express', 'Palermo', 'Hecho en Palermo'];

const FAQS = [
  {
    q: '¿Qué puedo pedir en GoPalermo?',
    a: 'Comida y productos de comercios locales, artículos de tiendas, dominicales, servicios para el hogar y mandados express. Todo desde una sola app.',
  },
  {
    q: '¿A qué ciudades llega GoPalermo?',
    a: 'A Palermo, en el Huila, y a Neiva. Puedes explorar los comercios y servicios disponibles en cada ciudad.',
  },
  {
    q: '¿Cómo hago un pedido?',
    a: 'Ingresa a tu cuenta, elige un comercio, agrega productos al carrito y confirma el pedido. Desde la app puedes seguir el estado y coordinar la entrega.',
  },
  {
    q: '¿Qué es un mandado express?',
    a: 'Es una diligencia que un mensajero local realiza por ti: recoger o entregar algo en Palermo. Indicas la dirección o compartes tu ubicación y acuerdas la tarifa con el mensajero.',
  },
  {
    q: '¿Cómo registro mi negocio?',
    a: 'En «Registrar comercio» dejas los datos de tu restaurante, tienda o local. Si ofreces servicios, usa «Ofrecer servicios». Si quieres repartir, regístrate como domiciliario.',
  },
  {
    q: '¿Necesito crear una cuenta?',
    a: 'Sí. Para pedir, seguir tus pedidos y guardar tus favoritos necesitas una cuenta. Puedes crearla con tu correo o con Google.',
  },
];

function faqJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQS.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

export const links = () => [{ rel: 'stylesheet', href: landingStyles }];

export async function loader({ request }) {
  const host = new URL(request.url).host;
  if (host === 'app.domipalermo.com') {
    throw redirect('/login');
  }

  const [comercios, categorias, servicios] = await Promise.all([
    apiGetSafe('/comercios'),
    apiGetSafe('/categorias'),
    apiGetSafe('/servicios'),
  ]);

  const origin = LANDING_URL;
  const list = asArray(comercios);
  const cats = asArray(categorias);
  const activos = list.filter((c) => c.activo !== 'false');
  const serviciosActivos = asArray(servicios).filter((s) => s.activo !== 'false');

  const destacados = activos
    .filter((c) => !esCiudadNeiva(c.ciudad) && !esComercioTienda(c, cats))
    .slice()
    .sort((a, b) => {
      const openDiff = Number(b.abierto === 'true') - Number(a.abierto === 'true');
      if (openDiff !== 0) return openDiff;
      return (parseFloat(b.calificacionPromedio) || 0) - (parseFloat(a.calificacionPromedio) || 0);
    })
    .slice(0, 8);

  return json({
    origin,
    stats: {
      comercios: activos.length,
      categorias: CATEGORIAS.length,
      servicios: serviciosActivos.length,
      ciudades: 2,
    },
    destacados,
  });
}

export const meta = ({ data }) => {
  const origin = data?.origin;

  return [
    ...pageMeta({
      origin,
      title: 'GoPalermo — La app de domicilios de los palermunos en Palermo, Huila',
      description:
        'GoPalermo es la app de domicilios de los palermunos: restaurantes, tiendas, dominicales, servicios y mandados express en Palermo, Huila. Pide local y sigue tu pedido.',
      path: '/',
      image: '/logoGoPa.png',
      jsonLd: [
        organizationJsonLd(origin),
        websiteJsonLd(origin),
        faqJsonLd(),
        itemListJsonLd(origin, data?.destacados || [], 'Comercios destacados en Palermo', '/comercios'),
      ],
    }),
    { name: 'robots', content: 'index, follow, max-image-preview:large' },
  ];
};

function ArrowIcon() {
  return (
    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14" />
      <path d="M13 6l6 6-6 6" />
    </svg>
  );
}

function StoreIcon() {
  return (
    <svg aria-hidden="true" className="lp-step-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9l1.5-4.5h15L21 9" />
      <path d="M4 9h16v11H4z" />
      <path d="M9 20v-6h6v6" />
    </svg>
  );
}

function BagIcon() {
  return (
    <svg aria-hidden="true" className="lp-step-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 7h12l1 13H5L6 7z" />
      <path d="M9 7a3 3 0 016 0" />
    </svg>
  );
}

function ScooterIcon() {
  return (
    <svg aria-hidden="true" className="lp-step-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="6" cy="18" r="2.5" />
      <circle cx="18" cy="18" r="2.5" />
      <path d="M8.5 18h7" />
      <path d="M15 18l-2-7h3l2 7" />
      <path d="M6 15.5H4V9h4l2 3" />
    </svg>
  );
}

function HeroComCard({ comercio }) {
  if (!comercio) {
    return (
      <div className="lp-hero-card lp-hero-card--shop">
        <span className="lp-tag">Comercios locales</span>
        <p className="lp-hero-empty">
          Estamos sumando los mejores restaurantes, tiendas y servicios de Palermo.
        </p>
        <AppLink to="/solicitar-registro" className="lp-hero-link">
          Registra tu comercio →
        </AppLink>
      </div>
    );
  }

  const rating = parseFloat(comercio.calificacionPromedio || 0);
  const abierto = comercio.abierto === 'true';

  return (
    <div className="lp-hero-card lp-hero-card--shop">
      <span className="lp-tag">Comercio local</span>
      <div className="lp-hero-shop">
        <div className="lp-hero-shop-logo">
          {comercio.logo ? (
            <img src={comercio.logo} alt={comercio.nombreNegocio} width="64" height="64" />
          ) : (
            comercio.nombreNegocio?.[0] || '?'
          )}
        </div>
        <div>
          <p className="lp-hero-shop-name">{comercio.nombreNegocio}</p>
          <p className="lp-hero-shop-meta">
            {comercio.categoria || 'Local'}
            {rating > 0 ? ` · ★ ${rating.toFixed(1)}` : ''}
          </p>
        </div>
      </div>
      <div className="lp-hero-shop-foot">
        <span className={`lp-status${abierto ? '' : ' lp-status--closed'}`}>
          {abierto ? 'Abierto' : 'Cerrado'}
        </span>
        <span>{formatTiempoEstimado(comercio.tiempoEstimado) || 'Domicilio local'}</span>
      </div>
    </div>
  );
}

export default function Landing() {
  const { stats, destacados } = useLoaderData();
  const year = new Date().getFullYear();

  return (
    <div className="lp">
      <a href="#contenido" className="lp-skip">Saltar al contenido</a>

      <header className="lp-header">
        <div className="lp-shell lp-header-inner">
          <Link to="/" className="lp-brand" aria-label="GoPalermo, inicio">
            <img src="/GoPalermoOscuro.svg" alt="GoPalermo" width="225" height="36" />
          </Link>
          <nav className="lp-nav" aria-label="Navegación principal">
            <AppLink to="/comercios">Comercios</AppLink>
            <AppLink to="/servicios">Servicios</AppLink>
            <AppLink to="/tiendas">Tiendas</AppLink>
            <AppLink to="/dominicales">Dominicales</AppLink>
            <AppLink to="/comercios-neiva">Neiva</AppLink>
          </nav>
          <AppLink to="/login" className="lp-btn lp-btn--mini">Ingresar</AppLink>
        </div>
      </header>

      <main id="contenido">
        <section className="lp-hero" aria-labelledby="lp-hero-title">
          <div className="lp-shell lp-hero-grid">
            <div>
              <p className="lp-kicker">Palermo · Huila</p>
              <h1 id="lp-hero-title">
                GoPalermo: la app de <span className="lp-mark">domicilios</span> de los palermunos.
              </h1>
              <p className="lp-lede">
                Restaurantes, tiendas, dominicales, servicios y mandados express con comercios y
                mensajeros de tu ciudad. Pide desde el celular y sigue tu pedido en la app.
              </p>
              <div className="lp-actions">
                <AppLink to="/login" className="lp-btn lp-btn--primary">
                  Ingresar <ArrowIcon />
                </AppLink>
                <AppLink to="/comercios" className="lp-btn lp-btn--ghost">
                  Explorar comercios
                </AppLink>
              </div>
              <ul className="lp-trust">
                <li>Comercios locales</li>
                <li>Seguimiento en la app</li>
                <li>Orgullo palermuno</li>
              </ul>
            </div>

            <div className="lp-collage" aria-label="Vista previa de GoPalermo">
              <svg
                aria-hidden="true"
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
                viewBox="0 0 520 440"
                preserveAspectRatio="none"
              >
                <path
                  d="M40 330 C 140 320, 170 120, 460 96"
                  fill="none"
                  stroke="rgba(170,28,65,0.32)"
                  strokeWidth="2"
                  strokeDasharray="7 9"
                />
                <circle cx="40" cy="330" r="5" fill="#aa1c41" />
                <circle cx="460" cy="96" r="5" fill="#e68457" />
              </svg>

              <span className="lp-sticker lp-sticker--a">Hecho en Palermo</span>
              <span className="lp-sticker lp-sticker--b">Palermo, Huila</span>

              <HeroComCard comercio={destacados[0]} />

              <div className="lp-hero-card lp-hero-card--track">
                <p className="lp-track-kicker">Así se sigue tu pedido</p>
                <p className="lp-track-title">De la tienda a tu puerta</p>
                <div className="lp-track-line" aria-hidden="true">
                  <span className="is-done" />
                  <span className="is-done" />
                  <span />
                  <span />
                </div>
                <p className="lp-track-note">
                  Sigue el estado de tu pedido desde la app y coordina la entrega.
                </p>
              </div>
            </div>
          </div>
          <div className="lp-awning" aria-hidden="true" />
        </section>

        <div className="lp-marquee" aria-hidden="true">
          <div className="lp-marquee-track">
            {[0, 1].map((copy) => (
              <div className="lp-marquee-group" key={copy}>
                {MARQUEE.map((item) => (
                  <span key={`${copy}-${item}`}>
                    {item} <span aria-hidden="true">✦</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>

        <section className="lp-shell lp-ticket-wrap" aria-label="GoPalermo en números">
          <div className="lp-ticket">
            <div className="lp-ticket-head">
              <span>GoPalermo en números</span>
              <span className="lp-ticket-code" aria-hidden="true" />
            </div>
            <dl className="lp-stats">
              <div>
                <dt>Comercios aliados</dt>
                <dd>{stats.comercios}</dd>
              </div>
              <div>
                <dt>Categorías para pedir</dt>
                <dd>{stats.categorias}</dd>
              </div>
              <div>
                <dt>Servicios disponibles</dt>
                <dd>{stats.servicios > 0 ? stats.servicios : 'Pronto'}</dd>
              </div>
              <div>
                <dt>Ciudades</dt>
                <dd>{stats.ciudades}</dd>
              </div>
            </dl>
            <p className="lp-ticket-foot">Datos reales de la comunidad GoPalermo.</p>
          </div>
        </section>

        <section className="lp-shell lp-section" aria-labelledby="lp-cats-title">
          <div className="lp-section-head">
            <h2 id="lp-cats-title">¿Qué se te antoja hoy?</h2>
            <p>Elige una categoría y descubre los locales que ya están en la app.</p>
          </div>
          <div className="lp-cats">
            {CATEGORIAS.map((cat) => (
              <AppLink
                key={cat.href}
                to={cat.href}
                className="lp-cat"
                style={{ '--cat-bg': cat.bg }}
              >
                <span className="lp-cat-icon">
                  <img src={cat.icon} alt="" width="38" height="38" loading="lazy" />
                </span>
                <span className="lp-cat-label">{cat.label}</span>
                <span className="lp-cat-arrow" aria-hidden="true">↗</span>
              </AppLink>
            ))}
          </div>
        </section>

        <section className="lp-shell lp-section" aria-labelledby="lp-steps-title">
          <div className="lp-section-head">
            <h2 id="lp-steps-title">Así de fácil es pedir</h2>
            <p>Tres pasos, sin llamadas y sin vueltas.</p>
          </div>
          <ol className="lp-steps">
            <li className="lp-step">
              <span className="lp-step-num">1</span>
              <StoreIcon />
              <h3>Elige tu comercio</h3>
              <p>Explora comida, tiendas, dominicales y servicios cerca de ti.</p>
            </li>
            <li className="lp-step">
              <span className="lp-step-num">2</span>
              <BagIcon />
              <h3>Arma tu pedido</h3>
              <p>Agrega tus productos al carrito y confirma desde la app.</p>
            </li>
            <li className="lp-step">
              <span className="lp-step-num">3</span>
              <ScooterIcon />
              <h3>Recíbelo y síguelo</h3>
              <p>Sigue el estado y coordina la entrega con el comercio o mensajero.</p>
            </li>
          </ol>
        </section>

        <section className="lp-shell lp-section lp-featured" aria-labelledby="lp-featured-title">
          <div className="lp-section-head lp-section-head--row">
            <div>
              <h2 id="lp-featured-title">Comercios que ya están en GoPalermo</h2>
              <p>Locales reales de Palermo, listos para recibir tu pedido.</p>
            </div>
            <AppLink to="/comercios" className="lp-link">Ver todos →</AppLink>
          </div>
          {destacados.length > 0 ? (
            <div className="lp-featured-grid">
              {destacados.map((com, i) => (
                <ComercioCard
                  key={com.id}
                  com={com}
                  accent={i % 2 === 0 ? '#aa1c41' : '#e68457'}
                  externalBase={APP_URL}
                />
              ))}
            </div>
          ) : (
            <div className="lp-empty">
              <p>Todavía estamos sumando comercios en tu ciudad.</p>
              <AppLink to="/solicitar-registro" className="lp-link">
                Registra tu comercio →
              </AppLink>
            </div>
          )}
        </section>

        <section className="lp-shell lp-section" aria-labelledby="lp-coverage-title">
          <div className="lp-coverage-grid">
            <div>
              <div className="lp-section-head">
                <h2 id="lp-coverage-title">Palermo, más cerca.</h2>
                <p>
                  GoPalermo conecta tu pedido con comercios y mensajeros de tu ciudad.
                  Una app para lo que necesitas, sin salir de casa.
                </p>
              </div>
              <ul className="lp-city-list">
                <li><span className="lp-city-pin" aria-hidden="true" />Palermo, Huila</li>
              </ul>
              <AppLink to="/comercios-neiva" className="lp-link">Ver comercios en Neiva →</AppLink>
            </div>
            <div className="lp-map" aria-hidden="true">
              <svg className="lp-map-svg" viewBox="0 0 500 400" preserveAspectRatio="none">
                <path
                  d="M105 270 C 185 250, 240 165, 392 126"
                  fill="none"
                  stroke="rgba(255,232,180,0.62)"
                  strokeWidth="2"
                  strokeDasharray="8 10"
                />
                <circle cx="105" cy="270" r="4" fill="#ffb703" />
                <circle cx="392" cy="126" r="4" fill="#e68457" />
              </svg>
              <span className="lp-map-pin lp-map-pin--palermo">Palermo</span>
              <span className="lp-map-pin lp-map-pin--neiva">Neiva</span>
              <p className="lp-map-note">
                Pide y coordina la entrega con comercios y mensajeros de tu ciudad.
              </p>
            </div>
          </div>
        </section>

        <section className="lp-shell lp-section" aria-labelledby="lp-join-title">
          <div className="lp-section-head">
            <h2 id="lp-join-title">Haz parte de GoPalermo</h2>
            <p>Si tienes un negocio, ofreces servicios o quieres repartir, este es tu lugar.</p>
          </div>
          <div className="lp-join-grid">
            <AppLink to="/solicitar-registro" className="lp-join-card lp-join-card--shop">
              <span className="lp-tag">Comercios</span>
              <h3>Recibe pedidos en tu negocio</h3>
              <p>Registra tu restaurante, tienda o local y aparece en la app.</p>
              <span className="lp-join-link">Registrar comercio →</span>
            </AppLink>
            <AppLink to="/registrar-servicio" className="lp-join-card lp-join-card--service">
              <span className="lp-tag">Servicios</span>
              <h3>Ofrece lo que sabes hacer</h3>
              <p>Publica tus servicios y conecta con clientes de tu ciudad.</p>
              <span className="lp-join-link">Ofrecer servicios →</span>
            </AppLink>
            <AppLink to="/registrar-domiciliario" className="lp-join-card lp-join-card--rider">
              <span className="lp-tag">Domiciliarios</span>
              <h3>Reparte con GoPalermo</h3>
              <p>Recibe solicitudes de entregas y mandados en Palermo, Huila.</p>
              <span className="lp-join-link">Quiero repartir →</span>
            </AppLink>
          </div>
        </section>

        <section className="lp-shell lp-section" aria-labelledby="lp-faq-title">
          <div className="lp-faq-grid">
            <div className="lp-section-head">
              <h2 id="lp-faq-title">Preguntas frecuentes</h2>
              <p>Lo que más nos preguntan antes de hacer el primer pedido.</p>
            </div>
            <div className="lp-faq-list">
              {FAQS.map((f) => (
                <details key={f.q} className="lp-faq-item">
                  <summary>
                    {f.q}
                    <span className="lp-faq-icon" aria-hidden="true" />
                  </summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-final" aria-labelledby="lp-final-title">
          <div className="lp-shell lp-final-inner">
            <p className="lp-kicker lp-kicker--light">GoPalermo</p>
            <h2 id="lp-final-title">Tu próximo pedido está a un clic.</h2>
            <p>
              Ingresa para pedir, seguir tus pedidos y guardar tus comercios favoritos.
              Si eres nuevo, crea tu cuenta en menos de un minuto.
            </p>
            <div className="lp-actions">
              <AppLink to="/login" className="lp-btn lp-btn--cream">
                Ingresar <ArrowIcon />
              </AppLink>
              <AppLink to="/register" className="lp-btn lp-btn--outline-light">
                Crear cuenta
              </AppLink>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-shell">
          <div className="lp-footer-grid">
            <div className="lp-footer-brand">
              <img src="/GoPalermoClaro.svg" alt="GoPalermo" width="244" height="39" loading="lazy" />
              <p>Domicilios, mandados y servicios locales en Palermo, Huila.</p>
            </div>
            <div>
              <h3>Pide</h3>
              <ul>
                <li><AppLink to="/comercios">Comercios</AppLink></li>
                <li><AppLink to="/tiendas">Tiendas</AppLink></li>
                <li><AppLink to="/dominicales">Dominicales</AppLink></li>
                <li><AppLink to="/servicios">Servicios</AppLink></li>
                <li><AppLink to="/comercios-neiva">Neiva</AppLink></li>
              </ul>
            </div>
            <div>
              <h3>Súmate</h3>
              <ul>
                <li><AppLink to="/solicitar-registro">Registrar comercio</AppLink></li>
                <li><AppLink to="/registrar-servicio">Ofrecer servicios</AppLink></li>
                <li><AppLink to="/registrar-domiciliario">Ser domiciliario</AppLink></li>
              </ul>
            </div>
            <div>
              <h3>Legal</h3>
              <ul>
                <li><AppLink to="/politica-datos">Política de datos</AppLink></li>
                <li><AppLink to="/terminos-condiciones">Términos y condiciones</AppLink></li>
              </ul>
            </div>
            <div className="lp-footer-contact">
              <h3>Contáctanos</h3>
              <ul>
                <li><a href="tel:+573181594586">318 159 4586</a></li>
                <li><a href="mailto:contacto@domipalermo.com">contacto@domipalermo.com</a></li>
              </ul>
            </div>
          </div>
          <div className="lp-footer-bottom">
            <span>© {year} GoPalermo. Hecho en Palermo, Huila.</span>
            <span>Orgullo palermuno</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
