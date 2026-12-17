import { json } from '@remix-run/node';
import { useEffect } from 'react';
import { Links, Meta, Outlet, Scripts, ScrollRestoration, isRouteErrorResponse, useLoaderData, useRouteError } from '@remix-run/react';
import styles from './styles/global.css?url';
import { AuthProvider } from './contexts/AuthContext';
import { DataProvider } from './contexts/DataContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider } from './components/Toast';
import SiteNav from './components/SiteNav';
import NotFound from './components/NotFound';
import PushListener from './components/PushListener';
import FcmTokenSync from './components/FcmTokenSync';
import NotifPermissionModal from './components/NotifPermissionModal';
import InstallBanner from './components/InstallBanner';
import BannerCookies from './components/BannerCookies';
import GoogleTagManager from './components/GoogleTagManager';

export const links = () => [
  { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
  { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
  { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700;800&display=swap' },
  { rel: 'stylesheet', href: styles },
  { rel: 'icon', href: '/logoGoPa.png' },
  { rel: 'apple-touch-icon', href: '/logoGoPa.png' },
];

export async function loader({ request }) {
  const host = new URL(request.url).host;
  return json({
    isLandingHost: host === 'domipalermo.com' || host === 'www.domipalermo.com',
  });
}

export default function App() {
  const { isLandingHost } = useLoaderData<typeof loader>();

  // Registra el service worker al iniciar para que Chrome reconozca la PWA
  // como instalable (requiere un SW con handler 'fetch' controlando el scope /).
  useEffect(() => {
    const host = window.location.hostname;
    if (host === 'domipalermo.com' || host === 'www.domipalermo.com') return;
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  return (
    <html lang="es">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
        <meta name="theme-color" content="#fee7b3" />
        <meta property="og:site_name" content="GoPalermo" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="GoPalermo" />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){window.__deferredInstallPrompt=window.__deferredInstallPrompt||null;window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__deferredInstallPrompt=e;try{window.dispatchEvent(new Event('installpromptready'));}catch(_){}});window.addEventListener('appinstalled',function(){window.__deferredInstallPrompt=null;try{window.dispatchEvent(new Event('installed'));}catch(_){}});})();`,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer = window.dataLayer || [];
function gtag(){window.dataLayer.push(arguments);}
gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' });
(function(){try{var c=JSON.parse(localStorage.getItem('gopalermo_cookies')||'null');if(c&&c.version==='2026-09'&&c.estado==='aceptadas'){gtag('consent','update',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted',analytics_storage:'granted'});}}catch(e){}})();
gtag('js', new Date());
(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','GTM-NS2M8GRN');`,
          }}
        />
        <Meta />
        <Links />
        {!isLandingHost && <link rel="manifest" href="/manifest.webmanifest" />}
      </head>
      <body>
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-NS2M8GRN"
            height="0"
            width="0"
            style={{ display: 'none', visibility: 'hidden' }}
          />
        </noscript>
        <AuthProvider>
          <DataProvider>
            <CartProvider>
              <ToastProvider>
                <Outlet />
                <SiteNav />
                <InstallBanner />
                <PushListener />
                <FcmTokenSync />
                <NotifPermissionModal />
                <BannerCookies />
                <GoogleTagManager />
              </ToastProvider>
            </CartProvider>
          </DataProvider>
        </AuthProvider>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

function Document({ children }) {
  return (
    <html lang="es">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <link rel="stylesheet" href={styles} />
        <title>GoPalermo</title>
      </head>
      <body>{children}</body>
    </html>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();
  if (isRouteErrorResponse(error) && error.status === 404) {
    return (
      <Document>
        <NotFound />
      </Document>
    );
  }
  return (
    <Document>
      <div style={{ padding: 48, textAlign: 'center', fontFamily: 'Poppins, sans-serif' }}>
        <h1 style={{ color: '#5E244E' }}>Algo salió mal</h1>
        <p style={{ color: '#6b7280' }}>Vuelve a intentarlo en unos segundos.</p>
      </div>
    </Document>
  );
}
