import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

const NPC_LOCAL_ORIGIN: [number, number, number] = [0, 0, 0];
import { Html } from './SafeHtml';
import { DetailedNPC, DetailedPlayerAvatar } from './DetailedCharacters';
import { useCharacterRenderMode } from './spriteCharacterRenderer';

export interface InteriorNpcItem {
  id: string;
  name: string;
  title: string;
  role: 'MERCHANT' | 'BLACKSMITH' | 'CHALLENGER' | 'CITIZEN' | 'TAVERN_KEEPER';
  pos: [number, number, number];
  color: string;
  portraitUrls?: string[];
  buttonLabel?: string;
  buttonIcon?: string;
  onInteract: () => void;
}

export interface InteriorExitConfig {
  position: [number, number, number];
  distanceFactor?: number;
  label: string;
  icon?: string;
  visible: boolean;
  onExit: () => void;
}

export type InteriorNpcTheme = 'amber' | 'purple' | 'orange';

interface InteriorShellProps {
  playerRef: React.RefObject<THREE.Group>;
  initialPlayerPos: [number, number, number];
  isPlayerWalking: boolean;
  nearestInteractable: string | null;
  exitConfig: InteriorExitConfig;
  npcs: InteriorNpcItem[];
  showNpcs?: boolean;
  showNpcLabels?: boolean;
  npcLabelDistanceFactor?: number;
  npcTheme?: InteriorNpcTheme;
  disableNpcClicks?: boolean;
  isInteractBlocked?: boolean;
  onCustomInteract?: (targetId: string) => void;
  children?: React.ReactNode;
}

const NPC_THEME_CLASSES: Record<InteriorNpcTheme, { active: string; inactive: string }> = {
  amber: {
    active: 'bg-amber-500 text-black border-white scale-105 shadow-[0_0_18px_rgba(245,158,11,0.9)]',
    inactive: 'bg-black/90 text-amber-300 border-amber-500/70 hover:border-amber-300',
  },
  purple: {
    active: 'bg-purple-500 text-white border-white scale-105 shadow-[0_0_18px_rgba(168,85,247,0.9)]',
    inactive: 'bg-black/90 text-purple-300 border-purple-500/70 hover:border-purple-300',
  },
  orange: {
    active: 'bg-orange-500 text-black border-white scale-105 shadow-[0_0_18px_rgba(249,115,22,0.9)]',
    inactive: 'bg-black/90 text-orange-300 border-orange-500/70 hover:border-orange-300',
  },
};

function InteriorAnimatedNpc({
  npc,
  isNear,
  showNpcLabels,
  npcLabelDistanceFactor,
  disableNpcClicks,
  themeClasses,
}: {
  npc: InteriorNpcItem;
  isNear: boolean;
  showNpcLabels: boolean;
  npcLabelDistanceFactor: number;
  disableNpcClicks: boolean;
  themeClasses: { active: string; inactive: string };
}) {
  const renderMode = useCharacterRenderMode();
  const labelY = renderMode === 'SPRITES' ? 3.2 : 2.85;
  const groupRef = useRef<THREE.Group>(null);
  const isWalkingRef = useRef(false);
  const stateRef = useRef({
    x: npc.pos[0],
    z: npc.pos[2],
    originX: npc.pos[0],
    originZ: npc.pos[2],
    targetX: npc.pos[0],
    waitTime: 0.4 + Math.abs(Math.sin(npc.pos[0] * 3.7 + npc.pos[2] * 1.9)) * 1.4,
    dir: npc.pos[0] <= 0 ? 1 : -1,
    yaw: 0,
  });

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    if (!showNpcLabels || disableNpcClicks) {
      isWalkingRef.current = false;
      return;
    }

    const st = stateRef.current;
    const clampedDelta = Math.min(delta, 0.05);

    if (isNear) {
      isWalkingRef.current = false;
      const angleDiff = -st.yaw;
      const wrapped = Math.atan2(Math.sin(angleDiff), Math.cos(angleDiff));
      st.yaw += wrapped * Math.min(1, 8 * clampedDelta);
      groupRef.current.rotation.y = st.yaw;
      return;
    }

    if (st.waitTime > 0) {
      st.waitTime -= clampedDelta;
      isWalkingRef.current = false;
      if (st.waitTime <= 0) {
        const patrolSpan = Math.abs(st.originX) < 0.5 ? 0.9 : 0.7;
        st.dir = -st.dir;
        st.targetX = st.originX + st.dir * patrolSpan;
      }
    } else {
      const dx = st.targetX - st.x;
      if (Math.abs(dx) > 0.08) {
        isWalkingRef.current = true;
        const step = Math.sign(dx) * 1.05 * clampedDelta;
        st.x = Math.abs(step) >= Math.abs(dx) ? st.targetX : st.x + step;
        const targetYaw = dx > 0 ? Math.PI / 2 : -Math.PI / 2;
        const angleDiff = targetYaw - st.yaw;
        const wrapped = Math.atan2(Math.sin(angleDiff), Math.cos(angleDiff));
        st.yaw += wrapped * Math.min(1, 10 * clampedDelta);
      } else {
        isWalkingRef.current = false;
        st.waitTime = 1.6 + Math.random() * 1.8;
      }
    }

    if (!isWalkingRef.current) {
      const angleDiff = -st.yaw;
      const wrapped = Math.atan2(Math.sin(angleDiff), Math.cos(angleDiff));
      st.yaw += wrapped * Math.min(1, 5 * clampedDelta);
    }

    groupRef.current.position.set(st.x, npc.pos[1], st.z);
    groupRef.current.rotation.y = st.yaw;
  });

  return (
    <group
      ref={groupRef}
      position={npc.pos}
      onClick={(e) => {
        if (disableNpcClicks) return;
        e.stopPropagation();
        npc.onInteract();
      }}
    >
      <DetailedNPC
        id={npc.id}
        name={npc.name}
        title={npc.title}
        role={npc.role}
        color={npc.color}
        position={NPC_LOCAL_ORIGIN}
        portraitUrls={npc.portraitUrls}
        isNear={isNear}
        isWalkingRef={isWalkingRef}
        isPaused={!showNpcLabels}
      />

      {showNpcLabels && (
        <Html position={[0, labelY, 0]} center distanceFactor={npcLabelDistanceFactor}>
          <button
            type="button"
            disabled={disableNpcClicks}
            onClick={(e) => {
              e.stopPropagation();
              if (disableNpcClicks) return;
              npc.onInteract();
            }}
            className={`py-1 px-3.5 rounded-full font-serif font-black text-xs border shadow-lg flex items-center gap-1.5 whitespace-nowrap transition ${
              disableNpcClicks
                ? 'cursor-default opacity-60 pointer-events-none'
                : 'cursor-pointer active:scale-95 pointer-events-auto'
            } ${isNear ? themeClasses.active : themeClasses.inactive}`}
          >
            {npc.buttonIcon && <span>{npc.buttonIcon}</span>}
            <span>{npc.buttonLabel ?? npc.name}</span>
          </button>
        </Html>
      )}
    </group>
  );
}

