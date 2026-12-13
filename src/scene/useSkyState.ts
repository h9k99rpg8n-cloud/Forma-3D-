import {MutableRefObject, RefObject, useCallback, useRef, useState} from 'react';
import {importCustomSkyFile} from '../storage/skyAssetStore';
import {SceneObjectRecord, SkyPresetKind, SkySettings} from '../types/forma';
import {HistoryActionType} from './historyCommands';
import {SceneEngineController} from './SceneEngine';
import {
  areSkySettingsEqual,
  getSkyPresetLabel,
  sanitizeSkySettings,
} from './skyDefaults';

export function buildSkyHistoryLabel(
  prev: SkySettings,
  next: SkySettings,
  explicit?: string
): string {
  if (explicit) return explicit;
  if (prev.preset !== next.preset) {
    return `Cielo: ${getSkyPresetLabel(next.preset)}`;
  }
  if (Math.abs(prev.strength - next.strength) >= 0.005) {
    return 'Fuerza del cielo';
  }
  if (Math.abs(prev.rotationDeg - next.rotationDeg) >= 0.05) {
    return 'Rotación del cielo';
  }
  if (prev.illuminate !== next.illuminate) {
    return next.illuminate ? 'Iluminar con cielo' : 'Solo fondo de cielo';
  }
  return 'Ajustar cielo';
}

export function useSkyState(params: {
  projectId: string;
  initialProjectSky: SkySettings | undefined;
  objectsRef: MutableRefObject<SceneObjectRecord[]>;
  selectedIdRef: MutableRefObject<string | null>;
  controllerRef: RefObject<SceneEngineController | null>;
  saveFnRef: MutableRefObject<
    (
      projectId: string,
      objects: SceneObjectRecord[],
      selectedObjectId: string | null,
      sky?: SkySettings
    ) => Promise<void>
  >;
  recordStepRef: MutableRefObject<
    (step: {
      actionType: Exclude<HistoryActionType, 'base'>;
      objectName: string;
      objects: SceneObjectRecord[];
      targetId: string | null;
      sky?: SkySettings;
    }) => void
  >;
}) {
  const {
    projectId,
    initialProjectSky,
    objectsRef,
    selectedIdRef,
    controllerRef,
    saveFnRef,
    recordStepRef,
  } = params;

  const initialCleanSky = sanitizeSkySettings(initialProjectSky);
  const initialSkyRef = useRef<SkySettings>(initialCleanSky);
  const skyRef = useRef<SkySettings>(initialCleanSky);

  const [committedSky, setCommittedSky] = useState<SkySettings>(initialCleanSky);
  const [liveSky, setLiveSky] = useState<SkySettings | null>(null);
  const [skyBusy, setSkyBusy] = useState(false);
  const [skyError, setSkyError] = useState<string | null>(null);

  const effectiveSky = liveSky ?? committedSky;

  const clearSkyError = useCallback(() => setSkyError(null), []);

  const previewSky = useCallback(
    (patch: Partial<SkySettings>) => {
      const next = sanitizeSkySettings({...skyRef.current, ...patch});
      setLiveSky(next);
      void controllerRef.current?.setSky(next);
    },
    [controllerRef]
  );

  const commitSky = useCallback(
    (patch: Partial<SkySettings>, explicitLabel?: string) => {
      setLiveSky(null);
      const prev = skyRef.current;
      const next = sanitizeSkySettings({...prev, ...patch});
      void controllerRef.current?.setSky(next);
      if (areSkySettingsEqual(prev, next)) return;

      skyRef.current = next;
      setCommittedSky(next);
      void saveFnRef.current(
        projectId,
        objectsRef.current,
        selectedIdRef.current,
        next
      );
      recordStepRef.current({
        actionType: 'sky',
        objectName: buildSkyHistoryLabel(prev, next, explicitLabel),
        objects: objectsRef.current,
        targetId: selectedIdRef.current,
        sky: next,
      });
    },
    [controllerRef, objectsRef, projectId, recordStepRef, saveFnRef, selectedIdRef]
  );

  const selectSkyPreset = useCallback(
    (preset: SkyPresetKind) => {
      setSkyError(null);
      if (preset === 'custom' && !skyRef.current.customAssetId) return;
      commitSky({preset}, `Cielo: ${getSkyPresetLabel(preset)}`);
    },
    [commitSky]
  );

  const importCustomSky = useCallback(
    async (file: File) => {
      setSkyBusy(true);
      setSkyError(null);
      try {
        const asset = await importCustomSkyFile(file);
        commitSky(
          {
            preset: 'custom',
            customAssetId: asset.assetId,
            customFileName: asset.fileName,
            customAspectWarning: asset.aspectWarning,
          },
          'Cielo personalizado'
        );
      } catch (err) {
        setSkyError(
          err instanceof Error
            ? err.message
            : 'No se pudo cargar la imagen del cielo.'
        );
      } finally {
        setSkyBusy(false);
      }
    },
    [commitSky]
  );

  const handleSkyAssetMissing = useCallback((fileName?: string) => {
    setSkyError(
      `No se encontró el cielo personalizado${fileName ? ` «${fileName}»` : ''} en este dispositivo. Selecciona otro modo o vuelve a importarlo.`
    );
  }, []);

  const applySkyFromHistory = useCallback(
    (nextSky: SkySettings) => {
      const clean = sanitizeSkySettings(nextSky);
      setLiveSky(null);
      setSkyError(null);
      skyRef.current = clean;
      setCommittedSky(clean);
      void controllerRef.current?.setSky(clean);
    },
    [controllerRef]
  );

  return {
    sky: effectiveSky,
    initialSkyRef,
    skyRef,
    skyBusy,
    skyError,
    clearSkyError,
    previewSky,
    commitSky,
    selectSkyPreset,
    importCustomSky,
    handleSkyAssetMissing,
    applySkyFromHistory,
  };
}
