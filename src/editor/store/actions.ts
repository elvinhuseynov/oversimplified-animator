/**
 * Editing operations. All document mutations go through `apply` so they are
 * undoable; continuous interactions wrap calls in begin/endGesture.
 */
import type { Draft } from 'immer';
import { evaluateCamera, evaluateExpression, evaluateTransform } from '@/animation/evaluate';
import { PRESETS_BY_ID } from '@/animation/presets/library';
import { ASSETS_BY_ID } from '@/assets/registry';
import { createClip, createElement, createScene } from '@/projects/factory';
import type {
  ActionClip,
  Attachment,
  Camera,
  CameraProp,
  Easing,
  ExpressionId,
  Keyframe,
  PoseId,
  PoseKey,
  PresetId,
  Project,
  Scene,
  SceneElement,
  Transform,
  TransformProp,
} from '@/types/project';
import { newId } from '@/utils/id';
import {
  CAMERA_TRACK_LANES,
  ELEMENT_TRACK_LANES,
  isCameraTrackLane,
  isElementTrackLane,
  type LaneId,
} from '@/timeline/lanes';
import { getProject, useProjectStore } from './projectStore';
import { ui, useUi, type KeySelection } from './uiStore';

const apply = (recipe: (d: Draft<Project>) => void) => useProjectStore.getState().apply(recipe);
export const beginGesture = () => useProjectStore.getState().beginGesture();
export const endGesture = () => useProjectStore.getState().endGesture();

export function currentScene(project: Project = getProject()): Scene {
  const id = ui().sceneId;
  return project.scenes.find((s) => s.id === id) ?? project.scenes[0]!;
}

function draftScene(d: Draft<Project>): Draft<Scene> {
  const id = ui().sceneId;
  return d.scenes.find((s) => s.id === id) ?? d.scenes[0]!;
}

function draftElement(d: Draft<Project>, id: string): Draft<SceneElement> | undefined {
  return draftScene(d).elements.find((e) => e.id === id);
}

export function findElement(id: string): SceneElement | undefined {
  return currentScene().elements.find((e) => e.id === id);
}

/** Insert or replace a key at `frame`, keeping the track sorted. */
function upsertKey(track: Keyframe[], frame: number, value: number, easing: Easing = 'easeInOut') {
  const existing = track.find((k) => k.frame === frame);
  if (existing) existing.value = value;
  else {
    track.push({ id: newId('k_'), frame, value, easing });
    track.sort((a, b) => a.frame - b.frame);
  }
}

const roundFrame = (f: number) => Math.max(0, Math.round(f));

// ───────────────────────── Elements ─────────────────────────

export function addElement(assetId: string, at?: { x: number; y: number }): string {
  const scene = currentScene();
  const el = createElement(assetId, scene, at);
  apply((d) => {
    draftScene(d).elements.push(el);
  });
  useUi.getState().set({ selection: { type: 'element', id: el.id }, selectedKey: null, selectedClip: null });
  return el.id;
}

export function deleteElement(id: string) {
  apply((d) => {
    const s = draftScene(d);
    s.elements = s.elements.filter((e) => e.id !== id);
  });
  if (ui().selection?.type === 'element') useUi.getState().set({ selection: null, selectedKey: null, selectedClip: null });
}

export function duplicateElement(id: string) {
  const src = findElement(id);
  if (!src) return;
  const copy: SceneElement = {
    ...structuredClone(src),
    id: newId('el_'),
    name: `${src.name} copy`,
    zIndex: Math.max(...currentScene().elements.map((e) => e.zIndex)) + 1,
  };
  copy.base.x += 40;
  copy.base.y += 20;
  apply((d) => {
    draftScene(d).elements.push(copy);
  });
  useUi.getState().set({ selection: { type: 'element', id: copy.id } });
}

export function updateElement(id: string, patch: Partial<Pick<SceneElement, 'name' | 'hidden' | 'locked'>>) {
  apply((d) => {
    const el = draftElement(d, id);
    if (el) Object.assign(el, patch);
  });
}

