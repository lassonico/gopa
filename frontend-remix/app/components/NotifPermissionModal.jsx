import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { requestFcmToken, notifPermission } from '../services/firebase.client';
import { auth as authApi } from '../services/api';

const CLAVE = 'notifPromptDismissed';

export default function NotifPermissionModal() {
  const { user } = useAuth();
  const [perm, setPerm] = useState(() => (typeof window === 'undefined' ? 'unsupported' : notifPermission()));
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) { setShow(false); return; }
    const p = notifPermission();
    setPerm(p);
    if (p === 'granted' || p === 'unsupported') { setShow(false); return; }
    setShow(sessionStorage.getItem(CLAVE) !== '1');
  }, [user]);

  if (!show) return null;

  const cerrar = () => {
    sessionStorage.setItem(CLAVE, '1');
    setShow(false);
  };

  const activar = async () => {
    if (perm === 'denied') { cerrar(); return; }
    setLoading(true);
    try {
      const token = await requestFcmToken();
      if (token) await authApi.updateFcmToken(token);
    } catch {}
    const p = notifPermission();
    setPerm(p);
    setLoading(false);
    if (p === 'granted') {
      sessionStorage.setItem(CLAVE, '1');
      setShow(false);
    }
  };

  const bloqueado = perm === 'denied';

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 2000,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
    }}>
      <div style={{
        background: '#fff', borderRadius: 20, padding: '28px 24px', maxWidth: 380, width: '100%',
        textAlign: 'center', boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
      }}>
        <div style={{ fontSize: 40, marginBottom: 8 }} aria-hidden="true">🔔</div>
        <h3 style={{ margin: '0 0 8px', color: '#5E244E', fontSize: 19 }}>
          {bloqueado ? 'Notificaciones bloqueadas' : 'Activa las notificaciones'}
        </h3>
        <p style={{ margin: '0 0 22px', color: '#555', fontSize: 14, lineHeight: 1.5 }}>
          {bloqueado
            ? 'Este navegador tiene las notificaciones bloqueadas para GoPalermo. Ábrelas desde el candado de la barra de direcciones y permite las notificaciones.'
            : 'Recibe el estado de tus pedidos y nuestras novedades en tiempo real.'}
        </p>
        {bloqueado ? (
          <button onClick={cerrar} style={{
            background: 'linear-gradient(to left, #961e44, #6c234b)', color: '#fee7b3', border: 'none',
            borderRadius: 10, padding: '13px 20px', fontSize: 14, fontWeight: 600, cursor: 'pointer', width: '100%',
          }}>
            Entendido
          </button>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button onClick={activar} disabled={loading} style={{
              background: 'linear-gradient(to left, #961e44, #6c234b)', color: '#fee7b3', border: 'none',
              borderRadius: 10, padding: '13px 20px', fontSize: 14, fontWeight: 600,
              cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.7 : 1,
            }}>
              {loading ? 'Activando...' : 'Activar notificaciones'}
            </button>
            <button onClick={cerrar} style={{
              background: 'none', color: '#888', border: 'none', padding: 8, fontSize: 13, cursor: 'pointer',
            }}>
              Ahora no
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
