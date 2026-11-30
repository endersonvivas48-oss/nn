import React from 'react';
import { gameAudio, isAndroidDevice } from './utils';
import { InspectedImageRenderer } from './InspectedImageRenderer';
import { MenuHeader } from './MenuShell';

export interface InspectedCreatureData {
  nombre: string;
  imgUrl: string;
  candidateUrls?: string[];
  nivel: number | string;
  rango: string;
  hp?: number;
  atk?: number;
  desc: string;
  color: string;
  extra?: string;
  isSpell?: boolean;
  costeMana?: number;
  category?: string;
}

export interface SecondaryModalsProps {
  // Alerta de campaña bloqueada
  lockedCampaignAlertModal: {
    campaignTitle: string;
    description: string;
    requirement: string;
    accentColor: string;
  } | null;
  onCloseLockedCampaignAlert: () => void;

  // Modal de aviso cuando el mazo no tiene exactamente 24 dados
  deckIncompleteModal: {
    count: number;
    needed: number;
    destinationName: string;
  } | null;
  onCloseDeckIncomplete: () => void;

  // Modal cuando el mazo ya tiene los 24 dados equipados (límite máximo)
  deckFullModal: boolean;
  onCloseDeckFull: () => void;

  // Modal de notificación por código secreto activado
  secretCodeActivatedModal: boolean;
  onCloseSecretCodeModal: () => void;

  // Modal de desbloqueo secreto de Campaña 3 tras 20 derrotas
  showSecretUnlockModal: boolean;
  onCloseSecretUnlockModal: () => void;

  // Modal de observación detallada de criatura/hechizo
  inspectedCreature?: InspectedCreatureData | null;
  onCloseInspectedCreature?: () => void;
  FullscreenCodexBackground?: React.FC<{ className?: string }>;

  // Modal de guía "Cómo Jugar"
  isHowToPlayOpen?: boolean;
  onCloseHowToPlay?: () => void;
}

function SecondaryNoticeShell({
  zIndexClass = 'z-[180]',
  eyebrow,
  title,
  accentColor,
  maxWidthClass = 'max-w-sm',
  onBackdropClick,
  children,
}: {
  zIndexClass?: string;
  eyebrow: string;
  title: string;
  accentColor: string;
  maxWidthClass?: string;
  onBackdropClick: () => void;
  children: React.ReactNode;
}) {
  const isAndroid = isAndroidDevice();
  const blurMd = isAndroid ? '' : 'backdrop-blur-md';

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center p-4 animate-fadeIn ${
        isAndroid ? 'bg-[#020617]/92' : `bg-[#020617]/82 ${blurMd}`
      }`}
      onClick={onBackdropClick}
    >
      <div
        className={`${maxWidthClass} w-full bg-[#040b1a]/95 border rounded-2xl p-5 sm:p-6 shadow-2xl text-center flex flex-col items-center pointer-events-auto relative overflow-hidden max-h-[90dvh] overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden ${blurMd}`}
        style={{
          borderColor: `${accentColor}65`,
          boxShadow: `0 0 55px rgba(2, 6, 23, 0.95), 0 0 26px ${accentColor}24`,
        }}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div
          className="absolute inset-0 pointer-events-none opacity-75"
          style={{
            background: `radial-gradient(circle at 50% 0%, ${accentColor}1e 0%, transparent 62%)`,
          }}
        />

        <div className="relative z-10 w-full flex flex-col items-center border-b border-cyan-500/20 pb-2.5 mb-3.5">
          <span
            className="text-[9.5px] font-mono font-bold tracking-[0.2em] uppercase"
            style={{ color: accentColor }}
          >
            {eyebrow}
          </span>
          <h3 className="text-base sm:text-lg font-black font-serif tracking-wider uppercase mt-0.5 leading-snug drop-shadow-[0_2px_8px_rgba(0,0,0,1)] text-white">
            {title}
          </h3>
        </div>

        <div className="relative z-10 w-full flex flex-col items-center">{children}</div>
      </div>
    </div>
  );
}

