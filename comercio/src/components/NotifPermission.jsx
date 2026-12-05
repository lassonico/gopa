import { useEffect, useState } from 'react';
import { useAuth } from '../App';
import { requestFcmToken, notifPermission } from '../services/firebase';
import { auth as authApi } from '../services/api';

export default function NotifPermission() {
  const { user } = useAuth();
  const [perm, setPerm] = useState(notifPermission());
  const [loading, setLoading] = useState(false);

  useEffect(() => { setPerm(notifPermission()); }, [user]);

  if (!user || perm === 'granted' || perm === 'unsupported') return null;

  const activar = async () => {
    if (perm === 'denied') {
      alert('Las notificaciones están bloqueadas para este sitio. Ábrelas en el candado de la barra de direcciones, permite las notificaciones y recarga la página.');
      return;
    }
    setLoading(true);
    try {
      const token = await requestFcmToken();
      if (token) {
        await authApi.updateFcmToken(token);
        setPerm('granted');
      } else {
        setPerm(notifPermission());
      }
    } catch {
      setPerm(notifPermission());
    } finally {
      setLoading(false);
    }
  };

  return (
    <button onClick={activar} disabled={loading} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff', border: 'none', borderRadius: 8, padding: '6px 12px', fontSize: 12, cursor: 'pointer' }}>
      🔔 {loading ? 'Activando...' : 'Activar notificaciones'}
    </button>
  );
}