/** Move an element one step forward/backward in z order. */
export function reorderElement(id: string, dir: 1 | -1) {
  apply((d) => {
    const s = draftScene(d);
    const sorted = [...s.elements].sort((a, b) => a.zIndex - b.zIndex);
    const i = sorted.findIndex((e) => e.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= sorted.length) return;
    const a = sorted[i]!;
    const b = sorted[j]!;
    const z = a.zIndex;
    a.zIndex = b.zIndex;
    b.zIndex = z;
    if (a.zIndex === b.zIndex) a.zIndex += dir;
  });
}

/**
 * Set transform values at `frame` using the auto-key rule: a lane that
 * already has keys gets a key at this frame (all of the lane's properties are
 * keyed together so e.g. position stays consistent); otherwise the base value
 * is edited.
 */
export function setTransform(id: string, values: Partial<Transform>, frame: number) {
  const f = roundFrame(frame);
  apply((d) => {
    const el = draftElement(d, id);
    if (!el) return;
    const current = evaluateTransform(el as SceneElement, f);
    for (const props of Object.values(ELEMENT_TRACK_LANES) as (readonly TransformProp[])[]) {
      if (!props.some((p) => values[p] !== undefined)) continue;
      const animated = props.some((p) => (el.tracks[p]?.length ?? 0) > 0);
      for (const p of props) {
        const v = values[p] ?? current[p];
        if (animated) upsertKey((el.tracks[p] ??= []), f, v);
        else if (values[p] !== undefined) el.base[p] = v;
      }
    }
  });
}

export function setCamera(values: Partial<Record<CameraProp, number>>, frame: number) {
  const f = roundFrame(frame);
  apply((d) => {
    const cam = draftScene(d).camera;
    const current = evaluateCamera({ ...(cam as Camera), shakeClips: [] }, f);
    for (const props of Object.values(CAMERA_TRACK_LANES) as (readonly CameraProp[])[]) {
      if (!props.some((p) => values[p] !== undefined)) continue;
      const animated = props.some((p) => (cam.tracks[p]?.length ?? 0) > 0);
      for (const p of props) {
        const v = values[p] ?? current[p];
        if (animated) upsertKey((cam.tracks[p] ??= []), f, v);
        else if (values[p] !== undefined) cam.base[p] = v;
      }
    }
  });
}

// ───────────────────────── Lane keys ─────────────────────────

type TrackOwner = Draft<SceneElement> | Draft<Camera>;

function laneTracks(owner: TrackOwner, lane: LaneId): { prop: string; track: Keyframe[] }[] | null {
  if ('kind' in owner && isElementTrackLane(lane))
    return ELEMENT_TRACK_LANES[lane].map((p) => ({ prop: p, track: (owner.tracks[p] ??= []) }));
  if (!('kind' in owner) && isCameraTrackLane(lane))
    return CAMERA_TRACK_LANES[lane].map((p) => ({ prop: p, track: (owner.tracks[p] ??= []) }));
  return null;
}

function owner(d: Draft<Project>, target: string): TrackOwner | undefined {
  return target === 'camera' ? draftScene(d).camera : draftElement(d, target);
}

/** Values currently produced on a lane at a frame (used to insert/copy keys). */
function laneValues(target: string, lane: LaneId, frame: number): Record<string, number | string> {
  const scene = currentScene();
  if (target === 'camera') {
    const c = evaluateCamera({ ...scene.camera, shakeClips: [] }, frame);
    return isCameraTrackLane(lane) ? Object.fromEntries(CAMERA_TRACK_LANES[lane].map((p) => [p, c[p]])) : {};
  }
  const el = scene.elements.find((e) => e.id === target);
  if (!el) return {};
  if (isElementTrackLane(lane)) {
    const t = evaluateTransform(el, frame);
    return Object.fromEntries(ELEMENT_TRACK_LANES[lane].map((p) => [p, t[p]]));
  }
  if (lane === 'expression') return { expression: activeKey(el.expressionKeys, frame)?.expression ?? 'neutral' };
  if (lane === 'pose') return { pose: activeKey(el.poseKeys, frame)?.pose ?? 'neutral' };
  if (lane === 'variant') return { variant: activeKey(el.variantKeys, frame)?.variant ?? ASSETS_BY_ID[el.assetId]?.variants?.[0]?.id ?? '' };
  return {};
}

function activeKey<K extends { frame: number }>(keys: K[], frame: number): K | undefined {
  let best: K | undefined;
  for (const k of keys) if (k.frame <= frame && (!best || k.frame >= best.frame)) best = k;
  return best ?? keys[0];
}

