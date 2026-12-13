import {Boxes, Folder, Home} from 'lucide-react';
import {ModalSheet} from '../components/ModalSheet';
import {SceneFolderRecord, SceneGroupRecord} from '../types/forma';
import {isFolderDescendant} from './hierarchyMath';

export interface MoveTargetNode {
  nodeType: 'object' | 'folder' | 'group';
  nodeId: string;
  name: string;
  currentFolderId?: string | null;
  currentGroupId?: string | null;
}

interface SceneOutlinerMoveSheetProps {
  target: MoveTargetNode | null;
  folders: SceneFolderRecord[];
  groups: SceneGroupRecord[];
  onClose: () => void;
  onMove: (
    nodeType: 'object' | 'folder' | 'group',
    nodeId: string,
    dest: {folderId?: string | null; groupId?: string | null}
  ) => void;
}

export function SceneOutlinerMoveSheet({
  target,
  folders,
  groups,
  onClose,
  onMove,
}: SceneOutlinerMoveSheetProps) {
  if (!target) return null;

  const validFolders = folders.filter((f) => {
    if (target.nodeType === 'folder') {
      return f.id !== target.nodeId && !isFolderDescendant(target.nodeId, f.id, folders);
    }
    return true;
  });

  return (
    <ModalSheet
      open={Boolean(target)}
      onClose={onClose}
      title={`Mover «${target.name}»`}
      subtitle="Elige carpeta o grupo destino"
    >
      <div className="space-y-2 max-h-[55dvh] overflow-y-auto pr-0.5">
        <button
          type="button"
          onClick={() => {
            onMove(target.nodeType, target.nodeId, {folderId: null, groupId: null});
            onClose();
          }}
          className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#181E2B] border border-white/10 hover:border-blue-400/50 text-left flex items-center gap-2.5 text-sm font-medium text-[#F3F4F6] cursor-pointer"
        >
          <Home className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
          <span>Nivel raíz (Escena)</span>
        </button>

        {validFolders.length > 0 && (
          <div className="pt-1 space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#9CA3AF] px-1">
              Carpetas
            </p>
            {validFolders.map((folder) => {
              const isCurrent =
                target.currentFolderId === folder.id && !target.currentGroupId;
              return (
                <button
                  key={folder.id}
                  type="button"
                  disabled={isCurrent}
                  onClick={() => {
                    onMove(target.nodeType, target.nodeId, {
                      folderId: folder.id,
                      groupId: null,
                    });
                    onClose();
                  }}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl border text-left flex items-center justify-between gap-2 text-sm cursor-pointer ${
                    isCurrent
                      ? 'bg-[#12161F] border-white/8 text-white/40 cursor-not-allowed'
                      : 'bg-[#181E2B] border-white/10 hover:border-blue-400/50 text-[#F3F4F6]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Folder className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                    <span className="truncate">{folder.name}</span>
                  </span>
                  {isCurrent && <span className="text-[11px]">Actual</span>}
                </button>
              );
            })}
          </div>
        )}

        {target.nodeType === 'object' && groups.length > 0 && (
          <div className="pt-1 space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#9CA3AF] px-1">
              Grupos
            </p>
            {groups.map((grp) => {
              const isCurrent = target.currentGroupId === grp.id;
              return (
                <button
                  key={grp.id}
                  type="button"
                  disabled={isCurrent}
                  onClick={() => {
                    onMove('object', target.nodeId, {groupId: grp.id});
                    onClose();
                  }}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl border text-left flex items-center justify-between gap-2 text-sm cursor-pointer ${
                    isCurrent
                      ? 'bg-[#12161F] border-white/8 text-white/40 cursor-not-allowed'
                      : 'bg-[#181E2B] border-white/10 hover:border-sky-400/50 text-[#F3F4F6]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Boxes className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
                    <span className="truncate">{grp.name}</span>
                  </span>
                  {isCurrent && <span className="text-[11px]">Actual</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </ModalSheet>
  );
}
