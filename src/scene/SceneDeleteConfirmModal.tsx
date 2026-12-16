import {AlertTriangle, Layers, Trash2, Ungroup} from 'lucide-react';
import {ModalSheet} from '../components/ModalSheet';
import {useAnimatedPresence} from '../components/useAnimatedPresence';

export type DeleteConfirmTarget =
  | {type: 'object'; id: string; name: string}
  | {type: 'group'; id: string; name: string; childCount: number}
  | {type: 'folder'; id: string; name: string; childCount: number};

export function buildDeleteConfirmTarget(
  type: 'object' | 'folder' | 'group',
  id: string,
  objects: Array<{id: string; name: string; groupId?: string | null; folderId?: string | null}>,
  folders: Array<{id: string; name: string; parentFolderId?: string | null}>,
  groups: Array<{id: string; name: string; folderId?: string | null}>
): DeleteConfirmTarget | null {
  if (type === 'object') {
    const obj = objects.find((o) => o.id === id);
    return obj ? {type: 'object', id: obj.id, name: obj.name} : null;
  }
  if (type === 'group') {
    const grp = groups.find((g) => g.id === id);
    if (!grp) return null;
    const childCount = objects.filter((o) => o.groupId === grp.id).length;
    return {type: 'group', id: grp.id, name: grp.name, childCount};
  }
  const folder = folders.find((f) => f.id === id);
  if (!folder) return null;
  const childCount =
    folders.filter((f) => f.parentFolderId === folder.id).length +
    groups.filter((g) => g.folderId === folder.id).length +
    objects.filter((o) => !o.groupId && o.folderId === folder.id).length;
  return {type: 'folder', id: folder.id, name: folder.name, childCount};
}

interface SceneDeleteConfirmModalProps {
  target: DeleteConfirmTarget | null;
  onClose: () => void;
  onConfirmDeleteObject: (id: string) => void;
  onConfirmDeleteGroup: (id: string, mode: 'ungroup' | 'delete_all') => void;
  onConfirmDeleteFolder: (id: string, mode: 'keep_children' | 'delete_all') => void;
}

export function SceneDeleteConfirmModal({
  target,
  onClose,
  onConfirmDeleteObject,
  onConfirmDeleteGroup,
  onConfirmDeleteFolder,
}: SceneDeleteConfirmModalProps) {
  const {mounted, latestData} = useAnimatedPresence(Boolean(target), target, 150);
  const activeTarget = latestData;
  if (!mounted || !activeTarget) return null;

  const title =
    activeTarget.type === 'folder'
      ? `Eliminar carpeta «${activeTarget.name}»`
      : activeTarget.type === 'group'
        ? `Eliminar grupo «${activeTarget.name}»`
        : `Eliminar «${activeTarget.name}»`;

  const subtitle =
    activeTarget.type === 'object'
      ? 'Confirmación rápida · Se puede deshacer en Historial'
      : activeTarget.childCount > 0
        ? `Contiene ${activeTarget.childCount} ${activeTarget.childCount === 1 ? 'elemento' : 'elementos'} · Se puede deshacer`
        : 'Elemento vacío · Se puede deshacer';

  return (
    <ModalSheet open={Boolean(target)} onClose={onClose} title={title} subtitle={subtitle}>
      <div className="space-y-4">
        <div className="rounded-2xl bg-[#181E2B] border border-rose-400/25 p-3.5 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-base text-[#D1D5DB] leading-relaxed">
            {activeTarget.type === 'object' && (
              <>
                ¿Seguro que deseas quitar <span className="font-semibold text-white">{activeTarget.name}</span> de la escena?
              </>
            )}
            {activeTarget.type === 'group' && (
              <>
                Puedes desagrupar sus piezas conservando su posición o eliminar el grupo completo.
              </>
            )}
            {activeTarget.type === 'folder' && (
              <>
                {activeTarget.childCount > 0
                  ? 'Elige si deseas sacar su contenido al nivel superior o eliminar toda la carpeta.'
                  : `¿Seguro que deseas eliminar la carpeta vacía «${activeTarget.name}»?`}
              </>
            )}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
          {activeTarget.type === 'object' && (
            <button
              type="button"
              onClick={() => {
                onConfirmDeleteObject(activeTarget.id);
                onClose();
              }}
              className="flex-1 min-h-[48px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-base font-semibold flex items-center justify-center gap-2 cursor-pointer forma-press"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>Sí, eliminar</span>
            </button>
          )}

          {activeTarget.type === 'group' && (
            <>
              <button
                type="button"
                onClick={() => {
                  onConfirmDeleteGroup(activeTarget.id, 'ungroup');
                  onClose();
                }}
                className="flex-1 min-h-[48px] px-3 rounded-xl bg-blue-600/20 border border-blue-400/40 hover:bg-blue-600/30 text-blue-200 text-base font-semibold flex items-center justify-center gap-2 cursor-pointer forma-press"
              >
                <Ungroup className="w-4 h-4" aria-hidden="true" />
                <span>Solo desagrupar</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onConfirmDeleteGroup(activeTarget.id, 'delete_all');
                  onClose();
                }}
                className="flex-1 min-h-[48px] px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-base font-semibold flex items-center justify-center gap-2 cursor-pointer forma-press"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>Eliminar todo</span>
              </button>
            </>
          )}

          {activeTarget.type === 'folder' && (
            <>
              {activeTarget.childCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onConfirmDeleteFolder(activeTarget.id, 'keep_children');
                    onClose();
                  }}
                  className="flex-1 min-h-[48px] px-3 rounded-xl bg-blue-600/20 border border-blue-400/40 hover:bg-blue-600/30 text-blue-200 text-base font-semibold flex items-center justify-center gap-2 cursor-pointer forma-press"
                >
                  <Layers className="w-4 h-4" aria-hidden="true" />
                  <span>Conservar contenido</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onConfirmDeleteFolder(activeTarget.id, 'delete_all');
                  onClose();
                }}
                className="flex-1 min-h-[48px] px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-base font-semibold flex items-center justify-center gap-2 cursor-pointer forma-press"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>{activeTarget.childCount > 0 ? 'Eliminar todo' : 'Eliminar carpeta'}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] px-4 rounded-xl bg-[#181E2B] border border-white/12 text-base font-semibold text-[#D1D5DB] hover:text-white cursor-pointer forma-press"
          >
            Cancelar
          </button>
        </div>
      </div>
    </ModalSheet>
  );
}