export function hasLaneKey(target: string, lane: LaneId, frame: number): boolean {
  const scene = currentScene();
  const o = target === 'camera' ? scene.camera : scene.elements.find((e) => e.id === target);
  if (!o) return false;
  if ('kind' in o) {
    if (isElementTrackLane(lane)) return ELEMENT_TRACK_LANES[lane].some((p) => o.tracks[p]?.some((k) => k.frame === frame));
    if (lane === 'expression') return o.expressionKeys.some((k) => k.frame === frame);
    if (lane === 'pose') return o.poseKeys.some((k) => k.frame === frame);
    if (lane === 'variant') return o.variantKeys.some((k) => k.frame === frame);
    return false;
  }
  return isCameraTrackLane(lane) && CAMERA_TRACK_LANES[lane].some((p) => o.tracks[p]?.some((k) => k.frame === frame));
}

export function insertLaneKey(target: string, lane: LaneId, frame: number, values?: Record<string, number | string>) {
  const f = roundFrame(frame);
  const v = values ?? laneValues(target, lane, f);
  apply((d) => {
    const o = owner(d, target);
    if (!o) return;
    const tracks = laneTracks(o, lane);
    if (tracks) {
      for (const { prop, track } of tracks) if (typeof v[prop] === 'number') upsertKey(track, f, v[prop]);
      return;
    }
    if (!('kind' in o)) return;
    if (lane === 'expression') upsertExpression(o, f, (v.expression as ExpressionId) ?? 'neutral');
    if (lane === 'pose') upsertPose(o, f, (v.pose as PoseId) ?? 'neutral');
    if (lane === 'variant' && typeof v.variant === 'string') upsertVariant(o, f, v.variant);
  });
  useUi.getState().set({ selectedKey: { target, lane, frame: f }, selectedClip: null });
}

export function toggleLaneKey(target: string, lane: LaneId, frame: number) {
  if (hasLaneKey(target, lane, roundFrame(frame))) deleteLaneKey({ target, lane, frame: roundFrame(frame) });
  else insertLaneKey(target, lane, frame);
}

export function deleteLaneKey(sel: KeySelection) {
  apply((d) => {
    const o = owner(d, sel.target);
    if (!o) return;
    const tracks = laneTracks(o, sel.lane);
    if (tracks) {
      for (const { prop, track } of tracks) {
        const kept = track.filter((k) => k.frame !== sel.frame);
        // Removing the last key leaves the property at its last keyed value.
        if (kept.length === 0 && track.length > 0) {
          if ('kind' in o) o.base[prop as TransformProp] = track[0]!.value;
          else o.base[prop as CameraProp] = track[0]!.value;
        }
        track.splice(0, track.length, ...kept);
      }
      return;
    }
    if (!('kind' in o)) return;
    if (sel.lane === 'expression') o.expressionKeys = o.expressionKeys.filter((k) => k.frame !== sel.frame);
    if (sel.lane === 'pose') o.poseKeys = o.poseKeys.filter((k) => k.frame !== sel.frame);
    if (sel.lane === 'variant') o.variantKeys = o.variantKeys.filter((k) => k.frame !== sel.frame);
  });
  const cur = ui().selectedKey;
  if (cur && cur.target === sel.target && cur.lane === sel.lane && cur.frame === sel.frame) useUi.getState().set({ selectedKey: null });
}

/** Move every key of a lane at `from` to `to` (replacing keys already at `to`). */
export function moveLaneKey(sel: KeySelection, to: number) {
  const t = roundFrame(to);
  if (t === sel.frame) return;
  apply((d) => {
    const o = owner(d, sel.target);
    if (!o) return;
    const moveIn = <K extends { frame: number }>(keys: K[]): K[] => {
      const moving = keys.filter((k) => k.frame === sel.frame);
      if (moving.length === 0) return keys;
      const rest = keys.filter((k) => k.frame !== sel.frame && k.frame !== t);
      for (const k of moving) k.frame = t;
      return [...rest, ...moving].sort((a, b) => a.frame - b.frame);
    };
    const tracks = laneTracks(o, sel.lane);
    if (tracks) {
      for (const { track } of tracks) {
        const moved = moveIn(track);
        track.splice(0, track.length, ...moved);
      }
      return;
    }
    if (!('kind' in o)) return;
    if (sel.lane === 'expression') o.expressionKeys = moveIn(o.expressionKeys);
    if (sel.lane === 'pose') o.poseKeys = moveIn(o.poseKeys);
    if (sel.lane === 'variant') o.variantKeys = moveIn(o.variantKeys);
  });
  useUi.getState().set({ selectedKey: { ...sel, frame: t } });
}

