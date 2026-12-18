import type {AnimationBasePoseMap, ObjectTransformTuple} from '../animation/animationTypes';
import type {BoneControllerPayload, BoneEditMode} from '../bones/boneSceneController';
import {
  AnimationClipRecord,
  DelkaFilterId,
  EditableMeshData,
  MaterialPresetId,
  MirrorAxis,
  ObjectMirrorPlane,
  ScaleAccessibilityMode,
  SceneFolderRecord,
  SceneGroupRecord,
  SceneObjectRecord,
  SelectionSubMode,
  SkySettings,
  SubElementTarget,
  SubTransformPayload,
  TransformToolMode,
} from '../types/forma';
import {AxisDirection} from './cameraController';
import {GraphicsCapabilities} from './graphicsProbe';
import {MirrorLineVisualStyle} from './mirrorCatalog';
import type {ModelExportFormat, ModelExportResult} from './modelExporter';
import {LightPropsPatch, MaterialSurfacePatch} from './sceneObjectUpdates';
import {SelectionOutlineStyle} from './selectionOutlines';
import {TextPropsPatch} from './textCatalog';
import {ObjectTransformPayload} from './transformController';

export interface SceneProgressUpdate {
  progress: number;
  status: string;
}

export interface SceneEngineController {
  orbitByDelta: (deltaX: number, deltaY: number) => void;
  alignToAxis: (axis: AxisDirection) => void;
  resetCamera: () => void;
  setInteractionEnabled: (enabled: boolean) => void;
  setGridVisible: (visible: boolean) => void;
  setCameraSensitivity: (sensitivity: number) => void;
  setScaleMode: (mode: ScaleAccessibilityMode) => void;
  setCutPlaneStyle: (colorHex: string, opacity: number) => void;
  setMirrorStyle: (style: Partial<MirrorLineVisualStyle>) => void;
  setSelectionOutlineStyle: (style: Partial<SelectionOutlineStyle>) => void;
  setGizmosVisible: (visible: boolean) => void;
  setGizmoSize: (size: number) => void;
  getGraphicsInfo: () => GraphicsCapabilities;
  setToolMode: (tool: TransformToolMode) => void;
  setSubMode: (mode: SelectionSubMode) => void;
  setSubTarget: (target: SubElementTarget | null) => void;
  setBevelDragActive: (active: boolean) => void;
  setExtraSelectedFaces: (faceIndices: number[]) => void;
  previewObjectMeshData: (objectId: string, meshData: EditableMeshData) => void;
  setCutPlaneMode: (active: boolean, tool?: 'move' | 'rotate') => void;
  setCutModeKind: (kind: 'plane' | 'knife') => void;
  undoCutKnifePoint: () => number;
  getCutKnifeData: (objectId: string) => {points: Array<[number, number, number]>; viewDir: [number, number, number]} | null;
  setKnifePointsListener: (listener: ((count: number) => void) | null) => void;
  disposeKnife?: () => void;
  snapCutPlaneAxis: (axis: MirrorAxis) => void;
  getCutPlaneLocalData: (
    objectId: string
  ) => {point: [number, number, number]; normal: [number, number, number]} | null;
  setMirrorPlacementMode: (
    active: boolean,
    tool?: 'move' | 'rotate',
    existingPlane?: ObjectMirrorPlane
  ) => void;
  getMirrorPlacementLocalPlane: (objectId: string) => ObjectMirrorPlane | null;
  previewSubTransform: (
    mode: Exclude<TransformToolMode, 'select'>,
    values: [number, number, number]
  ) => void;
  commitSubTransform: (
    mode: Exclude<TransformToolMode, 'select'>,
    values: [number, number, number]
  ) => void;
  selectObjectById: (objectId: string | null) => void;
  setOpenedGroupId: (groupId: string | null) => void;
  setMultiSelectMode: (active: boolean) => void;
  setMultiSelectedIds: (ids: string[]) => void;
  syncHierarchyMetadata: (
    objects: SceneObjectRecord[],
    folders: SceneFolderRecord[],
    groups: SceneGroupRecord[]
  ) => void;
  addPrimitiveMesh: (record: SceneObjectRecord, autoSelect?: boolean) => void;
  addLightRig: (record: SceneObjectRecord, autoSelect?: boolean) => void;
  addCameraRig: (record: SceneObjectRecord, autoSelect?: boolean) => void;
  addDelkaMesh: (record: SceneObjectRecord, autoSelect?: boolean) => void;
  addTextMesh: (record: SceneObjectRecord, autoSelect?: boolean) => void;
  setTextProps: (objectId: string, patch: TextPropsPatch) => void;
  setDelkaPlayback: (objectId: string, patch: {playing?: boolean; muted?: boolean}) => void;
  setDelkaFilter: (objectId: string, filter: DelkaFilterId) => void;
  setCameraFilter: (objectId: string, filter: DelkaFilterId) => void;
  setCameraPreview: (active: boolean, cameraId?: string | null) => void;
  setCameraPip: (
    enabled: boolean,
    rectCss: {left: number; top: number; width: number; height: number} | null,
    cameraId?: string | null
  ) => void;
  setMirrorPip: (
    enabled: boolean,
    rectCss: {left: number; top: number; width: number; height: number} | null,
    targetObjectId?: string | null
  ) => void;
  renameObjectMesh: (objectId: string, nextName: string) => void;
  setObjectVisibility: (objectId: string, visible: boolean) => void;
  previewObjectTransform: (
    objectId: string,
    position: [number, number, number],
    rotation: [number, number, number],
    scale: [number, number, number]
  ) => void;
  setObjectColor: (objectId: string, colorHex: string) => void;
  setObjectSurfaceProps: (objectId: string, patch: MaterialSurfacePatch) => void;
  setObjectMaterialPreset: (
    objectId: string,
    presetId: MaterialPresetId | undefined
  ) => void;
  setObjectTexture: (objectId: string, textureAssetId: string | undefined) => Promise<void>;
  setLightProps: (objectId: string, patch: LightPropsPatch) => void;
  syncObjectsSnapshot: (
    records: SceneObjectRecord[],
    preferredSelectedId?: string | null,
    folders?: SceneFolderRecord[],
    groups?: SceneGroupRecord[]
  ) => string | null;
  setSky: (sky: SkySettings) => Promise<void>;
  captureThumbnail: () => string | null;
  exportSceneModel: (
    format: ModelExportFormat,
    projectName: string
  ) => Promise<ModelExportResult | null>;
  setAnimationClip: (clip: AnimationClipRecord | null) => void;
  seekAnimation: (timeSec: number, basePoses?: AnimationBasePoseMap) => void;
  startAnimationPlayback: (startTimeSec: number, onTick: (timeSec: number) => void) => void;
  stopAnimationPlayback: () => number;
  restoreAnimationBasePoses: (basePoses: AnimationBasePoseMap) => void;
  getNodeTransform: (objectId: string) => ObjectTransformTuple | null;
  setBoneContext: (ctx: {mode: BoneEditMode; objectId: string | null; boneId: string | null}) => void;
  syncObjectBones: (records: SceneObjectRecord[]) => void;
  previewBoneAnimTransform: (
    objectId: string,
    boneId: string,
    position: [number, number, number],
    rotation: [number, number, number],
    scale: [number, number, number]
  ) => void;
  dispose: () => void;
}

