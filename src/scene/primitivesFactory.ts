import type * as THREE from 'three';
import {loadObjectTextureBlob} from '../storage/textureAssetStore';
import {EditableMeshData, MaterialPresetId, PrimitiveKind, SceneObjectRecord} from '../types/forma';
import {cloneEditableMeshData, createDefaultEditableMesh} from './editableMeshData';
import {buildEditableBufferGeometry, EditableMeshTopology, syncGeometryPositions} from './editableMeshGeometry';
import {isMaterialPresetId} from './materialPresets';
import {createProceduralTexturesForPreset, ProceduralMaterialTextures} from './materialProceduralTextures';
import {
  applyPresetToMeshMaterial,
  applySurfacePropsToMeshMaterial,
  loadTextureImageFromBlob,
  MeshSurfacePropsPatch,
} from './primitiveMaterialHelpers';
import {cloneMirrorPlane} from './mirrorCatalog';
import {refreshMeshMirrorSymmetry} from './mirrorGeometry';
import {isTextKind, resolveTextProps} from './textCatalog';
import {buildText3dGeometry} from './textGeometryBuilder';
import {normalizeHexColor} from './transformMath';

export interface PrimitiveMeshPool {
  createMesh: (record: SceneObjectRecord) => THREE.Mesh;
  setMeshColor: (mesh: THREE.Mesh, colorHex: string | undefined) => void;
  setMeshSurfaceProps: (mesh: THREE.Mesh, props: MeshSurfacePropsPatch) => void;
  setMeshMaterialPreset: (mesh: THREE.Mesh, presetId: MaterialPresetId | undefined) => void;
  setMeshTexture: (mesh: THREE.Mesh, textureAssetId: string | undefined) => Promise<void>;
  updateMeshGeometry: (mesh: THREE.Mesh, record: SceneObjectRecord) => void;
  disposeMesh: (mesh: THREE.Mesh) => void;
  dispose: () => void;
}