export const SecondaryModals: React.FC<SecondaryModalsProps> = ({
  lockedCampaignAlertModal,
  onCloseLockedCampaignAlert,
  deckIncompleteModal,
  onCloseDeckIncomplete,
  deckFullModal,
  onCloseDeckFull,
  secretCodeActivatedModal,
  onCloseSecretCodeModal,
  showSecretUnlockModal,
  onCloseSecretUnlockModal,
  inspectedCreature,
  onCloseInspectedCreature,
  FullscreenCodexBackground,
  isHowToPlayOpen = false,
  onCloseHowToPlay,
}) => {
  const isAndroid = isAndroidDevice();
  const blurMd = isAndroid ? '' : 'backdrop-blur-md';

  return (
    <>
      {/* 1. MODAL DE ALERTA DE CAMPAÑA BLOQUEADA */}
      {lockedCampaignAlertModal && (
        <SecondaryNoticeShell
          eyebrow="ACCESO RESTRINGIDO"
          title={lockedCampaignAlertModal.campaignTitle}
          accentColor={lockedCampaignAlertModal.accentColor}
          maxWidthClass="max-w-md"
          onBackdropClick={onCloseLockedCampaignAlert}
        >
          <p className="text-xs text-slate-300 font-sans leading-relaxed mb-3.5">
            {lockedCampaignAlertModal.description}
          </p>

          <div className="w-full p-3.5 rounded-2xl bg-slate-950/90 border border-slate-800 mb-4 text-left">
            <span className="text-[10px] text-amber-300 font-mono font-bold uppercase block mb-1">
              REQUISITO DE DESBLOQUEO:
            </span>
            <p className="text-xs text-slate-200 font-sans leading-relaxed">
              {lockedCampaignAlertModal.requirement}
            </p>
          </div>

          <button
            type="button"
            onClick={onCloseLockedCampaignAlert}
            className="w-full py-2.5 px-6 rounded-2xl bg-black/90 hover:bg-slate-900 font-serif font-black text-xs tracking-widest transition transform active:scale-95 cursor-pointer uppercase border"
            style={{
              borderColor: lockedCampaignAlertModal.accentColor,
              color: lockedCampaignAlertModal.accentColor,
              boxShadow: `0 0 22px ${lockedCampaignAlertModal.accentColor}38, inset 0 0 10px ${lockedCampaignAlertModal.accentColor}20`,
            }}
          >
            Entendido
          </button>
        </SecondaryNoticeShell>
      )}

      {/* 2. MODAL DE AVISO DE MAZO INCOMPLETO (< 24 dados) */}
      {deckIncompleteModal && (
        <SecondaryNoticeShell
          eyebrow="REGLAMENTO DE BARAJA"
          title={deckIncompleteModal.count > 24 ? 'EXCESO EN EL MAZO' : 'MAZO INCOMPLETO'}
          accentColor="#fbbf24"
          onBackdropClick={onCloseDeckIncomplete}
        >
          <div className="w-full bg-slate-950/90 border border-amber-500/30 rounded-2xl p-3.5 mb-4 text-xs text-slate-200 leading-relaxed font-sans">
            Para {deckIncompleteModal.destinationName} debes llevar exactamente{' '}
            <strong className="text-amber-300">24 dados equipados</strong>. Actualmente tienes{' '}
            <strong className="text-amber-300">{deckIncompleteModal.count} dados</strong> (
            {deckIncompleteModal.count > 24
              ? `debes desequipar ${deckIncompleteModal.count - 24}`
              : `te faltan ${deckIncompleteModal.needed} por equipar`}
            ).
          </div>
          <button
            type="button"
            onClick={onCloseDeckIncomplete}
            className="w-full py-2.5 px-6 rounded-2xl bg-black/90 hover:bg-amber-950/60 text-amber-300 font-serif font-black text-xs tracking-widest transition transform active:scale-95 cursor-pointer uppercase border border-amber-400"
            style={{
              boxShadow: '0 0 22px rgba(245, 158, 11, 0.38), inset 0 0 10px rgba(245, 158, 11, 0.2)',
            }}
          >
            Configurar Mazo
          </button>
        </SecondaryNoticeShell>
      )}

      {/* 3. MODAL DE AVISO DE MAZO LLENO (24 dados máximos alcanzados) */}
      {deckFullModal && (
        <SecondaryNoticeShell
          eyebrow="REGLAMENTO DE BARAJA"
          title="LÍMITE DE MAZO ALCANZADO (24/24)"
          accentColor="#fbbf24"
          onBackdropClick={onCloseDeckFull}
        >
          <div className="w-full bg-slate-950/90 border border-amber-500/30 rounded-2xl p-3.5 mb-4 text-xs text-slate-200 leading-relaxed font-sans">
            Tu mazo activo ya cuenta con los <strong className="text-amber-300">24 dados reglamentarios</strong>. Si deseas equipar un nuevo dado, desequipa primero uno de tu mazo activo hacia la reserva.
          </div>
          <button
            type="button"
            onClick={onCloseDeckFull}
            className="w-full py-2.5 px-6 rounded-2xl bg-black/90 hover:bg-amber-950/60 text-amber-300 font-serif font-black text-xs tracking-widest transition transform active:scale-95 cursor-pointer uppercase border border-amber-400"
            style={{
              boxShadow: '0 0 22px rgba(245, 158, 11, 0.38), inset 0 0 10px rgba(245, 158, 11, 0.2)',
            }}
          >
            Entendido
          </button>
        </SecondaryNoticeShell>
      )}

      {/* 4. MODAL DE CÓDIGO SECRETO ACTIVADO */}
      {secretCodeActivatedModal && (
        <SecondaryNoticeShell
          eyebrow="SELLO MAESTRO DESBLOQUEADO"
          title="¡CÓDIGO SECRETO ACTIVADO!"
          accentColor="#fbbf24"
          onBackdropClick={onCloseSecretCodeModal}
        >
          <div className="w-full bg-slate-950/90 border border-amber-500/30 rounded-2xl p-3.5 mb-4 text-xs text-slate-200 leading-relaxed font-sans">
            ¡Bienvenido, Maestro Shin! Todas las <strong className="text-amber-300">4 Campañas del Reino</strong> han sido desbloqueadas de inmediato para tu aventura.
          </div>
          <button
            type="button"
            onClick={onCloseSecretCodeModal}
            className="w-full py-2.5 px-6 rounded-2xl bg-black/90 hover:bg-amber-950/60 text-amber-300 font-serif font-black text-xs tracking-widest transition transform active:scale-95 cursor-pointer uppercase border border-amber-400"
            style={{
              boxShadow: '0 0 22px rgba(245, 158, 11, 0.38), inset 0 0 10px rgba(245, 158, 11, 0.2)',
            }}
          >
            Comenzar Aventura
          </button>
        </SecondaryNoticeShell>
      )}

      {/* 5. MODAL DE DESBLOQUEO SECRETO DE CAMPAÑA 3 */}
      {showSecretUnlockModal && (
        <SecondaryNoticeShell
          eyebrow="HAZANA DE PERSEVERANCIA"
          title="¡NUEVA CAMPAÑA DESBLOQUEADA!"
          accentColor="#34d399"
          onBackdropClick={onCloseSecretUnlockModal}
        >
          <div className="w-full bg-slate-950/90 border border-emerald-500/30 rounded-2xl p-3.5 mb-4 text-xs text-slate-200 leading-relaxed font-sans">
            El Gran Maestro ha sido testigo de tu perseverancia indomable. Has desbloqueado{' '}
            <strong className="text-emerald-300">Campaña 3: El Torneíllo del Recluta</strong> con combates didácticos y dados raros.
          </div>
          <button
            type="button"
            onClick={onCloseSecretUnlockModal}
            className="w-full py-2.5 px-6 rounded-2xl bg-black/90 hover:bg-emerald-950/60 text-emerald-300 font-serif font-black text-xs tracking-widest transition transform active:scale-95 cursor-pointer uppercase border border-emerald-400"
            style={{
              boxShadow: '0 0 22px rgba(16, 185, 129, 0.4), inset 0 0 10px rgba(16, 185, 129, 0.22)',
            }}
          >
            Reclamar Desafío
          </button>
        </SecondaryNoticeShell>
      )}

      {/* 6. MODAL DE OBSERVACIÓN DETALLADA */}
      {inspectedCreature && onCloseInspectedCreature && (
        <div
          className={`fixed inset-0 z-[150] overflow-hidden select-none ${
            isAndroid ? 'bg-[#020617]/88' : 'bg-[#020617]/74 backdrop-blur-[3px]'
          } flex flex-col items-center justify-between p-3 sm:p-6 animate-fadeIn`}
          onClick={onCloseInspectedCreature}
        >
          {FullscreenCodexBackground && (
            <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden bg-[#020617]">
              <FullscreenCodexBackground />
              <div className="absolute inset-0 bg-gradient-to-tr from-[#020617]/82 via-blue-950/42 to-cyan-900/18 pointer-events-none" />
              <div className="absolute inset-0 bg-radial-vignette from-transparent via-[#020617]/30 to-[#020617]/85 pointer-events-none" />
            </div>
          )}

          <MenuHeader
            eyebrow="OBSERVACIÓN DETALLADA"
            title={inspectedCreature.nombre}
            titleColor="#ffffff"
            boxed
            onBack={onCloseInspectedCreature}
            stopPropagation
          />

          <div
            className="relative z-10 w-full max-w-4xl flex-1 min-h-0 flex flex-col md:flex-row items-center justify-start md:justify-center pointer-events-auto my-auto gap-4 md:gap-6 p-2 overflow-y-auto touch-pan-y [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`w-full max-w-[clamp(160px,42dvh,360px)] h-[clamp(150px,42dvh,360px)] rounded-2xl bg-slate-950/80 border-2 overflow-hidden relative flex items-center justify-center shadow-2xl ${blurMd} shrink-0`}
              style={{ borderColor: inspectedCreature.color || '#fbbf24' }}
            >
              <InspectedImageRenderer
                imgUrl={inspectedCreature.imgUrl}
                candidateUrls={inspectedCreature.candidateUrls}
                alt={inspectedCreature.nombre}
                color={inspectedCreature.color}
              />
            </div>

            <div
              className={`flex-1 w-full max-w-md bg-black/85 border border-amber-500/40 rounded-2xl p-4 sm:p-5 shadow-2xl ${blurMd} flex flex-col justify-between gap-3 text-slate-200`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <span className="text-xs font-mono font-bold text-amber-300">
                    {inspectedCreature.rango && !/^\d-\d-\d$/.test(inspectedCreature.rango.trim())
                      ? inspectedCreature.rango
                      : 'Titán Ascendido'}
                  </span>
                  <span
                    className="text-[10px] px-2 py-0.5 rounded-full font-serif font-bold border"
                    style={{
                      borderColor: inspectedCreature.color || '#fbbf24',
                      color: inspectedCreature.color || '#fbbf24',
                    }}
                  >
                    {inspectedCreature.nivel &&
                    !/^\d-\d-\d$/.test(String(inspectedCreature.nivel).trim())
                      ? typeof inspectedCreature.nivel === 'number'
                        ? `Nivel ${inspectedCreature.nivel}`
                        : inspectedCreature.nivel
                      : 'Ascendido'}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-slate-300 font-sans leading-relaxed pt-1">
                  {(inspectedCreature.desc || '')
                    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D\u2600-\u27BF]/gu, '')
                    .trim()}
                </p>

                {inspectedCreature.extra && (
                  <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] text-amber-300 font-serif font-bold leading-snug">
                    {inspectedCreature.extra
                      .replace(/[\p{Extended_Pictographic}\uFE0F\u200D\u2600-\u27BF]/gu, '')
                      .trim()}
                  </div>
                )}
              </div>

              {(inspectedCreature.hp !== undefined ||
                inspectedCreature.atk !== undefined ||
                inspectedCreature.costeMana !== undefined) && (
                <div className="pt-2.5 border-t border-slate-800 flex items-center justify-between text-xs font-serif font-bold">
                  {inspectedCreature.isSpell ? (
                    <>
                      <span className="text-cyan-400">
                        Coste de Maná: {inspectedCreature.costeMana ?? inspectedCreature.nivel}M
                      </span>
                      <span className="text-amber-300">
                        Rango: {inspectedCreature.category || 'Grimorio'}
                      </span>
                    </>
                  ) : (
                    <>
                      {inspectedCreature.hp !== undefined && (
                        <span className="text-emerald-400">
                          Puntos de Vida: {inspectedCreature.hp} PV
                        </span>
                      )}
                      {inspectedCreature.atk !== undefined && (
                        <span className="text-rose-400">
                          Poder de Ataque: {inspectedCreature.atk} ATK
                        </span>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 7. HOW TO PLAY GUIDE OVERLAY */}
      {isHowToPlayOpen && onCloseHowToPlay && (
        <SecondaryNoticeShell
          zIndexClass="z-[70]"
          eyebrow="MANUAL DE ESTRATEGIA"
          title="CÓMO JUGAR"
          accentColor="#fbbf24"
          maxWidthClass="max-w-md"
          onBackdropClick={onCloseHowToPlay}
        >
          <div className="w-full space-y-2.5 text-xs leading-relaxed text-slate-200 mb-4 font-sans text-left">
            <div className="p-3 rounded-2xl bg-slate-950/90 border border-slate-800">
              <strong className="text-amber-300 font-serif">1. Mazo Base Lv.1 y Dados de Rareza:</strong> Todos los dados iniciales comienzan en Nivel 1. Al forjar tu aventura tienes probabilidad de recibir dados Raros, Épicos o Legendarios con ranuras para engarzar orbes elementales en el Taller.
            </div>
            <div className="p-3 rounded-2xl bg-slate-950/90 border border-slate-800">
              <strong className="text-amber-300 font-serif">2. Parejas, Escalera Táctica y Titanes Ascendidos:</strong> Una pareja de dados fija el Nivel de la criatura (Lv.1 a Lv.6) y el <strong>tercer dado restante</strong> determina su rango de Maestría. Una secuencia consecutiva (1-2-3 al 4-5-6) activa la <strong>Escalera Táctica</strong> (elige entre +3 HP y Escudo al Soberano, +2 Maná o +1 ATK aliado). ¡Y una tirada triple idéntica (1-1-1 al 6-6-6) desata a un <strong>Titán Ascendido</strong> con poderes únicos al entrar en combate (o +3 Maná si no hay espacio)!
            </div>
            <div className="p-3 rounded-2xl bg-slate-950/90 border border-slate-800">
              <strong className="text-amber-300 font-serif">3. Reserva, Maná y Transmutación (4 Maná):</strong> Solo puedes lanzar 1 vez por turno. Invoca criaturas adyacentes a tu Soberano, guarda la ficha en tu reserva (+3 Maná y despliegue posterior) o aprovecha la tirada sin pareja ni escalera (+1 Maná). Cuando el rival te supere en número de unidades, puedes usar <strong>Transmutación Arcana (4 Maná)</strong> para invocar directamente una criatura aleatoria Lv.1–Lv.4 (70% de éxito; si falla, se pierden 2 Maná).
            </div>
            <div className="p-3 rounded-2xl bg-slate-950/90 border border-slate-800">
              <strong className="text-amber-300 font-serif">4. Condición de Victoria:</strong> Acércate y elimina a la Maestra rival enemiga para ganar la partida.
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              onCloseHowToPlay();
            }}
            className="w-full py-2.5 px-6 rounded-2xl bg-black/90 hover:bg-amber-950/60 text-amber-300 font-serif font-black text-xs tracking-widest border border-amber-400 transition transform active:scale-95 cursor-pointer uppercase"
            style={{
              boxShadow: '0 0 22px rgba(245, 158, 11, 0.38), inset 0 0 10px rgba(245, 158, 11, 0.2)',
            }}
          >
            CERRAR GUÍA
          </button>
        </SecondaryNoticeShell>
      )}
    </>
  );
};

export default SecondaryModals;
