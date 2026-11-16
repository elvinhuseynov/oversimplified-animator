import { noise1, rand } from '../random';
import { smoothstep } from '../easing';
import { bool, curve, num } from './curve';
import type { PresetDefinition } from './types';

/** Blink shape: 2 frames closing, 1 closed, 3 opening. */
function blinkAt(localFrame: number, blinkStart: number): number {
  const d = localFrame - blinkStart;
  if (d < 0 || d > 6) return 0;
  if (d <= 2) return d / 2;
  if (d <= 3) return 1;
  return 1 - (d - 3) / 3;
}

/** Deterministic blink schedule: every 2–5 s, occasionally a double blink. */
export function blinkValue(localFrame: number, seed: number): number {
  let t = 12 + Math.floor(rand(seed) * 40);
  let k = 1;
  let v = 0;
  while (t <= localFrame) {
    v = Math.max(v, blinkAt(localFrame, t));
    if (rand(seed + k * 31) < 0.18) v = Math.max(v, blinkAt(localFrame, t + 8));
    t += 60 + Math.floor(rand(seed + k * 17) * 90);
    k++;
  }
  return v;
}

const idle: PresetDefinition = {
  id: 'idle',
  label: 'Idle',
  description: 'Subtle breathing, occasional blinks, minimal head drift.',
  appliesTo: 'character',
  defaultDuration: 300,
  defaultParams: { intensity: 1, blinks: true },
  paramSpecs: [
    { key: 'intensity', label: 'Intensity', type: 'number', min: 0, max: 2, step: 0.1 },
    { key: 'blinks', label: 'Blinks', type: 'boolean' },
  ],
  fill: 'none',
  blendIn: 8,
  blendOut: 8,
  evaluate({ localFrame: f, params, seed }) {
    const i = num(params.intensity, 1);
    const phase = (2 * Math.PI * f) / 100;
    const breath = Math.sin(phase);
    const breathLag = Math.sin(phase - 0.7);
    // Head drift is slow noise squashed toward zero so the head often rests.
    const drift = noise1(seed, f / 80);
    const settled = Math.sign(drift) * smoothstep(0.15, 1, Math.abs(drift));
    return {
      body: {
        torsoScaleY: 0.012 * breath * i,
        torsoScaleX: -0.004 * breath * i,
        headY: -1.6 * breathLag * i,
        armLAbduct: 0.6 * breath * i,
        armRAbduct: 0.6 * breath * i,
        headTilt: 1.1 * settled * i,
      },
      face: bool(params.blinks, true) ? { blink: blinkValue(f, seed) } : {},
    };
  },
};

const talk: PresetDefinition = {
  id: 'talk',
  label: 'Talk',
  description: 'Mouth flaps with small head and hand gestures.',
  appliesTo: 'character',
  defaultDuration: 60,
  defaultParams: { intensity: 1, gestures: true },
  paramSpecs: [
    { key: 'intensity', label: 'Intensity', type: 'number', min: 0, max: 2, step: 0.1 },
    { key: 'gestures', label: 'Hand gestures', type: 'boolean' },
  ],
  fill: 'none',
  blendIn: 3,
  blendOut: 4,
  evaluate({ localFrame: f, params, seed }) {
    const i = num(params.intensity, 1);
    const syll = 0.5 + 0.5 * Math.sin(f * 1.1 + 3 * noise1(seed, f / 9));
    const open = smoothstep(0.3, 0.9, syll) * i;
    const g = bool(params.gestures, true) ? Math.max(0, noise1(seed + 2, f / 22)) : 0;
    return {
      face: { mouthOpen: open, browLY: -3 * open, browRY: -3 * open },
      body: {
        headY: 2.5 * noise1(seed + 1, f / 7) * i,
        headTilt: 2 * noise1(seed + 3, f / 24) * i,
        armRAbduct: 16 * g * i,
        armRElbow: 45 * g * i,
      },
    };
  },
};