export function setLaneKeyEasing(sel: KeySelection, easing: Easing) {
  apply((d) => {
    const o = owner(d, sel.target);
    if (!o) return;
    const tracks = laneTracks(o, sel.lane);
    if (tracks) for (const { track } of tracks) for (const k of track) if (k.frame === sel.frame) k.easing = easing;
    if ('kind' in o && sel.lane === 'pose') for (const k of o.poseKeys) if (k.frame === sel.frame) k.easing = easing;
  });
}

export function setStateKeyTransition(sel: KeySelection, transitionFrames: number) {
  apply((d) => {
    const o = owner(d, sel.target);
    if (!o || !('kind' in o)) return;
    const keys = sel.lane === 'expression' ? o.expressionKeys : sel.lane === 'pose' ? o.poseKeys : [];
    for (const k of keys) if (k.frame === sel.frame) k.transitionFrames = Math.max(0, Math.round(transitionFrames));
  });
}

export function copyLaneKey(sel: KeySelection) {
  useUi.getState().set({ clipboard: { lane: sel.lane, values: laneValues(sel.target, sel.lane, sel.frame) } });
}

export function pasteLaneKey(target: string, frame: number): boolean {
  const clip = ui().clipboard;
  if (!clip) return false;
  if ((target === 'camera') !== clip.lane.startsWith('cam.')) return false;
  insertLaneKey(target, clip.lane, frame, clip.values);
  return true;
}

// ───────────────────────── Expressions / poses ─────────────────────────

function upsertExpression(el: Draft<SceneElement>, frame: number, expression: ExpressionId) {
  const k = el.expressionKeys.find((x) => x.frame === frame);
  if (k) k.expression = expression;
  else {
    el.expressionKeys.push({ id: newId('ex_'), frame, expression, transitionFrames: frame === 0 ? 0 : 6 });
    el.expressionKeys.sort((a, b) => a.frame - b.frame);
  }
}

function upsertPose(el: Draft<SceneElement>, frame: number, pose: PoseId) {
  const k = el.poseKeys.find((x) => x.frame === frame);
  if (k) k.pose = pose;
  else {
    el.poseKeys.push({ id: newId('ps_'), frame, pose, transitionFrames: frame === 0 ? 0 : 8, easing: 'easeInOut' });
    el.poseKeys.sort((a, b) => a.frame - b.frame);
  }
}

/** Set the expression at the playhead (adds/updates a key there). */
export function setExpression(id: string, expression: ExpressionId, frame: number) {
  const f = roundFrame(frame);
  apply((d) => {
    const el = draftElement(d, id);
    if (el) upsertExpression(el, f, expression);
  });
  useUi.getState().set({ selectedKey: { target: id, lane: 'expression', frame: f } });
}

export function setPose(id: string, pose: PoseId, frame: number) {
  const f = roundFrame(frame);
  apply((d) => {
    const el = draftElement(d, id);
    if (el) upsertPose(el, f, pose);
  });
  useUi.getState().set({ selectedKey: { target: id, lane: 'pose', frame: f } });
}

/** Override (or clear) a hand pose on the pose key at `frame`. */
export function setPoseKeyHand(id: string, frame: number, side: 'handL' | 'handR', hand: PoseKey['handL'] | undefined) {
  apply((d) => {
    const k = draftElement(d, id)?.poseKeys.find((x) => x.frame === frame);
    if (!k) return;
    if (hand) k[side] = hand;
    else delete k[side];
  });
}

/** Expression shown at a frame (from keys only, ignoring presets) — for UI highlighting. */
export function expressionKeyAt(el: SceneElement, frame: number): ExpressionId | undefined {
  return activeKey(el.expressionKeys, frame)?.expression;
}
export function poseKeyAt(el: SceneElement, frame: number): PoseId | undefined {
  return activeKey(el.poseKeys, frame)?.pose;
}
export { evaluateExpression };

