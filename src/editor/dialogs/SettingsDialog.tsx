import { Dialog } from '@/components/ui';
import { getProject } from '@/editor/store/projectStore';
import { useUi } from '@/editor/store/uiStore';

const SHORTCUTS: [string, string][] = [
  ['Space', 'Play / pause'],
  ['← / →', 'Step one frame (Shift: 10 frames)'],
  ['Home / End', 'Jump to start / end'],
  ['⌘Z / ⇧⌘Z', 'Undo / redo'],
  ['⌘S', 'Save'],
  ['⌘C / ⌘V', 'Copy selected keyframe / paste at playhead'],
  ['⌘D', 'Duplicate selected element'],
  ['Delete', 'Delete selected key, clip, marker or element'],
  ['M', 'Add narration marker at playhead'],
  ['Shift + drag', 'Constrain move axis / free scale / snap rotation 15°'],
  ['Double-click lane', 'Insert keyframe (or shake) at that frame'],
];

export function SettingsDialog() {
  const set = useUi((s) => s.set);
  const p = getProject();
  return (
    <Dialog title="Settings" onClose={() => set({ dialog: null })}>
      <div className="space-y-4 text-xs">
        <div>
          <h4 className="mb-1 text-[10px] uppercase tracking-[0.12em] text-neutral-500">Project format</h4>
          <p className="text-neutral-300">
            {p.settings.width}×{p.settings.height} · {p.settings.fps} fps · schema v{p.schemaVersion}
          </p>
          <p className="mt-1 text-neutral-500">Custom resolutions, frame rates and 9:16 exports are on the roadmap.</p>
        </div>
        <div>
          <h4 className="mb-1 text-[10px] uppercase tracking-[0.12em] text-neutral-500">Keyboard shortcuts</h4>
          <table className="w-full">
            <tbody>
              {SHORTCUTS.map(([k, d]) => (
                <tr key={k} className="border-b border-white/5">
                  <td className="py-1 pr-3 font-mono text-amber-300">{k}</td>
                  <td className="py-1 text-neutral-300">{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Dialog>
  );
}
