import {useCallback, useEffect, useRef, useState} from 'react';
import {
  LightKind,
  PrimitiveKind,
  SceneObjectRecord,
  SelectionSubMode,
  TransformToolMode,
} from '../types/forma';
import {ContextualPanelId} from './BottomContextualBar';
import {isLightKind} from './lightCatalog';

export function useSceneEditorUi(params: {
  selectedObject: SceneObjectRecord | null;
  addPrimitive: (kind: PrimitiveKind) => void;
  addLight: (kind: LightKind) => void;
  deselectObject: () => void;
  clearSubUi: () => void;
  clearModelingSessions?: () => void;
}) {
  const {
    selectedObject,
    addPrimitive,
    addLight,
    deselectObject,
    clearSubUi,
    clearModelingSessions,
  } = params;

  const [activePanel, setActivePanel] = useState<ContextualPanelId>(null);
  const [exiting, setExiting] = useState(false);
  const [activeTool, setActiveTool] = useState<TransformToolMode>('select');
  const [subMode, setSubMode] = useState<SelectionSubMode>('object');
  const [materialDockOpen, setMaterialDockOpen] = useState(false);
  const [numericStripOpen, setNumericStripOpen] = useState(false);

  const selectedId = selectedObject?.id ?? null;
  const prevSelectedIdRef = useRef<string | null>(selectedId);

  useEffect(() => {
    const prevId = prevSelectedIdRef.current;
    prevSelectedIdRef.current = selectedId;

    if (!selectedObject) {
      setActiveTool('select');
      setSubMode('object');
      setMaterialDockOpen(false);
      setNumericStripOpen(false);
      clearSubUi();
      clearModelingSessions?.();
      setActivePanel((prev) =>
        prev === 'material' ||
        prev === 'material_presets' ||
        prev === 'material_texture' ||
        prev === 'light_intensity' ||
        prev === 'light_temp' ||
        prev === 'light_shadows'
          ? null
          : prev
      );
      return;
    }

    if (prevId !== selectedObject.id) {
      setSubMode('object');
      setMaterialDockOpen(false);
      setNumericStripOpen(false);
      clearSubUi();
      clearModelingSessions?.();
      setActivePanel((prev) =>
        prev === 'material' ||
        prev === 'material_presets' ||
        prev === 'material_texture' ||
        prev === 'light_intensity' ||
        prev === 'light_temp' ||
        prev === 'light_shadows'
          ? null
          : prev
      );
    } else if (isLightKind(selectedObject.kind)) {
      if (subMode !== 'object') {
        setSubMode('object');
        clearSubUi();
      }
      if (materialDockOpen) {
        setMaterialDockOpen(false);
      }
    }

    if (selectedObject.kind === 'light_directional' && activeTool === 'scale') {
      setActiveTool('select');
      setNumericStripOpen(false);
    }
    if (subMode === 'vertex' && (activeTool === 'rotate' || activeTool === 'scale')) {
      setActiveTool('select');
      setNumericStripOpen(false);
    }
  }, [
    selectedObject,
    selectedId,
    activeTool,
    subMode,
    materialDockOpen,
    clearSubUi,
    clearModelingSessions,
  ]);

  const handleResetSessionUi = useCallback(() => {
    setActivePanel(null);
    setExiting(false);
    setActiveTool('select');
    setSubMode('object');
    setMaterialDockOpen(false);
    setNumericStripOpen(false);
    clearSubUi();
    clearModelingSessions?.();
  }, [clearModelingSessions, clearSubUi]);

  const handleSelectSubMode = useCallback(
    (nextMode: SelectionSubMode) => {
      setActivePanel(null);
      setMaterialDockOpen(false);
      setActiveTool('select');
      setNumericStripOpen(false);
      setSubMode(nextMode);
      clearSubUi();
      clearModelingSessions?.();
    },
    [clearModelingSessions, clearSubUi]
  );

  const handleEnterMaterialMode = useCallback(() => {
    if (!selectedObject) return;
    if (isLightKind(selectedObject.kind)) {
      setActivePanel((prev) => (prev === 'material' ? null : 'material'));
      return;
    }
    setActivePanel(null);
    setNumericStripOpen(false);
    setSubMode('object');
    clearSubUi();
    clearModelingSessions?.();
    setMaterialDockOpen(true);
  }, [clearModelingSessions, clearSubUi, selectedObject]);

  const handleExitMaterialMode = useCallback(() => {
    setMaterialDockOpen(false);
    setActivePanel((prev) =>
      prev === 'material' ||
      prev === 'material_presets' ||
      prev === 'material_texture'
        ? null
        : prev
    );
  }, []);

  const handleSelectTransformGroup = useCallback(
    (mode: Exclude<TransformToolMode, 'select'>) => {
      if (subMode === 'vertex' && (mode === 'rotate' || mode === 'scale')) return;
      setActivePanel(null);
      if (activeTool === mode) {
        setNumericStripOpen((prev) => !prev);
      } else {
        setActiveTool(mode);
        setNumericStripOpen(false);
      }
    },
    [activeTool, subMode]
  );

  const handleSelectPrimitive = useCallback(
    (kind: PrimitiveKind) => {
      addPrimitive(kind);
      setActivePanel(null);
      setMaterialDockOpen(false);
      setActiveTool('select');
      setSubMode('object');
      setNumericStripOpen(false);
      clearSubUi();
      clearModelingSessions?.();
    },
    [addPrimitive, clearModelingSessions, clearSubUi]
  );

  const handleSelectLight = useCallback(
    (kind: LightKind) => {
      addLight(kind);
      setActivePanel(null);
      setMaterialDockOpen(false);
      setActiveTool('select');
      setSubMode('object');
      setNumericStripOpen(false);
      clearSubUi();
      clearModelingSessions?.();
    },
    [addLight, clearModelingSessions, clearSubUi]
  );

  const handleDeselect = useCallback(() => {
    setActivePanel(null);
    setMaterialDockOpen(false);
    setActiveTool('select');
    setSubMode('object');
    setNumericStripOpen(false);
    clearSubUi();
    clearModelingSessions?.();
    deselectObject();
  }, [clearModelingSessions, clearSubUi, deselectObject]);

  const togglePanel = useCallback(
    (panel: Exclude<ContextualPanelId, null>) =>
      setActivePanel((prev) => (prev === panel ? null : panel)),
    []
  );

  return {
    activePanel,
    setActivePanel,
    exiting,
    setExiting,
    activeTool,
    subMode,
    materialDockOpen,
    numericStripOpen,
    handleResetSessionUi,
    handleSelectSubMode,
    handleEnterMaterialMode,
    handleExitMaterialMode,
    handleSelectTransformGroup,
    handleSelectPrimitive,
    handleSelectLight,
    handleDeselect,
    togglePanel,
  };
}
