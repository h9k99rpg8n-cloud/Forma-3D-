import {MutableRefObject, RefObject, useCallback, useState} from 'react';
import {deleteObjectTextureAsset, importObjectTextureFile} from '../storage/textureAssetStore';
import {MaterialPresetId, SceneObjectRecord} from '../types/forma';
import {HistoryActionType} from './historyCommands';
import {isDelkaKind} from './delkaCatalog';
import {isLightKind} from './lightCatalog';
import {getMaterialPreset} from './materialPresets';
import {SceneEngineController} from './SceneEngine';
import {DEFAULT_OBJECT_COLOR, normalizeHexColor} from './transformMath';

interface UseSceneTextureActionsParams {
  objectsRef: MutableRefObject<SceneObjectRecord[]>;
  selectedIdRef: MutableRefObject<string | null>;
  controllerRef: RefObject<SceneEngineController | null>;
  commitObjects: (
    nextObjects: SceneObjectRecord[],
    nextSelectedId: string | null
  ) => void;
  recordStep: (input: {
    actionType: Exclude<HistoryActionType, 'base'>;
    objectName: string;
    objects: SceneObjectRecord[];
    targetId: string | null;
  }) => void;
}

export function useSceneTextureActions({
  objectsRef,
  selectedIdRef,
  controllerRef,
  commitObjects,
  recordStep,
}: UseSceneTextureActionsParams) {
  const [textureBusy, setTextureBusy] = useState(false);
  const [textureError, setTextureError] = useState<string | null>(null);

  const clearTextureError = useCallback(() => setTextureError(null), []);

  const setObjectMaterialPreset = useCallback(
    (objectId: string, presetId: MaterialPresetId | undefined) => {
      const target = objectsRef.current.find((item) => item.id === objectId);
      if (!target || isLightKind(target.kind) || isDelkaKind(target.kind)) return;
      if (target.materialPreset === presetId) return;

      const currentColor = normalizeHexColor(target.color);
      const nextColor =
        presetId && currentColor === DEFAULT_OBJECT_COLOR
          ? '#FFFFFF'
          : currentColor;

      if (nextColor !== currentColor) {
        controllerRef.current?.setObjectColor(objectId, nextColor);
      }
      if (target.roughness !== undefined) {
        controllerRef.current?.setObjectSurfaceProps(objectId, {roughness: undefined});
      }
      controllerRef.current?.setObjectMaterialPreset(objectId, presetId);

      const nextObjects = objectsRef.current.map((item) =>
        item.id === objectId
          ? {
              ...item,
              color: nextColor,
              materialPreset: presetId,
              roughness: undefined,
            }
          : item
      );
      commitObjects(nextObjects, selectedIdRef.current);

      const preset = getMaterialPreset(presetId);
      recordStep({
        actionType: 'material_preset',
        objectName: preset
          ? `Material ${preset.name} en ${target.name}`
          : `Quitar material de ${target.name}`,
        objects: nextObjects,
        targetId: objectId,
      });
    },
    [commitObjects, controllerRef, objectsRef, recordStep, selectedIdRef]
  );

  const importObjectTexture = useCallback(
    async (objectId: string, file: File) => {
      const target = objectsRef.current.find((item) => item.id === objectId);
      if (!target || isLightKind(target.kind) || isDelkaKind(target.kind)) return;

      setTextureBusy(true);
      setTextureError(null);
      try {
        const asset = await importObjectTextureFile(file);
        const currentTarget = objectsRef.current.find((item) => item.id === objectId);
        if (!currentTarget) {
          void deleteObjectTextureAsset(asset.assetId);
          return;
        }

        const currentColor = normalizeHexColor(currentTarget.color);
        const nextColor =
          currentColor === DEFAULT_OBJECT_COLOR ? '#FFFFFF' : currentColor;

        if (nextColor !== currentColor) {
          controllerRef.current?.setObjectColor(objectId, nextColor);
        }
        await controllerRef.current?.setObjectTexture(objectId, asset.assetId);

        const nextObjects = objectsRef.current.map((item) =>
          item.id === objectId
            ? {
                ...item,
                color: nextColor,
                textureAssetId: asset.assetId,
                textureFileName: asset.fileName,
                textureTooHeavy: asset.tooHeavyWarning,
              }
            : item
        );
        commitObjects(nextObjects, selectedIdRef.current);
        recordStep({
          actionType: 'texture',
          objectName: currentTarget.name,
          objects: nextObjects,
          targetId: objectId,
        });
      } catch (err) {
        setTextureError(
          err instanceof Error ? err.message : 'No se pudo cargar la textura.'
        );
      } finally {
        setTextureBusy(false);
      }
    },
    [commitObjects, controllerRef, objectsRef, recordStep, selectedIdRef]
  );

  const clearObjectTexture = useCallback(
    async (objectId: string) => {
      const target = objectsRef.current.find((item) => item.id === objectId);
      if (!target || !target.textureAssetId) return;

      setTextureError(null);
      await controllerRef.current?.setObjectTexture(objectId, undefined);
      const nextObjects = objectsRef.current.map((item) =>
        item.id === objectId
          ? {
              ...item,
              textureAssetId: undefined,
              textureFileName: undefined,
              textureTooHeavy: undefined,
            }
          : item
      );
      commitObjects(nextObjects, selectedIdRef.current);
      recordStep({
        actionType: 'texture',
        objectName: `Quitar de ${target.name}`,
        objects: nextObjects,
        targetId: objectId,
      });
    },
    [commitObjects, controllerRef, objectsRef, recordStep, selectedIdRef]
  );

  return {
    textureBusy,
    textureError,
    clearTextureError,
    setObjectMaterialPreset,
    importObjectTexture,
    clearObjectTexture,
  };
}
