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
