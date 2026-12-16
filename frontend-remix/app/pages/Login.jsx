import { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate } from '@remix-run/react';
import { auth } from '../services/api';
import Turnstile, { TURNSTILE_ENABLED } from '../components/Turnstile';
import { useToast } from '../components/Toast';
import { validateLogin } from '../utils/validation';
import { useAuth } from '../contexts/AuthContext';
import DataPixelArc from '../components/DataPixelArc';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [gsiReady, setGsiReady] = useState(false);
  const [gsiError, setGsiError] = useState(false);
  const googleButtonRef = useRef(null);
  const googleCredentialRef = useRef(null);
  const [turnstileToken, setTurnstileToken] = useState('');
  const turnstileRef = useRef(null);
  const toast = useToast();
  const { login, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) navigate('/inicio', { replace: true });
  }, [user, navigate]);

  const handleGoogleCredential = useCallback(async (response) => {
    if (!response?.credential) {
      toast.error('No se pudo validar tu cuenta de Google. Inténtalo de nuevo.');
      return;
    }
    setGoogleLoading(true);
    try {
      const { data } = await auth.googleLogin({ credential: response.credential });
      login(data.user, data.token);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al autenticar con Google');
    } finally {
      setGoogleLoading(false);
    }
  }, [login, toast]);

  googleCredentialRef.current = handleGoogleCredential;

  useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
    if (!clientId) {
      setGsiError(true);
      return undefined;
    }

    let cancelled = false;
    let timeoutId = null;

    const renderButton = () => {
      if (cancelled || !window.google?.accounts?.id || !googleButtonRef.current) return;
      try {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => googleCredentialRef.current?.(response),
          use_fedcm_for_button: true,
          cancel_on_tap_outside: true,
        });
        const width = Math.max(200, Math.min(400, Math.floor(googleButtonRef.current.getBoundingClientRect().width || 320)));
        googleButtonRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(googleButtonRef.current, {
          type: 'standard',
          theme: 'filled_black',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          logo_alignment: 'left',
          width,
          locale: 'es',
        });
        if (timeoutId) clearTimeout(timeoutId);
        setGsiReady(true);
        setGsiError(false);
      } catch {
        setGsiReady(false);
        setGsiError(true);
      }
    };

    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      if (window.google?.accounts?.id) renderButton();
      else existing.addEventListener('load', renderButton, { once: true });
    } else {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.onload = renderButton;
      script.onerror = () => {
        if (!cancelled) {
          setGsiReady(false);
          setGsiError(true);
        }
      };
      document.body.appendChild(script);
    }

    timeoutId = setTimeout(() => {
      if (!cancelled && !window.google?.accounts?.id) {
        setGsiReady(false);
        setGsiError(true);
      }
    }, 12000);

    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationError = validateLogin({ email, password });
    if (validationError) {
      toast.error(validationError);
      return;
    }
    setLoading(true);
    try {
      const { data } = await auth.login({ email, password, turnstileToken });
      login(data.user, data.token);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al iniciar sesión');
    } finally {
      try { turnstileRef.current?.reset(); } catch {}
      setLoading(false);
    }
  };

  const inputStyle = {
    width: '100%', padding: '12px 16px 12px 44px', borderRadius: 12,
    border: '1px solid rgba(254,231,179,0.35)', background: 'transparent', outline: 'none',
    fontSize: 14, color: '#fee7b3', transition: 'all 0.2s',
  };

  return (
    <div style={{
      position: 'relative',
      minHeight: '100vh', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', padding: 24,
      background: '#6C234B',
      fontFamily: "'Poppins', sans-serif",
    }}>
      <DataPixelArc
        style={{
          position: 'absolute', inset: 0, width: '100%', height: '100%', minWidth: 0, minHeight: 0,
        }}
      />
      <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        backdropFilter: 'blur(13px)', WebkitBackdropFilter: 'blur(13px)',
      }} />
      <div style={{ position: 'relative', width: '100%', maxWidth: 400, zIndex: 1 }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <img src="/GoPalermoClaro.svg" alt="GoPalermo" style={{ width: 250, height: 'auto', marginBottom: 16 }} />
          <h1 style={{ color: '#fee7b3', fontSize: 20, fontWeight: 700, marginBottom: 8 }}>
            Palermo en un solo lugar
          </h1>
          <p style={{ color: '#fee7b3', fontSize: 14 }}>
            Inicia sesion
          </p>
        </div>

        <div style={{
          background: 'transparent',
          borderRadius: 20,
          padding: '28px 24px',
          boxShadow: '0 20px 60px rgba(0,0,0,0.35)',
          border: '1px solid rgba(254,231,179,0.15)',
        }}>
          <div style={{ position: 'relative', minHeight: 44, marginBottom: 24, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div
              ref={googleButtonRef}
              style={{
                width: '100%',
                display: googleLoading ? 'none' : 'flex',
                justifyContent: 'center',
              }}
            />
            {(googleLoading || !gsiReady) && (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {gsiError ? (
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    style={{
                      width: '100%', padding: '12px 16px', borderRadius: 12,
                      border: '1px solid rgba(254,231,179,0.35)', background: 'transparent',
                      color: '#fee7b3', fontSize: 14, fontWeight: 500, cursor: 'pointer',
                    }}
                  >
                    No se pudo cargar Google. Reintentar
                  </button>
                ) : (
                  <span style={{ color: '#fee7b3', fontSize: 14, opacity: 0.8 }}>
                    {googleLoading ? 'Autenticando...' : 'Cargando Google...'}
                  </span>
                )}
              </div>
            )}
          </div>

        <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#fee7b3', marginBottom: 6, marginLeft: 4 }}>
              Correo electrónico
            </label>
            <div style={{ position: 'relative' }}>
              <svg style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#fee7b3', opacity: 0.7 }} xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 4L12 13 2 4"/></svg>
              <input
                type="email" value={email} onChange={e => setEmail(e.target.value)}
                placeholder="tu@correo.com"
                autoComplete="email"
                style={inputStyle}
                className="login-glass"
                onFocus={e => { e.target.style.borderColor = '#e68457'; }}
                onBlur={e => { e.target.style.borderColor = 'rgba(254,231,179,0.35)'; }}
              />
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, marginLeft: 4, marginRight: 4 }}>
              <label style={{ fontSize: 13, fontWeight: 500, color: '#fee7b3' }}>Password</label>
              <Link to="/olvide-password" style={{ fontSize: 12, color: '#E58357', fontWeight: 500 }}>¿Olvidaste tu contraseña?</Link>
            </div>
            <div style={{ position: 'relative' }}>
              <svg style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#fee7b3', opacity: 0.7 }} xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password} onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                style={{ ...inputStyle, paddingRight: 44 }}
                className="login-glass"
                onFocus={e => { e.target.style.borderColor = '#e68457'; }}
                onBlur={e => { e.target.style.borderColor = 'rgba(254,231,179,0.35)'; }}
              />
              <button
                type="button" onClick={() => setShowPassword(!showPassword)}
                style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#fee7b3', cursor: 'pointer', padding: 4 }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  {showPassword ? <><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></> : <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></>}
                </svg>
              </button>
            </div>
          </div>

          <Turnstile ref={turnstileRef} action="login" theme="dark" onToken={setTurnstileToken} onExpire={() => setTurnstileToken('')} onError={() => setTurnstileToken('')} />
          <button
            type="submit" disabled={loading || (TURNSTILE_ENABLED && !turnstileToken)}
            style={{
              width: '100%', padding: '14px 16px', borderRadius: 12,
              background: '#fee7b3', color: '#961e44',
              fontSize: 15, fontWeight: 600, border: 'none', cursor: loading ? 'not-allowed' : (TURNSTILE_ENABLED && !turnstileToken) ? 'not-allowed' : 'pointer',
              transition: 'all 0.2s', marginTop: 8, opacity: (TURNSTILE_ENABLED && !turnstileToken) ? 0.6 : 1,
            }}
          >
            {loading ? 'Cargando...' : 'Iniciar Sesión'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: 24, fontSize: 14, color: '#f0e6ee' }}>
          ¿No tienes una cuenta?{' '}
          <Link to="/register" style={{ color: '#fee7b3', fontWeight: 600, textDecoration: 'none' }}>
            Regístrate gratis
          </Link>
        </p>
        </div>
      </div>
    </div>
  );
}
