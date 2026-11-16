/**
 * Bridges the Remotion Player (the single preview engine) and the UI store.
 * The store's `frame` is the source of truth while paused; while playing the
 * Player drives it via `frameupdate` events.
 */
import type { PlayerRef } from '@remotion/player';
import { currentScene } from './store/actions';
import { ui, useUi } from './store/uiStore';

let player: PlayerRef | null = null;

export function registerPlayer(ref: PlayerRef | null) {
  if (player === ref) return;
  player = ref;
  if (!ref) return;
  ref.addEventListener('frameupdate', (e) => {
    if (ui().playing) useUi.getState().set({ frame: e.detail.frame });
  });
  ref.addEventListener('play', () => useUi.getState().set({ playing: true }));
  ref.addEventListener('pause', () => useUi.getState().set({ playing: false, frame: ref.getCurrentFrame() }));
  ref.addEventListener('ended', () => useUi.getState().set({ playing: false }));
  ref.seekTo(ui().frame);
}

export function seek(frame: number) {
  const dur = currentScene().durationInFrames;
  const f = Math.max(0, Math.min(dur - 1, Math.round(frame)));
  useUi.getState().set({ frame: f });
  player?.seekTo(f);
}

export function play() {
  if (!player) return;
  const dur = currentScene().durationInFrames;
  if (ui().frame >= dur - 1) seek(0);
  player.play();
}

export function pause() {
  player?.pause();
}

export function togglePlay() {
  if (ui().playing) pause();
  else play();
}

export const step = (delta: number) => {
  pause();
  seek(ui().frame + delta);
};
