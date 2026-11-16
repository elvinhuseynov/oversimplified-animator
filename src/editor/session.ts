/**
 * Project session: boot, open, autosave.
 */
import { BUILTIN_DEMO_ID, createDemoProject } from '@/projects/demoProject';
import { lastProjectId, loadProject, saveProject } from '@/projects/persistence';
import type { Project } from '@/types/project';
import { seek } from './playback';
import { getProject, useProjectStore } from './store/projectStore';
import { useUi } from './store/uiStore';

export async function openProject(p: Project) {
  useProjectStore.getState().load(p);
  useUi.getState().set({ sceneId: p.scenes[0]!.id, selection: null, selectedKey: null, selectedClip: null, frame: 0, playing: false });
  seek(0);
  await saveNow();
}

/** Open the last project from IndexedDB, or seed the demo on first run. */
export async function bootSession(): Promise<void> {
  let project: Project | null = null;
  try {
    const id = await lastProjectId();
    if (id) project = await loadProject(id);
  } catch (e) {
    console.warn('Could not load last project, starting with the demo.', e);
  }
  await openProject(project ?? createDemoProject());
}

/**
 * Open the built-in Field Sketch demo: the stored copy if the user already has
 * one (keeps their edits), otherwise a fresh one. Never touches other projects.
 */
export async function openBuiltinDemo(): Promise<void> {
  const stored = await loadProject(BUILTIN_DEMO_ID).catch(() => null);
  await openProject(stored ?? createDemoProject());
}

let saving: Promise<void> | null = null;
export async function saveNow(): Promise<void> {
  const { revision } = useProjectStore.getState();
  const p = getProject();
  saving = saveProject(p);
  await saving;
  saving = null;
  useProjectStore.getState().markSaved(revision);
}

/** Debounced autosave whenever the document revision changes. */
export function startAutosave(delayMs = 800): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const unsub = useProjectStore.subscribe((s, prev) => {
    if (s.revision === prev.revision) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      // Don't save mid-gesture; the gesture end will trigger another revision check.
      if (useProjectStore.getState().history.gestureBase) return;
      void saveNow();
    }, delayMs);
  });
  const onEndGesture = useProjectStore.subscribe((s, prev) => {
    if (prev.history.gestureBase && !s.history.gestureBase && s.revision !== s.savedRevision) {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void saveNow(), delayMs);
    }
  });
  return () => {
    unsub();
    onEndGesture();
    if (timer) clearTimeout(timer);
  };
}
