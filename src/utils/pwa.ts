/**
 * PWA (Progressive Web App) Manager
 * Controla o registro do Service Worker e o fluxo de instalação no celular e desktop.
 */

import { useState, useEffect } from 'react';

let deferredPrompt: any = null;
const installListeners = new Set<(canInstall: boolean) => void>();

export function registerServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        console.log('[PWA] Service Worker registrado com sucesso:', reg.scope);

        // Verifica se há atualizações pendentes
        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                console.log('[PWA] Nova versão disponível do SuperLocução!');
              }
            });
          }
        });
      })
      .catch((err) => {
        console.warn('[PWA] Erro ao registrar Service Worker:', err);
      });
  });

  // Captura o evento nativo de instalação do Chrome / Android / Edge
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    deferredPrompt = e;
    installListeners.forEach((listener) => listener(true));
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installListeners.forEach((listener) => listener(false));
    console.log('[PWA] SuperLocução instalado com sucesso no dispositivo!');
  });
}

export function isPwaInstalled(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as any).standalone === true ||
    document.referrer.includes('android-app://')
  );
}

export function isIosDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const userAgent = window.navigator.userAgent.toLowerCase();
  return /iphone|ipad|ipod/.test(userAgent);
}

export async function triggerPwaInstall(): Promise<'accepted' | 'dismissed' | 'unsupported'> {
  if (!deferredPrompt) {
    return 'unsupported';
  }

  try {
    deferredPrompt.prompt();
    const choiceResult = await deferredPrompt.userChoice;
    deferredPrompt = null;
    installListeners.forEach((listener) => listener(false));
    return choiceResult.outcome;
  } catch (err) {
    console.warn('[PWA] Erro ao acionar diálogo de instalação:', err);
    return 'unsupported';
  }
}

export function usePwaInstall() {
  const [canInstall, setCanInstall] = useState<boolean>(() => Boolean(deferredPrompt));
  const [isInstalled, setIsInstalled] = useState<boolean>(() => isPwaInstalled());
  const [isIos, setIsIos] = useState<boolean>(() => isIosDevice());

  useEffect(() => {
    setIsInstalled(isPwaInstalled());
    setIsIos(isIosDevice());

    const updateInstallable = (installable: boolean) => {
      setCanInstall(installable);
    };

    installListeners.add(updateInstallable);
    return () => {
      installListeners.delete(updateInstallable);
    };
  }, []);

  return {
    canInstall,
    isInstalled,
    isIos,
    install: triggerPwaInstall,
  };
}
