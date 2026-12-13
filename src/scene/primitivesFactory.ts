import type * as THREE from 'three';
import {loadObjectTextureBlob} from '../storage/textureAssetStore';
import {EditableMeshData, MaterialPresetId, PrimitiveKind, SceneObjectRecord} from '../types/forma';
import {cloneEditableMeshData, createDefaultEditableMesh} from './editableMeshData';
import {buildEditableBufferGeometry, EditableMeshTopology, syncGeometryPositions} from './editableMeshGeometry';
import {isMaterialPresetId} from './materialPresets';
import {createProceduralTexturesForPreset, ProceduralMaterialTextures} from './materialProceduralTextures';
import {applyPresetToMeshMaterial, loadTextureImageFromBlob} from './primitiveMaterialHelpers';
import {normalizeHexColor} from './transformMath';

export interface PrimitiveMeshPool {
  createMesh: (record: SceneObjectRecord) => THREE.Mesh;
  setMeshColor: (mesh: THREE.Mesh, colorHex: string | undefined) => void;
  setMeshMaterialPreset: (
    mesh: THREE.Mesh,
    presetId: MaterialPresetId | undefined
  ) => void;
  setMeshTexture: (mesh: THREE.Mesh, textureAssetId: string | undefined) => Promise<void>;
  updateMeshGeometry: (mesh: THREE.Mesh, record: SceneObjectRecord) => void;
  disposeMesh: (mesh: THREE.Mesh) => void;
  dispose: () => void;
}

