import { useEffect, useRef, useState } from 'react';

export default function HomeHeader({ user }) {
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const headerScrolledRef = useRef(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    let raf = 0;
    const hero = document.querySelector('.home-hero');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      if (!headerScrolledRef.current && y > 56) {
        headerScrolledRef.current = true;
        setHeaderScrolled(true);
      } else if (headerScrolledRef.current && y < 8) {
        headerScrolledRef.current = false;
        setHeaderScrolled(false);
      }
      if (hero && !reduce) {
        const p = Math.min(Math.max(y / 200, 0), 1);
        hero.style.transform = `translateX(${p * 80}px)`;
        hero.style.opacity = String(1 - p);
      }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <header className={`app-header home-header${headerScrolled ? ' home-header--compact' : ''}`}>
      <div className="home-header-grid">
        <div className="home-header-address home-address-row">
          <div className="home-address-pin">
            <svg aria-hidden="true" style={{ color: '#ffe8b4', display: 'block' }} xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" /></svg>
          </div>
          <div className="home-address-text">
            <p className="home-address-label" style={{ fontSize: 10 }}>Entregar en</p>
            <p className="home-address-value" style={{ fontSize: 13, fontWeight: 600, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {mounted && user?.direccion ? user.direccion : 'Completa tu perfil'}
            </p>
          </div>
          <svg className="home-address-chevron" aria-hidden="true" style={{ fontSize: 10 }} xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M6 9l6 6 6-6" /></svg>
        </div>

        <form action="/comercios" method="get" className="home-header-search" style={{ position: 'relative' }}>
          <input
            className="home-search-input"
            type="search"
            name="q"
            placeholder="¿Qué quieres pedir hoy?"
            aria-label="Buscar productos y comercios"
            style={{
              width: '100%', padding: '12px 16px 12px 48px', borderRadius: 9999, fontSize: 14,
            }}
          />
          <svg aria-hidden="true" style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', color: '#ffe8b4' }} xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></svg>
          <button type="submit" aria-label="Buscar" style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', background: '#ffe8b4', padding: 8, borderRadius: '50%', cursor: 'pointer', border: 'none', display: 'flex' }}>
            <svg style={{ color: '#5e244e', display: 'block' }} xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></svg>
          </button>
        </form>
      </div>
    </header>
  );
}
