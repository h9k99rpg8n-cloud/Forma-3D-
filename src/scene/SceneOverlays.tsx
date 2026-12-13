import {
  EditorSettings,
  LightKind,
  MaterialPresetId,
  PrimitiveKind,
  SaveStatus,
  SceneObjectRecord,
  SkyPresetKind,
  SkySettings,
} from '../types/forma';
import {AddLightSheet} from './AddLightSheet';
import {AddPrimitiveSheet} from './AddPrimitiveSheet';
import {ContextualPanelId} from './BottomContextualBar';
import {EditorSettingsPopover} from './EditorSettingsPopover';
import {ExportModelSheet} from './ExportModelSheet';
import {GraphicsCapabilities} from './graphicsProbe';
import {HistoryEntry} from './historyCommands';
import {HistorySheet} from './HistorySheet';
import {isLightKind} from './lightCatalog';
import {LightPropsPopover} from './LightPropsPopover';
import {LightTemperaturePopover} from './LightTemperaturePopover';
import {MaterialBasePopover} from './MaterialBasePopover';
import {MaterialPresetsPopover} from './MaterialPresetsPopover';
import {ModelExportFormat, ModelExportResult} from './modelExporter';
import {SceneListSheet} from './SceneListSheet';
import {SceneLoadingOverlay} from './SceneLoadingOverlay';
import {LightPropsPatch} from './sceneObjectUpdates';
import {SkyPopover} from './SkyPopover';
import {TexturePopover} from './TexturePopover';

interface SceneOverlaysProps {
  projectName: string;
  activePanel: ContextualPanelId;
  objects: SceneObjectRecord[];
  selectedObjectId: string | null;
  selectedObject: SceneObjectRecord | null;
  editorSettings: EditorSettings;
  saveStatus: SaveStatus;
  graphicsInfo: GraphicsCapabilities | null;
  historyEntries: HistoryEntry[];
  historyCursor: number;
  ready: boolean;
  progress: number;
  statusText: string;
  loadError: string | null;
  contextLost: boolean;
  onClosePanel: () => void;
  onSelectPrimitive: (kind: PrimitiveKind) => void;
  onSelectLight: (kind: LightKind) => void;
  onSelectFromList: (objectId: string) => void;
  onRenameObject: (objectId: string, nextName: string) => void;
  onToggleVisibility: (objectId: string) => void;
  onPreviewColor: (objectId: string, hex: string) => void;
  onCommitColor: (objectId: string, nextHex: string) => void;
  onPreviewColorTemp: (objectId: string, kelvin: number | undefined) => void;
  onCommitColorTemp: (objectId: string, kelvin: number | undefined) => void;
  onPreviewLightProps: (objectId: string, patch: LightPropsPatch) => void;
  onCommitLightProps: (objectId: string, patch: LightPropsPatch) => void;
  textureBusy: boolean;
  textureError: string | null;
  onToggleMaterialPreset: (
    objectId: string,
    presetId: MaterialPresetId | undefined
  ) => void;
  onImportTexture: (objectId: string, file: File) => void;
  onClearTexture: (objectId: string) => void;
  onClearTextureError: () => void;
  onExportModel: (format: ModelExportFormat) => Promise<ModelExportResult | null>;
  sky: SkySettings;
  skyBusy: boolean;
  skyError: string | null;
  onSelectSkyPreset: (preset: SkyPresetKind) => void;
  onPreviewSky: (patch: Partial<SkySettings>) => void;
  onCommitSky: (patch: Partial<SkySettings>, explicitLabel?: string) => void;
  onImportCustomSky: (file: File) => void;
  onClearSkyError: () => void;
  onChangeSettings: (next: EditorSettings) => void;
  onSaveNow: () => void;
  onJumpToHistory: (index: number) => void;
  onBackFromError: () => void;
  onBackFromContextLost: () => void;
}

