/**
 * Asset library. Every asset is original, project-owned artwork defined as
 * code (SVG components) so it renders identically in the editor and in export.
 */
import type { ReactElement, ReactNode } from 'react';
import { FieldOfficerHandLayer, FieldOfficerRig } from '@/characters/fieldOfficer/FieldOfficerRig';
import { FIELD_OFFICER_BOUNDS, MESSENGER_BOUNDS } from '@/characters/fieldOfficer/geometry';
import { MESSENGER_SPEC } from '@/characters/fieldOfficer/spec';
import { OFFICER_BOUNDS, OfficerRig } from '@/characters/officer/OfficerRig';
import type { RigState } from '@/characters/rig';
import { Desk, DESK_BOUNDS } from '@/scenes/props/Desk';
import { Report, REPORT_BOUNDS, REPORT_VARIANTS } from '@/scenes/props/Report';
import type { SceneElement } from '@/types/project';

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface AssetDefinition {
  id: string;
  name: string;
  category: 'characters' | 'props' | 'backgrounds' | 'maps' | 'sfx';
  kind: SceneElement['kind'];
  /** Local-space bounds used for selection and hit testing. */
  bounds: Bounds;
  description: string;
  license: string;
  source: string;
  tags: string[];
  /** Kept only so older projects keep rendering; not the current design. */
  legacy?: boolean;
  /** Default name for new elements made from this asset. */
  elementName?: string;
  /** Discrete drawing variants (props), first is the default. */
  variants?: readonly { id: string; label: string }[];
  render: (args: { rig: RigState | null; uid: string; held?: ReactNode; variant?: string | null; hideHands?: readonly ('L' | 'R')[] }) => ReactElement | null;
  /**
   * Characters: draw one layer of one hand (character-local). Lets a hand that
   * shares a prop with another character be drawn split around that prop.
   */
  renderHand?: (args: { rig: RigState; side: 'L' | 'R'; layer: 'back' | 'front' }) => ReactElement | null;
}

const ORIGINAL = 'Original artwork — owned by this project (no third-party assets).';

export const ASSETS: AssetDefinition[] = [
  {
    id: 'char.colonel',
    name: 'The Colonel — Field Sketch',
    elementName: 'The Colonel',
    category: 'characters',
    kind: 'character',
    bounds: FIELD_OFFICER_BOUNDS,
    description: 'Field officer (Field Sketch design): restrained editorial style, full face & body rig, hand anchors.',
    license: ORIGINAL,
    source: 'src/characters/fieldOfficer/FieldOfficerRig.tsx',
    tags: ['military', 'officer', 'rigged'],
    render: ({ rig, uid, held, hideHands }) => (rig ? <FieldOfficerRig rig={rig} uid={uid} held={held} hideHands={hideHands} /> : null),
    renderHand: ({ rig, side, layer }) => <FieldOfficerHandLayer rig={rig} side={side} layer={layer} />,
  },
  {
    id: 'char.messenger',
    name: 'The Messenger — Field Sketch',
    elementName: 'The Messenger',
    category: 'characters',
    kind: 'character',
    bounds: MESSENGER_BOUNDS,
    description: 'Young dispatch rider (Field Sketch rig): lanky, short tunic with satchel, puttees, side cap; nervous posture.',
    license: ORIGINAL,
    source: 'src/characters/fieldOfficer/spec.ts (MESSENGER_SPEC)',
    tags: ['military', 'messenger', 'rigged'],
    render: ({ rig, uid, held, hideHands }) => (rig ? <FieldOfficerRig rig={rig} uid={uid} held={held} spec={MESSENGER_SPEC} hideHands={hideHands} /> : null),
    renderHand: ({ rig, side, layer }) => <FieldOfficerHandLayer rig={rig} side={side} layer={layer} spec={MESSENGER_SPEC} />,
  },
  {
    id: 'char.officer',
    name: 'The Colonel — v1 (legacy)',
    elementName: 'The Colonel (v1)',
    legacy: true,
    category: 'characters',
    kind: 'character',
    bounds: OFFICER_BOUNDS,
    description: 'Original v1 design (kept for comparison and old projects).',
    license: ORIGINAL,
    source: 'src/characters/officer/OfficerRig.tsx',
    tags: ['military', 'officer', 'rigged'],
    render: ({ rig, uid, held }) => (rig ? <OfficerRig rig={rig} uid={uid} held={held} /> : null),
  },
  {
    id: 'prop.desk',
    name: 'Campaign table',
    category: 'props',
    kind: 'prop',
    bounds: DESK_BOUNDS,
    description: 'Campaign table with field map, inkwell, quill and candle.',
    license: ORIGINAL,
    source: 'src/scenes/props/Desk.tsx',
    tags: ['furniture', 'office'],
    render: () => <Desk />,
  },
  {
    id: 'prop.report',
    name: 'Dispatch',
    category: 'props',
    kind: 'prop',
    bounds: REPORT_BOUNDS,
    description: 'Report with a wax seal. Variants: sealed / open. Can be attached to a character hand.',
    license: ORIGINAL,
    source: 'src/scenes/props/Report.tsx',
    tags: ['paper', 'letter', 'news'],
    variants: REPORT_VARIANTS,
    render: ({ variant }) => <Report variant={variant ?? 'sealed'} />,
  },
];

export const ASSETS_BY_ID: Record<string, AssetDefinition> = Object.fromEntries(ASSETS.map((a) => [a.id, a]));

export const BACKGROUND_PRESETS = [
  { id: 'bg.tent', name: 'Command tent', kind: 'tent' as const, color: '#D8C7A1', license: ORIGINAL },
  { id: 'bg.parchment', name: 'Parchment', kind: 'plain' as const, color: '#EDE3CC', license: ORIGINAL },
  { id: 'bg.ink', name: 'Ink black', kind: 'plain' as const, color: '#2A211C', license: ORIGINAL },
];
