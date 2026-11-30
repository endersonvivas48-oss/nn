/**
 * Síntesis procedural en memoria de música de fondo melancólica original.
 * Genera AudioBuffers estéreo de piano suave (felt piano), violonchelo expresivo,
 * pad armónico cálido y reverberación circular para bucles sin cortes.
 *
 * La síntesis asíncrona ejecuta el DSP fuera del hilo principal mediante Web Worker
 * (con respaldo asíncrono troceado por tiempo) para evitar tirones en dispositivos móviles.
 */

export type ProceduralMelancholicTrackId =
  | 'melancholic_nocturne'
  | 'melancholic_lament_arena'
  | 'melancholic_abyss_requiem';

export interface SynthesizedStereoPcm {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  totalSamples: number;
}

type SynthEvent =
  | {
      kind: 'piano' | 'cello' | 'pad';
      startSec: number;
      midi: number;
      durSec: number;
      amp: number;
      pan: number;
    }
  | {
      kind: 'pulse';
      startSec: number;
      amp: number;
    };

interface TrackRenderPlan {
  sampleRate: number;
  totalSamples: number;
  reverbWetMix: number;
  events: SynthEvent[];
}

const PROCEDURAL_PREFIX = 'procedural://';

export function isProceduralMusicUrl(url: string): boolean {
  return typeof url === 'string' && url.startsWith(PROCEDURAL_PREFIX);
}

export function extractProceduralTrackId(url: string): ProceduralMelancholicTrackId {
  const raw = url.slice(PROCEDURAL_PREFIX.length);
  if (raw === 'melancholic_lament_arena' || raw === 'melancholic_abyss_requiem') {
    return raw;
  }
  return 'melancholic_nocturne';
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function addFeltPianoNote(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  totalSamples: number,
  startSec: number,
  midi: number,
  durSec: number,
  amp: number,
  pan = 0
): void {
  const freq = midiToFreq(midi);
  const startIdx = Math.floor(startSec * sampleRate);
  const noteSamples = Math.max(1, Math.floor(durSec * sampleRate));
  const attackSamples = Math.max(1, Math.floor(0.018 * sampleRate));
  const releaseSamples = Math.max(1, Math.floor(0.09 * sampleRate));

  const panAngle = ((Math.max(-1, Math.min(1, pan)) + 1) * Math.PI) / 4;
  const gainL = amp * Math.cos(panAngle);
  const gainR = amp * Math.sin(panAngle);

  const w = 2 * Math.PI * freq;
  const wDetune = 2 * Math.PI * (freq + 0.35);
  const decayRate = 1.65 + (midi - 48) * 0.045;

  for (let i = 0; i < noteSamples; i++) {
    const t = i / sampleRate;
    const attackEnv = i < attackSamples ? i / attackSamples : 1;
    const releaseEnv =
      i > noteSamples - releaseSamples ? (noteSamples - i) / releaseSamples : 1;
    const decayEnv = Math.exp(-t * Math.max(0.9, decayRate));
    const env = attackEnv * releaseEnv * decayEnv;

    const sample =
      (Math.sin(w * t) * 0.72 +
        Math.sin(wDetune * t) * 0.08 +
        Math.sin(2 * w * t) * 0.24 * Math.exp(-t * 2.5) +
        Math.sin(3 * w * t) * 0.07 * Math.exp(-t * 4.8) +
        Math.sin(4 * w * t) * 0.02 * Math.exp(-t * 7.5)) *
      env;

    const idx = (startIdx + i) % totalSamples;
    left[idx] += sample * gainL;
    right[idx] += sample * gainR;
  }
}

function addCelloNote(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  totalSamples: number,
  startSec: number,
  midi: number,
  durSec: number,
  amp: number,
  pan = -0.15
): void {
  const baseFreq = midiToFreq(midi);
  const startIdx = Math.floor(startSec * sampleRate);
  const noteSamples = Math.max(1, Math.floor(durSec * sampleRate));
  const attackSamples = Math.max(1, Math.floor(Math.min(0.42, durSec * 0.32) * sampleRate));
  const releaseSamples = Math.max(1, Math.floor(Math.min(0.48, durSec * 0.35) * sampleRate));

  const panAngle = ((Math.max(-1, Math.min(1, pan)) + 1) * Math.PI) / 4;
  const gainL = amp * Math.cos(panAngle);
  const gainR = amp * Math.sin(panAngle);

  let phase = 0;
  for (let i = 0; i < noteSamples; i++) {
    const t = i / sampleRate;
    const attackRatio = i < attackSamples ? i / attackSamples : 1;
    const attackEnv = 0.5 - 0.5 * Math.cos(Math.PI * attackRatio);
    const releaseRatio =
      i > noteSamples - releaseSamples ? (noteSamples - i) / releaseSamples : 1;
    const releaseEnv = 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, releaseRatio));
    const env = attackEnv * releaseEnv;

    const vibratoRamp = Math.min(1, Math.max(0, (t - 0.28) / 0.45));
    const instFreq = baseFreq * (1 + 0.0042 * vibratoRamp * Math.sin(2 * Math.PI * 4.9 * t));
    phase += (2 * Math.PI * instFreq) / sampleRate;

    const sample =
      (Math.sin(phase) * 0.65 +
        Math.sin(2 * phase) * 0.28 +
        Math.sin(3 * phase) * 0.11 +
        Math.sin(4 * phase) * 0.03) *
      env;

    const idx = (startIdx + i) % totalSamples;
    left[idx] += sample * gainL;
    right[idx] += sample * gainR;
  }
}