const read: PresetDefinition = {
  id: 'read',
  label: 'Read',
  description: 'Head still; eyes fixate three times per line, sweep back, drift down the page, re-check a line, then lean in at the end.',
  appliesTo: 'character',
  defaultDuration: 60,
  defaultParams: { lineFrames: 16, leanIn: true, fixLast: 0, twitchAt: 0, scan: 1 },
  paramSpecs: [
    { key: 'lineFrames', label: 'Frames per line', type: 'number', min: 8, max: 60, step: 1 },
    { key: 'scan', label: 'Eye sweep width (close-ups: smaller)', type: 'number', min: 0.2, max: 1, step: 0.05 },
    { key: 'leanIn', label: 'Lean in at the end', type: 'boolean' },
    { key: 'fixLast', label: 'Eyes lock on a line (last N frames)', type: 'number', min: 0, max: 40, step: 1 },
    { key: 'twitchAt', label: 'Mustache twitch (N frames before end, 0 = off)', type: 'number', min: 0, max: 40, step: 1 },
  ],
  fill: 'none',
  blendIn: 6,
  blendOut: 4,
  evaluate({ localFrame: f, duration, params }) {
    const lf = Math.max(8, num(params.lineFrames, 16));
    const line = Math.floor(f / lf);
    const t = (f % lf) / lf;
    // Saccades: hold on three fixations, jump between them in ~1.5 frames, quick return sweep.
    const fix = [-0.55, -0.05, 0.45];
    let x: number;
    if (t < 0.78) {
      const seg = (t / 0.78) * 3;
      const i = Math.min(2, Math.floor(seg));
      const from = i === 0 ? fix[2]! : fix[i - 1]!;
      x = from + (fix[i]! - from) * smoothstep(0, 0.12, seg - i);
      if (i === 0 && line === 0) x = fix[0]!;
    } else {
      x = fix[2]! + (fix[0]! - fix[2]!) * smoothstep(0.78, 0.92, t);
    }
    let y = 0.55 + Math.min(0.32, line * 0.1);
    // Re-check: on the third line the eyes flick back up to the previous line.
    if (line === 2) y -= 0.16 * smoothstep(0.2, 0.3, t) * (1 - smoothstep(0.5, 0.6, t));
    const blink = line === 1 ? curve(t * lf, [[0, 0, 'linear'], [2, 1, 'linear'], [3, 1, 'linear'], [6, 0]]) : 0;
    const build = bool(params.leanIn, true) ? smoothstep(duration - 20, duration - 4, f) : 0;
    // The eyes stop scanning and lock onto one line: the moment the news registers.
    const fixN = num(params.fixLast, 0);
    let lock = 0;
    if (fixN > 0 && f >= duration - fixN) {
      lock = smoothstep(duration - fixN, duration - fixN + 3, f);
      x = -0.1;
      y = 0.55 + Math.min(0.32, Math.floor((duration - fixN) / lf) * 0.1);
    }
    const tw = num(params.twitchAt, 0);
    const twitch = tw > 0 ? curve(f - (duration - tw), [[0, 0, 'easeOut'], [2, -0.55, 'easeIn'], [5, 0]]) : 0;
    return {
      face: {
        lookX: x * 0.8 * Math.min(1, Math.max(0.2, num(params.scan, 1))),
        lookY: y,
        eyeOpenL: -0.12 + build * 0.06 + lock * 0.06,
        eyeOpenR: -0.12 + build * 0.06 + lock * 0.06,
        pupilScale: -0.2 * lock,
        lowerLid: 0.06,
        browLY: build * 3,
        browRY: build * 3,
        mustache: twitch,
        blink: blink * (1 - lock),
      },
      // The head stays still; at the end the paper comes up and he leans in.
      body: {
        headPitch: 0.1 + build * 0.12,
        headY: 2 + build * 3,
        armLElbow: build * 10,
        armRElbow: build * 10,
        shoulderL: build * 2,
        shoulderR: build * 2,
      },
    };
  },
};

const look: PresetDefinition = {
  id: 'look',
  label: 'Glance',
  description: 'Eyes lead, head follows into a 3/4 turn toward a side, holds, and returns.',
  appliesTo: 'character',
  defaultDuration: 36,
  defaultParams: { direction: 1, amount: 0.45 },
  paramSpecs: [
    { key: 'direction', label: 'Direction (−1 left, 1 right)', type: 'number', min: -1, max: 1, step: 1 },
    { key: 'amount', label: 'Head turn', type: 'number', min: 0, max: 1, step: 0.05 },
  ],
  fill: 'none',
  blendIn: 0,
  blendOut: 0,
  evaluate({ localFrame: f, duration, params }) {
    const d = num(params.direction, 1) >= 0 ? 1 : -1;
    const a = num(params.amount, 0.45);
    const eyes = curve(f, [[0, 0, 'easeOut'], [3, 1], [duration - 8, 1, 'easeInOut'], [duration - 3, 0]]);
    const head = curve(f, [[0, 0, 'hold'], [2, 0, 'easeInOut'], [8, 1], [duration - 6, 1, 'easeInOut'], [duration, 0]]);
    return {
      face: { lookX: d * 0.75 * eyes },
      body: { headTurn: d * a * head, headTilt: d * 2 * head, bodyTurn: d * 0.08 * head },
    };
  },
};

