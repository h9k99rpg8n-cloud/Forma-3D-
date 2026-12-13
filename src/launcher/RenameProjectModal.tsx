import {FormEvent, useEffect, useState} from 'react';
import {ModalSheet} from '../components/ModalSheet';
import {ProjectRecord} from '../types/forma';

interface RenameProjectModalProps {
  project: ProjectRecord | null;
  onClose: () => void;
  onConfirm: (project: ProjectRecord, nextName: string) => Promise<void>;
}

export function RenameProjectModal({
  project,
  onClose,
  onConfirm,
}: RenameProjectModalProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (project) {
      setName(project.name);
      setError(null);
      setSaving(false);
    }
  }, [project]);

  if (!project) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('El nombre no puede quedar vacío.');
      return;
    }
    setSaving(true);
    try {
      await onConfirm(project, trimmed);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo renombrar el proyecto.'
      );
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      open={Boolean(project)}
      title="Renombrar proyecto"
      subtitle={project.name}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="rename-project-input"
            className="block text-xs font-semibold text-[#D1D5DB] mb-1.5"
          >
            Nuevo nombre
          </label>
          <input
            id="rename-project-input"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            maxLength={60}
            className="w-full min-h-[48px] rounded-xl bg-[#0B0D12] border border-white/15 px-3.5 text-base text-[#F3F4F6] focus:outline-none focus:border-blue-500"
          />
          {error && <p className="mt-1.5 text-xs text-red-400">{error}</p>}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] rounded-xl border border-white/15 bg-[#1C2230] text-sm font-semibold text-[#E5E7EB] hover:bg-[#232B3C]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[48px] rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
          >
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}
