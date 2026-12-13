import {
  decodePhotoForDelka,
  detectDelkaMime,
  hasAlphaChannel,
  probeVideoFileMetadata,
} from './delkaMediaDecode';
import {
  readBinaryAssetFromOpfs,
  removeBinaryAssetFromOpfs,
  writeBinaryAssetToOpfs,
} from './opfsStorage';

const DELKA_IDB_NAME = 'forma3d_delka_assets_db';
const DELKA_IDB_VERSION = 1;
const DELKA_IDB_STORE = 'delka_assets';
const MAX_DELKA_PHOTO_BYTES = 35 * 1024 * 1024;
const MAX_DELKA_VIDEO_BYTES = 64 * 1024 * 1024;
const MAX_DELKA_PHOTO_DIM = 1024;
const ALLOWED_PHOTO_EXT = /\.(png|jpe?g|webp|avif|heic|heif)$/i;
const ALLOWED_VIDEO_EXT = /\.(mp4|mov|m4v|webm|3gp)$/i;

export interface ImportedDelkaPhotoAsset {
  assetId: string;
  fileName: string;
  width: number;
  height: number;
  aspect: number;
  mimeType: string;
}

export interface ImportedDelkaVideoAsset {
  assetId: string;
  fileName: string;
  width: number;
  height: number;
  aspect: number;
  durationSec: number;
  mimeType: string;
  tooHeavyWarning: boolean;
}

function makeDelkaAssetId(prefix: 'dlk2d' | 'dlk3d'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

const opfsNameForDelka = (assetId: string) => `${assetId}.bin`;

function openDelkaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no disponible.'));
      return;
    }
    const req = indexedDB.open(DELKA_IDB_NAME, DELKA_IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DELKA_IDB_STORE)) {
        db.createObjectStore(DELKA_IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('No se pudo abrir almacenamiento Delka.'));
  });
}

