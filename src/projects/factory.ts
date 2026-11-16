import { ASSETS_BY_ID } from '@/assets/registry';
import { PRESETS_BY_ID } from '@/animation/presets/library';
import { SCHEMA_VERSION } from '@/types/constants';
import type { ActionClip, PresetId, Project, Scene, SceneElement } from '@/types/project';
import { newId } from '@/utils/id';

export const DEFAULT_SETTINGS = { width: 1920, height: 1080, fps: 30 };

export function createScene(name = 'Untitled scene', durationInFrames = 300): Scene {
  return {
    id: newId('scn_'),
    name,
    durationInFrames,
    background: { kind: 'tent', color: '#D8C7A1', paper: true, vignette: true },
    camera: { base: { x: DEFAULT_SETTINGS.width / 2, y: DEFAULT_SETTINGS.height / 2, zoom: 1 }, tracks: {}, shakeClips: [] },
    elements: [],
    markers: [],
    audio: [],
  };
}

export function createProject(name = 'Untitled project'): Project {
  const now = new Date().toISOString();
  return {
    schemaVersion: SCHEMA_VERSION,
    id: newId('prj_'),
    name,
    settings: { ...DEFAULT_SETTINGS },
    scenes: [createScene('Scene 1')],
    createdAt: now,
    updatedAt: now,
  };
}

export function createClip(preset: PresetId, startFrame: number, durationFrames?: number): ActionClip {
  const def = PRESETS_BY_ID[preset];
  return {
    id: newId('clp_'),
    preset,
    startFrame: Math.max(0, Math.round(startFrame)),
    durationFrames: durationFrames ?? def.defaultDuration,
    repeat: 1,
    params: { ...def.defaultParams },
  };
}

export function createElement(assetId: string, scene: Scene, at?: { x: number; y: number }): SceneElement {
  const asset = ASSETS_BY_ID[assetId];
  if (!asset) throw new Error(`Unknown asset ${assetId}`);
  const z = scene.elements.reduce((m, e) => Math.max(m, e.zIndex), 0) + 1;
  const isChar = asset.kind === 'character';
  return {
    id: newId('el_'),
    name: asset.elementName ?? asset.name,
    kind: asset.kind,
    assetId,
    zIndex: z,
    hidden: false,
    locked: false,
    base: { x: at?.x ?? 960, y: at?.y ?? (isChar ? 900 : 860), scaleX: 1, scaleY: 1, rotation: 0, opacity: 1 },
    tracks: {},
    expressionKeys: isChar ? [{ id: newId('ex_'), frame: 0, expression: 'neutral', transitionFrames: 0 }] : [],
    poseKeys: isChar ? [{ id: newId('ps_'), frame: 0, pose: 'neutral', transitionFrames: 0, easing: 'easeInOut' }] : [],
    clips: isChar ? [{ ...createClip('idle', 0, scene.durationInFrames) }] : [],
    attachments: [],
    variantKeys: [],
  };
}
