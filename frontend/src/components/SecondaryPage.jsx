import { useNavigate } from 'react-router-dom';

export default function SecondaryPage({ title, kicker, subtitle, showBack = true, children }) {
  const navigate = useNavigate();

  return (
    <div className="app-page">
      <div className="app-header">
        {showBack && (
          <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', color: 'var(--header-text)', fontSize: 16, marginBottom: 8, cursor: 'pointer', padding: 0 }}>
            ← Volver
          </button>
        )}
        {kicker && (
          <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--header-text)', margin: 0 }}>
            {kicker}
          </p>
        )}
        <h1 style={{ fontSize: 24, fontWeight: 600, letterSpacing: '-0.01em', margin: '4px 0 4px' }}>{title}</h1>
        {subtitle && <p style={{ fontSize: 13, opacity: 0.95, margin: 0 }}>{subtitle}</p>}
      </div>

      <div className="app-content">
        {children}
      </div>
    </div>
  );
}
