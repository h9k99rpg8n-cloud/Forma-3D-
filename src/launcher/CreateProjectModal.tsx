import {ArrowLeft, ChevronDown, ChevronUp, FolderPlus, Layers, Sparkles} from 'lucide-react';
import {FormEvent, useEffect, useState} from 'react';
import {CreateProjectInput} from '../projects/projectService';
import {PROJECT_TEMPLATES} from '../templates/templateCatalog';
import {TemplateKind} from '../types/forma';
import {
  CreateProjectHeader,
  CreateProjectTemplatePane,
  OptimizedModeToggle,
} from './CreateProjectTemplatePane';

interface CreateProjectModalProps {
  open: boolean;
  initialTemplate: TemplateKind;
  onClose: () => void;
  onCreate: (input: CreateProjectInput) => Promise<void>;
}

const waitPaint = () => new Promise<void>((resolve) => window.setTimeout(resolve, 45));

export function CreateProjectModal({
  open,
  initialTemplate,
  onClose,
  onCreate,
}: CreateProjectModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [author, setAuthor] = useState('');
  const [version, setVersion] = useState('1.0.0');
  const [template, setTemplate] = useState<TemplateKind>(initialTemplate);
  const [showTemplates, setShowTemplates] = useState(initialTemplate !== 'empty');
  const [optimizedMode, setOptimizedMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadingStage, setLoadingStage] = useState<string | null>(null);
  const [loadingPercent, setLoadingPercent] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTemplate(initialTemplate);
    setShowTemplates(initialTemplate !== 'empty');
    setName('');
    setDescription('');
    setAuthor('');
    setVersion('1.0.0');
    setOptimizedMode(false);
    setError(null);
    setSubmitting(false);
    setLoadingStage(null);
    setLoadingPercent(0);
  }, [open, initialTemplate]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const activeTemplateName =
    PROJECT_TEMPLATES.find((item) => item.id === template)?.name ?? 'Escena vacía';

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
      setLoadingPercent(25);
      setLoadingStage('Preparando plantilla y estructura del proyecto…');
      await waitPaint();
      setLoadingPercent(65);
      setLoadingStage('Generando objetos iniciales y guardando en el dispositivo…');
      await waitPaint();
      await onCreate({
        name: trimmed,
        template,
        description: description.trim() || undefined,
        author: author.trim() || undefined,
        version: version.trim() || '1.0.0',
        optimizedMode,
      });
      setLoadingPercent(100);
      setLoadingStage('Abriendo espacio 3D…');
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar el proyecto en el dispositivo.'
      );
      setSubmitting(false);
      setLoadingStage(null);
      setLoadingPercent(0);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="creator-title"
      className="fixed inset-0 z-50 bg-[#0B0D12] text-[#F3F4F6] flex flex-col overflow-hidden animate-forma-fade"
    >
      <CreateProjectHeader
        submitting={submitting}
        onClose={onClose}
        BackIcon={ArrowLeft}
        SaveIcon={FolderPlus}
      />

      <main
        className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain"
        style={{
          paddingLeft: 'max(env(safe-area-inset-left, 0px), 16px)',
          paddingRight: 'max(env(safe-area-inset-right, 0px), 16px)',
          paddingBottom: 'calc(max(env(safe-area-inset-bottom, 0px), 16px) + 1rem)',
        }}
      >
        <form
          id="unity-project-form"
          onSubmit={handleSubmit}
          className="max-w-5xl mx-auto py-4 space-y-4"
        >
          <div className="rounded-3xl bg-[#141821] border border-white/10 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Layers className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-base font-semibold text-[#F3F4F6] truncate">
                    Plantilla inicial (opcional)
                  </p>
                  <p className="text-xs text-[#9CA3AF] truncate">
                    Actual: {activeTemplateName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTemplates((v) => !v)}
                aria-expanded={showTemplates}
                className="min-h-[42px] px-3.5 rounded-2xl bg-[#1C2230] border border-white/12 text-base font-medium text-[#E5E7EB] hover:bg-[#242D40] flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <span>{showTemplates ? 'Ocultar' : 'Elegir'}</span>
                {showTemplates ? (
                  <ChevronUp className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>

            {showTemplates && (
              <CreateProjectTemplatePane
                template={template}
                optimizedMode={optimizedMode}
                onSelectTemplate={(next) => {
                  setTemplate(next);
                  setShowTemplates(false);
                }}
              />
            )}
          </div>

          <section className="rounded-3xl bg-[#141821] border border-white/10 p-4 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[#F3F4F6]">Datos del proyecto</h2>
            </div>

            <div>
              <label htmlFor="new-project-name" className="block text-base font-medium text-[#E5E7EB] mb-1.5">
                Nombre
              </label>
              <input
                id="new-project-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Robot de práctica"
                autoFocus
                maxLength={60}
                disabled={submitting}
                className="w-full min-h-[48px] rounded-2xl bg-[#0B0D12] border border-white/15 px-3.5 text-base text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none focus:border-blue-500"
              />
              {error && <p className="mt-1.5 text-sm text-red-400">{error}</p>}
            </div>

            <div>
              <label htmlFor="new-project-desc" className="block text-base font-medium text-[#E5E7EB] mb-1.5">
                Descripción
              </label>
              <textarea
                id="new-project-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe brevemente tu escena o modelo…"
                rows={3}
                maxLength={240}
                disabled={submitting}
                className="w-full rounded-2xl bg-[#0B0D12] border border-white/15 px-3.5 py-2.5 text-base text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none focus:border-blue-500 resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="new-project-author" className="block text-base font-medium text-[#E5E7EB] mb-1.5">
                  Autor
                </label>
                <input
                  id="new-project-author"
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="Tu nombre"
                  maxLength={60}
                  disabled={submitting}
                  className="w-full min-h-[48px] rounded-2xl bg-[#0B0D12] border border-white/15 px-3.5 text-base text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label htmlFor="new-project-version" className="block text-base font-medium text-[#E5E7EB] mb-1.5">
                  Versión del proyecto
                </label>
                <input
                  id="new-project-version"
                  type="text"
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  placeholder="1.0.0"
                  maxLength={24}
                  disabled={submitting}
                  className="w-full min-h-[48px] rounded-2xl bg-[#0B0D12] border border-white/15 px-3.5 text-base font-mono-tabular text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <OptimizedModeToggle
              optimizedMode={optimizedMode}
              disabled={submitting}
              onToggle={() => setOptimizedMode((v) => !v)}
            />

            {loadingStage && (
              <div className="rounded-2xl bg-[#0F131D] border border-blue-500/35 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="text-[#E5E7EB] truncate">{loadingStage}</span>
                  <span className="font-mono-tabular font-semibold text-blue-300 shrink-0">
                    {loadingPercent}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#0B0D12] overflow-hidden">
                  <div
                    className="h-full bg-blue-500 rounded-full transition-[width] duration-150"
                    style={{width: `${loadingPercent}%`}}
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={onClose}
                className="min-h-[48px] rounded-2xl border border-white/15 bg-[#1C2230] text-base font-semibold text-[#E5E7EB] hover:bg-[#232B3C] active:scale-[0.98] transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[48px] rounded-2xl bg-blue-600 text-base font-semibold text-white hover:bg-blue-500 disabled:opacity-60 active:scale-[0.98] transition-all cursor-pointer"
              >
                {submitting ? 'Creando proyecto…' : 'Crear proyecto'}
              </button>
            </div>
          </section>
        </form>
      </main>
    </div>
  );
}
