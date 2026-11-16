/**
 * "The General and the Messenger" — a 28-second, two-character demo built
 * only from editor data (elements, pose/expression keys, preset clips, prop
 * attachments with hand-off reach, camera keys and markers). It is a
 * separate project; the 12-second demos are untouched.
 *
 * Shots (cuts = hold key + key one frame later)
 *   A  0–210    wide establishing: the General studies the map; the Messenger walks in
 *   B  211–420  medium two-shot: the "ahem", the offer, the hand-off
 *   C  421–600  close-up: the General reads; composure drains
 *   D  601–795  medium two-shot: the awkward pause, two lines, the hand-back
 *   E  796–840  close-up: the final reaction
 */
import { SCHEMA_VERSION } from '@/types/constants';
import { gripOffset } from '@/scenes/props/grips';
import type { Easing, ExpressionKey, Keyframe, PoseKey, Project, Scene } from '@/types/project';

const k = (id: string, frame: number, value: number, easing: Easing = 'easeInOut'): Keyframe => ({ id, frame, value, easing });
const ex = (id: string, frame: number, expression: ExpressionKey['expression'], transitionFrames: number): ExpressionKey => ({ id, frame, expression, transitionFrames });
const ps = (id: string, frame: number, pose: PoseKey['pose'], transitionFrames: number, easing: Easing = 'easeInOut', extra: Partial<PoseKey> = {}): PoseKey => ({
  id,
  frame,
  pose,
  transitionFrames,
  easing,
  ...extra,
});

export const MESSENGER_DEMO_ID = 'prj_demo_messenger';
export const MESSENGER_SCENE_ID = 'scn_general_messenger';

/** Key moments (frames) — the handoff frames are referenced by tests. */
export const BEATS = {
  enter: 90,
  arrive: 210,
  ahem: 245,
  offer: 316,
  handoff: 382,
  read: 424,
  lower: 562,
  pause: 600,
  handBack: 772,
  capDown: 790,
} as const;

/**
 * Hand-off staging. The Messenger's last step ends where both arms work at
 * a comfortable extension (validated by validateHandoffs: ≤ 90%, no strained
 * lean). Both hands hold opposite ends for CONTACT frames before the giver lets go.
 */
export const HANDOFF_STAGE = {
  messengerX: 840,
  contact: 8,
  backContact: 6,
} as const;
const DISPATCH_SCALE = 0.8;
const grip = (p: string) => gripOffset('prop.report', p, DISPATCH_SCALE);

