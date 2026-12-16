import {
  DEFAULT_MIRROR_LINE_COLOR,
  DEFAULT_MIRROR_LINE_OPACITY,
  DEFAULT_MIRROR_LINE_STYLE,
  DEFAULT_MIRROR_LINE_THICKNESS,
  DEFAULT_MIRROR_SHOW_PLANE_TINT,
  sanitizeMirrorVisualStyle,
} from '../scene/mirrorCatalog';
import {DEFAULT_EDITOR_SHORTCUTS, sanitizeShortcuts} from '../scene/shortcutsCatalog';
import {EditorSettings, ScaleAccessibilityMode, SelectionOutlineThickness} from '../types/forma';

const SETTINGS_DB_NAME = 'forma3d_editor_settings_db';
const SETTINGS_STORE = 'settings';
const SETTINGS_KEY = 'editor_preferences_v1';
const FALLBACK_STORAGE_KEY = 'forma3d_editor_settings_fallback_v1';

export const DEFAULT_CUT_PLANE_COLOR = '#EF4444';
export const DEFAULT_CUT_PLANE_OPACITY = 0.34;
export const DEFAULT_SCENE_PANEL_SIZE = 56;
export const DEFAULT_SELECTION_OUTLINE_COLOR = '#FB923C';
export const DEFAULT_SELECTION_OUTLINE_THICKNESS: SelectionOutlineThickness = 'thin';
export const DEFAULT_GIZMO_SIZE = 0.95;
export {
  DEFAULT_MIRROR_LINE_COLOR,
  DEFAULT_MIRROR_LINE_OPACITY,
  DEFAULT_MIRROR_LINE_STYLE,
  DEFAULT_MIRROR_LINE_THICKNESS,
  DEFAULT_MIRROR_SHOW_PLANE_TINT,
};

export const DEFAULT_EDITOR_SETTINGS: EditorSettings = {
  showGrid: true,
  cameraSensitivity: 1,
  scaleMode: 'both',
  cutPlaneColor: DEFAULT_CUT_PLANE_COLOR,
  cutPlaneOpacity: DEFAULT_CUT_PLANE_OPACITY,
  mirrorLineColor: DEFAULT_MIRROR_LINE_COLOR,
  mirrorLineOpacity: DEFAULT_MIRROR_LINE_OPACITY,
  mirrorLineStyle: DEFAULT_MIRROR_LINE_STYLE,
  mirrorLineThickness: DEFAULT_MIRROR_LINE_THICKNESS,
  mirrorShowPlaneTint: DEFAULT_MIRROR_SHOW_PLANE_TINT,
  scenePanelSize: DEFAULT_SCENE_PANEL_SIZE,
  showCameraPip: false,
  showSelectionOutline: true,
  selectionOutlineColor: DEFAULT_SELECTION_OUTLINE_COLOR,
  selectionOutlineThickness: DEFAULT_SELECTION_OUTLINE_THICKNESS,
  showGizmos: true,
  showNavGizmo: true,
  gizmoSize: DEFAULT_GIZMO_SIZE,
  shortcuts: DEFAULT_EDITOR_SHORTCUTS.map((r) => ({...r})),
};

