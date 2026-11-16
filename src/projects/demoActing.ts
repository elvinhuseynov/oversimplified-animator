/**
 * "The General Receives Bad News" — acting pass (12 s @ 30 fps).
 * A separate project from the original Field Sketch demo (which is kept as-is).
 *
 * Shots (cuts = hold key + key one frame later)
 *   A  0–185    wide establishing — full figure, table, map
 *   B  186–252  medium reading — waist-up, paper and face readable
 *   C  253–291  close-up reaction — cut on the take
 *   D  292–360  wider final reaction — the letter lands, then the cap pops
 *
 * Timing sheet (frames)
 *   0–52    confident, chin up, hands clasped behind; idle breathing
 *   52–68   smug; arms swing around into a cross
 *   96      deliberate blink (holding the smug beat)
 *   128     dispatch pops onto the table; 131 eyes lead, head turns to it
 *   150–172 uncross, lean in and reach; hand closes into a grip on the dispatch
 *   172–190 bring it up; the letter passes into both hands and unfolds
 *   190–244 reading: head still, eyes fixate line by line, re-check, lean in
 *   244–253 shock anticipation (knit, sink) then a 4-frame freeze
 *   253–257 take: chest recoils, shoulders up, head back, hands thrown up — letter tossed
 *   257–296 follow-through and settle into a frozen hold
 *   ~305    the letter lands at his feet; 312 cap pops; 346 one slow blink
 */
import { SCHEMA_VERSION } from '@/types/constants';
import type { Easing, Keyframe, Project, Scene } from '@/types/project';

const k = (id: string, frame: number, value: number, easing: Easing = 'easeInOut'): Keyframe => ({ id, frame, value, easing });

export const ACTING_DEMO_ID = 'prj_demo_acting';
export const ACTING_SCENE_ID = 'scn_bad_news_acting';
const SHOCK = 244;

