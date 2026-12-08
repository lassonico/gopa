import { json } from '@remix-run/node';
import { useLoaderData } from '@remix-run/react';
import { apiGetSafe, asArray } from '../lib/api.server';
import { pageMeta, itemListJsonLd, breadcrumbJsonLd } from '../lib/seo';
import SecondaryPage from '../components/SecondaryPage';
import ComercioCard from '../components/ComercioCard';
import { esComercioTienda } from '../utils/tiendas';
import { esCiudadNeiva } from '../utils/formatTiempo';

function abreDomingo(horarios) {
  const s = String(horarios || '').trim();
  if (!s) return false;
  if (s.startsWith('{')) {
    try {
      const plan = JSON.parse(s);
      const dom = plan.Dom ?? plan.dom;
      return typeof dom === 'string' && /^\d{1,2}:\d{2}-\d{1,2}:\d{2}$/.test(dom.trim());
    } catch { return false; }
  }
  const t = s.toLowerCase();
  return /\bdom[^\n,;]*\d{1,2}(:\d{2})?\s*(-|a|hasta)\s*\d/i.test(t);
}

export async function loader({ request }) {
  const url = new URL(request.url);
  const [comercios, categorias] = await Promise.all([
    apiGetSafe('/comercios'),
    apiGetSafe('/categorias'),
  ]);

  const cats = asArray(categorias);
  const list = asArray(comercios).filter(
    (c) =>
      !esCiudadNeiva(c.ciudad) &&
      !esComercioTienda(c, cats) &&
      (c.dominical === 'true' || abreDomingo(c.horarios))
  );

  return json({ origin: process.env.SITE_URL || url.origin, list });
}

export const meta = ({ data }) =>
  pageMeta({
    origin: data?.origin,
    title: 'Comercios abiertos los domingos en Palermo | GoPalermo',
    description: 'Lugares y restaurantes abiertos los domingos en Palermo, Huila. Pide a domicilio con GoPalermo.',
    path: '/dominicales',
    jsonLd: [
      itemListJsonLd(data?.origin, data?.list || [], 'Comercios dominicales en Palermo', '/comercios'),
      breadcrumbJsonLd(data?.origin, [
        { name: 'Inicio', path: '/' },
        { name: 'Dominicales', path: '/dominicales' },
      ]),
    ],
  });

export default function Dominicales() {
  const { list } = useLoaderData();

  return (
    <SecondaryPage
      title="Dominicales"
      kicker="El plan del domingo"
      subtitle={list.length > 0 ? `${list.length} lugar${list.length !== 1 ? 'es' : ''} abierto${list.length !== 1 ? 's' : ''} este domingo` : 'Comercios que abren los domingos'}
    >
      {list.length === 0 ? (
        <div style={{
          background: '#fff', borderRadius: 16, padding: 28, gap: 10,
          display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6',
        }}>
          <span style={{ fontSize: 40 }}>🍽️</span>
          <strong style={{ fontSize: 16, color: '#5e244e' }}>Sin dominicales por ahora</strong>
          <p style={{ fontSize: 13, color: '#6b7280', margin: 0, maxWidth: 320 }}>
            Aún no hay comercios con horario de domingo registrado.
          </p>
        </div>
      ) : (
        <div className="card-grid">
          {list.map((com) => <ComercioCard key={com.id} com={com} accent="#e68457" />)}
        </div>
      )}
    </SecondaryPage>
  );
}
