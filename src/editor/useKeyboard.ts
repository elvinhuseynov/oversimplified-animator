import { useEffect } from 'react';
import { pause, seek, step, togglePlay } from './playback';
import { saveNow } from './session';
import * as A from './store/actions';
import { useProjectStore } from './store/projectStore';
import { ui, useUi } from './store/uiStore';

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);

export function useKeyboard() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void saveNow();
        return;
      }
      if (isTyping(e.target)) return;
      const s = ui();
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) useProjectStore.getState().redo();
        else useProjectStore.getState().undo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        useProjectStore.getState().redo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'c' && s.selectedKey) {
        e.preventDefault();
        A.copyLaneKey(s.selectedKey);
        return;
      }
      if (mod && e.key.toLowerCase() === 'v') {
        const target = s.selection?.type === 'element' ? s.selection.id : s.selection?.type === 'camera' ? 'camera' : s.selectedKey?.target;
        if (target && A.pasteLaneKey(target, s.frame)) e.preventDefault();
        return;
      }
      if (mod && e.key.toLowerCase() === 'd' && s.selection?.type === 'element') {
        e.preventDefault();
        A.duplicateElement(s.selection.id);
        return;
      }
      switch (e.key) {
        case ' ':
          e.preventDefault();
          togglePlay();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          step(e.shiftKey ? -10 : -1);
          break;
        case 'ArrowRight':
          e.preventDefault();
          step(e.shiftKey ? 10 : 1);
          break;
        case 'Home':
          pause();
          seek(0);
          break;
        case 'End':
          pause();
          seek(A.currentScene().durationInFrames - 1);
          break;
        case 'm':
        case 'M':
          A.addMarker(s.frame, 'Marker');
          break;
        case 'Escape':
          useUi.getState().set({ selection: null, selectedKey: null, selectedClip: null, selectedAttachment: null });
          break;
        case 'Delete':
        case 'Backspace':
          e.preventDefault();
          if (s.selectedKey) A.deleteLaneKey(s.selectedKey);
          else if (s.selectedAttachment) A.removeAttachment(s.selectedAttachment.target, s.selectedAttachment.id);
          else if (s.selectedClip) {
            if (s.selectedClip.target === 'camera') A.removeShake(s.selectedClip.clipId);
            else A.removeClip(s.selectedClip.target, s.selectedClip.clipId);
          } else if (s.selection?.type === 'element') A.deleteElement(s.selection.id);
          else if (s.selection?.type === 'marker') A.deleteMarker(s.selection.id);
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
