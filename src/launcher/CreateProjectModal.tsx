import {FormEvent, useEffect, useState} from 'react';
import {ModalSheet} from '../components/ModalSheet';
import {ProjectThumbnail} from '../projects/ProjectThumbnail';
import {PROJECT_TEMPLATES} from '../templates/templateCatalog';
import {TemplateKind} from '../types/forma';

interface CreateProjectModalProps {
  open: boolean;
  initialTemplate: TemplateKind;
  onClose: () => void;
  onCreate: (name: string, template: TemplateKind) => Promise<void>;
}

export function CreateProjectModal({
  open,
  initialTemplate,
  onClose,
  onCreate,
}: CreateProjectModalProps) {
  const [name, setName] = useState('');
  const [template, setTemplate] = useState<TemplateKind>(initialTemplate);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTemplate(initialTemplate);
      setName('');
      setError(null);
      setSubmitting(false);
    }
  }, [open, initialTemplate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Escribe un nombre para tu proyecto.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onCreate(trimmed, template);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar el proyecto en el dispositivo.'
      );
      setSubmitting(false);
    }
  };

  return (
    <ModalSheet
      open={open}
      title="Nuevo proyecto"
      subtitle="Elige un nombre y una plantilla inicial"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="new-project-name"
            className="block text-xs font-semibold text-[#D1D5DB] mb-1.5"
          >
            Nombre del proyecto
          </label>
          <input
            id="new-project-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Robot de práctica"
            autoFocus
            maxLength={60}
            className="w-full min-h-[48px] rounded-xl bg-[#0B0D12] border border-white/15 px-3.5 text-base text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none focus:border-blue-500"
          />
          {error && <p className="mt-1.5 text-xs text-red-400">{error}</p>}
        </div>

        <div>
          <span className="block text-xs font-semibold text-[#D1D5DB] mb-2">
            Plantilla base
          </span>
          <div className="grid grid-cols-1 gap-2">
            {PROJECT_TEMPLATES.map((item) => {
              const selected = template === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTemplate(item.id)}
                  className={`min-h-[56px] rounded-xl p-2.5 border text-left flex items-center gap-3 transition-colors ${
                    selected
                      ? 'bg-blue-600/15 border-blue-500 text-white'
                      : 'bg-[#0F131D] border-white/10 text-[#D1D5DB] hover:border-white/25'
                  }`}
                >
                  <ProjectThumbnail template={item.id} className="w-11 h-11" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate">{item.name}</p>
                    <p className="text-xs text-[#9CA3AF] truncate">{item.shortDesc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] rounded-xl border border-white/15 bg-[#1C2230] text-sm font-semibold text-[#E5E7EB] hover:bg-[#232B3C] active:scale-[0.98] transition-all"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[48px] rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60 active:scale-[0.98] transition-all"
          >
            {submitting ? 'Guardando…' : 'Crear proyecto'}
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}
