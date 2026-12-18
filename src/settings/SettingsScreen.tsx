import {Download, HardDrive, RefreshCw, ShieldCheck} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {IosInstallGuide} from '../learn/IosInstallGuide';
import {AppUpdaterState} from '../pwa/useAppUpdater';
import {PwaPlatformState} from '../pwa/usePwaPlatform';
import {
  formatBytes,
  readStorageDiagnostics,
  requestPersistentStorage,
} from '../storage/storageQuota';
import {useEditorSettings} from '../storage/useEditorSettings';
import {CutPlaneCustomizeSection} from '../scene/CutPlaneCustomizeSection';
import {MirrorLineCustomizeSection} from '../scene/MirrorLineCustomizeSection';
import {APP_VERSION, StorageDiagnostics} from '../types/forma';
import {ScaleAccessibilityControl} from './ScaleAccessibilityControl';

interface SettingsScreenProps {
  projectCount: number;
  platform: PwaPlatformState;
  updater: AppUpdaterState;
}

export function SettingsScreen({
  projectCount,
  platform,
  updater,
}: SettingsScreenProps) {
  const [diag, setDiag] = useState<StorageDiagnostics | null>(null);
  const [persistFeedback, setPersistFeedback] = useState<string | null>(null);
  const {editorSettings, updateEditorSettings} = useEditorSettings();

  const refreshDiagnostics = useCallback(async () => {
    const next = await readStorageDiagnostics();
    setDiag(next);
  }, []);

  useEffect(() => {
    refreshDiagnostics();
  }, [refreshDiagnostics, projectCount]);

  const handleRequestPersistence = async () => {
    const res = await requestPersistentStorage();
    if (!res.supported) {
      setPersistFeedback(
        'Este navegador no ofrece solicitud manual de almacenamiento persistente.'
      );
    } else if (res.granted) {
      setPersistFeedback(
        'Almacenamiento persistente activado: el sistema protegerá tus datos.'
      );
    } else {
      setPersistFeedback(
        'El navegador aún no otorgó persistencia. Añadir la app a pantalla de inicio ayuda a mantenerla.'
      );
    }
    await refreshDiagnostics();
  };

  const handleNativeInstall = async () => {
    await platform.triggerNativeInstall();
  };

  return (
    <div className="space-y-6 pt-2">
      <header className="space-y-1">
        <h1 className="font-display text-2xl font-bold text-[#F3F4F6]">Ajustes</h1>
        <p className="text-sm text-[#9CA3AF]">
          Almacenamiento local, instalación y control de versiones.
        </p>
      </header>

      {/* Almacenamiento */}
      <section className="rounded-2xl bg-[#141821] border border-white/10 p-4 space-y-4">
        <div className="flex items-center gap-2.5">
          <HardDrive className="w-5 h-5 text-blue-400 shrink-0" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-[#F3F4F6]">
            Almacenamiento local
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
          <div className="rounded-xl bg-[#0F131D] border border-white/10 p-3">
            <p className="text-xs text-[#9CA3AF]">Espacio usado</p>
            <p className="font-mono-tabular text-base font-semibold text-[#F3F4F6] mt-0.5">
              {diag?.usageBytes !== null && diag?.usageBytes !== undefined
                ? formatBytes(diag.usageBytes)
                : 'No disponible'}
            </p>
          </div>

          <div className="rounded-xl bg-[#0F131D] border border-white/10 p-3">
            <p className="text-xs text-[#9CA3AF]">Espacio disponible</p>
            <p className="font-mono-tabular text-base font-semibold text-[#F3F4F6] mt-0.5">
              {diag?.quotaBytes !== null && diag?.quotaBytes !== undefined
                ? formatBytes(diag.quotaBytes)
                : 'No disponible'}
            </p>
          </div>

          <div className="rounded-xl bg-[#0F131D] border border-white/10 p-3 col-span-2 sm:col-span-1">
            <p className="text-xs text-[#9CA3AF]">Motor y estado</p>
            <p className="text-sm font-semibold text-[#F3F4F6] mt-0.5">
              {diag?.backend === 'indexeddb' ? 'IndexedDB' : 'Respaldo local'} ·{' '}
              {diag?.persisted ? 'Persistente' : 'Estándar'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRequestPersistence}
          className="w-full sm:w-auto min-h-[48px] px-4 rounded-xl bg-[#1C2230] border border-white/12 text-sm font-semibold text-[#F3F4F6] flex items-center justify-center gap-2 hover:bg-[#242C3D] active:scale-[0.98] transition-all"
        >
          <ShieldCheck className="w-4 h-4 text-blue-400" aria-hidden="true" />
          <span>Solicitar almacenamiento persistente</span>
        </button>

        {persistFeedback && (
          <p className="text-xs text-[#D1D5DB] leading-relaxed">{persistFeedback}</p>
        )}
      </section>

      {/* Accesibilidad y Personalización */}
      <ScaleAccessibilityControl
        scaleMode={editorSettings.scaleMode}
        onChangeScaleMode={(scaleMode) =>
          updateEditorSettings({...editorSettings, scaleMode})
        }
      />

      <CutPlaneCustomizeSection
        settings={editorSettings}
        onChangeSettings={updateEditorSettings}
      />

      <MirrorLineCustomizeSection
        settings={editorSettings}
        onChangeSettings={updateEditorSettings}
      />

      {/* Instalación en iPhone / Web */}
      <IosInstallGuide isStandalone={platform.isStandalone} />

      {platform.canPromptInstall && (
        <section className="rounded-2xl bg-[#141821] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#F3F4F6]">
              Instalar aplicación
            </h2>
            <p className="text-xs text-[#9CA3AF]">
              Este navegador permite instalar Forma-3D directamente como app.
            </p>
          </div>
          <button
            type="button"
            onClick={handleNativeInstall}
            className="min-h-[48px] px-4 rounded-xl bg-blue-600 text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-blue-500 whitespace-nowrap"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Instalar app</span>
          </button>
        </section>
      )}

      {/* Versión y actualizaciones */}
      <section className="rounded-2xl bg-[#141821] border border-white/10 p-4 space-y-4">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-[#F3F4F6]">
              Versión y modo sin conexión
            </h2>
            <p className="text-sm text-[#9CA3AF] mt-0.5">
              {import.meta.env.DEV
                ? 'Caché sin conexión activa en compilación de producción.'
                : updater.swSupported
                  ? updater.swReady
                    ? 'Caché sin conexión lista para abrir sin internet.'
                    : 'Registrando caché sin conexión…'
                  : 'Service Worker no disponible en este navegador.'}
            </p>
          </div>
          <span className="font-mono-tabular text-sm text-[#D1D5DB] shrink-0">
            {APP_VERSION}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => void updater.checkForUpdates()}
            className="min-h-[48px] px-4 rounded-2xl bg-[#1C2230] border border-white/12 text-base font-semibold text-[#F3F4F6] flex items-center justify-center gap-2 hover:bg-[#242C3D] cursor-pointer"
          >
            <RefreshCw className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
            <span>Buscar actualización</span>
          </button>

          <button
            type="button"
            onClick={updater.simulateNewVersion}
            className="min-h-[48px] px-4 rounded-2xl bg-[#1C2230] border border-white/12 text-base font-semibold text-[#E5E7EB] hover:bg-[#242C3D] cursor-pointer"
          >
            Simular versión nueva
          </button>
        </div>

        {updater.pendingRelease && (
          <button
            type="button"
            onClick={updater.openUpdateModal}
            className="w-full min-h-[48px] px-4 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-base font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Actualizar ahora a v{updater.pendingRelease.version}</span>
          </button>
        )}

        {updater.lastCheckMessage && (
          <p className="text-sm text-[#D1D5DB] leading-relaxed">
            {updater.lastCheckMessage}
          </p>
        )}
      </section>
    </div>
  );
}