function addWarmPadNote(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  totalSamples: number,
  startSec: number,
  midi: number,
  durSec: number,
  amp: number,
  pan = 0
): void {
  const freq = midiToFreq(midi);
  const startIdx = Math.floor(startSec * sampleRate);
  const noteSamples = Math.max(1, Math.floor(durSec * sampleRate));
  const attackSamples = Math.max(1, Math.floor(Math.min(0.85, durSec * 0.35) * sampleRate));
  const releaseSamples = Math.max(1, Math.floor(Math.min(0.95, durSec * 0.38) * sampleRate));

  const panAngle = ((Math.max(-1, Math.min(1, pan)) + 1) * Math.PI) / 4;
  const gainL = amp * Math.cos(panAngle);
  const gainR = amp * Math.sin(panAngle);

  const w1 = 2 * Math.PI * freq;
  const w2 = 2 * Math.PI * (freq * 1.0022);

  for (let i = 0; i < noteSamples; i++) {
    const t = i / sampleRate;
    const a = i < attackSamples ? i / attackSamples : 1;
    const r = i > noteSamples - releaseSamples ? (noteSamples - i) / releaseSamples : 1;
    const env = Math.sin((a * Math.PI) / 2) * Math.sin((Math.max(0, r) * Math.PI) / 2);

    const sample =
      (Math.sin(w1 * t) * 0.55 + Math.sin(w2 * t) * 0.32 + Math.sin(2 * w1 * t) * 0.12) * env;

    const idx = (startIdx + i) % totalSamples;
    left[idx] += sample * gainL;
    right[idx] += sample * gainR;
  }
}

function addMutedPulse(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  totalSamples: number,
  startSec: number,
  amp: number
): void {
  const startIdx = Math.floor(startSec * sampleRate);
  const pulseSamples = Math.max(1, Math.floor(0.42 * sampleRate));
  const attackSamples = Math.max(1, Math.floor(0.014 * sampleRate));
  let phase = 0;

  for (let i = 0; i < pulseSamples; i++) {
    const t = i / sampleRate;
    const attack = i < attackSamples ? i / attackSamples : 1;
    const env = attack * Math.exp(-t * 8.5);
    const freq = 46 + 34 * Math.exp(-t * 16);
    phase += (2 * Math.PI * freq) / sampleRate;
    const sample = Math.sin(phase) * env * amp;

    const idx = (startIdx + i) % totalSamples;
    left[idx] += sample;
    right[idx] += sample;
  }
}

function applyCircularStereoReverb(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  wetMix: number
): void {
  const totalSamples = left.length;
  const wetL = new Float32Array(totalSamples);
  const wetR = new Float32Array(totalSamples);

  const tapsL = [
    { delay: Math.floor(0.167 * sampleRate), gain: 0.34 },
    { delay: Math.floor(0.283 * sampleRate), gain: 0.25 },
    { delay: Math.floor(0.419 * sampleRate), gain: 0.18 },
    { delay: Math.floor(0.613 * sampleRate), gain: 0.11 },
  ];
  const tapsR = [
    { delay: Math.floor(0.193 * sampleRate), gain: 0.34 },
    { delay: Math.floor(0.311 * sampleRate), gain: 0.25 },
    { delay: Math.floor(0.467 * sampleRate), gain: 0.18 },
    { delay: Math.floor(0.661 * sampleRate), gain: 0.11 },
  ];

  for (let i = 0; i < totalSamples; i++) {
    let accL = 0;
    let accR = 0;
    for (let t = 0; t < tapsL.length; t++) {
      const idxL = (i - tapsL[t].delay + totalSamples) % totalSamples;
      const idxR = (i - tapsR[t].delay + totalSamples) % totalSamples;
      accL += (left[idxL] * 0.7 + right[idxR] * 0.3) * tapsL[t].gain;
      accR += (right[idxR] * 0.7 + left[idxL] * 0.3) * tapsR[t].gain;
    }
    wetL[i] = accL;
    wetR[i] = accR;
  }

  const alpha = 0.24;
  let lpL = wetL[totalSamples - 1] || 0;
  let lpR = wetR[totalSamples - 1] || 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < totalSamples; i++) {
      lpL += alpha * (wetL[i] - lpL);
      lpR += alpha * (wetR[i] - lpR);
      wetL[i] = lpL;
      wetR[i] = lpR;
    }
  }

  const dryMix = 1 - wetMix * 0.3;
  for (let i = 0; i < totalSamples; i++) {
    left[i] = left[i] * dryMix + wetL[i] * wetMix;
    right[i] = right[i] * dryMix + wetR[i] * wetMix;
  }
}

function normalizeStereoBuffer(left: Float32Array, right: Float32Array, targetPeak = 0.76): void {
  let peak = 0;
  for (let i = 0; i < left.length; i++) {
    const absL = Math.abs(left[i]);
    const absR = Math.abs(right[i]);
    if (absL > peak) peak = absL;
    if (absR > peak) peak = absR;
  }
  if (peak <= 0.0001) return;
  const scale = targetPeak / peak;
  for (let i = 0; i < left.length; i++) {
    left[i] *= scale;
    right[i] *= scale;
  }
}

