import { useState, useEffect } from 'react';

let deferredPrompt = null;
let installed = false;
let attached = false;
const listeners = new Set();

function emit() {
  listeners.forEach((l) => l());
}

function attachListeners() {
  if (attached || typeof window === 'undefined') return;
  attached = true;
  // Si el evento beforeinstallprompt se disparó antes de que cargara este
  // módulo, lo recogemos de la captura temprana hecha en el <head>.
  if (window.__deferredInstallPrompt) deferredPrompt = window.__deferredInstallPrompt;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    window.__deferredInstallPrompt = e;
    emit();
  });
  window.addEventListener('installpromptready', () => {
    if (window.__deferredInstallPrompt) {
      deferredPrompt = window.__deferredInstallPrompt;
      emit();
    }
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    window.__deferredInstallPrompt = null;
    installed = true;
    emit();
  });
}

attachListeners();

function subscribe(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useInstallPrompt() {
  const [, setTick] = useState(0);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    attachListeners();
    const unsub = subscribe(() => setTick((t) => t + 1));
    setIsStandalone(
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
    return unsub;
  }, []);

  const promptInstall = async () => {
    if (!deferredPrompt) return false;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    deferredPrompt = null;
    emit();
    return outcome === 'accepted';
  };

  return {
    canInstall: !!deferredPrompt,
    isInstalled: installed || isStandalone,
    isStandalone,
    promptInstall,
  };
}

export function isIOS() {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function isIOSStandalone() {
  return isIOS() && typeof window !== 'undefined' && window.navigator.standalone === true;
}