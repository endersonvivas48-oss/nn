import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CityOverworld } from './CityOverworld';
import { CitySectionDef, getCitySectionAtPosition } from './citySections';
import { TypewriterDialogue } from './TypewriterDialogue';
import { ResidentialHouseData } from './MedievalHouse';
import { ThreeSceneCleanup, createStudioRoomEnvironment, disposeObject3DResources, useWebglContextRecovery } from './ThreeSceneCleanup';
import { isAndroidDevice } from './utils';
import { virtualInput } from './virtualInput';
import { VirtualDpad } from './VirtualDpad';
import { BattleRewardModalData, CityDialogueData } from './types';
import type { CityEditorSelection } from './CityLayoutEditorOverlay';

const CITY_CANVAS_CAMERA = { fov: 45, near: 0.5, far: 320 } as const;

export interface CityExplorationViewProps {
  playerName: string;
  activeCampaignIndex: number;
  isChampionOfCampaign: boolean;
  completionsCount: number;
  isGameMenuOpen: boolean;
  isCodexOpen: boolean;
  isTrophyOpen: boolean;
  isSaveModalOpen: boolean;
  isInspecting: boolean;
  pendingRewardModal: BattleRewardModalData | null;
  isGlobalModalOpen: boolean;
  cityCameraAngle: number;
  cityZoomLevel: number;
  activeCityDialogue: CityDialogueData | null;
  setActiveCityDialogue: React.Dispatch<React.SetStateAction<CityDialogueData | null>>;
  lastCityPlayerPos: [number, number, number];
  setLastCityPlayerPos: (pos: [number, number, number]) => void;
  campaignPhase: 'ALLEY' | 'TOURNAMENT';
  alleyCurrentFight: number;
  defeatedAlleyOpponents: string[];
  cityTimeOfDay: 0 | 1 | 2;
  onStartAlleyFight: (oppId?: string, spawnPos?: [number, number, number]) => void;
  onEnterArena: () => void;
  onEnterShop: () => void;
  onEnterWorkshop: () => void;
  onEnterTavern: () => void;
  onOpenCodex: () => void;
  onOpenSpellbook: () => void;
  onReturnToHub: () => void;
  onEnterHouse: (house: ResidentialHouseData) => void;
  onSceneReady?: () => void;
  onSceneError?: (message: string) => void;
  isEditorMode?: boolean;
  editorSelectedEntity?: CityEditorSelection | null;
  onEditorSelectEntity?: (sel: CityEditorSelection | null) => void;
  editorMoveOnFloorClick?: boolean;
  editorSnapToGrid?: boolean;
  editorShowAllSections?: boolean;
}

// Iluminación por Entorno (IBL) generada una sola vez para el Canvas de la Ciudad
function CityEnvironmentIBL({ timeOfDay = 0 }: { timeOfDay?: 0 | 1 | 2 }) {
  const { gl, scene } = useThree();
  const envTargetRef = useRef<THREE.WebGLRenderTarget | null>(null);

  useEffect(() => {
    let pmrem: THREE.PMREMGenerator | null = null;
    let roomEnv: THREE.Scene | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;

    try {
      pmrem = new THREE.PMREMGenerator(gl);
      pmrem.compileEquirectangularShader();
      roomEnv = createStudioRoomEnvironment();
      envRT = pmrem.fromScene(roomEnv, 0.04);

      envTargetRef.current = envRT;
      scene.environment = envRT.texture;
    } catch (e) {
      console.warn('No se pudo inicializar CityEnvironmentIBL:', e);
    } finally {
      if (roomEnv) {
        disposeObject3DResources(roomEnv);
      }
      if (pmrem && typeof pmrem.dispose === 'function') {
        try {
          pmrem.dispose();
        } catch (_) {}
      }
    }

    return () => {
      if (envRT) {
        if (scene.environment === envRT.texture) {
          scene.environment = null;
        }
        try {
          envRT.dispose();
        } catch (_) {}
      }
      if (envTargetRef.current === envRT) {
        envTargetRef.current = null;
      }
    };
  }, [gl, scene]);

  useEffect(() => {
    if ('environmentIntensity' in scene) {
      (scene as any).environmentIntensity =
        timeOfDay === 1 ? 0.4 : timeOfDay === 2 ? 0.28 : 0.36;
    }
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = timeOfDay === 2 ? 0.84 : 0.78;
  }, [gl, scene, timeOfDay]);

  return null;
}

