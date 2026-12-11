import { useState } from 'react';
import { json } from '@remix-run/node';
import { useLoaderData } from '@remix-run/react';
import { apiGetSafe, asArray } from '../lib/api.server';
import { pageMeta, itemListJsonLd, breadcrumbJsonLd } from '../lib/seo';
import SecondaryPage from '../components/SecondaryPage';
import ComercioCard from '../components/ComercioCard';
import { esCiudadNeiva } from '../utils/formatTiempo';
import { esComercioTienda, subsConsumo, coincideSubLista } from '../utils/tiendas';

const normalizar = (str = '') =>
  String(str).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

function puntuar(q, comercio) {
  const nombre = normalizar(comercio.nombreNegocio);
  const extra = normalizar(`${comercio.categoria || ''} ${comercio.descripcion || ''}`);
  if (nombre.startsWith(q)) return 8;
  if (nombre.includes(q)) return 6;
  if (extra.includes(q)) return 3;
  return 0;
}

export async function loader({ request }) {
  const url = new URL(request.url);
  const catFilter = url.searchParams.get('categoria');
  const q = (url.searchParams.get('q') || '').trim();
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
    q,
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
  const { list, cats, subs, subActiva: initialSub, catFilter, q } = useLoaderData();
  const [subActiva, setSubActiva] = useState(initialSub);

  const base = list.filter((c) => !esCiudadNeiva(c.ciudad) && !esComercioTienda(c, cats));
  const esSubFija = subs.some((s) => s.nombre === subActiva);
  const filtered =
    !subActiva || subActiva === 'Todas'
      ? catFilter && !esSubFija
        ? list.filter((c) => c.categoria === catFilter)
        : base
      : base.filter((c) => coincideSubLista(subs, c.categoria) === subActiva);

  const qNorm = normalizar(q);
  const buscando = qNorm.length > 0;
  const busqueda = buscando
    ? list
        .map((c, i) => ({ c, i, score: puntuar(qNorm, c) }))
        .filter(({ c, score }) => score > 0 && !esCiudadNeiva(c.ciudad))
        .sort((a, b) => b.score - a.score || a.i - b.i)
        .map(({ c }) => c)
    : null;
  const visibles = buscando ? busqueda : filtered;

  return (
    <SecondaryPage title="Consumo">
      {buscando ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
          <p style={{ fontSize: 14, fontWeight: 500, color: 'var(--gray-800)', margin: 0 }}>
            {visibles.length} resultado{visibles.length === 1 ? '' : 's'} para “{q}”
          </p>
          <a href="/comercios" style={{ fontSize: 13, fontWeight: 600, color: '#e68457', textDecoration: 'none', whiteSpace: 'nowrap' }}>
            Limpiar
          </a>
        </div>
      ) : (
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
      )}

      {visibles.length === 0 ? (
        <div className="empty-state">
          <h3>{buscando ? 'Sin resultados' : 'No hay comercios'}</h3>
          <p>{buscando ? `No encontramos comercios para “${q}”. Prueba con otra palabra.` : 'Pronto tendremos nuevos comercios disponibles'}</p>
        </div>
      ) : (
        <div className="card-grid">
          {visibles.map((com) => <ComercioCard key={com.id} com={com} />)}
        </div>
      )}

      <div style={{ textAlign: 'center', marginTop: 24 }}>
        <img src="/GoPalermoOscuro.svg" alt="GoPalermo" style={{ maxWidth: '80%', height: 'auto' }} />
        <p style={{ fontSize: 11, color: '#9ca3af', margin: '8px 0 0' }}>Hecha con ayuda de IA 🤖</p>
      </div>
    </SecondaryPage>
  );
}
