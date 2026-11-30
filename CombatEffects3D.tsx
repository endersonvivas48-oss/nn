import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { HexCoord } from './hexGrid';
import { FloatingText, SpellVFX, RolledDieResult } from './types';
import { useSceneTimer } from './ThreeSceneCleanup';
import {
  unitPawnGeos,
  targetImpactRingGeometry,
  targetImpactRingMaterial,
  floatingIndicatorSphereGeo,
  floatingIndicatorRingGeo,
  drawRoundedRectPath,
  resolveOrbVisualEffect,
  rollingDiceGeos,
  rollingDiceMats,
  spellVfxGeos,
  getDieSparkMat,
  getCachedRealisticDieMaterials,
} from './combatBoardAssets';

const ROLLING_DICE_ORIGIN: [number, number, number] = [0, 0, 0];
const ROLLING_DICE_FLAT_ROT: [number, number, number] = [-Math.PI / 2, 0, 0];
const ROLLING_DICE_SHADOW_1_POS: [number, number, number] = [-1.6, 0.02, 0.2];
const ROLLING_DICE_SHADOW_2_POS: [number, number, number] = [0, 0.02, 0.5];
const ROLLING_DICE_SHADOW_3_POS: [number, number, number] = [1.6, 0.02, 0.2];
const ROLLING_DICE_SHOCK_POS: [number, number, number] = [0, 0.03, 0.3];
const ROLLING_DICE_SUMMON_POS: [number, number, number] = [0, 0.025, 0.3];
const ROLLING_DICE_1_INIT_POS: [number, number, number] = [-1.6, 3.5, 0.2];
const ROLLING_DICE_2_INIT_POS: [number, number, number] = [0, 4.2, 0.5];
const ROLLING_DICE_3_INIT_POS: [number, number, number] = [1.6, 3.8, 0.2];
const EMPTY_DIE_ORBS: Array<{ element?: string; name?: string; color?: string }> = [];

export const AttackTrajectoryArc = React.memo(function AttackTrajectoryArc({
  attackerCoord,
  targetCoord,
  damageAmount,
  targetHpBefore,
  targetHpAfter,
  isPhoenixWillResurrect = false,
  resurrectionKind = null,
  resurrectionHp,
}: {
  attackerCoord: HexCoord;
  targetCoord: HexCoord;
  damageAmount: number;
  targetHpBefore: number;
  targetHpAfter: number;
  isPhoenixWillResurrect?: boolean;
  resurrectionKind?: 'PHOENIX' | 'SHADOW_ORB' | null;
  resurrectionHp?: number;
}) {
  const curvePoints = useMemo(() => {
    const start = new THREE.Vector3(attackerCoord.worldX, 0.9, attackerCoord.worldZ);
    const end = new THREE.Vector3(targetCoord.worldX, 0.9, targetCoord.worldZ);
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    mid.y += Math.max(1.2, start.distanceTo(end) * 0.45);

    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    return curve.getPoints(24);
  }, [attackerCoord, targetCoord]);

  const lineGeometry = useMemo(() => {
    return new THREE.BufferGeometry().setFromPoints(curvePoints);
  }, [curvePoints]);

  useEffect(() => {
    return () => {
      if (lineGeometry && typeof lineGeometry.dispose === 'function') {
        try {
          lineGeometry.dispose();
        } catch (_) {}
      }
    };
  }, [lineGeometry]);

  const midPoint = curvePoints[Math.floor(curvePoints.length / 2)] || new THREE.Vector3(0, 1.5, 0);
  const spriteRef = useRef<THREE.Sprite>(null);
  const timerRef = useSceneTimer();

  const previewSprite = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 112;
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
    const { canvas, tex } = previewSprite;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawRoundedRectPath(ctx, 8, 8, canvas.width - 16, canvas.height - 16, 18);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.94)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#f43f5e';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 24px monospace';
    ctx.fillStyle = '#fda4af';
    ctx.fillText(`⚔️ PREVISIÓN: -${damageAmount} ATK`, canvas.width / 2, 38);

    const willResurrect = isPhoenixWillResurrect || Boolean(resurrectionKind);
    const hpAfterClamped = willResurrect
      ? resurrectionHp ?? (resurrectionKind === 'SHADOW_ORB' ? 1 : 10)
      : Math.max(0, targetHpAfter);
    const suffix =
      resurrectionKind === 'SHADOW_ORB'
        ? ' [RENACERÁ 🌑]'
        : willResurrect
        ? ' [RENACERÁ 🔥]'
        : targetHpAfter <= 0
        ? ' [DERROTA]'
        : '';
    ctx.font = 'bold 21px monospace';
    ctx.fillStyle =
      resurrectionKind === 'SHADOW_ORB'
        ? '#c084fc'
        : willResurrect
        ? '#fb923c'
        : targetHpAfter <= 0
        ? '#f87171'
        : '#34d399';
    ctx.fillText(
      `Vida: ${targetHpBefore} ➔ ${hpAfterClamped}${suffix}`,
      canvas.width / 2,
      76
    );

    tex.needsUpdate = true;
  }, [
    previewSprite,
    damageAmount,
    targetHpBefore,
    targetHpAfter,
    isPhoenixWillResurrect,
    resurrectionKind,
    resurrectionHp,
  ]);

  useEffect(() => {
    return () => {
      try {
        previewSprite.tex.dispose();
      } catch (_) {}
      try {
        previewSprite.mat.dispose();
      } catch (_) {}
    };
  }, [previewSprite]);

  useFrame((_, delta) => {
    if (!spriteRef.current) return;
    const t = timerRef.current?.update(delta) ?? 0;
    spriteRef.current.position.y = midPoint.y + 2.0 + Math.sin(t * 5) * 0.12;
  });

  return (
    <group>
      {/* @ts-ignore line component */}
      <line geometry={lineGeometry}>
        <lineBasicMaterial color="#f43f5e" linewidth={3} transparent opacity={0.85} />
      </line>

      <mesh
        geometry={targetImpactRingGeometry}
        material={targetImpactRingMaterial}
        position={[targetCoord.worldX, 0.08, targetCoord.worldZ]}
        rotation={[-Math.PI / 2, 0, 0]}
      />

      <sprite
        ref={spriteRef}
        position={[midPoint.x, midPoint.y + 2.0, midPoint.z]}
        scale={[4.4, 1.28, 1]}
        material={previewSprite.mat}
        renderOrder={16}
      />
    </group>
  );
});

