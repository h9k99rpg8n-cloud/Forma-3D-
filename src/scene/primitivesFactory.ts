import type * as THREE from 'three';
import {MaterialPresetId, PrimitiveKind, SceneObjectRecord} from '../types/forma';
import {cloneEditableMeshData, createDefaultEditableMesh} from './editableMeshData';
import {EditableMeshTopology, syncGeometryPositions} from './editableMeshGeometry';
import {getMaterialPreset, isMaterialPresetId} from './materialPresets';
import {
  clearProceduralPixelCache,
  createProceduralTexturesForPreset,
  ProceduralMaterialTextures,
} from './materialProceduralTextures';
import {
  applyPresetToMeshMaterial,
  applySurfacePropsToMeshMaterial,
  MeshSurfacePropsPatch,
} from './primitiveMaterialHelpers';
import {attachEditableGeometryToMesh, attachTextGeometryToMesh} from './primitiveTextAttach';
import {applyMeshTextureAsset, disposeMaterialTextureMap} from './primitiveTextureLoader';
import {syncMeshMirrorUserData} from './mirrorCatalog';
import {refreshMeshMirrorSymmetry} from './mirrorGeometry';
import {disposeSegmentWireOverlay, syncSegmentWireOverlay} from './segmentGuideOverlay';
import {isTextKind} from './textCatalog';
import {createToonGradientMap} from './threeMaterialFactory';
import {normalizeHexColor} from './transformMath';

export interface PrimitiveMeshPool {
  createMesh: (record: SceneObjectRecord) => THREE.Mesh;
  setMeshColor: (mesh: THREE.Mesh, colorHex: string | undefined) => void;
  setMeshSurfaceProps: (mesh: THREE.Mesh, props: MeshSurfacePropsPatch) => void;
  setMeshMaterialPreset: (mesh: THREE.Mesh, presetId: MaterialPresetId | undefined) => void;
  setMeshTexture: (mesh: THREE.Mesh, textureAssetId: string | undefined) => Promise<void>;
  updateMeshGeometry: (mesh: THREE.Mesh, record: SceneObjectRecord) => void;
  pruneUnusedPresets: () => void;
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

  const activeMaterials = new Set<THREE.Material>();
  const activeGeometries = new Set<THREE.BufferGeometry>();
  const activeTextures = new Set<THREE.Texture>();
  const presetTexturesCache = new Map<MaterialPresetId, ProceduralMaterialTextures>();
  let toonGradientMap: THREE.DataTexture | null = null;
  let poolDisposed = false;

  const getToonGradientMap = (): THREE.DataTexture => {
    if (!toonGradientMap) {
      toonGradientMap = createToonGradientMap(three);
    }
    return toonGradientMap;
  };

  const getPresetTextures = (id: MaterialPresetId): ProceduralMaterialTextures => {
    let cached = presetTexturesCache.get(id);
    if (!cached) {
      cached = createProceduralTexturesForPreset(three, id);
      presetTexturesCache.set(id, cached);
    }
    return cached;
  };

  const pruneUnusedPresets = () => {
    if (presetTexturesCache.size === 0) return;
    const used = new Set<MaterialPresetId>();
    activeMaterials.forEach((mat) => {
      const id = mat.userData?.materialPreset as MaterialPresetId | undefined;
      if (id && isMaterialPresetId(id) && getMaterialPreset(id)?.hasProceduralTextures) {
        used.add(id);
      }
    });
    for (const [id, pack] of presetTexturesCache.entries()) {
      if (!used.has(id)) {
        pack.dispose();
        presetTexturesCache.delete(id);
      }
    }
  };

  const setMeshColor = (mesh: THREE.Mesh, colorHex: string | undefined) => {
    const normalized = normalizeHexColor(colorHex);
    mesh.userData.colorHex = normalized;
    const mat = mesh.material as THREE.Material | undefined;
    if (!mat) return;
    if ('color' in mat && (mat as THREE.MeshBasicMaterial).color) {
      (mat as THREE.MeshBasicMaterial).color.set(normalized);
    }
    applySurfacePropsToMeshMaterial({mesh, mat, baseColorHex: normalized});
  };

  const setMeshSurfaceProps = (mesh: THREE.Mesh, patch: MeshSurfacePropsPatch) => {
    const mat = mesh.material as THREE.Material | undefined;
    if (!mat || poolDisposed) return;
    applySurfacePropsToMeshMaterial({mesh, mat, patch});
    onRequestRender?.();
  };

