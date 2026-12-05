import { initializeApp } from 'firebase/app';
import { getMessaging, getToken, onMessage } from 'firebase/messaging';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

let app = null;
let messaging = null;

try {
  if (firebaseConfig.apiKey) {
    app = initializeApp(firebaseConfig);
    messaging = getMessaging(app);
  }
} catch (e) {
  console.warn('Firebase no configurado:', e.message);
}

export function notifPermission() {
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

export async function requestFcmToken() {
  if (!messaging) return null;
  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      console.warn('Permiso de notificaciones no concedido:', permission);
      return null;
    }
    // Fuerza una suscripción NUEVA: si la actual quedó vencida (FCM responde
    // "unregistered"), getToken() devuelve el mismo token muerto. Al
    // desuscribirnos y volver a pedir, FCM registra un token válido.
    const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    const existing = await registration.pushManager.getSubscription();
    if (existing) await existing.unsubscribe();
    const currentToken = await getToken(messaging, {
      serviceWorkerRegistration: registration,
      vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY
    });
    return currentToken || null;
  } catch (error) {
    console.error('Error obteniendo token FCM:', error.message);
    return null;
  }
}

// Renueva el token sin pedir permiso ni recrear la suscripción.
// SIEMPRE usa la registration de firebase-messaging-sw.js: si no se indica,
// getToken cae en el service worker del PWA (sw.js), que no muestra notificaciones.
export async function refreshFcmToken() {
  if (!messaging) return null;
  if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') return null;
  try {
    const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    const currentToken = await getToken(messaging, {
      serviceWorkerRegistration: registration,
      vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY
    });
    return currentToken || null;
  } catch (error) {
    console.warn('Error renovando token FCM:', error.message);
    return null;
  }
}

export function onForegroundMessage(callback) {
  if (!messaging) return null;
  return onMessage(messaging, callback);
}
