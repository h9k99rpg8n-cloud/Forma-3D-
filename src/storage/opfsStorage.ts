const OPFS_ASSETS_DIR = 'forma3d-assets';

export interface OpfsStatus {
  supported: boolean;
  workspaceReady: boolean;
  fileCount: number;
}

export function isOpfsSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.storage?.getDirectory === 'function'
  );
}

export async function probeOpfsWorkspace(): Promise<OpfsStatus> {
  if (!isOpfsSupported()) {
    return {supported: false, workspaceReady: false, fileCount: 0};
  }

  try {
    const root = await navigator.storage.getDirectory();
    const assetsDir = await root.getDirectoryHandle(OPFS_ASSETS_DIR, {
      create: true,
    });
    let fileCount = 0;
    const dirIter = (
      assetsDir as FileSystemDirectoryHandle & {
        values?: () => AsyncIterable<FileSystemHandle>;
      }
    ).values;
    if (typeof dirIter === 'function') {
      for await (const entry of dirIter.call(assetsDir)) {
        if (entry.kind === 'file') fileCount += 1;
      }
    }
    return {supported: true, workspaceReady: true, fileCount};
  } catch {
    return {supported: true, workspaceReady: false, fileCount: 0};
  }
}

export async function writeBinaryAssetToOpfs(
  fileName: string,
  data: ArrayBuffer | Uint8Array
): Promise<boolean> {
  if (!isOpfsSupported()) return false;
  try {
    const root = await navigator.storage.getDirectory();
    const assetsDir = await root.getDirectoryHandle(OPFS_ASSETS_DIR, {
      create: true,
    });
    const fileHandle = await assetsDir.getFileHandle(fileName, {create: true});
    const writable = await fileHandle.createWritable();
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    await writable.write(bytes as unknown as BufferSource);
    await writable.close();
    return true;
  } catch {
    return false;
  }
}

export async function readBinaryAssetFromOpfs(
  fileName: string
): Promise<ArrayBuffer | null> {
  if (!isOpfsSupported()) return null;
  try {
    const root = await navigator.storage.getDirectory();
    const assetsDir = await root.getDirectoryHandle(OPFS_ASSETS_DIR, {
      create: false,
    });
    const fileHandle = await assetsDir.getFileHandle(fileName, {create: false});
    const file = await fileHandle.getFile();
    return await file.arrayBuffer();
  } catch {
    return null;
  }
}

export async function removeBinaryAssetFromOpfs(
  fileName: string
): Promise<boolean> {
  if (!isOpfsSupported()) return false;
  try {
    const root = await navigator.storage.getDirectory();
    const assetsDir = await root.getDirectoryHandle(OPFS_ASSETS_DIR, {
      create: false,
    });
    await assetsDir.removeEntry(fileName);
    return true;
  } catch {
    return false;
  }
}

