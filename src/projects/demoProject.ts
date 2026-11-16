/**
 * First demonstration: "The General Receives Bad News" (12 s @ 30 fps).
 *
 * Authored entirely with the same data model the editor produces, so it can
 * be opened, tweaked and re-exported from the UI. IDs are fixed so the demo
 * renders identically every time.
 *
 * Timing sheet (frames)
 *   0–54    confident, hands behind back, idle breathing
 *   54–68   smug; arms swing around into a cross (anticipation easing)
 *   68–128  smug hold, one deliberate blink
 *   128     dispatch pops onto the table → eyes flick to it (suspicious)
 *   150–172 uncross, lean in, reach — dispatch snaps into the right hand
 *   172–189 bring it to the chest; it unfolds (sealed → open)
 *   190–246 reading: head still, eyes scan line by line; neutral → worried
 *   246–254 shock: anticipation squeeze → take; the hands fly up and toss the letter
 *   254–300 frozen hold while the letter flutters to the floor; camera snap + shake
 *   300–332 cap pops off and lands back
 *   332–360 hold, one slow blink
 */
import { SCHEMA_VERSION } from '@/types/constants';
import type { Easing, Keyframe, Project, Scene } from '@/types/project';

const k = (id: string, frame: number, value: number, easing: Easing = 'easeInOut'): Keyframe => ({ id, frame, value, easing });

export const DEMO_SCENE_ID = 'scn_bad_news';
/** Built-in demo (Field Sketch Colonel). */
export const BUILTIN_DEMO_ID = 'prj_demo_field_sketch';
/**
 * Id used by the first-session demo (v1 Colonel, `char.officer`). Copies saved
 * under this id are user projects now and are never rewritten.
 */
export const LEGACY_DEMO_ID = 'prj_demo_bad_news';

export function createDemoScene(): Scene {
  return {
    id: DEMO_SCENE_ID,
    name: 'The General Receives Bad News',
    durationInFrames: 360,
    background: { kind: 'tent', color: '#D3C29E', paper: true, vignette: true },
    camera: {
      base: { x: 960, y: 540, zoom: 1 },
      tracks: {
        // Slow confident drift, a hold, then a snap push-in on the take.
        // Wide setup → cut on action to a medium shot for the read → snap closer on the take.
        zoom: [k('cz0', 0, 1.3, 'easeInOut'), k('cz1', 189, 1.36, 'hold'), k('cz2', 190, 1.62, 'easeInOut'), k('cz3', 246, 1.66, 'hold'), k('cz4', 250, 1.66, 'easeOut'), k('cz5', 256, 1.9, 'easeInOut'), k('cz6', 360, 1.94)],
        x: [k('cx0', 0, 940, 'easeInOut'), k('cx1', 189, 915, 'hold'), k('cx2', 190, 770, 'easeInOut'), k('cx3', 246, 765, 'hold'), k('cx4', 250, 765, 'easeOut'), k('cx5', 256, 745)],
        y: [k('cy0', 0, 560, 'easeInOut'), k('cy1', 189, 552, 'hold'), k('cy2', 190, 480, 'easeInOut'), k('cy3', 246, 482, 'hold'), k('cy4', 250, 482, 'easeOut'), k('cy5', 256, 422)],
      },
      shakeClips: [{ id: 'shk_shock', startFrame: 251, durationFrames: 14, intensity: 0.8 }],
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
          { id: 'ex0', frame: 0, expression: 'happy', transitionFrames: 0 },
          { id: 'ex1', frame: 54, expression: 'smug', transitionFrames: 10 },
          { id: 'ex2', frame: 131, expression: 'suspicious', transitionFrames: 4 },
          { id: 'ex3', frame: 186, expression: 'neutral', transitionFrames: 8 },
          { id: 'ex4', frame: 210, expression: 'worried', transitionFrames: 18 },
          { id: 'ex5', frame: 250, expression: 'shocked', transitionFrames: 0 },
        ],
        poseKeys: [
          { id: 'ps0', frame: 0, pose: 'confident', transitionFrames: 0, easing: 'easeInOut' },
          { id: 'ps1', frame: 56, pose: 'crossedArms', transitionFrames: 12, easing: 'backInOut' },
          { id: 'ps2', frame: 150, pose: 'neutral', transitionFrames: 8, easing: 'easeInOut' },
          { id: 'ps3', frame: 158, pose: 'reach', transitionFrames: 10, easing: 'easeInOut' },
          { id: 'ps4', frame: 174, pose: 'holdReport', transitionFrames: 12, easing: 'easeInOut' },
          { id: 'ps5', frame: 252, pose: 'neutral', transitionFrames: 8, easing: 'easeOut' },
        ],
        clips: [
          { id: 'clp_idle', preset: 'idle', startFrame: 0, durationFrames: 150, repeat: 1, params: { intensity: 0.8, blinks: true } },
          { id: 'clp_blink1', preset: 'blink', startFrame: 94, durationFrames: 9, repeat: 1, params: {} },
          { id: 'clp_read', preset: 'read', startFrame: 190, durationFrames: 56, repeat: 1, params: { lineFrames: 14 } },
          { id: 'clp_shock', preset: 'shock', startFrame: 246, durationFrames: 114, repeat: 1, params: { intensity: 1, hands: true } },
          { id: 'clp_hat', preset: 'hatPop', startFrame: 300, durationFrames: 32, repeat: 1, params: { height: 44, wobble: 1 } },
          { id: 'clp_blink2', preset: 'blink', startFrame: 344, durationFrames: 9, repeat: 1, params: {} },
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
          scaleY: [k('rs0', 180, 0.8, 'easeIn'), k('rs1', 184, 0.12, 'easeOut'), k('rs2', 189, 0.8)],
        },
        expressionKeys: [],
        poseKeys: [],
        clips: [{ id: 'clp_pop', preset: 'popIn', startFrame: 128, durationFrames: 14, repeat: 1, params: { drop: 50 } }],
        attachments: [
          {
            id: 'att_report',
            targetId: 'el_officer',
            anchor: 'handR',
            startFrame: 172,
            endFrame: 249,
            grabFrames: 5,
            offset: { x: -22, y: 34, rotation: 0 },
            orient: 'upright',
            release: 'toss',
          },
        ],
        variantKeys: [
          { id: 'rv0', frame: 0, variant: 'sealed' },
          { id: 'rv1', frame: 184, variant: 'open' },
        ],
      },
    ],
    markers: [
      { id: 'm1', frame: 0, label: 'Officer stands confidently' },
      { id: 'm2', frame: 54, label: 'Smug, crosses arms' },
      { id: 'm3', frame: 128, label: 'Report arrives' },
      { id: 'm4', frame: 158, label: 'Grabs it' },
      { id: 'm5', frame: 190, label: 'Reads the report' },
      { id: 'm6', frame: 246, label: 'Shock!' },
      { id: 'm7', frame: 300, label: 'Cap pops' },
    ],
    audio: [],
  };
}

export function createDemoProject(): Project {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: BUILTIN_DEMO_ID,
    name: 'Demo — The General Receives Bad News (Field Sketch)',
    settings: { width: 1920, height: 1080, fps: 30 },
    scenes: [createDemoScene()],
    createdAt: '2026-11-05T00:00:00.000Z',
    updatedAt: '2026-11-05T00:00:00.000Z',
  };
}
