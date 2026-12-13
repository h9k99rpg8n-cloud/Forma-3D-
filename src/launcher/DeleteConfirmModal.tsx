import {useEffect, useState} from 'react';
import {ModalSheet} from '../components/ModalSheet';
import {ProjectRecord} from '../types/forma';

interface DeleteConfirmModalProps {
  project: ProjectRecord | null;
  onClose: () => void;
  onConfirmDelete: (project: ProjectRecord) => Promise<void>;
}

export function DeleteConfirmModal({
  project,
  onClose,
  onConfirmDelete,
}: DeleteConfirmModalProps) {
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (project) {
      setDeleting(false);
    }
  }, [project]);

  if (!project) return null;

  const handleConfirm = async () => {
    setDeleting(true);
    try {
      await onConfirmDelete(project);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <ModalSheet
      open={Boolean(project)}
      title="Eliminar proyecto"
      subtitle="Esta acción no se puede deshacer"
      onClose={onClose}
    >
      <div className="space-y-4">
        <p className="text-sm text-[#D1D5DB] leading-relaxed">
          ¿Seguro que quieres eliminar{' '}
          <span className="font-semibold text-white">«{project.name}»</span> de este
          dispositivo? Si quieres conservarlo antes, expórtalo como respaldo.
        </p>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] rounded-xl border border-white/15 bg-[#1C2230] text-sm font-semibold text-[#E5E7EB] hover:bg-[#232B3C]"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={deleting}
            className="min-h-[48px] rounded-xl bg-red-600 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60"
          >
            {deleting ? 'Eliminando…' : 'Sí, eliminar'}
          </button>
        </div>
      </div>
    </ModalSheet>
  );
}
