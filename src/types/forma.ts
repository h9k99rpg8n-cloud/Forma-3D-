import type {ObjectBoneRecord} from '../bones/boneTypes';
export type {ObjectBoneRecord};
declare const __APP_VERSION__: string | undefined;

export const APP_VERSION =
  typeof __APP_VERSION__ === 'string' && __APP_VERSION__.trim()
    ? __APP_VERSION__.trim()
    : '0.6.5';

export type TemplateKind = 'empty' | 'character' | 'scene';

export type NavTab = 'projects' | 'templates' | 'learn' | 'settings';

export type PrimitiveKind =
  | 'cube'
  | 'uv_sphere'
  | 'cylinder'
  | 'prism'
  | 'capsule'
  | 'cone'
  | 'torus'
  | 'plane';

export type LightKind = 'light_directional' | 'light_point' | 'light_spot';

export type DelkaKind = 'delka_2d' | 'delka_3d';

export type TextKind = 'text_3d';

export type CameraKind = 'camera_scene';

export type TextFontWeight = 'normal' | 'bold';

export type DelkaFilterId = 'none' | 'fog' | 'blur' | 'distort';

export type SceneObjectKind = PrimitiveKind | LightKind | DelkaKind | TextKind | CameraKind;

export type TransformToolMode = 'select' | 'move' | 'rotate' | 'scale';

export type SelectionSubMode = 'object' | 'face' | 'edge' | 'vertex';

export type MaterialPresetId =
  | 'brick' | 'marble' | 'clay' | 'wood'
  | 'metal' | 'plastic' | 'stone' | 'smooth'
  | 'three_standard' | 'three_physical' | 'three_phong'
  | 'three_lambert' | 'three_toon' | 'three_basic' | 'three_normal'
  | 'glass' | 'chrome' | 'fabric' | 'iridescent';

export type ScaleAccessibilityMode = 'both' | 'single';

export interface EditableMeshData {
  vertices: number[];
  faces: number[][];
}

export type SubElementTarget =
  | {type: 'face'; faceIndex: number; vertexIndices: number[]}
  | {type: 'edge'; vertices: [number, number]}
  | {type: 'vertex'; vertexIndex: number};

export interface SubTransformPayload {
  objectId: string;
  mode: Exclude<TransformToolMode, 'select'>;
  subMode: Exclude<SelectionSubMode, 'object'>;
  centroid: [number, number, number];
  delta: [number, number, number];
  meshData: EditableMeshData;
}

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export type MirrorLineStyle = 'solid' | 'dashed';
export type MirrorLineThickness = 'thin' | 'medium' | 'thick';
export type SelectionOutlineThickness = 'thin' | 'thick';

export type ShortcutTriggerId =
  | 'two_finger_tap'
  | 'three_finger_tap'
  | 'double_tap'
  | 'long_press'
  | 'key_l'
  | 'key_c'
  | 'key_g'
  | 'key_space';

export type ShortcutActionId =
  | 'add_light_point'
  | 'add_light_directional'
  | 'add_light_spot'
  | 'add_cube'
  | 'add_uv_sphere'
  | 'add_camera'
  | 'toggle_grid'
  | 'toggle_gizmos'
  | 'toggle_outline'
  | 'toggle_animation'
  | 'toggle_camera_preview'
  | 'reset_camera'
  | 'undo'
  | 'redo';

export interface EditorShortcutRule {
  id: string;
  trigger: ShortcutTriggerId;
  action: ShortcutActionId;
  enabled: boolean;
}

export type MirrorAxis = 'x' | 'y' | 'z';

export interface ObjectMirrorPlane {
  point: [number, number, number];
  normal: [number, number, number];
}

export interface EditorSettings {
  showGrid: boolean;
  cameraSensitivity: number;
  scaleMode: ScaleAccessibilityMode;
  cutPlaneColor: string;
  cutPlaneOpacity: number;
  mirrorLineColor: string;
  mirrorLineOpacity: number;
  mirrorLineStyle: MirrorLineStyle;
  mirrorLineThickness: MirrorLineThickness;
  mirrorShowPlaneTint: boolean;
  scenePanelSize: number;
  showCameraPip: boolean;
  showSelectionOutline: boolean;
  selectionOutlineColor: string;
  selectionOutlineThickness: SelectionOutlineThickness;
  showGizmos: boolean;
  showNavGizmo: boolean;
  gizmoSize: number;
  shortcuts: EditorShortcutRule[];
}

