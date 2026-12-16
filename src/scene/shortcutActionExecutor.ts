import {
  EditorSettings,
  LightKind,
  PrimitiveKind,
  ShortcutActionId,
  ShortcutTriggerId,
} from '../types/forma';
import {getShortcutActionOption} from './shortcutsCatalog';

export interface ShortcutExecutionHandlers {
  editorSettings: EditorSettings;
  onChangeSettings: (next: EditorSettings) => void;
  onAddLight: (kind: LightKind) => void;
  onAddPrimitive: (kind: PrimitiveKind) => void;
  onAddCamera: () => void;
  onToggleEditorMode: () => void;
  onToggleCameraPreview: () => void;
  onResetCamera: () => void;
  onUndo: () => void;
  onRedo: () => void;
}

export const KEY_CODE_TO_TRIGGER: Record<string, ShortcutTriggerId> = {
  KeyL: 'key_l',
  KeyC: 'key_c',
  KeyG: 'key_g',
  Space: 'key_space',
};

export function executeShortcutAction(
  action: ShortcutActionId,
  handlers: ShortcutExecutionHandlers
): string {
  const s = handlers.editorSettings;
  switch (action) {
    case 'add_light_point':
      handlers.onAddLight('light_point');
      break;
    case 'add_light_directional':
      handlers.onAddLight('light_directional');
      break;
    case 'add_light_spot':
      handlers.onAddLight('light_spot');
      break;
    case 'add_cube':
      handlers.onAddPrimitive('cube');
      break;
    case 'add_uv_sphere':
      handlers.onAddPrimitive('uv_sphere');
      break;
    case 'add_camera':
      handlers.onAddCamera();
      break;
    case 'toggle_grid':
      handlers.onChangeSettings({...s, showGrid: !s.showGrid});
      break;
    case 'toggle_gizmos':
      handlers.onChangeSettings({...s, showGizmos: !s.showGizmos});
      break;
    case 'toggle_outline':
      handlers.onChangeSettings({
        ...s,
        showSelectionOutline: !s.showSelectionOutline,
      });
      break;
    case 'toggle_animation':
      handlers.onToggleEditorMode();
      break;
    case 'toggle_camera_preview':
      handlers.onToggleCameraPreview();
      break;
    case 'reset_camera':
      handlers.onResetCamera();
      break;
    case 'undo':
      handlers.onUndo();
      break;
    case 'redo':
      handlers.onRedo();
      break;
  }
  return `Atajo: ${getShortcutActionOption(action).feedback}`;
}
