import { useState, useEffect } from 'react';
import { useSearchParams } from '@remix-run/react';
import { comercios } from '../services/api';
import { useData } from '../contexts/DataContext';
import Loader from '../components/Loader';
import SecondaryPage from '../components/SecondaryPage';
import ComercioCard from '../components/ComercioCard';
import { esCiudadNeiva } from '../utils/formatTiempo';
import { esComercioTienda, subsConsumo, coincideSubLista } from '../utils/tiendas';

export default function Comercios() {
  const [searchParams] = useSearchParams();
  const catFilter = searchParams.get('categoria');
  const { categoriasList: cats, loaded } = useData();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [subActiva, setSubActiva] = useState(null);

  const subs = subsConsumo(cats);

  useEffect(() => {
    Promise.all([comercios.getAll()])
      .then(([comData]) => {
        setList(comData.data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!catFilter) { setSubActiva('Todas'); return; }
    const match = subs.find(s => s.nombre.toLowerCase() === String(catFilter).toLowerCase().trim() || coincideSubLista(subs, catFilter) === s.nombre);
    setSubActiva(match ? match.nombre : catFilter);
  }, [catFilter, cats]);

  const base = list.filter(c => !esCiudadNeiva(c.ciudad) && !esComercioTienda(c, cats));
  const esSubFija = subs.some(s => s.nombre === subActiva);
  const filtered = !subActiva || subActiva === 'Todas'
    ? (catFilter && !esSubFija
      ? list.filter(c => c.categoria === catFilter)
      : base)
    : base.filter(c => coincideSubLista(subs, c.categoria) === subActiva);

  if (loading || !loaded) return <div className="loading"><Loader /></div>;

  return (
    <SecondaryPage title="Consumo">
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
        {['Todas', ...subs.map(s => s.nombre)].map(nombre => {
          const activa = subActiva === nombre;
          const sub = subs.find(s => s.nombre === nombre);
          return (
            <button key={nombre} onClick={() => setSubActiva(nombre)}
              style={{
                background: activa ? '#5E244E' : 'var(--white)', padding: '8px 16px', borderRadius: 20,
                boxShadow: 'var(--shadow)', whiteSpace: 'nowrap', fontSize: 14, fontWeight: 500,
                border: 'none', cursor: 'pointer', minHeight: 40,
                color: activa ? '#fff' : 'var(--gray-800)'
              }}>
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
          {filtered.map(com => <ComercioCard key={com.id} com={com} />)}
        </div>
      )}

      <div style={{ textAlign: 'center', marginTop: 24 }}>
        <img src="/GoPalermoOscuro.svg" alt="GoPalermo" style={{ maxWidth: '80%', height: 'auto' }} />
        <p style={{ fontSize: 11, color: '#9ca3af', margin: '8px 0 0' }}>
          Hecha con ayuda de IA 🤖
        </p>
      </div>
    </SecondaryPage>
  );
}
