import { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate } from '@remix-run/react';
import { auth, verificacion } from '../services/api';
import Turnstile, { TURNSTILE_ENABLED } from '../components/Turnstile';
import { useToast } from '../components/Toast';
import { validateRegister } from '../utils/validation';
import { useAuth } from '../contexts/AuthContext';
import { requestFcmToken } from '../services/firebase.client';
import { auth as firebaseAuth, RecaptchaVerifier, signInWithPhoneNumber } from '../services/firebase.client';

export default function Register() {
  const [form, setForm] = useState({ nombre: '', email: '', telefono: '', password: '', direccion: '', confirmPassword: '', mayorEdad: false });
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

  const [emailCodigo, setEmailCodigo] = useState('');
  const [emailEnviado, setEmailEnviado] = useState(false);
  const [emailVerificado, setEmailVerificado] = useState(false);
  const [emailCargando, setEmailCargando] = useState(false);
  const [smsCodigo, setSmsCodigo] = useState('');
  const [smsEnviado, setSmsEnviado] = useState(false);
  const [smsVerificado, setSmsVerificado] = useState(false);
  const [pruebaSms, setPruebaSms] = useState('');
  const [smsCargando, setSmsCargando] = useState(false);
  const [confirmationResult, setConfirmationResult] = useState(null);
  const recaptchaRef = useRef(null);
  const verifierRef = useRef(null);

  useEffect(() => {
    if (user) navigate('/inicio', { replace: true });
  }, [user, navigate]);

  const handleGoogleCredential = useCallback(async (response) => {
    if (!form.mayorEdad) {
      toast.error('Debes confirmar que eres mayor de 18 años.');
      return;
    }
    if (!response?.credential) {
      toast.error('No se pudo validar tu cuenta de Google. Inténtalo de nuevo.');
      return;
    }
    setGoogleLoading(true);
    try {
      const { data } = await auth.googleLogin({ credential: response.credential });
      login(data.user, data.token);
      try { const fcmToken = await requestFcmToken(); if (fcmToken) await auth.updateFcmToken(fcmToken); } catch {}
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al autenticar con Google');
    } finally {
      setGoogleLoading(false);
    }
  }, [form.mayorEdad, login, toast]);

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
          theme: 'outline',
          size: 'large',
          text: 'signup_with',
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

  const mensajeSmsAmable = () => 'No pudimos enviar el código. Intenta nuevamente más tarde.';

  const obtenerVerifier = () => {
    if (verifierRef.current) return verifierRef.current;
    if (!recaptchaRef.current) {
      recaptchaRef.current = document.createElement('div');
      recaptchaRef.current.style.display = 'none';
      document.body.appendChild(recaptchaRef.current);
    }
    verifierRef.current = new RecaptchaVerifier(firebaseAuth, recaptchaRef.current, { size: 'invisible' });
    return verifierRef.current;
  };

  const enviarCodigoEmail = async () => {
    const email = String(form.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error('Ingresa un correo electrónico válido.');
      return;
    }
    setEmailCargando(true);
    try {
      await verificacion.enviarCodigoEmail(email);
      setEmailEnviado(true);
      toast.success('Código enviado a tu correo.');
    } catch (err) {
      toast.error(err.response?.data?.error || 'No se pudo enviar el código.');
    } finally {
      setEmailCargando(false);
    }
  };

  const confirmarCodigoEmail = async () => {
    if (!emailCodigo.trim()) { toast.error('Ingresa el código de 6 dígitos.'); return; }
    setEmailCargando(true);
    try {
      await verificacion.confirmarCodigoEmail(String(form.email || '').trim().toLowerCase(), emailCodigo.trim());
      setEmailVerificado(true);
      toast.success('Correo verificado.');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Código incorrecto.');
    } finally {
      setEmailCargando(false);
    }
  };

  const enviarCodigoSms = async () => {
    const tel = String(form.telefono || '').replace(/\D/g, '');
    if (tel.length !== 10 || !tel.startsWith('3')) {
      toast.error('Ingresa un celular de 10 dígitos que empiece por 3.');
      return;
    }
    if (!firebaseAuth) { toast.error(mensajeSmsAmable()); return; }
    setSmsCargando(true);
    try {
      const appVerifier = obtenerVerifier();
      const result = await signInWithPhoneNumber(firebaseAuth, `+57${tel}`, appVerifier);
      setConfirmationResult(result);
      setSmsEnviado(true);
      toast.success('Código enviado por mensaje de texto.');
    } catch (err) {
      console.error('Error enviando SMS:', err?.code || err?.message);
      verifierRef.current = null;
      toast.error(mensajeSmsAmable());
    } finally {
      setSmsCargando(false);
    }
  };

  const confirmarCodigoSms = async () => {
    if (!confirmationResult) { toast.error('Solicita el código primero.'); return; }
    if (!smsCodigo.trim()) { toast.error('Ingresa el código SMS.'); return; }
    setSmsCargando(true);
    try {
      const result = await confirmationResult.confirm(smsCodigo.trim());
      const idToken = await result.user.getIdToken();
      const { data } = await verificacion.confirmarSms(idToken);
      setPruebaSms(data.prueba);
      setSmsVerificado(true);
      toast.success('Celular verificado.');
    } catch (err) {
      const codigo = err?.code || '';
      if (codigo.includes('invalid-verification-code') || err.response?.status === 400) {
        toast.error('Código incorrecto. Intenta nuevamente.');
      } else if (codigo.includes('code-expired') || codigo.includes('session-expired')) {
        setSmsCodigo('');
        setConfirmationResult(null);
        toast.error('⏳ Este código ya venció. Te enviamos uno nuevo: tócalo e ingrésalo rapidito.');
        try { await enviarCodigoSms(); } catch {}
      } else {
        console.error('Error verificando SMS:', codigo || err?.message);
        toast.error(mensajeSmsAmable());
      }
    } finally {
      setSmsCargando(false);
    }
  };

  const handleChange = e => {
    const { name, type, checked, value } = e.target;
    if (name === 'telefono') {
      const digits = String(value).replace(/\D/g, '').slice(0, 10);
      setForm(f => ({ ...f, telefono: digits }));
      if (smsVerificado || smsEnviado) {
        setSmsVerificado(false);
        setSmsEnviado(false);
        setSmsCodigo('');
        setPruebaSms('');
        setConfirmationResult(null);
      }
      return;
    }
    if (name === 'email') {
      setForm(f => ({ ...f, email: value }));
      if (emailVerificado || emailEnviado) {
        setEmailVerificado(false);
        setEmailEnviado(false);
        setEmailCodigo('');
      }
      return;
    }
    setForm(f => ({ ...f, [name]: type === 'checkbox' ? checked : value }));
  };

  const telefonoInput = String(form.telefono || '');
  const telefonoError = telefonoInput.length === 0
    ? null
    : telefonoInput.length !== 10
      ? 'El celular debe tener 10 dígitos.'
      : !telefonoInput.startsWith('3')
        ? 'El celular debe empezar por 3.'
        : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationError = validateRegister(form);
    if (validationError) {
      toast.error(validationError);
      return;
    }
    if (!emailVerificado) {
      toast.error('Debes verificar tu correo con el código enviado.');
      return;
    }
    if (!smsVerificado || !pruebaSms) {
      toast.error('Debes verificar tu celular con el código SMS.');
      return;
    }
    setLoading(true);
    try {
      const { data } = await auth.register({ ...form, turnstileToken, pruebaSms });
      login(data.user, data.token);
      try { const fcmToken = await requestFcmToken(); if (fcmToken) await auth.updateFcmToken(fcmToken); } catch {}
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al registrarse');
    } finally {
      try { turnstileRef.current?.reset(); } catch {}
      setLoading(false);
    }
  };

  const inputStyle = {
    width: '100%', padding: '12px 16px 12px 44px', borderRadius: 12,
    border: '1px solid #e5e7eb', background: '#f9fafb', outline: 'none',
    fontSize: 14, color: '#374151', transition: 'all 0.2s',
  };
  const btnVerificar = {
    padding: '10px 14px', borderRadius: 8, background: '#5E244E', color: '#fff',
    border: 'none', fontSize: 13, fontWeight: 600, cursor: 'pointer', minHeight: 42,
  };
  const btnConfirmar = {
    padding: '10px 14px', borderRadius: 8, background: '#aa1c41', color: '#fff',
    border: 'none', fontSize: 13, fontWeight: 600, cursor: 'pointer', minHeight: 42,
  };
  const codeInput = {
    flex: 1, minWidth: 130, padding: '10px 12px', borderRadius: 8,
    border: '1px solid #e5e7eb', background: '#fff', outline: 'none',
    fontSize: 14, color: '#374151',
  };

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', padding: 24,
      background: '#f8f9fa',
      fontFamily: "'Poppins', sans-serif",
    }}>
      <div style={{ width: '100%', maxWidth: 400 }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <img src="/GoPalermoOscuro.svg" alt="GoPalermo" style={{ width: 220, height: 'auto', marginBottom: 16 }} />
          <h1 style={{ color: '#5e244e', fontSize: 20, fontWeight: 700, marginBottom: 8 }}>
            Únete a GoPalermo
          </h1>
          <p style={{ color: '#e68457', fontSize: 14 }}>
            Crea tu cuenta para empezar a pedir.
          </p>
        </div>

        <div style={{ position: 'relative', minHeight: 44, marginBottom: 24 }}>
          <div
            ref={googleButtonRef}
            style={{
              width: '100%',
              display: googleLoading ? 'none' : 'flex',
              justifyContent: 'center',
            }}
          />
          {!form.mayorEdad && gsiReady && !googleLoading && (
            <button
              type="button"
              onClick={() => toast.error('Debes confirmar que eres mayor de 18 años.')}
              style={{
                position: 'absolute', inset: 0, width: '100%',
                background: 'transparent', border: 'none', cursor: 'not-allowed',
              }}
              aria-label="Confirma que eres mayor de 18 años para registrarte con Google"
            />
          )}
          {(googleLoading || !gsiReady) && (
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {gsiError ? (
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  style={{
                    width: '100%', padding: '12px 16px', borderRadius: 12,
                    border: '1px solid #e5e7eb', background: '#fff',
                    color: '#374151', fontSize: 14, fontWeight: 500, cursor: 'pointer',
                  }}
                >
                  No se pudo cargar Google. Reintentar
                </button>
              ) : (
                <span style={{ color: '#6b7280', fontSize: 14 }}>
                  {googleLoading ? 'Autenticando...' : 'Cargando Google...'}
                </span>
              )}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 24 }}>
          <div style={{ flex: 1, height: 1, background: '#e5e7eb' }} />
          <span style={{ padding: '0 16px', fontSize: 13, color: '#9ca3af', fontWeight: 500 }}>
            O continúa con email
          </span>
          <div style={{ flex: 1, height: 1, background: '#e5e7eb' }} />
        </div>

        <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#374151', marginBottom: 6, marginLeft: 4 }}>
              Nombre completo
            </label>
            <div style={{ position: 'relative' }}>
              <svg style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
              <input name="nombre" value={form.nombre} onChange={handleChange} placeholder="Ej. Juan Pérez" autoComplete="name"
                style={inputStyle}
                onFocus={e => { e.target.style.borderColor = '#e68457'; e.target.style.background = '#fff'; }}
                onBlur={e => { e.target.style.borderColor = '#e5e7eb'; e.target.style.background = '#f9fafb'; }}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#374151', marginBottom: 6, marginLeft: 4 }}>
              Correo electrónico
            </label>
            <div style={{ position: 'relative' }}>
              <svg style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 4L12 13 2 4"/></svg>
              <input name="email" type="email" value={form.email} onChange={handleChange} placeholder="tu@correo.com" autoComplete="email"
                style={inputStyle}
                onFocus={e => { e.target.style.borderColor = '#e68457'; e.target.style.background = '#fff'; }}
                onBlur={e => { e.target.style.borderColor = '#e5e7eb'; e.target.style.background = '#f9fafb'; }}
              />
            </div>
            <div style={{ marginTop: 8 }}>
              {!emailVerificado ? (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button type="button" onClick={enviarCodigoEmail} disabled={emailCargando} style={btnVerificar}>
                    {emailCargando ? 'Enviando...' : emailEnviado ? 'Reenviar código' : 'Enviar código al correo'}
                  </button>
                  {emailEnviado && (
                    <>
                      <input value={emailCodigo} onChange={e => setEmailCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="Código 6 dígitos" inputMode="numeric" style={codeInput} />
                      <button type="button" onClick={confirmarCodigoEmail} disabled={emailCargando} style={btnConfirmar}>
                        Verificar
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <p style={{ fontSize: 12, color: '#166534', fontWeight: 600, margin: '8px 0 0' }}>✅ Correo verificado</p>
              )}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#374151', marginBottom: 6, marginLeft: 4 }}>
              Teléfono
            </label>
            <div style={{ position: 'relative' }}>
              <svg style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.127.96.362 1.903.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.338 1.85.573 2.81.7A2 2 0 0122 16.92z"/></svg>
              <input name="telefono" type="tel" inputMode="numeric" maxLength={10} value={form.telefono} onChange={handleChange} placeholder="300 123 4567" autoComplete="tel"
                style={inputStyle}
                onFocus={e => { e.target.style.borderColor = '#e68457'; e.target.style.background = '#fff'; }}
                onBlur={e => { e.target.style.borderColor = '#e5e7eb'; e.target.style.background = '#f9fafb'; }}
              />
            </div>
            {telefonoError && (
              <p style={{ fontSize: 12, color: '#dc2626', fontWeight: 500, margin: '6px 0 0 4px' }}>⚠ {telefonoError}</p>
            )}
            <div style={{ marginTop: 8 }}>
              {!smsVerificado ? (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button type="button" onClick={enviarCodigoSms} disabled={smsCargando || !!telefonoError || telefonoInput.length !== 10} style={btnVerificar}>
                    {smsCargando ? 'Enviando...' : smsEnviado ? 'Reenviar SMS' : 'Enviar código SMS'}
                  </button>
                  {smsEnviado && (
                    <>
                      <input value={smsCodigo} onChange={e => setSmsCodigo(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="Código 6 dígitos" inputMode="numeric" style={codeInput} />
                      <button type="button" onClick={confirmarCodigoSms} disabled={smsCargando} style={btnConfirmar}>
                        Verificar
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <p style={{ fontSize: 12, color: '#166534', fontWeight: 600, margin: '8px 0 0' }}>✅ Celular verificado</p>
              )}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#374151', marginBottom: 6, marginLeft: 4 }}>
              Dirección
            </label>
            <div style={{ position: 'relative' }}>
              <svg style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg>
              <input name="direccion" value={form.direccion} onChange={handleChange} placeholder="Cra 15 #85-42, Palermo" autoComplete="street-address"
                style={inputStyle}
                onFocus={e => { e.target.style.borderColor = '#e68457'; e.target.style.background = '#fff'; }}
                onBlur={e => { e.target.style.borderColor = '#e5e7eb'; e.target.style.background = '#f9fafb'; }}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#374151', marginBottom: 6, marginLeft: 4 }}>
              Contraseña
            </label>
            <div style={{ position: 'relative' }}>
              <svg style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
              <input name="password" type={showPassword ? 'text' : 'password'} value={form.password} onChange={handleChange} placeholder="••••••••" autoComplete="new-password"
                style={{ ...inputStyle, paddingRight: 44 }}
                onFocus={e => { e.target.style.borderColor = '#e68457'; e.target.style.background = '#fff'; }}
                onBlur={e => { e.target.style.borderColor = '#e5e7eb'; e.target.style.background = '#f9fafb'; }}
              />
              <button
                type="button" onClick={() => setShowPassword(!showPassword)}
                style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', padding: 4 }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  {showPassword ? <><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></> : <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></>}
                </svg>
              </button>
            </div>
            <p style={{ fontSize: 11, color: '#9ca3af', marginTop: 6, marginLeft: 4 }}>
              Mínimo 12 caracteres, una mayúscula, una minúscula, un número y un símbolo.
            </p>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#374151', marginBottom: 6, marginLeft: 4 }}>
              Confirmar contraseña
            </label>
            <div style={{ position: 'relative' }}>
              <svg style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
              <input name="confirmPassword" type={showPassword ? 'text' : 'password'} value={form.confirmPassword} onChange={handleChange} placeholder="••••••••" autoComplete="new-password"
                style={{ ...inputStyle, paddingRight: 44 }}
                onFocus={e => { e.target.style.borderColor = '#e68457'; e.target.style.background = '#fff'; }}
                onBlur={e => { e.target.style.borderColor = '#e5e7eb'; e.target.style.background = '#f9fafb'; }}
              />
            </div>
          </div>

          <Turnstile ref={turnstileRef} action="register" onToken={setTurnstileToken} onExpire={() => setTurnstileToken('')} onError={() => setTurnstileToken('')} />
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13, color: '#374151', cursor: 'pointer' }}>
            <input type="checkbox" name="mayorEdad" checked={!!form.mayorEdad} onChange={handleChange}
              style={{ width: 18, height: 18, marginTop: 1, accentColor: '#aa1c41' }} />
            <span>Confirmo que soy mayor de 18 años *</span>
          </label>

          <button
            type="submit" disabled={loading || (TURNSTILE_ENABLED && !turnstileToken)}
            style={{
              width: '100%', padding: '14px 16px', borderRadius: 12,
              background: 'linear-gradient(to left, #961e44, #6c234b)', color: '#fee7b3',
              fontSize: 15, fontWeight: 600, border: 'none', cursor: loading || (TURNSTILE_ENABLED && !turnstileToken) ? 'not-allowed' : 'pointer',
              transition: 'all 0.2s', marginTop: 8, opacity: (TURNSTILE_ENABLED && !turnstileToken) || loading ? 0.6 : 1,
            }}
          >
            {loading ? 'Cargando...' : 'Crear cuenta'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: 24, fontSize: 14, color: '#6b7280' }}>
          ¿Ya tienes una cuenta?{' '}
          <Link to="/login" style={{ color: '#aa1c41', fontWeight: 600, textDecoration: 'none' }}>
            Inicia sesión
          </Link>
        </p>

        <p style={{ textAlign: 'center', fontSize: 11, color: '#9ca3af', marginTop: 16 }}>
          Al registrarte, aceptas nuestros{' '}
          <Link to="/terminos-condiciones" style={{ color: '#6b7280', textDecoration: 'underline' }}>Términos de servicio</Link> y{' '}
          <Link to="/politica-datos" style={{ color: '#6b7280', textDecoration: 'underline' }}>Política de privacidad</Link>.
        </p>
      </div>
    </div>
  );
}
