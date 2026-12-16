import {Box, CheckCircle2, Download, FileBox, Loader2, Share2, X} from 'lucide-react';
import {CSSProperties, useEffect, useState} from 'react';
import {useAnimatedPresence} from '../components/useAnimatedPresence';
import {formatBytes} from '../storage/storageQuota';
import {
  downloadExportedModelFile,
  ModelExportFormat,
  ModelExportResult,
  shareOrDownloadExportedFile,
} from './modelExporter';
import {stopSceneEventBleed} from './usePopoverHost';

interface ExportModelSheetProps {
  open: boolean;
  projectName: string;
  visibleMeshCount: number;
  onClose: () => void;
  onExportModel: (format: ModelExportFormat) => Promise<ModelExportResult | null>;
}

export function ExportModelSheet({
  open,
  projectName,
  visibleMeshCount,
  onClose,
  onExportModel,
}: ExportModelSheetProps) {
  const [busyFormat, setBusyFormat] = useState<ModelExportFormat | null>(null);
  const [result, setResult] = useState<ModelExportResult | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const {mounted, closing} = useAnimatedPresence(open, true, 150);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (mounted) return;
    setBusyFormat(null);
    setResult(null);
    setStatusMessage(null);
    setError(null);
  }, [mounted]);

  if (!mounted) return null;

  const canShareFiles =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function';

  const handleGenerate = async (format: ModelExportFormat) => {
    setBusyFormat(format);
    setError(null);
    setStatusMessage(null);
    try {
      const exported = await onExportModel(format);
      if (!exported) {
        setError('No se pudo preparar la exportación en este momento.');
        return;
      }
      setResult(exported);
      const outcome = await shareOrDownloadExportedFile(exported.file);
      if (outcome === 'shared') {
        setStatusMessage(`«${exported.fileName}» enviado a Archivos / Compartir.`);
      } else if (outcome === 'downloaded') {
        setStatusMessage(`«${exported.fileName}» descargado.`);
      } else if (outcome === 'needs_tap') {
        setStatusMessage('Archivo listo. Toca «Guardar en Archivos» para abrir la hoja de iOS.');
      } else {
        setStatusMessage('Archivo preparado. Puedes guardarlo o revisar la captura.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al exportar el modelo.');
    } finally {
      setBusyFormat(null);
    }
  };

  const handleSavePrepared = async () => {
    if (!result) return;
    const outcome = await shareOrDownloadExportedFile(result.file);
    if (outcome === 'shared') {
      setStatusMessage(`«${result.fileName}» enviado a Archivos / Compartir.`);
    } else if (outcome === 'downloaded') {
      setStatusMessage(`«${result.fileName}» descargado.`);
    }
  };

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
        aria-label="Exportar modelo 3D"
        onPointerDown={stopSceneEventBleed}
        onTouchStart={stopSceneEventBleed}
        onClick={(e) => e.stopPropagation()}
        style={{'--popover-max': '440px'} as CSSProperties}
        className={`fixed left-1/2 -translate-x-1/2 z-40 forma-popover-box ${
          closing ? 'pointer-events-none animate-forma-sheet-out' : 'animate-forma-sheet'
        }`}
      >
        <div className="rounded-2xl bg-[#141821]/96 border border-white/15 shadow-2xl p-3.5 space-y-3 forma-popover-scroll overflow-y-auto overscroll-contain">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-display text-base font-bold text-[#F3F4F6] truncate leading-tight">
                Exportar modelo
              </p>
              <p className="text-base text-[#9CA3AF] truncate leading-snug">
                {projectName} · {visibleMeshCount}{' '}
                {visibleMeshCount === 1 ? 'objeto visible' : 'objetos visibles'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar Exportación"
              className="min-w-[40px] min-h-[40px] -mr-1 rounded-xl flex items-center justify-center text-[#9CA3AF] hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {visibleMeshCount === 0 ? (
            <div className="rounded-xl bg-[#181E2B] border border-white/10 p-3 text-base text-[#9CA3AF]">
              No hay figuras visibles en la escena para exportar. Agrega o muestra un objeto primero.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busyFormat !== null}
                onClick={() => void handleGenerate('obj')}
                className="min-h-[68px] rounded-xl bg-[#181E2B] border border-white/15 hover:border-blue-400/50 p-3 flex items-center gap-3 text-left active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
              >
                <div className="w-9 h-9 rounded-lg bg-white/8 flex items-center justify-center shrink-0">
                  {busyFormat === 'obj' ? (
                    <Loader2 className="w-4 h-4 text-blue-300 animate-spin" aria-hidden="true" />
                  ) : (
                    <Box className="w-4 h-4 text-blue-300" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-base font-bold text-[#F3F4F6] leading-tight">OBJ (.obj)</p>
                  <p className="text-base text-[#9CA3AF]">Únicamente la malla</p>
                </div>
              </button>

              <button
                type="button"
                disabled={busyFormat !== null}
                onClick={() => void handleGenerate('glb')}
                className="min-h-[68px] rounded-xl bg-[#181E2B] border border-white/15 hover:border-emerald-400/50 p-3 flex items-center gap-3 text-left active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
              >
                <div className="w-9 h-9 rounded-lg bg-emerald-500/12 flex items-center justify-center shrink-0">
                  {busyFormat === 'glb' ? (
                    <Loader2 className="w-4 h-4 text-emerald-300 animate-spin" aria-hidden="true" />
                  ) : (
                    <FileBox className="w-4 h-4 text-emerald-300" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-base font-bold text-[#F3F4F6] leading-tight">GLB (.glb)</p>
                  <p className="text-base text-[#9CA3AF]">Color, material y textura</p>
                </div>
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-500/12 border border-rose-400/30 px-3 py-2 text-base text-rose-200">
              {error}
            </div>
          )}

          {result && (
            <div className="rounded-2xl bg-[#181E2B] border border-white/12 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-base">
                <span className="flex items-center gap-1.5 font-semibold text-emerald-300 truncate">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{result.fileName}</span>
                </span>
                <span className="font-mono-tabular text-base text-[#9CA3AF] shrink-0">
                  {formatBytes(result.sizeBytes)}
                </span>
              </div>

              {result.captureDataUrl && (
                <div className="space-y-1">
                  <p className="text-base text-[#9CA3AF]">
                    Captura del modelo final para revisar errores:
                  </p>
                  <div className="rounded-xl overflow-hidden border border-white/12 bg-[#0F131D] aspect-video">
                    <img
                      src={result.captureDataUrl}
                      alt={`Captura final de ${result.fileName}`}
                      className="w-full h-full object-contain"
                    />
                  </div>
                </div>
              )}

              <p className="text-base text-[#D1D5DB]">
                {result.meshCount} {result.meshCount === 1 ? 'malla' : 'mallas'} ·{' '}
                {result.vertexCount} vértices · {result.triangleCount} triángulos
                {result.format === 'glb'
                  ? result.hasTextures
                    ? ' · Incluye color y textura'
                    : ' · Incluye color base'
                  : ' · Solo geometría'}
              </p>

              {statusMessage && (
                <p className="text-base text-blue-200">{statusMessage}</p>
              )}

              <div className="flex gap-2">
                {canShareFiles && (
                  <button
                    type="button"
                    onClick={() => void handleSavePrepared()}
                    className="flex-1 min-h-[46px] px-3 rounded-xl bg-blue-600 text-white text-base font-semibold flex items-center justify-center gap-1.5 hover:bg-blue-500 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Guardar en Archivos</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => downloadExportedModelFile(result.file)}
                  className={`${
                    canShareFiles ? 'px-3.5' : 'flex-1'
                  } min-h-[46px] rounded-xl bg-white/8 border border-white/15 text-[#F3F4F6] text-base font-semibold flex items-center justify-center gap-1.5 hover:bg-white/14 active:scale-[0.98] transition-all cursor-pointer`}
                >
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Descargar</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
