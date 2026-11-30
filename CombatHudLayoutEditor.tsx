import React, { useState } from 'react';
import { gameAudio, isAndroidDevice } from './utils';
import {
  CommandWheelStyle,
  generateCombatHudDiffJson,
  generateCombatHudExportTs,
  hasCustomCombatHudPrefs,
  resetCombatHudPrefs,
  updateCombatHudPrefs,
  useCombatHudPrefs,
} from './combatHudPrefsStore';
import { CombatHudLayoutMetrics } from './CombatUiContext';

export type HudEditorTarget = 'wheel' | 'shortcuts';

export interface CombatHudLayoutEditorProps {
  isOpen: boolean;
  onClose: () => void;
  activeTarget: HudEditorTarget;
  onSelectTarget: (target: HudEditorTarget) => void;
  hudLayout: CombatHudLayoutMetrics;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export const CombatHudLayoutEditor: React.FC<CombatHudLayoutEditorProps> = ({
  isOpen,
  onClose,
  activeTarget,
  onSelectTarget,
  hudLayout,
}) => {
  const prefs = useCombatHudPrefs();
  const [isMinimized, setIsMinimized] = useState(false);
  const [exportModalTab, setExportModalTab] = useState<'JSON' | 'TS' | null>(null);
  const [copiedBanner, setCopiedBanner] = useState<string | null>(null);
  const isAndroid = isAndroidDevice();

  if (!isOpen) return null;

  const currentScalePct = Math.round(
    (prefs.wheelScaleOverride ?? hudLayout.autoWheelScale) * 100
  );
  const hasCustom = hasCustomCombatHudPrefs(prefs);

  const nudgeTarget = (dxPx: number, dyBottomPx: number) => {
    gameAudio.playCrispClick();
    if (activeTarget === 'wheel') {
      const spanX = Math.max(1, hudLayout.wheelMaxLeftPx - hudLayout.wheelMinLeftPx);
      const spanY = Math.max(1, hudLayout.wheelMaxBottomPx - hudLayout.wheelMinBottomPx);
      const nextLeft = Math.max(
        hudLayout.wheelMinLeftPx,
        Math.min(hudLayout.wheelMaxLeftPx, hudLayout.wheelLeftPx + dxPx)
      );
      const nextBottom = Math.max(
        hudLayout.wheelMinBottomPx,
        Math.min(hudLayout.wheelMaxBottomPx, hudLayout.wheelBottomPx + dyBottomPx)
      );
      updateCombatHudPrefs({
        wheelAnchor: {
          leftRatio: clamp01((nextLeft - hudLayout.wheelMinLeftPx) / spanX),
          bottomRatio: clamp01((nextBottom - hudLayout.wheelMinBottomPx) / spanY),
        },
      });
    } else {
      const spanX = Math.max(1, hudLayout.shortcutsMaxLeftPx - hudLayout.shortcutsMinLeftPx);
      const spanY = Math.max(1, hudLayout.shortcutsMaxBottomPx - hudLayout.shortcutsMinBottomPx);
      const nextLeft = Math.max(
        hudLayout.shortcutsMinLeftPx,
        Math.min(hudLayout.shortcutsMaxLeftPx, hudLayout.shortcutsLeftPx + dxPx)
      );
      const nextBottom = Math.max(
        hudLayout.shortcutsMinBottomPx,
        Math.min(hudLayout.shortcutsMaxBottomPx, hudLayout.shortcutsBottomPx + dyBottomPx)
      );
      updateCombatHudPrefs({
        shortcutsAnchor: {
          leftRatio: clamp01((nextLeft - hudLayout.shortcutsMinLeftPx) / spanX),
          bottomRatio: clamp01((nextBottom - hudLayout.shortcutsMinBottomPx) / spanY),
        },
      });
    }
  };

  const applyPresetCorner = (corner: 'BOTTOM_LEFT' | 'BOTTOM_RIGHT' | 'MID_LEFT') => {
    gameAudio.playConfirmSelect();
    if (activeTarget === 'wheel') {
      if (corner === 'BOTTOM_LEFT') {
        updateCombatHudPrefs({ wheelAnchor: { leftRatio: 0, bottomRatio: 0.14 } });
      } else if (corner === 'BOTTOM_RIGHT') {
        updateCombatHudPrefs({ wheelAnchor: { leftRatio: 0.92, bottomRatio: 0.08 } });
      } else {
        updateCombatHudPrefs({ wheelAnchor: { leftRatio: 0, bottomRatio: 0.48 } });
      }
    } else {
      if (corner === 'BOTTOM_LEFT') {
        updateCombatHudPrefs({ shortcutsAnchor: { leftRatio: 0, bottomRatio: 0 } });
      } else if (corner === 'BOTTOM_RIGHT') {
        updateCombatHudPrefs({ shortcutsAnchor: { leftRatio: 1, bottomRatio: 0 } });
      } else {
        updateCombatHudPrefs({ shortcutsAnchor: { leftRatio: 0.5, bottomRatio: 0 } });
      }
    }
  };

  const adjustScale = (delta: number) => {
    gameAudio.playCrispClick();
    const base = prefs.wheelScaleOverride ?? hudLayout.autoWheelScale;
    const next = Math.max(0.55, Math.min(1.35, Math.round((base + delta) * 20) / 20));
    updateCombatHudPrefs({ wheelScaleOverride: next });
  };

  const copyTextToClipboard = async (text: string, label: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      gameAudio.playConfirmSelect();
      setCopiedBanner(`✅ ${label} copiado al portapapeles`);
      window.setTimeout(() => setCopiedBanner(null), 2600);
    } catch (_) {
      gameAudio.playErrorBuzz();
    }
  };