export const CityExplorationView: React.FC<CityExplorationViewProps> = ({
  playerName,
  activeCampaignIndex,
  isChampionOfCampaign,
  completionsCount,
  isGameMenuOpen,
  isCodexOpen,
  isTrophyOpen,
  isSaveModalOpen,
  isInspecting,
  pendingRewardModal,
  isGlobalModalOpen,
  cityCameraAngle,
  cityZoomLevel,
  activeCityDialogue,
  setActiveCityDialogue,
  lastCityPlayerPos,
  setLastCityPlayerPos,
  campaignPhase,
  alleyCurrentFight,
  defeatedAlleyOpponents,
  cityTimeOfDay,
  onStartAlleyFight,
  onEnterArena,
  onEnterShop,
  onEnterWorkshop,
  onEnterTavern,
  onOpenCodex,
  onOpenSpellbook,
  onReturnToHub,
  onEnterHouse,
  onSceneReady,
  onSceneError,
  isEditorMode = false,
  editorSelectedEntity = null,
  onEditorSelectEntity,
  editorMoveOnFloorClick = true,
  editorSnapToGrid = true,
  editorShowAllSections = true,
}) => {
  const { isContextLost, handleCanvasCreated } = useWebglContextRecovery();
  const dialogueOverlayPointerDownRef = useRef(false);
  const hasNotifiedSceneReadyRef = useRef(false);
  const hasCanvasCreatedRef = useRef(false);
  const onSceneErrorRef = useRef(onSceneError);
  onSceneErrorRef.current = onSceneError;

  const handleOverworldSceneReady = useCallback(() => {
    hasNotifiedSceneReadyRef.current = true;
    onSceneReady?.();
  }, [onSceneReady]);

  const handleSafeCanvasCreated = useCallback(
    (state: { gl: THREE.WebGLRenderer }) => {
      hasCanvasCreatedRef.current = true;
      handleCanvasCreated(state);
    },
    [handleCanvasCreated]
  );

  useEffect(() => {
    if (!isContextLost || hasNotifiedSceneReadyRef.current) return;
    const timer = setTimeout(() => {
      if (!hasNotifiedSceneReadyRef.current) {
        onSceneErrorRef.current?.(
          'El contexto gráfico WebGL se perdió al inicializar la Ciudadela 3D.'
        );
      }
    }, 2500);
    return () => clearTimeout(timer);
  }, [isContextLost]);
  const [currentSection, setCurrentSection] = useState<CitySectionDef>(() =>
    getCitySectionAtPosition(lastCityPlayerPos[0], lastCityPlayerPos[2])
  );
  const [sectionBanner, setSectionBanner] = useState<CitySectionDef | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, []);

  const handleSectionChange = useCallback(
    (section: CitySectionDef, isTransition: boolean) => {
      setCurrentSection(section);
      if (isTransition) {
        setSectionBanner(section);
        if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
        bannerTimerRef.current = setTimeout(() => {
          setSectionBanner(null);
        }, 1800);
      }
    },
    []
  );

  const isUiBlockingDpad = Boolean(
    activeCityDialogue ||
    isGameMenuOpen ||
    isCodexOpen ||
    isTrophyOpen ||
    isSaveModalOpen ||
    isInspecting ||
    pendingRewardModal ||
    isGlobalModalOpen
  );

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
        onCreated={handleSafeCanvasCreated}
        camera={CITY_CANVAS_CAMERA}
        className="w-full h-full"
      >
        <ThreeSceneCleanup />
        <CityEnvironmentIBL timeOfDay={cityTimeOfDay} />
        <CityOverworld
          playerName={playerName}
          activeCampaignIndex={activeCampaignIndex}
          isChampionOfCampaign={isChampionOfCampaign}
          completionsCount={completionsCount}
          isGameMenuOpen={isGameMenuOpen}
          isCodexOpen={isCodexOpen}
          isTrophyOpen={isTrophyOpen}
          isSaveModalOpen={isSaveModalOpen}
          isInspecting={isInspecting}
          pendingRewardModal={pendingRewardModal}
          isGlobalModalOpen={isGlobalModalOpen}
          cameraYawOffset={cityCameraAngle}
          cameraZoomLevel={cityZoomLevel}
          activeDialogue={activeCityDialogue}
          setActiveDialogue={setActiveCityDialogue}
          savedPlayerPos={lastCityPlayerPos}
          onSavePlayerPos={(pos) => setLastCityPlayerPos(pos)}
          campaignPhase={campaignPhase}
          alleyCurrentFight={alleyCurrentFight}
          defeatedAlleyOpponents={defeatedAlleyOpponents}
          timeOfDay={cityTimeOfDay}
          onStartAlleyFight={onStartAlleyFight}
          onEnterArena={onEnterArena}
          onEnterShop={onEnterShop}
          onEnterWorkshop={onEnterWorkshop}
          onEnterTavern={onEnterTavern}
          onOpenCodex={onOpenCodex}
          onOpenSpellbook={onOpenSpellbook}
          onReturnToHub={onReturnToHub}
          onEnterHouse={onEnterHouse}
          onSceneReady={handleOverworldSceneReady}
          onSectionChange={handleSectionChange}
          isEditorMode={isEditorMode}
          editorSelectedEntity={editorSelectedEntity}
          onEditorSelectEntity={onEditorSelectEntity}
          editorMoveOnFloorClick={editorMoveOnFloorClick}
          editorSnapToGrid={editorSnapToGrid}
          editorShowAllSections={editorShowAllSections}
        />
      </Canvas>

      {/* Indicador compacto de la sección actual de la ciudad */}
      {!isUiBlockingDpad && (
        <div className="absolute top-2.5 left-2.5 z-20 pointer-events-none select-none">
          <div
            className="px-3 py-1 rounded-xl bg-[#040b1a]/88 border text-left shadow-lg flex items-center gap-2"
            style={{
              borderColor: `${currentSection.accentColor}88`,
              boxShadow: `0 0 14px ${currentSection.accentColor}30`,
            }}
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{
                backgroundColor: currentSection.accentColor,
                boxShadow: `0 0 8px ${currentSection.accentColor}`,
              }}
            />
            <div className="flex flex-col leading-tight">
              <span className="text-[10px] sm:text-xs font-serif font-black text-white tracking-wide">
                {currentSection.name}
              </span>
              <span className="text-[8.5px] sm:text-[9.5px] font-mono text-cyan-200/80 hidden sm:block">
                {currentSection.subtitle}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Aviso breve al cruzar el límite hacia otra sección */}
      {sectionBanner && !isUiBlockingDpad && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-25 pointer-events-none select-none animate-fadeIn">
          <div
            className="px-4 py-1.5 rounded-2xl bg-[#040b1a]/94 border shadow-2xl text-center"
            style={{
              borderColor: sectionBanner.accentColor,
              boxShadow: `0 0 22px ${sectionBanner.accentColor}55`,
            }}
          >
            <div className="text-[9px] font-mono uppercase tracking-[0.2em] text-cyan-300">
              Zona de la Ciudadela
            </div>
            <div className="text-xs sm:text-sm font-serif font-black text-white">
              {sectionBanner.name}
            </div>
          </div>
        </div>
      )}

      {isContextLost && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 pointer-events-none">
          <div className="px-4 py-2 rounded-2xl bg-slate-900/95 border border-amber-500/60 text-amber-300 font-serif text-xs shadow-xl">
            Restaurando gráficos 3D...
          </div>
        </div>
      )}

      {/* Cuadro de Diálogo en Pantalla con Efecto Mecanográfico y Retratos */}
      {activeCityDialogue && !isGameMenuOpen && !isCodexOpen && !isInspecting && (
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
              setActiveCityDialogue(null);
            }
          }}
        >
          <TypewriterDialogue
            speaker={activeCityDialogue.speaker}
            role={activeCityDialogue.role}
            fullText={activeCityDialogue.text}
            avatarIcon="⚔️"
            avatarImgUrl={activeCityDialogue.avatarImgUrl}
            candidateAvatarUrls={activeCityDialogue.candidateAvatarUrls}
            color="#f59e0b"
            actionText={activeCityDialogue.actionText}
            onAction={() => {
              const act = activeCityDialogue.action;
              virtualInput.reset();
              setActiveCityDialogue(null);
              if (act) {
                act();
              }
            }}
            onClose={() => setActiveCityDialogue(null)}
          />
        </div>
      )}

      {/* D-Pad / Joystick táctil en pantalla para Móviles y Ratón con control unificado virtualInput */}
      {!isUiBlockingDpad && <VirtualDpad />}
    </div>
  );
};

export default CityExplorationView;
