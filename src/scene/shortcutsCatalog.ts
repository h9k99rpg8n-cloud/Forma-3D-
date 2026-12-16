import {EditorShortcutRule, ShortcutActionId, ShortcutTriggerId} from '../types/forma';

export interface ShortcutTriggerOption {
  id: ShortcutTriggerId;
  label: string;
  hint: string;
  kind: 'touch' | 'key';
  keyCode?: string;
}

export interface ShortcutActionOption {
  id: ShortcutActionId;
  label: string;
  feedback: string;
  category: 'create' | 'view' | 'history';
  accentHex: string;
}

export const SHORTCUT_TRIGGERS: ShortcutTriggerOption[] = [
  {
    id: 'two_finger_tap',
    label: 'Toque con 2 dedos',
    hint: 'Toca la escena con dos dedos a la vez',
    kind: 'touch',
  },
  {
    id: 'three_finger_tap',
    label: 'Toque con 3 dedos',
    hint: 'Toca la escena con tres dedos a la vez',
    kind: 'touch',
  },
  {
    id: 'double_tap',
    label: 'Doble toque rápido',
    hint: 'Toca dos veces seguidas en el lienzo',
    kind: 'touch',
  },
  {
    id: 'long_press',
    label: 'Mantener presionado',
    hint: 'Mantén un dedo quieto ~0.5 s en el fondo',
    kind: 'touch',
  },
  {
    id: 'key_l',
    label: 'Tecla L',
    hint: 'Al presionar L con teclado conectado',
    kind: 'key',
    keyCode: 'KeyL',
  },
  {
    id: 'key_c',
    label: 'Tecla C',
    hint: 'Al presionar C con teclado conectado',
    kind: 'key',
    keyCode: 'KeyC',
  },
  {
    id: 'key_g',
    label: 'Tecla G',
    hint: 'Al presionar G con teclado conectado',
    kind: 'key',
    keyCode: 'KeyG',
  },
  {
    id: 'key_space',
    label: 'Barra espaciadora',
    hint: 'Al presionar Espacio en teclado',
    kind: 'key',
    keyCode: 'Space',
  },
];

export const SHORTCUT_ACTIONS: ShortcutActionOption[] = [
  {
    id: 'add_light_point',
    label: 'Generar luz puntual',
    feedback: 'Luz puntual creada',
    category: 'create',
    accentHex: '#F59E0B',
  },
  {
    id: 'add_light_directional',
    label: 'Generar luz solar',
    feedback: 'Luz solar creada',
    category: 'create',
    accentHex: '#FBBF24',
  },
  {
    id: 'add_light_spot',
    label: 'Generar foco de luz',
    feedback: 'Foco creado',
    category: 'create',
    accentHex: '#FB923C',
  },
  {
    id: 'add_cube',
    label: 'Generar cubo',
    feedback: 'Cubo agregado',
    category: 'create',
    accentHex: '#3B82F6',
  },
  {
    id: 'add_uv_sphere',
    label: 'Generar esfera',
    feedback: 'Esfera agregada',
    category: 'create',
    accentHex: '#60A5FA',
  },
  {
    id: 'add_camera',
    label: 'Generar cámara',
    feedback: 'Cámara agregada',
    category: 'create',
    accentHex: '#38BDF8',
  },
  {
    id: 'toggle_grid',
    label: 'Mostrar / ocultar rejilla',
    feedback: 'Rejilla alternada',
    category: 'view',
    accentHex: '#22C55E',
  },
  {
    id: 'toggle_gizmos',
    label: 'Mostrar / ocultar gizmos',
    feedback: 'Gizmos alternados',
    category: 'view',
    accentHex: '#10B981',
  },
  {
    id: 'toggle_outline',
    label: 'Alternar línea de selección',
    feedback: 'Línea de selección alternada',
    category: 'view',
    accentHex: '#A855F7',
  },
  {
    id: 'toggle_animation',
    label: 'Alternar Modelado / Animación',
    feedback: 'Modo alternado',
    category: 'view',
    accentHex: '#0EA5E9',
  },
  {
    id: 'toggle_camera_preview',
    label: 'Alternar vista previa de cámara',
    feedback: 'Vista previa alternada',
    category: 'view',
    accentHex: '#06B6D4',
  },
  {
    id: 'reset_camera',
    label: 'Reiniciar vista de cámara',
    feedback: 'Vista reiniciada',
    category: 'view',
    accentHex: '#6366F1',
  },
  {
    id: 'undo',
    label: 'Deshacer paso',
    feedback: 'Paso deshecho',
    category: 'history',
    accentHex: '#94A3B8',
  },
  {
    id: 'redo',
    label: 'Rehacer paso',
    feedback: 'Paso rehecho',
    category: 'history',
    accentHex: '#CBD5E1',
  },
];

const VALID_TRIGGERS = new Set<ShortcutTriggerId>(SHORTCUT_TRIGGERS.map((t) => t.id));
const VALID_ACTIONS = new Set<ShortcutActionId>(SHORTCUT_ACTIONS.map((a) => a.id));

export const DEFAULT_EDITOR_SHORTCUTS: EditorShortcutRule[] = [
  {
    id: 'preset_two_finger_light',
    trigger: 'two_finger_tap',
    action: 'add_light_point',
    enabled: true,
  },
];

export function getShortcutTriggerOption(id: ShortcutTriggerId): ShortcutTriggerOption {
  return SHORTCUT_TRIGGERS.find((t) => t.id === id) ?? SHORTCUT_TRIGGERS[0];
}

export function getShortcutActionOption(id: ShortcutActionId): ShortcutActionOption {
  return SHORTCUT_ACTIONS.find((a) => a.id === id) ?? SHORTCUT_ACTIONS[0];
}

export function createShortcutRule(
  trigger: ShortcutTriggerId,
  action: ShortcutActionId
): EditorShortcutRule {
  return {
    id: `atajo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    trigger,
    action,
    enabled: true,
  };
}

export function sanitizeShortcuts(raw: unknown): EditorShortcutRule[] {
  if (!Array.isArray(raw)) return DEFAULT_EDITOR_SHORTCUTS.map((r) => ({...r}));
  const seen = new Set<string>();
  const out: EditorShortcutRule[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<EditorShortcutRule>;
    if (!rec.trigger || !VALID_TRIGGERS.has(rec.trigger)) continue;
    if (!rec.action || !VALID_ACTIONS.has(rec.action)) continue;
    const id =
      typeof rec.id === 'string' && rec.id.trim()
        ? rec.id.trim()
        : `atajo_${out.length + 1}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      trigger: rec.trigger,
      action: rec.action,
      enabled: typeof rec.enabled === 'boolean' ? rec.enabled : true,
    });
    if (out.length >= 24) break;
  }
  return out;
}