async function writeDelkaIdb(assetId: string, bytes: ArrayBuffer): Promise<boolean> {
  try {
    const db = await openDelkaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(DELKA_IDB_STORE, 'readwrite');
      tx.objectStore(DELKA_IDB_STORE).put(bytes, assetId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

async function readDelkaIdb(assetId: string): Promise<ArrayBuffer | null> {
  try {
    const db = await openDelkaDb();
    const res = await new Promise<ArrayBuffer | null>((resolve, reject) => {
      const tx = db.transaction(DELKA_IDB_STORE, 'readonly');
      const req = tx.objectStore(DELKA_IDB_STORE).get(assetId);
      req.onsuccess = () => resolve(req.result instanceof ArrayBuffer ? req.result : null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return res;
  } catch {
    return null;
  }
}

async function removeDelkaIdb(assetId: string): Promise<void> {
  try {
    const db = await openDelkaDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(DELKA_IDB_STORE, 'readwrite');
      tx.objectStore(DELKA_IDB_STORE).delete(assetId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // Ignore IDB cleanup error
  }
}

async function saveDelkaBytes(assetId: string, bytes: ArrayBuffer): Promise<boolean> {
  const opfsSaved = await writeBinaryAssetToOpfs(opfsNameForDelka(assetId), bytes);
  if (opfsSaved) return true;
  return writeDelkaIdb(assetId, bytes);
}

export async function importDelkaPhotoFile(file: File): Promise<ImportedDelkaPhotoAsset> {
  const isPhoto = file.type.startsWith('image/') || ALLOWED_PHOTO_EXT.test(file.name);
  if (!isPhoto) {
    throw new Error('Formato no compatible. Elige una foto PNG, JPG, WebP o HEIC.');
  }
  if (file.size > MAX_DELKA_PHOTO_BYTES) {
    throw new Error('La foto supera 35 MB. Elige una imagen más ligera.');
  }

  const decoded = await decodePhotoForDelka(file);
  let bytes: ArrayBuffer;
  let targetW: number;
  let targetH: number;
  let mimeType: string;
  try {
    if (decoded.width < 4 || decoded.height < 4) {
      throw new Error('La foto es demasiado pequeña para crear un Delka 2D.');
    }
    const scale = Math.min(1, MAX_DELKA_PHOTO_DIM / decoded.width, MAX_DELKA_PHOTO_DIM / decoded.height);
    targetW = Math.max(8, Math.round(decoded.width * scale));
    targetH = Math.max(8, Math.round(decoded.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No se pudo procesar la foto en este dispositivo.');
    ctx.drawImage(decoded.source, 0, 0, targetW, targetH);

    const usePng = hasAlphaChannel(ctx, targetW, targetH);
    mimeType = usePng ? 'image/png' : 'image/jpeg';
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, mimeType, usePng ? undefined : 0.9));
    if (!blob) throw new Error('No se pudo adaptar la foto para el póster 2D.');
    bytes = await blob.arrayBuffer();
  } finally {
    decoded.release();
  }

  const assetId = makeDelkaAssetId('dlk2d');
  if (!(await saveDelkaBytes(assetId, bytes))) {
    throw new Error('No se pudo guardar el Delka 2D en el dispositivo.');
  }
  const aspect = Math.max(0.2, Math.min(5, targetW / targetH));
  return {
    assetId,
    fileName: file.name || (mimeType === 'image/png' ? 'delka.png' : 'delka.jpg'),
    width: targetW,
    height: targetH,
    aspect,
    mimeType,
  };
}

export async function importDelkaVideoFile(file: File): Promise<ImportedDelkaVideoAsset> {
  const isVideo = file.type.startsWith('video/') || ALLOWED_VIDEO_EXT.test(file.name);
  if (!isVideo) {
    throw new Error('Formato no compatible. Elige un video MP4, MOV o WebM.');
  }
  if (file.size > MAX_DELKA_VIDEO_BYTES) {
    throw new Error('El video supera 64 MB. Elige un clip más ligero para iPhone 11.');
  }
  const meta = await probeVideoFileMetadata(file);
  const bytes = await file.arrayBuffer();
  const assetId = makeDelkaAssetId('dlk3d');
  if (!(await saveDelkaBytes(assetId, bytes))) {
    throw new Error('No se pudo guardar el Delka 3D sin conexión.');
  }
  const aspect = Math.max(0.2, Math.min(5, meta.width / meta.height));
  return {
    assetId,
    fileName: file.name || 'delka-video.mp4',
    width: meta.width,
    height: meta.height,
    aspect,
    durationSec: meta.durationSec,
    mimeType: file.type || 'video/mp4',
    tooHeavyWarning: file.size > 18 * 1024 * 1024,
  };
}

export async function loadDelkaAssetBlob(
  assetId: string,
  kind: 'delka_2d' | 'delka_3d'
): Promise<{blob: Blob; mimeType: string} | null> {
  if (!assetId) return null;
  const bytes =
    (await readBinaryAssetFromOpfs(opfsNameForDelka(assetId))) ?? (await readDelkaIdb(assetId));
  if (!bytes) return null;
  const mimeType = detectDelkaMime(bytes, kind);
  return {blob: new Blob([bytes], {type: mimeType}), mimeType};
}

export async function duplicateDelkaAsset(assetId: string | undefined): Promise<string | undefined> {
  if (!assetId) return undefined;
  const bytes =
    (await readBinaryAssetFromOpfs(opfsNameForDelka(assetId))) ?? (await readDelkaIdb(assetId));
  if (!bytes) return undefined;
  const prefix = assetId.startsWith('dlk3d') ? 'dlk3d' : 'dlk2d';
  const copyId = makeDelkaAssetId(prefix);
  return (await saveDelkaBytes(copyId, bytes)) ? copyId : undefined;
}

export async function deleteDelkaAsset(assetId: string | undefined): Promise<void> {
  if (!assetId) return;
  await Promise.all([removeBinaryAssetFromOpfs(opfsNameForDelka(assetId)), removeDelkaIdb(assetId)]);
}