export function SceneOverlays({
  projectName,
  activePanel,
  objects,
  selectedObjectId,
  selectedObject,
  editorSettings,
  saveStatus,
  graphicsInfo,
  historyEntries,
  historyCursor,
  ready,
  progress,
  statusText,
  loadError,
  contextLost,
  onClosePanel,
  onSelectPrimitive,
  onSelectLight,
  onSelectFromList,
  onRenameObject,
  onToggleVisibility,
  onPreviewColor,
  onCommitColor,
  onPreviewColorTemp,
  onCommitColorTemp,
  onPreviewLightProps,
  onCommitLightProps,
  textureBusy,
  textureError,
  onToggleMaterialPreset,
  onImportTexture,
  onClearTexture,
  onClearTextureError,
  onExportModel,
  sky,
  skyBusy,
  skyError,
  onSelectSkyPreset,
  onPreviewSky,
  onCommitSky,
  onImportCustomSky,
  onClearSkyError,
  onChangeSettings,
  onSaveNow,
  onJumpToHistory,
  onBackFromError,
  onBackFromContextLost,
}: SceneOverlaysProps) {
  const lightMode =
    activePanel === 'light_intensity' || activePanel === 'light_shadows'
      ? activePanel
      : null;
  const visibleMeshCount = objects.filter(
    (obj) => !isLightKind(obj.kind) && obj.visible !== false
  ).length;

  return (
    <>
      <AddPrimitiveSheet
        open={activePanel === 'add'}
        onClose={onClosePanel}
        onSelect={onSelectPrimitive}
      />

      <AddLightSheet
        open={activePanel === 'add_light'}
        onClose={onClosePanel}
        onSelect={onSelectLight}
      />

      <SkyPopover
        open={activePanel === 'sky'}
        sky={sky}
        skyBusy={skyBusy}
        skyError={skyError}
        onClose={onClosePanel}
        onSelectPreset={onSelectSkyPreset}
        onPreviewSky={onPreviewSky}
        onCommitSky={onCommitSky}
        onImportCustomSky={onImportCustomSky}
        onClearError={onClearSkyError}
      />

      <SceneListSheet
        open={activePanel === 'scene'}
        objects={objects}
        selectedObjectId={selectedObjectId}
        onClose={onClosePanel}
        onSelectObject={onSelectFromList}
        onRenameObject={onRenameObject}
        onToggleVisibility={onToggleVisibility}
      />

      <MaterialBasePopover
        open={activePanel === 'material'}
        selectedObject={selectedObject}
        onClose={onClosePanel}
        onPreviewColor={onPreviewColor}
        onCommitColor={onCommitColor}
      />

      <LightTemperaturePopover
        open={activePanel === 'light_temp'}
        selectedObject={selectedObject}
        onClose={onClosePanel}
        onPreviewColorTemp={onPreviewColorTemp}
        onCommitColorTemp={onCommitColorTemp}
      />

      <MaterialPresetsPopover
        open={activePanel === 'material_presets'}
        selectedObject={selectedObject}
        onClose={onClosePanel}
        onTogglePreset={onToggleMaterialPreset}
      />

      <TexturePopover
        open={activePanel === 'material_texture'}
        selectedObject={selectedObject}
        busy={textureBusy}
        error={textureError}
        onClose={onClosePanel}
        onImportTexture={onImportTexture}
        onClearTexture={onClearTexture}
        onClearError={onClearTextureError}
      />

      <ExportModelSheet
        open={activePanel === 'export'}
        projectName={projectName}
        visibleMeshCount={visibleMeshCount}
        onClose={onClosePanel}
        onExportModel={onExportModel}
      />

      <LightPropsPopover
        mode={lightMode}
        selectedObject={selectedObject}
        onClose={onClosePanel}
        onPreviewLightProps={onPreviewLightProps}
        onCommitLightProps={onCommitLightProps}
      />

      <EditorSettingsPopover
        open={activePanel === 'settings'}
        settings={editorSettings}
        saveStatus={saveStatus}
        graphicsInfo={graphicsInfo}
        onChangeSettings={onChangeSettings}
        onSaveNow={onSaveNow}
        onClose={onClosePanel}
      />

      <HistorySheet
        open={activePanel === 'history'}
        entries={historyEntries}
        cursor={historyCursor}
        onClose={onClosePanel}
        onSelectIndex={onJumpToHistory}
      />

      {contextLost && (
        <div className="fixed inset-0 z-40 bg-[#0B0D12]/90 flex flex-col items-center justify-center px-6 text-center space-y-4">
          <p className="text-base font-semibold text-[#F3F4F6]">
            Se interrumpió el contexto gráfico 3D
          </p>
          <button
            type="button"
            onClick={onBackFromContextLost}
            className="min-h-[48px] px-5 rounded-2xl bg-blue-600 text-white text-sm font-semibold cursor-pointer"
          >
            Volver al gestor
          </button>
        </div>
      )}

      {!ready && (
        <SceneLoadingOverlay
          projectName={projectName}
          progress={progress}
          statusText={statusText}
          error={loadError}
          onBack={onBackFromError}
        />
      )}
    </>
  );
}
