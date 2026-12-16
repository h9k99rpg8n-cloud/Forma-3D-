import {AlertTriangle, Image as ImageIcon, Loader2, Trash2, Upload, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import {useAnimatedPresence} from '../components/useAnimatedPresence';
import {loadObjectTextureBlob} from '../storage/textureAssetStore';
import {SceneObjectRecord} from '../types/forma';
import {isDelkaKind} from './delkaCatalog';
import {isLightKind} from './lightCatalog';
import {stopSceneEventBleed} from './usePopoverHost';

interface TexturePopoverProps {
  open: boolean;
  selectedObject: SceneObjectRecord | null;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onImportTexture: (objectId: string, file: File) => void;
  onClearTexture: (objectId: string) => void;
  onClearError: () => void;
}

export function TexturePopover({
  open,
  selectedObject,
  busy,
  error,
  onClose,
  onImportTexture,
  onClearTexture,
  onClearError,
}: TexturePopoverProps) {
  const isOpen = Boolean(
    open &&
      selectedObject &&
      selectedObject.visible !== false &&
      !isLightKind(selectedObject.kind) &&
      !isDelkaKind(selectedObject.kind)
  );
  const {mounted, closing, latestData: activeObj} = useAnimatedPresence(isOpen, selectedObject, 150);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const assetId = activeObj?.textureAssetId;

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!mounted || !assetId) {
      setPreviewUrl(null);
      return;
    }
    let active = true;
    let objUrl: string | null = null;
    void loadObjectTextureBlob(assetId).then((res) => {
      if (!active || !res) return;
      objUrl = URL.createObjectURL(res.blob);
      setPreviewUrl(objUrl);
    });
    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [mounted, assetId]);

  if (!mounted || !activeObj) return null;

  return (
    <>
      <div
        className={`fixed inset-0 z-30 bg-transparent touch-none ${closing ? 'pointer-events-none' : ''}`}
        aria-hidden="true"
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
      />

      <div
        role="dialog"
        aria-modal="false"
        aria-label={`Textura de ${activeObj.name}`}
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => e.stopPropagation()}
        className={`fixed left-1/2 -translate-x-1/2 z-40 forma-popover-box ${
          closing ? 'pointer-events-none animate-forma-sheet-out' : 'animate-forma-sheet'
        }`}
      >
        <div className="rounded-2xl bg-[#141821]/96 border border-white/15 shadow-2xl p-3.5 space-y-3 forma-popover-scroll overflow-y-auto overscroll-contain">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <ImageIcon className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-display text-base font-bold text-[#F3F4F6] truncate leading-tight">
                  Textura · {activeObj.name}
                </p>
                <p className="text-base text-[#9CA3AF] truncate leading-snug">
                  Aplica una imagen a todo el objeto
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar Textura"
              className="min-w-[40px] min-h-[40px] -mr-1 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {assetId ? (
            <div className="rounded-2xl bg-[#181E2B] border border-white/10 p-3 space-y-2.5">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-[#0F131D] border border-white/15 overflow-hidden shrink-0 flex items-center justify-center">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={activeObj.textureFileName || 'Textura aplicada'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="w-5 h-5 text-white/30" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-base font-semibold text-[#F3F4F6] truncate">
                    {activeObj.textureFileName || 'Textura aplicada'}
                  </p>
                  <p className="text-base text-emerald-300/90">
                    Guardada sin conexión para vista y GLB
                  </p>
                </div>
              </div>

              {activeObj.textureTooHeavy && (
                <div className="rounded-xl bg-amber-500/12 border border-amber-400/30 px-2.5 py-2 flex items-start gap-2 text-base text-amber-200">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    La imagen era grande y se optimizó automáticamente (máx. 1024 px) para evitar fallos en iPhone.
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={() => onClearTexture(activeObj.id)}
                disabled={busy}
                className="w-full min-h-[44px] rounded-xl bg-rose-500/12 border border-rose-400/25 text-rose-200 text-base font-semibold flex items-center justify-center gap-2 hover:bg-rose-500/20 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>Quitar textura</span>
              </button>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#181E2B] border border-white/10 p-3 text-base text-[#9CA3AF]">
              Sin textura aplicada. Puedes importar una imagen desde Fotos o Archivos para cubrir el modelo.
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-500/12 border border-rose-400/30 px-3 py-2 flex items-center justify-between gap-2 text-base text-rose-200">
              <span>{error}</span>
              <button
                type="button"
                onClick={onClearError}
                className="text-rose-100 underline shrink-0 cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          )}

          <label className="relative min-h-[48px] px-3.5 rounded-xl bg-blue-600/20 border border-blue-400/40 flex items-center justify-center gap-2 text-base font-semibold text-blue-100 hover:bg-blue-600/30 active:scale-[0.98] transition-all cursor-pointer touch-manipulation">
            {busy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Aplicando textura…</span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>{assetId ? 'Cambiar imagen (Fotos / Archivos)' : 'Importar desde Fotos o Archivos'}</span>
              </>
            )}
            <input
              type="file"
              accept="image/*"
              disabled={busy}
              aria-label="Importar textura desde Fotos o Archivos"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) onImportTexture(activeObj.id, file);
              }}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </label>
        </div>
      </div>
    </>
  );
}
