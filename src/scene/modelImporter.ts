import type * as THREE from 'three';
import {generateProjectId} from '../projects/projectService';
import {AnimationClipRecord, SceneGroupRecord, SceneObjectRecord} from '../types/forma';
import {generateUniqueBlenderName} from './hierarchyMath';
import {convertThreeAnimationsToForma, extractMeshMaterialProps} from './modelImportAnim';
import {
  detectModelFormat,
  extractBonesFromSkinnedMesh,
  ModelImportFormat,
  parseThreeObjectFromBuffer,
  quantizeAndCompressGeometry,
} from './modelImportParser';

export type {ModelImportFormat} from './modelImportParser';

export interface ImportedModelStats {
  format: ModelImportFormat;
  fileName: string;
  meshCount: number;
  vertexCount: number;
  faceCount: number;
  materialCount: number;
  animationCount: number;
  compressedForMobile: boolean;
}

export interface ImportedModelBundle {
  objects: SceneObjectRecord[];
  group: SceneGroupRecord | null;
  animations: AnimationClipRecord[];
  stats: ImportedModelStats;
}

const MAX_IMPORT_BYTES = 35 * 1024 * 1024;

export async function importModelBundle(params: {
  file?: File;
  mtlFile?: File;
  url?: string;
  existingObjects: SceneObjectRecord[];
  existingGroups: SceneGroupRecord[];
  onProgress?: (label: string) => void;
}): Promise<ImportedModelBundle> {
  const {file, mtlFile, url, existingObjects, existingGroups, onProgress} = params;

  let fileName = file?.name ?? '';
  let buffer: ArrayBuffer;
  if (file) {
    if (file.size > MAX_IMPORT_BYTES) {
      throw new Error('El archivo supera 35 MB. Comprímelo antes de importarlo al teléfono.');
    }
    onProgress?.('Leyendo archivo del modelo…');
    buffer = await file.arrayBuffer();
  } else if (url && url.trim()) {
    const cleanUrl = url.trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
      throw new Error('Usa un enlace válido que empiece con https://');
    }
    onProgress?.('Descargando modelo desde la web…');
    let res: Response;
    try {
      res = await fetch(cleanUrl);
    } catch {
      throw new Error('No se pudo descargar el modelo (revisa tu conexión o permisos CORS del servidor).');
    }
    if (!res.ok) throw new Error(`Error al descargar modelo (HTTP ${res.status}).`);
    buffer = await res.arrayBuffer();
    if (buffer.byteLength > MAX_IMPORT_BYTES) {
      throw new Error('El modelo descargado supera 35 MB.');
    }
    fileName = decodeURIComponent(cleanUrl.split('?')[0].split('/').pop() || 'modelo.glb');
  } else {
    throw new Error('Selecciona un archivo o ingresa un enlace de modelo 3D.');
  }

  const format = detectModelFormat(fileName);
  if (!format) {
    throw new Error('Formato no compatible. Usa GLB, GLTF, OBJ, FBX, STL o PLY.');
  }

  onProgress?.('Analizando mallas, materiales y animaciones…');
  const three = await import('three');
  const mtlText = mtlFile ? await mtlFile.text() : undefined;
  const {root, clips} = await parseThreeObjectFromBuffer({three, buffer, format, mtlText});

  root.updateMatrixWorld(true);
  const rootBox = new three.Box3().setFromObject(root);
  if (rootBox.isEmpty()) {
    throw new Error('El modelo no contiene geometrías 3D válidas.');
  }
  const size = new three.Vector3();
  const center = new three.Vector3();
  rootBox.getSize(size);
  rootBox.getCenter(center);
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scaleFactor = maxDim > 4 || maxDim < 0.35 ? 2.0 / maxDim : 1;
  const baseLiftY = -rootBox.min.y * scaleFactor;
  const centerOffset: [number, number, number] = [-center.x * scaleFactor, baseLiftY, -center.z * scaleFactor];

  const collectedMeshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh && m.geometry && m.geometry.getAttribute('position')) {
      collectedMeshes.push(m);
    }
  });
  if (collectedMeshes.length === 0) {
    throw new Error('No se encontraron mallas válidas dentro del archivo.');
  }

  onProgress?.('Comprimiendo geometría y texturas para iPhone…');
  const rawModelTitle = fileName.replace(/\.[^.]+$/, '').trim() || 'Modelo importado';
  const groupId = collectedMeshes.length > 1 ? generateProjectId() : null;
  const groupName = generateUniqueBlenderName(
    rawModelTitle,
    [...existingObjects.map((o) => o.name), ...existingGroups.map((g) => g.name)]
  );
  const group: SceneGroupRecord | null = groupId
    ? {id: groupId, name: groupName, folderId: null, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], visible: true, locked: false, collapsed: false, createdAt: Date.now()}
    : null;

  const objects: SceneObjectRecord[] = [];
  const usedNames = existingObjects.map((o) => o.name);
  const nodeNameToTargetIds = new Map<string, string[]>();
  const basePoses: Record<string, {position: [number, number, number]; rotation: [number, number, number]; scale: [number, number, number]}> = {};
  let totalVertices = 0;
  let totalFaces = 0;
  let materialCount = 0;
  let anyCompressed = false;

  const pos = new three.Vector3();
  const quat = new three.Quaternion();
  const scl = new three.Vector3();
  const euler = new three.Euler();

  for (let i = 0; i < collectedMeshes.length; i++) {
    const srcMesh = collectedMeshes[i];
    const clonedGeo = srcMesh.geometry.clone();
    clonedGeo.scale(scaleFactor, scaleFactor, scaleFactor);
    const {meshData, wasCompressed} = quantizeAndCompressGeometry(three, clonedGeo);
    clonedGeo.dispose();
    if (meshData.faces.length === 0) continue;
    if (wasCompressed) anyCompressed = true;

    srcMesh.matrixWorld.decompose(pos, quat, scl);
    euler.setFromQuaternion(quat, 'XYZ');
    const objPos: [number, number, number] = [
      Math.round((pos.x * scaleFactor + centerOffset[0]) * 1000) / 1000,
      Math.round((pos.y * scaleFactor + centerOffset[1]) * 1000) / 1000,
      Math.round((pos.z * scaleFactor + centerOffset[2]) * 1000) / 1000,
    ];
    const objRot: [number, number, number] = [
      Math.round(euler.x * 1000) / 1000,
      Math.round(euler.y * 1000) / 1000,
      Math.round(euler.z * 1000) / 1000,
    ];
    const objScale: [number, number, number] = [
      Math.max(0.01, Math.round(scl.x * 1000) / 1000),
      Math.max(0.01, Math.round(scl.y * 1000) / 1000),
      Math.max(0.01, Math.round(scl.z * 1000) / 1000),
    ];

    const meshName = generateUniqueBlenderName(
      srcMesh.name?.trim() || (collectedMeshes.length === 1 ? rawModelTitle : `${rawModelTitle} ${i + 1}`),
      usedNames
    );
    usedNames.push(meshName);

    const objId = generateProjectId();
    const matProps = await extractMeshMaterialProps(srcMesh.material, meshName);
    if (matProps.materialCounted) materialCount += 1;
    const bones = extractBonesFromSkinnedMesh(three, srcMesh, objId, nodeNameToTargetIds, basePoses);

    const record: SceneObjectRecord = {
      id: objId,
      name: meshName,
      kind: 'cube',
      groupId,
      folderId: null,
      position: objPos,
      rotation: objRot,
      scale: objScale,
      color: matProps.color ?? '#9CA3AF',
      materialPreset: matProps.materialPreset,
      roughness: matProps.roughness,
      metalness: matProps.metalness,
      clearcoat: matProps.clearcoat,
      opacity: matProps.opacity,
      emissiveColor: matProps.emissiveColor,
      emissiveIntensity: matProps.emissiveIntensity,
      textureAssetId: matProps.textureAssetId,
      textureFileName: matProps.textureFileName,
      meshData,
      bones,
      visible: true,
      locked: false,
      createdAt: Date.now() + i,
    };

    objects.push(record);
    basePoses[objId] = {position: objPos, rotation: objRot, scale: objScale};
    if (srcMesh.name) {
      const list = nodeNameToTargetIds.get(srcMesh.name) ?? [];
      list.push(objId);
      nodeNameToTargetIds.set(srcMesh.name, list);
    }
    totalVertices += Math.floor(meshData.vertices.length / 3);
    totalFaces += meshData.faces.length;
  }

  if (objects.length === 0) {
    throw new Error('No se pudieron extraer caras editables del modelo.');
  }

  const animations = convertThreeAnimationsToForma({
    three,
    clips,
    nodeNameToTargetIds,
    defaultObjectId: objects.length === 1 ? objects[0].id : undefined,
    basePoses,
    scaleFactor,
    centerOffset,
    clipPrefix: rawModelTitle,
  });

  return {
    objects,
    group,
    animations,
    stats: {
      format,
      fileName,
      meshCount: objects.length,
      vertexCount: totalVertices,
      faceCount: totalFaces,
      materialCount,
      animationCount: animations.length,
      compressedForMobile: anyCompressed || materialCount > 0,
    },
  };
}