function buildMelancholicNocturneEvents(beatSec: number): SynthEvent[] {
  const events: SynthEvent[] = [];
  const bars: Array<{
    bass: number;
    arp: number[];
    pad: number[];
  }> = [
    { bass: 45, arp: [52, 59, 60, 64, 60, 59, 64, 60], pad: [57, 64] },
    { bass: 41, arp: [48, 57, 60, 64, 60, 57, 60, 57], pad: [53, 60] },
    { bass: 38, arp: [45, 52, 53, 57, 60, 57, 53, 52], pad: [50, 57] },
    { bass: 40, arp: [47, 52, 57, 59, 56, 59, 64, 59], pad: [52, 59] },
    { bass: 45, arp: [52, 59, 60, 64, 67, 64, 60, 59], pad: [57, 64] },
    { bass: 41, arp: [48, 53, 57, 60, 64, 60, 57, 53], pad: [53, 60] },
    { bass: 43, arp: [50, 55, 59, 64, 62, 59, 55, 50], pad: [55, 62] },
    { bass: 40, arp: [47, 55, 59, 62, 59, 55, 52, 47], pad: [52, 59] },
  ];

  bars.forEach((bar, bIdx) => {
    const barStart = bIdx * 4 * beatSec;

    bar.pad.forEach((m, pIdx) => {
      events.push({
        kind: 'pad',
        startSec: barStart,
        midi: m,
        durSec: beatSec * 4.15,
        amp: 0.11,
        pan: pIdx === 0 ? -0.25 : 0.25,
      });
    });

    events.push({
      kind: 'piano',
      startSec: barStart,
      midi: bar.bass,
      durSec: beatSec * 3.8,
      amp: 0.24,
      pan: -0.12,
    });

    bar.arp.forEach((midi, step) => {
      const stepTime = barStart + step * (beatSec * 0.5);
      const velocity = step % 2 === 0 ? 0.165 : 0.125;
      const pan = ((midi - 56) / 18) * 0.45;
      events.push({
        kind: 'piano',
        startSec: stepTime,
        midi,
        durSec: beatSec * 2.1,
        amp: velocity,
        pan,
      });
    });
  });

  const melody: Array<[number, number, number, number]> = [
    [0.0, 76, 1.8, 0.22],
    [2.0, 72, 1.0, 0.19],
    [3.0, 71, 1.4, 0.19],
    [4.0, 69, 3.2, 0.22],
    [8.0, 77, 1.6, 0.21],
    [10.0, 76, 1.2, 0.19],
    [11.0, 72, 1.4, 0.18],
    [12.0, 71, 2.2, 0.20],
    [14.5, 68, 1.8, 0.17],
    [16.0, 76, 1.5, 0.22],
    [17.5, 79, 1.5, 0.21],
    [19.0, 76, 1.4, 0.19],
    [20.0, 77, 2.0, 0.22],
    [22.0, 76, 1.2, 0.19],
    [23.0, 72, 1.4, 0.18],
    [24.0, 74, 2.2, 0.21],
    [26.5, 72, 1.5, 0.18],
    [28.0, 71, 3.5, 0.21],
  ];

  melody.forEach(([beat, midi, durBeats, amp]) => {
    events.push({
      kind: 'piano',
      startSec: beat * beatSec,
      midi,
      durSec: durBeats * beatSec,
      amp,
      pan: 0.16,
    });
  });

  const celloLines: Array<[number, number, number, number]> = [
    [8.0, 57, 3.8, 0.15],
    [12.0, 59, 2.2, 0.14],
    [14.25, 56, 1.8, 0.14],
    [16.0, 60, 3.6, 0.17],
    [20.0, 57, 3.6, 0.16],
    [24.0, 59, 3.5, 0.16],
    [28.0, 55, 2.2, 0.15],
    [30.25, 52, 1.9, 0.13],
  ];

  celloLines.forEach(([beat, midi, durBeats, amp]) => {
    events.push({
      kind: 'cello',
      startSec: beat * beatSec,
      midi,
      durSec: durBeats * beatSec,
      amp,
      pan: -0.22,
    });
  });

  return events;
}

function buildMelancholicArenaLamentEvents(beatSec: number): SynthEvent[] {
  const events: SynthEvent[] = [];
  const bars: Array<{ bass: number; ostinato: number[]; pad: number[] }> = [
    { bass: 38, ostinato: [50, 57, 60, 57, 53, 57, 60, 57], pad: [50, 57] },
    { bass: 34, ostinato: [46, 53, 58, 53, 50, 53, 58, 53], pad: [46, 57] },
    { bass: 43, ostinato: [50, 55, 58, 55, 53, 55, 58, 55], pad: [50, 58] },
    { bass: 45, ostinato: [52, 57, 62, 57, 61, 57, 52, 57], pad: [52, 57] },
    { bass: 38, ostinato: [50, 57, 60, 57, 62, 57, 60, 57], pad: [50, 57] },
    { bass: 34, ostinato: [46, 53, 58, 53, 60, 53, 58, 53], pad: [46, 57] },
    { bass: 36, ostinato: [48, 55, 60, 55, 57, 55, 60, 55], pad: [48, 57] },
    { bass: 45, ostinato: [52, 55, 61, 55, 57, 55, 52, 49], pad: [52, 55] },
  ];

  bars.forEach((bar, bIdx) => {
    const barStart = bIdx * 4 * beatSec;

    bar.pad.forEach((m, pIdx) => {
      events.push({
        kind: 'pad',
        startSec: barStart,
        midi: m,
        durSec: beatSec * 4.1,
        amp: 0.1,
        pan: pIdx === 0 ? -0.3 : 0.3,
      });
    });

    events.push({
      kind: 'piano',
      startSec: barStart,
      midi: bar.bass,
      durSec: beatSec * 3.7,
      amp: 0.24,
      pan: -0.1,
    });

    events.push({ kind: 'pulse', startSec: barStart, amp: 0.085 });
    events.push({ kind: 'pulse', startSec: barStart + 2 * beatSec, amp: 0.055 });

    bar.ostinato.forEach((midi, step) => {
      events.push({
        kind: 'piano',
        startSec: barStart + step * (beatSec * 0.5),
        midi,
        durSec: beatSec * 1.65,
        amp: step % 2 === 0 ? 0.145 : 0.105,
        pan: ((midi - 54) / 16) * 0.4,
      });
    });
  });

  const celloMelody: Array<[number, number, number, number]> = [
    [0.0, 62, 2.0, 0.18],
    [2.0, 65, 1.5, 0.19],
    [3.5, 64, 1.0, 0.16],
    [4.5, 62, 2.5, 0.18],
    [7.0, 58, 1.2, 0.15],
    [8.0, 57, 3.6, 0.19],
    [12.0, 55, 2.0, 0.17],
    [14.0, 57, 2.0, 0.17],
    [16.0, 62, 1.8, 0.19],
    [18.0, 69, 1.5, 0.20],
    [19.5, 67, 1.0, 0.17],
    [20.5, 65, 2.5, 0.18],
    [23.0, 64, 1.2, 0.16],
    [24.0, 60, 3.4, 0.18],
    [28.0, 61, 2.2, 0.18],
    [30.5, 57, 1.6, 0.15],
  ];

  celloMelody.forEach(([beat, midi, durBeats, amp]) => {
    events.push({
      kind: 'cello',
      startSec: beat * beatSec,
      midi,
      durSec: durBeats * beatSec,
      amp,
      pan: -0.14,
    });
  });

  const upperEcho: Array<[number, number, number, number]> = [
    [2.0, 77, 1.6, 0.14],
    [10.0, 74, 2.2, 0.14],
    [18.0, 81, 1.8, 0.15],
    [26.0, 76, 2.4, 0.14],
  ];
  upperEcho.forEach(([beat, midi, durBeats, amp]) => {
    events.push({
      kind: 'piano',
      startSec: beat * beatSec,
      midi,
      durSec: durBeats * beatSec,
      amp,
      pan: 0.24,
    });
  });

  return events;
}

