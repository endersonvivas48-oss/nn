import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { HEX_MAP } from './hexGrid';
import { UnitData } from './types';
import {
  DetailedCreatureMesh,
  AscendedTitanMesh,
  CreatureRigRefs,
} from './DetailedCreatures';
import { isMobileOptimizationTarget } from './glbRuntimeOptimizer';
import { useSceneTimer } from './ThreeSceneCleanup';
import {
  OrbVisualElementType,
  resolveOrbVisualEffect,
  unitPawnGeos,
  unitPawnMats,
  getOrbParticleMat,
  getSovereignHaloMat,
  drawRoundedRectPath,
} from './combatBoardAssets';
import {
  getCombatUnitPortraitCacheKey,
  getCombatUnitPortraitUrls,
} from './BattleHud';
import {
  CharacterSpriteAnimState,
  CharacterSpriteArchetype,
  SPRITE_CANVAS_ASPECT,
  useCharacterRenderMode,
  useCharacterSpriteAnimator,
} from './spriteCharacterRenderer';

const tempV3 = new THREE.Vector3();
const tempPawnWorldPos = new THREE.Vector3();

const ElementalOrbParticles = React.memo(function ElementalOrbParticles({
  orbs,
  yOffset = 0.8,
  isPaused = false,
}: {
  orbs?: Array<{ element?: string; name?: string; color?: string }>;
  yOffset?: number;
  isPaused?: boolean;
}) {
  const pGroup = useRef<THREE.Group>(null);
  const timerRef = useSceneTimer();

  const activeEffects = useMemo(() => {
    if (!orbs || orbs.length === 0) return [];
    const byType = new Map<
      OrbVisualElementType,
      { type: OrbVisualElementType; color: string; emissive: string }
    >();
    orbs.forEach((o) => {
      const resolved = resolveOrbVisualEffect(o);
      if (!byType.has(resolved.type)) {
        byType.set(resolved.type, resolved);
      }
    });
    return Array.from(byType.values());
  }, [orbs]);

  useFrame((_, delta) => {
    if (isPaused || !pGroup.current) return;
    const t = timerRef.current?.update(delta) ?? 0;
    pGroup.current.rotation.y = t * 1.8;
    pGroup.current.children.forEach((child: any, i) => {
      const childOffset = i * 1.2;
      child.position.y = Math.sin(t * 3.5 + childOffset) * 0.18;
    });
  });

  if (activeEffects.length === 0) return null;

  return (
    <group ref={pGroup} position={[0, yOffset, 0]}>
      {activeEffects.map((eff, idx) => {
        const angle = (idx / activeEffects.length) * Math.PI * 2;
        const radius = 0.85;
        const px = Math.cos(angle) * radius;
        const pz = Math.sin(angle) * radius;

        return (
          <group key={eff.type} position={[px, 0, pz]}>
            <mesh
              geometry={unitPawnGeos.orbParticle}
              material={getOrbParticleMat(eff.color, eff.emissive)}
            />
          </group>
        );
      })}
    </group>
  );
});

