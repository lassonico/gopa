import { useEffect, useRef } from 'react';
import { useLocation } from '@remix-run/react';
import { estadoCookies, COOKIES_EVENT } from './BannerCookies';

export default function GoogleTagManager() {
  const location = useLocation();
  const accepted = useRef(false);
  const lastPath = useRef(null);

  useEffect(() => {
    accepted.current = estadoCookies() === 'aceptadas';
    const onConsent = () => { accepted.current = estadoCookies() === 'aceptadas'; };
    window.addEventListener(COOKIES_EVENT, onConsent);
    return () => window.removeEventListener(COOKIES_EVENT, onConsent);
  }, []);

  useEffect(() => {
    const current = `${location.pathname}${location.search}`;
    const first = lastPath.current === null;
    const changed = lastPath.current !== current;
    lastPath.current = current;
    if (first || !changed || !accepted.current) return;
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