function buildMelancholicAbyssRequiemEvents(beatSec: number): SynthEvent[] {
  const events: SynthEvent[] = [];
  const bars: Array<{ bass: number; arp: number[]; pad: number[] }> = [
    { bass: 37, arp: [49, 56, 59, 61, 64, 61, 59, 56], pad: [49, 56] },
    { bass: 45, arp: [52, 57, 61, 64, 68, 64, 61, 57], pad: [45, 56] },
    { bass: 42, arp: [49, 54, 57, 61, 64, 61, 57, 54], pad: [42, 54] },
    { bass: 44, arp: [51, 56, 60, 63, 66, 63, 60, 56], pad: [44, 56] },
    { bass: 37, arp: [49, 56, 61, 64, 68, 64, 61, 56], pad: [49, 56] },
    { bass: 45, arp: [52, 56, 61, 64, 68, 64, 61, 56], pad: [45, 56] },
    { bass: 47, arp: [54, 59, 63, 68, 66, 63, 59, 54], pad: [47, 59] },
    { bass: 44, arp: [51, 56, 60, 63, 61, 60, 56, 51], pad: [44, 56] },
  ];

  bars.forEach((bar, bIdx) => {
    const barStart = bIdx * 4 * beatSec;

    bar.pad.forEach((m, pIdx) => {
      events.push({
        kind: 'pad',
        startSec: barStart,
        midi: m,
        durSec: beatSec * 4.1,
        amp: 0.105,
        pan: pIdx === 0 ? -0.28 : 0.28,
      });
    });

    events.push({
      kind: 'piano',
      startSec: barStart,
      midi: bar.bass,
      durSec: beatSec * 3.7,
      amp: 0.24,
      pan: -0.12,
    });

    events.push({ kind: 'pulse', startSec: barStart, amp: 0.095 });
    events.push({ kind: 'pulse', startSec: barStart + 2 * beatSec, amp: 0.065 });

    bar.arp.forEach((midi, step) => {
      events.push({
        kind: 'piano',
        startSec: barStart + step * (beatSec * 0.5),
        midi,
        durSec: beatSec * 1.55,
        amp: step % 2 === 0 ? 0.145 : 0.11,
        pan: ((midi - 56) / 16) * 0.45,
      });
    });
  });

  const requiemTheme: Array<[number, number, number, number]> = [
    [0.0, 80, 1.5, 0.19],
    [1.5, 76, 1.5, 0.17],
    [3.0, 75, 1.2, 0.17],
    [4.0, 73, 3.2, 0.19],
    [8.0, 78, 1.5, 0.18],
    [9.5, 76, 1.5, 0.17],
    [11.0, 73, 1.2, 0.16],
    [12.0, 75, 2.2, 0.18],
    [14.5, 72, 1.6, 0.16],
    [16.0, 80, 1.8, 0.20],
    [18.0, 83, 1.2, 0.19],
    [19.5, 80, 1.5, 0.18],
    [20.5, 76, 2.5, 0.19],
    [24.0, 75, 2.2, 0.18],
    [26.5, 73, 1.5, 0.17],
    [28.0, 72, 3.6, 0.19],
  ];

  requiemTheme.forEach(([beat, midi, durBeats, amp]) => {
    events.push({
      kind: 'piano',
      startSec: beat * beatSec,
      midi,
      durSec: durBeats * beatSec,
      amp,
      pan: 0.18,
    });
  });

  const celloLament: Array<[number, number, number, number]> = [
    [0.0, 56, 3.8, 0.16],
    [4.0, 57, 3.6, 0.16],
    [8.0, 54, 3.6, 0.16],
    [12.0, 56, 3.6, 0.16],
    [16.0, 61, 3.8, 0.18],
    [20.0, 60, 3.6, 0.17],
    [24.0, 59, 3.5, 0.17],
    [28.0, 56, 3.7, 0.16],
  ];

  celloLament.forEach(([beat, midi, durBeats, amp]) => {
    events.push({
      kind: 'cello',
      startSec: beat * beatSec,
      midi,
      durSec: durBeats * beatSec,
      amp,
      pan: -0.2,
    });
  });

  return events;
}

