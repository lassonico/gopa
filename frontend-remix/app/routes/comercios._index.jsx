import { useState } from 'react';
import { json } from '@remix-run/node';
import { useLoaderData } from '@remix-run/react';
import { apiGetSafe, asArray } from '../lib/api.server';
import { pageMeta, itemListJsonLd, breadcrumbJsonLd } from '../lib/seo';
import SecondaryPage from '../components/SecondaryPage';
import ComercioCard from '../components/ComercioCard';
import { esCiudadNeiva } from '../utils/formatTiempo';
import { esComercioTienda, subsConsumo, coincideSubLista } from '../utils/tiendas';

export async function loader({ request }) {
  const url = new URL(request.url);
  const catFilter = url.searchParams.get('categoria');
  const [comercios, categorias] = await Promise.all([
    apiGetSafe('/comercios'),
    apiGetSafe('/categorias'),
  ]);

  const list = asArray(comercios);
  const cats = asArray(categorias);
  const subs = subsConsumo(cats);

  let subActiva = 'Todas';
  if (catFilter) {
    const match = subs.find(
      (s) =>
        s.nombre.toLowerCase() === String(catFilter).toLowerCase().trim() ||
        coincideSubLista(subs, catFilter) === s.nombre
    );
    subActiva = match ? match.nombre : catFilter;
  }

  return json({
    origin: process.env.SITE_URL || url.origin,
    list,
    cats,
    subs,
    subActiva,
    catFilter,
  });
}

export const meta = ({ data }) => {
  const origin = data?.origin;
  const path = data?.catFilter
    ? `/comercios?categoria=${encodeURIComponent(data.catFilter)}`
    : '/comercios';
  return pageMeta({
    origin,
    title: 'Consumo a domicilio en Palermo | GoPalermo',
    description: 'Pide comida y productos de los mejores comercios de Palermo, Huila. Domicilios rápidos con GoPalermo.',
    path,
    jsonLd: [
      itemListJsonLd(origin, data?.list || [], 'Comercios en Palermo', '/comercios'),
      breadcrumbJsonLd(origin, [
        { name: 'Inicio', path: '/' },
        { name: 'Consumo', path: '/comercios' },
      ]),
    ],
  });
};

export default function Comercios() {
  const { list, cats, subs, subActiva: initialSub, catFilter } = useLoaderData();
  const [subActiva, setSubActiva] = useState(initialSub);

  const base = list.filter((c) => !esCiudadNeiva(c.ciudad) && !esComercioTienda(c, cats));
  const esSubFija = subs.some((s) => s.nombre === subActiva);
  const filtered =
    !subActiva || subActiva === 'Todas'
      ? catFilter && !esSubFija
        ? list.filter((c) => c.categoria === catFilter)
        : base
      : base.filter((c) => coincideSubLista(subs, c.categoria) === subActiva);

  return (
    <SecondaryPage title="Consumo">
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
        {['Todas', ...subs.map((s) => s.nombre)].map((nombre) => {
          const activa = subActiva === nombre;
          const sub = subs.find((s) => s.nombre === nombre);
          return (
            <button
              key={nombre}
              onClick={() => setSubActiva(nombre)}
              style={{
                background: activa ? '#5E244E' : 'var(--white)', padding: '8px 16px', borderRadius: 20,
                boxShadow: 'var(--shadow)', whiteSpace: 'nowrap', fontSize: 14, fontWeight: 500,
                border: 'none', cursor: 'pointer', minHeight: 40,
                color: activa ? '#fff' : 'var(--gray-800)',
              }}
            >
              {sub ? `${sub.icono} ` : ''}{nombre}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <h3>No hay comercios</h3>
          <p>Pronto tendremos nuevos comercios disponibles</p>
        </div>
      ) : (
        <div className="card-grid">
          {filtered.map((com) => <ComercioCard key={com.id} com={com} />)}
        </div>
      )}

      <div style={{ textAlign: 'center', marginTop: 24 }}>
        <img src="/GoPalermoOscuro.svg" alt="GoPalermo" style={{ maxWidth: '80%', height: 'auto' }} />
        <p style={{ fontSize: 11, color: '#9ca3af', margin: '8px 0 0' }}>Hecha con ayuda de IA 🤖</p>
      </div>
    </SecondaryPage>
  );
}