const walk: PresetDefinition = {
  id: 'walk',
  label: 'Walk',
  description:
    'Limited-animation walk in place: alternating legs, a bob on each step, opposite arm swing, slight rock, body and head turned toward the direction of travel. Move the character with position keys.',
  appliesTo: 'character',
  defaultDuration: 60,
  defaultParams: { direction: 1, stepFrames: 9, stride: 9, bob: 5, armSwing: 7 },
  paramSpecs: [
    { key: 'direction', label: 'Direction (−1 left, 1 right)', type: 'number', min: -1, max: 1, step: 2 },
    { key: 'stepFrames', label: 'Frames per step', type: 'number', min: 5, max: 20, step: 1 },
    { key: 'stride', label: 'Leg swing (°)', type: 'number', min: 0, max: 20, step: 1 },
    { key: 'bob', label: 'Bob (px)', type: 'number', min: 0, max: 15, step: 1 },
    { key: 'armSwing', label: 'Arm swing (°, 0 while carrying)', type: 'number', min: 0, max: 20, step: 1 },
  ],
  fill: 'none',
  blendIn: 5,
  blendOut: 6,
  evaluate({ localFrame: f, params }) {
    const d = num(params.direction, 1) >= 0 ? 1 : -1;
    const step = Math.max(4, num(params.stepFrames, 9));
    const ph = (Math.PI * f) / step; // one step per half cycle
    const sw = Math.sin(ph);
    const stride = num(params.stride, 9);
    const arms = num(params.armSwing, 7);
    return {
      body: {
        // Scissoring legs read as alternating steps in a frontal cut-out view.
        legLSwing: stride * sw,
        legRSwing: stride * sw,
        rootY: -num(params.bob, 5) * Math.abs(Math.sin(ph)),
        rootRotation: 1.2 * sw,
        armLAbduct: arms * sw,
        armRAbduct: -arms * sw,
        torsoLean: 2 * d,
        bodyTurn: 0.22 * d,
        headTurn: 0.28 * d,
        headY: 1.5 * Math.abs(Math.cos(ph)),
      },
    };
  },
};