export type SkyPresetKind = 'day' | 'warm' | 'night' | 'custom' | 'none';

export interface SkySettings {
  preset: SkyPresetKind;
  strength: number;
  rotationDeg: number;
  illuminate: boolean;
  customAssetId?: string;
  customFileName?: string;
  customAspectWarning?: boolean;
}

export interface SceneFolderRecord {
  id: string;
  name: string;
  parentFolderId?: string | null;
  visible?: boolean;
  locked?: boolean;
  collapsed?: boolean;
  createdAt: number;
}

export interface SceneGroupRecord {
  id: string;
  name: string;
  folderId?: string | null;
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  visible?: boolean;
  locked?: boolean;
  collapsed?: boolean;
  createdAt: number;
}

export interface SceneObjectRecord {
  id: string;
  name: string;
  kind: SceneObjectKind;
  folderId?: string | null;
  groupId?: string | null;
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  color?: string;
  materialPreset?: MaterialPresetId;
  roughness?: number;
  metalness?: number;
  clearcoat?: number;
  opacity?: number;
  emissiveIntensity?: number;
  emissiveColor?: string;
  textureAssetId?: string;
  textureFileName?: string;
  textureTooHeavy?: boolean;
  delkaAssetId?: string;
  delkaFileName?: string;
  delkaAspect?: number;
  delkaPlaying?: boolean;
  delkaMuted?: boolean;
  delkaFilter?: DelkaFilterId;
  textContent?: string;
  textSize?: number;
  textDepth?: number;
  textAngleDeg?: number;
  textFontWeight?: TextFontWeight;
  textLetterSpacing?: number;
  visible?: boolean;
  locked?: boolean;
  createdAt: number;
  segments?: number;
  meshData?: EditableMeshData;
  mirrorEnabled?: boolean;
  mirrorAxes?: MirrorAxis[];
  mirrorPivot?: [number, number, number];
  mirrorPlane?: ObjectMirrorPlane;
  bones?: ObjectBoneRecord[];
  // Light properties (applicable when kind is a LightKind)
  intensity?: number;
  castShadow?: boolean;
  lightRadius?: number;
  sunAngle?: number;
  distance?: number;
  decay?: number;
  spotAngle?: number;
  penumbra?: number;
  colorTemperatureK?: number;
  shadowRadius?: number;
  sunElevationDeg?: number;
  cameraRadius?: number;
  cameraFilter?: DelkaFilterId;
}

export type EditorMode = 'modeling' | 'animation';

export interface AnimationKeyframe {
  id: string;
  time: number;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
}

export interface AnimationClipRecord {
  id: string;
  name: string;
  duration: number;
  tracks: Record<string, AnimationKeyframe[]>;
  createdAt: number;
}

export interface ProjectRecord {
  id: string;
  name: string;
  template: TemplateKind;
  objectCount: number;
  sizeBytes: number;
  version: string;
  createdAt: number;
  updatedAt: number;
  sceneSummary: string[];
  selectedObjectId?: string | null;
  objects?: SceneObjectRecord[];
  folders?: SceneFolderRecord[];
  groups?: SceneGroupRecord[];
  animations?: AnimationClipRecord[];
  activeAnimationId?: string | null;
  sky?: SkySettings;
  thumbnailDataUrl?: string;
}

export interface ProjectTemplate {
  id: TemplateKind;
  name: string;
  shortDesc: string;
  fullDesc: string;
  defaultObjects: string[];
  accentHex: string;
}

export interface ProjectBackupEnvelope {
  app: 'Forma-3D';
  formatVersion: 1;
  exportedAt: number;
  project: ProjectRecord;
}

export interface StorageDiagnostics {
  backend: 'indexeddb' | 'localstorage';
  usageBytes: number | null;
  quotaBytes: number | null;
  persisted: boolean | null;
  persistSupported: boolean;
  estimateSupported: boolean;
}

export interface UpdateReleaseInfo {
  version: string;
  summary: string;
  highlights: string[];
  isSimulated: boolean;
}