function buildTrackRenderPlan(
  trackId: ProceduralMelancholicTrackId,
  sampleRate: number
): TrackRenderPlan {
  const bpm =
    trackId === 'melancholic_lament_arena'
      ? 74
      : trackId === 'melancholic_abyss_requiem'
      ? 80
      : 62;
  const beatSec = 60 / bpm;
  const totalBeats = 32; // 8 compases de 4/4
  const durationSec = totalBeats * beatSec;
  const totalSamples = Math.max(256, Math.floor(durationSec * sampleRate));

  if (trackId === 'melancholic_lament_arena') {
    return {
      sampleRate,
      totalSamples,
      reverbWetMix: 0.36,
      events: buildMelancholicArenaLamentEvents(beatSec),
    };
  }
  if (trackId === 'melancholic_abyss_requiem') {
    return {
      sampleRate,
      totalSamples,
      reverbWetMix: 0.38,
      events: buildMelancholicAbyssRequiemEvents(beatSec),
    };
  }
  return {
    sampleRate,
    totalSamples,
    reverbWetMix: 0.42,
    events: buildMelancholicNocturneEvents(beatSec),
  };
}

function renderSynthEvent(
  ev: SynthEvent,
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  totalSamples: number
): void {
  if (ev.kind === 'piano') {
    addFeltPianoNote(
      left,
      right,
      sampleRate,
      totalSamples,
      ev.startSec,
      ev.midi,
      ev.durSec,
      ev.amp,
      ev.pan
    );
  } else if (ev.kind === 'cello') {
    addCelloNote(
      left,
      right,
      sampleRate,
      totalSamples,
      ev.startSec,
      ev.midi,
      ev.durSec,
      ev.amp,
      ev.pan
    );
  } else if (ev.kind === 'pad') {
    addWarmPadNote(
      left,
      right,
      sampleRate,
      totalSamples,
      ev.startSec,
      ev.midi,
      ev.durSec,
      ev.amp,
      ev.pan
    );
  } else {
    addMutedPulse(left, right, sampleRate, totalSamples, ev.startSec, ev.amp);
  }
}