export function createPrimitiveMeshPool(
  three: typeof THREE,
  onRequestRender?: () => void
): PrimitiveMeshPool {
  const baseSolidMaterial = new three.MeshPhysicalMaterial({color: '#9CA3AF', roughness: 0.62, metalness: 0.08});
  const baseFlatMaterial = new three.MeshPhysicalMaterial({
    color: '#9CA3AF', roughness: 0.62, metalness: 0.08, flatShading: true,
  });
  const basePlaneMaterial = new three.MeshPhysicalMaterial({
    color: '#9CA3AF', roughness: 0.68, metalness: 0.06, side: three.DoubleSide,
    flatShading: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });

  const activeMaterials = new Set<THREE.MeshPhysicalMaterial>();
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

  const disposeMaterialTexture = (mat: THREE.MeshPhysicalMaterial | undefined) => {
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
    const mat = mesh.material as THREE.MeshPhysicalMaterial | undefined;
    if (!mat) return;
    const normalized = normalizeHexColor(colorHex);
    mat.color.set(normalized);
    applySurfacePropsToMeshMaterial({mesh, mat, baseColorHex: normalized});
  };

  const setMeshSurfaceProps = (mesh: THREE.Mesh, patch: MeshSurfacePropsPatch) => {
    const mat = mesh.material as THREE.MeshPhysicalMaterial | undefined;
    if (!mat || poolDisposed) return;
    applySurfacePropsToMeshMaterial({mesh, mat, patch});
    onRequestRender?.();
  };

  const setMeshMaterialPreset = (mesh: THREE.Mesh, presetId: MaterialPresetId | undefined) => {
    const mat = mesh.material as THREE.MeshPhysicalMaterial | undefined;
    if (!mat || poolDisposed) return;
    applyPresetToMeshMaterial({mesh, mat, presetId, activeTextures, getPresetTextures});
    onRequestRender?.();
  };

  const restorePresetAlbedoIfNeeded = (mesh: THREE.Mesh, mat: THREE.MeshPhysicalMaterial) => {
    const activePreset = mesh.userData.materialPreset as MaterialPresetId | undefined;
    if (activePreset && isMaterialPresetId(activePreset)) {
      mat.map = getPresetTextures(activePreset).map;
      mat.needsUpdate = true;
    }
  };

  const setMeshTexture = async (mesh: THREE.Mesh, textureAssetId: string | undefined): Promise<void> => {
    const mat = mesh.material as THREE.MeshPhysicalMaterial | undefined;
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

    if (mesh.userData.loadedTextureAssetId === cleanId && mat.map) return;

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

  const attachEditableGeometry = (
    mesh: THREE.Mesh,
    kind: PrimitiveKind,
    meshData?: EditableMeshData,
    segments?: number
  ) => {
    const data = meshData
      ? cloneEditableMeshData(meshData)
      : createDefaultEditableMesh(kind, segments);
    const {geometry, topology} = buildEditableBufferGeometry(three, data);
    activeGeometries.add(geometry);
    mesh.geometry = geometry;
    mesh.userData.topology = topology;
    refreshMeshMirrorSymmetry(mesh);
  };

  const attachTextGeometry = (mesh: THREE.Mesh, record: Partial<SceneObjectRecord>) => {
    const resolved = resolveTextProps(record);
    const prevKey = mesh.userData.textGeoKey as string | undefined;
    const nextKey = `${resolved.textContent}\0${resolved.textSize}\0${resolved.textDepth}\0${resolved.textAngleDeg}`;
    if (prevKey === nextKey && mesh.geometry) return;

    const prevGeo = mesh.geometry;
    const geometry = buildText3dGeometry(three, resolved);
    activeGeometries.add(geometry);
    mesh.geometry = geometry;
    mesh.userData.isText = true;
    mesh.userData.topology = undefined;
    mesh.userData.textProps = resolved;
    mesh.userData.textGeoKey = nextKey;

    if (prevGeo && activeGeometries.has(prevGeo)) {
      prevGeo.dispose();
      activeGeometries.delete(prevGeo);
    }
  };

  const createMesh = (record: SceneObjectRecord): THREE.Mesh => {
    const isText = isTextKind(record.kind);
    const baseMat = !isText && record.kind === 'plane'
      ? basePlaneMaterial
      : !isText && record.kind === 'cube'
        ? baseFlatMaterial
        : baseSolidMaterial;
    const material = baseMat.clone();
    material.color.set(normalizeHexColor(record.color));
    activeMaterials.add(material);

    const mesh = new three.Mesh(undefined, material);
    mesh.name = record.name;
    mesh.userData.objectId = record.id;
    mesh.userData.kind = record.kind;
    if (isText) attachTextGeometry(mesh, record);
    else {
      mesh.userData.mirrorPlane = record.mirrorEnabled && record.mirrorPlane ? cloneMirrorPlane(record.mirrorPlane) : undefined;
      attachEditableGeometry(mesh, record.kind as PrimitiveKind, record.meshData, record.segments);
    }

    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.visible = record.visible !== false;
    mesh.position.set(record.position[0], record.position[1], record.position[2]);
    if (record.rotation) mesh.rotation.set(record.rotation[0], record.rotation[1], record.rotation[2]);
    if (record.scale) mesh.scale.set(record.scale[0], record.scale[1], record.scale[2]);
    if (record.materialPreset) setMeshMaterialPreset(mesh, record.materialPreset);
    applySurfacePropsToMeshMaterial({
      mesh, mat: material, baseColorHex: record.color,
      patch: {
        roughness: record.roughness, opacity: record.opacity,
        emissiveIntensity: record.emissiveIntensity, emissiveColor: record.emissiveColor,
      },
    });
    if (record.textureAssetId) void setMeshTexture(mesh, record.textureAssetId);
    return mesh;
  };

  const facesMatch = (a: number[][], b: number[][]): boolean => {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      const fa = a[i];
      const fb = b[i];
      if (fa.length !== fb.length) return false;
      for (let j = 0; j < fa.length; j++) if (fa[j] !== fb[j]) return false;
    }
    return true;
  };

  const updateMeshGeometry = (mesh: THREE.Mesh, record: SceneObjectRecord) => {
    if (isTextKind(record.kind) || mesh.userData.isText) {
      attachTextGeometry(mesh, record);
      return;
    }
    const kind = record.kind as PrimitiveKind;
    const nextData = record.meshData
      ? cloneEditableMeshData(record.meshData)
      : createDefaultEditableMesh(kind, record.segments);
    const currentTopology = mesh.userData.topology as EditableMeshTopology | undefined;
    if (
      currentTopology &&
      currentTopology.data.vertices.length === nextData.vertices.length &&
      facesMatch(currentTopology.data.faces, nextData.faces)
    ) {
      currentTopology.data = nextData;
      syncGeometryPositions(mesh.geometry, nextData.vertices, currentTopology);
      refreshMeshMirrorSymmetry(mesh);
      return;
    }
    const prevGeo = mesh.geometry;
    attachEditableGeometry(mesh, kind, nextData, record.segments);
    if (prevGeo && activeGeometries.has(prevGeo)) {
      prevGeo.dispose();
      activeGeometries.delete(prevGeo);
    }
  };

  const disposeMesh = (mesh: THREE.Mesh) => {
    mesh.userData.texLoadToken = (Number(mesh.userData.texLoadToken) || 0) + 1;
    const mat = mesh.material as THREE.MeshPhysicalMaterial | undefined;
    disposeMaterialTexture(mat);
    if (mat) { mat.roughnessMap = null; mat.normalMap = null; }
    if (mat && activeMaterials.has(mat)) { mat.dispose(); activeMaterials.delete(mat); }
    const geo = mesh.geometry;
    if (geo && activeGeometries.has(geo)) { geo.dispose(); activeGeometries.delete(geo); }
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
    baseSolidMaterial.dispose(); baseFlatMaterial.dispose(); basePlaneMaterial.dispose();
  };

  return {
    createMesh, setMeshColor, setMeshSurfaceProps, setMeshMaterialPreset,
    setMeshTexture, updateMeshGeometry, disposeMesh, dispose,
  };
}