export function createMessengerScene(): Scene {
  const B = BEATS;
  return {
    id: MESSENGER_SCENE_ID,
    name: 'The General and the Messenger',
    durationInFrames: 840,
    background: { kind: 'tent', color: '#D3C29E', paper: true, vignette: true },
    camera: {
      base: { x: 960, y: 540, zoom: 1 },
      tracks: {
        zoom: [
          k('z0', 0, 1.14), k('z1', 210, 1.2, 'hold'),
          k('z2', 211, 1.55), k('z3', 420, 1.58, 'hold'),
          k('z4', 421, 2.4), k('z5', 600, 2.45, 'hold'),
          k('z6', 601, 1.52), k('z7', 795, 1.55, 'hold'),
          k('z8', 796, 2.25), k('z9', 840, 2.3),
        ],
        x: [
          k('x0', 0, 960), k('x1', 210, 960, 'hold'),
          k('x2', 211, 1015), k('x3', 420, 1015, 'hold'),
          k('x4', 421, 1335), k('x5', 600, 1335, 'hold'),
          k('x6', 601, 1030), k('x7', 795, 1030, 'hold'),
          k('x8', 796, 1375), k('x9', 840, 1375),
        ],
        y: [
          k('y0', 0, 545), k('y1', 210, 540, 'hold'),
          k('y2', 211, 470), k('y3', 420, 468, 'hold'),
          k('y4', 421, 372), k('y5', 600, 370, 'hold'),
          k('y6', 601, 470), k('y7', 795, 470, 'hold'),
          k('y8', 796, 340), k('y9', 840, 338),
        ],
      },
      shakeClips: [],
    },
    elements: [
      {
        id: 'el_general',
        name: 'The General',
        kind: 'character',
        assetId: 'char.colonel',
        zIndex: 2,
        hidden: false,
        locked: false,
        // Standing behind the campaign table (the table is drawn in front of him).
        base: { x: 1250, y: 876, scaleX: 1, scaleY: 1, rotation: 0, opacity: 1 },
        tracks: {},
        expressionKeys: [
          ex('g0', 0, 'smug', 0),
          ex('g1', 282, 'suspicious', 8), // looks up: mildly put out at being interrupted
          ex('g2', 340, 'neutral', 10),
          ex('g3', B.read, 'neutral', 8), // composed at first
          ex('g4', 470, 'suspicious', 18), // first doubt
          ex('g5', 504, 'worried', 22), // composure strains
          ex('g6', 690, 'neutral', 14), // flat, controlled stare
          ex('g7', B.capDown, 'neutral', 0),
        ],
        poseKeys: [
          ps('gp0', 0, 'confident', 0),
          // One-handed take, weight over the feet (the IK reach puts the hand on the envelope's far end).
          ps('gp1', 352, 'receive', 16, 'easeInOut', { mirror: true }),
          // Fingers close as the hand arrives (drawing swap lands on the contact frame).
          ps('gp2', B.handoff - 2, 'receive', 4, 'easeOut', { mirror: true, handL: 'grip' }),
          // After the Messenger lets go, draw it in.
          ps('gp3', B.handoff + HANDOFF_STAGE.contact, 'holdReport', 18, 'easeOut'),
          // Done reading: the right hand lets go first (fingers open), then both arms lower —
          // the left hand keeps the same edge of the sheet.
          ps('gp4', B.lower, 'holdReport', 3, 'easeOut', { handR: 'open' }),
          ps('gp4b', B.lower + 3, 'holdLow', 22, 'easeInOut', { mirror: true }),
          ps('gp5', 738, 'offer', 22, 'easeInOut', { mirror: true, handL: 'grip' }),
          // Hand-back: he lets go once the Messenger has it — fingers open, then the arm drops.
          ps('gp5b', B.handBack + HANDOFF_STAGE.backContact, 'offer', 3, 'easeOut', { mirror: true, handL: 'open' }),
          ps('gp6', B.handBack + HANDOFF_STAGE.backContact + 3, 'neutral', 12),
          ps('gp7', B.capDown, 'capDown', 18, 'easeInOut'),
        ],
        clips: [
          // Studying the map: eyes down and scanning; an approving nod.
          { id: 'gc_map', preset: 'read', startFrame: 6, durationFrames: 250, repeat: 1, params: { lineFrames: 44, leanIn: false, fixLast: 0, twitchAt: 0, scan: 0.7 } },
          { id: 'gc_idle', preset: 'idle', startFrame: 0, durationFrames: 340, repeat: 1, params: { intensity: 0.6, blinks: true } },
          { id: 'gc_nod', preset: 'nod', startFrame: 60, durationFrames: 14, repeat: 1, params: { amount: 0.7 } },
          // Eyes flick to the Messenger first; then the head turns.
          { id: 'gc_glance', preset: 'look', startFrame: 262, durationFrames: 90, repeat: 1, params: { direction: -1, amount: 0.35 } },
          { id: 'gc_well', preset: 'talk', startFrame: 300, durationFrames: 12, repeat: 1, params: { intensity: 0.7, gestures: false } },
          // Close-up: calm reading pace (≈1.2 s a line) and a narrow eye sweep — big fast saccades look frantic at 2.4×.
          { id: 'gc_read', preset: 'read', startFrame: B.read, durationFrames: 138, repeat: 1, params: { lineFrames: 36, leanIn: true, fixLast: 20, twitchAt: 10, scan: 0.55 } },
          { id: 'gc_blink1', preset: 'blink', startFrame: 512, durationFrames: 9, repeat: 1, params: {} },
          { id: 'gc_blink2', preset: 'blink', startFrame: 521, durationFrames: 9, repeat: 1, params: {} },
          // The awkward pause: a slow turn to look at him, and a long stare.
          { id: 'gc_stare', preset: 'look', startFrame: 606, durationFrames: 170, repeat: 1, params: { direction: -1, amount: 0.45 } },
          { id: 'gc_blink3', preset: 'blink', startFrame: 668, durationFrames: 9, repeat: 1, params: {} },
          { id: 'gc_line1', preset: 'talk', startFrame: 690, durationFrames: 22, repeat: 1, params: { intensity: 0.6, gestures: false } },
          { id: 'gc_line2', preset: 'talk', startFrame: 776, durationFrames: 20, repeat: 1, params: { intensity: 0.6, gestures: false } },
        ],
        attachments: [],
        variantKeys: [],
      },
      {
        id: 'el_desk',
        name: 'Campaign table',
        kind: 'prop',
        assetId: 'prop.desk',
        zIndex: 3,
        hidden: false,
        locked: false,
        base: { x: 1250, y: 905, scaleX: 1, scaleY: 1, rotation: 0, opacity: 1 },
        tracks: {},
        expressionKeys: [],
        poseKeys: [],
        clips: [],
        attachments: [],
        variantKeys: [],
      },
      {
        id: 'el_messenger',
        name: 'The Messenger',
        kind: 'character',
        assetId: 'char.messenger',
        zIndex: 4,
        hidden: false,
        locked: false,
        base: { x: -160, y: 902, scaleX: 1, scaleY: 1, rotation: 0, opacity: 1 },
        tracks: {
          // Walks in, one hesitant extra step, then steps in to arm's length (comfortable, not strained).
          x: [k('mx0', B.enter, -160, 'linear'), k('mx1', B.arrive - 14, 650, 'easeOut'), k('mx2', B.arrive, 700, 'hold'), k('mx3', 232, 700, 'easeInOut'), k('mx4', 242, 724, 'hold'), k('mx5', 298, 724, 'easeInOut'), k('mx6', 324, HANDOFF_STAGE.messengerX)],
        },
        expressionKeys: [
          ex('m0', 0, 'worried', 0),
          ex('m1', 296, 'frightened', 6), // "Well?"
          ex('m2', 330, 'worried', 12),
          ex('m3', B.handoff + 10, 'happy', 10), // relieved, forced smile
          ex('m4', 610, 'worried', 20), // the stare lands on him
          ex('m5', 650, 'happy', 12), // a hopeful little smile
          ex('m6', 700, 'worried', 10),
          ex('m7', B.handBack + 8, 'embarrassed', 14),
        ],
        poseKeys: [
          ps('mp0', 0, 'clutch', 0),
          ps('mp1', B.offer, 'offer', 24, 'easeInOut', { handR: 'grip' }),
          // Lets go only after the General holds the other end: fingers open, then the arm drops.
          ps('mp1b', B.handoff + HANDOFF_STAGE.contact, 'offer', 3, 'easeOut', { handR: 'open' }),
          ps('mp2', B.handoff + HANDOFF_STAGE.contact + 3, 'attention', 18, 'easeInOut'),
          ps('mp3', 750, 'receive', 14, 'easeInOut'),
          ps('mp4', B.handBack - 2, 'receive', 4, 'easeOut', { handR: 'grip' }),
          ps('mp5', B.handBack + HANDOFF_STAGE.backContact, 'clutch', 18, 'easeOut'),
        ],
        clips: [
          { id: 'mc_walk', preset: 'walk', startFrame: B.enter, durationFrames: B.arrive - B.enter, repeat: 1, params: { direction: 1, stepFrames: 9, stride: 9, bob: 5, armSwing: 0 } },
          { id: 'mc_step1', preset: 'walk', startFrame: 230, durationFrames: 14, repeat: 1, params: { direction: 1, stepFrames: 7, stride: 6, bob: 3, armSwing: 0 } },
          { id: 'mc_ahem', preset: 'talk', startFrame: B.ahem, durationFrames: 16, repeat: 1, params: { intensity: 0.5, gestures: false } },
          { id: 'mc_line', preset: 'talk', startFrame: 264, durationFrames: 20, repeat: 1, params: { intensity: 0.6, gestures: false } },
          { id: 'mc_step2', preset: 'walk', startFrame: 298, durationFrames: 26, repeat: 1, params: { direction: 1, stepFrames: 9, stride: 8, bob: 4, armSwing: 0 } },
          { id: 'mc_look', preset: 'look', startFrame: 380, durationFrames: 210, repeat: 1, params: { direction: 1, amount: 0.3 } },
          { id: 'mc_blink', preset: 'blink', startFrame: 640, durationFrames: 9, repeat: 1, params: {} },
          { id: 'mc_nod', preset: 'nod', startFrame: 720, durationFrames: 14, repeat: 1, params: { amount: 0.6 } },
          { id: 'mc_line2', preset: 'talk', startFrame: 718, durationFrames: 16, repeat: 1, params: { intensity: 0.5, gestures: false } },
          { id: 'mc_idle', preset: 'idle', startFrame: 342, durationFrames: 498, repeat: 1, params: { intensity: 0.5, blinks: true } },
        ],
        attachments: [],
        variantKeys: [],
      },
      {
        id: 'el_dispatch',
        name: 'Dispatch',
        kind: 'prop',
        assetId: 'prop.report',
        zIndex: 5,
        hidden: false,
        locked: false,
        base: { x: 0, y: 600, scaleX: 0.8, scaleY: 0.8, rotation: 0, opacity: 1 },
        tracks: {
          // Unfold: squash flat while the drawing swaps from sealed to open.
          scaleY: [k('ds0', B.handoff + 24, 0.8, 'easeIn'), k('ds1', B.handoff + 30, 0.12, 'easeOut'), k('ds2', B.handoff + 36, 0.8)],
        },
        expressionKeys: [],
        poseKeys: [],
        clips: [],
        attachments: [
          // 1. Clutched to the Messenger's chest as he walks in.
          { id: 'da_clutch', targetId: 'el_messenger', anchor: 'hands', startFrame: 0, endFrame: B.offer + 10, grabFrames: 0, offset: { x: 0, y: 30, rotation: 0 }, orient: 'hand', release: 'stay' },
          // 2. Moves into his right hand as he holds it out.
          { id: 'da_offer', targetId: 'el_messenger', anchor: 'handR', startFrame: B.offer + 10, endFrame: B.handoff, grabFrames: 10, offset: grip('left'), orient: 'upright', release: 'stay' },
          // 3. HANDOFF: the General's left hand reaches the far end (IK) and takes ownership at
          //    B.handoff; both hold it for `contact` frames, then the Messenger lets go.
          { id: 'da_take', targetId: 'el_general', anchor: 'handL', startFrame: B.handoff, endFrame: B.handoff + 26, grabFrames: 0, offset: grip('right'), orient: 'upright', release: 'stay', reach: 28, contact: HANDOFF_STAGE.contact },
          // 4. Both hands to read; it unfolds.
          { id: 'da_read', targetId: 'el_general', anchor: 'hands', startFrame: B.handoff + 26, endFrame: B.lower, grabFrames: 6, offset: { x: 0, y: 24, rotation: 0 }, orient: 'hand', release: 'stay' },
          // 5. Lowered, held in the left hand during the pause.
          { id: 'da_lower', targetId: 'el_general', anchor: 'handL', startFrame: B.lower, endFrame: B.handBack - 22, grabFrames: 3, offset: grip('sheetLeft'), orient: 'upright', release: 'stay' },
          // 5b. Raising it to hand back, he shifts his grip to the edge nearest him, so the sheet faces the Messenger.
          { id: 'da_present', targetId: 'el_general', anchor: 'handL', startFrame: B.handBack - 22, endFrame: B.handBack, grabFrames: 12, offset: grip('sheetRight'), orient: 'upright', release: 'stay' },
          // 6. HAND-BACK: the Messenger's right hand reaches it and takes it back.
          { id: 'da_back', targetId: 'el_messenger', anchor: 'handR', startFrame: B.handBack, endFrame: B.handBack + 24, grabFrames: 0, offset: grip('sheetLeft'), orient: 'upright', release: 'stay', reach: 26, contact: HANDOFF_STAGE.backContact },
          // 7. Clutched to his chest again.
          { id: 'da_clutch2', targetId: 'el_messenger', anchor: 'hands', startFrame: B.handBack + 24, endFrame: 900, grabFrames: 8, offset: { x: 0, y: 30, rotation: 0 }, orient: 'hand', release: 'stay' },
        ],
        variantKeys: [
          { id: 'dv0', frame: 0, variant: 'sealed' },
          { id: 'dv1', frame: B.handoff + 30, variant: 'open' },
        ],
      },
    ],
    markers: [
      { id: 'mk1', frame: 0, label: 'NARRATOR: Field headquarters. The General is winning. Probably.' },
      { id: 'mk2', frame: B.enter, label: 'ACTION: The Messenger enters' },
      { id: 'mk3', frame: B.ahem, label: 'MESSENGER: Ahem.' },
      { id: 'mk4', frame: 264, label: 'MESSENGER: General, sir? A dispatch.' },
      { id: 'mk5', frame: 300, label: 'GENERAL: Well?' },
      { id: 'mk6', frame: B.handoff, label: 'HANDOFF: Messenger → General' },
      { id: 'mk7', frame: B.read, label: 'NARRATOR: It was not good news.' },
      { id: 'mk8', frame: B.pause, label: '(awkward pause)' },
      { id: 'mk9', frame: 690, label: 'GENERAL: Who else has read this?' },
      { id: 'mk10', frame: 718, label: 'MESSENGER: Only you, sir.' },
      { id: 'mk11', frame: B.handBack, label: 'HANDOFF: General → Messenger' },
      { id: 'mk12', frame: 776, label: 'GENERAL: Then I haven’t.' },
      { id: 'mk13', frame: B.capDown, label: 'ACTION: Cap down. He saw nothing.' },
    ],
    audio: [],
  };
}

export function createMessengerDemoProject(): Project {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: MESSENGER_DEMO_ID,
    name: 'Demo — The General and the Messenger',
    settings: { width: 1920, height: 1080, fps: 30 },
    scenes: [createMessengerScene()],
    createdAt: '2026-11-06T00:00:00.000Z',
    updatedAt: '2026-11-06T00:00:00.000Z',
  };
}
