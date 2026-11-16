import { TriangleAlert, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ASSETS_BY_ID } from '@/assets/registry';
import { legacyCharacterUse } from '@/projects/legacy';
import { openBuiltinDemo } from './session';
import { useProject } from './store/projectStore';

/**
 * Shown when the open project uses a superseded character design. Purely
 * informational: it never changes the open project.
 */
export function LegacyNotice() {
  const project = useProject();
  const [dismissed, setDismissed] = useState<string | null>(null);
  const uses = useMemo(() => legacyCharacterUse(project), [project]);
  if (uses.length === 0 || dismissed === project.id) return null;
  const ids = [...new Set(uses.map((u) => u.assetId))];
  const current = ASSETS_BY_ID['char.colonel'];
  return (
    <div className="flex shrink-0 items-center gap-2 border-b border-amber-500/20 bg-amber-950/40 px-3 py-1.5 text-[11px] text-amber-100" data-testid="legacy-notice" role="status">
      <TriangleAlert size={14} className="shrink-0 text-amber-400" />
      <span>
        This project uses {ids.map((id) => ASSETS_BY_ID[id]?.name ?? id).join(', ')} (<code className="text-amber-300">{ids.join(', ')}</code>) on {uses.length}{' '}
        {uses.length === 1 ? 'element' : 'elements'}. It is kept as saved. The current demo uses {current?.name} (<code className="text-amber-300">char.colonel</code>).
      </span>
      <div className="flex-1" />
      <button className="rounded bg-amber-500 px-2 py-0.5 font-semibold text-neutral-950 hover:bg-amber-400" onClick={() => void openBuiltinDemo()} data-testid="open-field-sketch-demo">
        Open Field Sketch demo
      </button>
      <button className="rounded p-0.5 hover:bg-white/10" onClick={() => setDismissed(project.id)} aria-label="Dismiss" title="Dismiss">
        <X size={14} />
      </button>
    </div>
  );
}