export function createActingDemoScene(): Scene {
  return {
    id: ACTING_SCENE_ID,
    name: 'The General Receives Bad News — acting pass',
    durationInFrames: 360,
    background: { kind: 'tent', color: '#D3C29E', paper: true, vignette: true },
    camera: {
      base: { x: 960, y: 540, zoom: 1 },
      tracks: {
        zoom: [
          k('z0', 0, 1.25), k('z1', 185, 1.32, 'hold'),
          k('z2', 186, 1.78), k('z3', 252, 1.82, 'hold'),
          k('z4', 253, 2.6), k('z5', 291, 2.66, 'hold'),
          k('z6', 292, 1.34), k('z7', 360, 1.36),
        ],
        x: [
          k('x0', 0, 950), k('x1', 185, 930, 'hold'),
          k('x2', 186, 850), k('x3', 252, 845, 'hold'),
          k('x4', 253, 742), k('x5', 291, 742, 'hold'),
          k('x6', 292, 880), k('x7', 360, 875),
        ],
        y: [
          k('y0', 0, 560), k('y1', 185, 555, 'hold'),
          k('y2', 186, 470), k('y3', 252, 468, 'hold'),
          k('y4', 253, 330), k('y5', 291, 328, 'hold'),
          k('y6', 292, 560), k('y7', 360, 558),
        ],
      },
      shakeClips: [{ id: 'shk_take', startFrame: SHOCK + 9, durationFrames: 12, intensity: 0.6 }],
    },
    elements: [
      {
        id: 'el_desk',
        name: 'Campaign table',
        kind: 'prop',
        assetId: 'prop.desk',
        zIndex: 1,
        hidden: false,
        locked: false,
        base: { x: 1100, y: 905, scaleX: 1, scaleY: 1, rotation: 0, opacity: 1 },
        tracks: {},
        expressionKeys: [],
        poseKeys: [],
        clips: [],
        attachments: [],
        variantKeys: [],
      },
      {
        id: 'el_officer',
        name: 'The Colonel',
        kind: 'character',
        assetId: 'char.colonel',
        zIndex: 2,
        hidden: false,
        locked: false,
        base: { x: 740, y: 900, scaleX: 1, scaleY: 1, rotation: 0, opacity: 1 },
        tracks: {},
        expressionKeys: [
          // Restrained arc: contained → smug → doubt → composure straining; the face stays controlled in the take.
          { id: 'ex0', frame: 0, expression: 'happy', transitionFrames: 0 },
          { id: 'ex1', frame: 52, expression: 'smug', transitionFrames: 10 },
          { id: 'ex2', frame: 131, expression: 'suspicious', transitionFrames: 6 },
          { id: 'ex3', frame: 186, expression: 'neutral', transitionFrames: 8 },
          { id: 'ex4', frame: 204, expression: 'suspicious', transitionFrames: 18 },
          { id: 'ex5', frame: 222, expression: 'worried', transitionFrames: 20 },
          { id: 'ex6', frame: SHOCK + 12, expression: 'shocked', transitionFrames: 0 },
        ],
        poseKeys: [
          { id: 'ps0', frame: 0, pose: 'confident', transitionFrames: 0, easing: 'easeInOut' },
          { id: 'ps1', frame: 56, pose: 'crossedArms', transitionFrames: 12, easing: 'backInOut' },
          { id: 'ps2', frame: 150, pose: 'neutral', transitionFrames: 8, easing: 'easeInOut' },
          { id: 'ps3', frame: 158, pose: 'reach', transitionFrames: 10, easing: 'easeInOut' },
          // Fingers close on the dispatch as it reaches the hand.
          { id: 'ps4', frame: 169, pose: 'reach', transitionFrames: 3, easing: 'easeOut', handR: 'grip' },
          { id: 'ps5', frame: 175, pose: 'holdReport', transitionFrames: 14, easing: 'easeInOut' },
          { id: 'ps6', frame: SHOCK + 18, pose: 'neutral', transitionFrames: 8, easing: 'easeOut' },
        ],
        clips: [
          { id: 'clp_idle', preset: 'idle', startFrame: 0, durationFrames: 150, repeat: 1, params: { intensity: 0.7, blinks: true } },
          { id: 'clp_blink1', preset: 'blink', startFrame: 96, durationFrames: 9, repeat: 1, params: {} },
          { id: 'clp_look', preset: 'look', startFrame: 130, durationFrames: 26, repeat: 1, params: { direction: 1, amount: 0.4 } },
          // Leak beats: involuntary double blink, eyes lock on the bad line, a mustache twitch.
          { id: 'clp_blink2a', preset: 'blink', startFrame: 216, durationFrames: 9, repeat: 1, params: {} },
          { id: 'clp_blink2b', preset: 'blink', startFrame: 225, durationFrames: 9, repeat: 1, params: {} },
          { id: 'clp_read', preset: 'read', startFrame: 190, durationFrames: SHOCK - 190, repeat: 1, params: { lineFrames: 13, leanIn: true, fixLast: 14, twitchAt: 8 } },
          // Runs past the scene end so its blend-out never collapses the final hold.
          { id: 'clp_shock', preset: 'shock', startFrame: SHOCK, durationFrames: 360 - SHOCK + 30, repeat: 1, params: { intensity: 1, hands: true, side: -1 } },
          { id: 'clp_hat', preset: 'hatPop', startFrame: 312, durationFrames: 32, repeat: 1, params: { height: 46, wobble: 1 } },
          { id: 'clp_blink3', preset: 'blink', startFrame: 346, durationFrames: 9, repeat: 1, params: {} },
        ],
        attachments: [],
        variantKeys: [],
      },
      {
        id: 'el_report',
        name: 'Dispatch',
        kind: 'prop',
        assetId: 'prop.report',
        zIndex: 3,
        hidden: false,
        locked: false,
        base: { x: 880, y: 634, scaleX: 0.8, scaleY: 0.8, rotation: -3, opacity: 1 },
        tracks: {
          // Unfold: squash flat while the drawing swaps from sealed to open.
          scaleY: [k('rs0', 179, 0.8, 'easeIn'), k('rs1', 184, 0.12, 'easeOut'), k('rs2', 190, 0.8)],
          // Release: the lead hand lets go first and the sheet swings down from the trailing hand (pivot = grip).
          rotation: [k('rr0', SHOCK + 9, -3, 'easeInOut'), k('rr1', SHOCK + 15, 30)],
        },
        expressionKeys: [],
        poseKeys: [],
        clips: [{ id: 'clp_pop', preset: 'popIn', startFrame: 128, durationFrames: 14, repeat: 1, params: { drop: 50 } }],
        attachments: [
          // Snatched into the right hand…
          { id: 'att_grab', targetId: 'el_officer', anchor: 'handR', startFrame: 172, endFrame: 184, grabFrames: 5, offset: { x: -22, y: 34, rotation: 0 }, orient: 'upright', release: 'stay' },
          // …then held up in both hands, tilting with them…
          { id: 'att_read', targetId: 'el_officer', anchor: 'hands', startFrame: 186, endFrame: SHOCK + 9, grabFrames: 4, offset: { x: 0, y: 24, rotation: 0 }, orient: 'hand', release: 'stay' },
          // …on the take the lead (right) hand flings free; the sheet hangs from the left hand for a beat, then is tossed.
          { id: 'att_hang', targetId: 'el_officer', anchor: 'handL', startFrame: SHOCK + 9, endFrame: SHOCK + 15, grabFrames: 1, offset: { x: 34, y: 25, rotation: 0 }, orient: 'upright', release: 'toss' },
        ],
        variantKeys: [
          { id: 'rv0', frame: 0, variant: 'sealed' },
          { id: 'rv1', frame: 184, variant: 'open' },
        ],
      },
    ],
    markers: [
      { id: 'm1', frame: 0, label: 'A · Wide: confident' },
      { id: 'm2', frame: 52, label: 'Smug, crosses arms' },
      { id: 'm3', frame: 128, label: 'Report arrives' },
      { id: 'm4', frame: 158, label: 'Reaches, grabs' },
      { id: 'm5', frame: 186, label: 'B · Medium: reading' },
      { id: 'm6', frame: SHOCK, label: 'Anticipation + freeze' },
      { id: 'm7', frame: SHOCK + 9, label: 'C · Close-up: the take' },
      { id: 'm8', frame: 292, label: 'D · Wide: aftermath' },
      { id: 'm9', frame: 312, label: 'Cap pops' },
    ],
    audio: [],
  };
}

export function createActingDemoProject(): Project {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: ACTING_DEMO_ID,
    name: 'Demo — The General Receives Bad News (Acting pass)',
    settings: { width: 1920, height: 1080, fps: 30 },
    scenes: [createActingDemoScene()],
    createdAt: '2026-11-05T00:00:00.000Z',
    updatedAt: '2026-11-05T00:00:00.000Z',
  };
}
