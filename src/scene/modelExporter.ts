import type * as THREE from 'three';
import {collectExportWorldPose} from './sceneHierarchySync';

export type ModelExportFormat = 'obj' | 'glb';

export interface ModelExportResult {
  format: ModelExportFormat;
  file: File;
  fileName: string;
  sizeBytes: number;
  meshCount: number;
  vertexCount: number;
  triangleCount: number;
  hasTextures: boolean;
  captureDataUrl: string | null;
}

export function slugifyModelFileName(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'modelo-forma3d'
  );
}

function captureCleanModelSnapshot(params: {
  scene: THREE.Scene;
  camera: THREE.Camera;
  renderer: THREE.WebGLRenderer;
  meshMap: Map<string, THREE.Mesh>;
}): string | null {
  const {scene, camera, renderer, meshMap} = params;
  const hidden: THREE.Object3D[] = [];

  const hideIfVisible = (obj: THREE.Object3D) => {
    if (!obj.visible) return;
    obj.visible = false;
    hidden.push(obj);
  };

  scene.traverse((obj) => {
    const tagged = obj as THREE.Object3D & {isTransformControls?: boolean};
    if (
      obj.userData.isEditorHelper ||
      obj.userData.isSelectionOutline ||
      obj.name === 'FormaSubElementOverlay' ||
      tagged.isTransformControls
    ) {
      hideIfVisible(obj);
    }
  });

  meshMap.forEach((mesh) => {
    if (!mesh.userData.isLight) return;
    for (const child of mesh.children) {
      if (!(child as THREE.Light).isLight) {
        hideIfVisible(child);
      }
    }
  });

  try {
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png');
  } catch {
    return null;
  } finally {
    for (const obj of hidden) {
      obj.visible = true;
    }
    renderer.render(scene, camera);
  }
}

export function captureSceneThumbnail(params: {
  scene: THREE.Scene;
  camera: THREE.Camera;
  renderer: THREE.WebGLRenderer;
  meshMap: Map<string, THREE.Mesh>;
}): string | null {
  const raw = captureCleanModelSnapshot(params);
  if (!raw) return null;
  const srcCanvas = params.renderer.domElement;
  if (srcCanvas.width <= 0 || srcCanvas.height <= 0) return raw;

  try {
    const outW = 320;
    const outH = 200;
    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return raw;

    const srcRatio = srcCanvas.width / srcCanvas.height;
    const dstRatio = outW / outH;
    let sx = 0;
    let sy = 0;
    let sw = srcCanvas.width;
    let sh = srcCanvas.height;
    if (srcRatio > dstRatio) {
      sw = Math.round(srcCanvas.height * dstRatio);
      sx = Math.round((srcCanvas.width - sw) * 0.5);
    } else if (srcRatio < dstRatio) {
      sh = Math.round(srcCanvas.width / dstRatio);
      sy = Math.round((srcCanvas.height - sh) * 0.5);
    }
    ctx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, outW, outH);
    return outCanvas.toDataURL('image/jpeg', 0.76);
  } catch {
    return raw;
  }
}

