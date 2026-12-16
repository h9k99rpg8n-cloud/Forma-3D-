import {useCallback, useEffect, useRef, useState} from 'react';
import {
  LightKind,
  PrimitiveKind,
  SceneGroupRecord,
  SceneObjectRecord,
  SelectionSubMode,
  TransformToolMode,
} from '../types/forma';
import {ContextualPanelId} from './BottomContextualBar';
import {isDelkaKind} from './delkaCatalog';
import {isLightKind} from './lightCatalog';
import {isSegmentablePrimitiveKind} from './primitiveSegments';
import {isCameraKind, isNonMeshSceneKind, isRadiusScalableKind} from './sceneCameraCatalog';
import {isTextKind} from './textCatalog';

const SELECTION_SCOPED_PANELS = new Set<ContextualPanelId>([
  'material', 'material_presets', 'material_texture', 'material_surface',
  'subdivide', 'delka_filters', 'text_edit', 'text_size', 'text_angle',
  'light_intensity', 'light_temp', 'light_shadows',
]);

export function useSceneEditorUi(params: {
  selectedObject: SceneObjectRecord | null;
  selectedGroup: SceneGroupRecord | null;
  selectedLocked: boolean;
  multiSelectMode: boolean;
  separateSelectObjectId?: string | null;
  addPrimitive: (kind: PrimitiveKind) => void;
  addLight: (kind: LightKind) => void;
  addCamera: () => void;
  addText3d: () => void;
  deselectObject: () => void;
  clearSubUi: () => void;
  clearModelingSessions?: () => void;
  clearSeparateSession?: () => void;
}) {
  const {
    selectedObject, selectedGroup, selectedLocked, multiSelectMode, separateSelectObjectId = null,
    addPrimitive, addLight, addCamera, addText3d, deselectObject, clearSubUi,
    clearModelingSessions, clearSeparateSession,
  } = params;

  const [activePanel, setActivePanelState] = useState<ContextualPanelId>(null);
  const [exiting, setExiting] = useState(false);
  const [activeTool, setActiveTool] = useState<TransformToolMode>('select');
  const [subMode, setSubMode] = useState<SelectionSubMode>('object');
  const [materialDockOpen, setMaterialDockOpen] = useState(false);
  const [boneDockOpen, setBoneDockOpen] = useState(false);
  const [numericStripOpen, setNumericStripOpen] = useState(false);
  const [segmentsStripOpen, setSegmentsStripOpen] = useState(false);

  const selectedId = selectedObject?.id ?? selectedGroup?.id ?? null;
  const prevSelectedIdRef = useRef<string | null>(selectedId);
  const prevSeparateRef = useRef<string | null>(separateSelectObjectId);

  const setActivePanel = useCallback(
    (next: ContextualPanelId | ((prev: ContextualPanelId) => ContextualPanelId)) => {
      setSegmentsStripOpen(false);
      setActivePanelState(next);
    },
    []
  );

  useEffect(() => {
    const prevId = prevSelectedIdRef.current;
    const prevSepId = prevSeparateRef.current;
    prevSelectedIdRef.current = selectedId;
    prevSeparateRef.current = separateSelectObjectId;

    if (separateSelectObjectId && selectedId === separateSelectObjectId && !multiSelectMode && !selectedLocked) {
      setActivePanelState(null);
      setMaterialDockOpen(false);
      setBoneDockOpen(false);
      setNumericStripOpen(false);
      setSegmentsStripOpen(false);
      setActiveTool('select');
      if (subMode !== 'face') setSubMode('face');
      return;
    }
    if (separateSelectObjectId && selectedId !== separateSelectObjectId) {
      clearSeparateSession?.();
    }
    if (prevSepId && !separateSelectObjectId && subMode !== 'object') {
      setSubMode('object');
      clearSubUi();
    }

    if ((!selectedObject && !selectedGroup) || multiSelectMode || selectedLocked) {
      setActiveTool('select');
      setSubMode('object');
      setMaterialDockOpen(false);
      setBoneDockOpen(false);
      setNumericStripOpen(false);
      setSegmentsStripOpen(false);
      clearSubUi();
      clearModelingSessions?.();
      setActivePanelState((prev) => (SELECTION_SCOPED_PANELS.has(prev) ? null : prev));
      return;
    }

    if (prevId !== selectedId) {
      const nextStartsInMove = Boolean(selectedObject && isRadiusScalableKind(selectedObject.kind));
      setSubMode('object');
      setMaterialDockOpen(false);
      setBoneDockOpen(false);
      setNumericStripOpen(false);
      setSegmentsStripOpen(false);
      if (nextStartsInMove) setActiveTool('move');
      clearSubUi();
      clearModelingSessions?.();
      setActivePanelState((prev) => (SELECTION_SCOPED_PANELS.has(prev) ? null : prev));
    } else if (selectedGroup || (selectedObject && isNonMeshSceneKind(selectedObject.kind))) {
      if (subMode !== 'object') { setSubMode('object'); clearSubUi(); }
      if (boneDockOpen) setBoneDockOpen(false);
      if (materialDockOpen && selectedObject && !isTextKind(selectedObject.kind)) setMaterialDockOpen(false);
      if (materialDockOpen && selectedGroup) setMaterialDockOpen(false);
    }

    if (segmentsStripOpen && (!selectedObject || !isSegmentablePrimitiveKind(selectedObject.kind) || subMode !== 'object')) {
      setSegmentsStripOpen(false);
    }
    if (subMode === 'vertex' && (activeTool === 'rotate' || activeTool === 'scale')) {
      setActiveTool('select');
      setNumericStripOpen(false);
    }
    if (boneDockOpen && activeTool === 'scale') {
      setActiveTool('select');
      setNumericStripOpen(false);
    }
  }, [
    selectedObject, selectedGroup, selectedId, selectedLocked, multiSelectMode, separateSelectObjectId,
    activeTool, subMode, materialDockOpen, boneDockOpen, segmentsStripOpen, clearSubUi, clearModelingSessions, clearSeparateSession,
  ]);

  const clearToolStrips = useCallback(() => {
    setActivePanelState(null);
    setMaterialDockOpen(false);
    setBoneDockOpen(false);
    setActiveTool('select');
    setSubMode('object');
    setNumericStripOpen(false);
    setSegmentsStripOpen(false);
    clearSubUi();
    clearModelingSessions?.();
  }, [clearModelingSessions, clearSubUi]);

  const handleResetSessionUi = useCallback(() => {
    setExiting(false);
    clearToolStrips();
  }, [clearToolStrips]);

  const handleSelectSubMode = useCallback(
    (nextMode: SelectionSubMode) => {
      if (selectedLocked || multiSelectMode || !selectedObject) return;
      setActivePanelState(null);
      setMaterialDockOpen(false);
      setBoneDockOpen(false);
      setActiveTool('select');
      setNumericStripOpen(false);
      setSegmentsStripOpen(false);
      setSubMode(nextMode);
      clearSubUi();
      clearModelingSessions?.();
    },
    [clearModelingSessions, clearSubUi, multiSelectMode, selectedLocked, selectedObject]
  );

  const handleEnterBoneMode = useCallback(() => {
    if (!selectedObject || selectedLocked || multiSelectMode || isNonMeshSceneKind(selectedObject.kind)) return;
    setActivePanelState(null);
    setMaterialDockOpen(false);
    setNumericStripOpen(false);
    setSegmentsStripOpen(false);
    setSubMode('object');
    clearSubUi();
    clearModelingSessions?.();
    setBoneDockOpen(true);
    setActiveTool('move');
  }, [clearModelingSessions, clearSubUi, multiSelectMode, selectedLocked, selectedObject]);

  const handleExitBoneMode = useCallback(() => {
    setBoneDockOpen(false);
    setActiveTool('select');
    setNumericStripOpen(false);
  }, []);

  const handleEnterMaterialMode = useCallback(() => {
    if (!selectedObject || selectedLocked || isDelkaKind(selectedObject.kind) || isCameraKind(selectedObject.kind)) return;
    setSegmentsStripOpen(false);
    setBoneDockOpen(false);
    if (isLightKind(selectedObject.kind)) {
      setActivePanelState((prev) => (prev === 'material' ? null : 'material'));
      return;
    }
    setActivePanelState(null);
    setNumericStripOpen(false);
    setSubMode('object');
    clearSubUi();
    clearModelingSessions?.();
    setMaterialDockOpen(true);
  }, [clearModelingSessions, clearSubUi, selectedLocked, selectedObject]);

  const handleExitMaterialMode = useCallback(() => {
    setMaterialDockOpen(false);
    setActivePanelState((prev) =>
      prev === 'material' ||
      prev === 'material_presets' ||
      prev === 'material_texture' ||
      prev === 'material_surface'
        ? null
        : prev
    );
  }, []);

  const handleSelectTransformGroup = useCallback(
    (mode: Exclude<TransformToolMode, 'select'>) => {
      if (selectedLocked || multiSelectMode) return;
      if (subMode === 'vertex' && (mode === 'rotate' || mode === 'scale')) return;
      if (boneDockOpen && mode === 'scale') return;
      setActivePanelState(null);
      setSegmentsStripOpen(false);
      if (activeTool === mode) {
        setNumericStripOpen((prev) => !prev);
      } else {
        setActiveTool(mode);
        setNumericStripOpen(false);
      }
    },
    [activeTool, boneDockOpen, multiSelectMode, selectedLocked, subMode]
  );

  const toggleSegmentsStrip = useCallback(() => {
    if (
      !selectedObject || selectedLocked || multiSelectMode ||
      subMode !== 'object' || !isSegmentablePrimitiveKind(selectedObject.kind)
    ) return;
    setActivePanelState(null);
    setNumericStripOpen(false);
    setBoneDockOpen(false);
    setActiveTool('select');
    clearModelingSessions?.();
    setSegmentsStripOpen((prev) => !prev);
  }, [clearModelingSessions, multiSelectMode, selectedLocked, selectedObject, subMode]);

  const resetTool = useCallback(() => {
    setActiveTool('select');
    setNumericStripOpen(false);
    setSegmentsStripOpen(false);
  }, []);

  const handleSelectPrimitive = useCallback((kind: PrimitiveKind) => { addPrimitive(kind); clearToolStrips(); }, [addPrimitive, clearToolStrips]);

  const enterMoveAfterAdd = useCallback(() => {
    setActivePanelState(null);
    setMaterialDockOpen(false);
    setBoneDockOpen(false);
    setActiveTool('move');
    setSubMode('object');
    setNumericStripOpen(false);
    setSegmentsStripOpen(false);
    clearSubUi();
    clearModelingSessions?.();
  }, [clearModelingSessions, clearSubUi]);

  const handleSelectLight = useCallback((kind: LightKind) => { addLight(kind); enterMoveAfterAdd(); }, [addLight, enterMoveAfterAdd]);
  const handleAddCamera = useCallback(() => { addCamera(); enterMoveAfterAdd(); }, [addCamera, enterMoveAfterAdd]);
  const handleAddText3d = useCallback(() => { addText3d(); clearToolStrips(); }, [addText3d, clearToolStrips]);
  const handleDeselect = useCallback(() => { clearToolStrips(); deselectObject(); }, [clearToolStrips, deselectObject]);

  const togglePanel = useCallback((panel: Exclude<ContextualPanelId, null>) => {
    setSegmentsStripOpen(false);
    setActivePanelState((prev) => (prev === panel ? null : panel));
  }, []);

  return {
    activePanel, setActivePanel, exiting, setExiting,
    activeTool, setActiveTool, subMode, materialDockOpen, boneDockOpen, setBoneDockOpen,
    numericStripOpen, segmentsStripOpen, setSegmentsStripOpen, toggleSegmentsStrip, clearToolStrips,
    handleResetSessionUi, handleSelectSubMode, handleEnterBoneMode, handleExitBoneMode,
    handleEnterMaterialMode, handleExitMaterialMode, handleSelectTransformGroup, resetTool,
    handleSelectPrimitive, handleSelectLight, handleAddCamera, handleAddText3d, handleDeselect, togglePanel,
  };
}
