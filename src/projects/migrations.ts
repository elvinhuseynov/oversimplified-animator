/**
 * Project migrations. Each entry upgrades a raw document from version N to N+1.
 * Raw input is untrusted JSON; the final result is validated with zod.
 */
import { SCHEMA_VERSION } from '@/types/constants';
import type { Project } from '@/types/project';
import { projectSchema } from './schema';

type Raw = Record<string, unknown>;

const migrations: Record<number, (raw: Raw) => Raw> = {
  /**
   * v0 (pre-release prototype): scenes stored `duration` in seconds, had no
   * markers/audio, and the project had no `settings`.
   */
  0: (raw) => {
    const fps = 30;
    const scenes = Array.isArray(raw.scenes) ? (raw.scenes as Raw[]) : [];
    return {
      ...raw,
      schemaVersion: 1,
      settings: (raw.settings as Raw | undefined) ?? { width: 1920, height: 1080, fps },
      scenes: scenes.map((s) => {
        const { duration, ...rest } = s;
        return {
          markers: [],
          audio: [],
          ...rest,
          durationInFrames: typeof s.durationInFrames === 'number' ? s.durationInFrames : Math.round(Number(duration ?? 10) * fps),
        };
      }),
    };
  },
  /** v1 → v2: props gain hand attachments and drawing-variant keys. */
  1: (raw) => ({
    ...raw,
    schemaVersion: 2,
    scenes: ((raw.scenes as Raw[] | undefined) ?? []).map((s) => ({
      ...s,
      elements: ((s.elements as Raw[] | undefined) ?? []).map((e) => ({ attachments: [], variantKeys: [], ...e })),
    })),
  }),
};

export class ProjectFormatError extends Error {}

export function migrateProject(input: unknown): Project {
  if (typeof input !== 'object' || input === null) throw new ProjectFormatError('Project file is not a JSON object');
  let raw = input as Raw;
  let version = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 0;
  if (version > SCHEMA_VERSION)
    throw new ProjectFormatError(`Project was saved by a newer version (schema ${version}); this app supports ${SCHEMA_VERSION}.`);
  while (version < SCHEMA_VERSION) {
    const step = migrations[version];
    if (!step) throw new ProjectFormatError(`No migration from schema ${version}`);
    raw = step(raw);
    version += 1;
  }
  const parsed = projectSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new ProjectFormatError(`Invalid project file at ${issue?.path.join('.') || '(root)'}: ${issue?.message}`);
  }
  return parsed.data;
}

export const serializeProject = (p: Project): string => JSON.stringify(p, null, 2);
export const parseProject = (json: string): Project => migrateProject(JSON.parse(json));