  const setMeshMaterialPreset = (mesh: THREE.Mesh, presetId: MaterialPresetId | undefined) => {
    const mat = mesh.material as THREE.Material | undefined;
    if (!mat || poolDisposed) return;
    applyPresetToMeshMaterial({
      three,
      mesh,
      mat,
      presetId,
      activeMaterials,
      activeTextures,
      getPresetTextures,
      getToonGradientMap,
    });
    pruneUnusedPresets();
    onRequestRender?.();
  };

  const setMeshTexture = (mesh: THREE.Mesh, textureAssetId: string | undefined): Promise<void> =>
    applyMeshTextureAsset({
      three,
      mesh,
      textureAssetId,
      activeTextures,
      getPresetTextures,
      isPoolDisposed: () => poolDisposed,
      onRequestRender,
    });

  const createMesh = (record: SceneObjectRecord): THREE.Mesh => {
    const isText = isTextKind(record.kind);
    const baseMat = !isText && (record.kind === 'plane' || record.kind === 'circle')
      ? basePlaneMaterial
      : !isText && (record.kind === 'cube' || record.kind === 'prism' || record.kind === 'grid')
        ? baseFlatMaterial
        : baseSolidMaterial;
    const material = baseMat.clone();
    const colorHex = normalizeHexColor(record.color);
    material.color.set(colorHex);
    activeMaterials.add(material);

    const mesh = new three.Mesh(undefined, material);
    mesh.name = record.name;
    mesh.userData.objectId = record.id;
    mesh.userData.kind = record.kind;
    mesh.userData.colorHex = colorHex;
    if (isText) attachTextGeometryToMesh({three, mesh, record, activeGeometries});
    else {
      syncMeshMirrorUserData(mesh, record);
      attachEditableGeometryToMesh({
        three, mesh, kind: record.kind as PrimitiveKind, activeGeometries,
        meshData: record.meshData, segments: record.segments,
      });
    }

    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.visible = record.visible !== false;
    mesh.position.set(record.position[0], record.position[1], record.position[2]);
    if (record.rotation) mesh.rotation.set(record.rotation[0], record.rotation[1], record.rotation[2]);
    if (record.scale) mesh.scale.set(record.scale[0], record.scale[1], record.scale[2]);
    if (record.materialPreset) setMeshMaterialPreset(mesh, record.materialPreset);
    applySurfacePropsToMeshMaterial({
      mesh,
      mat: mesh.material as THREE.Material,
      baseColorHex: record.color,
      patch: {
        roughness: record.roughness,
        metalness: record.metalness,
        clearcoat: record.clearcoat,
        opacity: record.opacity,
        emissiveIntensity: record.emissiveIntensity,
        emissiveColor: record.emissiveColor,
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
      attachTextGeometryToMesh({three, mesh, record, activeGeometries});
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
      syncSegmentWireOverlay({three, mesh, kind, data: nextData});
      refreshMeshMirrorSymmetry(mesh);
      return;
    }
    const prevGeo = mesh.geometry;
    attachEditableGeometryToMesh({
      three, mesh, kind, activeGeometries, meshData: nextData, segments: record.segments,
    });
    if (prevGeo && activeGeometries.has(prevGeo)) {
      prevGeo.dispose();
      activeGeometries.delete(prevGeo);
    }
  };

  const disposeMesh = (mesh: THREE.Mesh) => {
    mesh.userData.texLoadToken = (Number(mesh.userData.texLoadToken) || 0) + 1;
    disposeSegmentWireOverlay(mesh);
    const mat = mesh.material as THREE.Material | undefined;
    disposeMaterialTextureMap(mat, activeTextures);
    if (mat && 'roughnessMap' in mat) {
      const std = mat as THREE.MeshStandardMaterial;
      std.roughnessMap = null;
      std.normalMap = null;
    }
    if (mat && activeMaterials.has(mat)) { mat.dispose(); activeMaterials.delete(mat); }
    const geo = mesh.geometry;
    if (geo && activeGeometries.has(geo)) { geo.dispose(); activeGeometries.delete(geo); }
  };

  const dispose = () => {
    poolDisposed = true;
    presetTexturesCache.forEach((pack) => pack.dispose());
    presetTexturesCache.clear();
    clearProceduralPixelCache();
    toonGradientMap?.dispose();
    toonGradientMap = null;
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
    setMeshTexture, updateMeshGeometry, pruneUnusedPresets, disposeMesh, dispose,
  };
}
