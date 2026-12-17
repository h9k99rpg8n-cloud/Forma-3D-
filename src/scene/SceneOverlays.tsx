import {
  DelkaFilterId, EditorSettings, LightKind, MaterialPresetId, PrimitiveKind, SaveStatus,
  SceneFolderRecord, SceneGroupRecord, SceneObjectRecord, SkyPresetKind, SkySettings,
} from '../types/forma';
import {AddLightSheet} from './AddLightSheet';
import {AddPrimitiveSheet} from './AddPrimitiveSheet';
import {ContextualPanelId} from './BottomContextualBar';
import {DelkaFilterPopover} from './DelkaFilterPopover';
import {EditorSettingsFullscreen} from './EditorSettingsFullscreen';
import {ExportModelSheet} from './ExportModelSheet';
import {GraphicsCapabilities} from './graphicsProbe';
import {HistoryEntry} from './historyCommands';
import {HistorySheet} from './HistorySheet';
import {ImportModelSheet} from './ImportModelSheet';
import {isLightKind} from './lightCatalog';
import {ImportedModelStats} from './modelImporter';
import {isCameraKind} from './sceneCameraCatalog';
import {LightPropsPopover} from './LightPropsPopover';
import {LightTemperaturePopover} from './LightTemperaturePopover';
import {MaterialBasePopover} from './MaterialBasePopover';
import {MaterialPresetsPopover} from './MaterialPresetsPopover';
import {MaterialSurfacePopover} from './MaterialSurfacePopover';
import {MediosPopover} from './MediosPopover';
import {ModelExportFormat, ModelExportResult} from './modelExporter';
import {DeleteConfirmTarget, SceneDeleteConfirmModal} from './SceneDeleteConfirmModal';
import {SceneListSheet} from './SceneListSheet';
import {SceneLoadingOverlay} from './SceneLoadingOverlay';
import {LightPropsPatch, MaterialSurfacePatch} from './sceneObjectUpdates';
import {SeparateMode} from './meshSeparateOps';
import {SeparateOptionsPopover} from './SeparateOptionsPopover';
import {SkyPopover} from './SkyPopover';
import {SubdivideLevel, SubdivideMode} from './meshSubdivide';
import {SubdividePopover} from './SubdividePopover';
import {TextPropsPatch} from './textCatalog';
import {TextPanelMode, TextPropsPopover} from './TextPropsPopover';
import {TexturePopover} from './TexturePopover';

