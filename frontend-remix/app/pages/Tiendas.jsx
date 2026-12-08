import { useState, useEffect } from 'react';
import { useSearchParams } from '@remix-run/react';
import { comercios } from '../services/api';
import { useData } from '../contexts/DataContext';
import Loader from '../components/Loader';
import SecondaryPage from '../components/SecondaryPage';
import ComercioCard from '../components/ComercioCard';
import { esComercioTienda, subsTiendas, coincideSubLista, subTiendaDe } from '../utils/tiendas';
import { esCiudadNeiva } from '../utils/formatTiempo';

export default function Tiendas() {
  const [searchParams] = useSearchParams();
  const catFilter = searchParams.get('categoria');
  const { categoriasList: cats } = useData();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [subActiva, setSubActiva] = useState('Todas');

  const subs = subsTiendas(cats);

  useEffect(() => {
    comercios.getAll()
      .then(({ data }) => setList(
        (Array.isArray(data) ? data : []).filter(c => esComercioTienda(c, cats) && !esCiudadNeiva(c.ciudad))
      ))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [cats]);

  useEffect(() => {
    if (!catFilter) { setSubActiva('Todas'); return; }
    const match = subs.find(s => s.nombre.toLowerCase() === String(catFilter).toLowerCase().trim() || coincideSubLista(subs, catFilter) === s.nombre);
    setSubActiva(match ? match.nombre : 'Todas');
  }, [catFilter, cats]);

  const subDe = (categoria) => coincideSubLista(subs, categoria) || subTiendaDe(categoria) || 'Otros';
  const filtered = subActiva === 'Todas' ? list : list.filter(c => subDe(c.categoria) === subActiva);

  if (loading) return <div className="loading"><Loader /></div>;

  return (
    <SecondaryPage
      title="Tiendas"
      kicker="Ropa · Calzado · Accesorios · Perfumes"
      subtitle="Explora el catálogo de nuestras tiendas aliadas"
    >
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
        {['Todas', ...subs.map(s => s.nombre)].map(nombre => {
          const activa = subActiva === nombre;
          const sub = subs.find(s => s.nombre === nombre);
          return (
            <button key={nombre} onClick={() => setSubActiva(nombre)}
              style={{
                background: activa ? '#5E244E' : '#fff', padding: '8px 16px', borderRadius: 20,
                boxShadow: '0 1px 3px rgba(0,0,0,0.08)', whiteSpace: 'nowrap', fontSize: 13, fontWeight: 600,
                border: 'none', cursor: 'pointer', color: activa ? '#fff' : '#374151', minHeight: 40,
              }}>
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
          <span style={{ fontSize: 40 }}>🛍️</span>
          <strong style={{ fontSize: 16, color: '#5e244e' }}>Aún no hay tiendas</strong>
          <p style={{ fontSize: 13, color: '#6b7280', margin: 0, maxWidth: 320 }}>
            Pronto tendremos tiendas de ropa, calzado, accesorios y más disponibles.
          </p>
        </div>
      ) : (
        <div className="card-grid">
          {filtered.map(com => (
            <ComercioCard key={com.id} com={com} mostrarEnvio={false} />
          ))}
        </div>
      )}
    </SecondaryPage>
  );
}
