import { useState } from 'react';
import { json } from '@remix-run/node';
import { useLoaderData } from '@remix-run/react';
import { apiGetSafe, asArray } from '../lib/api.server';
import { pageMeta, itemListJsonLd, breadcrumbJsonLd } from '../lib/seo';
import SecondaryPage from '../components/SecondaryPage';
import ComercioCard from '../components/ComercioCard';
import { subsConsumo, coincideSubLista, subConsumoDe } from '../utils/tiendas';

export async function loader({ request }) {
  const url = new URL(request.url);
  const catFilter = url.searchParams.get('categoria');
  const [comercios, categorias] = await Promise.all([
    apiGetSafe('/comercios'),
    apiGetSafe('/categorias'),
  ]);

  const list = asArray(comercios).filter((c) => (c.ciudad || '').toLowerCase() === 'neiva');
  const cats = asArray(categorias);
  const subs = subsConsumo(cats);

  let subActiva = 'Todas';
  if (catFilter) {
    const match = subs.find(
      (s) =>
        s.nombre.toLowerCase() === String(catFilter).toLowerCase().trim() ||
        coincideSubLista(subs, catFilter) === s.nombre
    );
    subActiva = match ? match.nombre : 'Todas';
  }

  return json({ origin: process.env.SITE_URL || url.origin, list, cats, subs, subActiva });
}

export const meta = ({ data }) =>
  pageMeta({
    origin: data?.origin,
    title: 'Comercios en Neiva con domicilio | GoPalermo',
    description: 'Pide a domicilio desde Neiva a Palermo. Domicilio fijo y entrega aproximada de 1 h 40 min con GoPalermo.',
    path: '/comercios-neiva',
    jsonLd: [
      itemListJsonLd(data?.origin, data?.list || [], 'Comercios en Neiva', '/comercios'),
      breadcrumbJsonLd(data?.origin, [
        { name: 'Inicio', path: '/' },
        { name: 'Neiva', path: '/comercios-neiva' },
      ]),
    ],
  });

export default function ComerciosNeiva() {
  const { list, subs, subActiva: initialSub } = useLoaderData();
  const [subActiva, setSubActiva] = useState(initialSub);

  const filtered =
    subActiva === 'Todas'
      ? list
      : list.filter((c) => (coincideSubLista(subs, c.categoria) || subConsumoDe(c.categoria)) === subActiva);

  return (
    <SecondaryPage
      title="Comercios Neiva"
      kicker="Traemos tu pedido desde Neiva"
      subtitle={`Domicilio fijo $${Number(30000).toLocaleString('es-CO')} · Entrega aprox. 1 h 40 min`}
    >
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
        {['Todas', ...subs.map((s) => s.nombre)].map((nombre) => {
          const activa = subActiva === nombre;
          const sub = subs.find((s) => s.nombre === nombre);
          return (
            <button
              key={nombre}
              onClick={() => setSubActiva(nombre)}
              style={{
                background: activa ? '#5E244E' : '#fff', padding: '8px 16px', borderRadius: 20,
                boxShadow: '0 1px 3px rgba(0,0,0,0.08)', whiteSpace: 'nowrap', fontSize: 13, fontWeight: 600,
                border: 'none', cursor: 'pointer', color: activa ? '#fff' : '#374151', minHeight: 40,
              }}
            >
              {sub ? `${sub.icono} ` : ''}{nombre}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div style={{
          background: '#fff', borderRadius: 16, padding: 28, gap: 10,
          display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid #f3f4f6',
        }}>
          <span style={{ fontSize: 40 }}>🤝</span>
          <strong style={{ fontSize: 16, color: '#5e244e' }}>Aún no hay comercios en Neiva</strong>
          <p style={{ fontSize: 13, color: '#6b7280', margin: 0, maxWidth: 320 }}>
            Pronto tendremos comercios y restaurantes disponibles en Neiva.
          </p>
        </div>
      ) : (
        <div className="card-grid">
          {filtered.map((com) => (
            <ComercioCard key={com.id} com={com} costoEnvioFallback={30000} tiempoFallback={100} />
          ))}
        </div>
      )}
    </SecondaryPage>
  );
}