interface SceneOverlaysProps {
  projectName: string;
  optimizedMode?: boolean;
  activePanel: ContextualPanelId;
  objects: SceneObjectRecord[];
  folders: SceneFolderRecord[];
  groups: SceneGroupRecord[];
  selectedObjectId: string | null;
  selectedObject: SceneObjectRecord | null;
  openedGroupId: string | null;
  multiSelectMode: boolean;
  multiSelectedIds: string[];
  deleteTarget: DeleteConfirmTarget | null;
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
  onCloseDeleteModal: () => void;
  onConfirmDeleteNode: (
    type: 'object' | 'folder' | 'group',
    id: string,
    mode?: 'keep_children' | 'delete_all' | 'ungroup'
  ) => void;
  onSelectPrimitive: (kind: PrimitiveKind) => void;
  onSelectLight: (kind: LightKind) => void;
  delkaBusy: boolean;
  delkaError: string | null;
  onImportDelkaPhoto: (file: File) => Promise<boolean>;
  onImportDelkaVideo: (file: File) => Promise<boolean>;
  onSelectDelkaFilter: (objectId: string, filterId: DelkaFilterId) => void;
  onClearDelkaError: () => void;
  onSelectFromList: (id: string) => void;
  onOpenGroup: (groupId: string) => void;
  onCreateFolder: (name?: string, parentFolderId?: string | null) => void;
  onRenameNode: (nodeType: 'object' | 'folder' | 'group', id: string, nextName: string) => void;
  onDuplicateNode: (nodeType: 'object' | 'folder' | 'group', id: string) => void;
  onRequestDeleteNode: (nodeType: 'object' | 'folder' | 'group', id: string) => void;
  onMoveNode: (
    nodeType: 'object' | 'folder' | 'group',
    id: string,
    dest: {folderId?: string | null; groupId?: string | null}
  ) => void;
  onToggleVisibility: (nodeType: 'object' | 'folder' | 'group', id: string) => void;
  onToggleLock: (nodeType: 'object' | 'folder' | 'group', id: string) => void;
  onToggleCollapsed: (nodeType: 'folder' | 'group', id: string) => void;
  onEnterMultiSelect: () => void;
  onExitMultiSelect: () => void;
  onToggleMultiSelectId: (id: string) => void;
  onCreateGroupFromSelection: () => void;
  onCreateModelFromSelection: () => void;
  onApplySubdivide: (
    mode: SubdivideMode,
    level: SubdivideLevel,
    amount?: number
  ) => boolean;
  separatePickerOpen: boolean;
  separateTargetObject: SceneObjectRecord | null;
  onCloseSeparatePicker: () => void;
  onSelectSeparateMode: (mode: SeparateMode) => void;
  onPreviewColor: (objectId: string, hex: string) => void;
  onCommitColor: (objectId: string, nextHex: string) => void;
  onPreviewColorTemp: (objectId: string, kelvin: number | undefined) => void;
  onCommitColorTemp: (objectId: string, kelvin: number | undefined) => void;
  onPreviewLightProps: (objectId: string, patch: LightPropsPatch) => void;
  onCommitLightProps: (objectId: string, patch: LightPropsPatch) => void;
  textureBusy: boolean;
  textureError: string | null;
  onToggleMaterialPreset: (objectId: string, presetId: MaterialPresetId | undefined) => void;
  onImportTexture: (objectId: string, file: File) => void;
  onClearTexture: (objectId: string) => void;
  onClearTextureError: () => void;
  onPreviewSurfaceProps: (objectId: string, patch: MaterialSurfacePatch) => void;
  onCommitSurfaceProps: (objectId: string, patch: MaterialSurfacePatch) => void;
  onPreviewTextProps: (objectId: string, patch: TextPropsPatch) => void;
  onCommitTextProps: (objectId: string, patch: TextPropsPatch) => void;
  onExportModel: (format: ModelExportFormat) => Promise<ModelExportResult | null>;
  importModel: {
    busy: boolean;
    statusText: string;
    error: string | null;
    lastStats: ImportedModelStats | null;
    onImportFile: (file: File, mtlFile?: File) => Promise<void>;
    onImportUrl: (url: string) => Promise<void>;
    onClearError: () => void;
  };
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

export function SceneOverlays(props: SceneOverlaysProps) {
  const {
    projectName, optimizedMode, activePanel, objects, folders, groups, selectedObjectId, selectedObject,
    openedGroupId, multiSelectMode, multiSelectedIds, deleteTarget,
    editorSettings, saveStatus, graphicsInfo, historyEntries, historyCursor,
    ready, progress, statusText, loadError, contextLost, onClosePanel,
    onCloseDeleteModal, onConfirmDeleteNode,
    onSelectPrimitive, onSelectLight, delkaBusy, delkaError,
    onImportDelkaPhoto, onImportDelkaVideo, onSelectDelkaFilter, onClearDelkaError,
    onSelectFromList, onOpenGroup, onCreateFolder, onRenameNode, onDuplicateNode,
    onRequestDeleteNode, onMoveNode, onToggleVisibility, onToggleLock, onToggleCollapsed,
    onEnterMultiSelect, onExitMultiSelect, onToggleMultiSelectId, onCreateGroupFromSelection,
    onCreateModelFromSelection, onApplySubdivide,
    separatePickerOpen, separateTargetObject, onCloseSeparatePicker, onSelectSeparateMode,
    onPreviewColor, onCommitColor, onPreviewColorTemp, onCommitColorTemp,
    onPreviewLightProps, onCommitLightProps, textureBusy, textureError,
    onToggleMaterialPreset, onImportTexture, onClearTexture, onClearTextureError,
    onPreviewSurfaceProps, onCommitSurfaceProps, onPreviewTextProps, onCommitTextProps, onExportModel, importModel,
    sky, skyBusy, skyError, onSelectSkyPreset, onPreviewSky, onCommitSky,
    onImportCustomSky, onClearSkyError, onChangeSettings, onSaveNow,
    onJumpToHistory, onBackFromError, onBackFromContextLost,
  } = props;
  const lightMode =
    activePanel === 'light_intensity' || activePanel === 'light_shadows'
      ? activePanel
      : null;
  const textMode: TextPanelMode =
    activePanel === 'text_edit' || activePanel === 'text_size' || activePanel === 'text_angle'
      ? activePanel
      : null;
  const visibleMeshCount = objects.filter(
    (obj) => !isLightKind(obj.kind) && !isCameraKind(obj.kind) && obj.visible !== false
  ).length;

  return (
    <>
      <AddPrimitiveSheet open={activePanel === 'add'} onClose={onClosePanel} onSelect={onSelectPrimitive} />
      <AddLightSheet open={activePanel === 'add_light'} onClose={onClosePanel} onSelect={onSelectLight} />
      <MediosPopover
        open={activePanel === 'medios'} busy={delkaBusy} error={delkaError} onClose={onClosePanel}
        onImportDelkaPhoto={onImportDelkaPhoto} onImportDelkaVideo={onImportDelkaVideo} onClearError={onClearDelkaError}
      />
      <DelkaFilterPopover open={activePanel === 'delka_filters'} selectedObject={selectedObject} onClose={onClosePanel} onSelectFilter={onSelectDelkaFilter} />
      <SkyPopover
        open={activePanel === 'sky'} sky={sky} skyBusy={skyBusy} skyError={skyError} onClose={onClosePanel}
        onSelectPreset={onSelectSkyPreset} onPreviewSky={onPreviewSky} onCommitSky={onCommitSky}
        onImportCustomSky={onImportCustomSky} onClearError={onClearSkyError}
      />
      <SceneListSheet
        open={activePanel === 'scene'} objects={objects} folders={folders} groups={groups}
        selectedObjectId={selectedObjectId} openedGroupId={openedGroupId} multiSelectMode={multiSelectMode}
        multiSelectedIds={multiSelectedIds} editorSettings={editorSettings} onChangeSettings={onChangeSettings}
        onClose={onClosePanel} onSelectObject={onSelectFromList} onOpenGroup={onOpenGroup}
        onCreateFolder={onCreateFolder} onRenameNode={onRenameNode} onDuplicateNode={onDuplicateNode}
        onRequestDeleteNode={onRequestDeleteNode} onMoveNode={onMoveNode} onToggleVisibility={onToggleVisibility}
        onToggleLock={onToggleLock} onToggleCollapsed={onToggleCollapsed} onEnterMultiSelect={onEnterMultiSelect}
        onExitMultiSelect={onExitMultiSelect} onToggleMultiSelectId={onToggleMultiSelectId}
        onCreateGroupFromSelection={onCreateGroupFromSelection} onCreateModelFromSelection={onCreateModelFromSelection}
      />
      <MaterialBasePopover open={activePanel === 'material'} selectedObject={selectedObject} onClose={onClosePanel} onPreviewColor={onPreviewColor} onCommitColor={onCommitColor} />
      <LightTemperaturePopover open={activePanel === 'light_temp'} selectedObject={selectedObject} onClose={onClosePanel} onPreviewColorTemp={onPreviewColorTemp} onCommitColorTemp={onCommitColorTemp} />
      <MaterialPresetsPopover open={activePanel === 'material_presets'} selectedObject={selectedObject} onClose={onClosePanel} onTogglePreset={onToggleMaterialPreset} />
      <SubdividePopover open={activePanel === 'subdivide'} selectedObject={selectedObject} onClose={onClosePanel} onApplySubdivide={onApplySubdivide} />
      <TexturePopover open={activePanel === 'material_texture'} selectedObject={selectedObject} busy={textureBusy} error={textureError} onClose={onClosePanel} onImportTexture={onImportTexture} onClearTexture={onClearTexture} onClearError={onClearTextureError} />
      <MaterialSurfacePopover open={activePanel === 'material_surface'} selectedObject={selectedObject} onClose={onClosePanel} onPreviewSurfaceProps={onPreviewSurfaceProps} onCommitSurfaceProps={onCommitSurfaceProps} />
      <ImportModelSheet open={activePanel === 'import'} {...importModel} onClose={onClosePanel} />
      <ExportModelSheet open={activePanel === 'export'} projectName={projectName} visibleMeshCount={visibleMeshCount} onClose={onClosePanel} onExportModel={onExportModel} />
      <LightPropsPopover mode={lightMode} selectedObject={selectedObject} onClose={onClosePanel} onPreviewLightProps={onPreviewLightProps} onCommitLightProps={onCommitLightProps} />
      <TextPropsPopover mode={textMode} selectedObject={selectedObject} onClose={onClosePanel} onPreviewTextProps={onPreviewTextProps} onCommitTextProps={onCommitTextProps} />
      <EditorSettingsFullscreen open={activePanel === 'settings'} settings={editorSettings} saveStatus={saveStatus} graphicsInfo={graphicsInfo} onChangeSettings={onChangeSettings} onSaveNow={onSaveNow} onClose={onClosePanel} />
      <HistorySheet open={activePanel === 'history'} entries={historyEntries} cursor={historyCursor} onClose={onClosePanel} onSelectIndex={onJumpToHistory} />
      <SeparateOptionsPopover
        open={separatePickerOpen}
        targetObject={separateTargetObject}
        onClose={onCloseSeparatePicker}
        onSelectMode={onSelectSeparateMode}
      />
      <SceneDeleteConfirmModal
        target={deleteTarget}
        onClose={onCloseDeleteModal}
        onConfirmDeleteObject={(id) => onConfirmDeleteNode('object', id, 'delete_all')}
        onConfirmDeleteGroup={(id, mode) => onConfirmDeleteNode('group', id, mode)}
        onConfirmDeleteFolder={(id, mode) => onConfirmDeleteNode('folder', id, mode)}
      />

      {contextLost && (
        <div
          className="fixed inset-0 z-40 bg-[#0B0D12]/90 flex flex-col items-center justify-center px-6 text-center space-y-4"
          style={{
            paddingTop: 'env(safe-area-inset-top, 0px)',
            paddingBottom: 'env(safe-area-inset-bottom, 0px)',
            paddingLeft: 'calc(1.5rem + env(safe-area-inset-left, 0px))',
            paddingRight: 'calc(1.5rem + env(safe-area-inset-right, 0px))',
          }}
        >
          <p className="text-base font-semibold text-[#F3F4F6]">Se interrumpió el contexto gráfico 3D</p>
          <button type="button" onClick={onBackFromContextLost} className="min-h-[48px] px-5 rounded-2xl bg-blue-600 text-white text-base font-semibold cursor-pointer">
            Volver al gestor
          </button>
        </div>
      )}

      <SceneLoadingOverlay
        open={!ready}
        projectName={projectName}
        optimizedMode={optimizedMode}
        progress={progress}
        statusText={statusText}
        error={loadError}
        onBack={onBackFromError}
      />
    </>
  );
}