export function sanitizeSettings(raw: Partial<EditorSettings> | null | undefined): EditorSettings {
  const showGrid = typeof raw?.showGrid === 'boolean' ? raw.showGrid : true;
  const rawSens = Number(raw?.cameraSensitivity);
  const cameraSensitivity =
    Number.isFinite(rawSens) && rawSens >= 0.4 && rawSens <= 2.5 ? rawSens : 1;
  const scaleMode: ScaleAccessibilityMode =
    raw?.scaleMode === 'single' ? 'single' : 'both';
  const cutPlaneColor =
    typeof raw?.cutPlaneColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.cutPlaneColor)
      ? raw.cutPlaneColor.toUpperCase()
      : DEFAULT_CUT_PLANE_COLOR;
  const rawOpacity = Number(raw?.cutPlaneOpacity);
  const cutPlaneOpacity =
    Number.isFinite(rawOpacity) && rawOpacity >= 0.15 && rawOpacity <= 0.75
      ? Math.round(rawOpacity * 100) / 100
      : DEFAULT_CUT_PLANE_OPACITY;
  const mirrorStyle = sanitizeMirrorVisualStyle({
    color: raw?.mirrorLineColor,
    opacity: raw?.mirrorLineOpacity,
    style: raw?.mirrorLineStyle,
    thickness: raw?.mirrorLineThickness,
    showPlaneTint: raw?.mirrorShowPlaneTint,
  });
  const rawPanel = Number(raw?.scenePanelSize);
  const scenePanelSize =
    Number.isFinite(rawPanel) && rawPanel >= 36 && rawPanel <= 84
      ? Math.round(rawPanel)
      : DEFAULT_SCENE_PANEL_SIZE;
  const showCameraPip = typeof raw?.showCameraPip === 'boolean' ? raw.showCameraPip : false;
  const showSelectionOutline =
    typeof raw?.showSelectionOutline === 'boolean' ? raw.showSelectionOutline : true;
  const selectionOutlineColor =
    typeof raw?.selectionOutlineColor === 'string' &&
    /^#[0-9a-fA-F]{6}$/.test(raw.selectionOutlineColor)
      ? raw.selectionOutlineColor.toUpperCase()
      : DEFAULT_SELECTION_OUTLINE_COLOR;
  const selectionOutlineThickness: SelectionOutlineThickness =
    raw?.selectionOutlineThickness === 'thick' ? 'thick' : 'thin';
  const showGizmos = typeof raw?.showGizmos === 'boolean' ? raw.showGizmos : true;
  const showNavGizmo = typeof raw?.showNavGizmo === 'boolean' ? raw.showNavGizmo : true;
  const rawGizmoSize =
    raw?.gizmoSize === undefined || raw?.gizmoSize === null ? NaN : Number(raw.gizmoSize);
  const gizmoSize = Number.isFinite(rawGizmoSize)
    ? Math.min(1.65, Math.max(0.55, Math.round(rawGizmoSize * 100) / 100))
    : DEFAULT_GIZMO_SIZE;
  const shortcuts = sanitizeShortcuts(raw?.shortcuts);

  return {
    showGrid,
    cameraSensitivity,
    scaleMode,
    cutPlaneColor,
    cutPlaneOpacity,
    mirrorLineColor: mirrorStyle.color,
    mirrorLineOpacity: mirrorStyle.opacity,
    mirrorLineStyle: mirrorStyle.style,
    mirrorLineThickness: mirrorStyle.thickness,
    mirrorShowPlaneTint: mirrorStyle.showPlaneTint,
    scenePanelSize,
    showCameraPip,
    showSelectionOutline,
    selectionOutlineColor,
    selectionOutlineThickness,
    showGizmos,
    showNavGizmo,
    gizmoSize,
    shortcuts,
  };
}

function readFallbackSettings(): EditorSettings {
  try {
    const raw = window.localStorage.getItem(FALLBACK_STORAGE_KEY);
    if (!raw) return DEFAULT_EDITOR_SETTINGS;
    return sanitizeSettings(JSON.parse(raw) as Partial<EditorSettings>);
  } catch {
    return DEFAULT_EDITOR_SETTINGS;
  }
}

function writeFallbackSettings(settings: EditorSettings): void {
  try {
    window.localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore quota failure on mirror
  }
}

function openSettingsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB no disponible'));
      return;
    }
    const req = window.indexedDB.open(SETTINGS_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SETTINGS_STORE)) {
        db.createObjectStore(SETTINGS_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Error al abrir ajustes'));
  });
}

export async function loadEditorSettings(): Promise<EditorSettings> {
  try {
    const db = await openSettingsDb();
    return await new Promise<EditorSettings>((resolve, reject) => {
      const tx = db.transaction(SETTINGS_STORE, 'readonly');
      const req = tx.objectStore(SETTINGS_STORE).get(SETTINGS_KEY);
      req.onsuccess = () => {
        resolve(sanitizeSettings(req.result as Partial<EditorSettings> | undefined));
      };
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    return readFallbackSettings();
  }
}

export async function saveEditorSettings(
  next: EditorSettings
): Promise<EditorSettings> {
  const clean = sanitizeSettings(next);
  writeFallbackSettings(clean);
  try {
    const db = await openSettingsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SETTINGS_STORE, 'readwrite');
      tx.objectStore(SETTINGS_STORE).put(clean, SETTINGS_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Fallback already saved
  }
  return clean;
}
