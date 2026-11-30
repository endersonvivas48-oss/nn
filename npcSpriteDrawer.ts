import { drawRoundedRectPath } from './combatBoardAssets';
import {
  NpcAuraEffect,
  NpcSpriteProfile,
  NpcWeapon,
  NpcOffhand,
} from './npcSpriteRegistry';

export type DrawerAnimState = 'IDLE' | 'WALK' | 'ATTACK' | 'HIT';

function shadeHex(hex: string, factor: number): string {
  const clean = (hex || '#64748b').replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

const AURA_COLORS: Record<NpcAuraEffect, [string, string]> = {
  NONE: ['rgba(0,0,0,0)', 'rgba(0,0,0,0)'],
  FIRE: ['#f97316', '#ef4444'],
  ICE: ['#38bdf8', '#a5f3fc'],
  LIGHTNING: ['#facc15', '#60a5fa'],
  SHADOW: ['#a855f7', '#09090b'],
  HOLY: ['#fef08a', '#34d399'],
  POISON: ['#84cc16', '#4c1d95'],
  ARCANE: ['#c084fc', '#38bdf8'],
  GOLD: ['#fbbf24', '#fef08a'],
};

function drawAuraBackdrop(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  aura: NpcAuraEffect,
  auraScale = 1
): void {
  if (aura === 'NONE') return;
  const [inner, outer] = AURA_COLORS[aura];
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(auraScale, auraScale);
  cx = 0;
  cy = 0;
  const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 96);
  grad.addColorStop(0, `${inner}66`);
  grad.addColorStop(0.55, `${outer}33`);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 92, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = inner;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2.2;
  if (aura === 'GOLD' || aura === 'HOLY') {
    ctx.beginPath();
    ctx.arc(cx, cy - 34, 54, Math.PI * 0.9, Math.PI * 2.1);
    ctx.stroke();
  } else if (aura === 'LIGHTNING') {
    ctx.beginPath();
    ctx.moveTo(cx - 56, cy - 55);
    ctx.lineTo(cx - 38, cy - 28);
    ctx.lineTo(cx - 48, cy - 22);
    ctx.lineTo(cx - 30, cy + 6);
    ctx.moveTo(cx + 54, cy - 50);
    ctx.lineTo(cx + 38, cy - 24);
    ctx.lineTo(cx + 46, cy - 18);
    ctx.lineTo(cx + 28, cy + 8);
    ctx.stroke();
  } else if (aura === 'FIRE' || aura === 'SHADOW') {
    for (let i = -2; i <= 2; i++) {
      const px = cx + i * 22;
      const py = cy + 28 - Math.abs(i) * 14;
      ctx.beginPath();
      ctx.moveTo(px - 8, py + 12);
      ctx.quadraticCurveTo(px, py - 24, px + 8, py + 12);
      ctx.stroke();
    }
  } else {
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * 58, cy - 12 + Math.sin(ang) * 48, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = inner;
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawWeaponProp(
  ctx: CanvasRenderingContext2D,
  weapon: NpcWeapon,
  x: number,
  y: number,
  angle: number,
  trimColor: string,
  outfitColor: string
): void {
  if (weapon === 'NONE') return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (weapon) {
    case 'SWORD':
    case 'GREATSWORD': {
      const len = weapon === 'GREATSWORD' ? 92 : 68;
      const bladeW = weapon === 'GREATSWORD' ? 11 : 7.5;
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-bladeW * 0.5, -10);
      ctx.lineTo(0, -10 - len);
      ctx.lineTo(bladeW * 0.5, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Ranura brillante
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(0, -len + 12);
      ctx.stroke();

      // Guarda y empuñadura
      ctx.fillStyle = trimColor;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      drawRoundedRectPath(ctx, -13, -12, 26, 6, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#451a03';
      drawRoundedRectPath(ctx, -3, -6, 6, 16, 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'DAGGER': {
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, -6);
      ctx.lineTo(0, -40);
      ctx.lineTo(4, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = trimColor;
      drawRoundedRectPath(ctx, -8, -8, 16, 4, 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'AXE':
    case 'HALBERD': {
      const h = weapon === 'HALBERD' ? 105 : 72;
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.2;
      drawRoundedRectPath(ctx, -3, -h, 6, h + 16, 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(2, -h + 8);
      ctx.quadraticCurveTo(26, -h + 4, 22, -h + 30);
      ctx.lineTo(2, -h + 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (weapon === 'HALBERD') {
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(-4, -h);
        ctx.lineTo(0, -h - 18);
        ctx.lineTo(4, -h);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'HAMMER':
    case 'SHIELD_MACE': {
      const h = 66;
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.2;
      drawRoundedRectPath(ctx, -3, -h, 6, h + 14, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = weapon === 'SHIELD_MACE' ? trimColor : '#64748b';
      drawRoundedRectPath(ctx, -16, -h - 6, 32, 18, 4);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'SPEAR': {
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      drawRoundedRectPath(ctx, -2.5, -96, 5, 114, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(-6, -94);
      ctx.lineTo(0, -118);
      ctx.lineTo(6, -94);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'STAFF': {
      ctx.fillStyle = '#451a03';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.2;
      drawRoundedRectPath(ctx, -3, -90, 6, 108, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = trimColor;
      ctx.beginPath();
      ctx.arc(0, -96, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.arc(-2.5, -98.5, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      break;
    }
    case 'BOW': {
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(-6, -24, 34, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(2, -57);
      ctx.lineTo(2, 9);
      ctx.stroke();
      break;
    }
    case 'CROSSBOW': {
      ctx.fillStyle = '#451a03';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      drawRoundedRectPath(ctx, -4, -36, 8, 40, 3);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, -24, 18, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      break;
    }
    case 'MUG': {
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      drawRoundedRectPath(ctx, -9, -18, 18, 20, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      drawRoundedRectPath(ctx, -9, -22, 18, 6, 3);
      ctx.fill();
      break;
    }
    case 'SCROLL': {
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      drawRoundedRectPath(ctx, -10, -24, 20, 26, 3);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-6, -16);
      ctx.lineTo(6, -16);
      ctx.moveTo(-6, -10);
      ctx.lineTo(5, -10);
      ctx.stroke();
      break;
    }
    case 'TOME': {
      ctx.fillStyle = outfitColor;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.2;
      drawRoundedRectPath(ctx, -12, -24, 24, 28, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = trimColor;
      drawRoundedRectPath(ctx, -7, -18, 14, 14, 2);
      ctx.fill();
      break;
    }
    case 'LUTE': {
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -10, 13, 17, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawRoundedRectPath(ctx, -2.5, -48, 5, 26, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(0, -10, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'LANTERN': {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      drawRoundedRectPath(ctx, -3, -64, 6, 74, 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -64);
      ctx.lineTo(14, -64);
      ctx.lineTo(14, -54);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      drawRoundedRectPath(ctx, 8, -54, 12, 16, 3);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'SCALES': {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.lineTo(0, -34);
      ctx.moveTo(-14, -30);
      ctx.lineTo(14, -30);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(-14, -18, 5, 0, Math.PI);
      ctx.arc(14, -18, 5, 0, Math.PI);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

function drawOffhandProp(
  ctx: CanvasRenderingContext2D,
  offhand: NpcOffhand,
  x: number,
  y: number,
  trimColor: string,
  outfitColor: string
): void {
  if (offhand === 'NONE') return;
  ctx.save();
  ctx.translate(x, y);
  switch (offhand) {
    case 'SHIELD':
      ctx.fillStyle = outfitColor;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-15, -18);
      ctx.lineTo(15, -18);
      ctx.lineTo(14, 4);
      ctx.quadraticCurveTo(0, 22, 0, 22);
      ctx.quadraticCurveTo(0, 22, -14, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      break;
    case 'ORB':
      ctx.fillStyle = trimColor;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -4, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-3, -7, 2.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'TORCH':
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      drawRoundedRectPath(ctx, -3, -18, 6, 26, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(-7, -18);
      ctx.quadraticCurveTo(0, -38, 7, -18);
      ctx.closePath();
      ctx.fill();
      break;
    case 'POUCH':
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 2, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-3, -4, 6, 3);
      break;
    case 'BOOK':
      ctx.fillStyle = '#7f1d1d';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      drawRoundedRectPath(ctx, -10, -14, 20, 24, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = trimColor;
      ctx.fillRect(-6, -9, 12, 4);
      break;
    case 'DAGGER':
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-3, 0);
      ctx.lineTo(-10, -30);
      ctx.lineTo(3, -3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'AURA_RING':
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -4, 12, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'SWORD':
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-3.5, 0);
      ctx.lineTo(-10, -46);
      ctx.lineTo(3.5, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'AXE':
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      drawRoundedRectPath(ctx, -2.5, -38, 5, 44, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(-2, -34);
      ctx.quadraticCurveTo(-20, -32, -16, -14);
      ctx.lineTo(-2, -20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'SCROLL':
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.8;
      drawRoundedRectPath(ctx, -8, -14, 16, 22, 3);
      ctx.fill();
      ctx.stroke();
      break;
  }
  ctx.restore();
}

export function drawIndividualizedNpcSpriteFrame(
  canvas: HTMLCanvasElement,
  profile: NpcSpriteProfile,
  animState: DrawerAnimState,
  frameIdx: number,
  flipX: boolean,
  badgeText?: string
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  const v = profile.visual;
  const hasBadge = Boolean(badgeText);
  const footY = hasBadge ? H - 34 : H - 18;
  const cx = W * 0.5;

  // Desplazamiento de pose según estado
  let bobY = 0;
  let shiftX = 0;
  let leftLegStep = 0;
  let rightLegStep = 0;
  let weaponAngle = 0.28;
  let slashActive = false;

  if (animState === 'WALK') {
    const f = ((frameIdx % 4) + 4) % 4;
    if (f === 0) {
      leftLegStep = -10;
      rightLegStep = 10;
      bobY = 0;
      weaponAngle = 0.16;
    } else if (f === 1) {
      leftLegStep = -2;
      rightLegStep = 2;
      bobY = -7;
      weaponAngle = 0.34;
    } else if (f === 2) {
      leftLegStep = 10;
      rightLegStep = -10;
      bobY = 0;
      weaponAngle = 0.44;
    } else {
      leftLegStep = 2;
      rightLegStep = -2;
      bobY = -7;
      weaponAngle = 0.24;
    }
  } else if (animState === 'ATTACK') {
    const f = ((frameIdx % 3) + 3) % 3;
    if (f === 0) {
      shiftX = -6;
      weaponAngle = -0.65;
    } else if (f === 1) {
      shiftX = 10;
      bobY = -4;
      weaponAngle = 1.25;
      slashActive = true;
    } else {
      shiftX = 4;
      weaponAngle = 0.72;
      slashActive = true;
    }
  } else if (animState === 'HIT') {
    shiftX = -7;
    bobY = 3;
    weaponAngle = -0.35;
  }

  // Dimensiones heroicas proporcionadas al lienzo para igualar altura con sprites del repositorio
  const widthScale =
    v.bodyBuild === 'COLOSSUS'
      ? 1.2
      : v.bodyBuild === 'HEAVY'
      ? 1.12
      : v.bodyBuild === 'SLIM' || v.bodyBuild === 'FEMININE'
      ? 0.9
      : 1.0;
  const heightScale =
    v.bodyBuild === 'COLOSSUS'
      ? 1.06
      : v.bodyBuild === 'HEAVY'
      ? 1.02
      : v.bodyBuild === 'SLIM'
      ? 0.96
      : v.bodyBuild === 'FEMININE'
      ? 0.97
      : 1.0;

  const usableHeight = Math.max(150, footY - 46);
  const charH = usableHeight * 0.92 * heightScale;
  const rigScale = charH / 168;
  const propScale = rigScale * 0.92;

  ctx.save();
  if (flipX) {
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
  }

  // Sombra en el suelo
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  ctx.beginPath();
  ctx.ellipse(cx, footY + 4, 48 * widthScale * rigScale * 0.78, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Aura elemental / de jefe detrás del personaje
  drawAuraBackdrop(
    ctx,
    cx + shiftX,
    footY - charH * 0.54 + bobY,
    v.auraEffect,
    rigScale * 0.92
  );

  const px = cx + shiftX;
  const bodyBottomY = footY + bobY;
  const torsoW = Math.round(52 * widthScale * rigScale * 0.86);
  const torsoH = Math.round(charH * 0.365);
  const legH = Math.round(charH * 0.435);
  const hipY = bodyBottomY - legH;
  const shoulderY = hipY - torsoH;
  const headR = Math.round(charH * 0.095 * (v.bodyBuild === 'COLOSSUS' ? 1.06 : 1.0));
  const headY = shoulderY - headR + 3;

  // 1. Capa trasera (si tiene)
  if (v.cloakColor) {
    ctx.save();
    ctx.fillStyle = v.cloakColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(px - torsoW * 0.56, shoulderY + 6);
    ctx.lineTo(px + torsoW * 0.56, shoulderY + 6);
    ctx.lineTo(px + torsoW * 0.88, bodyBottomY - 10);
    ctx.quadraticCurveTo(px, bodyBottomY - 2, px - torsoW * 0.88, bodyBottomY - 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 2. Piernas y botas (o túnica larga si ROBED)
  if (v.bodyBuild === 'ROBED') {
    ctx.fillStyle = shadeHex(v.outfitColor, 0.82);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(px - torsoW * 0.48, hipY - 6);
    ctx.lineTo(px + torsoW * 0.48, hipY - 6);
    ctx.lineTo(px + torsoW * 0.68, bodyBottomY - 6);
    ctx.lineTo(px - torsoW * 0.68, bodyBottomY - 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ribete inferior de túnica
    ctx.fillStyle = v.trimColor;
    ctx.fillRect(px - torsoW * 0.64, bodyBottomY - 14, torsoW * 1.28, 6);
  } else {
    const legW = Math.round(torsoW * 0.28);
    const bootH = Math.round(legH * 0.3);

    // Pierna izquierda
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.6;
    drawRoundedRectPath(ctx, px - torsoW * 0.36 + leftLegStep * 0.55, hipY - 4, legW, legH, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    drawRoundedRectPath(
      ctx,
      px - torsoW * 0.36 + leftLegStep * 0.65,
      bodyBottomY - bootH,
      legW + 5,
      bootH,
      5
    );
    ctx.fill();

    // Pierna derecha
    ctx.fillStyle = '#1e293b';
    drawRoundedRectPath(
      ctx,
      px + torsoW * 0.36 - legW + rightLegStep * 0.55,
      hipY - 4,
      legW,
      legH,
      6
    );
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    drawRoundedRectPath(
      ctx,
      px + torsoW * 0.36 - legW + rightLegStep * 0.65,
      bodyBottomY - bootH,
      legW + 5,
      bootH,
      5
    );
    ctx.fill();
  }

  // 3. Mano secundaria (detrás / izquierda)
  ctx.save();
  ctx.translate(px - torsoW * 0.64, shoulderY + torsoH * 0.54);
  ctx.scale(propScale, propScale);
  drawOffhandProp(ctx, v.offhand, 0, 0, v.trimColor, v.outfitColor);
  ctx.restore();

  // 4. Torso, hombreras y cinturón
  ctx.fillStyle = v.outfitColor;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  drawRoundedRectPath(ctx, px - torsoW * 0.5, shoulderY, torsoW, torsoH, 12);
  ctx.fill();
  ctx.stroke();

  // Detalle central en pecho / solapa
  ctx.fillStyle = shadeHex(v.outfitColor, 1.2);
  drawRoundedRectPath(ctx, px - torsoW * 0.18, shoulderY + 8, torsoW * 0.36, torsoH - 20, 5);
  ctx.fill();

  // Hombreras en complexiones HEAVY / COLOSSUS
  if (v.bodyBuild === 'HEAVY' || v.bodyBuild === 'COLOSSUS') {
    ctx.fillStyle = v.trimColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(px - torsoW * 0.52, shoulderY + 12, 13 * rigScale * 0.85, 0, Math.PI * 2);
    ctx.arc(px + torsoW * 0.52, shoulderY + 12, 13 * rigScale * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Cinturón y hebilla
  ctx.fillStyle = '#291509';
  ctx.fillRect(px - torsoW * 0.5, hipY - 12, torsoW, 10);
  ctx.fillStyle = v.trimColor;
  drawRoundedRectPath(ctx, px - 8, hipY - 14, 16, 13, 3);
  ctx.fill();

  // 5. Brazo izquierdo
  const armW = Math.max(12, Math.round(torsoW * 0.24));
  ctx.fillStyle = shadeHex(v.outfitColor, 0.9);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.6;
  drawRoundedRectPath(ctx, px - torsoW * 0.68, shoulderY + 8, armW, torsoH * 0.68, 6);
  ctx.fill();
  ctx.stroke();

  // 6. Cabeza, rostro, cabello y barba
  ctx.fillStyle = v.skinTone;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(px, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cabello trasero / lateral según estilo
  if (v.hairStyle === 'LONG' || v.hairStyle === 'BRAIDED') {
    ctx.fillStyle = v.hairColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    drawRoundedRectPath(ctx, px - headR - 3, headY - 6, 9, 38, 4);
    ctx.fill();
    ctx.stroke();
    drawRoundedRectPath(ctx, px + headR - 6, headY - 6, 9, 38, 4);
    ctx.fill();
    ctx.stroke();
  }

  // Ojos
  ctx.fillStyle = v.eyeGlow || '#0f172a';
  if (v.eyeGlow) {
    ctx.shadowColor = v.eyeGlow;
    ctx.shadowBlur = 8;
  }
  ctx.beginPath();
  ctx.arc(px - 7, headY + 1, 2.7, 0, Math.PI * 2);
  ctx.arc(px + 7, headY + 1, 2.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Vello facial
  if (v.facialHair !== 'NONE') {
    ctx.fillStyle = v.hairColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    if (v.facialHair === 'FULL_BEARD' || v.facialHair === 'BEARD') {
      ctx.beginPath();
      ctx.moveTo(px - headR + 4, headY + 6);
      ctx.quadraticCurveTo(
        px,
        headY + headR + (v.facialHair === 'FULL_BEARD' ? 16 : 8),
        px + headR - 4,
        headY + 6
      );
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (v.facialHair === 'GOATEE') {
      ctx.beginPath();
      ctx.moveTo(px - 6, headY + 12);
      ctx.lineTo(px, headY + headR + 7);
      ctx.lineTo(px + 6, headY + 12);
      ctx.closePath();
      ctx.fill();
    } else if (v.facialHair === 'MUSTACHE') {
      drawRoundedRectPath(ctx, px - 10, headY + 6, 20, 4.5, 2);
      ctx.fill();
    }
  }

  // Cabello superior
  if (v.hairStyle !== 'BALD') {
    ctx.fillStyle = v.hairColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    if (v.hairStyle === 'SPIKY' || v.hairStyle === 'WILD') {
      ctx.beginPath();
      ctx.moveTo(px - headR, headY - 4);
      ctx.lineTo(px - 14, headY - headR - 12);
      ctx.lineTo(px - 4, headY - headR - 3);
      ctx.lineTo(px + 3, headY - headR - 14);
      ctx.lineTo(px + 12, headY - headR - 4);
      ctx.lineTo(px + headR, headY - 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(px, headY - 4, headR + 1, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // 7. Tocados / Cascos / Coronas
  ctx.save();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.2;
  switch (v.headgear) {
    case 'CROWN':
    case 'HALO_CROWN': {
      ctx.fillStyle = v.trimColor;
      ctx.beginPath();
      ctx.moveTo(px - 18, headY - 12);
      ctx.lineTo(px - 16, headY - 30);
      ctx.lineTo(px - 7, headY - 20);
      ctx.lineTo(px, headY - 34);
      ctx.lineTo(px + 7, headY - 20);
      ctx.lineTo(px + 16, headY - 30);
      ctx.lineTo(px + 18, headY - 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (v.headgear === 'HALO_CROWN') {
        ctx.strokeStyle = v.trimColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(px, headY - 39, 18, 5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'HELM_KNIGHT':
    case 'HELM_HORNED':
    case 'HELM_KETTLE': {
      ctx.fillStyle = v.headgear === 'HELM_KETTLE' ? '#64748b' : '#94a3b8';
      ctx.beginPath();
      ctx.arc(px, headY - 3, headR + 3, Math.PI, Math.PI * 2);
      ctx.lineTo(px + headR + 3, headY + 6);
      ctx.lineTo(px - headR - 3, headY + 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (v.headgear === 'HELM_KETTLE') {
        ctx.fillStyle = '#475569';
        drawRoundedRectPath(ctx, px - headR - 8, headY - 4, (headR + 8) * 2, 6, 3);
        ctx.fill();
        ctx.stroke();
      }
      if (v.headgear === 'HELM_HORNED') {
        ctx.fillStyle = v.trimColor;
        ctx.beginPath();
        ctx.moveTo(px - headR + 2, headY - 10);
        ctx.quadraticCurveTo(px - headR - 18, headY - 28, px - headR - 4, headY - 36);
        ctx.lineTo(px - headR + 8, headY - 18);
        ctx.closePath();
        ctx.moveTo(px + headR - 2, headY - 10);
        ctx.quadraticCurveTo(px + headR + 18, headY - 28, px + headR + 4, headY - 36);
        ctx.lineTo(px + headR - 8, headY - 18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'HOOD':
    case 'VEIL': {
      ctx.fillStyle = v.cloakColor || v.outfitColor;
      ctx.beginPath();
      ctx.arc(px, headY - 2, headR + 5, Math.PI * 0.85, Math.PI * 2.15);
      ctx.fill();
      ctx.stroke();
      if (v.headgear === 'VEIL') {
        ctx.fillStyle = shadeHex(v.outfitColor, 0.7);
        drawRoundedRectPath(ctx, px - headR + 2, headY + 4, (headR - 2) * 2, 14, 4);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }
    case 'WIZARD_HAT': {
      ctx.fillStyle = v.outfitColor;
      ctx.beginPath();
      ctx.ellipse(px, headY - 14, headR + 14, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px - 18, headY - 14);
      ctx.lineTo(px + 4, headY - 58);
      ctx.lineTo(px + 18, headY - 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = v.trimColor;
      ctx.fillRect(px - 15, headY - 20, 30, 5);
      break;
    }
    case 'STRAW_HAT': {
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.ellipse(px, headY - 12, headR + 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawRoundedRectPath(ctx, px - 16, headY - 28, 32, 16, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(px - 16, headY - 18, 32, 4);
      break;
    }
    case 'BERET': {
      ctx.fillStyle = v.outfitColor;
      ctx.beginPath();
      ctx.ellipse(px + 3, headY - 18, headR + 4, 11, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'CIRCLET':
    case 'HEADBAND': {
      ctx.fillStyle = v.trimColor;
      drawRoundedRectPath(ctx, px - headR, headY - 14, headR * 2, 6, 2);
      ctx.fill();
      ctx.stroke();
      if (v.headgear === 'CIRCLET') {
        ctx.fillStyle = v.eyeGlow || '#38bdf8';
        ctx.beginPath();
        ctx.arc(px, headY - 11, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'GOGGLES': {
      ctx.fillStyle = '#b45309';
      drawRoundedRectPath(ctx, px - headR, headY - 16, headR * 2, 6, 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(px - 8, headY - 13, 6, 0, Math.PI * 2);
      ctx.arc(px + 8, headY - 13, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
  }
  ctx.restore();

  // 8. Brazo derecho y arma/herramienta principal
  ctx.fillStyle = v.outfitColor;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.6;
  drawRoundedRectPath(ctx, px + torsoW * 0.5 - 3, shoulderY + 8, armW, torsoH * 0.65, 6);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.translate(px + torsoW * 0.64, shoulderY + torsoH * 0.55);
  ctx.scale(propScale, propScale);
  drawWeaponProp(ctx, v.weapon, 0, 0, weaponAngle, v.trimColor, v.outfitColor);
  ctx.restore();

  // Arco de tajo en ataque
  if (slashActive) {
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.shadowColor = v.trimColor;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(px + 20, shoulderY + 24, 48, -Math.PI * 0.42, Math.PI * 0.36);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  if (badgeText) {
    ctx.save();
    const pillW = Math.min(112, Math.max(48, badgeText.length * 10.5 + 16));
    const pillH = 23;
    const pillX = cx - pillW * 0.5;
    const pillY = H - 31;
    drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, 9);
    ctx.fillStyle = 'rgba(4, 11, 26, 0.92)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = v.trimColor;
    ctx.stroke();

    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, cx, pillY + pillH * 0.5 + 1);
    ctx.restore();
  }
}

const npcPortraitDataUrlCache = new Map<string, string>();

/**
 * Genera un retrato 1:1 enmarcado (busto + equipo + aura) como respaldo visual
 * cuando un NPC no tiene archivo .webp disponible en el repositorio remoto.
 */
export function renderNpcPortraitDataUrl(
  profile: NpcSpriteProfile,
  accentColor?: string
): string {
  const accent = accentColor || profile.visual.trimColor || '#38bdf8';
  const cacheKey = `${profile.id}_${accent}`;
  const cached = npcPortraitDataUrlCache.get(cacheKey);
  if (cached) return cached;
  if (typeof document === 'undefined') return '';

  const spriteCanvas = document.createElement('canvas');
  spriteCanvas.width = 320;
  spriteCanvas.height = 320;
  drawIndividualizedNpcSpriteFrame(spriteCanvas, profile, 'IDLE', 0, false);

  const outSize = 192;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = outSize;
  outCanvas.height = outSize;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) return '';

  const bgGrad = ctx.createRadialGradient(
    outSize * 0.5,
    outSize * 0.42,
    8,
    outSize * 0.5,
    outSize * 0.5,
    outSize * 0.72
  );
  bgGrad.addColorStop(0, shadeHex(profile.visual.outfitColor, 1.05));
  bgGrad.addColorStop(0.55, '#0f172a');
  bgGrad.addColorStop(1, '#020617');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, outSize, outSize);

  // Halo suave detrás del busto
  const glowGrad = ctx.createRadialGradient(
    outSize * 0.5,
    outSize * 0.46,
    4,
    outSize * 0.5,
    outSize * 0.46,
    outSize * 0.46
  );
  glowGrad.addColorStop(0, `${accent}55`);
  glowGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, outSize, outSize);

  // Encuadrar busto y rostro del personaje (mitad superior centrada)
  ctx.drawImage(spriteCanvas, 58, 22, 204, 204, 4, 8, outSize - 8, outSize - 8);

  // Viñeta inferior sutil para integración con la caja de diálogo
  const vig = ctx.createLinearGradient(0, outSize * 0.65, 0, outSize);
  vig.addColorStop(0, 'rgba(2,6,23,0)');
  vig.addColorStop(1, 'rgba(2,6,23,0.72)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, outSize, outSize);

  try {
    const dataUrl = outCanvas.toDataURL('image/png');
    npcPortraitDataUrlCache.set(cacheKey, dataUrl);
    return dataUrl;
  } catch {
    return '';
  }
}

