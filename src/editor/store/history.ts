/**
 * Snapshot undo/redo for immutable documents.
 *
 * Every committed change pushes the previous document onto `past`. A
 * "gesture" (drag, resize, keyframe drag, slider scrub) records the document
 * at gesture start and commits a single history entry when it ends, so a
 * drag is one undo step no matter how many intermediate updates it made.
 * Immer's structural sharing keeps snapshots cheap.
 */
export interface History<T> {
  present: T;
  past: T[];
  future: T[];
  /** Document at the start of the active gesture, if any. */
  gestureBase: T | null;
}

export const HISTORY_LIMIT = 200;

export const initHistory = <T>(present: T): History<T> => ({ present, past: [], future: [], gestureBase: null });

export function commit<T>(h: History<T>, next: T): History<T> {
  if (next === h.present) return h;
  if (h.gestureBase !== null) return { ...h, present: next };
  const past = [...h.past, h.present];
  if (past.length > HISTORY_LIMIT) past.shift();
  return { present: next, past, future: [], gestureBase: null };
}

export function beginGesture<T>(h: History<T>): History<T> {
  if (h.gestureBase !== null) return h;
  return { ...h, gestureBase: h.present };
}

export function endGesture<T>(h: History<T>): History<T> {
  if (h.gestureBase === null) return h;
  if (h.gestureBase === h.present) return { ...h, gestureBase: null };
  const past = [...h.past, h.gestureBase];
  if (past.length > HISTORY_LIMIT) past.shift();
  return { present: h.present, past, future: [], gestureBase: null };
}

export function undo<T>(h: History<T>): History<T> {
  const settled = endGesture(h);
  const prev = settled.past[settled.past.length - 1];
  if (prev === undefined) return settled;
  return { present: prev, past: settled.past.slice(0, -1), future: [settled.present, ...settled.future], gestureBase: null };
}

export function redo<T>(h: History<T>): History<T> {
  const settled = endGesture(h);
  const next = settled.future[0];
  if (next === undefined) return settled;
  return { present: next, past: [...settled.past, settled.present], future: settled.future.slice(1), gestureBase: null };
}
