import React, { useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { WorkshopInterior, WorkshopDialogueData } from './WorkshopInterior';
import { TypewriterDialogue } from './TypewriterDialogue';
import { ThreeSceneCleanup, useWebglContextRecovery } from './ThreeSceneCleanup';
import { virtualInput } from './virtualInput';
import { VirtualDpad } from './VirtualDpad';
import { gameAudio, isAndroidDevice } from './utils';

const WORKSHOP_CANVAS_CAMERA = { position: [0, 9.8, 17.5] as [number, number, number], fov: 45, near: 0.5, far: 90 };

export interface WorkshopInteriorViewProps {
  playerName: string;
  isForgeUnlocked: boolean;
  isModalActive: boolean;
  workshopActiveDialogue: WorkshopDialogueData | null;
  setWorkshopActiveDialogue?: (d: WorkshopDialogueData | null) => void;
  setActiveDialogue?: (d: WorkshopDialogueData | null) => void;
  onOpenWorkshopCatalog: () => void;
  onOpenForgeCatalog: () => void;
  onExitWorkshop: () => void;
  onOpenGameMenu?: () => void;
}

export const WorkshopInteriorView: React.FC<WorkshopInteriorViewProps> = ({
  playerName,
  isForgeUnlocked,
  isModalActive,
  workshopActiveDialogue,
  setWorkshopActiveDialogue,
  setActiveDialogue,
  onOpenWorkshopCatalog,
  onOpenForgeCatalog,
  onExitWorkshop,
  onOpenGameMenu,
}) => {
  const setDialogue = setWorkshopActiveDialogue || setActiveDialogue || (() => {});
  const { isContextLost, handleCanvasCreated } = useWebglContextRecovery();
  const dialogueOverlayPointerDownRef = useRef(false);

  return (
    <div className="flex-1 w-full min-h-0 relative flex flex-col bg-slate-950 overflow-hidden animate-fadeIn">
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
        camera={WORKSHOP_CANVAS_CAMERA}
        className="w-full h-full relative z-10"
      >
        <ThreeSceneCleanup />
        <WorkshopInterior
          playerName={playerName}
          isForgeUnlocked={isForgeUnlocked}
          isModalActive={isModalActive}
          activeDialogue={workshopActiveDialogue}
          setActiveDialogue={setDialogue}
          onOpenWorkshopCatalog={onOpenWorkshopCatalog}
          onOpenForgeCatalog={onOpenForgeCatalog}
          onExitWorkshop={onExitWorkshop}
        />
      </Canvas>

      {isContextLost && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 pointer-events-none">
          <div className="px-4 py-2 rounded-2xl bg-slate-900/95 border border-orange-500/60 text-orange-300 font-serif text-xs shadow-xl">
            Restaurando gráficos 3D...
          </div>
        </div>
      )}

      {!workshopActiveDialogue && !isModalActive && onOpenGameMenu && (
        <button
          type="button"
          onClick={() => {
            gameAudio.playCrispClick();
            onOpenGameMenu();
          }}
          className={`absolute top-3 right-3 z-30 px-3.5 py-1.5 rounded-xl text-xs font-serif font-black bg-gradient-to-r from-blue-600/90 to-cyan-600/90 hover:brightness-110 text-white border border-cyan-300/75 shadow-[0_0_18px_rgba(37,99,235,0.45)] active:scale-95 transition cursor-pointer ${isAndroidDevice() ? '' : 'backdrop-blur-md'}`}
          aria-label="Abrir menú del juego"
        >
          ⚙️ MENÚ
        </button>
      )}

      {/* D-Pad táctil en pantalla para móviles (unificado con VirtualDpad / virtualInput) */}
      {!workshopActiveDialogue && !isModalActive && <VirtualDpad />}

      {workshopActiveDialogue && (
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
              setDialogue(null);
            }
          }}
        >
          <TypewriterDialogue
            speaker={workshopActiveDialogue.speaker}
            role={workshopActiveDialogue.role}
            fullText={workshopActiveDialogue.text}
            avatarIcon="🔨"
            avatarImgUrl={workshopActiveDialogue.avatarImgUrl}
            candidateAvatarUrls={workshopActiveDialogue.candidateAvatarUrls}
            color="#f97316"
            actionText={workshopActiveDialogue.actionText}
            onAction={() => {
              virtualInput.reset();
              if (workshopActiveDialogue.action) workshopActiveDialogue.action();
            }}
            secondaryActionText={workshopActiveDialogue.secondaryActionText}
            onSecondaryAction={
              workshopActiveDialogue.secondaryAction
                ? () => {
                    virtualInput.reset();
                    workshopActiveDialogue.secondaryAction?.();
                  }
                : undefined
            }
            onClose={() => {
              virtualInput.reset();
              setDialogue(null);
            }}
          />
        </div>
      )}
    </div>
  );
};

export default WorkshopInteriorView;
