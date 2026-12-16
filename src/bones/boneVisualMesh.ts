import type * as THREE from 'three';

export interface BoneRigSharedAssets {
  jointGeo: THREE.SphereGeometry;
  octaGeo: THREE.BufferGeometry;
  octaEdgeGeo: THREE.EdgesGeometry;
  ringGeo: THREE.RingGeometry;
  dispose: () => void;
}

export function createBoneRigSharedAssets(three: typeof THREE): BoneRigSharedAssets {
  const jointGeo = new three.SphereGeometry(0.055, 14, 12);

  // Unit octahedral bone pointing from y=0 to y=1
  const mid = 0.22;
  const w = 0.085;
  const verts = new Float32Array([
    0, 0, 0,
    w, mid, 0,
    0, mid, w,
    -w, mid, 0,
    0, mid, -w,
    0, 1, 0,
  ]);
  const indices = [
    0, 2, 1,
    0, 3, 2,
    0, 4, 3,
    0, 1, 4,
    5, 1, 2,
    5, 2, 3,
    5, 3, 4,
    5, 4, 1,
  ];
  const octaGeo = new three.BufferGeometry();
  octaGeo.setAttribute('position', new three.BufferAttribute(verts, 3));
  octaGeo.setIndex(indices);
  octaGeo.computeVertexNormals();

  const octaEdgeGeo = new three.EdgesGeometry(octaGeo);
  const ringGeo = new three.RingGeometry(0.985, 1.0, 40);

  return {
    jointGeo,
    octaGeo,
    octaEdgeGeo,
    ringGeo,
    dispose: () => {
      jointGeo.dispose();
      octaGeo.dispose();
      octaEdgeGeo.dispose();
      ringGeo.dispose();
    },
  };
}

export interface BoneVisualNode {
  boneId: string;
  pivot: THREE.Group;
  jointMat: THREE.MeshBasicMaterial;
  bodyMat: THREE.MeshBasicMaterial;
  edgeMat: THREE.LineBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
  bodyMesh: THREE.Mesh;
  edgeLines: THREE.LineSegments;
  ringGroup: THREE.Group;
  dispose: () => void;
}

export function createBoneVisualNode(params: {
  three: typeof THREE;
  assets: BoneRigSharedAssets;
  objectId: string;
  boneId: string;
  length: number;
  radius: number;
  color: string;
}): BoneVisualNode {
  const {three, assets, objectId, boneId, length, radius, color} = params;
  const pivot = new three.Group();
  pivot.userData.isEditorHelper = true;
  pivot.userData.isBoneVisual = true;
  pivot.userData.ownerObjectId = objectId;
  pivot.userData.boneId = boneId;

  const jointMat = new three.MeshBasicMaterial({
    color,
    depthTest: false,
    transparent: true,
    opacity: 0.96,
    toneMapped: false,
  });
  const bodyMat = new three.MeshBasicMaterial({
    color,
    depthTest: false,
    transparent: true,
    opacity: 0.34,
    side: three.DoubleSide,
    toneMapped: false,
  });
  const edgeMat = new three.LineBasicMaterial({
    color: '#F8FAFC',
    depthTest: false,
    transparent: true,
    opacity: 0.9,
    toneMapped: false,
  });
  const ringMat = new three.MeshBasicMaterial({
    color: '#FBBF24',
    depthTest: false,
    transparent: true,
    opacity: 0.42,
    side: three.DoubleSide,
    toneMapped: false,
  });

  const tagPick = (obj: THREE.Object3D) => {
    obj.userData.isEditorHelper = true;
    obj.userData.ownerObjectId = objectId;
    obj.userData.boneId = boneId;
    obj.renderOrder = 9985;
  };

  const jointMesh = new three.Mesh(assets.jointGeo, jointMat);
  tagPick(jointMesh);
  jointMesh.renderOrder = 9988;
  pivot.add(jointMesh);

  const bodyMesh = new three.Mesh(assets.octaGeo, bodyMat);
  bodyMesh.scale.set(1, Math.max(0.15, length), 1);
  tagPick(bodyMesh);
  pivot.add(bodyMesh);

  const edgeLines = new three.LineSegments(assets.octaEdgeGeo, edgeMat);
  edgeLines.scale.set(1, Math.max(0.15, length), 1);
  edgeLines.raycast = () => {};
  edgeLines.renderOrder = 9987;
  pivot.add(edgeLines);

  const ringGroup = new three.Group();
  ringGroup.position.set(0, Math.max(0.15, length) * 0.4, 0);
  ringGroup.scale.setScalar(Math.max(0.15, radius));
  ringGroup.visible = false;
  const ringA = new three.Mesh(assets.ringGeo, ringMat);
  ringA.raycast = () => {};
  const ringB = new three.Mesh(assets.ringGeo, ringMat);
  ringB.rotation.x = Math.PI / 2;
  ringB.raycast = () => {};
  ringGroup.add(ringA, ringB);
  pivot.add(ringGroup);

  return {
    boneId,
    pivot,
    jointMat,
    bodyMat,
    edgeMat,
    ringMat,
    bodyMesh,
    edgeLines,
    ringGroup,
    dispose: () => {
      jointMat.dispose();
      bodyMat.dispose();
      edgeMat.dispose();
      ringMat.dispose();
    },
  };
}
