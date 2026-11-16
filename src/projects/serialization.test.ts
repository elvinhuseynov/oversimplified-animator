import { describe, expect, it } from 'vitest';
import { createDemoProject } from './demoProject';
import { createProject } from './factory';
import { migrateProject, parseProject, ProjectFormatError, serializeProject } from './migrations';

describe('project serialization', () => {
  it('round-trips the demo project losslessly', () => {
    const p = createDemoProject();
    expect(parseProject(serializeProject(p))).toEqual(p);
  });
  it('round-trips a freshly created project', () => {
    const p = createProject('Test');
    expect(parseProject(serializeProject(p))).toEqual(p);
  });
  it('migrates a v0 document (seconds-based durations)', () => {
    const v1 = createDemoProject();
    const { schemaVersion: _v, settings: _s, ...rest } = v1;
    const v0 = {
      ...rest,
      scenes: v1.scenes.map(({ durationInFrames, markers: _m, audio: _a, ...s }) => ({
        ...s,
        duration: durationInFrames / 30,
        elements: s.elements.map(({ attachments: _x, variantKeys: _y, ...e }) => e),
      })),
    };
    const migrated = migrateProject(JSON.parse(JSON.stringify(v0)));
    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.scenes[0]!.elements.every((e) => Array.isArray(e.attachments) && Array.isArray(e.variantKeys))).toBe(true);
    expect(migrated.scenes[0]!.durationInFrames).toBe(360);
    expect(migrated.settings).toEqual({ width: 1920, height: 1080, fps: 30 });
    expect(migrated.scenes[0]!.markers).toEqual([]);
  });
  it('migrates a v1 document (no attachments / variants)', () => {
    const v2 = createDemoProject();
    const v1 = {
      ...v2,
      schemaVersion: 1,
      scenes: v2.scenes.map((s) => ({ ...s, elements: s.elements.map(({ attachments: _a, variantKeys: _v, ...e }) => e) })),
    };
    const m = migrateProject(JSON.parse(JSON.stringify(v1)));
    expect(m.schemaVersion).toBe(2);
    expect(m.scenes[0]!.elements[0]!.attachments).toEqual([]);
  });
  it('rejects newer schema versions and invalid documents with a clear error', () => {
    expect(() => migrateProject({ ...createDemoProject(), schemaVersion: 99 })).toThrow(/newer version/);
    const broken = { ...createDemoProject(), scenes: [{ id: 'x' }] };
    expect(() => migrateProject(broken)).toThrow(ProjectFormatError);
    expect(() => migrateProject('nope')).toThrow(ProjectFormatError);
  });
});
