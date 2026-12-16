import type * as THREE from 'three';

export const CAMERA_DOT_CANVAS_SIZE = 128;

export function paintCameraCenterDot(ctx: CanvasRenderingContext2D): void {
  const c = CAMERA_DOT_CANVAS_SIZE / 2;
  ctx.clearRect(0, 0, CAMERA_DOT_CANVAS_SIZE, CAMERA_DOT_CANVAS_SIZE);

  const radial = ctx.createRadialGradient(c, c, 4, c, c, 44);
  radial.addColorStop(0, 'rgba(56, 189, 248, 0.44)');
  radial.addColorStop(0.55, 'rgba(186, 230, 253, 0.14)');
  radial.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = radial;
  ctx.beginPath();
  ctx.arc(c, c, 44, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#7DD3FC';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    ctx.beginPath();
    ctx.arc(c, c, 24, a - 0.24, a + 0.24);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(c, c, 15.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(11, 13, 18, 0.86)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(c, c, 12.5, 0, Math.PI * 2);
  ctx.fillStyle = '#38BDF8';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(c, c, 6.2, 0, Math.PI * 2);
  ctx.fillStyle = '#F0F9FF';
  ctx.fill();
}

export function paintCameraSelectionRing(ctx: CanvasRenderingContext2D): void {
  const c = CAMERA_DOT_CANVAS_SIZE / 2;
  ctx.clearRect(0, 0, CAMERA_DOT_CANVAS_SIZE, CAMERA_DOT_CANVAS_SIZE);
  ctx.beginPath();
  ctx.arc(c, c, c - 14, 0, Math.PI * 2);
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.96)';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(c, c, c - 20, 0, Math.PI * 2);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
  ctx.stroke();
}

export function buildCameraFrustumGeometries(three: typeof THREE) {
  const z = -1.35;
  const hw = 0.68;
  const hh = 0.44;
  const frustumPos = new Float32Array([
    0, 0, 0, -hw, hh, z,
    0, 0, 0, hw, hh, z,
    0, 0, 0, hw, -hh, z,
    0, 0, 0, -hw, -hh, z,
    -hw, hh, z, hw, hh, z,
    hw, hh, z, hw, -hh, z,
    hw, -hh, z, -hw, -hh, z,
    -hw, -hh, z, -hw, hh, z,
  ]);
  const frustumGeo = new three.BufferGeometry();
  frustumGeo.setAttribute('position', new three.BufferAttribute(frustumPos, 3));

  const finTop = hh + 0.24;
  const finHalf = 0.24;
  const finPos = new Float32Array([
    -finHalf, hh, z, 0, finTop, z,
    0, finTop, z, finHalf, hh, z,
    -finHalf, hh, z, finHalf, hh, z,
  ]);
  const finGeo = new three.BufferGeometry();
  finGeo.setAttribute('position', new three.BufferAttribute(finPos, 3));
  return {frustumGeo, finGeo};
}
