import { describe, expect, it } from 'vitest';
import * as H from './history';

describe('history', () => {
  it('commit / undo / redo', () => {
    let h = H.initHistory({ v: 0 });
    h = H.commit(h, { v: 1 });
    h = H.commit(h, { v: 2 });
    h = H.undo(h);
    expect(h.present.v).toBe(1);
    h = H.undo(h);
    expect(h.present.v).toBe(0);
    h = H.undo(h);
    expect(h.present.v).toBe(0);
    h = H.redo(h);
    expect(h.present.v).toBe(1);
    h = H.commit(h, { v: 9 });
    expect(h.future).toEqual([]);
  });
  it('a gesture with many updates is one undo step', () => {
    let h = H.initHistory({ v: 0 });
    h = H.beginGesture(h);
    for (let i = 1; i <= 50; i++) h = H.commit(h, { v: i });
    h = H.endGesture(h);
    expect(h.past).toHaveLength(1);
    h = H.undo(h);
    expect(h.present.v).toBe(0);
  });
  it('an empty gesture leaves no history entry', () => {
    let h = H.initHistory({ v: 0 });
    h = H.endGesture(H.beginGesture(h));
    expect(h.past).toHaveLength(0);
  });
  it('undo during a gesture settles the gesture first', () => {
    let h = H.initHistory({ v: 0 });
    h = H.beginGesture(h);
    h = H.commit(h, { v: 5 });
    h = H.undo(h);
    expect(h.present.v).toBe(0);
    expect(h.gestureBase).toBeNull();
  });
  it('caps history length', () => {
    let h = H.initHistory(0);
    for (let i = 1; i <= H.HISTORY_LIMIT + 20; i++) h = H.commit(h, i);
    expect(h.past.length).toBe(H.HISTORY_LIMIT);
  });
});
