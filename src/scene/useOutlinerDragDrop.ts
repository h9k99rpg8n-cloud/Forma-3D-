import {PointerEvent as ReactPointerEvent, RefObject, useCallback, useEffect, useRef, useState} from 'react';

export interface OutlinerDragState {
  objectId: string;
  objectName: string;
  pointerId: number;
  clientX: number;
  clientY: number;
  currentFolderId: string | null;
  currentGroupId: string | null;
  hoverDropId: string | null;
  hoverDropLabel: string | null;
}

function findDropTargetAtPoint(
  clientX: number,
  clientY: number,
  currentFolderId: string | null,
  currentGroupId: string | null
): {dropId: string; dropLabel: string} | null {
  const elements = document.elementsFromPoint(clientX, clientY);
  for (const el of elements) {
    if (!(el instanceof HTMLElement)) continue;
    const targetEl = el.closest('[data-folder-drop-id]');
    if (!(targetEl instanceof HTMLElement)) continue;
    const dropId = targetEl.dataset.folderDropId;
    if (!dropId) continue;

    if (dropId === '__root__') {
      if (!currentFolderId && !currentGroupId) return null;
      return {
        dropId,
        dropLabel: targetEl.dataset.folderDropName || 'Escena (raíz)',
      };
    }

    if (dropId === currentFolderId && !currentGroupId) {
      return null;
    }

    return {
      dropId,
      dropLabel: targetEl.dataset.folderDropName || 'Carpeta',
    };
  }
  return null;
}

export function useOutlinerDragDrop(params: {
  open: boolean;
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  onMoveObjectToFolder: (objectId: string, folderId: string | null) => void;
}) {
  const {open, scrollContainerRef, onMoveObjectToFolder} = params;
  const [dragState, setDragState] = useState<OutlinerDragState | null>(null);
  const dragRef = useRef<OutlinerDragState | null>(null);
  dragRef.current = dragState;

  const moveFnRef = useRef(onMoveObjectToFolder);
  moveFnRef.current = onMoveObjectToFolder;

  useEffect(() => {
    if (!open) {
      dragRef.current = null;
      setDragState(null);
    }
  }, [open]);

  const startObjectDrag = useCallback(
    (
      e: ReactPointerEvent<HTMLElement>,
      objectInfo: {
        objectId: string;
        objectName: string;
        currentFolderId?: string | null;
        currentGroupId?: string | null;
      }
    ) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.stopPropagation();
      e.preventDefault();

      const next: OutlinerDragState = {
        objectId: objectInfo.objectId,
        objectName: objectInfo.objectName,
        pointerId: e.pointerId,
        clientX: e.clientX,
        clientY: e.clientY,
        currentFolderId: objectInfo.currentFolderId ?? null,
        currentGroupId: objectInfo.currentGroupId ?? null,
        hoverDropId: null,
        hoverDropLabel: null,
      };
      dragRef.current = next;
      setDragState(next);
    },
    []
  );

  useEffect(() => {
    if (!dragState) return;

    const autoScrollList = (clientY: number) => {
      const container = scrollContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const edge = 44;
      if (clientY < rect.top + edge) {
        container.scrollTop -= 8;
      } else if (clientY > rect.bottom - edge) {
        container.scrollTop += 8;
      }
    };

    const onPointerMove = (e: globalThis.PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || cur.pointerId !== e.pointerId) return;
      e.preventDefault();
      autoScrollList(e.clientY);
      const hit = findDropTargetAtPoint(
        e.clientX,
        e.clientY,
        cur.currentFolderId,
        cur.currentGroupId
      );
      const updated: OutlinerDragState = {
        ...cur,
        clientX: e.clientX,
        clientY: e.clientY,
        hoverDropId: hit?.dropId ?? null,
        hoverDropLabel: hit?.dropLabel ?? null,
      };
      dragRef.current = updated;
      setDragState(updated);
    };

    const finishDrag = (e: globalThis.PointerEvent, cancelled: boolean) => {
      const cur = dragRef.current;
      if (!cur || cur.pointerId !== e.pointerId) return;
      dragRef.current = null;
      setDragState(null);
      if (cancelled) return;

      const hit = findDropTargetAtPoint(
        e.clientX,
        e.clientY,
        cur.currentFolderId,
        cur.currentGroupId
      );
      if (!hit) return;

      moveFnRef.current(cur.objectId, hit.dropId === '__root__' ? null : hit.dropId);
    };

    const onPointerUp = (e: globalThis.PointerEvent) => finishDrag(e, false);
    const onPointerCancel = (e: globalThis.PointerEvent) => finishDrag(e, true);

    window.addEventListener('pointermove', onPointerMove, {passive: false});
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
    };
  }, [Boolean(dragState), scrollContainerRef]);

  return {dragState, startObjectDrag};
}
