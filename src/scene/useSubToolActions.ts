import {RefObject, useCallback, useRef, useState} from 'react';
import {EditableMeshData, SceneObjectRecord, SubElementTarget} from '../types/forma';
import {cloneEditableMeshData, createDefaultEditableMesh} from './editableMeshData';
import {HistoryActionType} from './historyCommands';
import {bridgeMeshEdges, makeEdgeKey} from './meshEdgeTools';
import {bridgeMeshFaces, fillMeshHoles, findOppositeBridgeFace} from './meshFaceTools';
import {connectMeshVertices, getVertexNeighbors} from './meshVertexTools';
import {isEditablePrimitiveKind} from './sceneCameraCatalog';
import {SceneEngineController} from './SceneEngine';
import {applySubTransformMeshUpdate} from './sceneObjectUpdates';
import {
  evaluateSubToolSliderPreview,
  SubPickSecondSession,
  SubSliderSession,
  SubToolControls,
  wrapSubMeshWithMirror,
} from './subToolSessionHelpers';

export type {ActiveSubToolKind, SubPickSecondSession, SubSliderSession, SubToolControls} from './subToolSessionHelpers';

export function useSubToolActions(params: {
  objectsRef: RefObject<SceneObjectRecord[]>;
  selectedIdRef: RefObject<string | null>;
  controllerRef: RefObject<SceneEngineController | null>;
  commitObjects: (next: SceneObjectRecord[], nextSelectedId: string | null) => void;
  recordStep: (step: {actionType: Exclude<HistoryActionType, 'base'>; objectName: string; objects: SceneObjectRecord[]; targetId: string | null}) => void;
  setModelingNotice: (msg: string | null) => void;
  clearOtherSessions: () => void;
}) {
  const {objectsRef, selectedIdRef, controllerRef, commitObjects, recordStep, setModelingNotice, clearOtherSessions} = params;
  const [sliderSession, setSliderSession] = useState<SubSliderSession | null>(null);
  const [pickSession, setPickSession] = useState<SubPickSecondSession | null>(null);
  const sliderRef = useRef<SubSliderSession | null>(null);
  const pickRef = useRef<SubPickSecondSession | null>(null);

  const setSlider = useCallback((next: SubSliderSession | null) => { sliderRef.current = next; setSliderSession(next); }, []);
  const setPick = useCallback((next: SubPickSecondSession | null) => { pickRef.current = next; setPickSession(next); }, []);

  const getObjAndMesh = useCallback((objId?: string) => {
    const id = objId ?? selectedIdRef.current;
    const obj = id ? objectsRef.current.find((i) => i.id === id) : null;
    if (!obj || !isEditablePrimitiveKind(obj.kind) || obj.visible === false) return null;
    const mesh = obj.meshData ? cloneEditableMeshData(obj.meshData) : createDefaultEditableMesh(obj.kind, obj.segments);
    return {obj, mesh};
  }, [objectsRef, selectedIdRef]);

  const wrapWithMirror = useCallback((obj: SceneObjectRecord, mesh: EditableMeshData, hintVerts: number[]) => {
    return wrapSubMeshWithMirror(obj, mesh, hintVerts);
  }, []);

  const commitMeshEdit = useCallback((
    obj: SceneObjectRecord, nextMesh: EditableMeshData, actionType: Exclude<HistoryActionType, 'base'>,
    label: string, nextTarget: SubElementTarget | null, notice?: string
  ) => {
    controllerRef.current?.previewObjectMeshData(obj.id, nextMesh);
    if (nextTarget) controllerRef.current?.setSubTarget(nextTarget);
    const nextObjects = applySubTransformMeshUpdate(objectsRef.current, obj.id, nextMesh);
    commitObjects(nextObjects, obj.id);
    recordStep({actionType, objectName: label, objects: nextObjects, targetId: obj.id});
    if (notice) setModelingNotice(notice);
  }, [commitObjects, controllerRef, objectsRef, recordStep, setModelingNotice]);

  const evaluateSliderPreview = useCallback((s: SubSliderSession): {mesh: EditableMeshData; target: SubElementTarget | null} | null => {
    const obj = objectsRef.current.find((i) => i.id === s.objectId);
    return obj ? evaluateSubToolSliderPreview(obj, s) : null;
  }, [objectsRef]);

  const beginSlider = useCallback((next: SubSliderSession) => {
    clearOtherSessions();
    setPick(null);
    const preview = evaluateSliderPreview(next);
    if (!preview) return;
    controllerRef.current?.previewObjectMeshData(next.objectId, preview.mesh);
    if (preview.target) controllerRef.current?.setSubTarget(preview.target);
    setSlider(next);
  }, [clearOtherSessions, controllerRef, evaluateSliderPreview, setPick, setSlider]);

  const startInset = useCallback((t: SubElementTarget | null) => {
    const ctx = getObjAndMesh();
    if (!ctx || t?.type !== 'face') { setModelingNotice('Toca primero una cara para insertar.'); return; }
    beginSlider({kind: 'inset', objectId: ctx.obj.id, objectName: ctx.obj.name, baseMesh: ctx.mesh, value: 0.28, faceIndex: t.faceIndex});
  }, [beginSlider, getObjAndMesh, setModelingNotice]);

  const startBridgeFace = useCallback((t: SubElementTarget | null) => {
    const ctx = getObjAndMesh();
    if (!ctx || t?.type !== 'face') { setModelingNotice('Toca la primera cara para hacer puente.'); return; }
    clearOtherSessions(); setSlider(null);
    setPick({kind: 'bridgeFace', objectId: ctx.obj.id, objectName: ctx.obj.name, firstFaceIndex: t.faceIndex});
  }, [clearOtherSessions, getObjAndMesh, setModelingNotice, setPick, setSlider]);

  const executeFillHoles = useCallback(() => {
    const ctx = getObjAndMesh();
    if (!ctx) return;
    const res = fillMeshHoles(ctx.mesh);
    if (!res.ok) { setModelingNotice(res.reason); return; }
    clearOtherSessions(); setSlider(null); setPick(null);
    commitMeshEdit(ctx.obj, res.meshData, 'sub_fill', `huecos en ${ctx.obj.name}`, null, `${res.filledCount} ${res.filledCount === 1 ? 'hueco rellenado' : 'huecos rellenados'}`);
  }, [clearOtherSessions, commitMeshEdit, getObjAndMesh, setModelingNotice, setPick, setSlider]);

  const startConnectVertex = useCallback((t: SubElementTarget | null) => {
    const ctx = getObjAndMesh();
    if (!ctx || t?.type !== 'vertex') { setModelingNotice('Toca primero un vértice para conectar.'); return; }
    clearOtherSessions(); setSlider(null);
    setPick({kind: 'connectVertex', objectId: ctx.obj.id, objectName: ctx.obj.name, firstVertexIndex: t.vertexIndex});
  }, [clearOtherSessions, getObjAndMesh, setModelingNotice, setPick, setSlider]);

  const startSlideVertex = useCallback((t: SubElementTarget | null) => {
    const ctx = getObjAndMesh();
    if (!ctx || t?.type !== 'vertex') { setModelingNotice('Toca un vértice para deslizarlo.'); return; }
    const neighbors = getVertexNeighbors(ctx.mesh, t.vertexIndex);
    if (neighbors.length === 0) { setModelingNotice('Este vértice no tiene aristas para deslizar.'); return; }
    beginSlider({kind: 'slideVertex', objectId: ctx.obj.id, objectName: ctx.obj.name, baseMesh: ctx.mesh, value: 0.25, vertexIndex: t.vertexIndex, neighbors, neighborCursor: 0});
  }, [beginSlider, getObjAndMesh, setModelingNotice]);

  const startLoopCut = useCallback((t: SubElementTarget | null) => {
    const ctx = getObjAndMesh();
    if (!ctx || t?.type !== 'edge') { setModelingNotice('Toca una arista para el corte en bucle.'); return; }
    beginSlider({kind: 'loopCut', objectId: ctx.obj.id, objectName: ctx.obj.name, baseMesh: ctx.mesh, value: 0.5, edge: t.vertices});
  }, [beginSlider, getObjAndMesh, setModelingNotice]);

  const startSlideEdge = useCallback((t: SubElementTarget | null) => {
    const ctx = getObjAndMesh();
    if (!ctx || t?.type !== 'edge') { setModelingNotice('Toca una arista para deslizarla.'); return; }
    beginSlider({kind: 'slideEdge', objectId: ctx.obj.id, objectName: ctx.obj.name, baseMesh: ctx.mesh, value: 0.2, edge: t.vertices});
  }, [beginSlider, getObjAndMesh, setModelingNotice]);

  const startBridgeEdge = useCallback((t: SubElementTarget | null) => {
    const ctx = getObjAndMesh();
    if (!ctx || t?.type !== 'edge') { setModelingNotice('Toca la primera arista para unir en puente.'); return; }
    clearOtherSessions(); setSlider(null);
    setPick({kind: 'bridgeEdge', objectId: ctx.obj.id, objectName: ctx.obj.name, firstEdge: t.vertices});
  }, [clearOtherSessions, getObjAndMesh, setModelingNotice, setPick, setSlider]);

  const startCreaseEdge = useCallback((t: SubElementTarget | null) => {
    const ctx = getObjAndMesh();
    if (!ctx || t?.type !== 'edge') { setModelingNotice('Toca una arista para marcar su pliegue.'); return; }
    const existing = ctx.mesh.edgeCreases?.[makeEdgeKey(t.vertices[0], t.vertices[1])] ?? 0.85;
    beginSlider({kind: 'crease', objectId: ctx.obj.id, objectName: ctx.obj.name, baseMesh: ctx.mesh, value: existing, edge: t.vertices});
  }, [beginSlider, getObjAndMesh, setModelingNotice]);

  const updateSliderValue = useCallback((val: number) => {
    const s = sliderRef.current;
    if (!s) return;
    const clamped = Math.round(val * 100) / 100;
    const next = {...s, value: clamped};
    const p = evaluateSliderPreview(next);
    if (p) {
      controllerRef.current?.previewObjectMeshData(s.objectId, p.mesh);
      if (p.target) controllerRef.current?.setSubTarget(p.target);
    }
    setSlider(next);
  }, [controllerRef, evaluateSliderPreview, setSlider]);

  const cycleSlideDirection = useCallback(() => {
    const s = sliderRef.current;
    if (!s || s.kind !== 'slideVertex' || !s.neighbors || s.neighbors.length < 2) return;
    const next = {...s, neighborCursor: ((s.neighborCursor ?? 0) + 1) % s.neighbors.length};
    const p = evaluateSliderPreview(next);
    if (p) controllerRef.current?.previewObjectMeshData(s.objectId, p.mesh);
    setSlider(next);
  }, [controllerRef, evaluateSliderPreview, setSlider]);

  const commitSlider = useCallback(() => {
    const s = sliderRef.current;
    if (!s) return;
    const ctx = getObjAndMesh(s.objectId);
    const p = evaluateSliderPreview(s);
    setSlider(null);
    if (!ctx || !p) {
      if (ctx) controllerRef.current?.previewObjectMeshData(ctx.obj.id, s.baseMesh);
      return;
    }
    const actionMap: Record<SubSliderSession['kind'], Exclude<HistoryActionType, 'base'>> = {
      inset: 'sub_inset', slideVertex: 'sub_slide', loopCut: 'sub_loopcut', slideEdge: 'sub_slide', crease: 'sub_crease',
    };
    const note = s.kind === 'crease' ? `Pliegue ${Math.round(s.value * 100)}% (suavízalo con Subdividir)` : undefined;
    commitMeshEdit(ctx.obj, p.mesh, actionMap[s.kind], ctx.obj.name, p.target, note);
  }, [commitMeshEdit, controllerRef, evaluateSliderPreview, getObjAndMesh, setSlider]);

  const cancelSubTool = useCallback(() => {
    const s = sliderRef.current;
    if (s) {
      controllerRef.current?.previewObjectMeshData(s.objectId, s.baseMesh);
    }
    setSlider(null);
    setPick(null);
  }, [controllerRef, setPick, setSlider]);

  const handlePickSecondTarget = useCallback((target: SubElementTarget | null): boolean => {
    const p = pickRef.current;
    if (!p || !target) return false;
    const ctx = getObjAndMesh(p.objectId);
    if (!ctx) { setPick(null); return false; }

    if (p.kind === 'bridgeFace' && target.type === 'face' && p.firstFaceIndex !== undefined) {
      if (target.faceIndex === p.firstFaceIndex) return true;
      const res = bridgeMeshFaces(ctx.mesh, p.firstFaceIndex, target.faceIndex);
      if (!res.ok) { setModelingNotice(res.reason); return true; }
      setPick(null);
      commitMeshEdit(ctx.obj, wrapWithMirror(ctx.obj, res.meshData, ctx.mesh.faces[p.firstFaceIndex] ?? []), 'sub_bridge', `caras de ${ctx.obj.name}`, null, 'Puente de caras creado');
      return true;
    }
    if (p.kind === 'connectVertex' && target.type === 'vertex' && p.firstVertexIndex !== undefined) {
      if (target.vertexIndex === p.firstVertexIndex) return true;
      const res = connectMeshVertices(ctx.mesh, p.firstVertexIndex, target.vertexIndex);
      if (!res.ok) { setModelingNotice(res.reason); return true; }
      setPick(null);
      commitMeshEdit(ctx.obj, wrapWithMirror(ctx.obj, res.meshData, [p.firstVertexIndex, target.vertexIndex]), 'sub_connect', `vértices de ${ctx.obj.name}`, {type: 'vertex', vertexIndex: target.vertexIndex}, 'Vértices conectados');
      return true;
    }
    if (p.kind === 'bridgeEdge' && target.type === 'edge' && p.firstEdge) {
      if (makeEdgeKey(target.vertices[0], target.vertices[1]) === makeEdgeKey(p.firstEdge[0], p.firstEdge[1])) return true;
      const res = bridgeMeshEdges(ctx.mesh, p.firstEdge, target.vertices);
      if (!res.ok) { setModelingNotice(res.reason); return true; }
      setPick(null);
      commitMeshEdit(ctx.obj, wrapWithMirror(ctx.obj, res.meshData, [...p.firstEdge, ...target.vertices]), 'sub_bridge', `aristas de ${ctx.obj.name}`, null, 'Puente de aristas creado');
      return true;
    }
    return false;
  }, [commitMeshEdit, getObjAndMesh, setModelingNotice, setPick, wrapWithMirror]);

  const bridgeOppositeFace = useCallback(() => {
    const p = pickRef.current;
    if (!p || p.kind !== 'bridgeFace' || p.firstFaceIndex === undefined) return;
    const ctx = getObjAndMesh(p.objectId);
    if (!ctx) return;
    const opp = findOppositeBridgeFace(ctx.mesh, p.firstFaceIndex);
    if (opp === null) { setModelingNotice('No se encontró una cara opuesta. Toca otra cara manualmente.'); return; }
    handlePickSecondTarget({type: 'face', faceIndex: opp, vertexIndices: [...(ctx.mesh.faces[opp] ?? [])]});
  }, [getObjAndMesh, handlePickSecondTarget, setModelingNotice]);

  return {
    sliderSession, pickSession,
    startInset, startBridgeFace, executeFillHoles,
    startConnectVertex, startSlideVertex,
    startLoopCut, startSlideEdge, startBridgeEdge, startCreaseEdge,
    updateSliderValue, cycleSlideDirection, commitSlider, cancelSubTool,
    handlePickSecondTarget, bridgeOppositeFace,
    clearSubToolSessions: cancelSubTool,
  };
}
