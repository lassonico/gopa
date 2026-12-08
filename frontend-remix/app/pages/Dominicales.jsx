import { useState, useEffect } from 'react';
import { comercios } from '../services/api';
import { useData } from '../contexts/DataContext';
import Loader from '../components/Loader';
import SecondaryPage from '../components/SecondaryPage';
import ComercioCard from '../components/ComercioCard';
import { esComercioTienda } from '../utils/tiendas';
import { esCiudadNeiva } from '../utils/formatTiempo';

// ¿El comercio abre los domingos según sus horarios?
// Formato JSON: {"Lun":"17:00-23:00",...,"Dom":"09:00-15:00" | null}
// Legacy texto: busca "dom..." con rango de horas.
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

export default function Dominicales() {
  const { categoriasList: cats } = useData();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    comercios.getAll()
      .then(({ data }) => setList(
        (Array.isArray(data) ? data : []).filter(c =>
          !esCiudadNeiva(c.ciudad) && !esComercioTienda(c, cats) &&
          (c.dominical === 'true' || abreDomingo(c.horarios))
        )
      ))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [cats]);

  if (loading) return <div className="loading"><Loader /></div>;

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
          {list.map(com => (
            <ComercioCard key={com.id} com={com} accent="#e68457" />
          ))}
        </div>
      )}
    </SecondaryPage>
  );
}
