import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { comercios } from '../services/api';
import { useData } from '../contexts/DataContext';
import Loader from '../components/Loader';
import SecondaryPage from '../components/SecondaryPage';
import ComercioCard from '../components/ComercioCard';
import { subsConsumo, coincideSubLista, subConsumoDe } from '../utils/tiendas';

export default function ComerciosNeiva() {
  const [searchParams] = useSearchParams();
  const catFilter = searchParams.get('categoria');
  const { categoriasList: cats } = useData();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [subActiva, setSubActiva] = useState('Todas');

  const subs = subsConsumo(cats);

  useEffect(() => {
    comercios.getAll()
      .then(({ data }) => setList(data.filter(c => (c.ciudad || '').toLowerCase() === 'neiva')))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!catFilter) { setSubActiva('Todas'); return; }
    const match = subs.find(s => s.nombre.toLowerCase() === String(catFilter).toLowerCase().trim() || coincideSubLista(subs, catFilter) === s.nombre);
    setSubActiva(match ? match.nombre : 'Todas');
  }, [catFilter, cats]);

  const filtered = subActiva === 'Todas'
    ? list
    : list.filter(c => (coincideSubLista(subs, c.categoria) || subConsumoDe(c.categoria)) === subActiva);

  if (loading) return <div className="loading"><Loader /></div>;

  return (
    <SecondaryPage
      title="Comercios Neiva"
      kicker="Traemos tu pedido desde Neiva"
      subtitle={`Domicilio fijo $${Number(30000).toLocaleString('es-CO')} · Entrega aprox. 1 h 40 min`}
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
          <span style={{ fontSize: 40 }}>🤝</span>
          <strong style={{ fontSize: 16, color: '#5e244e' }}>Aún no hay comercios en Neiva</strong>
          <p style={{ fontSize: 13, color: '#6b7280', margin: 0, maxWidth: 320 }}>
            Pronto tendremos comercios y restaurantes disponibles en Neiva.
          </p>
        </div>
      ) : (
        <div className="card-grid">
          {filtered.map(com => (
            <ComercioCard key={com.id} com={com} costoEnvioFallback={30000} tiempoFallback={100} />
          ))}
        </div>
      )}
    </SecondaryPage>
  );
}