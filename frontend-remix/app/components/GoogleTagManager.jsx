import { useEffect, useRef } from 'react';
import { useLocation } from '@remix-run/react';
import { estadoCookies, COOKIES_EVENT } from './BannerCookies';

const GTM_ID = 'GTM-NS2M8GRN';

export default function GoogleTagManager() {
  const location = useLocation();
  const loaded = useRef(false);
  const lastPath = useRef(null);

  useEffect(() => {
    window.dataLayer = window.dataLayer || [];
    const load = () => {
      if (loaded.current || estadoCookies() !== 'aceptadas') return;
      loaded.current = true;
      window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;
      document.head.appendChild(script);
    };
    load();
    window.addEventListener(COOKIES_EVENT, load);
    return () => window.removeEventListener(COOKIES_EVENT, load);
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    const current = `${location.pathname}${location.search}`;
    const first = lastPath.current === null;
    lastPath.current = current;
    if (first) return;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: 'page_view',
      page_path: current,
      page_location: window.location.href,
      page_title: document.title,
    });
  }, [location.pathname, location.search]);

  return null;
}