const shock: PresetDefinition = {
  id: 'shock',
  label: 'Shock',
  description:
    'Asymmetric whole-body take with succession: anticipation → freeze → chest recoils to one side, shoulders follow (recoil side highest), head counter-tilts and pitches back, lead hand flings up, trailing hand half-rises → follow-through → staggered settle → hold.',
  appliesTo: 'character',
  defaultDuration: 90,
  defaultParams: { intensity: 1, hands: true, side: -1 },
  paramSpecs: [
    { key: 'intensity', label: 'Intensity', type: 'number', min: 0.2, max: 2, step: 0.1 },
    { key: 'hands', label: 'Hands fly up', type: 'boolean' },
    { key: 'side', label: 'Recoil side (−1 left, 1 right)', type: 'number', min: -1, max: 1, step: 2 },
  ],
  fill: 'none',
  blendIn: 0,
  blendOut: 12,
  evaluate({ localFrame: f, params }) {
    const i = num(params.intensity, 1);
    const hands = bool(params.hands, true);
    const side = num(params.side, -1) >= 0 ? 1 : -1;
    // Recoil side: its shoulder rises highest. Lead arm (opposite side) flings up; trailing arm half-rises.
    const recoilIsL = side < 0;
    // Phases (local frames): 0–5 anticipation · 5–9 freeze · 9→ succession: hips/chest 9, shoulders 10–11, head 11, lead arm 10, trailing arm 12.
    const antic = curve(f, [[0, 0, 'easeOut'], [5, 1, 'linear'], [9, 1, 'easeIn'], [11, 0]]);
    const sy = curve(f, [[0, 0, 'easeOut'], [5, -0.03, 'linear'], [9, -0.03, 'easeOut'], [12, 0.04, 'easeInOut'], [18, -0.006, 'easeInOut'], [26, 0]]);
    const sx = curve(f, [[0, 0, 'easeOut'], [5, 0.02, 'linear'], [9, 0.02, 'easeOut'], [12, -0.022, 'easeInOut'], [18, 0.004, 'easeInOut'], [26, 0]]);
    const hop = curve(f, [[0, 0, 'linear'], [9, 0, 'easeOut'], [12, -8, 'easeIn'], [16, 0]]);
    // Torso first: hips counter-shift, chest recoils toward `side` (peak ~13), settles slowly.
    const chest = curve(f, [[0, 0, 'easeOut'], [5, 1.2, 'linear'], [9, 1.2, 'easeOut'], [13, 9, 'easeInOut'], [20, 7, 'easeInOut'], [44, 6]]);
    const hips = curve(f, [[0, 0, 'linear'], [9, 0, 'easeOut'], [13, 2.5, 'easeInOut'], [24, 1.5]]);
    const shift = curve(f, [[0, 0, 'linear'], [9, 0, 'easeOut'], [14, 6, 'easeInOut'], [30, 5]]);
    // Shoulders next: recoil side snaps up highest (peak ~14), the other later and lower; tension stays uneven.
    const shHi = curve(f, [[0, 0, 'easeOut'], [5, -2, 'linear'], [10, -2, 'backOut'], [14, 16, 'easeInOut'], [26, 13, 'easeInOut'], [48, 10]]);
    const shLo = curve(f, [[0, 0, 'easeOut'], [5, -2, 'linear'], [11, -2, 'easeOut'], [15, 7, 'easeInOut'], [27, 6, 'easeInOut'], [48, 5]]);
    // Head last: pitches back, counter-tilts against the chest, turns back toward the letter; settles ~4 f before the arms.
    const headY = curve(f, [[0, 0, 'easeOut'], [5, 5, 'linear'], [11, 5, 'easeOut'], [15, -13, 'backOut'], [26, -9, 'easeInOut'], [44, -8]]);
    const pitch = curve(f, [[0, 0, 'easeOut'], [5, 0.2, 'linear'], [11, 0.2, 'easeOut'], [15, -0.5, 'easeInOut'], [26, -0.32, 'easeInOut'], [44, -0.28]]);
    const tilt = curve(f, [[0, 0, 'linear'], [11, 0, 'easeOut'], [16, 6, 'easeInOut'], [28, 4, 'easeInOut'], [44, 3.5]]);
    const turn = curve(f, [[0, 0, 'linear'], [11, 0, 'easeOut'], [16, 0.3, 'easeInOut'], [30, 0.22, 'easeInOut'], [44, 0.2]]);
    const shiver = f > 15 && f < 27 ? Math.sin(f * 2.4) * 0.5 * (1 - (f - 15) / 12) : 0;
    // Arms are driven by hand *positions* (solved with the character's arm IK), so the
    // paths are natural. Lead hand: lets go first and clutches the chest. Trailing hand:
    // still holding the sheet for a beat, rises out to the side palm-first — fending off
    // the news — and flings the sheet away as it goes.
    const leadW = curve(f, [[0, 0, 'linear'], [10, 0, 'easeOut'], [13, 1]]);
    const trailW = curve(f, [[0, 0, 'linear'], [12, 0, 'easeInOut'], [19, 1]]);
    const leadX = curve(f, [[10, 66, 'easeOut'], [12, 46, 'easeInOut'], [14, 36, 'easeInOut'], [24, 40, 'easeInOut'], [48, 42]]);
    const leadY = curve(f, [[10, -425, 'easeOut'], [12, -442, 'easeInOut'], [14, -450, 'easeInOut'], [24, -445, 'easeInOut'], [48, -440]]);
    const trailX = curve(f, [[12, -70, 'easeInOut'], [19, -150, 'easeOut'], [22, -158, 'easeInOut'], [32, -150, 'easeInOut'], [48, -146]]);
    const trailY = curve(f, [[12, -430, 'easeInOut'], [19, -462, 'easeOut'], [22, -470, 'easeInOut'], [32, -462, 'easeInOut'], [48, -456]]);
    const L = recoilIsL ? 'trail' : 'lead';
    const R = L === 'lead' ? 'trail' : 'lead';
    const pick = (who: string, lead: number, trail: number) => (who === 'lead' ? lead : trail);
    const hand = (who: string, sgn: number) =>
      who === 'lead' ? { x: sgn * leadX, y: leadY, w: hands ? leadW : 0 } : { x: -sgn * trailX, y: trailY, w: hands ? trailW : 0 };
    // Face: knit → (freeze) pupils shrink, brows lead upward, uneven → expression lands.
    const browRise = curve(f, [[0, 0, 'easeOut'], [5, 5, 'linear'], [6, 5, 'easeIn'], [9, -5, 'easeOut'], [11, 0, 'linear'], [12, 0, 'easeOut'], [15, -5, 'easeInOut'], [22, 0]]);
    const pupils = curve(f, [[0, 0, 'linear'], [5, 0, 'easeIn'], [8, -0.4, 'linear'], [11, 0]]);
    const widen = curve(f, [[0, 0, 'easeOut'], [5, -0.25, 'linear'], [6, -0.25, 'easeIn'], [9, 0.12, 'easeOut'], [11, 0]]);
    return {
      body: {
        rootScaleY: sy * i,
        rootScaleX: sx * i,
        rootY: hop * i,
        rootX: side * shift * i,
        rootRotation: shiver * i,
        legSpread: 2 * (shift / 6),
        chestLean: side * chest * i,
        torsoLean: -side * hips * i,
        shoulderL: (recoilIsL ? shHi : shLo) * i,
        shoulderR: (recoilIsL ? shLo : shHi) * i,
        headY: headY * i,
        headPitch: pitch * i,
        headTilt: -side * tilt * i,
        headTurn: -side * turn * i,
        armLAbduct: -4 * antic,
        armRAbduct: -4 * antic,
        armLElbow: 6 * antic,
        armRElbow: 6 * antic,
      },
      bodyTarget: {
        armLWrist: pick(L, -6, 4),
        armRWrist: pick(R, -6, 4),
        armLReach: pick(L, 1, 0.62),
        armRReach: pick(R, 1, 0.62),
      },
      bodyTargetWeight: hands ? 1 : 0,
      bodyTargetWeightBy: hands
        ? { armLWrist: pick(L, leadW, trailW), armLReach: pick(L, leadW, trailW), armRWrist: pick(R, leadW, trailW), armRReach: pick(R, leadW, trailW) }
        : {},
      handTarget: { L: hand(L, -1), R: hand(R, 1) },
      bodyDiscrete: hands
        ? {
            ...(f >= (L === 'lead' ? 10 : 15) ? { handL: 'open' as const, armLFront: true } : {}),
            ...(f >= (R === 'lead' ? 10 : 15) ? { handR: 'open' as const, armRFront: true } : {}),
          }
        : {},
      face: {
        browLY: browRise * (recoilIsL ? 1.15 : 0.85),
        browRY: browRise * (recoilIsL ? 0.85 : 1.15),
        browLAngle: 6 * antic,
        browRAngle: 6 * antic,
        eyeOpenL: widen,
        eyeOpenR: widen,
        pupilScale: pupils,
        lookY: 0.7 * antic,
      },
      expression: 'shocked',
      expressionWeight: curve(f, [[0, 0, 'linear'], [9, 0, 'easeOut'], [11, 1]]),
    };
  },
};

