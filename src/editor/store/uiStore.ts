import { create } from 'zustand';
import type { LaneId } from '@/timeline/lanes';

export type Selection =
  | { type: 'element'; id: string }
  | { type: 'camera' }
  | { type: 'marker'; id: string }
  | null;

/** A key on a lane is identified by its owner + lane + frame. */
export interface KeySelection {
  target: string; // element id or 'camera'
  lane: LaneId;
  frame: number;
}

export interface ClipSelection {
  target: string;
  clipId: string;
}

export interface AttachmentSelection {
  target: string; // prop element id
  id: string;
}

export interface ClipboardKey {
  lane: LaneId;
  values: Record<string, number | string>;
}

interface UiStore {
  sceneId: string;
  selection: Selection;
  selectedKey: KeySelection | null;
  selectedClip: ClipSelection | null;
  selectedAttachment: AttachmentSelection | null;
  frame: number;
  playing: boolean;
  loop: boolean;
  freeCamera: boolean;
  canvasZoom: number; // 1 = fit
  pxPerFrame: number | null; // null = fit
  expanded: Record<string, boolean>;
  clipboard: ClipboardKey | null;
  dialog: null | 'export' | 'preview' | 'projects' | 'settings';
  leftTab: 'scenes' | 'assets';
  set(p: Partial<Omit<UiStore, 'set'>>): void;
}

export const useUi = create<UiStore>((set) => ({
  sceneId: '',
  selection: null,
  selectedKey: null,
  selectedClip: null,
  selectedAttachment: null,
  frame: 0,
  playing: false,
  loop: true,
  freeCamera: false,
  canvasZoom: 1,
  pxPerFrame: null,
  expanded: {},
  clipboard: null,
  dialog: null,
  leftTab: 'assets',
  set: (p) => set(p),
}));

export const ui = () => useUi.getState();
