import React, { useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { ShopInterior, ShopDialogueData } from './ShopInterior';
import { TypewriterDialogue } from './TypewriterDialogue';
import { ThreeSceneCleanup, useWebglContextRecovery } from './ThreeSceneCleanup';
import { virtualInput } from './virtualInput';
import { VirtualDpad } from './VirtualDpad';
import { gameAudio, isAndroidDevice } from './utils';

const SHOP_CANVAS_CAMERA = { position: [0, 9.8, 17.5] as [number, number, number], fov: 45, near: 0.5, far: 90 };

export interface ShopInteriorViewProps {
  playerName: string;
  isModalActive: boolean;
  shopActiveDialogue: ShopDialogueData | null;
  setShopActiveDialogue: (d: ShopDialogueData | null) => void;
  onOpenStoreCatalog: () => void;
  onExitShop: () => void;
  onOpenGameMenu?: () => void;
}

export const ShopInteriorView: React.FC<ShopInteriorViewProps> = ({
  playerName,
  isModalActive,
  shopActiveDialogue,
  setShopActiveDialogue,
  onOpenStoreCatalog,
  onExitShop,
  onOpenGameMenu,
}) => {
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
        camera={SHOP_CANVAS_CAMERA}
        className="w-full h-full relative z-10"
      >
        <ThreeSceneCleanup />
        <ShopInterior
          playerName={playerName}
          isModalActive={isModalActive}
          activeDialogue={shopActiveDialogue}
          setActiveDialogue={setShopActiveDialogue}
          onOpenStoreCatalog={onOpenStoreCatalog}
          onExitShop={onExitShop}
        />
      </Canvas>

      {isContextLost && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 pointer-events-none">
          <div className="px-4 py-2 rounded-2xl bg-slate-900/95 border border-purple-500/60 text-purple-300 font-serif text-xs shadow-xl">
            Restaurando gráficos 3D...
          </div>
        </div>
      )}

      {!shopActiveDialogue && !isModalActive && onOpenGameMenu && (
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
      {!shopActiveDialogue && !isModalActive && <VirtualDpad />}

      {shopActiveDialogue && (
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
              setShopActiveDialogue(null);
            }
          }}
        >
          <TypewriterDialogue
            speaker={shopActiveDialogue.speaker}
            role={shopActiveDialogue.role}
            fullText={shopActiveDialogue.text}
            avatarIcon="💎"
            avatarImgUrl={shopActiveDialogue.avatarImgUrl}
            candidateAvatarUrls={shopActiveDialogue.candidateAvatarUrls}
            color="#c084fc"
            actionText={shopActiveDialogue.actionText}
            onAction={() => {
              virtualInput.reset();
              if (shopActiveDialogue.action) shopActiveDialogue.action();
            }}
            onClose={() => {
              virtualInput.reset();
              setShopActiveDialogue(null);
            }}
          />
        </div>
      )}
    </div>
  );
};

export default ShopInteriorView;