export function synthesizeProceduralMusicBuffer(
  ctx: BaseAudioContext,
  trackId: ProceduralMelancholicTrackId
): AudioBuffer {
  const sampleRate = ctx.sampleRate || 44100;
  const plan = buildTrackRenderPlan(trackId, sampleRate);
  const buffer = ctx.createBuffer(2, plan.totalSamples, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  for (let i = 0; i < plan.events.length; i++) {
    renderSynthEvent(plan.events[i], left, right, sampleRate, plan.totalSamples);
  }
  applyCircularStereoReverb(left, right, sampleRate, plan.reverbWetMix);
  normalizeStereoBuffer(left, right, 0.76);
  return buffer;
}

// ============================================================================
// SÍNTESIS NO BLOQUEANTE (WEB WORKER OFF-THREAD + RESPALDO TROCEADO ASÍNCRONO)
// ============================================================================
const SYNTH_WORKER_SCRIPT_BODY = `
function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function addFeltPianoNote(left, right, sampleRate, totalSamples, startSec, midi, durSec, amp, pan) {
  var freq = midiToFreq(midi);
  var startIdx = Math.floor(startSec * sampleRate);
  var noteSamples = Math.max(1, Math.floor(durSec * sampleRate));
  var attackSamples = Math.max(1, Math.floor(0.018 * sampleRate));
  var releaseSamples = Math.max(1, Math.floor(0.09 * sampleRate));
  var panAngle = ((Math.max(-1, Math.min(1, pan || 0)) + 1) * Math.PI) / 4;
  var gainL = amp * Math.cos(panAngle);
  var gainR = amp * Math.sin(panAngle);
  var w = 2 * Math.PI * freq;
  var wDetune = 2 * Math.PI * (freq + 0.35);
  var decayRate = 1.65 + (midi - 48) * 0.045;

  for (var i = 0; i < noteSamples; i++) {
    var t = i / sampleRate;
    var attackEnv = i < attackSamples ? i / attackSamples : 1;
    var releaseEnv = i > noteSamples - releaseSamples ? (noteSamples - i) / releaseSamples : 1;
    var decayEnv = Math.exp(-t * Math.max(0.9, decayRate));
    var env = attackEnv * releaseEnv * decayEnv;
    var sample =
      (Math.sin(w * t) * 0.72 +
        Math.sin(wDetune * t) * 0.08 +
        Math.sin(2 * w * t) * 0.24 * Math.exp(-t * 2.5) +
        Math.sin(3 * w * t) * 0.07 * Math.exp(-t * 4.8) +
        Math.sin(4 * w * t) * 0.02 * Math.exp(-t * 7.5)) *
      env;
    var idx = (startIdx + i) % totalSamples;
    left[idx] += sample * gainL;
    right[idx] += sample * gainR;
  }
}

function addCelloNote(left, right, sampleRate, totalSamples, startSec, midi, durSec, amp, pan) {
  var baseFreq = midiToFreq(midi);
  var startIdx = Math.floor(startSec * sampleRate);
  var noteSamples = Math.max(1, Math.floor(durSec * sampleRate));
  var attackSamples = Math.max(1, Math.floor(Math.min(0.42, durSec * 0.32) * sampleRate));
  var releaseSamples = Math.max(1, Math.floor(Math.min(0.48, durSec * 0.35) * sampleRate));
  var panAngle = ((Math.max(-1, Math.min(1, pan === undefined ? -0.15 : pan)) + 1) * Math.PI) / 4;
  var gainL = amp * Math.cos(panAngle);
  var gainR = amp * Math.sin(panAngle);
  var phase = 0;

  for (var i = 0; i < noteSamples; i++) {
    var t = i / sampleRate;
    var attackRatio = i < attackSamples ? i / attackSamples : 1;
    var attackEnv = 0.5 - 0.5 * Math.cos(Math.PI * attackRatio);
    var releaseRatio = i > noteSamples - releaseSamples ? (noteSamples - i) / releaseSamples : 1;
    var releaseEnv = 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, releaseRatio));
    var env = attackEnv * releaseEnv;
    var vibratoRamp = Math.min(1, Math.max(0, (t - 0.28) / 0.45));
    var instFreq = baseFreq * (1 + 0.0042 * vibratoRamp * Math.sin(2 * Math.PI * 4.9 * t));
    phase += (2 * Math.PI * instFreq) / sampleRate;
    var sample =
      (Math.sin(phase) * 0.65 +
        Math.sin(2 * phase) * 0.28 +
        Math.sin(3 * phase) * 0.11 +
        Math.sin(4 * phase) * 0.03) *
      env;
    var idx = (startIdx + i) % totalSamples;
    left[idx] += sample * gainL;
    right[idx] += sample * gainR;
  }
}

function addWarmPadNote(left, right, sampleRate, totalSamples, startSec, midi, durSec, amp, pan) {
  var freq = midiToFreq(midi);
  var startIdx = Math.floor(startSec * sampleRate);
  var noteSamples = Math.max(1, Math.floor(durSec * sampleRate));
  var attackSamples = Math.max(1, Math.floor(Math.min(0.85, durSec * 0.35) * sampleRate));
  var releaseSamples = Math.max(1, Math.floor(Math.min(0.95, durSec * 0.38) * sampleRate));
  var panAngle = ((Math.max(-1, Math.min(1, pan || 0)) + 1) * Math.PI) / 4;
  var gainL = amp * Math.cos(panAngle);
  var gainR = amp * Math.sin(panAngle);
  var w1 = 2 * Math.PI * freq;
  var w2 = 2 * Math.PI * (freq * 1.0022);

  for (var i = 0; i < noteSamples; i++) {
    var t = i / sampleRate;
    var a = i < attackSamples ? i / attackSamples : 1;
    var r = i > noteSamples - releaseSamples ? (noteSamples - i) / releaseSamples : 1;
    var env = Math.sin((a * Math.PI) / 2) * Math.sin((Math.max(0, r) * Math.PI) / 2);
    var sample =
      (Math.sin(w1 * t) * 0.55 + Math.sin(w2 * t) * 0.32 + Math.sin(2 * w1 * t) * 0.12) * env;
    var idx = (startIdx + i) % totalSamples;
    left[idx] += sample * gainL;
    right[idx] += sample * gainR;
  }
}

function addMutedPulse(left, right, sampleRate, totalSamples, startSec, amp) {
  var startIdx = Math.floor(startSec * sampleRate);
  var pulseSamples = Math.max(1, Math.floor(0.42 * sampleRate));
  var attackSamples = Math.max(1, Math.floor(0.014 * sampleRate));
  var phase = 0;

  for (var i = 0; i < pulseSamples; i++) {
    var t = i / sampleRate;
    var attack = i < attackSamples ? i / attackSamples : 1;
    var env = attack * Math.exp(-t * 8.5);
    var freq = 46 + 34 * Math.exp(-t * 16);
    phase += (2 * Math.PI * freq) / sampleRate;
    var sample = Math.sin(phase) * env * amp;
    var idx = (startIdx + i) % totalSamples;
    left[idx] += sample;
    right[idx] += sample;
  }
}

function applyCircularStereoReverb(left, right, sampleRate, wetMix) {
  var totalSamples = left.length;
  var wetL = new Float32Array(totalSamples);
  var wetR = new Float32Array(totalSamples);
  var tapsL = [
    { delay: Math.floor(0.167 * sampleRate), gain: 0.34 },
    { delay: Math.floor(0.283 * sampleRate), gain: 0.25 },
    { delay: Math.floor(0.419 * sampleRate), gain: 0.18 },
    { delay: Math.floor(0.613 * sampleRate), gain: 0.11 }
  ];
  var tapsR = [
    { delay: Math.floor(0.193 * sampleRate), gain: 0.34 },
    { delay: Math.floor(0.311 * sampleRate), gain: 0.25 },
    { delay: Math.floor(0.467 * sampleRate), gain: 0.18 },
    { delay: Math.floor(0.661 * sampleRate), gain: 0.11 }
  ];

  for (var i = 0; i < totalSamples; i++) {
    var accL = 0;
    var accR = 0;
    for (var t = 0; t < tapsL.length; t++) {
      var idxL = (i - tapsL[t].delay + totalSamples) % totalSamples;
      var idxR = (i - tapsR[t].delay + totalSamples) % totalSamples;
      accL += (left[idxL] * 0.7 + right[idxR] * 0.3) * tapsL[t].gain;
      accR += (right[idxR] * 0.7 + left[idxL] * 0.3) * tapsR[t].gain;
    }
    wetL[i] = accL;
    wetR[i] = accR;
  }

  var alpha = 0.24;
  var lpL = wetL[totalSamples - 1] || 0;
  var lpR = wetR[totalSamples - 1] || 0;
  for (var pass = 0; pass < 2; pass++) {
    for (var j = 0; j < totalSamples; j++) {
      lpL += alpha * (wetL[j] - lpL);
      lpR += alpha * (wetR[j] - lpR);
      wetL[j] = lpL;
      wetR[j] = lpR;
    }
  }

  var dryMix = 1 - wetMix * 0.3;
  for (var k = 0; k < totalSamples; k++) {
    left[k] = left[k] * dryMix + wetL[k] * wetMix;
    right[k] = right[k] * dryMix + wetR[k] * wetMix;
  }
}

function normalizeStereoBuffer(left, right, targetPeak) {
  var peak = 0;
  for (var i = 0; i < left.length; i++) {
    var absL = Math.abs(left[i]);
    var absR = Math.abs(right[i]);
    if (absL > peak) peak = absL;
    if (absR > peak) peak = absR;
  }
  if (peak <= 0.0001) return;
  var scale = targetPeak / peak;
  for (var j = 0; j < left.length; j++) {
    left[j] *= scale;
    right[j] *= scale;
  }
}

self.onmessage = function(ev) {
  var msg = ev.data;
  try {
    var plan = msg.plan;
    var left = new Float32Array(plan.totalSamples);
    var right = new Float32Array(plan.totalSamples);
    var events = plan.events;
    for (var i = 0; i < events.length; i++) {
      var e = events[i];
      if (e.kind === 'piano') {
        addFeltPianoNote(left, right, plan.sampleRate, plan.totalSamples, e.startSec, e.midi, e.durSec, e.amp, e.pan);
      } else if (e.kind === 'cello') {
        addCelloNote(left, right, plan.sampleRate, plan.totalSamples, e.startSec, e.midi, e.durSec, e.amp, e.pan);
      } else if (e.kind === 'pad') {
        addWarmPadNote(left, right, plan.sampleRate, plan.totalSamples, e.startSec, e.midi, e.durSec, e.amp, e.pan);
      } else {
        addMutedPulse(left, right, plan.sampleRate, plan.totalSamples, e.startSec, e.amp);
      }
    }
    applyCircularStereoReverb(left, right, plan.sampleRate, plan.reverbWetMix);
    normalizeStereoBuffer(left, right, 0.76);
    self.postMessage(
      { id: msg.id, ok: true, left: left, right: right, sampleRate: plan.sampleRate, totalSamples: plan.totalSamples },
      [left.buffer, right.buffer]
    );
  } catch (err) {
    self.postMessage({ id: msg.id, ok: false, error: String(err) });
  }
};
`;

const SYNTH_WORKER_TIMEOUT_MS = 10000;
let sharedSynthWorker: Worker | null = null;
let synthWorkerDisabled =
  typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined';
let synthWorkerJobSeq = 1;
let synthWorkerIdleTimer: ReturnType<typeof setTimeout> | null = null;
const pendingSynthJobs = new Map<
  number,
  {
    resolve: (res: SynthesizedStereoPcm) => void;
    reject: (err: unknown) => void;
    timerId: ReturnType<typeof setTimeout>;
  }
>();

function scheduleSynthWorkerIdleCleanup(): void {
  if (synthWorkerIdleTimer) {
    clearTimeout(synthWorkerIdleTimer);
    synthWorkerIdleTimer = null;
  }
  if (pendingSynthJobs.size > 0) return;
  synthWorkerIdleTimer = setTimeout(() => {
    synthWorkerIdleTimer = null;
    if (pendingSynthJobs.size === 0 && sharedSynthWorker) {
      try {
        sharedSynthWorker.terminate();
      } catch (_) {}
      sharedSynthWorker = null;
    }
  }, 4000);
}

function terminateAndRejectAllSynthJobs(reason: string, disableWorker: boolean): void {
  if (disableWorker) synthWorkerDisabled = true;
  if (synthWorkerIdleTimer) {
    clearTimeout(synthWorkerIdleTimer);
    synthWorkerIdleTimer = null;
  }
  const workerToKill = sharedSynthWorker;
  sharedSynthWorker = null;
  if (workerToKill) {
    try {
      workerToKill.terminate();
    } catch (_) {}
  }
  const err = new Error(reason);
  const jobs = Array.from(pendingSynthJobs.values());
  pendingSynthJobs.clear();
  jobs.forEach((job) => {
    clearTimeout(job.timerId);
    job.reject(err);
  });
}

function getSynthWorker(): Worker | null {
  if (synthWorkerDisabled) return null;
  if (sharedSynthWorker) return sharedSynthWorker;
  try {
    const blob = new Blob([SYNTH_WORKER_SCRIPT_BODY], { type: 'application/javascript' });
    const blobUrl = URL.createObjectURL(blob);
    const worker = new Worker(blobUrl);
    URL.revokeObjectURL(blobUrl);

    worker.onmessage = (ev: MessageEvent) => {
      const { id, ok, left, right, sampleRate, totalSamples, error } = ev.data || {};
      const job = pendingSynthJobs.get(id);
      if (!job) return;
      clearTimeout(job.timerId);
      pendingSynthJobs.delete(id);
      scheduleSynthWorkerIdleCleanup();
      if (ok && left && right) {
        job.resolve({ left, right, sampleRate, totalSamples });
      } else {
        job.reject(new Error(error || 'Procedural synth worker failed'));
      }
    };

    worker.onerror = () => {
      terminateAndRejectAllSynthJobs('Synth worker execution failed', true);
    };

    worker.onmessageerror = () => {
      terminateAndRejectAllSynthJobs('Synth worker message error', true);
    };

    sharedSynthWorker = worker;
    return worker;
  } catch (_) {
    synthWorkerDisabled = true;
    return null;
  }
}

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

async function renderTrackPlanChunkedAsync(
  plan: TrackRenderPlan,
  isCancelled?: () => boolean
): Promise<SynthesizedStereoPcm | null> {
  const { sampleRate, totalSamples, reverbWetMix, events } = plan;
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);

  const sliceBudgetMs = 5;
  let sliceStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const maybeYield = async () => {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - sliceStart >= sliceBudgetMs) {
      await yieldToMainThread();
      sliceStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
      return true;
    }
    return false;
  };

  for (let i = 0; i < events.length; i++) {
    if (isCancelled?.()) return null;
    renderSynthEvent(events[i], left, right, sampleRate, totalSamples);
    await maybeYield();
  }
  if (isCancelled?.()) return null;

  const wetL = new Float32Array(totalSamples);
  const wetR = new Float32Array(totalSamples);
  const tapsL = [
    { delay: Math.floor(0.167 * sampleRate), gain: 0.34 },
    { delay: Math.floor(0.283 * sampleRate), gain: 0.25 },
    { delay: Math.floor(0.419 * sampleRate), gain: 0.18 },
    { delay: Math.floor(0.613 * sampleRate), gain: 0.11 },
  ];
  const tapsR = [
    { delay: Math.floor(0.193 * sampleRate), gain: 0.34 },
    { delay: Math.floor(0.311 * sampleRate), gain: 0.25 },
    { delay: Math.floor(0.467 * sampleRate), gain: 0.18 },
    { delay: Math.floor(0.661 * sampleRate), gain: 0.11 },
  ];

  const CHUNK = 65536;
  for (let start = 0; start < totalSamples; start += CHUNK) {
    if (isCancelled?.()) return null;
    const end = Math.min(totalSamples, start + CHUNK);
    for (let i = start; i < end; i++) {
      let accL = 0;
      let accR = 0;
      for (let t = 0; t < tapsL.length; t++) {
        const idxL = (i - tapsL[t].delay + totalSamples) % totalSamples;
        const idxR = (i - tapsR[t].delay + totalSamples) % totalSamples;
        accL += (left[idxL] * 0.7 + right[idxR] * 0.3) * tapsL[t].gain;
        accR += (right[idxR] * 0.7 + left[idxL] * 0.3) * tapsR[t].gain;
      }
      wetL[i] = accL;
      wetR[i] = accR;
    }
    await maybeYield();
  }

  const alpha = 0.24;
  let lpL = wetL[totalSamples - 1] || 0;
  let lpR = wetR[totalSamples - 1] || 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let start = 0; start < totalSamples; start += CHUNK) {
      if (isCancelled?.()) return null;
      const end = Math.min(totalSamples, start + CHUNK);
      for (let i = start; i < end; i++) {
        lpL += alpha * (wetL[i] - lpL);
        lpR += alpha * (wetR[i] - lpR);
        wetL[i] = lpL;
        wetR[i] = lpR;
      }
      await maybeYield();
    }
  }

  let peak = 0;
  const dryMix = 1 - reverbWetMix * 0.3;
  for (let start = 0; start < totalSamples; start += CHUNK) {
    if (isCancelled?.()) return null;
    const end = Math.min(totalSamples, start + CHUNK);
    for (let i = start; i < end; i++) {
      const l = left[i] * dryMix + wetL[i] * reverbWetMix;
      const r = right[i] * dryMix + wetR[i] * reverbWetMix;
      left[i] = l;
      right[i] = r;
      const absL = Math.abs(l);
      const absR = Math.abs(r);
      if (absL > peak) peak = absL;
      if (absR > peak) peak = absR;
    }
    await maybeYield();
  }

  if (peak > 0.0001) {
    const scale = 0.76 / peak;
    for (let start = 0; start < totalSamples; start += CHUNK) {
      if (isCancelled?.()) return null;
      const end = Math.min(totalSamples, start + CHUNK);
      for (let i = start; i < end; i++) {
        left[i] *= scale;
        right[i] *= scale;
      }
      await maybeYield();
    }
  }

  if (isCancelled?.()) return null;
  return { left, right, sampleRate, totalSamples };
}

