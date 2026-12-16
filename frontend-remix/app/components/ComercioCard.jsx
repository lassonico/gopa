import { Link } from '@remix-run/react';
import { formatTiempoEstimado } from '../utils/formatTiempo';

export default function ComercioCard({ com, accent = '#aa1c41', mostrarEnvio = true, costoEnvioFallback, tiempoFallback = '25-35', externalBase }) {
  const rating = parseFloat(com.calificacionPromedio || 0);
  const tiempo = formatTiempoEstimado(com.tiempoEstimado || tiempoFallback);
  const costoNum = Number(com.costoEnvio ?? costoEnvioFallback);
  const costo = Number.isFinite(costoNum) && costoNum > 0 ? `$${costoNum.toLocaleString('es-CO')}` : null;
  const abierto = com.abierto === 'true';
  const path = `/comercios/${com.id}`;

  const card = (
    <div className="comercio-card">
      <div className="comercio-card-accent" style={{ background: accent }} />
      <div className="comercio-card-logo">
        {com.logo ? (
          <img src={com.logo} alt={com.nombreNegocio} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          com.nombreNegocio?.[0] || '?'
        )}
      </div>
      <div className="comercio-card-body">
        <div className="comercio-card-top">
          <h4 className="comercio-card-name">{com.nombreNegocio}</h4>
          <div className="comercio-card-badges">
            <span className={`comercio-badge ${abierto ? 'is-open' : 'is-closed'}`}>
              <span className="comercio-badge-dot" style={{ background: abierto ? '#16A34A' : '#DC2626' }} />
              {abierto ? 'Abierto' : 'Cerrado'}
            </span>
            {rating > 0 && (
              <span className="comercio-badge is-rating">
                <svg style={{ color: '#e68457' }} xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" /></svg>
                {rating.toFixed(1)}
              </span>
            )}
          </div>
        </div>
        <p className="comercio-card-category">
          {com.categoria || 'General'}{com.rangoPrecio ? ` · ${com.rangoPrecio}` : ''}
        </p>
        <div className="comercio-card-meta">
          <span>
            <svg style={{ color: '#e68457' }} xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
            {tiempo} min
          </span>
          {mostrarEnvio && costo && (
            <span>
              <svg style={{ color: '#aa1c41' }} xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 17h14M5 12h14M5 7h14" /></svg>
              {costo}
            </span>
          )}
        </div>
      </div>
    </div>
  );

  if (externalBase) {
    return <a href={`${externalBase}${path}`} className="comercio-card-link">{card}</a>;
  }

  return <Link to={path} className="comercio-card-link">{card}</Link>;
}