const blink: PresetDefinition = {
  id: 'blink',
  label: 'Blink',
  description: 'One deliberate, slow blink — use sparingly during holds.',
  appliesTo: 'character',
  defaultDuration: 9,
  defaultParams: {},
  paramSpecs: [],
  fill: 'none',
  blendIn: 0,
  blendOut: 0,
  evaluate({ localFrame: f }) {
    return { face: { blink: curve(f, [[0, 0, 'easeIn'], [3, 1, 'linear'], [5, 1, 'easeOut'], [9, 0]]) } };
  },
};

const hatPop: PresetDefinition = {
  id: 'hatPop',
  label: 'Hat pop',
  description: 'The hat jumps off the head, wobbles and lands back.',
  appliesTo: 'character',
  defaultDuration: 32,
  defaultParams: { height: 110, wobble: 1 },
  paramSpecs: [
    { key: 'height', label: 'Height', type: 'number', min: 10, max: 300, step: 5 },
    { key: 'wobble', label: 'Wobble', type: 'number', min: 0, max: 3, step: 0.1 },
  ],
  fill: 'none',
  blendIn: 0,
  blendOut: 0,
  evaluate({ localFrame: f, params }) {
    const h = num(params.height, 110);
    const w = num(params.wobble, 1);
    const lift = curve(f, [[0, 0, 'easeOut'], [10, h, 'easeIn'], [19, 0, 'easeOut'], [23, h * 0.12, 'easeIn'], [27, 0, 'easeOut'], [29, h * 0.025, 'easeIn'], [31, 0]]);
    const tilt = curve(f, [[0, 0], [5, -12 * w], [11, 9 * w], [19, -5 * w], [24, 3 * w], [28, -1 * w], [31, 0]]);
    const headDip = curve(f, [[0, 0, 'easeOut'], [2, 3], [5, 0], [19, 0, 'easeOut'], [20, 5, 'easeOut'], [24, 0]]);
    const blink = curve(f, [[18, 0, 'linear'], [19, 1, 'linear'], [21, 1, 'linear'], [24, 0]]);
    return {
      body: { hatLift: lift, hatTilt: tilt, headY: headDip },
      face: { blink },
    };
  },
};