export const UnitPawn = React.memo(function UnitPawn({
  unit,
  isSelected,
  hideHealthBar = false,
  isPaused = false,
  currentOpponentId = 'default',
  onClick,
  onHover,
}: {
  unit: UnitData;
  isSelected: boolean;
  hideHealthBar?: boolean;
  isPaused?: boolean;
  currentOpponentId?: string;
  onClick: (unit: UnitData) => void;
  onHover?: (unit: UnitData, hovered: boolean) => void;
}) {
  const renderMode = useCharacterRenderMode();
  const isSpriteMode = renderMode === 'SPRITES';
  const charSpriteRef = useRef<THREE.Sprite>(null);
  const groupRef = useRef<THREE.Group>(null);
  const meshWrapRef = useRef<THREE.Group>(null);
  const contactShadowRef = useRef<THREE.Mesh>(null);
  const weaponGroupRef = useRef<THREE.Group>(null);
  const offhandGroupRef = useRef<THREE.Group>(null);
  const leftWingRef = useRef<THREE.Group>(null);
  const rightWingRef = useRef<THREE.Group>(null);
  const leftLowerWingRef = useRef<THREE.Group>(null);
  const rightLowerWingRef = useRef<THREE.Group>(null);
  const haloRef = useRef<THREE.Group>(null);
  const sovereignHaloRef = useRef<THREE.Group>(null);
  const sovereignHaloFloorRef = useRef<THREE.Mesh>(null);
  const headRef = useRef<THREE.Group>(null);
  const capeRef = useRef<THREE.Group>(null);

  const rigRefs = useMemo<CreatureRigRefs>(
    () => ({
      weaponGroupRef,
      offhandGroupRef,
      leftWingRef,
      rightWingRef,
      leftLowerWingRef,
      rightLowerWingRef,
      haloRef,
      headRef,
      capeRef,
    }),
    []
  );

  const isJ1 = unit.dueño === 1;
  const isMobile = isMobileOptimizationTarget();

  const primaryColor = isJ1 ? '#38bdf8' : '#f43f5e';
  const trimColor = unit.esMaestra
    ? '#fbbf24'
    : unit.esAscendido
    ? '#c084fc'
    : isJ1
    ? '#1d4ed8'
    : '#991b1b';

  const spriteArchetype: CharacterSpriteArchetype = unit.esMaestra
    ? 'MASTER'
    : unit.esAscendido
    ? 'TITAN'
    : (`CREATURE_${Math.min(6, Math.max(1, unit.nivel || 1))}` as CharacterSpriteArchetype);

  const spriteCandidateUrls = useMemo(
    () => getCombatUnitPortraitUrls(unit, currentOpponentId),
    [unit, currentOpponentId]
  );

  const spriteCacheKey = useMemo(
    () => getCombatUnitPortraitCacheKey(unit, currentOpponentId),
    [unit, currentOpponentId]
  );

  const spriteAccentColor = unit.esMaestra
    ? isJ1
      ? '#38bdf8'
      : '#f43f5e'
    : unit.esAscendido
    ? '#c084fc'
    : isJ1
    ? '#38bdf8'
    : '#f43f5e';

  const spriteBadgeText = unit.esMaestra
    ? `REY Nv.${unit.nivel || 1}`
    : unit.esAscendido
    ? 'TITÁN'
    : `Lv.${unit.nivel || 1}`;

  const charSpriteAnimator = useCharacterSpriteAnimator({
    spriteKey: spriteCacheKey,
    archetype: spriteArchetype,
    primaryColor: isJ1 ? '#1d4ed8' : '#991b1b',
    accentColor: spriteAccentColor,
    candidateUrls: spriteCandidateUrls,
    badgeText: spriteBadgeText,
    isBossOrMaster: Boolean(unit.esMaestra || unit.esAscendido),
    unitId: unit.id,
  });

  const charSpriteMat = useMemo(
    () =>
      new THREE.SpriteMaterial({
        map: charSpriteAnimator.initialTexture,
        transparent: true,
        alphaTest: 0.04,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const spriteFacingLeftRef = useRef<boolean>(!isJ1);

  useEffect(() => {
    charSpriteMat.map = charSpriteAnimator.initialTexture;
  }, [charSpriteMat, charSpriteAnimator.initialTexture]);

  useEffect(() => {
    return () => {
      try {
        charSpriteMat.dispose();
      } catch (_) {}
    };
  }, [charSpriteMat]);

  useEffect(() => {
    if (charSpriteRef.current) {
      charSpriteRef.current.center.set(0.5, 0);
    }
  }, [isSpriteMode]);

  const prevHpRef = useRef(unit.hpActual);
  const prevAttackSeqRef = useRef(unit.lastAttackSeq ?? 0);
  const attackAnimTimeRef = useRef(0);
  const hitReactionTimeRef = useRef(0);

  const animTimeRef = useRef(0);
  const subAnimAccumRef = useRef(Math.random() * 0.04);
  const unitIdlePhaseOffset = useMemo(() => {
    const str = String(unit.id || '');
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (((h >>> 0) % 1000) / 1000) * Math.PI * 2;
  }, [unit.id]);

  const healthSprite = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 64;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    });
    return { canvas, tex, mat };
  }, []);

  useEffect(() => {
    return () => {
      try {
        healthSprite.tex.dispose();
      } catch (_) {}
      try {
        healthSprite.mat.dispose();
      } catch (_) {}
    };
  }, [healthSprite]);

  useFrame((state, delta) => {
    if (isPaused || !groupRef.current) return;
    const clampedDelta = Math.min(delta, 0.05);
    animTimeRef.current += clampedDelta;

    const targetCoord = HEX_MAP[unit.posicion];
    const tx = targetCoord ? targetCoord.worldX : 0;
    const tz = targetCoord ? targetCoord.worldZ : 0;

    const currentAttackSeq = unit.lastAttackSeq ?? 0;
    if (currentAttackSeq > prevAttackSeqRef.current) {
      prevAttackSeqRef.current = currentAttackSeq;
      attackAnimTimeRef.current = 1.0;
    } else if (currentAttackSeq < prevAttackSeqRef.current) {
      prevAttackSeqRef.current = currentAttackSeq;
    }

    if (unit.hpActual < prevHpRef.current) {
      hitReactionTimeRef.current = 1.0;
    }
    prevHpRef.current = unit.hpActual;

    const moveSmooth = 1 - Math.exp(-15 * clampedDelta);
    if (
      groupRef.current.position.distanceToSquared(
        tempV3.set(tx, groupRef.current.position.y, tz)
      ) > 25
    ) {
      groupRef.current.position.x = tx;
      groupRef.current.position.z = tz;
    } else {
      groupRef.current.position.x = THREE.MathUtils.lerp(
        groupRef.current.position.x,
        tx,
        moveSmooth
      );
      groupRef.current.position.z = THREE.MathUtils.lerp(
        groupRef.current.position.z,
        tz,
        moveSmooth
      );
    }

    const baseWeaponX = unit.esMaestra
      ? 0.25
      : unit.esAscendido
      ? 0.2
      : unit.nivel === 2
      ? Math.PI / 2
      : unit.nivel === 3
      ? 0.22
      : unit.nivel === 4
      ? 0.08
      : 0.3;
    const baseWeaponZ = unit.esMaestra
      ? -0.12
      : unit.esAscendido
      ? -0.1
      : unit.nivel === 2
      ? 0.25
      : unit.nivel === 3
      ? -0.08
      : unit.nivel === 4
      ? -0.05
      : unit.nivel === 6
      ? -0.15
      : -0.2;
    const baseOffhandY = unit.nivel === 2 ? 0.4 : 0.45;

    let slashPitch = 0;
    let slashCleave = 0;
    let attackLunge = 0;
    let torsoYaw = 0;
    let isAttackingNow = false;

    if (attackAnimTimeRef.current > 0) {
      isAttackingNow = true;
      attackAnimTimeRef.current = Math.max(0, attackAnimTimeRef.current - clampedDelta * 2.65);
      const p = 1 - attackAnimTimeRef.current;

      if (p < 0.28) {
        const w = p / 0.28;
        slashPitch = -0.78 * w;
        slashCleave = -0.22 * w;
        attackLunge = -0.08 * w;
        torsoYaw = -0.24 * w;
      } else if (p < 0.62) {
        const s = (p - 0.28) / 0.34;
        slashPitch = THREE.MathUtils.lerp(-0.78, 1.38, s);
        slashCleave = THREE.MathUtils.lerp(-0.22, 0.42, s);
        attackLunge = Math.sin(s * Math.PI * 0.5) * 0.24;
        torsoYaw = THREE.MathUtils.lerp(-0.24, 0.26, s);
      } else {
        const r = (p - 0.62) / 0.38;
        slashPitch = THREE.MathUtils.lerp(1.38, 0, r);
        slashCleave = THREE.MathUtils.lerp(0.42, 0, r);
        attackLunge = (1 - r) * 0.2;
        torsoYaw = THREE.MathUtils.lerp(0.26, 0, r);
      }

      groupRef.current.rotation.z = Math.sin(p * Math.PI) * 0.05;
    } else {
      groupRef.current.rotation.z = 0;
    }

    if (meshWrapRef.current) {
      if (hitReactionTimeRef.current > 0) {
        hitReactionTimeRef.current = Math.max(0, hitReactionTimeRef.current - clampedDelta * 3.5);
        const progress = Math.max(0, hitReactionTimeRef.current);
        meshWrapRef.current.position.z = -Math.sin(progress * Math.PI) * 0.35;
        meshWrapRef.current.position.x = Math.sin(animTimeRef.current * 45) * 0.12 * progress;
        meshWrapRef.current.rotation.x = -Math.sin(progress * Math.PI) * 0.3;
        meshWrapRef.current.rotation.y = 0;
      } else {
        meshWrapRef.current.position.set(0, 0, attackLunge);
        meshWrapRef.current.rotation.x = isAttackingNow ? attackLunge * 0.65 : 0;
        meshWrapRef.current.rotation.y = torsoYaw;
      }
    }

    const t = animTimeRef.current + unitIdlePhaseOffset;
    const baseHeight = unit.esAscendido ? 0.95 : 0.72;
    const bounce = isSpriteMode
      ? unit.esAscendido
        ? Math.sin(t * 2.5) * 0.04
        : 0
      : Math.sin(t * (unit.esAscendido ? 2.5 : 3.5)) * (unit.esAscendido ? 0.08 : 0.04);
    const worldY = baseHeight + bounce;
    groupRef.current.position.y = worldY;

    const selectPulse = isSelected ? 1.15 + Math.sin(t * 8) * 0.05 : 1.0;
    groupRef.current.scale.setScalar(selectPulse);

    if (contactShadowRef.current) {
      const shadowWorldY = isSelected ? 0.168 : 0.148;
      contactShadowRef.current.position.y = (shadowWorldY - worldY) / selectPulse;
      const baseShadowScale = unit.esAscendido ? 1.18 : unit.esMaestra ? 1.08 : 0.96;
      const heightFactor = THREE.MathUtils.clamp(1.06 - bounce * 0.9, 0.88, 1.16);
      contactShadowRef.current.scale.setScalar((baseShadowScale * heightFactor) / selectPulse);
    }

    if (sovereignHaloFloorRef.current) {
      const haloFloorWorldY = isSelected ? 0.175 : 0.155;
      sovereignHaloFloorRef.current.position.y = (haloFloorWorldY - worldY) / selectPulse;
      sovereignHaloFloorRef.current.scale.setScalar(1 / selectPulse);
      sovereignHaloFloorRef.current.rotation.z = t * 0.55;
    }

    groupRef.current.getWorldPosition(tempPawnWorldPos);
    const camDx = state.camera.position.x - tempPawnWorldPos.x;
    const camDz = state.camera.position.z - tempPawnWorldPos.z;
    const camDistSq = camDx * camDx + camDz * camDz;
    const farAnimDistSq = isMobile ? 22 * 22 : 30 * 30;

    let subDelta = clampedDelta;
    let shouldAnimateSubgroups = true;
    if (!isAttackingNow) {
      if (camDistSq > farAnimDistSq) {
        subAnimAccumRef.current += clampedDelta;
        const farStep = isMobile ? 1 / 16 : 1 / 20;
        if (subAnimAccumRef.current < farStep) {
          shouldAnimateSubgroups = false;
        } else {
          subDelta = subAnimAccumRef.current;
          subAnimAccumRef.current = 0;
        }
      } else if (isMobile) {
        subAnimAccumRef.current += clampedDelta;
        if (subAnimAccumRef.current < 1 / 30) {
          shouldAnimateSubgroups = false;
        } else {
          subDelta = subAnimAccumRef.current;
          subAnimAccumRef.current = 0;
        }
      } else {
        subAnimAccumRef.current = 0;
      }
    } else {
      subAnimAccumRef.current = 0;
    }

    if (isSpriteMode && charSpriteRef.current) {
      const lvl = Math.min(6, Math.max(1, unit.nivel || 1));
      const baseSpriteH = unit.esAscendido
        ? 2.75
        : unit.esMaestra
        ? 2.55
        : 1.98 + lvl * 0.08;
      const baseSpriteW = baseSpriteH * SPRITE_CANVAS_ASPECT;

      const moveDx = tx - groupRef.current.position.x;
      const moveDz = tz - groupRef.current.position.z;
      const isMovingToHex = moveDx * moveDx + moveDz * moveDz > 0.008;

      if (isMovingToHex) {
        const camRightX = state.camera.matrixWorld.elements[0];
        const camRightZ = state.camera.matrixWorld.elements[2];
        const screenDot = moveDx * camRightX + moveDz * camRightZ;
        if (Math.abs(screenDot) > 0.02) {
          spriteFacingLeftRef.current = screenDot < 0;
        }
      } else {
        spriteFacingLeftRef.current = !isJ1;
      }

      const isUnitFrozen = Boolean(unit.isFrozen || (unit.frozenTurns || 0) > 0);
      let scaleX = baseSpriteW;
      let scaleY = baseSpriteH;
      let spriteTilt = 0;
      let nextAnimState: CharacterSpriteAnimState = 'IDLE';
      let nextFrameIdx = Math.floor(t * 2.2) % 2;

      if (hitReactionTimeRef.current > 0) {
        const hitProg = hitReactionTimeRef.current;
        const flash = Math.sin(hitProg * Math.PI);
        scaleX = baseSpriteW * (1 + flash * 0.12);
        scaleY = baseSpriteH * (1 - flash * 0.1);
        spriteTilt = Math.sin(animTimeRef.current * 45) * 0.16 * hitProg;
        charSpriteMat.color.setRGB(1, 1 - flash * 0.65, 1 - flash * 0.65);
        nextAnimState = 'HIT';
        nextFrameIdx = 0;
      } else if (isAttackingNow) {
        const p = 1 - attackAnimTimeRef.current;
        nextAnimState = 'ATTACK';
        if (p < 0.28) {
          const w = p / 0.28;
          scaleX = baseSpriteW * (1 + 0.1 * w);
          scaleY = baseSpriteH * (1 - 0.1 * w);
          spriteTilt = (isJ1 ? 1 : -1) * 0.12 * w;
          nextFrameIdx = 0;
        } else if (p < 0.66) {
          const s = (p - 0.28) / 0.38;
          const strike = Math.sin(s * Math.PI);
          scaleX = baseSpriteW * (1 + 0.1 * strike);
          scaleY = baseSpriteH * (1 + 0.12 * strike);
          spriteTilt = (isJ1 ? -1 : 1) * 0.18 * strike;
          nextFrameIdx = 1;
        } else {
          const r = (p - 0.66) / 0.34;
          scaleX = THREE.MathUtils.lerp(baseSpriteW * 1.04, baseSpriteW, r);
          scaleY = THREE.MathUtils.lerp(baseSpriteH * 1.04, baseSpriteH, r);
          spriteTilt = 0;
          nextFrameIdx = 2;
        }
        charSpriteMat.color.setRGB(1.15, 1.12, 1.0);
      } else if (isUnitFrozen) {
        charSpriteMat.color.setHex(0x7dd3fc);
        nextAnimState = 'IDLE';
        nextFrameIdx = 0;
      } else if (isMovingToHex) {
        nextAnimState = 'WALK';
        nextFrameIdx = Math.floor(t * 10.5) % 4;
        const stepHop = Math.abs(Math.sin(t * 10.5)) * 0.08;
        scaleX = baseSpriteW * (1 + Math.cos(t * 21) * 0.03);
        scaleY = baseSpriteH * (1 - Math.cos(t * 21) * 0.03);
        spriteTilt = Math.sin(t * 10.5) * 0.06;
        charSpriteRef.current.position.y = 0.08 + stepHop;
        charSpriteMat.color.setHex(0xffffff);
      } else {
        nextAnimState = 'IDLE';
        nextFrameIdx = 0;
        scaleX = baseSpriteW;
        scaleY = baseSpriteH;
        spriteTilt = 0;
        charSpriteRef.current.position.y = 0.08;
        if (unit.yaSeMovio) {
          charSpriteMat.color.setHex(0x94a3b8);
        } else {
          charSpriteMat.color.setHex(0xffffff);
        }
      }

      const nextTex = charSpriteAnimator.getFrameTexture(
        nextAnimState,
        nextFrameIdx,
        spriteFacingLeftRef.current
      );
      if (charSpriteMat.map !== nextTex) {
        charSpriteMat.map = nextTex;
      }
      charSpriteRef.current.scale.set(scaleX, scaleY, 1);
      charSpriteMat.rotation = spriteTilt;
    }

    if (!shouldAnimateSubgroups) return;

    const subSmooth = 1 - Math.exp(-14 * Math.min(subDelta, 0.1));

    if (weaponGroupRef.current) {
      const idleWeaponSway = Math.sin(t * 2.1) * 0.06;
      const targetRotX = isAttackingNow ? baseWeaponX + slashPitch : baseWeaponX + idleWeaponSway;
      const targetRotZ = isAttackingNow ? baseWeaponZ + slashCleave : baseWeaponZ;
      weaponGroupRef.current.rotation.x = THREE.MathUtils.lerp(
        weaponGroupRef.current.rotation.x,
        targetRotX,
        isAttackingNow ? 0.65 : subSmooth
      );
      weaponGroupRef.current.rotation.z = THREE.MathUtils.lerp(
        weaponGroupRef.current.rotation.z,
        targetRotZ,
        isAttackingNow ? 0.65 : subSmooth
      );
    }

    if (offhandGroupRef.current) {
      const targetOffY = isAttackingNow
        ? baseOffhandY - Math.sin(Math.max(0, 1 - attackAnimTimeRef.current) * Math.PI) * 0.3
        : baseOffhandY + Math.sin(t * 1.8) * 0.04;
      offhandGroupRef.current.rotation.y = THREE.MathUtils.lerp(
        offhandGroupRef.current.rotation.y,
        targetOffY,
        subSmooth
      );
    }

    if (headRef.current) {
      const targetHeadX =
        isAttackingNow && !unit.esMaestra && !unit.esAscendido && unit.nivel === 5
          ? Math.max(0, slashPitch) * 0.42
          : Math.sin(t * 1.7) * 0.035;
      headRef.current.rotation.x = THREE.MathUtils.lerp(
        headRef.current.rotation.x,
        targetHeadX,
        subSmooth
      );
    }

    if (leftWingRef.current && rightWingRef.current) {
      const baseLWingX = unit.esAscendido ? 0.22 : 0.32;
      const baseLWingZ = unit.esAscendido ? 0.35 : 0.28;
      const flapAmp = isAttackingNow ? 0.48 : unit.esAscendido ? 0.3 : 0.36;
      const flapSpeed = isAttackingNow ? 9.5 : 3.8;
      const flap = Math.sin(t * flapSpeed) * flapAmp;
      const featherTwist = Math.cos(t * flapSpeed) * 0.08;

      leftWingRef.current.rotation.z = baseLWingZ + flap;
      rightWingRef.current.rotation.z = -baseLWingZ - flap;
      leftWingRef.current.rotation.x = baseLWingX + featherTwist;
      rightWingRef.current.rotation.x = baseLWingX + featherTwist;
    }

    if (leftLowerWingRef.current && rightLowerWingRef.current) {
      const lowFlap = Math.sin(t * (isAttackingNow ? 9.5 : 3.8) - 0.55) * 0.24;
      leftLowerWingRef.current.rotation.z = 0.1 + lowFlap;
      rightLowerWingRef.current.rotation.z = -0.1 - lowFlap;
    }

    if (haloRef.current) {
      haloRef.current.rotation.z += Math.min(subDelta, 0.1) * (isAttackingNow ? 2.6 : 1.15);
      haloRef.current.rotation.x = Math.sin(t * 1.6) * 0.08;
    }

    if (sovereignHaloRef.current) {
      sovereignHaloRef.current.rotation.z += Math.min(subDelta, 0.1) * 0.85;
      sovereignHaloRef.current.position.y = 1.48 + Math.sin(t * 2.2) * 0.04;
    }

    if (capeRef.current) {
      capeRef.current.rotation.x = 0.14 + Math.sin(t * 2.4) * 0.06 + (isAttackingNow ? 0.18 : 0);
    }
  });

  const initialPos = useMemo<[number, number, number]>(() => {
    const coord = HEX_MAP[unit.posicion];
    const ix = coord ? coord.worldX : 0;
    const iz = coord ? coord.worldZ : 0;
    const iy = unit.esAscendido ? 0.95 : 0.72;
    return [ix, iy, iz];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const initialShadowPos = useMemo<[number, number, number]>(() => {
    return [0, (isSelected ? 0.168 : 0.148) - initialPos[1], 0];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const initialHaloFloorPos = useMemo<[number, number, number]>(() => {
    return [0, (isSelected ? 0.175 : 0.155) - initialPos[1], 0];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const initialRotation = useMemo<[number, number, number]>(
    () => [0, isJ1 ? Math.PI : 0, 0],
    [isJ1]
  );

  const currentHp = Math.max(0, Number(unit.hpActual ?? 0));
  const maxHp = Math.max(1, Number(unit.hpMax > 0 ? unit.hpMax : 1));
  const hpRatio = THREE.MathUtils.clamp(currentHp / maxHp, 0, 1);
  const hpBarY = isSpriteMode
    ? unit.esAscendido
      ? 2.95
      : unit.esMaestra
      ? 2.75
      : 2.22 + (unit.nivel || 1) * 0.08
    : unit.esMaestra
    ? 2.65
    : unit.esAscendido
    ? 2.45
    : 1.6 + (unit.nivel || 1) * 0.12;
  const shieldCount = unit.hasShield ? unit.shieldCharges ?? 1 : 0;
  const gravityTurns = unit.gravityTurns || 0;

  useEffect(() => {
    const { canvas, tex } = healthSprite;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawRoundedRectPath(ctx, 6, 10, canvas.width - 12, canvas.height - 20, 22);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.88)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = isSelected ? '#38bdf8' : 'rgba(100, 116, 139, 0.85)';
    ctx.stroke();

    const hasShieldBadge = shieldCount > 0;
    const hasGravityBadge = gravityTurns > 0;
    const hpText = `${currentHp}/${maxHp}`;
    const shieldTxt = hasShieldBadge ? `🛡️${shieldCount > 1 ? shieldCount : ''}` : '';
    const gravityTxt = hasGravityBadge ? `🌌${gravityTurns}` : '';

    ctx.font = 'bold 20px monospace';
    const hpWidth = ctx.measureText(hpText).width;
    ctx.font = 'bold 18px monospace';
    const shieldWidth = shieldTxt ? ctx.measureText(shieldTxt).width + 6 : 0;
    const gravityWidth = gravityTxt ? ctx.measureText(gravityTxt).width + 6 : 0;
    const rightBlockWidth = hpWidth + shieldWidth + gravityWidth + 14;

    const barX = 18;
    const barY = 23;
    const barH = 18;
    const barW = Math.max(72, canvas.width - 18 - barX - rightBlockWidth);

    drawRoundedRectPath(ctx, barX, barY, barW, barH, 9);
    ctx.fillStyle = '#020617';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#1e293b';
    ctx.stroke();

    const fillW = Math.max(0, (barW - 4) * hpRatio);
    if (fillW > 0) {
      drawRoundedRectPath(ctx, barX + 2, barY + 2, fillW, barH - 4, 7);
      ctx.fillStyle = isJ1
        ? hpRatio < 0.35
          ? '#f59e0b'
          : '#22c55e'
        : '#ef4444';
      ctx.fill();
    }

    let cursorX = barX + barW + 10;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 20px monospace';
    ctx.fillStyle = hpRatio < 0.35 ? '#fcd34d' : '#f1f5f9';
    ctx.fillText(hpText, cursorX, 33);
    cursorX += hpWidth + 6;

    if (hasShieldBadge) {
      ctx.font = 'bold 18px monospace';
      ctx.fillStyle = '#67e8f9';
      ctx.fillText(shieldTxt, cursorX, 33);
      cursorX += shieldWidth;
    }

    if (hasGravityBadge) {
      ctx.font = 'bold 18px monospace';
      ctx.fillStyle = '#a5b4fc';
      ctx.fillText(gravityTxt, cursorX, 33);
    }

    tex.needsUpdate = true;
  }, [healthSprite, currentHp, maxHp, hpRatio, isJ1, isSelected, shieldCount, gravityTurns]);

  return (
    <group
      ref={groupRef}
      position={initialPos}
      rotation={initialRotation}
      onClick={(e) => {
        e.stopPropagation();
        onClick(unit);
      }}
    >
      <mesh
        ref={contactShadowRef}
        geometry={unitPawnGeos.contactShadow}
        material={unitPawnMats.contactShadow}
        position={initialShadowPos}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={2}
      />

      {unit.esMaestra && unit.haloColor && (
        <mesh
          ref={sovereignHaloFloorRef}
          geometry={unitPawnGeos.sovereignHaloFloorRing}
          material={getSovereignHaloMat(unit.haloColor)}
          position={initialHaloFloorPos}
          rotation={[-Math.PI / 2, 0, 0]}
          renderOrder={3}
        />
      )}

      <mesh
        geometry={unitPawnGeos.hitbox}
        material={unitPawnMats.invisibleHitbox}
        position={[0, unit.esMaestra ? 1.2 : 0.8, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onClick(unit);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          if (e.pointerType === 'touch') return;
          if (onHover) onHover(unit, true);
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          if (e.pointerType === 'touch') return;
          if (onHover) onHover(unit, false);
        }}
      />

      <group ref={meshWrapRef}>
        <mesh
          geometry={unitPawnGeos.pedestal}
          material={
            unit.esMaestra
              ? unitPawnMats.pedestalMaster
              : isJ1
              ? unitPawnMats.pedestalJ1
              : unitPawnMats.pedestalJ2
          }
          position={[0, 0.05, 0]}
          castShadow
        />

        {isSpriteMode ? (
          <sprite
            ref={charSpriteRef}
            position={[0, 0.08, 0]}
            scale={(() => {
              const initH = unit.esAscendido
                ? 2.75
                : unit.esMaestra
                ? 2.55
                : 1.98 + Math.min(6, Math.max(1, unit.nivel || 1)) * 0.08;
              return [initH * SPRITE_CANVAS_ASPECT, initH, 1];
            })()}
            material={charSpriteMat}
            renderOrder={6}
            onClick={(e) => {
              e.stopPropagation();
              onClick(unit);
            }}
          />
        ) : unit.esMaestra ? (
          <group position={[0, 0.05, 0]}>
            <mesh
              geometry={unitPawnGeos.kingRobe}
              material={isJ1 ? unitPawnMats.kingRobeJ1 : unitPawnMats.kingRobeJ2}
              position={[0, 0.24, 0]}
              castShadow
              receiveShadow
            />

            <group ref={capeRef} position={[0, 1.02, -0.24]} rotation={[0.14, 0, 0]}>
              <mesh
                geometry={unitPawnGeos.kingCape}
                material={isJ1 ? unitPawnMats.kingCapeJ1 : unitPawnMats.kingCapeJ2}
                castShadow
              />
            </group>

            <group position={[0, 0.32, 0]}>
              <mesh
                geometry={unitPawnGeos.kingTorso}
                material={isJ1 ? unitPawnMats.kingTorsoJ1 : unitPawnMats.kingTorsoJ2}
                position={[0, 0.44, 0]}
                castShadow
              />
              <mesh
                geometry={unitPawnGeos.kingChestGem}
                material={isJ1 ? unitPawnMats.kingChestJ1 : unitPawnMats.kingChestJ2}
                position={[0, 0.56, 0.26]}
                castShadow
              />

              <group ref={weaponGroupRef} position={[0.42, 0.44, 0.14]} rotation={[0.25, 0, -0.12]}>
                <mesh
                  geometry={unitPawnGeos.kingSwordBlade}
                  material={unitPawnMats.kingBladeSteel}
                  position={[0, 0.02, 0]}
                  castShadow
                />
                <mesh geometry={unitPawnGeos.kingSwordHilt} material={unitPawnMats.kingCrown} />
              </group>

              <group ref={headRef} position={[0, 1.08, 0]}>
                <mesh geometry={unitPawnGeos.kingHead} material={unitPawnMats.kingSkin} castShadow />
                <group position={[0, 0.17, 0]}>
                  <mesh
                    geometry={unitPawnGeos.kingCrown}
                    material={unitPawnMats.kingCrown}
                    castShadow
                  />
                  <mesh
                    geometry={unitPawnGeos.kingCrownGem}
                    material={isJ1 ? unitPawnMats.kingChestJ1 : unitPawnMats.kingChestJ2}
                    position={[0, 0.02, 0.22]}
                  />
                </group>
              </group>
            </group>
          </group>
        ) : unit.esAscendido ? (
          <AscendedTitanMesh isJ1={isJ1} rigRefs={rigRefs} />
        ) : (
          <DetailedCreatureMesh
            level={unit.nivel}
            isJ1={isJ1}
            trimColor={trimColor}
            primaryColor={primaryColor}
            rigRefs={rigRefs}
          />
        )}

        {unit.esMaestra && unit.haloColor && (
          <group ref={sovereignHaloRef} position={[0, 1.48, -0.22]}>
            <mesh
              geometry={unitPawnGeos.sovereignHaloRing}
              material={getSovereignHaloMat(unit.haloColor)}
            />
          </group>
        )}

        {((unit.equippedOrbs && unit.equippedOrbs.length > 0) || (unit.orbs && unit.orbs.length > 0)) && (
          <ElementalOrbParticles
            orbs={unit.equippedOrbs || unit.orbs}
            yOffset={unit.esMaestra ? 1.8 : 1.1}
            isPaused={isPaused}
          />
        )}

        {unit.hasShield && (
          <group position={[0, 0.8, 0]}>
            <mesh geometry={unitPawnGeos.arcaneShield} material={unitPawnMats.arcaneShield} />
          </group>
        )}

        {(unit.gravityTurns || 0) > 0 && (
          <group position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <mesh geometry={unitPawnGeos.gravityRing} material={unitPawnMats.gravityRing} />
          </group>
        )}

        {isSelected && (
          <mesh
            geometry={unitPawnGeos.selectionDisc}
            material={unitPawnMats.selectionDisc}
            position={[0, 0.02, 0]}
          />
        )}
      </group>

      {!hideHealthBar && (
        <sprite
          position={[0, hpBarY, 0]}
          scale={isSpriteMode ? [2.1, 0.45, 1] : [2.85, 0.62, 1]}
          material={healthSprite.mat}
          renderOrder={12}
          onClick={(e) => {
            e.stopPropagation();
            onClick(unit);
          }}
        />
      )}
    </group>
  );
});