export async function exportSceneToModel(params: {
  three: typeof THREE;
  scene: THREE.Scene;
  camera: THREE.Camera;
  renderer: THREE.WebGLRenderer;
  meshMap: Map<string, THREE.Mesh>;
  projectName: string;
  format: ModelExportFormat;
}): Promise<ModelExportResult> {
  const {three, scene, camera, renderer, meshMap, projectName, format} = params;

  const isChainVisible = (obj: THREE.Object3D) => {
    let curr: THREE.Object3D | null = obj;
    while (curr) {
      if (!curr.visible) return false;
      curr = curr.parent;
    }
    return true;
  };
  const sourceMeshes = Array.from(meshMap.values()).filter(
    (mesh) => !mesh.userData.isLight && isChainVisible(mesh) && Boolean(mesh.geometry)
  );
  if (sourceMeshes.length === 0) {
    throw new Error('No hay modelos visibles en la escena para exportar.');
  }

  const captureDataUrl = captureCleanModelSnapshot({scene, camera, renderer, meshMap});
  const exportGroup = new three.Group();
  const tempMaterials: THREE.Material[] = [];
  const tempTextures: THREE.Texture[] = [];
  const objNeutralMat = format === 'obj' ? new three.MeshBasicMaterial() : null;
  if (objNeutralMat) tempMaterials.push(objNeutralMat);

  let vertexCount = 0;
  let triangleCount = 0;
  let hasTextures = false;

  const snapshotVideoTexture = (tex: THREE.Texture): THREE.CanvasTexture | null => {
    const img = tex.image as HTMLVideoElement | undefined;
    if (!img || !img.videoWidth || !img.videoHeight) return null;
    try {
      const c = document.createElement('canvas');
      c.width = Math.min(1024, img.videoWidth);
      c.height = Math.round((c.width * img.videoHeight) / img.videoWidth);
      const ctx = c.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const snap = new three.CanvasTexture(c);
      snap.colorSpace = three.SRGBColorSpace;
      tempTextures.push(snap);
      return snap;
    } catch {
      return null;
    }
  };

  try {
    for (const src of sourceMeshes) {
      const geo = src.geometry;
      const posAttr = geo.attributes.position;
      const posCount = posAttr ? posAttr.count : 0;
      const topo = src.userData.topology as {data?: {vertices?: number[]}} | undefined;
      vertexCount += topo?.data?.vertices ? Math.floor(topo.data.vertices.length / 3) : posCount;
      triangleCount += geo.index ? Math.floor(geo.index.count / 3) : Math.floor(posCount / 3);

      let exportMat: THREE.Material;
      if (format === 'obj') {
        exportMat = objNeutralMat!;
      } else if (src.userData.isDelka) {
        const srcBasic = src.material as THREE.MeshBasicMaterial | undefined;
        let mapTex = srcBasic?.map ?? null;
        if (mapTex && (mapTex as THREE.VideoTexture).isVideoTexture) {
          mapTex = snapshotVideoTexture(mapTex);
        }
        if (mapTex) hasTextures = true;
        const std = new three.MeshStandardMaterial({
          color: '#FFFFFF',
          map: mapTex,
          roughness: 0.9,
          metalness: 0,
          side: three.DoubleSide,
          transparent: Boolean(srcBasic?.transparent),
          alphaTest: srcBasic?.alphaTest ?? 0,
        });
        tempMaterials.push(std);
        exportMat = std;
      } else {
        const srcMat = src.material as
          | THREE.MeshPhysicalMaterial
          | THREE.MeshStandardMaterial
          | undefined;
        const cloned = srcMat
          ? srcMat.clone()
          : new three.MeshPhysicalMaterial({color: '#9CA3AF'});
        if (cloned.map || cloned.normalMap || cloned.roughnessMap) {
          hasTextures = true;
        }
        tempMaterials.push(cloned);
        exportMat = cloned;
      }

      const cleanMesh = new three.Mesh(geo, exportMat);
      cleanMesh.name = src.name || 'Modelo';
      collectExportWorldPose(three, src, cleanMesh);
      exportGroup.add(cleanMesh);
    }

    exportGroup.updateMatrixWorld(true);
    const slug = slugifyModelFileName(projectName);

    let file: File;
    if (format === 'obj') {
      const {OBJExporter} = await import('three/addons/exporters/OBJExporter.js');
      const objText = new OBJExporter().parse(exportGroup);
      const blob = new Blob([objText], {type: 'text/plain;charset=utf-8'});
      file = new File([blob], `${slug}.obj`, {type: 'text/plain;charset=utf-8'});
    } else {
      const {GLTFExporter} = await import('three/addons/exporters/GLTFExporter.js');
      const result = await new GLTFExporter().parseAsync(exportGroup, {
        binary: true,
        embedImages: true,
        onlyVisible: true,
      });
      const buffer = result instanceof ArrayBuffer ? result : new TextEncoder().encode(JSON.stringify(result)).buffer;
      const blob = new Blob([buffer], {type: 'model/gltf-binary'});
      file = new File([blob], `${slug}.glb`, {type: 'model/gltf-binary'});
    }

    return {
      format,
      file,
      fileName: file.name,
      sizeBytes: file.size,
      meshCount: sourceMeshes.length,
      vertexCount,
      triangleCount,
      hasTextures,
      captureDataUrl,
    };
  } finally {
    exportGroup.clear();
    for (const mat of tempMaterials) mat.dispose();
    for (const tex of tempTextures) tex.dispose();
  }
}

export function downloadExportedModelFile(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function shareOrDownloadExportedFile(
  file: File
): Promise<'shared' | 'downloaded' | 'cancelled' | 'needs_tap'> {
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function'
  ) {
    try {
      if (navigator.canShare({files: [file]})) {
        await navigator.share({files: [file], title: file.name});
        return 'shared';
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return 'cancelled';
      if (err instanceof Error && err.name === 'NotAllowedError') return 'needs_tap';
    }
  }
  downloadExportedModelFile(file);
  return 'downloaded';
}
