import {isDelkaKind} from '../scene/delkaCatalog';
import {
  createDefaultEditableMesh,
  extractMeshEdges,
} from '../scene/editableMeshData';
import {isLightKind} from '../scene/lightCatalog';
import {isCameraKind} from '../scene/sceneCameraCatalog';
import {isTextKind} from '../scene/textCatalog';
import {PrimitiveKind, ProjectRecord} from '../types/forma';

export interface ProjectRealStats {
  vertices: number;
  edges: number;
  faces: number;
  meshCount: number;
  lightCount: number;
  cameraCount: number;
  totalObjects: number;
}

export function computeProjectRealStats(
  project: ProjectRecord
): ProjectRealStats {
  const objects = Array.isArray(project.objects) ? project.objects : [];
  let vertices = 0;
  let edges = 0;
  let faces = 0;
  let meshCount = 0;
  let lightCount = 0;
  let cameraCount = 0;

  for (const obj of objects) {
    if (isLightKind(obj.kind)) {
      lightCount += 1;
      continue;
    }
    if (isCameraKind(obj.kind)) {
      cameraCount += 1;
      continue;
    }
    meshCount += 1;
    if (isDelkaKind(obj.kind)) {
      vertices += 4;
      edges += 4;
      faces += 1;
      continue;
    }
    if (isTextKind(obj.kind)) {
      const glyphCount = Math.max(1, (obj.textContent ?? 'Texto').trim().length);
      vertices += glyphCount * 16;
      edges += glyphCount * 24;
      faces += glyphCount * 12;
      continue;
    }
    const data = obj.meshData ?? createDefaultEditableMesh(obj.kind as PrimitiveKind, obj.segments);
    vertices += Math.floor(data.vertices.length / 3);
    faces += data.faces.length;
    edges += extractMeshEdges(data.faces).length;
  }

  return {
    vertices,
    edges,
    faces,
    meshCount,
    lightCount,
    cameraCount,
    totalObjects: objects.length > 0 ? objects.length : project.objectCount,
  };
}