export async function synthesizeProceduralMusicPcmAsync(
  trackId: ProceduralMelancholicTrackId,
  sampleRate = 44100,
  isCancelled?: () => boolean
): Promise<SynthesizedStereoPcm | null> {
  if (isCancelled?.()) return null;
  const safeRate = Number.isFinite(sampleRate) && sampleRate >= 8000 ? sampleRate : 44100;
  const plan = buildTrackRenderPlan(trackId, safeRate);

  const worker = getSynthWorker();
  if (worker) {
    try {
      const pcm = await new Promise<SynthesizedStereoPcm>((resolve, reject) => {
        if (synthWorkerIdleTimer) {
          clearTimeout(synthWorkerIdleTimer);
          synthWorkerIdleTimer = null;
        }
        const id = synthWorkerJobSeq++;
        const timerId = setTimeout(() => {
          if (!pendingSynthJobs.has(id)) return;
          terminateAndRejectAllSynthJobs(
            `Procedural synth worker timed out after ${SYNTH_WORKER_TIMEOUT_MS}ms`,
            true
          );
        }, SYNTH_WORKER_TIMEOUT_MS);

        pendingSynthJobs.set(id, { resolve, reject, timerId });
        try {
          worker.postMessage({ id, plan });
        } catch (err) {
          const job = pendingSynthJobs.get(id);
          if (job) {
            clearTimeout(job.timerId);
            pendingSynthJobs.delete(id);
          }
          scheduleSynthWorkerIdleCleanup();
          reject(err);
        }
      });
      if (isCancelled?.()) return null;
      return pcm;
    } catch (_) {
      if (isCancelled?.()) return null;
      return await renderTrackPlanChunkedAsync(plan, isCancelled);
    }
  }

  return await renderTrackPlanChunkedAsync(plan, isCancelled);
}