export function createPrimitiveMeshPool(
  three: typeof THREE,
  onRequestRender?: () => void
): PrimitiveMeshPool {
  const baseSolidMaterial = new three.MeshStandardMaterial({
    color: '#9CA3AF',
    roughness: 0.62,
    metalness: 0.08,
  });

  const baseFlatMaterial = new three.MeshStandardMaterial({
    color: '#9CA3AF',
    roughness: 0.62,
    metalness: 0.08,
    flatShading: true,
  });

  const basePlaneMaterial = new three.MeshStandardMaterial({
    color: '#9CA3AF',
    roughness: 0.68,
    metalness: 0.06,
    side: three.DoubleSide,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const activeMaterials = new Set<THREE.MeshStandardMaterial>();
  const activeGeometries = new Set<THREE.BufferGeometry>();
  const activeTextures = new Set<THREE.Texture>();
  const presetTexturesCache = new Map<MaterialPresetId, ProceduralMaterialTextures>();
  let poolDisposed = false;

  const getPresetTextures = (id: MaterialPresetId): ProceduralMaterialTextures => {
    let cached = presetTexturesCache.get(id);
    if (!cached) {
      cached = createProceduralTexturesForPreset(three, id);
      presetTexturesCache.set(id, cached);
    }
    return cached;
  };

  const disposeMaterialTexture = (mat: THREE.MeshStandardMaterial | undefined) => {
    if (!mat || !mat.map) return;
    const prev = mat.map;
    mat.map = null;
    mat.needsUpdate = true;
    if (activeTextures.has(prev)) {
      activeTextures.delete(prev);
      prev.dispose();
    }
  };

  const setMeshColor = (mesh: THREE.Mesh, colorHex: string | undefined) => {
    const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
    if (!mat) return;
    mat.color.set(normalizeHexColor(colorHex));
  };

  const setMeshMaterialPreset = (
    mesh: THREE.Mesh,
    presetId: MaterialPresetId | undefined
  ) => {
    const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
    if (!mat || poolDisposed) return;
    applyPresetToMeshMaterial({
      mesh,
      mat,
      presetId,
      activeTextures,
      getPresetTextures,
    });
    onRequestRender?.();
  };

  const restorePresetAlbedoIfNeeded = (
    mesh: THREE.Mesh,
    mat: THREE.MeshStandardMaterial
  ) => {
    const activePreset = mesh.userData.materialPreset as MaterialPresetId | undefined;
    if (activePreset && isMaterialPresetId(activePreset)) {
      mat.map = getPresetTextures(activePreset).map;
      mat.needsUpdate = true;
    }
  };

  const setMeshTexture = async (
    mesh: THREE.Mesh,
    textureAssetId: string | undefined
  ): Promise<void> => {
    const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
    if (!mat || poolDisposed) return;

    const cleanId = textureAssetId?.trim() || undefined;
    const nextToken = (Number(mesh.userData.texLoadToken) || 0) + 1;
    mesh.userData.texLoadToken = nextToken;
    mesh.userData.textureAssetId = cleanId;

    if (!cleanId) {
      mesh.userData.loadedTextureAssetId = undefined;
      disposeMaterialTexture(mat);
      restorePresetAlbedoIfNeeded(mesh, mat);
      onRequestRender?.();
      return;
    }

    if (mesh.userData.loadedTextureAssetId === cleanId && mat.map) {
      return;
    }

    const loaded = await loadObjectTextureBlob(cleanId);
    if (poolDisposed || mesh.userData.texLoadToken !== nextToken) return;
    if (!loaded) {
      mesh.userData.loadedTextureAssetId = undefined;
      disposeMaterialTexture(mat);
      restorePresetAlbedoIfNeeded(mesh, mat);
      onRequestRender?.();
      return;
    }

    try {
      const image = await loadTextureImageFromBlob(loaded.blob);
      if (poolDisposed || mesh.userData.texLoadToken !== nextToken) return;
      const tex = new three.Texture(image);
      tex.colorSpace = three.SRGBColorSpace;
      tex.wrapS = three.ClampToEdgeWrapping;
      tex.wrapT = three.ClampToEdgeWrapping;
      tex.flipY = true;
      tex.userData = {mimeType: loaded.mimeType};
      tex.needsUpdate = true;

      disposeMaterialTexture(mat);
      activeTextures.add(tex);
      mat.map = tex;
      mat.needsUpdate = true;
      mesh.userData.loadedTextureAssetId = cleanId;
      onRequestRender?.();
    } catch {
      if (!poolDisposed && mesh.userData.texLoadToken === nextToken) {
        mesh.userData.loadedTextureAssetId = undefined;
      }
    }
  };

  const attachGeometryFromRecord = (
    mesh: THREE.Mesh,
    kind: PrimitiveKind,
    meshData?: EditableMeshData
  ) => {
    const data = meshData
      ? cloneEditableMeshData(meshData)
      : createDefaultEditableMesh(kind);
    const {geometry, topology} = buildEditableBufferGeometry(three, data);
    activeGeometries.add(geometry);
    mesh.geometry = geometry;
    mesh.userData.topology = topology;
  };

  const createMesh = (record: SceneObjectRecord): THREE.Mesh => {
    const kind = record.kind as PrimitiveKind;
    const baseMat =
      kind === 'plane'
        ? basePlaneMaterial
        : kind === 'cube'
          ? baseFlatMaterial
          : baseSolidMaterial;
    const material = baseMat.clone();
    material.color.set(normalizeHexColor(record.color));
    activeMaterials.add(material);

    const mesh = new three.Mesh(undefined, material);
    attachGeometryFromRecord(mesh, kind, record.meshData);
    mesh.name = record.name;
    mesh.userData.objectId = record.id;
    mesh.userData.kind = record.kind;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.visible = record.visible !== false;
    mesh.position.set(record.position[0], record.position[1], record.position[2]);
    if (record.rotation) {
      mesh.rotation.set(record.rotation[0], record.rotation[1], record.rotation[2]);
    }
    if (record.scale) {
      mesh.scale.set(record.scale[0], record.scale[1], record.scale[2]);
    }
    if (record.materialPreset) {
      setMeshMaterialPreset(mesh, record.materialPreset);
    }
    if (record.textureAssetId) {
      void setMeshTexture(mesh, record.textureAssetId);
    }
    return mesh;
  };

  const updateMeshGeometry = (mesh: THREE.Mesh, record: SceneObjectRecord) => {
    const kind = record.kind as PrimitiveKind;
    const nextData = record.meshData
      ? cloneEditableMeshData(record.meshData)
      : createDefaultEditableMesh(kind);
    const currentTopology = mesh.userData.topology as EditableMeshTopology | undefined;
    if (
      currentTopology &&
      currentTopology.data.vertices.length === nextData.vertices.length &&
      currentTopology.data.faces.length === nextData.faces.length
    ) {
      currentTopology.data = nextData;
      syncGeometryPositions(mesh.geometry, nextData.vertices, currentTopology);
      return;
    }
    const prevGeo = mesh.geometry;
    attachGeometryFromRecord(mesh, kind, nextData);
    if (prevGeo && activeGeometries.has(prevGeo)) {
      prevGeo.dispose();
      activeGeometries.delete(prevGeo);
    }
  };

  const disposeMesh = (mesh: THREE.Mesh) => {
    mesh.userData.texLoadToken = (Number(mesh.userData.texLoadToken) || 0) + 1;
    const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
    disposeMaterialTexture(mat);
    if (mat) {
      mat.roughnessMap = null;
      mat.normalMap = null;
    }
    if (mat && activeMaterials.has(mat)) {
      mat.dispose();
      activeMaterials.delete(mat);
    }
    const geo = mesh.geometry;
    if (geo && activeGeometries.has(geo)) {
      geo.dispose();
      activeGeometries.delete(geo);
    }
  };

  const dispose = () => {
    poolDisposed = true;
    presetTexturesCache.forEach((pack) => pack.dispose());
    presetTexturesCache.clear();
    activeTextures.forEach((tex) => tex.dispose());
    activeTextures.clear();
    activeGeometries.forEach((geo) => geo.dispose());
    activeGeometries.clear();
    activeMaterials.forEach((mat) => mat.dispose());
    activeMaterials.clear();
    baseSolidMaterial.dispose();
    baseFlatMaterial.dispose();
    basePlaneMaterial.dispose();
  };

  return {
    createMesh,
    setMeshColor,
    setMeshMaterialPreset,
    setMeshTexture,
    updateMeshGeometry,
    disposeMesh,
    dispose,
  };
}