// ───────────────────────── Prop variants & attachments ─────────────────────────

function upsertVariant(el: Draft<SceneElement>, frame: number, variant: string) {
  const k = el.variantKeys.find((x) => x.frame === frame);
  if (k) k.variant = variant;
  else {
    el.variantKeys.push({ id: newId('v_'), frame, variant });
    el.variantKeys.sort((a, b) => a.frame - b.frame);
  }
}

/** Set a prop's drawing variant at the playhead (adds/updates a key). */
export function setVariant(id: string, variant: string, frame: number) {
  const f = roundFrame(frame);
  apply((d) => {
    const el = draftElement(d, id);
    if (el) upsertVariant(el, f, variant);
  });
  useUi.getState().set({ selectedKey: { target: id, lane: 'variant', frame: f } });
}

export function variantAt(el: SceneElement, frame: number): string | undefined {
  return activeKey(el.variantKeys, frame)?.variant;
}

/** Attach a prop to the first character's right hand from the playhead for 2 s. */
export function addAttachment(propId: string, frame: number, targetId?: string) {
  const scene = currentScene();
  const target = targetId ?? scene.elements.find((e) => e.kind === 'character')?.id;
  if (!target) return;
  const f = roundFrame(frame);
  const att: Attachment = {
    id: newId('att_'),
    targetId: target,
    anchor: 'handR',
    startFrame: f + 6,
    endFrame: Math.min(scene.durationInFrames, f + 66),
    grabFrames: 6,
    offset: { x: 0, y: 20, rotation: 0 },
    orient: 'upright',
    release: 'drop',
  };
  apply((d) => {
    draftElement(d, propId)?.attachments.push(att);
  });
  useUi.getState().set({ selectedAttachment: { target: propId, id: att.id }, selectedClip: null, selectedKey: null });
}

export function updateAttachment(propId: string, attId: string, patch: Partial<Omit<Attachment, 'id'>>) {
  apply((d) => {
    const a = draftElement(d, propId)?.attachments.find((x) => x.id === attId);
    if (!a) return;
    if (patch.offset) a.offset = { ...a.offset, ...patch.offset };
    const { offset: _o, ...rest } = patch;
    Object.assign(a, rest);
    a.startFrame = roundFrame(a.startFrame);
    a.endFrame = Math.max(a.startFrame + 1, roundFrame(a.endFrame));
    a.grabFrames = Math.max(0, Math.round(a.grabFrames));
  });
}

export function removeAttachment(propId: string, attId: string) {
  apply((d) => {
    const el = draftElement(d, propId);
    if (el) el.attachments = el.attachments.filter((a) => a.id !== attId);
  });
  useUi.getState().set({ selectedAttachment: null });
}

// ───────────────────────── Clips ─────────────────────────

export function addClip(id: string, preset: PresetId, frame: number) {
  const scene = currentScene();
  const def = PRESETS_BY_ID[preset];
  const start = roundFrame(frame);
  const duration = preset === 'idle' ? Math.max(1, scene.durationInFrames - start) : def.defaultDuration;
  const clip = createClip(preset, start, duration);
  apply((d) => {
    draftElement(d, id)?.clips.push(clip);
  });
  useUi.getState().set({ selectedClip: { target: id, clipId: clip.id }, selectedKey: null });
}

export function updateClip(id: string, clipId: string, patch: Partial<Omit<ActionClip, 'id'>>) {
  apply((d) => {
    const c = draftElement(d, id)?.clips.find((x) => x.id === clipId);
    if (!c) return;
    if (patch.params) c.params = { ...c.params, ...patch.params };
    const { params: _p, ...rest } = patch;
    Object.assign(c, rest);
    c.startFrame = roundFrame(c.startFrame);
    c.durationFrames = Math.max(1, Math.round(c.durationFrames));
    c.repeat = Math.max(1, Math.round(c.repeat));
  });
}

export function removeClip(id: string, clipId: string) {
  apply((d) => {
    const el = draftElement(d, id);
    if (el) el.clips = el.clips.filter((c) => c.id !== clipId);
  });
  useUi.getState().set({ selectedClip: null });
}