  const downloadExportFile = (text: string) => {
    try {
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'combatHudPrefs_export.ts';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      gameAudio.playConfirmSelect();
    } catch (_) {}
  };

  const exportText =
    exportModalTab === 'TS'
      ? generateCombatHudExportTs(prefs)
      : exportModalTab === 'JSON'
      ? generateCombatHudDiffJson(prefs, { width: hudLayout.vw, height: hudLayout.vh })
      : '';

  if (isMinimized) {
    return (
      <div className="fixed top-12 left-1/2 -translate-x-1/2 z-[120] pointer-events-auto flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            gameAudio.playCrispClick();
            setIsMinimized(false);
          }}
          className="px-3 py-1.5 rounded-xl bg-[#040b1a]/95 border-2 border-amber-400 text-amber-300 font-serif font-black text-xs shadow-2xl cursor-pointer flex items-center gap-1.5"
        >
          <span>✥</span>
          <span>Mostrar Ajustes HUD</span>
        </button>
        <button
          type="button"
          onClick={() => {
            gameAudio.playConfirmSelect();
            onClose();
          }}
          className="px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 font-serif font-black text-xs shadow-2xl cursor-pointer"
        >
          ✓ Listo
        </button>
      </div>
    );
  }

  return (
    <div
      className="fixed top-11 sm:top-12 left-1/2 -translate-x-1/2 z-[120] pointer-events-auto w-[min(94vw,410px)] animate-fadeIn"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        className={`rounded-2xl border-2 border-amber-400/80 bg-[#040b1a]/96 shadow-[0_0_34px_rgba(2,6,23,0.95),0_0_24px_rgba(245,158,11,0.35)] ${
          isAndroid ? '' : 'backdrop-blur-md'
        } p-2.5 sm:p-3 text-white space-y-2`}
      >
        {/* Cabecera */}
        <div className="flex items-center justify-between gap-2 border-b border-amber-400/25 pb-1.5">
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs font-serif font-black text-amber-300 flex items-center gap-1.5 truncate">
              <span>✥</span>
              <span className="truncate">POSICIÓN DE COMANDOS (HUD)</span>
            </div>
            <p className="text-[9px] sm:text-[10px] text-cyan-200/90 font-sans leading-tight">
              Arrastra directamente el marco punteado en pantalla o ajústalo aquí.
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setIsMinimized(true);
              }}
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-mono cursor-pointer flex items-center justify-center"
              aria-label="Minimizar editor HUD"
              title="Minimizar para ver todo el tablero"
            >
              —
            </button>
            <button
              type="button"
              onClick={() => {
                gameAudio.playConfirmSelect();
                onClose();
              }}
              className="h-8 px-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-serif font-black text-[10.5px] cursor-pointer flex items-center gap-1 shadow"
            >
              <span>✓</span>
              <span>LISTO</span>
            </button>
          </div>
        </div>

        {/* Selector de bloque a mover */}
        <div className="grid grid-cols-2 gap-1.5 text-[10px] font-serif font-black">
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              onSelectTarget('wheel');
            }}
            className={`py-1.5 px-2 rounded-xl border transition cursor-pointer ${
              activeTarget === 'wheel'
                ? 'bg-amber-500/25 border-amber-300 text-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.35)]'
                : 'bg-slate-900/90 border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            ✥ Bloque Comandos
          </button>
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              onSelectTarget('shortcuts');
            }}
            className={`py-1.5 px-2 rounded-xl border transition cursor-pointer ${
              activeTarget === 'shortcuts'
                ? 'bg-cyan-500/25 border-cyan-300 text-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.35)]'
                : 'bg-slate-900/90 border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            ✥ Barra Inferior
          </button>
        </div>

        {/* Controles de posición y escala */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {/* Cruceta de ajuste fino + esquinas rápidas */}
          <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-1.5 flex items-center justify-between gap-2">
            <div className="grid grid-cols-3 gap-1">
              <div />
              <button
                type="button"
                onClick={() => nudgeTarget(0, 14)}
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 active:scale-95 border border-cyan-400/40 text-cyan-200 text-xs font-bold cursor-pointer flex items-center justify-center"
                aria-label="Mover arriba"
              >
                ▲
              </button>
              <div />
              <button
                type="button"
                onClick={() => nudgeTarget(-14, 0)}
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 active:scale-95 border border-cyan-400/40 text-cyan-200 text-xs font-bold cursor-pointer flex items-center justify-center"
                aria-label="Mover izquierda"
              >
                ◀
              </button>
              <button
                type="button"
                onClick={() => nudgeTarget(0, -14)}
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 active:scale-95 border border-cyan-400/40 text-cyan-200 text-xs font-bold cursor-pointer flex items-center justify-center"
                aria-label="Mover abajo"
              >
                ▼
              </button>
              <button
                type="button"
                onClick={() => nudgeTarget(14, 0)}
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 active:scale-95 border border-cyan-400/40 text-cyan-200 text-xs font-bold cursor-pointer flex items-center justify-center"
                aria-label="Mover derecha"
              >
                ▶
              </button>
            </div>

            <div className="flex flex-col gap-1 flex-1 min-w-0 text-[9.5px] font-mono">
              <button
                type="button"
                onClick={() => applyPresetCorner('BOTTOM_LEFT')}
                className="py-1 px-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer truncate"
              >
                ↙ Abajo Izq
              </button>
              <button
                type="button"
                onClick={() => applyPresetCorner('MID_LEFT')}
                className="py-1 px-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer truncate"
              >
                {activeTarget === 'wheel' ? '↖ Medio Izq' : '⬇ Centro'}
              </button>
              <button
                type="button"
                onClick={() => applyPresetCorner('BOTTOM_RIGHT')}
                className="py-1 px-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer truncate"
              >
                ↘ Abajo Der
              </button>
            </div>
          </div>

          {/* Escala, Separación y Estilo */}
          <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-1.5 flex flex-col justify-between gap-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[9.5px] font-mono text-cyan-300 font-bold">Escala</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => adjustScale(-0.05)}
                  className="w-8 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 font-bold text-xs cursor-pointer"
                  aria-label="Reducir tamaño de comandos"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    updateCombatHudPrefs({ wheelScaleOverride: null });
                  }}
                  className="min-w-[54px] h-7 px-1.5 rounded-lg bg-slate-900 border border-cyan-400/40 font-mono text-[9.5px] font-bold text-cyan-200 cursor-pointer"
                  title="Tocar para volver a escala automática"
                >
                  {prefs.wheelScaleOverride === null ? `Auto (${currentScalePct}%)` : `${currentScalePct}%`}
                </button>
                <button
                  type="button"
                  onClick={() => adjustScale(0.05)}
                  className="w-8 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 font-bold text-xs cursor-pointer"
                  aria-label="Aumentar tamaño de comandos"
                >
                  +
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-1">
              <span className="text-[9.5px] font-mono text-cyan-300 font-bold">Espacio</span>
              <div className="grid grid-cols-3 gap-1 flex-1 max-w-[155px] text-[9px] font-mono">
                {(
                  [
                    { lvl: 0 as const, label: 'Comp.' },
                    { lvl: 1 as const, label: 'Norm.' },
                    { lvl: 2 as const, label: 'Amplio' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.lvl}
                    type="button"
                    onClick={() => {
                      gameAudio.playCrispClick();
                      updateCombatHudPrefs({ buttonGapLevel: opt.lvl });
                    }}
                    className={`py-1 rounded-lg border cursor-pointer ${
                      prefs.buttonGapLevel === opt.lvl
                        ? 'bg-cyan-500/25 border-cyan-300 text-cyan-100 font-bold'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-1">
              <span className="text-[9.5px] font-mono text-cyan-300 font-bold">Estilo</span>
              <div className="grid grid-cols-2 gap-1 flex-1 max-w-[155px] text-[9px] font-mono">
                {(
                  [
                    { id: 'RADIAL' as CommandWheelStyle, label: 'Radial' },
                    { id: 'LIST' as CommandWheelStyle, label: 'Lista Limpia' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      gameAudio.playCrispClick();
                      updateCombatHudPrefs({ wheelStyle: opt.id });
                    }}
                    className={`py-1 rounded-lg border cursor-pointer ${
                      prefs.wheelStyle === opt.id
                        ? 'bg-amber-500/25 border-amber-300 text-amber-100 font-bold'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Pie */}
        <div className="flex items-center justify-between gap-1.5 pt-0.5 text-[9.5px] font-mono">
          <button
            type="button"
            disabled={!hasCustom}
            onClick={() => {
              gameAudio.playCrispClick();
              resetCombatHudPrefs();
            }}
            className={`px-2 py-1.5 rounded-lg border transition shrink-0 ${
              hasCustom
                ? 'bg-rose-950/90 hover:bg-rose-900 border-rose-400/60 text-rose-200 cursor-pointer'
                : 'bg-slate-900 border-slate-800 text-slate-600 cursor-not-allowed'
            }`}
          >
            ↺ Restablecer
          </button>

          <button
            type="button"
            onClick={() => {
              gameAudio.playConfirmSelect();
              setExportModalTab('JSON');
            }}
            className="flex-1 py-1.5 px-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-500 hover:brightness-110 text-black font-serif font-black text-[10px] shadow cursor-pointer flex items-center justify-center gap-1 truncate"
          >
            <span>📋 Fijar / Exportar Código</span>
          </button>
        </div>
      </div>

      {/* Modal de Exportación para fijar posiciones en el código */}
      {exportModalTab && (
        <div
          className="fixed inset-0 z-[170] bg-black/80 flex items-center justify-center p-3 sm:p-4"
          onClick={() => setExportModalTab(null)}
        >
          <div
            className="w-full max-w-xl max-h-[86dvh] bg-[#040b1a] border border-amber-400/60 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-3.5 py-2.5 bg-slate-900/95 border-b border-amber-400/30 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-serif font-black text-xs sm:text-sm text-amber-300 truncate">
                  📋 Fijar Comandos en el Código
                </h3>
                <p className="text-[10px] sm:text-[11px] text-slate-300 leading-tight">
                  Copia el JSON (para pegarlo aquí en el chat y fijarlo) o el código TypeScript de{' '}
                  <span className="font-mono text-cyan-300">combatHudPrefsStore.ts</span>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExportModalTab(null)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[10.5px] font-mono cursor-pointer shrink-0"
              >
                CERRAR
              </button>
            </div>

            <div className="px-3.5 py-2 bg-slate-950/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-mono">
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setExportModalTab('JSON');
                  }}
                  className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
                    exportModalTab === 'JSON'
                      ? 'bg-amber-500 text-black border-amber-300 font-bold'
                      : 'bg-slate-900 text-slate-300 border-slate-700'
                  }`}
                >
                  Resumen (JSON)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setExportModalTab('TS');
                  }}
                  className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
                    exportModalTab === 'TS'
                      ? 'bg-cyan-500 text-black border-cyan-300 font-bold'
                      : 'bg-slate-900 text-slate-300 border-slate-700'
                  }`}
                >
                  Código (TS)
                </button>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] font-mono">
                <button
                  type="button"
                  onClick={() =>
                    copyTextToClipboard(
                      exportText,
                      exportModalTab === 'JSON' ? 'JSON del HUD' : 'Código TypeScript del HUD'
                    )
                  }
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                >
                  📋 Copiar
                </button>
                {exportModalTab === 'TS' && (
                  <button
                    type="button"
                    onClick={() => downloadExportFile(exportText)}
                    className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer"
                  >
                    📥 Descargar .ts
                  </button>
                )}
              </div>
            </div>

            {copiedBanner && (
              <div className="px-3.5 py-1.5 bg-emerald-950/90 border-b border-emerald-500/40 text-emerald-300 text-xs font-mono">
                {copiedBanner}
              </div>
            )}

            <div className="flex-1 min-h-0 p-3 overflow-auto bg-slate-950">
              <pre className="text-[11px] leading-relaxed font-mono text-cyan-200 whitespace-pre-wrap break-all select-text">
                {exportText}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CombatHudLayoutEditor;
