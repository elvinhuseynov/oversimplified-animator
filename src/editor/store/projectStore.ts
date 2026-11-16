import { produce, type Draft } from 'immer';
import { create } from 'zustand';
import { createDemoProject } from '@/projects/demoProject';
import type { Project } from '@/types/project';
import * as H from './history';

interface ProjectStore {
  history: H.History<Project>;
  /** Increments on every document change (including undo/redo); drives autosave. */
  revision: number;
  savedRevision: number;
  load(project: Project): void;
  /** Apply an immer recipe to the document (one undo step unless inside a gesture). */
  apply(recipe: (draft: Draft<Project>) => void): void;
  beginGesture(): void;
  endGesture(): void;
  undo(): void;
  redo(): void;
  markSaved(revision: number): void;
}

export const useProjectStore = create<ProjectStore>((set, get) => ({
  history: H.initHistory(createDemoProject()),
  revision: 0,
  savedRevision: 0,
  load: (project) => set((s) => ({ history: H.initHistory(project), revision: s.revision + 1, savedRevision: s.revision + 1 })),
  apply: (recipe) => {
    const { history } = get();
    const next = produce(history.present, (d) => {
      recipe(d);
    });
    if (next === history.present) return;
    const stamped = produce(next, (d) => {
      d.updatedAt = new Date().toISOString();
    });
    set((s) => ({ history: H.commit(s.history, stamped), revision: s.revision + 1 }));
  },
  beginGesture: () => set((s) => ({ history: H.beginGesture(s.history) })),
  endGesture: () => set((s) => ({ history: H.endGesture(s.history) })),
  undo: () =>
    set((s) => {
      const h = H.undo(s.history);
      return h.present === s.history.present ? { history: h } : { history: h, revision: s.revision + 1 };
    }),
  redo: () =>
    set((s) => {
      const h = H.redo(s.history);
      return h.present === s.history.present ? { history: h } : { history: h, revision: s.revision + 1 };
    }),
  markSaved: (revision) => set({ savedRevision: revision }),
}));

export const getProject = (): Project => useProjectStore.getState().history.present;
export const useProject = (): Project => useProjectStore((s) => s.history.present);
