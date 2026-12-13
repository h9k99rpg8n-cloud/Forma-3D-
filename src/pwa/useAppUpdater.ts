import {useCallback, useEffect, useRef, useState} from 'react';
import {registerSW} from 'virtual:pwa-register';
import {APP_VERSION, UpdateReleaseInfo} from '../types/forma';
import {
  clearAppliedVersionMarkIfCurrent,
  fetchServerReleaseMeta,
  isStrictlyNewerVersion,
  markVersionApplied,
  queryWorkerVersion,
  ServerReleaseMeta,
  wasVersionAlreadyApplied,
} from './versionCompare';

export interface AppUpdaterState {
  swSupported: boolean;
  swReady: boolean;
  pendingRelease: UpdateReleaseInfo | null;
  updateModalOpen: boolean;
  lastCheckMessage: string | null;
  openUpdateModal: () => void;
  closeUpdateModal: () => void;
  applyPendingUpdate: () => Promise<void>;
  dismissUpdateLater: () => void;
  checkForUpdates: () => Promise<void>;
  simulateNewVersion: () => void;
}

function buildReleaseInfo(
  version: string,
  meta?: ServerReleaseMeta | null
): UpdateReleaseInfo {
  return {
    version,
    summary: meta?.summary ?? `La versión ${version} está lista para aplicarse.`,
    highlights:
      meta?.highlights && meta.highlights.length > 0
        ? meta.highlights
        : [
            'Tus proyectos locales en IndexedDB permanecen intactos.',
            'La caché sin conexión se renovará al reiniciar.',
          ],
    isSimulated: false,
  };
}

export function useAppUpdater(options?: {
  onBeforeApplyUpdate?: () => Promise<void>;
}): AppUpdaterState {
  const swSupported = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  const [swReady, setSwReady] = useState(false);
  const [pendingRelease, setPendingRelease] = useState<UpdateReleaseInfo | null>(null);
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
    async (reg: ServiceWorkerRegistration | null | undefined): Promise<string | null> => {
      const waiting = reg?.waiting;
      if (!waiting) {
        setPendingRelease((prev) => (prev?.isSimulated ? prev : null));
        return null;
      }

      const [workerVersion, serverMeta] = await Promise.all([
        queryWorkerVersion(waiting),
        fetchServerReleaseMeta(),
      ]);
      const resolvedVersion = workerVersion ?? serverMeta?.version ?? null;

      if (
        !resolvedVersion ||
        !isStrictlyNewerVersion(resolvedVersion, APP_VERSION) ||
        wasVersionAlreadyApplied(resolvedVersion)
      ) {
        // Active page already matches or is ahead of waiting worker: never show update prompt.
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
      if (now - lastBackgroundCheckAt < 60_000) return;
      lastBackgroundCheckAt = now;
      const reg = registrationRef.current;
      if (!reg) return;
      void reg
        .update()
        .then(() => inspectWaitingWorker(reg))
        .catch(() => {});
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkRegInBackground();
      }
    };

    window.addEventListener('online', checkRegInBackground);
    document.addEventListener('visibilitychange', onVisibilityChange);

    registerSW({
      immediate: false,
      onNeedRefresh() {
        const reg = registrationRef.current;
        if (reg) {
          void inspectWaitingWorker(reg);
        } else {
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
          if (registration.waiting) {
            void inspectWaitingWorker(registration);
          }
          registration.addEventListener('updatefound', () => {
            const installing = registration.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (
                installing.state === 'installed' &&
                navigator.serviceWorker.controller
              ) {
                void inspectWaitingWorker(registration);
              }
            });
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
    if (!swSupported) {
      setLastCheckMessage('Este navegador no admite Service Worker.');
      return;
    }
    if (import.meta.env.DEV) {
      setLastCheckMessage(`Ya estás usando la versión actual (${APP_VERSION}).`);
      return;
    }
    try {
      const reg =
        registrationRef.current ?? (await navigator.serviceWorker.getRegistration());
      if (!reg) {
        setLastCheckMessage(`Ya estás usando la versión actual (${APP_VERSION}).`);
        return;
      }
      registrationRef.current = reg;
      await reg.update();
      const foundVersion = await inspectWaitingWorker(reg);
      if (foundVersion) {
        setLastCheckMessage(`Se encontró la versión ${foundVersion} lista para aplicar.`);
      } else {
        setLastCheckMessage(`Ya estás usando la versión actual (${APP_VERSION}).`);
      }
    } catch {
      setLastCheckMessage('No se pudo comprobar en este momento (modo sin conexión).');
    }
  }, [swSupported, inspectWaitingWorker]);

  const simulateNewVersion = useCallback(() => {
    setPendingRelease({
      version: '0.4.6 (simulación)',
      summary: 'Simulación de descarga completa en segundo plano sin recarga automática.',
      highlights: [
        'Comprueba que la app esperó tu confirmación antes de actualizar.',
        'Todos tus proyectos locales siguen intactos.',
        'Al confirmar, se cierra el aviso sin borrar datos.',
      ],
      isSimulated: true,
    });
    setLastCheckMessage('Se activó el aviso de prueba en el gestor.');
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
      markVersionApplied(pendingRelease.version);
      setPendingRelease(null);
      setUpdateModalOpen(false);

      const reg =
        registrationRef.current ?? (await navigator.serviceWorker.getRegistration());
      const waiting = reg?.waiting;
      if (waiting) {
        allowReloadRef.current = true;
        waiting.postMessage({type: 'SKIP_WAITING'});
        window.setTimeout(() => {
          if (allowReloadRef.current && !reloadedRef.current) {
            reloadedRef.current = true;
            window.location.reload();
          }
        }, 1200);
      } else {
        reloadedRef.current = true;
        window.location.reload();
      }
    } finally {
      applyingRef.current = false;
    }
  }, [pendingRelease]);

  const dismissUpdateLater = useCallback(() => {
    setUpdateModalOpen(false);
  }, []);

  return {
    swSupported,
    swReady,
    pendingRelease,
    updateModalOpen,
    lastCheckMessage,
    openUpdateModal: () => setUpdateModalOpen(true),
    closeUpdateModal: () => setUpdateModalOpen(false),
    applyPendingUpdate,
    dismissUpdateLater,
    checkForUpdates,
    simulateNewVersion,
  };
}