// ───────────────────────── Camera shake ─────────────────────────

export function addShake(frame: number) {
  const id = newId('shk_');
  apply((d) => {
    draftScene(d).camera.shakeClips.push({ id, startFrame: roundFrame(frame), durationFrames: 14, intensity: 1 });
  });
  useUi.getState().set({ selectedClip: { target: 'camera', clipId: id } });
}

export function updateShake(shakeId: string, patch: Partial<{ startFrame: number; durationFrames: number; intensity: number }>) {
  apply((d) => {
    const s = draftScene(d).camera.shakeClips.find((x) => x.id === shakeId);
    if (!s) return;
    Object.assign(s, patch);
    s.startFrame = roundFrame(s.startFrame);
    s.durationFrames = Math.max(1, Math.round(s.durationFrames));
  });
}

export function removeShake(shakeId: string) {
  apply((d) => {
    const c = draftScene(d).camera;
    c.shakeClips = c.shakeClips.filter((s) => s.id !== shakeId);
  });
  useUi.getState().set({ selectedClip: null });
}

// ───────────────────────── Scenes ─────────────────────────

export function selectScene(id: string) {
  useUi.getState().set({ sceneId: id, selection: null, selectedKey: null, selectedClip: null, frame: 0 });
}

export function addScene() {
  const s = createScene(`Scene ${getProject().scenes.length + 1}`);
  apply((d) => {
    d.scenes.push(s);
  });
  selectScene(s.id);
}

export function duplicateScene(id: string) {
  const src = getProject().scenes.find((s) => s.id === id);
  if (!src) return;
  const copy: Scene = { ...structuredClone(src), id: newId('scn_'), name: `${src.name} copy` };
  apply((d) => {
    const i = d.scenes.findIndex((s) => s.id === id);
    d.scenes.splice(i + 1, 0, copy);
  });
  selectScene(copy.id);
}

export function deleteScene(id: string) {
  const p = getProject();
  if (p.scenes.length <= 1) return;
  const idx = p.scenes.findIndex((s) => s.id === id);
  apply((d) => {
    d.scenes = d.scenes.filter((s) => s.id !== id);
  });
  const next = getProject().scenes[Math.max(0, idx - 1)]!;
  selectScene(next.id);
}

export function moveScene(id: string, dir: 1 | -1) {
  apply((d) => {
    const i = d.scenes.findIndex((s) => s.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= d.scenes.length) return;
    const [s] = d.scenes.splice(i, 1);
    d.scenes.splice(j, 0, s!);
  });
}

export function updateScene(id: string, patch: Partial<Pick<Scene, 'name' | 'durationInFrames' | 'background'>>) {
  apply((d) => {
    const s = d.scenes.find((x) => x.id === id);
    if (!s) return;
    if (patch.name !== undefined) s.name = patch.name;
    if (patch.durationInFrames !== undefined) s.durationInFrames = Math.max(1, Math.round(patch.durationInFrames));
    if (patch.background) s.background = { ...s.background, ...patch.background };
  });
  const f = ui().frame;
  const dur = currentScene().durationInFrames;
  if (f >= dur) useUi.getState().set({ frame: dur - 1 });
}

export function renameProject(name: string) {
  apply((d) => {
    d.name = name;
  });
}

// ───────────────────────── Markers ─────────────────────────

export function addMarker(frame: number, label = 'Marker') {
  const id = newId('m_');
  apply((d) => {
    const s = draftScene(d);
    s.markers.push({ id, frame: roundFrame(frame), label });
    s.markers.sort((a, b) => a.frame - b.frame);
  });
  useUi.getState().set({ selection: { type: 'marker', id } });
}

export function updateMarker(id: string, patch: Partial<{ frame: number; label: string }>) {
  apply((d) => {
    const s = draftScene(d);
    const m = s.markers.find((x) => x.id === id);
    if (!m) return;
    if (patch.label !== undefined) m.label = patch.label;
    if (patch.frame !== undefined) m.frame = roundFrame(patch.frame);
    s.markers.sort((a, b) => a.frame - b.frame);
  });
}

export function deleteMarker(id: string) {
  apply((d) => {
    const s = draftScene(d);
    s.markers = s.markers.filter((m) => m.id !== id);
  });
  useUi.getState().set({ selection: null });
}
