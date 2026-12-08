import { useEffect, useRef, forwardRef, useImperativeHandle } from 'react';

const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '';
export const TURNSTILE_ENABLED = !!SITE_KEY;

const Turnstile = forwardRef(function Turnstile({ onToken, onExpire, onError, action, theme = 'light' }, ref) {
  const elRef = useRef(null);
  const widgetIdRef = useRef(null);
  const onTokenRef = useRef(onToken);
  const onExpireRef = useRef(onExpire);
  const onErrorRef = useRef(onError);
  onTokenRef.current = onToken;
  onExpireRef.current = onExpire;
  onErrorRef.current = onError;

  useImperativeHandle(ref, () => ({
    reset() {
      if (widgetIdRef.current && window.turnstile) {
        try { window.turnstile.reset(widgetIdRef.current); } catch {}
      }
    },
  }));

  useEffect(() => {
    if (!SITE_KEY) return;
    let cancelled = false;
    const scriptId = 'cf-turnstile-script';

    const render = () => {
      if (cancelled || !window.turnstile || !elRef.current || widgetIdRef.current) return;
      widgetIdRef.current = window.turnstile.render(elRef.current, {
        sitekey: SITE_KEY,
        theme,
        ...(action ? { action } : {}),
        callback: (token) => onTokenRef.current && onTokenRef.current(token),
        'expired-callback': () => onExpireRef.current && onExpireRef.current(),
        'error-callback': () => onErrorRef.current && onErrorRef.current(),
      });
    };

    let script = document.getElementById(scriptId);
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    if (window.turnstile) render();
    else script.addEventListener('load', render);

    return () => {
      cancelled = true;
      if (script) script.removeEventListener('load', render);
      if (widgetIdRef.current && window.turnstile) {
        try { window.turnstile.remove(widgetIdRef.current); } catch {}
      }
    };
  }, []);

  if (!SITE_KEY) return null;
  return (
    <div ref={elRef} style={{ display: 'flex', justifyContent: 'center', margin: '4px 0 0' }}>
      <style>{`.cf-turnstile iframe { border: none !important; }`}</style>
    </div>
  );
});

export default Turnstile;