export function InteriorShell({
  playerRef,
  initialPlayerPos,
  isPlayerWalking,
  nearestInteractable,
  exitConfig,
  npcs,
  showNpcs = true,
  showNpcLabels = true,
  npcLabelDistanceFactor = 18,
  npcTheme = 'amber',
  disableNpcClicks = false,
  isInteractBlocked,
  onCustomInteract,
  children,
}: InteriorShellProps) {
  const themeClasses = NPC_THEME_CLASSES[npcTheme];
  const interactBlocked = isInteractBlocked ?? Boolean(disableNpcClicks || !showNpcLabels);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const mountPlayerPos = useMemo<[number, number, number]>(() => [...initialPlayerPos], []);

  const nearestInteractableRef = useRef<string | null>(nearestInteractable);
  nearestInteractableRef.current = nearestInteractable;
  const npcsRef = useRef<InteriorNpcItem[]>(npcs);
  npcsRef.current = npcs;
  const interactBlockedRef = useRef<boolean>(interactBlocked);
  interactBlockedRef.current = interactBlocked;
  const onCustomInteractRef = useRef<((targetId: string) => void) | undefined>(onCustomInteract);
  onCustomInteractRef.current = onCustomInteract;

  useEffect(() => {
    const handleInteractKey = (e: KeyboardEvent) => {
      if (interactBlockedRef.current || e.repeat) return;
      if (e.key.toLowerCase() !== 'e') return;
      const targetId = nearestInteractableRef.current;
      if (!targetId) return;

      const npcTarget = npcsRef.current.find((n) => n.id === targetId);
      if (npcTarget) {
        e.preventDefault();
        npcTarget.onInteract();
        return;
      }

      if (onCustomInteractRef.current) {
        e.preventDefault();
        onCustomInteractRef.current(targetId);
      }
    };

    window.addEventListener('keydown', handleInteractKey);
    return () => window.removeEventListener('keydown', handleInteractKey);
  }, []);

  return (
    <>
      {children}

      {/* Salida Sur hacia la Ciudad */}
      {exitConfig.visible && (
        <Html
          position={exitConfig.position}
          center
          distanceFactor={exitConfig.distanceFactor ?? 18}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              exitConfig.onExit();
            }}
            className="py-1.5 px-4 rounded-full bg-slate-900/90 text-amber-300 font-serif font-black text-xs border border-amber-500/60 shadow-[0_0_15px_rgba(245,158,11,0.5)] flex items-center gap-1.5 active:scale-95 cursor-pointer whitespace-nowrap pointer-events-auto"
          >
            {exitConfig.icon && <span>{exitConfig.icon}</span>}
            <span>{exitConfig.label}</span>
          </button>
        </Html>
      )}

      {/* NPCs y sus etiquetas interactivas */}
      {showNpcs &&
        npcs.map((npc) => (
          <InteriorAnimatedNpc
            key={npc.id}
            npc={npc}
            isNear={nearestInteractable === npc.id}
            showNpcLabels={showNpcLabels}
            npcLabelDistanceFactor={npcLabelDistanceFactor}
            disableNpcClicks={disableNpcClicks}
            themeClasses={themeClasses}
          />
        ))}

      {/* Avatar del Jugador */}
      <group ref={playerRef} position={mountPlayerPos}>
        <DetailedPlayerAvatar isWalking={isPlayerWalking && !interactBlocked} isPaused={interactBlocked} />
      </group>
    </>
  );
}
