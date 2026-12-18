import {useCallback, useEffect, useRef, useState} from 'react';
import {registerSW} from 'virtual:pwa-register';
import {APP_VERSION, UpdateReleaseInfo} from '../types/forma';
import {
  buildReleaseInfo,
  buildSimulatedReleaseInfo,
  clearAppliedVersionMarkIfCurrent,
  consumeJustUpdatedRelease,
  fetchServerReleaseMeta,
  isStrictlyNewerVersion,
  markVersionApplied,
  queryWorkerVersion,
  savePendingJustUpdatedRelease,
  waitForInstalledWorker,
  wasVersionAlreadyApplied,
} from './versionCompare';

export interface AppUpdaterState {
  swSupported: boolean;
  swReady: boolean;
  pendingRelease: UpdateReleaseInfo | null;
  justUpdatedRelease: UpdateReleaseInfo | null;
  updateModalOpen: boolean;
  lastCheckMessage: string | null;
  openUpdateModal: () => void;
  closeUpdateModal: () => void;
  dismissJustUpdated: () => void;
  applyPendingUpdate: () => Promise<void>;
  dismissUpdateLater: () => void;
  checkForUpdates: () => Promise<void>;
  simulateNewVersion: () => void;
}

export function useAppUpdater(options?: {
  onBeforeApplyUpdate?: () => Promise<void>;
}): AppUpdaterState {
  // Dentro de la app iOS (Capacitor) no hay service worker ni actualizaciones
  // web: la versión llega con una app nueva. En web/PWA no cambia nada.
  const isNativeApp =
    typeof window !== 'undefined' &&
    (window.location.protocol === 'capacitor:' ||
      Boolean(
        (window as {Capacitor?: {isNativePlatform?: () => boolean}}).Capacitor
          ?.isNativePlatform?.()
      ));
  const swSupported =
    !isNativeApp && typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  const [swReady, setSwReady] = useState(false);
  const [pendingRelease, setPendingRelease] = useState<UpdateReleaseInfo | null>(null);
  const [justUpdatedRelease, setJustUpdatedRelease] =
    useState<UpdateReleaseInfo | null>(null);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [lastCheckMessage, setLastCheckMessage] = useState<string | null>(null);

  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const initializedRef = useRef(false);
  const applyingRef = useRef(false);
  const allowReloadRef = useRef(false);
  const reloadedRef = useRef(false);
  const beforeApplyRef = useRef(options?.onBeforeApplyUpdate);
  beforeApplyRef.current = options?.onBeforeApplyUpdate;

  const inspectWaitingWorker = useCallback(
    async (
      reg: ServiceWorkerRegistration | null | undefined,
      options?: {allowServerFallback?: boolean}
    ): Promise<string | null> => {
      const serverMetaPromise = fetchServerReleaseMeta();
      const waiting = reg
        ? reg.waiting ?? (await waitForInstalledWorker(reg, 4500))
        : null;

      const [workerVersion, serverMeta] = await Promise.all([
        waiting ? queryWorkerVersion(waiting) : Promise.resolve(null),
        serverMetaPromise,
      ]);

      const resolvedVersion =
        workerVersion ?? (options?.allowServerFallback || waiting ? serverMeta?.version ?? null : null);

      if (
        !resolvedVersion ||
        !isStrictlyNewerVersion(resolvedVersion, APP_VERSION) ||
        wasVersionAlreadyApplied(resolvedVersion)
      ) {
        if (!waiting && !options?.allowServerFallback) return null;
        setPendingRelease((prev) => (prev?.isSimulated ? prev : null));
        setUpdateModalOpen(false);
        return null;
      }

      const matchingMeta =
        serverMeta && serverMeta.version === resolvedVersion ? serverMeta : null;
      setPendingRelease(buildReleaseInfo(resolvedVersion, matchingMeta));
      return resolvedVersion;
    },
    []
  );

  useEffect(() => {
    clearAppliedVersionMarkIfCurrent(APP_VERSION);
    const updatedNotice = consumeJustUpdatedRelease(APP_VERSION);
    if (updatedNotice) {
      setJustUpdatedRelease(updatedNotice);
      if (updatedNotice.highlights.length === 0) {
        void fetchServerReleaseMeta().then((meta) => {
          if (meta && meta.version === APP_VERSION) {
            setJustUpdatedRelease(buildReleaseInfo(APP_VERSION, meta));
          }
        });
      }
    }
  }, []);

  useEffect(() => {
    if (!swSupported || initializedRef.current) return;
    initializedRef.current = true;

    const triggerSingleReload = () => {
      if (!allowReloadRef.current || reloadedRef.current) return;
      reloadedRef.current = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener('controllerchange', triggerSingleReload);

    if (import.meta.env.DEV) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .catch(() => {});
      return () => {
        navigator.serviceWorker.removeEventListener('controllerchange', triggerSingleReload);
      };
    }

    let lastBackgroundCheckAt = 0;
    const checkRegInBackground = () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      const now = Date.now();
      if (now - lastBackgroundCheckAt < 45_000) return;
      lastBackgroundCheckAt = now;
      const reg = registrationRef.current;
      if (!reg) return;
      void reg
        .update()
        .then(() => inspectWaitingWorker(reg, {allowServerFallback: true}))
        .catch(() => {});
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') checkRegInBackground();
    };

    window.addEventListener('online', checkRegInBackground);
    document.addEventListener('visibilitychange', onVisibilityChange);

    registerSW({
      immediate: true,
      onNeedRefresh() {
        const reg = registrationRef.current;
        if (reg) void inspectWaitingWorker(reg);
        else {
          void navigator.serviceWorker.getRegistration().then((r) => {
            registrationRef.current = r ?? null;
            return inspectWaitingWorker(r);
          });
        }
      },
      onOfflineReady() {
        setSwReady(true);
      },
      onRegisteredSW(_swUrl, registration) {
        if (registration) {
          registrationRef.current = registration;
          setSwReady(true);
          if (registration.waiting || registration.installing) {
            void inspectWaitingWorker(registration);
          }
          registration.addEventListener('updatefound', () => {
            void inspectWaitingWorker(registration);
          });
        }
      },
      onRegisterError() {
        setSwReady(false);
      },
    });

    return () => {
      window.removeEventListener('online', checkRegInBackground);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      navigator.serviceWorker.removeEventListener('controllerchange', triggerSingleReload);
    };
  }, [swSupported, inspectWaitingWorker]);

  const checkForUpdates = useCallback(async () => {
    if (isNativeApp) {
      setLastCheckMessage(
        `Estás usando la app instalada (${APP_VERSION}). Las actualizaciones llegan con una app nueva.`
      );
      return;
    }
    if (import.meta.env.DEV) {
      setLastCheckMessage(`Ya estás usando la versión actual (${APP_VERSION}).`);
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setLastCheckMessage('Estás sin conexión. Conéctate para buscar una actualización.');
      return;
    }
    setLastCheckMessage('Buscando actualizaciones…');
    try {
      let reg: ServiceWorkerRegistration | null = null;
      if (swSupported) {
        reg =
          registrationRef.current ??
          (await navigator.serviceWorker.getRegistration()) ??
          null;
        if (reg) {
          registrationRef.current = reg;
          await navigator.serviceWorker
            .register('/sw.js', {scope: '/', updateViaCache: 'none'})
            .then((fresh) => {
              registrationRef.current = fresh;
              reg = fresh;
            })
            .catch(() => {});
          await reg.update().catch(() => {});
        }
      }

      const foundVersion = await inspectWaitingWorker(reg, {allowServerFallback: true});
      setLastCheckMessage(
        foundVersion
          ? `Nueva versión ${foundVersion} lista. Toca Actualizar ahora.`
          : `Ya estás usando la versión actual (${APP_VERSION}).`
      );
    } catch {
      setLastCheckMessage('No se pudo comprobar en este momento.');
    }
  }, [isNativeApp, swSupported, inspectWaitingWorker]);

  const simulateNewVersion = useCallback(() => {
    setPendingRelease(buildSimulatedReleaseInfo());
    setLastCheckMessage('Se activó el aviso de prueba en el gestor y Ajustes.');
  }, []);

  const applyPendingUpdate = useCallback(async () => {
    if (!pendingRelease || applyingRef.current) return;
    if (pendingRelease.isSimulated) {
      setPendingRelease(null);
      setUpdateModalOpen(false);
      setLastCheckMessage('Actualización simulada aplicada sin pérdida de proyectos.');
      return;
    }

    applyingRef.current = true;
    try {
      await beforeApplyRef.current?.();
      savePendingJustUpdatedRelease(pendingRelease);
      markVersionApplied(pendingRelease.version);
      setPendingRelease(null);
      setUpdateModalOpen(false);

      const forceCleanReload = async () => {
        if (swSupported) {
          const regs = await navigator.serviceWorker.getRegistrations().catch(() => []);
          await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
        }
        if (typeof window !== 'undefined' && 'caches' in window) {
          const keys = await window.caches.keys().catch(() => [] as string[]);
          await Promise.all(keys.map((k) => window.caches.delete(k).catch(() => false)));
        }
        if (!reloadedRef.current) {
          reloadedRef.current = true;
          window.location.reload();
        }
      };

      const reg = swSupported
        ? (registrationRef.current ?? (await navigator.serviceWorker.getRegistration()))
        : null;
      let waiting = reg?.waiting ?? null;
      if (!waiting && reg) {
        await reg.update().catch(() => {});
        waiting = reg.waiting ?? (await waitForInstalledWorker(reg, 2500));
      }

      if (waiting) {
        allowReloadRef.current = true;
        waiting.postMessage({type: 'SKIP_WAITING'});
        window.setTimeout(() => {
          if (!reloadedRef.current) void forceCleanReload();
        }, 1800);
      } else {
        await forceCleanReload();
      }
    } finally {
      applyingRef.current = false;
    }
  }, [pendingRelease, swSupported]);

  const dismissUpdateLater = useCallback(() => setUpdateModalOpen(false), []);
  const dismissJustUpdated = useCallback(() => setJustUpdatedRelease(null), []);

  return {
    swSupported, swReady, pendingRelease, justUpdatedRelease,
    updateModalOpen, lastCheckMessage,
    openUpdateModal: () => setUpdateModalOpen(true),
    closeUpdateModal: () => setUpdateModalOpen(false),
    dismissJustUpdated, applyPendingUpdate, dismissUpdateLater,
    checkForUpdates, simulateNewVersion,
  };
}