export interface MountSceneEngineParams {
  container: HTMLElement;
  initialObjects: SceneObjectRecord[];
  initialFolders?: SceneFolderRecord[];
  initialGroups?: SceneGroupRecord[];
  initialSelectedObjectId?: string | null;
  initialSky?: SkySettings;
  initialGridVisible?: boolean;
  initialCameraSensitivity?: number;
  initialScaleMode?: ScaleAccessibilityMode;
  initialCutPlaneColor?: string;
  initialCutPlaneOpacity?: number;
  initialMirrorStyle?: Partial<MirrorLineVisualStyle>;
  initialSelectionOutline?: Partial<SelectionOutlineStyle>;
  initialShowGizmos?: boolean;
  initialGizmoSize?: number;
  optimizedMode?: boolean;
  onProgress: (update: SceneProgressUpdate) => void;
  onCameraQuaternion: (q: [number, number, number, number]) => void;
  onSelectObject: (objectId: string | null) => void;
  onTransformLive?: (payload: ObjectTransformPayload) => void;
  onTransformCommit: (payload: ObjectTransformPayload) => void;
  onSubSelectChange?: (
    target: SubElementTarget | null,
    centroid: [number, number, number] | null
  ) => void;
  onSubTransformLive?: (payload: SubTransformPayload) => void;
  onSubTransformCommit?: (payload: SubTransformPayload) => void;
  onBevelDragDelta?: (delta: number) => void;
  onLightPropsLive?: (objectId: string, patch: LightPropsPatch) => void;
  onLightPropsCommit?: (objectId: string, patch: LightPropsPatch) => void;
  onSkyAssetMissing?: (fileName?: string) => void;
  onSelectBone?: (objectId: string, boneId: string) => void;
  onBoneRestLive?: (payload: BoneControllerPayload) => void;
  onBoneRestCommit?: (payload: BoneControllerPayload) => void;
  onBoneAnimLive?: (payload: BoneControllerPayload) => void;
  onBoneAnimCommit?: (payload: BoneControllerPayload) => void;
  onContextLost: (lost: boolean) => void;
  isCancelled: () => boolean;
}
