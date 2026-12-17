import {Download, FileUp, Globe, Loader2, Sparkles, X} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {useAnimatedPresence} from '../components/useAnimatedPresence';
import {ImportedModelStats} from './modelImporter';
import {stopSceneEventBleed} from './usePopoverHost';

interface ImportModelSheetProps {
  open: boolean;
  busy: boolean;
  statusText: string;
  error: string | null;
  lastStats: ImportedModelStats | null;
  onClose: () => void;
  onImportFile: (file: File, mtlFile?: File) => Promise<void>;
  onImportUrl: (url: string) => Promise<void>;
  onClearError: () => void;
}

export function ImportModelSheet({
  open,
  busy,
  statusText,
  error,
  lastStats,
  onClose,
  onImportFile,
  onImportUrl,
  onClearError,
}: ImportModelSheetProps) {
  const {mounted, closing} = useAnimatedPresence(open, true, 160);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mtlInputRef = useRef<HTMLInputElement | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [pendingMtl, setPendingMtl] = useState<File | undefined>(undefined);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, open, onClose]);

  if (!mounted) return null;

  return (
    <div
      className={`fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 touch-none ${
        closing ? 'pointer-events-none animate-forma-fade-out' : 'animate-forma-fade'
      }`}
      style={{
        paddingTop: 'max(env(safe-area-inset-top, 0px), 6px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Importar modelo 3D"
      onPointerDown={stopSceneEventBleed}
      onTouchStart={stopSceneEventBleed}
      onClick={() => !busy && onClose()}
    >
      <div
        className={`w-full sm:max-w-md overflow-y-auto overscroll-contain rounded-t-3xl sm:rounded-3xl bg-[#141821] border border-white/15 p-5 shadow-2xl touch-pan-y ${
          closing ? 'animate-forma-sheet-out' : 'animate-forma-sheet'
        }`}
        style={{
          maxHeight: 'calc(88dvh - max(env(safe-area-inset-top, 0px), 6px))',
          paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))',
        }}
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-3 sm:hidden" />

        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center shrink-0">
              <Download className="w-5 h-5 text-emerald-300" aria-hidden="true" />
            </span>
            <h2 className="font-display text-base font-bold text-[#F3F4F6] truncate">
              Importación
            </h2>
          </div>
          <button
            type="button"
            onClick={() => !busy && onClose()}
            disabled={busy}
            aria-label="Cerrar"
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-2xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 cursor-pointer disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-base text-[#D1D5DB] mb-4 leading-snug">
          Importa modelos de Blender u otros programas (<span className="text-white font-semibold">.glb, .gltf, .obj, .fbx, .stl, .ply</span>) conservando materiales y animaciones. El motor comprime mallas y texturas para tu teléfono.
        </p>

        {error && (
          <div className="mb-3 rounded-2xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2.5 flex items-center justify-between gap-2 text-base text-rose-100">
            <span>{error}</span>
            <button
              type="button"
              onClick={onClearError}
              className="text-rose-200 underline text-base shrink-0 cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        )}

        {busy ? (
          <div className="rounded-2xl bg-[#1C2230] border border-emerald-400/30 p-5 flex flex-col items-center gap-3 text-center">
            <Loader2 className="w-7 h-7 text-emerald-400 animate-spin" aria-hidden="true" />
            <p className="text-base font-semibold text-white">{statusText || 'Importando y comprimiendo…'}</p>
          </div>
        ) : (
          <div className="space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".glb,.gltf,.obj,.fbx,.stl,.ply"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void onImportFile(f, pendingMtl);
              }}
            />
            <input
              ref={mtlInputRef}
              type="file"
              accept=".mtl"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) setPendingMtl(f);
              }}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[54px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-base font-semibold px-4 flex items-center justify-center gap-2 shadow-lg cursor-pointer forma-press"
            >
              <FileUp className="w-5 h-5" aria-hidden="true" />
              <span>Elegir archivo 3D</span>
            </button>

            <button
              type="button"
              onClick={() => mtlInputRef.current?.click()}
              className="w-full min-h-[44px] rounded-2xl bg-[#1C2230] border border-white/12 hover:bg-white/10 text-[#D1D5DB] text-base font-medium px-3.5 flex items-center justify-between cursor-pointer"
            >
              <span className="truncate">
                {pendingMtl ? `Material MTL: ${pendingMtl.name}` : 'Opcional: adjuntar .mtl para .obj'}
              </span>
              {pendingMtl && (
                <span
                  onClick={(e) => {
                    e.stopPropagation();
                    setPendingMtl(undefined);
                  }}
                  className="text-rose-300 text-base ml-2"
                >
                  Quitar
                </span>
              )}
            </button>

            <div className="rounded-2xl bg-[#1C2230] border border-white/10 p-3 space-y-2">
              <label htmlFor="import-model-url" className="text-base font-semibold text-[#F3F4F6] flex items-center gap-2">
                <Globe className="w-4 h-4 text-sky-300" aria-hidden="true" />
                <span>O descargar desde enlace directo</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="import-model-url"
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://.../modelo.glb"
                  className="flex-1 min-w-0 min-h-[44px] rounded-xl bg-[#0F131D] border border-white/15 px-3 text-base text-white placeholder:text-white/35 focus:outline-none focus:border-emerald-400"
                />
                <button
                  type="button"
                  onClick={() => urlInput.trim() && void onImportUrl(urlInput.trim())}
                  disabled={!urlInput.trim()}
                  className="min-h-[44px] px-4 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white text-base font-semibold cursor-pointer"
                >
                  Traer
                </button>
              </div>
            </div>

            {lastStats && (
              <div className="rounded-2xl bg-emerald-500/12 border border-emerald-400/35 px-3.5 py-2.5 text-base text-emerald-100 flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-emerald-300 mt-1 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Último modelo: {lastStats.fileName}</p>
                  <p className="text-emerald-200/90">
                    {lastStats.meshCount} mallas · {lastStats.faceCount} caras · {lastStats.materialCount} materiales · {lastStats.animationCount} animaciones
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