const popIn: PresetDefinition = {
  id: 'popIn',
  label: 'Pop in',
  description: 'Element drops in with a squashy overshoot. Hidden before the clip starts.',
  appliesTo: 'any',
  defaultDuration: 14,
  defaultParams: { drop: 40 },
  paramSpecs: [{ key: 'drop', label: 'Drop height', type: 'number', min: 0, max: 400, step: 5 }],
  fill: 'backwards',
  blendIn: 0,
  blendOut: 0,
  evaluate({ localFrame: f, params }) {
    const drop = num(params.drop, 40);
    return {
      transform: {
        opacity: curve(f, [[0, -1, 'easeOut'], [3, 0]]),
        dy: curve(f, [[0, -drop, 'easeIn'], [5, 0]]),
        sx: curve(f, [[0, -0.6, 'easeOut'], [5, 0.18, 'easeInOut'], [9, -0.06, 'easeInOut'], [14, 0]]),
        sy: curve(f, [[0, -0.3, 'easeOut'], [5, -0.16, 'easeInOut'], [9, 0.07, 'easeInOut'], [14, 0]]),
        drot: curve(f, [[0, -10, 'easeOut'], [6, 3, 'easeInOut'], [14, 0]]),
      },
    };
  },
};

const popOut: PresetDefinition = {
  id: 'popOut',
  label: 'Pop out',
  description: 'Element squashes and vanishes. Stays hidden after the clip.',
  appliesTo: 'any',
  defaultDuration: 10,
  defaultParams: {},
  paramSpecs: [],
  fill: 'forwards',
  blendIn: 0,
  blendOut: 0,
  evaluate({ localFrame: f }) {
    return {
      transform: {
        sx: curve(f, [[0, 0, 'easeOut'], [3, 0.12, 'easeIn'], [10, -1]]),
        sy: curve(f, [[0, 0, 'easeOut'], [3, -0.1, 'easeIn'], [10, -1]]),
        opacity: curve(f, [[0, 0, 'hold'], [7, 0, 'linear'], [10, -1]]),
      },
    };
  },
};

const nod: PresetDefinition = {
  id: 'nod',
  label: 'Nod',
  description: 'A single affirmative nod. Repeat for emphasis.',
  appliesTo: 'character',
  defaultDuration: 14,
  defaultParams: { amount: 1 },
  paramSpecs: [{ key: 'amount', label: 'Amount', type: 'number', min: 0, max: 3, step: 0.1 }],
  fill: 'none',
  blendIn: 0,
  blendOut: 0,
  evaluate({ localFrame: f, params }) {
    const a = num(params.amount, 1);
    return {
      body: { headY: curve(f, [[0, 0], [5, 9 * a], [10, -2 * a], [14, 0]]) },
      face: { lookY: curve(f, [[0, 0], [5, 0.3 * a], [12, 0]]) },
    };
  },
};

export const PRESET_LIST: PresetDefinition[] = [idle, talk, read, look, walk, shock, hatPop, blink, popIn, popOut, nod];
export const PRESETS_BY_ID = Object.fromEntries(PRESET_LIST.map((p) => [p.id, p])) as Record<
  PresetDefinition['id'],
  PresetDefinition
>;
