declare const __APP_VERSION__: string | undefined;

export const APP_VERSION =
  typeof __APP_VERSION__ === 'string' && __APP_VERSION__.trim()
    ? __APP_VERSION__.trim()
    : '0.4.1';

export type TemplateKind = 'empty' | 'character' | 'scene';

export type NavTab = 'projects' | 'templates' | 'learn' | 'settings';

export type PrimitiveKind =
  | 'cube'
  | 'uv_sphere'
  | 'cylinder'
  | 'capsule'
  | 'cone'
  | 'torus'
  | 'plane';

export type LightKind = 'light_directional' | 'light_point' | 'light_spot';

export type SceneObjectKind = PrimitiveKind | LightKind;

export type TransformToolMode = 'select' | 'move' | 'rotate' | 'scale';

export type SelectionSubMode = 'object' | 'face' | 'edge' | 'vertex';

export type MaterialPresetId =
  | 'brick'
  | 'marble'
  | 'clay'
  | 'wood'
  | 'metal'
  | 'plastic'
  | 'stone'
  | 'smooth';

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

export interface EditorSettings {
  showGrid: boolean;
  cameraSensitivity: number;
  scaleMode: ScaleAccessibilityMode;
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

export interface SceneObjectRecord {
  id: string;
  name: string;
  kind: SceneObjectKind;
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  color?: string;
  materialPreset?: MaterialPresetId;
  textureAssetId?: string;
  textureFileName?: string;
  textureTooHeavy?: boolean;
  visible?: boolean;
  createdAt: number;
  meshData?: EditableMeshData;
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
  sky?: SkySettings;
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