const FloatingTextSpriteItem = React.memo(function FloatingTextSpriteItem({
  item,
}: {
  item: FloatingText;
}) {
  const isCrit =
    item.text.includes('CRÍTICO') || item.text.includes('¡') || item.color === '#f59e0b';

  const spriteRes = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 420;
    canvas.height = 80;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.font = 'bold 26px monospace';
      const measuredW = Math.min(
        canvas.width - 28,
        Math.max(110, ctx.measureText(item.text).width + 36)
      );
      const boxX = (canvas.width - measuredW) / 2;
      drawRoundedRectPath(ctx, boxX, 12, measuredW, 56, 26);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = item.color || '#f87171';
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = item.color || '#f87171';
      ctx.fillText(item.text, canvas.width / 2, 41, measuredW - 18);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;

    const spriteMat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    });
    const dotMat = new THREE.MeshBasicMaterial({ color: item.color });
    const ringMat = new THREE.MeshBasicMaterial({
      color: item.color,
      transparent: true,
      opacity: 0.6,
    });

    return { tex, spriteMat, dotMat, ringMat };
  }, [item.text, item.color]);

  useEffect(() => {
    return () => {
      try {
        spriteRes.tex.dispose();
      } catch (_) {}
      try {
        spriteRes.spriteMat.dispose();
      } catch (_) {}
      try {
        spriteRes.dotMat.dispose();
      } catch (_) {}
      try {
        spriteRes.ringMat.dispose();
      } catch (_) {}
    };
  }, [spriteRes]);

  const initialPosition = useMemo<[number, number, number]>(
    () => [item.position[0], item.position[1], item.position[2]],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [item.id]
  );

  return (
    <group position={initialPosition} userData={{ floatingId: item.id }}>
      <mesh
        geometry={floatingIndicatorSphereGeo}
        material={spriteRes.dotMat}
        scale={isCrit ? 1.35 : 0.9}
      />
      <mesh
        geometry={floatingIndicatorRingGeo}
        material={spriteRes.ringMat}
        position={[0, 0.05, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={isCrit ? 1.3 : 0.9}
      />
      <sprite
        position={[0, 0.75, 0]}
        scale={[3.8, 0.72, 1]}
        material={spriteRes.spriteMat}
        renderOrder={15}
      />
    </group>
  );
});

