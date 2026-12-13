import {useEffect, useState} from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{outcome: 'accepted' | 'dismissed'; platform: string}>;
}

export interface PwaPlatformState {
  isIOS: boolean;
  isStandalone: boolean;
  isOnline: boolean;
  canPromptInstall: boolean;
  triggerNativeInstall: () => Promise<boolean>;
}

export function usePwaPlatform(): PwaPlatformState {
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const ua = window.navigator.userAgent.toLowerCase();
    const isAppleMobile =
      /iphone|ipad|ipod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    setIsIOS(isAppleMobile);

    const checkStandalone = () => {
      const displayStandalone = window.matchMedia('(display-mode: standalone)').matches;
      const iosStandalone =
        (window.navigator as Navigator & {standalone?: boolean}).standalone === true;
      setIsStandalone(displayStandalone || iosStandalone);
    };

    checkStandalone();
    const mql = window.matchMedia('(display-mode: standalone)');
    const onDisplayChange = () => checkStandalone();
    mql.addEventListener?.('change', onDisplayChange);

    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setIsStandalone(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      mql.removeEventListener?.('change', onDisplayChange);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const triggerNativeInstall = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const {outcome} = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
      setIsStandalone(true);
      return true;
    }
    return false;
  };

  return {
    isIOS,
    isStandalone,
    isOnline,
    canPromptInstall: Boolean(deferredPrompt) && !isIOS && !isStandalone,
    triggerNativeInstall,
  };
}
