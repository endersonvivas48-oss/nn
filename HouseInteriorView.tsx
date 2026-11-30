import React, { useEffect, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { ResidentialHouseData } from './MedievalHouse';
import { HouseInteriorScene } from './HouseInteriorScene';
import { gameAudio, isAndroidDevice } from './utils';
import { ThreeSceneCleanup, useWebglContextRecovery } from './ThreeSceneCleanup';
import { virtualInput } from './virtualInput';
import { VirtualDpad } from './VirtualDpad';
import { TypewriterDialogue } from './TypewriterDialogue';
import { isHouseBattleLesson } from './houseTutorialsData';
import { getInteriorNpcPortraitUrls } from './npcPortraitResolver';

const HOUSE_CANVAS_CAMERA = { position: [0, 8.5, 13.0] as [number, number, number], fov: 46, near: 0.5, far: 90 };

export interface HouseInteriorViewProps {
  currentVisitedHouse: ResidentialHouseData;
  playerName: string;
  isAnyGlobalModalOpen: boolean;
  isHouseDialogueOpen: boolean;
  setIsHouseDialogueOpen: (open: boolean) => void;
  completedHouseTutorials: string[];
  setCompletedHouseTutorials: React.Dispatch<React.SetStateAction<string[]>>;
  onExit: () => void;
  onStartLessonCombat: (house: ResidentialHouseData) => void;
  onUnlockAllTutorialsAchievement?: () => void;
  onOpenGameMenu?: () => void;
  triggerNotification?: (text: string, color?: string) => void;
}

export const HouseInteriorView: React.FC<HouseInteriorViewProps> = ({
  currentVisitedHouse,
  playerName,
  isAnyGlobalModalOpen,
  isHouseDialogueOpen,
  setIsHouseDialogueOpen,
  completedHouseTutorials,
  setCompletedHouseTutorials,
  onExit,
  onStartLessonCombat,
  onUnlockAllTutorialsAchievement,
  onOpenGameMenu,
  triggerNotification,
}) => {
  const { isContextLost, handleCanvasCreated } = useWebglContextRecovery();
  const dialogueOverlayPointerDownRef = useRef(false);
  const assimilatedHouseIdsRef = useRef<Set<string>>(new Set(completedHouseTutorials));
  useEffect(() => {
    assimilatedHouseIdsRef.current = new Set(completedHouseTutorials);
  }, [completedHouseTutorials]);

  return (
    <div className="flex-1 w-full min-h-0 relative flex flex-col bg-slate-950 animate-fadeIn">
      <Canvas
        shadows={false}
        dpr={[1, 1.2]}
        gl={{
          powerPreference: 'default',
          antialias: false,
          preserveDrawingBuffer: false,
          failIfMajorPerformanceCaveat: false,
        }}
        onCreated={handleCanvasCreated}
        camera={HOUSE_CANVAS_CAMERA}
        className="w-full h-full"
      >
        <ThreeSceneCleanup />
        <HouseInteriorScene
          house={currentVisitedHouse}
          playerName={playerName}
          isModalActive={isAnyGlobalModalOpen}
          isDialogueOpen={isHouseDialogueOpen}
          onOpenDialogue={() => setIsHouseDialogueOpen(true)}
          onExit={onExit}
        />
      </Canvas>

      {isContextLost && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 pointer-events-none">
          <div className="px-4 py-2 rounded-2xl bg-slate-900/95 border border-amber-500/60 text-amber-300 font-serif text-xs shadow-xl">
            Restaurando gráficos 3D...
          </div>
        </div>
      )}

      {/* D-Pad / Joystick táctil en pantalla para Móviles en el interior de la Casa */}
      {!isAnyGlobalModalOpen && !isHouseDialogueOpen && <VirtualDpad />}

      {/* INTERFAZ HUD DEL INTERIOR CON EL TÍTULO DEL HOGAR */}
      {!isAnyGlobalModalOpen && !isHouseDialogueOpen && (
        <div className="absolute top-3 inset-x-3 sm:inset-x-6 flex items-center justify-between gap-2 pointer-events-none z-30">
          <div
            className={`border border-cyan-400/50 px-4 py-2 rounded-2xl shadow-2xl pointer-events-auto ${isAndroidDevice() ? 'bg-[#040b1a]/92' : 'bg-[#040b1a]/90 backdrop-blur-md'}`}
          >
            <span className="text-[10px] uppercase font-mono font-bold tracking-[0.2em] text-cyan-400 block">
              HOGAR MEDIEVAL • {currentVisitedHouse.resident.topic}
            </span>
            <h2 className="text-xs sm:text-base font-serif font-black text-white flex items-center gap-2">
              <span>{currentVisitedHouse.resident.icon}</span>
              <span>{currentVisitedHouse.houseName}</span>
            </h2>
          </div>
          {onOpenGameMenu && (
            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                onOpenGameMenu();
              }}
              className={`pointer-events-auto px-3.5 py-1.5 rounded-xl text-xs font-serif font-black bg-gradient-to-r from-blue-600/90 to-cyan-600/90 hover:brightness-110 text-white border border-cyan-300/75 shadow-[0_0_18px_rgba(37,99,235,0.45)] active:scale-95 transition cursor-pointer ${isAndroidDevice() ? '' : 'backdrop-blur-md'}`}
              aria-label="Abrir menú del juego"
            >
              ⚙️ MENÚ
            </button>
          )}
        </div>
      )}

      {/* PANEL DIÁLOGO DEL CONSEJERO RESIDENTE (HUD ESTILO PERSONA) */}
      {!isAnyGlobalModalOpen && isHouseDialogueOpen && (() => {
        const isGarrick =
          currentVisitedHouse.id === 'house_8' ||
          currentVisitedHouse.resident.name.toLowerCase().includes('garrick');
        const residentIdKey = currentVisitedHouse.id.replace('house_', 'instructor_');
        const residentPortraits = getInteriorNpcPortraitUrls({
          id: currentVisitedHouse.id,
          name: currentVisitedHouse.resident.name,
          extraTokens: [
            ...(isGarrick ? ['garrick_intendente', 'garrick'] : []),
            residentIdKey,
          ],
          extraUrls: currentVisitedHouse.resident.avatarUrl
            ? [currentVisitedHouse.resident.avatarUrl]
            : [],
        });

        const isCompleted = completedHouseTutorials.includes(currentVisitedHouse.id);
        const isBattleLesson = !isCompleted && isHouseBattleLesson(currentVisitedHouse.id);
        const actionLabel = isCompleted
          ? 'Entendido'
          : isBattleLesson
          ? '⚔️ LECCIÓN'
          : '✨ ASIMILAR';

        const handleHouseDialogueAction = () => {
          virtualInput.reset();
          if (isCompleted) {
            setIsHouseDialogueOpen(false);
            return;
          }
          if (isBattleLesson) {
            setIsHouseDialogueOpen(false);
            gameAudio.playConfirmSelect();
            onStartLessonCombat(currentVisitedHouse);
            return;
          }
          const houseId = currentVisitedHouse.id;
          if (assimilatedHouseIdsRef.current.has(houseId)) {
            setIsHouseDialogueOpen(false);
            return;
          }
          assimilatedHouseIdsRef.current.add(houseId);
          gameAudio.playPowerupChime();
          if (!completedHouseTutorials.includes(houseId)) {
            const nextCount = Math.min(12, completedHouseTutorials.length + 1);
            setCompletedHouseTutorials((prev) =>
              prev.includes(houseId) ? prev : [...prev, houseId]
            );
            if (onUnlockAllTutorialsAchievement && nextCount >= 12) {
              onUnlockAllTutorialsAchievement();
            }
            if (triggerNotification) {
              triggerNotification(
                `¡Consejo de ${currentVisitedHouse.resident.name} asimilado! (${nextCount}/12)`,
                currentVisitedHouse.resident.color
              );
            }
          }
          setIsHouseDialogueOpen(false);
        };

        return (
          <div
            className={`absolute inset-0 z-50 flex items-end justify-center p-2 sm:p-4 pb-4 sm:pb-8 pointer-events-auto ${isAndroidDevice() ? 'bg-[#020617]/82' : 'bg-[#020617]/55 backdrop-blur-sm'}`}
            onPointerDown={(e) => {
              e.stopPropagation();
              dialogueOverlayPointerDownRef.current = e.target === e.currentTarget;
            }}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (dialogueOverlayPointerDownRef.current && e.target === e.currentTarget) {
                dialogueOverlayPointerDownRef.current = false;
                virtualInput.reset();
                setIsHouseDialogueOpen(false);
              }
            }}
          >
            <TypewriterDialogue
              speaker={currentVisitedHouse.resident.name}
              role={currentVisitedHouse.resident.title}
              fullText={currentVisitedHouse.resident.tip}
              avatarIcon={currentVisitedHouse.resident.icon}
              candidateAvatarUrls={residentPortraits}
              color={currentVisitedHouse.resident.color}
              actionText={actionLabel}
              onAction={handleHouseDialogueAction}
              onClose={() => {
                virtualInput.reset();
                setIsHouseDialogueOpen(false);
              }}
            />
          </div>
        );
      })()}
    </div>
  );
};

export default HouseInteriorView;