export const FloatingTextsRenderer = React.memo(function FloatingTextsRenderer({
  texts,
  isPaused = false,
}: {
  texts: FloatingText[];
  isPaused?: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (isPaused || !groupRef.current) return;
    const clampedDelta = Math.min(delta, 0.05);
    groupRef.current.children.forEach((child: any) => {
      if (child.userData?.floatingId) {
        child.position.y += clampedDelta * 1.6;
      }
    });
  });

  return (
    <group ref={groupRef}>
      {texts.map((item) => (
        <FloatingTextSpriteItem key={item.id} item={item} />
      ))}
    </group>
  );
});

const SpellVFXItem = React.memo(function SpellVFXItem({
  vfx,
  isPaused,
}: {
  vfx: SpellVFX;
  isPaused: boolean;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const elapsedRef = useRef(0);

  useFrame((_, delta) => {
    if (isPaused || !meshRef.current) return;
    const clampedDelta = Math.min(delta, 0.05);
    elapsedRef.current += clampedDelta;
    const progress = Math.min(1, elapsedRef.current / 0.85);
    const mat = meshRef.current.material as THREE.Material & { opacity?: number };

    if (vfx.type === 'rayo') {
      meshRef.current.scale.set(1, Math.max(0.01, 1 - progress), 1);
      if (mat && typeof mat.opacity === 'number') {
        mat.opacity = Math.max(0, 0.9 * (1 - progress * 0.5));
      }
    } else if (vfx.type === 'escudo' || vfx.type === 'gravedad') {
      meshRef.current.scale.setScalar(1 + progress * 0.4);
      if (mat && typeof mat.opacity === 'number') {
        const baseOpacity = vfx.type === 'escudo' ? 0.7 : 0.9;
        mat.opacity = Math.max(0, baseOpacity * (1 - progress));
      }
    } else {
      meshRef.current.position.y = progress * 4.5;
      meshRef.current.scale.setScalar(1 + progress * 1.2);
      meshRef.current.rotation.y += clampedDelta * 4.5;
      if (mat && typeof mat.opacity === 'number') {
        mat.opacity = Math.max(0, 1 - progress);
      }
    }
  });

  const [ox, oy, oz] = vfx.origin;

  if (vfx.type === 'rayo') {
    return (
      <group position={[ox, oy, oz]}>
        <mesh ref={meshRef} geometry={spellVfxGeos.rayo} position={[0, 4, 0]}>
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.9} depthWrite={false} />
        </mesh>
      </group>
    );
  }

  if (vfx.type === 'escudo') {
    return (
      <group position={[ox, oy + 0.8, oz]}>
        <mesh ref={meshRef} geometry={spellVfxGeos.escudo}>
          <meshStandardMaterial
            color="#34d399"
            emissive="#10b981"
            emissiveIntensity={1.8}
            transparent
            opacity={0.7}
            roughness={0.2}
            depthWrite={false}
          />
        </mesh>
      </group>
    );
  }

  if (vfx.type === 'gravedad') {
    return (
      <group position={[ox, oy + 0.15, oz]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh ref={meshRef} geometry={spellVfxGeos.gravedad}>
          <meshStandardMaterial
            color="#818cf8"
            emissive="#6366f1"
            emissiveIntensity={2.5}
            transparent
            opacity={0.9}
            depthWrite={false}
          />
        </mesh>
      </group>
    );
  }

  return (
    <group position={[ox, oy + 0.5, oz]}>
      <mesh ref={meshRef} geometry={spellVfxGeos.defaultOrb}>
        <meshStandardMaterial
          color={vfx.color}
          emissive={vfx.color}
          emissiveIntensity={2.5}
          transparent
          opacity={1}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
});

export const SpellVFXRenderer = React.memo(function SpellVFXRenderer({
  vfxList,
  isPaused = false,
}: {
  vfxList: SpellVFX[];
  isPaused?: boolean;
}) {
  return (
    <group>
      {vfxList.map((vfx) => (
        <SpellVFXItem key={vfx.id} vfx={vfx} isPaused={isPaused} />
      ))}
    </group>
  );
});

const RealisticDie = React.memo(function RealisticDie({
  theme,
  orbs = [],
  isPaused = false,
}: {
  theme: 'arcane' | 'gold' | 'crimson';
  orbs?: Array<{ element?: string; name?: string; color?: string }>;
  isPaused?: boolean;
}) {
  const materials = useMemo(() => getCachedRealisticDieMaterials(theme), [theme]);

  const orbEffects = useMemo(() => {
    const list: Array<{ color: string; emissive: string; type: string }> = [];
    if (!orbs || orbs.length === 0) {
      if (theme === 'gold') list.push({ color: '#f59e0b', emissive: '#d97706', type: 'fire' });
      else if (theme === 'crimson')
        list.push({ color: '#ef4444', emissive: '#b91c1c', type: 'fire' });
      else list.push({ color: '#38bdf8', emissive: '#0284c7', type: 'arcane' });
      return list;
    }

    orbs.forEach((o) => {
      list.push(resolveOrbVisualEffect(o));
    });

    return list;
  }, [orbs, theme]);

  const sparksRef = useRef<THREE.Group>(null);
  const timerRef = useSceneTimer();

  useFrame((_, delta) => {
    if (isPaused || !sparksRef.current) return;
    const t = (timerRef.current?.update(delta) ?? 0) * 6.0;
    sparksRef.current.rotation.y = t * 1.5;
    sparksRef.current.children.forEach((child: any, i) => {
      const radius = 0.65 + Math.sin(t * 2.0 + i) * 0.15;
      const angle = (i / sparksRef.current!.children.length) * Math.PI * 2 + t * 0.8;
      child.position.x = Math.cos(angle) * radius;
      child.position.z = Math.sin(angle) * radius;
      child.position.y = Math.sin(t * 3.0 + i * 1.5) * 0.45;
    });
  });

  return (
    <group>
      <mesh
        geometry={unitPawnGeos.dieBox}
        material={materials}
        castShadow={false}
        receiveShadow={false}
      />

      <group ref={sparksRef}>
        {orbEffects.map((eff, idx) => (
          <group key={idx}>
            <mesh
              geometry={
                eff.type === 'fire' ? rollingDiceGeos.sparkFire : rollingDiceGeos.sparkNormal
              }
              material={getDieSparkMat(eff.color, eff.emissive)}
            />
          </group>
        ))}
      </group>
    </group>
  );
});

export const RollingDice3D = React.memo(function RollingDice3D({
  rolling,
  rolledDiceResults = [],
  isPaused = false,
}: {
  rolling: boolean;
  rolledDiceResults?: RolledDieResult[];
  isPaused?: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const d1Ref = useRef<THREE.Group>(null);
  const d2Ref = useRef<THREE.Group>(null);
  const d3Ref = useRef<THREE.Group>(null);
  const shadow1Ref = useRef<THREE.Mesh>(null);
  const shadow2Ref = useRef<THREE.Mesh>(null);
  const shadow3Ref = useRef<THREE.Mesh>(null);
  const ringShockRef = useRef<THREE.Mesh>(null);
  const elapsedRef = useRef<number>(0);

  const shockRingMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.7 }),
    []
  );

  useEffect(() => {
    return () => {
      try {
        shockRingMat.dispose();
      } catch (_) {}
    };
  }, [shockRingMat]);

  useFrame((_, delta) => {
    if (!rolling) {
      elapsedRef.current = 0;
      return;
    }
    if (isPaused) return;

    const clampedDelta = Math.min(delta, 0.05);
    elapsedRef.current += clampedDelta;
    const elapsed = elapsedRef.current;

    const bounceDecay = Math.max(0, 1 - elapsed * 0.42);
    const bounce1 = Math.abs(Math.sin(elapsed * 5.2)) * 4.2 * bounceDecay;
    const bounce2 = Math.abs(Math.sin(elapsed * 5.6 + 0.35)) * 4.6 * bounceDecay;
    const bounce3 = Math.abs(Math.sin(elapsed * 5.4 + 0.7)) * 4.3 * bounceDecay;
    const settle = Math.max(0, 1 - elapsed * 0.38);

    if (d1Ref.current) {
      d1Ref.current.rotation.x += clampedDelta * (18 * settle + 1.2);
      d1Ref.current.rotation.y += clampedDelta * (22 * settle + 1.5);
      d1Ref.current.rotation.z += clampedDelta * (16 * settle + 1.0);
      const xPos = -1.6 + Math.sin(elapsed * 3.2) * 0.35 * settle;
      const zPos = 0.2 + Math.cos(elapsed * 3.6) * 0.35 * settle;
      const yPos = 0.42 + bounce1;
      d1Ref.current.position.set(xPos, yPos, zPos);

      if (shadow1Ref.current) {
        shadow1Ref.current.position.set(xPos, 0.02, zPos);
        const s = THREE.MathUtils.lerp(1.3, 0.6, Math.min(1, bounce1 / 3.2));
        shadow1Ref.current.scale.set(s, s, 1);
      }
    }

    if (d2Ref.current) {
      d2Ref.current.rotation.x += clampedDelta * (24 * settle + 1.8);
      d2Ref.current.rotation.y += clampedDelta * (17 * settle + 1.4);
      d2Ref.current.rotation.z += clampedDelta * (26 * settle + 1.6);
      const xPos = 0 + Math.sin(elapsed * 4.2) * 0.3 * settle;
      const zPos = 0.5 + Math.cos(elapsed * 3.4) * 0.3 * settle;
      const yPos = 0.42 + bounce2;
      d2Ref.current.position.set(xPos, yPos, zPos);

      if (shadow2Ref.current) {
        shadow2Ref.current.position.set(xPos, 0.02, zPos);
        const s = THREE.MathUtils.lerp(1.4, 0.65, Math.min(1, bounce2 / 3.2));
        shadow2Ref.current.scale.set(s, s, 1);
      }
    }

    if (d3Ref.current) {
      d3Ref.current.rotation.x += clampedDelta * (18 * settle + 1.4);
      d3Ref.current.rotation.y += clampedDelta * (25 * settle + 1.8);
      d3Ref.current.rotation.z += clampedDelta * (20 * settle + 1.5);
      const xPos = 1.6 + Math.cos(elapsed * 3.8) * 0.35 * settle;
      const zPos = 0.2 + Math.sin(elapsed * 4.4) * 0.35 * settle;
      const yPos = 0.42 + bounce3;
      d3Ref.current.position.set(xPos, yPos, zPos);

      if (shadow3Ref.current) {
        shadow3Ref.current.position.set(xPos, 0.02, zPos);
        const s = THREE.MathUtils.lerp(1.3, 0.6, Math.min(1, bounce3 / 3.2));
        shadow3Ref.current.scale.set(s, s, 1);
      }
    }

    if (ringShockRef.current) {
      const shockProgress = (elapsed * 1.2) % 1;
      const scale = THREE.MathUtils.lerp(1.0, 3.8, shockProgress);
      ringShockRef.current.scale.set(scale, scale, 1);
      shockRingMat.opacity = Math.max(0, 0.8 * (1 - shockProgress));
    }
  });

  const diePaused = isPaused || !rolling;

  return (
    <group ref={groupRef} position={ROLLING_DICE_ORIGIN} visible={rolling}>
      <mesh
        ref={shadow1Ref}
        geometry={rollingDiceGeos.shadowSide}
        material={rollingDiceMats.shadowSide}
        position={ROLLING_DICE_SHADOW_1_POS}
        rotation={ROLLING_DICE_FLAT_ROT}
      />
      <mesh
        ref={shadow2Ref}
        geometry={rollingDiceGeos.shadowCenter}
        material={rollingDiceMats.shadowCenter}
        position={ROLLING_DICE_SHADOW_2_POS}
        rotation={ROLLING_DICE_FLAT_ROT}
      />
      <mesh
        ref={shadow3Ref}
        geometry={rollingDiceGeos.shadowSide}
        material={rollingDiceMats.shadowSide}
        position={ROLLING_DICE_SHADOW_3_POS}
        rotation={ROLLING_DICE_FLAT_ROT}
      />

      <mesh
        ref={ringShockRef}
        geometry={rollingDiceGeos.shockRing}
        material={shockRingMat}
        position={ROLLING_DICE_SHOCK_POS}
        rotation={ROLLING_DICE_FLAT_ROT}
      />

      <mesh
        geometry={rollingDiceGeos.summonRing}
        material={rollingDiceMats.summonRing}
        position={ROLLING_DICE_SUMMON_POS}
        rotation={ROLLING_DICE_FLAT_ROT}
      />

      <group ref={d1Ref} position={ROLLING_DICE_1_INIT_POS}>
        <RealisticDie
          theme="arcane"
          orbs={rolledDiceResults[0]?.dieRef?.attachedOrbs || EMPTY_DIE_ORBS}
          isPaused={diePaused}
        />
      </group>
      <group ref={d2Ref} position={ROLLING_DICE_2_INIT_POS}>
        <RealisticDie
          theme="gold"
          orbs={rolledDiceResults[1]?.dieRef?.attachedOrbs || EMPTY_DIE_ORBS}
          isPaused={diePaused}
        />
      </group>
      <group ref={d3Ref} position={ROLLING_DICE_3_INIT_POS}>
        <RealisticDie
          theme="crimson"
          orbs={rolledDiceResults[2]?.dieRef?.attachedOrbs || EMPTY_DIE_ORBS}
          isPaused={diePaused}
        />
      </group>
    </group>
  );
});
